-- 039_memo_sent_to_foundation.sql
-- Kolom penampung field Firestore `internal_memos.sent_to_foundation_at`.
-- Tanpa kolom ini, waktu pengiriman memo ke Yayasan hilang diam-diam saat migrasi
-- ke D1 (dipakai MemoYayasanPage untuk label "Dikirim ..." dan urutan daftar).
-- Diterapkan sendiri (bukan `wrangler d1 migrations apply`):
--   npx wrangler d1 execute sipaksa --remote --file "D:/DATA/PROJEK/SiPAKSa iCentre/cloudflare-worker/migrations/039_memo_sent_to_foundation.sql"

ALTER TABLE internal_memos ADD COLUMN sent_to_foundation_at TEXT;
