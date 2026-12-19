/**
 * kedisiplinanAccess.ts
 *
 * Cermin sisi klien dari `resolveCaller` di Worker
 * (cloudflare-worker/src/routes/kedisiplinan-shared.ts + rbac.ts):
 * - Baca (master, rekap, daftar): staf atau pengurus yayasan (wajib login).
 * - Tulis (prioritas, observasi, pendampingan, keteladanan, evaluasi): staf saja;
 *   pengurus yayasan baca-saja.
 * - Kelola adab prioritas: admin/pimpinan/kepengasuhan.
 * - Isi evaluasi 90 hari: admin/pimpinan.
 *
 * Aturan sebenarnya tetap ditegakkan Worker; helper ini hanya mengatur UI.
 */

import type { RoleContext } from './roleMatch';

const ADMIN_TOKENS = new Set(['admin', 'super_admin']);

/** Sama dengan STAFF_ROLES di rbac.ts (setelah normalisasi spasi → underscore). */
const STAFF_TOKENS = new Set([
  'admin', 'super_admin', 'kepala_sekolah', 'kesiswaan', 'kurikulum', 'tu',
  'guru', 'wali_kelas', 'guru_tahfidz', 'musyrif', 'admin_asrama', 'staff',
  'petugas_monitor',
]);

const MANAGER_TOKENS = new Set([
  'admin', 'super_admin', 'kepala_sekolah', 'kesiswaan', 'kurikulum', 'admin_asrama', 'musyrif',
]);

const EVALUATOR_TOKENS = new Set([
  'admin', 'super_admin', 'kepala_sekolah', 'kesiswaan', 'kurikulum',
]);

/** Normalisasi nama peran/jabatan: huruf kecil, spasi → underscore, musyrifah → musyrif. */
export function normalizePeranKedisiplinan(value?: string | null): string {
  const s = String(value ?? '').toLowerCase().trim().replace(/\s+/g, '_');
  return s === 'musyrifah' ? 'musyrif' : s;
}

export function tokenKedisiplinan(ctx: RoleContext, tokenRole?: string | null): string[] {
  const raw = [ctx.role, ctx.position, tokenRole, ...(ctx.roles ?? []), ...(ctx.positions ?? [])];
  return Array.from(new Set(raw.map(normalizePeranKedisiplinan).filter(Boolean)));
}

export interface KedisiplinanAccess {
  /** Boleh membuka halaman & membaca data. */
  allowed: boolean;
  /** Boleh mencatat / mengubah catatan (staf). */
  canWrite: boolean;
  /** Boleh membaca tetapi tidak boleh menulis (pengurus yayasan). */
  readOnly: boolean;
  isAdmin: boolean;
  /** Admin / kepsek / kesiswaan / kurikulum / admin asrama / musyrif. */
  isManager: boolean;
  /** Admin / kepsek / kesiswaan / kurikulum. */
  isEvaluator: boolean;
}

export function getKedisiplinanAccess(
  ctx: RoleContext,
  tokenRole?: string | null,
): KedisiplinanAccess {
  const tokens = tokenKedisiplinan(ctx, tokenRole);
  const isAdmin = tokens.some(t => ADMIN_TOKENS.has(t));
  const isStaff = tokens.some(t => STAFF_TOKENS.has(t));
  const isYayasan = tokens.some(t => t.includes('yayasan'));
  const allowed = isStaff || isYayasan;
  return {
    allowed,
    canWrite: isStaff,
    readOnly: allowed && !isStaff,
    isAdmin,
    isManager: isAdmin || tokens.some(t => MANAGER_TOKENS.has(t)),
    isEvaluator: isAdmin || tokens.some(t => EVALUATOR_TOKENS.has(t)),
  };
}

/** Pengelola baris catatan (ubah/hapus): admin atau pencatat aslinya. */
export function bolehKelolaCatatanKedisiplinan(
  callerUid: string | null | undefined,
  pencatatUid: string | null | undefined,
  access: Pick<KedisiplinanAccess, 'isAdmin'>,
): boolean {
  if (access.isAdmin) return true;
  return Boolean(callerUid && pencatatUid && callerUid === pencatatUid);
}

export const KEDISIPLINAN_HINT_DENIED =
  'Menu Kedisiplinan hanya dapat dibuka staf atau pengurus yayasan.';
