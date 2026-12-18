-- 042_import_rtdb_sisa.sql
-- Dihasilkan oleh firebase-backup/import-rtdb-sisa-ke-d1.js dari cadangan
-- C:\Users\Asus\sipaksa icentre\backups-firebase\2026-10-11 (checksum lihat manifest*.json).
-- Idempoten: ON CONFLICT DO NOTHING, tidak menimpa tulisan baru di D1.
-- Dibuat: 2026-10-11T12:21:43.393Z

INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
  VALUES ('staff_conversations', 'X2FAkcJxBYhuL08CDelpkqVTQrg2_popHy2DQtxUoF3CWGjJ9K5udWV73', '2026-10-11T01:47:53.516Z', '2026-10-11T01:47:53.516Z', 413, 1)
  ON CONFLICT(collection, id) DO NOTHING;
INSERT INTO app_document_chunks (collection, doc_id, idx, data)
  VALUES ('staff_conversations', 'X2FAkcJxBYhuL08CDelpkqVTQrg2_popHy2DQtxUoF3CWGjJ9K5udWV73', 0, '{"id":"X2FAkcJxBYhuL08CDelpkqVTQrg2_popHy2DQtxUoF3CWGjJ9K5udWV73","lastMessage":"Memulai percakapan...","lastTimestamp":1791683273516,"participantNames":{"X2FAkcJxBYhuL08CDelpkqVTQrg2":"Wali Santri Aaisy Tsabitah Ramadhani","popHy2DQtxUoF3CWGjJ9K5udWV73":"Hasna Luthfiyyah"},"participants":{"X2FAkcJxBYhuL08CDelpkqVTQrg2":true,"popHy2DQtxUoF3CWGjJ9K5udWV73":true},"unreadCount":{"X2FAkcJxBYhuL08CDelpkqVTQrg2":0}}')
  ON CONFLICT(collection, doc_id, idx) DO NOTHING;

INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
  VALUES ('staff_conversations', 'announcement_channel', '2026-10-11T12:21:43.394Z', '2026-10-11T12:21:43.394Z', 50, 1)
  ON CONFLICT(collection, id) DO NOTHING;
INSERT INTO app_document_chunks (collection, doc_id, idx, data)
  VALUES ('staff_conversations', 'announcement_channel', 0, '{"unreadCount":{"Tofyfeca1MWSv6mtg7Ki0XPqTJs2":0}}')
  ON CONFLICT(collection, doc_id, idx) DO NOTHING;

INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
  VALUES ('staff_conversations', 'group_general', '2026-10-11T12:21:43.394Z', '2026-10-11T12:21:43.394Z', 50, 1)
  ON CONFLICT(collection, id) DO NOTHING;
INSERT INTO app_document_chunks (collection, doc_id, idx, data)
  VALUES ('staff_conversations', 'group_general', 0, '{"unreadCount":{"Tofyfeca1MWSv6mtg7Ki0XPqTJs2":0}}')
  ON CONFLICT(collection, doc_id, idx) DO NOTHING;

-- riwayat NYiujbMc4vzKw28WaIBm: 4 setoran, setoran terakhir 2026-07-29
INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
  VALUES ('tahfidz_riwayat', 'NYiujbMc4vzKw28WaIBm', '2026-07-29T00:00:00.000Z', '2026-10-11T12:21:43.394Z', 1024, 1)
  ON CONFLICT(collection, id) DO NOTHING;
INSERT INTO app_document_chunks (collection, doc_id, idx, data)
  VALUES ('tahfidz_riwayat', 'NYiujbMc4vzKw28WaIBm', 0, '[{"akhirAyat":"11","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-07-29-Leki Samsada","juz":"30","keterangan":"Al-''Adiyat (Ayat 1 - 11) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:14","namaSurat":"Al-''Adiyat","surat":"Al-''Adiyat","tanggal":"2026-07-29"},{"akhirAyat":"8","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-07-28-Leki Samsada","juz":"-","keterangan":"At-Takasur (Ayat 1 - 8) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:24","namaSurat":"At-Takasur","surat":"At-Takasur","tanggal":"2026-07-28"},{"akhirAyat":"7","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-07-27-Leki Samsada","juz":"30","keterangan":"Al-Ma''un (Ayat 1 - 7) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:27","namaSurat":"Al-Ma''un","surat":"Al-Ma''un","tanggal":"2026-07-27"},{"akhirAyat":"6","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-07-23-Leki Samsada","juz":"30","keterangan":"An-Nas (Ayat 1 - 6) & Al-Falaq (Ayat 1 - 5) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:07","namaSurat":"An-Nas","surat":"An-Nas","tanggal":"2026-07-23"}]')
  ON CONFLICT(collection, doc_id, idx) DO NOTHING;

-- riwayat XtIiagBAlvCWZdDMaT4k: 21 setoran, setoran terakhir 2026-10-06
INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
  VALUES ('tahfidz_riwayat', 'XtIiagBAlvCWZdDMaT4k', '2026-10-06T00:00:00.000Z', '2026-10-11T12:21:43.395Z', 5867, 1)
  ON CONFLICT(collection, id) DO NOTHING;
INSERT INTO app_document_chunks (collection, doc_id, idx, data)
  VALUES ('tahfidz_riwayat', 'XtIiagBAlvCWZdDMaT4k', 0, '[{"akhirAyat":"40","awalAyat":"40","guruHalaqah":"Alim Aswari","id":"2026-10-06-Muhammad Mahesa Putra","juz":"29","keterangan":"Al-Qiyamah (Ayat 40 - 40) · Kelancaran: جيد · Kesalahan: 2 · Jam: 10:29 · No Data","namaSurat":"Al-Qiyamah","surat":"Al-Qiyamah","tanggal":"2026-10-06"},{"akhirAyat":"19","awalAyat":"19","guruHalaqah":"Alim Aswari","id":"2026-10-02-Muhammad Mahesa Putra","juz":"29","keterangan":"Al-Qiyamah (Ayat 19 - 19) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:56 · No Data","namaSurat":"Al-Qiyamah","surat":"Al-Qiyamah","tanggal":"2026-10-02"},{"akhirAyat":"31","awalAyat":"31","guruHalaqah":"Alim Aswari","id":"2026-09-30-Muhammad Mahesa Putra","juz":"29","keterangan":"Al-Insan (Ayat 31 - 31) · Kelancaran: جيد · Kesalahan: 2 · Jam: 07:34 · No Data","namaSurat":"Al-Insan","surat":"Al-Insan","tanggal":"2026-09-30"},{"akhirAyat":"20","awalAyat":"20","guruHalaqah":"Alim Aswari","id":"2026-09-10-Muhammad Mahesa Putra","juz":"29","keterangan":"Al-Insan (Ayat 20 - 20) · Kelancaran: جيد · Kesalahan: 2 · Jam: 07:54 · No Data","namaSurat":"Al-Insan","surat":"Al-Insan","tanggal":"2026-09-10"},{"akhirAyat":"No Data","awalAyat":"No Data","guruHalaqah":"Alim Aswari","id":"2026-09-03-Muhammad Mahesa Putra","juz":"29","keterangan":"Al-Mursalat (Ayat No Data - No Data) · Kelancaran: مقبول · Kesalahan: 4 · Jam: 08:26 · Status: robt · No Data","namaSurat":"Al-Mursalat","surat":"Al-Mursalat","tanggal":"2026-09-03"},{"akhirAyat":"50","awalAyat":"50","guruHalaqah":"Alim Aswari","id":"2026-09-02-Muhammad Mahesa Putra","juz":"29","keterangan":"Al-Mursalat (Ayat 50 - 50) · Kelancaran: جيد · Kesalahan: 2 · Jam: 07:38 · No Data","namaSurat":"Al-Mursalat","surat":"Al-Mursalat","tanggal":"2026-09-02"},{"akhirAyat":"15","awalAyat":"15","guruHalaqah":"Alim Aswari","id":"2026-08-26-Muhammad Mahesa Putra","juz":"29","keterangan":"Al-Mursalat (Ayat 15 - 15) · Kelancaran: جيد · Kesalahan: 2 · Jam: 07:53 · No Data","namaSurat":"Al-Mursalat","surat":"Al-Mursalat","tanggal":"2026-08-26"},{"akhirAyat":"No Data","awalAyat":"No Data","guruHalaqah":"Alim Aswari","id":"2026-08-24-Muhammad Mahesa Putra","juz":"-","keterangan":"No Data (Ayat No Data - No Data) · Kelancaran: none · Kesalahan: 0 · Jam: 08:56 · Status: UKJ · No Data","namaSurat":"No Data","surat":"No Data","tanggal":"2026-08-24"},{"akhirAyat":"40","awalAyat":"40","guruHalaqah":"Alim Aswari","id":"2026-08-21-Muhammad Mahesa Putra","juz":"30","keterangan":"An-Naba'' (Ayat 40 - 40) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:56 · No Data","namaSurat":"An-Naba''","surat":"An-Naba''","tanggal":"2026-08-21"},{"akhirAyat":"30","awalAyat":"30","guruHalaqah":"Alim Aswari","id":"2026-08-20-Muhammad Mahesa Putra","juz":"30","keterangan":"An-Nazi''at (Ayat 30 - 30) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:05 · No Data","namaSurat":"An-Nazi''at","surat":"An-Nazi''at","tanggal":"2026-08-20"},{"akhirAyat":"15","awalAyat":"15","guruHalaqah":"Alim Aswari","id":"2026-08-19-Muhammad Mahesa Putra","juz":"30","keterangan":"Abasa (Ayat 15 - 15) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:17 · No Data","namaSurat":"Abasa","surat":"Abasa","tanggal":"2026-08-19"},{"akhirAyat":"15","awalAyat":"15","guruHalaqah":"Alim Aswari","id":"2026-08-14-Muhammad Mahesa Putra","juz":"30","keterangan":"Al-Infitar (Ayat 15 - 15) · Kelancaran: جيد · Kesalahan: 2 · Jam: 14:02 · No Data","namaSurat":"Al-Infitar","surat":"Al-Infitar","tanggal":"2026-08-14"},{"akhirAyat":"5","awalAyat":"5","guruHalaqah":"Alim Aswari","id":"2026-08-12-Muhammad Mahesa Putra","juz":"30","keterangan":"Al-Insyiqaq (Ayat 5 - 5) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:42 · No Data","namaSurat":"Al-Insyiqaq","surat":"Al-Insyiqaq","tanggal":"2026-08-12"},{"akhirAyat":"15","awalAyat":"15","guruHalaqah":"Alim Aswari","id":"2026-08-11-Muhammad Mahesa Putra","juz":"30","keterangan":"Al-Buruj (Ayat 15 - 15) · Kelancaran: جيد · Kesalahan: 2 · Jam: 14:53 · No Data","namaSurat":"Al-Buruj","surat":"Al-Buruj","tanggal":"2026-08-11"},{"akhirAyat":"26","awalAyat":"26","guruHalaqah":"Alim Aswari","id":"2026-08-10-Muhammad Mahesa Putra","juz":"30","keterangan":"Al-Ghasyiyah (Ayat 26 - 26) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:19 · No Data","namaSurat":"Al-Ghasyiyah","surat":"Al-Ghasyiyah","tanggal":"2026-08-10"},{"akhirAyat":"15","awalAyat":"15","guruHalaqah":"Alim Aswari","id":"2026-08-07-Muhammad Mahesa Putra","juz":"30","keterangan":"Al-A''la (Ayat 15 - 15) · Kelancaran: جيد · Kesalahan: 2 · Jam: 14:28 · No Data","namaSurat":"Al-A''la","surat":"Al-A''la","tanggal":"2026-08-07"},{"akhirAyat":"10","awalAyat":"10","guruHalaqah":"Alim Aswari","id":"2026-08-05-Muhammad Mahesa Putra","juz":"30","keterangan":"Asy-Syams (Ayat 10 - 10) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:13 · No Data","namaSurat":"Asy-Syams","surat":"Asy-Syams","tanggal":"2026-08-05"},{"akhirAyat":"11","awalAyat":"11","guruHalaqah":"Alim Aswari","id":"2026-08-04-Muhammad Mahesa Putra","juz":"30","keterangan":"Ad-Duha (Ayat 11 - 11) · Kelancaran: جيد · Kesalahan: 2 · Jam: 07:34 · No Data","namaSurat":"Ad-Duha","surat":"Ad-Duha","tanggal":"2026-08-04"},{"akhirAyat":"7","awalAyat":"7","guruHalaqah":"Alim Aswari","id":"2026-08-03-Muhammad Mahesa Putra","juz":"30","keterangan":"At-Tin (Ayat 7 - 7) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:45 · No Data","namaSurat":"At-Tin","surat":"At-Tin","tanggal":"2026-08-03"},{"akhirAyat":"5","awalAyat":"5","guruHalaqah":"Alim Aswari","id":"2026-07-29-Muhammad Mahesa Putra","juz":"30","keterangan":"Al-Qadr (Ayat 5 - 5) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:06 · No Data","namaSurat":"Al-Qadr","surat":"Al-Qadr","tanggal":"2026-07-29"},{"akhirAyat":"8","awalAyat":"8","guruHalaqah":"Alim Aswari","id":"2026-07-28-Muhammad Mahesa Putra","juz":"30","keterangan":"Al-Bayyinah (Ayat 8 - 8) · Kelancaran: جيد · Kesalahan: 2 · Jam: 07:56 · No Data","namaSurat":"Al-Bayyinah","surat":"Al-Bayyinah","tanggal":"2026-07-28"}]')
  ON CONFLICT(collection, doc_id, idx) DO NOTHING;

-- riwayat nis_0126594802: 17 setoran, setoran terakhir 2026-09-01
INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
  VALUES ('tahfidz_riwayat', 'nis_0126594802', '2026-09-01T00:00:00.000Z', '2026-10-11T12:21:43.395Z', 4503, 1)
  ON CONFLICT(collection, id) DO NOTHING;
INSERT INTO app_document_chunks (collection, doc_id, idx, data)
  VALUES ('tahfidz_riwayat', 'nis_0126594802', 0, '[{"akhirAyat":"9","awalAyat":"7","guruHalaqah":"Hasna","id":"2026-09-01-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"Al-Ma''idah (Ayat 7 - 9) · Kelancaran: جيد جدا · Kesalahan: 1 · Jam: 09:07","namaSurat":"Al-Ma''idah","surat":"Al-Ma''idah","tanggal":"2026-09-01"},{"akhirAyat":"6","awalAyat":"6","guruHalaqah":"Hasna","id":"2026-08-31-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"Al-Ma''idah (Ayat 6 - 6) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:24","namaSurat":"Al-Ma''idah","surat":"Al-Ma''idah","tanggal":"2026-08-31"},{"akhirAyat":"5","awalAyat":"4","guruHalaqah":"Hasna","id":"2026-08-26-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"Al-Ma''idah (Ayat 4 - 5) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:26","namaSurat":"Al-Ma''idah","surat":"Al-Ma''idah","tanggal":"2026-08-26"},{"akhirAyat":"3","awalAyat":"3","guruHalaqah":"Hasna","id":"2026-08-20-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"Al-Ma''idah (Ayat 3 - 3) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 15:23","namaSurat":"Al-Ma''idah","surat":"Al-Ma''idah","tanggal":"2026-08-20"},{"akhirAyat":"2","awalAyat":"1","guruHalaqah":"Hasna","id":"2026-08-19-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"Al-Ma''idah (Ayat 1 - 2) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 09:29","namaSurat":"Al-Ma''idah","surat":"Al-Ma''idah","tanggal":"2026-08-19"},{"akhirAyat":"176","awalAyat":"173","guruHalaqah":"Hasna","id":"2026-08-18-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"An-Nisa'' (Ayat 173 - 176) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 08:54","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-08-18"},{"akhirAyat":"182","awalAyat":"171","guruHalaqah":"Hasna","id":"2026-08-13-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"An-Nisa'' (Ayat 171 - 182) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 09:12","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-08-13"},{"akhirAyat":"170","awalAyat":"163","guruHalaqah":"Hasna","id":"2026-08-12-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"An-Nisa'' (Ayat 163 - 170) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 09:33","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-08-12"},{"akhirAyat":"162","awalAyat":"159","guruHalaqah":"Hasna","id":"2026-08-10-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"An-Nisa'' (Ayat 159 - 162) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 09:06","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-08-10"},{"akhirAyat":"158","awalAyat":"155","guruHalaqah":"Hasna","id":"2026-08-06-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"An-Nisa'' (Ayat 155 - 158) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 09:16","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-08-06"},{"akhirAyat":"154","awalAyat":"153","guruHalaqah":"Hasna","id":"2026-08-05-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"An-Nisa'' (Ayat 153 - 154) · Kelancaran: جيد · Kesalahan: 2 · Jam: 09:37","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-08-05"},{"akhirAyat":"152","awalAyat":"148","guruHalaqah":"Hasna","id":"2026-08-04-Aaisy Tsabitah Ramadhani","juz":"6","keterangan":"An-Nisa'' (Ayat 148 - 152) · Kelancaran: جيد · Kesalahan: 2 · Jam: 11:19","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-08-04"},{"akhirAyat":"147","awalAyat":"142","guruHalaqah":"Hasna","id":"2026-07-31-Aaisy Tsabitah Ramadhani","juz":"5","keterangan":"An-Nisa'' (Ayat 142 - 147) · Kelancaran: إعادة · Kesalahan: 4 · Jam: 13:53","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-07-31"},{"akhirAyat":"141","awalAyat":"127","guruHalaqah":"Hasna","id":"2026-07-29-Aaisy Tsabitah Ramadhani","juz":"5","keterangan":"An-Nisa'' (Ayat 127 - 141) · Kelancaran: مقبول · Kesalahan: 3 · Jam: 09:54","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-07-29"},{"akhirAyat":"136","awalAyat":"135","guruHalaqah":"Hasna","id":"2026-07-24-Aaisy Tsabitah Ramadhani","juz":"5","keterangan":"An-Nisa'' (Ayat 135 - 136) · Kelancaran: جيد · Kesalahan: 2 · Jam: 13:10","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-07-24"},{"akhirAyat":"134","awalAyat":"129","guruHalaqah":"Hasna","id":"2026-07-23-Aaisy Tsabitah Ramadhani","juz":"5","keterangan":"An-Nisa'' (Ayat 129 - 134) · Kelancaran: جيد · Kesalahan: 2 · Jam: 16:59","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-07-23"},{"akhirAyat":"128","awalAyat":"127","guruHalaqah":"Hasna","id":"2026-07-22-Aaisy Tsabitah Ramadhani","juz":"5","keterangan":"An-Nisa'' (Ayat 127 - 128) · Kelancaran: ممتاز · Kesalahan: 0 · Jam: 10:16","namaSurat":"An-Nisa''","surat":"An-Nisa''","tanggal":"2026-07-22"}]')
  ON CONFLICT(collection, doc_id, idx) DO NOTHING;

-- riwayat oHROYdgef63TD6td3dp1: 6 setoran, setoran terakhir 2026-10-07
INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
  VALUES ('tahfidz_riwayat', 'oHROYdgef63TD6td3dp1', '2026-10-07T00:00:00.000Z', '2026-10-11T12:21:43.395Z', 1510, 1)
  ON CONFLICT(collection, id) DO NOTHING;
INSERT INTO app_document_chunks (collection, doc_id, idx, data)
  VALUES ('tahfidz_riwayat', 'oHROYdgef63TD6td3dp1', 0, '[{"akhirAyat":"5","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-10-07-Enzo Bn Riko","juz":"30","keterangan":"Al-Fil (Ayat 1 - 5) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:26","namaSurat":"Al-Fil","surat":"Al-Fil","tanggal":"2026-10-07"},{"akhirAyat":"no ayat","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-10-06-Enzo Bn Riko","juz":"30","keterangan":"An-Nas (Ayat 1 - no ayat) & Quraisy (Ayat 1 - 4) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:09","namaSurat":"An-Nas","surat":"An-Nas","tanggal":"2026-10-06"},{"akhirAyat":"8","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-07-29-Enzo Bn Riko","juz":"30","keterangan":"Ad-Duha (Ayat 1 - 8) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:19","namaSurat":"Ad-Duha","surat":"Ad-Duha","tanggal":"2026-07-29"},{"akhirAyat":"","awalAyat":"","guruHalaqah":"Mahmudin","id":"2026-07-24-Enzo Bn Riko","juz":"-","keterangan":"Kelancaran: جيد · Kesalahan: 2 · Jam: 11:13","namaSurat":"","surat":"","tanggal":"2026-07-24"},{"akhirAyat":"3","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-07-23-Enzo Bn Riko","juz":"-","keterangan":"Al-Kausar (Ayat 1 - 3) & Al-Ma''un (Ayat 1 - 7) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:11","namaSurat":"Al-Kausar","surat":"Al-Kausar","tanggal":"2026-07-23"},{"akhirAyat":"6","awalAyat":"1","guruHalaqah":"Mahmudin","id":"2026-07-22-Enzo Bn Riko","juz":"30","keterangan":"An-Nas (Ayat 1 - 6) & Al-Falaq (Ayat 1 - 5) · Kelancaran: جيد · Kesalahan: 2 · Jam: 08:26","namaSurat":"An-Nas","surat":"An-Nas","tanggal":"2026-07-22"}]')
  ON CONFLICT(collection, doc_id, idx) DO NOTHING;

INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('0mZfvym5palUcstIwr0m', 'DELETE_JADWAL', '{"id":"2Wfz5uaN0mkA3qZLjgS8"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Tsaqifah El Irfani, S.Pd.', '2026-10-05T06:40:20.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('1C1eEKKChbxKtXvXPQHi', 'DELETE_JADWAL', '{"id":"1Y2SJzkGuhi45DmivqKd"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Delly Arhadath, S.Pd.', '2026-10-05T06:39:56.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('1fTVlVWdZoyFhPCJ9f1C', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"npJOTeOhTLdpkruJDwIR","lokasi_id":"MIXnVVu6n6KjBFFDQ6h3","guru_id":"guru_009","status":"aktif","id":"B1B8yhXAoJbWEFjEv9h2"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Andry Afriyanto, S.E. di Piket Umum Area 2 pada hari Senin', '2026-10-05T06:35:08.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('1vLFUjYnvwDbhQZxbd6v', 'DELETE_JADWAL', '{"id":"7QiGlHjXzAJmbIZVXGMp"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Hadi Wiranda, S.Pd.', '2026-10-05T06:39:41.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('2Xg9YckOXEps23qxey8B', 'DELETE_JADWAL', '{"id":"emCpkDssMaEF7V9jW1au"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Ipikasari, M.Pd.', '2026-10-05T06:32:02.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('3LiZk7H7YjwQAKgNEPBj', 'DELETE_JADWAL', '{"id":"Bxs3Wb0NvT0jWHPU9Sr2"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Tamrin', '2026-10-05T06:32:54.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('4Pb4nQYZOA79Cqa8gY2k', 'DELETE_JADWAL', '{"id":"5tQPWVDe5OBE131XWWz4"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Mahmudin', '2026-10-05T06:31:38.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('57sIsAXvkQf3dKEymoSM', 'DELETE_JADWAL', '{"id":"NSyRw4SCF43t8GIkeSMr"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Subrian Muji Putra, S.Pd.', '2026-10-05T06:29:40.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('5YulMeEv63JS5IO1NFtW', 'DELETE_JADWAL', '{"id":"DIb65ilOAjgKaDtXTjg0"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Rahayu', '2026-10-05T06:21:32.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('6CX5RgPXXaE3NNlakr79', 'DELETE_JADWAL', '{"id":"xIpggJXWq53QCYM17QKW"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Nurhayati Hasibuan, S.E.', '2026-10-05T06:38:48.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('9qXYtYS2VswcVBcmLMrC', 'DELETE_JADWAL', '{"id":"snXIFDWR3eDXTCRjyK7q"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Fadhlil Ikram Elhafizh', '2026-10-05T06:39:49.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('AAfrWRwxznVkYKmDQOM4', 'DELETE_JADWAL', '{"id":"LNXsTEk7VHgxiCE0jUOA"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Asih Citra Kirana, S.Pd.', '2026-10-05T06:32:04.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('AeWbfBYUtnZNqsdkHMSq', 'DELETE_JADWAL', '{"id":"PN84DsRp5t4YNSz4edWq"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Nini Kuslan, S.Ag.', '2026-10-05T06:21:52.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('BNwoZH04VHZVgjwqewdz', 'DELETE_JADWAL', '{"id":"IsmCQlbCedDGsG7m8kaZ"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Ahmad Ibnu Abbas', '2026-10-05T07:20:21.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('D2H0hasqx3dBRM1mXngC', 'DELETE_JADWAL', '{"id":"AaJGWZjkNB8EyKnfTcvd"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Trini Lestari, S.Pd.', '2026-10-05T06:34:08.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('D9VO9suHumUeBg4pgMNE', 'DELETE_JADWAL', '{"id":"AsZbDJcT0ftEJly9o1fv"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Dita Dwinta, S.Pd.', '2026-10-05T06:39:46.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('DvcLkm9RfTgIji3QMp43', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Selasa","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"JVRyB5lujzEL28MTbxOD","guru_id":"guru_002","status":"aktif","id":"XI1iyhwDhjfkmRmunXgu"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menambahkan jadwal piket Adi Saputra, S.H. di Masjid pada hari Selasa', '2026-10-05T06:17:39.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('EZMN62MOWNgq7xHdKMB7', 'DELETE_JADWAL', '{"id":"Qozu07UYu2k54YuEcH9w"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Julius Adi Putra, S.Pd.', '2026-10-05T07:20:26.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('FceZ3bqoWarS7Pz7zzsB', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"QiZKx2XqA2JBpSOJmjWG","lokasi_id":"JVRyB5lujzEL28MTbxOD","guru_id":"guru_011","status":"aktif","id":"qoyItothI94vieYzNUgg"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menambahkan jadwal piket Tamrin di Masjid pada hari Senin', '2026-10-05T06:23:25.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('GAXxMh9tMiSWIsZR6YCr', 'DELETE_JADWAL', '{"id":"zGaarVHXih7veFXr30C5"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Andry Afriyanto, S.E.', '2026-10-05T07:20:41.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('Glg3UCNy9jo7frmKN3p4', 'DELETE_JADWAL', '{"id":"Od0i9GyivKBR6inT4nGc"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Putri Rahmawati', '2026-10-05T07:20:42.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('IGRWdPBPNHdLamwZvEOC', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"bGM837wbjD4dQkkv9ypH","guru_id":"guru_010","status":"aktif","id":"EEXIgPvIkDoUGIvyN0fC"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menambahkan jadwal piket Mahmudin di Piket Umum Area 1 pada hari Senin', '2026-10-05T06:22:25.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('Is7NZEVwmFTNcMvFjov6', 'DELETE_JADWAL', '{"id":"hOeQyVzK3HU2Mlo1uIVy"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Sunaryo, S.Pd.', '2026-10-05T06:40:00.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('JOp8Z4GztUGoeVz9vkw5', 'DELETE_JADWAL', '{"id":"dJqdjX9wIhIeKqxq4ON6"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Rahma Salsabila Permata, S.H.', '2026-10-05T06:40:07.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('JiMxaFhr0kcfj0ll6r3z', 'DELETE_JADWAL', '{"id":"WCgHM5sXMXKxx4gWqI65"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Achmad Surya', '2026-10-05T06:22:10.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('JngIyGZIrmbwsyR4hxbC', 'DELETE_JADWAL', '{"id":"qoyItothI94vieYzNUgg"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Tamrin', '2026-10-05T06:29:58.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('KFOn5IHTwNGSGQptR61w', 'DELETE_JADWAL', '{"id":"x7OmUTDhJvv6y71TsAy2"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Alim Aswari', '2026-10-05T06:22:46.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('KLoNSNEYCi2LAGUzT05D', 'DELETE_JADWAL', '{"id":"ufrVpCqWTXmyHakGhsvS"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Hendy Sumpeno, S.T', '2026-10-05T07:20:25.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('KnP0xxVa5HQIpTEc3yMG', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"UL94D8KfiYRna5KX5W1o","lokasi_id":"MIXnVVu6n6KjBFFDQ6h3","guru_id":"guru_011","status":"aktif","id":"uKKNmFExhnHy2fQYx2nA"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Tamrin di Piket Umum Area 2 pada hari Senin', '2026-10-05T06:33:37.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('L9AztWdIyI56mEu0CmDe', 'DELETE_JADWAL', '{"id":"gTSC0ZuODAuLpuxa8bJI"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Dika Putra Jaya, S.Pd.', '2026-10-05T06:39:38.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('LT09iaYbapHLwmaID2pk', 'DELETE_JADWAL', '{"id":"VkJn1JlQOo4fEXSGWDLn"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Afifah Nafila', '2026-10-05T07:20:50.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('MFGGooJo3vb3BR6EdLLy', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"JVRyB5lujzEL28MTbxOD","guru_id":"guru_002","status":"aktif","id":"CiTWsQeSuncPvS6B8dbu"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menambahkan jadwal piket Adi Saputra, S.H. di Masjid pada hari Senin', '2026-10-05T06:17:12.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('MTfQgbjcEnMC39mn3xTk', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"bGM837wbjD4dQkkv9ypH","guru_id":"guru_011","status":"aktif","id":"9S13Vc3AnGpT4qCmD126"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Tamrin di Piket Umum Area 1 pada hari Senin', '2026-10-05T06:28:19.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('MlSd2yM3EMh98RYAUU4m', 'DELETE_JADWAL', '{"id":"EEXIgPvIkDoUGIvyN0fC"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Mahmudin', '2026-10-05T06:24:28.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('OAsIScIVycu3QII1BXoB', 'DELETE_JADWAL', '{"id":"zqm0jJxWEk4f8ugtASMz"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Hafizoh, S.Si.', '2026-10-05T06:22:46.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('OewZPT33YGR6ZQw2Peey', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"MIXnVVu6n6KjBFFDQ6h3","guru_id":"guru_010","status":"aktif","id":"7V4oPu1593JYbpUieFCc"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Mahmudin di Piket Umum Area 2 pada hari Senin', '2026-10-05T06:27:42.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('PNO49LKZVYCnDJCjfluu', 'DELETE_JADWAL', '{"id":"5Z5np6c8gBtPLELqzCS1"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Tamrin', '2026-10-05T06:22:43.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('PPUvYqkStvSJPD6IkPsM', 'DELETE_JADWAL', '{"id":"C0DQLfvpURZTbVHOToZa"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Andhika Nayottama, S.Pd.', '2026-10-05T07:20:44.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('PfVoe9RaqR1QXRshrWd4', 'DELETE_JADWAL', '{"id":"Ao4gu5m63ydIoC5sawvR"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Khairina', '2026-10-05T06:39:30.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('QDMsI43tD2J5MC7kIE4D', 'DELETE_JADWAL', '{"id":"35p9xpsHGx0foWTvue9b"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Ilman Syamsari, Lc.', '2026-10-05T07:20:48.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('R8XCvw3gRi2IEvOJx2pv', 'DELETE_JADWAL', '{"id":"Npy5zoA9XWVLq1F74ZVx"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Evan Januar', '2026-10-05T06:40:10.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('Sr4ZzVGtTjrEqjYiQcyv', 'AUTO_GENERATE', '{"message":"Sistem men-generate jadwal otomatis"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', '', '2026-10-05T06:03:03.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('SrbKemSpFn7AbWeh1lDe', 'DELETE_JADWAL', '{"id":"GbMWXafyMP7BhWBLKj6v"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Nafesa Islah, S.Pd.', '2026-10-05T06:29:44.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('TEcD4NmRQnPatVeIv47q', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"UL94D8KfiYRna5KX5W1o","lokasi_id":"JVRyB5lujzEL28MTbxOD","guru_id":"guru_011","status":"aktif","id":"Bxs3Wb0NvT0jWHPU9Sr2"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Tamrin di Masjid pada hari Senin', '2026-10-05T06:31:56.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('THeMtl19pcm0EcaEvHjf', 'DELETE_JADWAL', '{"id":"XI1iyhwDhjfkmRmunXgu"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Adi Saputra, S.H.', '2026-10-05T06:17:41.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('UvhNNp6ntrKn5VgmNqZQ', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Selasa","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"MIXnVVu6n6KjBFFDQ6h3","guru_id":"-OqiRvJ0pxDxfygWq7N8","status":"aktif","id":"HJUKFVFGL4f4pZUNSyG9"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Harziki, A.Md.T. di Piket Umum Area 2 pada hari Selasa', '2026-10-05T06:36:50.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('VWZLGtjWpLAQzYQf4oZ6', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"UL94D8KfiYRna5KX5W1o","lokasi_id":"bGM837wbjD4dQkkv9ypH","guru_id":"guru_009","status":"aktif","id":"AmLTi3KRw0R46tRqxf6z"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Andry Afriyanto, S.E. di Piket Umum Area 1 pada hari Senin', '2026-10-05T06:33:56.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('VrjclDmlK0GNSO8mFudg', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"aVRqLtKLWZa37Yly3UwO","guru_id":"guru_009","status":"aktif","id":"vZkn1OzB0n7w2xi7IOBu"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Andry Afriyanto, S.E. di Gerbang pada hari Senin', '2026-10-05T06:28:43.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('Vx2ymIv5x5poRTMJubb5', 'DELETE_JADWAL', '{"id":"sBgy5h9FNMaOAaOmphp4"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Aulia Aprillia, S.Pd.', '2026-10-05T06:34:10.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('W3YxjfQKZYckQZLucyaj', 'DELETE_JADWAL', '{"id":"pMv8Eqx754Cr2chufuc7"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Rahma Kemala Putri', '2026-10-05T06:21:52.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('WR5nnXiTZGxNK1GkDPTf', 'DELETE_JADWAL', '{"id":"3lVN8F9cJG2JwNNyYCS6"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Naysha Izthil Qawa', '2026-10-05T07:20:52.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('XIQ2Bk7LRTxWwx2dY3Uy', 'DELETE_JADWAL', '{"id":"mPTJPwSui4UOA0sa2MSD"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Sri Galih Karlina Sari, S.Pd.', '2026-10-05T06:40:08.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('Xh1l4USMm6ftkbrqcpQy', 'DELETE_JADWAL', '{"id":"d1SMvaxWSJOqbmwUtGqK"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Suciana Lindayanti, S.Pd.', '2026-10-05T06:34:16.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ZsGagfb8TCqRz0ryrigt', 'DELETE_JADWAL', '{"id":"O1GzC2ZHy1Ca2blStzhF"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Nayatullah, Lc.', '2026-10-05T07:20:28.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ZzzT27pltEjvrOG6znJv', 'DELETE_JADWAL', '{"id":"OuT34MQYt36ecoWR6Tt5"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Hasna Luthfiyyah', '2026-10-05T06:28:52.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('aY2K8MDO7d7DcFg8id3r', 'DELETE_JADWAL', '{"id":"mBtmWx7J3xR2NPHgHwop"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Nur Kholis', '2026-10-05T07:20:19.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('akrSErDBxIvvandUzbR1', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"aVRqLtKLWZa37Yly3UwO","guru_id":"guru_009","status":"aktif","id":"gVoCxROTmKhxW6cfMQ4H"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menambahkan jadwal piket Andry Afriyanto, S.E. di Gerbang pada hari Senin', '2026-10-05T06:21:58.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('b6swptzN4CC4QPuSSIe7', 'DELETE_JADWAL', '{"id":"qEstkvzX2ltru7STTjDF"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Elisa Refia', '2026-10-05T06:31:48.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('cH2DqfVVzkSGyH7SdP4N', 'DELETE_JADWAL', '{"id":"zlwny61S0d7KK1uDQKz4"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Muhammad Nazori', '2026-10-05T06:40:13.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('cUFnR2n6QKmpMBh7doIC', 'DELETE_JADWAL', '{"id":"Ni6M3eqQSLVk8l991Ejm"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Kirana Ramadhanty', '2026-10-05T06:39:29.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('d0txqT3UqBm31aFtaame', 'DELETE_JADWAL', '{"id":"rM27RAx4PhvnaXI9mOvr"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Praninda Putri Elmawan', '2026-10-05T06:39:27.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('dKZ4zfBxU8DTwCPz8rtz', 'DELETE_JADWAL', '{"id":"xWyVFIUu7qXyHGPUvuTK"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Iko Andrean, S.Pd.', '2026-10-05T06:39:58.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('e0phi8u3EQ3zhVOGguWg', 'DELETE_JADWAL', '{"id":"gWCKtQYu5SMB9rZKvbHt"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Tierra Torrena', '2026-10-05T07:20:33.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ePkJOYJhgvt5OaXSchTR', 'DELETE_JADWAL', '{"id":"CiTWsQeSuncPvS6B8dbu"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Adi Saputra, S.H.', '2026-10-05T06:21:34.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('fvFpitZ3TvUF6vKdRMFa', 'DELETE_JADWAL', '{"id":"DjOAzjLKlX2V7JUyoxIH"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Desi Sandra, A.Md.', '2026-10-05T07:20:39.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('gP6tZImIfXKH2fpxNoUS', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"nF8luYk1Zkv1BYgc1Zc7","guru_id":"guru_017","status":"aktif","id":"jG8OKAzbJpY3iu1W9PRl"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Julius Adi Putra, S.Pd. di Bulu Tangkis pada hari Senin', '2026-10-05T06:29:13.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('gakVlaGCDD6zaXphtOg4', 'DELETE_JADWAL', '{"id":"gVoCxROTmKhxW6cfMQ4H"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Andry Afriyanto, S.E.', '2026-10-05T06:24:26.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ggzEJbsBMV27x7ghpW1U', 'DELETE_JADWAL', '{"id":"GOXCHLNxNdY5px8GQUQ5"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Zulkipli, S.Pd.', '2026-10-05T06:31:44.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('hFdFPf8JjqDKNoT6qAcq', 'DELETE_JADWAL', '{"id":"Iq97gSPBpmVzVzESKiqb"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Randhy Raviza, S.Pd.', '2026-10-05T06:39:39.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('i29I0U2VP6gsfi76QcUC', 'DELETE_JADWAL', '{"id":"TnMkPW1jaURC1wBTcJ9W"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket David Rivaldin', '2026-10-05T06:34:11.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ixhfRgiWMBjpZilYAc4A', 'DELETE_JADWAL', '{"id":"QSD7rhGXjgz6Viy8S8Aa"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Harziki, A.Md.T.', '2026-10-05T06:39:51.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('jTK6PbQxZGoWMckuej6b', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"QiZKx2XqA2JBpSOJmjWG","lokasi_id":"JVRyB5lujzEL28MTbxOD","guru_id":"guru_009","status":"aktif","id":"Vrh3XjDGXWLLowtv5xcB"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Andry Afriyanto, S.E. di Masjid pada hari Senin', '2026-10-05T06:30:19.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('jUgfWTNPfjGgKKAA5Zmv', 'DELETE_JADWAL', '{"id":"QqABTwPJViT4s0dt20u6"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Satria Gunawan P., S.H.', '2026-10-05T06:22:44.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('jueMcyYU2I1mKVrgcSkT', 'DELETE_JADWAL', '{"id":"Nb7PVZvAjr4j1sC5t6nY"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Nurul Intan Fathiyah', '2026-10-05T06:40:21.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('kKRJ9AQcJEQiKDPMfE1z', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Selasa","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"aVRqLtKLWZa37Yly3UwO","guru_id":"guru_007","status":"aktif","id":"IUZCzlLFyr4mSWb5Hh7o"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Yogi Satriadi, S.Pd.I. di Gerbang pada hari Selasa', '2026-10-05T06:38:15.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('kOGInQLQICs8YjuUT7Ug', 'DELETE_JADWAL', '{"id":"dKiOI3yMcGOpXB1hdE5v"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Sheira Rizki, S.M.', '2026-10-05T07:20:35.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ka8TNaPUseGoXZ4R8BID', 'DELETE_JADWAL', '{"id":"zQNliIPFyxGkfUWPCTQx"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Faturrahman', '2026-10-05T06:34:13.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('lKqMSn5P15bsWG0NybBG', 'DELETE_JADWAL', '{"id":"TuQBrP5MgnU5MJjXXDdu"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Basrial', '2026-10-05T07:20:18.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ly6BZlY2mvUtfOojTldz', 'DELETE_JADWAL', '{"id":"VfWKyROI7e8TadjLaCpy"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Andikha', '2026-10-05T06:22:43.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('mVV8Emv138gA1Kv02qVQ', 'DELETE_JADWAL', '{"id":"V6okQEFz93903OF8FBhZ"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Adi Saputra, S.H.', '2026-10-05T06:34:02.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('n9X7Bh2QjYJ3MCB82Mdv', 'DELETE_JADWAL', '{"id":"f4r6jhUnUmfbqUx0ugXJ"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Muzalifah', '2026-10-05T06:21:33.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('n9hPLIZ9XM5dz0ZhVOb0', 'DELETE_JADWAL', '{"id":"53ZUMsWvidCe49S1oQGE"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Tatik', '2026-10-05T06:22:43.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('nC48nKnYW9j7zhkvjbk2', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"QiZKx2XqA2JBpSOJmjWG","lokasi_id":"NwTj8jGqD2vlaoy4fZ3b","guru_id":"guru_017","status":"aktif","id":"3PFbUrNd5uJuYTsytmii"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Julius Adi Putra, S.Pd. di Piket Umum Area 3 Masjid pada hari Senin', '2026-10-05T06:30:47.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('o63SlWLnPunky4iMKEL6', 'DELETE_JADWAL', '{"id":"djBn1vYCfQifxzufgmkU"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Annisa Novia', '2026-10-05T06:22:43.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('pdSKQnhiic1VXzZobwcs', 'DELETE_JADWAL', '{"id":"ny1LnlToxoHMkjQoRg5J"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Rizki Novita, S.Pd.', '2026-10-05T06:34:18.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('pjbjMkzAbWC1giQbiaU6', 'DELETE_JADWAL', '{"id":"tVPuwo9SKVc81Kye0D8n"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Lia Alfiana Azizah, S.Pd.', '2026-10-05T06:40:01.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('qD7KJ4FuwajrpSghiIeo', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Senin","shift_id":"npJOTeOhTLdpkruJDwIR","lokasi_id":"bGM837wbjD4dQkkv9ypH","guru_id":"guru_011","status":"aktif","id":"tTpsCNvt7AQ5bHoxE04S"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Tamrin di Piket Umum Area 1 pada hari Senin', '2026-10-05T06:35:40.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('qDTL9Y5Q0w9BaN5gcrzg', 'DELETE_JADWAL', '{"id":"MTzLdinA4K2qMHUKikE6"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Annur Rahmah', '2026-10-05T06:29:46.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('qguORU25kELlyPbRzy3U', 'ADD_JADWAL', '{"semester":"1","tahun_ajaran":"2026/2027","hari":"Selasa","shift_id":"OgODKQ3lmxZKs3GKQe4D","lokasi_id":"nF8luYk1Zkv1BYgc1Zc7","guru_id":"-P-KE9wec8xKFYn8LVC0","status":"aktif","id":"vA5R0WUjEY24ZVl8nkLE"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menambahkan jadwal piket Muhlis Annas, S.Pd. di Bulu Tangkis pada hari Selasa', '2026-10-05T06:38:51.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('r6oJC0sqTF3AF6yia7FB', 'DELETE_JADWAL', '{"id":"Fhq86cynXJFaGoH5N39y"}', 'Ponpes IC- at-tauhid', '3G4fAXFMq9coP246huv9XWeSif12', 'Ponpes IC- at-tauhid menghapus jadwal piket Ibrohim', '2026-10-05T06:21:37.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('sUxmrkmPeGz9WZ8VJpOW', 'DELETE_JADWAL', '{"id":"aK3lPimhw38iLwrtqb69"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Fitriyanto', '2026-10-05T07:20:53.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('v5gACXHxIw7pTPeyc9Jg', 'DELETE_JADWAL', '{"id":"bsWYdshxMOPXc0VVBaXk"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Baginda', '2026-10-05T06:39:48.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('vXN822mHdAlVoekspcjB', 'DELETE_JADWAL', '{"id":"xc57w5xe6esHCS5nqZti"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Siti Aziza', '2026-10-05T06:40:18.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('vyPrQQuHpvt70DWBCZ5m', 'DELETE_JADWAL', '{"id":"mlfzpFACNgFZW09HbpEP"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Inaki Sahrul Fitri, S.Pd.', '2026-10-05T07:20:32.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('x7ZB4JNmBMIv5pw8scXs', 'DELETE_JADWAL', '{"id":"yJXBmhLEbXwgYYOyNzxf"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Rendi', '2026-10-05T06:40:12.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('yFxAYxZ2a6oj6BEuITbp', 'DELETE_JADWAL', '{"id":"hAJiGQYknIaEpP4qVUeT"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Widia Ramadhita, A.Md.', '2026-10-05T06:29:42.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('ypqiikNsxAMvHtb21Sd1', 'DELETE_JADWAL', '{"id":"w4K2qAtnnSPyN8RyFS13"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Annun, S.Pd.', '2026-10-05T06:39:32.000Z')
     ON CONFLICT(id) DO NOTHING;
INSERT INTO piket_audit_logs (id, action, details_json, user_name, user_id, description, created_at)
     VALUES ('z3E3u437jzacke4FV2PQ', 'DELETE_JADWAL', '{"id":"Arq7AgKIX3Wz35XAKKm9"}', 'Meditoma, S.Pd.', 'hwgwNmL1OGcaCBux0FyLjq1sNHw1', 'Meditoma, S.Pd. menghapus jadwal piket Shelamita Apriza', '2026-10-05T06:39:36.000Z')
     ON CONFLICT(id) DO NOTHING;
