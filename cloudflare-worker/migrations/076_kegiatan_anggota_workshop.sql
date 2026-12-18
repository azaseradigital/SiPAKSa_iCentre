-- Anggota panitia Workshop Kepengasuhan 2026 — struktur dari ketua pelaksana
-- (gambar Struktur Kepanitiaan revisi, 2026-12-08). Tanpa email/UID, jadi tidak
-- otomatis memberi hak ubah acara; tautkan akun lewat tab Panitia bila perlu.
-- Idempoten: aman dijalankan ulang.

INSERT OR IGNORE INTO kegiatan_panitia_anggota
  (id, kegiatan_id, nama, peran, lembaga, user_uid, user_email, urutan, created_at)
VALUES
  ('wkp26-a01', 'workshop-kepengasuhan-2026', 'Ustadz Ali Agustian, LC', 'Penanggung Jawab', '', '', '', 1, datetime('now')),
  ('wkp26-a02', 'workshop-kepengasuhan-2026', 'Ustadz Faturrahman', 'Penanggung Jawab', '', '', '', 2, datetime('now')),
  ('wkp26-a03', 'workshop-kepengasuhan-2026', 'Azali Abdul Ghani', 'Ketua', '', '', '', 3, datetime('now')),
  ('wkp26-a04', 'workshop-kepengasuhan-2026', 'Medi', 'Wakil Ketua', '', '', '', 4, datetime('now')),
  ('wkp26-a05', 'workshop-kepengasuhan-2026', 'Delly', 'Wakil Ketua', '', '', '', 5, datetime('now')),
  ('wkp26-a06', 'workshop-kepengasuhan-2026', 'Bagus', 'Bendahara', '', '', '', 6, datetime('now')),
  ('wkp26-a07', 'workshop-kepengasuhan-2026', 'Yasser', 'Koordinator Sie Konsumsi', '', '', '', 7, datetime('now')),
  ('wkp26-a08', 'workshop-kepengasuhan-2026', 'Beni', 'Sie Konsumsi', '', '', '', 8, datetime('now')),
  ('wkp26-a09', 'workshop-kepengasuhan-2026', 'Yoyok', 'Sie Konsumsi', '', '', '', 9, datetime('now')),
  ('wkp26-a10', 'workshop-kepengasuhan-2026', 'Tim Dapur', 'Sie Konsumsi', '', '', '', 10, datetime('now')),
  ('wkp26-a11', 'workshop-kepengasuhan-2026', 'Galih', 'Sie Konsumsi', '', '', '', 11, datetime('now')),
  ('wkp26-a12', 'workshop-kepengasuhan-2026', 'Ine', 'Sie Konsumsi', '', '', '', 12, datetime('now')),
  ('wkp26-a13', 'workshop-kepengasuhan-2026', 'Tim CS', 'Sie Kebersihan', '', '', '', 13, datetime('now')),
  ('wkp26-a14', 'workshop-kepengasuhan-2026', 'Ustadz Surya', 'Koordinator Sie Hidmat Ustadz', '', '', '', 14, datetime('now')),
  ('wkp26-a15', 'workshop-kepengasuhan-2026', 'Sumaryanto', 'Sie Hidmat Ustadz', '', '', '', 15, datetime('now')),
  ('wkp26-a16', 'workshop-kepengasuhan-2026', 'Dzakial Akmal', 'Sie Hidmat Ustadz', '', '', '', 16, datetime('now')),
  ('wkp26-a17', 'workshop-kepengasuhan-2026', 'Dessy Maulina', 'Sie Hidmat Ustadz', '', '', '', 17, datetime('now')),
  ('wkp26-a18', 'workshop-kepengasuhan-2026', 'Safitri', 'Sie Hidmat Ustadz', '', '', '', 18, datetime('now')),
  ('wkp26-a19', 'workshop-kepengasuhan-2026', 'Mahmudin', 'Koordinator Sie Perlengkapan', '', '', '', 19, datetime('now')),
  ('wkp26-a20', 'workshop-kepengasuhan-2026', 'Yunus', 'Sie Perlengkapan', '', '', '', 20, datetime('now')),
  ('wkp26-a21', 'workshop-kepengasuhan-2026', 'Mardiansyah', 'Sie Perlengkapan', '', '', '', 21, datetime('now')),
  ('wkp26-a22', 'workshop-kepengasuhan-2026', 'TU semua lembaga', 'Sie Perlengkapan', '', '', '', 22, datetime('now')),
  ('wkp26-a23', 'workshop-kepengasuhan-2026', 'Harizki', 'Koordinator Sie Acara', '', '', '', 23, datetime('now')),
  ('wkp26-a24', 'workshop-kepengasuhan-2026', 'Adi Saputra', 'Sie Acara', '', '', '', 24, datetime('now')),
  ('wkp26-a25', 'workshop-kepengasuhan-2026', 'Sugeng', 'Sie Transportasi', '', '', '', 25, datetime('now')),
  ('wkp26-a26', 'workshop-kepengasuhan-2026', 'Rizki Kurniawan', 'Sie Dokumentasi (Lokasi Ikhwan)', '', '', '', 26, datetime('now')),
  ('wkp26-a27', 'workshop-kepengasuhan-2026', 'Praninda', 'Sie Dokumentasi (Lokasi Akhwat)', '', '', '', 27, datetime('now'));
