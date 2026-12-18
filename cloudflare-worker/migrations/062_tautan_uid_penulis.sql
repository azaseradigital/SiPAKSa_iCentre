-- MIGRASI 062: tautkan uid penulis App Mootaba'ah -> staff_id SiPAKSa.
--
-- Tiap baris App menyimpan `penulis` (uid Firebase project `mootabaah`) DAN nama guru yang
-- diketik pada baris itu. Dari 24 uid yang muncul 1-14 Okt 2026, 22 di antaranya
-- selalu mengetik satu nama yang sama dan nama itu hanya menunjuk satu orang di roster, jadi
-- tautannya bisa dibuat sekarang tanpa menunggu verifikasi email.
--
-- `sumber='manual'` menandai ini KESIMPULAN koeksistensi, bukan bukti. Setelah role
-- roles/firebaseauth.admin terpasang di project `mootabaah`, petakanPenulis() menimpanya dengan
-- `sumber='admin_api'` yang berbasis email (ON CONFLICT DO UPDATE), jadi baris ini tidak
-- perlu dihapus manual.
--
-- 2 uid SENGAJA tidak ditautkan: ia mengetik nama untuk lebih dari satu orang, jadi
-- identitasnya harus datang dari email, bukan dari tebakan. Baris buatan mereka hari ini
-- tercatat sebagai entri_penulis_tak_dikenal.
--   pZHY3DBQGmObTt0EQrLRI4Ms7Kw2 = 228 baris: Naufal Hudiya(149) + Sugeng Purnomo(42) + Baginda(8) + Tamrin(7) + (tanpa nama)(7) + Ibnu Abbas(6) + Alim Aswari(5) + Harziki(4)
--   SMKawFm8GQNfSI1Fb0X6DJ397ty1 = 50 baris: Sugeng Purnomo(26) + Naufal Hudiya(24)
--
-- Kolom `nama` menyimpan teks yang benar-benar diketik + jumlahnya, supaya tautan bisa diaudit.
-- Delegasi: Kabid Tahfizh menulis "ya, lanjutkan" di chat 2026-10-15.

INSERT OR IGNORE INTO guru_penulis_uid (uid, email, staff_id, nama, sumber) VALUES
  ('gwCH1T7DKEZqxWCutWRu3y0NYHK2', NULL, 'guru_010', 'Mahmudin(134)', 'manual'),
  ('lfqF5ONKa0MvN20DdjaoAb33Me93', NULL, '-OxcHLnWBpVNi4E30IXS', 'Rendi(100)', 'manual'),
  ('joQPDqmjsChVRPGEdvQ2bdHTxHR2', NULL, '-OqiRvJ0pxDxfygWq7N8', 'Harziki(98)', 'manual'),
  ('asS7kwsryFbYUys4kQWdSR4kkAy1', NULL, 'guru_011', 'Tamrin(88)', 'manual'),
  ('NNZIwkqXxiPwO4xto3lYJiCqAgF3', NULL, '-OqsU3mu1gUq-ZXDwQba', 'Kirana Ramadhanty(79)', 'manual'),
  ('YggrpWVuwLTfvjSt3IOHDc9E8dy1', NULL, '-OxjwGfL6RujwVGm3mmp', 'Hasna(65)', 'manual'),
  ('x6J9J48FyDWsLGDQO90GPa4HQRl1', NULL, '-OwsFmnlHWwLKP-_wHSB', 'Baginda(55)', 'manual'),
  ('D6MEHyV5WEYBUzyvxOujewVHTqw1', NULL, 'guru_012', 'Dzaky Akmal(43)', 'manual'),
  ('0kfT5gNcY3QTkPdOoSt8NAYu4D03', NULL, 'guru_020', 'Sugeng Purnomo(43)', 'manual'),
  ('FC1ZKHxrtDZTbopCrp5rPkW7GjA2', NULL, '-OqsPzrmrWJwVsGp9v4H', 'Naysha(33)', 'manual'),
  ('CuSAwDW1GFYW6M9e9iSbJoWBYWH2', NULL, '-P12YFUjo4BjdypkIA1l', 'Muhammad Irfan Zailani(29)', 'manual'),
  ('0UlnaWpwVUM84m2HyRFYo1bpYGi2', NULL, '-OviMmtOV8pr1zSzWDWV', 'Desi Sandra(28)', 'manual'),
  ('qAH1BBCo0YbIvb3zbG4zW12zWGY2', NULL, '-OviMmtNF1pwP8Hm3_Lg', 'An Nur Rahmah(25) + Annur Rahmah(2)', 'manual'),
  ('ZFhInCjIyQVC3XpmeMfNaaZ51lz2', NULL, '-OzzBHjvV5Istf5sBiJw', 'Elisa Refia(27)', 'manual'),
  ('M6RK1sXSCMVeKXRIEuj9KzCwLE93', NULL, '-Ozf3CxqhImj9t_WMrSR', 'Senandung Rinai(27)', 'manual'),
  ('j2I3NYbQ9Ta7mniaYE84gIlP60x1', NULL, 'ustadzah_010', 'Desi Maulina(26)', 'manual'),
  ('b9lCZhf5vsdHSSC1AOboDYC26PP2', NULL, '-OviMmtQe8fGHz609EmK', 'Sapitri(25)', 'manual'),
  ('CDrKojStVHbxnFozvMUmruKkaxP2', NULL, '-Oyse71lB_5irF5fg6we', 'Rahayu(17)', 'manual'),
  ('S2aQ6vwDNqYYh2xaFlGF3hmVvRl1', NULL, 'guru_005', 'Riko(16)', 'manual'),
  ('RqVvORu3yZX0w5kzmi7ZUhb7L6i1', NULL, '-Ox0zQJX6P6Ku3YObOpi', 'Ibnu Abbas(15)', 'manual'),
  ('UsxDdRxhfxWqUxINypVDStFR3Yo1', NULL, 'guru_013', 'Alim Aswari(14)', 'manual'),
  ('Ujnj84NP2jYhCk6hXqz4c1WCkkH2', NULL, '3mc6AIwcQxNaUqTYCRWMJZz3RSA3', 'Bagas Adly Nugraha(12)', 'manual');
