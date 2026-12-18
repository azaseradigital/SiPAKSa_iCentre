-- Migration 015: teacher supervision records restored from Firestore backup

CREATE TABLE IF NOT EXISTS general_supervisions (
  id TEXT PRIMARY KEY,
  teacher_id TEXT,
  teacher_name TEXT NOT NULL,
  position TEXT,
  subject TEXT,
  institution TEXT,
  supervision_date TEXT,
  period TEXT,
  year TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  total_score REAL,
  max_score REAL,
  percentage REAL,
  category TEXT,
  raw_json TEXT NOT NULL,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_general_supervisions_teacher ON general_supervisions(teacher_name);
CREATE INDEX IF NOT EXISTS idx_general_supervisions_date ON general_supervisions(supervision_date);
CREATE INDEX IF NOT EXISTS idx_general_supervisions_status ON general_supervisions(status);

CREATE TABLE IF NOT EXISTS tahfidz_supervisions (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  teacher_id TEXT,
  teacher_name TEXT NOT NULL,
  institution TEXT,
  supervision_date TEXT,
  period TEXT,
  year TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  total_score REAL,
  max_score REAL,
  percentage REAL,
  category TEXT,
  raw_json TEXT NOT NULL,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_tahfidz_supervisions_teacher ON tahfidz_supervisions(teacher_name);
CREATE INDEX IF NOT EXISTS idx_tahfidz_supervisions_date ON tahfidz_supervisions(supervision_date);
CREATE INDEX IF NOT EXISTS idx_tahfidz_supervisions_status ON tahfidz_supervisions(status);
