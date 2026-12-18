-- 053: Sambung lanjutan 052 — tiga akun penanda `users` yang namanya disingkat
-- (gelar/nama tengah dibuang) sehingga lolos dari pencocokan nama persis.
-- Sama seperti 052: baris direktori lama yang punya NIY yang dipertahankan,
-- baris `users` (akun login) tidak disentuh.

DROP TABLE IF EXISTS zz_merge_staff_053;
CREATE TABLE zz_merge_staff_053 (id_baru TEXT PRIMARY KEY, id_lama TEXT NOT NULL);

INSERT INTO zz_merge_staff_053 (id_baru, id_lama) VALUES
  ('staff__OzAl3A6tIfZdPm41des', '-OqsPzrmrWJwVsGp9v4L'),
  ('staff_548c384d_99c4_4caa_a0a9_df403c84125e', '-OviMmtQe8fGHz609EmP'),
  ('staff_79929e2f_3f25_42e7_9901_f6fdf9488005', '-OviMmtNF1pwP8Hm3_Lj');

UPDATE authorized_staff
SET
  role                  = COALESCE(NULLIF(role,''),          (SELECT NULLIF(n.role,'')          FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  position              = COALESCE(NULLIF(position,''),      (SELECT NULLIF(n.position,'')      FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  institution           = COALESCE(NULLIF(institution,''),   (SELECT NULLIF(n.institution,'')   FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  duty_location         = COALESCE(NULLIF(duty_location,''), (SELECT NULLIF(n.duty_location,'') FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  gender                = COALESCE(NULLIF(gender,''),        (SELECT NULLIF(n.gender,'')        FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  phone_number          = COALESCE(NULLIF(phone_number,''),  (SELECT NULLIF(n.phone_number,'')  FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_class        = COALESCE(NULLIF(assigned_class,''),(SELECT NULLIF(n.assigned_class,'')FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_lembaga      = COALESCE(NULLIF(assigned_lembaga,''),(SELECT NULLIF(n.assigned_lembaga,'') FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_halaqah_id   = COALESCE(NULLIF(assigned_halaqah_id,''),(SELECT NULLIF(n.assigned_halaqah_id,'') FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_halaqah_name = COALESCE(NULLIF(assigned_halaqah_name,''),(SELECT NULLIF(n.assigned_halaqah_name,'') FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_dormitory    = COALESCE(NULLIF(assigned_dormitory,''),(SELECT NULLIF(n.assigned_dormitory,'') FROM zz_merge_staff_053 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  auth_uid = COALESCE(NULLIF(auth_uid,''),
    (SELECT u.uid FROM users u WHERE LOWER(u.email) = LOWER(authorized_staff.email) AND u.uid NOT LIKE 'staff\_%' ESCAPE '\' ORDER BY u.is_active DESC LIMIT 1)
  ),
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE source <> 'users_backfill'
  AND EXISTS (SELECT 1 FROM zz_merge_staff_053 m WHERE m.id_lama = authorized_staff.id);

DELETE FROM authorized_staff
WHERE source = 'users_backfill'
  AND id IN (SELECT id_baru FROM zz_merge_staff_053);

DROP TABLE zz_merge_staff_053;
