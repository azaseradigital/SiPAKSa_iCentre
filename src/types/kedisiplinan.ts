/**
 * types/kedisiplinan.ts
 * Kontrak data menu Kedisiplinan (Kurikulum Adab ET 2026 / RUMUZ).
 */

export type RumpunAdab = 'guru' | 'petugas' | 'sesama_santri' | 'tamu' | 'orang_tua';

export interface AdabIndikator {
  kode: string;
  adabKode: string;
  indikator: string;
  program: string;
  evaluasi: string;
  tindakLanjut: string;
  urutan: number;
  isActive: boolean;
}

export interface AdabMasterItem {
  kode: string;
  rumpun: RumpunAdab;
  rumpunLabel: string;
  judul: string;
  gejala: string;
  sasaran: string;
  urutan: number;
  indikator: AdabIndikator[];
}

export interface MasterAdabData {
  adab: AdabMasterItem[];
  totalAdab: number;
  totalIndikator: number;
  rubrik: {
    status: ObservasiStatus[];
    bantuan: ObservasiBantuan[];
    jenisBukti: JenisBukti[];
    catatan: string;
  };
}

// ── Adab prioritas ──────────────────────────────────────────────────────────

export interface AdabPrioritas {
  id: string;
  indikatorKode: string;
  periode: string;
  lembaga: string;
  pic: string;
  kesempatan: string;
  catatan: string | null;
  isActive: boolean;
  adabIndikator: string | null;
  adabKode: string | null;
  adabJudul: string | null;
  rumpun: RumpunAdab | null;
  rumpunLabel: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface AdabPrioritasPayload {
  indikatorKode: string;
  periode: string;
  lembaga?: string;
  pic?: string;
  kesempatan?: string;
  catatan?: string | null;
  isActive?: boolean;
}

// ── Observasi adab ──────────────────────────────────────────────────────────

export type ObservasiStatus = 'B0' | 'B1' | 'B2' | 'B3' | 'BT';
export type ObservasiBantuan = 'mandiri' | 'pengingat' | 'bimbingan';
export type JenisBukti = 'kebiasaan' | 'latihan';

export interface AdabObservasi {
  id: string;
  santriId: string | null;
  santriNama: string;
  kelas: string | null;
  lembaga: string | null;
  indikatorKode: string;
  tanggal: string;
  kesempatan: string;
  perilaku: string;
  bantuan: ObservasiBantuan;
  status: ObservasiStatus;
  alasan: string | null;
  jenisBukti: JenisBukti;
  tindakLanjut: string | null;
  pencatatUid: string | null;
  pencatatNama: string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface AdabObservasiPayload {
  santriId?: string | null;
  santriNama: string;
  kelas?: string | null;
  lembaga?: string | null;
  indikatorKode: string;
  tanggal: string;
  kesempatan?: string;
  perilaku: string;
  bantuan: ObservasiBantuan;
  status: ObservasiStatus;
  alasan?: string | null;
  jenisBukti?: JenisBukti;
  tindakLanjut?: string | null;
}

export interface ObservasiListParams {
  santri_id?: string;
  indikator_kode?: string;
  status?: ObservasiStatus;
  lembaga?: string;
  kelas?: string;
  start_date?: string;
  end_date?: string;
  include_deleted?: boolean;
  limit?: number;
}

// ── Pendampingan santri ─────────────────────────────────────────────────────

export type KategoriAkar =
  | 'rindu_rumah' | 'konflik_teman' | 'tekanan_hafalan' | 'kesehatan'
  | 'keluarga' | 'krisis_spiritual' | 'lainnya';

export type EvaluasiPendampinganStatus = 'belum' | 'membaik' | 'stabil' | 'memburuk';

export interface PendampinganSantri {
  id: string;
  santriId: string | null;
  santriNama: string;
  kelas: string | null;
  lembaga: string | null;
  tanggal: string;
  gejala: string;
  kategoriAkar: KategoriAkar;
  akarMasalah: string;
  tindakLanjut: string;
  evaluasiStatus: EvaluasiPendampinganStatus;
  evaluasiTanggal: string | null;
  evaluasiCatatan: string | null;
  pelanggaranId: string | null;
  pencatatUid: string | null;
  pencatatNama: string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface PendampinganPayload {
  santriId?: string | null;
  santriNama: string;
  kelas?: string | null;
  lembaga?: string | null;
  tanggal: string;
  gejala: string;
  kategoriAkar?: KategoriAkar;
  akarMasalah?: string;
  tindakLanjut: string;
  evaluasiStatus?: EvaluasiPendampinganStatus;
  evaluasiTanggal?: string | null;
  evaluasiCatatan?: string | null;
  pelanggaranId?: string | null;
}

export interface PendampinganListParams {
  santri_id?: string;
  status?: EvaluasiPendampinganStatus;
  kategori_akar?: KategoriAkar;
  lembaga?: string;
  kelas?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
}

// ── Keteladanan guru (Uswah) ────────────────────────────────────────────────

export type KeteladananIndikatorKey =
  | 'hadir_lebih_awal' | 'menyapa_santri' | 'teladan_adab_prioritas'
  | 'kesiapan_mengajar' | 'tindak_lanjut_pembinaan';

export type KeteladananNilai = 'terlaksana' | 'sebagian' | 'belum';
export type KeteladananSumber = 'pimpinan' | 'koordinator' | 'rekan' | 'diri_sendiri';

export interface KeteladananGuru {
  id: string;
  uid: string;
  namaGuru: string;
  jabatan: string | null;
  lembaga: string | null;
  periode: string;
  tanggal: string;
  indikatorKey: KeteladananIndikatorKey;
  nilai: KeteladananNilai;
  sumber: KeteladananSumber;
  catatan: string | null;
  tindakLanjut: string | null;
  pencatatUid: string | null;
  pencatatNama: string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface KeteladananPayload {
  uid: string;
  namaGuru: string;
  jabatan?: string | null;
  lembaga?: string | null;
  periode: string;
  tanggal: string;
  indikatorKey: KeteladananIndikatorKey;
  nilai: KeteladananNilai;
  sumber?: KeteladananSumber;
  catatan?: string | null;
  tindakLanjut?: string | null;
}

export interface KeteladananListParams {
  uid?: string;
  periode?: string;
  lembaga?: string;
  indikator_key?: KeteladananIndikatorKey;
  nilai?: KeteladananNilai;
  start_date?: string;
  end_date?: string;
  limit?: number;
}

// ── Evaluasi 90 hari ────────────────────────────────────────────────────────

export type FaseEvaluasi = 1 | 2 | 3;

export interface Evaluasi90Hari {
  id: string;
  periodeMulai: string;
  periodeSelesai: string | null;
  fase: FaseEvaluasi;
  indikator: string;
  target: string | null;
  realisasi: string | null;
  sudah: boolean;
  skor: number | null;
  catatan: string | null;
  penanggungJawab: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface Evaluasi90HariPayload {
  periodeMulai: string;
  periodeSelesai?: string | null;
  fase: FaseEvaluasi;
  indikator: string;
  target?: string | null;
  realisasi?: string | null;
  sudah?: boolean;
  skor?: number | null;
  catatan?: string | null;
  penanggungJawab?: string | null;
}

export interface EvaluasiListParams {
  periode_mulai?: string;
  fase?: FaseEvaluasi;
  limit?: number;
}

// ── Rekap ───────────────────────────────────────────────────────────────────

export interface StatusHitung {
  total: number;
  B0: number;
  B1: number;
  B2: number;
  B3: number;
  BT: number;
}

export interface RekapSantriItem {
  santriId: string | null;
  santriNama: string;
  kelas: string | null;
  lembaga: string | null;
  observasi: StatusHitung;
  pendampingan: { total: number; belum: number; membaik: number; stabil: number; memburuk: number };
}

export interface RekapIndikatorItem extends StatusHitung {
  indikatorKode: string;
  adabKode: string;
  adabJudul: string;
  rumpun: RumpunAdab;
  rumpunLabel: string;
  indikator: string;
  jumlahSantri: number;
  terakhirTanggal: string | null;
}

export interface RekapSantriData {
  filter: {
    santriId: string | null;
    lembaga: string | null;
    kelas: string | null;
    startDate: string | null;
    endDate: string | null;
  };
  santri: RekapSantriItem[];
  indikator: RekapIndikatorItem[];
  totalObservasi: number;
  totalPendampingan: number;
}

export interface RekapGuruItem {
  staffId: string;
  uid: string | null;
  nama: string;
  jabatan: string | null;
  lembaga: string | null;
  presensi: { hariTercatat: number; hariCheckIn: number; checkInTerakhir: string | null } | null;
  izin: { jumlah: number; hari: number; perJenis: Record<string, number> } | null;
  piket: { hari: number } | null;
  ptkAbsensi: { total: number; perStatus: Record<string, number> } | null;
  tahfizh: {
    hariTercatat: number; hariWajib: number; hariTerpenuhi: number; hariBolong: number; totalEntri: number;
  } | null;
  tindakan: {
    total: number;
    perTingkat: Record<string, number>;
    terakhir: { id: string; tingkat: string; status: string; periodeBulan: string; dibuatPada: string | null } | null;
  } | null;
  keteladanan: {
    total: number;
    perNilai: Record<string, number>;
    perIndikator: Record<string, Record<string, number>>;
  } | null;
  supervisi: {
    umum: { jumlah: number; rataPersentase: number | null } | null;
    tahfidz: { jumlah: number; rataPersentase: number | null } | null;
  };
}

export interface RekapGuruData {
  periode: string;
  rentang: { mulai: string; selesai: string };
  lembaga: string | null;
  guru: RekapGuruItem[];
  catatanSumber: string;
}
