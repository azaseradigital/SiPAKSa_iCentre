// Laporan koordinator musyrif disimpan sebagai dokumen D1 koleksi
// `laporan_koordinator_musyrif` (id dokumen = id laporan) lewat /api/docs.
import { PelanggaranSantriItem } from '@/types/laporanMusyrif';
import { pelanggaranApi } from '@/services/sipaksaApi';

function tanggalLokalIso(rawDate?: string): string {
  const tanggalDate = rawDate ? new Date(rawDate) : new Date();
  const aman = isNaN(tanggalDate.getTime()) ? new Date() : tanggalDate;
  return `${aman.getFullYear()}-${String(aman.getMonth() + 1).padStart(2, '0')}-${String(aman.getDate()).padStart(2, '0')}`;
}

interface DetailSantriPusat {
  id?: string;
  points?: number;
  tingkat?: string;
  lembaga?: string;
}

function susunPayloadPelanggaranPusat(item: PelanggaranSantriItem, studentDetails?: DetailSantriPusat) {
  const points = typeof item.points === 'number' ? item.points : 1;
  return {
    studentId: studentDetails?.id || item.studentId || (item as any).santriId || '',
    namaSantri: item.nama || (item as any).namaSantri || '',
    kelas: item.kelas || '',
    lembaga: studentDetails?.lembaga || studentDetails?.tingkat || '',
    jenisPelanggaran: item.pelanggaran,
    keterangan: item.tindakan ? `Tindakan: ${item.tindakan}` : 'Dicatat melalui Laporan Koordinator Musyrif',
    pointsAdded: points,
    tanggal: tanggalLokalIso(item.tanggalPelanggaran || (item as any).tanggal),
  };
}

export const LaporanMusyrifService = {
  /**
   * Menyinkronkan pelanggaran dari laporan koordinator musyrif ke database pusat /pelanggaran.
   * `mode: 'baru'` mencatat (id deterministik agar sinkron ulang idempoten), `mode: 'perbarui'`
   * menulis ulang catatan pusat agar edit baris ikut memperbarui poin (selisih dihitung Worker).
   */
  terapkanPelanggaranKePusat: async (
    mode: 'baru' | 'perbarui',
    docId: string,
    item: PelanggaranSantriItem,
    pencatat: { uid?: string; name?: string },
    studentDetails?: DetailSantriPusat
  ): Promise<string> => {
    const payload = susunPayloadPelanggaranPusat(item, studentDetails);

    if (mode === 'perbarui') {
      await pelanggaranApi.update(docId, payload);
      return docId;
    }

    const created = await pelanggaranApi.create({
      ...(docId ? { id: docId } : {}),
      ...payload,
      pencatatId: pencatat.uid || '',
      pencatatNama: pencatat.name || 'Koordinator Musyrif',
      sumber: 'Laporan Koordinator Musyrif',
      status: 'applied',
    });
    const idAkhir = created.id || docId;
    if (created.deduplicated && idAkhir) {
      // Catatan dengan id ini sudah dibuat percobaan sebelumnya; samakan isinya
      // dengan baris laporan sekarang supaya poin mengikuti data terbaru.
      await pelanggaranApi.update(idAkhir, payload);
    }
    return idAkhir;
  },

  /**
   * Menarik pelanggaran dari database pusat (soft delete + poin dikembalikan oleh Worker).
   * Catatan yang sudah tidak ada dianggap selesai agar hapus laporan tidak tersangkut.
   */
  removeViolationFromCentralDB: async (docId: string): Promise<void> => {
    const id = (docId || '').trim();
    if (!id) return;
    try {
      await pelanggaranApi.delete(id);
    } catch (err) {
      if ((err as Error).message?.toLowerCase().includes('tidak ditemukan')) return;
      throw err;
    }
  },
};
