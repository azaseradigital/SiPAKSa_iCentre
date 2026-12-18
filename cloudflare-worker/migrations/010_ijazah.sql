-- ============================================================
-- Migration 010: Ijazah Config & Records
-- ============================================================

CREATE TABLE IF NOT EXISTS ijazah_config (
  id TEXT PRIMARY KEY,                       -- e.g. '2025_2026_MTA'
  nomor_awal INTEGER NOT NULL DEFAULT 1,
  prefix TEXT NOT NULL,
  raw_json TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ijazah_records (
  student_id TEXT PRIMARY KEY,
  nomor_urut INTEGER,
  nomor_ijazah TEXT NOT NULL,
  student_name TEXT,
  kelas TEXT,
  lembaga TEXT,
  tahun_ajaran TEXT,
  tanggal_terbit TEXT,
  tanggal_terbit_hijriyah TEXT,
  raw_json TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ijazah_lembaga ON ijazah_records(lembaga);
CREATE INDEX IF NOT EXISTS idx_ijazah_tahun ON ijazah_records(tahun_ajaran);
