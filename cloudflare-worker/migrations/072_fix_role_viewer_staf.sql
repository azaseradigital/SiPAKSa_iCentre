-- 072: Fix role "viewer" pada akun staf aktif yang seharusnya bisa mengakses data santri.
--
-- Masalah:
--   Sebanyak 7 akun staf (Guru Tahfizh, Guru, Wali Kelas) di-create dengan role="viewer".
--   STAFF_ROLES di rbac.ts tidak menyertakan "viewer", sehingga gerbangBacaSantri()
--   menolak request mereka dengan 401/403 → data santri tidak tampil di halaqah mereka.
--
-- Dampak yang terkonfirmasi:
--   - Basrial (Guru Tahfizh SDITA)       → "Santri tidak ditemukan" di BankSoalPage
--   - Wahito (Guru Tahfizh SDITA)        → idem
--   - Rahma Kemala Putri (Guru Tahfizh SDITA) → idem
--   - Sheira Rizki, S.M. (Guru Tahfizh)  → idem
--   - Shofiyyah Zalfaa (Guru SDITA)      → idem
--   - Nada Shofiyah (Wali Kelas SMAITA)  → idem (tapi dampak ke fitur wali-kelas)
--   - Muhlis Annas (Wali Kelas SMPITA)   → idem
--
-- Solusi: ganti role sesuai jabatan (position) yang sudah benar di DB.
--   - position "Guru Tahfizh" → role "guru_tahfidz"
--   - position "Guru"         → role "guru"
--   - position "Wali Kelas"   → role "wali_kelas"
--
-- Migration ini IDEMPOTENT: aman dijalankan ulang.

-- ── 1. Guru Tahfizh ────────────────────────────────────────────────────────────
UPDATE users
SET    role = 'guru_tahfidz'
WHERE  uid IN (
         'LCJ1dzaM7FZcVLeRHqVaIkHQqIw2',  -- Sheira Rizki, S.M.
         'T75kgLJI4cWmDKGNrWmfND1VAMc2',  -- Wahito
         'gtea9zIi8bY3lxmx0ZbZ89h4pp72',  -- Rahma Kemala Putri
         'pGzFVyw7rFb3PapiykIWUbPDREo2'   -- Basrial
       )
  AND  LOWER(position) IN ('guru tahfizh', 'guru tahfidz')
  AND  role = 'viewer';

-- ── 2. Guru ────────────────────────────────────────────────────────────────────
UPDATE users
SET    role = 'guru'
WHERE  uid IN (
         'w83uShU3BRWGIzaeVBiynMf9gnz2'   -- Shofiyyah Zalfaa
       )
  AND  LOWER(position) = 'guru'
  AND  role = 'viewer';

-- ── 3. Wali Kelas ──────────────────────────────────────────────────────────────
UPDATE users
SET    role = 'wali_kelas'
WHERE  uid IN (
         '77HBNakYhiaJxPRQIBH7pPJ4q7E3',  -- Nada Shofiyah
         'srzGC8ySFWPangifkIYnfV67SSH3'   -- Muhlis Annas
       )
  AND  LOWER(position) IN ('wali kelas', 'wali_kelas')
  AND  role = 'viewer';

-- ── 4. Failsafe lebar: semua akun staf aktif sisanya yang masih viewer ─────────
-- Jika ada akun lain yang belum tercakup di atas, mapping ini meng-cover
-- berdasarkan field position yang sudah diisi dengan benar.
UPDATE users
SET    role = CASE
               WHEN LOWER(position) IN ('guru tahfizh', 'guru tahfidz') THEN 'guru_tahfidz'
               WHEN LOWER(position) = 'musyrif'                          THEN 'musyrif'
               WHEN LOWER(position) = 'musyrifah'                        THEN 'musyrif'
               WHEN LOWER(position) = 'guru'                             THEN 'guru'
               WHEN LOWER(position) IN ('wali kelas', 'wali_kelas')      THEN 'wali_kelas'
               WHEN LOWER(position) = 'kepala sekolah'                   THEN 'kepala_sekolah'
               WHEN LOWER(position) IN ('tata usaha', 'tu')              THEN 'tu'
               WHEN LOWER(position) = 'kesiswaan'                        THEN 'kesiswaan'
               WHEN LOWER(position) = 'kurikulum'                        THEN 'kurikulum'
               WHEN LOWER(position) = 'admin asrama'                     THEN 'admin_asrama'
               WHEN LOWER(position) = 'petugas monitor'                  THEN 'petugas_monitor'
               ELSE role  -- biarkan tidak berubah jika jabatan tidak dikenal
             END
WHERE  role = 'viewer'
  AND  is_active = 1
  AND  position IS NOT NULL
  AND  position != '';
