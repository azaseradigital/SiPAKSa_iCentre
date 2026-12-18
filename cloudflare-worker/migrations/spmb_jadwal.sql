-- Migration: Fitur Jadwal Tes SPMB
-- Tanggal: 2026-10-01

-- 1. Tabel slot jadwal tes
CREATE TABLE IF NOT EXISTS spmb_jadwal_tes (
  id          TEXT PRIMARY KEY,
  lembaga     TEXT NOT NULL,
  nama_sesi   TEXT NOT NULL,
  tanggal     TEXT NOT NULL,
  jam_mulai   TEXT NOT NULL,
  jam_selesai TEXT NOT NULL,
  tempat      TEXT NOT NULL,
  kapasitas   INTEGER DEFAULT 10,
  catatan     TEXT,
  created_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Tabel tugas hafalan per lembaga x tipe santri
CREATE TABLE IF NOT EXISTS spmb_tugas_hafalan (
  id           TEXT PRIMARY KEY,
  lembaga      TEXT NOT NULL,
  tipe_santri  TEXT NOT NULL DEFAULT 'non_alumni',
  label        TEXT NOT NULL,
  deskripsi    TEXT NOT NULL,
  surah_from   INTEGER,
  ayat_from    INTEGER,
  surah_to     INTEGER,
  ayat_to      INTEGER,
  aktif        INTEGER NOT NULL DEFAULT 1,
  urutan       INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. Tabel dokumen/persyaratan per lembaga
CREATE TABLE IF NOT EXISTS spmb_dokumen_persyaratan (
  id         TEXT PRIMARY KEY,
  lembaga    TEXT NOT NULL,
  nama_dokumen TEXT NOT NULL,
  keterangan   TEXT,
  wajib        INTEGER NOT NULL DEFAULT 1,
  urutan       INTEGER NOT NULL DEFAULT 0,
  aktif        INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. Tambah kolom ke spmb_students
ALTER TABLE spmb_students ADD COLUMN jadwal_id TEXT;
ALTER TABLE spmb_students ADD COLUMN konfirmasi_hadir TEXT;
ALTER TABLE spmb_students ADD COLUMN konfirmasi_at TEXT;
ALTER TABLE spmb_students ADD COLUMN wa_sent_at TEXT;

-- 5. Index
CREATE INDEX IF NOT EXISTS idx_jadwal_lembaga ON spmb_jadwal_tes(lembaga);
CREATE INDEX IF NOT EXISTS idx_jadwal_tanggal ON spmb_jadwal_tes(tanggal);
CREATE INDEX IF NOT EXISTS idx_tugas_lembaga ON spmb_tugas_hafalan(lembaga, tipe_santri);
CREATE INDEX IF NOT EXISTS idx_dokumen_lembaga ON spmb_dokumen_persyaratan(lembaga);
CREATE INDEX IF NOT EXISTS idx_spmb_jadwal ON spmb_students(jadwal_id);

-- 6. Seed default dokumen persyaratan
INSERT OR IGNORE INTO spmb_dokumen_persyaratan (id, lembaga, nama_dokumen, keterangan, wajib, urutan) VALUES
  ('dok_smp_1', 'SMPITA', 'Fotokopi KK & Akte Lahir', '2 lembar masing-masing', 1, 1),
  ('dok_smp_2', 'SMPITA', 'Raport semester 1-5 asli', 'Bawa asli, bukan fotokopi', 1, 2),
  ('dok_smp_3', 'SMPITA', 'Alat tulis', 'Pensil, pulpen, penghapus', 1, 3),
  ('dok_sma_1', 'SMAITA', 'Fotokopi KK & Akte Lahir', '2 lembar masing-masing', 1, 1),
  ('dok_sma_2', 'SMAITA', 'Raport semester 1-5 asli', 'Bawa asli, bukan fotokopi', 1, 2),
  ('dok_sma_3', 'SMAITA', 'Alat tulis', 'Pensil, pulpen, penghapus', 1, 3),
  ('dok_mta_1', 'MTA', 'Fotokopi KK & Akte Lahir', '2 lembar masing-masing', 1, 1),
  ('dok_mta_2', 'MTA', 'Raport/Ijazah terakhir asli', 'Bawa asli', 1, 2),
  ('dok_mta_3', 'MTA', 'Alat tulis', 'Pensil, pulpen, penghapus', 1, 3),
  ('dok_sd_1',  'SDITA', 'Fotokopi KK & Akte Lahir', '2 lembar masing-masing', 1, 1),
  ('dok_sd_2',  'SDITA', 'Raport TK atau keterangan', 'Jika ada', 0, 2),
  ('dok_sd_3',  'SDITA', 'Alat tulis', 'Pensil dan penghapus', 1, 3);

-- 7. Seed default tugas hafalan (SMPITA & SMAITA & MTA — SDITA tidak ada tugas hafalan)
INSERT OR IGNORE INTO spmb_tugas_hafalan (id, lembaga, tipe_santri, label, deskripsi, surah_from, surah_to, urutan) VALUES
  ('haf_smp_non_1', 'SMPITA', 'non_alumni', 'Hafalan Wajib', 'Minimal 5 surah dari Juz 30 (An-Nas s.d. Al-A''la)', 114, 87, 1),
  ('haf_smp_alm_1', 'SMPITA', 'alumni',     'Hafalan Wajib', 'Juz 30 penuh (An-Nas s.d. An-Naba)', 114, 78, 1),
  ('haf_sma_non_1', 'SMAITA', 'non_alumni', 'Hafalan Wajib', 'Minimal 5 surah dari Juz 30 (An-Nas s.d. Al-A''la)', 114, 87, 1),
  ('haf_sma_alm_1', 'SMAITA', 'alumni',     'Hafalan Wajib', 'Juz 30 penuh dan minimal 5 halaman Juz 29', 114, 78, 1),
  ('haf_mta_non_1', 'MTA',    'non_alumni', 'Hafalan Wajib', 'Juz 30 penuh (An-Nas s.d. An-Naba)', 114, 78, 1),
  ('haf_mta_alm_1', 'MTA',    'alumni',     'Hafalan Wajib', 'Juz 30 penuh dan Juz 29 minimal 10 halaman', 114, 78, 1);
