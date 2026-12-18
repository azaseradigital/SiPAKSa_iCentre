-- 054_surat_ttd.sql
-- Gambar tanda tangan + stempel Kepala Sekolah per lembaga, dipakai generator
-- Surat Keterangan SPMB (src/pages/SpmbManagementPage.tsx) agar kop surat tidak
-- lagi berlubang kosong di atas nama penanda tangan.
--
-- Gambar disimpan sebagai data URL base64 di baris ini, BUKAN di Cloudinary/R2:
-- ukurannya kecil (bukti: internal_memos menyimpan TTD 69 KB + stempel 125 KB
-- per baris sejak lama) dan URL publik gambar tanda tangan tidak boleh beredar.
-- Byte gambar hanya keluar lewat GET /api/surat/ttd yang wajib login.
CREATE TABLE IF NOT EXISTS surat_ttd (
  lembaga            TEXT PRIMARY KEY,   -- TK | SDITA | SMPITA | SMAITA | MTA
  tanda_tangan       TEXT,
  stempel            TEXT,
  diunggah_oleh      TEXT,
  diunggah_oleh_nama TEXT,
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
