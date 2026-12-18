/**
 * routes/violation-types.ts
 * Master jenis pelanggaran — D1 table `violation_types`
 *
 * GET    /api/violation-types        — daftar (query: search)
 * POST   /api/violation-types        — simpan (cocok dulu berdasar id, lalu nama)
 * PATCH  /api/violation-types/:id    — perbarui sebagian field
 * DELETE /api/violation-types/:id    — hapus
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

const MAX_POINTS = 100;

const COLUMN: Record<string, string> = {
  name: 'name',
  points: 'points',
  icon: 'icon',
  isPredefined: 'is_predefined',
};

function toCamel(row: any) {
  return {
    id: row.id,
    name: row.name,
    points: row.points,
    icon: row.icon ?? null,
    isPredefined: Boolean(row.is_predefined),
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? null,
  };
}

function clampPoints(value: any): number {
  const n = Number(value);
  if (Number.isNaN(n)) return 1;
  return Math.min(MAX_POINTS, Math.max(0, Math.round(n)));
}

// ── GET /api/violation-types ────────────────────────────────────────────────
export async function listViolationTypes(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const search = url.searchParams.get('search')?.trim().toLowerCase();

    const { results } = await env.DB
      .prepare('SELECT * FROM violation_types ORDER BY lower(name)')
      .all();

    let data = (results || []).map(toCamel);
    if (search) {
      data = data.filter((d: any) => String(d.name || '').toLowerCase().includes(search));
    }

    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listViolationTypes] error:', err);
    return error(`Gagal mengambil jenis pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/violation-types ───────────────────────────────────────────────
export async function upsertViolationType(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null
): Promise<Response> {
  try {
    const body: any = await request.json();
    const name = String(body?.name ?? '').trim();
    if (!name) return error('name wajib diisi', 400, corsHeaders);

    const points = clampPoints(body?.points ?? 1);
    const icon = body?.icon === undefined || body?.icon === null ? null : String(body.icon);
    const isPredefined = body?.isPredefined ? 1 : 0;

    // Celah duplikat: id diberikan → pakai id, jika tidak ada cocokkan nama.
    let existing: any = null;
    if (body?.id) {
      existing = await env.DB
        .prepare('SELECT id FROM violation_types WHERE id = ?')
        .bind(String(body.id))
        .first();
    }
    if (!existing) {
      existing = await env.DB
        .prepare('SELECT id FROM violation_types WHERE lower(name) = lower(?)')
        .bind(name)
        .first();
    }

    if (existing) {
      await env.DB
        .prepare(`
          UPDATE violation_types
             SET name = ?, points = ?,
                 icon = COALESCE(?, icon),
                 is_predefined = ?,
                 updated_at = datetime('now')
           WHERE id = ?
        `)
        .bind(name, points, icon, isPredefined, existing.id)
        .run();

      return json({ ok: true, id: existing.id, created: false }, 200, corsHeaders);
    }

    const id = body?.id ? String(body.id) : crypto.randomUUID();
    await env.DB
      .prepare(`
        INSERT INTO violation_types (id, name, points, icon, is_predefined, created_at)
        VALUES (?, ?, ?, ?, ?, datetime('now'))
      `)
      .bind(id, name, points, icon, isPredefined)
      .run();

    return json({ ok: true, id, created: true }, 201, corsHeaders);
  } catch (err: any) {
    console.error('[upsertViolationType] error:', err);
    return error(`Gagal menyimpan jenis pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/violation-types/:id ──────────────────────────────────────────
export async function updateViolationType(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null,
  id?: string
): Promise<Response> {
  if (!id) return error('ID jenis pelanggaran diperlukan', 400, corsHeaders);
  try {
    const existing = await env.DB
      .prepare('SELECT id FROM violation_types WHERE id = ?')
      .bind(id)
      .first();
    if (!existing) return error('Jenis pelanggaran tidak ditemukan', 404, corsHeaders);

    const body: any = await request.json();
    const sets: string[] = [];
    const values: (string | number | null)[] = [];

    for (const [key, col] of Object.entries(COLUMN)) {
      if (body[key] === undefined) continue;
      if (col === 'points') {
        sets.push(`${col} = ?`);
        values.push(clampPoints(body[key]));
      } else if (col === 'is_predefined') {
        sets.push(`${col} = ?`);
        values.push(body[key] ? 1 : 0);
      } else if (col === 'name') {
        const name = String(body[key]).trim();
        if (!name) return error('name tidak boleh kosong', 400, corsHeaders);
        sets.push(`${col} = ?`);
        values.push(name);
      } else {
        sets.push(`${col} = ?`);
        values.push(body[key] === null ? null : String(body[key]));
      }
    }

    if (sets.length === 0) return error('Tidak ada field yang diupdate', 400, corsHeaders);

    sets.push(`updated_at = datetime('now')`);
    values.push(id);

    await env.DB
      .prepare(`UPDATE violation_types SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run();

    return json({ ok: true, id, message: 'Jenis pelanggaran berhasil diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateViolationType] error:', err);
    return error(`Gagal memperbarui jenis pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── DELETE /api/violation-types/:id ─────────────────────────────────────────
export async function deleteViolationType(
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null,
  id?: string
): Promise<Response> {
  if (!id) return error('ID jenis pelanggaran diperlukan', 400, corsHeaders);
  try {
    const existing = await env.DB
      .prepare('SELECT id FROM violation_types WHERE id = ?')
      .bind(id)
      .first();
    if (!existing) return error('Jenis pelanggaran tidak ditemukan', 404, corsHeaders);

    await env.DB.prepare('DELETE FROM violation_types WHERE id = ?').bind(id).run();
    return json({ ok: true, id, deleted: true }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteViolationType] error:', err);
    return error(`Gagal menghapus jenis pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}
