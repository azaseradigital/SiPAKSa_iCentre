-- ============================================================
-- SiPAKSa — Migration 011: Identitas Sensitif Siswa Hijrah API
-- Mendukung scope: siswa:identity:read (nisn, nik_hijrah, nik_dapodik)
-- Primary key sinkronisasi: siswa.id (hijrah_id)
-- ============================================================

ALTER TABLE students ADD COLUMN hijrah_id TEXT;
ALTER TABLE students ADD COLUMN nik_hijrah TEXT;
ALTER TABLE students ADD COLUMN nik_dapodik TEXT;

CREATE INDEX IF NOT EXISTS idx_students_hijrah_id ON students(hijrah_id);
CREATE INDEX IF NOT EXISTS idx_students_nik_hijrah ON students(nik_hijrah);
CREATE INDEX IF NOT EXISTS idx_students_nik_dapodik ON students(nik_dapodik);
