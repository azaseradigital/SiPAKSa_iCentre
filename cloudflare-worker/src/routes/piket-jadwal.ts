/**
 * routes/piket-jadwal.ts
 *
 * Jadwal Piket Petugas — Cloudflare D1 (bukan Firestore)
 *
 * GET    /api/piket-jadwal                 → bundle { lokasis, shifts, guruOverrides, jadwals }
 * GET    /api/piket-jadwal/hari-ini        → roster petugas hari ini (+ lokasi/shift)
 * GET    /api/piket-jadwal/audit           → log audit (limit 100)
 *
 * POST   /api/piket-jadwal/lokasi
 * PUT    /api/piket-jadwal/lokasi/:id
 * DELETE /api/piket-jadwal/lokasi/:id
 *
 * POST   /api/piket-jadwal/shift
 * PUT    /api/piket-jadwal/shift/:id
 * DELETE /api/piket-jadwal/shift/:id
 *
 * PUT    /api/piket-jadwal/guru/:id        → override aktif/mapel/kelas
 * DELETE /api/piket-jadwal/guru/:id
 *
 * POST   /api/piket-jadwal/jadwal
 * PUT    /api/piket-jadwal/jadwal/:id
 * DELETE /api/piket-jadwal/jadwal/:id
 * POST   /api/piket-jadwal/jadwal/replace  → hapus semua + insert batch (auto-gen / import)
 *
 * POST   /api/piket-jadwal/audit
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

function uid(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

function dayNameId(d = new Date()): string {
  const names = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return names[d.getDay()];
}

async function ensureTables(env: Env): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS piket_lokasi (
        id TEXT PRIMARY KEY, nama TEXT NOT NULL, jenis TEXT NOT NULL DEFAULT 'Luar',
        warna TEXT NOT NULL DEFAULT 'blue',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS piket_shift (
        id TEXT PRIMARY KEY, nama TEXT NOT NULL, jam_mulai TEXT NOT NULL, jam_selesai TEXT NOT NULL,
        lokasi_ids_json TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS piket_guru_override (
        id TEXT PRIMARY KEY, aktif INTEGER NOT NULL DEFAULT 1, mapel TEXT, kelas TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS piket_jadwal (
        id TEXT PRIMARY KEY, semester TEXT NOT NULL DEFAULT '1',
        tahun_ajaran TEXT NOT NULL DEFAULT '2026/2027', hari TEXT NOT NULL,
        shift_id TEXT NOT NULL, lokasi_id TEXT NOT NULL, guru_id TEXT NOT NULL,
        partner_id TEXT, status TEXT NOT NULL DEFAULT 'aktif', keterangan TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_piket_jadwal_hari ON piket_jadwal(hari)`),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS piket_audit_logs (
        id TEXT PRIMARY KEY, action TEXT NOT NULL, details_json TEXT,
        user_name TEXT, user_id TEXT, description TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`),
  ]);
}

function mapLokasi(row: any) {
  return {
    id: row.id,
    nama: row.nama,
    jenis: row.jenis,
    warna: row.warna,
  };
}

function mapShift(row: any) {
  let lokasi_ids: string[] | undefined;
  try {
    if (row.lokasi_ids_json) lokasi_ids = JSON.parse(row.lokasi_ids_json);
  } catch { /* ignore */ }
  return {
    id: row.id,
    nama: row.nama,
    jam_mulai: row.jam_mulai,
    jam_selesai: row.jam_selesai,
    lokasi_ids,
  };
}

function mapJadwal(row: any) {
  return {
    id: row.id,
    semester: row.semester,
    tahun_ajaran: row.tahun_ajaran,
    hari: row.hari,
    shift_id: row.shift_id,
    lokasi_id: row.lokasi_id,
    guru_id: row.guru_id,
    partner_id: row.partner_id || undefined,
    status: row.status || 'aktif',
    keterangan: row.keterangan || undefined,
  };
}

function mapGuruOverride(row: any) {
  return {
    id: row.id,
    aktif: Number(row.aktif) !== 0,
    mapel: row.mapel || undefined,
    kelas: row.kelas || undefined,
  };
}

async function writeAudit(
  env: Env,
  user: DecodedToken | null | undefined,
  action: string,
  details: unknown,
  description?: string
) {
  try {
    await env.DB.prepare(
      `INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      uid(),
      action,
      JSON.stringify(details ?? {}),
      user?.email || 'system',
      user?.uid || null,
      description || null,
      nowIso()
    ).run();
  } catch (e) {
    console.warn('[piket-jadwal] audit failed', e);
  }
}

export async function handlePiketJadwal(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null | undefined,
  id?: string,
  action?: string
): Promise<Response> {
  const method = request.method.toUpperCase();

  try {
    await ensureTables(env);

    // GET /api/piket-jadwal  → full bundle
    if (!id && method === 'GET') {
      const [lokasis, shifts, overrides, jadwals] = await Promise.all([
        env.DB.prepare(`SELECT * FROM piket_lokasi ORDER BY nama`).all(),
        env.DB.prepare(`SELECT * FROM piket_shift ORDER BY jam_mulai`).all(),
        env.DB.prepare(`SELECT * FROM piket_guru_override`).all(),
        env.DB.prepare(`SELECT * FROM piket_jadwal ORDER BY hari, shift_id`).all(),
      ]);
      const guruOverrides: Record<string, ReturnType<typeof mapGuruOverride>> = {};
      for (const row of overrides.results || []) {
        const m = mapGuruOverride(row);
        guruOverrides[m.id] = m;
      }
      return json({
        ok: true,
        data: {
          lokasis: (lokasis.results || []).map(mapLokasi),
          shifts: (shifts.results || []).map(mapShift),
          guruOverrides,
          jadwals: (jadwals.results || []).map(mapJadwal),
        },
      }, 200, corsHeaders);
    }

    // GET /api/piket-jadwal/hari-ini
    if (id === 'hari-ini' && method === 'GET') {
      const url = new URL(request.url);
      const hari = (url.searchParams.get('hari') || dayNameId()).trim();
      const jadwalRes = await env.DB.prepare(
        `SELECT * FROM piket_jadwal WHERE status = 'aktif' AND lower(hari) = lower(?) ORDER BY shift_id`
      ).bind(hari).all();
      const [lokasis, shifts] = await Promise.all([
        env.DB.prepare(`SELECT * FROM piket_lokasi`).all(),
        env.DB.prepare(`SELECT * FROM piket_shift`).all(),
      ]);
      const lokasiMap = new Map((lokasis.results || []).map((r: any) => [r.id, mapLokasi(r)]));
      const shiftMap = new Map((shifts.results || []).map((r: any) => [r.id, mapShift(r)]));
      const rows = (jadwalRes.results || []).map((row: any) => {
        const j = mapJadwal(row);
        return {
          ...j,
          lokasi: lokasiMap.get(j.lokasi_id) || null,
          shift: shiftMap.get(j.shift_id) || null,
        };
      });
      return json({ ok: true, data: { hari, jadwals: rows } }, 200, corsHeaders);
    }

    // GET /api/piket-jadwal/audit
    if (id === 'audit' && method === 'GET') {
      const res = await env.DB.prepare(
        `SELECT * FROM piket_audit_logs ORDER BY created_at DESC LIMIT 100`
      ).all();
      const data = (res.results || []).map((r: any) => ({
        id: r.id,
        action: r.action,
        details: (() => { try { return JSON.parse(r.details_json || '{}'); } catch { return {}; } })(),
        user: r.user_name,
        userId: r.user_id,
        description: r.description,
        timestamp: r.created_at,
      }));
      return json({ ok: true, data }, 200, corsHeaders);
    }

    // POST /api/piket-jadwal/audit
    if (id === 'audit' && method === 'POST') {
      const body = await request.json() as any;
      await writeAudit(env, user, body.action || 'NOTE', body.details, body.description);
      return json({ ok: true, data: { saved: true } }, 200, corsHeaders);
    }

    // ── lokasi ──
    if (id === 'lokasi') {
      if (method === 'POST') {
        const body = await request.json() as any;
        const newId = body.id || uid();
        await env.DB.prepare(
          `INSERT INTO piket_lokasi (id, nama, jenis, warna, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
        ).bind(newId, body.nama, body.jenis || 'Luar', body.warna || 'blue', nowIso(), nowIso()).run();
        await writeAudit(env, user, 'ADD_LOKASI', { id: newId, ...body });
        return json({ ok: true, data: { id: newId } }, 201, corsHeaders);
      }
      if (action && method === 'PUT') {
        const body = await request.json() as any;
        await env.DB.prepare(
          `UPDATE piket_lokasi SET nama = COALESCE(?, nama), jenis = COALESCE(?, jenis),
           warna = COALESCE(?, warna), updated_at = ? WHERE id = ?`
        ).bind(body.nama ?? null, body.jenis ?? null, body.warna ?? null, nowIso(), action).run();
        return json({ ok: true, data: { id: action } }, 200, corsHeaders);
      }
      if (action && method === 'DELETE') {
        await env.DB.prepare(`DELETE FROM piket_lokasi WHERE id = ?`).bind(action).run();
        return json({ ok: true, data: { id: action, deleted: true } }, 200, corsHeaders);
      }
    }

    // ── shift ──
    if (id === 'shift') {
      if (method === 'POST') {
        const body = await request.json() as any;
        const newId = body.id || uid();
        await env.DB.prepare(
          `INSERT INTO piket_shift (id, nama, jam_mulai, jam_selesai, lokasi_ids_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          newId, body.nama, body.jam_mulai, body.jam_selesai,
          body.lokasi_ids ? JSON.stringify(body.lokasi_ids) : null,
          nowIso(), nowIso()
        ).run();
        await writeAudit(env, user, 'ADD_SHIFT', { id: newId, ...body });
        return json({ ok: true, data: { id: newId } }, 201, corsHeaders);
      }
      if (action && method === 'PUT') {
        const body = await request.json() as any;
        await env.DB.prepare(
          `UPDATE piket_shift SET
            nama = COALESCE(?, nama),
            jam_mulai = COALESCE(?, jam_mulai),
            jam_selesai = COALESCE(?, jam_selesai),
            lokasi_ids_json = CASE WHEN ? IS NOT NULL THEN ? ELSE lokasi_ids_json END,
            updated_at = ?
           WHERE id = ?`
        ).bind(
          body.nama ?? null,
          body.jam_mulai ?? null,
          body.jam_selesai ?? null,
          body.lokasi_ids !== undefined ? 1 : null,
          body.lokasi_ids !== undefined ? JSON.stringify(body.lokasi_ids) : null,
          nowIso(),
          action
        ).run();
        return json({ ok: true, data: { id: action } }, 200, corsHeaders);
      }
      if (action && method === 'DELETE') {
        await env.DB.prepare(`DELETE FROM piket_shift WHERE id = ?`).bind(action).run();
        return json({ ok: true, data: { id: action, deleted: true } }, 200, corsHeaders);
      }
    }

    // ── guru override ──
    if (id === 'guru' && action) {
      if (method === 'PUT') {
        const body = await request.json() as any;
        const aktif = body.aktif === false || body.aktif === 0 || body.aktif === 'false' ? 0 : 1;
        await env.DB.prepare(
          `INSERT INTO piket_guru_override (id, aktif, mapel, kelas, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             aktif = excluded.aktif,
             mapel = COALESCE(excluded.mapel, piket_guru_override.mapel),
             kelas = COALESCE(excluded.kelas, piket_guru_override.kelas),
             updated_at = excluded.updated_at`
        ).bind(action, aktif, body.mapel ?? null, body.kelas ?? null, nowIso()).run();
        return json({ ok: true, data: { id: action } }, 200, corsHeaders);
      }
      if (method === 'DELETE') {
        await env.DB.prepare(`DELETE FROM piket_guru_override WHERE id = ?`).bind(action).run();
        return json({ ok: true, data: { id: action, deleted: true } }, 200, corsHeaders);
      }
    }

    // ── jadwal ──
    if (id === 'jadwal') {
      // POST /api/piket-jadwal/jadwal/replace
      if (action === 'replace' && method === 'POST') {
        const body = await request.json() as { jadwals?: any[] };
        const list = Array.isArray(body.jadwals) ? body.jadwals : [];
        const existing = await env.DB.prepare(`SELECT id FROM piket_jadwal`).all();
        const stmts: D1PreparedStatement[] = [];
        for (const row of existing.results || []) {
          stmts.push(env.DB.prepare(`DELETE FROM piket_jadwal WHERE id = ?`).bind((row as any).id));
        }
        for (const j of list) {
          const newId = j.id || uid();
          stmts.push(env.DB.prepare(
            `INSERT INTO piket_jadwal
              (id, semester, tahun_ajaran, hari, shift_id, lokasi_id, guru_id, partner_id, status, keterangan, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            newId,
            j.semester || '1',
            j.tahun_ajaran || '2026/2027',
            j.hari,
            j.shift_id,
            j.lokasi_id,
            j.guru_id,
            j.partner_id || null,
            j.status || 'aktif',
            j.keterangan || null,
            nowIso(),
            nowIso()
          ));
        }
        if (stmts.length) await env.DB.batch(stmts);
        await writeAudit(env, user, 'REPLACE_JADWAL', { count: list.length }, `Replace ${list.length} jadwal`);
        return json({ ok: true, data: { saved: list.length } }, 200, corsHeaders);
      }

      if (method === 'POST' && !action) {
        const body = await request.json() as any;
        const newId = body.id || uid();
        await env.DB.prepare(
          `INSERT INTO piket_jadwal
            (id, semester, tahun_ajaran, hari, shift_id, lokasi_id, guru_id, partner_id, status, keterangan, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          newId,
          body.semester || '1',
          body.tahun_ajaran || '2026/2027',
          body.hari,
          body.shift_id,
          body.lokasi_id,
          body.guru_id,
          body.partner_id || null,
          body.status || 'aktif',
          body.keterangan || null,
          nowIso(),
          nowIso()
        ).run();
        await writeAudit(env, user, 'ADD_JADWAL', { ...body, id: newId });
        return json({ ok: true, data: { id: newId } }, 201, corsHeaders);
      }

      if (action && method === 'PUT') {
        const body = await request.json() as any;
        await env.DB.prepare(
          `UPDATE piket_jadwal SET
            semester = COALESCE(?, semester),
            tahun_ajaran = COALESCE(?, tahun_ajaran),
            hari = COALESCE(?, hari),
            shift_id = COALESCE(?, shift_id),
            lokasi_id = COALESCE(?, lokasi_id),
            guru_id = COALESCE(?, guru_id),
            partner_id = CASE WHEN ? IS NOT NULL THEN ? ELSE partner_id END,
            status = COALESCE(?, status),
            keterangan = COALESCE(?, keterangan),
            updated_at = ?
           WHERE id = ?`
        ).bind(
          body.semester ?? null,
          body.tahun_ajaran ?? null,
          body.hari ?? null,
          body.shift_id ?? null,
          body.lokasi_id ?? null,
          body.guru_id ?? null,
          body.partner_id !== undefined ? 1 : null,
          body.partner_id !== undefined ? (body.partner_id || null) : null,
          body.status ?? null,
          body.keterangan ?? null,
          nowIso(),
          action
        ).run();
        await writeAudit(env, user, 'UPDATE_JADWAL', { id: action, ...body });
        return json({ ok: true, data: { id: action } }, 200, corsHeaders);
      }

      if (action && method === 'DELETE') {
        await env.DB.prepare(`DELETE FROM piket_jadwal WHERE id = ?`).bind(action).run();
        await writeAudit(env, user, 'DELETE_JADWAL', { id: action });
        return json({ ok: true, data: { id: action, deleted: true } }, 200, corsHeaders);
      }
    }

    return error('Endpoint /api/piket-jadwal tidak ditemukan', 404, corsHeaders);
  } catch (err) {
    console.error('[piket-jadwal] error:', err);
    return error(`Gagal memproses jadwal piket: ${(err as Error).message}`, 500, corsHeaders);
  }
}
