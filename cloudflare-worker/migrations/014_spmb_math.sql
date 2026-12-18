-- ============================================================
-- SiPAKSa — Migration 014: Soal Matematika SPMB
-- Tabel: spmb_math_questions
-- ============================================================

CREATE TABLE IF NOT EXISTS spmb_math_questions (
  id              TEXT NOT NULL,               -- e.g. 'smp_m_1'
  lembaga         TEXT NOT NULL,               -- 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA'
  no              INTEGER NOT NULL,
  soal            TEXT NOT NULL,
  pilihan_json    TEXT NOT NULL DEFAULT '{}',  -- {A:string, B:string, C:string, D:string}
  kunci           TEXT NOT NULL,               -- 'A' | 'B' | 'C' | 'D'
  pembahasan      TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, lembaga)
);

CREATE INDEX IF NOT EXISTS idx_spmb_math_lembaga ON spmb_math_questions(lembaga);
CREATE UNIQUE INDEX IF NOT EXISTS idx_spmb_math_lembaga_no ON spmb_math_questions(lembaga, no);
