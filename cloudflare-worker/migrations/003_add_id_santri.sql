-- ============================================================
-- SiPAKSa — Migration 003: Tambah kolom id_santri & noTes
-- ============================================================

ALTER TABLE students ADD COLUMN id_santri TEXT;
ALTER TABLE students ADD COLUMN noTes     TEXT;

CREATE INDEX IF NOT EXISTS idx_students_id_santri ON students(id_santri);
CREATE INDEX IF NOT EXISTS idx_students_no_tes    ON students(noTes);
