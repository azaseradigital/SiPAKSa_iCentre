-- 091_perbaikan_poin_santri.sql
-- 2026-12-16: pulihkan students.points yang ter-nol-kan oleh /api/students/bulk-upsert
-- (payload Generate ID Santri tanpa points + Worker menulis s.points ?? 0).
--
-- Sumber kebenaran saldo poin = agregat pelanggaran aktif (is_deleted = 0,
-- is_draft = 0; reward/remisi bernilai negatif ikut dijumlah) dikurangi setoran
-- Arabiyyah berstatus diterima, lalu di-floor 0.
-- Per 2026-12-16 tabel arabiyyah_setoran berisi 0 baris di production, jadi
-- komponen pengurangnya belum berpengaruh.
--
-- Aman dijalankan ulang: hanya baris yang saldonya berbeda dari target yang
-- disentuh, dan snapshot nilai sebelum perbaikan dicatat di legacy_points_repairs.

INSERT OR REPLACE INTO legacy_points_repairs
  (fs_doc_id, student_id, nama_santri, fs_points, d1_points_before, d1_agregat, gap, applied_at)
SELECT
  'repair-2026-12-16-' || s.id,
  s.id,
  s.nama,
  s.points,
  s.points,
  MAX(0, COALESCE(agg.total, 0) - COALESCE(ded.total, 0)),
  MAX(0, COALESCE(agg.total, 0) - COALESCE(ded.total, 0)) - s.points,
  datetime('now')
FROM students s
LEFT JOIN (
  SELECT student_id, SUM(points_added) AS total
    FROM pelanggaran
   WHERE is_deleted = 0 AND is_draft = 0
   GROUP BY student_id
) agg ON agg.student_id = s.id
LEFT JOIN (
  SELECT santri_id, SUM(points) AS total
    FROM arabiyyah_setoran
   WHERE status = 'terima'
   GROUP BY santri_id
) ded ON ded.santri_id = s.id
WHERE s.points != MAX(0, COALESCE(agg.total, 0) - COALESCE(ded.total, 0));

UPDATE students
SET points = MAX(0, COALESCE((
      SELECT SUM(p.points_added)
        FROM pelanggaran p
       WHERE p.student_id = students.id AND p.is_deleted = 0 AND p.is_draft = 0
    ), 0) - COALESCE((
      SELECT SUM(a.points)
        FROM arabiyyah_setoran a
       WHERE a.santri_id = students.id AND a.status = 'terima'
    ), 0))
WHERE points != MAX(0, COALESCE((
      SELECT SUM(p.points_added)
        FROM pelanggaran p
       WHERE p.student_id = students.id AND p.is_deleted = 0 AND p.is_draft = 0
    ), 0) - COALESCE((
      SELECT SUM(a.points)
        FROM arabiyyah_setoran a
       WHERE a.santri_id = students.id AND a.status = 'terima'
    ), 0));
