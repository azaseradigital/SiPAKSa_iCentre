-- 056_spmb_hafalan_urutan.sql
-- Paket hafalan selama ini diurutkan oleh nama paket (`ORDER BY paket_name`),
-- sehingga "Paket Cadangan" mendahului "Paket Utama" dan urutan tidak bisa
-- diatur dari modal Konfigurasi Soal Tes. Kolom ini membuat urutan jadi data.
--
-- Batas baris setor hafalan yang dipakai rumus nilai akhir diambil dari paket
-- PERTAMA lembaga ini (lihat maxBarisHafalan di src/services/spmbTestConfigService.ts),
-- jadi urutan bukan sekadar tampilan.

ALTER TABLE spmb_hafalan_questions ADD COLUMN urutan INTEGER;

-- Diisi mengikuti urutan yang sudah tampil di layar (nama paket, lalu id) supaya
-- migrasi tidak mengubah apa pun yang dilihat penguji.
UPDATE spmb_hafalan_questions
SET urutan = (
  SELECT COUNT(*)
  FROM spmb_hafalan_questions AS h
  WHERE h.lembaga = spmb_hafalan_questions.lembaga
    AND (h.paket_name < spmb_hafalan_questions.paket_name
         OR (h.paket_name = spmb_hafalan_questions.paket_name AND h.id <= spmb_hafalan_questions.id))
)
WHERE urutan IS NULL;
