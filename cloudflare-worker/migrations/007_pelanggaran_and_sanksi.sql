-- ============================================================
-- Migration 007: pelanggaran, sanksi_records, arsip_sanksi
-- ============================================================

CREATE TABLE IF NOT EXISTS pelanggaran (
  id                    TEXT PRIMARY KEY,
  student_id            TEXT NOT NULL,
  nama_santri           TEXT NOT NULL,
  kelas                 TEXT,
  lembaga               TEXT,
  jenis_pelanggaran     TEXT NOT NULL,
  points_added          INTEGER NOT NULL DEFAULT 0,
  keterangan            TEXT,
  pencatat_id           TEXT,
  pencatat_nama         TEXT,
  status                TEXT DEFAULT 'applied',
  is_draft              INTEGER DEFAULT 0,
  is_deleted            INTEGER DEFAULT 0,
  deleted_at            TEXT,
  deleted_by            TEXT,
  tanggal               TEXT,
  raw_json              TEXT
);

CREATE INDEX IF NOT EXISTS idx_pelanggaran_student ON pelanggaran(student_id);
CREATE INDEX IF NOT EXISTS idx_pelanggaran_lembaga ON pelanggaran(lembaga);
CREATE INDEX IF NOT EXISTS idx_pelanggaran_tanggal ON pelanggaran(tanggal);
CREATE INDEX IF NOT EXISTS idx_pelanggaran_deleted ON pelanggaran(is_deleted);

CREATE TABLE IF NOT EXISTS sanksi_records (
  id                    TEXT PRIMARY KEY,
  student_id            TEXT NOT NULL,
  student_name          TEXT NOT NULL,
  threshold             INTEGER,
  trigger_points        INTEGER,
  description           TEXT,
  status                TEXT DEFAULT 'pending',
  kepala_note           TEXT,
  note_updated_at       TEXT,
  resolved_at           TEXT,
  created_at            TEXT,
  raw_json              TEXT
);

CREATE INDEX IF NOT EXISTS idx_sanksi_student ON sanksi_records(student_id);
CREATE INDEX IF NOT EXISTS idx_sanksi_status ON sanksi_records(status);

CREATE TABLE IF NOT EXISTS arsip_sanksi (
  id                    TEXT PRIMARY KEY,
  nama_santri           TEXT,
  nis                   TEXT,
  tingkat               TEXT,
  kelas                 TEXT,
  asrama                TEXT,
  nama_wali             TEXT,
  hp_wali               TEXT,
  hubungan_wali         TEXT,
  alamat_wali           TEXT,
  jenis_pelanggaran     TEXT,
  kronologi             TEXT,
  poin_pelanggaran      INTEGER,
  total_poin            INTEGER,
  tahap_sanksi          TEXT,
  tanggal_pertemuan     TEXT,
  tanggal_skorsing_mulai TEXT,
  tanggal_skorsing_selesai TEXT,
  nama_musyrif          TEXT,
  nama_kepala_sekolah   TEXT,
  created_by            TEXT,
  created_by_name       TEXT,
  created_at            TEXT,
  raw_json              TEXT
);
