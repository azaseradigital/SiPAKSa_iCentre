-- ============================================================
-- Migration 023: SiPAKSA Arabiyyah (Cloudflare D1)
-- Menggantikan koleksi Firestore milik aplikasi Arabiyyah:
--   santri, pelanggaran, asatidz, system_backups, system_config
-- Data master santri & pelanggaran tetap memakai tabel yang sudah
-- ada (students, pelanggaran). Tabel di bawah hanya menampung konten
-- bahasa Arab, mutaba'ah harian asrama, setoran hiwar, dan config.
-- ============================================================

CREATE TABLE IF NOT EXISTS arabiyyah_content (
  id               TEXT PRIMARY KEY,
  kind             TEXT NOT NULL,          -- maklumat | khutbah | nasehat | hiwar | mufradat | kalimat_harian
  title            TEXT NOT NULL,
  title_ar         TEXT,
  body             TEXT,
  body_ar          TEXT,
  level            TEXT,                   -- Beginner | Intermediate | Umum
  points_deduction REAL NOT NULL DEFAULT 0,
  sort_order       REAL NOT NULL DEFAULT 0,
  is_active        INTEGER NOT NULL DEFAULT 1,
  meta_json        TEXT,                   -- dialogue, mufradat, latihan, kop surat, dll.
  created_by       TEXT,
  created_by_name  TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_arabiyyah_content_kind
  ON arabiyyah_content (kind, is_active, sort_order);

CREATE TABLE IF NOT EXISTS arabiyyah_config (
  key        TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS arabiyyah_mutabaah (
  id           TEXT PRIMARY KEY,
  santri_id    TEXT NOT NULL,
  santri_nis   TEXT,
  santri_name  TEXT,
  tanggal      TEXT NOT NULL,              -- YYYY-MM-DD
  hijriyah     TEXT,
  asrama       TEXT,
  kelas        TEXT,
  data_json    TEXT,                        -- flag harian 5 waktu, peci, sandal, bahasa resmi, tilawah
  catatan      TEXT,
  pencatat_id  TEXT,
  pencatat_nama TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_arabiyyah_mutabaah_santri_tanggal
  ON arabiyyah_mutabaah (santri_id, tanggal);

CREATE INDEX IF NOT EXISTS idx_arabiyyah_mutabaah_tanggal
  ON arabiyyah_mutabaah (tanggal);

CREATE TABLE IF NOT EXISTS arabiyyah_setoran (
  id            TEXT PRIMARY KEY,
  santri_id     TEXT NOT NULL,
  santri_nis    TEXT,
  santri_name   TEXT,
  content_id    TEXT,                       -- arabiyyah_content.id (hiwar/mufradat yang disetorkan)
  jenis         TEXT NOT NULL DEFAULT 'hiwar',
  points        REAL NOT NULL DEFAULT 0,
  keterangan    TEXT,
  status        TEXT NOT NULL DEFAULT 'terima',
  pencatat_id   TEXT,
  pencatat_name TEXT,
  tanggal       TEXT NOT NULL DEFAULT (datetime('now')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_arabiyyah_setoran_santri
  ON arabiyyah_setoran (santri_id, tanggal);
