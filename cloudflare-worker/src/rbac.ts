/**
 * rbac.ts
 * Penentuan peran pemanggil di sisi server.
 *
 * Kenapa tidak dari token: `DecodedToken.role` datang dari custom claim Firebase
 * Auth, dan sesi aplikasi ini tidak men-set claim tersebut. Sumber peran yang
 * benar adalah profil di D1 — queried dengan pola UNION yang sama seperti
 * routes/supervision.ts, karena sebagian staf sync-nya ada di `authorized_staff`
 * atau `admin_users`, bukan hanya di `users`.
 */

import { Env } from './types';
import type { DecodedToken } from './auth';

export const ADMIN_ROLES = ['admin', 'super_admin'];

export const STAFF_ROLES = [
  'admin', 'super_admin', 'kepala_sekolah', 'kesiswaan', 'kurikulum', 'tu',
  'guru', 'wali_kelas', 'guru_tahfidz', 'musyrif', 'admin_asrama', 'staff',
  'petugas_monitor',
];

/** Jabatan (bahasa manusia) -> slug role, agar penulis tetap lolos bila kolom
 *  `role` kosong tapi `position` sudah jelas. */
const POSITION_TO_ROLE: Record<string, string> = {
  'super admin': 'super_admin',
  'admin': 'admin',
  'admin asrama': 'admin_asrama',
  'kepala sekolah': 'kepala_sekolah',
  'kesiswaan': 'kesiswaan',
  'kurikulum': 'kurikulum',
  'wali kelas': 'wali_kelas',
  'guru tahfizh': 'guru_tahfidz',
  'guru tahfidz': 'guru_tahfidz',
  'guru': 'guru',
  'musyrif': 'musyrif',
  'musyrifah': 'musyrif',
  'tu': 'tu',
  'tata usaha': 'tu',
  'petugas monitor': 'petugas_monitor',
};

export interface CallerRole {
  role: string;
  position: string;
  institution: string;
}

export async function resolveUserRole(
  env: Env,
  user: DecodedToken
): Promise<CallerRole> {
  const email = (user.email || '').toLowerCase().trim();

  const { results } = await env.DB
    .prepare(`
      SELECT role, position, institution FROM users
      WHERE (uid = ? OR LOWER(email) = ?) AND is_active = 1
      UNION ALL
      SELECT role, position, institution FROM admin_users WHERE LOWER(email) = ? AND is_active = 1
      UNION ALL
      SELECT role, position, institution FROM authorized_staff WHERE LOWER(email) = ? OR auth_uid = ?
    `)
    .bind(user.uid, email, email, email, user.uid)
    .all<Record<string, unknown>>();

  const rows = (results || []) as Record<string, unknown>[];

  // Ambil baris pertama yang punya role/jabatan bermakna.
  let role = '';
  let position = '';
  let institution = '';
  for (const row of rows) {
    const r = String(row?.role || '').toLowerCase().trim();
    const p = String(row?.position || '').toLowerCase().trim();
    if (!institution) institution = String(row?.institution || '').trim();
    if (!role && (STAFF_ROLES.includes(r) || ADMIN_ROLES.includes(r))) role = r;
    if (!position && p) position = p;
  }
  if (!role) role = String(rows[0]?.role || '').toLowerCase().trim();

  // Failsafe: jika role masih "viewer" (default saat create akun staf), coba
  // upgrade ke role yang sesuai berdasarkan field position yang sudah benar.
  // Ini menangkap akun staf yang belum ter-migrate oleh migration 072.
  if (role === 'viewer' && position) {
    const derived = POSITION_TO_ROLE[position] || '';
    if (STAFF_ROLES.includes(derived)) role = derived;
  }

  return { role, position, institution };
}

export function isAdminRole(role: string, position: string): boolean {
  return ADMIN_ROLES.includes(role)
    || ADMIN_ROLES.includes(position)
    || ADMIN_ROLES.includes(POSITION_TO_ROLE[position] || '');
}

/** Guru, musyrif, TU, kepsek, admin — siapa pun yang boleh mencatat data asrama. */
export function isStaffRole(role: string, position: string): boolean {
  const slug = POSITION_TO_ROLE[position] || '';
  return STAFF_ROLES.includes(role)
    || STAFF_ROLES.includes(position)
    || STAFF_ROLES.includes(slug)
    || isAdminRole(role, position);
}

/**
 * Pengurus / Bendahara Yayasan — pengawas lintas lembaga dengan akses
 * supervisi hanya-baca. Tidak termasuk STAFF_ROLES karena tidak mencatat
 * presensi/izin sendiri.
 */
export function isYayasanRole(role: string, position: string, tokenRole?: string): boolean {
  const values = [role, position, tokenRole || '']
    .map(value => (value || '').toLowerCase().trim())
    .filter(Boolean);
  return values.some(value => value.includes('yayasan'));
}
