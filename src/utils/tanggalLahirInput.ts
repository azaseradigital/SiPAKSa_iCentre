/**
 * Input tanggal lahir santri berformat Indonesia (hh/bb/tttt).
 *
 * Input `type="date"` bawaan browser mengikuti locale perangkat (sering
 * MM/DD/YYYY) sehingga wali bisa melihat "09/07/2010" untuk 7 September 2010
 * dan tidak bisa mengubahnya dengan nyaman di WebView ponsel. Teks bermasker
 * membuat urutan hari/bulan/tahun selalu eksplisit dan bisa diketik langsung.
 */

export function maskTanggalLahir(raw: string): string {
  const teks = String(raw ?? '').trim();
  // Tempel nilai ISO (YYYY-MM-DD) dari sumber lain tetap dibaca sebagai tanggal yang sama.
  const iso = teks.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  }
  const digits = teks.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function tanggalLahirLengkap(value: string): boolean {
  const match = String(value ?? '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;
  const hari = Number(match[1]);
  const bulan = Number(match[2]);
  const tahun = Number(match[3]);
  if (tahun < 1900 || tahun > 2100 || bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return false;
  const tanggal = new Date(tahun, bulan - 1, hari);
  return tanggal.getFullYear() === tahun && tanggal.getMonth() === bulan - 1 && tanggal.getDate() === hari;
}

/** Tampilkan tanggal tersimpan (ISO atau hh-bb-tttt) dalam urutan Indonesia hh/bb/tttt. */
export function formatTanggalLahirTampilan(raw: unknown): string {
  const teks = String(raw ?? '').trim();
  if (!teks) return '';
  const iso = teks.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (iso) return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  const dmy = teks.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmy) return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
  return teks;
}

/** Balikkan hh/bb/tttt yang lengkap dan sah menjadi ISO YYYY-MM-DD ('' bila belum sah). */
export function tanggalLahirKeIso(value: string): string {
  const match = String(value ?? '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match || !tanggalLahirLengkap(value)) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}
