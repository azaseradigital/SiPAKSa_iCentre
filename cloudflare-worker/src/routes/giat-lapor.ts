/**
 * routes/giat-lapor.ts
 * Giat Lapor: Laporan Kepala Sekolah, RAB, Memo Internal
 *
 * GET/POST        /api/giat-lapor/reports
 * GET/PUT/DELETE  /api/giat-lapor/reports/:id
 * GET/POST        /api/giat-lapor/rab
 * GET/PUT/DELETE  /api/giat-lapor/rab/:id
 * GET/POST        /api/giat-lapor/memos
 * GET/PUT/DELETE  /api/giat-lapor/memos/:id
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

type CorsHeaders = Headers;
const genId = () => crypto.randomUUID();
const now = () => new Date().toISOString();
/** letterhead boleh berisi JSON; jangan bikin 500 kalau barisnya rusak. */
const safeJson = (v: unknown): any => {
  if (typeof v !== 'string' || !v) return null;
  try { return JSON.parse(v); } catch { return null; }
};

// ── PRINCIPAL REPORTS ────────────────────────────────────────────────────────

async function listReports(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const institusi = url.searchParams.get('institusi');
  let q = 'SELECT * FROM principal_reports WHERE 1=1';
  const p: string[] = [];
  if (institusi) { q += ' AND institution_name = ?'; p.push(institusi); }
  q += ' ORDER BY date DESC';
  const rows = await env.DB.prepare(q).bind(...p).all();
  const results = (rows.results as any[]).map(r => ({
    ...r,
    items: r.items ? JSON.parse(r.items) : [],
    documentation_photos: r.documentation_photos ? JSON.parse(r.documentation_photos) : [],
  }));
  return json({ ok: true, data: results }, 200, cors);
}

async function getReport(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM principal_reports WHERE id = ?').bind(id).first() as any;
  if (!row) return error('Laporan tidak ditemukan', 404, cors);
  return json({ ok: true, data: {
    ...row,
    items: row.items ? JSON.parse(row.items) : [],
    documentation_photos: row.documentation_photos ? JSON.parse(row.documentation_photos) : [],
  }}, 200, cors);
}

async function upsertReport(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  const ts = now();
  await env.DB.prepare(`
    INSERT INTO principal_reports (id,user_id,title,subject,institution_name,date,period,status,items,documentation_photos,notes,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id, title=excluded.title, subject=excluded.subject,
      institution_name=excluded.institution_name, date=excluded.date, period=excluded.period, status=excluded.status,
      items=excluded.items, documentation_photos=excluded.documentation_photos, notes=excluded.notes, updated_at=excluded.updated_at
  `).bind(pid, b.user_id||b.userId||'', b.title||b.document_title||'', b.subject||'',
    b.institution_name||b.institutionName||'', b.date||'', b.period||'', b.status||'draft',
    JSON.stringify(b.items||[]), JSON.stringify(b.documentation_photos||[]),
    b.notes||b.description||'', b.created_at||ts, ts).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteReport(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM principal_reports WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── RAB BUDGETS ──────────────────────────────────────────────────────────────

async function listRab(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM rab_budgets ORDER BY year DESC').all();
  const results = (rows.results as any[]).map(r => ({
    ...r,
    routine_expenses: r.routine_expenses ? JSON.parse(r.routine_expenses) : [],
    incidental_expenses: r.incidental_expenses ? JSON.parse(r.incidental_expenses) : [],
    weekly_summary: r.weekly_summary ? JSON.parse(r.weekly_summary) : [],
  }));
  return json({ ok: true, data: results }, 200, cors);
}

async function upsertRab(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  const ts = now();
  await env.DB.prepare(`
    INSERT INTO rab_budgets (id,user_id,institution_name,period,year,status,routine_expenses,incidental_expenses,weekly_summary,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id, institution_name=excluded.institution_name,
      period=excluded.period, year=excluded.year, status=excluded.status,
      routine_expenses=excluded.routine_expenses, incidental_expenses=excluded.incidental_expenses,
      weekly_summary=excluded.weekly_summary, updated_at=excluded.updated_at
  `).bind(pid, b.user_id||b.userId||'', b.institutionName||b.institution_name||'',
    b.period||'', b.year||'', b.status||'draft',
    JSON.stringify(b.routineExpenses||b.routine_expenses||[]),
    JSON.stringify(b.incidentalExpenses||b.incidental_expenses||[]),
    JSON.stringify(b.weeklySummary||b.weekly_summary||[]),
    b.created_at||ts, ts).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteRab(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM rab_budgets WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── INTERNAL MEMOS ───────────────────────────────────────────────────────────

async function listMemos(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM internal_memos ORDER BY date DESC').all();
  const results = (rows.results as any[]).map(r => ({
    ...r,
    tables: r.tables ? JSON.parse(r.tables) : [],
    letterhead: safeJson(r.letterhead),
  }));
  return json({ ok: true, data: results }, 200, cors);
}

async function getMemo(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM internal_memos WHERE id = ?').bind(id).first() as any;
  if (!row) return error('Memo tidak ditemukan', 404, cors);
  return json({ ok: true, data: {
    ...row,
    tables: row.tables ? JSON.parse(row.tables) : [],
    letterhead: safeJson(row.letterhead),
  }}, 200, cors);
}

async function upsertMemo(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  const ts = now();
  // institution/letterhead/sent_to_foundation_at ikut ditulis supaya klien tidak
  // kehilangan data (lihat migration 039 & 040).
  await env.DB.prepare(`
    INSERT INTO internal_memos (id,user_id,memo_number,document_title,subject,from_field,to_field,date,opening,description,signatory_name,signatory_role,status,tables,signature_url,stamp_url,mudir_name,mudir_signature_url,mudir_stamp_url,show_mudir,show_from_to,logo_left_url,logo_right_url,created_at,updated_at,sent_to_foundation_at,institution,letterhead)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id, memo_number=excluded.memo_number, document_title=excluded.document_title,
      subject=excluded.subject, from_field=excluded.from_field, to_field=excluded.to_field, date=excluded.date,
      opening=excluded.opening, description=excluded.description, signatory_name=excluded.signatory_name,
      signatory_role=excluded.signatory_role, status=excluded.status, tables=excluded.tables,
      signature_url=excluded.signature_url, stamp_url=excluded.stamp_url, mudir_name=excluded.mudir_name,
      mudir_signature_url=excluded.mudir_signature_url, mudir_stamp_url=excluded.mudir_stamp_url,
      show_mudir=excluded.show_mudir, show_from_to=excluded.show_from_to,
      logo_left_url=excluded.logo_left_url, logo_right_url=excluded.logo_right_url, updated_at=excluded.updated_at,
      sent_to_foundation_at=excluded.sent_to_foundation_at, institution=excluded.institution,
      letterhead=excluded.letterhead
  `).bind(pid, b.user_id||'', b.memo_number||'', b.document_title||'', b.subject||'',
    b.from||b.from_field||'', b.to||b.to_field||'', b.date||'', b.opening||'', b.description||'',
    b.signatory_name||'', b.signatory_role||'', b.status||'draft',
    JSON.stringify(b.tables||[]),
    b.signature_url||'', b.stamp_url||'', b.mudir_name||'', b.mudir_signature_url||'', b.mudir_stamp_url||'',
    b.show_mudir ? 1 : 0, b.show_from_to ? 1 : 0,
    b.logo_left_url||'', b.logo_right_url||'',
    b.created_at||ts, ts,
    b.sent_to_foundation_at ?? null,
    b.institution ?? null,
    b.letterhead ? JSON.stringify(b.letterhead) : null).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteMemo(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM internal_memos WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── HANDLER UTAMA ─────────────────────────────────────────────────────────────
export async function handleGiatLapor(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, sub: string | null, id: string | null): Promise<Response> {
  const method = req.method.toUpperCase();

  switch (sub) {
    case 'reports':
      if (!id) {
        if (method === 'GET')  return listReports(req, env, cors);
        if (method === 'POST') return upsertReport(req, env, cors);
      } else {
        if (method === 'GET')    return getReport(env, cors, id);
        if (method === 'PUT')    return upsertReport(req, env, cors, id);
        if (method === 'DELETE') return deleteReport(env, cors, id);
      }
      break;
    case 'rab':
      if (!id) {
        if (method === 'GET')  return listRab(req, env, cors);
        if (method === 'POST') return upsertRab(req, env, cors);
      } else {
        if (method === 'PUT')    return upsertRab(req, env, cors, id);
        if (method === 'DELETE') return deleteRab(env, cors, id);
      }
      break;
    case 'memos':
      if (!id) {
        if (method === 'GET')  return listMemos(req, env, cors);
        if (method === 'POST') return upsertMemo(req, env, cors);
      } else {
        if (method === 'GET')    return getMemo(env, cors, id);
        if (method === 'PUT')    return upsertMemo(req, env, cors, id);
        if (method === 'DELETE') return deleteMemo(env, cors, id);
      }
      break;
  }

  return error('Giat Lapor endpoint tidak ditemukan', 404, cors);
}
