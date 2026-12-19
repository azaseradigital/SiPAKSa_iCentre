/**
 * routes/sync-hijrah.ts
 *
 * Handler sinkronisasi Cloudflare D1 langsung dari Hijrah At-Tauhid API.
 * Dapat dipanggil via HTTP (POST /api/sync/hijrah) atau via Cloudflare Scheduled (Cron).
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { idSantriDariHijrah, maxSequencesByPrefix, nextIdSantriFromMaxMap } from '../lib/id-santri';
import { rapikanTempatLahir, selaraskanTanggalLahir } from '../lib/tanggal-lahir';
import { cleanStaffName, cocokStafHijrah, identitasStafSama, niyBersih } from '../lib/cocok-staf';
import { emailOrtuUtama } from '../lib/email-ortu';

const HIJRAH_HOST = 'https://app.hijrah-attauhid.or.id';

const UNIT_LEMBAGA_MAP: Record<string, { code: string; name: string }> = {
  '79e95881-a72f-5a31-8744-abe19e351ec2': { code: 'SDITA', name: "SD Islam Tahfizh Al-Qur'an At-Tauhid" },
  // TK: Hijrah menaungi unit ini di bawah SD, jadi `code` tetap SDITA (kolom `lembaga` di D1
  // dipakai biaya pendaftaran, rubrik tes, dan plot santri). Hanya nama lembaga dan nomor tes
  // yang tampil sebagai TK — lihat TKTA_UNIT_ID / kodeTes di bawah.
  '44c7c541-cd67-5bf2-839f-7ddbb8816d6f': { code: 'SDITA', name: "TK Tahfizh Al-Qur'an At-Tauhid" },
  'afd3e4fd-5a0a-5f17-a8b5-f504156cc126': { code: 'SMPITA', name: "SMP Islam Tahfizh Al-Qur'an At-Tauhid" },
  '251c86a8-fc00-5e39-8743-b66ddb089575': { code: 'SMAITA', name: "SMA Islam Tahfizh Al-Qur'an At-Tauhid" },
  'cac075c5-2238-55af-ae2c-b12a619a07e9': { code: 'MTA', name: "Manzhumah Takhoshush Al-Qur'an At-Tauhid" }
};

const TKTA_UNIT_ID = '44c7c541-cd67-5bf2-839f-7ddbb8816d6f';
const TKTA = 'TKTA';

// Unit TK di Hijrah berada di bawah departemen SD, tetapi santri TK di D1
// berlembaga TKTA (migrasi 073). Mapping SPMB tetap memakai `code` SDITA;
// khusus sinkron santri, unit TK dipetakan ke TKTA agar tingkat tidak kembali
// tertimpa menjadi SDITA setiap sync.
function kodeTingkatSantri(unitId: unknown): string {
  if (String(unitId || '') === TKTA_UNIT_ID) return TKTA;
  return UNIT_LEMBAGA_MAP[String(unitId || '')]?.code || 'SDITA';
}

function normalizeName(str: string): string {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Nama unit internal selalu ditulis sebagai kata utuh. Mencocokkan substring
// tanpa batas kata salah klasifikasi sekolah luar: "SMPIT Al-Qudwah" ringkas
// menjadi "smpitalqudwah" dan kebetulan memuat "smpita".
const INTERNAL_TOKEN_RE = /\b(tauhid|attauhid|sdita|smpita|smaita|tkta|mta)\b/;

// Pendaftar dianggap "Alumni" bila asal sekolahnya unit internal IC At-Tauhid
// (TK/TKTA, SDITA, SMPITA, SMAITA, atau MTA At-Tauhid) — bukan sekolah luar.
function isAlumniSekolahAsal(sekolahAsal: unknown): boolean {
  const nama = typeof sekolahAsal === 'string'
    ? sekolahAsal
    : String((sekolahAsal as { nama?: string } | null)?.nama || '');

  return INTERNAL_TOKEN_RE.test(nama.toLowerCase());
}

async function fetchHijrah(endpoint: string, token: string, queryParams: Record<string, string> = {}) {
  const url = new URL(`${HIJRAH_HOST}/api/v1/${endpoint}`);
  for (const [k, v] of Object.entries(queryParams)) {
    if (v) url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString(), {
    headers: {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/json'
    }
  });

  if (!res.ok) {
    const errText = await res.text();
    const upstreamError = new Error(`Hijrah API error (${res.status}): ${errText.slice(0, 200)}`) as Error & { status?: number };
    upstreamError.status = res.status;
    throw upstreamError;
  }

  return await res.json() as { data: any[]; pagination?: { has_more?: boolean; next_cursor?: string } };
}

/**
 * Status kelulusan dari Hijrah datang dalam casing bebas ('lulus', 'Tidak Lulus',
 * 'tidak_lulus'). UI SiPAKSA membandingkan secara ketat dengan 'LULUS'/'CADANGAN'/
 * 'TIDAK LULUS', jadi nilai mentah membuat badge hasil tes hilang setiap habis sinkron.
 * Nilai tak dikenal dipetakan ke null agar COALESCE mempertahankan hasil dari aplikasi.
 */
const KELULUSAN_VALID = ['LULUS', 'CADANGAN', 'TIDAK LULUS'];

function normalisasiKelulusanHijrah(raw: unknown): string | null {
  const upper = String(raw ?? '').toUpperCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!upper) return null;
  if (upper === 'TIDAK LULUS' || upper === 'GAGAL') return 'TIDAK LULUS';
  return KELULUSAN_VALID.includes(upper) ? upper : null;
}

/**
 * Field status_asrama dari Hijrah API sekarang diseragamkan menjadi:
 *   "Asrama" | "Non Asrama" | null
 * Sebelumnya pernah menggunakan "Ya"/"Tidak" — mapping lama sudah tidak berlaku.
 * Untuk SDITA/TK selalu non-asrama terlepas dari nilai Hijrah.
 */
function normalisasiAsramaHijrah(raw: unknown, tingkat: string): string {
  // SDITA (termasuk TK) selalu Non Asrama per aturan bisnis
  const tingkatUpper = String(tingkat || '').toUpperCase().trim();
  if (tingkatUpper === 'SDITA' || tingkatUpper === 'TK') return 'Non Asrama';

  const val = String(raw ?? '').trim();
  // Nilai yang dihasilkan:
  //   'ASRAMA'      → santri boarder menurut Hijrah TANPA nama asrama spesifik.
  //                   Penempatan asrama spesifik ("Asrama Sa'ad" dll) dikelola di
  //                   SiPAKSa (/asrama-management) dan TIDAK boleh ditimpa sinkronisasi.
  //   'Non Asrama'  → kanonik non-boarder (bukan 'NON ASRAMA' yang tidak konsisten).
  // Mapping nilai baru dari Hijrah
  if (val === 'Asrama') return 'ASRAMA';
  if (val === 'Non Asrama') return 'Non Asrama';
  // Fallback legacy (jika Hijrah masih mengirim nilai lama)
  const lower = val.toLowerCase();
  if (lower === 'ya' || lower === 'yes' || lower === '1' || lower === 'asrama') return 'ASRAMA';
  if (lower === 'tidak' || lower === 'no' || lower === '0' || lower === 'non asrama' || lower === 'non_asrama') return 'Non Asrama';
  // Default untuk SMPITA/SMAITA/MTA: Asrama (sesuai aturan bisnis)
  if (tingkatUpper === 'SMPITA' || tingkatUpper === 'SMAITA' || tingkatUpper === 'MTA') return 'ASRAMA';
  // Default fallback untuk tingkat lain
  return 'Non Asrama';
}

export async function performHijrahSync(env: Env, syncType: 'all' | 'spmb' | 'students' | 'nis_only' | 'staff' = 'all') {
  const token = env.HIJRAH_TOKEN;
  if (!token) {
    throw new Error('HIJRAH_TOKEN secret belum dikonfigurasi di Cloudflare Worker');
  }
  const db = env.DB;
  const now = new Date().toISOString();

  let spmbStats = { total: 0, updated: 0 };
  let studentsStats = { total: 0, updated: 0, added: 0, withNis: 0, failed: 0 };
  let nisStats = { totalHijrahWithNis: 0, matched: 0, updated: 0, alreadySame: 0 };
  let staffStats = { totalHijrah: 0, updated: 0, added: 0, nonaktif: 0, syncedList: [] as any[] };
  // Email ortu dari pendaftaran, dipetakan ke siswa_id Hijrah; diterapkan ke
  // students setelah sinkron santri aktif agar santri baru juga terisi.
  const emailOrtuPerSiswa = new Map<string, string>();

  // ── 0. SINKRONISASI KHUSUS NIS (AMAN 100% — TIDAK MERUBAH KELAS / LEMBAGA) ──
  if (syncType === 'nis_only') {
    let siswaList: any[] = [];
    let sCursor: string | null = null;
    do {
      const sRes = await fetchHijrah('siswa', token, { limit: '50', ...(sCursor ? { cursor: sCursor } : {}) });
      siswaList.push(...(sRes.data || []));
      sCursor = sRes.pagination?.has_more ? sRes.pagination?.next_cursor || null : null;
    } while (sCursor);

    const d1Res = await db.prepare('SELECT id, hijrah_id, nama, nis, nisn, nik, nik_hijrah, nik_dapodik FROM students').all();
    const d1Rows = (d1Res.results || []) as { id: string; hijrah_id?: string; nama: string; nis?: string; nisn?: string; nik?: string; nik_hijrah?: string; nik_dapodik?: string }[];
    const d1ById = new Map<string, any>();
    const d1ByHijrahId = new Map<string, any>();
    const d1ByName = new Map<string, any>();
    const d1ByNis = new Map<string, any>();

    d1Rows.forEach(s => {
      d1ById.set(s.id, s);
      if (s.hijrah_id) d1ByHijrahId.set(s.hijrah_id, s);
      if (s.nis) d1ByNis.set(s.nis.trim(), s);
      const norm = normalizeName(s.nama);
      if (norm) d1ByName.set(norm, s);
    });

    const statements: any[] = [];
    nisStats.totalHijrahWithNis = siswaList.filter(h => h.nis).length;

    for (const hs of siswaList) {
      const hsNis = hs.nis ? hs.nis.trim() : null;
      const hsNisn = hs.nisn ? String(hs.nisn).trim() : null;
      const hsNikHijrah = hs.nik_hijrah ? String(hs.nik_hijrah).trim() : null;
      const hsNikDapodik = hs.nik_dapodik ? String(hs.nik_dapodik).trim() : null;
      const hsNik = hsNikDapodik || hsNikHijrah || null;

      // ATURAN INTEGRASI: Primary key sinkronisasi tetap gunakan "siswa.id", bukan NIK, NIS, NISN, atau nama!
      const match = d1ById.get(hs.id)
        || (hs.id && d1ByHijrahId.get(hs.id))
        || (hsNis ? d1ByNis.get(hsNis) : null)
        || d1ByName.get(normalizeName(hs.nama));

      if (match) {
        nisStats.matched++;
        const targetNik = hsNik || match.nik || null;
        statements.push(
          db.prepare(`
            UPDATE students SET
              nis = COALESCE(?1, nis),
              nisn = COALESCE(?2, nisn),
              nik_hijrah = COALESCE(?3, nik_hijrah),
              nik_dapodik = COALESCE(?4, nik_dapodik),
              nik = COALESCE(?5, nik),
              hijrah_id = COALESCE(?6, hijrah_id),
              updatedAt = ?7
            WHERE id = ?8
          `).bind(
            hsNis,
            hsNisn,
            hsNikHijrah,
            hsNikDapodik,
            targetNik,
            hs.id,
            now,
            match.id
          )
        );
        nisStats.updated++;
      }
    }

    // Execute in batches of 50
    for (let i = 0; i < statements.length; i += 50) {
      await db.batch(statements.slice(i, i + 50));
    }

    return {
      success: true,
      syncType: 'nis_only',
      nis: nisStats,
      timestamp: now
    };
  }

  // ── 1. SINKRONISASI SPMB (CALON SANTRI) ─────────────────────────────────────
  if (syncType === 'all' || syncType === 'spmb') {
    // Ambil pendaftaran dari Hijrah (menggunakan pagination loop dengan limit 30 agar sesuai kontrak API v1.1)
    let pendaftarList: any[] = [];
    let pCursor: string | null = null;
    do {
      const pRes = await fetchHijrah('pendaftaran', token, { limit: '30', ...(pCursor ? { cursor: pCursor } : {}) });
      pendaftarList.push(...(pRes.data || []));
      pCursor = pRes.pagination?.has_more ? pRes.pagination?.next_cursor || null : null;
    } while (pCursor);

    // Ambil max nomor tes yang sudah ada per lembaga di D1
    const maxMap: Record<string, number> = { SDITA: 1000, TKTA: 1000, SMPITA: 1000, SMAITA: 1000, MTA: 100 };
    let existingSpmbRows: { id: string; no_tes?: string; lembaga: string }[] = [];
    try {
      const existingSpmb = await db.prepare('SELECT id, no_tes, lembaga FROM spmb_students').all();
      existingSpmbRows = (existingSpmb.results || []) as { id: string; no_tes?: string; lembaga: string }[];
    } catch (d1Err: any) {
      console.warn('[Sync Hijrah SPMB] D1 SELECT warning:', d1Err.message);
    }
    const existingMap = new Map<string, { id: string; no_tes?: string; lembaga: string }>();

    existingSpmbRows.forEach(r => {
      existingMap.set(r.id, r);
      const match = (r.no_tes || '').match(/^([A-Za-z]+)-2027-(\d+)$/);
      if (match) {
        const prefix = match[1].toUpperCase();
        const num = parseInt(match[2], 10);
        let lemKey = prefix === 'SD' ? 'SDITA' : prefix === 'SMP' ? 'SMPITA' : prefix === 'SMA' ? 'SMAITA' : prefix;
        if (maxMap[lemKey] === undefined || num > maxMap[lemKey]) {
          maxMap[lemKey] = num;
        }
      }
    });

    const spmbStatementsList: any[] = [];

    for (const p of pendaftarList) {
      const unitId = p.unit?.id || '';
      const lembagaInfo = UNIT_LEMBAGA_MAP[unitId] || { code: 'SDITA', name: "SD Islam Tahfizh Al-Qur'an At-Tauhid" };
      const lemCode = lembagaInfo.code;

      const existing = existingMap.get(p.id);
      // Nomor tes TK memakai kode TKTA, meskipun kolom `lembaga` tetap SDITA.
      const isTkUnit = unitId === TKTA_UNIT_ID || String(p.unit?.nama || '').toUpperCase().includes('TK');
      const kodeTes = isTkUnit ? TKTA : lemCode;
      let targetNoTes = existing?.no_tes;
      if (!targetNoTes) {
        maxMap[kodeTes] = (maxMap[kodeTes] || 1000) + 1;
        const seq = String(maxMap[kodeTes]).padStart(3, '0');
        targetNoTes = `${kodeTes}-2027-${seq}`;
      }

      const ayah = p.data_sensitif?.orang_tua?.ayah;
      const ibu = p.data_sensitif?.orang_tua?.ibu;
      const namaOrtu = (ayah?.nama || ibu?.nama || '').trim();
      const kontak = p.data_sensitif?.telepon || ayah?.telepon || ibu?.telepon || '';
      const alamat = p.data_sensitif?.alamat || ayah?.alamat || ibu?.alamat || '';
      const cleanNik = String(p.data_sensitif?.nik || '').replace(/\D/g, '');
      const emailOrtu = emailOrtuUtama(p.data_sensitif?.email);
      const siswaIdHijrah = String(p.siswa_id || p.siswa?.id || '').trim();
      const idSantriHijrah = idSantriDariHijrah(p.id_santri ?? p.siswa?.id_santri);
      if (emailOrtu && siswaIdHijrah && !emailOrtuPerSiswa.has(siswaIdHijrah)) {
        emailOrtuPerSiswa.set(siswaIdHijrah, emailOrtu);
      }

      // Status asrama dari Hijrah API pendaftaran: "Asrama" | "Non Asrama" | null
      // Untuk SDITA/TK selalu Non Asrama; untuk SMP/SMA/MTA ikut nilai Hijrah
      const unitIdForAsrama = p.unit?.id || '';
      const lembagaInfoForAsrama = UNIT_LEMBAGA_MAP[unitIdForAsrama] || { code: 'SDITA', name: '' };
      const asramaValue = normalisasiAsramaHijrah(p.status_asrama, lembagaInfoForAsrama.code);

      // Infer unitName dari kode lembaga agar konsisten (Hijrah sering mengirim "SD" untuk semua unit)
      const unitNameVal = isTkUnit ? 'TK' : (() => {
        const code = lembagaInfo.code;
        if (code === 'SMPITA') return 'SMP';
        if (code === 'SMAITA') return 'SMA';
        if (code === 'MTA') return 'MTA';
        return p.unit?.nama || 'SD';
      })();

      const dataObj = {
        namaSiswa: (p.identitas?.nama || '').trim(),
        jenisKelamin: p.identitas?.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki',
        tempatLahir: p.data_sensitif?.tempat_lahir || p.data_sensitif?.tempatLahir || '',
        tanggalLahir: p.data_sensitif?.tanggal_lahir || p.data_sensitif?.tanggalLahir || '',
        nik: cleanNik,
        namaOrangTua: namaOrtu,
        kontakOrtu: kontak,
        emailOrtu: emailOrtu || '',
        alamat,
        asrama: asramaValue,
        alumni: isAlumniSekolahAsal(p.data_sensitif?.sekolah_asal) ? 'YA' : 'TIDAK',
        sekolahAsal: p.data_sensitif?.sekolah_asal?.nama || '',
        pembayaranStatus: p.pembayaran_pendaftaran?.status || 'belum_bayar',
        gelombang: p.gelombang?.nama || '',
        unitId: unitId,
        unitName: unitNameVal,
        ...(idSantriHijrah ? { idSantri: idSantriHijrah } : {}),
        hijrahSyncedAt: now
      };

      spmbStatementsList.push(
        db.prepare(`
          INSERT INTO spmb_students (
            id, no_tes, lembaga, lembaga_name, kelulusan, status, penguji,
            math_correct, hafalan_benar, nilai_akhir, catatan_penguji,
            riwayat_penyakit, pekerjaan_orangtua, data_json,
            penilaian_anak_json, penilaian_ortu_json, created_at, updated_at
          ) VALUES (
            ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18
          )
          ON CONFLICT(id) DO UPDATE SET
            -- no_tes: pertahankan yang sudah ada (jangan overwrite nomor tes yang sudah diset manual)
            no_tes = COALESCE(spmb_students.no_tes, excluded.no_tes),
            -- lembaga: SELALU ikut Hijrah (unit.id adalah sumber kebenaran), agar mismatch lembaga otomatis terkoreksi
            lembaga = excluded.lembaga,
            lembaga_name = excluded.lembaga_name,
            -- kelulusan: pakai nilai baru dari Hijrah, fallback ke yang sudah ada jika Hijrah null
            kelulusan = COALESCE(excluded.kelulusan, spmb_students.kelulusan),
            -- data identitas santri: perbarui dari Hijrah TANPA menghapus field milik aplikasi
            -- (hijrahMilestone, petugas, tanggalTes, jamTes) yang tersimpan di data_json yang sama.
            data_json = CASE
              WHEN json_valid(COALESCE(spmb_students.data_json, '{}'))
                THEN json_patch(spmb_students.data_json, excluded.data_json)
              ELSE excluded.data_json
            END,
            updated_at = excluded.updated_at
        `).bind(
          p.id,
          targetNoTes,
          lemCode,
          lembagaInfo.name,
          normalisasiKelulusanHijrah(p.status_kelulusan),
          'BELUM DIUJI',
          '',
          0, 0, 0,
          // Alamat disimpan di data_json.alamat, bukan di catatan_penguji:
          // kolom itu milik penguji (isi tangan) dan tidak boleh terisi otomatis.
          '',
          p.data_sensitif?.penyakit_pernah_diderita || '',
          ayah?.pekerjaan || ibu?.pekerjaan || '',
          JSON.stringify(dataObj),
          '{}',
          '{}',
          p.tanggal_pendaftaran || now,
          now
        )
      );

      spmbStats.updated++;
    }

    // Execute in batches of 50
    for (let i = 0; i < spmbStatementsList.length; i += 50) {
      await db.batch(spmbStatementsList.slice(i, i + 50));
    }

    try {
      const countSpmb = await db.prepare('SELECT COUNT(*) as total FROM spmb_students').first<{ total: number }>();
      spmbStats.total = countSpmb?.total || pendaftarList.length;
    } catch (_) {
      spmbStats.total = pendaftarList.length;
    }
  }

  // ── 2. SINKRONISASI SANTRI AKTIF ───────────────────────────────────────────
  if (syncType === 'all' || syncType === 'students') {
    // A. Ambil seluruh kelas dari Hijrah
    let kelasList: any[] = [];
    let kCursor: string | null = null;
    do {
      const kRes = await fetchHijrah('kelas', token, { limit: '50', ...(kCursor ? { cursor: kCursor } : {}) });
      kelasList.push(...(kRes.data || []));
      kCursor = kRes.pagination?.has_more ? kRes.pagination?.next_cursor || null : null;
    } while (kCursor);

    // B. Ambil siswa untuk masing-masing kelas (pembagian rombel + status asrama)
    const studentClassMap: Record<string, { kelasNama: string; tingkat: string; statusAsrama?: string }> = {};
    for (let i = 0; i < kelasList.length; i += 6) {
      const batch = kelasList.slice(i, i + 6);
      await Promise.all(batch.map(async k => {
        try {
          const res = await fetchHijrah(`kelas/${k.id}/siswa`, token, { limit: '100' });
          const students = res.data || [];
          const tingkat = kodeTingkatSantri(k.departemen_id);
          for (const s of students) {
            studentClassMap[s.id] = {
              kelasNama: k.nama,
              tingkat,
              statusAsrama: s.status_asrama  // Endpoint /kelas/{id}/siswa menyediakan field ini
            };
          }
        } catch (_) {}
      }));
    }

    // C. Ambil seluruh siswa dari Hijrah
    let siswaList: any[] = [];
    let sCursor: string | null = null;
    do {
      const sRes = await fetchHijrah('siswa', token, { limit: '50', ...(sCursor ? { cursor: sCursor } : {}) });
      siswaList.push(...(sRes.data || []));
      sCursor = sRes.pagination?.has_more ? sRes.pagination?.next_cursor || null : null;
    } while (sCursor);

    // D. Ambil data santri existing dari D1
    let d1Rows: {
      id: string; hijrah_id?: string; nama: string; nis?: string; nisn?: string;
      nik?: string; nik_hijrah?: string; nik_dapodik?: string; kelas: string;
      tingkat: string; status: string; id_santri?: string | null;
      tanggalLahir?: string | null; tempatLahir?: string | null;
      alamat?: string | null; namaAyah?: string | null; namaIbu?: string | null; hpOrtu?: string | null;
    }[] = [];
    try {
      const d1Res = await db.prepare(
        'SELECT id, hijrah_id, nama, nis, nisn, nik, nik_hijrah, nik_dapodik, kelas, tingkat, status, id_santri, tanggalLahir, tempatLahir, alamat, namaAyah, namaIbu, hpOrtu FROM students'
      ).all();
      d1Rows = (d1Res.results || []) as any[];
    } catch (d1Err: any) {
      console.warn('[Sync Hijrah Students] D1 SELECT warning:', d1Err.message);
    }

    // Nomor urut ID Santri yang sudah terpakai — dipakai saat menambah santri baru
    const idSantriMaxMap = maxSequencesByPrefix(d1Rows.map(r => r.id_santri));
    const idSantriPerSantri = new Map<string, string>();
    const catatIdSantri = (idSantri: string, studentId: string) => {
      const normalized = idSantriDariHijrah(idSantri);
      if (!normalized) return;
      idSantriPerSantri.set(normalized, studentId);
      const match = normalized.match(/^(\d{2}\.\d{2}\.)(\d{3,4})$/);
      if (!match) return;
      const seq = parseInt(match[2], 10);
      if (seq > (idSantriMaxMap.get(match[1]) ?? 0)) idSantriMaxMap.set(match[1], seq);
    };
    d1Rows.forEach(s => {
      if (s.id_santri) catatIdSantri(s.id_santri, s.id);
    });

    const d1ById = new Map<string, any>();
    const d1ByHijrahId = new Map<string, any>();
    const d1ByNis = new Map<string, any>();
    const d1ByName = new Map<string, any>();

    d1Rows.forEach(s => {
      d1ById.set(s.id, s);
      if (s.hijrah_id) d1ByHijrahId.set(s.hijrah_id, s);
      if (s.nis) d1ByNis.set(s.nis.trim(), s);
      const norm = normalizeName(s.nama);
      if (norm) d1ByName.set(norm, s);
    });

    // E. Update & Insert
    for (const hs of siswaList) {
      const hsNis = hs.nis ? hs.nis.trim() : null;
      const hsNisn = hs.nisn ? String(hs.nisn).trim() : (hs.data_sensitif?.nisn ? String(hs.data_sensitif.nisn).trim() : null);
      const hsNikHijrah = hs.nik_hijrah ? String(hs.nik_hijrah).trim() : null;
      const hsNikDapodik = hs.nik_dapodik ? String(hs.nik_dapodik).trim() : null;
      const hsNik = hsNikDapodik || hsNikHijrah || hs.nik || (hs.data_sensitif?.nik ? String(hs.data_sensitif.nik).trim() : null);
      const ds = hs.data_sensitif || {};
      const ayah = ds.orang_tua?.ayah || {};
      const ibu = ds.orang_tua?.ibu || {};
      const hsTempatLahir = rapikanTempatLahir(
        hs.tempat_lahir ?? hs.tempatLahir ?? ds.tempat_lahir ?? ds.tempatLahir ?? null
      );
      const hsTanggalLahir = hs.tanggal_lahir ?? hs.tanggalLahir ?? ds.tanggal_lahir ?? ds.tanggalLahir ?? null;
      const hsAlamat = ds.alamat || ayah.alamat || ibu.alamat || hs.alamat || null;
      const hsNamaAyah = ayah.nama || hs.nama_ayah || hs.namaAyah || null;
      const hsNamaIbu = ibu.nama || hs.nama_ibu || hs.namaIbu || null;
      const hsHpOrtu = ds.telepon || ayah.telepon || ibu.telepon || hs.telepon || hs.no_hp || hs.hp_ortu || null;
      const hsNormName = normalizeName(hs.nama);
      const hsJk = hs.jenis_kelamin || null;
      const hsIdSantri = idSantriDariHijrah(hs.id_santri);
      const classInfo = studentClassMap[hs.id];
      const targetKelas = classInfo?.kelasNama || '';
      const targetTingkat = classInfo?.tingkat || kodeTingkatSantri(hs.unit?.id);
      // Baca status_asrama: prioritas dari /siswa, fallback dari /kelas/{id}/siswa
      const rawAsrama = hs.status_asrama ?? classInfo?.statusAsrama;
      const effectiveDormitory = normalisasiAsramaHijrah(rawAsrama, targetTingkat);
      
      // Debug logging untuk kelas 7A
      if (targetKelas === '7A') {
        console.log(`[Sync Hijrah Students] Siswa ${hs.nama} (${hs.id}): status_asrama=${hs.status_asrama}, classInfo.statusAsrama=${classInfo?.statusAsrama}, rawAsrama=${rawAsrama}, effectiveDormitory=${effectiveDormitory}`);
      }

      // ATURAN INTEGRASI: Primary key sinkronisasi tetap gunakan "siswa.id", bukan NIK, NIS, NISN, atau nama!
      const match = d1ById.get(hs.id)
        || (hs.id && d1ByHijrahId.get(hs.id))
        || (hsNis ? d1ByNis.get(hsNis) : null)
        || d1ByName.get(hsNormName);

      if (match) {
        // Tentukan status yang tepat
        let newStatus = match.status;
        if (hs.status === 'keluar') {
          newStatus = 'Keluar';
        } else if (targetKelas.startsWith('CALON') || match.kelas.startsWith('CALON')) {
          newStatus = 'Calon';
        } else if (match.status !== 'Lulus' && hs.status === 'aktif') {
          newStatus = 'Aktif';
        }

        const effectiveNis = hsNis || match.nis || null;
        const effectiveNisn = hsNisn || match.nisn || null;
        const effectiveNikHijrah = hsNikHijrah || match.nik_hijrah || null;
        const effectiveNikDapodik = hsNikDapodik || match.nik_dapodik || null;
        const effectiveNik = hsNik || effectiveNikDapodik || effectiveNikHijrah || match.nik || null;
        const effectiveKelas = targetKelas || match.kelas;
        const effectiveTingkat = targetTingkat || match.tingkat;
        const effectiveTanggalLahir = selaraskanTanggalLahir(hsTanggalLahir ?? match.tanggalLahir ?? null, effectiveNik);
        const effectiveTempatLahir = hsTempatLahir || rapikanTempatLahir(match.tempatLahir) || null;
        const pemilikIdSantri = hsIdSantri ? idSantriPerSantri.get(hsIdSantri) : undefined;
        const targetIdSantri = hsIdSantri && (!pemilikIdSantri || pemilikIdSantri === match.id)
          ? hsIdSantri
          : null;

        try {
          await db.prepare(`
            UPDATE students SET
              nis = COALESCE(?1, nis),
              nisn = COALESCE(?2, nisn),
              nik_hijrah = COALESCE(?3, nik_hijrah),
              nik_dapodik = COALESCE(?4, nik_dapodik),
              nik = COALESCE(?5, nik),
              hijrah_id = COALESCE(?6, hijrah_id),
              jenisKelamin = COALESCE(?7, jenisKelamin),
              kelas = CASE WHEN ?8 != '' THEN ?8 ELSE kelas END,
              tingkat = CASE WHEN ?9 != '' THEN ?9 ELSE tingkat END,
              status = ?10,
              dormitory = CASE 
                WHEN ?13 = 'ASRAMA' THEN 
                  CASE WHEN dormitory = 'Non Asrama' OR dormitory IS NULL OR dormitory = '' THEN 'Asrama' ELSE dormitory END
                ELSE ?13 
              END,
              tempatLahir = COALESCE(?14, tempatLahir),
              tanggalLahir = COALESCE(?15, tanggalLahir),
              alamat = COALESCE(?16, alamat),
              namaAyah = COALESCE(?17, namaAyah),
              namaIbu = COALESCE(?18, namaIbu),
              hpOrtu = COALESCE(?19, hpOrtu),
              id_santri = COALESCE(?20, id_santri),
              updatedAt = ?11
            WHERE id = ?12
          `).bind(
            effectiveNis,
            effectiveNisn,
            effectiveNikHijrah,
            effectiveNikDapodik,
            effectiveNik,
            hs.id,
            hsJk,
            effectiveKelas,
            effectiveTingkat,
            newStatus,
            now,
            match.id,
            effectiveDormitory,
            effectiveTempatLahir,
            effectiveTanggalLahir,
            hsAlamat,
            hsNamaAyah,
            hsNamaIbu,
            hsHpOrtu,
            targetIdSantri
          ).run();
          if (targetIdSantri) {
            const oldIdSantri = idSantriDariHijrah(match.id_santri);
            if (oldIdSantri && idSantriPerSantri.get(oldIdSantri) === match.id) {
              idSantriPerSantri.delete(oldIdSantri);
            }
            catatIdSantri(targetIdSantri, match.id);
            match.id_santri = targetIdSantri;
          }
          studentsStats.updated++;
        } catch (err: any) {
          console.warn(`[Sync Hijrah Students] Gagal update ${match.id}:`, err?.message || err);
          studentsStats.failed++;
        }
      } else {
        // Santri baru yang ada di Hijrah tapi belum tercatat di D1
        // SKIP calon santri SPMB (kelas kosong) — mereka hanya di tabel pendaftaran
        if (!targetKelas || targetKelas.trim() === '') {
          continue;
        }
        
        const initialStatus = hs.status === 'keluar' ? 'Keluar' : (targetKelas.startsWith('CALON') ? 'Calon' : 'Aktif');
        const pemilikIdSantri = hsIdSantri ? idSantriPerSantri.get(hsIdSantri) : undefined;
        const newIdSantri = hsIdSantri && (!pemilikIdSantri || pemilikIdSantri === hs.id)
          ? hsIdSantri
          : nextIdSantriFromMaxMap(
              { tingkat: targetTingkat, kelas: targetKelas, angkatan: hs.angkatan ?? null },
              idSantriMaxMap
            );
        catatIdSantri(newIdSantri, hs.id);
        try {
          await db.prepare(`
            INSERT INTO students (
              id, hijrah_id, nama, nis, nisn, nik_hijrah, nik_dapodik, nik, jenisKelamin, kelas, tingkat,
              angkatan, namaHalaqah, guruHalaqah, totalHafalan, targetJuz,
              dormitory, points, tempatLahir, tanggalLahir, alamat,
              namaAyah, namaIbu, hpOrtu, nfcUid, id_santri, noTes, status, createdAt, updatedAt
            ) VALUES (
              ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11,
              NULL, NULL, NULL, 0, NULL,
              ?12, 0, ?13, ?14, ?15,
              ?16, ?17, ?18, NULL, ?19, NULL, ?20, ?21, ?22
            )
            ON CONFLICT(id) DO UPDATE SET
              hijrah_id = COALESCE(excluded.hijrah_id, students.hijrah_id),
              nis = COALESCE(excluded.nis, students.nis),
              nisn = COALESCE(excluded.nisn, students.nisn),
              nik_hijrah = COALESCE(excluded.nik_hijrah, students.nik_hijrah),
              nik_dapodik = COALESCE(excluded.nik_dapodik, students.nik_dapodik),
              nik = COALESCE(excluded.nik, students.nik),
              kelas = CASE WHEN excluded.kelas != '' THEN excluded.kelas ELSE students.kelas END,
              tingkat = CASE WHEN excluded.tingkat != '' THEN excluded.tingkat ELSE students.tingkat END,
              dormitory = COALESCE(excluded.dormitory, students.dormitory),
              tempatLahir = COALESCE(excluded.tempatLahir, students.tempatLahir),
              tanggalLahir = COALESCE(excluded.tanggalLahir, students.tanggalLahir),
              alamat = COALESCE(excluded.alamat, students.alamat),
              namaAyah = COALESCE(excluded.namaAyah, students.namaAyah),
              namaIbu = COALESCE(excluded.namaIbu, students.namaIbu),
              hpOrtu = COALESCE(excluded.hpOrtu, students.hpOrtu),
              status = excluded.status,
              updatedAt = excluded.updatedAt
          `).bind(
            hs.id,
            hs.id,
            hs.nama,
            hsNis,
            hsNisn,
            hsNikHijrah,
            hsNikDapodik,
            hsNik,
            hsJk,
            targetKelas,
            targetTingkat,
            effectiveDormitory === 'ASRAMA' ? 'Asrama' : effectiveDormitory,
            hsTempatLahir,
            selaraskanTanggalLahir(hsTanggalLahir, hsNik),
            hsAlamat,
            hsNamaAyah,
            hsNamaIbu,
            hsHpOrtu,
            newIdSantri,
            initialStatus,
            hs.created_at || now,
            now
          ).run();
          studentsStats.added++;
        } catch (err: any) {
          console.warn(`[Sync Hijrah Students] Gagal tambah ${hs.id}:`, err?.message || err);
          studentsStats.failed++;
        }
      }
    }

    try {
      const countRes = await db.prepare('SELECT COUNT(*) as total, COUNT(nis) as with_nis FROM students').first<{ total: number; with_nis: number }>();
      studentsStats.total = countRes?.total || siswaList.length;
      studentsStats.withNis = countRes?.with_nis || siswaList.length;
    } catch (_) {
      studentsStats.total = siswaList.length;
      studentsStats.withNis = siswaList.filter(s => Boolean(s.nis)).length;
    }
  }

  // ── 2b. EMAIL ORTU DARI PENDAFTARAN → students.emailOrtu ───────────────────
  // Email ini dipakai /api/wali-login-links untuk mengenali saudara satu
  // keluarga walau nomor HP ortu berbeda. Kolom baru ada setelah migrasi 090.
  if ((syncType === 'all' || syncType === 'spmb') && emailOrtuPerSiswa.size > 0) {
    let kolomEmailAda = true;
    try {
      await db.prepare('SELECT emailOrtu FROM students LIMIT 1').all();
    } catch {
      kolomEmailAda = false;
    }
    if (kolomEmailAda) {
      const emailStatements: D1PreparedStatement[] = [];
      for (const [siswaIdHijrah, email] of emailOrtuPerSiswa.entries()) {
        emailStatements.push(
          db.prepare(`
            UPDATE students SET emailOrtu = ?1, updatedAt = ?2
            WHERE (hijrah_id = ?3 OR id = ?3)
              AND LOWER(COALESCE(emailOrtu, '')) != LOWER(?1)
          `).bind(email, now, siswaIdHijrah)
        );
      }
      for (let i = 0; i < emailStatements.length; i += 50) {
        try {
          await db.batch(emailStatements.slice(i, i + 50));
        } catch (err: any) {
          console.warn('[Sync Hijrah SPMB] Gagal menyimpan emailOrtu:', err.message);
        }
      }
    }
  }

function isDummyEmail(email?: string | null): boolean {
  if (!email) return true;
  const e = email.toLowerCase().trim();
  return e.endsWith('@icentre.id') || e.endsWith('@ict.com') || e.endsWith('@ict.id') || e.endsWith('@ortu.icentre.id');
}

/** Setiap tabel yang menyimpan staff_id harus ikut dipindah sebelum baris
 *  duplikatnya dihapus. Kalau tidak, orangnya selamat tapi riwayat kerjanya
 *  jadi yatim — menimpa Baginda & Desi Maulina, Oktober 2026: 6 tautan halaqah
 *  dan 58 baris snapshot ikut kehilangan induk. */
const TABEL_WARISAN_STAF = [
  'guru_halaqah', 'guru_tahfizh_harian', 'guru_penulis_uid', 'guru_nama_alias',
  'guru_pengecualian', 'guru_tindakan', 'guru_sanggahan', 'akses_oleh_pengguna',
];

function statementsWarisanStaf(db: D1Database, idLama: string, idBaru: string): D1PreparedStatement[] {
  const out: D1PreparedStatement[] = [];
  for (const tbl of TABEL_WARISAN_STAF) {
    // UPDATE OR IGNORE menyisakan baris yang menabrak UNIQUE (tanggal atau
    // kelompok yang sudah ada di baris primer); DELETE di bawahnya membuang
    // sisa itu supaya id lama benar-benar tidak bersanak.
    out.push(db.prepare(`UPDATE OR IGNORE ${tbl} SET staff_id = ? WHERE staff_id = ?`).bind(idBaru, idLama));
    out.push(db.prepare(`DELETE FROM ${tbl} WHERE staff_id = ?`).bind(idLama));
  }
  return out;
}

// ── 3. SINKRONISASI PEGAWAI & STAF ──────────────────────────────────────────
  if (syncType === 'all' || syncType === 'staff') {
    let pegawaiList: any[] = [];
    let pCursor: string | null = null;
    do {
      const pRes = await fetchHijrah('pegawai', token, { limit: '50', ...(pCursor ? { cursor: pCursor } : {}) });
      pegawaiList.push(...(pRes.data || []));
      pCursor = pRes.pagination?.has_more ? pRes.pagination?.next_cursor || null : null;
    } while (pCursor);

    staffStats.totalHijrah = pegawaiList.length;

    let d1StaffRows: any[] = [];
    try {
      const d1StaffRes = await db.prepare('SELECT * FROM authorized_staff').all();
      d1StaffRows = (d1StaffRes.results || []) as any[];
    } catch (d1Err: any) {
      console.warn('[Sync Hijrah Staff] D1 SELECT warning:', d1Err.message);
    }

    const activeHijrahIds = new Set<string>();
    const idsToDelete = new Set<string>();
    const warisanKe = new Map<string, string>();

    for (const hp of pegawaiList) {
      activeHijrahIds.add(hp.id);
      const hpNip = niyBersih(hp.nip) || null;
      const hpNama = (hp.nama || '').trim();
      const normName = normalizeName(hpNama);
      const hpGender = hp.jenis_kelamin === 'P' ? 'Akhwat' : (hp.jenis_kelamin === 'L' ? 'Ikhwan' : null);
      const unitInfo = UNIT_LEMBAGA_MAP[hp.unit?.id] || { code: 'SDITA' };
      const lemCode = unitInfo.code;
      const dutyLocation = lemCode === 'SDITA' ? 'SDITA' : 'Ponpes IC At Tauhid';
      const hpStatus = hp.status === 'aktif' ? 'aktif' : 'nonaktif';

      const jabatanRaw = (hp.jabatan || '').trim();
      const jLower = jabatanRaw.toLowerCase();
      let position = 'Guru';
      let role = 'guru';

      if (jLower.includes('tahfidz') || jLower.includes('tahfizh')) {
        position = 'Guru Tahfizh';
        role = 'guru_tahfidz';
      } else if (jLower.includes('wali kelas')) {
        position = 'Wali Kelas';
        role = 'wali_kelas';
      } else if (jLower.includes('kepala')) {
        position = 'Kepala Sekolah';
        role = 'kepala_sekolah';
      } else if (jLower.includes('musyrif')) {
        position = 'Musyrif';
        role = 'musyrif';
      } else if (jLower.includes('tu') || jLower.includes('tata usaha') || jLower.includes('administrasi')) {
        position = 'TU';
        role = 'tu';
      } else if (jLower.includes('kurikulum')) {
        position = 'Kurikulum';
        role = 'kurikulum';
      } else if (jLower.includes('kesiswaan')) {
        position = 'Kesiswaan';
        role = 'kesiswaan';
      } else if (jabatanRaw && jabatanRaw !== '-') {
        position = jabatanRaw;
      }

      // Cari semua kandidat yang cocok di D1. Baris ber-NIY lain bukan milik
      // pegawai ini; NIY yang sama pun harus didukung nama yang cocok agar
      // NIP yang salah tempel di baris guru lain tidak mengklaim baris itu.
      const matchingRows = d1StaffRows.filter(s => cocokStafHijrah({ id: hp.id, name: hpNama, nip: hpNip }, s));

      // Pilih primary record: utamakan id Hijrah, lalu nama bersih yang persis
      // sama (dahulukan yang beremail asli), baru baris lain yang cocok.
      const cleanHp = cleanStaffName(hpNama);
      const exactMatch = matchingRows.find(s => s.id === hp.id)
        || (hpNip ? matchingRows.find(s => niyBersih(s.niy) === hpNip && cleanStaffName(s.name) === cleanHp) : undefined)
        || matchingRows.find(s => cleanStaffName(s.name) === cleanHp && !isDummyEmail(s.email))
        || matchingRows.find(s => cleanStaffName(s.name) === cleanHp)
        || (hpNip ? matchingRows.find(s => niyBersih(s.niy) === hpNip) : undefined)
        || matchingRows.find(s => !isDummyEmail(s.email));
      let primaryMatch = exactMatch || matchingRows[0];

      if (primaryMatch) {
        // Tandai duplicate rows lainnya untuk dihapus — hanya baris yang
        // nama bersihnya sama dan NIY-nya tidak bertabrakan; nama mirip atau
        // NIY yang sama tanpa nama cocok bukan bukti orang yang sama.
        matchingRows.forEach(duplicate => {
          if (duplicate.id !== primaryMatch.id && identitasStafSama(duplicate, primaryMatch)) {
            idsToDelete.add(duplicate.id);
            warisanKe.set(duplicate.id, primaryMatch.id);
          }
        });

        // ATURAN MUTLAK (.agents/AGENTS.md): Pertahankan gelar resmi & editan nama guru!
        const existingName = (primaryMatch.name || '').trim();
        const existingHasTitle = existingName.includes(',') || /\b(s|m|dr|lc|a)\.[a-z]+/i.test(existingName);
        const finalName = existingHasTitle ? existingName : (hpNama || existingName);

        // Tentukan email & role akhir (pertahankan email asli & role khusus seperti admin/TU!)
        const finalEmail = !isDummyEmail(primaryMatch.email)
          ? primaryMatch.email
          : (matchingRows.find(s => !isDummyEmail(s.email))?.email || (!isDummyEmail(hp.email) ? hp.email : primaryMatch.email) || `${normName.replace(/\s+/g, '.').slice(0, 30) || hpNip || hp.id}@icentre.id`);

        const privilegedRoles = ['admin', 'super_admin', 'superadmin', 'tu', 'tata_usaha', 'tata usaha', 'kepala_sekolah', 'kepala sekolah'];
        const existingRoleLower = (primaryMatch.role || '').toLowerCase().trim();
        const finalRole = privilegedRoles.includes(existingRoleLower) ? primaryMatch.role : role;
        const finalPosition = privilegedRoles.includes(existingRoleLower) ? primaryMatch.position : position;

        try {
          await db.prepare(`
            UPDATE authorized_staff SET
              name = ?1,
              email = ?2,
              position = ?3,
              role = ?4,
              institution = ?5,
              duty_location = ?6,
              gender = COALESCE(?7, gender),
              niy = COALESCE(?8, niy),
              status = ?9,
              updated_at = ?10
            WHERE id = ?11
          `).bind(
            finalName,
            finalEmail,
            finalPosition,
            finalRole,
            lemCode,
            dutyLocation,
            hpGender,
            hpNip,
            hpStatus,
            now,
            primaryMatch.id
          ).run();
        } catch (_) {}

        staffStats.updated++;
        staffStats.syncedList.push({
          id: primaryMatch.id,
          name: finalName,
          email: finalEmail,
          position: finalPosition,
          role: finalRole,
          institution: lemCode,
          dutyLocation,
          gender: hpGender || primaryMatch.gender,
          niy: hpNip || niyBersih(primaryMatch.niy) || null,
          status: hpStatus
        });
      } else {
        const cleanSlug = normName.replace(/\s+/g, '.').slice(0, 30);
        const fallbackEmail = `${cleanSlug || hpNip || hp.id}@icentre.id`;

        try {
          await db.prepare(`
            INSERT INTO authorized_staff (
              id, name, email, role, position, institution, duty_location,
              gender, phone_number, niy, auth_uid, source, status, created_at, updated_at
            ) VALUES (
              ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, NULL, ?9, NULL, 'hijrah_api', ?10, ?11, ?12
            )
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              position = excluded.position,
              institution = excluded.institution,
              status = excluded.status,
              updated_at = excluded.updated_at
          `).bind(
            hp.id,
            hpNama,
            fallbackEmail,
            role,
            position,
            lemCode,
            dutyLocation,
            hpGender,
            hpNip,
            hpStatus,
            hp.created_at || now,
            now
          ).run();
          staffStats.added++;
          staffStats.syncedList.push({
          id: hp.id,
          name: hpNama,
          email: fallbackEmail,
          position,
          role,
          institution: lemCode,
          dutyLocation,
          gender: hpGender,
          niy: hpNip,
          status: hpStatus
          });
        } catch (err: any) {
          console.error('[Sync Hijrah Staff] INSERT authorized_staff gagal:', hpNama, err.message);
        }
      }
    }

    // Hapus duplikat dari D1 jika ada
    if (idsToDelete.size > 0) {
      console.log(`[Sync Hijrah Staff] Deleting ${idsToDelete.size} duplicate staff rows in D1...`);
      for (const idDel of idsToDelete) {
        try {
          const pewaris = warisanKe.get(idDel);
          if (pewaris) await db.batch(statementsWarisanStaf(db, idDel, pewaris));
          await db.prepare('DELETE FROM authorized_staff WHERE id = ?').bind(idDel).run();
        } catch (_) {}
      }
    }

    // ── 4. OTOMATIS BERSIHKAN & GABUNGKAN DUPLIKAT PEGAWAI DI D1 ──────────────────
    try {
      const allStaffRes = await db.prepare('SELECT * FROM authorized_staff').all();
      const allRows = (allStaffRes.results || []) as any[];
      
      // Group by clean name
      const nameGroups = new Map<string, any[]>();
      for (const row of allRows) {
        const clean = cleanStaffName(row.name);
        if (!clean) continue;
        if (!nameGroups.has(clean)) nameGroups.set(clean, []);
        nameGroups.get(clean)!.push(row);
      }

      const cleanupStatements: any[] = [];

      for (const [_cleanKey, group] of nameGroups.entries()) {
        if (group.length <= 1) continue;

        // Nama persis sama belum tentu orang yang sama. Bila NIY-nya berbeda
        // nyata, jangan digabung — biarkan admin memutuskan. Placeholder seperti
        // "-" dianggap kosong, bukan NIY yang bertabrakan.
        const niyUnik = new Set(group.map(s => niyBersih(s.niy)).filter(Boolean));
        if (niyUnik.size > 1) continue;

        // Pilih primary: prioritaskan yang punya email asli + NIY nyata, atau punya auth_uid,
        // atau yang ada NIP/NIY nyata (bukan placeholder seperti "-").
        const primary = group.find(s => !isDummyEmail(s.email) && niyBersih(s.niy))
          || group.find(s => s.auth_uid)
          || group.find(s => niyBersih(s.niy))
          || group.find(s => !isDummyEmail(s.email))
          || group[0];
        const realEmail = group.find(s => !isDummyEmail(s.email))?.email || primary.email || null;
        const bestNiy = group.map(s => niyBersih(s.niy)).find(Boolean) || niyBersih(primary.niy) || null;
        const bestName = group.find(s => s.name && String(s.name).includes(','))?.name || primary.name || null;

        // 1. Pindahkan anak baris duplikat ke primary, baru hapus duplikatnya
        //    agar UNIQUE constraint (NIY/email) tidak error dan riwayat kerja
        //    guru tidak tertinggal menunjuk id mati.
        for (const dup of group) {
          if (dup.id !== primary.id) {
            cleanupStatements.push(...statementsWarisanStaf(db, dup.id, primary.id));
            cleanupStatements.push(
              db.prepare('DELETE FROM authorized_staff WHERE id = ?').bind(dup.id)
            );
          }
        }

        // 2. Kemudian update primary record dengan NIP/NIY & email asli
        cleanupStatements.push(
          db.prepare(`
            UPDATE authorized_staff SET
              name = COALESCE(?1, name),
              email = COALESCE(?2, email),
              niy = COALESCE(?3, niy),
              updated_at = ?4
            WHERE id = ?5
          `).bind(bestName, realEmail, bestNiy, now, primary.id)
        );
      }

      if (cleanupStatements.length > 0) {
        console.log(`[Sync Hijrah Staff Cleanup] Executing ${cleanupStatements.length} cleanup statements...`);
        for (let i = 0; i < cleanupStatements.length; i += 50) {
          await db.batch(cleanupStatements.slice(i, i + 50));
        }
      }
    } catch (cleanErr: any) {
      console.warn('[Sync Hijrah Staff Cleanup] Error:', cleanErr.message);
    }

    if (d1StaffRows.length > 0) {
      for (const s of d1StaffRows) {
        if (s.id && !activeHijrahIds.has(s.id) && s.source === 'hijrah_api') {
          try {
            await db.prepare("UPDATE authorized_staff SET status = 'nonaktif', updated_at = ? WHERE id = ?").bind(now, s.id).run();
          } catch (_) {}
          staffStats.nonaktif++;
        }
      }
    }
  }

  return {
    success: true,
    spmb: spmbStats,
    students: studentsStats,
    staff: staffStats,
    timestamp: now
  };
}

export async function handleSyncHijrah(request: Request, env: Env, corsHeaders: Headers, user: DecodedToken | null): Promise<Response> {
  if (request.method.toUpperCase() !== 'POST') {
    return error('Method tidak didukung (harus POST)', 405, corsHeaders);
  }
  if (!user) {
    return error('Unauthorized: Login diperlukan untuk sinkronisasi Hijrah', 401, corsHeaders);
  }

  try {
    let body: { type?: 'all' | 'spmb' | 'students' | 'nis_only' | 'staff' } = {};
    try {
      body = await request.json();
    } catch (_) {}

    const url = new URL(request.url);
    const syncType = (url.searchParams.get('type') || body.type || 'all') as any;
    const result = await performHijrahSync(env, syncType);

    return json({
      ok: true,
      message: 'Sinkronisasi dengan Hijrah At-Tauhid API berhasil!',
      data: result
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[Sync Hijrah] Error:', err);
    const upstreamStatus = Number(err?.status);
    const responseStatus = upstreamStatus >= 400 && upstreamStatus < 500 ? 502 : 500;
    return error(`Gagal sinkronisasi Hijrah: ${err.message}`, responseStatus, corsHeaders);
  }
}
