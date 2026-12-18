-- ============================================================
-- Migration 009: Academic Calendar, Raport Settings & Data
-- ============================================================

CREATE TABLE IF NOT EXISTS academic_calendar_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  cat TEXT,
  start_date TEXT,
  end_date TEXT,
  description TEXT,
  lembaga TEXT,
  tp TEXT,
  abbr TEXT,
  raw_json TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_calendar_tp ON academic_calendar_events(tp);
CREATE INDEX IF NOT EXISTS idx_calendar_dates ON academic_calendar_events(start_date, end_date);

CREATE TABLE IF NOT EXISTS raport_settings (
  lembaga TEXT PRIMARY KEY,
  nama_sekolah TEXT,
  nama_sekolah_kop TEXT,
  alamat_sekolah TEXT,
  kepala_sekolah TEXT,
  niy_kepala_sekolah TEXT,
  tahun_ajaran_aktif TEXT,
  semester_aktif TEXT,
  periode_ujian_aktif TEXT,
  tanggal_raport_default TEXT,
  tempat_raport_default TEXT,
  catatan_umum_raport TEXT,
  raw_json TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS kurikulum_raport (
  id TEXT PRIMARY KEY,
  lembaga TEXT,
  kelas TEXT,
  periode TEXT,
  tipe_target TEXT,
  bulan_ke INTEGER,
  durasi_hari INTEGER,
  hari_aktif INTEGER,
  kurikulum_detail_json TEXT,
  raw_json TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_kurikulum_lembaga ON kurikulum_raport(lembaga);
CREATE INDEX IF NOT EXISTS idx_kurikulum_kelas ON kurikulum_raport(kelas);

CREATE TABLE IF NOT EXISTS raport_data (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  exam_type TEXT NOT NULL,
  semester TEXT NOT NULL,
  tahun_ajaran TEXT NOT NULL,
  catatan_makhraj TEXT,
  catatan_shifatul TEXT,
  catatan_tajwid TEXT,
  catatan_pembimbing TEXT,
  catatan_ghunnah TEXT,
  catatan_mad TEXT,
  catatan_waqaf TEXT,
  makhraj_huruf REAL,
  shifatul_huruf REAL,
  ghunnah_huruf REAL,
  mad_huruf REAL,
  waqaf_huruf REAL,
  sakit INTEGER DEFAULT 0,
  izin INTEGER DEFAULT 0,
  alpa INTEGER DEFAULT 0,
  capaian_target_pts REAL,
  capaian_target_sekolah_pts REAL,
  keterangan_pts TEXT,
  keterangan_sekolah_pts TEXT,
  etika TEXT,
  kesungguhan TEXT,
  peringkat TEXT,
  tanggal_raport TEXT,
  tempat_raport TEXT,
  raw_json TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_raport_student ON raport_data(student_id);
CREATE INDEX IF NOT EXISTS idx_raport_filter ON raport_data(tahun_ajaran, semester, exam_type);
