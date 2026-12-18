/**
 * routes/kegiatan-panitia.ts
 * Modul Panitia Kegiatan — berdiri sendiri, data di Cloudflare D1.
 *
 * Endpoint (resource `kegiatan-panitia`):
 *   GET    /api/kegiatan-panitia                 → daftar acara + ringkasan progres
 *   POST   /api/kegiatan-panitia                 → buat acara
 *   GET    /api/kegiatan-panitia/:id             → detail acara + semua sub-data + akses
 *   PUT    /api/kegiatan-panitia/:id             → ubah acara
 *   DELETE /api/kegiatan-panitia/:id             → hapus acara (anak-anaknya ikut)
 *
 * Sub-resource (:action), item id lewat query `itemId` (atau body.id):
 *   POST/PUT/DELETE /api/kegiatan-panitia/:id/tugas
 *   POST/PUT/DELETE /api/kegiatan-panitia/:id/peserta
 *   POST/PUT/DELETE /api/kegiatan-panitia/:id/ruang    (ruang/area acara)
 *   PUT             /api/kegiatan-panitia/:id/penempatan
 *                   body { items: [{ peserta_id, ruang_id }] } atau
 *                   { ruang_id, peserta_ids: [...] }; '' = lepas dari ruang
 *   POST/PUT/DELETE /api/kegiatan-panitia/:id/anggota   (body.peserta_id:
 *                   tautkan panitia ke satu peserta acara; '' melepas tautan)
 *   POST/PUT/DELETE /api/kegiatan-panitia/:id/rundown
 *   PUT/DELETE      /api/kegiatan-panitia/:id/absensi  (query: pesertaId / peserta_ids, tanggal;
 *                   body.sesi: pagi | siang | pulang untuk mencatat jam sesi)
 *   POST/PUT/DELETE /api/kegiatan-panitia/:id/sertifikat
 *                   DELETE tanpa itemId dengan body { ids: [...] } → hapus massal
 *   GET             /api/kegiatan-panitia/:id/sertifikat-ttd → gambar TTD (2 slot) + stempel
 *   PUT             /api/kegiatan-panitia/:id/sertifikat-ttd → simpan/hapus gambar
 *                   body { tandaTangan: [slot1|null, slot2|null], stempel: dataUrl|null }
 *   GET             /api/kegiatan-panitia/:id/publik      → info acara untuk formulir publik (tanpa login)
 *   POST            /api/kegiatan-panitia/:id/daftar-publik → simpan pendaftaran (tanpa login)
 *   POST            /api/kegiatan-panitia/:id/jadwal-peserta → rundown untuk pendaftar (kode + nomor WA)
 *   POST/PUT/DELETE /api/kegiatan-panitia/:id/pendaftaran (panitia: tinjau, jadikan peserta, hapus)
 *   POST            /api/kegiatan-panitia/:id/pendaftaran dengan { item_ids } → jadikan peserta massal
 *
 * Hak akses:
 * - Baca: semua staf yang login.
 * - Kelola acara (buat/ubah/hapus): Super Admin, Kepala Sekolah, atau anggota
 *   panitia acara tersebut yang akunnya ditautkan (user_uid / user_email).
 * - Absensi (scan/simpan/hapus kehadiran): ketiganya ditambah guru yang dipilih
 *   sebagai petugas di menu_permissions.allowed_users route /kegiatan-panitia,
 *   kecuali yang tercantum di menu_permissions.denied_users.
 *   Whitelist tidak memberi hak ubah data acara lain.
 * - Pendaftaran publik (`publik`, `daftar-publik`) tidak memakai sesi. Datanya
 *   tersimpan di kegiatan_panitia_pendaftaran dan tidak menyentuh tabel
 *   students/staff/lembaga.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { resolveUserRole, isAdminRole, isStaffRole, type CallerRole } from '../rbac';
import { hitungAksesKegiatan, bolehJadiPetugasAbsensi } from './kegiatan-akses';
import {
  publicSiaranKegiatan,
  daftarMateriSiaran,
  simpanMateriSiaran,
  hapusMateriSiaran,
  simpanStateSiaran,
} from './kegiatan-siaran';

type CorsHeaders = Headers;

const EVENT_STATUS = new Set(['persiapan', 'berjalan', 'selesai', 'batal']);
const TUGAS_STATUS = new Set(['belum', 'proses', 'selesai']);
const KONFIRMASI_STATUS = new Set(['belum', 'hadir', 'izin', 'tidak_hadir']);
const ABSENSI_STATUS = new Set(['hadir', 'izin', 'sakit', 'alfa']);
const ABSENSI_SESI = new Set(['pagi', 'siang', 'pulang']);
const KOLOM_JAM_SESI: Record<string, string> = {
  pagi: 'jam_pagi',
  siang: 'jam_siang',
  pulang: 'jam_pulang',
};
const SERTIFIKAT_JENIS = new Set(['peserta', 'panitia', 'narasumber']);
const SERTIFIKAT_STATUS = new Set(['draft', 'terbit']);
const PENDAFTARAN_STATUS = new Set(['baru', 'dikonfirmasi', 'ditolak']);
const JENIS_KELAMIN = new Set(['ikhwan', 'akhwat']);
const RUANG_JENIS = new Set(['akhwat', 'ikhwan', 'umum']);

const genId = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;
const nowIso = () => new Date().toISOString();
const todayWib = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
const jamWib = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(11, 16);
const isJamWib = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const txt = (value: unknown, max = 2000): string =>
  String(value ?? '').trim().slice(0, max);

// Nomor WhatsApp disimpan ternormalisasi: hanya digit, awalan 62 → 0.
const normalizeKontak = (value: unknown): string => {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('62')) digits = `0${digits.slice(2)}`;
  return /^0\d{8,14}$/.test(digits) ? digits : '';
};

const asFlag = (value: unknown): number =>
  value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;

const isIsoDate = (value: unknown): value is string =>
  typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const readBody = async (req: Request): Promise<Record<string, unknown>> => {
  try {
    const body = await req.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

// Batas panjang data URL per gambar (±375 KB byte) — penanda unggahan mentah.
const MAKS_GAMBAR_SERTIFIKAT = 500_000;
const POLA_GAMBAR_SERTIFIKAT = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

// Best-effort per isolate: kode pendaftaran berurutan (D001, D002, …) sehingga
// percobaan berulang perlu dibatasi. Nomor WhatsApp tetap wajib cocok.
const JADWAL_LIMIT = 10;
const JADWAL_WINDOW_MS = 60_000;
const jadwalAttempts = new Map<string, { mulai: number; jumlah: number }>();

const allowJadwalAttempt = (req: Request): boolean => {
  const ip = req.headers.get('CF-Connecting-IP') || 'lokal';
  const now = Date.now();
  const row = jadwalAttempts.get(ip);
  if (!row || now - row.mulai > JADWAL_WINDOW_MS) {
    if (jadwalAttempts.size > 500) jadwalAttempts.clear();
    jadwalAttempts.set(ip, { mulai: now, jumlah: 1 });
    return true;
  }
  row.jumlah += 1;
  return row.jumlah <= JADWAL_LIMIT;
};

interface Access {
  canCreate: boolean;
  canEdit: boolean;
  canAbsen: boolean;
  finance: boolean;
}

// ─── Otorisasi ───────────────────────────────────────────────────────────────

async function requireCaller(
  env: Env,
  user: DecodedToken | null,
  cors: CorsHeaders,
): Promise<{ role: CallerRole } | { response: Response }> {
  if (!user?.email) {
    return { response: error('Unauthorized: Login diperlukan', 401, cors) };
  }
  const role = await resolveUserRole(env, user);
  if (!isStaffRole(role.role, role.position) && !isAdminRole(role.role, role.position)) {
    return { response: error('Forbidden: Modul ini khusus staf pesantren', 403, cors) };
  }
  return { role };
}

function isPrivileged(role: CallerRole): boolean {
  const r = (role.role || '').toLowerCase().trim();
  const p = (role.position || '').toLowerCase().trim();
  return isAdminRole(r, p)
    || r === 'kepala_sekolah'
    || r === 'kepsek'
    || p === 'kepala sekolah'
    || p === 'kepala_sekolah'
    || p === 'kepsek';
}

async function hasGlobalWhitelist(env: Env, user: DecodedToken): Promise<boolean> {
  try {
    const row = await env.DB
      .prepare(`SELECT allowed_users, denied_users FROM menu_permissions WHERE route = ? AND is_active = 1 LIMIT 1`)
      .bind('/kegiatan-panitia')
      .first<{ allowed_users: string | null; denied_users?: string | null }>();
    if (!row) return false;
    return bolehJadiPetugasAbsensi(row.allowed_users, row.denied_users, user);
  } catch {
    // Kolom denied_users bisa belum ada bila Worker mendahului migrasi 083.
    try {
      const row = await env.DB
        .prepare(`SELECT allowed_users FROM menu_permissions WHERE route = ? AND is_active = 1 LIMIT 1`)
        .bind('/kegiatan-panitia')
        .first<{ allowed_users: string | null }>();
      return bolehJadiPetugasAbsensi(row?.allowed_users, null, user);
    } catch {
      return false;
    }
  }
}

async function isEventMember(env: Env, user: DecodedToken, eventId: string): Promise<boolean> {
  const email = (user.email || '').toLowerCase().trim();
  const row = await env.DB
    .prepare(`
      SELECT id FROM kegiatan_panitia_anggota
      WHERE kegiatan_id = ?
        AND ((user_uid <> '' AND user_uid = ?) OR (user_email <> '' AND LOWER(user_email) = ?))
      LIMIT 1
    `)
    .bind(eventId, user.uid, email)
    .first<{ id: string }>();
  return Boolean(row);
}

async function resolveAccess(
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  eventId?: string,
): Promise<Access> {
  const privileged = isPrivileged(role);
  const whitelisted = privileged ? false : await hasGlobalWhitelist(env, user);
  const member = eventId && !privileged && !whitelisted
    ? await isEventMember(env, user, eventId)
    : false;

  return hitungAksesKegiatan({
    privileged,
    whitelisted,
    member: Boolean(member),
  });
}

// ─── Acara ───────────────────────────────────────────────────────────────────

async function listEvents(
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  cors: CorsHeaders,
): Promise<Response> {
  const rows = await env.DB.prepare(`
    SELECT e.*,
      (SELECT COUNT(*) FROM kegiatan_panitia_tugas t WHERE t.kegiatan_id = e.id) AS tugas_total,
      (SELECT COUNT(*) FROM kegiatan_panitia_tugas t WHERE t.kegiatan_id = e.id AND t.status = 'selesai') AS tugas_selesai,
      (SELECT COUNT(*) FROM kegiatan_panitia_peserta p WHERE p.kegiatan_id = e.id) AS peserta_total,
      (SELECT COUNT(*) FROM kegiatan_panitia_peserta p WHERE p.kegiatan_id = e.id AND p.status_konfirmasi = 'hadir') AS peserta_hadir,
      (SELECT COUNT(*) FROM kegiatan_panitia_sertifikat s WHERE s.kegiatan_id = e.id) AS sertifikat_total
    FROM kegiatan_panitia e
    ORDER BY e.tanggal_mulai DESC, e.nama
  `).all();

  const access = await resolveAccess(env, user, role);
  return json({ ok: true, data: { items: rows.results || [], access } }, 200, cors);
}

async function getEvent(env: Env, eventId: string): Promise<Record<string, unknown> | null> {
  return env.DB
    .prepare(`SELECT * FROM kegiatan_panitia WHERE id = ?`)
    .bind(eventId)
    .first<Record<string, unknown>>();
}

async function detailEvent(
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const event = await getEvent(env, eventId);
  if (!event) return error('Acara tidak ditemukan', 404, cors);

  const [tugas, peserta, anggota, rundown, absensi, sertifikat, pendaftaran, ruang, koordinator, access] = await Promise.all([
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_tugas WHERE kegiatan_id = ? ORDER BY kelompok, urutan, judul`).bind(eventId).all(),
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_peserta WHERE kegiatan_id = ? ORDER BY urutan, nama`).bind(eventId).all(),
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_anggota WHERE kegiatan_id = ? ORDER BY urutan, nama`).bind(eventId).all(),
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_rundown WHERE kegiatan_id = ? ORDER BY tanggal, urutan`).bind(eventId).all(),
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_absensi WHERE kegiatan_id = ? ORDER BY tanggal`).bind(eventId).all(),
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_sertifikat WHERE kegiatan_id = ? ORDER BY created_at`).bind(eventId).all(),
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_pendaftaran WHERE kegiatan_id = ? ORDER BY created_at DESC`).bind(eventId).all(),
    env.DB.prepare(`SELECT * FROM kegiatan_panitia_ruang WHERE kegiatan_id = ? ORDER BY urutan, nama`).bind(eventId).all(),
    env.DB.prepare(`
      SELECT k.ruang_id, k.anggota_id, k.urutan, a.nama,
             COALESCE(NULLIF(k.kontak, ''), ps.kontak, '') AS kontak
      FROM kegiatan_panitia_ruang_koordinator k
      JOIN kegiatan_panitia_anggota a
        ON a.id = k.anggota_id AND a.kegiatan_id = k.kegiatan_id
      LEFT JOIN kegiatan_panitia_peserta ps
        ON ps.id = a.peserta_id AND ps.kegiatan_id = a.kegiatan_id
      WHERE k.kegiatan_id = ?
      ORDER BY k.ruang_id, k.urutan, a.nama
    `).bind(eventId).all(),
    resolveAccess(env, user, role, eventId),
  ]);

  const koordinatorByRuang = new Map<string, Array<{
    anggota_id: string; nama: string; kontak: string; urutan: number;
  }>>();
  for (const row of (koordinator.results || []) as Array<{
    ruang_id: string; anggota_id: string; nama: string; kontak: string; urutan: number;
  }>) {
    const daftar = koordinatorByRuang.get(row.ruang_id) || [];
    daftar.push({
      anggota_id: row.anggota_id,
      nama: row.nama,
      kontak: row.kontak,
      urutan: row.urutan,
    });
    koordinatorByRuang.set(row.ruang_id, daftar);
  }
  const ruangRows = ((ruang.results || []) as Array<{ id: string }>).map(row => ({
    ...row,
    koordinator: koordinatorByRuang.get(row.id) || [],
  }));

  return json({
    ok: true,
    data: {
      event,
      tugas: tugas.results || [],
      peserta: peserta.results || [],
      anggota: anggota.results || [],
      rundown: rundown.results || [],
      absensi: absensi.results || [],
      sertifikat: sertifikat.results || [],
      pendaftaran: pendaftaran.results || [],
      ruang: ruangRows,
      access,
    },
  }, 200, cors);
}

async function createEvent(
  req: Request,
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  cors: CorsHeaders,
): Promise<Response> {
  const access = await resolveAccess(env, user, role);
  if (!access.canCreate) return error('Forbidden: Tidak berhak membuat acara', 403, cors);

  const body = await readBody(req);
  const nama = txt(body.nama, 200);
  const tanggalMulai = txt(body.tanggal_mulai, 10);
  const tanggalSelesai = txt(body.tanggal_selesai, 10);

  if (!nama) return error('Nama acara wajib diisi', 400, cors);
  if (!isIsoDate(tanggalMulai) || !isIsoDate(tanggalSelesai)) {
    return error('Tanggal mulai dan selesai wajib berformat YYYY-MM-DD', 400, cors);
  }
  if (tanggalSelesai < tanggalMulai) {
    return error('Tanggal selesai tidak boleh sebelum tanggal mulai', 400, cors);
  }

  const id = genId('keg');
  const status = EVENT_STATUS.has(String(body.status)) ? String(body.status) : 'persiapan';
  const kode = txt(body.kode_sertifikat, 20).toUpperCase() || 'SERT';

  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia
      (id, nama, kategori, lokasi, tanggal_mulai, tanggal_selesai, ketua_nama, kode_sertifikat, status, catatan, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    id,
    nama,
    txt(body.kategori, 80) || 'Kegiatan',
    txt(body.lokasi, 200),
    tanggalMulai,
    tanggalSelesai,
    txt(body.ketua_nama, 120),
    kode,
    status,
    txt(body.catatan, 2000),
    nowIso(),
    nowIso(),
  ).run();

  return json({ ok: true, data: { id } }, 200, cors);
}

async function updateEvent(
  req: Request,
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const existing = await getEvent(env, eventId);
  if (!existing) return error('Acara tidak ditemukan', 404, cors);

  const access = await resolveAccess(env, user, role, eventId);
  if (!access.canEdit) return error('Forbidden: Tidak berhak mengubah acara ini', 403, cors);

  const body = await readBody(req);
  const nama = txt(body.nama ?? existing.nama, 200);
  const tanggalMulai = txt(body.tanggal_mulai ?? existing.tanggal_mulai, 10);
  const tanggalSelesai = txt(body.tanggal_selesai ?? existing.tanggal_selesai, 10);

  if (!nama) return error('Nama acara wajib diisi', 400, cors);
  if (!isIsoDate(tanggalMulai) || !isIsoDate(tanggalSelesai)) {
    return error('Tanggal mulai dan selesai wajib berformat YYYY-MM-DD', 400, cors);
  }
  if (tanggalSelesai < tanggalMulai) {
    return error('Tanggal selesai tidak boleh sebelum tanggal mulai', 400, cors);
  }

  const status = EVENT_STATUS.has(String(body.status ?? existing.status))
    ? String(body.status ?? existing.status)
    : 'persiapan';
  const pendaftaranBuka = body.pendaftaran_buka === undefined
    ? Number(existing.pendaftaran_buka ?? 1)
    : asFlag(body.pendaftaran_buka);

  await env.DB.prepare(`
    UPDATE kegiatan_panitia SET
      nama = ?, kategori = ?, lokasi = ?, tanggal_mulai = ?, tanggal_selesai = ?,
      ketua_nama = ?, kode_sertifikat = ?, status = ?, catatan = ?,
      pendaftaran_buka = ?, updated_at = ?
    WHERE id = ?
  `).bind(
    nama,
    txt(body.kategori ?? existing.kategori, 80) || 'Kegiatan',
    txt(body.lokasi ?? existing.lokasi, 200),
    tanggalMulai,
    tanggalSelesai,
    txt(body.ketua_nama ?? existing.ketua_nama, 120),
    (txt(body.kode_sertifikat ?? existing.kode_sertifikat, 20) || 'SERT').toUpperCase(),
    status,
    txt(body.catatan ?? existing.catatan, 2000),
    pendaftaranBuka,
    nowIso(),
    eventId,
  ).run();

  return json({ ok: true, data: { id: eventId } }, 200, cors);
}

async function deleteEvent(
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const existing = await getEvent(env, eventId);
  if (!existing) return error('Acara tidak ditemukan', 404, cors);

  const access = await resolveAccess(env, user, role, eventId);
  if (!access.canCreate) return error('Forbidden: Tidak berhak menghapus acara ini', 403, cors);

  await env.DB.batch([
    env.DB.prepare(`DELETE FROM kegiatan_panitia_tugas WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_peserta WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_ruang_koordinator WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_ruang WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_anggota WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_rundown WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_absensi WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_sertifikat WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_sertifikat_ttd WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia_pendaftaran WHERE kegiatan_id = ?`).bind(eventId),
    env.DB.prepare(`DELETE FROM kegiatan_panitia WHERE id = ?`).bind(eventId),
  ]);

  return json({ ok: true }, 200, cors);
}

// ─── Sub-resource helpers ────────────────────────────────────────────────────

async function requireEditableEvent(
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response | null> {
  const event = await getEvent(env, eventId);
  if (!event) return error('Acara tidak ditemukan', 404, cors);
  const access = await resolveAccess(env, user, role, eventId);
  if (!access.canEdit) return error('Forbidden: Tidak berhak mengubah data acara ini', 403, cors);
  return null;
}

/** Absensi hanya butuh canAbsen: petugas terpilih boleh scan tanpa hak ubah acara. */
async function requireAbsenEvent(
  env: Env,
  user: DecodedToken,
  role: CallerRole,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response | null> {
  const event = await getEvent(env, eventId);
  if (!event) return error('Acara tidak ditemukan', 404, cors);
  const access = await resolveAccess(env, user, role, eventId);
  if (!access.canAbsen) return error('Forbidden: Tidak berhak mencatat absensi acara ini', 403, cors);
  return null;
}

async function childBelongsToEvent(
  env: Env,
  table: string,
  itemId: string,
  eventId: string,
): Promise<boolean> {
  const row = await env.DB
    .prepare(`SELECT id FROM ${table} WHERE id = ? AND kegiatan_id = ?`)
    .bind(itemId, eventId)
    .first<{ id: string }>();
  return Boolean(row);
}

const CHILD_TABLES = {
  tugas: 'kegiatan_panitia_tugas',
  peserta: 'kegiatan_panitia_peserta',
  ruang: 'kegiatan_panitia_ruang',
  anggota: 'kegiatan_panitia_anggota',
  rundown: 'kegiatan_panitia_rundown',
  sertifikat: 'kegiatan_panitia_sertifikat',
} as const;

type ChildKind = keyof typeof CHILD_TABLES;

async function deleteChild(
  env: Env,
  eventId: string,
  kind: ChildKind,
  itemId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const table = CHILD_TABLES[kind];
  if (!(await childBelongsToEvent(env, table, itemId, eventId))) {
    return error('Data tidak ditemukan pada acara ini', 404, cors);
  }
  if (kind === 'peserta') {
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM kegiatan_panitia_absensi WHERE kegiatan_id = ? AND peserta_id = ?`).bind(eventId, itemId),
      env.DB.prepare(`UPDATE kegiatan_panitia_anggota SET peserta_id = '' WHERE kegiatan_id = ? AND peserta_id = ?`).bind(eventId, itemId),
      env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND kegiatan_id = ?`).bind(itemId, eventId),
    ]);
  } else if (kind === 'ruang') {
    await env.DB.batch([
      env.DB.prepare(`UPDATE kegiatan_panitia_peserta SET ruang_id = '', updated_at = ? WHERE kegiatan_id = ? AND ruang_id = ?`).bind(nowIso(), eventId, itemId),
      env.DB.prepare(`DELETE FROM kegiatan_panitia_ruang_koordinator WHERE kegiatan_id = ? AND ruang_id = ?`).bind(eventId, itemId),
      env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND kegiatan_id = ?`).bind(itemId, eventId),
    ]);
  } else if (kind === 'anggota') {
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM kegiatan_panitia_ruang_koordinator WHERE kegiatan_id = ? AND anggota_id = ?`).bind(eventId, itemId),
      env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND kegiatan_id = ?`).bind(itemId, eventId),
    ]);
  } else {
    await env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND kegiatan_id = ?`).bind(itemId, eventId).run();
  }
  return json({ ok: true }, 200, cors);
}

export async function deleteSertifikatMassal(
  req: Request,
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const ids = Array.isArray(body.ids)
    ? [...new Set(body.ids.map(value => txt(value, 100)).filter(Boolean))]
    : [];
  if (ids.length === 0) return error('Pilih minimal satu sertifikat', 400, cors);

  let deleted = 0;
  for (let i = 0; i < ids.length; i += UKURAN_IN) {
    const potongan = ids.slice(i, i + UKURAN_IN);
    const placeholders = potongan.map(() => '?').join(',');
    const result = await env.DB
      .prepare(`DELETE FROM kegiatan_panitia_sertifikat WHERE kegiatan_id = ? AND id IN (${placeholders})`)
      .bind(eventId, ...potongan)
      .run();
    deleted += Number(result.meta?.changes ?? 0);
  }
  return json({ ok: true, data: { deleted } }, 200, cors);
}

const bacaSlotGambar = (nilai: unknown): string | null => {
  if (typeof nilai !== 'string') return null;
  const teks = nilai.trim();
  return teks ? teks : null;
};

interface DataTtdSertifikat {
  tandaTangan: [string | null, string | null];
  stempel: string | null;
}

export async function bacaSertifikatTtd(
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const row = await env.DB
    .prepare(`SELECT ttd_1, ttd_2, stempel, updated_at FROM kegiatan_panitia_sertifikat_ttd WHERE kegiatan_id = ?`)
    .bind(eventId)
    .first<{ ttd_1: string | null; ttd_2: string | null; stempel: string | null; updated_at: string }>();
  return json({
    ok: true,
    data: {
      tandaTangan: [row?.ttd_1 ?? null, row?.ttd_2 ?? null],
      stempel: row?.stempel ?? null,
      updatedAt: row?.updated_at ?? null,
    },
  }, 200, cors);
}

export async function simpanSertifikatTtd(
  req: Request,
  env: Env,
  eventId: string,
  cors: CorsHeaders,
  user: DecodedToken,
): Promise<Response> {
  const body = await readBody(req);
  const daftar = Array.isArray(body.tandaTangan) ? body.tandaTangan : [];
  const slot: { label: string; nilai: string | null }[] = [
    { label: 'Tanda tangan', nilai: bacaSlotGambar(daftar[0]) },
    { label: 'Tanda tangan', nilai: bacaSlotGambar(daftar[1]) },
    { label: 'Stempel', nilai: bacaSlotGambar(body.stempel) },
  ];
  for (const { label, nilai } of slot) {
    if (!nilai) continue;
    if (nilai.length > MAKS_GAMBAR_SERTIFIKAT) {
      return error('Gambar terlalu besar. Gunakan hasil pindai yang sudah diperkecil.', 413, cors);
    }
    if (!POLA_GAMBAR_SERTIFIKAT.test(nilai)) {
      return error(`${label} harus berkas PNG/JPEG`, 400, cors);
    }
  }

  const [ttd1, ttd2, stempel] = slot.map(item => item.nilai);
  if (!ttd1 && !ttd2 && !stempel) {
    await env.DB
      .prepare(`DELETE FROM kegiatan_panitia_sertifikat_ttd WHERE kegiatan_id = ?`)
      .bind(eventId)
      .run();
    const kosong: DataTtdSertifikat = { tandaTangan: [null, null], stempel: null };
    return json({ ok: true, data: { ...kosong, updatedAt: null } }, 200, cors);
  }

  const updatedAt = nowIso();
  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_sertifikat_ttd
      (kegiatan_id, ttd_1, ttd_2, stempel, diunggah_oleh, diunggah_oleh_nama, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(kegiatan_id) DO UPDATE SET
      ttd_1 = excluded.ttd_1,
      ttd_2 = excluded.ttd_2,
      stempel = excluded.stempel,
      diunggah_oleh = excluded.diunggah_oleh,
      diunggah_oleh_nama = excluded.diunggah_oleh_nama,
      updated_at = excluded.updated_at
  `).bind(
    eventId,
    ttd1,
    ttd2,
    stempel,
    user.uid || '',
    user.email || '',
    updatedAt,
  ).run();

  const tersimpan: DataTtdSertifikat = { tandaTangan: [ttd1, ttd2], stempel };
  return json({ ok: true, data: { ...tersimpan, updatedAt } }, 200, cors);
}

async function saveTugas(
  req: Request,
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const id = itemId || genId('tugas');
  if (itemId && !(await childBelongsToEvent(env, CHILD_TABLES.tugas, itemId, eventId))) {
    return error('Tugas tidak ditemukan pada acara ini', 404, cors);
  }
  const judul = txt(body.judul, 300);
  if (!judul) return error('Judul tugas wajib diisi', 400, cors);

  const status = TUGAS_STATUS.has(String(body.status)) ? String(body.status) : 'belum';
  const tenggat = isIsoDate(body.tenggat) ? String(body.tenggat) : '';

  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_tugas
      (id, kegiatan_id, kelompok, judul, pic, tenggat, status, catatan, urutan, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      kelompok = excluded.kelompok, judul = excluded.judul, pic = excluded.pic,
      tenggat = excluded.tenggat, status = excluded.status, catatan = excluded.catatan,
      urutan = excluded.urutan, updated_at = excluded.updated_at
  `).bind(
    id,
    eventId,
    txt(body.kelompok, 80) || 'Umum',
    judul,
    txt(body.pic, 120),
    tenggat,
    status,
    txt(body.catatan, 1000),
    Number.isFinite(Number(body.urutan)) ? Number(body.urutan) : 0,
    nowIso(),
    nowIso(),
  ).run();

  return json({ ok: true, data: { id } }, 200, cors);
}

async function savePeserta(
  req: Request,
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const id = itemId || genId('psrt');
  if (itemId && !(await childBelongsToEvent(env, CHILD_TABLES.peserta, itemId, eventId))) {
    return error('Peserta tidak ditemukan pada acara ini', 404, cors);
  }
  const nama = txt(body.nama, 200);
  if (!nama) return error('Nama peserta wajib diisi', 400, cors);

  const status = KONFIRMASI_STATUS.has(String(body.status_konfirmasi))
    ? String(body.status_konfirmasi)
    : 'belum';

  // Ruang ikut tersimpan; tanpa field ruang_id, penempatan lama dipertahankan
  // (mis. saat ubah kontak). '' berarti peserta belum ditempatkan.
  let ruangId = '';
  if (body.ruang_id !== undefined) {
    ruangId = txt(body.ruang_id, 100);
  } else if (itemId) {
    const existing = await env.DB
      .prepare(`SELECT ruang_id FROM kegiatan_panitia_peserta WHERE id = ? AND kegiatan_id = ?`)
      .bind(itemId, eventId)
      .first<{ ruang_id: string }>();
    ruangId = txt(existing?.ruang_id, 100);
  }
  if (ruangId) {
    const ruang = await env.DB
      .prepare(`SELECT id FROM kegiatan_panitia_ruang WHERE kegiatan_id = ? AND id = ?`)
      .bind(eventId, ruangId)
      .first<{ id: string }>();
    if (!ruang) return error('Ruang tidak ditemukan pada acara ini', 400, cors);
  }

  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_peserta
      (id, kegiatan_id, nama, lembaga, unit, kontak, status_konfirmasi, catatan, ruang_id, urutan, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nama = excluded.nama, lembaga = excluded.lembaga, unit = excluded.unit,
      kontak = excluded.kontak, status_konfirmasi = excluded.status_konfirmasi,
      catatan = excluded.catatan, ruang_id = excluded.ruang_id,
      urutan = excluded.urutan, updated_at = excluded.updated_at
  `).bind(
    id,
    eventId,
    nama,
    txt(body.lembaga, 80),
    txt(body.unit, 120),
    txt(body.kontak, 80),
    status,
    txt(body.catatan, 1000),
    ruangId,
    Number.isFinite(Number(body.urutan)) ? Number(body.urutan) : 0,
    nowIso(),
    nowIso(),
  ).run();

  return json({ ok: true, data: { id } }, 200, cors);
}

/** Bersihkan daftar koordinator kiriman klien; duplikat dan entri kosong dibuang. */
function normalkanKoordinator(value: unknown[]): Array<{ anggota_id: string; kontak: string }> {
  const dilihat = new Set<string>();
  const hasil: Array<{ anggota_id: string; kontak: string }> = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const anggotaId = txt(row.anggota_id, 100);
    if (!anggotaId || dilihat.has(anggotaId)) continue;
    dilihat.add(anggotaId);
    hasil.push({ anggota_id: anggotaId, kontak: txt(row.kontak, 30) });
  }
  return hasil;
}

async function saveRuang(
  req: Request,
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const id = itemId || genId('ruang');
  if (itemId && !(await childBelongsToEvent(env, CHILD_TABLES.ruang, itemId, eventId))) {
    return error('Ruang tidak ditemukan pada acara ini', 404, cors);
  }
  const nama = txt(body.nama, 80);
  if (!nama) return error('Nama ruang wajib diisi', 400, cors);

  const jenis = RUANG_JENIS.has(String(body.jenis)) ? String(body.jenis) : 'akhwat';
  const kapasitas = Math.min(10000, Math.max(0, Math.floor(Number(body.kapasitas) || 0)));

  // Tanpa field koordinator, penugasan lama dipertahankan (mis. sunting kapasitas).
  const koordinatorDikirim = Array.isArray(body.koordinator);
  const koordinator = koordinatorDikirim ? normalkanKoordinator(body.koordinator as unknown[]) : [];
  if (koordinator.length > 20) {
    return error('Maksimal 20 koordinator per ruang', 400, cors);
  }
  if (koordinator.length > 0) {
    const placeholders = koordinator.map(() => '?').join(', ');
    const rows = await env.DB
      .prepare(`SELECT id FROM kegiatan_panitia_anggota WHERE kegiatan_id = ? AND id IN (${placeholders})`)
      .bind(eventId, ...koordinator.map(row => row.anggota_id))
      .all<{ id: string }>();
    const sah = new Set((rows.results || []).map(row => row.id));
    if (koordinator.some(row => !sah.has(row.anggota_id))) {
      return error('Koordinator harus dipilih dari anggota acara ini', 400, cors);
    }
  }

  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_ruang
      (id, kegiatan_id, nama, jenis, kapasitas, urutan, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nama = excluded.nama, jenis = excluded.jenis, kapasitas = excluded.kapasitas,
      urutan = excluded.urutan, updated_at = excluded.updated_at
  `).bind(
    id,
    eventId,
    nama,
    jenis,
    kapasitas,
    Number.isFinite(Number(body.urutan)) ? Number(body.urutan) : 0,
    nowIso(),
    nowIso(),
  ).run();

  if (koordinatorDikirim) {
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM kegiatan_panitia_ruang_koordinator WHERE kegiatan_id = ? AND ruang_id = ?`)
        .bind(eventId, id),
      ...koordinator.map((row, index) => env.DB.prepare(`
        INSERT INTO kegiatan_panitia_ruang_koordinator
          (ruang_id, anggota_id, kegiatan_id, kontak, urutan, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(id, row.anggota_id, eventId, row.kontak, index, nowIso())),
    ]);
  }

  return json({ ok: true, data: { id } }, 200, cors);
}

async function saveAnggota(
  req: Request,
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const id = itemId || genId('pnt');
  if (itemId && !(await childBelongsToEvent(env, CHILD_TABLES.anggota, itemId, eventId))) {
    return error('Anggota tidak ditemukan pada acara ini', 404, cors);
  }
  const nama = txt(body.nama, 200);
  if (!nama) return error('Nama anggota wajib diisi', 400, cors);

  // Tautan ke peserta acara ini: kartu dan sertifikat mengikuti tautan.
  // Tanpa field peserta_id, tautan lama dipertahankan (mis. saat ubah peran).
  let pesertaId = '';
  if (body.peserta_id !== undefined) {
    pesertaId = txt(body.peserta_id, 100);
  } else if (itemId) {
    const existing = await env.DB
      .prepare(`SELECT peserta_id FROM kegiatan_panitia_anggota WHERE id = ? AND kegiatan_id = ?`)
      .bind(itemId, eventId)
      .first<{ peserta_id: string }>();
    pesertaId = txt(existing?.peserta_id, 100);
  }

  if (body.peserta_id !== undefined && pesertaId) {
    const peserta = await env.DB
      .prepare(`SELECT id FROM kegiatan_panitia_peserta WHERE kegiatan_id = ? AND id = ?`)
      .bind(eventId, pesertaId)
      .first<{ id: string }>();
    if (!peserta) return error('Peserta tidak ditemukan pada acara ini', 400, cors);
    await env.DB
      .prepare(`UPDATE kegiatan_panitia_anggota SET peserta_id = '' WHERE kegiatan_id = ? AND peserta_id = ? AND id <> ?`)
      .bind(eventId, pesertaId, id)
      .run();
  }

  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_anggota
      (id, kegiatan_id, nama, peran, lembaga, user_uid, user_email, peserta_id, urutan, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nama = excluded.nama, peran = excluded.peran, lembaga = excluded.lembaga,
      user_uid = excluded.user_uid, user_email = excluded.user_email,
      peserta_id = excluded.peserta_id, urutan = excluded.urutan
  `).bind(
    id,
    eventId,
    nama,
    txt(body.peran, 120),
    txt(body.lembaga, 80),
    txt(body.user_uid, 200),
    txt(body.user_email, 200).toLowerCase(),
    pesertaId,
    Number.isFinite(Number(body.urutan)) ? Number(body.urutan) : 0,
    nowIso(),
  ).run();

  return json({ ok: true, data: { id } }, 200, cors);
}

async function saveRundown(
  req: Request,
  env: Env,
  event: Record<string, unknown>,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const id = itemId || genId('rund');
  if (itemId && !(await childBelongsToEvent(env, CHILD_TABLES.rundown, itemId, eventId))) {
    return error('Rundown tidak ditemukan pada acara ini', 404, cors);
  }
  const agenda = txt(body.agenda, 300);
  if (!agenda) return error('Agenda wajib diisi', 400, cors);
  const tanggal = isIsoDate(body.tanggal) ? String(body.tanggal) : txt(event.tanggal_mulai, 10);
  if (!isIsoDate(tanggal)) return error('Tanggal rundown wajib berformat YYYY-MM-DD', 400, cors);

  const start = Date.parse(`${String(event.tanggal_mulai)}T00:00:00Z`);
  const current = Date.parse(`${tanggal}T00:00:00Z`);
  const hariKe = Number.isFinite(start) && Number.isFinite(current)
    ? Math.max(0, Math.round((current - start) / 86400000))
    : 0;

  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_rundown
      (id, kegiatan_id, hari_ke, tanggal, waktu_mulai, waktu_selesai, agenda, pic, catatan, urutan, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      hari_ke = excluded.hari_ke, tanggal = excluded.tanggal,
      waktu_mulai = excluded.waktu_mulai, waktu_selesai = excluded.waktu_selesai,
      agenda = excluded.agenda, pic = excluded.pic, catatan = excluded.catatan,
      urutan = excluded.urutan, updated_at = excluded.updated_at
  `).bind(
    id,
    eventId,
    hariKe,
    tanggal,
    txt(body.waktu_mulai, 40),
    txt(body.waktu_selesai, 40),
    agenda,
    txt(body.pic, 200),
    txt(body.catatan, 3000),
    Number.isFinite(Number(body.urutan)) ? Number(body.urutan) : 0,
    nowIso(),
    nowIso(),
  ).run();

  return json({ ok: true, data: { id } }, 200, cors);
}

async function saveAbsensi(
  req: Request,
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const tanggal = txt(body.tanggal, 10);
  if (!isIsoDate(tanggal)) return error('Tanggal absensi wajib berformat YYYY-MM-DD', 400, cors);

  const status = ABSENSI_STATUS.has(String(body.status)) ? String(body.status) : 'hadir';
  const catatan = txt(body.catatan, 500);
  const sesi = ABSENSI_SESI.has(String(body.sesi)) ? String(body.sesi) : '';
  const kolomSesi = sesi ? KOLOM_JAM_SESI[sesi] : '';
  const waktu = isJamWib(body.waktu) ? body.waktu : jamWib();
  const ids = Array.isArray(body.peserta_ids)
    ? body.peserta_ids.map(value => txt(value, 100)).filter(Boolean)
    : txt(body.peserta_id, 100)
      ? [txt(body.peserta_id, 100)]
      : [];

  if (ids.length === 0) return error('Peserta wajib dipilih', 400, cors);

  const placeholders = ids.map(() => '?').join(',');
  const valid = await env.DB
    .prepare(`SELECT id FROM kegiatan_panitia_peserta WHERE kegiatan_id = ? AND id IN (${placeholders})`)
    .bind(eventId, ...ids)
    .all<{ id: string }>();
  const validIds = new Set((valid.results || []).map(row => row.id));
  if (ids.some(id => !validIds.has(id))) {
    return error('Ada peserta yang bukan bagian dari acara ini', 400, cors);
  }

  // Pindai satu kartu: sesi yang sudah terisi tidak ditimpa, supaya panitia
  // mendapat peringatan ganda dan jam pertama tetap utuh.
  if (kolomSesi && ids.length === 1) {
    const lama = await env.DB
      .prepare(`
        SELECT status, ${kolomSesi} AS jam_sesi
        FROM kegiatan_panitia_absensi
        WHERE kegiatan_id = ? AND peserta_id = ? AND tanggal = ?
      `)
      .bind(eventId, ids[0], tanggal)
      .first<{ status: string; jam_sesi: string }>();
    const jamLama = String(lama?.jam_sesi ?? '');
    if (lama && jamLama) {
      return json({
        ok: true,
        data: { count: 0, duplikat: true, sesi, waktu: jamLama, status: lama.status },
      }, 200, cors);
    }
  }

  const timestamp = nowIso();
  const statements = ids.map(pesertaId => {
    if (!kolomSesi) {
      return env.DB
        .prepare(`
          INSERT INTO kegiatan_panitia_absensi
            (id, kegiatan_id, peserta_id, tanggal, status, catatan, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(kegiatan_id, peserta_id, tanggal) DO UPDATE SET
            status = excluded.status, catatan = excluded.catatan, updated_at = excluded.updated_at
        `)
        .bind(`${eventId}:${pesertaId}:${tanggal}`, eventId, pesertaId, tanggal, status, catatan, timestamp);
    }
    return env.DB
      .prepare(`
        INSERT INTO kegiatan_panitia_absensi
          (id, kegiatan_id, peserta_id, tanggal, status, catatan, ${kolomSesi}, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(kegiatan_id, peserta_id, tanggal) DO UPDATE SET
          status = excluded.status, catatan = excluded.catatan,
          ${kolomSesi} = CASE
            WHEN kegiatan_panitia_absensi.${kolomSesi} = '' THEN excluded.${kolomSesi}
            ELSE kegiatan_panitia_absensi.${kolomSesi}
          END,
          updated_at = excluded.updated_at
      `)
      .bind(`${eventId}:${pesertaId}:${tanggal}`, eventId, pesertaId, tanggal, status, catatan, waktu, timestamp);
  });
  await env.DB.batch(statements);

  return json({
    ok: true,
    data: { count: ids.length, duplikat: false, ...(kolomSesi ? { sesi, waktu } : {}) },
  }, 200, cors);
}

const MAKS_PENEMPATAN = 500;
// D1 membatasi jumlah parameter terikat per kueri; IN (...) dipecah per 40 id.
const UKURAN_IN = 40;

async function savePenempatan(
  req: Request,
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);
  const penempatan = new Map<string, string>();

  if (Array.isArray(body.items)) {
    for (const raw of body.items) {
      const item = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
      const pesertaId = txt(item.peserta_id, 100);
      if (pesertaId) penempatan.set(pesertaId, txt(item.ruang_id, 100));
    }
  } else {
    const ruangId = txt(body.ruang_id, 100);
    const ids = Array.isArray(body.peserta_ids)
      ? body.peserta_ids.map(value => txt(value, 100)).filter(Boolean)
      : [];
    for (const pesertaId of ids) penempatan.set(pesertaId, ruangId);
  }

  if (penempatan.size === 0) return error('Pilih minimal satu peserta', 400, cors);
  if (penempatan.size > MAKS_PENEMPATAN) {
    return error(`Maksimal ${MAKS_PENEMPATAN} peserta per permintaan`, 400, cors);
  }

  const ruangIds = [...new Set([...penempatan.values()].filter(Boolean))];
  for (let i = 0; i < ruangIds.length; i += UKURAN_IN) {
    const potongan = ruangIds.slice(i, i + UKURAN_IN);
    const placeholders = potongan.map(() => '?').join(',');
    const rows = await env.DB
      .prepare(`SELECT id FROM kegiatan_panitia_ruang WHERE kegiatan_id = ? AND id IN (${placeholders})`)
      .bind(eventId, ...potongan)
      .all<{ id: string }>();
    if ((rows.results || []).length !== potongan.length) {
      return error('Ada ruang yang bukan bagian dari acara ini', 400, cors);
    }
  }

  const pesertaIds = [...penempatan.keys()];
  const valid = new Set<string>();
  for (let i = 0; i < pesertaIds.length; i += UKURAN_IN) {
    const potongan = pesertaIds.slice(i, i + UKURAN_IN);
    const placeholders = potongan.map(() => '?').join(',');
    const rows = await env.DB
      .prepare(`SELECT id FROM kegiatan_panitia_peserta WHERE kegiatan_id = ? AND id IN (${placeholders})`)
      .bind(eventId, ...potongan)
      .all<{ id: string }>();
    for (const row of rows.results || []) valid.add(row.id);
  }
  if (pesertaIds.some(id => !valid.has(id))) {
    return error('Ada peserta yang bukan bagian dari acara ini', 400, cors);
  }

  const perRuang = new Map<string, string[]>();
  for (const [pesertaId, ruangId] of penempatan) {
    const daftar = perRuang.get(ruangId) || [];
    daftar.push(pesertaId);
    perRuang.set(ruangId, daftar);
  }

  const timestamp = nowIso();
  const statements: ReturnType<typeof env.DB.prepare>[] = [];
  for (const [ruangId, ids] of perRuang) {
    for (let i = 0; i < ids.length; i += UKURAN_IN) {
      const potongan = ids.slice(i, i + UKURAN_IN);
      const placeholders = potongan.map(() => '?').join(',');
      statements.push(env.DB
        .prepare(`UPDATE kegiatan_panitia_peserta SET ruang_id = ?, updated_at = ? WHERE kegiatan_id = ? AND id IN (${placeholders})`)
        .bind(ruangId, timestamp, eventId, ...potongan));
    }
  }

  await env.DB.batch(statements);
  return json({ ok: true, data: { count: penempatan.size } }, 200, cors);
}

async function deleteAbsensi(
  req: Request,
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const url = new URL(req.url);
  const pesertaId = txt(url.searchParams.get('pesertaId'), 100);
  const tanggal = txt(url.searchParams.get('tanggal'), 10);
  if (!pesertaId || !isIsoDate(tanggal)) {
    return error('pesertaId dan tanggal wajib diisi', 400, cors);
  }
  await env.DB
    .prepare(`DELETE FROM kegiatan_panitia_absensi WHERE kegiatan_id = ? AND peserta_id = ? AND tanggal = ?`)
    .bind(eventId, pesertaId, tanggal)
    .run();
  return json({ ok: true }, 200, cors);
}

async function nextCertificateNumber(
  env: Env,
  eventId: string,
  kode: string,
  tahun: string,
): Promise<{ start: number; prefix: string }> {
  const prefix = `${kode}/${tahun}/`;
  const rows = await env.DB
    .prepare(`SELECT nomor FROM kegiatan_panitia_sertifikat WHERE kegiatan_id = ? AND nomor LIKE ?`)
    .bind(eventId, `${prefix}%`)
    .all<{ nomor: string }>();

  let max = 0;
  for (const row of rows.results || []) {
    const last = Number(String(row.nomor).slice(prefix.length));
    if (Number.isFinite(last) && last > max) max = last;
  }
  return { start: max + 1, prefix };
}

export async function saveSertifikat(
  req: Request,
  env: Env,
  event: Record<string, unknown>,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  const body = await readBody(req);

  // ── Update satu sertifikat ────────────────────────────────────────────────
  if (itemId) {
    if (!(await childBelongsToEvent(env, CHILD_TABLES.sertifikat, itemId, eventId))) {
      return error('Sertifikat tidak ditemukan pada acara ini', 404, cors);
    }
    const existing = await env.DB
      .prepare(`SELECT * FROM kegiatan_panitia_sertifikat WHERE id = ?`)
      .bind(itemId)
      .first<Record<string, unknown>>();
    if (!existing) return error('Sertifikat tidak ditemukan', 404, cors);

    const jenis = SERTIFIKAT_JENIS.has(String(body.jenis ?? existing.jenis))
      ? String(body.jenis ?? existing.jenis)
      : 'peserta';
    const status = SERTIFIKAT_STATUS.has(String(body.status ?? existing.status))
      ? String(body.status ?? existing.status)
      : 'draft';

    await env.DB.prepare(`
      UPDATE kegiatan_panitia_sertifikat
      SET nama = ?, jenis = ?, nomor = ?, tanggal_terbit = ?, status = ?, updated_at = ?
      WHERE id = ? AND kegiatan_id = ?
    `).bind(
      txt(body.nama ?? existing.nama, 200) || String(existing.nama),
      jenis,
      txt(body.nomor ?? existing.nomor, 80),
      isIsoDate(body.tanggal_terbit) ? String(body.tanggal_terbit) : txt(existing.tanggal_terbit, 10),
      status,
      nowIso(),
      itemId,
      eventId,
    ).run();

    return json({ ok: true, data: { id: itemId } }, 200, cors);
  }

  // ── Buat satu atau banyak sertifikat ──────────────────────────────────────
  const jenis = SERTIFIKAT_JENIS.has(String(body.jenis)) ? String(body.jenis) : 'peserta';
  const tanggalTerbit = isIsoDate(body.tanggal_terbit)
    ? String(body.tanggal_terbit)
    : todayWib();
  const status = SERTIFIKAT_STATUS.has(String(body.status)) ? String(body.status) : 'draft';
  const kode = txt(event.kode_sertifikat, 20).toUpperCase() || 'SERT';
  const tahun = tanggalTerbit.slice(0, 4) || String(event.tanggal_selesai).slice(0, 4);

  const requestedIds = Array.isArray(body.peserta_ids)
    ? body.peserta_ids.map(value => txt(value, 100)).filter(Boolean)
    : txt(body.peserta_id, 100)
      ? [txt(body.peserta_id, 100)]
      : [];

  interface Recipient { pesertaId: string; nama: string }
  const recipients: Recipient[] = [];

  if (requestedIds.length > 0) {
    const uniqueRequested = [...new Set(requestedIds)];
    const pesertaById = new Map<string, string>();
    const sudahAda = new Set<string>();
    for (let i = 0; i < uniqueRequested.length; i += UKURAN_IN) {
      const potongan = uniqueRequested.slice(i, i + UKURAN_IN);
      const placeholders = potongan.map(() => '?').join(',');
      const rows = await env.DB
        .prepare(`
          SELECT p.id, p.nama,
            EXISTS(
              SELECT 1 FROM kegiatan_panitia_sertifikat s
              WHERE s.kegiatan_id = ? AND s.jenis = ? AND s.peserta_id = p.id
            ) AS sudah
          FROM kegiatan_panitia_peserta p
          WHERE p.kegiatan_id = ? AND p.id IN (${placeholders})
        `)
        .bind(eventId, jenis, eventId, ...potongan)
        .all<{ id: string; nama: string; sudah: number }>();
      for (const row of rows.results || []) {
        pesertaById.set(row.id, row.nama);
        if (Number(row.sudah)) sudahAda.add(row.id);
      }
    }
    if (pesertaById.size === 0) return error('Peserta tidak ditemukan pada acara ini', 400, cors);
    // Jangan gandakan sertifikat untuk peserta yang sudah punya jenis yang sama.
    for (const id of uniqueRequested) {
      const nama = pesertaById.get(id);
      if (nama !== undefined && !sudahAda.has(id)) recipients.push({ pesertaId: id, nama });
    }
  } else {
    const nama = txt(body.nama, 200);
    if (!nama) return error('Nama penerima wajib diisi', 400, cors);
    recipients.push({ pesertaId: '', nama });
  }

  if (recipients.length === 0) {
    return json({ ok: true, data: { created: 0, skipped: requestedIds.length } }, 200, cors);
  }

  const { start, prefix } = await nextCertificateNumber(env, eventId, kode, tahun);
  const timestamp = nowIso();
  const createdIds: string[] = [];
  const baris = recipients.map((recipient, index) => {
    const id = genId('sert');
    createdIds.push(id);
    const nomor = `${prefix}${String(start + index).padStart(3, '0')}`;
    return [id, eventId, recipient.pesertaId, recipient.nama, jenis, nomor, tanggalTerbit, status, timestamp, timestamp];
  });

  // D1 menolak >100 parameter per statement; satu baris 10 kolom → 9 baris per INSERT.
  const perNyisip = 9;
  const placeholder = '(?,?,?,?,?,?,?,?,?,?)';
  const statements: ReturnType<typeof env.DB.prepare>[] = [];
  for (let i = 0; i < baris.length; i += perNyisip) {
    const gumpal = baris.slice(i, i + perNyisip);
    statements.push(env.DB.prepare(`
      INSERT INTO kegiatan_panitia_sertifikat
        (id, kegiatan_id, peserta_id, nama, jenis, nomor, tanggal_terbit, status, created_at, updated_at)
      VALUES ${gumpal.map(() => placeholder).join(', ')}
    `).bind(...gumpal.flat()));
  }
  await env.DB.batch(statements);

  return json({ ok: true, data: { created: createdIds.length, ids: createdIds } }, 200, cors);
}

// ─── Pendaftaran publik ──────────────────────────────────────────────────────

function statusPendaftaran(event: Record<string, unknown>): { terbuka: boolean; alasan: string } {
  if (!Number(event.pendaftaran_buka ?? 1)) {
    return { terbuka: false, alasan: 'Pendaftaran sedang ditutup oleh panitia.' };
  }
  if (event.status === 'selesai' || event.status === 'batal') {
    return { terbuka: false, alasan: 'Acara ini sudah tidak menerima pendaftaran.' };
  }
  if (todayWib() > txt(event.tanggal_selesai, 10)) {
    return { terbuka: false, alasan: 'Batas waktu pendaftaran sudah lewat.' };
  }
  return { terbuka: true, alasan: '' };
}

async function publicEventInfo(
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const event = await getEvent(env, eventId);
  if (!event) return error('Acara tidak ditemukan', 404, cors);

  const jumlah = await env.DB
    .prepare(`SELECT COUNT(*) AS total FROM kegiatan_panitia_pendaftaran WHERE kegiatan_id = ?`)
    .bind(eventId)
    .first<{ total: number }>();

  const status = statusPendaftaran(event);
  return json({
    ok: true,
    data: {
      event: {
        id: event.id,
        nama: event.nama,
        kategori: event.kategori,
        lokasi: event.lokasi,
        tanggal_mulai: event.tanggal_mulai,
        tanggal_selesai: event.tanggal_selesai,
        ketua_nama: event.ketua_nama,
      },
      terbuka: status.terbuka,
      alasan: status.alasan,
      jumlah_pendaftar: Number(jumlah?.total || 0),
    },
  }, 200, cors);
}

async function nextPendaftaranKode(
  env: Env,
  event: Record<string, unknown>,
  eventId: string,
): Promise<{ start: number; prefix: string }> {
  const prefix = `${txt(event.kode_sertifikat, 20).toUpperCase() || 'SERT'}-D`;
  const rows = await env.DB
    .prepare(`SELECT kode FROM kegiatan_panitia_pendaftaran WHERE kegiatan_id = ? AND kode LIKE ?`)
    .bind(eventId, `${prefix}%`)
    .all<{ kode: string }>();

  let max = 0;
  for (const row of rows.results || []) {
    const last = Number(String(row.kode).slice(prefix.length));
    if (Number.isFinite(last) && last > max) max = last;
  }
  return { start: max + 1, prefix };
}

async function createPendaftaranPublik(
  req: Request,
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const event = await getEvent(env, eventId);
  if (!event) return error('Acara tidak ditemukan', 404, cors);

  const status = statusPendaftaran(event);
  if (!status.terbuka) return error(status.alasan, 403, cors);

  const body = await readBody(req);

  // Honeypot: field tersembunyi yang hanya diisi bot.
  if (txt(body.website, 200)) {
    return error('Pendaftaran tidak valid. Muat ulang halaman lalu coba lagi.', 400, cors);
  }

  const nama = txt(body.nama, 160);
  if (nama.length < 3) return error('Nama lengkap wajib diisi minimal 3 huruf.', 400, cors);

  const jenisKelamin = JENIS_KELAMIN.has(String(body.jenis_kelamin))
    ? String(body.jenis_kelamin)
    : '';
  if (!jenisKelamin) return error('Pilih jenis kelamin: Ikhwan atau Akhwat.', 400, cors);

  const asalInstansi = txt(body.asal_instansi, 160);
  if (asalInstansi.length < 2) {
    return error('Asal instansi wajib diisi — boleh dari luar pondok/sekolah.', 400, cors);
  }

  const kontak = normalizeKontak(body.kontak);
  if (!kontak) {
    return error('Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.', 400, cors);
  }

  const email = txt(body.email, 160);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return error('Format email tidak valid.', 400, cors);
  }

  const existing = await env.DB
    .prepare(`SELECT kode FROM kegiatan_panitia_pendaftaran WHERE kegiatan_id = ? AND kontak = ? LIMIT 1`)
    .bind(eventId, kontak)
    .first<{ kode: string }>();
  if (existing) {
    return error(`Nomor WhatsApp ini sudah terdaftar dengan kode ${existing.kode}.`, 409, cors);
  }

  // Nomor WA bisa salah ketik sehingga lolos cek kontak; email menjadi kunci
  // kedua bila pendaftar mengisinya.
  if (email) {
    const emailGanda = await env.DB
      .prepare(`SELECT kode FROM kegiatan_panitia_pendaftaran WHERE kegiatan_id = ? AND lower(email) = lower(?) LIMIT 1`)
      .bind(eventId, email)
      .first<{ kode: string }>();
    if (emailGanda) {
      return error(`Email ini sudah terdaftar dengan kode ${emailGanda.kode}. Hubungi panitia bila data perlu diperbaiki.`, 409, cors);
    }
  }

  const { start, prefix } = await nextPendaftaranKode(env, event, eventId);
  const id = genId('dfr');
  const timestamp = nowIso();
  const penginapan = asFlag(body.perlu_penginapan);
  const catatan = txt(body.catatan, 500);

  for (let attempt = 0; attempt < 5; attempt++) {
    const kode = `${prefix}${String(start + attempt).padStart(3, '0')}`;
    try {
      await env.DB.prepare(`
        INSERT INTO kegiatan_panitia_pendaftaran
          (id, kegiatan_id, kode, nama, jenis_kelamin, asal_instansi, jabatan, kontak,
           email, perlu_penginapan, catatan, status, peserta_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'baru', '', ?, ?)
      `).bind(
        id, eventId, kode, nama, jenisKelamin, asalInstansi, txt(body.jabatan, 120), kontak,
        email, penginapan, catatan, timestamp, timestamp,
      ).run();
      return json({
        ok: true,
        data: { kode, nama, status: 'baru' },
      }, 200, cors);
    } catch (err) {
      // Nomor urut bisa bertabrakan saat dua pendaftar masuk hampir bersamaan.
      if (!String((err as Error)?.message || '').includes('UNIQUE')) throw err;
    }
  }

  return error('Pendaftaran sedang ramai. Coba kirim ulang beberapa saat lagi.', 409, cors);
}

async function pesertaJadwal(
  req: Request,
  env: Env,
  eventId: string,
  cors: CorsHeaders,
): Promise<Response> {
  const event = await getEvent(env, eventId);
  if (!event) return error('Acara tidak ditemukan', 404, cors);

  if (!allowJadwalAttempt(req)) {
    return error('Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.', 429, cors);
  }

  const body = await readBody(req);
  const kode = txt(body.kode, 30).toUpperCase();
  const kontak = normalizeKontak(body.kontak);
  if (!kode || !kontak) {
    return error('Kode pendaftaran dan nomor WhatsApp wajib diisi.', 400, cors);
  }

  const pendaftar = await env.DB.prepare(`
    SELECT p.kode, p.nama, p.status,
           r.id AS ruang_id, r.nama AS ruang_nama, r.jenis AS ruang_jenis
    FROM kegiatan_panitia_pendaftaran p
    LEFT JOIN kegiatan_panitia_peserta ps
      ON ps.id = p.peserta_id AND ps.kegiatan_id = p.kegiatan_id
    LEFT JOIN kegiatan_panitia_ruang r
      ON r.id = ps.ruang_id AND r.kegiatan_id = p.kegiatan_id
    WHERE p.kegiatan_id = ? AND UPPER(p.kode) = ? AND p.kontak = ?
    LIMIT 1
  `).bind(eventId, kode, kontak).first<{
    kode: string;
    nama: string;
    status: string;
    ruang_id: string | null;
    ruang_nama: string | null;
    ruang_jenis: string | null;
  }>();

  // Pendaftar ditolak tidak boleh melihat jadwal; pesan disamakan agar tidak
  // membocorkan apakah suatu kode terdaftar.
  if (!pendaftar || pendaftar.status === 'ditolak') {
    return error('Kode atau nomor WhatsApp tidak cocok. Periksa kembali, atau hubungi panitia acara.', 404, cors);
  }

  const rundown = await env.DB.prepare(`
    SELECT tanggal, waktu_mulai, waktu_selesai, agenda, pic
    FROM kegiatan_panitia_rundown
    WHERE kegiatan_id = ?
    ORDER BY tanggal, urutan
  `).bind(eventId).all<{
    tanggal: string;
    waktu_mulai: string;
    waktu_selesai: string;
    agenda: string;
    pic: string;
  }>();

  // Kontak kosong pada penugasan jatuh ke kontak peserta yang ditautkan.
  let koordinator: Array<{ nama: string; kontak: string }> = [];
  if (pendaftar.ruang_id) {
    const rows = await env.DB.prepare(`
      SELECT a.nama, COALESCE(NULLIF(k.kontak, ''), ps.kontak, '') AS kontak
      FROM kegiatan_panitia_ruang_koordinator k
      JOIN kegiatan_panitia_anggota a
        ON a.id = k.anggota_id AND a.kegiatan_id = k.kegiatan_id
      LEFT JOIN kegiatan_panitia_peserta ps
        ON ps.id = a.peserta_id AND ps.kegiatan_id = a.kegiatan_id
      WHERE k.kegiatan_id = ? AND k.ruang_id = ?
      ORDER BY k.urutan, a.nama
      LIMIT 10
    `).bind(eventId, pendaftar.ruang_id).all<{ nama: string; kontak: string }>();
    koordinator = rows.results || [];
  }

  return json({
    ok: true,
    data: {
      peserta: { kode: pendaftar.kode, nama: pendaftar.nama },
      ruang: pendaftar.ruang_nama
        ? {
          nama: pendaftar.ruang_nama,
          jenis: pendaftar.ruang_jenis || 'umum',
          koordinator,
        }
        : null,
      event: {
        id: event.id,
        nama: event.nama,
        lokasi: event.lokasi,
        tanggal_mulai: event.tanggal_mulai,
        tanggal_selesai: event.tanggal_selesai,
      },
      rundown: rundown.results || [],
    },
  }, 200, cors);
}

async function updatePendaftaran(
  req: Request,
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  if (!itemId) return error('itemId wajib diisi', 400, cors);
  const row = await env.DB
    .prepare(`SELECT * FROM kegiatan_panitia_pendaftaran WHERE id = ? AND kegiatan_id = ?`)
    .bind(itemId, eventId)
    .first<Record<string, unknown>>();
  if (!row) return error('Pendaftaran tidak ditemukan pada acara ini', 404, cors);

  const body = await readBody(req);
  const status = PENDAFTARAN_STATUS.has(String(body.status ?? row.status))
    ? String(body.status ?? row.status)
    : 'baru';

  await env.DB
    .prepare(`UPDATE kegiatan_panitia_pendaftaran SET status = ?, updated_at = ? WHERE id = ? AND kegiatan_id = ?`)
    .bind(status, nowIso(), itemId, eventId)
    .run();

  return json({ ok: true, data: { id: itemId, status } }, 200, cors);
}

async function promotePendaftaran(
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  if (!itemId) return error('itemId wajib diisi', 400, cors);
  const row = await env.DB
    .prepare(`SELECT * FROM kegiatan_panitia_pendaftaran WHERE id = ? AND kegiatan_id = ?`)
    .bind(itemId, eventId)
    .first<Record<string, unknown>>();
  if (!row) return error('Pendaftaran tidak ditemukan pada acara ini', 404, cors);
  if (txt(row.peserta_id, 100)) {
    return error('Pendaftar ini sudah menjadi peserta acara.', 409, cors);
  }

  const count = await env.DB
    .prepare(`SELECT COUNT(*) AS total FROM kegiatan_panitia_peserta WHERE kegiatan_id = ?`)
    .bind(eventId)
    .first<{ total: number }>();

  const pesertaId = genId('psrt');
  const timestamp = nowIso();
  const catatan = [
    `Pendaftaran publik ${row.kode}`,
    txt(row.email, 160) ? `Email: ${txt(row.email, 160)}` : '',
    txt(row.catatan, 500),
  ].filter(Boolean).join(' · ');

  await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO kegiatan_panitia_peserta
        (id, kegiatan_id, nama, lembaga, unit, kontak, status_konfirmasi, catatan, urutan, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'hadir', ?, ?, ?, ?)
    `).bind(
      pesertaId, eventId, txt(row.nama, 160), txt(row.asal_instansi, 160), txt(row.jabatan, 120),
      txt(row.kontak, 40), catatan, Number(count?.total || 0) + 1, timestamp, timestamp,
    ),
    env.DB.prepare(`
      UPDATE kegiatan_panitia_pendaftaran
      SET peserta_id = ?, status = 'dikonfirmasi', updated_at = ?
      WHERE id = ? AND kegiatan_id = ?
    `).bind(pesertaId, timestamp, itemId, eventId),
  ]);

  return json({ ok: true, data: { peserta_id: pesertaId } }, 200, cors);
}

async function promotePendaftaranBatch(
  env: Env,
  eventId: string,
  rawIds: unknown,
  cors: CorsHeaders,
): Promise<Response> {
  const ids = Array.isArray(rawIds)
    ? Array.from(new Set(rawIds.map(value => txt(value, 100)).filter(Boolean)))
    : [];
  if (ids.length === 0) return error('Pilih minimal satu pendaftar', 400, cors);
  // D1 batch dieksekusi berurutan; batasi ukuran agar satu permintaan tetap ringan.
  const MAX_BATCH = 50;
  if (ids.length > MAX_BATCH) {
    return error(`Maksimal ${MAX_BATCH} pendaftar per permintaan`, 400, cors);
  }

  const placeholders = ids.map(() => '?').join(',');
  const rows = await env.DB
    .prepare(`
      SELECT id, kode, nama, asal_instansi, jabatan, kontak, email, catatan, peserta_id
      FROM kegiatan_panitia_pendaftaran
      WHERE kegiatan_id = ? AND id IN (${placeholders})
    `)
    .bind(eventId, ...ids)
    .all<Record<string, unknown>>();

  const pending = (rows.results || []).filter(row => !txt(row.peserta_id, 100));
  if (pending.length === 0) {
    return json({ ok: true, data: { created: 0 } }, 200, cors);
  }

  const count = await env.DB
    .prepare(`SELECT COUNT(*) AS total FROM kegiatan_panitia_peserta WHERE kegiatan_id = ?`)
    .bind(eventId)
    .first<{ total: number }>();

  const timestamp = nowIso();
  let urutan = Number(count?.total || 0);
  const statements: ReturnType<typeof env.DB.prepare>[] = [];

  for (const row of pending) {
    const pesertaId = genId('psrt');
    urutan += 1;
    const catatan = [
      `Pendaftaran publik ${txt(row.kode, 40)}`,
      txt(row.email, 160) ? `Email: ${txt(row.email, 160)}` : '',
      txt(row.catatan, 500),
    ].filter(Boolean).join(' · ');

    statements.push(env.DB.prepare(`
      INSERT INTO kegiatan_panitia_peserta
        (id, kegiatan_id, nama, lembaga, unit, kontak, status_konfirmasi, catatan, urutan, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'hadir', ?, ?, ?, ?)
    `).bind(
      pesertaId, eventId, txt(row.nama, 160), txt(row.asal_instansi, 160), txt(row.jabatan, 120),
      txt(row.kontak, 40), catatan, urutan, timestamp, timestamp,
    ));
    statements.push(env.DB.prepare(`
      UPDATE kegiatan_panitia_pendaftaran
      SET peserta_id = ?, status = 'dikonfirmasi', updated_at = ?
      WHERE id = ? AND kegiatan_id = ?
    `).bind(pesertaId, timestamp, txt(row.id, 100), eventId));
  }

  await env.DB.batch(statements);
  return json({ ok: true, data: { created: pending.length } }, 200, cors);
}

async function deletePendaftaran(
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: CorsHeaders,
): Promise<Response> {
  if (!itemId) return error('itemId wajib diisi', 400, cors);
  const row = await env.DB
    .prepare(`SELECT id FROM kegiatan_panitia_pendaftaran WHERE id = ? AND kegiatan_id = ?`)
    .bind(itemId, eventId)
    .first<{ id: string }>();
  if (!row) return error('Pendaftaran tidak ditemukan pada acara ini', 404, cors);

  await env.DB
    .prepare(`DELETE FROM kegiatan_panitia_pendaftaran WHERE id = ? AND kegiatan_id = ?`)
    .bind(itemId, eventId)
    .run();
  return json({ ok: true }, 200, cors);
}

// ─── Handler utama ───────────────────────────────────────────────────────────

export async function handleKegiatanPanitia(
  request: Request,
  env: Env,
  cors: CorsHeaders,
  user: DecodedToken | null,
  id: string | null,
  action: string | null,
): Promise<Response> {
  const method = request.method.toUpperCase();

  // ── Jalur publik (tanpa sesi) ─────────────────────────────────────────────
  if (id && action === 'publik' && method === 'GET') {
    return publicEventInfo(env, id, cors);
  }
  if (id && action === 'daftar-publik' && method === 'POST') {
    return createPendaftaranPublik(request, env, id, cors);
  }
  if (id && action === 'jadwal-peserta' && method === 'POST') {
    return pesertaJadwal(request, env, id, cors);
  }
  if (id && action === 'siaran' && method === 'GET') {
    return publicSiaranKegiatan(env, id, cors);
  }

  const caller = await requireCaller(env, user, cors);
  if ('response' in caller) return caller.response;
  const { role } = caller;
  const token = user as DecodedToken;

  if (!id) {
    if (method === 'GET') return listEvents(env, token, role, cors);
    if (method === 'POST') return createEvent(request, env, token, role, cors);
    return error('Method tidak didukung', 405, cors);
  }

  const eventId = id;

  if (!action) {
    if (method === 'GET') return detailEvent(env, token, role, eventId, cors);
    if (method === 'PUT') return updateEvent(request, env, token, role, eventId, cors);
    if (method === 'DELETE') return deleteEvent(env, token, role, eventId, cors);
    return error('Method tidak didukung', 405, cors);
  }

  let guard: Response | null = null;
  if (action === 'absensi') {
    guard = await requireAbsenEvent(env, token, role, eventId, cors);
  } else if ((action === 'siaran-materi' || action === 'sertifikat-ttd') && method === 'GET') {
    // Semua staf yang boleh membuka detail acara boleh melihat daftar materi
    // dan gambar TTD/stempel; perubahannya tetap butuh hak ubah acara.
    const event = await getEvent(env, eventId);
    if (!event) guard = error('Acara tidak ditemukan', 404, cors);
  } else {
    guard = await requireEditableEvent(env, token, role, eventId, cors);
  }
  if (guard) return guard;

  const url = new URL(request.url);
  const itemId = txt(url.searchParams.get('itemId'), 100) || null;

  if (action === 'tugas') {
    if (method === 'POST' || method === 'PUT') return saveTugas(request, env, eventId, method === 'PUT' ? itemId : null, cors);
    if (method === 'DELETE') {
      if (!itemId) return error('itemId wajib diisi', 400, cors);
      return deleteChild(env, eventId, 'tugas', itemId, cors);
    }
  }

  if (action === 'peserta') {
    if (method === 'POST' || method === 'PUT') return savePeserta(request, env, eventId, method === 'PUT' ? itemId : null, cors);
    if (method === 'DELETE') {
      if (!itemId) return error('itemId wajib diisi', 400, cors);
      return deleteChild(env, eventId, 'peserta', itemId, cors);
    }
  }

  if (action === 'ruang') {
    if (method === 'POST' || method === 'PUT') return saveRuang(request, env, eventId, method === 'PUT' ? itemId : null, cors);
    if (method === 'DELETE') {
      if (!itemId) return error('itemId wajib diisi', 400, cors);
      return deleteChild(env, eventId, 'ruang', itemId, cors);
    }
  }

  if (action === 'penempatan') {
    if (method === 'POST' || method === 'PUT') return savePenempatan(request, env, eventId, cors);
  }

  if (action === 'anggota') {
    if (method === 'POST' || method === 'PUT') return saveAnggota(request, env, eventId, method === 'PUT' ? itemId : null, cors);
    if (method === 'DELETE') {
      if (!itemId) return error('itemId wajib diisi', 400, cors);
      return deleteChild(env, eventId, 'anggota', itemId, cors);
    }
  }

  if (action === 'rundown') {
    const event = await getEvent(env, eventId);
    if (!event) return error('Acara tidak ditemukan', 404, cors);
    if (method === 'POST' || method === 'PUT') {
      return saveRundown(request, env, event, eventId, method === 'PUT' ? itemId : null, cors);
    }
    if (method === 'DELETE') {
      if (!itemId) return error('itemId wajib diisi', 400, cors);
      return deleteChild(env, eventId, 'rundown', itemId, cors);
    }
  }

  if (action === 'absensi') {
    if (method === 'PUT' || method === 'POST') return saveAbsensi(request, env, eventId, cors);
    if (method === 'DELETE') return deleteAbsensi(request, env, eventId, cors);
  }

  if (action === 'sertifikat') {
    if (method === 'POST' || method === 'PUT') {
      const event = await getEvent(env, eventId);
      if (!event) return error('Acara tidak ditemukan', 404, cors);
      return saveSertifikat(request, env, event, eventId, method === 'PUT' ? itemId : null, cors);
    }
    if (method === 'DELETE') {
      if (itemId) return deleteChild(env, eventId, 'sertifikat', itemId, cors);
      return deleteSertifikatMassal(request, env, eventId, cors);
    }
  }

  if (action === 'sertifikat-ttd') {
    if (method === 'GET') return bacaSertifikatTtd(env, eventId, cors);
    if (method === 'PUT') return simpanSertifikatTtd(request, env, eventId, cors, token);
  }

  if (action === 'pendaftaran') {
    if (method === 'PUT') return updatePendaftaran(request, env, eventId, itemId, cors);
    if (method === 'POST') {
      const body = await readBody(request);
      if (Array.isArray(body.item_ids)) {
        return promotePendaftaranBatch(env, eventId, body.item_ids, cors);
      }
      return promotePendaftaran(env, eventId, itemId, cors);
    }
    if (method === 'DELETE') return deletePendaftaran(env, eventId, itemId, cors);
  }

  if (action === 'siaran') {
    if (method === 'PUT') return simpanStateSiaran(request, env, eventId, token, cors);
  }

  if (action === 'siaran-materi') {
    if (method === 'GET') return daftarMateriSiaran(env, eventId, cors);
    if (method === 'POST' || method === 'PUT') {
      return simpanMateriSiaran(request, env, eventId, method === 'PUT' ? itemId : null, cors);
    }
    if (method === 'DELETE') {
      if (!itemId) return error('itemId wajib diisi', 400, cors);
      return hapusMateriSiaran(env, eventId, itemId, cors);
    }
  }

  return error('Endpoint tidak ditemukan', 404, cors);
}
