/**
 * arabiyyahAccess.ts
 * Gerbang tulis/hapus modul Arabiyyah di sisi UI.
 *
 * Aturan ini sengaja meniru `cloudflare-worker/src/rbac.ts` supaya tombol yang
 * tampil selalu sesuai dengan yang boleh dilakukan server. Server tetap
 * pemutus akhir — file ini hanya mencegah tombol mati-saat-diklik.
 */

const STAFF_ROLES = [
  'admin', 'super_admin', 'kepala_sekolah', 'kesiswaan', 'kurikulum', 'tu',
  'guru', 'wali_kelas', 'guru_tahfidz', 'musyrif', 'admin_asrama', 'staff',
  'petugas_monitor',
];

const ADMIN_ROLES = ['admin', 'super_admin'];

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
  'tu': 'tu',
  'petugas monitor': 'petugas_monitor',
};

const slug = (value?: string | null) => (value || '').toLowerCase().trim();

/** role + jabatan (termasuk roles[]/positions[] ganda) disatukan jadi satu slug. */
function slugSemua(auth: {
  role?: string | null;
  position?: string | null;
  roles?: string[];
  positions?: string[];
}): string[] {
  const kandidat = [
    auth.role,
    ...(auth.roles || []),
    auth.position,
    ...(auth.positions || []),
  ].map(slug);

  return kandidat.flatMap(v => (v ? [v, POSITION_TO_ROLE[v] || ''] : []));
}

/** Boleh mencatat mutaba'ah, setoran, dan mengubah konten. */
export function bisaMenulisArabiyyah(auth: {
  role?: string | null;
  position?: string | null;
  roles?: string[];
  positions?: string[];
}): boolean {
  const slugs = slugSemua(auth);
  return slugs.some(v => STAFF_ROLES.includes(v) || ADMIN_ROLES.includes(v));
}

/** Boleh menghapus konten (selevel dengan `admin` di worker). */
export function bisaMenghapusArabiyyah(auth: {
  role?: string | null;
  position?: string | null;
  roles?: string[];
  positions?: string[];
}): boolean {
  return slugSemua(auth).some(v => ADMIN_ROLES.includes(v));
}
