/**
 * routes/attendance.ts
 * Endpoints untuk absensi_santri, staff_attendance, piket_attendance, dan ptk_absensi
 *
 * GET    /api/attendance/santri   — riwayat presensi santri (filter: student_id, lembaga, kelas, aktivitas, date, limit, offset)
 * GET    /api/attendance/staff    — kehadiran staf/guru (filter: date, uid, limit)
 * POST   /api/attendance/staff    — upsert kehadiran staf (body: { record })
 * PATCH  /api/attendance/staff    — update sebagian (body: { id, patch })
 * DELETE /api/attendance/staff    — hapus (body/query: id)
 * GET    /api/attendance/piket    — kehadiran piket guru (filter: date, date_prefix, piket_id, uid, limit)
 * POST   /api/attendance/piket    — upsert kehadiran piket (body: { record })
 * PATCH  /api/attendance/piket    — update sebagian (body: { id, patch })
 * DELETE /api/attendance/piket    — hapus (body/query: id)
 * GET    /api/attendance/ptk      — absensi PTK per kegiatan (filter: date, start_date, end_date, kegiatan_id, uid, limit)
 * POST   /api/attendance/ptk      — upsert absensi PTK (body: { record } | { records })
 * PATCH  /api/attendance/ptk      — update sebagian (body: { id, patch })
 * DELETE /api/attendance/ptk      — hapus (body/query: id)
 *
 * CATATAN PENYALURAN: index.ts saat ini hanya meneruskan GET ke handler ini untuk
 * sub-resource staff/piket/ptk (POST hanya ada di jalur 'santri'). Karena itu
 * operasi tulis ALSO tersedia lewat POST /api/attendance/santri dengan penanda
 * `__attendance: 'staff'|'piket'|'ptk'` pada body — lihat createAbsensiSantri().
 * Penanda tersebut hanya dibaca di sini, jadi tidak mengganggu penulis absensi
 * santri yang sudah ada. Begitu rute REST /api/attendance/{sub} dibuka method
 * tulisnya, klien otomatis memakai jalur REST itu (keduanya memanggil fungsi
 * yang sama, jadi hanya ada satu sumber kebenaran: tabel D1).
 *
 * Semua respons tulis dibungkus `{ ok:true, data:{...} }` karena apiFetch()/
 * call() di sisi klien mengembalikan `json.data`.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { gerbangBacaSantri } from './students';

// Label aktivitas yang dipakai bergantian oleh penulis berbeda:
// 513 baris warisan di D1 memakai 'Masuk' untuk absensi pagi, dan 'Kembali
// Asrama' dipakai bergantian dengan 'Kembali Pondok'. Pembaca yang menanyakan
// salah satu label harus tetap melihat riwayat yang sama — NfcAbsenPage dan
// StudentAttendanceReportPage sudah mengompensasinya di sisi klien, AbsenPage
// dan laporan berbasis Worker tidak.
const AKTIVITAS_SETARA: Record<string, string[]> = {
  pagi: ['Pagi', 'Masuk'],
  masuk: ['Pagi', 'Masuk'],
  'kembali pondok': ['Kembali Pondok', 'Kembali Asrama'],
  'kembali asrama': ['Kembali Pondok', 'Kembali Asrama'],
};

function aktivitasSetara(aktivitas: string): string[] {
  const key = aktivitas.trim().toLowerCase();
  return AKTIVITAS_SETARA[key] || [aktivitas];
}

/**
 * Sama seperti resolveStudentId() di routes/pelanggaran.ts, tapi tidak pernah
 mengembalikan null: baris absensi tetap disimpan memakai `fallback` (id baris)
 supaya riwayat kehadiran tidak hilang hanya karena namanya tidak cocok.
 */
async function resolveStudentIdForAbsensi(
  env: Env,
  hints: { studentId?: unknown; namaSantri?: unknown; kelas?: unknown },
  fallback: string
): Promise<string> {
  const direct = typeof hints.studentId === 'string' ? hints.studentId.trim() : '';
  if (direct) {
    const hit = await env.DB.prepare(
      'SELECT id FROM students WHERE id = ? OR id_santri = ? OR nis = ? LIMIT 1'
    ).bind(direct, direct, direct).first<any>();
    return hit?.id || direct;
  }

  const nama = typeof hints.namaSantri === 'string' ? hints.namaSantri.trim() : '';
  if (!nama) return fallback;
  const kelas = typeof hints.kelas === 'string' ? hints.kelas.trim() : '';

  if (kelas) {
    const byNameClass = await env.DB.prepare(
      "SELECT id FROM students WHERE nama = ? AND kelas = ? ORDER BY (status = 'Aktif') DESC LIMIT 1"
    ).bind(nama, kelas).first<any>();
    if (byNameClass?.id) return byNameClass.id;
  }

  const byName = await env.DB.prepare(
    "SELECT id FROM students WHERE nama = ? ORDER BY (status = 'Aktif') DESC LIMIT 1"
  ).bind(nama).first<any>();
  return byName?.id || fallback;
}

type AksesTulisAbsensi =
  | { tier: 'staf' }
  | { tier: 'wali'; santriIds: string[] }
  | { tier: 'ditolak'; response: Response };

/**
 * Penulis absensi: staf bebas; wali hanya untuk baris anak yang tertaut
 * (dashboard wali mencatat "Kembali Pondok" dan mengganti nama anak). Tautan
 * memakai gerbang baca santri yang sama agar tidak ada definisi kedua.
 */
async function gerbangTulisAbsensi(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers
): Promise<AksesTulisAbsensi> {
  if (!user?.uid) {
    return {
      tier: 'ditolak',
      response: error('Unauthorized: tulis absensi butuh sesi login', 401, corsHeaders),
    };
  }
  return gerbangBacaSantri(env, user, corsHeaders);
}

/** Nama santri tertaut (huruf kecil) untuk baris warisan yang student_id-nya kosong. */
async function namaSantriTertaut(env: Env, santriIds: string[]): Promise<Set<string>> {
  if (!santriIds.length) return new Set();
  const placeholder = santriIds.map(() => '?').join(', ');
  const { results } = await env.DB
    .prepare(`SELECT nama FROM students WHERE id IN (${placeholder})`)
    .bind(...santriIds)
    .all<any>();
  return new Set(
    (results || []).map((r) => String(r?.nama || '').trim().toLowerCase()).filter(Boolean)
  );
}

// ── GET /api/attendance ─────────────────────────────────────────────────────
export async function handleAttendance(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null,
  subResource?: string | null
): Promise<Response> {
  const url = new URL(request.url);

  // Operasi tulis pada sub-resource staf/piket/ptk diarahkan ke handler yang sama,
  // baik saat dipanggil lewat REST (/api/attendance/staff) maupun lewat penanda
  // body dari /api/attendance/santri (lihat catatan di kepala berkas).
  const method = request.method.toUpperCase();
  if ((subResource === 'staff' || subResource === 'piket' || subResource === 'ptk')
      && method !== 'GET' && method !== 'HEAD') {
    return attendanceWrite(request, env, corsHeaders as unknown as Headers, subResource, user, url);
  }

  // 1. Santri Attendance (/api/attendance/santri)
  if (subResource === 'santri') {
    const studentId = url.searchParams.get('student_id')?.trim();
    const nama = url.searchParams.get('nama')?.trim() || url.searchParams.get('nama_santri')?.trim() || url.searchParams.get('name')?.trim();
    const lembaga = url.searchParams.get('lembaga')?.trim();
    const kelas = url.searchParams.get('kelas')?.trim();
    const aktivitas = url.searchParams.get('aktivitas')?.trim();
    const date = url.searchParams.get('date')?.trim();
    const startDate = url.searchParams.get('start_date')?.trim() || url.searchParams.get('start')?.trim();
    const endDate = url.searchParams.get('end_date')?.trim() || url.searchParams.get('end')?.trim();
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10), 5000);
    const offset = Math.max(parseInt(url.searchParams.get('offset') || '0', 10), 0);

    let query = 'SELECT * FROM absensi_santri WHERE 1=1';
    const params: any[] = [];

    if (studentId && nama) {
      query += ' AND (student_id = ? OR LOWER(nama_santri) = LOWER(?) OR LOWER(nama_santri) LIKE ?)';
      params.push(studentId, nama, `%${nama}%`);
    } else if (studentId) {
      query += ' AND student_id = ?';
      params.push(studentId);
    } else if (nama) {
      query += ' AND (LOWER(nama_santri) = LOWER(?) OR LOWER(nama_santri) LIKE ?)';
      params.push(nama, `%${nama}%`);
    }

    if (lembaga) {
      query += ' AND LOWER(lembaga) = LOWER(?)';
      params.push(lembaga);
    }
    if (kelas) {
      query += ' AND kelas = ?';
      params.push(kelas);
    }
    if (aktivitas) {
      const setara = aktivitasSetara(aktivitas);
      if (setara.length > 1) {
        query += ` AND LOWER(aktivitas) IN (${setara.map(() => '?').join(', ')})`;
        params.push(...setara.map((a) => a.toLowerCase()));
      } else {
        query += ' AND LOWER(aktivitas) = LOWER(?)';
        params.push(aktivitas);
      }
    }
    if (date) {
      query += ' AND tanggal LIKE ?';
      params.push(`${date}%`);
    }
    if (startDate) {
      query += ' AND tanggal >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND tanggal <= ?';
      params.push(endDate);
    }

    query += ' ORDER BY tanggal DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    try {
      const { results } = await env.DB.prepare(query).bind(...params).all();
      const data = (results || []).map((row: any) => ({
        id: row.id,
        studentId: row.student_id,
        namaSantri: row.nama_santri,
        kelas: row.kelas,
        lembaga: row.lembaga,
        dormitory: row.dormitory,
        aktivitas: row.aktivitas,
        subAktivitas: row.sub_aktivitas,
        guruHalaqah: row.guru_halaqah,
        status: row.status,
        jamMasuk: row.jam_masuk,
        tanggal: row.tanggal,
      }));

      return json({ ok: true, total: data.length, limit, offset, data }, 200, corsHeaders);
    } catch (err: any) {
      console.error('[handleAttendance santri] error:', err);
      return error(`Gagal mengambil data presensi santri: ${err.message}`, 500, corsHeaders);
    }
  }

  // 2. Staff Attendance (/api/attendance/staff)
  // Rumah D1 dari RTDB `staffAttendance/{tanggal}/{uid}`. Kolom utama dipakai untuk
  // filter/laporan, sisa field (institution, locationName, jenisAbsen, activities,
  // dst.) tetap utuh di raw_json.
  if (subResource === 'staff') {
    const date = url.searchParams.get('date')?.trim();
    const uid = url.searchParams.get('uid')?.trim();
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '5000', 10), 5000);

    let query = 'SELECT * FROM staff_attendance WHERE 1=1';
    const params: any[] = [];

    if (date) {
      query += ' AND date = ?';
      params.push(date);
    }
    if (uid) {
      query += ' AND uid = ?';
      params.push(uid);
    }

    query += ' ORDER BY date DESC, user_name ASC LIMIT ?';
    params.push(limit);

    try {
      const { results } = await env.DB.prepare(query).bind(...params).all();
      const data = (results || []).map((row: any) => ({ ...parseRaw(row.raw_json), ...mapStaffRow(row) }));

      return json({ ok: true, total: data.length, data }, 200, corsHeaders);
    } catch (err: any) {
      console.error('[handleAttendance staff] error:', err);
      return error(`Gagal mengambil kehadiran staf: ${err.message}`, 500, corsHeaders);
    }
  }

  // 3. Piket Attendance (/api/attendance/piket)
  // Rumah D1 dari RTDB `piketAttendance/{tanggal}/{uid}_{jadwalId}` (harian) dan
  // `piketAttendance/weekend/{tanggal}/{uid}_{sesi}` (akhir pekan, dikirim sebagai
  // date = 'weekend/2026-10-11' agar satu tabel tetap dipakai). Baris warisan hasil
  // impor (date = 'weekend', piket_id = tanggal, raw_json = peta seluruh kunci)
  // tetap ikut terbaca supaya riwayat lama tidak hilang dari tampilan.
  if (subResource === 'piket') {

    const date = url.searchParams.get('date')?.trim();
    const datePrefix = url.searchParams.get('date_prefix')?.trim();
    const piketId = url.searchParams.get('piket_id')?.trim();
    const uid = url.searchParams.get('uid')?.trim();
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '5000', 10), 5000);

    let query = 'SELECT * FROM piket_attendance WHERE 1=1';
    const params: any[] = [];

    if (date) {
      query += ' AND date = ?';
      params.push(date);
    }
    if (datePrefix) {
      query += ' AND date LIKE ?';
      params.push(`${datePrefix}%`);
    }
    if (piketId) {
      query += ' AND piket_id = ?';
      params.push(piketId);
    }
    if (uid) {
      query += ' AND (piket_id LIKE ? OR raw_json LIKE ?)';
      params.push(`${uid}%`, `%"${uid}"%`);
    }

    query += ' ORDER BY date DESC, timestamp DESC LIMIT ?';
    params.push(limit);

    try {
      const { results } = await env.DB.prepare(query).bind(...params).all();
      const data = (results || []).map((row: any) => ({ ...parseRaw(row.raw_json), ...mapPiketRow(row) }));

      return json({ ok: true, total: data.length, data }, 200, corsHeaders);
    } catch (err: any) {
      console.error('[handleAttendance piket] error:', err);
      return error(`Gagal mengambil kehadiran piket: ${err.message}`, 500, corsHeaders);
    }
  }

  // 4. Absensi PTK per kegiatan (/api/attendance/ptk)
  // Pengganti koleksi Firestore `absensi` (absenPtkService). Tabel: ptk_absensi
  // (migrasi 043); field di luar kolom disimpan utuh di raw_json.
  if (subResource === 'ptk') {

    const date = url.searchParams.get('date')?.trim();
    const startDate = url.searchParams.get('start_date')?.trim() || url.searchParams.get('start')?.trim();
    const endDate = url.searchParams.get('end_date')?.trim() || url.searchParams.get('end')?.trim();
    const kegiatanId = url.searchParams.get('kegiatan_id')?.trim();
    const uid = url.searchParams.get('uid')?.trim();
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '5000', 10), 5000);

    let query = 'SELECT * FROM ptk_absensi WHERE 1=1';
    const params: any[] = [];

    if (date) {
      query += ' AND tanggal = ?';
      params.push(date);
    }
    if (startDate) {
      query += ' AND tanggal >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND tanggal <= ?';
      params.push(endDate);
    }
    if (kegiatanId) {
      query += ' AND kegiatan_id = ?';
      params.push(kegiatanId);
    }
    if (uid) {
      query += ' AND uid = ?';
      params.push(uid);
    }

    query += ' ORDER BY tanggal DESC, created_at ASC LIMIT ?';
    params.push(limit);

    try {
      const { results } = await env.DB.prepare(query).bind(...params).all();
      const data = (results || []).map((row: any) => ({ ...parseRaw(row.raw_json), ...mapPtkRow(row) }));

      return json({ ok: true, total: data.length, data }, 200, corsHeaders as unknown as Headers);
    } catch (err: any) {
      console.error('[handleAttendance ptk] error:', err);
      return error(`Gagal mengambil absensi PTK: ${err.message}`, 500, corsHeaders as unknown as Headers);
    }
  }

  return error("Sub-resource tidak valid. Gunakan 'santri', 'staff', 'piket', atau 'ptk'", 400, corsHeaders);
}

// ── Pembacaan baris → objek untuk klien ─────────────────────────────────────
function parseRaw(raw: any): Record<string, any> {
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function mapStaffRow(row: any): Record<string, any> {
  return {
    id: row.id,
    uid: row.uid,
    userName: row.user_name,
    userRole: row.user_role,
    userPosition: row.user_position,
    date: row.date,
    checkIn: row.check_in,
    checkOut: row.check_out,
  };
}

function mapPiketRow(row: any): Record<string, any> {
  return {
    id: row.id,
    date: row.date,
    piketId: row.piket_id,
    waktuCheckIn: row.waktu_check_in,
    timestamp: row.timestamp,
  };
}

function mapPtkRow(row: any): Record<string, any> {
  return {
    id: row.id,
    kegiatanId: row.kegiatan_id,
    tanggal: row.tanggal,
    uid: row.uid,
    nama: row.nama,
    status: row.status,
    keterangan: row.keterangan,
    waktu: row.waktu,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const str = (v: any): string | null => (v === undefined || v === null || v === '' ? null : String(v));

/** id kanonik baris kehadiran staf: {tanggal}_{uid} (sama dengan pola impor lama). */
function staffRowId(rec: any): string {
  if (rec?.id) return String(rec.id);
  return `${str(rec?.date) || ''}_${str(rec?.uid) || ''}`;
}

/** id kanonik baris kehadiran piket: {tanggal}_{piketId}. */
function piketRowId(rec: any): string {
  if (rec?.id) return String(rec.id);
  const date = str(rec?.date) || '';
  const piketId = str(rec?.piketId ?? rec?.piket_id ?? rec?.key) || '';
  return `${date}_${piketId}`;
}

/** id absensi PTK: {tanggal}_{kegiatan}_{uid} — stabil supaya tulisannya idempoten. */
function ptkRowId(rec: any): string {
  if (rec?.id) return String(rec.id);
  const tanggal = ptkDatePart(rec?.tanggal) || '';
  return `${tanggal}_${str(rec?.kegiatanId ?? rec?.kegiatan_id) || ''}_${str(rec?.userId ?? rec?.uid) || ''}`;
}

// ── Operasi tulis bersama (staff / piket / ptk) ──────────────────────────────
/**
 * Satu pintu untuk POST (upsert), PATCH (update sebagian) dan DELETE.
 * Body REST: {record} | {records} | {id, patch} | {id}.
 */
async function attendanceWrite(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  sub: 'staff' | 'piket' | 'ptk',
  user: DecodedToken | null,
  url: URL,
  preBody?: any
): Promise<Response> {
  const akses = await gerbangTulisAbsensi(env, user, corsHeaders);
  if (akses.tier !== 'staf') {
    return akses.tier === 'ditolak'
      ? akses.response
      : error('Unauthorized: absensi staf, piket, dan PTK hanya dapat ditulis oleh akun staf', 403, corsHeaders);
  }

  const method = request.method.toUpperCase();
  const fromQuery = url.searchParams.get('id')?.trim() || '';

  let body: any = preBody;
  if (body === undefined) {
    if (method === 'DELETE') {
      body = await request.json().catch(() => ({}));
    } else {
      try {
        body = await request.json();
      } catch {
        return error('Body JSON wajib diisi', 400, corsHeaders);
      }
    }
  }

  const id = String(body.id || fromQuery || '').trim();

  // `__op` dipakai oleh penyalur POST /api/attendance/santri agar update/hapus
  // tetap mendarat di handler yang sama dengan rute REST-nya. Penanda penyalur
  // dibuang agar tidak ikut tersimpan di raw_json.
  const op = String(body.__op || '').toLowerCase();
  const effectiveMethod = op === 'patch' ? 'PATCH' : op === 'delete' ? 'DELETE' : method;
  const { __attendance: _penandaSub, __op: _penandaOp, ...bersih } = body || {};
  body = bersih;
  const record = body.record || body.data || (Array.isArray(body.records) ? null : body) || {};

  try {
    if (effectiveMethod === 'DELETE') {
      if (!id) return error('Parameter "id" wajib diisi untuk menghapus', 400, corsHeaders);
      const table = sub === 'staff' ? 'staff_attendance' : sub === 'piket' ? 'piket_attendance' : 'ptk_absensi';
      await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
      return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
    }

    if (effectiveMethod === 'PATCH') {
      const patch = body.patch || body;
      if (sub === 'staff') return await patchStaff(env, corsHeaders, id, patch);
      if (sub === 'piket') return await patchPiket(env, corsHeaders, id, patch);
      return await patchPtk(env, corsHeaders, id, patch);
    }

    // POST / PUT — upsert satu atau banyak baris
    if (sub === 'ptk' && Array.isArray(body.records)) {
      const ids: string[] = [];
      for (const r of body.records) ids.push(await upsertPtk(env, r || {}));
      return json({ ok: true, data: { ids, upserted: ids.length } }, 201, corsHeaders);
    }
    if (Array.isArray(body.records)) {
      const ids: string[] = [];
      for (const r of body.records) {
        ids.push(sub === 'staff' ? await upsertStaff(env, r || {}) : await upsertPiket(env, r || {}));
      }
      return json({ ok: true, data: { ids, upserted: ids.length } }, 201, corsHeaders);
    }
    if (!record || typeof record !== 'object') return error('Kirim "record" atau "records"', 400, corsHeaders);

    if (sub === 'staff') {
      const saved = await upsertStaff(env, record);
      return json({ ok: true, data: { id: saved, upserted: true } }, 201, corsHeaders);
    }
    if (sub === 'piket') {
      const saved = await upsertPiket(env, record);
      return json({ ok: true, data: { id: saved, upserted: true } }, 201, corsHeaders);
    }
    const saved = await upsertPtk(env, record);
    return json({ ok: true, data: { id: saved, upserted: true } }, 201, corsHeaders);
  } catch (err: any) {
    console.error(`[attendanceWrite ${sub}] error:`, err);
    return error(`Gagal menyimpan data kehadiran (${sub}): ${err.message}`, 500, corsHeaders);
  }
}

// ── staff_attendance ─────────────────────────────────────────────────────────
async function upsertStaff(env: Env, rec: any): Promise<string> {
  const id = staffRowId(rec);
  const date = str(rec.date) || id.split('_')[0] || null;
  const uid = str(rec.uid) || id.split('_').slice(1).join('_') || '';
  const userName = str(rec.userName ?? rec.nama ?? rec.user_name) || uid || 'Staf';
  const nowIso = new Date().toISOString();

  const lama: any = await env.DB.prepare('SELECT raw_json FROM staff_attendance WHERE id = ?').bind(id).first();
  const rawLama = parseRaw(lama?.raw_json);

  await env.DB.prepare(`
    INSERT INTO staff_attendance (id, uid, user_name, user_role, user_position, date, check_in, check_out, raw_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      uid           = COALESCE(excluded.uid, staff_attendance.uid),
      user_name     = COALESCE(excluded.user_name, staff_attendance.user_name),
      user_role     = COALESCE(excluded.user_role, staff_attendance.user_role),
      user_position = COALESCE(excluded.user_position, staff_attendance.user_position),
      date          = COALESCE(excluded.date, staff_attendance.date),
      check_in      = COALESCE(excluded.check_in, staff_attendance.check_in),
      check_out     = COALESCE(excluded.check_out, staff_attendance.check_out),
      raw_json      = excluded.raw_json
  `).bind(
    id, uid, userName, str(rec.userRole), str(rec.userPosition), date,
    str(rec.checkIn), str(rec.checkOut),
    JSON.stringify({ ...rawLama, ...rec, id, uid, userName, date, savedAt: nowIso })
  ).run();

  return id;
}

async function patchStaff(env: Env, corsHeaders: Headers, id: string, patch: any): Promise<Response> {
  if (!id) return error('Parameter "id" wajib diisi', 400, corsHeaders);
  const lama: any = await env.DB
    .prepare('SELECT id, uid, user_name, user_role, user_position, date, check_in, check_out, raw_json FROM staff_attendance WHERE id = ?')
    .bind(id).first();
  if (!lama) return error('Kehadiran staf tidak ditemukan', 404, corsHeaders);

  // record lama + patch (patch menang), lalu kolom utama disalin ulang agar
  // tetap sinkron dengan isi raw_json.
  const merged = { ...parseRaw(lama.raw_json), ...(patch || {}), savedAt: new Date().toISOString() };
  const uid = str(merged.uid) ?? lama.uid;
  const userName = str(merged.userName ?? merged.nama) ?? lama.user_name;
  const date = str(merged.date) ?? lama.date;

  await env.DB.prepare(`
    UPDATE staff_attendance
    SET uid = ?, user_name = ?, user_role = ?, user_position = ?, date = ?, check_in = ?, check_out = ?, raw_json = ?
    WHERE id = ?
  `).bind(
    uid, userName, str(merged.userRole) ?? lama.user_role, str(merged.userPosition) ?? lama.user_position,
    date, str(merged.checkIn) ?? lama.check_in, str(merged.checkOut) ?? lama.check_out,
    JSON.stringify(merged), id
  ).run();

  return json({ ok: true, data: { id, updated: true, record: merged } }, 200, corsHeaders);
}

// ── piket_attendance ─────────────────────────────────────────────────────────
async function upsertPiket(env: Env, rec: any): Promise<string> {
  const id = piketRowId(rec);
  const date = str(rec.date) || id.split('/')[0] || id.split('_')[0] || null;
  const piketId = str(rec.piketId ?? rec.piket_id ?? rec.key) || id.replace(`${date}_`, '') || '';
  const waktuCheckIn = str(rec.waktuCheckIn ?? rec.in);
  const timestampNum = rec.timestamp === undefined || rec.timestamp === null
    ? null
    : Number(rec.timestamp) || Date.now();

  const lama: any = await env.DB.prepare('SELECT raw_json FROM piket_attendance WHERE id = ?').bind(id).first();
  const rawLama = parseRaw(lama?.raw_json);

  await env.DB.prepare(`
    INSERT INTO piket_attendance (id, date, piket_id, waktu_check_in, timestamp, raw_json)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      date           = COALESCE(excluded.date, piket_attendance.date),
      piket_id       = COALESCE(excluded.piket_id, piket_attendance.piket_id),
      waktu_check_in = COALESCE(excluded.waktu_check_in, piket_attendance.waktu_check_in),
      timestamp      = COALESCE(excluded.timestamp, piket_attendance.timestamp),
      raw_json       = excluded.raw_json
  `).bind(
    id, date, piketId, waktuCheckIn, timestampNum,
    JSON.stringify({ ...rawLama, ...rec, id, date, piketId, savedAt: new Date().toISOString() })
  ).run();

  return id;
}

async function patchPiket(env: Env, corsHeaders: Headers, id: string, patch: any): Promise<Response> {
  if (!id) return error('Parameter "id" wajib diisi', 400, corsHeaders);
  const lama: any = await env.DB
    .prepare('SELECT id, date, piket_id, waktu_check_in, timestamp, raw_json FROM piket_attendance WHERE id = ?')
    .bind(id).first();
  if (!lama) {
    // Update pada node yang belum ada = buat barisnya (perilaku RTDB update()).
    const [date, ...rest] = String(id).split('_');
    return json({
      ok: true,
      data: { id: await upsertPiket(env, { id, date, piketId: rest.join('_'), ...(patch || {}) }), updated: true },
    }, 200, corsHeaders);
  }

  const merged = { ...parseRaw(lama.raw_json), ...(patch || {}), savedAt: new Date().toISOString() };
  await env.DB.prepare(`
    UPDATE piket_attendance
    SET date = ?, piket_id = ?, waktu_check_in = ?, timestamp = ?, raw_json = ?
    WHERE id = ?
  `).bind(
    str(merged.date) ?? lama.date,
    str(merged.piketId ?? merged.piket_id ?? merged.key) ?? lama.piket_id,
    str(merged.waktuCheckIn ?? merged.in) ?? lama.waktu_check_in,
    merged.timestamp === undefined ? lama.timestamp : (Number(merged.timestamp) || lama.timestamp),
    JSON.stringify(merged), id
  ).run();

  return json({ ok: true, data: { id, updated: true, record: merged } }, 200, corsHeaders);
}

// ── ptk_absensi (pengganti koleksi Firestore `absensi`) ──────────────────────
async function upsertPtk(env: Env, rec: any): Promise<string> {
  const id = ptkRowId(rec);
  const tanggal = str(typeof rec.tanggal === 'string' ? rec.tanggal.slice(0, 10) : ptkDatePart(rec.tanggal)) || ptkDatePart(new Date());
  const kegiatanId = str(rec.kegiatanId ?? rec.kegiatan_id);
  const uid = str(rec.userId ?? rec.uid);
  const nowIso = new Date().toISOString();

  const lama: any = await env.DB.prepare('SELECT raw_json, created_at FROM ptk_absensi WHERE id = ?').bind(id).first();
  const rawLama = parseRaw(lama?.raw_json);

  await env.DB.prepare(`
    INSERT INTO ptk_absensi (id, kegiatan_id, tanggal, uid, nama, status, keterangan, waktu, raw_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      kegiatan_id = COALESCE(excluded.kegiatan_id, ptk_absensi.kegiatan_id),
      tanggal     = COALESCE(excluded.tanggal, ptk_absensi.tanggal),
      uid         = COALESCE(excluded.uid, ptk_absensi.uid),
      nama        = COALESCE(excluded.nama, ptk_absensi.nama),
      status      = COALESCE(excluded.status, ptk_absensi.status),
      keterangan  = COALESCE(excluded.keterangan, ptk_absensi.keterangan),
      waktu       = COALESCE(excluded.waktu, ptk_absensi.waktu),
      raw_json    = excluded.raw_json,
      updated_at  = excluded.updated_at
  `).bind(
    id, kegiatanId, tanggal, uid,
    str(rec.namaGuru ?? rec.nama), str(rec.status), str(rec.keterangan),
    str(rec.waktu ?? rec.jamMasuk),
    JSON.stringify({ ...rawLama, ...rec, id, tanggal, savedAt: nowIso }),
    lama?.created_at || nowIso, nowIso
  ).run();

  return id;
}

/** Tanggal dari berbagai bentuk input klien (Date, ISO, '{_seconds,...}'). */
function ptkDatePart(value: any): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object' && value._seconds) return new Date(Number(value._seconds) * 1000).toISOString().slice(0, 10);
  try { return new Date(value).toISOString().slice(0, 10); } catch { return null; }
}

async function patchPtk(env: Env, corsHeaders: Headers, id: string, patch: any): Promise<Response> {
  if (!id) return error('Parameter "id" wajib diisi', 400, corsHeaders);
  const lama: any = await env.DB
    .prepare('SELECT id, kegiatan_id, tanggal, uid, nama, status, keterangan, waktu, raw_json, created_at FROM ptk_absensi WHERE id = ?')
    .bind(id).first();
  if (!lama) return error('Absensi PTK tidak ditemukan', 404, corsHeaders);

  const merged = { ...parseRaw(lama.raw_json), ...(patch || {}), savedAt: new Date().toISOString() };
  await env.DB.prepare(`
    UPDATE ptk_absensi
    SET kegiatan_id = ?, tanggal = ?, uid = ?, nama = ?, status = ?, keterangan = ?, waktu = ?, raw_json = ?, updated_at = ?
    WHERE id = ?
  `).bind(
    str(merged.kegiatanId ?? merged.kegiatan_id) ?? lama.kegiatan_id,
    str(typeof merged.tanggal === 'string' ? merged.tanggal.slice(0, 10) : ptkDatePart(merged.tanggal)) ?? lama.tanggal,
    str(merged.userId ?? merged.uid) ?? lama.uid,
    str(merged.namaGuru ?? merged.nama) ?? lama.nama,
    str(merged.status) ?? lama.status,
    str(merged.keterangan) ?? lama.keterangan,
    str(merged.waktu ?? merged.jamMasuk) ?? lama.waktu,
    JSON.stringify(merged), new Date().toISOString(), id
  ).run();

  return json({ ok: true, data: { id, updated: true, record: merged } }, 200, corsHeaders);
}

// ── POST /api/attendance/santri — Catat absensi santri baru ─────────────────
export async function createAbsensiSantri(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  try {
    const body: any = await request.json();

    // Penyalur tulis staf/piket/ptk: index.ts baru meneruskan POST untuk jalur
    // 'santri', jadi klien menandai body dengan `__attendance` + `__op` dan
    // permintaan diarahkan ke handler yang sama seperti rute REST-nya.
    const sub = body?.__attendance;
    if (sub === 'staff' || sub === 'piket' || sub === 'ptk') {
      return attendanceWrite(request, env, corsHeaders, sub, user, new URL(request.url), body);
    }

    const akses = await gerbangTulisAbsensi(env, user, corsHeaders);
    if (akses.tier === 'ditolak') return akses.response;

    if (!body.namaSantri || !body.aktivitas || !body.status) {
      return error('namaSantri, aktivitas, dan status wajib diisi', 400, corsHeaders);
    }

    // ID format sama dengan Firestore: {yyyy-MM-dd}_{aktivitas}_{namaSantri}
    const tanggalStr = body.tanggal
      ? (typeof body.tanggal === 'string' ? body.tanggal.substring(0, 10) : new Date(body.tanggal).toISOString().substring(0, 10))
      : new Date().toISOString().substring(0, 10);
    const id = body.id || `${tanggalStr}_${body.aktivitas}_${body.namaSantri}`;
    const tanggalFull = body.tanggal
      ? (typeof body.tanggal === 'string' ? body.tanggal : new Date(body.tanggal).toISOString())
      : new Date().toISOString();

    // Baris lama dibaca dulu: pemanggil yang mengirim sebagian field (mis. hanya
    // status saat guru mengubah 'Hadir' -> 'Sakit') tidak boleh menghapus kelas,
    // lembaga, asrama, guru halaqah, student_id, maupun jejak asulis (method/siswaId)
    // yang sudah tersimpan di baris yang sama.
    const sebelumnya: any = await env.DB.prepare(
      'SELECT student_id, kelas, lembaga, dormitory, guru_halaqah, raw_json FROM absensi_santri WHERE id = ?'
    ).bind(id).first();

    let rawLama: any = {};
    try { rawLama = sebelumnya?.raw_json ? JSON.parse(sebelumnya.raw_json) : {}; } catch { rawLama = {}; }

    // student_id: pakai yang dikirim; bila kosong, cari santri di `students`
    // lewat nama(+kelas) seperti resolveStudentId() di routes/pelanggaran.ts.
    // Fallback terakhir student_id baris lama, lalu id baris agar perilaku lama
    // tidak berubah untuk pemanggil yang memang tidak punya referensi santri.
    const studentId = await resolveStudentIdForAbsensi(env, {
      studentId: body.studentId || body.student_id || body.id_santri,
      namaSantri: body.namaSantri,
      kelas: body.kelas,
    }, sebelumnya?.student_id || id);

    // Wali hanya boleh menulis baris anaknya sendiri. `id` dikirim klien, jadi
    // baris lama yang sudah milik santri lain juga tidak boleh ditimpa.
    if (akses.tier === 'wali') {
      const pemilikLama = String(sebelumnya?.student_id || '');
      const milikSendiri = akses.santriIds.includes(studentId)
        && (!pemilikLama || akses.santriIds.includes(pemilikLama));
      if (!milikSendiri) {
        return error('Unauthorized: absensi hanya untuk santri yang tertaut dengan akun ini', 403, corsHeaders);
      }
    }

    await env.DB.prepare(`
      INSERT INTO absensi_santri (
        id, student_id, nama_santri, kelas, lembaga, dormitory,
        aktivitas, sub_aktivitas, guru_halaqah, status, jam_masuk, tanggal, raw_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status     = excluded.status,
        jam_masuk  = COALESCE(excluded.jam_masuk, absensi_santri.jam_masuk),
        raw_json   = excluded.raw_json
    `).bind(
      id,
      studentId,
      body.namaSantri,
      body.kelas || sebelumnya?.kelas || null,
      body.lembaga || body.tingkat || sebelumnya?.lembaga || null,
      body.dormitory || sebelumnya?.dormitory || null,
      body.aktivitas,
      body.subAktivitas || null,
      body.guruHalaqah || body.guru_halaqah || sebelumnya?.guru_halaqah || null,
      body.status,
      body.jamMasuk || body.jam_masuk || null,
      tanggalFull,
      JSON.stringify({ ...rawLama, ...body })
    ).run();

    // `data` wajib: apiFetch() di frontend mengembalikan body.data, jadi respons
    // datar ({ok,id}) membuat pemanggil menerima undefined lalu TypeError.
    return json({
      ok: true,
      data: { id, created: true, message: 'Absensi berhasil disimpan' },
      id,
      message: 'Absensi berhasil disimpan',
    }, 201, corsHeaders);
  } catch (err: any) {
    console.error('[createAbsensiSantri] error:', err);
    return error(`Gagal menyimpan absensi: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/attendance/santri/:id — Update record absensi ─────────────────
export async function updateAbsensiSantri(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const akses = await gerbangTulisAbsensi(env, user, corsHeaders);
    if (akses.tier === 'ditolak') return akses.response;

    const existing: any = await env.DB.prepare(
      'SELECT id, nama_santri, student_id, raw_json FROM absensi_santri WHERE id = ?'
    ).bind(id).first();
    if (!existing) return error('Record absensi tidak ditemukan', 404, corsHeaders);

    const body: any = await request.json();

    // Wali hanya boleh mengganti nama pada baris anaknya (alur OrtuProfilePage);
    // status, jam, kelas, dan student_id tetap wewenang staf.
    if (akses.tier === 'wali') {
      const pemilik = String(existing.student_id || '');
      let milikSendiri = pemilik ? akses.santriIds.includes(pemilik) : false;
      if (!milikSendiri) {
        const namaTertaut = await namaSantriTertaut(env, akses.santriIds);
        milikSendiri = namaTertaut.has(String(existing.nama_santri || '').trim().toLowerCase());
      }
      if (!milikSendiri) {
        return error('Unauthorized: absensi ini bukan milik santri yang tertaut dengan akun Anda', 403, corsHeaders);
      }
      const fieldBukanNama = Object.keys(body || {}).filter(
        (f) => f !== 'namaSantri' && f !== 'nama_santri'
      );
      if (fieldBukanNama.length > 0) {
        return error('Unauthorized: wali hanya dapat memperbarui nama pada riwayat absensi', 403, corsHeaders);
      }
    }

    const setClauses: string[] = [];
    const params: any[] = [];

    if (body.status !== undefined)    { setClauses.push('status = ?');    params.push(body.status); }
    const jamMasukAda = body.jamMasuk !== undefined || body.jam_masuk !== undefined;
    if (jamMasukAda) { setClauses.push('jam_masuk = ?'); params.push(body.jamMasuk ?? body.jam_masuk ?? null); }
    if (body.kelas !== undefined)     { setClauses.push('kelas = ?');     params.push(body.kelas); }
    if (body.lembaga !== undefined)   { setClauses.push('lembaga = ?');   params.push(body.lembaga); }
    if (body.guruHalaqah !== undefined){ setClauses.push('guru_halaqah = ?'); params.push(body.guruHalaqah); }
    if (body.dormitory !== undefined) { setClauses.push('dormitory = ?'); params.push(body.dormitory); }
    if (body.subAktivitas !== undefined) { setClauses.push('sub_aktivitas = ?'); params.push(body.subAktivitas ?? null); }
    // Wali mengganti nama anak di OrtuProfilePage -> riwayat absensi ikut berubah nama.
    if (body.namaSantri !== undefined && String(body.namaSantri).trim() !== '') {
      setClauses.push('nama_santri = ?');
      params.push(String(body.namaSantri).trim());
    }
    if (body.studentId !== undefined || body.student_id !== undefined) {
      const sid = body.studentId ?? body.student_id;
      if (String(sid ?? '').trim() !== '') { setClauses.push('student_id = ?'); params.push(String(sid).trim()); }
    }

    if (setClauses.length === 0) return error('Tidak ada field yang diupdate', 400, corsHeaders);

    // raw_json di-MERGE (bukan ditimpa) supaya payload asli hasil POST — method,
    // siswaId, keterangan — tidak hilang saat hanya satu field diubah.
    let rawOld: any = {};
    try { rawOld = existing.raw_json ? JSON.parse(existing.raw_json) : {}; } catch { rawOld = {}; }
    const merged = {
      ...rawOld,
      ...body,
      namaSantri: body.namaSantri !== undefined && String(body.namaSantri).trim() !== ''
        ? String(body.namaSantri).trim() : rawOld.namaSantri || existing.nama_santri,
    };
    setClauses.push('raw_json = ?');
    params.push(JSON.stringify(merged));
    params.push(id);

    await env.DB.prepare(`UPDATE absensi_santri SET ${setClauses.join(', ')} WHERE id = ?`)
      .bind(...params).run();

    return json({
      ok: true,
      data: { id, updated: true, message: 'Absensi berhasil diperbarui' },
      id,
      message: 'Absensi berhasil diperbarui',
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateAbsensiSantri] error:', err);
    return error(`Gagal memperbarui absensi: ${err.message}`, 500, corsHeaders);
  }
}

// ── DELETE /api/attendance/santri/:id — Hapus record absensi ─────────────────
export async function deleteAbsensiSantri(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const akses = await gerbangTulisAbsensi(env, user, corsHeaders);
    if (akses.tier !== 'staf') {
      return akses.tier === 'ditolak'
        ? akses.response
        : error('Unauthorized: menghapus absensi santri khusus akun staf', 403, corsHeaders);
    }

    const existing: any = await env.DB.prepare(
      'SELECT id, nama_santri, aktivitas, tanggal FROM absensi_santri WHERE id = ?'
    ).bind(id).first();
    if (!existing) return error('Record absensi tidak ditemukan', 404, corsHeaders);

    await env.DB.prepare('DELETE FROM absensi_santri WHERE id = ?').bind(id).run();

    return json({
      ok: true,
      data: { id, deleted: true, namaSantri: existing.nama_santri, aktivitas: existing.aktivitas },
      id,
      deleted: true,
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteAbsensiSantri] error:', err);
    return error(`Gagal menghapus absensi: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/attendance/santri/bulk — Upsert banyak record sekaligus ────────
export async function bulkUpsertAbsensiSantri(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  try {
    const akses = await gerbangTulisAbsensi(env, user, corsHeaders);
    if (akses.tier !== 'staf') {
      return akses.tier === 'ditolak'
        ? akses.response
        : error('Unauthorized: absensi massal santri khusus akun staf', 403, corsHeaders);
    }

    const body: any = await request.json();
    const records: any[] = body.records || body.data || [];
    if (!Array.isArray(records) || records.length === 0) {
      return error('Kirim array "records" dengan minimal 1 item', 400, corsHeaders);
    }
    if (records.length > 1000) return error('Maksimal 1000 record per request', 400, corsHeaders);

    const statements = records.map(r => {
      const tanggalStr = r.tanggal
        ? (typeof r.tanggal === 'string' ? r.tanggal.substring(0, 10) : new Date(r.tanggal).toISOString().substring(0, 10))
        : new Date().toISOString().substring(0, 10);
      const id = r.id || `${tanggalStr}_${r.aktivitas}_${r.namaSantri}`;
      const tanggalFull = r.tanggal
        ? (typeof r.tanggal === 'string' ? r.tanggal : new Date(r.tanggal).toISOString())
        : new Date().toISOString();

      return env.DB.prepare(`
        INSERT INTO absensi_santri (
          id, student_id, nama_santri, kelas, lembaga, dormitory,
          aktivitas, sub_aktivitas, guru_halaqah, status, jam_masuk, tanggal, raw_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          status    = excluded.status,
          jam_masuk = COALESCE(excluded.jam_masuk, absensi_santri.jam_masuk),
          raw_json  = excluded.raw_json
      `).bind(
        id,
        r.studentId || r.student_id || r.id_santri || id,
        r.namaSantri,
        r.kelas || null,
        r.lembaga || r.tingkat || null,
        r.dormitory || null,
        r.aktivitas,
        r.subAktivitas || null,
        r.guruHalaqah || null,
        r.status,
        r.jamMasuk || null,
        tanggalFull,
        JSON.stringify(r)
      );
    });

    let upserted = 0;
    const errors: string[] = [];
    for (let i = 0; i < statements.length; i += 100) {
      try {
        const results = await env.DB.batch(statements.slice(i, i + 100));
        results.forEach(r => { if (r.success) upserted++; });
      } catch (batchErr: any) {
        errors.push(batchErr.message);
      }
    }

    return json({
      ok: true,
      data: { upserted, errors, total: records.length },
      upserted,
      errors,
      total: records.length,
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[bulkUpsertAbsensiSantri] error:', err);
    return error(`Gagal bulk upsert absensi: ${err.message}`, 500, corsHeaders);
  }
}
