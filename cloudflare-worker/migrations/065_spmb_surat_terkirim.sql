-- 065_spmb_surat_terkirim.sql
-- Penanda bahwa Surat Keterangan sudah DISERAHKAN ke orang tua/wali calon santri.
--
-- Sengaja kolom BARU, bukan menumpang `wa_sent_kelulusan_at` (migrasi 055):
-- ortu bisa sudah dikabari lulus lewat WA tapi belum menerima PDF bertanda
-- tangan, dan sebaliknya. Tombol "Surat" (unduh) & "Arsip" (kirim ke Yayasan)
-- juga tidak mencatat apa pun di sini — keduanya membuktikan surat *dibuat*,
-- bukan *diserahkan*.

ALTER TABLE spmb_students ADD COLUMN surat_sent_at TEXT;
