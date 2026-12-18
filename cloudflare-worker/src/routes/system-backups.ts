/**
 * routes/system-backups.ts
 * Arsip pencadang otomatis pra-operasi destruktif. dulunya tinggal di Firestore
 * `data_backups` (dan rules tidak mengizinkan penulisannya, jadi setiap
 * createBackup() gagal -> flow hapus santri/pelanggaran terkunci "Backup Gagal").
 *
 * GET    /api/system-backups            → daftar metadata cadangan (tanpa payload)
 * GET    /api/system-backups/:id        → satu cadangan lengkap (payload sudah didecode)
 * POST   /api/system-backups            → buat cadangan; server membaca D1, bukan klien
 * POST   /api/system-backups/:id/restore → tulis kembali baris yang HILANG dari D1
 * DELETE /api/system-backups/:id        → hapus satu cadangan
 *
 * Aturan main:
 *  - khusus staf/admin (staffGate), sama seperti endpoint pengguna lainnya.
 *  - restore tidak pernah menimpa data hari ini: INSERT ... ON CONFLICT DO NOTHING.
 *    Pilihan lama (buat salinan baru dengan id acak) akan menggandakan riwayat dan
 *    menaikkan poin santri untuk pelanggaran yang sama, jadi tidak dipertahankan.
 *  - payload di-gzip di Worker lalu disimpan sebagai BLOB; cadangan penuh
 *    (1320 santri + 824 pelanggaran + 1437 absensi) masih satu baris D1.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { staffGate } from './user-profiles';

const MAX_BACKUPS_PER_TYPE = 10;

/**
 * D1 menolak nilai string >100KB (SQLITE_TOOBIG), sementara snapshot penuh
 * (~2.4MB JSON) menjadi ~350KB setelah gzip+base64. Payload therefore disimpan
 * terpecah di `system_backup_chunks` per 80KB.
 */
const CHUNK_SIZE = 80_000;

function chunkText(text: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += CHUNK_SIZE) out.push(text.slice(i, i + CHUNK_SIZE));
  return out;
}

type BackupType = 'violation' | 'student' | 'attendance' | 'all';

const TABLES: Record<Exclude<BackupType, 'all'>, string> = {
  violation: 'pelanggaran',
  student: 'students',
  attendance: 'absensi_santri',
};

interface FilterCriteria {
  studentName?: string;
  violationIds?: string[];
}

// ── util ────────────────────────────────────────────────────────────────────

async function gzipBase64(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (let i = 0; i < buf.length; i += 0x8000) {
    binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function gunzipBase64(b64: string): Promise<string> {
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

/** Kolom nyata sebuah tabel — dipakai supaya restore tidak pernah menulis kolom karangan.
 *  Nama tabel disisipkan langsung karena SQLite tidak menerima bind untuk argumen
 *  tabel-fungsi `pragma_table_info()`; pemanggil sudah melewati `assertTable`. */
async function tableColumns(env: Env, table: string): Promise<string[]> {
  const safe = assertTable(table);
  const { results } = await env.DB.prepare(`SELECT name FROM pragma_table_info('${safe}')`).all();
  return (results || []).map((r: any) => String(r.name));
}

/** Nama tabel & kolom di-allowlist dari konstanta di atas; nilai di-bind. */
function assertTable(name: string): string {
  const allowed = [...Object.values(TABLES), 'system_backups'];
  if (!allowed.includes(name)) throw new Error(`Tabel tidak dikenal: ${name}`);
  return name;
}

async function snapshotRows(
  env: Env,
  kind: Exclude<BackupType, 'all'>,
  filter?: FilterCriteria
): Promise<any[]> {
  const table = assertTable(TABLES[kind]);
  const nameCol = kind === 'student' ? 'nama' : 'nama_santri';
  let sql = `SELECT * FROM ${table}`;
  const params: any[] = [];
  const clauses: string[] = [];

  if (kind === 'violation') clauses.push('is_deleted = 0');
  if (filter?.violationIds?.length && kind === 'violation') {
    const ids = filter.violationIds.slice(0, 500).filter(Boolean);
    if (ids.length) {
      clauses.push(`id IN (${ids.map(() => '?').join(',')})`);
      params.push(...ids);
    }
  }
  if (filter?.studentName) {
    clauses.push(`LOWER(TRIM(${nameCol})) = LOWER(TRIM(?))`);
    params.push(filter.studentName);
  }
  if (clauses.length) sql += ` WHERE ${clauses.join(' AND ')}`;
  sql += ' LIMIT 20000';

  const { results } = await env.DB.prepare(sql).bind(...params).all();
  return (results || []) as any[];
}

function toResponseShape(row: any) {
  return {
    backupId: row.id,
    type: row.type,
    collections: safeParseArray(row.collections),
    totalItems: row.total_items,
    triggerUser: row.trigger_user,
    triggerAction: row.trigger_action,
    createdAt: row.created_at,
    payloadBytes: row.payload_bytes,
  };
}

function safeParseArray(s: any): string[] {
  try { const v = JSON.parse(String(s ?? '[]')); return Array.isArray(v) ? v : []; } catch { return []; }
}

async function resolvePayload(env: Env, backupId: string): Promise<any> {
  const { results } = await env.DB.prepare(
    'SELECT data FROM system_backup_chunks WHERE backup_id = ? ORDER BY idx ASC'
  ).bind(backupId).all();
  const parts = (results || []).map((r: any) => String(r.data));
  if (!parts.length) return null;
  try { return JSON.parse(await gunzipBase64(parts.join(''))); } catch { return null; }
}

// ── POST /api/system-backups ────────────────────────────────────────────────

export async function createSystemBackup(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;

  let body: { type?: BackupType; filterCriteria?: FilterCriteria; triggerUser?: string; triggerAction?: string };
  try { body = await request.json(); } catch { return error('Body JSON tidak valid', 400, corsHeaders); }

  const type = (body.type || 'all') as BackupType;
  if (!['violation', 'student', 'attendance', 'all'].includes(type)) {
    return error(`Tipe cadangan tidak dikenal: ${body.type}`, 400, corsHeaders);
  }
  const kinds: Exclude<BackupType, 'all'>[] = type === 'all'
    ? ['violation', 'student', 'attendance']
    : [type as Exclude<BackupType, 'all'>];

  try {
    const payload: Record<string, any> = {};
    const collections: string[] = [];
    let totalItems = 0;
    for (const kind of kinds) {
      const rows = await snapshotRows(env, kind, body.filterCriteria);
      payload[kind] = rows;
      collections.push(TABLES[kind]);
      totalItems += rows.length;
    }

    const jsonText = JSON.stringify(payload);
    const gz = await gzipBase64(jsonText);
    const parts = chunkText(gz);
    const backupId = `backup_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    const now = new Date().toISOString();

    const stmts = [
      env.DB.prepare(
        `INSERT INTO system_backups (id, type, collections, total_items, trigger_user, trigger_action, created_at, payload_chunks, payload_bytes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        backupId, type, JSON.stringify(collections), totalItems,
        body.triggerUser ?? user?.email ?? null, body.triggerAction ?? null,
        now, parts.length, jsonText.length
      ),
    ];
    parts.forEach((part, idx) => {
      stmts.push(env.DB.prepare(
        'INSERT INTO system_backup_chunks (backup_id, idx, data) VALUES (?, ?, ?)'
      ).bind(backupId, idx, part));
    });
    await env.DB.batch(stmts);

    // Pangkas: simpan MAX_BACKUPS_PER_TYPE terbaru per tipe, seperti perilaku lama.
    const stale = await env.DB.prepare(
      `SELECT id FROM system_backups WHERE type = ? AND id NOT IN (
         SELECT id FROM system_backups WHERE type = ? ORDER BY created_at DESC LIMIT ?
       )`
    ).bind(type, type, MAX_BACKUPS_PER_TYPE).all<any>();
    const staleIds = (stale.results || []).map((r: any) => r.id);
    if (staleIds.length) {
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM system_backup_chunks WHERE backup_id IN (${staleIds.map(() => '?').join(',')})`).bind(...staleIds),
        env.DB.prepare(`DELETE FROM system_backups WHERE id IN (${staleIds.map(() => '?').join(',')})`).bind(...staleIds),
      ]);
    }

    return json({ ok: true, data: { backupId, totalItems, collections, type, createdAt: now } }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[createSystemBackup] error:', err);
    return error(`Gagal membuat cadangan: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/system-backups ─────────────────────────────────────────────────

export async function listSystemBackups(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  const type = new URL(request.url).searchParams.get('type')?.trim();
  try {
    let sql = 'SELECT id, type, collections, total_items, trigger_user, trigger_action, created_at, payload_bytes FROM system_backups';
    const params: any[] = [];
    if (type) { sql += ' WHERE type = ?'; params.push(type); }
    sql += ' ORDER BY created_at DESC LIMIT 200';
    const { results } = await env.DB.prepare(sql).bind(...params).all();
    const data = (results || []).map((r: any) => toResponseShape(r));
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listSystemBackups] error:', err);
    return error(`Gagal membaca daftar cadangan: ${err.message}`, 500, corsHeaders);
  }
}

export async function getSystemBackup(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  try {
    const row = await env.DB.prepare('SELECT * FROM system_backups WHERE id = ?').bind(id).first<any>();
    if (!row) return error('Cadangan tidak ditemukan', 404, corsHeaders);
    const payload = await resolvePayload(env, id);
    return json({ ok: true, data: { ...toResponseShape(row), data: payload } }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[getSystemBackup] error:', err);
    return error(`Gagal membaca cadangan: ${err.message}`, 500, corsHeaders);
  }
}

export async function deleteSystemBackup(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  try {
    const [chunkRes, rowRes] = await env.DB.batch([
      env.DB.prepare('DELETE FROM system_backup_chunks WHERE backup_id = ?').bind(id),
      env.DB.prepare('DELETE FROM system_backups WHERE id = ?').bind(id),
    ]);
    return json({
      ok: true,
      deleted: rowRes.meta.changes,
      chunksRemoved: chunkRes.meta.changes,
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteSystemBackup] error:', err);
    return error(`Gagal menghapus cadangan: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/system-backups/:id/restore ────────────────────────────────────

/**
 * Kembalikan hanya baris yang sudah tidak ada di D1. Baris yang masih ada tidak
 * disentuh: data hari ini selalu lebih benar daripada salinan lama.
 */
export async function restoreSystemBackup(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  try {
    const row = await env.DB.prepare('SELECT * FROM system_backups WHERE id = ?').bind(id).first<any>();
    if (!row) return error('Cadangan tidak ditemukan', 404, corsHeaders);
    const payload = await resolvePayload(env, id);
    if (!payload) return error('Isi cadangan tidak dapat dibaca', 500, corsHeaders);

    const buckets: Array<[Exclude<BackupType, 'all'>, any[]]> = [];
    if (payload.violation || payload.pelanggaran) buckets.push(['violation', payload.violation || []]);
    if (payload.student || payload.students) buckets.push(['student', payload.student || payload.students || []]);
    if (payload.attendance || payload.absensi) buckets.push(['attendance', payload.attendance || payload.absensi || []]);
    if (row.type === 'all' && !buckets.length) {
      // bentuk lama: { violations, students, attendance }
      if (payload.violations) buckets.push(['violation', payload.violations]);
      if (payload.students) buckets.push(['student', payload.students]);
      if (payload.attendance) buckets.push(['attendance', payload.attendance]);
    }
    if (Array.isArray(payload) && row.type !== 'all') buckets.push([row.type as Exclude<BackupType, 'all'>, payload]);

    let restored = 0;
    let skipped = 0;
    const perKind: Record<string, number> = {};
    for (const [kind, rows] of buckets) {
      const table = assertTable(TABLES[kind]);
      const cols = await tableColumns(env, table);
      for (const raw of rows || []) {
        const entry = raw && typeof raw === 'object' ? raw as Record<string, any> : null;
        if (!entry || !entry.id) { skipped++; continue; }
        const keep = cols.filter((c) => Object.prototype.hasOwnProperty.call(entry, c));
        if (!keep.includes('id')) { skipped++; continue; }
        const values = keep.map((c) => (typeof entry[c] === 'object' && entry[c] !== null ? JSON.stringify(entry[c]) : entry[c]));
        const res = await env.DB.prepare(
          `INSERT INTO ${table} (${keep.join(', ')}) VALUES (${keep.map(() => '?').join(', ')})
           ON CONFLICT(id) DO NOTHING`
        ).bind(...values).run();
        if (res.meta.changes > 0) { restored++; perKind[kind] = (perKind[kind] || 0) + 1; } else skipped++;
      }
    }
    return json({
      ok: true,
      restored,
      skipped,
      perKind,
      message: `${restored} baris dipulihkan, ${skipped} baris dilewati (sudah ada di D1)`,
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[restoreSystemBackup] error:', err);
    return error(`Gagal memulihkan cadangan: ${err.message}`, 500, corsHeaders);
  }
}
