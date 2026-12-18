-- MIGRASI 061: alias nama guru tahfizh — menjembatani teks di App Mootaba'ah
-- dengan nama roster SiPAKSa.
--
-- Kenapa perlu: agregasi keaktifan membaca TEKS `guruHalaqoh` dari tiap baris
-- App. Tujuh guru menulis nama pendek/bergelar sehingga normNama() tidak pernah
-- ketemu dengan roster, dan kerja mereka tercatat sebagai 0 hari.
-- Angka di kolom kanan adalah baris entri 1-14 Oktober 2026 yang sebelumnya
-- tidak teratribusi (dibuktikan dengan probe API, bukan perkiraan).
--
-- disahkan_oleh = catatan delegasi: Kabid Tahfizh menulis "ya, lanjutkan" di
-- chat 2026-10-15 atas rencana seed 7 alias ini.
--
-- alias_norm = bentuk normNama() dari teks App, karena resolveStaff() mencari
-- alias lebih dulu sebelum mencocokkan nama roster.

INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber, disahkan_oleh) VALUES
  ('naufal hudiya',     'guru_015',               'Muhammad Naufal Hudiya (MTA, 173 baris)',   'manual_admin', 'delegasi-kabid-2026-10-15'),
  ('harziki',           '-OqiRvJ0pxDxfygWq7N8',   'Harziki, A.Md.T. (MTA, 102 baris)',          'manual_admin', 'delegasi-kabid-2026-10-15'),
  ('hasna',             '-OxjwGfL6RujwVGm3mmp',   'Hasna Luthfiyyah (SMPITA, 65 baris)',        'manual_admin', 'delegasi-kabid-2026-10-15'),
  ('naysha',            '-OqsPzrmrWJwVsGp9v4H',   'Naysha Izthil Qawa (SMPITA, 33 baris)',      'manual_admin', 'delegasi-kabid-2026-10-15'),
  ('senandung rinai',   '-Ozf3CxqhImj9t_WMrSR',   'Senandung Rinai Fatihah (SDITA, 27 baris)',  'manual_admin', 'delegasi-kabid-2026-10-15'),
  ('an nur rahmah',     '-OviMmtNF1pwP8Hm3_Lg',   'Annur Rahmah (SDITA, 25 baris)',             'manual_admin', 'delegasi-kabid-2026-10-15'),
  ('ibnu abbas',        '-Ox0zQJX6P6Ku3YObOpi',   'Ahmad Ibnu Abbas (SMAITA, 21 baris)',        'manual_admin', 'delegasi-kabid-2026-10-15');
