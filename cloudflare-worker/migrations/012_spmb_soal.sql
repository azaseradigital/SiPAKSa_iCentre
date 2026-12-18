-- ============================================================
-- SiPAKSa — Migration 012: Soal SPMB
-- Tabel: spmb_soal_pilihan_ganda, spmb_soal_analisis_suara, spmb_hafalan_questions
-- ============================================================

-- ─── Soal Pilihan Ganda (Tajwid/Makhraj) ─────────────────────
CREATE TABLE IF NOT EXISTS spmb_soal_pilihan_ganda (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  no              INTEGER NOT NULL,
  pertanyaan      TEXT NOT NULL,
  opsi_json       TEXT NOT NULL DEFAULT '[]',  -- array [{label, text}]
  kunci           TEXT NOT NULL,               -- 'A' | 'B' | 'C' | 'D'
  penjelasan      TEXT,
  tindakan_penguji TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_spmb_pg_no ON spmb_soal_pilihan_ganda(no);

-- ─── Soal Analisis Suara ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS spmb_soal_analisis_suara (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  no              INTEGER NOT NULL,
  judul           TEXT NOT NULL,
  instruksi       TEXT NOT NULL,
  kunci_json      TEXT NOT NULL DEFAULT '[]',  -- array string poin kunci
  tindakan_penguji TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_spmb_as_no ON spmb_soal_analisis_suara(no);

-- ─── Soal Hafalan (Paket per Lembaga) ────────────────────────
CREATE TABLE IF NOT EXISTS spmb_hafalan_questions (
  id              TEXT PRIMARY KEY,            -- e.g. 'hafalan_mta_1'
  lembaga         TEXT NOT NULL,               -- 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'
  paket_name      TEXT NOT NULL,               -- 'Paket A (Juz 30)'
  surah_name      TEXT NOT NULL,
  surah_number    INTEGER NOT NULL,
  ayat_mulai      INTEGER NOT NULL,
  ayat_akhir      INTEGER NOT NULL,
  halaman         INTEGER NOT NULL,
  target_baris    INTEGER NOT NULL,
  catatan_penguji TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_spmb_hq_lembaga ON spmb_hafalan_questions(lembaga);
