-- 051: isi bolong direktori staf D1 dari tabel `users`.
--
-- 32 akun punya role staf di `users` (guru, guru_tahfidz, wali_kelas, tu,
-- musyrif, kepala_sekolah, petugas_monitor, pengurus_yayasan) tetapi tidak punya
-- baris di `authorized_staff`. Direktori itulah yang dibaca `/api/staff`,
-- dropdown Musyrif/Penugasan, dan pemeriksaan "apakah email ini staf" saat login
-- Google — jadi akun-akun ini tidak muncul di mana pun meski role-nya benar.
--
-- Bukan urusan Firebase: `authorizedStaff` Firestore justru TIDAK memuat mereka
-- (dokumen Firestore hanya 87, dan 0 email di antaranya tidak ada di D1 sejak
-- migration 050). Ini bolong yang memang sudah ada di D1.
--
-- Aturan:
--  - `id` = uid Firebase, mengikuti konvensi baris `source='manual_fix'`;
--  - akun wali (`@ortu.icentre.id`) dan role non-staf dikecualikan;
--  - `duty_location` diambil dari raw_json.dutyLocation apa adanya (tidak
--    dinormalisasi — nilai aslinya bervariasi, mis. "PonpesICAtTauhid");
--  - idempoten: tidak menambah baris kalau email/id/auth_uid-nya sudah ada.

INSERT INTO authorized_staff (
  id, name, email, role, position, institution, duty_location, gender, phone_number,
  auth_uid, assigned_class, assigned_lembaga, assigned_halaqah_id, assigned_halaqah_name,
  assigned_dormitory, source, raw_json, status, created_at, updated_at
)
SELECT
  u.uid,
  COALESCE(NULLIF(u.name, ''), u.display_name, u.email),
  LOWER(u.email),
  u.role,
  u.position,
  u.institution,
  json_extract(u.raw_json, '$.dutyLocation'),
  COALESCE(u.gender, json_extract(u.raw_json, '$.gender')),
  COALESCE(u.phone_number, json_extract(u.raw_json, '$.phoneNumber')),
  u.uid,
  json_extract(u.raw_json, '$.assignedClass'),
  json_extract(u.raw_json, '$.assignedLembaga'),
  json_extract(u.raw_json, '$.assignedHalaqahId'),
  json_extract(u.raw_json, '$.assignedHalaqahName'),
  json_extract(u.raw_json, '$.assignedDormitory'),
  'users_backfill',
  u.raw_json,
  CASE WHEN u.is_active = 0 THEN 'nonaktif' ELSE 'aktif' END,
  COALESCE(u.created_at, strftime('%Y-%m-%dT%H:%M:%S.%fZ', 'now')),
  strftime('%Y-%m-%dT%H:%M:%S.%fZ', 'now')
FROM users u
WHERE u.role IS NOT NULL
  AND u.role NOT IN ('ortu', 'user', 'santri', 'wali', '')
  AND u.email IS NOT NULL
  AND u.email <> ''
  AND u.email NOT LIKE '%@ortu.icentre.id'
  AND NOT EXISTS (
    SELECT 1 FROM authorized_staff s
    WHERE LOWER(s.email) = LOWER(u.email) OR s.id = u.uid OR s.auth_uid = u.uid
  );
