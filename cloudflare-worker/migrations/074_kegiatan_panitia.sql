-- 074_kegiatan_panitia.sql
-- Modul Panitia Kegiatan: acara, tugas, peserta, anggota, rundown, absensi, sertifikat.
-- Berdiri sendiri: tidak memakai tabel `kegiatan` (Absen PTK) maupun RAB.
--
-- Seed: Workshop Kepengasuhan Pesantren, Ma'had At-Tauhid Bangka Belitung,
-- 13-16 Desember 2026 (kedatangan 13, workshop 14-16, kepulangan 16).
-- Rundown diambil dari "Rencana Workshop Kepengasuhan At Tauhid Bangka_rev.xlsx".
-- Nama pemateri ditulis penuh (Ustadz/Ustadzah), tidak disingkat.

PRAGMA foreign_keys = ON;

-- ── ACARA ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan_panitia (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  kategori TEXT NOT NULL DEFAULT 'Kegiatan',
  lokasi TEXT NOT NULL DEFAULT '',
  tanggal_mulai TEXT NOT NULL,
  tanggal_selesai TEXT NOT NULL,
  ketua_nama TEXT NOT NULL DEFAULT '',
  kode_sertifikat TEXT NOT NULL DEFAULT 'SERT',
  status TEXT NOT NULL DEFAULT 'persiapan'
    CHECK (status IN ('persiapan', 'berjalan', 'selesai', 'batal')),
  catatan TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ── TUGAS / CHECKLIST ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan_panitia_tugas (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  kelompok TEXT NOT NULL DEFAULT 'Umum',
  judul TEXT NOT NULL,
  pic TEXT NOT NULL DEFAULT '',
  tenggat TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'belum'
    CHECK (status IN ('belum', 'proses', 'selesai')),
  catatan TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_tugas_event
  ON kegiatan_panitia_tugas(kegiatan_id, kelompok, urutan);

-- ── PESERTA ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan_panitia_peserta (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  nama TEXT NOT NULL,
  lembaga TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT '',
  kontak TEXT NOT NULL DEFAULT '',
  status_konfirmasi TEXT NOT NULL DEFAULT 'belum'
    CHECK (status_konfirmasi IN ('belum', 'hadir', 'izin', 'tidak_hadir')),
  catatan TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_peserta_event
  ON kegiatan_panitia_peserta(kegiatan_id, urutan, nama);

-- ── ANGGOTA PANITIA (sekaligus izin edit per acara) ──────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan_panitia_anggota (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  nama TEXT NOT NULL,
  peran TEXT NOT NULL DEFAULT '',
  lembaga TEXT NOT NULL DEFAULT '',
  user_uid TEXT NOT NULL DEFAULT '',
  user_email TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_anggota_event
  ON kegiatan_panitia_anggota(kegiatan_id, urutan, nama);

-- ── RUNDOWN ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan_panitia_rundown (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  hari_ke INTEGER NOT NULL DEFAULT 0,
  tanggal TEXT NOT NULL,
  waktu_mulai TEXT NOT NULL DEFAULT '',
  waktu_selesai TEXT NOT NULL DEFAULT '',
  agenda TEXT NOT NULL,
  pic TEXT NOT NULL DEFAULT '',
  catatan TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_rundown_event
  ON kegiatan_panitia_rundown(kegiatan_id, tanggal, urutan);

-- ── ABSENSI HARIAN ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan_panitia_absensi (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  peserta_id TEXT NOT NULL,
  tanggal TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'hadir'
    CHECK (status IN ('hadir', 'izin', 'sakit', 'alfa')),
  catatan TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (kegiatan_id, peserta_id, tanggal)
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_absensi_event
  ON kegiatan_panitia_absensi(kegiatan_id, tanggal);

-- ── SERTIFIKAT ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kegiatan_panitia_sertifikat (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL,
  peserta_id TEXT NOT NULL DEFAULT '',
  nama TEXT NOT NULL,
  jenis TEXT NOT NULL DEFAULT 'peserta'
    CHECK (jenis IN ('peserta', 'panitia', 'narasumber')),
  nomor TEXT NOT NULL DEFAULT '',
  tanggal_terbit TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'terbit')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_sertifikat_event
  ON kegiatan_panitia_sertifikat(kegiatan_id, jenis, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_kegiatan_sertifikat_nomor
  ON kegiatan_panitia_sertifikat(kegiatan_id, nomor)
  WHERE nomor <> '';

-- ── SEED ACARA ───────────────────────────────────────────────────────────────

INSERT OR IGNORE INTO kegiatan_panitia
  (id, nama, kategori, lokasi, tanggal_mulai, tanggal_selesai, ketua_nama, kode_sertifikat, status, catatan)
VALUES (
  'workshop-kepengasuhan-2026',
  'Workshop Kepengasuhan Pesantren',
  'Workshop',
  'Ma''had At-Tauhid – Bangka Belitung',
  '2026-12-13',
  '2026-12-16',
  '',
  'WKP',
  'persiapan',
  'Pelaksanaan workshop 14–16 Desember 2026. Kedatangan peserta 13 Desember, kepulangan 16 Desember.'
);

-- ── SEED RUNDOWN ─────────────────────────────────────────────────────────────
-- hari_ke 0 = kedatangan (Ahad 13 Des), 1-3 = hari workshop (Senin-Rabu).

INSERT OR IGNORE INTO kegiatan_panitia_rundown
  (id, kegiatan_id, hari_ke, tanggal, waktu_mulai, waktu_selesai, agenda, pic, catatan, urutan)
VALUES
  ('wkp26-r01', 'workshop-kepengasuhan-2026', 0, '2026-12-13', 'Pagi', '', 'Perjalanan menuju bandara', '—', 'Keberangkatan menuju Bandara Adi Soemarmo, Solo.', 1),
  ('wkp26-r02', 'workshop-kepengasuhan-2026', 0, '2026-12-13', 'Menyesuaikan jadwal penerbangan', '', 'Penerbangan Solo–Pangkalpinang', '—', 'Perjalanan udara.', 2),
  ('wkp26-r03', 'workshop-kepengasuhan-2026', 0, '2026-12-13', 'Setelah tiba', '', 'Perjalanan menuju pesantren', '—', 'Penjemputan dan perjalanan dari bandara ke Ma''had At-Tauhid.', 3),
  ('wkp26-r04', 'workshop-kepengasuhan-2026', 0, '2026-12-13', 'Siang', '', 'ISOMA', '—', 'Salat dan makan siang.', 4),
  ('wkp26-r05', 'workshop-kepengasuhan-2026', 0, '2026-12-13', 'Sore', '', 'Check-in dan istirahat', '—', 'Penempatan kamar dan persiapan kegiatan.', 5),
  ('wkp26-r06', 'workshop-kepengasuhan-2026', 0, '2026-12-13', 'Malam', '', 'Persiapan workshop', '—', 'Persiapan pribadi dan perlengkapan kegiatan.', 6),

  ('wkp26-r07', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '07.30', '08.00', 'Pembukaan — Opening, Orientation & Pre-Assessment', 'Ustadz Arifin Siregar', 'Pengantar tujuan workshop • Identifikasi harapan peserta dan tantangan pengasuhan • Pemetaan kebutuhan pelatihan.', 7),
  ('wkp26-r08', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '08.00', '09.00', 'Materi 1 — Discover Your Big Why: Menemukan Makna dan Tujuan dalam Amanah Pengasuhan', 'Ustadz Arifin Siregar', 'Meluruskan niat dan memahami pengasuhan sebagai amanah pendidikan dan dakwah • Mengenali peran strategis pengasuh dalam pembentukan karakter dan kepribadian santri • Menemukan motivasi intrinsik dan menyelaraskan nilai pribadi dengan visi-misi pesantren • Membangun integritas, komitmen, dan tanggung jawab profesional • Refleksi: My Purpose, My Contribution, My Legacy.', 8),
  ('wkp26-r09', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '09.00', '09.15', 'Istirahat — Coffee Break', '—', 'Istirahat dan penyegaran.', 9),
  ('wkp26-r10', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '09.15', '10.30', 'Materi 2 — Productive Time Management: Mengelola Waktu dan Prioritas Kerja secara Efektif', 'Ustadzah Za Ummu Raihan', 'Memahami konsep produktivitas dan manajemen waktu • Mengenali aktivitas produktif dan aktivitas yang membuang waktu • Menentukan skala prioritas berdasarkan urgensi dan kepentingan • Mengelola tugas rutin, tugas mendadak, dan tanggung jawab harian pengasuh • Mengenali penyebab prokrastinasi dan teknik mengatasinya • Membangun kebiasaan kerja terencana, disiplin, dan konsisten • Praktik menyusun daily activity plan dan prioritas kerja.', 10),
  ('wkp26-r11', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '10.30', '11.45', 'Materi 3 — Professional Pesantren Management: Menata Struktur Kerja, Job Description & SOP Pengasuhan', 'Ustadz Arifin Siregar', 'Prinsip dasar manajemen dan tata kelola pengasuhan pesantren • Membangun struktur organisasi dan pembagian kewenangan • Menyusun uraian tugas (job description) yang jelas dan terukur • Membangun koordinasi pimpinan, kepala unit, pengasuh, musyrif, dan guru • Menyusun SOP kegiatan pengasuhan • Administrasi pengasuhan: pencatatan, pelaporan, dokumentasi, dan evaluasi.', 11),
  ('wkp26-r12', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '11.45', '13.00', 'ISOMA', '—', 'Istirahat, salat, dan makan siang.', 12),
  ('wkp26-r13', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '13.00', '13.30', 'Review & Reflection — Diskusi, Murajaah, dan Tanya Jawab', 'Ustadz Arifin Siregar', 'Refleksi pembelajaran sesi pagi • Berbagi pengalaman dan mengidentifikasi tantangan pengasuhan yang membutuhkan solusi.', 13),
  ('wkp26-r14', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '13.30', '15.00', 'Materi 4 — The Art of Active Listening: Membangun Kedekatan dan Kepercayaan melalui Komunikasi Empatik', 'Ustadzah Za Ummu Raihan', 'Memahami kebutuhan emosional santri untuk didengar dan diterima • Membangun hubungan yang aman dan penuh kepercayaan • Teknik active listening: mendengar, mengamati, mengklarifikasi, dan merespons • Mengenali emosi dan pesan di balik perilaku santri • Menghindari respons menghakimi, menginterogasi, dan meremehkan perasaan • Teknik bertanya terbuka dan komunikasi empatik • Pendampingan awal serta batas kewenangan pengasuh • Simulasi menjadi pendengar dan pendamping yang efektif.', 14),
  ('wkp26-r15', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '15.00', '15.30', 'Istirahat — Salat Asar dan Coffee Break', '—', 'Istirahat dan salat Asar.', 15),
  ('wkp26-r16', 'workshop-kepengasuhan-2026', 1, '2026-12-14', '15.30', '17.00', 'Materi 5 — Fitrah-Based Parenting: Membangun Pola Pengasuhan Berbasis Fitrah dan Nilai-Nilai Islam', 'Ustadz Arifin Siregar', 'Memahami konsep fitrah manusia dalam perspektif pendidikan Islam • Memahami peran pendidikan dan lingkungan dalam mengembangkan potensi santri • Pengasuhan melalui keteladanan, pembiasaan, pembimbingan, dan ketegasan • Menyeimbangkan kasih sayang, penghormatan, dan disiplin • Membangun kemandirian, tanggung jawab, adab, dan kesadaran beragama • Membedakan pendekatan otoriter, permisif, dan pengasuhan tegas sekaligus hangat • Merancang pendekatan sesuai kebutuhan perkembangan santri.', 16),

  ('wkp26-r17', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '07.30', '09.00', 'Materi 6 — Understanding Adolescents: Memahami Perkembangan Otak, Emosi, dan Perilaku Santri SMP–SMA', 'Ustadzah Za Ummu Raihan', 'Karakteristik perkembangan remaja awal dan remaja akhir • Perkembangan otak remaja: fungsi eksekutif, kontrol impuls, dan pengambilan keputusan • Perkembangan emosi, identitas diri, dan kebutuhan penerimaan sosial • Pengaruh teman sebaya terhadap perilaku santri • Kebutuhan psikologis: rasa aman, penerimaan, otonomi, kompetensi, dan keterhubungan • Faktor psikologis dan lingkungan yang memengaruhi motivasi belajar • Memahami perilaku menarik diri, melawan, agresif, dan mencari perhatian.', 17),
  ('wkp26-r18', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '09.00', '09.15', 'Istirahat — Coffee Break', '—', 'Istirahat dan penyegaran.', 18),
  ('wkp26-r19', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '09.15', '10.30', 'Materi 7 — Pesantren Case Management: Sistem Penanganan Problematika dan Pelanggaran Santri', 'Ustadz Arifin Siregar', 'Mengidentifikasi dan mengklasifikasikan persoalan berdasarkan tingkat risiko dan urgensi • Membedakan pelanggaran disiplin, kesulitan adaptasi, konflik sosial, dan indikasi masalah psikologis • Alur penanganan: identifikasi, asesmen awal, tindakan, dokumentasi, monitoring, dan evaluasi • Penanganan konflik antarsantri dan bullying • Penanganan homesickness, kehilangan motivasi, menarik diri, dan perilaku agresif • Perlindungan santri, kerahasiaan, dan pencegahan kekerasan • Koordinasi dengan pimpinan, orang tua, dan tenaga profesional • Simulasi penyelesaian kasus berdasarkan skenario pesantren.', 19),
  ('wkp26-r20', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '10.30', '11.45', 'Materi 8 — Reward & Consequences: Mengapa Semakin Dilarang, Remaja Semakin Menantang?', 'Ustadzah Za Ummu Raihan', 'Prinsip penguatan perilaku (reinforcement) dalam psikologi belajar • Perbedaan reward, punishment, konsekuensi logis, dan disiplin positif • Mengapa hukuman yang tidak tepat dapat memperkuat perilaku menentang • Kebutuhan otonomi dan reaktansi psikologis pada remaja • Penguatan positif untuk membangun perilaku yang diharapkan • Konsekuensi yang mendidik, proporsional, konsisten, dan tidak merendahkan martabat • Menyusun sistem apresiasi dan pembinaan kedisiplinan • Studi kasus pelanggaran aturan dan perilaku berulang.', 20),
  ('wkp26-r21', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '11.45', '13.00', 'ISOMA', '—', 'Istirahat, salat, dan makan siang.', 21),
  ('wkp26-r22', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '13.00', '14.00', 'Materi 9 — Kaizen & 5R: Membangun Budaya Kerja yang Disiplin, Efektif, dan Berkelanjutan', 'Ustadz Arifin Siregar', 'Mengenal filosofi Kaizen sebagai budaya perbaikan berkelanjutan • Membangun budaya kerja berorientasi mutu dan efektivitas • Implementasi 5R: Ringkas, Rapi, Resik, Rawat, dan Rajin • Membangun lingkungan kerja dan asrama yang tertib, bersih, dan terorganisasi.', 22),
  ('wkp26-r23', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '14.00', '15.00', 'Materi 10 — Effective Organizational Communication: Membangun Komunikasi dan Kolaborasi Tim Pengasuhan', 'Ustadzah Za Ummu Raihan', 'Fungsi komunikasi dalam efektivitas organisasi pesantren • Komunikasi vertikal, horizontal, dan lintas unit • Komunikasi asertif dan profesional • Mencegah miskomunikasi, prasangka, konflik, dan budaya saling menyalahkan • Memberikan instruksi, umpan balik, dan evaluasi kerja • Membangun budaya koordinasi, keterbukaan, dan saling menghargai • Komunikasi dalam menghadapi perbedaan pendapat • Simulasi rapat koordinasi dan penyelesaian konflik.', 23),
  ('wkp26-r24', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '15.00', '15.30', 'Istirahat — Salat Asar dan Coffee Break', '—', 'Istirahat dan salat Asar.', 24),
  ('wkp26-r25', 'workshop-kepengasuhan-2026', 2, '2026-12-15', '15.30', '17.00', 'Materi 11 — Excellent Service: Membangun Budaya Pelayanan Prima di Lingkungan Pesantren', 'Ustadz Arifin Siregar', 'Konsep pelayanan prima dalam pendidikan dan pengasuhan pesantren • Melayani sebagai bagian dari amanah dan profesionalitas • Standar pelayanan kepada santri, wali santri, dan sesama tenaga pendidik • Sikap ramah, responsif, empatik, komunikatif, dan bertanggung jawab • Menghadapi keluhan, kritik, dan ketidakpuasan wali santri • Menjaga profesionalitas tanpa kehilangan ketegasan dan prinsip pendidikan • Mengembangkan budaya pelayanan yang konsisten • Simulasi menghadapi keluhan dan komunikasi sulit.', 25),

  ('wkp26-r26', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '07.30', '08.30', 'Materi 12 — Managing Caregiver Well-Being: Mengelola Burnout, Stres Kerja, dan Overthinking', 'Ustadzah Za Ummu Raihan', 'Memahami stres kerja dan burnout dalam profesi pengasuhan • Mengenali tanda kelelahan fisik, emosional, dan mental • Faktor pemicu: beban kerja, konflik peran, tuntutan emosional, dan kurang dukungan organisasi • Mengenali pola overthinking dan respons emosional yang tidak produktif • Strategi regulasi emosi, manajemen stres, dan pemulihan energi • Membangun batas profesional yang sehat • Mengembangkan dukungan sosial dan budaya kerja saling menguatkan • Menyusun personal well-being plan.', 26),
  ('wkp26-r27', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '08.30', '09.30', 'Materi 13 & Penutupan — Action Plan & Commitment: Mewujudkan Transformasi Pengasuhan Pesantren', 'Ustadz Arifin Siregar & Ustadzah Za Ummu Raihan', 'Evaluasi keseluruhan pembelajaran • Identifikasi prioritas perubahan di Ma''had At-Tauhid • Penyusunan rencana tindak lanjut 30–60–90 hari • Menentukan target, penanggung jawab, indikator keberhasilan, dan monitoring • Deklarasi komitmen bersama • Post-assessment dan penutupan.', 27),
  ('wkp26-r28', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '09.30', '11.00', 'Perjalanan menuju bandara', '—', 'Persiapan kepulangan. Perjalanan menuju Bandara Depati Amir.', 28),
  ('wkp26-r29', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '11.00', '12.10', 'Persiapan keberangkatan — Check-in dan boarding', '—', 'Proses check-in, pemeriksaan keamanan, dan persiapan naik pesawat.', 29),
  ('wkp26-r30', 'workshop-kepengasuhan-2026', 3, '2026-12-16', '12.10', '16.40', 'Perjalanan pulang — Penerbangan Pangkalpinang–Solo', '—', 'Perjalanan udara kembali ke Solo.', 30);

-- ── SEED CHECKLIST PERSIAPAN ─────────────────────────────────────────────────

INSERT OR IGNORE INTO kegiatan_panitia_tugas
  (id, kegiatan_id, kelompok, judul, pic, tenggat, status, catatan, urutan)
VALUES
  ('wkp26-t01', 'workshop-kepengasuhan-2026', 'Panitia & Administrasi', 'SK kepanitiaan dan rapat perdana', '', '2026-12-08', 'belum', '', 1),
  ('wkp26-t02', 'workshop-kepengasuhan-2026', 'Panitia & Administrasi', 'Menyusun susunan acara dan pembagian tugas panitia', '', '2026-12-09', 'belum', '', 2),
  ('wkp26-t03', 'workshop-kepengasuhan-2026', 'Panitia & Administrasi', 'Menyiapkan daftar hadir dan kit peserta', '', '2026-12-12', 'belum', '', 3),
  ('wkp26-t04', 'workshop-kepengasuhan-2026', 'Kepesertaan', 'Mengirim surat undangan kepada peserta', '', '2026-12-09', 'belum', '', 4),
  ('wkp26-t05', 'workshop-kepengasuhan-2026', 'Kepesertaan', 'Merekap konfirmasi kehadiran peserta', '', '2026-12-12', 'belum', '', 5),
  ('wkp26-t06', 'workshop-kepengasuhan-2026', 'Kepesertaan', 'Menetapkan kuota dan daftar peserta final', '', '2026-12-12', 'belum', '', 6),
  ('wkp26-t07', 'workshop-kepengasuhan-2026', 'Narasumber & Materi', 'Konfirmasi kesediaan Ustadz Arifin Siregar dan Ustadzah Za Ummu Raihan', '', '2026-12-09', 'belum', '', 7),
  ('wkp26-t08', 'workshop-kepengasuhan-2026', 'Narasumber & Materi', 'Mengumpulkan outline dan slide materi 1–13', '', '2026-12-11', 'belum', '', 8),
  ('wkp26-t09', 'workshop-kepengasuhan-2026', 'Narasumber & Materi', 'Menyiapkan handout dan daftar pertanyaan sesi', '', '2026-12-12', 'belum', '', 9),
  ('wkp26-t10', 'workshop-kepengasuhan-2026', 'Transportasi & Akomodasi', 'Mengatur tiket dan jadwal penerbangan Solo–Pangkalpinang (13 dan 16 Desember)', '', '2026-12-09', 'belum', '', 10),
  ('wkp26-t11', 'workshop-kepengasuhan-2026', 'Transportasi & Akomodasi', 'Menyiapkan penjemputan bandara dan check-in kamar', '', '2026-12-12', 'belum', '', 11),
  ('wkp26-t12', 'workshop-kepengasuhan-2026', 'Transportasi & Akomodasi', 'Menyiapkan transportasi lokal selama kegiatan', '', '2026-12-12', 'belum', '', 12),
  ('wkp26-t13', 'workshop-kepengasuhan-2026', 'Sarana & Konsumsi', 'Memesan konsumsi 13–16 Desember', '', '2026-12-11', 'belum', '', 13),
  ('wkp26-t14', 'workshop-kepengasuhan-2026', 'Sarana & Konsumsi', 'Menyiapkan ruang utama, sound system, proyektor, dan laptop cadangan', '', '2026-12-12', 'belum', '', 14),
  ('wkp26-t15', 'workshop-kepengasuhan-2026', 'Sarana & Konsumsi', 'Memasang banner, papan nama, dan penunjuk arah', '', '2026-12-12', 'belum', '', 15),
  ('wkp26-t16', 'workshop-kepengasuhan-2026', 'Dokumentasi & Publikasi', 'Menugaskan dokumentasi foto/video dan notulen per sesi', '', '2026-12-13', 'belum', '', 16),
  ('wkp26-t17', 'workshop-kepengasuhan-2026', 'Dokumentasi & Publikasi', 'Menyiapkan desain dan cetak sertifikat', '', '2026-12-15', 'belum', '', 17),
  ('wkp26-t18', 'workshop-kepengasuhan-2026', 'Dokumentasi & Publikasi', 'Menyiapkan form evaluasi dan post-assessment', '', '2026-12-15', 'belum', '', 18),
  ('wkp26-t19', 'workshop-kepengasuhan-2026', 'Pasca-acara', 'Menyusun rencana tindak lanjut 30–60–90 hari', '', '2026-12-20', 'belum', '', 19),
  ('wkp26-t20', 'workshop-kepengasuhan-2026', 'Pasca-acara', 'Menyusun laporan pertanggungjawaban dan rekap keuangan', '', '2026-12-22', 'belum', '', 20),
  ('wkp26-t21', 'workshop-kepengasuhan-2026', 'Pasca-acara', 'Publikasi berita kegiatan', '', '2026-12-20', 'belum', '', 21);
