/**
 * roleMatch.ts
 *
 * Utilitas pencocokan role/posisi yang PRESISI.
 *
 * Kenapa perlu: pemeriksaan lama memakai `value.includes('tu')` sehingga role
 * 'petugas_monitor' ikut dianggap TU (kata "pe-TU-gas"). Helper di sini sengaja
 * memakai exact-match / prefix terukur supaya hak akses tidak bocor seperti itu.
 */

export interface RoleContext {
  role?: string | null;
  position?: string | null;
  roles?: string[] | null;
  positions?: string[] | null;
}

export const norm = (value?: string | null): string => String(value ?? '').toLowerCase().trim();

/** Semua identitas user (role + position + varian jamak), lowercase, unik, tidak kosong. */
export const userRoleValues = (ctx: RoleContext): string[] => {
  const list = [ctx.role, ctx.position, ...(ctx.roles ?? []), ...(ctx.positions ?? [])];
  return Array.from(new Set(list.map(norm).filter(Boolean)));
};

/** Salah satu identitas SAMA PERSIS dengan salah satu target. */
export const hasExactRole = (values: string[], ...targets: string[]): boolean =>
  values.some(v => targets.includes(v));

/** Salah satu identitas DIAWALI oleh salah satu prefix. */
export const hasRolePrefix = (values: string[], ...prefixes: string[]): boolean =>
  values.some(v => prefixes.some(p => v.startsWith(p)));

/** Salah satu identitas MEMUAT kata kunci. Pakai hanya untuk frasa yang aman
 *  (mis. 'penguji', 'yayasan') — jangan untuk suku kata pendek seperti 'tu'. */
export const hasRoleKeyword = (values: string[], ...keywords: string[]): boolean =>
  values.some(v => keywords.some(k => v.includes(k)));

/** Admin / Super Admin / TU — panitia penuh. */
export const isStaffAdminValue = (values: string[]): boolean =>
  hasExactRole(
    values,
    'admin', 'super_admin', 'superadmin', 'tu', 'tata_usaha', 'tata usaha',
    'admin spmb', 'admin_spmb', 'panitia spmb', 'panitia_spmb', 'ketua panitia spmb'
  ) || hasRolePrefix(values, 'super_admin', 'superadmin');

/**
 * Super Admin saja — bukan Admin/TU. Dipakai untuk menu yang isinya mengunci
 * redaksi resmi (rubrik soal) dan gambar tanda tangan pejabat.
 */
export const isSuperAdminValue = (values: string[]): boolean =>
  hasExactRole(values, 'super_admin', 'superadmin', 'super admin') ||
  hasRolePrefix(values, 'super_admin', 'superadmin');

/** Kepala Sekolah (berbagai penulisan). */
export const isKepsekValue = (values: string[]): boolean =>
  hasExactRole(values, 'kepala_sekolah', 'kepala sekolah', 'kepsek') ||
  hasRoleKeyword(values, 'kepala_sekolah', 'kepala sekolah');

/** Pengurus / Bendahara Yayasan. */
export const isYayasanValue = (values: string[]): boolean =>
  hasExactRole(values, 'pengurus_yayasan', 'pengurus yayasan', 'yayasan', 'bendahara yayasan') ||
  hasRoleKeyword(values, 'yayasan');

/** Penguji (SPMB / tahsin / dsb). */
export const isPengujiValue = (values: string[]): boolean => hasRoleKeyword(values, 'penguji');
