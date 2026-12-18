-- ============================================================
-- SiPAKSa — Migration 013: Rubrik Penilaian SPMB
-- Tabel: spmb_rubrik
-- ============================================================

CREATE TABLE IF NOT EXISTS spmb_rubrik (
  id              TEXT NOT NULL,               -- e.g. 'anak_1'
  lembaga         TEXT NOT NULL,               -- 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA'
  category        TEXT NOT NULL                -- 'anak' | 'ortu'
                  CHECK(category IN ('anak','ortu')),
  name            TEXT NOT NULL,
  order_no        INTEGER NOT NULL,
  active          INTEGER NOT NULL DEFAULT 1,
  criteria_json   TEXT NOT NULL DEFAULT '{}',  -- {1:string, 2:string, 3:string, 4:string, 5:string}
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, lembaga)
);

CREATE INDEX IF NOT EXISTS idx_spmb_rubrik_lembaga   ON spmb_rubrik(lembaga);
CREATE INDEX IF NOT EXISTS idx_spmb_rubrik_category  ON spmb_rubrik(lembaga, category);
