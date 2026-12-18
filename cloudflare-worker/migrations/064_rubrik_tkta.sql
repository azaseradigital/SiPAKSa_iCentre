-- 064: Rubrik wawancara TK (TKTA) berdiri sendiri.
--
-- TK selama ini menumpang rubrik SDITA. Enam butir di bawah adalah soal wawancara
-- TK yang sebenarnya, jadi SDITA tetap utuh. `criteria_json` ditulis sebagai objek
-- {"1".."5"} karena nilai penguji disimpan per NAMA butir (spmb_students.
-- penilaian_anak_json / penilaian_ortu_json) — jadi jangan ganti `name` setelah
-- calon dinilai; yang aman diubah hanyalah teks kriteria di dalam criteria_json.
--
-- Id sengaja memakai anak_N/ortu_N (sama seperti lembaga lain): Primary Key tabel
-- ini (id, lembaga), jadi tidak bertabrakan.
--
-- Terapkan dengan:
--   npx wrangler d1 execute sipaksa --remote --file cloudflare-worker/migrations/064_rubrik_tkta.sql
-- (jangan `migrations apply`: tabel d1_migrations kosong, jadi seluruh migrasi akan
-- dijalankan ulang dari awal).

INSERT OR REPLACE INTO spmb_rubrik (id, lembaga, category, name, order_no, active, criteria_json, created_at, updated_at) VALUES
('anak_1', 'TKTA', 'anak', 'Berapa umur Ananda Sholih/Sholihah?', 1, 1,
 '{"1":"Di bawah 3 tahun; belum masuk usia TK, perlu pertimbangan khusus.","2":"3-4 tahun; di bawah usia ideal TK-A, butuh pendampingan ekstra.","3":"Tepat 4 tahun; memenuhi batas minimal TK-A.","4":"4-5 tahun; usia ideal TK-A dan sudah siap belajar dalam kelompok.","5":"5-6 tahun; usia ideal TK-B, siap langsung ikut program tahfizh TK."}',
 datetime('now'), datetime('now')),
('anak_2', 'TKTA', 'anak', 'Bagaimana tipe Ananda Sholih/Sholihah di rumah?', 2, 1,
 '{"1":"Sulit diatur; mudah emosi, melempar barang, atau justru menarik diri.","2":"Rewel dan mudah menangis; mau menurut hanya setelah dibujuk keras.","3":"Aktif wajar; mau mengikuti aturan bila diingatkan.","4":"Tenang dan penurut; mudah diarahkan, mau menunggu giliran.","5":"Ceria, sopan, mandiri; mudah dekat dengan guru dan bermain tertib dengan teman."}',
 datetime('now'), datetime('now')),
('anak_3', 'TKTA', 'anak', 'Apakah Ananda termasuk anak berkebutuhan khusus?', 3, 1,
 '{"1":"Terdiagnosis kebutuhan khusus berat; belum dapat ikut kelas reguler tanpa guru pendamping.","2":"Ada indikasi kuat (belum bicara, sangat hiperaktif, tidak menatap); perlu asesmen dan pendampingan.","3":"Hambatan ringan; masih dapat diikuti di kelas dengan perhatian tambahan.","4":"Tidak ada kebutuhan khusus; hanya perlu penyesuaian kecil di awal masuk.","5":"Perkembangan sesuai usia, tidak ada kebutuhan khusus; siap ikut kelas reguler."}',
 datetime('now'), datetime('now')),
('anak_4', 'TKTA', 'anak', 'Apakah Ananda Sholih/Sholihah suka bermain HP?', 4, 1,
 '{"1":"Sangat tergantung HP; mengamuk saat HP diambil.","2":"Sering minta HP/tablet; mau berhenti hanya bila diancam.","3":"Suka HP, tetapi mau berhenti setelah diberi batas waktu.","4":"Lebih suka bermain bersama teman; HP hanya sesekali.","5":"Tidak tertarik HP; mudah diajak mengaji dan bermain aktivitas lain."}',
 datetime('now'), datetime('now')),
('anak_5', 'TKTA', 'anak', 'Apakah Ananda Sholih/Sholihah sholat berjamaah di Masjid bersama orang tua?', 5, 1,
 '{"1":"Belum mengenal sholat; belum pernah ke masjid.","2":"Pernah ke masjid tetapi hanya bermain, belum ikut barisan jamaah.","3":"Sholat berjamaah di rumah; sesekali ikut ke masjid bersama orang tua.","4":"Rutin ke masjid bersama orang tua, masih perlu diingatkan waktunya.","5":"Rutin sholat berjamaah ke masjid bersama orang tua tanpa diminta."}',
 datetime('now'), datetime('now')),
('ortu_1', 'TKTA', 'ortu', 'Apakah orang tua mengajarkan Iqro'' di rumah?', 6, 1,
 '{"1":"Belum pernah membimbing; orang tua sendiri belum lancar membaca Iqro.","2":"Sangat jarang mendampingi; tanpa jadwal.","3":"Membimbing 1-2 kali seminggu; masih mengandalkan guru.","4":"Hampir setiap hari membimbing Iqro dan memonitor tugas dari guru.","5":"Setiap hari membimbing Iqro, mampu memeriksa bacaan, dan melanjutkan setoran di rumah."}',
 datetime('now'), datetime('now'));
