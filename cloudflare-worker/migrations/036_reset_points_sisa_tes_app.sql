-- 036_reset_points_sisa_tes_app.sql
-- Santri uji coba "Tes App" (id 04567745678910111) masih menyimpan points = 2,
-- padahal riwayat pelanggarannya tidak menyisakan poin aktif: satu-satunya baris
-- (pel_1791712849997_braoet, points_added = 1) berstatus is_deleted = 1, dan 2 poin
-- itu ditulis oleh bundel pra-deploy yang menaikkan poin secara absolut dari klien
-- (lihat memo pelanggaran-dua-pipa-firestore-d1 / absensi-satu-pipa-d1).
-- Target = agregat baris aktif (0), BUKAN pengurangan buta, dan hanya berlaku bila
-- points masih persis 2 sehingga skrip ini aman dijalankan ulang.

UPDATE students SET points = 0
WHERE id = '04567745678910111' AND points = 2;

INSERT OR REPLACE INTO legacy_points_repairs
  (fs_doc_id, student_id, nama_santri, fs_points, d1_points_before, d1_agregat, gap, applied_at)
VALUES
  ('manual-2026-10-11-reset-tes-app', '04567745678910111', 'Tes App', 0, 2, 0, -2, datetime('now'));
