-- ============================================================
-- Migration 025: academic_years
-- Tahun ajaran pindah dari RTDB ke D1 (RTDB hanya login).
-- Nilai di bawah menyalin persis isi RTDB saat konversi, jadi
-- perilaku halaman rombel tidak berubah.
-- ============================================================

CREATE TABLE IF NOT EXISTS academic_years (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  is_active  INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_academic_year_active ON academic_years(is_active);

INSERT OR IGNORE INTO academic_years (id, name, is_active) VALUES
  ('ta_2025_2026', '2025/2026', 1),
  ('ta_2026_2027', '2026/2027', 0);
