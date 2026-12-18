-- Migration 090: email orang tua dari pendaftaran Hijrah + tautan akun Google wali.
-- `students.emailOrtu` menyimpan email ortu hasil sinkron pendaftaran Hijrah,
-- dipakai bersama `hpOrtu` untuk mengenali saudara satu keluarga.
-- `wali_google_links` mengingat Google uid yang sudah lolos verifikasi ID Santri
-- + tanggal lahir sehingga login Google berikutnya langsung memakai akun wali.

ALTER TABLE students ADD COLUMN emailOrtu TEXT;

CREATE TABLE IF NOT EXISTS wali_google_links (
  google_uid   TEXT PRIMARY KEY,
  google_email TEXT NOT NULL DEFAULT '',
  wali_uid     TEXT NOT NULL,
  verified_at  TEXT NOT NULL,
  created_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wali_google_links_wali_uid ON wali_google_links (wali_uid);
