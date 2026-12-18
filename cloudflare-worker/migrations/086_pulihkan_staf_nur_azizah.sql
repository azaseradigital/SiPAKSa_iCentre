-- 086: Pulihkan baris authorized_staff Nur Azizah (Guru Tahfizh SDITA) yang
-- terhapus oleh sinkron Pegawai & Staf Hijrah 2026-12-14 23:14 WIB.
--
-- Latar belakang: pencocok nama lama menganggap "Nur Azizah" sama dengan
-- "Lia Alfiana Azizah, S.Pd." (kata bersama "azizah"), memilih baris Lia
-- sebagai primer (punya email asli), lalu menghapus baris Nur Azizah
-- (staff_1797208663939_cg33jf) sebagai duplikat. Pencocok di Worker sudah
-- diperketat (lib/cocok-staf.ts), sedangkan data yang sudah terlanjur
-- tertaut ke id Lia dipulihkan di sini.
--
-- Yang dipulihkan:
--   1. Baris authorized_staff Nur Azizah.
--   2. Tautan yang jelas milik Nur Azizah (tercatat_di/uid/email Nur) dari
--      staff_id '-OviMmtPFBxlQxEsr4Q5' (Lia) ke id Nur Azizah.
-- Idempoten: INSERT OR IGNORE dan WHERE pada nilai lama.

INSERT OR IGNORE INTO authorized_staff (
  id, name, email, role, position, institution, duty_location, gender,
  phone_number, niy, auth_uid, source, status, created_at, updated_at
) VALUES (
  'staff_1797208663939_cg33jf',
  'Nur Azizah',
  'azizaan@gmail.com',
  'guru_tahfidz',
  'Guru Tahfizh',
  'SDITA',
  'SDITA',
  NULL,
  NULL,
  NULL,
  NULL,
  'api_create',
  'aktif',
  '2026-12-14T00:37:43.939Z',
  '2026-12-14T00:37:43.939Z'
);

-- 3 halaqah SDITA yang tercatat atas nama Nur Azizah
UPDATE OR IGNORE guru_halaqah
SET staff_id = 'staff_1797208663939_cg33jf'
WHERE staff_id = '-OviMmtPFBxlQxEsr4Q5' AND tercatat_di = 'Nur Azizah';
DELETE FROM guru_halaqah
WHERE staff_id = '-OviMmtPFBxlQxEsr4Q5' AND tercatat_di = 'Nur Azizah';

-- Penulis Mootaba'ah: uid KumMvaWjqgWOAFGa0xYXtcX5ZHR2 (azizaaan6@gmail.com)
UPDATE guru_penulis_uid
SET staff_id = 'staff_1797208663939_cg33jf',
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE uid = 'KumMvaWjqgWOAFGa0xYXtcX5ZHR2'
  AND staff_id = '-OviMmtPFBxlQxEsr4Q5';

-- 6 log akses oleh akun login Nur Azizah
UPDATE akses_oleh_pengguna
SET staff_id = 'staff_1797208663939_cg33jf'
WHERE staff_id = '-OviMmtPFBxlQxEsr4Q5'
  AND uid = 'POa4S7la8fOVWfkd49lds4AKLI73'
  AND email = 'azizaaan6@gmail.com';

-- 51 baris keaktifan harian; halaqah_group_ids-nya persis 3 halaqah Nur Azizah
UPDATE OR IGNORE guru_tahfizh_harian
SET staff_id = 'staff_1797208663939_cg33jf'
WHERE staff_id = '-OviMmtPFBxlQxEsr4Q5' AND lembaga = 'SDITA';
DELETE FROM guru_tahfizh_harian
WHERE staff_id = '-OviMmtPFBxlQxEsr4Q5' AND lembaga = 'SDITA';
