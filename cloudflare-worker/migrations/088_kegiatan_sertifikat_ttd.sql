-- Migration 088: gambar tanda tangan & stempel sertifikat per acara.
-- Disimpan sebagai data URL PNG/JPEG (sudah diperkecil browser) agar cetak dan
-- unduh PDF dari perangkat mana pun memakai gambar yang sama.

CREATE TABLE IF NOT EXISTS kegiatan_panitia_sertifikat_ttd (
  kegiatan_id TEXT PRIMARY KEY,
  ttd_1 TEXT,
  ttd_2 TEXT,
  stempel TEXT,
  diunggah_oleh TEXT NOT NULL DEFAULT '',
  diunggah_oleh_nama TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
