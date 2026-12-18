-- Patch 030b: kolom penyimpanan berkas pada surat_versi
--
-- Kenapa patch tersendiri: migrasi 030 sudah dijalankan ke D1 produksi pada
-- 2026-10-10, sebelum fallback penyimpanan dibicarakan. Patch ini mengubah
-- `r2_key` menjadi `storage_key` dan menambahkan `storage_backend` agar satu
-- arsip bisa memakai R2 maupun Cloudinary resource `raw` (lihat header 030).
--
-- Urutan file ini SETELAH 030 sengaja dipertahankan (030 dibiarkan persis
-- seperti yang sudah dieksekusi ke produksi) supaya rebuild dari folder
-- migrations/ menghasilkan skema yang sama dengan DB live.
--
--   npx wrangler d1 execute sipaksa --remote --file=migrations/030b_surat_versi_storage.sql

ALTER TABLE surat_versi RENAME COLUMN r2_key TO storage_key;

-- Nilai 'r2' | 'cloudinary' divalidasi di Worker (routes/surat.ts); CHECK tidak
-- dipakai di sini karena ALTER TABLE ADD COLUMN tidak boleh menambahkan CHECK
-- pada tabel yang sudah berisi data di beberapa versi SQLite.
ALTER TABLE surat_versi ADD COLUMN storage_backend TEXT NOT NULL DEFAULT 'r2';
