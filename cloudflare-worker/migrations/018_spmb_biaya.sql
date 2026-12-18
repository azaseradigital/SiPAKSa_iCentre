-- Migration 018: Tabel spmb_biaya
-- Menyimpan daftar item biaya pendidikan SPMB yang bisa diedit admin dari UI
-- Menggantikan data hardcoded di SpmbManagementPage.tsx

CREATE TABLE IF NOT EXISTS spmb_biaya (
  id          TEXT PRIMARY KEY,
  kategori    TEXT NOT NULL,       -- 'Pendaftaran' | 'SPP' | 'Pangkal Non Asrama' | 'Pangkal Asrama' | 'Alumni SMP→SMA' | 'Alumni MTA'
  no          TEXT NOT NULL,       -- nomor tampilan, bisa '1', '2', '↳'
  label       TEXT NOT NULL,       -- deskripsi item biaya
  biaya       INTEGER NOT NULL DEFAULT 0,  -- nominal dalam rupiah
  satuan      TEXT,                -- '/bln', '/smt', atau NULL
  is_highlight INTEGER NOT NULL DEFAULT 0, -- 1 = baris angsuran (warna kuning)
  is_sub      INTEGER NOT NULL DEFAULT 0,  -- 1 = baris sub/indent (italic)
  urutan      INTEGER NOT NULL DEFAULT 0,  -- urutan tampil dalam kategori
  aktif       INTEGER NOT NULL DEFAULT 1,
  updated_by  TEXT,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_spmb_biaya_kategori ON spmb_biaya(kategori);
CREATE INDEX IF NOT EXISTS idx_spmb_biaya_urutan ON spmb_biaya(urutan);

-- ── Seed data awal (dari data hardcoded sebelumnya) ──────────────────────────

INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan) VALUES
-- Pendaftaran
('biaya_daftar_tk',    'Pendaftaran Calon Siswa Baru', '1', 'Pendaftaran calon siswa/i TK',             100000,  NULL, 0, 0, 10),
('biaya_daftar_lain',  'Pendaftaran Calon Siswa Baru', '2', 'Pendaftaran calon siswa/i SD, SMP, SMA & MTA', 300000, NULL, 0, 0, 20),

-- SPP
('biaya_spp_tk',       'Sumbangan Pembinaan Pendidikan (SPP)', '3', 'SPP siswa/i TK',                         350000,  '/bln', 0, 0, 10),
('biaya_spp_nonasrama','Sumbangan Pembinaan Pendidikan (SPP)', '4', 'SPP siswa/i SD, SMP, SMA & MTA Non Asrama', 2700000, '/smt', 0, 0, 20),
('biaya_spp_nonasrama_cicil','Sumbangan Pembinaan Pendidikan (SPP)', '↳', 'Angsuran SPP Non Asrama / bulan', 450000, NULL, 1, 0, 30),
('biaya_spp_asrama',   'Sumbangan Pembinaan Pendidikan (SPP)', '5', 'SPP siswa/i Asrama SMP, SMA & MTA',     7800000, '/smt', 0, 0, 40),
('biaya_spp_asrama_cicil','Sumbangan Pembinaan Pendidikan (SPP)', '↳', 'Angsuran SPP Asrama / bulan',         1300000, NULL, 1, 0, 50),

-- Pangkal Non Asrama
('biaya_pangkal_tk',        'Uang Pangkal Siswa Non Asrama', '6',  'Uang Pangkal Siswa/i TK',                  4200000, NULL, 0, 0, 10),
('biaya_pangkal_tk_daftar', 'Uang Pangkal Siswa Non Asrama', '↳',  'Daftar ulang TK-A ke TK-B',               1900000, NULL, 0, 1, 20),
('biaya_pangkal_sd',        'Uang Pangkal Siswa Non Asrama', '7',  'Uang Pangkal Siswa/i SD',                  9100000, NULL, 0, 0, 30),
('biaya_pangkal_smp',       'Uang Pangkal Siswa Non Asrama', '8',  'Uang Pangkal Siswa/i Non Asrama SMP',      9800000, NULL, 0, 0, 40),
('biaya_pangkal_sma',       'Uang Pangkal Siswa Non Asrama', '9',  'Uang Pangkal Siswa/i Non Asrama SMA',      9800000, NULL, 0, 0, 50),
('biaya_pangkal_mta',       'Uang Pangkal Siswa Non Asrama', '10', 'Uang Pangkal Siswa Non Asrama MTA',        6700000, NULL, 0, 0, 60),

-- Pangkal Asrama
('biaya_asrama_smp', 'Uang Pangkal Siswa Asrama', '11', 'Uang Pangkal Siswa Asrama SMP', 12800000, NULL, 0, 0, 10),
('biaya_asrama_sma', 'Uang Pangkal Siswa Asrama', '12', 'Uang Pangkal Siswa Asrama SMA', 12800000, NULL, 0, 0, 20),
('biaya_asrama_mta', 'Uang Pangkal Siswa Asrama', '13', 'Uang Pangkal Siswa Asrama MTA',  9700000, NULL, 0, 0, 30),

-- Alumni SMP → SMA
('biaya_alumni_smp_sma_1', 'Alumni SMP At-Tauhid → SMA At-Tauhid', '14', 'Non Asrama → SMA Asrama',               8200000, NULL, 0, 0, 10),
('biaya_alumni_smp_sma_2', 'Alumni SMP At-Tauhid → SMA At-Tauhid', '15', 'Asrama → SMA Asrama',                   5200000, NULL, 0, 0, 20),
('biaya_alumni_smp_sma_3', 'Alumni SMP At-Tauhid → SMA At-Tauhid', '16', 'Non Asrama / Asrama → SMA Non Asrama',  5200000, NULL, 0, 0, 30),

-- Alumni MTA SMP → MTA SMA
('biaya_alumni_mta_1', 'Alumni MTA SMP → MTA SMA', '17', 'Non Asrama → MTA SMA Asrama',               6950000, NULL, 0, 0, 10),
('biaya_alumni_mta_2', 'Alumni MTA SMP → MTA SMA', '18', 'Asrama → MTA SMA Asrama',                   3950000, NULL, 0, 0, 20),
('biaya_alumni_mta_3', 'Alumni MTA SMP → MTA SMA', '19', 'Asrama / Non Asrama → MTA SMA Non Asrama',  3950000, NULL, 0, 0, 30);
