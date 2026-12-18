-- 067_arabiyyah_audio.sql
-- Arsip audio Arab (hasil Gemini TTS) di D1.
--
-- KENAPA TABEL INI ADA: kunci AI di Worker memakai free tier Google yang
-- dibatasi 10 permintaan per hari PER MODEL — tercatat di log produksi
-- 2026-10-22: "Rate limit exceeded for model gemini-3.8-flash-tts (limit: 10
-- requests per day on Free Tier)". Tanpa arsip, setiap anak yang menekan
-- Dengar menghabiskan satu jatah harian, jadi suara AI habis di beberapa materi
-- pertama dan sisanya jatuh ke logat peramban. Dengan arsip, satu teks + satu
-- suara hanya sekali memanggil Google; sesudah itu semua perangkat memutar
-- berkas yang sama, termasuk saat kuota harian sedang habis.
--
-- KENAPA DIPECAH: nilai tunggal yang besar pernah ditolak D1 (SQLITE_TOOBIG)
-- pada sistem backup, jadi base64-nya disimpan per 60.000 karakter.

CREATE TABLE IF NOT EXISTS arabiyyah_audio (
  hash            TEXT PRIMARY KEY,          -- sha256(voice + 0x00 + teks Arab)
  voice           TEXT NOT NULL,             -- Charon / Fenrir / Orus / Puck
  mime            TEXT NOT NULL,
  bytes           INTEGER NOT NULL,
  chunk_count     INTEGER NOT NULL,
  created_by      TEXT,
  created_by_name TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_arabiyyah_audio_voice ON arabiyyah_audio(voice);

CREATE TABLE IF NOT EXISTS arabiyyah_audio_chunk (
  hash TEXT NOT NULL,
  idx  INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (hash, idx)
) WITHOUT ROWID;
