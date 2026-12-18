-- 077_kegiatan_anggota_peserta.sql
-- Tautan eksplisit peserta ↔ panitia. Satu orang yang tercatat sebagai peserta
-- sekaligus panitia dihubungkan lewat kolom ini, bukan ditebak dari nama.
-- Dipakai kartu tanda pengenal (hanya kartu panitia) dan daftar penerbitan
-- sertifikat (jenis mengikuti tautan). Jalankan sekali.

ALTER TABLE kegiatan_panitia_anggota ADD COLUMN peserta_id TEXT NOT NULL DEFAULT '';

-- Backfill awal: tautkan saat nama peserta dan panitia sama (tanpa peduli huruf
-- besar/kecil dan spasi tepi). Hanya baris panitia pertama per nama agar satu
-- peserta tidak tertaut dua kali. Setelah ini admin mengatur sendiri lewat UI.
UPDATE kegiatan_panitia_anggota AS a
SET peserta_id = (
  SELECT p.id
  FROM kegiatan_panitia_peserta p
  WHERE p.kegiatan_id = a.kegiatan_id
    AND lower(trim(p.nama)) = lower(trim(a.nama))
  ORDER BY p.urutan, p.id
  LIMIT 1
)
WHERE a.peserta_id = ''
  AND EXISTS (
    SELECT 1 FROM kegiatan_panitia_peserta p
    WHERE p.kegiatan_id = a.kegiatan_id
      AND lower(trim(p.nama)) = lower(trim(a.nama))
  )
  AND NOT EXISTS (
    SELECT 1 FROM kegiatan_panitia_anggota b
    WHERE b.kegiatan_id = a.kegiatan_id
      AND b.rowid < a.rowid
      AND lower(trim(b.nama)) = lower(trim(a.nama))
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_kegiatan_anggota_peserta
  ON kegiatan_panitia_anggota(kegiatan_id, peserta_id)
  WHERE peserta_id <> '';
