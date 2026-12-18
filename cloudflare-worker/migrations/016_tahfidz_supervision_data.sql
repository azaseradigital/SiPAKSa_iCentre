CREATE TABLE IF NOT EXISTS tahfidz_supervision_schedules (
  id TEXT PRIMARY KEY,
  scheduled_date TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_tahfidz_supervision_schedules_date
  ON tahfidz_supervision_schedules(scheduled_date);

CREATE TABLE IF NOT EXISTS tahfidz_annual_schedules (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  institution TEXT,
  data_json TEXT NOT NULL,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_tahfidz_annual_schedules_year
  ON tahfidz_annual_schedules(year);

CREATE TABLE IF NOT EXISTS tahfidz_supervision_templates (
  id TEXT PRIMARY KEY,
  categories_json TEXT NOT NULL,
  updated_at TEXT
);
