// ============================================================
// TYPES — Modul Jadwal Pelajaran iCentre At-Tauhid
// ============================================================

// ---------- Master Data Types ----------

export type KategoriMapel = 'Umum' | 'Tahfizh' | 'Diniyyah' | 'Bahasa' | 'Praktik' | 'Olahraga';
export type StatusGuru = 'aktif' | 'cuti' | 'resign';
export type HariAktif = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';
export type TipeSlot = 'belajar' | 'istirahat' | 'shalat' | 'upacara' | 'khusus' | 'eskul';
export type Institusi = 'SMPITA' | 'SMAITA' | 'SDITA' | 'MTA';
export type Semester = 'Ganjil' | 'Genap';

export interface JamTidakBersedia {
  hari: HariAktif;
  jpMulai: number;
  jpSelesai: number;
}

// ---------- Guru ----------
export interface JadwalGuru {
  id: string;
  kodeGuru: string;
  nama: string;
  email: string;
  jabatan?: string;
  institusi: Institusi[];
  status: StatusGuru;
  warna: string;
  maksimalJamHari: number;
  maksimalJamMinggu: number;
  hariLibur: HariAktif[];
  jamTidakBersedia: JamTidakBersedia[];
  mapelDiampu: string[]; // array of mapel IDs
  createdAt?: string;
  updatedAt?: string;
}

// ---------- Mata Pelajaran ----------
export interface JadwalMapel {
  id: string;
  kode: string;
  namaMapel: string;
  durasiPerJP: number; // menit, default 45
  kategori: KategoriMapel;
  prioritasPagi: boolean;
  warna: string;
  institusi: Institusi[];
  createdAt?: string;
}

// ---------- Alokasi Mapel Per Kelas ----------
export interface AlokasiMapel {
  id: string;
  kelasId: string;
  mapelId: string;
  guruId: string; // guru yang mengampu
  jpPerMinggu: number;
  tahunAjaran: string;
  semester: Semester;
  institusi: Institusi;
}

// ---------- Kelas ----------
export interface JadwalKelas {
  id: string;
  kodeKelas: string;
  namaKelas: string;
  tingkat: string; // VII, VIII, IX, X, XI, XII, 1-6
  rombel: string; // A, B, C
  institusi: Institusi;
  tahunAjaran: string;
  waliKelasId?: string; // guru ID
  waliKelasNama?: string;
}

// ---------- Slot Waktu ----------
export interface SlotWaktu {
  jpKe: number;
  mulai: string; // HH:mm
  selesai: string; // HH:mm
  tipe: TipeSlot;
  label: string; // "Sesi 1", "Istirahat", "Shalat Dzuhur"
}

// ---------- Pengaturan Jadwal ----------
export interface PengaturanJadwal {
  id: string;
  institusi: Institusi;
  tahunAjaran: string;
  semester: Semester;
  hariAktif: HariAktif[];
  slotWaktu: SlotWaktu[]; // Slot Waktu Standar / Default
  slotWaktuPerHari?: Partial<Record<HariAktif, SlotWaktu[]>>; // Slot Waktu Khusus per Hari (opsional)
  jpPrioritasPagi: number[]; // [1, 2, 3] = JP 1,2,3 adalah waktu prioritas
}

export const getSlotWaktuForHari = (pengaturan: PengaturanJadwal | null | undefined, hari: HariAktif): SlotWaktu[] => {
  if (!pengaturan) return [];
  if (pengaturan.slotWaktuPerHari && pengaturan.slotWaktuPerHari[hari] && pengaturan.slotWaktuPerHari[hari]!.length > 0) {
    return pengaturan.slotWaktuPerHari[hari]!;
  }
  return pengaturan.slotWaktu || [];
};

export const calculateDefaultJpDuration = (pengaturan?: PengaturanJadwal | null): number => {
  if (!pengaturan || !pengaturan.slotWaktu || pengaturan.slotWaktu.length === 0) return 45;
  const belajarSlots = pengaturan.slotWaktu.filter(s => s.tipe === 'belajar');
  if (belajarSlots.length === 0) return 45;

  const first = belajarSlots[0];
  if (!first.mulai || !first.selesai) return 45;

  const [h1, m1] = first.mulai.split(':').map(Number);
  const [h2, m2] = first.selesai.split(':').map(Number);
  const duration = (h2 * 60 + m2) - (h1 * 60 + m1);
  return (duration > 0 && !isNaN(duration)) ? duration : 45;
};

// ---------- Hasil Slot Jadwal (1 sel) ----------
export interface SlotJadwal {
  id: string;
  tahunAjaran: string;
  semester: Semester;
  institusi: Institusi;
  hari: HariAktif;
  jpKe: number;
  guruId: string;
  mapelId: string;
  kelasId: string;
  isLocked: boolean;
  status: 'draft' | 'published';
}

// ---------- Draft Jadwal (semua slot) ----------
export interface DraftJadwal {
  id: string;
  institusi: Institusi;
  tahunAjaran: string;
  semester: Semester;
  status: 'draft' | 'published';
  slots: SlotJadwal[];
  generatedAt: string;
  publishedAt?: string;
  stats?: ScheduleStats;
}

// ---------- Statistik ----------
export interface ScheduleStats {
  totalSlots: number;
  filledSlots: number;
  emptySlots: number;
  conflictCount: number;
  teacherLoad: Record<string, number>; // guruId -> jumlah JP
  completionRate: number; // 0-100
}

// ---------- Conflict ----------
export type ConflictType =
  | 'TEACHER_DOUBLE' // guru mengajar 2 kelas bersamaan
  | 'CLASS_DOUBLE'   // kelas punya 2 guru bersamaan
  | 'TEACHER_OVERLOAD' // melebihi max jam
  | 'UNALLOCATED'    // JP belum terpenuhi
  | 'UNAVAILABLE'    // guru tidak bersedia jam tersebut
  | 'WRONG_SUBJECT'; // guru mengajar mapel yang tidak diampu

export interface ScheduleConflict {
  type: ConflictType;
  severity: 'error' | 'warning';
  message: string;
  guruId?: string;
  guruNama?: string;
  kelasId?: string;
  kelasNama?: string;
  hari?: HariAktif;
  jpKe?: number;
  mapelId?: string;
  suggestion?: string;
  slotIds?: string[];
}

// ---------- Scheduler Input/Output ----------
export interface SchedulerInput {
  institusi: Institusi;
  tahunAjaran: string;
  semester: Semester;
  kelas: JadwalKelas[];
  guru: JadwalGuru[];
  mapel: JadwalMapel[];
  alokasi: AlokasiMapel[];
  pengaturan: PengaturanJadwal;
  lockedSlots: SlotJadwal[];
}

export interface SchedulerOutput {
  success: boolean;
  slots: SlotJadwal[];
  conflicts: ScheduleConflict[];
  stats: ScheduleStats;
  durationMs: number;
  message: string;
}

// ---------- Validation Result ----------
export interface ValidationResult {
  isValid: boolean;
  errors: ScheduleConflict[];
  warnings: ScheduleConflict[];
  summary: {
    noTeacherConflict: boolean;
    noClassConflict: boolean;
    allJPAllocated: boolean;
    teacherLoadValid: boolean;
    noUnavailableViolation: boolean;
  };
}

// ---------- View Modes ----------
export type ViewMode = 'grid-hari' | 'grid-kelas' | 'list-guru' | 'list-kelas' | 'tahfizh' | 'statistik';
export type ActiveTab = 'jadwal' | 'masterData' | 'generate' | 'statistik' | 'pengaturan';

// ---------- Filter State ----------
export interface JadwalFilter {
  hari?: HariAktif | 'semua';
  kelasId?: string;
  guruId?: string;
  mapelId?: string;
  kategori?: KategoriMapel | 'semua';
  showKonflik?: boolean;
}

// ---------- Undo/Redo History ----------
export interface HistoryEntry {
  slots: SlotJadwal[];
  timestamp: number;
  label: string; // "Drag kelas VII-A JP3", "Generate otomatis", etc.
}

// ---------- Color Map ----------
export const KATEGORI_COLORS: Record<KategoriMapel, string> = {
  'Umum':    '#3b82f6', // biru
  'Tahfizh': '#22c55e', // hijau
  'Diniyyah':'#a855f7', // ungu
  'Bahasa':  '#f59e0b', // kuning
  'Praktik': '#f97316', // oranye
  'Olahraga':'#06b6d4', // cyan
};

export const KATEGORI_BG: Record<KategoriMapel, string> = {
  'Umum':    '#eff6ff',
  'Tahfizh': '#f0fdf4',
  'Diniyyah':'#faf5ff',
  'Bahasa':  '#fffbeb',
  'Praktik': '#fff7ed',
  'Olahraga':'#ecfeff',
};

export const HARI_LIST: HariAktif[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const INSTITUSI_LIST: Institusi[] = ['SMPITA', 'SMAITA', 'SDITA', 'MTA'];

export const KATEGORI_LIST: KategoriMapel[] = ['Umum', 'Tahfizh', 'Diniyyah', 'Bahasa', 'Praktik', 'Olahraga'];
