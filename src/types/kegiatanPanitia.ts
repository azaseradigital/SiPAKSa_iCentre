/**
 * Tipe modul Panitia Kegiatan.
 * Menyesuaikan baris D1 (snake_case) supaya tidak perlu pemetaan ganda.
 */

export type KegiatanStatus = 'persiapan' | 'berjalan' | 'selesai' | 'batal';
export type TugasStatus = 'belum' | 'proses' | 'selesai';
export type KonfirmasiStatus = 'belum' | 'hadir' | 'izin' | 'tidak_hadir';
export type AbsensiStatus = 'hadir' | 'izin' | 'sakit' | 'alfa';
export type SertifikatJenis = 'peserta' | 'panitia' | 'narasumber';
export type SertifikatStatus = 'draft' | 'terbit';
export type PendaftaranStatus = 'baru' | 'dikonfirmasi' | 'ditolak';
export type JenisKelamin = 'ikhwan' | 'akhwat';
export type RuangJenis = 'akhwat' | 'ikhwan' | 'umum';

export interface KegiatanAkses {
  canCreate: boolean;
  canEdit: boolean;
  /** Boleh mencatat kehadiran lewat Pindai QR / ubah status absensi. */
  canAbsen: boolean;
  finance: boolean;
}

export interface KegiatanRow {
  id: string;
  nama: string;
  kategori: string;
  lokasi: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  ketua_nama: string;
  kode_sertifikat: string;
  status: KegiatanStatus;
  catatan: string;
  pendaftaran_buka?: number;
  created_at: string;
  updated_at: string;
  tugas_total?: number;
  tugas_selesai?: number;
  peserta_total?: number;
  peserta_hadir?: number;
  sertifikat_total?: number;
}

export interface TugasRow {
  id: string;
  kegiatan_id: string;
  kelompok: string;
  judul: string;
  pic: string;
  tenggat: string;
  status: TugasStatus;
  catatan: string;
  urutan: number;
  created_at: string;
  updated_at: string;
}

export interface PesertaRow {
  id: string;
  kegiatan_id: string;
  nama: string;
  lembaga: string;
  unit: string;
  kontak: string;
  status_konfirmasi: KonfirmasiStatus;
  catatan: string;
  /** Ruang acara yang dipilih panitia; '' berarti belum ditempatkan. */
  ruang_id?: string;
  urutan: number;
  created_at: string;
  updated_at: string;
}

/** Koordinator satu ruang acara; `kontak` boleh kosong. */
export interface RuangKoordinator {
  anggota_id: string;
  nama: string;
  kontak: string;
  urutan?: number;
}

/** Isian dialog kelola ruang; nama diambil dari daftar anggota acara. */
export interface RuangKoordinatorDraft {
  anggota_id: string;
  kontak: string;
}

/** Ruang/area acara. Kapasitas 0 berarti tanpa batas (hanya peringatan lembut). */
export interface RuangRow {
  id: string;
  kegiatan_id: string;
  nama: string;
  jenis: RuangJenis;
  kapasitas: number;
  urutan: number;
  created_at: string;
  updated_at: string;
  /** Koordinator ruang; tidak dikirim bila ruang baru/kosong. */
  koordinator?: RuangKoordinator[];
}

export interface AnggotaRow {
  id: string;
  kegiatan_id: string;
  nama: string;
  peran: string;
  lembaga: string;
  user_uid: string;
  user_email: string;
  /** Peserta acara yang juga orang ini; kartu & sertifikat mengikuti tautan. */
  peserta_id?: string;
  urutan: number;
  created_at: string;
}

export interface RundownRow {
  id: string;
  kegiatan_id: string;
  hari_ke: number;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  agenda: string;
  pic: string;
  catatan: string;
  urutan: number;
  created_at: string;
  updated_at: string;
}

export interface AbsensiRow {
  id: string;
  kegiatan_id: string;
  peserta_id: string;
  tanggal: string;
  status: AbsensiStatus;
  catatan: string;
  /** Jam WIB tiap sesi (`HH:MM`); kosong = belum dipindai. */
  jam_pagi?: string;
  jam_siang?: string;
  jam_pulang?: string;
  updated_at: string;
}

export interface SertifikatRow {
  id: string;
  kegiatan_id: string;
  peserta_id: string;
  nama: string;
  jenis: SertifikatJenis;
  nomor: string;
  tanggal_terbit: string;
  status: SertifikatStatus;
  created_at: string;
  updated_at: string;
}

/** Gambar tanda tangan (slot kiri lalu kanan) dan stempel sertifikat satu acara. */
export interface GambarTtdSertifikat {
  tandaTangan: (string | null)[];
  stempel: string | null;
  updatedAt?: string | null;
}

/**
 * Pendaftar publik. Disimpan terpisah dari data pondok dan dari daftar peserta
 * acara; `peserta_id` terisi hanya setelah panitia menjadikannya peserta.
 */
export interface PendaftaranRow {
  id: string;
  kegiatan_id: string;
  kode: string;
  nama: string;
  jenis_kelamin: JenisKelamin;
  asal_instansi: string;
  jabatan: string;
  kontak: string;
  email: string;
  perlu_penginapan: number;
  catatan: string;
  status: PendaftaranStatus;
  peserta_id: string;
  created_at: string;
  updated_at: string;
}

export interface KegiatanPublikInfo {
  event: {
    id: string;
    nama: string;
    kategori: string;
    lokasi: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
    ketua_nama: string;
  };
  terbuka: boolean;
  alasan: string;
  jumlah_pendaftar: number;
}

/** Rundown versi publik: kolom catatan internal panitia sengaja tidak dikirim. */
export interface RundownPublikRow {
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  agenda: string;
  pic: string;
}

export interface JadwalPesertaKoordinator {
  nama: string;
  kontak: string;
}

export interface JadwalPesertaRuang {
  nama: string;
  jenis: RuangJenis;
  /** Nama + WhatsApp koordinator ruang; kosong bila belum diatur. */
  koordinator?: JadwalPesertaKoordinator[];
}

export interface JadwalPesertaInfo {
  peserta: { kode: string; nama: string };
  /** Ruang peserta bila pendaftaran tertaut dan penempatan sah; null bila belum. */
  ruang: JadwalPesertaRuang | null;
  event: {
    id: string;
    nama: string;
    lokasi: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
  };
  rundown: RundownPublikRow[];
}

export interface KegiatanDetail {
  event: KegiatanRow;
  tugas: TugasRow[];
  peserta: PesertaRow[];
  ruang?: RuangRow[];
  anggota: AnggotaRow[];
  rundown: RundownRow[];
  absensi: AbsensiRow[];
  sertifikat: SertifikatRow[];
  pendaftaran: PendaftaranRow[];
  access: KegiatanAkses;
}

export interface KegiatanListResponse {
  items: KegiatanRow[];
  access: KegiatanAkses;
}

// ─── Siaran kegiatan (proyektor bersama) ─────────────────────────────────────

export type SiaranTampilan = 'idle' | 'materi' | 'pengumuman' | 'video';

export interface SiaranMateri {
  id: string;
  judul: string;
  slides: string[];
  urutan?: number;
  created_at?: string;
  updated_at?: string;
}

export interface SiaranState {
  aktif: boolean;
  tampilan: SiaranTampilan;
  materi_id: string;
  halaman: number;
  pengumuman: string;
  video_url: string;
  diubah_oleh?: string;
  diubah_pada: string;
}

export interface SiaranPanelInfo {
  materi: SiaranMateri[];
  state: SiaranState;
}

export interface SesiBerjalanInfo {
  agenda: string;
  pic: string;
  waktu_mulai: string;
  waktu_selesai: string;
}

export interface SiaranPublikInfo {
  event: {
    id: string;
    nama: string;
    lokasi: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
  };
  sesi_berjalan: SesiBerjalanInfo | null;
  siaran: {
    aktif: boolean;
    tampilan: SiaranTampilan;
    pengumuman: string;
    video_url: string;
    halaman: number;
    materi: { id: string; judul: string; slides: string[] } | null;
    diubah_pada: string;
  };
}
