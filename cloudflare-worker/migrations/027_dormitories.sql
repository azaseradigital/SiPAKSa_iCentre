-- ============================================================
-- Migration 027: dormitories (master asrama)
-- Node RTDB `admin_asrama` sudah kosong dan Firebase hanya dipakai
-- untuk login, jadi master asrama dipindah ke D1. Baris awal diambil
-- dari nilai students.dormitory yang sudah ada supaya halaman
-- Manajemen Asrama tidak kehilangan daftar asrama.
-- ============================================================

CREATE TABLE IF NOT EXISTS dormitories (
  id                TEXT PRIMARY KEY,
  code              TEXT,
  name              TEXT NOT NULL,
  musyrif           TEXT,
  capacity          INTEGER NOT NULL DEFAULT 30,
  current_occupancy INTEGER NOT NULL DEFAULT 0,
  is_active         INTEGER NOT NULL DEFAULT 1,
  created_at        TEXT DEFAULT (datetime('now')),
  updated_at        TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dormitories_name ON dormitories(lower(name));

INSERT OR IGNORE INTO dormitories (id, code, name, capacity, is_active)
SELECT
  lower(hex(randomblob(16))),
  upper(substr(TRIM(d.dormitory), 1, 3)),
  TRIM(d.dormitory),
  30,
  1
FROM (
  SELECT DISTINCT dormitory
  FROM students
  WHERE dormitory IS NOT NULL
    AND TRIM(dormitory) <> ''
    AND LOWER(TRIM(dormitory)) NOT IN ('non asrama', 'non-asrama', 'nonaktif')
) AS d;
