-- 046_kegiatan_location_config.sql
-- Kolom location_config pada tabel `kegiatan` untuk modul Absen PTK.
--
-- Alasan: tabel `kegiatan` (rute /api/kegiatan) dipakai src/services/absenPtkService.ts
-- tetapi tidak punya tempat menyimpan locationConfig anti-kecurangan
-- { enabled, latitude, longitude, radius, name, description, blockOutsideRadius }.
-- Tanpa kolom ini, pengaturan lokasi yang disimpan lewat UI hilang saat baris ditulis ulang.
--
-- Jalan satu kali (SQLite tidak punya ADD COLUMN IF NOT EXISTS).

ALTER TABLE kegiatan ADD COLUMN location_config TEXT;
