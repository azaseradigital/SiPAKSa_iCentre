-- 092_id_santri_tk_kode_05.sql
-- 2026-12-17: kode lembaga TK di Hijrah menjadi 05 (SD 01, SMP 02, SMA 03, MTA 04, TK 05).
-- Semua santri kelas TK di SiPAKSa memakai kode 01; dipindah ke 05 dengan tahun masuk
-- dan nomor urut tetap (contoh 25.01.153 -> 25.05.153).
--
-- Sumber daftar: /api/setoran live 2026-12-17 (84 santri TK, semua kode 01, target 05 kosong).
-- Idempoten: baris yang id_santrinya sudah 05 tidak disentuh, jadi aman dijalankan ulang.

UPDATE students SET id_santri = '25.05.122', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.122' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.123', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.123' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.124', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.124' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.125', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.125' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.126', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.126' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.127', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.127' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.128', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.128' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.129', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.129' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.130', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.130' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.131', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.131' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.132', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.132' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.133', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.133' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.134', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.134' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.135', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.135' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.136', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.136' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.137', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.137' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.138', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.138' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.139', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.139' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.140', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.140' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.141', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.141' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.142', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.142' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.143', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.143' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.144', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.144' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.145', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.145' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.146', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.146' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.147', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.147' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.148', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.148' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.149', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.149' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.150', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.150' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.151', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.151' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.152', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.152' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.153', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.153' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.154', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.154' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.155', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.155' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.156', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.156' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.157', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.157' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.158', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.158' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.159', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.159' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.160', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.160' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.161', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.161' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '25.05.162', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '25.01.162' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.121', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.121' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.122', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.122' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.123', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.123' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.124', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.124' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.125', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.125' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.126', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.126' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.127', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.127' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.128', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.128' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.129', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.129' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.130', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.130' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.131', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.131' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.132', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.132' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.133', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.133' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.134', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.134' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.135', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.135' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.136', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.136' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.137', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.137' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.138', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.138' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.139', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.139' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.140', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.140' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.141', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.141' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.142', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.142' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.143', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.143' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.144', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.144' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.147', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.147' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.148', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.148' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.149', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.149' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.150', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.150' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.151', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.151' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.152', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.152' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.153', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.153' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.154', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.154' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.155', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.155' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.156', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.156' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.157', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.157' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.158', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.158' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.159', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.159' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.160', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.160' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.161', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.161' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.162', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.162' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.163', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.163' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.164', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.164' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');
UPDATE students SET id_santri = '26.05.165', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id_santri = '26.01.165' AND TRIM(UPPER(kelas)) LIKE 'TK%' AND TRIM(UPPER(tingkat)) IN ('SDITA','TKTA');

-- Verifikasi setelah migrasi.
SELECT 'sisa TK kode 01' AS bagian, COUNT(*) AS jumlah FROM students WHERE TRIM(UPPER(kelas)) LIKE 'TK%' AND id_santri LIKE '__.01.%';
SELECT 'TK kode 05' AS bagian, COUNT(*) AS jumlah FROM students WHERE TRIM(UPPER(kelas)) LIKE 'TK%' AND id_santri LIKE '__.05.%';
SELECT 'sebaran kode TK 05' AS bagian, substr(id_santri, 1, 5) AS prefix, COUNT(*) AS jumlah FROM students WHERE TRIM(UPPER(kelas)) LIKE 'TK%' GROUP BY prefix ORDER BY prefix;
