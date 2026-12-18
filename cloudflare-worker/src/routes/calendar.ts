/**
 * routes/calendar.ts
 * Endpoints untuk academic_calendar_events di Cloudflare D1
 *
 * GET    /api/calendar          — daftar agenda kalender akademik
 * POST   /api/calendar          — tambah agenda kalender baru
 * PUT    /api/calendar/:id      — perbarui agenda kalender
 * DELETE /api/calendar/:id      — hapus agenda kalender
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

export async function handleCalendar(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null,
  id?: string | null
): Promise<Response> {
  const method = request.method;
  const url = new URL(request.url);

  // ── GET /api/calendar ─────────────────────────────────────────────────────
  if (method === 'GET') {
    if (id) {
      const event = await env.DB.prepare(
        'SELECT * FROM academic_calendar_events WHERE id = ?'
      ).bind(id).first();

      if (!event) return error('Event tidak ditemukan', 404, corsHeaders);
      return json({ ok: true, data: event }, 200, corsHeaders);
    }

    const tp = url.searchParams.get('tp')?.trim();
    const cat = url.searchParams.get('cat')?.trim();
    const lembaga = url.searchParams.get('lembaga')?.trim();

    let query = 'SELECT * FROM academic_calendar_events WHERE 1=1';
    const params: any[] = [];

    if (tp) {
      query += ' AND tp = ?';
      params.push(tp);
    }
    if (cat) {
      query += ' AND cat = ?';
      params.push(cat);
    }
    if (lembaga && lembaga !== 'all') {
      query += ' AND (lembaga = ? OR lembaga = "all")';
      params.push(lembaga);
    }

    query += ' ORDER BY start_date ASC';

    const { results } = await env.DB.prepare(query).bind(...params).all();
    return json({
      ok: true,
      total: results.length,
      data: results.map((r: any) => ({
        id: r.id,
        title: r.title,
        cat: r.cat,
        startDate: r.start_date,
        endDate: r.end_date,
        desc: r.description,
        lembaga: r.lembaga,
        tp: r.tp,
        abbr: r.abbr,
        raw: r.raw_json ? JSON.parse(r.raw_json) : null
      }))
    }, 200, corsHeaders);
  }

  // ── POST /api/calendar ────────────────────────────────────────────────────
  if (method === 'POST') {
    const body: any = await request.json().catch(() => null);
    if (!body || !body.title || !body.startDate) {
      return error('Field title dan startDate wajib diisi', 400, corsHeaders);
    }

    const eventId = body.id || `cal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const title = body.title;
    const cat = body.cat || 'kegiatan';
    const startDate = body.startDate;
    const endDate = body.endDate || startDate;
    const desc = body.desc || '';
    const lembaga = body.lembaga || 'all';
    const tp = body.tp || '2026/2027';
    const abbr = body.abbr || '';
    const rawJson = JSON.stringify(body);

    await env.DB.prepare(`
      INSERT OR REPLACE INTO academic_calendar_events (
        id, title, cat, start_date, end_date, description, lembaga, tp, abbr, raw_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `).bind(eventId, title, cat, startDate, endDate, desc, lembaga, tp, abbr, rawJson).run();

    return json({ ok: true, id: eventId, message: 'Event kalender berhasil disimpan' }, 201, corsHeaders);
  }

  // ── PUT /api/calendar/:id ─────────────────────────────────────────────────
  if (method === 'PUT') {
    if (!id) return error('ID event diperlukan', 400, corsHeaders);

    const body: any = await request.json().catch(() => null);
    if (!body) return error('Payload tidak valid', 400, corsHeaders);

    const title = body.title;
    const cat = body.cat || 'kegiatan';
    const startDate = body.startDate;
    const endDate = body.endDate || startDate;
    const desc = body.desc || '';
    const lembaga = body.lembaga || 'all';
    const tp = body.tp || '2026/2027';
    const abbr = body.abbr || '';
    const rawJson = JSON.stringify(body);

    await env.DB.prepare(`
      UPDATE academic_calendar_events
      SET title = ?, cat = ?, start_date = ?, end_date = ?, description = ?, lembaga = ?, tp = ?, abbr = ?, raw_json = ?, updated_at = datetime('now')
      WHERE id = ?
    `).bind(title, cat, startDate, endDate, desc, lembaga, tp, abbr, rawJson, id).run();

    return json({ ok: true, id, message: 'Event kalender berhasil diperbarui' }, 200, corsHeaders);
  }

  // ── DELETE /api/calendar/:id ──────────────────────────────────────────────
  if (method === 'DELETE') {
    if (!id) return error('ID event diperlukan', 400, corsHeaders);

    await env.DB.prepare('DELETE FROM academic_calendar_events WHERE id = ?').bind(id).run();
    return json({ ok: true, id, message: 'Event kalender berhasil dihapus' }, 200, corsHeaders);
  }

  return error('Method tidak didukung', 405, corsHeaders);
}
