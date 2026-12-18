/**
 * routes/staff.ts
 * CRUD endpoints untuk authorized_staff, admin_users, dan users
 *
 * GET    /api/staff            — list all authorized staff
 * GET    /api/staff/:id        — detail authorized staff
 * POST   /api/staff            — tambah authorized staff baru
 * PATCH  /api/staff/:id        — update authorized staff
 * DELETE /api/staff/:id        — hapus authorized staff
 *
 * GET    /api/admin-users      — list all admin users & permissions
 * GET    /api/users/:id        — get profile user by UID/email
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { canReadProfile } from './user-profiles';

export interface StaffRow {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  position?: string | null;
  institution?: string | null;
  duty_location?: string | null;
  gender?: string | null;
  phone_number?: string | null;
  niy?: string | null;
  auth_uid?: string | null;
  assigned_class?: string | null;
  assigned_lembaga?: string | null;
  assigned_halaqah_id?: string | null;
  assigned_halaqah_name?: string | null;
  assigned_halaqah_ids_json?: string | null;
  assigned_dormitory?: string | null;
  source?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

function formatStaffRow(row: any, includePrivate = true) {
  let halaqahIds: string[] | undefined = undefined;
  if (row.assigned_halaqah_ids_json) {
    try {
      halaqahIds = JSON.parse(row.assigned_halaqah_ids_json);
    } catch {
      // ignore
    }
  }

  const formatted: Record<string, any> = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role || undefined,
    position: row.position || undefined,
    institution: row.institution || undefined,
    dutyLocation: row.duty_location || undefined,
    gender: row.gender || undefined,
    assignedClass: row.assigned_class || undefined,
    assignedLembaga: row.assigned_lembaga || undefined,
    assignedHalaqahId: row.assigned_halaqah_id || undefined,
    assignedHalaqahName: row.assigned_halaqah_name || undefined,
    assignedHalaqahIds: halaqahIds,
    assignedDormitory: row.assigned_dormitory || undefined,
    source: row.source || 'd1',
    status: row.status || 'aktif',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  // NIY, nomor HP, dan uid login hanya untuk pemanggil yang sudah login.
  // GET /api/staff sendiri tetap publik (halaman login butuh cek keanggotaan staf),
  // tetapi tidak lagi menyetorkan identitas kepegawaian ke pengunjung anonim —
  // field inilah yang dipakai sebagai kode pendaftaran, jadi tidak boleh bocor.
  if (includePrivate) {
    formatted.phoneNumber = row.phone_number || undefined;
    formatted.niy = row.niy || undefined;
    formatted.authUid = row.auth_uid || undefined;
  }

  return formatted;
}

// ── GET /api/staff ──────────────────────────────────────────────────────────
// NIY/no. HP/auth_uid hanya untuk akun yang login. `x-api-key` TIDAK ikut membuka
// daftar ini: sejak 2026-10-24 kunci itu adalah kredensial baca data santri yang
// dipegang pihak luar, dan dulu pemboratnya adalah "kunci = boleh menulis".
export async function listStaff(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user?: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const search = url.searchParams.get('search')?.trim().toLowerCase();
  const institution = url.searchParams.get('institution')?.trim();
  const position = url.searchParams.get('position')?.trim();
  const email = url.searchParams.get('email')?.trim().toLowerCase();
  const status = url.searchParams.get('status')?.trim().toLowerCase();

  let query = 'SELECT * FROM authorized_staff WHERE 1=1';
  const params: any[] = [];

  if (email) {
    query += ' AND LOWER(email) = ?';
    params.push(email);
  }
  if (institution) {
    query += ' AND LOWER(institution) = LOWER(?)';
    params.push(institution);
  }
  if (position) {
    query += ' AND LOWER(position) LIKE ?';
    params.push(`%${position.toLowerCase()}%`);
  }
  if (search) {
    query += ' AND (LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(position) LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (status && status !== 'all') {
    query += ' AND LOWER(status) = ?';
    params.push(status);
  } else if (!status) {
    query += " AND (status IS NULL OR LOWER(status) != 'nonaktif')";
  }

  query += ' ORDER BY name ASC';

  try {
    const { results } = await env.DB.prepare(query).bind(...params).all();
    const data = (results || []).map((row: any) => formatStaffRow(row, Boolean(user)));
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.warn('[listStaff] D1 error (fallback to client Firestore):', err.message);
    return json({ ok: false, error: err.message, data: [], d1_limited: true }, 200, corsHeaders);
  }
}

// ── GET /api/staff/:id ──────────────────────────────────────────────────────
export async function getStaff(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const row = await env.DB.prepare(
      'SELECT * FROM authorized_staff WHERE id = ? OR LOWER(email) = ? LIMIT 1'
    ).bind(id, id.toLowerCase()).first();

    if (!row) {
      return error('Staff tidak ditemukan', 404, corsHeaders);
    }

    return json({ ok: true, data: formatStaffRow(row, Boolean(user)) }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[getStaff] error:', err);
    return error(`Gagal mengambil detail staff: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/staff ─────────────────────────────────────────────────────────
export async function createStaff(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null
): Promise<Response> {
  try {
    const body: any = await request.json();
    if (!body.name || !body.email) {
      return error('Nama dan email wajib diisi', 400, corsHeaders);
    }

    const id = body.id || `staff_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const now = new Date().toISOString();
    const email = String(body.email).toLowerCase().trim();
    const authUid: string | null = body.authUid || null;

    const halaqahIdsJson = body.assignedHalaqahIds
      ? JSON.stringify(Array.isArray(body.assignedHalaqahIds) ? body.assignedHalaqahIds : Object.values(body.assignedHalaqahIds))
      : null;

    // Satu orang = satu baris. "Tambah akun" di panel admin memanggil endpoint ini
    // untuk staf yang umumnya sudah ada hasil impor RTDB, jadi pencarian kembar
    // dilakukan lebih dulu (id / auth_uid / email) supaya tidak melahirkan baris
    // kedua dengan role kosong yang kemudian dibaca duluan oleh GET /api/staff.
    const existing = await env.DB.prepare(`
      SELECT * FROM authorized_staff
      WHERE id = ?
         OR (? IS NOT NULL AND auth_uid = ?)
         OR LOWER(email) = ?
      ORDER BY (role IS NULL OR TRIM(role) = '') ASC, created_at ASC
      LIMIT 1
    `).bind(id, authUid, authUid, email).first();

    if (existing) {
      // Hanya nilai yang benar-benar dikirim yang menimpa; role lama tidak boleh
      // terhapus karena permintaan ini tidak menyertainya.
      const pick = (incoming: any, current: any) =>
        incoming === undefined || incoming === null || String(incoming).trim() === ''
          ? current
          : incoming;

      const nextRole = pick(body.role, existing.role);
      const nextStatus = existing.status === 'keluar'
        ? existing.status
        : pick(body.status, 'aktif');

      await env.DB.prepare(`
        UPDATE authorized_staff SET
          name = ?, email = ?, role = ?, position = ?, institution = ?,
          duty_location = ?, gender = ?, phone_number = ?, niy = ?, auth_uid = ?,
          assigned_class = ?, assigned_lembaga = ?, assigned_halaqah_id = ?,
          assigned_halaqah_name = ?, assigned_halaqah_ids_json = ?,
          assigned_dormitory = ?, status = ?, updated_at = ?
        WHERE id = ?
      `).bind(
        pick(body.name, existing.name),
        email,
        nextRole,
        pick(body.position, existing.position),
        pick(body.institution, existing.institution),
        pick(body.dutyLocation, existing.duty_location),
        pick(body.gender, existing.gender),
        pick(body.phoneNumber, existing.phone_number),
        pick(body.niy, existing.niy),
        pick(authUid, existing.auth_uid),
        pick(body.assignedClass, existing.assigned_class),
        pick(body.assignedLembaga, existing.assigned_lembaga),
        pick(body.assignedHalaqahId, existing.assigned_halaqah_id),
        pick(body.assignedHalaqahName, existing.assigned_halaqah_name),
        pick(halaqahIdsJson, existing.assigned_halaqah_ids_json),
        pick(body.assignedDormitory, existing.assigned_dormitory),
        nextStatus,
        now,
        existing.id
      ).run();

      return json({
        ok: true,
        message: 'Staff sudah terdaftar, datanya diperbarui',
        id: existing.id,
        merged: true,
      }, 200, corsHeaders);
    }

    await env.DB.prepare(`
      INSERT INTO authorized_staff (
        id, name, email, role, position, institution, duty_location, gender,
        phone_number, niy, auth_uid, assigned_class, assigned_lembaga,
        assigned_halaqah_id, assigned_halaqah_name, assigned_halaqah_ids_json,
        assigned_dormitory, source, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      body.name,
      email,
      body.role || null,
      body.position || null,
      body.institution || null,
      body.dutyLocation || null,
      body.gender || null,
      body.phoneNumber || null,
      body.niy || null,
      authUid,
      body.assignedClass || null,
      body.assignedLembaga || null,
      body.assignedHalaqahId || null,
      body.assignedHalaqahName || null,
      halaqahIdsJson,
      body.assignedDormitory || null,
      body.source || 'api_create',
      body.status || 'aktif',
      now,
      now
    ).run();

    return json({ ok: true, message: 'Staff berhasil ditambahkan', id }, 201, corsHeaders);
  } catch (err: any) {
    console.error('[createStaff] error:', err);
    return error(`Gagal menambahkan staff: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/staff/:id ────────────────────────────────────────────────────
export async function updateStaff(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const body: any = await request.json();
    const updates: string[] = [];
    const values: any[] = [];

    if (body.name !== undefined) { updates.push('name = ?'); values.push(body.name); }
    if (body.email !== undefined) { updates.push('email = ?'); values.push(body.email.toLowerCase().trim()); }
    if (body.role !== undefined) { updates.push('role = ?'); values.push(body.role); }
    if (body.position !== undefined) { updates.push('position = ?'); values.push(body.position); }
    if (body.institution !== undefined) { updates.push('institution = ?'); values.push(body.institution); }
    if (body.dutyLocation !== undefined) { updates.push('duty_location = ?'); values.push(body.dutyLocation); }
    if (body.gender !== undefined) { updates.push('gender = ?'); values.push(body.gender); }
    if (body.phoneNumber !== undefined) { updates.push('phone_number = ?'); values.push(body.phoneNumber); }
    if (body.niy !== undefined) { updates.push('niy = ?'); values.push(body.niy); }
    if (body.assignedClass !== undefined) { updates.push('assigned_class = ?'); values.push(body.assignedClass); }
    if (body.assignedLembaga !== undefined) { updates.push('assigned_lembaga = ?'); values.push(body.assignedLembaga); }
    if (body.assignedHalaqahId !== undefined) { updates.push('assigned_halaqah_id = ?'); values.push(body.assignedHalaqahId); }
    if (body.assignedHalaqahName !== undefined) { updates.push('assigned_halaqah_name = ?'); values.push(body.assignedHalaqahName); }
    if (body.assignedHalaqahIds !== undefined) {
      updates.push('assigned_halaqah_ids_json = ?');
      values.push(JSON.stringify(body.assignedHalaqahIds));
    }
    if (body.assignedDormitory !== undefined) { updates.push('assigned_dormitory = ?'); values.push(body.assignedDormitory); }
    if (body.authUid !== undefined) { updates.push('auth_uid = ?'); values.push(body.authUid); }
    if (body.status !== undefined) { updates.push('status = ?'); values.push(body.status); }

    if (updates.length === 0) {
      return json({ ok: true, message: 'Tidak ada perubahan' }, 200, corsHeaders);
    }

    updates.push("updated_at = datetime('now')");
    values.push(id);

    await env.DB.prepare(`UPDATE authorized_staff SET ${updates.join(', ')} WHERE id = ?`).bind(...values).run();
    return json({ ok: true, message: 'Staff berhasil diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateStaff] error:', err);
    return error(`Gagal memperbarui staff: ${err.message}`, 500, corsHeaders);
  }
}

// ── DELETE /api/staff/:id ───────────────────────────────────────────────────
export async function deleteStaff(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const decodedId = decodeURIComponent(id);
    await env.DB.prepare('DELETE FROM authorized_staff WHERE id = ?1 OR LOWER(email) = LOWER(?1) OR niy = ?1').bind(decodedId).run();
    return json({ ok: true, message: 'Staff berhasil dihapus' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteStaff] error:', err);
    return error(`Gagal menghapus staff: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/staff/verify-claim ────────────────────────────────────────────
/**
 * Pendaftaran mandiri staf (halaman /register) wajib membuktikan identitas di
 * server sebelum akun terbentuk. Kodenya NIY atau nomor HP yang tersimpan di
 * baris kepegawaian orang itu — kedua field ini tidak lagi dikirim ke pengunjung
 * anonim, jadi hanya pemilik data (atau admin pemegang daftar resmi) yang tahu.
 */
function digitsOnly(value: any): string {
  return String(value || '').replace(/\D/g, '');
}

export async function verifyStaffClaim(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>
): Promise<Response> {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return error('Permintaan tidak valid', 400, corsHeaders);
  }

  const email = String(body?.email || '').toLowerCase().trim();
  const code = digitsOnly(body?.kode);
  if (!email.includes('@') || code.length < 6) {
    return error('Email dan kode pendaftaran wajib diisi', 400, corsHeaders);
  }

  try {
    const row: any = await env.DB.prepare(`
      SELECT * FROM authorized_staff
      WHERE LOWER(email) = ? AND (status IS NULL OR LOWER(status) NOT IN ('nonaktif','keluar'))
      LIMIT 1
    `).bind(email).first();

    if (!row) {
      return error('Email Anda tidak terdaftar sebagai staf. Minta admin menambahkannya lewat menu Data Kepegawaian.', 404, corsHeaders);
    }

    const niy = digitsOnly(row.niy);
    const phone = digitsOnly(row.phone_number);
    if (!niy && !phone) {
      return error('Data kepegawaian Anda belum punya NIY atau nomor HP, jadi belum bisa mendaftar sendiri. Silakan minta admin dibuatkan akun login.', 403, corsHeaders);
    }

    const cocok = (niy.length >= 6 && niy === code) || (phone.length >= 9 && phone === code);
    if (!cocok) {
      return error('Kode pendaftaran tidak cocok dengan data kepegawaian Anda.', 403, corsHeaders);
    }

    return json({
      ok: true,
      data: {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role || undefined,
        position: row.position || undefined,
        institution: row.institution || undefined,
        dutyLocation: row.duty_location || undefined,
        gender: row.gender || undefined,
        assignedClass: row.assigned_class || undefined,
        assignedLembaga: row.assigned_lembaga || undefined,
        assignedHalaqahId: row.assigned_halaqah_id || undefined,
        assignedHalaqahName: row.assigned_halaqah_name || undefined,
        assignedDormitory: row.assigned_dormitory || undefined,
      },
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[verifyStaffClaim] error:', err);
    return error(`Gagal memverifikasi kode pendaftaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/admin-users ────────────────────────────────────────────────────
export async function listAdminUsers(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null
): Promise<Response> {
  try {
    const { results } = await env.DB.prepare('SELECT * FROM admin_users ORDER BY name ASC').all();
    const data = (results || []).map((row: any) => {
      let positions = [];
      let permissions = [];
      let asramaAccess = [];
      try { if (row.positions_json) positions = JSON.parse(row.positions_json); } catch {}
      try { if (row.permissions_json) permissions = JSON.parse(row.permissions_json); } catch {}
      try { if (row.asrama_access_json) asramaAccess = JSON.parse(row.asrama_access_json); } catch {}

      return {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        position: row.position,
        institution: row.institution,
        niy: row.niy,
        phoneNumber: row.phone_number,
        isActive: Boolean(row.is_active),
        positions,
        permissions,
        asramaAccess,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.warn('[listAdminUsers] D1 error (fallback to client Firestore):', err.message);
    return json({ ok: false, error: err.message, data: [], d1_limited: true }, 200, corsHeaders);
  }
}

// ── GET /api/users/:id ──────────────────────────────────────────────────────
export async function getUserProfile(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  // Gerbang baca: dulu handler ini membuka profil untuk permintaan tanpa token,
  // sehingga email mana pun bisa ditukar menjadi data pribadi. Setara aturan
  // Firestore lama: pemilik akun atau staf. Bukan pemilik → 404 (bukan 403)
  // supaya keberadaan akun tidak bisa di-enumerasi.
  if (!await canReadProfile(env, user, id)) {
    // Cast `as any` mengikuti pola lama file ini: helper error() mengharapkan
    // Headers sementara parameter bertipe Record<string, string>.
    return error('User tidak ditemukan', user?.uid ? 404 : 401, corsHeaders as any);
  }
  try {
    const row = await env.DB.prepare(
      'SELECT * FROM users WHERE uid = ? OR LOWER(email) = ? LIMIT 1'
    ).bind(id, id.toLowerCase()).first();

    if (!row) {
      return error('User tidak ditemukan', 404, corsHeaders);
    }

    let santriIds = [];
    try { if (row.santri_ids_json) santriIds = JSON.parse(row.santri_ids_json as string); } catch {}

    // Profil lossless (pengganti doc Firestore `users`) — dimigrasi 2026-10-11.
    let profile: Record<string, any> = {};
    try { profile = JSON.parse((row.raw_json as string) || '{}'); } catch {}

    return json({
      ok: true,
      data: {
        uid: row.uid,
        email: row.email,
        name: row.name,
        displayName: row.display_name,
        role: row.role,
        institution: row.institution,
        position: row.position,
        phoneNumber: row.phone_number,
        gender: row.gender,
        santriId: row.santri_id,
        santriIds,
        isActive: Boolean(row.is_active),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        profile,
      }
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[getUserProfile] error:', err);
    return error(`Gagal mengambil data user: ${err.message}`, 500, corsHeaders);
  }
}
