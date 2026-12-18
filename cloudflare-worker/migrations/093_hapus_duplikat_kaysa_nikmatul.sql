-- 093_hapus_duplikat_kaysa_nikmatul.sql
-- Membersihkan baris duplikat santri Kaysa Faihalyan Putri (22.01.119) dan
-- Nikmatul Mumtaza Alfajri (22.01.126). ID Hijrah yang dipakai:
--   Kaysa    -> nis_3157873748 / 22.01.118 "Kaysa Faiha Lyan Putri"
--   Nikmatul -> nis_3167207964 / 22.01.125 "Nikmatul Mumtaza Al Fajri"
-- Preflight live 2026-12-17: referensi hanya ada di sesi_ujian, raport_data,
-- classroom_members, absensi_santri, dan students. Idempoten.

-- 1. Riwayat ujian nyata dipindahkan ke ID utama (tidak bentrok, PK berbeda).
UPDATE sesi_ujian
SET santri_id = 'nis_3157873748',
    santri_name = 'Kaysa Faiha Lyan Putri',
    audit_log_json = REPLACE(REPLACE(audit_log_json,
      '-OrDnGZmyR6mLrKYj5O_', 'nis_3157873748'),
      'Kaysa Faihalyan Putri', 'Kaysa Faiha Lyan Putri')
WHERE santri_id = '-OrDnGZmyR6mLrKYj5O_';

UPDATE sesi_ujian
SET santri_id = 'nis_3167207964',
    santri_name = 'Nikmatul Mumtaza Al Fajri',
    audit_log_json = REPLACE(REPLACE(audit_log_json,
      '-OrDnGZmyR6mLrKYj5Oa', 'nis_3167207964'),
      'Nikmatul Mumtaza Alfajri', 'Nikmatul Mumtaza Al Fajri')
WHERE santri_id = '-OrDnGZmyR6mLrKYj5Oa';

-- 2. Raport duplikat: ID utama sudah punya dokumen ujian/TA yang sama.
DELETE FROM raport_data
WHERE student_id IN ('-OrDnGZmyR6mLrKYj5O_', '-OrDnGZmyR6mLrKYj5Oa');

-- 3. Keanggotaan kelas & absensi duplikat: ID utama sudah tercatat.
DELETE FROM classroom_members
WHERE student_id IN ('-OrDnGZmyR6mLrKYj5O_', '-OrDnGZmyR6mLrKYj5Oa');

DELETE FROM absensi_santri
WHERE student_id IN ('-OrDnGZmyR6mLrKYj5O_', '-OrDnGZmyR6mLrKYj5Oa');

-- 4. Baris santri duplikat.
DELETE FROM students
WHERE id IN ('-OrDnGZmyR6mLrKYj5O_', '-OrDnGZmyR6mLrKYj5Oa');
