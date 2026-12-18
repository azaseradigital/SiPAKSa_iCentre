-- SiPAKSa — Migration 004: SPMB applicants

CREATE TABLE IF NOT EXISTS spmb_students (
  id                  TEXT PRIMARY KEY,
  no_tes              TEXT,
  lembaga             TEXT NOT NULL,
  lembaga_name        TEXT,
  kelulusan           TEXT,
  status              TEXT NOT NULL DEFAULT 'BELUM DIUJI',
  penguji             TEXT,
  math_correct        INTEGER NOT NULL DEFAULT 0,
  hafalan_benar       INTEGER NOT NULL DEFAULT 0,
  nilai_akhir         REAL NOT NULL DEFAULT 0,
  catatan_penguji     TEXT,
  riwayat_penyakit    TEXT,
  pekerjaan_orangtua  TEXT,
  data_json           TEXT NOT NULL DEFAULT '{}',
  penilaian_anak_json TEXT NOT NULL DEFAULT '{}',
  penilaian_ortu_json TEXT NOT NULL DEFAULT '{}',
  created_at          TEXT,
  updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_spmb_lembaga ON spmb_students(lembaga);
CREATE INDEX IF NOT EXISTS idx_spmb_status ON spmb_students(status);
CREATE INDEX IF NOT EXISTS idx_spmb_kelulusan ON spmb_students(kelulusan);
CREATE INDEX IF NOT EXISTS idx_spmb_no_tes ON spmb_students(no_tes);