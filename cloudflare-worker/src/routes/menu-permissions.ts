/**
 * menu-permissions.ts
 * CRUD endpoint untuk aturan akses menu per route per role.
 *
 * GET    /api/menu-permissions           → list semua rule aktif
 * GET    /api/menu-permissions/:route    → detail satu rule (route url-encoded)
 * PUT    /api/menu-permissions/:route    → upsert rule (buat atau update)
 * DELETE /api/menu-permissions/:route    → hapus rule (kembali ke statis)
 * POST   /api/menu-permissions/bulk      → upsert banyak sekaligus
 *
 * Tiap rule memuat `allowed_users` (whitelist per guru, aditif) dan
 * `denied_users` (cabut akses per guru, menang atas role & whitelist).
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

interface MenuPermissionRow {
  id: string;
  route: string;
  label: string;
  group_label: string;
  allowed_roles: string;          // JSON string
  exclude_institutions: string;   // JSON string
  allowed_users?: string | null;  // JSON string
  denied_users?: string | null;   // JSON string
  is_active: number;
  updated_by: string | null;
  updated_at: string;
}

interface MenuPermissionPayload {
  route: string;
  label: string;
  group_label?: string;
  allowed_roles: string[];
  exclude_institutions?: string[];
  allowed_users?: string[];
  denied_users?: string[];
  is_active?: boolean;
}

const MENU_PERMISSION_ADMIN_ROLES = new Set(['admin', 'super_admin', 'superadmin']);
const MENU_PERMISSION_ADMIN_POSITIONS = new Set(['admin', 'super admin', 'super_admin']);

/**
 * Menu permissions menentukan visibilitas dan akses lintas aplikasi, sehingga
 * perubahan hanya boleh dilakukan oleh Admin/Super Admin yang terdaftar di D1.
 * Jangan percaya role/header yang berasal dari browser.
 */
async function requireMenuPermissionAdmin(
  user: DecodedToken | null,
  env: Env,
  corsHeaders: Headers
): Promise<Response | null> {
  if (!user?.email) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const email = user.email.toLowerCase();
    const { results } = await env.DB.prepare(`
      SELECT role, position FROM users
      WHERE (uid = ? OR LOWER(email) = ?) AND is_active = 1
      UNION ALL
      SELECT role, position FROM admin_users WHERE LOWER(email) = ? AND is_active = 1
      UNION ALL
      SELECT role, position FROM authorized_staff
      WHERE LOWER(email) = ?
    `).bind(user.uid, email, email, email).all<{ role: string | null; position: string | null }>();

    const isAuthorized = (results || []).some(profile => {
      const role = (profile.role || '').toLowerCase().trim();
      const position = (profile.position || '').toLowerCase().trim();
      return MENU_PERMISSION_ADMIN_ROLES.has(role) || MENU_PERMISSION_ADMIN_POSITIONS.has(position);
    });

    if (!isAuthorized) return error('Forbidden: Hanya Admin atau Super Admin yang dapat mengubah akses menu', 403, corsHeaders);
    return null;
  } catch (err) {
    console.error('[menu-permissions] gagal memverifikasi otorisasi:', err);
    return error('Gagal memverifikasi otorisasi akses menu', 500, corsHeaders);
  }
}

// ── Helper: normalisasi route jadi ID ────────────────────────────────────────
function routeToId(route: string): string {
  // Gunakan route itu sendiri sebagai id (strip leading slash, replace / with -)
  return route.replace(/^\//, '').replace(/\//g, '--') || 'root';
}

// ── Auto-migration: pastikan kolom allowed_users & denied_users ada di D1 ─────
let _columnChecked = false;
async function ensureMenuPermissionColumns(env: Env): Promise<void> {
  if (_columnChecked) return;
  try {
    const info = await env.DB.prepare(`PRAGMA table_info(menu_permissions)`).all<{ name: string }>();
    const existing = new Set((info.results || []).map(col => col.name));
    if (!existing.has('allowed_users')) {
      await env.DB.prepare(`ALTER TABLE menu_permissions ADD COLUMN allowed_users TEXT NOT NULL DEFAULT '[]'`).run();
    }
    if (!existing.has('denied_users')) {
      await env.DB.prepare(`ALTER TABLE menu_permissions ADD COLUMN denied_users TEXT NOT NULL DEFAULT '[]'`).run();
    }
    _columnChecked = true;
  } catch (err) {
    console.warn('[menu-permissions] gagal verifikasi kolom akses menu:', err);
  }
}

// ── List semua rule ──────────────────────────────────────────────────────────
export async function listMenuPermissions(
  _req: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  await ensureMenuPermissionColumns(env);
  const rows = await env.DB.prepare(
    `SELECT * FROM menu_permissions ORDER BY group_label, label`
  ).all<MenuPermissionRow>();

  const data = (rows.results || []).map(deserialize);
  const headers = new Headers(corsHeaders);
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  return json({ ok: true, data }, 200, headers);
}

// ── Get satu rule berdasarkan route ─────────────────────────────────────────
export async function getMenuPermission(
  _req: Request,
  env: Env,
  corsHeaders: Headers,
  routeParam: string
): Promise<Response> {
  await ensureMenuPermissionColumns(env);
  const route = decodeURIComponent(routeParam);
  const row = await env.DB.prepare(
    `SELECT * FROM menu_permissions WHERE route = ?`
  ).bind(route).first<MenuPermissionRow>();

  if (!row) return error('Rule tidak ditemukan', 404, corsHeaders);
  const headers = new Headers(corsHeaders);
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  return json({ ok: true, data: deserialize(row) }, 200, headers);
}

// ── Upsert satu rule ─────────────────────────────────────────────────────────
export async function upsertMenuPermission(
  req: Request,
  env: Env,
  corsHeaders: Headers,
  routeParam: string,
  user: DecodedToken | null
): Promise<Response> {
  const authorizationError = await requireMenuPermissionAdmin(user, env, corsHeaders);
  if (authorizationError) return authorizationError;
  await ensureMenuPermissionColumns(env);

  const route = decodeURIComponent(routeParam);

  let body: MenuPermissionPayload;
  try {
    body = await req.json() as MenuPermissionPayload;
  } catch {
    return error('Body JSON tidak valid', 400, corsHeaders);
  }

  if (!body.label) return error('Field "label" wajib diisi', 400, corsHeaders);
  if (!Array.isArray(body.allowed_roles) || body.allowed_roles.length === 0) {
    return error('Field "allowed_roles" harus array tidak kosong', 400, corsHeaders);
  }

  const id = routeToId(route);
  const now = new Date().toISOString();

  const updatedBy = user?.email || user?.uid || null;

  await env.DB.prepare(`
    INSERT INTO menu_permissions (id, route, label, group_label, allowed_roles, exclude_institutions, allowed_users, denied_users, is_active, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(route) DO UPDATE SET
      label               = excluded.label,
      group_label         = excluded.group_label,
      allowed_roles       = excluded.allowed_roles,
      exclude_institutions = excluded.exclude_institutions,
      allowed_users       = excluded.allowed_users,
      denied_users        = excluded.denied_users,
      is_active           = excluded.is_active,
      updated_by          = excluded.updated_by,
      updated_at          = excluded.updated_at
  `).bind(
    id,
    route,
    body.label,
    body.group_label || '',
    JSON.stringify(body.allowed_roles),
    JSON.stringify(body.exclude_institutions || []),
    JSON.stringify(body.allowed_users || []),
    JSON.stringify(body.denied_users || []),
    body.is_active === false ? 0 : 1,
    updatedBy,
    now
  ).run();

  const updated = await env.DB.prepare(
    `SELECT * FROM menu_permissions WHERE route = ?`
  ).bind(route).first<MenuPermissionRow>();

  return json({ ok: true, data: deserialize(updated!) }, 200, corsHeaders);
}

// ── Bulk upsert ───────────────────────────────────────────────────────────────
export async function bulkUpsertMenuPermissions(
  req: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const authorizationError = await requireMenuPermissionAdmin(user, env, corsHeaders);
  if (authorizationError) return authorizationError;
  await ensureMenuPermissionColumns(env);

  let items: MenuPermissionPayload[];
  try {
    const body = await req.json() as { items: MenuPermissionPayload[] };
    items = body.items;
  } catch {
    return error('Body JSON tidak valid', 400, corsHeaders);
  }

  if (!Array.isArray(items) || items.length === 0) {
    return error('Field "items" harus array tidak kosong', 400, corsHeaders);
  }

  const updatedBy = user?.email || user?.uid || null;
  const now = new Date().toISOString();

  const stmts = items.map(item =>
    env.DB.prepare(`
      INSERT INTO menu_permissions (id, route, label, group_label, allowed_roles, exclude_institutions, allowed_users, denied_users, is_active, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(route) DO UPDATE SET
        label               = excluded.label,
        group_label         = excluded.group_label,
        allowed_roles       = excluded.allowed_roles,
        exclude_institutions = excluded.exclude_institutions,
        allowed_users       = excluded.allowed_users,
        denied_users        = excluded.denied_users,
        is_active           = excluded.is_active,
        updated_by          = excluded.updated_by,
        updated_at          = excluded.updated_at
    `).bind(
      routeToId(item.route),
      item.route,
      item.label,
      item.group_label || '',
      JSON.stringify(item.allowed_roles),
      JSON.stringify(item.exclude_institutions || []),
      JSON.stringify(item.allowed_users || []),
      JSON.stringify(item.denied_users || []),
      item.is_active === false ? 0 : 1,
      updatedBy,
      now
    )
  );

  await env.DB.batch(stmts);

  return json({ ok: true, data: { updated: items.length } }, 200, corsHeaders);
}

// ── Hapus satu rule (kembali ke permission statis) ────────────────────────────
export async function deleteMenuPermission(
  _req: Request,
  env: Env,
  corsHeaders: Headers,
  routeParam: string,
  user: DecodedToken | null
): Promise<Response> {
  const authorizationError = await requireMenuPermissionAdmin(user, env, corsHeaders);
  if (authorizationError) return authorizationError;
  await ensureMenuPermissionColumns(env);

  const route = decodeURIComponent(routeParam);
  await env.DB.prepare(`DELETE FROM menu_permissions WHERE route = ?`).bind(route).run();
  return json({ ok: true, data: { deleted: route } }, 200, corsHeaders);
}

// ── Deserialize row dari DB ───────────────────────────────────────────────────
function deserialize(row: MenuPermissionRow) {
  return {
    id: row.id,
    route: row.route,
    label: row.label,
    group_label: row.group_label,
    allowed_roles: safeParseJson<string[]>(row.allowed_roles, ['all']),
    exclude_institutions: safeParseJson<string[]>(row.exclude_institutions, []),
    allowed_users: safeParseJson<string[]>(row.allowed_users || '[]', []),
    denied_users: safeParseJson<string[]>(row.denied_users || '[]', []),
    is_active: row.is_active === 1,
    updated_by: row.updated_by,
    updated_at: row.updated_at,
  };
}

function safeParseJson<T>(str: string, fallback: T): T {
  try { return JSON.parse(str) as T; } catch { return fallback; }
}
