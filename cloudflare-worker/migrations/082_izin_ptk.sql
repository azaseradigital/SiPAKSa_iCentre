-- Migration 082: izin PTK (sakit/izin/cuti/dinas) yang langsung tercatat.
-- Tidak ada alur persetujuan: baris yang disimpan langsung dipakai laporan
-- presensi untuk menggantikan status alpa pada rentang tanggalnya.
-- `jenis` divalidasi di Worker: sakit | izin | cuti | dinas.

CREATE TABLE IF NOT EXISTS izin_ptk (
  id              TEXT PRIMARY KEY,
  uid             TEXT NOT NULL,
  user_name       TEXT NOT NULL DEFAULT '',
  user_position   TEXT,
  institution     TEXT,
  jenis           TEXT NOT NULL,
  tanggal_mulai   TEXT NOT NULL,
  tanggal_selesai TEXT NOT NULL,
  alasan          TEXT NOT NULL DEFAULT '',
  bukti_url       TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_izin_ptk_uid ON izin_ptk(uid);
CREATE INDEX IF NOT EXISTS idx_izin_ptk_tanggal ON izin_ptk(tanggal_mulai, tanggal_selesai);
