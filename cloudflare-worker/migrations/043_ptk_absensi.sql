-- 043_ptk_absensi.sql
-- Tabel absensi PTK per kegiatan (pengganti koleksi Firestore `absensi`).
--
-- Alasan: rute /api/attendance sudah punya staff_attendance & piket_attendance,
-- tetapi absensi PTK (kegiatan Tahsin / Piket Antar Santri / Dauroh yang diinput
-- lewat AbsenPtkPage) belum punya rumah di D1. Barisnya disimpan per
-- (tanggal, kegiatan, staf) supaya tulisannya idempoten; field di luar kolom
-- (jamMasuk/jamPulang, statusMasuk/statusPulang, verification anti-kecurangan,
-- createdBy, dsb.) tetap utuh di raw_json — pola yang sama dengan
-- absensi_santri & staff_attendance.

CREATE TABLE IF NOT EXISTS ptk_absensi (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT,
  tanggal TEXT,
  uid TEXT,
  nama TEXT,
  status TEXT,
  keterangan TEXT,
  waktu TEXT,
  raw_json TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_ptk_absensi_tanggal ON ptk_absensi(tanggal, kegiatan_id);
