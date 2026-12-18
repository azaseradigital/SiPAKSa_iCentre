/**
 * rolesConfig.ts — Single source of truth untuk semua role & jabatan sistem SiPAKSa.
 *
 * SEMUA file lain harus import dari sini. Jangan hardcode role string di tempat lain.
 */

// ─── Tipe Utama ─────────────────────────────────────────────────────────────

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'admin_asrama'
  | 'kepala_sekolah'
  | 'kesiswaan'
  | 'kurikulum'
  | 'keuangan'
  | 'wali_kelas'
  | 'guru_tahfidz'
  | 'guru'
  | 'musyrif'
  | 'tu'
  | 'petugas_monitor'
  | 'penguji'
  | 'pengurus_yayasan'
  | 'ortu'          // canonical — wali_santri di DB dinormalisasi ke ini
  | 'viewer'
  | 'user';         // default sementara sebelum role ditentukan

export type UserPosition =
  | 'Super Admin'
  | 'Admin'
  | 'Admin Asrama'
  | 'Kepala Sekolah'
  | 'Kesiswaan'
  | 'Kurikulum'
  | 'Keuangan'
  | 'Wali Kelas'
  | 'Guru Tahfizh'
  | 'Guru'
  | 'Musyrif'
  | 'TU'
  | 'Petugas Monitor'
  | 'Penguji'
  | 'Pengurus Yayasan'
  | 'Wali Santri'
  | 'Lainnya';

// ─── Daftar Role (untuk dropdown & UI) ──────────────────────────────────────

export interface RoleOption {
  value: UserRole;
  label: string;
  color: string;
}

export const ROLE_OPTIONS: RoleOption[] = [
  { value: 'super_admin',     label: 'Super Admin',     color: 'bg-amber-600' },
  { value: 'admin',           label: 'Admin',           color: 'bg-red-500' },
  { value: 'admin_asrama',    label: 'Admin Asrama',    color: 'bg-emerald-500' },
  { value: 'kepala_sekolah',  label: 'Kepala Sekolah',  color: 'bg-purple-500' },
  { value: 'kesiswaan',       label: 'Kesiswaan',       color: 'bg-violet-500' },
  { value: 'kurikulum',       label: 'Kurikulum',       color: 'bg-sky-500' },
  { value: 'keuangan',        label: 'Keuangan',        color: 'bg-amber-500' },
  { value: 'wali_kelas',      label: 'Wali Kelas',      color: 'bg-emerald-600' },
  { value: 'guru_tahfidz',    label: 'Guru Tahfizh',    color: 'bg-teal-500' },
  { value: 'guru',            label: 'Guru',            color: 'bg-blue-500' },
  { value: 'musyrif',         label: 'Musyrif',         color: 'bg-pink-500' },
  { value: 'tu',              label: 'TU',              color: 'bg-slate-500' },
  { value: 'petugas_monitor', label: 'Petugas Monitor', color: 'bg-orange-500' },
  { value: 'penguji',         label: 'Penguji',         color: 'bg-teal-600' },
  { value: 'pengurus_yayasan', label: 'Pengurus Yayasan', color: 'bg-indigo-600' },
  { value: 'ortu',            label: 'Wali Santri',     color: 'bg-green-500' },
  { value: 'viewer',          label: 'Viewer',          color: 'bg-gray-500' },
];

// ─── Daftar Jabatan (untuk dropdown & UI) ───────────────────────────────────

export const POSITION_OPTIONS: UserPosition[] = [
  'Super Admin',
  'Admin',
  'Admin Asrama',
  'Kepala Sekolah',
  'Kesiswaan',
  'Kurikulum',
  'Keuangan',
  'Guru Tahfizh',
  'Guru',
  'Musyrif',
  'Wali Kelas',
  'TU',
  'Petugas Monitor',
  'Penguji',
  'Pengurus Yayasan',
  'Wali Santri',
  'Lainnya',
];

// ─── Role yang termasuk "admin users" (sync ke admin_users RTDB) ─────────────

export const ADMIN_ROLES: UserRole[] = [
  'super_admin',
  'admin',
  'admin_asrama',
  'kepala_sekolah',
  'kesiswaan',
  'kurikulum',
  'keuangan',
  'wali_kelas',
  'guru_tahfidz',
  'guru',
  'musyrif',
  'tu',
  'petugas_monitor',
  'penguji',
  'pengurus_yayasan',
];

// ─── Mapping Jabatan → Role ──────────────────────────────────────────────────

/**
 * Menghasilkan role berdasarkan jabatan (position).
 * Digunakan saat registrasi dan import data staf.
 */
export function getRoleFromPosition(position?: string): UserRole {
  if (!position) return 'user';
  const p = position.toLowerCase().trim();

  if (p.includes('super admin') || p === 'super_admin')   return 'super_admin';
  if (p === 'admin')                                        return 'admin';
  if (p.includes('admin asrama') || p === 'admin_asrama')  return 'admin_asrama';
  if (p.includes('kepala sekolah') || p.includes('kepsek')) return 'kepala_sekolah';
  if (p.includes('kesiswaan'))                              return 'kesiswaan';
  if (p.includes('kurikulum'))                              return 'kurikulum';
  if (p.includes('keuangan'))                               return 'keuangan';
  if (p.includes('wali kelas') || p === 'wali_kelas')      return 'wali_kelas';
  if (p.includes('tahfizh') || p.includes('tahfidz'))       return 'guru_tahfidz';
  if (p.includes('musyrif'))                                return 'musyrif';
  if (p.includes('petugas monitor') || p === 'petugas_monitor') return 'petugas_monitor';
  if (p.includes('tu') || p.includes('tata usaha'))         return 'tu';
  if (p.includes('penguji'))                                return 'penguji';
  if (p.includes('yayasan') || p === 'pengurus_yayasan')    return 'pengurus_yayasan';
  if (p.includes('wali santri') || p === 'wali_santri')     return 'ortu';
  if (p.includes('guru'))                                   return 'guru';

  return 'user';
}

// ─── Normalisasi role dari DB ────────────────────────────────────────────────

/**
 * Normalisasi role yang disimpan di database ke canonical role.
 * - 'wali_santri' → 'ortu'  (alias lama)
 * - 'teacher' → 'guru'       (alias lama dari securityManager)
 * - 'staff'   → 'tu'         (alias lama dari securityManager)
 * - variasi role Yayasan → 'pengurus_yayasan'
 */
export function normalizeRole(role?: string): UserRole {
  if (!role) return 'user';
  const normalized = role.toLowerCase().trim();
  switch (normalized) {
    case 'wali_santri': return 'ortu';
    case 'teacher':     return 'guru';
    case 'staff':       return 'tu';
    case 'pengurus yayasan':
    case 'yayasan':     return 'pengurus_yayasan';
    default:            return (normalized as UserRole);
  }
}

// ─── Helper: label & warna role ─────────────────────────────────────────────

export function getRoleLabel(role: string): string {
  return ROLE_OPTIONS.find(r => r.value === role)?.label ?? role;
}

export function getRoleColor(role: string): string {
  return ROLE_OPTIONS.find(r => r.value === role)?.color ?? 'bg-gray-500';
}

// ─── Hirarki akses (semakin tinggi index = semakin luas akses) ──────────────

export const ROLE_HIERARCHY: UserRole[] = [
  'viewer',
  'user',
  'ortu',
  'pengurus_yayasan',
  'petugas_monitor',
  'musyrif',
  'admin_asrama',
  'tu',
  'penguji',
  'guru',
  'guru_tahfidz',
  'wali_kelas',
  'kurikulum',
  'keuangan',
  'kesiswaan',
  'kepala_sekolah',
  'admin',
  'super_admin',
];

/**
 * Apakah role A setidaknya memiliki level yang sama dengan role B.
 */
export function hasRoleLevel(roleA: string, minRole: UserRole): boolean {
  const idxA = ROLE_HIERARCHY.indexOf(roleA as UserRole);
  const idxB = ROLE_HIERARCHY.indexOf(minRole);
  return idxA >= idxB;
}

/**
 * Role yang diizinkan mengakses Berkas & Arsip Sanksi Santri (Rahasia).
 * Hanya: super_admin, admin, kepala_sekolah, kesiswaan.
 */
export function canAccessArsipSanksi(
  role: string | null | undefined,
  roles: string[] = [],
  positions: string[] = []
): boolean {
  const allowedRoles = ['super_admin', 'admin', 'kepala_sekolah', 'kesiswaan'];
  const r = (role || '').toLowerCase().trim();
  
  if (allowedRoles.includes(r)) return true;
  if (roles.some(item => allowedRoles.includes(item.toLowerCase().trim()))) return true;
  
  // Position / Jabatan checking
  const allowedPositions = ['super admin', 'admin', 'kepala sekolah', 'kesiswaan', 'mudir', 'kepala mta', 'kepala smaita', 'kepala smpita', 'kepala sdita'];
  if (positions.some(p => {
    const pl = (p || '').toLowerCase();
    return allowedPositions.some(ap => pl.includes(ap));
  })) return true;

  return false;
}
