export interface GeneralIndicator {
  number: number;
  text: string;
}

export interface GeneralCategory {
  number: number;
  name: string;
  code: string;
  indicators: GeneralIndicator[];
}

export const GENERAL_SUPERVISION_CATEGORIES: GeneralCategory[] = [
  {
    number: 1,
    name: 'Mengajar',
    code: 'mengajar',
    indicators: [
      { number: 1, text: 'Guru menyapa peserta didik dengan memberi salam' },
      { number: 2, text: 'Memotivasi Siswa agar semangat' },
      { number: 3, text: 'Mendemonstrasikan materi yang akan disampaikan' },
      { number: 4, text: 'Menyampaikan tujuan pembelajaran' },
      { number: 5, text: 'Melakukan umpan balik kepada siswa' },
      { number: 6, text: 'Menyampaikan materi sesuai dengan tujuan pembelajaran' },
      { number: 7, text: 'Menyampaikan materi dari mudah ke susah' },
      { number: 8, text: 'Menggunakan Bahasa Indonesia yang baik' },
      { number: 9, text: 'Menggunakan tulisan yang baik' },
      { number: 10, text: 'Merancang pembelajaran yang menyenangkan' },
      { number: 11, text: 'Menggunakan media pembelajaran' },
      { number: 12, text: 'Menggunakan metode pembelajaran' },
      { number: 13, text: 'Mengapresiasi setiap siswa yang bertanya dan antusias' },
      { number: 14, text: 'Memberikan tugas siswa untuk menguji pemahaman' },
      { number: 15, text: 'Merefleksikan materi yang disampaikan' },
      { number: 16, text: 'Menyimpulkan materi yang disampaikan' },
      { number: 17, text: 'Menutup kegiatan dengan salam' }
    ]
  },
  {
    number: 2,
    name: 'Pengelolaan Kelas',
    code: 'pengelolaan_kelas',
    indicators: [
      { number: 1, text: 'Kelas tersusun rapi dan bersih' },
      { number: 2, text: 'Barang-barang tersusun rapi' },
      { number: 3, text: 'Penataan meja siswa rapi' },
      { number: 4, text: 'Penataan meja Guru (Vas Bunga, bendera merah putih, dll)' },
      { number: 5, text: 'Penataan kelas yang menarik' },
      { number: 6, text: 'Sepatu siswa tersusun rapi' },
      { number: 7, text: 'Penataan lemari dalam kelas yang rapi' },
      { number: 8, text: 'Ada jadwal piket, papan absensi, jadwal pembelajaran, dll.' },
      { number: 9, text: 'Hasil karya siswa tersusun rapi' }
    ]
  },
  {
    number: 3,
    name: 'Wawancara Siswa',
    code: 'wawancara_siswa',
    indicators: [
      { number: 1, text: 'Guru sering datang terlambat saat masuk pembelajaran' },
      { number: 2, text: 'Guru mengajar sering marah-marah' },
      { number: 3, text: 'Guru sering mengucapkan kata kasar' },
      { number: 4, text: 'Guru ngajarnya bagus' },
      { number: 5, text: 'Guru sering menjaga saat jam istirahat, sholat, tidur siang' },
      { number: 6, text: 'Guru mengajar menggunakan alat peraga' },
      { number: 7, text: 'Guru sering main HP saat mengajar' },
      { number: 8, text: 'Guru sering kasih PR' },
      { number: 9, text: 'Guru memberikan tugas saat pembelajaran' },
      { number: 10, text: 'Guru sering menilai tugas yang diberikan' }
    ]
  },
  {
    number: 4,
    name: 'Penilaian Di Luar Aktivitas Kelas',
    code: 'luar_kelas',
    indicators: [
      { number: 1, text: 'Keaktifan dalam grup' },
      { number: 2, text: 'Keaktifan dalam kepanitiaan' },
      { number: 3, text: 'Keaktifan jaga tidur siang' },
      { number: 4, text: 'Kepedulian terhadap permasalahan di kelas' },
      { number: 5, text: 'Kepedulian terhadap kebersihan kelas dan lingkungan' },
      { number: 6, text: 'Keteladanan' }
    ]
  }
];

export interface GeneralSupervisionItem {
  id?: string;
  supervision_id?: string;
  category_code: string;
  category_name: string;
  indicator_number: number;
  indicator_text: string;
  score: number; // 1 to 5 scale
  notes?: string;
}

export interface StudentInterviewNote {
  id: string;
  student_name: string;
  class_name?: string;
  observation_result: string;
}

export interface GeneralSupervision {
  id?: string;
  teacher_id?: string;
  teacher_name: string;
  position: 'Guru Mata Pelajaran' | 'Wali Kelas' | 'Guru & Wali Kelas' | string;
  subject?: string;
  institution?: string;
  supervision_date: string;
  period: string;
  year: string;
  status: 'draft' | 'submitted' | 'approved';
  
  // Category Subtotals
  score_mengajar?: number;
  max_mengajar?: number;
  score_pengelolaan_kelas?: number;
  max_pengelolaan_kelas?: number;
  score_wawancara_siswa?: number;
  max_wawancara_siswa?: number;
  score_luar_kelas?: number;
  max_luar_kelas?: number;

  total_score: number;
  max_score: number;
  percentage: number;
  category?: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Kurang';
  
  // Qualitative Feedback
  strengths?: string;
  weaknesses?: string;
  recommendations?: string;
  action_plan?: string;
  general_notes?: string;
  
  // Student Interview Records
  student_interviews?: StudentInterviewNote[];
  
  // Photos
  documentation_photos?: string[];

  // Signatory info
  headmaster_name?: string;
  mudir_name?: string;

  created_at: string;
  updated_at: string;

  items?: GeneralSupervisionItem[];
}

export const getGeneralCategoryColor = (category?: string): string => {
  switch (category) {
    case 'Sangat Baik': return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'Baik': return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'Cukup': return 'bg-amber-100 text-amber-800 border-amber-300';
    case 'Kurang': return 'bg-rose-100 text-rose-800 border-rose-300';
    default: return 'bg-slate-100 text-slate-800 border-slate-300';
  }
};

export const getGeneralGradeFromPercentage = (percentage: number): 'Sangat Baik' | 'Baik' | 'Cukup' | 'Kurang' => {
  if (percentage >= 88) return 'Sangat Baik';
  if (percentage >= 75) return 'Baik';
  if (percentage >= 60) return 'Cukup';
  return 'Kurang';
};

export const isCategoryActiveForPosition = (catCode: string, position?: string): boolean => {
  if (position === 'Guru Mata Pelajaran' && catCode === 'pengelolaan_kelas') {
    return false;
  }
  return true;
};

export const isIndicatorActiveForPosition = (catCode: string, _indicatorNumber: number, position?: string): boolean => {
  if (position === 'Guru Mata Pelajaran' && catCode === 'pengelolaan_kelas') {
    return false;
  }
  return true;
};

