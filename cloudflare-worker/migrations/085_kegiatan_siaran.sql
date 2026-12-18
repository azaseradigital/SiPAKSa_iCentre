-- Migration 085: siaran kegiatan (tampilan proyektor bersama antar-ruang).
-- Satu acara punya daftar materi (slide gambar hasil konversi PDF/gambar) dan
-- satu baris state tampilan yang dibaca halaman publik /siaran/:id.

CREATE TABLE IF NOT EXISTS kegiatan_panitia_siaran_materi (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  judul TEXT NOT NULL,
  slides TEXT NOT NULL DEFAULT '[]',
  urutan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_siaran_materi_event
  ON kegiatan_panitia_siaran_materi(kegiatan_id, urutan, created_at);

CREATE TABLE IF NOT EXISTS kegiatan_panitia_siaran_state (
  kegiatan_id TEXT PRIMARY KEY,
  aktif INTEGER NOT NULL DEFAULT 0,
  tampilan TEXT NOT NULL DEFAULT 'idle'
    CHECK (tampilan IN ('idle', 'materi', 'pengumuman', 'video')),
  materi_id TEXT NOT NULL DEFAULT '',
  halaman INTEGER NOT NULL DEFAULT 0,
  pengumuman TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  diubah_oleh TEXT NOT NULL DEFAULT '',
  diubah_pada TEXT NOT NULL DEFAULT (datetime('now'))
);
