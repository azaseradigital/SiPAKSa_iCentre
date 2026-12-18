/**
 * izinPtkAccess.ts
 *
 * Hak akses Izin PTK:
 * - /izin-ptk          → formulir pengajuan, khusus akun staf (PTK).
 * - /izin-ptk-yayasan  → rekap lintas lembaga, baca-saja untuk Pengurus
 *   Yayasan, Kepala Sekolah, Admin, dan TU.
 *
 * Aturan yang sama ditegakkan Worker (cloudflare-worker/src/routes/izin-ptk.ts
 * + rbac.ts), jadi membuka URL langsung pun tetap aman.
 */

import {
  userRoleValues,
  isStaffAdminValue,
  isKepsekValue,
  isYayasanValue,
} from '@/lib/roleMatch';
import type { RoleContext } from '@/lib/roleMatch';

export const IZIN_PTK_MONITOR_ROUTE = '/izin-ptk-yayasan';
export const IZIN_PTK_MONITOR_LABEL = 'Rekap Izin PTK';

/**
 * Role/jabatan yang dianggap staf oleh Worker (rbac.ts STAFF_ROLES).
 * Pengurus Yayasan sengaja tidak ada di sini — mereka hanya membaca rekap.
 */
const PTK_STAFF_VALUES = new Set([
  'admin', 'super_admin', 'superadmin',
  'kepala_sekolah', 'kepala sekolah', 'kepsek',
  'kesiswaan', 'kurikulum',
  'tu', 'tata_usaha', 'tata usaha',
  'guru', 'wali_kelas', 'wali kelas',
  'guru_tahfidz', 'guru tahfizh', 'guru tahfidz',
  'musyrif', 'musyrifah',
  'admin_asrama', 'admin asrama',
  'staff', 'petugas_monitor', 'petugas monitor',
]);

/** Boleh mengajukan / menghapus izin PTK miliknya sendiri. */
export const canWriteIzinPtk = (ctx: RoleContext): boolean =>
  userRoleValues(ctx).some(value => PTK_STAFF_VALUES.has(value));

export interface IzinPtkMonitorAccess {
  /** Boleh membuka halaman & menampilkannya di sidebar. */
  allowed: boolean;
  roleHint: string;
}

const HINT_ALLOWED =
  'Halaman ini menampilkan izin PTK dari seluruh lembaga. Data hanya dapat dibaca — ' +
  'pengajuan dan penghapusan izin dilakukan masing-masing PTK di menu Izin PTK.';

const HINT_DENIED =
  'Rekap izin PTK hanya dapat dibuka Pengurus Yayasan, Kepala Sekolah, Admin, dan TU.';

export const getIzinPtkMonitorAccess = (ctx: RoleContext): IzinPtkMonitorAccess => {
  const values = userRoleValues(ctx);
  const allowed = isYayasanValue(values) || isStaffAdminValue(values) || isKepsekValue(values);
  return { allowed, roleHint: allowed ? HINT_ALLOWED : HINT_DENIED };
};
