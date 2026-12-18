-- Migration 019: Update data biaya pendidikan ke TA 2027-2028
-- Hapus semua data lama, insert ulang lengkap sesuai dokumen resmi yayasan

DELETE FROM spmb_biaya;

-- Kolom: id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan
-- (aktif, updated_by, updated_at menggunakan DEFAULT)

INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan) VALUES

-- ── TK REGULER ──────────────────────────────────────────────────────────────
('biaya_tk_r_daftar',  'TK At-Tauhid – Program Reguler', '1', 'Biaya Pendaftaran',                         100000,  NULL,   0, 0, 10),
('biaya_tk_r_spp',     'TK At-Tauhid – Program Reguler', '2', 'SPP (Sumbangan Pembinaan Pendidikan)',       350000,  '/bln', 0, 0, 20),
('biaya_tk_r_pangkal', 'TK At-Tauhid – Program Reguler', '3', 'Uang Pangkal',                              4200000, NULL,   0, 0, 30),
('biaya_tk_r_dafulg',  'TK At-Tauhid – Program Reguler', '4', 'Daftar Ulang TK-A ke TK-B',                1900000, NULL,   0, 1, 40),

-- ── TK DAY CARE ─────────────────────────────────────────────────────────────
('biaya_tk_dc_daftar',  'TK At-Tauhid – Program Day Care', '1', 'Biaya Pendaftaran',                       100000,  NULL,   0, 0, 10),
('biaya_tk_dc_spp',     'TK At-Tauhid – Program Day Care', '2', 'SPP (Sumbangan Pembinaan Pendidikan)',    1000000, '/bln', 0, 0, 20),
('biaya_tk_dc_pangkal', 'TK At-Tauhid – Program Day Care', '3', 'Uang Pangkal',                           4700000, NULL,   0, 0, 30),
('biaya_tk_dc_dafulag', 'TK At-Tauhid – Program Day Care', '4', 'Daftar Ulang TK-A ke TK-B',             1900000, NULL,   0, 1, 40),

-- ── SD ──────────────────────────────────────────────────────────────────────
('biaya_sd_daftar',  'SDITA At-Tauhid', '1', 'Biaya Pendaftaran',                   300000,  NULL,   0, 0, 10),
('biaya_sd_spp',     'SDITA At-Tauhid', '2', 'SPP (Sumbangan Pembinaan Pendidikan)',  450000,  '/bln', 0, 0, 20),
('biaya_sd_pangkal', 'SDITA At-Tauhid', '3', 'Uang Pangkal',                         9400000, NULL,   0, 0, 30),

-- ── SMP ASRAMA ──────────────────────────────────────────────────────────────
('biaya_smp_a_daftar',  'SMPITA At-Tauhid – Program Asrama', '1', 'Biaya Pendaftaran',                       300000,  NULL,   0, 0, 10),
('biaya_smp_a_spp',     'SMPITA At-Tauhid – Program Asrama', '2', 'SPP (Termasuk Asrama & Konsumsi)',         1300000, '/bln', 0, 0, 20),
('biaya_smp_a_pangkal', 'SMPITA At-Tauhid – Program Asrama', '3', 'Uang Pangkal',                            13100000,NULL,   0, 0, 30),

-- ── SMP NON ASRAMA ──────────────────────────────────────────────────────────
('biaya_smp_na_daftar',  'SMPITA At-Tauhid – Program Non Asrama', '1', 'Biaya Pendaftaran',                  300000,  NULL,   0, 0, 10),
('biaya_smp_na_spp',     'SMPITA At-Tauhid – Program Non Asrama', '2', 'SPP (Pendidikan Full Day)',           500000,  '/bln', 0, 0, 20),
('biaya_smp_na_pangkal', 'SMPITA At-Tauhid – Program Non Asrama', '3', 'Uang Pangkal',                       10100000,NULL,   0, 0, 30),

-- ── SMA ASRAMA ──────────────────────────────────────────────────────────────
('biaya_sma_a_daftar',     'SMAITA At-Tauhid – Program Asrama', '1', 'Biaya Pendaftaran',                                300000,  NULL,   0, 0, 10),
('biaya_sma_a_spp',        'SMAITA At-Tauhid – Program Asrama', '2', 'SPP (Termasuk Asrama & Konsumsi)',                 1300000, '/bln', 0, 0, 20),
('biaya_sma_a_pangkal',    'SMAITA At-Tauhid – Program Asrama', '3', 'Uang Pangkal (Santri Baru Jalur Umum)',            13100000,NULL,   0, 0, 30),
('biaya_sma_a_alumni_eks', 'SMAITA At-Tauhid – Program Asrama', '4', 'Uang Pangkal Alumni SMPITA (Eks Asrama)',           5500000, NULL,   1, 0, 40),
('biaya_sma_a_alumni_na',  'SMAITA At-Tauhid – Program Asrama', '5', 'Uang Pangkal Alumni SMPITA (Eks Non Asrama)',       8500000, NULL,   1, 0, 50),

-- ── SMA NON ASRAMA ──────────────────────────────────────────────────────────
('biaya_sma_na_daftar',  'SMAITA At-Tauhid – Program Non Asrama', '1', 'Biaya Pendaftaran',                              300000,  NULL,   0, 0, 10),
('biaya_sma_na_spp',     'SMAITA At-Tauhid – Program Non Asrama', '2', 'SPP (Pendidikan Full Day)',                       500000,  '/bln', 0, 0, 20),
('biaya_sma_na_pangkal', 'SMAITA At-Tauhid – Program Non Asrama', '3', 'Uang Pangkal (Santri Baru Jalur Umum)',          10100000, NULL,   0, 0, 30),
('biaya_sma_na_alumni',  'SMAITA At-Tauhid – Program Non Asrama', '4', 'Uang Pangkal Alumni SMPITA',                      5500000, NULL,   1, 0, 40),

-- ── MTA SMP ─────────────────────────────────────────────────────────────────
('biaya_mta_smp_daftar',  'MTA At-Tauhid – Setara SMP (Wajib Asrama)', '1', 'Biaya Pendaftaran',                          300000,  NULL,   0, 0, 10),
('biaya_mta_smp_spp',     'MTA At-Tauhid – Setara SMP (Wajib Asrama)', '2', 'SPP (Boarding 24 Jam & Pembinaan Tahfizh)',  1300000, '/bln', 0, 0, 20),
('biaya_mta_smp_pangkal', 'MTA At-Tauhid – Setara SMP (Wajib Asrama)', '3', 'Uang Pangkal',                              10000000,NULL,   0, 0, 30),

-- ── MTA SMA ─────────────────────────────────────────────────────────────────
('biaya_mta_sma_daftar',    'MTA At-Tauhid – Setara SMA (Wajib Asrama)', '1', 'Biaya Pendaftaran',                                     300000,  NULL,   0, 0, 10),
('biaya_mta_sma_spp',       'MTA At-Tauhid – Setara SMA (Wajib Asrama)', '2', 'SPP (Boarding 24 Jam & Pembinaan Tahfizh)',             1300000, '/bln', 0, 0, 20),
('biaya_mta_sma_pangkal',   'MTA At-Tauhid – Setara SMA (Wajib Asrama)', '3', 'Uang Pangkal (Santri Baru Jalur Umum)',                10000000, NULL,   0, 0, 30),
('biaya_mta_sma_alumni_a',  'MTA At-Tauhid – Setara SMA (Wajib Asrama)', '4', 'Uang Pangkal Alumni MTA SMP/SMPITA (Eks Asrama)',       4250000, NULL,   1, 0, 40),
('biaya_mta_sma_alumni_na', 'MTA At-Tauhid – Setara SMA (Wajib Asrama)', '5', 'Uang Pangkal Alumni MTA SMP/SMPITA (Eks Non Asrama)',   5250000, NULL,   1, 0, 50);
