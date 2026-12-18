-- Migration 0002: Tabel baru dari Firebase icentre-attauhid
-- PPAK, Jadwal Akademik, Giat Lapor, Notifications, Kegiatan, Card Templates

-- ── PPAK ──────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS ppak_peserta (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  wa TEXT,
  anak TEXT,
  jenjang TEXT,
  status TEXT DEFAULT 'aktif',
  gender TEXT,
  tgl_lahir TEXT,
  alamat TEXT,
  pekerjaan TEXT,
  kemampuan TEXT,
  komitmen INTEGER DEFAULT 0,
  kelas TEXT,
  halaqah TEXT,
  guru TEXT,
  audio_url TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ppak_placement (
  id TEXT PRIMARY KEY,
  nama TEXT,
  nilai REAL DEFAULT 0,
  marhalah TEXT,
  penguji TEXT,
  tanggal TEXT,
  audio_url TEXT
);

CREATE TABLE IF NOT EXISTS ppak_kehadiran (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  hadir INTEGER DEFAULT 0,
  izin INTEGER DEFAULT 0,
  alfa INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ppak_absensi_logs (
  id TEXT PRIMARY KEY,
  tanggal TEXT,
  sesi TEXT,
  guru TEXT,
  halaqah TEXT,
  waktu TEXT,
  detail TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS ppak_halaqah_groups (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  marhalah TEXT,
  gurus TEXT DEFAULT '[]',
  peserta_ids TEXT DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS ppak_nilai (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  marhalah TEXT,
  uts REAL DEFAULT 0,
  uas REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ppak_kelulusan (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  marhalah TEXT,
  lulus INTEGER DEFAULT 0,
  syahadah TEXT
);

CREATE TABLE IF NOT EXISTS ppak_settings (
  id TEXT PRIMARY KEY DEFAULT 'main',
  status TEXT,
  start_date TEXT,
  end_date TEXT,
  wa_group_url TEXT,
  kuota INTEGER DEFAULT 0,
  surat_test TEXT,
  angkatan TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ── JADWAL AKADEMIK ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS jadwal_mapel (
  id TEXT PRIMARY KEY,
  nama_mapel TEXT NOT NULL,
  kode TEXT,
  kategori TEXT,
  durasi_per_jp INTEGER DEFAULT 45,
  warna TEXT,
  prioritas_pagi INTEGER DEFAULT 0,
  institusi TEXT DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS jadwal_guru (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  kode_guru TEXT,
  email TEXT,
  jabatan TEXT,
  institusi TEXT,
  warna TEXT,
  status TEXT DEFAULT 'aktif',
  mapel_diampu TEXT DEFAULT '[]',
  hari_libur TEXT DEFAULT '[]',
  jam_tidak_bersedia TEXT DEFAULT '[]',
  maksimal_jam_hari INTEGER DEFAULT 8,
  maksimal_jam_minggu INTEGER DEFAULT 40,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS jadwal_kelas (
  id TEXT PRIMARY KEY,
  nama_kelas TEXT NOT NULL,
  kode_kelas TEXT,
  tingkat TEXT,
  rombel TEXT,
  institusi TEXT,
  tahun_ajaran TEXT,
  wali_kelas_id TEXT,
  wali_kelas_nama TEXT
);

CREATE TABLE IF NOT EXISTS jadwal_alokasi (
  id TEXT PRIMARY KEY,
  mapel_id TEXT,
  kelas_id TEXT,
  guru_id TEXT,
  jp_per_minggu INTEGER DEFAULT 0,
  semester TEXT,
  tahun_ajaran TEXT,
  institusi TEXT
);

CREATE TABLE IF NOT EXISTS jadwal_pengaturan (
  id TEXT PRIMARY KEY,
  institusi TEXT,
  semester TEXT,
  tahun_ajaran TEXT,
  jp_prioritas_pagi INTEGER DEFAULT 0,
  hari_aktif TEXT DEFAULT '[]',
  slot_waktu TEXT DEFAULT '[]',
  slot_waktu_per_hari TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT,
  color TEXT
);

CREATE TABLE IF NOT EXISTS schedule_configs (
  id TEXT PRIMARY KEY,
  lembaga TEXT,
  days TEXT DEFAULT '[]'
);

-- ── GIAT LAPOR ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS principal_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  title TEXT,
  subject TEXT,
  institution_name TEXT,
  date TEXT,
  period TEXT,
  status TEXT DEFAULT 'draft',
  items TEXT DEFAULT '[]',
  documentation_photos TEXT DEFAULT '[]',
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rab_budgets (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  institution_name TEXT,
  period TEXT,
  year TEXT,
  status TEXT DEFAULT 'draft',
  routine_expenses TEXT DEFAULT '[]',
  incidental_expenses TEXT DEFAULT '[]',
  weekly_summary TEXT DEFAULT '[]',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS internal_memos (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  memo_number TEXT,
  document_title TEXT,
  subject TEXT,
  from_field TEXT,
  to_field TEXT,
  date TEXT,
  opening TEXT,
  description TEXT,
  signatory_name TEXT,
  signatory_role TEXT,
  status TEXT DEFAULT 'draft',
  tables TEXT DEFAULT '[]',
  signature_url TEXT,
  stamp_url TEXT,
  mudir_name TEXT,
  mudir_signature_url TEXT,
  mudir_stamp_url TEXT,
  show_mudir INTEGER DEFAULT 0,
  show_from_to INTEGER DEFAULT 1,
  logo_left_url TEXT,
  logo_right_url TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ── NOTIFICATIONS ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  link TEXT,
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notif_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notif_created ON notifications(created_at DESC);

-- ── KEGIATAN ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  kategori TEXT,
  aktif INTEGER DEFAULT 1,
  jam_masuk_target TEXT,
  jam_pulang_target TEXT,
  tanggal_mulai TEXT,
  tanggal_selesai TEXT,
  time_config TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ── CARD TEMPLATES ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS card_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  layout TEXT DEFAULT 'default',
  background_url TEXT,
  accent_color TEXT,
  accent_light_color TEXT,
  primary_text_color TEXT,
  secondary_text_color TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ── INDEXES ───────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_ppak_peserta_status ON ppak_peserta(status);
CREATE INDEX IF NOT EXISTS idx_ppak_peserta_kelas ON ppak_peserta(kelas);
CREATE INDEX IF NOT EXISTS idx_jadwal_alokasi_institusi ON jadwal_alokasi(institusi);
CREATE INDEX IF NOT EXISTS idx_jadwal_guru_institusi ON jadwal_guru(institusi);
CREATE INDEX IF NOT EXISTS idx_jadwal_kelas_institusi ON jadwal_kelas(institusi);
CREATE INDEX IF NOT EXISTS idx_reports_institusi ON principal_reports(institution_name);
CREATE INDEX IF NOT EXISTS idx_kegiatan_aktif ON kegiatan(aktif);
