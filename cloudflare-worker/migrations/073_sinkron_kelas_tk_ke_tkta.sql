-- 073: Sinkronisasi kelas TK ke lembaga TKTA.
--
-- Unit TK dulu ikut tercatat sebagai SDITA (warisan impor Hijrah), padahal
-- sekarang TK berdiri sendiri sebagai lembaga TKTA. Migrasi ini memindahkan
-- semua santri yang kelasnya TK (TK A1, TK A2, TK B1, TK B2) dari tingkat
-- SDITA ke TKTA, lalu menyelaraskan lembaga rombelnya.
--
-- Idempoten: baris yang sudah TKTA tidak disentuh, sehingga aman dijalankan
-- ulang. Riwayat absensi tidak diubah — baris lama tetap mencatat lembaga saat
-- kejadian itu terjadi.

UPDATE students
SET tingkat   = 'TKTA',
    updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE TRIM(UPPER(tingkat)) = 'SDITA'
  AND TRIM(UPPER(kelas)) LIKE 'TK%';

UPDATE classrooms
SET institution_id = 'TKTA'
WHERE TRIM(UPPER(institution_id)) = 'SDITA'
  AND TRIM(UPPER(name)) LIKE 'TK%';

-- Verifikasi setelah migrasi.
SELECT 'students TKTA per kelas' AS bagian, kelas, COUNT(*) AS jumlah
FROM students
WHERE TRIM(UPPER(tingkat)) = 'TKTA'
GROUP BY kelas
ORDER BY kelas;

SELECT 'sisa kelas TK di SDITA' AS bagian, kelas, COUNT(*) AS jumlah
FROM students
WHERE TRIM(UPPER(tingkat)) = 'SDITA'
  AND TRIM(UPPER(kelas)) LIKE 'TK%'
GROUP BY kelas;
