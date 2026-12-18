-- ============================================================================
-- MIGRASI 060 — BUKTI "DIISI OLEH GURU YANG BERSANGKUTAN"
--
-- Aturan Kabid Tahfizh: semua data masuk lewat App, dan yang mengisi adalah
-- guru pemilik halaqah itu sendiri. Sampai migrasi ini laporan hanya bisa
-- membuktikan "halaqah terisi" — API Mootaba'ah dijaga SATU X-API-Key bersama,
-- jadi siapa yang mengetik tidak terlihat dari sisi kita.
--
-- Temuan 2026-10-15 (probe baca-saja ke /api/setoran?date=2026-10-14):
--   128 dari 128 baris memuat kolom `penulis` = uid akun Firebase project
--   `mootabaah` yang menyimpan baris itu. Jadi bukti per-orang BISA didapat
--   tanpa mengubah aplikasi Mootaba'ah — asal uid itu kita kenal.
--   Tabel di bawah adalah tempat menyimpan kenalan itu:
--     - 'sso'      : diisi Worker saat mencetak custom token (kita tahu email
--                    dan uid yang dipakai), sumber paling pasti.
--     - 'admin_api': diisi job snapshot lewat Firebase Auth Admin API
--                    (accounts:lookup by localId -> email -> authorized_staff).
--     - belum terpetakan: uid masih asing; TIDAK ditulis ke tabel ini supaya
--                    job boleh mencoba ulang pada hari berikutnya.
--
-- Tiga kolom di guru_tahfizh_harian memecah baris halaqah seorang guru menjadi
-- "dia ketik sendiri" / "orang lain yang ketik" / "uid belum kita kenal".
-- Ranking keaktifan TIDAK berubah: kolom ini pelengkap, bukan pengganti,
-- karena hari guru yang dibantu wali kelas tetap dihitung hadir.
-- ============================================================================

CREATE TABLE IF NOT EXISTS guru_penulis_uid (
  uid            TEXT PRIMARY KEY,           -- uid akun Firebase project `mootabaah`
  email          TEXT,
  staff_id       TEXT,                       -- NULL = email tidak cocok dengan authorized_staff
  nama           TEXT,
  sumber         TEXT NOT NULL DEFAULT 'admin_api' CHECK (sumber IN ('sso','admin_api','manual')),
  tercatat_pada  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_gpu_staff ON guru_penulis_uid(staff_id);
CREATE INDEX IF NOT EXISTS idx_gpu_email ON guru_penulis_uid(email);

ALTER TABLE guru_tahfizh_harian ADD COLUMN entri_penulis_sendiri INTEGER NOT NULL DEFAULT 0;
ALTER TABLE guru_tahfizh_harian ADD COLUMN entri_penulis_orang_lain INTEGER NOT NULL DEFAULT 0;
ALTER TABLE guru_tahfizh_harian ADD COLUMN entri_penulis_tak_dikenal INTEGER NOT NULL DEFAULT 0;
