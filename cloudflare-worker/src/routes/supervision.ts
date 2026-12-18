/**
 * routes/supervision.ts
 * Cloudflare D1 CRUD for supervision records restored from backup.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

function safeParseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function normalizeGeneralRow(row: any) {
  const raw = safeParseJson(row.raw_json, {} as Record<string, any>);
  return {
    ...raw,
    id: row.id,
    teacher_id: row.teacher_id ?? raw.teacher_id ?? undefined,
    teacher_name: row.teacher_name ?? raw.teacher_name ?? '',
    position: row.position ?? raw.position ?? 'Guru Mata Pelajaran',
    subject: row.subject ?? raw.subject ?? undefined,
    institution: row.institution ?? raw.institution ?? undefined,
    supervision_date: row.supervision_date ?? raw.supervision_date ?? '',
    period: row.period ?? raw.period ?? '',
    year: row.year ?? raw.year ?? '',
    status: row.status ?? raw.status ?? 'draft',
    score_mengajar: row.score_mengajar ?? raw.score_mengajar ?? undefined,
    max_mengajar: row.max_mengajar ?? raw.max_mengajar ?? undefined,
    score_pengelolaan_kelas: row.score_pengelolaan_kelas ?? raw.score_pengelolaan_kelas ?? undefined,
    max_pengelolaan_kelas: row.max_pengelolaan_kelas ?? raw.max_pengelolaan_kelas ?? undefined,
    score_wawancara_siswa: row.score_wawancara_siswa ?? raw.score_wawancara_siswa ?? undefined,
    max_wawancara_siswa: row.max_wawancara_siswa ?? raw.max_wawancara_siswa ?? undefined,
    score_luar_kelas: row.score_luar_kelas ?? raw.score_luar_kelas ?? undefined,
    max_luar_kelas: row.max_luar_kelas ?? raw.max_luar_kelas ?? undefined,
    total_score: Number(row.total_score ?? raw.total_score ?? 0),
    max_score: Number(row.max_score ?? raw.max_score ?? 0),
    percentage: Number(row.percentage ?? raw.percentage ?? 0),
    category: row.category ?? raw.category ?? undefined,
    strengths: row.strengths ?? raw.strengths ?? undefined,
    weaknesses: row.weaknesses ?? raw.weaknesses ?? undefined,
    recommendations: row.recommendations ?? raw.recommendations ?? undefined,
    action_plan: row.action_plan ?? raw.action_plan ?? undefined,
    general_notes: row.general_notes ?? raw.general_notes ?? undefined,
    student_interviews: safeParseJson(row.student_interviews_json ?? raw.student_interviews_json ?? null, raw.student_interviews ?? undefined),
    documentation_photos: safeParseJson(row.documentation_photos_json ?? raw.documentation_photos_json ?? null, raw.documentation_photos ?? []),
    headmaster_name: row.headmaster_name ?? raw.headmaster_name ?? undefined,
    mudir_name: row.mudir_name ?? raw.mudir_name ?? undefined,
    created_at: row.created_at ?? raw.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? raw.updated_at ?? row.created_at ?? new Date().toISOString(),
    items: safeParseJson(row.items_json ?? raw.items_json ?? null, raw.items ?? []),
  };
}

function normalizeTahfidzRow(row: any) {
  const raw = safeParseJson(row.raw_json, {} as Record<string, any>);
  return {
    ...raw,
    id: row.id,
    user_id: row.user_id ?? raw.user_id ?? undefined,
    teacher_id: row.teacher_id ?? raw.teacher_id ?? undefined,
    teacher_name: row.teacher_name ?? raw.teacher_name ?? '',
    institution: row.institution ?? raw.institution ?? undefined,
    supervision_date: row.supervision_date ?? raw.supervision_date ?? '',
    period: row.period ?? raw.period ?? '',
    year: row.year ?? raw.year ?? '',
    status: row.status ?? raw.status ?? 'draft',
    total_score: Number(row.total_score ?? raw.total_score ?? 0),
    max_score: Number(row.max_score ?? raw.max_score ?? 0),
    percentage: Number(row.percentage ?? raw.percentage ?? 0),
    category: row.category ?? raw.category ?? undefined,
    notes: row.notes ?? raw.notes ?? undefined,
    recommendations: row.recommendations ?? raw.recommendations ?? undefined,
    strengths: row.strengths ?? raw.strengths ?? undefined,
    weaknesses: row.weaknesses ?? raw.weaknesses ?? undefined,
    action_plan: row.action_plan ?? raw.action_plan ?? undefined,
    documentation_photos: safeParseJson(row.documentation_photos_json ?? raw.documentation_photos_json ?? null, raw.documentation_photos ?? []),
    student_feedback: row.student_feedback ?? raw.student_feedback ?? undefined,
    student_rating: row.student_rating ?? raw.student_rating ?? undefined,
    parent_feedback: row.parent_feedback ?? raw.parent_feedback ?? undefined,
    parent_phone: row.parent_phone ?? raw.parent_phone ?? undefined,
    parent_rating: row.parent_rating ?? raw.parent_rating ?? undefined,
    principal_feedback: row.principal_feedback ?? raw.principal_feedback ?? undefined,
    principal_rating: row.principal_rating ?? raw.principal_rating ?? undefined,
    created_at: row.created_at ?? raw.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? raw.updated_at ?? row.created_at ?? new Date().toISOString(),
    submitted_at: row.submitted_at ?? raw.submitted_at ?? undefined,
    approved_at: row.approved_at ?? raw.approved_at ?? undefined,
    sent_to_foundation: row.sent_to_foundation ?? raw.sent_to_foundation ?? undefined,
    sent_to_foundation_at: row.sent_to_foundation_at ?? raw.sent_to_foundation_at ?? undefined,
    sent_by: row.sent_by ?? raw.sent_by ?? undefined,
    items: safeParseJson(row.items_json ?? raw.items_json ?? null, raw.items ?? []),
  };
}

function nowIso() {
  return new Date().toISOString();
}

async function requireSupervisionWriteAccess(
  user: DecodedToken | null | undefined,
  env: Env,
  corsHeaders: Headers
): Promise<Response | null> {
  if (!user?.email) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  const email = user.email.toLowerCase();
  const { results } = await env.DB.prepare(`
    SELECT role, position FROM users
    WHERE (uid = ? OR LOWER(email) = ?) AND is_active = 1
    UNION ALL
    SELECT role, position FROM admin_users WHERE LOWER(email) = ? AND is_active = 1
    UNION ALL
    SELECT role, position FROM authorized_staff WHERE LOWER(email) = ?
  `).bind(user.uid, email, email, email).all<{ role: string | null; position: string | null }>();

  const isYayasanToken = ['pengurus_yayasan', 'pengurus yayasan', 'yayasan']
    .includes((user.role || '').toLowerCase().trim());
  const isYayasan = isYayasanToken || (results || []).some(profile => {
    const role = (profile.role || '').toLowerCase().trim();
    const position = (profile.position || '').toLowerCase().trim();
    return role === 'pengurus_yayasan' || role === 'pengurus yayasan' || role === 'yayasan' ||
      position === 'pengurus yayasan' || position === 'yayasan';
  });

  return isYayasan
    ? error('Forbidden: Pengurus Yayasan memiliki akses supervisi hanya-baca', 403, corsHeaders)
    : null;
}

export async function listGeneralSupervisions(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null
): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT * FROM general_supervisions ORDER BY created_at DESC').all();
  const data = (results || []).map(normalizeGeneralRow);
  return json({ ok: true, data, total: data.length }, 200, corsHeaders);
}

export async function getGeneralSupervision(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM general_supervisions WHERE id = ?').bind(id).first<any>();
  if (!row) return error('Data supervisi guru umum tidak ditemukan', 404, corsHeaders);
  return json({ ok: true, data: normalizeGeneralRow(row) }, 200, corsHeaders);
}

export async function saveGeneralSupervision(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user?: DecodedToken | null,
  id?: string | null
): Promise<Response> {
  const authorizationError = await requireSupervisionWriteAccess(user, env, corsHeaders);
  if (authorizationError) return authorizationError;

  const body = await request.json().catch(() => null) as Record<string, any> | null;
  if (!body || typeof body !== 'object') return error('Payload tidak valid', 400, corsHeaders);

  const now = nowIso();
  const payload: Record<string, any> = {
    ...body,
    created_at: body.created_at || now,
    updated_at: now,
    headmaster_name: body.headmaster_name || 'Meditoma, S.Pd',
    mudir_name: body.mudir_name || 'Ali Agustian Bahri, S.Pt., Lc.',
  };
  const itemId = id || payload.id || `general_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const rawJson = JSON.stringify(payload);

  await env.DB.prepare(`
    INSERT OR REPLACE INTO general_supervisions (
      id, teacher_id, teacher_name, position, subject, institution, supervision_date,
      period, year, status, total_score, max_score, percentage, category, raw_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    itemId,
    payload.teacher_id ?? null,
    payload.teacher_name ?? '',
    payload.position ?? 'Guru Mata Pelajaran',
    payload.subject ?? null,
    payload.institution ?? null,
    payload.supervision_date ?? '',
    payload.period ?? '',
    payload.year ?? '',
    payload.status ?? 'draft',
    payload.total_score ?? null,
    payload.max_score ?? null,
    payload.percentage ?? null,
    payload.category ?? null,
    rawJson,
    payload.created_at || now,
    now
  ).run();

  return json({ ok: true, data: { id: itemId }, message: 'Data supervisi guru umum berhasil disimpan' }, 200, corsHeaders);
}

export async function deleteGeneralSupervision(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const authorizationError = await requireSupervisionWriteAccess(user, env, corsHeaders);
  if (authorizationError) return authorizationError;

  await env.DB.prepare('DELETE FROM general_supervisions WHERE id = ?').bind(id).run();
  return json({ ok: true, data: { id }, message: 'Data supervisi guru umum berhasil dihapus' }, 200, corsHeaders);
}

export async function listTahfidzSupervisions(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const institution = url.searchParams.get('institution');
  let sql = 'SELECT * FROM tahfidz_supervisions';
  const params: any[] = [];
  if (institution && institution !== 'all') {
    sql += ' WHERE institution = ?';
    params.push(institution);
  }
  sql += ' ORDER BY created_at DESC';

  const { results } = await env.DB.prepare(sql).bind(...params).all();
  const data = (results || []).map(normalizeTahfidzRow);
  return json({ ok: true, data, total: data.length }, 200, corsHeaders);
}

export async function getTahfidzSupervision(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM tahfidz_supervisions WHERE id = ?').bind(id).first<any>();
  if (!row) return error('Data supervisi guru tahfidz tidak ditemukan', 404, corsHeaders);
  return json({ ok: true, data: normalizeTahfidzRow(row) }, 200, corsHeaders);
}

export async function saveTahfidzSupervision(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user?: DecodedToken | null,
  id?: string | null
): Promise<Response> {
  const authorizationError = await requireSupervisionWriteAccess(user, env, corsHeaders);
  if (authorizationError) return authorizationError;

  const body = await request.json().catch(() => null) as Record<string, any> | null;
  if (!body || typeof body !== 'object') return error('Payload tidak valid', 400, corsHeaders);

  const now = nowIso();
  const payload: Record<string, any> = {
    ...body,
    created_at: body.created_at || now,
    updated_at: now,
  };
  const itemId = id || payload.id || `tahfidz_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const rawJson = JSON.stringify(payload);

  await env.DB.prepare(`
    INSERT OR REPLACE INTO tahfidz_supervisions (
      id, user_id, teacher_id, teacher_name, institution, supervision_date,
      period, year, status, total_score, max_score, percentage, category,
      raw_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    itemId,
    payload.user_id ?? null,
    payload.teacher_id ?? null,
    payload.teacher_name ?? '',
    payload.institution ?? null,
    payload.supervision_date ?? '',
    payload.period ?? '',
    payload.year ?? '',
    payload.status ?? 'draft',
    payload.total_score ?? null,
    payload.max_score ?? null,
    payload.percentage ?? null,
    payload.category ?? null,
    rawJson,
    payload.created_at || now,
    now
  ).run();

  return json({ ok: true, data: { id: itemId }, message: 'Data supervisi guru tahfidz berhasil disimpan' }, 200, corsHeaders);
}

export async function deleteTahfidzSupervision(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const authorizationError = await requireSupervisionWriteAccess(user, env, corsHeaders);
  if (authorizationError) return authorizationError;

  await env.DB.prepare('DELETE FROM tahfidz_supervisions WHERE id = ?').bind(id).run();
  return json({ ok: true, data: { id }, message: 'Data supervisi guru tahfidz berhasil dihapus' }, 200, corsHeaders);
}
