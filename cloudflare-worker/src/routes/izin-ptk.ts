/**
 * routes/izin-ptk.ts
 * Izin PTK (sakit / izin / cuti / dinas) yang langsung tercatat — tanpa alur
 * persetujuan. Setiap baris dipakai StaffAttendanceReportPage sebagai status
 * izin pada rentang tanggalnya, menggantikan status alpa.
 *
 * GET    /api/izin-ptk?uid=&start_date=&end_date=
 *   Staf biasa selalu dibatasi ke baris miliknya sendiri; Admin/Super Admin
 *   dan Pengurus Yayasan boleh membaca semua baris (baca-saja) dan memfilter.
 * POST   /api/izin-ptk   — body: { jenis, tanggalMulai, tanggalSelesai, alasan, buktiUrl?, userName?, userPosition?, institution? }
 *   uid SELALU diambil dari token, bukan body. Khusus akun staf.
 * DELETE /api/izin-ptk/:id — staf hanya boleh menghapus barisnya sendiri.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { resolveUserRole, isAdminRole, isStaffRole, isYayasanRole } from '../rbac';

const JENIS_VALID = new Set(['sakit', 'izin', 'cuti', 'dinas']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ALASAN = 1000;

interface IzinInput {
  jenis?: unknown;
  tanggalMulai?: unknown;
  tanggalSelesai?: unknown;
  alasan?: unknown;
  buktiUrl?: unknown;
  userName?: unknown;
  userPosition?: unknown;
  institution?: unknown;
}

const str = (v: unknown): string => (v === undefined || v === null ? '' : String(v).trim());

function mapRow(row: any): Record<string, unknown> {
  return {
    id: row.id,
    uid: row.uid,
    userName: row.user_name,
    userPosition: row.user_position,
    institution: row.institution,
    jenis: row.jenis,
    tanggalMulai: row.tanggal_mulai,
    tanggalSelesai: row.tanggal_selesai,
    alasan: row.alasan,
    buktiUrl: row.bukti_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** URL bukti hanya boleh http(s) — mencegah skema aneh seperti javascript:. */
function validBuktiUrl(value: string): boolean {
  if (!value) return true;
  if (value.length > 1000) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function handleIzinPtk(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id?: string | null
): Promise<Response> {
  if (!user?.uid) {
    return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  }

  const { role, position, institution } = await resolveUserRole(env, user);
  const isStaff = isStaffRole(role, position);
  const isYayasan = isYayasanRole(role, position, user.role);
  if (!isStaff && !isYayasan) {
    return error('Forbidden: Izin PTK hanya untuk akun staf atau pengurus yayasan', 403, corsHeaders);
  }
  const isAdmin = isAdminRole(role, position);
  const canReadAll = isAdmin || isYayasan;
  const method = request.method.toUpperCase();
  const url = new URL(request.url);
  const targetId = str(id) || str(url.searchParams.get('id'));

  try {
    if (method === 'GET') {
      return listIzin(env, corsHeaders, user, canReadAll, url);
    }
    if (method === 'POST') {
      if (!isStaff) {
        return error('Forbidden: Izin PTK hanya dapat diajukan akun staf', 403, corsHeaders);
      }
      return createIzin(request, env, corsHeaders, user, { role, position, institution });
    }
    if (method === 'DELETE') {
      if (!isStaff) {
        return error('Forbidden: Akun yayasan hanya dapat membaca data izin', 403, corsHeaders);
      }
      return deleteIzin(env, corsHeaders, user, isAdmin, targetId);
    }
    return error('Method tidak didukung', 405, corsHeaders);
  } catch (err: any) {
    console.error('[izin-ptk] error:', err);
    return error(`Gagal memproses izin PTK: ${err.message}`, 500, corsHeaders);
  }
}

async function listIzin(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken,
  canReadAll: boolean,
  url: URL
): Promise<Response> {
  const uidParam = str(url.searchParams.get('uid'));
  const uid = canReadAll ? uidParam : user.uid; // staf biasa: selalu miliknya
  const startDate = str(url.searchParams.get('start_date'));
  const endDate = str(url.searchParams.get('end_date'));
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '1000', 10) || 1000, 1), 2000);

  let query = 'SELECT * FROM izin_ptk WHERE 1=1';
  const params: any[] = [];

  if (uid) {
    query += ' AND uid = ?';
    params.push(uid);
  }
  // Rentang beririsan dengan [start_date, end_date].
  if (startDate && DATE_RE.test(startDate)) {
    query += ' AND tanggal_selesai >= ?';
    params.push(startDate);
  }
  if (endDate && DATE_RE.test(endDate)) {
    query += ' AND tanggal_mulai <= ?';
    params.push(endDate);
  }

  query += ' ORDER BY tanggal_mulai DESC, created_at DESC LIMIT ?';
  params.push(limit);

  const { results } = await env.DB.prepare(query).bind(...params).all<any>();
  return json(
    { ok: true, data: { data: (results || []).map(mapRow), total: (results || []).length } },
    200,
    corsHeaders
  );
}

async function createIzin(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken,
  profile: { role: string; position: string; institution: string }
): Promise<Response> {
  let body: IzinInput;
  try {
    body = await request.json() as IzinInput;
  } catch {
    return error('Body JSON wajib diisi', 400, corsHeaders);
  }

  const jenis = str(body.jenis).toLowerCase();
  const tanggalMulai = str(body.tanggalMulai);
  const tanggalSelesai = str(body.tanggalSelesai);
  const alasan = str(body.alasan);
  const buktiUrl = str(body.buktiUrl);

  if (!JENIS_VALID.has(jenis)) {
    return error('Jenis izin harus salah satu: sakit, izin, cuti, dinas', 400, corsHeaders);
  }
  if (!DATE_RE.test(tanggalMulai) || !DATE_RE.test(tanggalSelesai)) {
    return error('Tanggal mulai dan selesai wajib berformat YYYY-MM-DD', 400, corsHeaders);
  }
  if (tanggalSelesai < tanggalMulai) {
    return error('Tanggal selesai tidak boleh sebelum tanggal mulai', 400, corsHeaders);
  }
  if (!alasan) {
    return error('Alasan izin wajib diisi', 400, corsHeaders);
  }
  if (alasan.length > MAX_ALASAN) {
    return error(`Alasan izin maksimal ${MAX_ALASAN} karakter`, 400, corsHeaders);
  }
  if (!validBuktiUrl(buktiUrl)) {
    return error('Tautan bukti tidak valid', 400, corsHeaders);
  }

  const bentrok: any = await env.DB.prepare(`
    SELECT id FROM izin_ptk
    WHERE uid = ? AND NOT (tanggal_selesai < ? OR tanggal_mulai > ?)
    LIMIT 1
  `).bind(user.uid, tanggalMulai, tanggalSelesai).first<any>();
  if (bentrok?.id) {
    return error('Sudah ada izin yang tercatat pada rentang tanggal tersebut', 409, corsHeaders);
  }

  const nowIso = new Date().toISOString();
  const recordId = `izn_${crypto.randomUUID()}`;
  const userName = str(body.userName) || user.name || user.email || 'Staf';
  const userPosition = str(body.userPosition) || profile.position || null;
  const userInstitution = str(body.institution) || profile.institution || null;

  await env.DB.prepare(`
    INSERT INTO izin_ptk
      (id, uid, user_name, user_position, institution, jenis, tanggal_mulai, tanggal_selesai, alasan, bukti_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    recordId, user.uid, userName, userPosition, userInstitution,
    jenis, tanggalMulai, tanggalSelesai, alasan, buktiUrl || null, nowIso, nowIso
  ).run();

  return json({ ok: true, data: { id: recordId, saved: true } }, 201, corsHeaders);
}

async function deleteIzin(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken,
  isAdmin: boolean,
  id: string
): Promise<Response> {
  if (!id) return error('Parameter "id" wajib diisi', 400, corsHeaders);

  const result = isAdmin
    ? await env.DB.prepare('DELETE FROM izin_ptk WHERE id = ?').bind(id).run()
    : await env.DB.prepare('DELETE FROM izin_ptk WHERE id = ? AND uid = ?').bind(id, user.uid).run();

  if (!result.meta.changes) {
    return error('Izin tidak ditemukan atau bukan milik Anda', 404, corsHeaders);
  }
  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}
