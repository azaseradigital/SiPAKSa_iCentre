-- ============================================================
-- Migration 026: violation_types
-- Master jenis pelanggaran pindah dari Firestore/RTDB ke D1
-- (Firebase hanya untuk login). Baris bawaan menyalin daftar
-- predefinedViolationTypesData di src/hooks/useViolationTypes.ts
-- supaya dropdown petugas tetap sama isinya.
-- ============================================================

CREATE TABLE IF NOT EXISTS violation_types (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  points        INTEGER NOT NULL DEFAULT 1,
  icon          TEXT,
  is_predefined INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT
);

CREATE INDEX IF NOT EXISTS idx_violation_types_name ON violation_types(name);

INSERT OR IGNORE INTO violation_types (id, name, points, is_predefined) VALUES
  ('vt_predef_01', 'Salah seragam', 1, 1),
  ('vt_predef_02', 'Tidak pakai Kopiah', 1, 1),
  ('vt_predef_03', 'Tidak pakai kaos kaki', 1, 1),
  ('vt_predef_04', 'Tidak pakai sepatu', 1, 1),
  ('vt_predef_05', 'Terlambat Masuk Sekolah', 1, 1),
  ('vt_predef_06', 'Terlambat Masuk Masjid', 1, 1),
  ('vt_predef_07', 'Tidak sholat sunnah Qobla', 1, 1),
  ('vt_predef_08', 'Tidak sholat sunnah Ba''da', 1, 1),
  ('vt_predef_09', 'Main-main di masjid', 1, 1),
  ('vt_predef_10', 'Mengobrol di masjid', 1, 1),
  ('vt_predef_11', 'Tidak dzikir setelah sholat', 1, 1),
  ('vt_predef_12', 'Main-main saat belajar/Halaqah', 1, 1),
  ('vt_predef_13', 'Main-main saat tidur siang/Istirahat', 1, 1),
  ('vt_predef_14', 'Tidak setor hafalan', 1, 1),
  ('vt_predef_15', 'Terlambat Kembali Asrama', 5, 1);
