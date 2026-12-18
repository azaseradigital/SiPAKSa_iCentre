-- 032_legacy_points_repairs.sql
-- Jejak audit pemulihan counter poin: 28 dokumen Firestore `students` bentuk {id,points}
-- adalah counter lama yang tidak ikut tersalin saat migrasi ke D1. Untuk 11 santri Aktif,
-- counter Firestore lebih tinggi daripada bukti di D1 (students.points / agregat pelanggaran),
-- sehingga selisihnya dipulihkan sekali dan dicatat di sini agar tidak pernah diterapkan dua kali.
CREATE TABLE IF NOT EXISTS legacy_points_repairs (
  fs_doc_id       TEXT PRIMARY KEY,
  student_id      TEXT NOT NULL,
  nama_santri     TEXT,
  fs_points       INTEGER NOT NULL,
  d1_points_before INTEGER,
  d1_agregat      INTEGER,
  gap             INTEGER NOT NULL,
  applied_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
