/**
 * routes/sesi-ujian.ts
 * CRUD endpoints untuk data hasil ujian hafalan
 *
 * GET    /api/sesi-ujian              — list (filter: santri_id, status, deleted, limit, offset)
 * GET    /api/sesi-ujian/:id          — detail satu sesi
 * POST   /api/sesi-ujian              — buat sesi baru (generate ujian)
 * PATCH  /api/sesi-ujian/:id          — update partial (santri_id, santri_name, progress, selesai, marhalah)
 * DELETE /api/sesi-ujian/:id          — soft delete
 * POST   /api/sesi-ujian/:id/restore  — restore dari arsip
 */

import { Env, SesiUjian } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

// ─── Helper: row dari D1 → SesiUjian object ─────────────────────────────────

function rowToSesi(row: Record<string, unknown>): SesiUjian {
  return {
    id: row.id as string,
    santri_id: row.santri_id as string | null,
    santri_name: row.santri_name as string,
    kelas: row.kelas as string | null,
    tingkat: row.tingkat as string | null,
    juz: row.juz as number,
    tipe_ujian: row.tipe_ujian as string | null,
    marhalah: row.marhalah as string | null,
    paket: row.paket as number,
    generated_at: row.generated_at as string,
    locked_at: row.locked_at as string,
    selesai_at: row.selesai_at as string | null,
    durasi_detik: row.durasi_detik as number | null,
    status: row.status as SesiUjian['status'],
    total_skor: row.total_skor as number | null,
    nilai_hafalan: row.nilai_hafalan as number | null,
    nilai_tajwid: row.nilai_tajwid as number | null,
    rata_rata: row.rata_rata as number | null,
    keterangan: row.keterangan as SesiUjian['keterangan'],
    examiner_name: row.examiner_name as string | null,
    penguji: row.penguji as string | null,
    soal: safeJsonParse(row.soal_json as string, []),
    tajwid: safeJsonParse(row.tajwid_json as string, null),
    audit_log: safeJsonParse(row.audit_log_json as string, null),
    surah_names: safeJsonParse(row.surah_names_json as string, null),
    materi_display: row.materi_display as string | null,
    catatan: row.catatan as string | null,
    deleted: Boolean(row.deleted),
    deleted_at: row.deleted_at as string | null,
    deleted_by: row.deleted_by as string | null,
    restored_at: row.restored_at as string | null,
    restored_by: row.restored_by as string | null,
    progress_errors: safeJsonParse(row.progress_errors_json as string, null),
    progress_question_index: row.progress_question_index as number | null,
    progress_timer: row.progress_timer as number | null,
    progress_saved_at: row.progress_saved_at as string | null,
  };
}

function safeJsonParse<T>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try { return JSON.parse(str); } catch { return fallback; }
}

function nowISO(): string {
  return new Date().toISOString();
}

// ─── GET /api/sesi-ujian ─────────────────────────────────────────────────────

export async function listSesi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const santriId = url.searchParams.get('santri_id');
    const status   = url.searchParams.get('status');
    const deleted  = url.searchParams.get('deleted');  // '0' | '1' | null (default: '0')
    const includeDeleted = url.searchParams.get('include_deleted') === '1' || url.searchParams.get('all') === '1';
    const limit    = Math.min(parseInt(url.searchParams.get('limit') || '500'), 10000);
    const offset   = parseInt(url.searchParams.get('offset') || '0');
    const juz      = url.searchParams.get('juz');
    
    // Optimasi payload: jika include_soal=0 atau limit > 500, kecualikan kolom soal_json agar D1 tidak melebihi batas 10MB
    const rawIncludeSoal = url.searchParams.get('include_soal');
    const includeSoal = rawIncludeSoal === '0'
      ? false
      : (rawIncludeSoal === '1' || rawIncludeSoal === 'true')
        ? limit <= 500
        : limit <= 200;

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    // Jika include_deleted=1 atau all=1, jangan filter kolom deleted (kembalikan semua)
    if (!includeDeleted) {
      const showDeleted = deleted === '1';
      conditions.push('deleted = ?');
      params.push(showDeleted ? 1 : 0);
    }

    if (santriId) { conditions.push('santri_id = ?'); params.push(santriId); }
    if (status)   { conditions.push('status = ?');    params.push(status); }
    if (juz)      { conditions.push('juz = ?');       params.push(parseInt(juz)); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const selectColumns = includeSoal
      ? '*'
      : `id, santri_id, santri_name, kelas, tingkat, juz, tipe_ujian, marhalah, paket,
         generated_at, locked_at, selesai_at, durasi_detik, status, total_skor,
         nilai_hafalan, nilai_tajwid, rata_rata, keterangan, examiner_name, penguji,
         tajwid_json, surah_names_json, materi_display, catatan, deleted, deleted_at,
         deleted_by, restored_at, restored_by`;

    const sql = `
      SELECT ${selectColumns} FROM sesi_ujian
      ${where}
      ORDER BY generated_at DESC
      LIMIT ? OFFSET ?
    `;

    const { results } = await env.DB.prepare(sql)
      .bind(...params, limit, offset)
      .all();

    const data = (results as Record<string, unknown>[]).map(rowToSesi);
    return json({ ok: true, data, meta: { limit, offset, count: data.length } }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listSesi] Error:', err);
    return error(`Gagal mengambil sesi ujian: ${err.message || 'Database error'}`, 500, corsHeaders);
  }
}

// ─── GET /api/sesi-ujian/:id ─────────────────────────────────────────────────

export async function getSesi(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM sesi_ujian WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>();

  if (!row) return error('Sesi tidak ditemukan', 404, corsHeaders);
  return json({ ok: true, data: rowToSesi(row) }, 200, corsHeaders);
}

// ─── POST /api/sesi-ujian ────────────────────────────────────────────────────

export async function createSesi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  let body: Partial<SesiUjian>;
  try {
    body = await request.json();
  } catch {
    return error('Body tidak valid (JSON diharapkan)', 400, corsHeaders);
  }

  // Validasi field wajib
  if (!body.id)           return error('id wajib diisi', 400, corsHeaders);
  if (!body.santri_name)  return error('santri_name wajib diisi', 400, corsHeaders);
  if (body.juz == null)   return error('juz wajib diisi', 400, corsHeaders);
  if (!body.generated_at) return error('generated_at wajib diisi', 400, corsHeaders);
  if (!body.locked_at)    return error('locked_at wajib diisi', 400, corsHeaders);

  const sql = `
    INSERT INTO sesi_ujian (
      id, santri_id, santri_name, kelas, tingkat, juz, tipe_ujian, marhalah, paket,
      generated_at, locked_at, selesai_at, durasi_detik, status,
      total_skor, nilai_hafalan, nilai_tajwid, rata_rata, keterangan,
      examiner_name, penguji,
      soal_json, tajwid_json, audit_log_json, surah_names_json,
      materi_display, catatan, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?
    )
  `;

  await env.DB.prepare(sql).bind(
    body.id,
    body.santri_id ?? null,
    body.santri_name,
    body.kelas ?? null,
    body.tingkat ?? null,
    body.juz,
    body.tipe_ujian ?? null,
    body.marhalah ?? null,
    body.paket ?? 1,
    body.generated_at,
    body.locked_at,
    body.selesai_at ?? null,
    body.durasi_detik ?? null,
    body.status ?? 'aktif',
    body.total_skor ?? null,
    body.nilai_hafalan ?? null,
    body.nilai_tajwid ?? null,
    body.rata_rata ?? null,
    body.keterangan ?? null,
    body.examiner_name ?? null,
    body.penguji ?? null,
    JSON.stringify(body.soal ?? []),
    body.tajwid ? JSON.stringify(body.tajwid) : null,
    body.audit_log ? JSON.stringify(body.audit_log) : null,
    body.surah_names ? JSON.stringify(body.surah_names) : null,
    body.materi_display ?? null,
    body.catatan ?? null,
    nowISO(),
    nowISO()
  ).run();

  const created = await env.DB.prepare('SELECT * FROM sesi_ujian WHERE id = ?')
    .bind(body.id)
    .first<Record<string, unknown>>();

  return json({ ok: true, data: rowToSesi(created!) }, 201, corsHeaders);
}

// ─── PATCH /api/sesi-ujian/:id ───────────────────────────────────────────────

export async function updateSesi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  // Cek apakah sesi ada
  const existing = await env.DB.prepare('SELECT id FROM sesi_ujian WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) return error('Sesi tidak ditemukan', 404, corsHeaders);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  // Bangun SET clause secara dinamis dari field yang dikirim
  const allowedFields: Record<string, string> = {
    santri_id: 'santri_id',
    santri_name: 'santri_name',
    status: 'status',
    selesai_at: 'selesai_at',
    durasi_detik: 'durasi_detik',
    total_skor: 'total_skor',
    nilai_hafalan: 'nilai_hafalan',
    nilai_tajwid: 'nilai_tajwid',
    rata_rata: 'rata_rata',
    keterangan: 'keterangan',
    examiner_name: 'examiner_name',
    penguji: 'penguji',
    catatan: 'catatan',
    marhalah: 'marhalah',
    deleted: 'deleted',
    deleted_at: 'deleted_at',
    deleted_by: 'deleted_by',
    restored_at: 'restored_at',
    restored_by: 'restored_by',
    // JSON fields
    soal: 'soal_json',
    tajwid: 'tajwid_json',
    progress_errors: 'progress_errors_json',
    progress_question_index: 'progress_question_index',
    progress_timer: 'progress_timer',
    progress_saved_at: 'progress_saved_at',
  };

  const setClauses: string[] = ['updated_at = ?'];
  const params: unknown[] = [nowISO()];

  for (const [key, col] of Object.entries(allowedFields)) {
    if (!(key in body)) continue;
    const val = body[key];

    // JSON fields — serialize
    if (['soal', 'tajwid', 'progress_errors'].includes(key)) {
      setClauses.push(`${col} = ?`);
      params.push(val != null ? JSON.stringify(val) : null);
    } else if (key === 'deleted') {
      setClauses.push(`${col} = ?`);
      params.push(val ? 1 : 0);
    } else {
      setClauses.push(`${col} = ?`);
      params.push(val ?? null);
    }
  }

  if (setClauses.length === 1) {
    return error('Tidak ada field yang valid untuk diupdate', 400, corsHeaders);
  }

  params.push(id);
  await env.DB.prepare(`UPDATE sesi_ujian SET ${setClauses.join(', ')} WHERE id = ?`)
    .bind(...params)
    .run();

  const updated = await env.DB.prepare('SELECT * FROM sesi_ujian WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>();

  return json({ ok: true, data: rowToSesi(updated!) }, 200, corsHeaders);
}

// ─── DELETE /api/sesi-ujian/:id — SOFT DELETE ────────────────────────────────

export async function deleteSesi(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT id FROM sesi_ujian WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) return error('Sesi tidak ditemukan', 404, corsHeaders);

  const deletedBy = user?.uid || 'unknown';
  await env.DB.prepare(`
    UPDATE sesi_ujian
    SET deleted = 1, deleted_at = ?, deleted_by = ?, status = 'dibatalkan', updated_at = ?
    WHERE id = ?
  `).bind(nowISO(), deletedBy, nowISO(), id).run();

  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}

// ─── POST /api/sesi-ujian/:id/restore ────────────────────────────────────────

export async function restoreSesi(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT id FROM sesi_ujian WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) return error('Sesi tidak ditemukan', 404, corsHeaders);

  const restoredBy = user?.uid || 'unknown';
  await env.DB.prepare(`
    UPDATE sesi_ujian
    SET deleted = 0,
        status = CASE WHEN status = 'dibatalkan' THEN 'selesai' ELSE status END,
        restored_at = ?,
        restored_by = ?,
        updated_at = ?
    WHERE id = ?
  `).bind(nowISO(), restoredBy, nowISO(), id).run();

  const updated = await env.DB.prepare('SELECT * FROM sesi_ujian WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>();

  return json({ ok: true, data: rowToSesi(updated!) }, 200, corsHeaders);
}

// ─── POST /api/sesi-ujian/recover-hidden ──────────────────────────────────────

export async function recoverHiddenSesi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  try {
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      // Body opsional
    }

    const restoredBy = user?.uid || 'system_recovery';
    const specificIds = Array.isArray(body?.ids) ? body.ids.filter(Boolean) : null;

    if (specificIds && specificIds.length > 0) {
      // Restore daftar ID spesifik
      const placeholders = specificIds.map(() => '?').join(',');
      const res = await env.DB.prepare(`
        UPDATE sesi_ujian
        SET deleted = 0,
            status = CASE WHEN status = 'dibatalkan' THEN 'selesai' ELSE status END,
            restored_at = ?,
            restored_by = ?,
            updated_at = ?
        WHERE id IN (${placeholders})
      `).bind(nowISO(), restoredBy, nowISO(), ...specificIds).run();

      const changes = res.meta?.changes ?? specificIds.length;
      return json({ ok: true, restored: changes, message: `Berhasil memulihkan ${changes} sesi ujian` }, 200, corsHeaders);
    }

    // Pemindaian otomatis: pulihkan seluruh sesi yang memiliki skor namun terflag dibatalkan / terhapus
    const res = await env.DB.prepare(`
      UPDATE sesi_ujian
      SET deleted = 0,
          status = CASE WHEN status = 'dibatalkan' THEN 'selesai' ELSE status END,
          restored_at = ?,
          restored_by = ?,
          updated_at = ?
      WHERE (deleted = 1 OR status = 'dibatalkan' OR catatan LIKE '%digenerate ulang%')
        AND (total_skor IS NOT NULL OR nilai_hafalan IS NOT NULL OR rata_rata IS NOT NULL)
    `).bind(nowISO(), restoredBy, nowISO()).run();

    const changes = res.meta?.changes ?? 0;
    return json({ ok: true, restored: changes, message: `Berhasil memulihkan ${changes} sesi ujian` }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[recoverHiddenSesi] Error:', err);
    return error(`Gagal memulihkan sesi ujian: ${err.message || 'Database error'}`, 500, corsHeaders);
  }
}
