-- 041_app_documents.sql
-- Gudang dokumen JSON generik untuk domain-domain yang belum punya tabel khusus.
--
-- Alasan: masih ada ±25 domain (settings, pedoman, homepage_slides, muroqobah,
-- kas_santri, halaqah_rules, staff_chats, piketData/{tanggal}, dsb.) yang
-- hanya hidup di Firestore/Realtime Database. Membangun satu tabel bertipe per
-- domain akan memakan waktu lama; satu penyimpanan dokumen membuat SEMUA tulis
-- bisa dialihkan ke D1 sekarang, dan tetap mudah dicek:
--   SELECT collection, COUNT(*) FROM app_documents GROUP BY collection;
--
-- Payload disimpan terpecah per 80KB di app_document_chunks karena D1 menolak
-- nilai string >100KB (SQLITE_TOOBIG) — pola yang sama dengan system_backups.

CREATE TABLE IF NOT EXISTS app_documents (
  collection  TEXT NOT NULL,
  id          TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  size_bytes  INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection, id)
);

CREATE INDEX IF NOT EXISTS idx_app_documents_collection
  ON app_documents (collection);

CREATE TABLE IF NOT EXISTS app_document_chunks (
  collection TEXT NOT NULL,
  doc_id     TEXT NOT NULL,
  idx        INTEGER NOT NULL,
  data       TEXT NOT NULL,
  PRIMARY KEY (collection, doc_id, idx)
);
