-- 050: tambal satu baris direktori staf yang hilang.
--
-- `anandaacaw@gmail.com` (M. Ananda Aulia, role `tu`, uid Firebase
-- ydAT0tCZcRSdlWF94T1fTVyht1d2) tercatat sebagai staf di Firestore
-- `authorizedStaff` (dokumen `guru_008`) tetapi tidak pernah masuk ke tabel D1
-- `authorized_staff`. Firestore-nya sudah dihapus, jadi sumber datanya kini
-- hanya tabel D1 `users` — baris itu diambil dari sana.
--
-- Idempoten: tidak menambah baris kalau email atau uid-nya sudah ada.
-- Konvensi `id` mengikuti baris `source='manual_fix'` yang sudah ada: id = uid.

INSERT INTO authorized_staff (
  id, name, email, role, position, institution, auth_uid, status, source, created_at, updated_at
)
SELECT
  u.uid, u.name, u.email, u.role, u.position, u.institution, u.uid, 'aktif', 'manual_fix',
  strftime('%Y-%m-%dT%H:%M:%S.%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%S.%fZ', 'now')
FROM users u
WHERE u.uid = 'ydAT0tCZcRSdlWF94T1fTVyht1d2'
  AND NOT EXISTS (
    SELECT 1 FROM authorized_staff s
    WHERE LOWER(s.email) = LOWER(u.email) OR s.id = u.uid OR s.auth_uid = u.uid
  );
