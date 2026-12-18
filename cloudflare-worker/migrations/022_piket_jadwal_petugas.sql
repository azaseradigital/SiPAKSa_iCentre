-- ============================================================
-- Migration 022: Jadwal Piket Petugas (Cloudflare D1)
-- Menggantikan koleksi Firestore: piket_jadwal, piket_lokasi,
-- piket_shift, piket_guru, piket_audit_logs
-- ============================================================

CREATE TABLE IF NOT EXISTS piket_lokasi (
  id         TEXT PRIMARY KEY,
  nama       TEXT NOT NULL,
  jenis      TEXT NOT NULL DEFAULT 'Luar',
  warna      TEXT NOT NULL DEFAULT 'blue',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS piket_shift (
  id              TEXT PRIMARY KEY,
  nama            TEXT NOT NULL,
  jam_mulai       TEXT NOT NULL,
  jam_selesai     TEXT NOT NULL,
  lokasi_ids_json TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS piket_guru_override (
  id         TEXT PRIMARY KEY,
  aktif      INTEGER NOT NULL DEFAULT 1,
  mapel      TEXT,
  kelas      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS piket_jadwal (
  id            TEXT PRIMARY KEY,
  semester      TEXT NOT NULL DEFAULT '1',
  tahun_ajaran  TEXT NOT NULL DEFAULT '2026/2027',
  hari          TEXT NOT NULL,
  shift_id      TEXT NOT NULL,
  lokasi_id     TEXT NOT NULL,
  guru_id       TEXT NOT NULL,
  partner_id    TEXT,
  status        TEXT NOT NULL DEFAULT 'aktif',
  keterangan    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_piket_jadwal_hari ON piket_jadwal(hari);
CREATE INDEX IF NOT EXISTS idx_piket_jadwal_guru ON piket_jadwal(guru_id);
CREATE INDEX IF NOT EXISTS idx_piket_jadwal_shift ON piket_jadwal(shift_id);

CREATE TABLE IF NOT EXISTS piket_audit_logs (
  id          TEXT PRIMARY KEY,
  action      TEXT NOT NULL,
  details_json TEXT,
  user_name   TEXT,
  user_id     TEXT,
  description TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_piket_audit_created ON piket_audit_logs(created_at);
