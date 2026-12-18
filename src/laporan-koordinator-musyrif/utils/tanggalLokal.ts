/**
 * Kunci tanggal berbasis hari lokal perangkat, bukan UTC.
 * `new Date().toISOString()` bergeser sehari mundur untuk absen 00:00–06:59 WIB.
 */

export function tanggalLokalIso(sekarang: Date | string | number = new Date()): string {
  const tanggal = sekarang instanceof Date ? sekarang : new Date(sekarang);
  const aman = Number.isNaN(tanggal.getTime()) ? new Date() : tanggal;
  return `${aman.getFullYear()}-${String(aman.getMonth() + 1).padStart(2, '0')}-${String(aman.getDate()).padStart(2, '0')}`;
}

export function bulanLokalIso(sekarang: Date | string | number = new Date()): string {
  return tanggalLokalIso(sekarang).slice(0, 7);
}
