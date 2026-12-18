-- 089_gabung_akun_wali_wibowo.sql
--
-- Keluarga Wibowo (Arrumaisha 1C, Hamizan 3A) punya tiga akun wali di D1:
--   AN4xUBOtghZDDPPXVEwsEVcNwbH2  085353999163@ortu.icentre.id    (hanya Hamizan)
--   r0bblwQZsgaZPSl22sSXeL0eRRq2  085368212227@ortu.icentre.id    (Hamizan + NIK Arrumaisha)
--   wjPHlbFyKdhmsp33Ju2YAqwPFIH3  1905012604180002@ortu.icentre.id (aktif, kedua anak)
--
-- Digabung ke akun yang dipakai login terakhir (wjPH...). Daftar anak
-- distandarkan ke students.id kanonik kedua anak; dua akun duplikat dihapus
-- dari users supaya /api/wali-login-links hanya pernah memilih satu akun.
-- Akun Firebase Auth kedua uid duplikat juga dinonaktifkan (disableUser=true)
-- pada 2026-12-16 lewat Identity Toolkit Admin API.

UPDATE users
SET
  name = 'Wali Santri Arrumaisha Wibowo (+1)',
  display_name = 'Wali Santri Arrumaisha Wibowo (+1)',
  santri_id = 'gmVmGVpmCaSyaYd1mTWn',
  santri_ids_json = '["gmVmGVpmCaSyaYd1mTWn","nis_3180245335"]',
  raw_json = json_set(
    COALESCE(raw_json, '{}'),
    '$.displayName', 'Wali Santri Arrumaisha Wibowo (+1)',
    '$.nama', 'Wali Santri Arrumaisha Wibowo (+1)',
    '$.santriId', 'gmVmGVpmCaSyaYd1mTWn',
    '$.santriIds', json('["gmVmGVpmCaSyaYd1mTWn","nis_3180245335"]')
  ),
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE uid = 'wjPHlbFyKdhmsp33Ju2YAqwPFIH3';

DELETE FROM users
WHERE uid IN (
  'AN4xUBOtghZDDPPXVEwsEVcNwbH2',
  'r0bblwQZsgaZPSl22sSXeL0eRRq2'
);
