-- ============================================================
-- SiPAKSa — Cloudflare D1 Schema
-- Tabel: sesi_ujian, bank_soal_quran
-- ============================================================

-- ─── Tabel sesi_ujian ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sesi_ujian (
  id              TEXT PRIMARY KEY,          -- Firebase push key (atau UUID baru)
  santri_id       TEXT,
  santri_name     TEXT NOT NULL,
  kelas           TEXT,
  tingkat         TEXT,
  juz             INTEGER NOT NULL,
  tipe_ujian      TEXT,
  marhalah        TEXT,
  paket           INTEGER DEFAULT 1,

  -- Waktu
  generated_at    TEXT NOT NULL,             -- ISO string
  locked_at       TEXT NOT NULL,
  selesai_at      TEXT,
  durasi_detik    INTEGER,

  -- Status
  status          TEXT NOT NULL DEFAULT 'aktif'
                  CHECK(status IN ('aktif','selesai','dibatalkan')),

  -- Nilai
  total_skor      REAL,
  nilai_hafalan   REAL,
  nilai_tajwid    REAL,
  rata_rata       REAL,
  keterangan      TEXT CHECK(keterangan IN ('lulus','tidak_lulus') OR keterangan IS NULL),

  -- Penguji
  examiner_name   TEXT,
  penguji         TEXT,

  -- Data JSON (soal array & tajwid object — disimpan sebagai JSON string)
  soal_json       TEXT NOT NULL DEFAULT '[]',
  tajwid_json     TEXT,
  audit_log_json  TEXT,

  -- Metadata materi
  surah_names_json TEXT,
  materi_display  TEXT,

  -- Catatan
  catatan         TEXT,

  -- Soft delete
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK(deleted IN (0,1)),
  deleted_at      TEXT,
  deleted_by      TEXT,
  restored_at     TEXT,
  restored_by     TEXT,

  -- Auto-save progress
  progress_errors_json     TEXT,
  progress_question_index  INTEGER,
  progress_timer           INTEGER,
  progress_saved_at        TEXT,

  -- Timestamp
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Index untuk query umum
CREATE INDEX IF NOT EXISTS idx_sesi_santri    ON sesi_ujian(santri_id);
CREATE INDEX IF NOT EXISTS idx_sesi_status    ON sesi_ujian(status);
CREATE INDEX IF NOT EXISTS idx_sesi_deleted   ON sesi_ujian(deleted);
CREATE INDEX IF NOT EXISTS idx_sesi_tipe      ON sesi_ujian(tipe_ujian);
CREATE INDEX IF NOT EXISTS idx_sesi_generated ON sesi_ujian(generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sesi_juz       ON sesi_ujian(juz);

-- ─── Tabel bank_soal_quran ───────────────────────────────────
CREATE TABLE IF NOT EXISTS bank_soal_quran (
  id              TEXT PRIMARY KEY,          -- Firebase push key
  juz             INTEGER NOT NULL,
  surah           TEXT NOT NULL,
  nomor_surah     INTEGER NOT NULL,
  nomor_ayat      INTEGER NOT NULL,
  halaman         INTEGER NOT NULL,
  teks_ayat       TEXT NOT NULL,
  potongan_tengah TEXT NOT NULL,
  level           TEXT NOT NULL DEFAULT 'sedang'
                  CHECK(level IN ('mudah','sedang','sulit')),
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_soal_juz     ON bank_soal_quran(juz);
CREATE INDEX IF NOT EXISTS idx_soal_level   ON bank_soal_quran(level);
CREATE INDEX IF NOT EXISTS idx_soal_surah   ON bank_soal_quran(nomor_surah);
