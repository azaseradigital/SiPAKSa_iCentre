/**
 * Geometri dan palet tanda pengenal peserta kegiatan.
 * Setiap kartu 70 × 100 mm pada A4 portrait, 4 kartu per lembar
 * (2 kolom × 2 baris, jarak 4 mm). Ukuran dan warna dipakai bersama oleh
 * pratinjau layar (BadgeKartu) dan ekspor PDF vektor, sehingga kedua keluaran
 * tidak bisa melenceng satu sama lain.
 */
export const KARTU_LEBAR_MM = 70;
export const KARTU_TINGGI_MM = 100;
export const KARTU_JARAK_MM = 4;
export const KARTU_KOLOM = 2;
export const KARTU_BARIS = 2;
export const KARTU_PER_HALAMAN = KARTU_KOLOM * KARTU_BARIS;

export const HALAMAN_LEBAR_MM = 210;
export const HALAMAN_TINGGI_MM = 297;
export const HALAMAN_MARGIN_MM = 10;

/** Blok 2 × 2 kartu dalam satu lembar A4. */
export const GRID_LEBAR_MM = KARTU_KOLOM * KARTU_LEBAR_MM + (KARTU_KOLOM - 1) * KARTU_JARAK_MM;
export const GRID_TINGGI_MM = KARTU_BARIS * KARTU_TINGGI_MM + (KARTU_BARIS - 1) * KARTU_JARAK_MM;
export const GRID_X_MM = HALAMAN_MARGIN_MM + (HALAMAN_LEBAR_MM - 2 * HALAMAN_MARGIN_MM - GRID_LEBAR_MM) / 2;
export const GRID_Y_MM = HALAMAN_MARGIN_MM;

export type BadgeTone = 'peserta' | 'panitia';

export interface PaletBadge {
  header: string;
  deep: string;
  light: string;
  chipBg: string;
  chipText: string;
  accent: string;
}

export const PALET_BADGE: Record<BadgeTone, PaletBadge> = {
  peserta: {
    header: '#0f766e',
    deep: '#115e59',
    light: '#5eead4',
    chipBg: '#f0fdfa',
    chipText: '#115e59',
    accent: '#fbbf24',
  },
  panitia: {
    header: '#b45309',
    deep: '#92400e',
    light: '#fcd34d',
    chipBg: '#fffbeb',
    chipText: '#92400e',
    accent: '#fde68a',
  },
};

export interface PosisiKartu {
  halaman: number;
  x: number;
  y: number;
}

export const hitungJumlahHalamanKartu = (jumlahKartu: number): number =>
  jumlahKartu > 0 ? Math.ceil(jumlahKartu / KARTU_PER_HALAMAN) : 0;

/** Posisi mm kartu ke-`indeks` (0-based) pada halaman A4-nya. */
export const posisiKartu = (indeks: number): PosisiKartu => {
  const indeksHalaman = indeks % KARTU_PER_HALAMAN;
  const kolom = indeksHalaman % KARTU_KOLOM;
  const baris = Math.floor(indeksHalaman / KARTU_KOLOM);

  return {
    halaman: Math.floor(indeks / KARTU_PER_HALAMAN),
    x: GRID_X_MM + kolom * (KARTU_LEBAR_MM + KARTU_JARAK_MM),
    y: GRID_Y_MM + baris * (KARTU_TINGGI_MM + KARTU_JARAK_MM),
  };
};
