-- 040_memo_institution_letterhead.sql
-- Kolom penampung dua field Firestore `internal_memos` yang tidak ada di skema awal D1:
--   institution : lembaga pembuat memo -> menentukan kop surat + siapa yang boleh
--                 melihat memo (src/lib/memoScope.ts, src/config/memoLetterhead.ts).
--   letterhead  : snapshot kop surat hasil suntingan pemohon (JSON string).
-- Tanpa kolom ini, memo baru hasil simpan dari MemoFormPage kehilangan pemiliknya
-- dan jatuh ke LEGACY_MEMO_INSTITUTION (MTA), sehingga lembaga lain tidak lagi
-- melihat memo sendiri di daftar.
-- Diterapkan sendiri (bukan `wrangler d1 migrations apply`):
--   npx wrangler d1 execute sipaksa --remote --file "D:/DATA/PROJEK/SiPAKSa iCentre/cloudflare-worker/migrations/040_memo_institution_letterhead.sql"

ALTER TABLE internal_memos ADD COLUMN institution TEXT;
ALTER TABLE internal_memos ADD COLUMN letterhead TEXT;
