/**
 * routes/notifications.ts
 * Notifikasi user, Kegiatan, Card Templates
 *
 * GET           /api/notifications?userId=xxx
 * POST          /api/notifications
 * PATCH         /api/notifications/:id  (mark read)
 * DELETE        /api/notifications/:id
 * POST          /api/notifications/mark-all-read
 *
 * GET/POST      /api/kegiatan
 * GET/PUT/DELETE /api/kegiatan/:id
 *
 * GET/POST      /api/card-templates
 * GET/PUT/DELETE /api/card-templates/:id
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

type CorsHeaders = Headers;
const genId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// ── NOTIFICATIONS ────────────────────────────────────────────────────────────

export async function listNotifications(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const userId = url.searchParams.get('userId') || url.searchParams.get('user_id');
  const unread = url.searchParams.get('unread');
  const limit = parseInt(url.searchParams.get('limit') || '50');

  if (!userId) return error('userId diperlukan', 400, cors);

  let q = 'SELECT * FROM notifications WHERE user_id = ?';
  const p: (string | number)[] = [userId];
  if (unread === '1') { q += ' AND is_read = 0'; }
  q += ' ORDER BY created_at DESC LIMIT ?';
  p.push(limit);

  const rows = await env.DB.prepare(q).bind(...p).all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

export async function createNotification(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const body = await req.json() as any;
  const id = body.id || genId();
  const ts = now();

  // Support bulk (array) atau single
  const items = Array.isArray(body) ? body : [body];
  const stmt = env.DB.prepare(`
    INSERT INTO notifications (id,user_id,message,type,link,is_read,created_at)
    VALUES (?,?,?,?,?,0,?)
    ON CONFLICT(id) DO NOTHING
  `);

  for (const item of items) {
    const nid = item.id || genId();
    await stmt.bind(nid, item.userId||item.user_id||'', item.message||'', item.type||'info', item.link||'', item.timestamp||item.created_at||ts).run();
  }

  return json({ ok: true, data: { id } }, 200, cors);
}

export async function markNotificationRead(req: Request, env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

export async function markAllNotificationsRead(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const body = await req.json() as any;
  const userId = body.userId || body.user_id;
  if (!userId) return error('userId diperlukan', 400, cors);
  await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').bind(userId).run();
  return json({ ok: true }, 200, cors);
}

export async function deleteNotification(req: Request, env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM notifications WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── KEGIATAN ─────────────────────────────────────────────────────────────────

export async function listKegiatan(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const aktif = url.searchParams.get('aktif');
  let q = 'SELECT * FROM kegiatan WHERE 1=1';
  const p: (string | number)[] = [];
  if (aktif !== null) { q += ' AND aktif = ?'; p.push(aktif === '1' || aktif === 'true' ? 1 : 0); }
  q += ' ORDER BY tanggal_mulai DESC';
  const rows = await env.DB.prepare(q).bind(...p).all();
  const results = (rows.results as any[]).map(r => ({
    ...r,
    time_config: parseJsonOrNull(r.time_config),
    location_config: parseJsonOrNull(r.location_config),
    aktif: !!r.aktif,
  }));
  return json({ ok: true, data: results }, 200, cors);
}

/** Kolom TEXT berisi objek JSON (time_config / location_config). */
function parseJsonOrNull(val: unknown): any {
  if (val && typeof val === 'object') return val;
  if (typeof val !== 'string' || !val) return null;
  try { return JSON.parse(val); } catch { return null; }
}

export async function upsertKegiatan(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  const ts = now();
  await env.DB.prepare(`
    INSERT INTO kegiatan (id,nama,kategori,aktif,jam_masuk_target,jam_pulang_target,tanggal_mulai,tanggal_selesai,time_config,location_config,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama=excluded.nama, kategori=excluded.kategori, aktif=excluded.aktif,
      jam_masuk_target=excluded.jam_masuk_target, jam_pulang_target=excluded.jam_pulang_target,
      tanggal_mulai=excluded.tanggal_mulai, tanggal_selesai=excluded.tanggal_selesai,
      time_config=excluded.time_config,
      location_config=COALESCE(excluded.location_config, kegiatan.location_config),
      updated_at=excluded.updated_at
  `).bind(pid, b.nama||'', b.kategori||'', b.aktif ? 1 : 0,
    b.jamMasukTarget||b.jam_masuk_target||'', b.jamPulangTarget||b.jam_pulang_target||'',
    b.tanggalMulai||b.tanggal_mulai||'', b.tanggalSelesai||b.tanggal_selesai||'',
    b.timeConfig||b.time_config ? JSON.stringify(b.timeConfig||b.time_config) : null,
    b.locationConfig||b.location_config ? JSON.stringify(b.locationConfig||b.location_config) : null,
    b.createdAt||b.created_at||ts, ts).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

export async function deleteKegiatan(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM kegiatan WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── CARD TEMPLATES ───────────────────────────────────────────────────────────

export async function listCardTemplates(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM card_templates ORDER BY name ASC').all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

export async function upsertCardTemplate(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  const ts = now();
  // Kolom `layout` bertipe TEXT: klien boleh mengirim objek (bentuk aplikasi)
  // maupun teks JSON (hasil baca sebelumnya) — keduanya diservis di sini.
  const rawLayout = b.layout;
  const layoutText = typeof rawLayout === 'string'
    ? rawLayout
    : (rawLayout && typeof rawLayout === 'object' ? JSON.stringify(rawLayout) : 'default');
  await env.DB.prepare(`
    INSERT INTO card_templates (id,name,description,layout,background_url,accent_color,accent_light_color,primary_text_color,secondary_text_color,is_active,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description, layout=excluded.layout,
      background_url=excluded.background_url, accent_color=excluded.accent_color, accent_light_color=excluded.accent_light_color,
      primary_text_color=excluded.primary_text_color, secondary_text_color=excluded.secondary_text_color,
      is_active=excluded.is_active, updated_at=excluded.updated_at
  `).bind(pid, b.name||'', b.description||'', layoutText,
    b.backgroundUrl||b.background_url||'', b.accentColor||b.accent_color||'',
    b.accentLightColor||b.accent_light_color||'', b.primaryTextColor||b.primary_text_color||'',
    b.secondaryTextColor||b.secondary_text_color||'', b.isActive||b.is_active ? 1 : 0,
    b.createdAt||b.created_at||ts, ts).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

export async function deleteCardTemplate(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM card_templates WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}
