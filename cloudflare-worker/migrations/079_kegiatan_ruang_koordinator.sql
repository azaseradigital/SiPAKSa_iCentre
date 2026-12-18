-- 079_kegiatan_ruang_koordinator.sql
-- Koordinator per ruang acara. Satu ruang boleh punya beberapa koordinator dan
-- satu anggota boleh menjadi koordinator di beberapa ruang. Nomor WhatsApp
-- disimpan per penugasan (boleh kosong); saat tampil, kontak kosong jatuh ke
-- kontak peserta yang ditautkan ke anggota tersebut.
-- Jalankan sekali; CREATE TABLE IF NOT EXISTS aman bila diulang.

CREATE TABLE IF NOT EXISTS kegiatan_panitia_ruang_koordinator (
  ruang_id TEXT NOT NULL,
  anggota_id TEXT NOT NULL,
  kegiatan_id TEXT NOT NULL,
  kontak TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (ruang_id, anggota_id)
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_ruang_koordinator_event
  ON kegiatan_panitia_ruang_koordinator(kegiatan_id, ruang_id, urutan);
