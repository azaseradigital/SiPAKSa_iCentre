-- ============================================================================
-- MIGRASI 063 — BAGIAN SOAL MATEMATIKA SPMB (A = PILIH SALAH SATU)
--
-- Naskah SMPIT At-Tauhid memisahkan tes jadi dua bagian: Bagian A berisi
-- beberapa soal cerita yang dikerjakan SALAH SATUNYA, Bagian B operasi hitung
-- yang wajib semua. Tabel spmb_math_questions (migrasi 014) hanya mengenal
-- daftar nomor urut, jadi tidak ada tempat menandai butir yang tidak dinilai.
--
-- 'B' = default, sehingga lembaga lain (SDIT/SMAIT/MTA) dan 5 butir SMPIT yang
-- sudah tersimpan berperilaku persis seperti sebelumnya: semua butir dinilai.
-- ============================================================================

ALTER TABLE spmb_math_questions ADD COLUMN bagian TEXT NOT NULL DEFAULT 'B';
