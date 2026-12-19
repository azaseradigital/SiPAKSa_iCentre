-- 097_rapikan_staf_rendi.sql
-- Merapikan baris staf ganda Rendi di authorized_staff:
--   baris lama  '-OxcHLnWBpVNi4E30IXS' (nama "RENDI", niy "-", rtdb_backup)
--   baris primer 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' (nama "Rendi", niy "200304260720261281", hijrah_api)
-- Keduanya memiliki email yang sama. Sebelumnya placeholder NIY "-" dianggap
-- nomor nyata sehingga sinkronisasi Hijrah tidak melebur keduanya.
--
-- Semua tabel riwayat guru dipindah dulu ke baris primer; sisa baris yang
-- menabrak UNIQUE (4 snapshot guru_tahfizh_harian bertanggal sama) dibuang,
-- sama seperti semantik statementsWarisanStaf saat sinkronisasi. Nomor
-- placeholder seperti "-" di seluruh authorized_staff juga dinormalkan ke NULL.
--
-- BELUM dijalankan ke produksi. Uji di lokal/staging dulu, lalu terapkan
-- setelah izin eksplisit.

-- 1. Normalkan NIY placeholder menjadi NULL
UPDATE authorized_staff
SET niy = NULL
WHERE niy IS NOT NULL
  AND LOWER(TRIM(niy)) IN ('', '-', '—', '–', 'null', 'undefined', 'n/a');

-- 2. Pindahkan riwayat guru ke baris primer
UPDATE OR IGNORE guru_halaqah SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM guru_halaqah WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

UPDATE OR IGNORE guru_tahfizh_harian SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM guru_tahfizh_harian WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

UPDATE OR IGNORE guru_penulis_uid SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM guru_penulis_uid WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

UPDATE OR IGNORE guru_nama_alias SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM guru_nama_alias WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

UPDATE OR IGNORE guru_pengecualian SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM guru_pengecualian WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

UPDATE OR IGNORE guru_tindakan SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM guru_tindakan WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

UPDATE OR IGNORE guru_sanggahan SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM guru_sanggahan WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

UPDATE OR IGNORE akses_oleh_pengguna SET staff_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';
DELETE FROM akses_oleh_pengguna WHERE staff_id = '-OxcHLnWBpVNi4E30IXS';

-- 3. Pindahkan jadwal piket yang menunjuk id lama
UPDATE piket_jadwal SET guru_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE guru_id = '-OxcHLnWBpVNi4E30IXS';
UPDATE piket_jadwal SET partner_id = 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca' WHERE partner_id = '-OxcHLnWBpVNi4E30IXS';

-- 4. Hapus baris duplikat
DELETE FROM authorized_staff WHERE id = '-OxcHLnWBpVNi4E30IXS';
