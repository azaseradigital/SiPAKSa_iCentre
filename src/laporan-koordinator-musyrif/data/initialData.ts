import { Santri, StaffMusyrif, LaporanMusyrif } from '../types';

// Master data staf musyrif & santri terhubung langsung secara online ke /asrama-management & /students
export const INITIAL_STAFF_MUSYRIF: StaffMusyrif[] = [];

export const INITIAL_SANTRI: Santri[] = [];

export const DAFTAR_KELAS = [
  'VII-A (MTs)',
  'VII-B (MTs)',
  'VIII-A (MTs)',
  'VIII-B (MTs)',
  'IX-A (MTs)',
  'IX-B (MTs)',
  'X-MTA',
  'XI-MTA',
  'XII-MTA'
];

export const DAFTAR_ASRAMA = [
  'Asrama Ali',
  'Asrama Umar',
  'Asrama Utsman',
  'Asrama Abu Bakar',
  "Asrama Sa'ad",
  "Asrama Sa'id",
  'Asrama Zaid',
  'Semua Asrama / Gabungan'
];

export const TEMPLATE_PELANGGARAN = [
  { teks: 'Terlambat shalat shubuh berjamaah di masjid', kategori: 'Ringan', tindakan: 'Teguran lisan dan membaca dzikir pagi bersama musyrif' },
  { teks: 'Tidak mengikuti apel malam & piket kebersihan kamar', kategori: 'Ringan', tindakan: 'Membersihkan selasar asrama selama 2 hari' },
  { teks: 'Membawa HP / perangkat elektronik tanpa izin pengasuhan', kategori: 'Sedang', tindakan: 'Penyitaan barang selama 1 bulan dan pemanggilan wali' },
  { teks: 'Keluar area pondok tanpa surat izin resmi (kabur)', kategori: 'Berat', tindakan: 'Sidang dewan disiplin & takzir skorsing pembinaan 3 hari' },
  { teks: 'Terlambat masuk kelas tahsin / tahfidz asrama', kategori: 'Ringan', tindakan: 'Menambah setoran ziyadah 1/2 halaman' },
  { teks: 'Tidur di luar kamar yang telah ditentukan', kategori: 'Ringan', tindakan: 'Peringatan dan pembinaan oleh musyrif kamar' },
  { teks: 'Merokok di lingkungan asrama', kategori: 'Berat', tindakan: 'Pemanggilan orang tua & takzir pembersihan masjid 1 minggu' }
];

export const TEMPLATE_MASALAH_ASRAMA = [
  'Kran air di kamar mandi asrama mengalami kebocoran dan perlu perbaikan dari tim teknisi/sarpras.',
  'Lampu penerangan selasar/tangga padam, membutuhkan penggantian bohlam.',
  'Saluran pembuangan air wudhu kamar mandi tersumbat.',
  'Pintu kamar/lemari santri ada yang longgar engselnya, perlu perbaikan.',
  'Kondisi ventilasi kamar asrama lembab saat musim hujan, perlu penambahan jadwal jemur kasur.'
];

export const TEMPLATE_EVALUASI_MUSYRIF = [
  'Musyrif hadir tepat waktu pada piket subuh dan mengontrol kamar santri dengan teliti.',
  'Pencatatan mutabaah yaumiyah santri sudah berjalan baik dan konsisten.',
  'Koordinasi antar musyrif dan pengasuhan berjalan solid dan kondusif.',
  'Komunikasi penanganan santri sakit ke tim UKS berjalan cepat dan tertangani.'
];

export const TEMPLATE_REKOMENDASI = [
  'Mohon penanganan sarpras untuk perbaikan fasilitas kamar mandi asrama sebelum shubuh.',
  'Peningkatan pengawasan dan pendampingan santri saat jam belajar mandiri malam.',
  'Pengecekan rutin kebersihan kamar asrama dan jemur kasur saat cuaca cerah di akhir pekan.',
  'Rapat evaluasi mingguan musyrif bersama bidang kesiswaan/pengasuhan.'
];

export const SAMPLE_INITIAL_LAPORAN: LaporanMusyrif = {
  id: 'lap-clean-template',
  periode: 'Pekan Ke-3 September 2026',
  tanggal: '2026-09-20',
  koordinatorId: '',
  namaKoordinator: '',
  asramaGedung: 'Semua Asrama / Gabungan',
  kehadiranMusyrifTeks: 'Semua musyrif hadir lengkap sesuai jadwal piket dan ronda.',
  kehadiranMusyrifDetail: [],
  pelanggaranSantri: [],
  santriPerhatianKhususTeks: '',
  santriPerhatianKhususItems: [],
  masalahAsrama: '',
  evaluasiMusyrifTeks: '',
  evaluasiMusyrifItems: [],
  rekomendasi: '',
  createdAt: '2026-09-20T00:00:00.000Z',
  updatedAt: '2026-09-20T00:00:00.000Z'
};
