-- ============================================================
-- Migration 005: authorized_staff, admin_users, users
-- ============================================================

CREATE TABLE IF NOT EXISTS authorized_staff (
  id                    TEXT PRIMARY KEY,
  name                  TEXT NOT NULL,
  email                 TEXT NOT NULL,
  role                  TEXT,
  position              TEXT,
  institution           TEXT,
  duty_location         TEXT,
  gender                TEXT,
  phone_number          TEXT,
  niy                   TEXT,
  auth_uid              TEXT,
  assigned_class        TEXT,
  assigned_lembaga      TEXT,
  assigned_halaqah_id   TEXT,
  assigned_halaqah_name TEXT,
  assigned_halaqah_ids_json TEXT,
  assigned_dormitory    TEXT,
  source                TEXT,
  raw_json              TEXT,
  created_at            TEXT,
  updated_at            TEXT
);

CREATE INDEX IF NOT EXISTS idx_staff_email ON authorized_staff(email);
CREATE INDEX IF NOT EXISTS idx_staff_institution ON authorized_staff(institution);
CREATE INDEX IF NOT EXISTS idx_staff_position ON authorized_staff(position);

CREATE TABLE IF NOT EXISTS admin_users (
  id                    TEXT PRIMARY KEY,
  email                 TEXT NOT NULL,
  name                  TEXT NOT NULL,
  role                  TEXT,
  position              TEXT,
  institution           TEXT,
  niy                   TEXT,
  phone_number          TEXT,
  is_active             INTEGER DEFAULT 1,
  positions_json        TEXT,
  permissions_json      TEXT,
  asrama_access_json    TEXT,
  raw_json              TEXT,
  created_at            TEXT,
  updated_at            TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_email ON admin_users(email);
CREATE INDEX IF NOT EXISTS idx_admin_role ON admin_users(role);

CREATE TABLE IF NOT EXISTS users (
  uid                   TEXT PRIMARY KEY,
  email                 TEXT NOT NULL,
  name                  TEXT,
  display_name          TEXT,
  role                  TEXT,
  institution           TEXT,
  position              TEXT,
  phone_number          TEXT,
  gender                TEXT,
  santri_id             TEXT,
  santri_ids_json       TEXT,
  is_active             INTEGER DEFAULT 1,
  raw_json              TEXT,
  created_at            TEXT,
  updated_at            TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_santri_id ON users(santri_id);
