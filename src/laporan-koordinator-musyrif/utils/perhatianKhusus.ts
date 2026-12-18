import type { SantriPerhatianKhususItem } from '../types';

/** Id baris unik lintas perangkat agar dua perangkat tidak bentrok saat menyimpan bersamaan. */
export function buatIdPerhatianKhusus(sekarang = Date.now(), acak = Math.random()): string {
  const kode = Math.floor(acak * 36 ** 6).toString(36).padStart(6, '0');
  return `pkh-${sekarang}-${kode}`;
}

export function buatItemPerhatianKhusus(sekarang = Date.now(), acak = Math.random()): SantriPerhatianKhususItem {
  return {
    id: buatIdPerhatianKhusus(sekarang, acak),
    santriId: '',
    namaSantri: '',
    kelas: '',
    alasan: '',
    tindakLanjut: ''
  };
}

/** Jumlah santri yang benar-benar tercatat; baris tanpa nama belum dihitung. */
export function hitungSantriPerhatianKhusus(items?: SantriPerhatianKhususItem[]): number {
  return (items || []).filter((item) => (item.namaSantri || '').trim() !== '').length;
}
