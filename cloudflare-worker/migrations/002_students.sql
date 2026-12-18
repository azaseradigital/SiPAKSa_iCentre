-- ============================================================
-- SiPAKSa — Migration 002: Students Table
-- ============================================================

CREATE TABLE IF NOT EXISTS students (
  -- Primary key (Firebase push key atau Firestore doc ID)
  id                TEXT PRIMARY KEY,

  -- Identitas utama
  nama              TEXT NOT NULL,
  nis               TEXT,
  nisn              TEXT,
  nik               TEXT,
  jenisKelamin      TEXT,                    -- 'L' / 'P' / 'Ikhwan' / 'Akhwat'

  -- Akademik
  kelas             TEXT NOT NULL DEFAULT '',
  tingkat           TEXT NOT NULL DEFAULT '', -- 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'
  angkatan          TEXT,                     -- tahun masuk, e.g. '2022'

  -- Halaqah / Tahfizh
  namaHalaqah       TEXT,
  guruHalaqah       TEXT,
  totalHafalan      REAL,
  targetJuz         REAL,

  -- Asrama
  dormitory         TEXT NOT NULL DEFAULT 'Non Asrama',

  -- Poin pelanggaran
  points            REAL NOT NULL DEFAULT 0,

  -- Biodata
  tempatLahir       TEXT,
  tanggalLahir      TEXT,
  alamat            TEXT,
  namaAyah          TEXT,
  namaIbu           TEXT,
  hpOrtu            TEXT,

  -- NFC / Card
  nfcUid            TEXT,

  -- Status
  status            TEXT NOT NULL DEFAULT 'Aktif',
                    -- 'Aktif' | 'Non-Aktif' | 'Lulus' | 'Alumni' | 'Keluar'

  -- Timestamps
  createdAt         TEXT,
  updatedAt         TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes untuk query yang paling sering dipakai
CREATE INDEX IF NOT EXISTS idx_students_tingkat   ON students(tingkat);
CREATE INDEX IF NOT EXISTS idx_students_kelas     ON students(kelas);
CREATE INDEX IF NOT EXISTS idx_students_status    ON students(status);
CREATE INDEX IF NOT EXISTS idx_students_guru      ON students(guruHalaqah);
CREATE INDEX IF NOT EXISTS idx_students_dormitory ON students(dormitory);
CREATE INDEX IF NOT EXISTS idx_students_nama      ON students(nama);
CREATE INDEX IF NOT EXISTS idx_students_nisn      ON students(nisn);
CREATE INDEX IF NOT EXISTS idx_students_nfc       ON students(nfcUid);
CREATE INDEX IF NOT EXISTS idx_students_hp_ortu   ON students(hpOrtu);
