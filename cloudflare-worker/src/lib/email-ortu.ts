/**
 * lib/email-ortu.ts
 *
 * Normalisasi email orang tua/wali dari data pendaftaran Hijrah
 * (`pendaftaran.data_sensitif.email`). Satu sel bisa berisi beberapa alamat,
 * spasi, atau domain virtual internal; hanya alamat asli yang dipakai untuk
 * mengenali saudara satu keluarga.
 */

const DOMAIN_VIRTUAL = ['ortu.icentre.id', 'icentre.id', 'ict.com', 'ict.id'];

export function emailOrtuTercatat(raw: unknown): string[] {
  const hasil: string[] = [];
  const teks = String(raw ?? '');
  for (const bagian of teks.split(/[\s,;]+/)) {
    const email = bagian.trim().toLowerCase().replace(/^mailto:/, '');
    if (!email) continue;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
    const domain = email.split('@')[1];
    if (DOMAIN_VIRTUAL.some((d) => domain === d || domain.endsWith(`.${d}`))) continue;
    if (!hasil.includes(email)) hasil.push(email);
  }
  return hasil;
}

/** Alamat utama untuk kolom `students.emailOrtu` (null bila tidak ada yang sah). */
export function emailOrtuUtama(raw: unknown): string | null {
  return emailOrtuTercatat(raw)[0] || null;
}
