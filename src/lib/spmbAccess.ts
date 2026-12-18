/**
 * spmbAccess.ts
 *
 * SATU sumber kebenaran untuk hak akses halaman Manajemen SPMB (/spmb-management).
 *
 * Menggantikan pemeriksaan role yang tersebar (dan sebelumnya longgar) di
 * SpmbManagementPage.tsx + menuVisibility.ts. Dipakai oleh:
 * - src/lib/menuVisibility.ts   → apakah menu SPMB tampil di sidebar
 * - src/components/AppSidebar.tsx → label menu yang menyesuaikan peran
 * - src/components/admin/MenuAccessManager.tsx → pratinjau "sebagai Role"
 * - src/pages/SpmbManagementPage.tsx → tombol apa yang boleh ditekan
 *
 ##  Mode
 * - 'kelola' : Admin / Super Admin / TU — penuh (jadwal, assign, rombel, biaya, rubrik, sync)
 * - 'nilai'  : Penguji SPMB — hanya menguji & menilai calon santri
 * - 'pantau' : Kepala Sekolah & Pengurus Yayasan — lihat & cetak saja
 * - 'none'   : tidak punya akses
 *
 ##  Menu terbatas
 * Tab "Soal & Rubrik Tes" dan "Tanda Tangan Kepala Sekolah" TIDAK ikut canManage:
 * hanya Super Admin dan Kepala Sekolah (flag `isSuperAdminOrKepsek`). TU memang
 * panitia penuh untuk jadwal/rombel/biaya, tapi tidak menentukan kriteria
 * penilaian maupun gambar tanda tangan pejabat.
 *
 * PENTING: pencocokan dilakukan PRESISI (exact / prefix terukur), bukan `includes('tu')`.
 * Aturan lama `hasRoleMatch(['tu'])` membuat role 'petugas_monitor' ikut dianggap TU
 * (karena "pe-TU-gas"), sehingga Pengurus Yayasan yang role-nya petugas_monitor
 * memperoleh akses tulis penuh. Di sini itu tidak terjadi lagi.
 */

import {
  userRoleValues,
  isStaffAdminValue,
  isSuperAdminValue,
  isKepsekValue,
  isYayasanValue,
  isPengujiValue,
} from '@/lib/roleMatch';

export type SpmbMode = 'kelola' | 'nilai' | 'pantau' | 'none';export interface SpmbUserContext {
  role?: string | null;
  position?: string | null;
  roles?: string[] | null;
  positions?: string[] | null;
}
export interface SpmbAccess {
  mode: SpmbMode;
  /** Boleh membuka halaman / melihat menu */
  allowed: boolean;
  /** Boleh mengubah data panitia (jadwal, rombel, biaya, rubrik, sync, milestone) */
  canManage: boolean;
  /** Boleh menjalankan "Uji & Nilai" */
  canEvaluate: boolean;
  /** Lihat & cetak saja — semua aksi tulis disembunyikan */
  isReadOnly: boolean;
  /**
   * Menu terbatas: "Soal & Rubrik Tes" dan "Tanda Tangan Kepala Sekolah".
   * Hanya Super Admin dan Kepala Sekolah — TU/Admin panitia tidak, karena
   * keduanya menentukan isi resmi surat & kriteria penilaian yang dipakai
   * bersama.
   */
  isSuperAdminOrKepsek: boolean;
  /** Label menu sidebar untuk peran ini */
  label: string;
  /** Judul halaman */
  title: string;
  /** Penjelasan singkat hak peran ini, dipakai dialog "Akses Terbatas" */
  roleHint: string;
}

export const SPMB_ROUTE = '/spmb-management';
export const SPMB_LABEL_DEFAULT = 'Manajemen SPMB';

const SPMB_ROLE_HINT =
  'Halaman ini dikelola Panitia SPMB (Admin / Super Admin / TU). ' +
  'Kepala Sekolah & Pengurus Yayasan dapat memantau (baca-saja), ' +
  'Penguji SPMB dapat menilai hasil tes.';

/** Semua identitas role/posisi user (termasuk varian jamak) dalam bentuk lowercase. */
export const spmbUserValues = (ctx: SpmbUserContext): string[] => userRoleValues(ctx);

/**
 * Panitia/pengelola = Admin, Super Admin, TU (exact match).
 * Sengaja tidak memakai `includes('tu')` agar 'petugas_monitor' tidak lolos.
 */
const isManagerValue = (values: string[]): boolean => isStaffAdminValue(values);

/** Menu terbatas (rubrik soal + gambar TTD kepsek): Super Admin atau Kepala Sekolah. */
export const isSuperAdminOrKepsekValue = (values: string[]): boolean =>
  isSuperAdminValue(values) || isKepsekValue(values);

/** Tentukan mode akses dari identitas user. Urutan prioritas dilihat dari komentar fungsi. */
export const resolveSpmbMode = (ctx: SpmbUserContext): SpmbMode => {
  const values = spmbUserValues(ctx);
  if (values.length === 0) return 'none';

  // 1. Pengelola penuh menang (super_admin yang juga tercatat di yayasan tetap bisa mengelola).
  if (isManagerValue(values)) return 'kelola';

  // 2. Yayasan & Kepala Sekolah = pengawas → baca-saja, termasuk bila role utamanya
  //    'petugas_monitor' tetapi posisinya 'Pengurus Yayasan'.
  if (isYayasanValue(values) || isKepsekValue(values)) {
    // Penguji yang juga pengurus yayasan tetap butuh menilai → mode 'nilai'.
    return isPengujiValue(values) ? 'nilai' : 'pantau';
  }

  // 3. Penguji = hanya menilai.
  if (isPengujiValue(values)) return 'nilai';

  return 'none';
};

const MODE_INFO: Record<SpmbMode, { label: string; title: string }> = {
  kelola: {
    label: SPMB_LABEL_DEFAULT,
    title: SPMB_LABEL_DEFAULT,
  },
  nilai: {
    label: 'Penilaian Tes SPMB',
    title: 'Penilaian Tes SPMB',
  },
  pantau: {
    label: 'Pemantauan SPMB',
    title: 'Pemantauan SPMB',
  },
  none: {
    label: SPMB_LABEL_DEFAULT,
    title: SPMB_LABEL_DEFAULT,
  },
};

export const getSpmbAccess = (ctx: SpmbUserContext): SpmbAccess => {
  const mode = resolveSpmbMode(ctx);
  const info = MODE_INFO[mode];

  return {
    mode,
    allowed: mode !== 'none',
    canManage: mode === 'kelola',
    canEvaluate: mode === 'kelola' || mode === 'nilai',
    isReadOnly: mode === 'pantau',
    isSuperAdminOrKepsek: isSuperAdminOrKepsekValue(spmbUserValues(ctx)),
    label: info.label,
    title: info.title,
    roleHint: SPMB_ROLE_HINT,
  };
};

/**
 * Label sidebar yang menyesuaikan peran.
 * Hanya route SPMB yang beradaptasi; menu lain mengembalikan label apa adanya.
 */
export const getAdaptiveMenuLabel = (
  route: string,
  label: string,
  ctx: SpmbUserContext
): string => (route === SPMB_ROUTE ? getSpmbAccess(ctx).label : label);
