-- Patch 030b: kolom penyimpanan berkas pada surat_versi
--
-- Migrasi 030 sudah dijalankan 2026-10-10 sebelum keputusan fallback dibuat,
-- jadi perubahannya diterapkan lewat ALTER (tabel masih kosong, jadi aman).
--   * r2_key     -> storage_key      (bukan hanya R2: bisa juga public_id Cloudinary)
--   * + storage_backend 'r2' | 'cloudinary'  (dicatat per versi)
--
-- Diterapkan manual:
--   npx wrangler d1 execute sipaksa --remote --file=migrations/030b_surat_storage.sql

ALTER TABLE surat_versi RENAME COLUMN r2_key TO storage_key;

ALTER TABLE surat_versi ADD COLUMN storage_backend TEXT NOT NULL DEFAULT 'r2'
  CHECK (storage_backend IN ('r2', 'cloudinary'));
