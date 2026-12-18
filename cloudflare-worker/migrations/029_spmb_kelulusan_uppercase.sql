-- 029: Perbaiki casing status seleksi SPMB
--
-- Sinkronisasi Hijrah menulis status_kelulusan mentah dari API Hijrah ('lulus', 'tidak_lulus')
-- ke spmb_students.kelulusan, sedangkan UI membandingkannya secara ketat dengan 'LULUS'.
-- Akibatnya badge hasil tes hilang setiap habis sinkron walau datanya tetap ada.
--
-- Idempoten: hanya menyentuh baris yang belum bernilai kanonik, isi nilainya tidak diubah.

UPDATE spmb_students
   SET kelulusan = CASE
         WHEN UPPER(TRIM(kelulusan)) IN ('TIDAK_LULUS', 'TIDAK LULUS', 'GAGAL') THEN 'TIDAK LULUS'
         WHEN UPPER(TRIM(kelulusan)) = 'LULUS'    THEN 'LULUS'
         WHEN UPPER(TRIM(kelulusan)) = 'CADANGAN' THEN 'CADANGAN'
         ELSE UPPER(TRIM(kelulusan))
       END
 WHERE kelulusan IS NOT NULL
   AND kelulusan NOT IN ('LULUS', 'CADANGAN', 'TIDAK LULUS');

UPDATE spmb_students
   SET status = UPPER(TRIM(status))
 WHERE status IS NOT NULL
   AND status NOT IN ('BELUM DIUJI', 'SUDAH DIUJI');
