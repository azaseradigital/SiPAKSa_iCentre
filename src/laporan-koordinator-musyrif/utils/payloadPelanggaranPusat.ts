// Payload baris pelanggaran laporan musyrif untuk endpoint pusat /api/pelanggaran.
// Status baris laporan (Baru/Dalam Pembinaan/...) tidak boleh masuk ke kolom
// `pelanggaran.status` karena kolom itu milik sinkronisasi poin ('applied'/'pending');
// status pembinaan dikirim terpisah sebagai `statusPembinaan`.

export interface BarisPelanggaranSinkron {
  id?: string;
  studentId?: string;
  santriId?: string;
  nama?: string;
  namaSantri?: string;
  kelas?: string;
  pelanggaran: string;
  tindakan?: string;
  status?: string;
  kategori?: string;
  points?: number;
  tanggal?: string;
  tanggalPelanggaran?: string;
}

export interface DetailSantriPusat {
  id?: string;
  points?: number;
  tingkat?: string;
  lembaga?: string;
}

export function tanggalLokalIso(rawDate?: string): string {
  const tanggalDate = rawDate ? new Date(rawDate) : new Date();
  const aman = isNaN(tanggalDate.getTime()) ? new Date() : tanggalDate;
  return `${aman.getFullYear()}-${String(aman.getMonth() + 1).padStart(2, '0')}-${String(aman.getDate()).padStart(2, '0')}`;
}

function teksTerisi(nilai: unknown): string | null {
  if (typeof nilai !== 'string') return null;
  const teks = nilai.trim();
  return teks || null;
}

export function susunPayloadPelanggaranPusat(
  item: BarisPelanggaranSinkron,
  studentDetails?: DetailSantriPusat
) {
  const points = typeof item.points === 'number' ? item.points : 1;
  const namaSantri = (item.nama || item.namaSantri || '').trim();
  return {
    studentId: studentDetails?.id || item.studentId || item.santriId || '',
    namaSantri,
    kelas: item.kelas || '',
    lembaga: studentDetails?.lembaga || studentDetails?.tingkat || '',
    jenisPelanggaran: item.pelanggaran,
    keterangan: item.tindakan ? `Tindakan: ${item.tindakan}` : 'Dicatat melalui Laporan Koordinator Musyrif',
    pointsAdded: points,
    tanggal: tanggalLokalIso(item.tanggalPelanggaran || item.tanggal),
    kategori: teksTerisi(item.kategori),
    statusPembinaan: teksTerisi(item.status),
  };
}
