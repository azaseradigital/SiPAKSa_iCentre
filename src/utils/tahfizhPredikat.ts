export type TahfizhPredikat = 'Sangat Baik' | 'Baik' | 'Cukup' | 'Kurang';

export const TAHFIZH_PREDIKAT_THRESHOLDS = {
  sangatBaik: 91,
  baik: 86,
  cukup: 75,
} as const;

/**
 * Ambang predikat tahfizh tunggal (rapor, hasil ujian, dashboard ortu, ijazah,
 * sertifikat). Jangan menyalin angka 91/86/75 ke halaman lain.
 */
export const getTahfizhPredikat = (
  nilai?: number | null,
  kkm: number = TAHFIZH_PREDIKAT_THRESHOLDS.cukup
): TahfizhPredikat | '-' => {
  const n = Number(nilai);
  if (nilai === undefined || nilai === null || isNaN(n) || n <= 0) return '-';
  if (n >= TAHFIZH_PREDIKAT_THRESHOLDS.sangatBaik) return 'Sangat Baik';
  if (n >= TAHFIZH_PREDIKAT_THRESHOLDS.baik) return 'Baik';
  if (n >= kkm) return 'Cukup';
  return 'Kurang';
};

export type CapaianStatus = '' | 'Tercapai' | 'Terlampaui' | 'Tidak Tercapai';

export const getCapaianStatus = (
  capaian?: number | null,
  target?: number | null
): CapaianStatus => {
  const cap = Number(capaian);
  const tar = Number(target);
  if (!tar || isNaN(tar) || tar <= 0) return '';
  if (cap > tar) return 'Terlampaui';
  if (cap === tar) return 'Tercapai';
  return 'Tidak Tercapai';
};

/** 1 Juz setara 20 halaman; dasar turunan Capaian Sekolah dari total hafalan. */
export const HALAMAN_PER_JUZ = 20;

export type Kesungguhan = '' | 'Kurang' | 'Baik' | 'Baik Sekali';

const toPositiveNumber = (value: unknown): number => {
  if (value === '' || value === null || value === undefined) return 0;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

export const getKesungguhan = (
  capaian?: number | string | null,
  target?: number | null
): Kesungguhan => {
  const cap = toPositiveNumber(capaian);
  const tar = toPositiveNumber(target);
  if (cap <= 0 || tar <= 0) return '';
  const percentage = (cap / tar) * 100;
  if (percentage > 100) return 'Baik Sekali';
  if (percentage === 100) return 'Baik';
  return 'Kurang';
};

export interface DerivedCapaianSekolah {
  capaian: number;
  keterangan: CapaianStatus;
  kesungguhan: Kesungguhan;
}

/**
 * Capaian Sekolah wajib diturunkan dari total hafalan (1 Juz = 20 halaman).
 * Nilai tersimpan hanya dipakai bila santri belum punya hafalan (mis. santri
 * baru) agar angka lama di raport_data tidak menimpa hafalan terkini.
 */
export const resolveCapaianSekolah = (
  totalJuz?: number | string | null,
  targetSekolah?: number | null,
  storedCapaian?: number | string | null
): DerivedCapaianSekolah => {
  const juz = toPositiveNumber(totalJuz);
  const capaian = juz > 0 ? Math.round(juz * HALAMAN_PER_JUZ) : toPositiveNumber(storedCapaian);
  return {
    capaian,
    keterangan: capaian > 0 ? getCapaianStatus(capaian, targetSekolah) : '',
    kesungguhan: getKesungguhan(capaian, targetSekolah),
  };
};
