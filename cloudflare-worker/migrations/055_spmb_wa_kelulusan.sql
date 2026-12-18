-- 055_spmb_wa_kelulusan.sql
-- Penanda bahwa WA pengumuman HASIL (kelulusan) sudah dibuka untuk orang tua.
--
-- Sengaja kolom BARU, bukan memakai `wa_sent_at` milik tab Jadwal Tes: satu
-- peserta bisa menerima dua pesan berbeda (jadwal tes, lalu pengumuman hasil),
-- dan badge "📲 WA Terkirim" di tab Jadwal tidak boleh berubah makna menjadi
-- "sudah diberi tahu lulus".

ALTER TABLE spmb_students ADD COLUMN wa_sent_kelulusan_at TEXT;
