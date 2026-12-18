-- Patch whitelist staf: doc Firestore authorizedStaff yang belum ada di D1.
-- Dibuat oleh scripts/compareStaffFsD1.cjs pada 2026-10-11T03:53:04.062Z
-- INSERT OR IGNORE + id berprefix fs_ agar idempoten dan bebas tabrakan PK.
-- (tanpa BEGIN/COMMIT: wrangler d1 execute menolak transaksi eksplisit)
INSERT OR IGNORE INTO authorized_staff (id, name, email, role, position, institution, auth_uid, status, source, raw_json, created_at, updated_at) VALUES ('fs_guru_008', 'anandaacaw', 'anandaacaw@gmail.com', NULL, NULL, NULL, 'ydAT0tCZcRSdlWF94T1fTVyht1d2', NULL, 'firestore_authorizedStaff_sync', '{"email":"anandaacaw@gmail.com","authUid":"ydAT0tCZcRSdlWF94T1fTVyht1d2","updatedAt":"2026-09-26T06:22:50.651Z"}', '2026-10-11T03:53:04.062Z', '2026-10-11T03:53:04.062Z');
