-- 070: kolom nama Arab untuk ijazah (setara sipelta)
-- Sertifikat bahasa Arab menampilkan nama santri, tempat lahir, dan nama ayah
-- dalam aksara Arab. Sebelumnya field ini di-hardcode '' oleh Worker sehingga
-- sertifikat Arab selalu jatuh ke nama Latin.
ALTER TABLE students ADD COLUMN nama_arab TEXT;
ALTER TABLE students ADD COLUMN tempat_lahir_arab TEXT;
ALTER TABLE students ADD COLUMN nama_ayah_arab TEXT;
