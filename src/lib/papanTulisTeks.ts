import { FONT_TEKS_PAPAN } from '@/utils/papanTulis';

/** Ukur lebar satu baris teks dalam px CSS memakai font yang sama dengan kanvas. */
export const ukurLebarTeksPapan = (teks: string, ukuran: number): number => {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return teks.length * ukuran * 0.55;
  ctx.font = `600 ${ukuran}px ${FONT_TEKS_PAPAN}`;
  return ctx.measureText(teks).width;
};
