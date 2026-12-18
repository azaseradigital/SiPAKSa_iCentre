/**
 * tahfizh-keaktifan.ts
 *
 * Menghitung, membekukan, dan menyajikan keaktifan guru tahfizh per hari.
 *
 * Kenapa angka dibekukan: riwayat hafalan tidak disimpan di D1 — dibaca live dari
 * API Mootaba'ah yang bisa berubah atau mati. Tanpa snapshot, laporan Oktober
 * tidak akan terbaca sama di bulan April, dan kegagalan API satu hari akan
 * menjatuhkan peringkat seluruh guru.
 *
 * Sumber per jenis kegiatan (lihat migrasi 058):
 *   ziyadah / muroja'ah  -> API Mootaba'ah (?date=YYYY-MM-DD)
 *   ujian pekanan        -> D1 sesi_ujian (tipe 'Pekanan%'), tidak butuh API luar
 *   tasmi'               -> tidak ada sumbernya; tidak pernah dinilai
 */

import { Env } from '../types';
import { json, error } from '../cors';
import { DecodedToken } from '../auth';
import { resolveUserRole, isAdminRole } from '../rbac';
import { lookupEmailByUids } from './sso';

type CorsHeaders = Headers;

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const LEVELS = ['sd', 'smp', 'sma', 'mta'] as const;

const mootabaahUrl = (env: Env) =>
  (env.MOOTABAAH_API_URL || 'https://mootabaah.pages.dev').replace(/\/+$/, '');

const mootabaahHeaders = (env: Env): Record<string, string> => ({
  ...(env.MOOTABAAH_API_KEY ? { 'X-API-Key': env.MOOTABAAH_API_KEY } : {}),
});

// ─── Tanggal & nama ───────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0');

/** Kunci baris memakai hari lokal WIB, bukan UTC: absen/setoran pukul 00:00-06:59
 *  WIB masih milik tanggal hari itu. */
export const tanggalWIB = (d: Date = new Date()): string =>
  new Date(d.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);

/** 0=Minggu .. 6=Sabtu dari 'YYYY-MM-DD' — dihitung lewat UTC agar tidak
 *  bergantung pada zona waktu mesin. */
export const hariDariTanggal = (tanggal: string): number => {
  const [y, m, d] = tanggal.split('-').map(Number);
  if (!y || !m || !d) return -1;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

export const geserHari = (tanggal: string, delta: number): string => {
  const [y, m, d] = tanggal.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + delta));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};

/** Nama guru di tiga sumber ditulis berbeda-beda ("Ust. Tamrin", "tamrin",
 *  "Tamrin, A.Md."). Kunci pencocokan harus satu bentuk. */
export const normNama = (s?: string | null): string =>
  (s || '')
    .toLowerCase()
    .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd)\.?\s+/i, '')
    .replace(/\b(dr|drs|prof|lc|s\.pd|s\.kom|s\.ag|s\.sos|s\.h|s\.si|m\.pd|a\.md|s\.m)\b\.?/gi, '')
    .replace(/[.,']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const q = (v: unknown): string => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
};

// ─── Muat referensi ───────────────────────────────────────────────────────────

interface Roster {
  staff_id: string;
  nama: string;
  role: string;
  position: string;
  institution: string;
}

async function loadRoster(db: D1Database): Promise<Roster[]> {
  // Kecualian dibaca terakhir: jabatan "Guru Tahfizh" dari HR tidak selalu berarti
  // orang itu pengampu tahfizh, dan HR bukan tempat yang boleh kita koreksi.
  const { results } = await db
    .prepare(
      `SELECT id AS staff_id, name AS nama, COALESCE(role,'') AS role,
              COALESCE(position,'') AS position, COALESCE(institution,'') AS institution
       FROM authorized_staff
       WHERE COALESCE(status,'') NOT IN ('nonaktif','keluar')
         AND (LOWER(COALESCE(role,'')) = 'guru_tahfidz'
              OR LOWER(COALESCE(position,'')) LIKE '%tahfiz%'
              OR id IN (SELECT staff_id FROM guru_halaqah WHERE status = 'aktif'))
         AND id NOT IN (SELECT staff_id FROM guru_tahfizh_kecualian)
       ORDER BY name`
    )
    .all<Roster>();
  return (results || []) as Roster[];
}

interface Pemetaan {
  staff_id: string;
  group_ids: string[];
  lembagas: string[];
}

async function loadPemetaan(db: D1Database): Promise<Map<string, Pemetaan>> {
  const { results } = await db
    .prepare(
      `SELECT g.staff_id, g.halaqah_group_id, COALESCE(h.lembaga, g.lembaga, '') AS lembaga
       FROM guru_halaqah g LEFT JOIN halaqah_groups h ON h.id = g.halaqah_group_id
       WHERE g.status = 'aktif'`
    )
    .all<Record<string, string>>();

  const map = new Map<string, Pemetaan>();
  for (const r of results || []) {
    const row = r as Record<string, string>;
    const cur = map.get(row.staff_id) || { staff_id: row.staff_id, group_ids: [], lembagas: [] };
    cur.group_ids.push(row.halaqah_group_id);
    if (row.lembaga && !cur.lembagas.includes(row.lembaga)) cur.lembagas.push(row.lembaga);
    map.set(row.staff_id, cur);
  }
  return map;
}

async function loadAlias(db: D1Database): Promise<Map<string, string>> {
  const { results } = await db
    .prepare('SELECT alias_norm, staff_id FROM guru_nama_alias')
    .all<Record<string, string>>();
  const map = new Map<string, string>();
  for (const r of results || []) {
    const row = r as Record<string, string>;
    map.set(row.alias_norm, row.staff_id);
    map.set(normNama(row.alias_norm), row.staff_id);
  }
  return map;
}

/** Teks nama guru -> staff_id. Alias dulu (sudah disahkan), lalu kecocokan
 *  langsung ke nama roster. NULL berarti tidak dikenal — tidak boleh dipaksa. */
function resolveStaff(
  teks: string,
  alias: Map<string, string>,
  rosterByNorm: Map<string, string>
): string | null {
  const k = normNama(teks);
  if (!k) return null;
  return alias.get(k) || alias.get(teks.toLowerCase().trim()) || rosterByNorm.get(k) || null;
}

/** Denominator "cakupan": berapa santri yang tercatat di bawah nama ini. */
async function loadCakupan(db: D1Database): Promise<{ perTeksGuru: Map<string, number>; perNamaGrup: Map<string, number> }> {
  const guru = await db
    .prepare(
      `SELECT COALESCE(guruHalaqah,'') AS kunci, COUNT(*) AS n FROM students
       WHERE UPPER(COALESCE(status,'')) = 'AKTIF' GROUP BY 1`
    )
    .all<Record<string, unknown>>();
  const grup = await db
    .prepare(
      `SELECT COALESCE(namaHalaqah,'') AS kunci, COUNT(*) AS n FROM students
       WHERE UPPER(COALESCE(status,'')) = 'AKTIF' GROUP BY 1`
    )
    .all<Record<string, unknown>>();

  const perTeksGuru = new Map<string, number>();
  for (const r of guru.results || []) {
    const row = r as Record<string, unknown>;
    perTeksGuru.set(normNama(String(row.kunci || '')), Number(row.n) || 0);
  }
  const perNamaGrup = new Map<string, number>();
  for (const r of grup.results || []) {
    const row = r as Record<string, unknown>;
    perNamaGrup.set(String(row.kunci || '').trim().toLowerCase(), Number(row.n) || 0);
  }
  return { perTeksGuru, perNamaGrup };
}

async function loadNamaGrup(db: D1Database): Promise<Map<string, string>> {
  const { results } = await db.prepare('SELECT id, COALESCE(name, code, id) AS name FROM halaqah_groups').all<Record<string, string>>();
  const map = new Map<string, string>();
  for (const r of results || []) map.set((r as Record<string, string>).id, String((r as Record<string, string>).name || ''));
  return map;
}

// ─── Bacaan kegiatan satu hari ────────────────────────────────────────────────

interface Entri {
  staff_id: string | null;
  teks_guru: string;
  jenis: 'ziyadah' | 'murojaah' | 'hadits' | 'absen';
  santri: string;
  /** uid akun Firebase `mootabaah` yang mengetik baris — ada di 128/128 baris
   *  saat API probe 2026-10-15. Ini satu-satunya bukti "diisi sendiri". */
  penulis: string;
}

async function ambilMootabaahHarian(env: Env, tanggal: string): Promise<{ entri: Entri[]; gagal: string[]; kosong: boolean }> {
  const entri: Entri[] = [];
  const gagal: string[] = [];
  let jumlahRespons = 0;

  const jenisPath: Array<[Entri['jenis'], string]> = [
    ['ziyadah', 'setoran'],
    ['murojaah', 'murojaah'],
    ['hadits', 'hadits'],
    ['absen', 'absen'],
  ];

  for (const [jenis, path] of jenisPath) {
    for (const lvl of LEVELS) {
      try {
        const res = await fetch(`${mootabaahUrl(env)}/api/${path}?jenjang=${lvl}&date=${tanggal}`, {
          headers: mootabaahHeaders(env),
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok) {
          gagal.push(`${path}/${lvl}:${res.status}`);
          continue;
        }
        const items = (await res.json()) as any[];
        if (!Array.isArray(items)) continue;
        jumlahRespons += items.length;
        for (const it of items) {
          let p: any = {};
          try {
            p = typeof it.payload === 'string' ? JSON.parse(it.payload) : it.payload || {};
          } catch {
            p = {};
          }
          entri.push({
            staff_id: null,
            teks_guru: String(p.guruHalaqoh || p.namaHalaqoh || it.halaqoh || ''),
            jenis,
            santri: String(it.santri || p.namaSiswa || p.nik || p.nisn || ''),
            penulis: String(it.penulis || it.penulis_uid || it.created_by || ''),
          });
        }
      } catch (e) {
        gagal.push(`${path}/${lvl}`);
      }
    }
  }

  // Semua permintaan HTTP gagal = API mati / kunci salah. Sebagian gagal = dihitung
  // apa adanya; kegagalan total jangan sampai menjatuhkan peringkat semua guru.
  const kosong = gagal.length === LEVELS.length * jenisPath.length;
  return { entri, gagal, kosong };
}

// ─── Siapa yang mengetik barisnya? ───────────────────────────────────────────
// Kebijakan Kabid: data diisi oleh guru yang bersangkutan. API Mootaba'ah
// menyimpan uid penulis di tiap baris; tabel guru_penulis_uid (migrasi 060)
// adalah tempat kita mengenalinya. uid yang belum dikenal dicoba lagi pada
// snapshot berikutnya, jadi kegagalan Admin API tidak pernah menyalahkan guru.

interface PenulisInfo {
  staff_id: string | null;
  email: string;
  nama: string;
}

async function petakanPenulis(env: Env, uids: string[]): Promise<Map<string, PenulisInfo>> {
  const db = env.DB;
  const map = new Map<string, PenulisInfo>();

  const { results: knownRows } = await db
    .prepare('SELECT uid, email, staff_id, nama FROM guru_penulis_uid')
    .all<Record<string, string>>();
  for (const r of knownRows || []) {
    const row = r as Record<string, string>;
    map.set(row.uid, { staff_id: row.staff_id || null, email: row.email || '', nama: row.nama || '' });
  }

  const asing = [...new Set(uids.filter(u => u && !map.has(u)))];
  if (!asing.length) return map;

  let emailOlehUid: Map<string, string>;
  try {
    emailOlehUid = await lookupEmailByUids(env, asing);
  } catch (e) {
    console.warn('[keaktifan] Lookup uid penulis gagal, dicoba lagi besok:', (e as Error).message);
    return map;
  }

  const emails = [...new Set([...emailOlehUid.values()])];
  const byEmail = new Map<string, { id: string; name: string }>();
  if (emails.length) {
    const tanda = emails.map((_, i) => `?${i + 1}`).join(',');
    const { results } = await db
      .prepare(`SELECT id, name, LOWER(email) AS email FROM authorized_staff WHERE LOWER(email) IN (${tanda})`)
      .bind(...emails)
      .all<Record<string, string>>();
    for (const r of results || []) {
      const row = r as Record<string, string>;
      if (!byEmail.has(row.email)) byEmail.set(row.email, { id: row.id, name: row.name });
    }
  }

  const simpan: D1PreparedStatement[] = [];
  for (const uid of asing) {
    const email = emailOlehUid.get(uid) || '';
    const staf = byEmail.get(email) || null;
    const info: PenulisInfo = { staff_id: staf?.id || null, email, nama: staf?.name || '' };
    map.set(uid, info);
    if (!email) continue;  // uid tak punya akun = jangan simpan, coba lagi nanti
    simpan.push(db
      .prepare(
        `INSERT INTO guru_penulis_uid (uid, email, staff_id, nama, sumber) VALUES (?1, ?2, ?3, ?4, 'admin_api')
         ON CONFLICT(uid) DO UPDATE SET
           email = excluded.email,
           staff_id = COALESCE(excluded.staff_id, guru_penulis_uid.staff_id),
           nama = COALESCE(NULLIF(excluded.nama, ''), guru_penulis_uid.nama),
           updated_at = datetime('now')`
      )
      .bind(uid, email, info.staff_id, info.nama));
  }
  if (simpan.length) await db.batch(simpan);

  return map;
}

interface UjianHarian {
  staff_id: string | null;
  penguji: string;
  kelas_jenis: 'ujian_lama' | 'ujian_baru' | 'ujian_pekanan_tanpa_hari' | 'ujian_lain';
  lembaga: string | null;
  santri_id: string | null;
  nama_grup: string;
  tipe: string;
}

/** Ujian pekanan sudah hidup di D1, dengan tiga varian ejaan ("Pekanan",
 *  "Pekanan (Hafalan Lama)", "Pekanan (Hafalan Baru)"). Varian tanpa rincian
 *  dibedakan dari hari: Senin = hafalan lama, Jumat = hafalan baru.
 *  Tanggal dibaca sebagai hari lokal WIB, bukan UTC. */
export async function ambilUjianHarian(db: D1Database, tanggal: string): Promise<UjianHarian[]> {
  const { results } = await db
    .prepare(
      `SELECT u.penguji, u.examiner_name, u.tipe_ujian, u.santri_id, s.tingkat AS lembaga, s.namaHalaqah AS grup,
              strftime('%w', datetime(strftime('%Y-%m-%d %H:%M:%S', substr(u.selesai_at,1,19)), '+7 hours')) AS hari
       FROM sesi_ujian u LEFT JOIN students s ON s.id = u.santri_id
       WHERE u.selesai_at IS NOT NULL AND u.selesai_at <> ''
         AND substr(datetime(strftime('%Y-%m-%d %H:%M:%S', substr(u.selesai_at,1,19)), '+7 hours'),1,10) = ?1`
    )
    .bind(tanggal)
    .all<Record<string, unknown>>();

  const out: UjianHarian[] = [];
  for (const r of results || []) {
    const row = r as Record<string, unknown>;
    const tipe = String(row.tipe_ujian || '');
    const hari = Number(row.hari);
    let kelas: UjianHarian['kelas_jenis'];
    if (!/^pekanan/i.test(tipe)) kelas = 'ujian_lain';
    else if (/lama/i.test(tipe)) kelas = 'ujian_lama';
    else if (/baru/i.test(tipe)) kelas = 'ujian_baru';
    else kelas = hari === 1 ? 'ujian_lama' : hari === 5 ? 'ujian_baru' : 'ujian_pekanan_tanpa_hari';

    out.push({
      staff_id: null,
      penguji: String(row.penguji || row.examiner_name || ''),
      kelas_jenis: kelas,
      lembaga: row.lembaga ? String(row.lembaga) : null,
      santri_id: row.santri_id ? String(row.santri_id) : null,
      nama_grup: String(row.grup || ''),
      tipe,
    });
  }
  return out;
}

async function ambilLibur(db: D1Database, tanggal: string) {
  const { results } = await db
    .prepare('SELECT cakupan, kunci, jenis, keterangan FROM hari_libur WHERE tanggal = ?1')
    .bind(tanggal)
    .all<Record<string, string>>();
  return (results || []) as Array<{ cakupan: string; kunci: string; jenis: string; keterangan: string }>;
}

async function ambilPengecualian(db: D1Database, tanggal: string) {
  const { results } = await db
    .prepare(
      `SELECT id, staff_id, jenis FROM guru_pengecualian
       WHERE status = 'disetujui' AND tanggal_mulai <= ?1
         AND (tanggal_akhir IS NULL OR tanggal_akhir = '' OR tanggal_akhir >= ?2)`
    )
    .bind(tanggal, tanggal)
    .all<Record<string, string>>();
  const map = new Map<string, { id: string; jenis: string }>();
  for (const r of results || []) {
    const row = r as Record<string, string>;
    map.set(row.staff_id, { id: row.id, jenis: row.jenis });
  }
  return map;
}

async function ambilHarapan(db: D1Database): Promise<Map<string, string[]>> {
  const { results } = await db
    .prepare('SELECT lembaga, hari, kegiatan FROM harapan_harian')
    .all<Record<string, unknown>>();
  const map = new Map<string, string[]>();
  for (const r of results || []) {
    const row = r as Record<string, unknown>;
    const key = `${String(row.lembaga)}|${Number(row.hari)}`;
    const cur = map.get(key) || [];
    cur.push(String(row.kegiatan));
    map.set(key, cur);
  }
  return map;
}

async function ambilKeharusanGrup(db: D1Database): Promise<Map<string, Set<number>>> {
  const { results } = await db
    .prepare('SELECT halaqah_group_id, hari FROM halaqah_hari_wajib WHERE wajib = 0')
    .all<Record<string, unknown>>();
  const map = new Map<string, Set<number>>();
  for (const r of results || []) {
    const row = r as Record<string, unknown>;
    const key = String(row.halaqah_group_id);
    const cur = map.get(key) || new Set<number>();
    cur.add(Number(row.hari));
    map.set(key, cur);
  }
  return map;
}

async function ambilLogin(db: D1Database, tanggal: string): Promise<Set<string>> {
  const { results } = await db
    .prepare(
      `SELECT DISTINCT staff_id FROM akses_oleh_pengguna
       WHERE staff_id IS NOT NULL
         AND substr(datetime(terjadi_pada, '+7 hours'),1,10) = ?1`
    )
    .bind(tanggal)
    .all<Record<string, string>>();
  return new Set((results || []).map(r => (r as Record<string, string>).staff_id));
}

// ─── Perhitungan inti ─────────────────────────────────────────────────────────

const TIER = (pct: number) => (pct >= 80 ? 'Sangat Disiplin' : pct >= 65 ? 'Disiplin' : pct >= 45 ? 'Cukup Disiplin' : 'Perlu Pembinaan');

interface HasilHarian {
  tanggal: string;
  ditulis: number;
  guru_roster: number;
  sumber_data: string;
  gagal_api: string[];
  catatan: string;
}

/**
 * Hitung lalu bekukan satu hari. Dipanggil cron (hari sebelumnya) dan endpoint
 * backfill. `mode='backfill'` menandai baris supaya deteksi telat tidak memakai
 * umur data yang tidak pernah kita amati.
 */
export async function hitungSnapshotHarian(
  env: Env,
  tanggal: string,
  mode: 'harian' | 'backfill' = 'harian'
): Promise<HasilHarian> {
  const db = env.DB;
  const hari = hariDariTanggal(tanggal);

  const [roster, pemetaan, alias, cakupan, namaGrup, libur, pengecualian, harapan, liburGrup, login] = await Promise.all([
    loadRoster(db),
    loadPemetaan(db),
    loadAlias(db),
    loadCakupan(db),
    loadNamaGrup(db),
    ambilLibur(db, tanggal),
    ambilPengecualian(db, tanggal),
    ambilHarapan(db),
    ambilKeharusanGrup(db),
    ambilLogin(db, tanggal),
  ]);

  const rosterByNorm = new Map<string, string>();
  for (const r of roster) rosterByNorm.set(normNama(r.nama), r.staff_id);

  const mootabaah = await ambilMootabaahHarian(env, tanggal);

  // Backfill manual tidak boleh menulis angka yang tidak lengkap. Satu tarikan
  // yang hilang berarti sebagian setoran hari itu tidak terlihat, dan angka itu
  // lalu membekukan guru sebagai bolong di arsip bulan — tuduhan yang tidak bisa
  // dibuktikan balik. Cron harian tetap seperti biasa (ia hanya melihat kemarin).
  if (mode === 'backfill' && !mootabaah.kosong && mootabaah.gagal.length) {
    return {
      tanggal,
      ditulis: 0,
      guru_roster: 0,
      sumber_data: 'ditolak_tarikan_sebagian',
      gagal_api: mootabaah.gagal,
      catatan: `Tidak ada yang ditulis: ${mootabaah.gagal.length} dari 16 tarikan Mootaba'ah gagal. Arsip hari ini dibiarkan apa adanya, coba lagi nanti.`,
    };
  }

  const ujian = await ambilUjianHarian(db, tanggal);
  const penulis = await petakanPenulis(env, mootabaah.entri.map(e => e.penulis));

  const grupIdOlehNama = new Map<string, string>();
  for (const [id, nama] of namaGrup) grupIdOlehNama.set(nama.trim().toLowerCase(), id);

  // Kelompokkan bacaan per guru
  type Accum = {
    ziyadah: number; murojaah: number; hadits: number; absen: number;
    ujian_lama: number; ujian_baru: number; ujian_tanpa_hari: number; ujian_lain: number;
    santri: Set<string>; ujian_kredit: number; ujian_sesuai_halaqah: number;
    ujian_tanpa_santri: number;
    penulis_sendiri: number; penulis_orang_lain: number; penulis_tak_dikenal: number;
  };
  const acc = new Map<string, Accum>();
  const baru = (): Accum => ({
    ziyadah: 0, murojaah: 0, hadits: 0, absen: 0,
    ujian_lama: 0, ujian_baru: 0, ujian_tanpa_hari: 0, ujian_lain: 0,
    santri: new Set<string>(), ujian_kredit: 0, ujian_sesuai_halaqah: 0, ujian_tanpa_santri: 0,
    penulis_sendiri: 0, penulis_orang_lain: 0, penulis_tak_dikenal: 0,
  });
  const get = (id: string) => {
    if (!acc.has(id)) acc.set(id, baru());
    return acc.get(id)!;
  };

  for (const e of mootabaah.entri) {
    const info = e.penulis ? penulis.get(e.penulis) : undefined;
    // Nama halaqah sering ditulis beda ("Ust. Tamrin" vs "tamrin"). Kalau teks
    // itu tidak dikenal tapi uid penulisnya dikenal, barisnya tetap milik guru
    // yang mengetik — bukan hilang dari laporan.
    const id = resolveStaff(e.teks_guru, alias, rosterByNorm) || info?.staff_id || null;
    if (!id) continue;
    const a = get(id);
    a[e.jenis]++;
    if (e.santri) a.santri.add(`${e.jenis}:${e.santri}`);
    if (!info?.staff_id) a.penulis_tak_dikenal++;
    else if (info.staff_id === id) a.penulis_sendiri++;
    else a.penulis_orang_lain++;
  }

  for (const u of ujian) {
    const id = resolveStaff(u.penguji, alias, rosterByNorm);
    if (!id) continue;
    const a = get(id);
    if (u.kelas_jenis === 'ujian_lama') a.ujian_lama++;
    else if (u.kelas_jenis === 'ujian_baru') a.ujian_baru++;
    else if (u.kelas_jenis === 'ujian_pekanan_tanpa_hari') a.ujian_tanpa_hari++;
    else a.ujian_lain++;
    if (u.santri_id) a.santri.add(`ujian:${u.santri_id}`);
    a.ujian_kredit++;

    // Atribusi: yang menguji = yang membina santri itu? Kalau santri tidak
    // tercatat di halaqah guru ini, barisnya tetap dihitung (dia memang kerja)
    // tapi ditandai supaya bisa dibedakan saat ada sanggahan.
    const groupId = grupIdOlehNama.get((u.nama_grup || '').trim().toLowerCase());
    if (!u.santri_id || !u.lembaga) a.ujian_tanpa_santri++;
    if (groupId && pemetaan.get(id)?.group_ids.includes(groupId)) a.ujian_sesuai_halaqah++;
  }

  const liburPondok = libur.filter(l => l.cakupan === 'pondok');
  const liburLembaga = new Set(libur.filter(l => l.cakupan === 'lembaga').map(l => l.kunci));
  const liburHalaqah = new Set(libur.filter(l => l.cakupan === 'halaqah').map(l => l.kunci));

  // API Mootaba'ah mati = jangan tulis 0. Angka hari itu yang sudah ada
  // dipertahankan, dan barisnya ditandai 'snapshot_lama' supaya laporan jujur
  // tentang sumbernya.
  const lama = new Map<string, Record<string, number>>();
  if (mootabaah.kosong) {
    const { results: barisLamaHariIni } = await db
      .prepare(
        `SELECT staff_id, entri_ziyadah, entri_murojaah, entri_penulis_sendiri,
                entri_penulis_orang_lain, entri_penulis_tak_dikenal
         FROM guru_tahfizh_harian WHERE tanggal = ?1`
      )
      .bind(tanggal)
      .all<Record<string, number>>();
    for (const r of barisLamaHariIni || []) {
      lama.set(String((r as Record<string, number>).staff_id), r as Record<string, number>);
    }
  }

  const statements: string[] = [];
  let ditulis = 0;

  for (const r of roster) {
    const p = pemetaan.get(r.staff_id);
    const lembagas = p?.lembagas?.length
      ? p.lembagas
      : [r.institution && ['SDITA', 'SMPITA', 'SMAITA', 'MTA'].includes(r.institution.toUpperCase())
          ? r.institution.toUpperCase()
          : ''];
    const kegiatan = new Set<string>();
    for (const lg of lembagas) {
      for (const k of harapan.get(`${lg}|${hari}`) || []) kegiatan.add(k);
    }

    // Wajib = ada harapan kegiatan hari itu, dan tidak libur, dan tidak dikecualikan.
    const liburHariIni = liburPondok.length
      ? `libur_pondok:${liburPondok[0].keterangan}`
      : lembagas.length && lembagas.every(lg => liburLembaga.has(lg))
        ? 'libur_lembaga'
        : p && p.group_ids.length && p.group_ids.every(g => liburHalaqah.has(g) || (liburGrup.get(g)?.has(hari) ?? false))
          ? 'libur_halaqah'
          : null;

    const pengecualianHariIni = pengecualian.get(r.staff_id) || null;
    let hariWajib = kegiatan.size > 0 && !kegiatan.has('tidak_wajib') ? 1 : 0;
    let alasan: string | null = liburHariIni;

    // Libur membebalkan kewajiban, bukan cuma memberi label: sebelumnya hanya
    // `pengecualian` yang menurunkan hariWajib, sehingga hari yang ditetapkan
    // Kepsek sebagai libur tetap dihitung bolong.
    if (hariWajib && liburHariIni) hariWajib = 0;

    // Kewajiban dihitung per halaqah. Tanpa pemetaan halaqah aktif tidak ada
    // dasar hari wajib — guru (dan baris uji di roster) tampil "tidak dinilai".
    if (hariWajib && !(p && p.group_ids.length)) {
      hariWajib = 0;
      alasan = 'halaqah_belum_dipetakan';
    }

    if (pengecualianHariIni) {
      hariWajib = 0;
      alasan = `pengecualian:${pengecualianHariIni.jenis}`;
    }
    if (alasan === null && !hariWajib) alasan = 'hari_tidak_wajib';

    const a = acc.get(r.staff_id) || baru();

    // API Mootaba'ah mati = pakai angka hari itu yang sudah pernah dibekukan.
    // Urutannya penting: penilaian terpenuhi/sesuai di bawah harus membaca
    // angka akhir ini, bukan accumulator kosong, supaya hari yang sudah terisi
    // tidak tiba-tiba jadi bolong hanya karena jaringan bermasalah.
    const sumberData = mootabaah.kosong ? 'snapshot_lama' : mode === 'backfill' ? 'backfill' : 'mootabaah_api';
    const barisLama = mootabaah.kosong ? lama.get(r.staff_id) || null : null;
    const ambilLama = (kolom: string, sekarang: number) =>
      Number((barisLama as Record<string, number> | null)?.[kolom] ?? sekarang);
    const ziyadahAkhir = mootabaah.kosong ? ambilLama('entri_ziyadah', a.ziyadah) : a.ziyadah;
    const murojaahAkhir = mootabaah.kosong ? ambilLama('entri_murojaah', a.murojaah) : a.murojaah;
    const penulisSendiri = mootabaah.kosong ? ambilLama('entri_penulis_sendiri', a.penulis_sendiri) : a.penulis_sendiri;
    const penulisOrangLain = mootabaah.kosong ? ambilLama('entri_penulis_orang_lain', a.penulis_orang_lain) : a.penulis_orang_lain;
    const penulisTakDikenal = mootabaah.kosong ? ambilLama('entri_penulis_tak_dikenal', a.penulis_tak_dikenal) : a.penulis_tak_dikenal;

    const entriDinilai = ziyadahAkhir + murojaahAkhir + a.ujian_lama + a.ujian_baru + a.ujian_tanpa_hari;
    const harapanKecil = new Set(kegiatan);

    // Terpenuhi = harapan hari itu terisi APA pun; sesuai_aturan = jenis yang
    // memang dijadwalkan. Dua-duanya disimpan supaya tidak ada guru tertuduh
    // oleh aturan hari-vs-jenis yang di lapangan masih longgar.
    let terpenuhi: number | null = null;
    let sesuaiAturan: number | null = null;
    if (hariWajib) {
      // Semua entri hari itu, termasuk ujian non-pekanan (PTS, Kenaikan Juz,
      // Marhalah): guru yang menguji PTS sedang bekerja, bukan bolong.
      terpenuhi = entriDinilai + a.ujian_lain > 0 ? 1 : 0;

      const cocok =
        (harapanKecil.has('ziyadah') && ziyadahAkhir > 0) ||
        (harapanKecil.has('setoran_harian') && ziyadahAkhir + murojaahAkhir > 0) ||
        (harapanKecil.has('ujian_pekanan_hafalan_lama') && a.ujian_lama > 0) ||
        (harapanKecil.has('ujian_pekanan_hafalan_baru') && a.ujian_baru > 0);
      sesuaiAturan = cocok ? 1 : 0;
    }

    // `perNamaGrup` menghitung santri berdasar TEKS nama grup, sedangkan seorang guru
    // bisa menaut dua baris `halaqah_groups` yang namanya kembar (lembaga berbeda).
    // Menjumlah per baris membuat cakupan yang sama tercatat dua kali — Naufal
    // dilaporkan membina 22 santri padahal grupnya berisi 11.
    const namaGrupUnik = new Set<string>();
    let santriBinaan = 0;
    for (const g of p?.group_ids || []) {
      const kunci = (namaGrup.get(g) || '').trim().toLowerCase();
      if (!kunci || namaGrupUnik.has(kunci)) continue;
      namaGrupUnik.add(kunci);
      santriBinaan += cakupan.perNamaGrup.get(kunci) || 0;
    }
    if (!santriBinaan) santriBinaan = cakupan.perTeksGuru.get(normNama(r.nama)) || 0;

    statements.push(
      `(${q(r.staff_id)}, ${q(tanggal)}, ${q(lembagas.filter(Boolean).join('|') || null)}, ` +
        `${q(p ? JSON.stringify(p.group_ids) : null)}, ${hariWajib}, ${q(alasan)}, ${q(pengecualianHariIni?.id ?? null)}, ` +
        `${q([...kegiatan].join('|') || null)}, ${ziyadahAkhir}, ${murojaahAkhir}, ${a.ujian_lama}, ${a.ujian_baru}, ` +
        `${a.ujian_tanpa_hari}, ${a.ujian_lain}, 0, ${entriDinilai}, ` +
        `${terpenuhi === null ? 'NULL' : terpenuhi}, ${sesuaiAturan === null ? 'NULL' : sesuaiAturan}, ` +
        `${a.ujian_kredit ? (a.ujian_sesuai_halaqah > 0 ? 1 : 0) : 'NULL'}, ${a.ujian_tanpa_santri}, ${a.santri.size}, ${santriBinaan}, ` +
        `${penulisSendiri}, ${penulisOrangLain}, ${penulisTakDikenal}, ` +
        `${q(sumberData)}, ${q(mode === 'backfill' ? 'backfill' : 'd1_sesi_ujian')}, ${q('belum_ada')}, ` +
        `${login.has(r.staff_id) ? 1 : 'NULL'}, ${login.has(r.staff_id) ? q('akses_log') : 'NULL'}, ` +
        // pertama_kali_dilihat NOT NULL: backfill tetap.stampi "now" (baris itu baru
        // terlihat hari ini), dan ON CONFLICT COALESCE menjaga nilai lama.
        `${q(new Date().toISOString())}, ${q(new Date().toISOString())})`
    );
    ditulis++;
  }

  if (statements.length) {
    const sql = `
      INSERT INTO guru_tahfizh_harian (
        staff_id, tanggal, lembaga, halaqah_group_ids, hari_wajib, alasan_bukan_wajib, pengecualian_id,
        harapan, entri_ziyadah, entri_murojaah, entri_ujian_lama, entri_ujian_baru,
        entri_ujian_pekanan_tanpa_hari, entri_ujian_lain, entri_tasmi, entri,
        terpenuhi, sesuai_aturan, atribusi_sesuai, santri_ujian_tak_terpasangkan,
        santri_terinput, santri_binaan,
        entri_penulis_sendiri, entri_penulis_orang_lain, entri_penulis_tak_dikenal,
        sumber_data, sumber_ujian, sumber_tasmi,
        login_ada, sumber_login, pertama_kali_dilihat, dihitung_pada
      ) VALUES ${statements.join(',')}
      ON CONFLICT(staff_id, tanggal) DO UPDATE SET
        lembaga = excluded.lembaga,
        halaqah_group_ids = excluded.halaqah_group_ids,
        hari_wajib = excluded.hari_wajib,
        alasan_bukan_wajib = excluded.alasan_bukan_wajib,
        pengecualian_id = excluded.pengecualian_id,
        harapan = excluded.harapan,
        entri_ziyadah = excluded.entri_ziyadah,
        entri_murojaah = excluded.entri_murojaah,
        entri_ujian_lama = excluded.entri_ujian_lama,
        entri_ujian_baru = excluded.entri_ujian_baru,
        entri_ujian_pekanan_tanpa_hari = excluded.entri_ujian_pekanan_tanpa_hari,
        entri_ujian_lain = excluded.entri_ujian_lain,
        entri = excluded.entri,
        terpenuhi = excluded.terpenuhi,
        sesuai_aturan = excluded.sesuai_aturan,
        atribusi_sesuai = excluded.atribusi_sesuai,
        santri_terinput = excluded.santri_terinput,
        santri_binaan = excluded.santri_binaan,
        entri_penulis_sendiri = excluded.entri_penulis_sendiri,
        entri_penulis_orang_lain = excluded.entri_penulis_orang_lain,
        entri_penulis_tak_dikenal = excluded.entri_penulis_tak_dikenal,
        sumber_data = excluded.sumber_data,
        sumber_ujian = excluded.sumber_ujian,
        login_ada = COALESCE(guru_tahfizh_harian.login_ada, excluded.login_ada),
        sumber_login = COALESCE(guru_tahfizh_harian.sumber_login, excluded.sumber_login),
        pertama_kali_dilihat = COALESCE(guru_tahfizh_harian.pertama_kali_dilihat, excluded.pertama_kali_dilihat),
        dihitung_pada = excluded.dihitung_pada`;
    await db.prepare(sql).run();
  }

  return {
    tanggal,
    ditulis,
    guru_roster: roster.length,
    sumber_data: mootabaah.kosong ? 'snapshot_lama' : mode,
    gagal_api: mootabaah.gagal,
    catatan: mootabaah.kosong
      ? 'API Mootaba\'ah tidak bisa dihubungi; angka lama dipertahankan, bukan ditulis 0.'
      : '',
  };
}

// ─── Laporan bulanan ──────────────────────────────────────────────────────────

export async function rekapBulan(env: Env, bulan: string) {
  const db = env.DB;
  const [roster, pemetaan] = await Promise.all([loadRoster(db), loadPemetaan(db)]);

  const { results } = await db
    .prepare(
      `SELECT staff_id,
              SUM(hari_wajib) AS hari_wajib,
              SUM(CASE WHEN hari_wajib = 1 AND terpenuhi = 1 THEN 1 ELSE 0 END) AS hari_terpenuhi,
              SUM(CASE WHEN hari_wajib = 1 AND sesuai_aturan = 1 THEN 1 ELSE 0 END) AS hari_sesuai,
              SUM(CASE WHEN hari_wajib = 1 AND terpenuhi = 0 THEN 1 ELSE 0 END) AS hari_bolong,
              SUM(CASE WHEN hari_wajib = 0 AND alasan_bukan_wajib LIKE 'pengecualian%' THEN 1 ELSE 0 END) AS hari_dikecualikan,
              SUM(entri_ziyadah) AS ziyadah, SUM(entri_murojaah) AS murojaah,
              SUM(entri_ujian_lama) AS ujian_lama, SUM(entri_ujian_baru) AS ujian_baru,
              SUM(entri_ujian_pekanan_tanpa_hari) AS ujian_tanpa_hari, SUM(entri_ujian_lain) AS ujian_lain,
              SUM(santri_terinput) AS santri_terinput, MAX(santri_binaan) AS santri_binaan,
              SUM(entri_penulis_sendiri) AS penulis_sendiri,
              SUM(entri_penulis_orang_lain) AS penulis_orang_lain,
              SUM(entri_penulis_tak_dikenal) AS penulis_tak_dikenal,
              SUM(CASE WHEN login_ada = 1 THEN 1 ELSE 0 END) AS hari_login,
              GROUP_CONCAT(DISTINCT sumber_data) AS sumber,
              GROUP_CONCAT(DISTINCT CASE WHEN hari_wajib = 1 AND terpenuhi = 0 THEN tanggal END) AS tanggal_bolong,
              COUNT(*) AS baris_snapshot
       FROM guru_tahfizh_harian
       WHERE substr(tanggal,1,7) = ?1
       GROUP BY staff_id`
    )
    .bind(bulan)
    .all<Record<string, unknown>>();

  const byStaff = new Map<string, Record<string, unknown>>();
  for (const r of results || []) byStaff.set(String((r as Record<string, unknown>).staff_id), r as Record<string, unknown>);

  const baris = roster.map(r => {
    const s = byStaff.get(r.staff_id);
    const wajib = Number(s?.hari_wajib || 0);
    const penuh = Number(s?.hari_terpenuhi || 0);
    const pct = wajib ? Math.round((penuh / wajib) * 100) : 0;
    const binaan = Number(s?.santri_binaan || 0);
    const sendiri = Number(s?.penulis_sendiri || 0);
    const orangLain = Number(s?.penulis_orang_lain || 0);
    const takDikenal = Number(s?.penulis_tak_dikenal || 0);
    // Penulis tak dikenal tidak boleh menjatuhkan guru: uid yang belum kita tautkan
    // ke orang mana pun bukan bukti salah isi, tapi bukti keterbatasan data kita.
    const dinilai = sendiri + orangLain;
    return {
      staff_id: r.staff_id,
      nama: r.nama,
      role: r.role,
      position: r.position,
      institution: r.institution,
      halaqah_dipetakan: pemetaan.get(r.staff_id)?.group_ids.length || 0,
      hari_wajib: wajib,
      hari_terpenuhi: penuh,
      hari_sesuai: Number(s?.hari_sesuai || 0),
      hari_bolong: Number(s?.hari_bolong || 0),
      hari_dikecualikan: Number(s?.hari_dikecualikan || 0),
      persentase: wajib ? pct : null,
      predikat: wajib ? TIER(pct) : null,
      ziyadah: Number(s?.ziyadah || 0),
      murojaah: Number(s?.murojaah || 0),
      ujian_lama: Number(s?.ujian_lama || 0),
      ujian_baru: Number(s?.ujian_baru || 0),
      ujian_tanpa_hari: Number(s?.ujian_tanpa_hari || 0),
      ujian_lain: Number(s?.ujian_lain || 0),
      santri_terinput: Number(s?.santri_terinput || 0),
      santri_binaan: binaan,
      // Kebijakan: diisi oleh guru yang bersangkutan. Ini bukti per baris, bukan
      // asumsi — dan hanya dinilai dari baris yang penulisnya kita kenal
      // (sendiri + orang lain). Baris tak dikenal dilaporkan terpisah, bukan dihitung.
      penulis_sendiri: sendiri,
      penulis_orang_lain: orangLain,
      penulis_tak_dikenal: takDikenal,
      persen_diisi_sendiri: dinilai ? Math.round((sendiri / dinilai) * 100) : null,
      hari_login: Number(s?.hari_login || 0),
      tanggal_bolong: String(s?.tanggal_bolong || '').split(',').filter(Boolean),
      baris_snapshot: Number(s?.baris_snapshot || 0),
      sumber: String(s?.sumber || ''),
    };
  });

  baris.sort((a, b) => (b.persentase ?? -1) - (a.persentase ?? -1) || a.nama.localeCompare(b.nama));

  const jumlahHari = await db
    .prepare("SELECT COUNT(DISTINCT tanggal) AS n FROM guru_tahfizh_harian WHERE substr(tanggal,1,7) = ?1 AND hari_wajib = 1")
    .bind(bulan)
    .first<{ n: number }>();
  const tercatat = Number(jumlahHari?.n || 0);

  return {
    bulan,
    hari_wajib_tercatat: tercatat,
    guru: baris,
    catatan: tercatat === 0
      ? 'Belum ada snapshot untuk bulan ini. Angka tidak boleh dihitung dari API hidup.'
      : '',
  };
}

// ─── Cron ─────────────────────────────────────────────────────────────────────

/**
 * Bekukan hari kemarin (WIB). Cron jalan 03:00 WIB, jadi hari yang baru lewat
 * sudah punya data lengkap; hari berjalan sengaja belum dinilai supaya guru
 * tidak dihukum oleh kekosongan yang masih bisa mereka isi.
 */
export async function snapshotCronHarian(env: Env): Promise<HasilHarian> {
  return hitungSnapshotHarian(env, geserHari(tanggalWIB(), -1), 'harian');
}

// ─── HTTP ─────────────────────────────────────────────────────────────────────
const ROLE_BEBAS = ['super_admin', 'admin', 'kabid_tahfizh'];
const ROLE_KAPRODI = ['kepala_sekolah', 'kepala', 'kepsek'];

async function caller(env: Env, user: DecodedToken) {
  const r = await resolveUserRole(env, user);
  return {
    ...r,
    admin: isAdminRole(r.role, r.position) || ROLE_BEBAS.includes(r.role),
    kepsek: ROLE_KAPRODI.includes(r.role) || /kepala/i.test(r.position),
  };
}

const uuid = () => crypto.randomUUID ? crypto.randomUUID() : `gk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

export async function handleTahfizhKeaktifan(
  req: Request,
  env: Env,
  cors: CorsHeaders,
  user: DecodedToken | null,
  sub: string | null,
  action: string | null
): Promise<Response> {
  const url = new URL(req.url);
  const method = req.method.toUpperCase();

  if (!user) return error('Perlu login.', 401, cors);
  const c = await caller(env, user);
  const body: any = method === 'GET' || method === 'DELETE' ? {} : await req.json().catch(() => ({}));

  // ── /api/keaktifan-tahfizh/rekap?bulan=YYYY-MM ────────────────────────────
  if (sub === 'rekap') {
    const bulan = url.searchParams.get('bulan') || tanggalWIB().slice(0, 7);
    return json(await rekapBulan(env, bulan), 200, cors);
  }

  // ── /api/keaktifan-tahfizh/saya?bulan= ── guru hanya melihat dirinya ──────
  if (sub === 'saya') {
    const bulan = url.searchParams.get('bulan') || tanggalWIB().slice(0, 7);
    const rapor = await rekapBulan(env, bulan);
    const { results: staffRows } = await env.DB
      .prepare('SELECT id, name FROM authorized_staff WHERE auth_uid = ?1 OR LOWER(email) = ?2')
      .bind(user.uid, (user.email || '').toLowerCase())
      .all<Record<string, string>>();
    const ids = (staffRows || []).map(r => String((r as Record<string, string>).id));
    const milik = rapor.guru.filter(g => ids.includes(g.staff_id));
    const { results: harian } = await env.DB
      .prepare(
        `SELECT tanggal, hari_wajib, harapan, entri_ziyadah, entri_murojaah, entri_ujian_lama,
                entri_ujian_baru, terpenuhi, sesuai_aturan, alasan_bukan_wajib
         FROM guru_tahfizh_harian WHERE staff_id IN (${ids.map(q).join(',') || "''"})
           AND substr(tanggal,1,7) = ?1 ORDER BY tanggal`
      )
      .bind(bulan)
      .all<Record<string, unknown>>();
    return json({ bulan, guru: milik, harian: harian || [], catatan: rapor.catatan }, 200, cors);
  }

  // ── /api/keaktifan-tahfizh/harian?tanggal= ── grid satu hari ──────────────
  if (sub === 'harian') {
    const tanggal = url.searchParams.get('tanggal') || geserHari(tanggalWIB(), -1);
    const { results } = await env.DB
      .prepare(
        `SELECT h.*, s.name AS nama, s.role, s.institution
         FROM guru_tahfizh_harian h LEFT JOIN authorized_staff s ON s.id = h.staff_id
         WHERE h.tanggal = ?1
           AND h.staff_id NOT IN (SELECT staff_id FROM guru_tahfizh_kecualian)
         ORDER BY s.name`
      )
      .bind(tanggal)
      .all<Record<string, unknown>>();
    return json({ tanggal, baris: results || [] }, 200, cors);
  }

  // ── /api/keaktifan-tahfizh/snapshot  (jalankan/rekap ulang, khusus admin) ─
  if (sub === 'snapshot') {
    if (!c.admin) return error('Hanya admin/Kabid yang bisa menjalankan rekap.', 403, cors);
    const dari = url.searchParams.get('dari') || body.dari;
    const sampai = url.searchParams.get('sampai') || body.sampai || dari;
    if (!dari) return error('Butuh ?dari=YYYY-MM-DD', 400, cors);
    // Satu hari = 16 tarikan HTTP ke Mootaba'ah. Rentang panjang dipotong per
    // panggilan supaya tidak menggantung; pemanggil mengulang dari `lanjut_ke`
    // sampai nilainya null.
    const maks = Math.max(1, Math.min(Number(url.searchParams.get('maks') || body.maks || 3) || 3, 3));
    const hasil = [];
    let t = dari;
    let diproses = 0;
    while (t <= sampai && diproses < maks) {
      hasil.push(await hitungSnapshotHarian(env, t, 'backfill'));
      t = geserHari(t, 1);
      diproses++;
    }
    return json({ dijalankan: hasil.length, lanjut_ke: t <= sampai ? t : null, sampai, hasil }, 200, cors);
  }

  // ── /api/keaktifan-tahfizh/libur  (Kepsek menetapkan) ─────────────────────
  if (sub === 'libur') {
    if (method === 'GET') {
      const bulan = url.searchParams.get('bulan') || tanggalWIB().slice(0, 7);
      const { results } = await env.DB
        .prepare('SELECT * FROM hari_libur WHERE substr(tanggal,1,7) = ?1 ORDER BY tanggal')
        .bind(bulan)
        .all<Record<string, unknown>>();
      return json({ bulan, libur: results || [] }, 200, cors);
    }
    if (!c.kepsek && !c.admin) return error('Hari libur ditetapkan Kepala Sekolah.', 403, cors);
    if (method === 'POST') {
      const tanggal = String(body.tanggal || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return error('tanggal harus YYYY-MM-DD', 400, cors);
      const id = uuid();
      await env.DB
        .prepare(
          `INSERT OR REPLACE INTO hari_libur
           (id, tanggal, cakupan, kunci, jenis, keterangan, ditetapkan_oleh, ditetapkan_nama)
           VALUES (?1,?2,?3,?4,?5,?6,?7,?8)`
        )
        .bind(
          id, tanggal,
          ['pondok', 'lembaga', 'halaqah'].includes(body.cakupan) ? body.cakupan : 'pondok',
          String(body.kunci || ''),
          ['libur', 'libur_halaqah', 'ujian', 'tahun_ajaran_baru'].includes(body.jenis) ? body.jenis : 'libur',
          String(body.keterangan || 'Libur'), user.uid, c.position || user.name || ''
        )
        .run();
      return json({ id, ok: true }, 200, cors);
    }
    if (method === 'DELETE' && action) {
      if (!c.kepsek && !c.admin) return error('Hanya Kepala Sekolah/admin.', 403, cors);
      await env.DB.prepare('DELETE FROM hari_libur WHERE id = ?1').bind(action).run();
      return json({ ok: true }, 200, cors);
    }
  }

  // ── /api/keaktifan-tahfizh/pengecualian[/{id}] ────────────────────────────
  if (sub === 'pengecualian') {
    if (method === 'GET') {
      const bulan = url.searchParams.get('bulan') || tanggalWIB().slice(0, 7);
      // Guru/permohonan sendiri hanya untuk staf atas nama uid tersebut; admin/kepsek melihat semua.
      const klausa = c.admin || c.kepsek ? '' : 'AND g.staff_id IN (SELECT id FROM authorized_staff WHERE auth_uid = ?2 OR LOWER(email) = ?3)';
      const stmt = env.DB
        .prepare(
          `SELECT g.*, s.name AS nama_guru FROM guru_pengecualian g
           LEFT JOIN authorized_staff s ON s.id = g.staff_id
           WHERE substr(g.tanggal_mulai,1,7) = ?1 ${klausa} ORDER BY g.tanggal_mulai DESC LIMIT 200`
        );
      const { results } = await (klausa
        ? stmt.bind(bulan, user.uid, (user.email || '').toLowerCase()).all()
        : stmt.bind(bulan).all());
      return json({ pengecualian: results || [] }, 200, cors);
    }
    if (method === 'POST' && !action) {
      const staffId = String(body.staff_id || '');
      if (!staffId) return error('staff_id wajib diisi', 400, cors);
      // Guru hanya bisa mengajukan untuk dirinya sendiri.
      const { results: milik } = await env.DB
        .prepare('SELECT id FROM authorized_staff WHERE id = ?1 AND (auth_uid = ?2 OR LOWER(email) = ?3)')
        .bind(staffId, user.uid, (user.email || '').toLowerCase())
        .all();
      if (!c.admin && !c.kepsek && !(milik || []).length)
        return error('Anda hanya bisa mengajukan pengecualian untuk diri sendiri.', 403, cors);

      const id = uuid();
      await env.DB
        .prepare(
          `INSERT INTO guru_pengecualian
           (id, staff_id, tanggal_mulai, tanggal_akhir, jenis, alasan, status, diajukan_oleh)
           VALUES (?1,?2,?3,?4,?5,?6,'diajukan',?7)`
        )
        .bind(
          id, staffId, String(body.tanggal_mulai || ''), body.tanggal_akhir ? String(body.tanggal_akhir) : null,
          ['sakit', 'izin', 'tugas_luar', 'cuti', 'mengajar_di_luar_jadwal', 'lain'].includes(body.jenis) ? body.jenis : 'lain',
          String(body.alasan || ''), user.uid
        )
        .run();
      return json({ id, ok: true }, 200, cors);
    }
    if (method === 'POST' && action) {
      // Keputusan: hanya Kepala Sekolah, dan tidak bisa menyetujui ajukan sendiri.
      if (!c.kepsek && !c.admin) return error('Persetujuan pengecualian ada di tangan Kepala Sekolah.', 403, cors);
      const status = String(body.status || '');
      if (!['disetujui', 'ditolak', 'dibatalkan'].includes(status)) return error('status tidak sah', 400, cors);
      const { results: asal } = await env.DB
        .prepare('SELECT diajukan_oleh FROM guru_pengecualian WHERE id = ?1').bind(action).all<Record<string, string>>();
      const pemohon = String((asal?.[0] as Record<string, string>)?.diajukan_oleh || '');
      if (status === 'disetujui' && pemohon === user.uid)
        return error('Kepala Sekolah tidak bisa menyetujui pengajuan dirinya sendiri lewat jalur ini.', 403, cors);

      await env.DB
        .prepare(
          `UPDATE guru_pengecualian SET status = ?1, disetujui_oleh = ?2, disetujui_nama = ?3,
                  disetujui_pada = datetime('now'), catatan_kepsek = ?4, updated_at = datetime('now')
           WHERE id = ?5`
        )
        .bind(status, user.uid, c.position || user.name || '', String(body.catatan || ''), action)
        .run();
      return json({ ok: true }, 200, cors);
    }
  }

  // ── /api/keaktifan-tahfizh/kalender ───────────────────────────────────────
  if (sub === 'kalender') {
    const { results } = await env.DB
      .prepare('SELECT lembaga, hari, kegiatan, keterangan FROM harapan_harian ORDER BY lembaga, hari, kegiatan')
      .all<Record<string, unknown>>();
    return json({ harapan: results || [] }, 200, cors);
  }

  // ── /api/keaktifan-tahfizh/tindakan[/{id}] ────────────────────────────────
  if (sub === 'tindakan') {
    if (method === 'GET') {
      // Privasi: guru melihat tindakannya sendiri; admin/Kabid/kepsek melihat semua.
      const klausa = c.admin || c.kepsek ? '' : 'WHERE t.staff_id IN (SELECT id FROM authorized_staff WHERE auth_uid = ?1 OR LOWER(email) = ?2)';
      const stmt = env.DB.prepare(
        `SELECT t.*, s.name AS nama_guru FROM guru_tindakan t
         LEFT JOIN authorized_staff s ON s.id = t.staff_id ${klausa} ORDER BY t.dibuat_pada DESC LIMIT 200`
      );
      const { results } = await (klausa ? stmt.bind(user.uid, (user.email || '').toLowerCase()).all() : stmt.all());
      return json({ tindakan: results || [] }, 200, cors);
    }
    if (method === 'POST' && !action) {
      if (!c.admin) return error('Hanya Kabid/admin yang membuat catatan pembinaan.', 403, cors);
      const id = uuid();
      await env.DB
        .prepare(
          `INSERT INTO guru_tindakan (id, staff_id, periode_bulan, tingkat, status, bukti_json, dibuat_oleh)
           VALUES (?1,?2,?3,?4,'draf',?5,?6)`
        )
        .bind(
          id, String(body.staff_id || ''), String(body.periode_bulan || tanggalWIB().slice(0, 7)),
          ['pengingat', 'teguran_lisan', 'teguran_tertulis', 'pembinaan', 'sk'].includes(body.tingkat) ? body.tingkat : 'pengingat',
          JSON.stringify(body.bukti || {}), user.uid
        )
        .run();
      return json({ id, ok: true }, 200, cors);
    }
    if (method === 'PUT' && action) {
      if (!c.admin) return error('Hanya Kabid/admin.', 403, cors);
      const patch: Array<[string, string[]]> = [
        ['status', ['draf', 'disahkan', 'sudah_disampaikan', 'selesai', 'sanggahan_diterima']],
        ['tingkat', ['pengingat', 'teguran_lisan', 'teguran_tertulis', 'pembinaan', 'sk']],
      ];
      const kolom: string[] = [];
      const values: unknown[] = [];
      for (const [k, allowed] of patch) {
        if (body[k] !== undefined && allowed.includes(body[k])) { kolom.push(`${k} = ?${kolom.length + 1}`); values.push(body[k]); }
      }
      if (body.disampaikan_pada) { kolom.push(`disampaikan_pada = ?${kolom.length + 1}`); values.push(String(body.disampaikan_pada)); }
      if (body.memo_id) { kolom.push(`memo_id = ?${kolom.length + 1}`); values.push(String(body.memo_id)); }
      if (body.surat_id) { kolom.push(`surat_id = ?${kolom.length + 1}`); values.push(String(body.surat_id)); }
      if (!kolom.length) return error('Tidak ada yang diubah', 400, cors);
      await env.DB.prepare(`UPDATE guru_tindakan SET ${kolom.join(', ')} WHERE id = ?${kolom.length + 1}`)
        .bind(...values, action).run();
      return json({ ok: true }, 200, cors);
    }
  }

  // ── /api/keaktifan-tahfizh/sanggahan[/{id}] ───────────────────────────────
  if (sub === 'sangggahan' || sub === 'sanggahan') {
    if (method === 'POST' && !action) {
      const id = uuid();
      const tindakanId = String(body.tindakan_id || '');
      const { results: asal } = await env.DB
        .prepare('SELECT staff_id FROM guru_tindakan WHERE id = ?1').bind(tindakanId).all<Record<string, string>>();
      const punya = (asal?.[0] as Record<string, string>)?.staff_id || '';
      const { results: milik } = await env.DB
        .prepare('SELECT id FROM authorized_staff WHERE id = ?1 AND (auth_uid = ?2 OR LOWER(email) = ?3)')
        .bind(punya, user.uid, (user.email || '').toLowerCase()).all();
      if (!punya || (!(milik || []).length) && !c.admin)
        return error('Sanggahan hanya untuk tindakan atas nama Anda.', 403, cors);
      await env.DB
        .prepare(`INSERT INTO guru_sanggahan (id, tindakan_id, staff_id, isi) VALUES (?1,?2,?3,?4)`)
        .bind(id, tindakanId, punya, String(body.isi || '')).run();
      return json({ id, ok: true }, 200, cors);
    }
    if (method === 'PUT' && action) {
      if (!c.admin && !c.kepsek) return error('Hanya Kabid/kepsek yang menangani sanggahan.', 403, cors);
      const status = String(body.status || '');
      if (!['terbuka', 'diterima', 'ditolak'].includes(status)) return error('status tidak sah', 400, cors);
      await env.DB
        .prepare(
          `UPDATE guru_sanggahan SET status = ?1, hasil_jenis = ?2, ditangani_oleh = ?3,
                  ditangani_pada = datetime('now'), catatan_penanganan = ?4 WHERE id = ?5`
        )
        .bind(status, body.hasil_jenis ? String(body.hasil_jenis) : null, user.uid, String(body.catatan || ''), action)
        .run();
      if (status === 'diterima') {
        await env.DB
          .prepare(`UPDATE guru_tindakan SET status = 'sanggahan_diterima' WHERE id = (SELECT tindakan_id FROM guru_sanggahan WHERE id = ?1)`)
          .bind(action).run();
      }
      return json({ ok: true }, 200, cors);
    }
  }

  return error('Endpoint keaktifan tidak ditemukan', 404, cors);
}
