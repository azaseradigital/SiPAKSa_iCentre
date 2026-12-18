export interface ReportData {
  id: string;
  date: string;
  principalName: string;
  schoolName: string;
  period: ReportPeriodKey;
  activities: Activity[];
  achievements: Achievement[];
  challenges: string[];
  plans: string[];
  principalEvaluation: { [itemId: string]: number };
  foundationEvaluation?: { [itemId: string]: number };
  foundationComment?: string;
  submittedAt?: string;
  status: 'draft' | 'submitted' | 'approved';
  signaturePrincipal?: string | null;
  signatureFoundation?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Activity {
  id: string;
  category: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  involvedParties: string;
  participants: number;
  outcome: string;
  islamicValue: string;
  goals: string;
  results: string;
  impact: string;
  challenges: string;
  solutions: string;
  followUpPlan: string;
  documentationLink: string;
  attachmentLink: string;
  additionalNotes: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  impact: string;
  evidence: string;
}

export interface DetailedEvaluationItem {
  id: string;
  bidang: string;
  kategori: string;
  item: string;
  bobotOptions: { score: number; description: string }[];
}

export const activityCategories = [
  'Pembelajaran & Kurikulum',
  'Pengembangan SDM Guru / Staff',
  'Sarana Prasarana dan Lingkungan',
  'Keuangan & Administrasi',
  'Hubungan Masyarakat',
  'Pembinaan Karakter Santri',
  'Pembinaan Karakter PTK',
  'Ekstrakurikuler',
  'Evaluasi & Monitoring',
  'Program Unggulan Pondok',
  'Inovasi dan Digitalisasi'
];

export type ReportPeriodKey = 'daily' | 'weekly' | 'monthly' | 'mid-semester' | 'annual' | 'special' | '';

export const reportPeriodOptions: { [key in ReportPeriodKey]: string } = {
  '': 'Pilih periode',
  'daily': 'Harian',
  'weekly': 'Pekanan',
  'monthly': 'Bulanan',
  'mid-semester': 'Mid semester / Satu Semester',
  'annual': 'Tahunan',
  'special': 'Kegiatan Khusus'
};

export const allDetailedEvaluationItems: DetailedEvaluationItem[] = [
  {
    id: 'KEU-PER-001',
    bidang: 'Keuangan & Administrasi',
    kategori: 'Perencanaan Keuangan Yang Baik',
    item: 'RAB disusun dan disetujui tepat waktu',
    bobotOptions: [
      { score: 10, description: 'Jika RAB disusun selambat-lambatnya tanggal 15 dan disetujui tanggal 20' },
      { score: 7.5, description: 'Jika RAB disusun selambat-lambatnya tanggal 17 dan disetujui tanggal 23' },
      { score: 2.5, description: 'Jika RAB disusun di atas tanggal 20 dan disetujui di atas tanggal 25' },
      { score: 0, description: 'Tidak Baik' },
    ],
  },
  {
    id: 'KEU-PER-002',
    bidang: 'Keuangan & Administrasi',
    kategori: 'Perencanaan Keuangan Yang Baik',
    item: 'Realisasi anggaran berjalan sesuai rencana',
    bobotOptions: [
      { score: 10, description: 'Deviasi realisasi anggaran tidak melebihi 10% dari RAB' },
      { score: 7.5, description: 'Deviasi realisasi anggaran tidak melebihi 15% dari RAB' },
      { score: 2.5, description: 'Deviasi realisasi anggaran tidak melebihi 25% dari RAB' },
      { score: 0, description: 'Deviasi realisasi anggaran melebihi 25% dari RAB' },
    ],
  },
  {
    id: 'KEU-BOS-001',
    bidang: 'Keuangan & Administrasi',
    kategori: 'Dana BOS atau jenis bantuan lainnya',
    item: 'Berkoordinasi terkait penganggaran, pergeseran dan perubahan anggaran',
    bobotOptions: [
      { score: 10, description: 'Berkoordinasi terkait penganggaran, pergeseran dan perubahan anggaran' },
      { score: 0, description: 'Terjadi penganggaran, pergeseran dan perubahan anggaran tanpa koordinasi' },
    ],
  },
  {
    id: 'KEU-BOS-002',
    bidang: 'Keuangan & Administrasi',
    kategori: 'Dana BOS atau jenis bantuan lainnya',
    item: 'Melaporkan laporan realisasi belanja BOS ke bendahara yayasan',
    bobotOptions: [
      { score: 10, description: 'Jika laporan paling lambat 5 hari di bulan berikutnya' },
      { score: 7.5, description: 'Jika laporan paling lambat 7 hari di bulan berikutnya' },
      { score: 2.5, description: 'Jika laporan paling lambat 11 hari di bulan berikutnya' },
      { score: 0, description: 'Jika laporan melebihi 11 hari di bulan berikutnya' },
    ],
  },
  {
    id: 'SDM-PEM-001',
    bidang: 'Pengembangan SDM Guru / Staff',
    kategori: 'Pembinaan Guru',
    item: 'Melakukan Supervisi kelas MTA dan halaqah seluruh lembaga secara rutin dan melaporkan hasil supervisi ke staf kepegawaian Yayasan',
    bobotOptions: [
      { score: 10, description: 'Jika laporan diberikan paling lambat tanggal 10' },
      { score: 7.5, description: 'Jika laporan diberikan paling lambat tanggal 12' },
      { score: 2.5, description: 'Jika laporan diberikan melebihi tanggal 14' },
      { score: 0, description: 'Tidak Baik' },
    ],
  },
  {
    id: 'SDM-DIS-001',
    bidang: 'Pengembangan SDM Guru / Staff',
    kategori: 'Pembinaan kedisiplinan guru dan pegawai MTA',
    item: 'Guru dan pegawai yang masuk dalam daftar kedisiplinan paling banyak 5%',
    bobotOptions: [
      { score: 10, description: 'Guru dan pegawai yang masuk dalam daftar kedisiplinan paling banyak 5%' },
      { score: 7.5, description: 'Guru dan pegawai yang masuk dalam daftar kedisiplinan paling banyak 10%' },
      { score: 2.5, description: 'Guru dan pegawai yang masuk dalam daftar kedisiplinan melebihi 15%' },
      { score: 0, description: 'Tidak Baik' },
    ],
  },
  {
    id: 'SIS-BER-001',
    bidang: 'Pembinaan Karakter Santri',
    kategori: 'Kebersihan sekolah',
    item: 'Sekolah bersih, rapi, indah ada taman, hiasan dan kata kata mutiara atau motivasi di teras dan di dalam kelas',
    bobotOptions: [
      { score: 10, description: 'Sekolah bersih, rapi, indah ada taman, hiasan dan kata kata mutiara di teras dan kelas' },
      { score: 7.5, description: 'Sekolah bersih, rapi dan ada taman hanya disebagian tempat' },
      { score: 2.5, description: 'Sekolah bersih dan rapi tanpa taman' },
      { score: 0, description: 'Sekolah kotor' },
    ],
  },
  {
    id: 'SIS-MAS-001',
    bidang: 'Pembinaan Karakter Santri',
    kategori: 'Usaha untuk ketertiban di masjid',
    item: 'Masjid bersih dan rapi, siswa tertib, berdzikir dan sholat rawatib',
    bobotOptions: [
      { score: 10, description: 'Masjid bersih dan rapi, siswa tertib, berdzikir dan sholat rawatib' },
      { score: 7.5, description: 'Masjid bersih dan rapi, ada beberapa siswa tidak sholat rawatib' },
      { score: 2.5, description: 'Masjid kotor, siswa sholat tidak tertib' },
      { score: 0, description: 'Siswa banyak tidak sholat berjamaah' },
    ],
  },
  {
    id: 'PWM-KAJ-001',
    bidang: 'Hubungan Masyarakat',
    kategori: 'Adanya kegiatan kajian bersama orang tua',
    item: 'Kegiatan kajian sukses dan berjalan lancar dengan inisiatif dari sekolah',
    bobotOptions: [
      { score: 10, description: 'Kajian berjalan lancar dengan inisiatif sekolah' },
      { score: 7.5, description: 'Kajian berjalan lancar dengan inisiatif Yayasan lebih dahulu' },
      { score: 2.5, description: 'Kajian kurang sukses dan beberapa wali tidak ikut' },
      { score: 0, description: 'Tidak ada kajian sama sekali' },
    ],
  }
];
