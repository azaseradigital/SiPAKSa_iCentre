-- ============================================================
-- Migration 031: pending_users (pelengkap tabel users dari 005)
--
-- Tabel `users` (migration 005) dipakai sebagai penyimpan profil
-- akun (raw_json lossless + kolom tersinkron). Koleksi Firestore
-- `pendingUsers` (pendaftaran menunggu persetujuan admin) belum
-- punya padanan di D1 — dibuatkan di sini agar jalur login &
-- manajemen akun tidak lagi membaca Firestore.
-- ============================================================

CREATE TABLE IF NOT EXISTS pending_users (
  uid         TEXT PRIMARY KEY,
  email       TEXT,
  name        TEXT,
  role        TEXT,
  raw_json    TEXT,
  created_at  TEXT,
  updated_at  TEXT
);

CREATE INDEX IF NOT EXISTS idx_pending_users_email ON pending_users(email);
