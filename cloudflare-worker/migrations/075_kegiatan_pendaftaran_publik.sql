-- 075_kegiatan_pendaftaran_publik.sql
-- Pendaftaran peserta publik untuk modul Panitia Kegiatan.
--
-- Berdiri sendiri: tabel ini TIDAK membaca/menulis students, staff,
-- authorized_staff, atau tabel lembaga mana pun. Pendaftar boleh berasal dari
-- luar pondok/sekolah; asal instansi berupa teks bebas.
--
-- Alur: peserta membuka /daftar/:kegiatanId (tanpa login) → baris masuk ke
-- kegiatan_panitia_pendaftaran dengan status 'baru' → panitia meninjau di tab
-- "Pendaftar" → status 'dikonfirmasi'/'ditolak' → jika diterima, panitia bisa
-- menjadikannya peserta acara (kegiatan_panitia_peserta) agar ikut absensi &
-- sertifikat. Penautan hanya di tingkat acara, bukan data pondok.

ALTER TABLE kegiatan_panitia
  ADD COLUMN pendaftaran_buka INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS kegiatan_panitia_pendaftaran (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  kode TEXT NOT NULL,
  nama TEXT NOT NULL,
  jenis_kelamin TEXT NOT NULL DEFAULT 'ikhwan'
    CHECK (jenis_kelamin IN ('ikhwan', 'akhwat')),
  asal_instansi TEXT NOT NULL,
  jabatan TEXT NOT NULL DEFAULT '',
  kontak TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  perlu_penginapan INTEGER NOT NULL DEFAULT 0,
  catatan TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'baru'
    CHECK (status IN ('baru', 'dikonfirmasi', 'ditolak')),
  peserta_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Satu nomor WhatsApp hanya boleh mendaftar sekali per acara.
CREATE UNIQUE INDEX IF NOT EXISTS idx_kegiatan_pendaftaran_kontak
  ON kegiatan_panitia_pendaftaran(kegiatan_id, kontak);

CREATE UNIQUE INDEX IF NOT EXISTS idx_kegiatan_pendaftaran_kode
  ON kegiatan_panitia_pendaftaran(kegiatan_id, kode);

CREATE INDEX IF NOT EXISTS idx_kegiatan_pendaftaran_status
  ON kegiatan_panitia_pendaftaran(kegiatan_id, status, created_at);
