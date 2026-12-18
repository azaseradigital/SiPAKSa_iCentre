-- 095_pelanggaran_kategori_status_pembinaan.sql
-- Meneruskan kategori (Ringan/Sedang/Berat) dan status pembinaan
-- (Baru/Dalam Pembinaan/Proses Takzir/Menunggu Sidang/Selesai) dari baris
-- pelanggaran Laporan Koordinator Musyrif ke catatan pusat /pelanggaran.
-- Kolom `status` lama tetap dipakai untuk 'applied'/'pending' (sinkronisasi poin),
-- jadi status pembinaan disimpan terpisah di `status_pembinaan`.

ALTER TABLE pelanggaran ADD COLUMN kategori TEXT;
ALTER TABLE pelanggaran ADD COLUMN status_pembinaan TEXT;
