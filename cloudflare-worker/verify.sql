SELECT tbl, n FROM (
SELECT 'ppak_peserta' tbl, COUNT(*) n FROM ppak_peserta
UNION ALL SELECT 'ppak_placement', COUNT(*) FROM ppak_placement
UNION ALL SELECT 'ppak_kehadiran', COUNT(*) FROM ppak_kehadiran
UNION ALL SELECT 'ppak_absensi_logs', COUNT(*) FROM ppak_absensi_logs
UNION ALL SELECT 'ppak_halaqah_groups', COUNT(*) FROM ppak_halaqah_groups
UNION ALL SELECT 'ppak_nilai', COUNT(*) FROM ppak_nilai
UNION ALL SELECT 'ppak_settings', COUNT(*) FROM ppak_settings
UNION ALL SELECT 'jadwal_mapel', COUNT(*) FROM jadwal_mapel
UNION ALL SELECT 'jadwal_guru', COUNT(*) FROM jadwal_guru
UNION ALL SELECT 'jadwal_kelas', COUNT(*) FROM jadwal_kelas
UNION ALL SELECT 'jadwal_alokasi', COUNT(*) FROM jadwal_alokasi
UNION ALL SELECT 'subjects', COUNT(*) FROM subjects
UNION ALL SELECT 'rab_budgets', COUNT(*) FROM rab_budgets
UNION ALL SELECT 'internal_memos', COUNT(*) FROM internal_memos
UNION ALL SELECT 'notifications', COUNT(*) FROM notifications
UNION ALL SELECT 'kegiatan', COUNT(*) FROM kegiatan
UNION ALL SELECT 'card_templates', COUNT(*) FROM card_templates
)
