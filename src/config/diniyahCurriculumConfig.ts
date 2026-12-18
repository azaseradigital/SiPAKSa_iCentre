// Konfigurasi & Preset Mata Pelajaran Diniyah
export interface DiniyahMapel {
  id: string;
  nama: string;
  kategori: string; // contoh: 'MUATAN DINIYAH', 'MUATAN LOKAL', 'MUATAN UMUM'
  kkm: number;
  urutan?: number;
}

export interface StudentDiniyahScore {
  mapelId: string;
  mapelNama: string;
  kategori: string;
  kkm: number;
  nilai: number | null;
  predikat?: string;
  keterangan?: string;
}

export interface StudentDiniyahRaport {
  student_id: string;
  nis?: string;
  nisn?: string;
  nama: string;
  kelas: string;
  lembaga: 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA';
  tahun_ajaran: string;
  semester: string; // '1' | '2'
  periode: 'PTS' | 'PAS';
  
  // Nilai Akademik
  scores: Record<string, StudentDiniyahScore>; // key: mapelId
  customMapels?: DiniyahMapel[]; // jika kelas/santri punya daftar mapel custom tersendiri
  
  // Rata-rata & Prestasi
  rataRata?: number;
  predikatRataRata?: string;
  keteranganRataRata?: string;
  peringkat?: number | string;
  
  // Kepribadian
  sikap?: 'SANGAT BAIK' | 'BAIK' | 'CUKUP' | 'KURANG' | string;
  kerajinan?: 'SANGAT BAIK' | 'BAIK' | 'CUKUP' | 'KURANG' | string;
  kesungguhan?: 'SANGAT BAIK' | 'BAIK' | 'CUKUP' | 'KURANG' | string;
  
  // Ketidakhadiran
  sakit?: number | string;
  izin?: number | string;
  alpa?: number | string;
  
  // Catatan & Keputusan
  catatan?: string;
  keputusan?: string; // misal '-' atau 'Naik ke Kelas ...' atau 'Lulus'
  
  // Tanda Tangan
  wali_kelas?: string;
  kepala_sekolah?: string;
  tempat?: string;
  tanggal?: string;
  
  updated_at?: string;
}

// Preset Mata Pelajaran Default Resmi untuk MTA (Manzhumah Takhoshush Al-Qur'an)
export const DEFAULT_MTA_MAPEL: DiniyahMapel[] = [
  // A. MUATAN DINIYAH
  { id: 'mta_adab', nama: 'Adab Penuntut Ilmu', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 1 },
  { id: 'mta_aqidah', nama: 'Aqidah', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 2 },
  { id: 'mta_fiqih', nama: 'Fiqih Ibadah', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 3 },
  
  // B. MUATAN LOKAL
  { id: 'mta_tahfizh', nama: 'Tahfizh', kategori: 'MUATAN LOKAL', kkm: 80, urutan: 4 },
  { id: 'mta_tajwid', nama: 'Tajwid', kategori: 'MUATAN LOKAL', kkm: 85, urutan: 5 },
  { id: 'mta_tuhfah', nama: 'Tuhfatul Athfal', kategori: 'MUATAN LOKAL', kkm: 80, urutan: 6 },
  { id: 'mta_hadits', nama: 'Hadits', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 7 },
  { id: 'mta_muhadatsah', nama: 'Percakapan Bahasa Arab', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 8 },
  { id: 'mta_nahwu', nama: 'Nahwu Sharaf', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 9 },
  { id: 'mta_ekskul', nama: 'Ekstrakurikuler', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 10 },
];

// Preset Default untuk SDITA
export const DEFAULT_SDITA_MAPEL: DiniyahMapel[] = [
  { id: 'sdita_aqidah', nama: 'Aqidah Akhlak', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 1 },
  { id: 'sdita_fiqih', nama: 'Fiqih Ibadah', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 2 },
  { id: 'sdita_adab', nama: 'Adab & Doa Harian', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 3 },
  { id: 'sdita_tahfizh', nama: 'Tahfizh Al-Quran', kategori: 'MUATAN LOKAL', kkm: 75, urutan: 4 },
  { id: 'sdita_tajwid', nama: 'Tajwid', kategori: 'MUATAN LOKAL', kkm: 75, urutan: 5 },
  { id: 'sdita_arab', nama: 'Bahasa Arab Dasar', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 6 },
  { id: 'sdita_hadits', nama: 'Hadits Pilihan', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 7 },
  { id: 'sdita_ekskul', nama: 'Ekstrakurikuler', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 8 },
];

// Preset Default untuk SMPITA
export const DEFAULT_SMPITA_MAPEL: DiniyahMapel[] = [
  { id: 'smpita_aqidah', nama: 'Aqidah', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 1 },
  { id: 'smpita_fiqih', nama: 'Fiqih', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 2 },
  { id: 'smpita_adab', nama: 'Adab & Akhlaq', kategori: 'MUATAN DINIYAH', kkm: 70, urutan: 3 },
  { id: 'smpita_tahfizh', nama: 'Tahfizh Al-Quran', kategori: 'MUATAN LOKAL', kkm: 80, urutan: 4 },
  { id: 'smpita_tajwid', nama: 'Tajwid & Matan', kategori: 'MUATAN LOKAL', kkm: 80, urutan: 5 },
  { id: 'smpita_hadits', nama: 'Hadits Arba\'in', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 6 },
  { id: 'smpita_arab', nama: 'Bahasa Arab & Nahwu', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 7 },
  { id: 'smpita_ekskul', nama: 'Ekstrakurikuler', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 8 },
];

// Preset Default untuk SMAITA
export const DEFAULT_SMAITA_MAPEL: DiniyahMapel[] = [
  { id: 'smaita_aqidah', nama: 'Aqidah & Manhaj', kategori: 'MUATAN DINIYAH', kkm: 75, urutan: 1 },
  { id: 'smaita_fiqih', nama: 'Fiqih & Ushul Fiqih', kategori: 'MUATAN DINIYAH', kkm: 75, urutan: 2 },
  { id: 'smaita_adab', nama: 'Adab Penuntut Ilmu', kategori: 'MUATAN DINIYAH', kkm: 75, urutan: 3 },
  { id: 'smaita_tahfizh', nama: 'Tahfizh Al-Quran', kategori: 'MUATAN LOKAL', kkm: 80, urutan: 4 },
  { id: 'smaita_tajwid', nama: 'Kajian Tajwid & Jazariyah', kategori: 'MUATAN LOKAL', kkm: 85, urutan: 5 },
  { id: 'smaita_hadits', nama: 'Kajian Hadits', kategori: 'MUATAN LOKAL', kkm: 75, urutan: 6 },
  { id: 'smaita_arab', nama: 'Bahasa Arab (Nahwu & Sharaf)', kategori: 'MUATAN LOKAL', kkm: 75, urutan: 7 },
  { id: 'smaita_ekskul', nama: 'Ekstrakurikuler', kategori: 'MUATAN LOKAL', kkm: 70, urutan: 8 },
];

export const getDefaultMapelForLembaga = (lembaga: string): DiniyahMapel[] => {
  const clean = (lembaga || '').toUpperCase().trim();
  if (clean.includes('MTA')) return DEFAULT_MTA_MAPEL;
  if (clean.includes('SDITA') || clean === 'SD') return DEFAULT_SDITA_MAPEL;
  if (clean.includes('SMPITA') || clean === 'SMP') return DEFAULT_SMPITA_MAPEL;
  if (clean.includes('SMAITA') || clean === 'SMA') return DEFAULT_SMAITA_MAPEL;
  return DEFAULT_MTA_MAPEL;
};

// Hitung Predikat berdasarkan Nilai & KKM
export const calculatePredikat = (nilai: number | null | undefined, kkm: number = 70): string => {
  if (nilai === null || nilai === undefined || isNaN(nilai)) return '-';
  if (nilai >= 90) return 'A';
  if (nilai >= 80) return 'B';
  if (nilai >= kkm) return 'C';
  return 'D';
};

// Hitung Keterangan berdasarkan Nilai & KKM
export const calculateKeterangan = (nilai: number | null | undefined, kkm: number = 70): string => {
  if (nilai === null || nilai === undefined || isNaN(nilai)) return '-';
  if (nilai >= 80) return 'Terlampaui';
  if (nilai >= kkm) return 'Tercapai';
  return 'Tidak Tercapai';
};

// Predikat & Keterangan untuk Nilai Rata-rata Prestasi Santri
export const calculateRataRataSummary = (avg: number | null | undefined) => {
  if (avg === null || avg === undefined || isNaN(avg) || avg === 0) {
    return { predikat: '-', keterangan: '-' };
  }
  let predikat = 'C';
  let keterangan = 'Cukup';

  if (avg >= 90) {
    predikat = 'A';
    keterangan = 'Sangat Baik';
  } else if (avg >= 80) {
    predikat = 'B';
    keterangan = 'Baik';
  } else if (avg >= 70) {
    predikat = 'C';
    keterangan = 'Cukup';
  } else {
    predikat = 'D';
    keterangan = 'Kurang';
  }

  return { predikat, keterangan };
};

// Template Catatan Wali Kelas / Pembimbing
export const DINIYAH_CATATAN_TEMPLATES = [
  "Terus semangat dalam menghafal dan murojaah tingkatkan terus prestasi belajar",
  "Alhamdulillah perkembangan belajar sangat baik, pertahankan dan tingkatkan prestasi",
  "Tingkatkan kedisiplinan dan fokus dalam mempelajari ilmu-ilmu syar'i",
  "Semangat terus dalam menuntut ilmu, semoga Allah memberkahi setiap langkah perjuanganmu",
  "Perlu peningkatan pada hafalan dan mutaba'ah harian, tetap semangat belajar!",
  "Masya Allah, akhlak dan semangat belajarnya sangat baik, terus istiqomah."
];
