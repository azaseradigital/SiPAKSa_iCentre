-- 052: Gabungkan 22 baris authorized_staff hasil backfill users (migrasi 051)
-- yang ternyata orang yang sama dengan baris direktori lama.
--
-- Baris lama yang dipertahankan: dia yang punya NIY + penugasan
-- (halaqah/kelas/asrama) dan dia yang dianggap sync-hijrah sebagai baris utama.
-- Baris baru hanya meniru akun penanda di `users` (uid-nya `staff_<...>`,
-- bukan uid Firebase Auth), jadi tidak ada akun login yang ikut terhapus —
-- barisnya tetap ada di tabel `users`.

DROP TABLE IF EXISTS zz_merge_staff_052;
CREATE TABLE zz_merge_staff_052 (id_baru TEXT PRIMARY KEY, id_lama TEXT NOT NULL);

INSERT INTO zz_merge_staff_052 (id_baru, id_lama) VALUES
  ('staff_0b11b527_5bd9_49a6_bc78_e8469dbeb8bd', '0b11b527-5bd9-49a6-bc78-e8469dbeb8bd'),
  ('staff_4e131f58_fbc7_4aca_80a7_2dafc796f1eb', '4e131f58-fbc7-4aca-80a7-2dafc796f1eb'),
  ('staff_a0a9fdf5_60cb_4e19_9e19_3729ebaa73a1', '-OqsQN8jM_kZDxR4bxtt'),
  ('staff_3cf85646_4374_41b0_80bf_08a23a5142cc', 'admin_001'),
  ('staff__OysdkDcg9dba2xcDN_Z', '-OysdkDcg9dba2xcDN-Z'),
  ('staff_9651322e_74d3_4f67_9bfe_a4d39a976147', '9651322e-74d3-4f67-9bfe-a4d39a976147'),
  ('staff_05cdd823_9ef3_44f9_98d4_39a180862e50', '05cdd823-9ef3-44f9-98d4-39a180862e50'),
  ('staff_3a58957c_3385_4c27_b96e_e18ac51360cd', '3a58957c-3385-4c27-b96e-e18ac51360cd'),
  ('staff_79364596_7779_4542_8e86_efc749b761aa', '79364596-7779-4542-8e86-efc749b761aa'),
  ('staff_b7afb97f_cf18_4821_8560_3f8062935ea8', 'b7afb97f-cf18-4821-8560-3f8062935ea8'),
  ('staff_66f37296_79bd_493c_bcd5_4d86f3bfa867', '66f37296-79bd-493c-bcd5-4d86f3bfa867'),
  ('staff_6af53799_b1bf_4c0e_b96a_8a54b2bb6d0e', '6af53799-b1bf-4c0e-b96a-8a54b2bb6d0e'),
  ('staff_9a60765a_dc64_4f10_ba3b_6cff3e9806b9', '9a60765a-dc64-4f10-ba3b-6cff3e9806b9'),
  ('staff_856d658f_220c_473a_8e3c_7b60f467ef42', '856d658f-220c-473a-8e3c-7b60f467ef42'),
  ('staff_e6dbf627_d8cb_426d_b11f_4a8fd80bbd7b', '-OwrWtYK_DuqKiN0tU30'),
  ('staff_fe4a9555_e2e1_4dab_bf88_861f7e288e61', '-Ozf3CxqhImj9t_WMrSR'),
  ('staff_006349e2_69d5_4301_8b7c_263a6312a936', '006349e2-69d5-4301-8b7c-263a6312a936'),
  ('staff_60fce941_ef76_4d46_b337_6cb23baefa56', '60fce941-ef76-4d46-b337-6cb23baefa56'),
  ('staff_5eba5ef4_ceb2_42e7_a5f0_eb21c52ebe2b', '5eba5ef4-ceb2-42e7-a5f0-eb21c52ebe2b'),
  ('staff_b5eec6e0_982a_43de_9379_e00616543ba3', 'b5eec6e0-982a-43de-9379-e00616543ba3'),
  ('staff_da2bf520_f82a_429d_b33b_a7747563ffe2', 'da2bf520-f82a-429d-b33b-a7747563ffe2'),
  ('staff_2c08f50c_90fb_4674_a74a_8f345febb6b1', '2c08f50c-90fb-4674-a74a-8f345febb6b1');

-- 1. Isi kolom baris lama yang masih kosong dari baris duplikatnya,
--    lalu tautkan auth_uid ke akun `users` yang emailnya sama dengan baris
--    lama itu (khusus akun berbentuk uid Firebase, bukan penanda `staff_...`).
UPDATE authorized_staff
SET
  role                = COALESCE(NULLIF(role,''),          (SELECT NULLIF(n.role,'')          FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  position            = COALESCE(NULLIF(position,''),      (SELECT NULLIF(n.position,'')      FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  institution         = COALESCE(NULLIF(institution,''),   (SELECT NULLIF(n.institution,'')   FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  duty_location       = COALESCE(NULLIF(duty_location,''), (SELECT NULLIF(n.duty_location,'') FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  gender              = COALESCE(NULLIF(gender,''),        (SELECT NULLIF(n.gender,'')        FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  phone_number        = COALESCE(NULLIF(phone_number,''),  (SELECT NULLIF(n.phone_number,'')  FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_class      = COALESCE(NULLIF(assigned_class,''),(SELECT NULLIF(n.assigned_class,'')FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_lembaga    = COALESCE(NULLIF(assigned_lembaga,''),(SELECT NULLIF(n.assigned_lembaga,'') FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_halaqah_id = COALESCE(NULLIF(assigned_halaqah_id,''),(SELECT NULLIF(n.assigned_halaqah_id,'') FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_halaqah_name = COALESCE(NULLIF(assigned_halaqah_name,''),(SELECT NULLIF(n.assigned_halaqah_name,'') FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  assigned_dormitory  = COALESCE(NULLIF(assigned_dormitory,''),(SELECT NULLIF(n.assigned_dormitory,'') FROM zz_merge_staff_052 m JOIN authorized_staff n ON n.id = m.id_baru WHERE m.id_lama = authorized_staff.id)),
  auth_uid = COALESCE(NULLIF(auth_uid,''),
    (SELECT u.uid FROM users u WHERE LOWER(u.email) = LOWER(authorized_staff.email) AND u.uid NOT LIKE 'staff\_%' ESCAPE '\' ORDER BY u.is_active DESC LIMIT 1)
  ),
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE source <> 'users_backfill'
  AND EXISTS (SELECT 1 FROM zz_merge_staff_052 m WHERE m.id_lama = authorized_staff.id);

-- 2. Hapus 22 baris duplikat hasil 051.
DELETE FROM authorized_staff
WHERE source = 'users_backfill'
  AND id IN (SELECT id_baru FROM zz_merge_staff_052);

DROP TABLE zz_merge_staff_052;
