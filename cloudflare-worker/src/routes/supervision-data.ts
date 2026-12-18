import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function nowIso() {
  return new Date().toISOString();
}

async function requireSupervisionDataWriteAccess(
  user: DecodedToken | null,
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

export async function handleTahfidzSupervisionSchedules(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  id: string | null,
  user: DecodedToken | null
): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method !== 'GET') {
    const authorizationError = await requireSupervisionDataWriteAccess(user, env, corsHeaders);
    if (authorizationError) return authorizationError;
  }

  if (method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, data_json FROM tahfidz_supervision_schedules ORDER BY scheduled_date ASC'
    ).all<any>();
    const data = (results || []).map(row => ({
      ...parseJson(row.data_json, {}),
      id: row.id,
    }));
    return json({ ok: true, data, total: data.length }, 200, corsHeaders);
  }

  if (method === 'POST') {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return error('Payload tidak valid', 400, corsHeaders);
    }

    const now = nowIso();
    const itemId = id || (body as any).id || `schedule_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const existing = id
      ? await env.DB.prepare('SELECT data_json, created_at FROM tahfidz_supervision_schedules WHERE id = ?').bind(id).first<any>()
      : null;
    const payload: Record<string, any> = {
      ...parseJson<Record<string, any>>(existing?.data_json, {}),
      ...(body as Record<string, unknown>),
      id: itemId,
      created_at: (body as any).created_at || existing?.created_at || now,
      updated_at: now,
    };

    await env.DB.prepare(`
      INSERT OR REPLACE INTO tahfidz_supervision_schedules
        (id, scheduled_date, data_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).bind(itemId, payload.scheduled_date || '', JSON.stringify(payload), payload.created_at, payload.updated_at).run();

    return json({ ok: true, data: { id: itemId } }, 200, corsHeaders);
  }

  if (method === 'DELETE' && id) {
    await env.DB.prepare('DELETE FROM tahfidz_supervision_schedules WHERE id = ?').bind(id).run();
    return json({ ok: true, data: { id } }, 200, corsHeaders);
  }

  return error('Method tidak didukung', 405, corsHeaders);
}

export async function handleTahfidzAnnualSchedules(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method !== 'GET') {
    const authorizationError = await requireSupervisionDataWriteAccess(user, env, corsHeaders);
    if (authorizationError) return authorizationError;
  }

  if (method === 'GET') {
    const year = new URL(request.url).searchParams.get('year');
    const result = year
      ? await env.DB.prepare('SELECT id, data_json FROM tahfidz_annual_schedules WHERE year = ? ORDER BY month ASC').bind(Number(year)).all<any>()
      : await env.DB.prepare('SELECT id, data_json FROM tahfidz_annual_schedules ORDER BY year DESC, month ASC').all<any>();
    const data = (result.results || []).map(row => ({
      ...parseJson(row.data_json, {}),
      id: row.id,
    }));
    return json({ ok: true, data, total: data.length }, 200, corsHeaders);
  }

  if (method === 'POST') {
    const body = await request.json().catch(() => null) as Record<string, any> | null;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return error('Payload tidak valid', 400, corsHeaders);
    }
    const id = body.id || `${body.year}_${body.month}_${body.institution || 'default'}`;
    const updatedAt = nowIso();
    const payload = { ...body, id, updated_at: updatedAt };
    await env.DB.prepare(`
      INSERT OR REPLACE INTO tahfidz_annual_schedules
        (id, year, month, institution, data_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(id, Number(body.year), Number(body.month), body.institution || null, JSON.stringify(payload), updatedAt).run();
    return json({ ok: true, data: { id } }, 200, corsHeaders);
  }

  return error('Method tidak didukung', 405, corsHeaders);
}

export async function handleTahfidzSupervisionTemplate(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  if (request.method.toUpperCase() === 'GET') {
    const row = await env.DB.prepare(
      "SELECT categories_json FROM tahfidz_supervision_templates WHERE id = 'default'"
    ).first<any>();
    return json({ ok: true, data: { categories: parseJson(row?.categories_json, null) } }, 200, corsHeaders);
  }

  if (request.method.toUpperCase() === 'PUT') {
    const body = await request.json().catch(() => null) as Record<string, any> | null;
    if (!body || !Array.isArray(body.categories)) {
      return error('Kategori template tidak valid', 400, corsHeaders);
    }
    const updatedAt = nowIso();
    await env.DB.prepare(`
      INSERT OR REPLACE INTO tahfidz_supervision_templates (id, categories_json, updated_at)
      VALUES ('default', ?, ?)
    `).bind(JSON.stringify(body.categories), updatedAt).run();
    return json({ ok: true, data: { updated_at: updatedAt } }, 200, corsHeaders);
  }

  return error('Method tidak didukung', 405, corsHeaders);
}
