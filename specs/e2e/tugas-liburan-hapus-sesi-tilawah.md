# Tugas Liburan: hapus sesi tilawah/murojaah harus benar-benar tersimpan

Status: **Passed** — 7/7 skenario lolos pada 2026-12-19 di dev lokal (Chrome CDP 9223, Super Admin, santri uji `nis_0126594802`, `2026-12`).

## Catatan eksekusi

- Agar tidak menulis ke Worker produksi (dev `docStore` default mengarah ke Worker
  remote), hanya endpoint `/api/docs/holiday_tasks*` yang dicegat lewat
  `window.fetch` test-only berbasis `localStorage` dengan semantik setara
  Worker (GET dokumen/list/prefix, PUT mengganti dokumen, PATCH deep-merge,
  DELETE). Endpoint lain (auth, daftar santri, pengaturan) hanya dibaca.
- Bukti tulisan: setiap simpan hanya menghasilkan satu `PUT` ke
  `/api/docs/holiday_tasks/nis_0126594802/2026-12/<hari>`; tidak ada `PATCH`.
  Data produksi tidak berubah.
- Artefak tangkapan layar tersimpan lokal di `scratch/` (belum di-commit).

## Defect

Di halaman Pantau Giat Santri (`/tugas-liburan`), pengguna menghapus satu sesi
Tilawah Al-Qur'an, menekan Simpan, dan dialog menampilkan pesan berhasil. Namun
setelah data dimuat ulang, sesi yang dihapus masih muncul kembali.

## Expected behavior

- Setelah sesi tilawah/murojaah dihapus dan hari disimpan, sesi tersebut tidak
  ikut tersimpan di dokumen D1 (`tilawahSesi`/`murojaahSesi` hanya memuat sesi
  terisi) dan tetap hilang setelah reload maupun pindah bulan lalu kembali.
- Menghapus sesi mereset seluruh isinya (juz, surat, ayat, halaman, keterangan)
  dan membuka kembali kunci sesi.
- Field lama satu-entri (`tilawah`/`murojaah`) dikosongkan saat simpan sehingga
  fallback pembaca tidak menghidupkan kembali sesi yang dihapus.
- Statistik halaman dan status hari mengikuti sesi terisi tanpa menghitung ganda
  data lama + sesi.
- Penghapusan data di luar rentang tanggal dan sinkronisasi Mootabaah memuat
  ulang tampilan langsung setelah selesai.

## Recommendation

Recommended — memperbaiki alur utama simpan jurnal liburan yang hanya bisa
dibuktikan penuh di browser.

## Environment

- Dev lokal `http://localhost:8080` (`npm run dev`, proxy `/api` ke Worker).
- Data `holiday_tasks` bulan aktif dan `settings/holiday_tasks`.

## Prerequisites

- Akun guru/admin yang dapat membuka Pantau Giat Santri dan mengedit tugas
  liburan satu santri.
- Santri dengan minimal satu hari berisi sesi Tilawah atau Murojaah (bisa
  disiapkan lewat UI dengan mengisi sesi lalu menyimpan).

## Scenarios

1. Buka `/tugas-liburan`, pilih santri dan bulan yang punya sesi Tilawah terisi.
   - Harapan: kartu menampilkan sesi terisi (mis. Sesi Subuh, Juz 30, Al-Qari'ah).
2. Buka edit hari, tekan Hapus pada sesi Tilawah tersebut, lalu Simpan.
   - Harapan: dialog menutup dengan toast sukses; kartu langsung tidak lagi
     menampilkan sesi itu tanpa reload manual.
3. Muat ulang halaman, lalu pindah bulan dan kembali.
   - Harapan: sesi yang dihapus tetap tidak muncul.
4. Ulangi langkah 2-3 untuk sesi Murojaah.
   - Harapan: sesi murojaah yang dihapus juga tetap hilang setelah reload.
5. Hapus sesi Tilawah yang terakhir pada satu hari (semua sesi kosong), simpan,
   lalu buka ulang edit hari tersebut.
   - Harapan: tidak ada sesi yang muncul kembali; blok tilawah kembali kosong.
6. Buka tampilan rekap semua santri setelah penghapusan.
   - Harapan: statistik hari terisi dan total halaman tilawah tidak menghitung
     sesi yang sudah dihapus.
7. Regresi: isi sesi baru (Tilawah dan Murojaah) lalu simpan dan reload.
   - Harapan: sesi baru tersimpan utuh (juz, surat, ayat, halaman, keterangan)
     dan statistik bertambah sesuai sesi terisi.

## Evidence — 2026-12-19

Lingkungan: `http://localhost:8080/tugas-liburan?mode=card` (Vite dev lokal),
Chrome 9223, akun Super Admin, bulan `2026-12`, santri `nis_0126594802`
(Aaisy Tsabitah Ramadhani, 8D SMPITA). Fixture awal: hari 15 berisi 2 sesi
Tilawah (Subuh & Dhuha) + 1 sesi Murojaah (Subuh); hari 16 berisi data lama
satu-entri `tilawah` (Subuh).

1. **Tampilan awal sesi terisi** — Kartu hari 15 menampilkan Tilawah Subuh & Dhuha
   serta Muroja'ah Subuh; hari 16 menampilkan Tilawah Subuh (data lama).
   Statistik menampilkan Tilawah 2/19 hari (2.1 halaman) dan Muroja'ah 1/19 hari
   (0.8 halaman). Bukti: `scratch/_e2e_phase1.png`. Status: **Passed**.
2. **Hapus sesi Tilawah Subuh hari 15 lalu Simpan** — Konfirmasi
   "Hapus data Tilawah Sesi Subuh?", ringkasan berubah menjadi TILAWAH 1 sesi,
   klik "Simpan Kegiatan" menutup dialog dengan toast
   "Sukses Berhasil memperbarui data tanggal 15 Desember 2026.". Log jaringan:
   hanya `PUT nis_0126594802/2026-12/15`; body `tilawahSesi` hanya berisi kunci
   `dhuha`, field lama `tilawah` kosong. Kartu langsung diperbarui tanpa reload
   (Tilawah Subuh hilang, Murojaah Subuh + Tilawah Dhuha tetap ada).
   Bukti: `scratch/_e2e_after_delete_subuh.png`. Status: **Passed**.
3. **Reload lalu pindah bulan dan kembali** — Reload tidak memicu penulisan
   (0 non-GET); hari 15 tetap memuat Dhuha dan tidak memuat sesi Subuh yang
   dihapus. Pindah ke Januari 2027 lalu kembali ke Desember 2026 menampilkan
   kartu hari 15 yang identik. Bukti: `scratch/_e2e_s3_reload.png`.
   Status: **Passed**.
4. **Hapus sesi Murojaah Subuh hari 15 lalu reload** — Satu `PUT` dengan
   `murojaahSesi: {}`, `tilawahSesi` tetap `["dhuha"]`, field lama `murojaah`
   kosong. Setelah reload kartu hari 15 tidak lagi memuat Muroja'ah.
   Status: **Passed**.
5. **Hapus sesi Tilawah terakhir + data lama** — Menghapus Tilawah Dhuha
   (sesi terakhir) menghasilkan `PUT` dengan `tilawahSesi: {}` dan legacy
   kosong; setelah reload hari 15 menampilkan "Belum ada catatan tilawah,
   muroja'ah, atau ziyadah" dan membuka ulang edit menampilkan 6 blok Tilawah
   kosong (tidak ada Juz). Data lama hari 16 juga terhapus lewat `PUT` dengan
   `tilawahSesi: {}` + legacy kosong; setelah reload tidak ada Tilawah.
   Status: **Passed**.
6. **Rekap Keseluruhan & statistik setelah penghapusan** — Tab "Rekap
   Keseluruhan" termuat tanpa penulisan. Sebelum menambah sesi, baris santri
   uji: `1 Aaisy Tsabitah Ramadhani NISN: 0126594802 8D SMPITA Non Asrama 2% 6%
   6/95 kali — — — 0 Hari 1 Hari 1 Hari` (tidak ada Juz/halaman dari sesi yang
   dihapus). Statistik individu: Keaktifan Tilawah 0% (0/19 hari), Muroja'ah 0%
   (0/19 hari), blok Total Halaman Quran tidak tampil. Bukti:
   `scratch/_e2e_s6_stats.png`, `scratch/_e2e_s6_rekap.png`. Status: **Passed**.
7. **Regresi tambah sesi baru lalu simpan & reload** — Mengisi Tilawah Sesi
   Subuh (Juz 30, Al-Qari'ah, ayat 1–5, hal 600–600) dan Murojaah Sesi Subuh
   (Juz 29, Al-Mulk, ayat 1–10, hal 562–562, keterangan "Lancar") membuat
   ringkasan "TILAWAH 1 sesi / MUROJA'AH 1 sesi". Simpan hanya mengirim satu
   `PUT` yang memuat kedua sesi utuh, legacy kosong, sholat dan verifikasi
   (wali & guru) tetap. Setelah reload kartu menampilkan
   `Tilawah Juz 30 - Surat Al-Qari'ah - ayat 1 - s.d 5 (Qobla Shubuh)` dan
   `Muroja'ah Juz 29 - Surat Al-Mulk - ayat 1 - s.d 10 (Lancar)`; statistik
   Keaktifan Tilawah 5% (1/19 hari), Muroja'ah 5% (1/19 hari), Total Halaman
   Quran 0.5 tilawah + 0.8 murojaah = 1.3 halaman. Rekap kembali menampilkan
   `Juz 30 1.0 hal` dan `Juz 29 1.0 hal` (estimasi sederhana tabel rekap).
   Bukti: `scratch/_e2e_s7_added.png`, `scratch/_e2e_s7_rekap.png`.
   Status: **Passed**.

### Temuan

- Tidak ada exception runtime. Satu `console.error` React (dev-only) muncul:
  `validateDOMNesting: <button> cannot appear as a descendant of <button>` dari
  tombol `Kunci`/`Hapus` di dalam tombol header sesi pada `TugasLiburanPage.tsx`.
  Ini peringatan markup lama (bukan regresi perbaikan ini) dan tidak
  mempengaruhi fungsi; sebaiknya dirapikan di tugas terpisah.
- Ekspor PDF/Excel Rekap tidak diuji dalam run ini (di luar cakupan skenario).
- Verifikasi memakai mock `/api/docs/holiday_tasks*` test-only agar tidak
  menulis ke Worker produksi; semantik PUT/PATCH/DELETE mengikuti kontrak
  Worker yang dibaca dari `cloudflare-worker/src/routes/app-docs.ts`.
