-- MIGRASI 057: pemetaan resmi guru tahfizh <-> halaqah.
-- Nomor berikutnya di cloudflare-worker/migrations: 057_guru_halaqah_mapping.sql
-- Alasan: hari ini "guru mana untuk halaqah mana" hanya terbaca dari teks
-- students.guruHalaqah, dan authorized_staff.assigned_halaqah_id baru terisi
-- 2 dari 48 guru. Statistik keaktifan tidak bisa diaudit tanpa tabel ini.
--
-- Jalankan hanya sesudah draf-seed diperiksa Kabid Tahfizh.

CREATE TABLE IF NOT EXISTS guru_halaqah (
  staff_id         TEXT NOT NULL,
  halaqah_group_id TEXT NOT NULL,
  lembaga          TEXT,
  -- sumber: manual_admin | auto_exact | typo_sah | keputusan_kabid
  sumber           TEXT NOT NULL DEFAULT 'manual_admin',
  status           TEXT NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif','selesai')),
  tercatat_di      TEXT,           -- teks nama guru persis seperti di data sumber
  disahkan_oleh    TEXT,
  disahkan_pada    TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (staff_id, halaqah_group_id)
);
CREATE INDEX IF NOT EXISTS idx_guru_halaqah_staff ON guru_halaqah(staff_id, status);
CREATE INDEX IF NOT EXISTS idx_guru_halaqah_group  ON guru_halaqah(halaqah_group_id, status);

-- Satu orang, banyak ejaan. Ranking wajib membaca tabel ini, bukan teks mentah.
CREATE TABLE IF NOT EXISTS guru_nama_alias (
  alias_norm  TEXT PRIMARY KEY,
  staff_id    TEXT NOT NULL,
  alias_teks  TEXT NOT NULL,
  sumber      TEXT NOT NULL DEFAULT 'manual_admin',
  disahkan_oleh TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
