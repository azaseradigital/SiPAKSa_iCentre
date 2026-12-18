export type PeranStaff = 
  | 'Koordinator Musyrif'
  | 'Musyrif Asrama'
  | 'Staf Pengasuhan'
  | 'Staf Keamanan'
  | 'Staf Kesiswaan'
  | 'Musyrifah Asrama';

export interface Santri {
  id: string;
  nis: string;
  nama: string;
  kelas: string;
  asrama: string;
  kamar: string;
  waliNama?: string;
  noHpWali?: string;
  catatan?: string;
}

export interface StaffMusyrif {
  id: string;
  nip?: string;
  nama: string;
  peran: PeranStaff;
  asramaBinaan?: string;
  noHp?: string;
  status: 'Aktif' | 'Cuti' | 'Nonaktif';
}

export type AttendanceStatus = 'Belum Diisi' | 'Hadir' | 'Izin' | 'Sakit' | 'Alpa' | 'Tugas Luar';

export interface MusyrifAttendance {
  staffId: string;
  nama: string;
  peran: PeranStaff;
  asrama?: string;
  status: AttendanceStatus;
  keterangan?: string;
}

export type StatusPelanggaran = 'Baru' | 'Selesai' | 'Dalam Pembinaan' | 'Menunggu Sidang' | 'Proses Takzir';
export type KategoriPelanggaran = 'Ringan' | 'Sedang' | 'Berat';

export interface PelanggaranSantriItem {
  id: string;
  santriId: string;
  namaSantri: string;
  kelas: string;
  asrama?: string;
  pelanggaran: string;
  points?: number;
  kategori?: KategoriPelanggaran;
  tindakan: string;
  status: StatusPelanggaran;
  tanggal?: string;
  syncedToPelanggaran?: boolean;
  pelanggaranDocId?: string;
}

export interface SantriPerhatianKhususItem {
  id: string;
  santriId: string;
  namaSantri: string;
  kelas: string;
  alasan: string;
  tindakLanjut?: string;
}

export interface EvaluasiMusyrifItem {
  id: string;
  musyrifId: string;
  namaMusyrif: string;
  catatan: string;
  aspek?: string;
}

export interface LaporanMusyrif {
  id: string;
  periode: string;
  tanggal: string;
  koordinatorId: string;
  namaKoordinator: string;
  asramaGedung: string;
  
  // 1. Kehadiran musyrif
  kehadiranMusyrifTeks: string;
  kehadiranMusyrifDetail: MusyrifAttendance[];

  // 2. Pelanggaran santri
  pelanggaranSantri: PelanggaranSantriItem[];

  // 3. Santri yang perlu perhatian khusus
  santriPerhatianKhususTeks: string;
  santriPerhatianKhususItems: SantriPerhatianKhususItem[];

  // 4. Masalah asrama
  masalahAsrama: string;

  // 5. Evaluasi musyrif
  evaluasiMusyrifTeks: string;
  evaluasiMusyrifItems: EvaluasiMusyrifItem[];

  // 6. Rekomendasi
  rekomendasi: string;

  createdAt: string;
  updatedAt: string;
}
