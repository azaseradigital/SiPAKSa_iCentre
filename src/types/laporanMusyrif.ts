export interface PelanggaranSantriItem {
  id: string;
  studentId?: string;
  nama: string;
  kelas: string;
  asrama?: string;
  pelanggaran: string;
  tindakan: string;
  status: 'Selesai' | 'Diproses' | 'Dalam Pembinaan' | 'Panggilan Ortu' | 'Teguran' | string;
  kategori?: 'Ringan' | 'Sedang' | 'Berat' | string;
  points?: number;
  syncedToPelanggaran?: boolean;
  pelanggaranDocId?: string;
  tanggalPelanggaran?: string;
}

export interface MusyrifPresensiItem {
  id: string;
  musyrifName: string;
  asramaName: string;
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Tugas Luar' | 'Alpha' | string;
  keterangan?: string;
  jamHadir?: string;
}

export interface LaporanKoordinatorMusyrif {
  id: string;
  periode: string;
  tanggalLaporan: string;
  koordinatorName: string;
  koordinatorUid?: string;
  asrama?: string;
  kehadiranMusyrif: string; // Catatan teks ringkasan
  presensiMusyrifList?: MusyrifPresensiItem[]; // Data presensi musyrif terstruktur
  pelanggaranSantri: PelanggaranSantriItem[];
  santriPerhatianKhusus: string;
  masalahAsrama: string;
  evaluasiMusyrif: string;
  rekomendasi: string;
  createdAt: number;
  updatedAt: number;
}
