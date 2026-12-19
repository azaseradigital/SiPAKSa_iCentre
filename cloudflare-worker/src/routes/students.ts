/**
 * routes/students.ts
 * CRUD endpoints untuk data santri
 *
 * GET    /api/students                   — list (filter: tingkat, kelas, status, dormitory, guru, search, limit, offset)
 * GET    /api/students/:id               — detail satu santri
 * GET    /api/students/by-nfc/:uid       — lookup by NFC UID
 * GET    /api/students/by-phone/:phone   — lookup by nomor HP ortu
 * POST   /api/students                   — tambah santri baru
 * PUT    /api/students/:id               — update lengkap
 * PATCH  /api/students/:id               — update partial (points, halaqah, status, dll)
 * DELETE /api/students/:id               — hapus santri (hard delete, admin only)
 * POST   /api/students/bulk-patch        — update satu set field ke banyak santri
 *
 * Sejak 2026-10-23 semua jalur BACA butuh sesi login: dulu endpoint ini publik
 * dan `SELECT *`, sehingga NIK, tanggal lahir, no. HP ortu dan alamat seluruh
 * santri bisa diunduh siapa pun dari internet. Staf melihat data penuh; wali
 * hanya anak yang tertaut dengan akunnya dan tanpa NIK/NFC. Tulis juga tidak
 * lagi dikecualikan dari gerbang login (lihat src/index.ts).
 *
 * Sejak 2026-10-24 `x-api-key` membuka kembali jalur BACA untuk integrasi
 * backend (Hijrah butuh pemetaan ID Santri) tetapi hanya kolom non-identitas:
 * id, nama, nis, nisn, id_santri, tingkat, kelas, status, angkatan,
 * jenisKelamin, updatedAt. NFC/HP-ortu tetap khusus staf login, dan semua jalur
 * tulis tetap menolak kunci.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { isStaffRole, resolveUserRole } from '../rbac';
import { normalisirHp, nomorOrtuTercatat } from './user-profiles';
import {
  CURRENT_ACADEMIC_YEAR,
  buildIdSantriPrefix,
  generateNextIdSantri,
  maxSequencesByPrefix,
  nextIdSantriFromMaxMap,
  type IdSantriSource,
} from '../lib/id-santri';
import { rapikanTempatLahir, selaraskanTanggalLahir, tanggalLahirDariIsianManual } from '../lib/tanggal-lahir';

// ─── Student type ─────────────────────────────────────────────────────────────

export interface Student {
  id: string;
  hijrah_id?: string | null;
  nama: string;
  nis?: string | null;
  nisn?: string | null;
  nik?: string | null;
  nik_hijrah?: string | null;
  nik_dapodik?: string | null;
  jenisKelamin?: string | null;
  kelas: string;
  tingkat: string;
  angkatan?: string | null;
  namaHalaqah?: string | null;
  guruHalaqah?: string | null;
  totalHafalan?: number | null;
  targetJuz?: number | null;
  dormitory: string;
  points: number;
  tempatLahir?: string | null;
  tanggalLahir?: string | null;
  alamat?: string | null;
  namaAyah?: string | null;
  namaIbu?: string | null;
  hpOrtu?: string | null;
  emailOrtu?: string | null;
  nfcUid?: string | null;
  id_santri?: string | null;
  noTes?: string | null;
  status: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

// ─── Format ringkas untuk sinkron Mutaaba'ah / data-tahfidz.pages.dev ─────────
export interface SetoranSantri {
  santriId: string;          // unique id untuk sinkron (id_santri > nis > nisn > id)
  id: string;                // firestore doc id
  id_santri?: string | null;
  nama: string;
  nis?: string | null;
  nisn?: string | null;
  jenisKelamin?: string | null;
  kelas: string;
  jenjang: string;           // SDITA / SMPITA / SMAITA / MTA
  guruHalaqah?: string | null;
  namaHalaqah?: string | null;
  totalHafalan?: number | null;
  targetJuz?: number | null;
  dormitory: string;
  points: number;
  status: string;
  updatedAt?: string | null;
}

// ─── Row mapper ───────────────────────────────────────────────────────────────

export function rowToStudent(row: Record<string, unknown>): Student {
  return {
    id:            row.id as string,
    hijrah_id:     row.hijrah_id as string | null,
    nama:          row.nama as string,
    nis:           row.nis as string | null,
    nisn:          row.nisn as string | null,
    nik:           row.nik as string | null,
    nik_hijrah:    row.nik_hijrah as string | null,
    nik_dapodik:   row.nik_dapodik as string | null,
    jenisKelamin:  row.jenisKelamin as string | null,
    kelas:         row.kelas as string,
    tingkat:       row.tingkat as string,
    angkatan:      row.angkatan as string | null,
    namaHalaqah:   row.namaHalaqah as string | null,
    guruHalaqah:   row.guruHalaqah as string | null,
    totalHafalan:  row.totalHafalan as number | null,
    targetJuz:     row.targetJuz as number | null,
    dormitory:     row.dormitory as string,
    points:        row.points as number,
    tempatLahir:   row.tempatLahir as string | null,
    tanggalLahir:  row.tanggalLahir as string | null,
    alamat:        row.alamat as string | null,
    namaAyah:      row.namaAyah as string | null,
    namaIbu:       row.namaIbu as string | null,
    hpOrtu:        row.hpOrtu as string | null,
    emailOrtu:     (row.emailOrtu as string | null) ?? null,
    nfcUid:        row.nfcUid as string | null,
    id_santri:     row.id_santri as string | null,
    noTes:         row.noTes as string | null,
    status:        row.status as string,
    createdAt:     row.createdAt as string | null,
    updatedAt:     row.updatedAt as string | null,
  };
}

// ─── ID Santri helpers ────────────────────────────────────────────────────────

/**
 * Ambil daftar ID Santri yang sudah dipakai. Bila `prefix` diberikan
 * (mis. "26.02."), query dibatasi ke prefix tersebut.
 */
async function loadExistingIdSantri(env: Env, prefix?: string): Promise<string[]> {
  const where = "TRIM(COALESCE(id_santri, '')) != ''";
  const sql = prefix
    ? `SELECT id_santri FROM students WHERE ${where} AND id_santri LIKE ?`
    : `SELECT id_santri FROM students WHERE ${where}`;
  const stmt = prefix ? env.DB.prepare(sql).bind(`${prefix}%`) : env.DB.prepare(sql);
  const { results } = await stmt.all();
  return ((results as { id_santri: string }[]) || []).map(r => r.id_santri);
}

/** ID Santri berikutnya untuk satu santri (query hanya prefix terkait). */
async function nextIdSantriForStudent(env: Env, student: IdSantriSource): Promise<string> {
  const prefix = buildIdSantriPrefix(student);
  return generateNextIdSantri(student, await loadExistingIdSantri(env, prefix));
}

/** Pakai ID dari request bila ada, jika tidak generate otomatis. */
function resolveIdSantri(existing: unknown, maxMap: Map<string, number>, student: IdSantriSource): string {
  return String(existing ?? '').trim() || nextIdSantriFromMaxMap(student, maxMap);
}

function rowToSetoran(row: Record<string, unknown>): SetoranSantri {
  const idSantri = row.id_santri as string | null | undefined;
  const nis      = row.nis as string | null | undefined;
  const nisn     = row.nisn as string | null | undefined;
  const fallback = idSantri || nis || nisn || (row.id as string);
  return {
    santriId:     fallback as string,
    id:           row.id as string,
    id_santri:    idSantri ?? null,
    nama:         row.nama as string,
    nis:          nis ?? null,
    nisn:         nisn ?? null,
    jenisKelamin: row.jenisKelamin as string | null,
    kelas:        row.kelas as string,
    jenjang:      row.tingkat as string,
    guruHalaqah:  row.guruHalaqah as string | null,
    namaHalaqah:  row.namaHalaqah as string | null,
    totalHafalan: row.totalHafalan as number | null,
    targetJuz:    row.targetJuz as number | null,
    dormitory:    row.dormitory as string,
    points:       row.points as number,
    status:       row.status as string,
    updatedAt:    row.updatedAt as string | null,
  };
}

function nowISO(): string {
  return new Date().toISOString();
}

// ─── Gerbang baca (privasi) ───────────────────────────────────────────────────

/**
 * Dulu GET /api/students dijawab tanpa login dan memakai `SELECT *`, sehingga
 * siapa pun di internet bisa memuat NIK, tanggal lahir, no. HP ortu, alamat dan
 * seluruh isi database santri. Itu menghancurkan asumsi login wali: "ID Santri +
 * tanggal lahir" bukan rahasia lagi kalau keduanya bisa diunduh sekaligus.
 *
 * Aturan baru: anonim ditolak, staf mendapat data penuh, wali hanya anak yang
 * tertaut dengan akunnya dan tanpa kolom identitas kependudukan/kartu.
 */
const KOLOM_WALI_DIREDAKT = ['nik', 'nik_hijrah', 'nik_dapodik', 'nfcUid'] as const;

/**
 * Pemegang `x-api-key` (integrasi backend-to-backend, mis. Hijrah) boleh membaca
 * pemetaan identitas akademik saja — cukup untuk menyinkronkan ID Santri. Kolom
 * kependudukan, kontak, alamat dan kartu tidak pernah keluar lewat jalur ini,
 * dan jalur tulis tidak menerima kunci sama sekali.
 */
const KOLOM_MESIN = [
  'id', 'nama', 'nis', 'nisn', 'id_santri', 'tingkat', 'kelas', 'status', 'angkatan', 'jenisKelamin', 'updatedAt',
] as const;

/**
 * Pemegang kunci baca khusus Mootaba'ah (admin internal pesantren): kolom
 * akademik seperti Hijrah ditambah 7 kolom kependudukan/kontak yang diminta
 * admin Mootaba'ah (nik, tempatLahir, tanggalLahir, namaAyah, namaIbu, alamat,
 * hpOrtu) dan pasangan halaqah (namaHalaqah, guruHalaqah) yang ikut dipakai
 * untuk pencocokan data setoran. Kartu NFC, NIK turunan (hijrah/dapodik),
 * email ortu, dan kolom lain tetap tidak keluar. Hanya-baca, sama seperti
 * kunci mesin.
 */
const KOLOM_MOOTABAAH = [
  ...KOLOM_MESIN,
  'namaHalaqah', 'guruHalaqah',
  'nik', 'tempatLahir', 'tanggalLahir', 'namaAyah', 'namaIbu', 'alamat', 'hpOrtu',
] as const;

/** Batas halaman untuk pembaca berkunci: satu unduhan massal tetap butuh banyak request. */
const LIMIT_MESIN = 1000;

/** Domain email virtual wali; bagian lokalnya berisi kunci santri era NIK/no.HP. */
const DOMAIN_WALI = '@ortu.icentre.id';

type AksesBacaSantri =
  | { tier: 'staf' }
  | { tier: 'mesin' }
  | { tier: 'mootabaah' }
  | { tier: 'wali'; santriIds: string[] }
  | { tier: 'ditolak'; response: Response };

/** Tier pembaca tanpa sesi yang diterima dari header `x-api-key`. */
export type AksesKunciBaca = 'mesin' | 'mootabaah' | null;

/** Pemanggil yang tidak mengoper kunci integrasi tidak mungkin menerima tier mesin/mootabaah. */
type AksesBacaSantriBerlogin = Exclude<AksesBacaSantri, { tier: 'mesin' } | { tier: 'mootabaah' }>;

export function redaksiWali(s: Student): Student {
  const salinan = { ...s } as Record<string, unknown>;
  for (const kolom of KOLOM_WALI_DIREDAKT) salinan[kolom] = null;
  return salinan as unknown as Student;
}

export function redaksiMesin(s: Student): Student {
  const salinan = { ...s } as Record<string, unknown>;
  for (const kolom of Object.keys(salinan)) {
    if (!(KOLOM_MESIN as readonly string[]).includes(kolom)) salinan[kolom] = null;
  }
  return salinan as unknown as Student;
}

export function redaksiMootabaah(s: Student): Student {
  const salinan = { ...s } as Record<string, unknown>;
  for (const kolom of Object.keys(salinan)) {
    if (!(KOLOM_MOOTABAAH as readonly string[]).includes(kolom)) salinan[kolom] = null;
  }
  return salinan as unknown as Student;
}

function bacaJsonArray(raw: unknown): unknown[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function bacaObjek(raw: unknown): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'object') return raw as Record<string, any>;
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * id santri (`students.id`) yang ditautkan ke akun pemanggil. Kunci taut di
 * profil `users` bersifat campuran (uid santri, id_santri bertitik atau polos,
 * nis_…, nik_…, dan pada era akun NIK/no.HP kuncinya hanya ada di bagian lokal
 * alamat email virtual), jadi semua varian dibersihkan lalu dicocokkan ke
 * beberapa kolom identitas sekaligus — termasuk `nik`, yang justru dipakai
 * `POST /api/wali-login-links` untuk mengesahkan login. Gerbang baca tidak boleh
 * lebih sempit daripada pintu masuknya: akun yang boleh login harus bisa melihat
 * anaknya sendiri.
 */
async function idSantriMilikAkun(env: Env, user: DecodedToken): Promise<string[]> {
  const { results } = await env.DB.prepare(
    `SELECT santri_id, santri_ids_json, raw_json, email FROM users WHERE uid = ? OR (email IS NOT NULL AND LOWER(email) = ?)`
  ).bind(user.uid, String(user.email || '').toLowerCase().trim()).all<any>();

  const identitas = new Set<string>();
  const nomor = new Set<string>();
  for (const r of results || []) {
    const candidates: unknown[] = [r.santri_id, ...bacaJsonArray(r.santri_ids_json)];
    const raw = bacaObjek(r.raw_json);
    candidates.push(raw.santriId, raw.idSantri, raw.id_santri, ...bacaJsonArray(raw.santriIds));
    const email = String(r.email || '').toLowerCase().trim();
    if (email.endsWith(DOMAIN_WALI)) candidates.push(email.slice(0, -DOMAIN_WALI.length));
    for (const v of candidates) {
      const mentah = String(v ?? '').trim();
      // Dua bentuk kunci dipakai bersama: apa adanya dan tanpa prefiks `nis_`/`nik_`.
      // Sebagian baris `students` justru ber-id `nis_<nis>` / `nik_<nik>` (warisan
      // impor 2026-09), jadi prefiksnya tidak boleh dibuang saja — 68 akun wali di
      // produksi hanya ketemu anaknya lewat bentuk bersprefiks.
      for (const bersih of [
        mentah.replace(/[^a-zA-Z0-9]/g, '').toLowerCase(),
        mentah.replace(/^(nis|nik)_/i, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase(),
      ]) {
        // 'null'/'undefined' adalah sisa impor yang tersebar di ribuan baris; kalau
        // ikut jadi kunci, satu profil bisa mengklaim seluruh daftar santri.
        if (bersih.length >= 3 && bersih !== 'null' && bersih !== 'undefined') identitas.add(bersih);
      }
      const n = normalisirHp(v);
      if (/^08\d{6,}$/.test(n)) nomor.add(n);
    }
  }

  const ids = new Set<string>();
  const list = Array.from(identitas).slice(0, 16);
  if (list.length) {
    // Batas 16 kunci = 80 parameter, masih di bawah tolakan D1 (100). Kunci anak
    // yang diketik selalu lebih dulu, jadi saudara tambahan tidak menggusur anak
    // sendiri kalau profilnya memuat banyak varian kunci.
    const placeholder = list.map(() => '?').join(', ');
    // Kunci taut sudah dibersihkan, jadi kolom santri dibersihkan dengan cara yang
    // sama: id nyata sebagian besar bergaris bawah ('mta_2324_03_0005') atau berawal
    // strip RTDB ('-OqYzc…'), yang tidak akan pernah cocok kalau dibandingkan mentah.
    const kolomBersih = (kolom: string) =>
      `LOWER(REPLACE(REPLACE(REPLACE(COALESCE(${kolom}, ''), '_', ''), '-', ''), '.', ''))`;
    const { results: cocok } = await env.DB.prepare(
      `SELECT id, hpOrtu FROM students
       WHERE ${kolomBersih('id')} IN (${placeholder})
          OR ${kolomBersih('id_santri')} IN (${placeholder})
          OR ${kolomBersih('nis')} IN (${placeholder})
          OR ${kolomBersih('nisn')} IN (${placeholder})
          OR ${kolomBersih('nik')} IN (${placeholder})`
    ).bind(...list, ...list, ...list, ...list, ...list).all<any>();

    for (const row of cocok || []) {
      const id = String(row?.id ?? '').trim();
      if (id) ids.add(id);
      for (const n of nomorOrtuTercatat(row?.hpOrtu)) nomor.add(n);
    }
  }

  // Saudara: santri lain yang mencatatkan nomor HP ortu yang sama. LIKE hanya
  // pra-penyaring murah — keanggotaan nomor diperiksa persis di JS supaya nomor
  // yang tersambung tanpa pemisah tidak ikut mengklaim keluarga lain.
  // Perbandingan dilakukan pada hpOrtu tanpa tanda baca, karena nomor ditulis
  // bebas ('0812-3456-7890', '+62 811…', '0821… - 0813…') dan LIKE tidak tahu itu.
  const tandBacaHp = [' ', '-', '–', '/', ',', ';', '+'];
  const hpTanpaTandaBaca = tandBacaHp.reduce(
    (sql, t) => `REPLACE(${sql}, '${t}', '')`,
    "COALESCE(hpOrtu, '')"
  );
  const cariNomor = Array.from(nomor).slice(0, 12);
  if (cariNomor.length) {
    const syarat = cariNomor.map(() => `${hpTanpaTandaBaca} LIKE '%' || ? || '%'`).join(' OR ');
    const { results: viaNomor } = await env.DB.prepare(
      `SELECT id, hpOrtu FROM students WHERE ${syarat}`
    ).bind(...cariNomor).all<any>();
    for (const row of viaNomor || []) {
      const tercatat = nomorOrtuTercatat(row?.hpOrtu);
      if (!cariNomor.some((n) => tercatat.includes(n))) continue;
      const id = String(row?.id ?? '').trim();
      if (id) ids.add(id);
    }
  }

  return Array.from(ids);
}

export async function gerbangBacaSantri(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers
): Promise<AksesBacaSantriBerlogin>;
export async function gerbangBacaSantri(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers,
  aksesKunci: AksesKunciBaca
): Promise<AksesBacaSantri>;
export async function gerbangBacaSantri(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers,
  aksesKunci: AksesKunciBaca = null
): Promise<AksesBacaSantri> {
  if (!user?.uid) {
    if (aksesKunci === 'mesin') return { tier: 'mesin' };
    if (aksesKunci === 'mootabaah') return { tier: 'mootabaah' };
    return { tier: 'ditolak', response: error('Unauthorized: Login diperlukan untuk melihat data santri', 401, corsHeaders) };
  }
  const { role, position } = await resolveUserRole(env, user);
  if (isStaffRole(role, position)) return { tier: 'staf' };

  const santriIds = await idSantriMilikAkun(env, user);
  if (!santriIds.length) {
    return { tier: 'ditolak', response: error('Unauthorized: Akun ini belum tertaut dengan data santri', 403, corsHeaders) };
  }
  return { tier: 'wali', santriIds };
}

/** Kondisi SQL yang membatasi hasil hanya pada santri milik wali pemanggil. */
function batasWali(santriIds: string[]): { sql: string; params: string[] } {
  const placeholder = santriIds.map(() => '?').join(', ');
  return { sql: `id IN (${placeholder})`, params: santriIds };
}

/**
 * Untuk route yang mencari santri lewat kunci rahasia (UID kartu NFC, no. HP
 * ortu): hanya staf. Wali tidak perlu route ini — anaknya sudah terlihat lewat
 * GET /api/students yang sudah dibatasi.
 */
export async function gerbangKhususStaf(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers
): Promise<Response | null> {
  const akses = await gerbangBacaSantri(env, user, corsHeaders);
  if (akses.tier === 'staf') return null;
  return akses.tier === 'wali'
    ? error('Unauthorized: pencarian NFC/HP khusus staf', 403, corsHeaders)
    : akses.response;
}

/**
 * Gerbang tulis. Staf boleh menulis bebas. Wali hanya boleh menulis baris anak
 * yang tertaut dengan akunnya — itu jalur form biodata di OrtuProfilePage.
 * Tanpa `kunci` (buat, hapus, bulk) wali ditolak: mengubah daftar santri,
 * menghapus, atau menambah santri adalah tugas petugas.
 *
 * `wali: true` dipakai pemanggil untuk meredaksi balasan — baris penuh berisi
 * NIK/UID kartu tidak boleh kembali ke perangkat wali walau anak mereka sendiri.
 */
export async function gerbangTulisSantri(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers,
  kunci?: string
): Promise<{ wali: boolean; response: Response | null }> {
  if (!user?.uid) {
    return {
      wali: false,
      response: error('Unauthorized: tulis data santri butuh sesi login staf — x-api-key hanya membuka jalur baca terbatas', 401, corsHeaders),
    };
  }
  const akses = await gerbangBacaSantri(env, user, corsHeaders);
  if (akses.tier === 'staf') return { wali: false, response: null };
  if (akses.tier === 'wali') {
    if (kunci) {
      const row = await cariSantriByKey(env, kunci);
      if (row && akses.santriIds.includes(String(row.id))) return { wali: true, response: null };
    }
    return { wali: true, response: error('Unauthorized: perubahan data santri ini khusus staf', 403, corsHeaders) };
  }
  return { wali: false, response: akses.response };
}

// ─── GET /api/students ────────────────────────────────────────────────────────

export async function listStudents(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  aksesKunci: AksesKunciBaca = null
): Promise<Response> {
  const akses = await gerbangBacaSantri(env, user, corsHeaders, aksesKunci);
  if (akses.tier === 'ditolak') return akses.response;
  const hanyaWali = akses.tier === 'wali' ? akses.santriIds : null;
  const untukMesin = akses.tier === 'mesin';
  const untukMootabaah = akses.tier === 'mootabaah';
  const pembacaKunci = untukMesin || untukMootabaah;

  const url = new URL(request.url);

  const tingkat   = url.searchParams.get('tingkat');
  const kelas     = url.searchParams.get('kelas');
  const status    = url.searchParams.get('status');      // default: Aktif
  const dormitory = url.searchParams.get('dormitory');
  const guru      = url.searchParams.get('guru');
  const search    = url.searchParams.get('search');      // cari nama / nisn / nis
  const limitRaw  = parseInt(url.searchParams.get('limit')  || '200');
  const limit     = Math.min(Number.isFinite(limitRaw) ? limitRaw : 200, pembacaKunci ? LIMIT_MESIN : 10000);
  const offset    = parseInt(url.searchParams.get('offset') || '0');
  const hpOrtu    = url.searchParams.get('hp_ortu');

  if (pembacaKunci && (dormitory || guru || hpOrtu)) {
    return error('Filter dormitory/guru/hp_ortu khusus akun staf yang login', 403, corsHeaders);
  }

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  // Default hanya tampilkan aktif kecuali diminta lain
  if (!status) {
    conditions.push("status = 'Aktif'");
  } else if (status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (tingkat)   { conditions.push('tingkat = ?');   params.push(tingkat); }
  if (kelas)     { conditions.push('kelas = ?');     params.push(kelas); }
  if (dormitory) { conditions.push('dormitory = ?'); params.push(dormitory); }
  if (guru)      { conditions.push('guruHalaqah = ?'); params.push(guru); }
  if (hpOrtu)    { conditions.push('hpOrtu LIKE ?'); params.push(`%${hpOrtu}%`); }

  if (search) {
    // NIK tidak lagi dipakai sebagai kunci pencarian untuk wali — kolom itu
    // data pribadi dan tidak boleh menjadi alat tebak identitas.
    const kolomCari = hanyaWali || pembacaKunci
      ? ['nama', 'nisn', 'nis', 'id_santri']
      : ['nama', 'nisn', 'nis', 'nik', 'id_santri'];
    conditions.push(`(${kolomCari.map((k) => `${k} LIKE ?`).join(' OR ')} OR REPLACE(nis, ".", "") LIKE ? OR REPLACE(id_santri, ".", "") LIKE ?)`);
    const q = `%${search}%`;
    const qClean = `%${search.replace(/[^a-zA-Z0-9]/g, '')}%`;
    params.push(...kolomCari.map(() => q), qClean, qClean);
  }

  if (hanyaWali) {
    const batas = batasWali(hanyaWali);
    conditions.push(batas.sql);
    params.push(...batas.params);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT * FROM students
    ${where}
    ORDER BY nama ASC
    LIMIT ? OFFSET ?
  `;

  try {
    const { results } = await env.DB.prepare(sql)
      .bind(...params, limit, offset)
      .all();

    const data = (results as Record<string, unknown>[]).map(rowToStudent).map((s) =>
      hanyaWali ? redaksiWali(s)
        : untukMesin ? redaksiMesin(s)
          : untukMootabaah ? redaksiMootabaah(s)
            : s
    );
    return json({ ok: true, data, meta: { limit, offset, count: data.length } }, 200, corsHeaders);
  } catch (err: any) {
    console.warn('[listStudents] D1 query warning (fallback to Firebase):', err.message);
    return json({ ok: false, error: err.message, data: [], meta: { limit, offset, count: 0 }, d1_limited: true }, 200, corsHeaders);
  }
}

// ─── GET /api/students/:id ────────────────────────────────────────────────────

/**
 * Satu santri bisa diminta lewat `students.id` (uid Firestore lama), ID Santri
 * bertitik ('24.01.136'), atau versi polos. Pencocokan dipakai bersama oleh
 * route detail dan oleh gerbang wali, agar kedua sisi memakai aturan yang sama.
 */
async function cariSantriByKey(env: Env, key: string): Promise<Record<string, unknown> | null> {
  const mentah = String(key ?? '').trim();
  if (!mentah) return null;
  const polos = mentah.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const row = await env.DB.prepare(
    `SELECT * FROM students
     WHERE id = ?
        OR LOWER(id) = LOWER(?)
        OR id_santri = ?
        OR REPLACE(COALESCE(id_santri,''),'.','') = ?
        OR nis = ?
        OR REPLACE(COALESCE(nis,''),'.','') = ?
        OR nisn = ?
        OR nik = ?
        OR LOWER(nama) = LOWER(?)
     ORDER BY (status = 'Aktif') DESC
     LIMIT 1`
  ).bind(mentah, mentah, mentah, polos, mentah, polos, mentah, mentah, mentah).first<Record<string, unknown>>();
  return row || null;
}

export async function getStudent(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string,
  aksesKunci: AksesKunciBaca = null
): Promise<Response> {
  const akses = await gerbangBacaSantri(env, user, corsHeaders, aksesKunci);
  if (akses.tier === 'ditolak') return akses.response;

  const row = await cariSantriByKey(env, id);

  // Wali: jawab 404 (bukan 403) supaya route ini tidak bisa dipakai menguji
  // apakah sebuah id santri ada.
  if (akses.tier === 'wali' && !akses.santriIds.includes(String(row?.id ?? ''))) {
    return error('Santri tidak ditemukan', 404, corsHeaders);
  }

  if (!row) return error('Santri tidak ditemukan', 404, corsHeaders);
  const siswa = rowToStudent(row);
  const keluar = akses.tier === 'wali' ? redaksiWali(siswa)
    : akses.tier === 'mesin' ? redaksiMesin(siswa)
      : akses.tier === 'mootabaah' ? redaksiMootabaah(siswa)
        : siswa;
  return json({ ok: true, data: keluar }, 200, corsHeaders);
}

// ─── GET /api/students/by-nfc/:uid ───────────────────────────────────────────

export async function getStudentByNfc(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  rawUid: string
): Promise<Response> {
  const khususStaf = await gerbangKhususStaf(env, user, corsHeaders);
  if (khususStaf) return khususStaf;

  // Normalize UID — dukung berbagai format (Hex Big/Little-Endian & Desimal USB Reader)
  const raw = decodeURIComponent(rawUid).trim();
  const clean = raw.toUpperCase().replace(/[^0-9A-F]/g, '');
  if (!clean) return error('UID kartu tidak valid', 400, corsHeaders);

  const candidateKeys = new Set<string>();
  candidateKeys.add(clean);

  // Jika berupa angka desimal 8-10 digit (USB reader)
  if (/^\d{8,10}$/.test(clean)) {
    const dec = parseInt(clean, 10);
    if (!isNaN(dec) && dec > 0 && dec <= 0xFFFFFFFF) {
      const hexBE = dec.toString(16).toUpperCase().padStart(8, '0');
      candidateKeys.add(hexBE);
      const bytes = hexBE.match(/.{1,2}/g);
      if (bytes && bytes.length === 4) {
        const hexLE = [...bytes].reverse().join('');
        candidateKeys.add(hexLE);
        const decLE = parseInt(hexLE, 16);
        if (!isNaN(decLE)) {
          candidateKeys.add(decLE.toString());
          candidateKeys.add(decLE.toString().padStart(10, '0'));
        }
      }
    }
  }

  // Jika berupa 8 karakter HEX (UID asli chip kartu dari HP)
  if (/^[0-9A-F]{8}$/i.test(clean)) {
    const decBE = parseInt(clean, 16);
    if (!isNaN(decBE)) {
      candidateKeys.add(decBE.toString());
      candidateKeys.add(decBE.toString().padStart(10, '0'));
    }
    const bytes = clean.match(/.{1,2}/g);
    if (bytes && bytes.length === 4) {
      const hexLE = [...bytes].reverse().join('');
      candidateKeys.add(hexLE);
      const decLE = parseInt(hexLE, 16);
      if (!isNaN(decLE)) {
        candidateKeys.add(decLE.toString());
        candidateKeys.add(decLE.toString().padStart(10, '0'));
      }
    }
  }

  const keysArr = Array.from(candidateKeys);
  const placeholders = keysArr.map(() => '?').join(', ');
  const row = await env.DB.prepare(
    `SELECT * FROM students WHERE UPPER(REPLACE(nfcUid, ':', '')) IN (${placeholders}) AND status = 'Aktif' LIMIT 1`
  ).bind(...keysArr).first<Record<string, unknown>>();

  if (!row) return error('Santri dengan NFC UID ini tidak ditemukan', 404, corsHeaders);
  return json({ ok: true, data: rowToStudent(row) }, 200, corsHeaders);
}

// ─── GET /api/students/by-phone/:phone ───────────────────────────────────────

export async function getStudentsByPhone(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  phone: string
): Promise<Response> {
  const khususStaf = await gerbangKhususStaf(env, user, corsHeaders);
  if (khususStaf) return khususStaf;

  // Normalize: hapus +62 prefix, pastikan mulai dari 08
  let normalized = decodeURIComponent(phone).trim().replace(/[\s\-\(\)\+]/g, '');
  if (normalized.startsWith('62')) normalized = '0' + normalized.slice(2);

  const { results } = await env.DB.prepare(
    "SELECT * FROM students WHERE hpOrtu LIKE ? AND status = 'Aktif'"
  ).bind(`%${normalized}%`).all();

  const data = (results as Record<string, unknown>[]).map(rowToStudent);
  return json({ ok: true, data }, 200, corsHeaders);
}

// ─── POST /api/students ───────────────────────────────────────────────────────

export async function createStudent(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders);
  if (gerbang.response) return gerbang.response;

  let body: Partial<Student>;
  try {
    body = await request.json();
  } catch {
    return error('Body tidak valid (JSON diharapkan)', 400, corsHeaders);
  }

  if (!body.id)   return error('id wajib diisi', 400, corsHeaders);
  if (!body.nama) return error('nama wajib diisi', 400, corsHeaders);

  // Cek duplikat
  const existing = await env.DB.prepare('SELECT id FROM students WHERE id = ?')
    .bind(body.id).first();
  if (existing) return error(`Santri dengan id '${body.id}' sudah ada`, 409, corsHeaders);

  // ID Santri selalu terisi: pakai kiriman client bila valid, jika tidak generate otomatis
  const idSantri = String(body.id_santri ?? '').trim()
    || await nextIdSantriForStudent(env, body);

  const tempatLahir = rapikanTempatLahir(body.tempatLahir);
  const tanggalLahir = tanggalLahirDariIsianManual(body.tanggalLahir, body.nik);

  const now = nowISO();
  await env.DB.prepare(`
    INSERT INTO students (
      id, nama, nis, nisn, nik, jenisKelamin,
      kelas, tingkat, angkatan,
      namaHalaqah, guruHalaqah, totalHafalan, targetJuz,
      dormitory, points,
      tempatLahir, tanggalLahir, alamat, namaAyah, namaIbu, hpOrtu,
      nfcUid, id_santri, noTes, status, createdAt, updatedAt
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?
    )
  `).bind(
    body.id,
    body.nama,
    body.nis    ?? null,
    body.nisn   ?? null,
    body.nik    ?? null,
    body.jenisKelamin ?? null,
    body.kelas  ?? '',
    body.tingkat ?? '',
    body.angkatan ?? null,
    body.namaHalaqah ?? null,
    body.guruHalaqah ?? null,
    body.totalHafalan ?? null,
    body.targetJuz   ?? null,
    body.dormitory  ?? 'Non Asrama',
    body.points     ?? 0,
    tempatLahir,
    tanggalLahir,
    body.alamat      ?? null,
    body.namaAyah    ?? null,
    body.namaIbu     ?? null,
    body.hpOrtu      ?? null,
    body.nfcUid      ?? null,
    idSantri,
    body.noTes       ?? null,
    body.status      ?? 'Aktif',
    body.createdAt   ?? now,
    now
  ).run();

  const created = await env.DB.prepare('SELECT * FROM students WHERE id = ?')
    .bind(body.id).first<Record<string, unknown>>();

  return json({ ok: true, data: rowToStudent(created!) }, 201, corsHeaders);
}

// ─── PUT /api/students/:id — Full update ─────────────────────────────────────

export async function updateStudent(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders, id);
  if (gerbang.response) return gerbang.response;

  const existing = (await env.DB.prepare('SELECT id FROM students WHERE id = ?').bind(id).first<{ id: string }>())
    || (await cariSantriByKey(env, id));
  if (!existing?.id) return error('Santri tidak ditemukan', 404, corsHeaders);
  const targetId = String(existing.id);

  let body: Partial<Student>;
  try { body = await request.json(); } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  const tempatLahir = rapikanTempatLahir(body.tempatLahir);
  const tanggalLahir = tanggalLahirDariIsianManual(body.tanggalLahir, body.nik);

  await env.DB.prepare(`
    UPDATE students SET
      nama          = COALESCE(?, nama),
      nis           = ?,
      nisn          = ?,
      nik           = ?,
      nik_hijrah    = ?,
      nik_dapodik   = ?,
      hijrah_id     = ?,
      jenisKelamin  = ?,
      kelas         = COALESCE(?, kelas),
      tingkat       = COALESCE(?, tingkat),
      angkatan      = ?,
      namaHalaqah   = ?,
      guruHalaqah   = ?,
      totalHafalan  = ?,
      targetJuz     = ?,
      dormitory     = COALESCE(?, dormitory),
      points        = COALESCE(?, points),
      tempatLahir   = ?,
      tanggalLahir  = ?,
      alamat        = ?,
      namaAyah      = ?,
      namaIbu       = ?,
      hpOrtu        = ?,
      nfcUid        = ?,
      id_santri     = ?,
      noTes         = ?,
      status        = COALESCE(?, status),
      updatedAt     = ?
    WHERE id = ?
  `).bind(
    body.nama    ?? null,
    body.nis     ?? null,
    body.nisn    ?? null,
    body.nik     ?? null,
    body.nik_hijrah  ?? null,
    body.nik_dapodik ?? null,
    body.hijrah_id   ?? null,
    body.jenisKelamin ?? null,
    body.kelas   ?? null,
    body.tingkat ?? null,
    body.angkatan    ?? null,
    body.namaHalaqah ?? null,
    body.guruHalaqah ?? null,
    body.totalHafalan ?? null,
    body.targetJuz    ?? null,
    body.dormitory ?? null,
    body.points    ?? null,
    tempatLahir,
    tanggalLahir,
    body.alamat   ?? null,
    body.namaAyah ?? null,
    body.namaIbu  ?? null,
    body.hpOrtu   ?? null,
    body.nfcUid   ?? null,
    body.id_santri ?? null,
    body.noTes    ?? null,
    body.status   ?? null,
    nowISO(),
    targetId
  ).run();

  const updated = await env.DB.prepare('SELECT * FROM students WHERE id = ?')
    .bind(targetId).first<Record<string, unknown>>();
  const siswa = rowToStudent(updated!);

  return json({ ok: true, data: gerbang.wali ? redaksiWali(siswa) : siswa }, 200, corsHeaders);
}

// ─── PATCH /api/students/:id — Partial update ────────────────────────────────

const STUDENT_PATCH_FIELDS = [
  'nama', 'nis', 'nisn', 'nik', 'nik_hijrah', 'nik_dapodik', 'hijrah_id', 'jenisKelamin',
  'kelas', 'tingkat', 'angkatan',
  'namaHalaqah', 'guruHalaqah', 'totalHafalan', 'targetJuz',
  'dormitory', 'points',
  'tempatLahir', 'tanggalLahir', 'alamat', 'namaAyah', 'namaIbu', 'hpOrtu',
  'nama_arab', 'tempat_lahir_arab', 'nama_ayah_arab',
  'nfcUid', 'id_santri', 'noTes', 'status',
];

export async function patchStudent(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders, id);
  if (gerbang.response) return gerbang.response;

  const existing = (await env.DB.prepare('SELECT id, nik, tanggalLahir, tempatLahir FROM students WHERE id = ?')
    .bind(id)
    .first<{ id: string; nik?: string | null; tanggalLahir?: string | null; tempatLahir?: string | null }>())
    || ((await cariSantriByKey(env, id)) as { id: string; nik?: string | null; tanggalLahir?: string | null; tempatLahir?: string | null } | null);
  if (!existing?.id) return error('Santri tidak ditemukan', 404, corsHeaders);
  const targetId = String(existing.id);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  // Tempat lahir selalu dibersihkan dari tanggal yang menempel. Untuk tanggal
  // lahir, isian manusia pada satu santri dihormati (lihat tanggalLahirDariIsianManual);
  // NIK baru jadi penentu saat isian kosong/tidak terbaca, atau saat hanya NIK
  // yang diubah — supaya koreksi tanggal lewat UI tidak kembali ditimpa NIK.
  const patch: Record<string, unknown> = { ...body };
  if ('tempatLahir' in patch) patch.tempatLahir = rapikanTempatLahir(patch.tempatLahir);
  if ('tanggalLahir' in patch || 'nik' in patch) {
    const nikEfektif = 'nik' in patch ? patch.nik : existing.nik;
    patch.tanggalLahir = 'tanggalLahir' in patch
      ? tanggalLahirDariIsianManual(patch.tanggalLahir, nikEfektif)
      : selaraskanTanggalLahir(existing.tanggalLahir, nikEfektif);
  }

  // Bangun SET clause dinamis — hanya field yang dikirim
  const setClauses: string[] = ['updatedAt = ?'];
  const params: unknown[] = [nowISO()];

  for (const field of STUDENT_PATCH_FIELDS) {
    if (field in patch) {
      setClauses.push(`${field} = ?`);
      params.push(patch[field] ?? null);
    }
  }

  if (setClauses.length === 1) {
    return error('Tidak ada field yang valid untuk diupdate', 400, corsHeaders);
  }

  params.push(targetId);
  await env.DB.prepare(`UPDATE students SET ${setClauses.join(', ')} WHERE id = ?`)
    .bind(...params).run();

  const updated = await env.DB.prepare('SELECT * FROM students WHERE id = ?')
    .bind(targetId).first<Record<string, unknown>>();
  const siswa = rowToStudent(updated!);

  return json({ ok: true, data: gerbang.wali ? redaksiWali(siswa) : siswa }, 200, corsHeaders);
}

// ─── DELETE /api/students/:id ─────────────────────────────────────────────────

export async function deleteStudent(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders);
  if (gerbang.response) return gerbang.response;

  const existing = (await env.DB.prepare('SELECT id FROM students WHERE id = ?').bind(id).first<{ id: string }>())
    || (await cariSantriByKey(env, id));
  if (!existing?.id) return error('Santri tidak ditemukan', 404, corsHeaders);
  const targetId = String(existing.id);

  await env.DB.prepare('DELETE FROM students WHERE id = ?').bind(targetId).run();
  return json({ ok: true, data: { id: targetId, deleted: true } }, 200, corsHeaders);
}

// ─── Jenjang/Lembaga helpers (shared) ─────────────────────────────────────────

const MAP_LEMBAGA: Record<string, string> = {
  'sd': 'SDITA', 'sdita': 'SDITA',
  'smp': 'SMPITA', 'smpita': 'SMPITA',
  'sma': 'SMAITA', 'smaita': 'SMAITA', 'smita': 'SMAITA',
  'mta': 'MTA', 'ma': 'MTA', 'takhasus': 'MTA',
};
function resolveTingkatFromLembaga(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  return MAP_LEMBAGA[s] || (s ? raw.trim().toUpperCase() : null);
}

// ─── GET /api/students/lembaga — Aggregate per lembaga ────────────────────────
// Output: { SDITA: {total, Aktif, Lulus, Non-Aktif, ...}, ..., _meta }

export async function lembagaSummary(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  // Sengaja masih publik: isinya hanya jumlah santri per lembaga/status,
  // tidak ada satu pun identitas per anak.
  // 1. Per-lebaga totals
  const byTingkat = await env.DB.prepare(
    "SELECT tingkat AS lembaga, COUNT(*) AS total FROM students GROUP BY tingkat ORDER BY tingkat ASC"
  ).all<Record<string, unknown>>();

  // 2. Per-lebaga + per-status breakdown
  const byStatus = await env.DB.prepare(
    "SELECT tingkat AS lembaga, status, COUNT(*) AS cnt FROM students GROUP BY tingkat, status"
  ).all<Record<string, unknown>>();

  const aggregate: Record<string, { total: number; [status: string]: number }> = {};
  for (const r of byTingkat.results ?? []) {
    const k = String(r.lembaga || '');
    if (!k) continue;
    aggregate[k] = { total: Number(r.total) || 0 };
  }
  for (const r of byStatus.results ?? []) {
    const k = String(r.lembaga || '');
    const s = String(r.status || 'Unknown');
    if (!k) continue;
    if (!aggregate[k]) aggregate[k] = { total: 0 };
    aggregate[k][s] = Number(r.cnt) || 0;
    aggregate[k].total = (aggregate[k].total || 0);
  }

  // Total seluruh lembaga (grand total)
  const grandRow = await env.DB.prepare(
    "SELECT COUNT(*) AS gt, COALESCE(SUM(CASE WHEN status='Aktif' THEN 1 ELSE 0 END),0) AS ga FROM students"
  ).first<{ gt: number; ga: number }>();

  // List kelas unik per lembaga (untuk dropdown client)
  const kelasRow = await env.DB.prepare(
    "SELECT tingkat AS lembaga, kelas FROM students GROUP BY tingkat, kelas ORDER BY tingkat, kelas"
  ).all<Record<string, unknown>>();
  const kelasPerLembaga: Record<string, string[]> = {};
  for (const r of kelasRow.results ?? []) {
    const k = String(r.lembaga || '');
    if (!k) continue;
    if (!kelasPerLembaga[k]) kelasPerLembaga[k] = [];
    kelasPerLembaga[k].push(String(r.kelas || ''));
  }

  return json({
    ok: true,
    data: aggregate,
    meta: {
      totalStudents: grandRow?.gt ?? 0,
      totalAktif: grandRow?.ga ?? 0,
      lembaga: Object.keys(aggregate).sort(),
      kelasPerLembaga,
      syncedAt: new Date().toISOString(),
    },
  }, 200, corsHeaders);
}

// ─── GET /api/students/by-lembaga/:lembaga — List santri detail per lembaga ──

export async function listStudentsByLembaga(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  rawLembaga: string,
  aksesKunci: AksesKunciBaca = null
): Promise<Response> {
  const akses = await gerbangBacaSantri(env, user, corsHeaders, aksesKunci);
  if (akses.tier === 'ditolak') return akses.response;
  const hanyaWali = akses.tier === 'wali' ? akses.santriIds : null;
  const untukMesin = akses.tier === 'mesin';
  const untukMootabaah = akses.tier === 'mootabaah';
  const pembacaKunci = untukMesin || untukMootabaah;

  const url = new URL(request.url);
  const tingkat = resolveTingkatFromLembaga(decodeURIComponent(rawLembaga));
  if (!tingkat) return error(`Lembaga tidak dikenali: ${rawLembaga}`, 400, corsHeaders);

  const statusRaw = (url.searchParams.get('status') || 'all').trim().toLowerCase();
  const kelas  = url.searchParams.get('kelas');
  const guru   = url.searchParams.get('guru');
  const q      = url.searchParams.get('q') || url.searchParams.get('search');
  const limitRaw = parseInt(url.searchParams.get('limit') || '500');
  const limit  = Math.min(Number.isFinite(limitRaw) ? limitRaw : 500, pembacaKunci ? LIMIT_MESIN : 2000);
  const offset = parseInt(url.searchParams.get('offset') || '0');

  if (pembacaKunci && guru) {
    return error('Filter guru khusus akun staf yang login', 403, corsHeaders);
  }

  const conditions: string[] = ['tingkat = ?'];
  const params: (string | number)[] = [tingkat];

  if (statusRaw !== 'all' && statusRaw !== '*' && statusRaw !== 'semua' && statusRaw) {
    const mapped =
      statusRaw === 'aktif' || statusRaw === 'active' ? 'Aktif' :
      statusRaw === 'lulus' ? 'Lulus' :
      statusRaw === 'nonaktif' || statusRaw === 'non-aktif' || statusRaw === 'tidak aktif' ? 'Non-Aktif' :
      statusRaw === 'alumni' ? 'Alumni' :
      statusRaw === 'keluar' ? 'Keluar' :
      statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1);
    conditions.push('status = ?');
    params.push(mapped);
  }

  if (kelas) { conditions.push('kelas = ?'); params.push(kelas.toUpperCase()); }
  if (guru)  { conditions.push('guruHalaqah LIKE ?'); params.push(`%${guru}%`); }
  if (q) {
    const kolomCari = hanyaWali || pembacaKunci
      ? ['nama', 'nisn', 'nis', "COALESCE(id_santri,'')"]
      : ['nama', 'nisn', 'nis', "COALESCE(id_santri,'')", 'nik'];
    conditions.push(`(${kolomCari.map((k) => `${k} LIKE ?`).join(' OR ')})`);
    const like = `%${q}%`;
    params.push(...kolomCari.map(() => like));
  }

  if (hanyaWali) {
    const batas = batasWali(hanyaWali);
    conditions.push(batas.sql);
    params.push(...batas.params);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const sql = `
    SELECT * FROM students
    ${where}
    ORDER BY COALESCE(id_santri, nama) ASC
    LIMIT ? OFFSET ?
  `;

  const { results } = await env.DB.prepare(sql).bind(...params, limit, offset).all();
  const data = (results as Record<string, unknown>[]).map(rowToStudent).map((s) =>
    hanyaWali ? redaksiWali(s)
      : untukMesin ? redaksiMesin(s)
        : untukMootabaah ? redaksiMootabaah(s)
          : s
  );

  let total = data.length;
  try {
    const cntRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM students ${where}`)
      .bind(...params).first<{ c: number }>();
    if (cntRow) total = cntRow.c;
  } catch { /* ignore */ }

  return json({
    ok: true,
    meta: {
      lembaga: tingkat,
      status: statusRaw,
      total,
      fetched: data.length,
      limit,
      offset,
      syncedAt: new Date().toISOString(),
    },
    data,
  }, 200, corsHeaders);
}

// ─── GET /api/setoran — Daftar santri ringkas per jenjang (sinkron Mutaaba'ah) ─

export async function listSetoranSantri(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);

  const jenjangRaw = (url.searchParams.get('jenjang') || url.searchParams.get('lembaga') || 'all')
    .trim().toLowerCase();
  const statusRaw = (url.searchParams.get('status') || 'aktif').trim().toLowerCase();
  const kelas  = url.searchParams.get('kelas');
  const guru   = url.searchParams.get('guru');
  const limit  = Math.min(parseInt(url.searchParams.get('limit')  || '2000'), 5000);
  const offset = parseInt(url.searchParams.get('offset') || '0');
  const q      = url.searchParams.get('q') || url.searchParams.get('search');

  // Mapping jenjang → tingkat D1:
  //   sd / sdita → SDITA
  //   smp / smpita → SMPITA
  //   sma / smaita → SMAITA
  //   mta / ma / takhasus → MTA
  //   tk / tkta → TKTA
  //   all / '*' / '' → semua
  const mapJenjangTingkat: Record<string, string> = {
    'sd': 'SDITA', 'sdita': 'SDITA',
    'smp': 'SMPITA', 'smpita': 'SMPITA',
    'sma': 'SMAITA', 'smaita': 'SMAITA', 'smita': 'SMAITA',
    'mta': 'MTA', 'ma': 'MTA', 'takhasus': 'MTA',
    'tk': 'TKTA', 'tkta': 'TKTA',
  };
  const tingkat = mapJenjangTingkat[jenjangRaw] || (jenjangRaw === 'all' || !jenjangRaw ? null : null);

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  // Default status = Aktif kecuali diminta 'all'
  if (statusRaw === 'all' || statusRaw === '*' || statusRaw === 'semua') {
    // skip
  } else if (statusRaw) {
    // Normalisasi: 'aktif' → 'Aktif' dll (mirip normalizeStatus)
    const s = statusRaw;
    const mapped =
      s === 'aktif' || s === 'active' ? 'Aktif' :
      s === 'lulus' ? 'Lulus' :
      s === 'nonaktif' || s === 'non-aktif' || s === 'tidak aktif' ? 'Non-Aktif' :
      s === 'alumni' ? 'Alumni' :
      s === 'keluar' ? 'Keluar' :
      statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1);
    conditions.push('status = ?');
    params.push(mapped);
  }

  if (tingkat) { conditions.push('tingkat = ?'); params.push(tingkat); }
  if (kelas)   { conditions.push('kelas = ?');   params.push(kelas.toUpperCase()); }
  if (guru)    { conditions.push('guruHalaqah LIKE ?'); params.push(`%${guru}%`); }

  if (q) {
    conditions.push('(nama LIKE ? OR nisn LIKE ? OR nis LIKE ? OR COALESCE(id_santri,\'\') LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, nama, nis, nisn, jenisKelamin, kelas, tingkat,
           namaHalaqah, guruHalaqah, totalHafalan, targetJuz,
           dormitory, points, status, id_santri, updatedAt
    FROM students
    ${where}
    ORDER BY COALESCE(id_santri, nama) ASC
    LIMIT ? OFFSET ?
  `;

  const { results } = await env.DB.prepare(sql)
    .bind(...params, limit, offset)
    .all();

  const data = (results as Record<string, unknown>[]).map(rowToSetoran);

  // Count total (untuk paginasi / metadata sinkron)
  let total = data.length;
  try {
    const countSql = `SELECT COUNT(*) AS c FROM students ${where}`;
    const row = await env.DB.prepare(countSql).bind(...params).first<{ c: number }>();
    if (row) total = row.c;
  } catch { /* ignore */ }

  return json({
    ok: true,
    meta: {
      jenjang: tingkat || (jenjangRaw === 'all' ? 'SEMUA' : jenjangRaw),
      status: statusRaw,
      total,
      fetched: data.length,
      limit,
      offset,
      syncedAt: new Date().toISOString(),
    },
    data,
  }, 200, corsHeaders);
}

// ─── POST /api/students/bulk — Import massal ─────────────────────────────────

export async function bulkCreateStudents(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders);
  if (gerbang.response) return gerbang.response;

  let body: { students: Partial<Student>[] };
  try { body = await request.json(); } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  if (!Array.isArray(body.students) || body.students.length === 0) {
    return error('Field "students" harus berupa array dan tidak boleh kosong', 400, corsHeaders);
  }

  if (body.students.length > 500) {
    return error('Maksimal 500 santri per request bulk', 400, corsHeaders);
  }

  const now = nowISO();
  let inserted = 0;
  let skipped = 0;
  const errors: string[] = [];

  // ID Santri otomatis: nomor urut per prefix agar tidak bentrok dalam satu batch
  const maxMap = maxSequencesByPrefix(await loadExistingIdSantri(env));

  // D1 batch insert menggunakan prepare statements
  const statements = body.students
    .filter(s => s.id && s.nama)
    .map(s => env.DB.prepare(`
      INSERT OR IGNORE INTO students (
        id, nama, nis, nisn, nik, jenisKelamin,
        kelas, tingkat, angkatan,
        namaHalaqah, guruHalaqah, totalHafalan, targetJuz,
        dormitory, points,
        tempatLahir, tanggalLahir, alamat, namaAyah, namaIbu, hpOrtu,
        nfcUid, id_santri, noTes, status, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      s.id!, s.nama!,
      s.nis ?? null, s.nisn ?? null, s.nik ?? null, s.jenisKelamin ?? null,
      s.kelas ?? '', s.tingkat ?? '', s.angkatan ?? null,
      s.namaHalaqah ?? null, s.guruHalaqah ?? null,
      s.totalHafalan ?? null, s.targetJuz ?? null,
      s.dormitory ?? 'Non Asrama', s.points ?? 0,
      rapikanTempatLahir(s.tempatLahir), selaraskanTanggalLahir(s.tanggalLahir, s.nik), s.alamat ?? null,
      s.namaAyah ?? null, s.namaIbu ?? null, s.hpOrtu ?? null,
      s.nfcUid ?? null,
      resolveIdSantri(s.id_santri, maxMap, s), s.noTes ?? null,
      s.status ?? 'Aktif',
      s.createdAt ?? now, now
    )
  );

  // D1 batch execute
  const results = await env.DB.batch(statements);
  results.forEach(r => {
    if (r.success) inserted++;
    else skipped++;
  });

  return json({
    ok: true,
    data: { inserted, skipped, errors },
    meta: { total: body.students.length }
  }, 200, corsHeaders);
}

// ─── POST /api/students/bulk-upsert — Upsert massal santri ─────────────────────

/**
 * Payload parsial (mis. Generate ID Santri) tidak mengirim `points`. Jangan
 * pernah mengubahnya menjadi 0 — itu menimpa saldo poin yang sudah ada.
 */
export function resolusiPointsBulkUpsert(points: unknown): { value: number; overwrite: boolean } {
  if (points === undefined || points === null || points === '') return { value: 0, overwrite: false };
  const num = Number(points);
  if (!Number.isFinite(num)) return { value: 0, overwrite: false };
  return { value: num, overwrite: true };
}

export function buildBulkUpsertStudentStatement(
  s: Partial<Student>,
  now: string,
  idSantri: string
): { sql: string; params: (string | number | null)[] } {
  const points = resolusiPointsBulkUpsert(s.points);
  const sql = `
        INSERT INTO students (
          id, nama, nis, nisn, nik, jenisKelamin,
          kelas, tingkat, angkatan,
          namaHalaqah, guruHalaqah, totalHafalan, targetJuz,
          dormitory, points,
          tempatLahir, tanggalLahir, alamat, namaAyah, namaIbu, hpOrtu,
          nfcUid, id_santri, noTes, status, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          nama = COALESCE(excluded.nama, students.nama),
          nis = COALESCE(excluded.nis, students.nis),
          nisn = COALESCE(excluded.nisn, students.nisn),
          nik = COALESCE(excluded.nik, students.nik),
          jenisKelamin = COALESCE(excluded.jenisKelamin, students.jenisKelamin),
          kelas = COALESCE(excluded.kelas, students.kelas),
          tingkat = COALESCE(excluded.tingkat, students.tingkat),
          angkatan = COALESCE(excluded.angkatan, students.angkatan),
          namaHalaqah = COALESCE(excluded.namaHalaqah, students.namaHalaqah),
          guruHalaqah = COALESCE(excluded.guruHalaqah, students.guruHalaqah),
          totalHafalan = COALESCE(excluded.totalHafalan, students.totalHafalan),
          targetJuz = COALESCE(excluded.targetJuz, students.targetJuz),
          dormitory = COALESCE(excluded.dormitory, students.dormitory),
          points = CASE WHEN ? = 1 THEN excluded.points ELSE students.points END,
          tempatLahir = COALESCE(excluded.tempatLahir, students.tempatLahir),
          tanggalLahir = COALESCE(excluded.tanggalLahir, students.tanggalLahir),
          alamat = COALESCE(excluded.alamat, students.alamat),
          namaAyah = COALESCE(excluded.namaAyah, students.namaAyah),
          namaIbu = COALESCE(excluded.namaIbu, students.namaIbu),
          hpOrtu = COALESCE(excluded.hpOrtu, students.hpOrtu),
          status = COALESCE(excluded.status, students.status),
          updatedAt = excluded.updatedAt
      `;
  const params: (string | number | null)[] = [
    s.id!, s.nama!,
    s.nis ?? null, s.nisn ?? null, s.nik ?? null, s.jenisKelamin ?? null,
    s.kelas ?? '', s.tingkat ?? '', s.angkatan ?? null,
    s.namaHalaqah ?? null, s.guruHalaqah ?? null,
    s.totalHafalan ?? null, s.targetJuz ?? null,
    s.dormitory ?? 'Non Asrama', points.value,
    rapikanTempatLahir(s.tempatLahir), selaraskanTanggalLahir(s.tanggalLahir, s.nik), s.alamat ?? null,
    s.namaAyah ?? null, s.namaIbu ?? null, s.hpOrtu ?? null,
    s.nfcUid ?? null,
    idSantri, s.noTes ?? null,
    s.status ?? 'Aktif',
    s.createdAt ?? now, now,
    points.overwrite ? 1 : 0,
  ];
  return { sql, params };
}

export async function bulkUpsertStudents(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders);
  if (gerbang.response) return gerbang.response;

  let body: { students: Partial<Student>[] };
  try { body = await request.json(); } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  if (!Array.isArray(body.students) || body.students.length === 0) {
    return error('Field "students" harus berupa array dan tidak boleh kosong', 400, corsHeaders);
  }

  const now = nowISO();
  let upserted = 0;
  const errors: string[] = [];

  // ID Santri otomatis: nomor urut per prefix agar tidak bentrok dalam satu batch
  const maxMap = maxSequencesByPrefix(await loadExistingIdSantri(env));

  // D1 batch limit is typically 100 statements. Chunk by 50 for safety.
  for (let i = 0; i < body.students.length; i += 50) {
    const chunk = body.students.slice(i, i + 50);
    const statements = chunk
      .filter(s => s.id && s.nama)
      .map(s => {
        const stmt = buildBulkUpsertStudentStatement(s, now, resolveIdSantri(s.id_santri, maxMap, s));
        return env.DB.prepare(stmt.sql).bind(...stmt.params);
      });

    if (statements.length > 0) {
      try {
        const results = await env.DB.batch(statements);
        results.forEach(r => {
          if (r.success) upserted++;
        });
      } catch (err) {
        errors.push((err as Error).message);
      }
    }
  }

  return json({
    ok: true,
    data: { upserted, errors },
    meta: { total: body.students.length }
  }, 200, corsHeaders);
}

// ─── POST /api/students/backfill-id-santri — Isi ID Santri yang masih kosong ──

interface MissingIdRow {
  id: string;
  nama: string;
  kelas: string | null;
  tingkat: string | null;
  angkatan: string | null;
}

/**
 * Generate ID Santri untuk semua santri yang belum punya.
 * Idempoten: hanya menyentuh baris yang `id_santri`-nya NULL/kosong.
 * Kirim { "dryRun": true } untuk melihat rencana tanpa menulis.
 */
export async function backfillIdSantri(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  // Massal menulis id_santri = tugas petugas. `x-api-key` hanya membuka jalur
  // baca, jadi route ini tetap butuh sesi staf.
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders);
  if (gerbang.response) return gerbang.response;

  let body: { dryRun?: boolean; academicYear?: number } = {};
  try { body = await request.json() as typeof body; } catch { /* body opsional */ }

  const requestedYear = Number(body.academicYear);
  const academicYear = Number.isFinite(requestedYear) && requestedYear > 2000
    ? requestedYear
    : CURRENT_ACADEMIC_YEAR;

  const { results } = await env.DB.prepare(`
    SELECT id, nama, kelas, tingkat, angkatan
    FROM students
    WHERE TRIM(COALESCE(id_santri, '')) = ''
    ORDER BY tingkat ASC, kelas ASC, nama ASC
  `).all();
  const missing = ((results as unknown as MissingIdRow[]) || []).filter(r => r.id);

  if (missing.length === 0) {
    return json({
      ok: true,
      data: { total: 0, updated: 0, dryRun: Boolean(body.dryRun), assignments: [] },
    }, 200, corsHeaders);
  }

  const maxMap = maxSequencesByPrefix(await loadExistingIdSantri(env));
  const assignments = missing.map(s => ({
    id: s.id,
    nama: s.nama,
    id_santri: nextIdSantriFromMaxMap(s, maxMap, academicYear),
  }));

  if (body.dryRun) {
    return json({
      ok: true,
      data: { total: assignments.length, updated: 0, dryRun: true, assignments },
    }, 200, corsHeaders);
  }

  const now = nowISO();
  let updated = 0;
  const errors: string[] = [];

  for (let i = 0; i < assignments.length; i += 50) {
    const chunk = assignments.slice(i, i + 50);
    const statements = chunk.map(a => env.DB.prepare(`
      UPDATE students SET id_santri = ?, updatedAt = ?
      WHERE id = ? AND TRIM(COALESCE(id_santri, '')) = ''
    `).bind(a.id_santri, now, a.id));

    try {
      const results = await env.DB.batch(statements);
      results.forEach(r => { if (r.success && (r.meta?.changes ?? 0) > 0) updated++; });
    } catch (err) {
      errors.push((err as Error).message);
    }
  }

  return json({
    ok: true,
    data: { total: assignments.length, updated, dryRun: false, errors },
  }, 200, corsHeaders);
}

// ─── POST /api/students/bulk-delete — Hapus massal / Purge Hijrah ─────────────

export async function bulkDeleteStudents(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders);
  if (gerbang.response) return gerbang.response;

  let body: { ids?: string[]; purgeHijrah?: boolean };
  try { body = await request.json(); } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  if (body.purgeHijrah) {
    // Hapus santri UUID hasil impor Hijrah (format 36 karakter dengan 4 tanda hubung)
    const res = await env.DB.prepare(`
      DELETE FROM students
      WHERE id LIKE '%-%-%-%-%' AND LENGTH(id) = 36
    `).run();

    return json({
      ok: true,
      data: {
        action: 'purge_hijrah',
        deletedCount: res.meta?.changes ?? 0,
        message: 'Data santri impor Hijrah berhasil dikosongkan.'
      }
    }, 200, corsHeaders);
  }

  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    return error('Field "ids" harus berupa array dan tidak boleh kosong', 400, corsHeaders);
  }

  let totalDeleted = 0;
  for (let i = 0; i < body.ids.length; i += 50) {
    const chunk = body.ids.slice(i, i + 50);
    const placeholders = chunk.map(() => '?').join(',');
    const stmt = env.DB.prepare(`DELETE FROM students WHERE id IN (${placeholders})`);
    const res = await stmt.bind(...chunk).run();
    totalDeleted += (res.meta?.changes ?? 0);
  }

  return json({
    ok: true,
    data: {
      action: 'bulk_delete',
      deletedCount: totalDeleted
    }
  }, 200, corsHeaders);
}

// ─── POST /api/students/bulk-patch — Update satu field set ke banyak santri ──

export async function bulkPatchStudents(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const gerbang = await gerbangTulisSantri(env, user, corsHeaders);
  if (gerbang.response) return gerbang.response;

  let body: { ids?: string[]; patch?: Record<string, unknown> };
  try { body = await request.json(); } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    return error('Field "ids" harus berupa array dan tidak boleh kosong', 400, corsHeaders);
  }
  if (body.ids.length > 10000) {
    return error('Maksimal 10000 santri per permintaan', 400, corsHeaders);
  }
  if (!body.patch || typeof body.patch !== 'object' || Array.isArray(body.patch)) {
    return error('Field "patch" harus berupa object', 400, corsHeaders);
  }

  const patch: Record<string, unknown> = { ...body.patch };
  if ('tempatLahir' in patch) patch.tempatLahir = rapikanTempatLahir(patch.tempatLahir);
  if ('tanggalLahir' in patch) patch.tanggalLahir = selaraskanTanggalLahir(patch.tanggalLahir, patch.nik);

  const fields = STUDENT_PATCH_FIELDS.filter(field => field in patch);
  if (fields.length === 0) {
    return error('Tidak ada field yang valid untuk diupdate', 400, corsHeaders);
  }

  const rawIds = body.ids.map(id => String(id).trim()).filter(Boolean);
  if (rawIds.length === 0) return error('Field "ids" tidak boleh kosong', 400, corsHeaders);

  const resolvedIds: string[] = [];
  for (const rawId of rawIds) {
    const existing = (await env.DB.prepare('SELECT id FROM students WHERE id = ?').bind(rawId).first<{ id: string }>())
      || (await cariSantriByKey(env, rawId));
    if (existing?.id) {
      resolvedIds.push(String(existing.id));
    } else {
      resolvedIds.push(rawId);
    }
  }
  const ids = Array.from(new Set(resolvedIds));

  const ts = nowISO();
  let totalUpdated = 0;

  // Batasi jumlah bind parameter per statement
  const chunkSize = Math.max(1, Math.min(50, Math.floor(250 / (fields.length + 1))));

  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const setClauses = fields.map(field => `${field} = ?`).concat('updatedAt = ?');
    const params: unknown[] = fields.map(field => patch[field] ?? null);
    params.push(ts, ...chunk);

    const placeholders = chunk.map(() => '?').join(',');
    const res = await env.DB
      .prepare(`UPDATE students SET ${setClauses.join(', ')} WHERE id IN (${placeholders})`)
      .bind(...params)
      .run();
    totalUpdated += (res.meta?.changes ?? 0);
  }

  return json({
    ok: true,
    data: {
      action: 'bulk_patch',
      requestedCount: ids.length,
      updatedCount: totalUpdated,
      fields
    }
  }, 200, corsHeaders);
}

