/**
 * Pengelompokan lembaga SPMB.
 *
 * Aplikasi Hijrah mencatat unit TK di bawah lembaga SDITA, jadi pembedanya ada
 * pada unitId/unitName pendaftar — bukan pada kolom `lembaga`. Modul ini
 * menjadi satu sumber agar daftar calon, kartu statistik, dan tab jadwal sama
 * sama memperlakukan TK sebagai kelompok sendiri.
 */

export const TK_UNIT_ID = '44c7c541-cd67-5bf2-839f-7ddbb8816d6f';

/** Kelompok tampilan untuk unit TK. Nilai 'SDITA' setelah pemisahan berarti SD saja. */
export const TKTA = 'TKTA';

export type CalonLembaga = { lembaga?: string | null; data?: unknown };

export function isUnitTk(lembaga: string, details: { unitId?: string; unitName?: string }): boolean {
  if (String(lembaga || '').toUpperCase() !== 'SDITA') return false;
  return String(details?.unitId || '') === TK_UNIT_ID
    || String(details?.unitName || '').toUpperCase().includes('TK');
}

/** Kelompok daftar calon: TK dipisah dari SD meski tercatat sebagai SDITA. */
export function kelompokLembaga(s: CalonLembaga): string {
  const lem = String(s.lembaga || '').toUpperCase().trim();
  return isUnitTk(lem, (s.data || {}) as { unitId?: string; unitName?: string }) ? TKTA : lem;
}

/** Jadwal, rombel, dan berkas hanya dikonfigurasi per lembaga resmi, dan TK memakai
 *  punya SDITA — jadi 'TKTA' dipetakan kembali sebelum dibaca.
 *  Kecualian: rubrik wawancara Tes SPMB. TK punya rubrik sendiri ('TKTA' ikut
 *  divalidasi Worker), jadi pencarian rubrik memakai kelompokLembaga(), bukan ini. */
export function lembagaKonfigurasi(lembaga: string): string {
  return lembaga === TKTA ? 'SDITA' : lembaga;
}
