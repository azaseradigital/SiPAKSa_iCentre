/**
 * routes/piket-umum.ts
 *
 * Endpoints Piket Umum — jadwal harian per area & rotasi kelas
 *
 * GET  /api/piket-umum?tanggal=YYYY-MM-DD          → tugas harian satu hari
 * GET  /api/piket-umum?dari=YYYY-MM-DD&sampai=...  → tugas dalam rentang
 * POST /api/piket-umum                              → simpan/upsert tugas harian
 * PATCH /api/piket-umum/:id                         → update satu row tugas
 * DELETE /api/piket-umum/:id                        → hapus satu row tugas
 *
 * GET /api/piket-umum/rotasi                        → ambil jadwal rotasi kelas
 * PUT /api/piket-umum/rotasi                        → simpan jadwal rotasi kelas
 * POST /api/piket-umum/autofill                     → isi hari kerja yang masih kosong
 *
 * Jadwal ditulis sekali lalu berjalan terus: cron harian (`scheduled` di
 * src/index.ts) memanggil isiPiketMendatang() untuk membuat hari-hari kerja
 * berikutnya dari hari acuan + penugasan pekan sebelumnya. Jalur itu hanya
 * INSERT baris yang belum ada — tanggal yang sudah punya baris tidak pernah
 * disentuh, supaya perubahan wali kelas tidak tertimpa.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import { resolveUserRole, isStaffRole } from '../rbac';
import type { DecodedToken } from '../auth';

// ─── DDL helper (run once) ────────────────────────────────────────────────────
// Tabel dibuat otomatis saat pertama kali dipakai.

async function ensureTables(env: Env): Promise<void> {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS piket_umum_jadwal (
      id           TEXT    PRIMARY KEY,
      area_id      TEXT    NOT NULL,
      area_nama    TEXT    NOT NULL,
      area_group   TEXT    NOT NULL,
      no_urut      INTEGER NOT NULL,
      nama_tugas   TEXT    NOT NULL,
      santri_id    TEXT,
      nama_santri  TEXT,
      kelas        TEXT,
      status       TEXT    NOT NULL DEFAULT 'Belum',
      tanggal      TEXT    NOT NULL,
      hari         TEXT    NOT NULL,
      catatan      TEXT,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    )
  `).run();
  await env.DB.prepare(
    `CREATE INDEX IF NOT EXISTS idx_piket_umum_tanggal ON piket_umum_jadwal(tanggal)`
  ).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS piket_umum_rotasi (
      id           TEXT    PRIMARY KEY DEFAULT 'singleton',
      rotasi_json  TEXT    NOT NULL,
      updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS piket_umum_master_areas (
      id           TEXT    PRIMARY KEY DEFAULT 'singleton',
      areas_json   TEXT    NOT NULL,
      updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS piket_umum_tabs (
      id           TEXT    PRIMARY KEY DEFAULT 'singleton',
      tabs_json    TEXT    NOT NULL,
      updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    )
  `).run();
}

function genId(area_id: string, no_urut: number, tanggal: string): string {
  return `${tanggal}_${area_id}_${no_urut}`;
}

/**
 * Apakah satu baris payload masih membawa penugasan santri.
 * `catatan` dipakai untuk menyimpan daftar santri (JSON), jadi '[]' dihitung kosong.
 */
function punyaPenugasan(t: {
  santri_id?: string | null;
  nama_santri?: string | null;
  catatan?: string | null;
}): boolean {
  const catatan = typeof t.catatan === 'string' ? t.catatan.trim() : '';
  return Boolean(
    t.santri_id || t.nama_santri || (catatan.startsWith('[') && catatan !== '[]')
  );
}

// ─── AKSES SUSUN (sisi server) ───────────────────────────────────────────────
// Client menyembunyikan tombol untuk akun publik, tapi endpoint-nya tetap bisa
// dipanggil langsung. Aturan server sengaja MENOLAK AKUN PUBLIK (bukan whitelist
// staf) supaya peran staf baru — pengurus yayasan, penguji, dsb. — tidak tiba-tiba
// terkunci; `isStaffRole` di rbac.ts tidak memuat sebagian peran itu.
// Nilai `role`/`position` yang benar-benar ada di D1 per 2026-10-20: ortu/Wali
// Santri (1959 akun), user/Pengguna, viewer. Sisanya staf dan harus tetap lolos.
const AKUN_PUBLIK = [
  'ortu', 'wali_santri', 'orang tua', 'orang_tua', 'parent', 'user', 'viewer', 'pengguna',
];
const POTONG_PUBLIK = ['wali santri', 'orang tua', 'santri'];

/** Aturan murni (bisa diuji tanpa D1): profil mana yang boleh menyusun jadwal. */
export function bolehSusunBerdasarkanProfil(role: string, position: string): boolean {
  // Staf selalu boleh, meskipun jabatan di profilnya tertulis 'Wali Santri' —
  // sebagian guru di D1 juga orang tua santri, dan peran itu tidak boleh
  // mengunci haknya menyusun piket.
  if (isStaffRole(role, position)) return true;
  const values = [role, position].map(v => String(v ?? '').toLowerCase().trim()).filter(Boolean);
  return !values.some(
    v => AKUN_PUBLIK.includes(v) || POTONG_PUBLIK.some(p => v.includes(p))
  );
}

/** True kalau pemanggil boleh menyusun jadwal. Tanpa user = kunci API internal (cron/skrip). */
async function bolehSusun(env: Env, user?: DecodedToken | null): Promise<boolean> {
  if (!user?.uid) return true;
  let role = '';
  let position = '';
  try {
    ({ role, position } = await resolveUserRole(env, user));
  } catch (err) {
    // Profil tidak terbaca jangan sampai mengunci penyusun yang sah.
    console.warn('[piket-umum] resolveUserRole gagal, akses diloloskan:', err);
    return true;
  }
  return bolehSusunBerdasarkanProfil(role, position);
}

const PESAN_AKSES_PIKET =
  'Hanya pengurus / asatidzah yang dapat mengubah jadwal piket.';

// ─── Tanggal kunci WIB ────────────────────────────────────────────────────────
// Jangan `toISOString().slice(0,10)`: cron jalan 20:00 UTC (= 03:00 WIB sehari
// berikutnya) akan mengunci tanggal yang salah.
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function tanggalWIB(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

/** Tambah hari pada kunci tanggal (bukan pada Date) supaya tidak ikut jam. */
function tambahHariYmd(kunci: string, n: number): string {
  const d = new Date(`${kunci}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function namaHari(kunci: string): string {
  return NAMA_HARI[new Date(`${kunci}T00:00:00Z`).getUTCDay()];
}

/** Senin–Jumat saja; akhir pekan punya modul sendiri (PiketWeekendPage). */
const HARI_KERJA = (kunci: string): boolean => {
  const day = new Date(`${kunci}T00:00:00Z`).getUTCDay();
  return day >= 1 && day <= 5;
};

// ─── GET /api/piket-umum?tanggal= ────────────────────────────────────────────
export async function listPiketUmum(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const tanggal = url.searchParams.get('tanggal')?.trim();
  const dari    = url.searchParams.get('dari')?.trim();
  const sampai  = url.searchParams.get('sampai')?.trim();

  try {
    await ensureTables(env);

    let rows: unknown[];
    if (tanggal) {
      const res = await env.DB.prepare(
        `SELECT * FROM piket_umum_jadwal WHERE tanggal = ? ORDER BY area_id, no_urut`
      ).bind(tanggal).all();
      rows = res.results ?? [];
    } else if (dari && sampai) {
      const res = await env.DB.prepare(
        `SELECT * FROM piket_umum_jadwal WHERE tanggal >= ? AND tanggal <= ? ORDER BY tanggal, area_id, no_urut`
      ).bind(dari, sampai).all();
      rows = res.results ?? [];
    } else {
      return error('Parameter tanggal atau dari+sampai diperlukan', 400, corsHeaders);
    }

    return json({ ok: true, data: rows }, 200, corsHeaders);
  } catch (err) {
    console.error('[piket-umum] listPiketUmum error:', err);
    return error(`Gagal ambil data: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── POST /api/piket-umum ─────────────────────────────────────────────────────
// Body: { tanggal, hari, tugas: TugasRow[] }
export async function savePiketUmum(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user?: DecodedToken | null
): Promise<Response> {
  try {
    await ensureTables(env);

    if (!(await bolehSusun(env, user))) {
      return error(PESAN_AKSES_PIKET, 403, corsHeaders);
    }

    const body = await request.json() as {
      tanggal: string;
      hari: string;
      /** Sengaja mengosongkan penugasan yang sudah ada di server. */
      confirm?: boolean;
      tugas: Array<{
        area_id: string; area_nama: string; area_group: string;
        no_urut: number; nama_tugas: string;
        santri_id: string | null; nama_santri: string | null; kelas: string | null;
        status: string; catatan: string | null;
      }>;
    };

    if (!body.tanggal || !Array.isArray(body.tugas)) {
      return error('Body tidak valid: tanggal dan tugas diperlukan', 400, corsHeaders);
    }

    // Anti-penghapusan massal. Halaman ini mengirim SELURUH baris satu hari,
    // jadi satu kali Simpan sesudah muat data gagal (offline / token kedaluwarsa)
    // cukup untuk mengosongkan jadwal yang sudah disusun orang lain.
    const terisiMasuk = body.tugas.filter(punyaPenugasan).length;
    if (!body.confirm && terisiMasuk === 0) {
      const tersimpan = await env.DB.prepare(
        `SELECT COUNT(*) AS n FROM piket_umum_jadwal
         WHERE tanggal = ? AND (${KUNCI_PENUGASAN})`
      ).bind(body.tanggal).first<{ n: number }>();
      const n = tersimpan?.n ?? 0;
      if (n > 0) {
        return error(
          `Simpan ditolak: ${body.tanggal} masih punya ${n} penugasan, sedangkan data yang dikirim kosong. ` +
          `Muat ulang halaman lalu susun ulang sebelum menyimpan. Kalau memang ingin mengosongkan hari ini, ` +
          `tekan Simpan dan konfirmasi dialog "Ya, kosongkan jadwal hari ini".`,
          409,
          corsHeaders
        );
      }
    }

    const now = new Date().toISOString();
    let saved = 0;

    for (const t of body.tugas) {
      const rowId = genId(t.area_id, t.no_urut, body.tanggal);
      await env.DB.prepare(`
        INSERT INTO piket_umum_jadwal
          (id, area_id, area_nama, area_group, no_urut, nama_tugas,
           santri_id, nama_santri, kelas, status, tanggal, hari, catatan, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          area_nama   = excluded.area_nama,
          area_group  = excluded.area_group,
          nama_tugas  = excluded.nama_tugas,
          hari        = excluded.hari,
          santri_id   = excluded.santri_id,
          nama_santri = excluded.nama_santri,
          kelas       = excluded.kelas,
          status      = excluded.status,
          catatan     = excluded.catatan,
          updated_at  = excluded.updated_at
      `).bind(
        rowId, t.area_id, t.area_nama, t.area_group, t.no_urut, t.nama_tugas,
        t.santri_id ?? null, t.nama_santri ?? null, t.kelas ?? null,
        t.status || 'Belum', body.tanggal, body.hari, t.catatan ?? null,
        now, now
      ).run();
      saved++;
    }

    return json({ ok: true, data: { saved, tanggal: body.tanggal } }, 200, corsHeaders);
  } catch (err) {
    console.error('[piket-umum] savePiketUmum error:', err);
    return error(`Gagal simpan: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── PATCH /api/piket-umum/:id ────────────────────────────────────────────────
export async function updatePiketUmumRow(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    await ensureTables(env);

    if (!(await bolehSusun(env, user))) {
      return error(PESAN_AKSES_PIKET, 403, corsHeaders);
    }

    const patch = await request.json() as Partial<{
      santri_id: string | null; nama_santri: string | null; kelas: string | null;
      status: string; catatan: string | null;
    }>;

    const now = new Date().toISOString();
    const sets: string[] = [];
    const vals: unknown[] = [];

    if ('santri_id'   in patch) { sets.push('santri_id = ?');   vals.push(patch.santri_id ?? null); }
    if ('nama_santri' in patch) { sets.push('nama_santri = ?'); vals.push(patch.nama_santri ?? null); }
    if ('kelas'       in patch) { sets.push('kelas = ?');       vals.push(patch.kelas ?? null); }
    if ('status'      in patch) { sets.push('status = ?');      vals.push(patch.status); }
    if ('catatan'     in patch) { sets.push('catatan = ?');     vals.push(patch.catatan ?? null); }

    if (sets.length === 0) return error('Tidak ada field yang diupdate', 400, corsHeaders);

    sets.push('updated_at = ?');
    vals.push(now);
    vals.push(id);

    await env.DB.prepare(
      `UPDATE piket_umum_jadwal SET ${sets.join(', ')} WHERE id = ?`
    ).bind(...vals).run();

    const row = await env.DB.prepare(
      `SELECT * FROM piket_umum_jadwal WHERE id = ?`
    ).bind(id).first();

    return json({ ok: true, data: row ?? { id } }, 200, corsHeaders);
  } catch (err) {
    console.error('[piket-umum] updatePiketUmumRow error:', err);
    return error(`Gagal update: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── DELETE /api/piket-umum/:id ───────────────────────────────────────────────
export async function deletePiketUmumRow(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    await ensureTables(env);

    if (!(await bolehSusun(env, user))) {
      return error(PESAN_AKSES_PIKET, 403, corsHeaders);
    }

    await env.DB.prepare(`DELETE FROM piket_umum_jadwal WHERE id = ?`).bind(id).run();
    return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
  } catch (err) {
    return error(`Gagal hapus: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── GET /api/piket-umum/rotasi ───────────────────────────────────────────────
export async function getRotasi(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null
): Promise<Response> {
  try {
    await ensureTables(env);
    const row = await env.DB.prepare(
      `SELECT rotasi_json FROM piket_umum_rotasi WHERE id = 'singleton'`
    ).first<{ rotasi_json: string }>();

    if (!row) return json({ ok: true, data: [] }, 200, corsHeaders);

    const rotasi = JSON.parse(row.rotasi_json);
    return json({ ok: true, data: rotasi }, 200, corsHeaders);
  } catch (err) {
    return error(`Gagal ambil rotasi: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── PUT /api/piket-umum/rotasi ───────────────────────────────────────────────
export async function saveRotasi(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user?: DecodedToken | null
): Promise<Response> {
  try {
    await ensureTables(env);

    if (!(await bolehSusun(env, user))) {
      return error(PESAN_AKSES_PIKET, 403, corsHeaders);
    }
    const body = await request.json() as { rotasi: unknown[] };
    if (!Array.isArray(body.rotasi)) {
      return error('Body harus berisi field rotasi (array)', 400, corsHeaders);
    }

    const now = new Date().toISOString();
    await env.DB.prepare(`
      INSERT INTO piket_umum_rotasi (id, rotasi_json, updated_at)
      VALUES ('singleton', ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        rotasi_json = excluded.rotasi_json,
        updated_at  = excluded.updated_at
    `).bind(JSON.stringify(body.rotasi), now).run();

    return json({ ok: true, data: { saved: true, updated_at: now } }, 200, corsHeaders);
  } catch (err) {
    return error(`Gagal simpan rotasi: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── GET /api/piket-umum/areas ────────────────────────────────────────────────
export async function getAreas(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null
): Promise<Response> {
  try {
    await ensureTables(env);
    const row = await env.DB.prepare(
      `SELECT areas_json FROM piket_umum_master_areas WHERE id = 'singleton'`
    ).first<{ areas_json: string }>();

    if (!row) return json({ ok: true, data: [] }, 200, corsHeaders);

    const areas = JSON.parse(row.areas_json);
    return json({ ok: true, data: areas }, 200, corsHeaders);
  } catch (err) {
    return error(`Gagal ambil master areas: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── PUT /api/piket-umum/areas ────────────────────────────────────────────────
export async function saveAreas(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user?: DecodedToken | null
): Promise<Response> {
  try {
    await ensureTables(env);

    if (!(await bolehSusun(env, user))) {
      return error(PESAN_AKSES_PIKET, 403, corsHeaders);
    }
    const body = await request.json() as { areas: unknown[] };
    if (!Array.isArray(body.areas)) {
      return error('Body harus berisi field areas (array)', 400, corsHeaders);
    }

    const now = new Date().toISOString();
    await env.DB.prepare(`
      INSERT INTO piket_umum_master_areas (id, areas_json, updated_at)
      VALUES ('singleton', ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        areas_json = excluded.areas_json,
        updated_at  = excluded.updated_at
    `).bind(JSON.stringify(body.areas), now).run();

    return json({ ok: true, data: { saved: true, updated_at: now } }, 200, corsHeaders);
  } catch (err) {
    return error(`Gagal simpan master areas: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── GET /api/piket-umum/tabs ─────────────────────────────────────────────────
export async function getTabs(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null
): Promise<Response> {
  try {
    await ensureTables(env);
    const row = await env.DB.prepare(
      `SELECT tabs_json FROM piket_umum_tabs WHERE id = 'singleton'`
    ).first<{ tabs_json: string }>();

    if (!row) return json({ ok: true, data: [] }, 200, corsHeaders);

    const tabs = JSON.parse(row.tabs_json);
    return json({ ok: true, data: tabs }, 200, corsHeaders);
  } catch (err) {
    return error(`Gagal ambil master tabs: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── PUT /api/piket-umum/tabs ─────────────────────────────────────────────────
export async function saveTabs(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user?: DecodedToken | null
): Promise<Response> {
  try {
    await ensureTables(env);

    if (!(await bolehSusun(env, user))) {
      return error(PESAN_AKSES_PIKET, 403, corsHeaders);
    }
    const body = await request.json() as { tabs: unknown[] };
    if (!Array.isArray(body.tabs)) {
      return error('Body harus berisi field tabs (array)', 400, corsHeaders);
    }

    const now = new Date().toISOString();
    await env.DB.prepare(`
      INSERT INTO piket_umum_tabs (id, tabs_json, updated_at)
      VALUES ('singleton', ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        tabs_json  = excluded.tabs_json,
        updated_at = excluded.updated_at
    `).bind(JSON.stringify(body.tabs), now).run();

    return json({ ok: true, data: { saved: true, updated_at: now } }, 200, corsHeaders);
  } catch (err) {
    return error(`Gagal simpan master tabs: ${(err as Error).message}`, 500, corsHeaders);
  }
}

// ─── AUTOFILL: jadwal berjalan terus ─────────────────────────────────────────
// Dipanggil cron harian dan POST /api/piket-umum/autofill. Prinsipnya:
// 1) tanggal yang sudah punya baris TIDAK PERNAH disentuh — kalau wali kelas
//    menghapus satu slot atau mengubah nama santri, itu menang;
// 2) hari baru disusun dari hari acuan (struktur & teks tugas) lalu penugasan
//    hari yang sama pada pekan lalu ikut dibawa, sehingga sekali disusun,
//    jadwal berulang sendiri sampai ada yang mengubah.
// Baris warisan bisa berisi string kosong, bukan NULL, jadi pakai COALESCE.
const KUNCI_PENUGASAN =
  `COALESCE(santri_id,'') <> '' OR COALESCE(nama_santri,'') <> '' OR (catatan LIKE '[%' AND catatan <> '[]')`;

interface BarisAcuan {
  area_id: string; area_nama: string; area_group: string;
  no_urut: number; nama_tugas: string;
}

interface BarisSumber extends BarisAcuan {
  santri_id: string | null; nama_santri: string | null; kelas: string | null;
  catatan: string | null;
}

export interface HasilAutofill {
  dari: string;
  sampai: string;
  acuan: string | null;
  dibuat: Array<{ tanggal: string; hari: string; baris: number; membawa: number; sumber: string | null }>;
  sudah_ada: string[];
  pesan: string | null;
}

export async function isiPiketMendatang(
  env: Env,
  mulai = tanggalWIB(new Date()),
  rentangHari = 14
): Promise<HasilAutofill> {
  const hasil: HasilAutofill = {
    dari: mulai,
    sampai: tambahHariYmd(mulai, rentangHari),
    acuan: null,
    dibuat: [],
    sudah_ada: [],
    pesan: null,
  };

  await ensureTables(env);

  // Struktur diambil dari data, bukan disalin ulang dari master client: teks tugas
  // yang terbaru selalu ada di hari yang paling akhir disimpan orang.
  const acuanRow = await env.DB.prepare(
    `SELECT tanggal, COUNT(*) AS n FROM piket_umum_jadwal
     GROUP BY tanggal ORDER BY n DESC, tanggal DESC LIMIT 1`
  ).first<{ tanggal: string; n: number }>();

  if (!acuanRow?.tanggal) {
    hasil.pesan = 'Belum ada hari acuan — jadwal pertama harus dibuat dari halaman Piket Santri.';
    return hasil;
  }

  const acuan = ((await env.DB.prepare(
    `SELECT area_id, area_nama, area_group, no_urut, nama_tugas FROM piket_umum_jadwal
     WHERE tanggal = ? ORDER BY area_id, no_urut`
  ).bind(acuanRow.tanggal).all<BarisAcuan>()).results ?? []);

  if (acuan.length === 0) {
    hasil.pesan = `Hari acuan ${acuanRow.tanggal} tidak punya baris.`;
    return hasil;
  }
  hasil.acuan = acuanRow.tanggal;

  for (let i = 0; i <= rentangHari; i++) {
    const tanggal = tambahHariYmd(mulai, i);
    if (!HARI_KERJA(tanggal)) continue;

    const ada = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM piket_umum_jadwal WHERE tanggal = ?`
    ).bind(tanggal).first<{ n: number }>();
    if ((ada?.n ?? 0) > 0) {
      hasil.sudah_ada.push(tanggal);
      continue;
    }

    // Pekan lalu dulu, baru dua pekan lalu — sama seperti generator di client.
    let sumber: string | null = null;
    for (const mundur of [7, 14]) {
      const kandidat = tambahHariYmd(tanggal, -mundur);
      const n = await env.DB.prepare(
        `SELECT COUNT(*) AS n FROM piket_umum_jadwal WHERE tanggal = ? AND (${KUNCI_PENUGASAN})`
      ).bind(kandidat).first<{ n: number }>();
      if ((n?.n ?? 0) > 0) {
        sumber = kandidat;
        break;
      }
    }

    const peta = new Map<string, BarisSumber>();
    if (sumber) {
      const rows = (await env.DB.prepare(
        `SELECT area_id, area_nama, area_group, no_urut, nama_tugas,
                santri_id, nama_santri, kelas, catatan
         FROM piket_umum_jadwal WHERE tanggal = ?`
      ).bind(sumber).all<BarisSumber>()).results ?? [];
      for (const r of rows) peta.set(`${r.area_id}_${r.no_urut}`, r);
    }

    const now = new Date().toISOString();
    const rows: unknown[][] = [];
    let membawa = 0;

    for (const baris of acuan) {
      const asal = peta.get(`${baris.area_id}_${baris.no_urut}`);
      const ikut = asal && punyaPenugasan(asal) ? asal : null;
      if (ikut) membawa++;

      rows.push([
        genId(baris.area_id, baris.no_urut, tanggal),
        baris.area_id, baris.area_nama, baris.area_group, baris.no_urut, baris.nama_tugas,
        ikut?.santri_id ?? null,
        ikut?.nama_santri ?? null,
        ikut?.kelas ?? null,
        // Penugasan boleh diulang dari pekan lalu; centangan tidak. Baris hasil
        // autofill selalu lahir 'Belum' — riwayat hari itu milik yang jaga.
        'Belum',
        tanggal,
        namaHari(tanggal),
        ikut?.catatan ?? null,
        now,
        now
      ]);
    }

    // INSERT OR IGNORE: id deterministik (tanggal_area_no_urut), jadi baris yang
    // sudah ada tidak pernah tertimpa — ini yang menjaga perubahan wali kelas.
    // D1 menolak >100 parameter dalam satu statement, sedangkan satu hari = 66
    // baris × 15 kolom, jadi dipecah per 6 baris (90 parameter).
    const KOLOM = `id, area_id, area_nama, area_group, no_urut, nama_tugas,
                   santri_id, nama_santri, kelas, status, tanggal, hari, catatan, created_at, updated_at`;
    const perNyisip = 6;
    for (let i = 0; i < rows.length; i += perNyisip) {
      const gumpal = rows.slice(i, i + perNyisip);
      const placeholder = '(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
      await env.DB.prepare(
        `INSERT OR IGNORE INTO piket_umum_jadwal (${KOLOM}) VALUES ${
          gumpal.map(() => placeholder).join(', ')
        }`
      ).bind(...gumpal.flat()).run();
    }

    hasil.dibuat.push({ tanggal, hari: namaHari(tanggal), baris: acuan.length, membawa, sumber });
  }

  return hasil;
}

// ─── POST /api/piket-umum/autofill ───────────────────────────────────────────
// Pemicu manual: dipakai setelah rotasi berubah atau bila Worker sempat mati,
// jadi tidak perlu menunggu cron 03:00 WIB.
export async function autofillPiketUmum(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null
): Promise<Response> {
  try {
    if (!(await bolehSusun(env, user))) {
      return error(PESAN_AKSES_PIKET, 403, corsHeaders);
    }

    const url = new URL(request.url);
    const dari = url.searchParams.get('dari')?.trim();
    if (dari && !/^\d{4}-\d{2}-\d{2}$/.test(dari)) {
      return error('Parameter dari harus YYYY-MM-DD', 400, corsHeaders);
    }

    const hasil = await isiPiketMendatang(env, dari || tanggalWIB(new Date()));
    return json({ ok: true, data: hasil }, 200, corsHeaders);
  } catch (err) {
    console.error('[piket-umum] autofill error:', err);
    return error(`Gagal menyusun otomatis: ${(err as Error).message}`, 500, corsHeaders);
  }
}
