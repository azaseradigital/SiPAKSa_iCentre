-- 087: Pulihkan kembali baris authorized_staff Nur Azizah (Guru Tahfizh SDITA)
-- dan rapikan baris Lia Alfiana Azizah, S.Pd. setelah sinkron Hijrah.
--
-- Latar belakang: baris lama Lia (-OviMmtPFBxlQxEsr4Q5) menyimpan NIY milik
-- Nur (200303170720252242), sedangkan NIP Lia yang benar dari Hijrah adalah
-- 199908210320222102. Pencocok lama memakai NIY untuk mengklaim baris dan/atau
-- menghapus baris Nur (staff_1797208663939_cg33jf), sementara riwayat kerja Nur
-- (3 halaqah, 51 keaktifan harian, 1 penulis, 6 log akses) masih menunjuk id
-- Nur. Sinkron Hijrah juga membuat baris duplikat Lia beremail dummy
-- (72dfb44f-e7a0-4030-98f2-e0bed36a23bf).
--
-- Idempoten: upsert berdasarkan id dan UPDATE ber-WHERE nilai lama.

-- 1. Baris resmi Nur Azizah. Email & auth_uid mengikuti akun login Nur
--    (users.uid POa4S7la8fOVWfkd49lds4AKLI73). source 'api_create' sengaja
--    dipakai agar tidak dinonaktifkan otomatis oleh sync yang menonaktifkan
--    baris ber-source 'hijrah_api' yang id-nya bukan id Hijrah.
INSERT INTO authorized_staff (
  id, name, email, role, position, institution, duty_location, gender,
  phone_number, niy, auth_uid, source, status, created_at, updated_at
) VALUES (
  'staff_1797208663939_cg33jf',
  'Nur Azizah',
  'azizaaan6@gmail.com',
  'guru_tahfidz',
  'Guru Tahfizh',
  'SDITA',
  'SDITA',
  NULL,
  '082110074232',
  '200303170720252242',
  'POa4S7la8fOVWfkd49lds4AKLI73',
  'api_create',
  'aktif',
  '2026-12-14T00:37:43.939Z',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  email = excluded.email,
  role = excluded.role,
  position = excluded.position,
  institution = excluded.institution,
  duty_location = excluded.duty_location,
  phone_number = COALESCE(authorized_staff.phone_number, excluded.phone_number),
  niy = excluded.niy,
  auth_uid = COALESCE(authorized_staff.auth_uid, excluded.auth_uid),
  source = 'api_create',
  status = 'aktif',
  updated_at = excluded.updated_at;

-- 2. Baris lama Lia: kembalikan NIP/NIY milik Lia dan jabatan dari Hijrah.
--    Email asli (liaalfiana563@gmail.com) & auth_uid akun Lia dipertahankan.
UPDATE authorized_staff
SET name = 'Lia Alfiana Azizah, S.Pd.',
    niy = '199908210320222102',
    role = 'wali_kelas',
    position = 'Wali Kelas',
    institution = 'SDITA',
    duty_location = 'SDITA',
    status = 'aktif',
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = '-OviMmtPFBxlQxEsr4Q5'
  AND (niy IS NULL OR niy = '' OR niy = '200303170720252242');

-- 3. Hapus duplikat Lia hasil sinkron Hijrah (email dummy, tanpa auth_uid).
--    Pindahkan dulu riwayat kerja bila ada supaya tidak ada baris yatim.
UPDATE OR IGNORE guru_halaqah SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM guru_halaqah WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
UPDATE OR IGNORE guru_tahfizh_harian SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM guru_tahfizh_harian WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
UPDATE OR IGNORE guru_penulis_uid SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM guru_penulis_uid WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
UPDATE OR IGNORE guru_nama_alias SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM guru_nama_alias WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
UPDATE OR IGNORE guru_pengecualian SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM guru_pengecualian WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
UPDATE OR IGNORE guru_tindakan SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM guru_tindakan WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
UPDATE OR IGNORE guru_sanggahan SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM guru_sanggahan WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
UPDATE OR IGNORE akses_oleh_pengguna SET staff_id = '-OviMmtPFBxlQxEsr4Q5' WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM akses_oleh_pengguna WHERE staff_id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
DELETE FROM authorized_staff WHERE id = '72dfb44f-e7a0-4030-98f2-e0bed36a23bf';
