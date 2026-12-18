/**
 * spmb-biaya.ts
 * CRUD endpoint untuk tabel spmb_biaya (biaya pendidikan SPMB)
 *
 * GET    /api/spmb-biaya           → list semua item aktif, dikelompokkan per kategori
 * GET    /api/spmb-biaya/all       → list semua item (termasuk nonaktif) untuk admin
 * POST   /api/spmb-biaya           → tambah item baru
 * PUT    /api/spmb-biaya/:id       → update item
 * DELETE /api/spmb-biaya/:id       → hapus item
 * POST   /api/spmb-biaya/reorder   → update urutan (bulk)
 */

import { Env } from '../types';
import { json, error } from '../cors';

interface BiayaRow {
  id: string;
  kategori: string;
  no: string;
  label: string;
  biaya: number;
  satuan: string | null;
  is_highlight: number;
  is_sub: number;
  urutan: number;
  aktif: number;
  keterangan: string | null;
  updated_by: string | null;
  updated_at: string;
}

function nanoid(len = 8) {
  return Math.random().toString(36).slice(2, 2 + len);
}

function nowIso() {
  return new Date().toISOString();
}

// ── GET list ──────────────────────────────────────────────────────────────────
export async function listSpmbBiaya(
  req: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(req.url);
  const showAll = url.searchParams.get('all') === '1';

  let q = 'SELECT * FROM spmb_biaya';
  if (!showAll) q += ' WHERE aktif = 1';
  q += ' ORDER BY kategori, urutan ASC';

  const { results } = await env.DB.prepare(q).all<BiayaRow>();
  return json({ ok: true, data: results || [] }, 200, corsHeaders);
}

// ── POST create ───────────────────────────────────────────────────────────────
export async function createSpmbBiaya(
  req: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const body: any = await req.json().catch(() => null);
  if (!body?.kategori || !body?.label || body?.biaya === undefined) {
    return error('Field wajib: kategori, label, biaya', 400, corsHeaders);
  }

  const newId = `biaya_${nanoid()}`;
  const now = nowIso();
  const updatedBy = req.headers.get('x-user-email') || null;

  // Tentukan urutan otomatis (setelah item terakhir di kategori yang sama)
  const lastRow = await env.DB.prepare(
    'SELECT MAX(urutan) as max_urutan FROM spmb_biaya WHERE kategori = ?'
  ).bind(body.kategori).first<{ max_urutan: number | null }>();
  const nextUrutan = ((lastRow?.max_urutan) ?? 0) + 10;

  await env.DB.prepare(`
    INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, aktif, keterangan, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    newId,
    body.kategori,
    body.no ?? '',
    body.label,
    Number(body.biaya),
    body.satuan ?? null,
    body.is_highlight ? 1 : 0,
    body.is_sub ? 1 : 0,
    body.urutan !== undefined ? Number(body.urutan) : nextUrutan,
    body.aktif !== false ? 1 : 0,
    body.keterangan ?? null,
    updatedBy,
    now
  ).run();

  const created = await env.DB.prepare('SELECT * FROM spmb_biaya WHERE id = ?').bind(newId).first<BiayaRow>();
  return json({ ok: true, data: created }, 201, corsHeaders);
}

// ── PUT update ────────────────────────────────────────────────────────────────
export async function updateSpmbBiaya(
  req: Request,
  env: Env,
  corsHeaders: Headers,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT * FROM spmb_biaya WHERE id = ?').bind(id).first<BiayaRow>();
  if (!existing) return error('Item biaya tidak ditemukan', 404, corsHeaders);

  const body: any = await req.json().catch(() => null);
  if (!body) return error('Payload tidak valid', 400, corsHeaders);

  const updatedBy = req.headers.get('x-user-email') || null;

  await env.DB.prepare(`
    UPDATE spmb_biaya SET
      kategori    = ?,
      no          = ?,
      label       = ?,
      biaya       = ?,
      satuan      = ?,
      is_highlight = ?,
      is_sub      = ?,
      urutan      = ?,
      aktif       = ?,
      keterangan  = ?,
      updated_by  = ?,
      updated_at  = ?
    WHERE id = ?
  `).bind(
    body.kategori    ?? existing.kategori,
    body.no          ?? existing.no,
    body.label       ?? existing.label,
    body.biaya       !== undefined ? Number(body.biaya) : existing.biaya,
    body.satuan      !== undefined ? body.satuan : existing.satuan,
    body.is_highlight !== undefined ? (body.is_highlight ? 1 : 0) : existing.is_highlight,
    body.is_sub      !== undefined ? (body.is_sub ? 1 : 0) : existing.is_sub,
    body.urutan      !== undefined ? Number(body.urutan) : existing.urutan,
    body.aktif       !== undefined ? (body.aktif ? 1 : 0) : existing.aktif,
    body.keterangan  !== undefined ? body.keterangan : existing.keterangan,
    updatedBy,
    nowIso(),
    id
  ).run();

  const updated = await env.DB.prepare('SELECT * FROM spmb_biaya WHERE id = ?').bind(id).first<BiayaRow>();
  return json({ ok: true, data: updated }, 200, corsHeaders);
}

// ── DELETE ────────────────────────────────────────────────────────────────────
export async function deleteSpmbBiaya(
  _req: Request,
  env: Env,
  corsHeaders: Headers,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT id FROM spmb_biaya WHERE id = ?').bind(id).first();
  if (!existing) return error('Item biaya tidak ditemukan', 404, corsHeaders);

  await env.DB.prepare('DELETE FROM spmb_biaya WHERE id = ?').bind(id).run();
  return json({ ok: true, data: { deleted: id } }, 200, corsHeaders);
}

// ── POST bulk reorder ─────────────────────────────────────────────────────────
export async function reorderSpmbBiaya(
  req: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  // Body: { items: [{ id, urutan }] }
  const body: any = await req.json().catch(() => null);
  if (!Array.isArray(body?.items)) return error('Field "items" harus array', 400, corsHeaders);

  const stmts = body.items.map((item: { id: string; urutan: number }) =>
    env.DB.prepare('UPDATE spmb_biaya SET urutan = ? WHERE id = ?').bind(Number(item.urutan), item.id)
  );
  if (stmts.length > 0) await env.DB.batch(stmts);

  return json({ ok: true, data: { updated: stmts.length } }, 200, corsHeaders);
}
