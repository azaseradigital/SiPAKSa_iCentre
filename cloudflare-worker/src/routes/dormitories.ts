/**
 * routes/dormitories.ts
 * Master asrama — D1 table `dormitories` (menggantikan node RTDB `admin_asrama`)
 *
 * GET    /api/dormitories      — daftar asrama (+ okupansi live dari students.dormitory)
 * POST   /api/dormitories      — buat/timpa asrama (cocok id, lalu nama)
 * PATCH  /api/dormitories/:id  — perbarui sebagian field
 * DELETE /api/dormitories/:id  — hapus asrama
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { resolveUserRole, isStaffRole } from '../rbac';

const NON_ASRAMA = ['non asrama', 'non-asrama', 'nonasrama', ''];

async function bolehMenulisAsrama(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers
): Promise<Response | null> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  const caller = await resolveUserRole(env, user);
  if (!isStaffRole(caller.role, caller.position)) {
    return error('Hanya staf atau admin yang dapat mengubah data asrama.', 403, corsHeaders);
  }
  return null;
}

function toCamel(row: any, occupancy?: number) {
  return {
    id: row.id,
    code: row.code ?? '',
    name: row.name,
    musyrif: row.musyrif ?? '',
    capacity: Number(row.capacity ?? 0),
    currentOccupancy: occupancy !== undefined ? occupancy : Number(row.current_occupancy ?? 0),
    isActive: row.is_active === null || row.is_active === undefined ? true : Boolean(row.is_active),
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

const COLUMN: Record<string, string> = {
  code: 'code',
  name: 'name',
  musyrif: 'musyrif',
  capacity: 'capacity',
  currentOccupancy: 'current_occupancy',
  isActive: 'is_active',
};

// ── GET /api/dormitories ────────────────────────────────────────────────────
export async function listDormitories(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const includeInactive = url.searchParams.get('includeInactive') === 'true';

    const query = includeInactive
      ? 'SELECT * FROM dormitories ORDER BY lower(name)'
      : 'SELECT * FROM dormitories WHERE is_active = 1 ORDER BY lower(name)';
    const { results } = await env.DB.prepare(query).all();
    const rows = results || [];

    // Okupansi dihitung langsung dari data santri agar selalu cocok dengan D1.
    let occupancy: Record<string, number> = {};
    try {
      const counts = await env.DB
        .prepare('SELECT dormitory, COUNT(*) AS n FROM students GROUP BY dormitory')
        .all();
      (counts.results || []).forEach((c: any) => {
        // Strip prefix "asrama " agar cocok dengan nama master ("Sa'ad" vs "Asrama Sa'ad")
        const key = String(c.dormitory || '').trim().toLowerCase().replace(/^asrama[\s-]+/, '');
        if (key) occupancy[key] = Number(c.n || 0);
      });
    } catch (countErr: any) {
      console.warn('[listDormitories] occupancy count failed:', countErr?.message);
    }

    const data = rows.map((row: any) => toCamel(row, occupancy[String(row.name || '').trim().toLowerCase().replace(/^asrama[\s-]+/, '')] ?? 0));
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listDormitories] error:', err);
    return error(`Gagal mengambil data asrama: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/dormitories ───────────────────────────────────────────────────
export async function upsertDormitory(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await bolehMenulisAsrama(env, user, corsHeaders);
  if (denied) return denied;

  try {
    const body: any = await request.json();
    const name = String(body?.name ?? '').trim();
    if (!name) return error('name wajib diisi', 400, corsHeaders);
    if (NON_ASRAMA.includes(name.toLowerCase())) return error('Nama asrama tidak valid', 400, corsHeaders);

    let existing: any = null;
    if (body?.id) {
      existing = await env.DB.prepare('SELECT id FROM dormitories WHERE id = ?').bind(String(body.id)).first();
    }
    if (!existing) {
      existing = await env.DB
        .prepare('SELECT id FROM dormitories WHERE lower(name) = lower(?)')
        .bind(name)
        .first();
    }

    const code = String(body?.code ?? name.substring(0, 3)).toUpperCase();
    const capacity = Number.isFinite(Number(body?.capacity)) ? Math.max(0, Math.round(Number(body.capacity))) : 30;
    const musyrif = body?.musyrif === undefined || body?.musyrif === null ? '' : String(body.musyrif);
    const isActive = body?.isActive === undefined ? 1 : (body.isActive ? 1 : 0);

    if (existing) {
      await env.DB
        .prepare(`
          UPDATE dormitories
             SET name = ?, code = ?, musyrif = ?, capacity = ?, is_active = ?,
                 updated_at = datetime('now')
           WHERE id = ?
        `)
        .bind(name, code, musyrif, capacity, isActive, existing.id)
        .run();
      return json({ ok: true, id: existing.id, created: false }, 200, corsHeaders);
    }

    const id = body?.id ? String(body.id) : crypto.randomUUID();
    await env.DB
      .prepare(`
        INSERT INTO dormitories (id, code, name, musyrif, capacity, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      `)
      .bind(id, code, name, musyrif, capacity, isActive)
      .run();

    return json({ ok: true, id, created: true }, 201, corsHeaders);
  } catch (err: any) {
    console.error('[upsertDormitory] error:', err);
    return error(`Gagal menyimpan data asrama: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/dormitories/:id ──────────────────────────────────────────────
export async function updateDormitory(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id?: string
): Promise<Response> {
  const denied = await bolehMenulisAsrama(env, user, corsHeaders);
  if (denied) return denied;
  if (!id) return error('ID asrama diperlukan', 400, corsHeaders);

  try {
    const decodedId = decodeURIComponent(id);
    const existing: any = await env.DB
      .prepare('SELECT id FROM dormitories WHERE id = ? OR lower(name) = lower(?)')
      .bind(decodedId, decodedId)
      .first();
    if (!existing) return error('Asrama tidak ditemukan', 404, corsHeaders);

    const body: any = await request.json();
    const sets: string[] = [];
    const values: (string | number | null)[] = [];

    for (const [key, col] of Object.entries(COLUMN)) {
      if (body[key] === undefined) continue;
      if (col === 'name') {
        const name = String(body[key]).trim();
        if (!name || NON_ASRAMA.includes(name.toLowerCase())) {
          return error('Nama asrama tidak boleh kosong', 400, corsHeaders);
        }
        sets.push(`${col} = ?`);
        values.push(name);
      } else if (col === 'capacity' || col === 'current_occupancy') {
        sets.push(`${col} = ?`);
        values.push(Number.isFinite(Number(body[key])) ? Math.max(0, Math.round(Number(body[key]))) : 0);
      } else if (col === 'is_active') {
        sets.push(`${col} = ?`);
        values.push(body[key] ? 1 : 0);
      } else {
        sets.push(`${col} = ?`);
        values.push(body[key] === null ? '' : String(body[key]));
      }
    }

    if (sets.length === 0) return json({ ok: true, message: 'Tidak ada perubahan' }, 200, corsHeaders);

    sets.push(`updated_at = datetime('now')`);
    values.push(existing.id);

    await env.DB
      .prepare(`UPDATE dormitories SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run();

    return json({ ok: true, id: existing.id, message: 'Data asrama berhasil diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateDormitory] error:', err);
    return error(`Gagal memperbarui data asrama: ${err.message}`, 500, corsHeaders);
  }
}

// ── DELETE /api/dormitories/:id ─────────────────────────────────────────────
export async function deleteDormitory(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id?: string
): Promise<Response> {
  const denied = await bolehMenulisAsrama(env, user, corsHeaders);
  if (denied) return denied;
  if (!id) return error('ID asrama diperlukan', 400, corsHeaders);

  try {
    const decodedId = decodeURIComponent(id);
    const existing = await env.DB
      .prepare('SELECT id FROM dormitories WHERE id = ? OR lower(name) = lower(?)')
      .bind(decodedId, decodedId)
      .first();
    if (!existing) return error('Asrama tidak ditemukan', 404, corsHeaders);

    await env.DB.prepare('DELETE FROM dormitories WHERE id = ?').bind(existing.id).run();
    return json({ ok: true, id: existing.id, deleted: true }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteDormitory] error:', err);
    return error(`Gagal menghapus data asrama: ${err.message}`, 500, corsHeaders);
  }
}
