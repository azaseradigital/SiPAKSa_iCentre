-- Migrasi 030: Arsip surat resmi + kotak masuk Yayasan
--
-- Kenapa: surat keterangan SPMB (dan surat lain ke depannya) hanya bisa
-- diunduh lokal oleh pembuatnya, sehingga Pengurus Yayasan tidak punya apa pun
-- yang bisa dibuka di aplikasi. Tabel ini menjadi SATU arsip generik
-- (bukan khusus SPMB) supaya jenis surat lain — SK, nota, memo final — memakai
-- jalur yang sama dan tidak mengulang duplikasi seperti tiga generator PDF memo.
--
-- Berkas PDF-nya sendiri tidak disimpan di D1: byte-nya masuk ke penyimpanan
-- berkas dan hanya bisa diambil lewat GET /api/surat/:id/download yang
-- memeriksa login + peran. Dua backend didukung oleh satu helper di
-- routes/surat.ts — dipilih otomatis saat penulisan versi:
--   * R2 bucket `sipaksa-files`, key `surat/{surat_id}/v{versi}.pdf`
--     (target utama; aktif begitu binding [[r2_buckets]] FILES dipasang), atau
--   * Cloudinary resource `raw` dengan public_id `surat/{surat_id}/v{versi}`
--     (dipakai selagi R2 belum diaktifkan di akun). Nilainya tersimpan di
--     storage_key; backend-nya dicatat per versi agar riwayat lama tetap terbaca
--     walaupun backend berpindah.
--     Catatan: berkas Cloudinary boleh hanya bisa diakses lewat Worker
--     (browser tidak pernah menerima URL-nya), dan public_id-nya memuat UUID
--     sehingga tidak bisa ditebak.
--
-- Diterapkan manual (proyek ini tidak memakai tabel penanda d1_migrations):
--   npx wrangler d1 execute sipaksa --remote --file=migrations/030_surat_resmi.sql

-- ─── Arsip utama satu surat ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS surat_resmi (
  id                 TEXT PRIMARY KEY,
  -- Jenis dokumen, dipakai untuk filter & penamaan berkas.
  jenis              TEXT NOT NULL,
  -- Rujukan baris sumber (mis. pendaftar SPMB) agar satu surat bisa dilacak
  -- tanpa menyalin data orang.
  ref_table          TEXT,
  ref_id             TEXT,
  nomor_surat        TEXT,
  judul              TEXT NOT NULL,
  kepada             TEXT,
  lembaga            TEXT,
  -- draft = baru dibuat panitia; sent_to_foundation = tampil di kotak masuk Yayasan.
  status             TEXT NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'sent_to_foundation')),
  -- Versi yang dianggap berlaku (naik tiap kali ada berkas baru).
  versi_aktif        INTEGER NOT NULL DEFAULT 1,
  -- 1 bila sudah ada versi hasil unggah (PDF yang sudah ditandatangani/distempel).
  punya_versi_ttd    INTEGER NOT NULL DEFAULT 0 CHECK (punya_versi_ttd IN (0, 1)),
  dibuat_oleh        TEXT,
  dibuat_oleh_nama   TEXT,
  dikirim_ke_yayasan_at TEXT,
  catatan            TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_surat_resmi_status  ON surat_resmi(status, dikirim_ke_yayasan_at DESC);
CREATE INDEX IF NOT EXISTS idx_surat_resmi_ref     ON surat_resmi(ref_table, ref_id);
CREATE INDEX IF NOT EXISTS idx_surat_resmi_lembaga ON surat_resmi(lembaga, jenis);

-- ─── Riwayat berkas per surat ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS surat_versi (
  id               TEXT PRIMARY KEY,
  surat_id         TEXT NOT NULL,
  versi            INTEGER NOT NULL,
  -- Key objek di R2, BUKAN URL publik. (Dinamai ulang menjadi `storage_key`
  -- oleh patch 030b — file ini dibiarkan persis seperti yang sudah dijalankan
  -- ke produksi pada 2026-10-10 supaya rebuild dari folder ini identik.)
  r2_key           TEXT NOT NULL,
  filename         TEXT,
  mime             TEXT NOT NULL DEFAULT 'application/pdf',
  size_bytes       INTEGER,
  -- generate_app = PDF hasil aplikasi (belum bertanda tangan);
  -- unggah_ttd   = PDF yang diunggah panitia setelah ditandatangani/distempel.
  sumber           TEXT NOT NULL CHECK (sumber IN ('generate_app', 'unggah_ttd')),
  catatan          TEXT,
  diunggah_oleh    TEXT,
  diunggah_oleh_nama TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (surat_id, versi)
);

CREATE INDEX IF NOT EXISTS idx_surat_versi_surat ON surat_versi(surat_id, versi DESC);
