-- ============================================================================
-- DRAF LAPIS 3, 4, 5 — KEAKTIFAN GURU TAHFIZH  (belum dijalankan ke D1)
-- Nomor migrasi usulan: cloudflare-worker/migrations/058_keaktifan_guru_tahfizh.sql
-- Nama usulan untuk job: cloudflare-worker/src/routes/tahfizh-keaktifan.ts
--
-- Prinsip yang dipegang seluruh tabel di bawah:
--   1. Angka pembinaan harus bisa direproduksi 6 bulan kemudian, bukan dihitung
--      ulang dari API eksternal yang bisa berubah/mati (lihat lapis 4).
--   2. Guru tidak boleh tertuduh oleh aturan yang tidak bisa diaudit: setiap
--      hari yang TIDAK dihitung wajib punya baris penyebabnya (libur Kepsek,
--      pengecualian disetujui, atau halaqah libur).
--   3. Yang menyetujui pengecualian adalah Kepala Sekolah, bukan Kabid Tahfizh
--      dan bukan guru itu sendiri. Aturan ini TIDAK bisa ditegakkan lewat CHECK
--      lintas tabel — Worker yang wajib memeriksa (dicatat di tiap tabel).
-- ============================================================================

-- ─── LAPIS 3a. KALENDER HARI WAJIB ───────────────────────────────────────────
-- Penentu penyebut persentase. Hari ini penyebutnya "jumlah tanggal yang muncul
-- di data setoran" (TahfizhTeacherStatsModal.tsx:571) sehingga bulan sepi data
-- membuat semua guru tampak rajin.
--
-- Aturan perhitungan satu hari untuk satu guru:
--   wajib = (jadwal halaqahnya aktif di hari itu)
--           AND NOT (libur pada cakupan pondok/lembaga/halaqah)
--           AND NOT (pengecualian guru yang sudah DISSETUJUI)
CREATE TABLE IF NOT EXISTS halaqah_hari_wajib (
  halaqah_group_id TEXT NOT NULL,           -- id dari halaqah_groups
  hari             INTEGER NOT NULL CHECK (hari BETWEEN 0 AND 6), -- 0=Minggu, waktu lokal
  wajib            INTEGER NOT NULL DEFAULT 1 CHECK (wajib IN (0,1)),
  keterangan       TEXT,
  updated_at       TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (halaqah_group_id, hari)
);

-- ─── LAPIS 3a-bis. HARAPAN KEGIATAN PER HARI ─────────────────────────────────
-- Peraturan pondok (Kabid Tahfizh, 2026-10-15). Ini mengubah bentuk laporan
-- secara mendasar: yang dinilai bukan "ada baris input" tapi "kegiatan yang
-- diharapkan hari itu tercatat".
--
--   SDITA / SMPITA / SMAITA
--     Senin  : Ujian pekanan hafalan LAMA (muroja'ah)   -> bukan hari ziyadah
--     Sel-Rab-Kam : aktif ZIYADAH (setoran hafalan baru)
--     Jumat  : Ujian pekanan hafalan BARU (yang disetor Selasa-Kamis)
--     Sabtu, Ahad : libur halaqah
--   MTA
--     Senin-Jumat : setoran (ziyadah/muroja'ah harian)
--     Sabtu, Ahad : libur halaqah
--   Tasmi': tidak punya hari khusus -> terjadi pada hari apa pun santri
--     menyelesaikan 1 surah / 1 juz, jadi TIDAK dihitung sebagai harapan
--     harian dan tidak boleh membuat guru tampak bolong.
--
-- Konsekuensi yang harus disadari: guru yang tidak mengisi APA pun pada hari
-- Selasa tapi mengisi ujian pekanan pada Senin tidak bisa disamakan dengan
-- guru yang bolong dua-duanya. Karena itu snapshot (lapis 4) menyimpan angka
-- PER JENIS kegiatan, bukan satu total.
CREATE TABLE IF NOT EXISTS harapan_harian (
  lembaga    TEXT NOT NULL,                 -- SDITA/SMPITA/SMAITA/MTA
  hari       INTEGER NOT NULL CHECK (hari BETWEEN 0 AND 6), -- 0=Minggu
  kegiatan   TEXT NOT NULL CHECK (kegiatan IN
              ('ziyadah','ujian_pekanan_hafalan_lama','ujian_pekanan_hafalan_baru',
               'setoran_harian','tidak_wajib')),
  keterangan TEXT,
  PRIMARY KEY (lembaga, hari, kegiatan)
);

-- Isian aturan di atas. Belum dijalankan.
INSERT OR IGNORE INTO harapan_harian (lembaga, hari, kegiatan, keterangan) VALUES
  ('SDITA',  1, 'ujian_pekanan_hafalan_lama', 'Ujian pekanan hafalan lama'),
  ('SDITA',  2, 'ziyadah',               'Ziyadah'),
  ('SDITA',  3, 'ziyadah',               'Ziyadah'),
  ('SDITA',  4, 'ziyadah',               'Ziyadah'),
  ('SDITA',  5, 'ujian_pekanan_hafalan_baru', 'Ujian pekanan hafalan baru (setoran Sel-Kam)'),
  ('SDITA',  6, 'tidak_wajib',           'Libur halaqah'),
  ('SDITA',  0, 'tidak_wajib',           'Libur halaqah'),
  ('SMPITA', 1, 'ujian_pekanan_hafalan_lama', 'Ujian pekanan hafalan lama'),
  ('SMPITA', 2, 'ziyadah',               'Ziyadah'),
  ('SMPITA', 3, 'ziyadah',               'Ziyadah'),
  ('SMPITA', 4, 'ziyadah',               'Ziyadah'),
  ('SMPITA', 5, 'ujian_pekanan_hafalan_baru', 'Ujian pekanan hafalan baru (setoran Sel-Kam)'),
  ('SMPITA', 6, 'tidak_wajib',           'Libur halaqah'),
  ('SMPITA', 0, 'tidak_wajib',           'Libur halaqah'),
  ('SMAITA', 1, 'ujian_pekanan_hafalan_lama', 'Ujian pekanan hafalan lama'),
  ('SMAITA', 2, 'ziyadah',               'Ziyadah'),
  ('SMAITA', 3, 'ziyadah',               'Ziyadah'),
  ('SMAITA', 4, 'ziyadah',               'Ziyadah'),
  ('SMAITA', 5, 'ujian_pekanan_hafalan_baru', 'Ujian pekanan hafalan baru (setoran Sel-Kam)'),
  ('SMAITA', 6, 'tidak_wajib',           'Libur halaqah'),
  ('SMAITA', 0, 'tidak_wajib',           'Libur halaqah'),
  ('MTA',    1, 'setoran_harian',        'Setoran Senin-Jumat'),
  ('MTA',    2, 'setoran_harian',        'Setoran'),
  ('MTA',    3, 'setoran_harian',        'Setoran'),
  ('MTA',    4, 'setoran_harian',        'Setoran'),
  ('MTA',    5, 'setoran_harian',        'Setoran'),
  ('MTA',    6, 'tidak_wajib',           'Libur halaqah'),
  ('MTA',    0, 'tidak_wajib',           'Libur halaqah');

-- Dari mana angka TIAP kegiatan diambil (audit 2026-10-15, query baca-saja ke D1):
--   ziyadah / muroja'ah  -> API Mootabaah (/api/setoran, /api/murojaah). Tidak ada
--                            riwayat di D1, makanya perlu snapshot lapis 4.
--   ujian_pekanan_*      -> SUDAH ADA di D1 tabel sesi_ujian. Ini temuan penting:
--                            2 dari 5 hari wajib (Senin & Jumat) tidak bergantung
--                            pada API eksternal sama sekali.
--                              'Pekanan (Hafalan Baru)'   781 baris, 2026-09-14 s/d 10-15
--                              'Pekanan'                  665 baris, 2026-07-27 s/d 09-11
--                              'Pekanan (Hafalan Lama)'   570 baris, 2026-09-14 s/d 10-13
--                            Nama jenisnya TIDAK konsisten (ejaan pondok "Pekanan",
--                            bukan "Peqaan"/"Tasmik"), jadi aturan normalisasinya:
--                              WHERE tipe_ujian LIKE 'Pekanan%'
--                              AND status/selesai_at terisi
--                        Tiga varian, dan cara menggabungkannya:
--                          'Pekanan (Hafalan Lama)' -> ujian_pekanan_hafalan_lama
--                          'Pekanan (Hafalan Baru)' -> ujian_pekanan_hafalan_baru
--                          'Pekanan' (label lama, berhenti dipakai 2026-09-14 saat
--                          dibagi dua) -> DITENTUKAN dari hari WIB tanggalnya,
--                          karena aturan pondok mengikat jenis ke hari:
--                            hari=1 (Senin) -> hafalan lama   (280 baris ada di Senin)
--                            hari=5 (Jumat) -> hafalan baru   (275 baris ada di Jumat)
--                            hari lain      -> 'ujian_pekanan' tanpa rincian hari,
--                              dihitung sebagai TERPENUHI tapi jenisnya dicatat apa
--                              adanya (26 baris: Selasa 16, Ahad 6, Sabtu 2, Rabu 1,
--                              Kamis 1).
--                        Distribusi hari sudah diperiksa dan SECARA BESAR cocok
--                        dengan aturan: Hafalan Lama 460 dari 498 baris ada di Senin,
--                        Hafalan Baru 325 ada di Jumat. TAPI ada 305 baris "Hafalan
--                        Baru" yang justru tercatat di hari Senin dan 24 di Sabtu —
--                        artinya pondok memang menguji dua-duanya di Senin, atau
--                        jenisnya dipilih longgar. Konsekuensi untuk penilaian:
--                        JANGAN menghukum guru karena jenisnya tidak cocok dengan
--                        hari. Hari itu dinilai TERPENUHI kalau ada kegiatan ujian
--                        pekanan apa pun; kecocokan jenis-vs-hari disimpan di kolom
--                        sendiri (sesuai_aturan) supaya laporan bisa membedakan
--                        "bolong" dari "terisi tapi tidak sesuai jadwal" tanpa
--                        membuat guru tertuduh oleh aturan yang longgar di lapangan.
--                        Catatan: 0 dari 1.743 baris pekanan pindah
--                        tanggal antara UTC dan WIB (ujian berlangsung pagi/siang WIB),
--                        TAPI job tetap wajib mengkonversi ke WIB dulu sebelum
--                        mengambil tanggal dan hari — jangan mengulang bug
--                        kunci-tanggal-absensi (00:00-06:59 WIB = sehari lebih awal).
--                        Lembaga tiap baris ujian: sesi_ujian TIDAK punya kolom
--                        lembaga, tapi santri_id-nya joins ke students.tingkat yang
--                        isinya sudah label lembaga (SDITA 890 / SMPITA 302 / SMAITA
--                        102 / MTA 26). 1.918 dari 2.016 baris pekanan (95%)
--                        ketemu santrinya; 98 sisanya dicatat tak_terpasangkan,
--                        bukan dipaksa masuk salah satu guru.
--   tasmi'                -> TIDAK ada sumbernya. Tidak ada satu pun tipe_ujian
--                            "Tasmi"/"Tasmik" di D1 dan Mootabaah tidak punya
--                            endpoint tasmi'. Jadi entri_tasmi dibiarkan 0 dengan
--                            sumber 'belum_ada' dan TIDAK pernah dinilai.
--   ujian lain (bukan harapan harian, tetap disimpan sebagai bukti kerja):
--                            'Kenaikan Juz' 405, 'PTS 1' 2.795, 'PAS 2' 2.242,
--                            'Akhir' 810, 'Ujian Marhalah' 48, dll.

CREATE TABLE IF NOT EXISTS hari_libur (
  id            TEXT PRIMARY KEY,
  tanggal       TEXT NOT NULL,              -- YYYY-MM-DD, hari lokal (JANGAN toISOString().slice)
  cakupan       TEXT NOT NULL CHECK (cakupan IN ('pondok','lembaga','halaqah')),
  -- kunci: '' untuk pondok, kode lembaga (SDITA/SMPITA/SMAITA/MTA), atau id halaqah
  kunci         TEXT NOT NULL DEFAULT '',
  jenis         TEXT NOT NULL DEFAULT 'libur' CHECK (jenis IN ('libur','libur_halaqah','ujian','tahun_ajaran_baru')),
  keterangan    TEXT NOT NULL,
  -- Penetap: Kepala Sekolah (peraturan pondok 2026-10-15).
  -- Worker menolak POST bila peran penulis bukan kepala_sekolah/admin.
  ditetapkan_oleh TEXT NOT NULL,
  ditetapkan_nama TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_hari_libur ON hari_libur(tanggal, cakupan, kunci);
CREATE INDEX IF NOT EXISTS idx_hari_libur_tanggal ON hari_libur(tanggal);

-- ─── LAPIS 3b. PENGECUALIAN GURU (sakit/izin/tugas/cuti) ─────────────────────
CREATE TABLE IF NOT EXISTS guru_pengecualian (
  id              TEXT PRIMARY KEY,
  staff_id        TEXT NOT NULL,
  tanggal_mulai   TEXT NOT NULL,
  tanggal_akhir   TEXT,                     -- NULL = satu hari (sama dengan mulai)
  jenis           TEXT NOT NULL CHECK (jenis IN ('sakit','izin','tugas_luar','cuti','mengajar_di_luar_jadwal','lain')),
  alasan          TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'diajukan'
                  CHECK (status IN ('diajukan','disetujui','ditolak','dibatalkan')),
  diajukan_oleh   TEXT NOT NULL,            -- biasanya = staff_id; boleh wakil kalau guru tanpa HP
  diajukan_pada   TEXT NOT NULL DEFAULT (datetime('now')),
  -- WAJIB diisi Kepala Sekolah. Worker menolak bila:
  --   disetujui_oleh = diajukan_oleh  (tidak bisa menyetujui dirinya sendiri), ATAU
  --   peran disetujui_oleh bukan kepala_sekolah.
  disetujui_oleh  TEXT,
  disetujui_nama  TEXT,
  disetujui_pada  TEXT,
  catatan_kepsek  TEXT,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_guru_pengecualian ON guru_pengecualian(staff_id, status, tanggal_mulai);

-- ─── LAPIS 2 (diperlukan lapis 4). JEJAK PEMBUKA APLIKASI ────────────────────
-- Aturan pondok: input wajib oleh guru yang bersangkutan. Yang bisa dibuktikan
-- HARI INI hanyalah "halaqah terisi" karena payload setoran hanya memuat
-- guruHalaqoh milik profil santri dan API Mootabaah dijaga SATU X-API-Key
-- bersama (mootabaahService.ts:9-15) — bukan identitas penulis.
-- SSO Worker (/api/sso/mootabaah) sudah tahu siapa yang minta token, jadi
-- catatan ini cukup ditulis di sisi kita, tanpa mengubah aplikasi Mootabaah.
--
-- Batas jujur: tabel ini membuktikan "guru pernah membuka aplikasi", bukan
-- "guru inilah yang mengetik baris X". Untuk bukti kedua tetap perlu satu
-- kolom diisi_oleh_uid di sisi Mootabaah (lapis lanjutan, proyek lain).
CREATE TABLE IF NOT EXISTS akses_oleh_pengguna (
  id           TEXT PRIMARY KEY,
  staff_id     TEXT,
  uid          TEXT,
  email        TEXT,
  tujuan       TEXT NOT NULL DEFAULT 'mootabaah',
  -- worker menyimpan waktu server, bukan waktu klien, supaya tidak bisa dimanipulasi
  terjadi_pada TEXT NOT NULL DEFAULT (datetime('now'))
  -- IP/UA sengaja TIDAK disimpan: tidak diperlukan untuk penilaian keaktifan, dan
  -- menyimpan jejak jaringan staf tanpa keperluan adalah risiko yang tidak ada gunanya.
);
CREATE INDEX IF NOT EXISTS idx_akses_staff_hari ON akses_oleh_pengguna(staff_id, terjadi_pada);

-- ─── LAPIS 4. SNAPSHOT HARIAN (arsip yang tidak bisa berubah) ────────────────
-- Ditulis oleh cron yang sudah ada (wrangler.toml crons=["0 20 * * *"] = 03:00 WIB,
-- index.ts:788 scheduled(), saat ini hanya memanggil performHijrahSync).
-- Ini yang membuat laporan Oktober Anda masih terbaca identik di bulan April:
-- agregat dibekukan per hari, bukan dihitung dari API hidup tiap kali dibuka.
-- Cron jam 03:00 WIB = 20:00 UTC: job menghitung HARI SEBELUMNYA (hari sudah
-- tertutup), jadi tidak pernah balapan dengan guru yang masih menyetor malam itu.
CREATE TABLE IF NOT EXISTS guru_tahfizh_harian (
  staff_id          TEXT NOT NULL,
  tanggal           TEXT NOT NULL,          -- YYYY-MM-DD hari lokal (yang dinilai)
  lembaga           TEXT,                   -- SDITA/SMPITA/SMAITA/MTA (label, bukan FK)
  halaqah_group_ids TEXT,                   -- JSON array, snapshot pemetaan saat itu
  hari_wajib        INTEGER NOT NULL DEFAULT 1 CHECK (hari_wajib IN (0,1)),
  alasan_bukan_wajib TEXT,                  -- 'libur_pondok'|'libur_lembaga'|'pengecualian'|'hari_tidak_wajib'|NULL
  pengecualian_id   TEXT,
  -- Yang diharapkan hari itu menurut harapan_harian (bisa >1 kalau satu guru
  -- membina halaqah di dua lembaga), disimpan sebagai teks agar arsip tidak
  -- berubah kalau aturan harian nanti direvisi.
  harapan          TEXT,                    -- mis. 'ziyadah' | 'ujian_pekanan_hafalan_lama'
  -- Angka PER JENIS. Ini yang membedakan "bolong setoran" dari "bolong ujian".
  entri_ziyadah     INTEGER NOT NULL DEFAULT 0,
  entri_murojaah    INTEGER NOT NULL DEFAULT 0,
  -- Sumber ujian pekanan = D1 sesi_ujian (lihat catatan harapan_harian), BUKAN Mootabaah.
  entri_ujian_lama  INTEGER NOT NULL DEFAULT 0,   -- Senin, dan 'Pekanan' berhari Senin
  entri_ujian_baru  INTEGER NOT NULL DEFAULT 0,   -- Jumat, dan 'Pekanan' berhari Jumat
  entri_ujian_pekanan_tanpa_hari INTEGER NOT NULL DEFAULT 0, -- 'Pekanan' di hari lain: tetap bukti kerja
  entri_ujian_lain  INTEGER NOT NULL DEFAULT 0,   -- Kenaikan Juz/PTS/PAS/Marhalah: informatif, tidak dinilai
  entri_tasmi       INTEGER NOT NULL DEFAULT 0,   -- belum ada sumbernya; jangan pernah dinilai
  entri             INTEGER NOT NULL DEFAULT 0,   -- total semua jenis
  -- 1 = harapan hari itu terisi. 0 = hari wajib tapi tidak ada kegiatan.
  -- NULL = belum bisa dinilai (sumber belum ada / data lama).
  terpenuhi         INTEGER,
  -- 1 = yang tercatat memang jenis yang diharapkan hari itu.
  -- 0 = ada kegiatan, tapi jenisnya bukan yang dijadwalkan (mis. ujian hafalan
  --     baru diselenggarakan hari Senin, atau ziyadah masuk hari Senin).
  -- Dipisah dari `terpenuhi` karena aturan hari-vs-jenis masih longgar di
  -- lapangan; angka ini dipakai untuk menata jadwal, BUKAN untuk menegur guru.
  sesuai_aturan     INTEGER,
  -- 1 = penguji pada baris ujian = guru yang pemetaan halaqahnya mengikat santri itu.
  -- 0 = berbeda. NULL = tidak bisa dinilai. Selisih inilah bahan "sanggahan" lapis 5:
  -- "saya yang menguji, santri itu cuma tercatat di halaqah guru lain".
  atribusi_sesuai   INTEGER,
  santri_ujian_tak_terpasangkan INTEGER NOT NULL DEFAULT 0, -- baris ujian yang santrinya tidak ketemu
  santri_terinput   INTEGER NOT NULL DEFAULT 0,
  santri_binaan     INTEGER NOT NULL DEFAULT 0,   -- denominator "cakupan"
  sumber_data       TEXT NOT NULL DEFAULT 'mootabaah_api', -- 'mootabaah_api'|'snapshot_lama'
  sumber_ujian      TEXT NOT NULL DEFAULT 'd1_sesi_ujian', -- 'd1_sesi_ujian'|'snapshot_lama'
  sumber_tasmi      TEXT,                        -- 'belum_ada' selama tidak ada sumber
  login_ada         INTEGER,                -- NULL = belum diketahui (data lama)
  sumber_login      TEXT,                   -- 'akses_log'|'staff_attendance'|NULL
  -- Deteksi telat/susulan TANPA mengubah Mootabaah: tanggal baris dilihat untuk
  -- pertama kali di snapshot mana. Selisihnya = umur input.
  pertama_kali_dilihat TEXT NOT NULL DEFAULT (datetime('now')),
  dihitung_pada     TEXT NOT NULL,
  PRIMARY KEY (staff_id, tanggal)
);
CREATE INDEX IF NOT EXISTS idx_tth_tanggal ON guru_tahfizh_harian(tanggal, hari_wajib);
CREATE INDEX IF NOT EXISTS idx_tth_staff ON guru_tahfizh_harian(staff_id, tanggal);

-- Aturan tulis job (catatan untuk implementasi, BUKAN SQL):
--   a) Baris lama TIDAK PERNAH kehilangan pertama_kali_dilihat:
--        ON CONFLICT(staff_id,tanggal) DO UPDATE SET
--          pertama_kali_dilihat = COALESCE(guru_tahfizh_harian.pertama_kali_dilihat, excluded.pertama_kali_dilihat),
--          ... kolom angka = excluded
--   b) Kalau API Mootabaah gagal/401, job menulis baris dengan entri = nilai
--      snapshot terakhir (bukan 0) DAN sumber = 'snapshot_lama', supaya
--      kegagalan jaringan tidak pernah menjatuhkan peringkat guru siapa pun.
--      Ini penting: tanpa aturan ini, satu hari API mati = semua guru tampak
--      malas, dan Anda akan menegur orang yang salah.
--   c) Baris dibuat UNTUK SEMUA guru di roster, termasuk yang entri = 0.
--      Inilah yang menghasilkan daftar "tidak pernah input" — hari ini guru
--      tanpa data tidak muncul sama sekali.
--   d) Dua lapis penilaian, supaya tidak ada guru yang tertuduh oleh aturan yang
--      di lapangan masih longgar:
--      `terpenuhi` = harapan_harian hari itu terisi APA pun:
--        ziyadah                    -> entri_ziyadah > 0
--        setoran_harian (MTA)       -> entri_ziyadah + entri_murojaah > 0
--        ujian_pekanan_hafalan_*    -> entri_ujian_lama + entri_ujian_baru
--                                      + entri_ujian_pekanan_tanpa_hari > 0
--      `sesuai_aturan` = hanya jenis yang memang dijadwalkan hari itu:
--        Senin  -> entri_ujian_lama > 0
--        Jumat  -> entri_ujian_baru > 0
--      Ranking pembinaan memakai `terpenuhi`. `sesuai_aturan` dipakai Kabid untuk
--      menata ulang jadwal, bukan untuk menegur.
--      Satu guru boleh punya 2 harapan (membina halaqah di 2 lembaga); tersimpan
--      sebagai teks di kolom `harapan` supaya arsip lama tidak berubah kalau
--      aturan hari direvisi.
--   e) Jangan pernah menulis "tidak terpenuhi" untuk jenis yang sumbernya belum
--      ada (tasmi'). NULL, bukan 0.

-- ─── LAPIS 4b. LANGKAH KECIL DI SISI UJIAN (draf, migrasi terpisah) ──────────
-- Ujian pekanan sudah tercatat di D1, tapi penandatangan/penguji hanya teks bebas
-- (routes/sesi-ujian.ts:199-200 menulis body.examiner_name ?? null, body.penguji
-- ?? null tanpa staff id). Akibatnya, sama seperti setoran Mootabaah, kita tidak
-- bisa membuktikan "guru inilah yang menguji".
--
-- Audit 2026-10-15 atas 30 nama penguji pekanan teratas menegaskan ini bukan
-- masalah kecil (angka = jumlah baris ujian atas nama teks itu):
--   'Hasna' (26) vs 'Hasna Luthfiyyah' (24) = satu orang, dua string.
--   'Desi Sandra, A.Md.' (238) memang ada di roster (guru_tahfidz SDITA,
--     id -OviMmtOV8pr1zSzWDWV) tapi assigned_halaqah_ids_json = NULL, jadi 238
--     ujian yang dia kerjakan TIDAK terlihat oleh ranking berbasis halaqah sama
--     sekali — ini contoh guru rajin yang hari ini tampak tidak ada.
--   'Nur Azizah' (133) TIDAK ADA di authorized_staff (130 baris) sama sekali,
--     padahal dia menguji lewat aplikasi.
--   'Desi Maulina, S.Kom' (10) = guru_tahfidz SMPITA id ustadzah_010, juga tanpa
--     pemetaan halaqah.
--
-- Yang diusulkan (aditif, tidak menghapus teks lama — teks tetap dipakai kalau
-- staff id kosong, supaya nilai historis tidak rusak):
--   ALTER TABLE sesi_ujian ADD COLUMN penguji_staff_id TEXT;
--   ALTER TABLE sesi_ujian ADD COLUMN penguji_uid TEXT;
-- dan di UI input ujian: ganti isian nama penguji menjadi dropdown staf yang
-- menyalin penguji_staff_id, dengan nilai awal dari akun yang login (bukan
-- diketik tangan). Ini satu-satunya cara laporan keaktifan Senin/Jumat bisa
-- menyebut orang, bukan hanya nama.
-- Sementara kolom itu kosong, penguji dicocokkan lewat guru_nama_alias (draf-057)
-- dan ketidakcocokan muncul di atribusi_sesuai, bukan diam-diam dianggap benar.

-- ─── LAPIS 5. TINDAK LANJUT PEMBINAAN + HAK SANGGAH ─────────────────────────
CREATE TABLE IF NOT EXISTS guru_tindakan (
  id             TEXT PRIMARY KEY,
  staff_id       TEXT NOT NULL,
  periode_bulan  TEXT NOT NULL,             -- YYYY-MM, periode yang dinilai
  tingkat        TEXT NOT NULL CHECK (tingkat IN ('pengingat','teguran_lisan','teguran_tertulis','pembinaan','sk')),
  status         TEXT NOT NULL DEFAULT 'draf'
                 CHECK (status IN ('draf','disahkan','sudah_disampaikan','selesai','sanggahan_diterima')),
  -- Bukti dibekukan pada saat surat dibuat. Angka bisa berubah kalau surat
  -- dibaca ulang tahun depan, dan itu menghancurkan nilai suratnya.
  bukti_json     TEXT NOT NULL,             -- tabel tanggal bolong + angka + sumber
  -- Rujukan ke dokumen yang sudah ada di sistem (tidak membuat alur surat baru):
  --   internal_memos (kop per lembaga + TTD + stempel) atau surat_resmi
  --   surat_resmi sudah punya ref_table/ref_id untuk pola ini (migrasi 030)
  memo_id        TEXT,
  surat_id       TEXT,
  dibuat_oleh    TEXT NOT NULL,
  dibuat_pada    TEXT NOT NULL DEFAULT (datetime('now')),
  disampaikan_pada TEXT,
  disahkan_oleh  TEXT,
  disahkan_pada  TEXT,
  catatan        TEXT
);
CREATE INDEX IF NOT EXISTS idx_guru_tindakan_staff ON guru_tindakan(staff_id, periode_bulan);

CREATE TABLE IF NOT EXISTS guru_sanggahan (
  id             TEXT PRIMARY KEY,
  tindakan_id    TEXT NOT NULL,
  staff_id       TEXT NOT NULL,
  isi            TEXT NOT NULL,
  diajukan_pada  TEXT NOT NULL DEFAULT (datetime('now')),
  status         TEXT NOT NULL DEFAULT 'terbuka' CHECK (status IN ('terbuka','diterima','ditolak')),
  -- Kalau diterima, penyebabnya dicatat supaya bulan depan jenis koreksinya jelas
  -- (kesalahan pemetaan nama? libur belum tercatat? API mati?) dan tidak berulang.
  hasil_jenis    TEXT CHECK (hasil_jenis IS NULL OR hasil_jenis IN
                  ('salah_pemetaan_nama','libur_belum_dicatat','pengecualian_belum_sah','data_hilang','bukan_guru_tahfizh','lain')),
  ditangani_oleh TEXT,
  ditangani_pada TEXT,
  catatan_penanganan TEXT
);
CREATE INDEX IF NOT EXISTS idx_guru_sanggahan_status ON guru_sanggahan(status, diajukan_pada);

-- ─── CONTOH ISIAN AWAL (JANGAN JALANKAN — hanya menunjukkan bentuk data) ─────
-- Hari wajib standar MTA 7 hari, SDITA/SMPITA/SMAITA libur Ahad:
-- INSERT INTO halaqah_hari_wajib (halaqah_group_id, hari, wajib, keterangan)
--   VALUES ('<id grup MTA>', 0, 1, 'setoran pagi'), ..., (0, 0, 'libur Ahad');
-- Libur pondok ditetapkan Kepsek:
-- INSERT INTO hari_libur (id, tanggal, cakupan, kunci, jenis, keterangan, ditetapkan_oleh, ditetapkan_nama)
--   VALUES (lower(hex(randomblob(8))), '2026-10-20', 'pondok', '', 'libur',
--           'Libur Maulid', '<uid kepsek>', 'Ustadz Ali Agustian Bahri');
