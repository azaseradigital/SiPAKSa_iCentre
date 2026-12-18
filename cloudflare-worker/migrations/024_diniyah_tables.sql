-- ============================================================
-- Migration 024: Raport & Nilai Diniyah (Cloudflare D1)
-- Tabel ini sudah hidup di produksi tetapi belum pernah tercatat
-- sebagai migrasi di repositori. Ditulis ulang dengan IF NOT EXISTS
-- supaya aman dijalankan di database yang sudah ada (no-op), sekaligus
-- jadi acuan skema untuk environment baru.
-- Bentuk kolom mengikuti queries di src/routes/diniyah.ts.
-- ============================================================

CREATE TABLE IF NOT EXISTS raport_diniyah (
  id               TEXT PRIMARY KEY,     -- {ta}_{sem}_{per}_{lem}_{kelas}_{student_id}
  student_id       TEXT NOT NULL,
  nis              TEXT,
  nisn             TEXT,
  nama             TEXT,
  kelas            TEXT,
  lembaga          TEXT,
  tahun_ajaran     TEXT,
  semester         TEXT,
  periode          TEXT,
  scores_json      TEXT,
  kehadiran_json   TEXT,
  catatan          TEXT,
  raw_json         TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_raport_diniyah_student
  ON raport_diniyah (student_id);

CREATE INDEX IF NOT EXISTS idx_raport_diniyah_periode
  ON raport_diniyah (tahun_ajaran, semester, periode, lembaga);

CREATE TABLE IF NOT EXISTS nilai_diniyah (
  id            TEXT PRIMARY KEY,        -- {TA}_{SEM}_{TINGKAT}_{KELAS}_{MAPEL}_{type}
  tahun_ajaran  TEXT NOT NULL,
  semester      TEXT NOT NULL,
  tingkat       TEXT NOT NULL,
  kelas         TEXT NOT NULL,
  mapel         TEXT NOT NULL,
  type          TEXT NOT NULL,           -- draft | nilai
  submitted     INTEGER NOT NULL DEFAULT 0,
  data_json     TEXT,
  meta_json     TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_nilai_diniyah_lookup
  ON nilai_diniyah (tahun_ajaran, semester, tingkat, kelas, mapel, type);

CREATE TABLE IF NOT EXISTS diniyah_settings (
  key        TEXT PRIMARY KEY,           -- kop_surat | walikelas | mapel_per_lembaga | ...
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
