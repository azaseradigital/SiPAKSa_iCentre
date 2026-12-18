-- Update rundown Workshop Pendidikan dan Pengasuhan Ma'had At-Tauhid
-- Pangkalpinang, Bangka Belitung, 14–16 Desember 2026.
-- Sumber: "UPDATE Rundown Workshop At Tauhid Pangkalpinang Bangka.pdf".
--
-- Baris kedatangan 13 Desember (hari_ke 0) dipertahankan; sesi workshop
-- 14–16 Desember diganti seluruhnya agar tidak ada sisa jadwal lama.
-- Kolom "Peserta" pada PDF disimpan di catatan; "optional jika waktu
-- memungkinkan" pada sesi terakhir juga dicatat di catatan.

-- Hanya baris hasil seed/update ini (prefix wkp26-) yang diganti. Baris yang
-- dibuat manual lewat UI (mis. "Penyerahan Sertifikat") dibiarkan.
DELETE FROM kegiatan_panitia_rundown
WHERE kegiatan_id = 'workshop-kepengasuhan-2026'
  AND tanggal >= '2026-12-14'
  AND (id LIKE 'wkp26-r%' OR id LIKE 'wkp26-u%');

INSERT OR REPLACE INTO kegiatan_panitia_rundown
  (id, kegiatan_id, hari_ke, tanggal, waktu_mulai, waktu_selesai, agenda, pic, catatan, urutan)
VALUES
  -- Senin, 14 Desember 2026
  ('wkp26-u01', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '08.00', '08.15', 'Opening — Sambutan Mudir At Tauhid', 'Panitia', 'Peserta: Seluruh guru dan murid', 1),
  ('wkp26-u02', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '08.15', '09.15', 'Discover Your Big Why: Menemukan Makna dan Tujuan dalam Amanah Mengasuh Santri', 'Ust. Arifin Siregar', 'Peserta: Seluruh guru dan murid', 2),
  ('wkp26-u03', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '09.15', '09.30', 'Istirahat', 'Panitia', 'Peserta: Seluruh guru dan murid', 3),
  ('wkp26-u04', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '09.30', '11.00', 'Productive Time Management: Mengelola Waktu dan Prioritas Kerja secara Efektif', 'Za Ummu Raihan', 'Peserta: Seluruh guru dan murid', 4),
  ('wkp26-u05', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '11.00', '13.00', 'ISHOMA', 'Panitia', 'Peserta: Seluruh guru dan murid', 5),
  ('wkp26-u06', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '13.00', '14.30', 'Menejemen Profesional Pesantren: Menata Struktur Kerja, Job Description & SOP Pengasuhan', 'Ust. Arifin Siregar', 'Peserta: Seluruh guru dan murid', 6),
  ('wkp26-u07', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '14.30', '15.00', 'Effective Organizational Communication: Membangun Komunikasi dan Kolaborasi Tim', 'Za Ummu Raihan', 'Peserta: Seluruh guru dan murid', 7),
  ('wkp26-u08', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '15.00', '15.30', 'Istirahat', 'Panitia', 'Peserta: Seluruh guru dan murid', 8),
  ('wkp26-u09', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '15.30', '16.30', 'Effective Organizational Communication: Membangun Komunikasi dan Kolaborasi Tim', 'Za Ummu Raihan', 'Peserta: Seluruh guru dan murid', 9),

  -- Selasa, 15 Desember 2026
  ('wkp26-u10', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '08.00', '08.15', 'Opening — Review', 'Panitia', 'Peserta: Seluruh guru tanpa murid', 1),
  ('wkp26-u11', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '08.15', '09.15', 'Pengasuhan Berbasis Fitrah: Membangun Pola Pengasuhan Berbasis Fitrah dan Nilai-Nilai Islam', 'Ust. Arifin Siregar', 'Peserta: Seluruh guru tanpa murid', 2),
  ('wkp26-u12', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '09.15', '09.30', 'Istirahat', 'Panitia', 'Peserta: Seluruh guru tanpa murid', 3),
  ('wkp26-u13', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '09.30', '11.00', 'Understanding Adolescents: Memahami Perkembangan dan Perilaku Santri', 'Za Ummu Raihan', 'Peserta: Seluruh guru tanpa murid', 4),
  ('wkp26-u14', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '11.00', '13.00', 'ISHOMA', 'Panitia', 'Peserta: Seluruh guru tanpa murid', 5),
  ('wkp26-u15', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '13.00', '14.30', 'Memahami Perilaku Keliru & Teknik Modifikasi Perilaku dalam psikologi', 'Za Ummu Raihan', 'Peserta: Seluruh guru tanpa murid', 6),
  ('wkp26-u16', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '14.30', '15.00', 'Pesantren Case Management: Sistem Menejemen Penanganan Problematika dan Pelanggaran Santri', 'Ust. Arifin Siregar', 'Peserta: Seluruh guru tanpa murid', 7),
  ('wkp26-u17', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '15.00', '15.30', 'Istirahat', 'Panitia', 'Peserta: Seluruh guru tanpa murid', 8),
  ('wkp26-u18', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '15.30', '16.30', 'Pesantren Case Management: Sistem Menejemen Penanganan Problematika dan Pelanggaran Santri', 'Ust. Arifin Siregar', 'Peserta: Seluruh guru tanpa murid', 9),

  -- Rabu, 16 Desember 2026
  ('wkp26-u19', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '08.00', '08.15', 'Opening — Review', 'Panitia', 'Peserta: Seluruh guru tanpa murid', 1),
  ('wkp26-u20', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '08.15', '09.15', 'Excellent Service: Membangun Budaya Pelayanan Prima di Lingkungan Pesantren', 'Ust. Arifin Siregar', 'Peserta: Seluruh guru tanpa murid', 2),
  ('wkp26-u21', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '09.15', '09.30', 'Istirahat', 'Panitia', 'Peserta: Seluruh guru tanpa murid', 3),
  ('wkp26-u22', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '09.30', '11.00', 'Emotional Management for Educators: Mengenali dan Mengelola Emosi dalam Menjalankan Peran sebagai Pendidik dan Pengasuh', 'Za Ummu Raihan', 'Peserta: Seluruh guru tanpa murid', 4),
  ('wkp26-u23', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '11.00', '13.00', 'ISHOMA', 'Panitia', 'Peserta: Seluruh guru tanpa murid', 5),
  ('wkp26-u24', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '13.00', '14.30', 'Kaizen & 5R: Membangun Budaya Kerja yang Disiplin, Efektif, dan Berkelanjutan', 'Ust. Arifin Siregar', 'Peserta: Seluruh guru tanpa murid • Optional jika waktu memungkinkan', 7);
