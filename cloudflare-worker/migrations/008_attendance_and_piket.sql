-- ============================================================
-- Migration 008: absensi_santri, staff_attendance, piket_attendance
-- ============================================================

CREATE TABLE IF NOT EXISTS absensi_santri (
  id                    TEXT PRIMARY KEY,
  student_id            TEXT NOT NULL,
  nama_santri           TEXT NOT NULL,
  kelas                 TEXT,
  lembaga               TEXT,
  dormitory             TEXT,
  aktivitas             TEXT,
  sub_aktivitas         TEXT,
  guru_halaqah          TEXT,
  status                TEXT DEFAULT 'Hadir',
  jam_masuk             TEXT,
  tanggal               TEXT,
  raw_json              TEXT
);

CREATE INDEX IF NOT EXISTS idx_absensi_student ON absensi_santri(student_id);
CREATE INDEX IF NOT EXISTS idx_absensi_tanggal ON absensi_santri(tanggal);
CREATE INDEX IF NOT EXISTS idx_absensi_lembaga ON absensi_santri(lembaga);
CREATE INDEX IF NOT EXISTS idx_absensi_kelas ON absensi_santri(kelas);

CREATE TABLE IF NOT EXISTS staff_attendance (
  id                    TEXT PRIMARY KEY,
  uid                   TEXT NOT NULL,
  user_name             TEXT NOT NULL,
  user_role             TEXT,
  user_position         TEXT,
  date                  TEXT NOT NULL,
  check_in              TEXT,
  check_out             TEXT,
  raw_json              TEXT
);

CREATE INDEX IF NOT EXISTS idx_staff_att_uid ON staff_attendance(uid);
CREATE INDEX IF NOT EXISTS idx_staff_att_date ON staff_attendance(date);

CREATE TABLE IF NOT EXISTS piket_attendance (
  id                    TEXT PRIMARY KEY,
  date                  TEXT,
  piket_id              TEXT,
  waktu_check_in        TEXT,
  timestamp             INTEGER,
  raw_json              TEXT
);

CREATE INDEX IF NOT EXISTS idx_piket_date ON piket_attendance(date);
