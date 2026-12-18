-- Migration 080: tiga sesi absensi kegiatan (pagi, siang, pulang).
-- Satu baris tetap per (kegiatan, peserta, tanggal); kolom jam menyimpan
-- waktu WIB tiap sesi. Baris lama tetap sah dengan jam kosong.

ALTER TABLE kegiatan_panitia_absensi ADD COLUMN jam_pagi TEXT NOT NULL DEFAULT '';
ALTER TABLE kegiatan_panitia_absensi ADD COLUMN jam_siang TEXT NOT NULL DEFAULT '';
ALTER TABLE kegiatan_panitia_absensi ADD COLUMN jam_pulang TEXT NOT NULL DEFAULT '';
