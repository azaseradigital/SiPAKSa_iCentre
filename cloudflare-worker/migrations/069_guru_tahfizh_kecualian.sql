-- 069: Daftar kecualian guru tahfizh.
--
-- Enam staf ber-jabatan "Guru Tahfizh" di HR (Hijrah) tetapi bukan pengampu
-- tahfizh, jadi tidak boleh ikut dinilai di /keaktifan-guru-tahfizh. HR tidak
-- boleh dikoreksi — jabatannya memang begitu di mata kepegawaian — jadi
-- pengecualian ini hidup di SiPAKSa dan dibaca loadRoster() sebelum laporan
-- maupun cron membekukan hari.
--
-- Baris lama tetap ada di authorized_staff dan tetap bisa login; hanya
-- penilaiannya yang dilepas. Hapus barisnya untuk menilai orang itu lagi.

CREATE TABLE IF NOT EXISTS guru_tahfizh_kecualian (
  staff_id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  sebab TEXT NOT NULL,
  dicatat_oleh TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO guru_tahfizh_kecualian (staff_id, nama, sebab, dicatat_oleh, created_at) VALUES
  ('-OviMmtPFBxlQxEsr4Q5',          'Lia Alfiana Azizah, S.Pd.', 'bukan guru tahfizh', 'Admin SiPAKSa', '2026-10-30T09:45:00.000Z'),
  ('fQ4j1qKyDdTo3fxtCapVcpdzBrf2',  'M Rivai',                   'bukan guru tahfizh', 'Admin SiPAKSa', '2026-10-30T09:45:00.000Z'),
  ('b7afb97f-cf18-4821-8560-3f8062935ea8', 'Nini Kuslan, S.Ag.', 'bukan guru tahfizh', 'Admin SiPAKSa', '2026-10-30T09:45:00.000Z'),
  ('6af53799-b1bf-4c0e-b96a-8a54b2bb6d0e', 'Nurlela',            'bukan guru tahfizh', 'Admin SiPAKSa', '2026-10-30T09:45:00.000Z'),
  ('9a60765a-dc64-4f10-ba3b-6cff3e9806b9', 'Nurul Intan Fathiyah','bukan guru tahfizh','Admin SiPAKSa', '2026-10-30T09:45:00.000Z'),
  ('006349e2-69d5-4301-8b7c-263a6312a936', 'Siti Aziza',         'bukan guru tahfizh', 'Admin SiPAKSa', '2026-10-30T09:45:00.000Z'),
  ('b5eec6e0-982a-43de-9379-e00616543ba3', 'Sulistiana',         'bukan guru tahfizh', 'Admin SiPAKSa', '2026-10-30T09:45:00.000Z');
-- Shofura sudah tidak ada di authorized_staff (resign) sehingga tidak perlu dikecualikan.
-- "TES satu" (id -OwY5rQ4rk2WCEr1kFce) sengaja TIDAK dimasukkan: akun uji pemilik app.
