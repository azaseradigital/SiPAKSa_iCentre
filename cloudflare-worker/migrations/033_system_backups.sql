-- 033_system_backups.sql
-- Arsip pencadang otomatis (pengganti koleksi Firestore `data_backups`, yang
-- tidak diberi izin di rules sehingga setiap createBackup() gagal).
--
-- Payload dipecah menjadi beberapa baris karena D1 menolak nilai >100KB
-- (SQLITE_TOOBIG); satu snapshot penuh (1320 santri + 824 pelanggaran +
-- 1437 absensi = 2.4 MB JSON) menjadi ~350 KB setelah gzip+base64, jadi
-- dipecah per 80 KB.
CREATE TABLE IF NOT EXISTS system_backups (
  id             TEXT PRIMARY KEY,
  type           TEXT NOT NULL,             -- violation | student | attendance | all
  collections    TEXT NOT NULL,             -- JSON array nama tabel yang dicadang
  total_items    INTEGER NOT NULL DEFAULT 0,
  trigger_user   TEXT,
  trigger_action TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  payload_chunks INTEGER NOT NULL DEFAULT 0,
  payload_bytes  INTEGER NOT NULL DEFAULT 0 -- ukuran JSON sebelum gzip
);

CREATE INDEX IF NOT EXISTS idx_system_backups_type_created
  ON system_backups(type, created_at DESC);

CREATE TABLE IF NOT EXISTS system_backup_chunks (
  backup_id  TEXT NOT NULL,
  idx        INTEGER NOT NULL,
  data       TEXT NOT NULL,                 -- potongan base64(gzip(JSON))
  PRIMARY KEY (backup_id, idx)
);
