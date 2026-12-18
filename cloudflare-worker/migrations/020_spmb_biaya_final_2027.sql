-- Migration 020: Update final biaya pendidikan TA 2027-2028
-- Sesuai dokumen DAFTAR_BIAYA_PENDIDIKAN.md
-- Kolom tambahan: keterangan (TEXT) untuk kolom ke-4

-- Tambah kolom keterangan jika belum ada
ALTER TABLE spmb_biaya ADD COLUMN keterangan TEXT;

-- Hapus semua data lama
DELETE FROM spmb_biaya;

-- Kolom: id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan

-- ── 1. TKTA REGULER ──────────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('tk_r_1', 'TKTA & Day Care – Program Reguler', '1', 'Pendaftaran Calon Siswa',                          100000,  NULL,   0, 0, 10, 'Saat mendaftar'),
('tk_r_2', 'TKTA & Day Care – Program Reguler', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',            2100000, '/smt', 0, 0, 20, 'Per Semester'),
('tk_r_3', 'TKTA & Day Care – Program Reguler', '3', 'Sumbangan Pembinaan Pendidikan (SPP)',             350000, '/bln', 1, 0, 30, 'Per bulan'),
('tk_r_4', 'TKTA & Day Care – Program Reguler', '4', 'Uang Pangkal',                                   4200000,  NULL,  0, 0, 40, 'Satu kali di awal masuk'),
('tk_r_5', 'TKTA & Day Care – Program Reguler', '5', 'Daftar Ulang bagi siswa TK-A ke jenjang TK-B',  1900000,  NULL,  0, 1, 50, 'Saat kenaikan tingkat TK-A ke TK-B');

-- ── 2. TKTA DAY CARE ─────────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('tk_dc_1', 'TKTA & Day Care – Program Day Care', '1', 'Pendaftaran Calon Siswa',                         100000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('tk_dc_2', 'TKTA & Day Care – Program Day Care', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',           6000000, '/smt', 0, 0, 20, 'Per Semester'),
('tk_dc_3', 'TKTA & Day Care – Program Day Care', '3', 'Sumbangan Pembinaan Pendidikan (SPP)',           1000000, '/bln', 1, 0, 30, 'Per bulan (termasuk daycare & pengasuhan)'),
('tk_dc_4', 'TKTA & Day Care – Program Day Care', '4', 'Uang Pangkal',                                  4200000,  NULL,  0, 0, 40, 'Satu kali di awal masuk'),
('tk_dc_5', 'TKTA & Day Care – Program Day Care', '5', 'Daftar Ulang bagi siswa TK-A ke jenjang TK-B', 1900000,  NULL,  0, 1, 50, 'Saat kenaikan tingkat TK-A ke TK-B');

-- ── 3. SDITA ─────────────────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('sd_1', 'SDITA At-Tauhid – Program Reguler', '1', 'Pendaftaran Calon Siswa',                  300000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('sd_2', 'SDITA At-Tauhid – Program Reguler', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',    2700000, '/smt', 0, 0, 20, 'Per Semester'),
('sd_3', 'SDITA At-Tauhid – Program Reguler', '3', 'Sumbangan Pembinaan Pendidikan (SPP)*',   450000, '/bln', 1, 0, 30, 'Per bulan'),
('sd_4', 'SDITA At-Tauhid – Program Reguler', '4', 'Uang Pangkal',                           9400000,  NULL,  0, 0, 40, 'Satu kali di awal masuk');

-- ── 4. SMPITA ASRAMA ─────────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('smp_a_1', 'SMPITA At-Tauhid – Program Asrama', '1', 'Pendaftaran Calon Santri',                   300000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('smp_a_2', 'SMPITA At-Tauhid – Program Asrama', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',      8100000, '/smt', 0, 0, 20, 'Per Semester'),
('smp_a_3', 'SMPITA At-Tauhid – Program Asrama', '3', 'Sumbangan Pembinaan Pendidikan (SPP)*',    1350000, '/bln', 1, 0, 30, 'Per bulan (*sudah termasuk makan santri & fasilitas asrama)'),
('smp_a_4', 'SMPITA At-Tauhid – Program Asrama', '4', 'Uang Pangkal',                           13100000,  NULL,  0, 0, 40, 'Satu kali di awal masuk jenjang SMP Asrama');

-- ── 5. SMPITA NON ASRAMA ─────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('smp_na_1', 'SMPITA At-Tauhid – Program Non Asrama', '1', 'Pendaftaran Calon Siswa',                  300000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('smp_na_2', 'SMPITA At-Tauhid – Program Non Asrama', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',    3000000, '/smt', 0, 0, 20, 'Per Semester'),
('smp_na_3', 'SMPITA At-Tauhid – Program Non Asrama', '3', 'Sumbangan Pembinaan Pendidikan (SPP)*',   500000, '/bln', 1, 0, 30, 'Per bulan'),
('smp_na_4', 'SMPITA At-Tauhid – Program Non Asrama', '4', 'Uang Pangkal',                          10100000,  NULL,  0, 0, 40, 'Satu kali di awal masuk jenjang SMP Non Asrama');

-- ── 6. SMAITA ASRAMA ─────────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('sma_a_1', 'SMAITA At-Tauhid – Program Asrama', '1', 'Pendaftaran Calon Santri',                           300000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('sma_a_2', 'SMAITA At-Tauhid – Program Asrama', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',             8100000, '/smt', 0, 0, 20, 'Per Semester'),
('sma_a_3', 'SMAITA At-Tauhid – Program Asrama', '3', 'Sumbangan Pembinaan Pendidikan (SPP)*',            1350000, '/bln', 1, 0, 30, 'Per bulan (*sudah termasuk makan santri & asrama)'),
('sma_a_4', 'SMAITA At-Tauhid – Program Asrama', '4', 'Uang Pangkal (Santri Baru Jalur Umum)',           13100000,  NULL,  0, 0, 40, 'Siswa baru umum dari luar'),
('sma_a_5', 'SMAITA At-Tauhid – Program Asrama', '5', 'Uang Pangkal Khusus Alumni SMPITA (Eks Asrama)',   5500000,  NULL,  1, 0, 50, 'Keringanan khusus lanjutan alumni asrama'),
('sma_a_6', 'SMAITA At-Tauhid – Program Asrama', '6', 'Uang Pangkal Khusus Alumni SMPITA (Eks Non Asrama)', 8500000, NULL, 1, 0, 60, 'Penyesuaian masuk asrama SMA');

-- ── 7. SMAITA NON ASRAMA ─────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('sma_na_1', 'SMAITA At-Tauhid – Program Non Asrama', '1', 'Pendaftaran Calon Siswa',                         300000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('sma_na_2', 'SMAITA At-Tauhid – Program Non Asrama', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',           3000000, '/smt', 0, 0, 20, 'Per Semester'),
('sma_na_3', 'SMAITA At-Tauhid – Program Non Asrama', '3', 'Sumbangan Pembinaan Pendidikan (SPP)*',          500000, '/bln', 1, 0, 30, 'Per bulan'),
('sma_na_4', 'SMAITA At-Tauhid – Program Non Asrama', '4', 'Uang Pangkal (Santri Baru Jalur Umum)',        10100000,  NULL,  0, 0, 40, 'Siswa baru umum dari luar'),
('sma_na_5', 'SMAITA At-Tauhid – Program Non Asrama', '5', 'Uang Pangkal Khusus Alumni SMPITA',             5500000,  NULL,  1, 0, 50, 'Berlaku bagi alumni SMPITA baik eks Asrama maupun Non Asrama');

-- ── 8. MTA SMP ───────────────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('mta_smp_1', 'MTA (Takhosus) – Setara SMP (Wajib Asrama)', '1', 'Pendaftaran Calon Santri',                  300000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('mta_smp_2', 'MTA (Takhosus) – Setara SMP (Wajib Asrama)', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',     7800000, '/smt', 0, 0, 20, 'Per Semester'),
('mta_smp_3', 'MTA (Takhosus) – Setara SMP (Wajib Asrama)', '3', 'Sumbangan Pembinaan Pendidikan (SPP)*',   1300000, '/bln', 1, 0, 30, 'Per bulan (*sudah termasuk konsumsi makan & asrama)'),
('mta_smp_4', 'MTA (Takhosus) – Setara SMP (Wajib Asrama)', '4', 'Uang Pangkal',                           10000000,  NULL,  0, 0, 40, 'Satu kali di awal masuk jenjang MTA SMP');

-- ── 9. MTA SMA ───────────────────────────────────────────────────────────────
INSERT INTO spmb_biaya (id, kategori, no, label, biaya, satuan, is_highlight, is_sub, urutan, keterangan) VALUES
('mta_sma_1', 'MTA (Takhosus) – Setara SMA (Wajib Asrama)', '1', 'Pendaftaran Calon Santri',                          300000,  NULL,  0, 0, 10, 'Saat mendaftar'),
('mta_sma_2', 'MTA (Takhosus) – Setara SMA (Wajib Asrama)', '2', 'Sumbangan Pembinaan Pendidikan (SPP)',              7800000, '/smt', 0, 0, 20, 'Per Semester'),
('mta_sma_3', 'MTA (Takhosus) – Setara SMA (Wajib Asrama)', '3', 'Sumbangan Pembinaan Pendidikan (SPP)*',             1300000, '/bln', 1, 0, 30, 'Per bulan (*sudah termasuk konsumsi makan & asrama)'),
('mta_sma_4', 'MTA (Takhosus) – Setara SMA (Wajib Asrama)', '4', 'Uang Pangkal (Santri Baru Jalur Umum)',            10000000,  NULL,  0, 0, 40, 'Santri baru umum dari luar'),
('mta_sma_5', 'MTA (Takhosus) – Setara SMA (Wajib Asrama)', '5', 'Uang Pangkal Alumni MTA SMP / SMPITA (Eks Asrama)', 4250000,  NULL,  1, 0, 50, 'Lanjutan internal eks Asrama'),
('mta_sma_6', 'MTA (Takhosus) – Setara SMA (Wajib Asrama)', '6', 'Uang Pangkal Alumni MTA SMP / SMPITA (Eks Non Asrama)', 5250000, NULL, 1, 0, 60, 'Penyesuaian masuk MTA Asrama SMA');
