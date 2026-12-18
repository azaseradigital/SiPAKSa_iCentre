import type { PelanggaranSantriItem } from '../types';

export interface LaporanTersimpanPelanggaran {
  id: string;
  pelanggaranSantri: PelanggaranSantriItem[];
}

export interface AksiTulisPelanggaran {
  index: number;
  row: PelanggaranSantriItem;
  mode: 'baru' | 'perbarui';
  docId: string;
}

export interface RencanaSinkronPelanggaran {
  dicabut: { rowId: string; docId: string }[];
  ditulis: AksiTulisPelanggaran[];
}

/** Baris tanpa id/nama/jenis pelanggaran belum layak ditulis ke database pusat. */
export function barisPelanggaranLayakSinkron(row: PelanggaranSantriItem): boolean {
  return !!(row.id || '').trim() && !!(row.namaSantri || '').trim() && !!(row.pelanggaran || '').trim();
}

/** Id dokumen pusat deterministik per baris laporan agar sinkron ulang tidak menggandakan catatan/poin. */
export function idDokumenPusat(rowId: string): string {
  return `musyrif_${rowId.trim()}`;
}

/** Id baris unik lintas perangkat: `Date.now()` saja bisa bentrok bila dua perangkat menyimpan di milidetik yang sama. */
export function buatIdPelanggaranBaris(sekarang = Date.now(), acak = Math.random()): string {
  const kode = Math.floor(acak * 36 ** 6).toString(36).padStart(6, '0');
  return `plg-${sekarang}-${kode}`;
}

/**
 * Bandingkan laporan tersimpan dengan baris saat ini:
 * - baris yang hilang padahal sudah tersinkron harus dicabut dari pusat (poin ditarik);
 * - baris tersinkron ditulis ulang agar edit ikut ke pusat;
 * - baris belum tersinkron dibuatkan catatan pusat.
 */
export function rencanaSinkronPelanggaran(
  laporanLama: Pick<LaporanTersimpanPelanggaran, 'pelanggaranSantri'> | null | undefined,
  barisBaru: PelanggaranSantriItem[],
): RencanaSinkronPelanggaran {
  const idBaru = new Set(barisBaru.map(r => (r.id || '').trim()).filter(Boolean));

  const dicabut: { rowId: string; docId: string }[] = [];
  const docDicabut = new Set<string>();
  for (const lama of laporanLama?.pelanggaranSantri || []) {
    const rowId = (lama.id || '').trim();
    const docId = (lama.pelanggaranDocId || '').trim();
    if (!lama.syncedToPelanggaran || !rowId || !docId) continue;
    if (idBaru.has(rowId) || docDicabut.has(docId)) continue;
    docDicabut.add(docId);
    dicabut.push({ rowId, docId });
  }

  const ditulis: AksiTulisPelanggaran[] = [];
  barisBaru.forEach((row, index) => {
    if (!barisPelanggaranLayakSinkron(row)) return;
    const docIdLama = (row.pelanggaranDocId || '').trim();
    if (row.syncedToPelanggaran && docIdLama) {
      ditulis.push({ index, row, mode: 'perbarui', docId: docIdLama });
    } else {
      ditulis.push({ index, row, mode: 'baru', docId: idDokumenPusat(row.id) });
    }
  });

  return { dicabut, ditulis };
}
