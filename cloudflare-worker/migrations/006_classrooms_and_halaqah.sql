-- ============================================================
-- Migration 006: classrooms, classroom_members, halaqah_groups
-- ============================================================

CREATE TABLE IF NOT EXISTS classrooms (
  id                    TEXT PRIMARY KEY,
  name                  TEXT NOT NULL,
  level                 TEXT,
  institution_id        TEXT,
  academic_year_id      TEXT,
  capacity              INTEGER DEFAULT 30,
  teacher_id            TEXT,
  teacher_name          TEXT,
  is_deleted            INTEGER DEFAULT 0,
  raw_json              TEXT,
  created_at            TEXT
);

CREATE INDEX IF NOT EXISTS idx_class_institution ON classrooms(institution_id);
CREATE INDEX IF NOT EXISTS idx_class_level ON classrooms(level);
CREATE INDEX IF NOT EXISTS idx_class_deleted ON classrooms(is_deleted);

CREATE TABLE IF NOT EXISTS classroom_members (
  id                    TEXT PRIMARY KEY,
  classroom_id          TEXT NOT NULL,
  student_id            TEXT NOT NULL,
  student_name          TEXT,
  academic_year_id      TEXT,
  mutation_status       TEXT,
  joined_at             TEXT,
  exited_at             TEXT,
  raw_json              TEXT
);

CREATE INDEX IF NOT EXISTS idx_member_classroom ON classroom_members(classroom_id);
CREATE INDEX IF NOT EXISTS idx_member_student ON classroom_members(student_id);

CREATE TABLE IF NOT EXISTS halaqah_groups (
  id                    TEXT PRIMARY KEY,
  name                  TEXT NOT NULL,
  code                  TEXT,
  lembaga               TEXT,
  guru_halaqah          TEXT,
  teacher               TEXT,
  raw_json              TEXT,
  created_at            TEXT,
  updated_at            TEXT
);

CREATE INDEX IF NOT EXISTS idx_halaqah_lembaga ON halaqah_groups(lembaga);
CREATE INDEX IF NOT EXISTS idx_halaqah_guru ON halaqah_groups(guru_halaqah);
