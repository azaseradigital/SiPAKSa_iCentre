# E2E — Akun & Hak Akses Satu Pintu (Tab Panel Admin)

- **Sumber kebutuhan:** Permintaan pengguna — rapikan duplikasi "Akun & Hak
  Akses" (menu sidebar `Akun Login & Hak Akses` `/user-management` terpisah dari
  tab `Akun & Hak Akses` di Panel Admin) menjadi satu pintu.
- **Perilaku yang diuji:** Tab `Akun & Hak Akses` di Panel Admin adalah
  satu-satunya pintu; rute lama `/user-management` dan tautan dari Data
  Kepegawaian diarahkan ke tab tersebut, tanpa banner/header ganda.
- **Rekomendasi:** Recommended — perubahan navigasi dan UI; alur data akun
  tidak berubah.
- **Status:** **Passed (2026-12-19)** — 9 dari 9 pemeriksaan lolos di dev lokal
  `http://localhost:8080` (Vite, kode working tree) dengan Chrome CDP 9223
  (sesi admin `Azali Abdul Ghani`, SUPER ADMIN, unit MTA). Tanpa error konsol
  dan tanpa penulisan data.

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (default port 8080, proxy `/api` ke Worker).
- Akun admin/super admin aktif untuk masuk Panel Admin.
- Browser utama yang dipakai QA (Chrome/CDP atau browser-use).

## Skenario

1. **Sidebar hanya satu pintu**
   - Buka sidebar grup "Pusat Admin" sebagai admin.
   - Pastikan hanya ada menu "Admin Panel"; menu "Akun Login & Hak Akses"
     tidak lagi tampil sebagai entri sidebar terpisah.
2. **Tab Akun & Hak Akses satu header**
   - Buka `/admin-panel` (tab default `users`).
   - Tab "Akun & Hak Akses" aktif dan menampilkan hero card
     "Akun Login & Hak Akses" + tombol aksi; banner ungu "Info Akun" sudah
     tidak muncul (tidak ada header ganda).
   - Tautan "Data Kepegawaian (TU)" di hero card tetap membuka
     `/staff-management`.
3. **Redirect rute lama**
   - Akses langsung `/user-management` atau `/admin-panel?tab=users`.
   - Keduanya berakhir di `/admin-panel?tab=users` dengan tab "Akun & Hak Akses"
     terpilih; tidak ada halaman standalone dengan header lama.
4. **Tautan dari Data Kepegawaian**
   - Buka `/staff-management`, klik "Buka Akun Login & Hak Akses →".
   - Mendarat di `/admin-panel?tab=users` dengan tab Akun & Hak Akses aktif.
5. **Regresi tab Panel Admin lain**
   - Pindah ke tab lain (mis. Master Data, Akses Menu, Statistik) tetap
     berfungsi seperti sebelumnya.

## Bukti

### 2026-12-19 — Eksekusi penuh di dev lokal: Passed (9/9)

**Lingkungan eksekusi**

- Aplikasi: `http://localhost:8080` (dev server Vite yang sudah berjalan,
  menyajikan perubahan working tree; `/api` diproksi ke Worker).
- Browser: Chrome CDP `127.0.0.1:9223`, tab baru terisolasi via
  `PUT /json/new?about:blank` + `Page.navigate` (ditutup setelah selesai; tab
  pengguna lain tidak disentuh). Viewport 1536×972 (desktop).
- Akun: sesi admin yang sudah login di Chrome tersebut, tampil sebagai
  `Azali Abdul Ghani` — badge `SUPER ADMIN`, unit `MTA`.
- Kode yang diuji belum di-commit/deploy (hanya working tree + dev server).

**Hasil per skenario**

1. **Sidebar hanya satu pintu — LULUS.** Setelah sidebar diperluas dan grup
   `Pusat Admin` di-scroll ke tampilan, terlihat `Admin Panel`,
   `Manajemen Halaqah`, `Laboratorium Face ID V.2`, `Kelola Kelas`,
   `Data Kepegawaian (TU / HRD)`, `Akun Wali Santri`, dst. Teks
   `Akun Login & Hak Akses` tidak ada di seluruh `[data-sidebar="sidebar"]`
   dan tidak ada tombol ber-`title="Akun Login & Hak Akses"`.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\satu-pintu-01b-sidebar-pusat-admin.png`
2. **Tab Akun & Hak Akses satu header — LULUS.** `/admin-panel` membuka tab
   `Akun & Hak Akses` (tombol aktif bergaya `shadow-xs`), satu `<h1>` hero
   "Akun Login & Hak Akses" + subjudul "Kelola akun pengguna…" + tombol aksi,
   teks `Info Akun` tidak muncul, tautan `💼 Data Kepegawaian (TU) →` tetap
   `href="/staff-management"`.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\satu-pintu-01-admin-panel-users.png`
3. **Redirect rute lama — LULUS.** (a) Buka `/user-management` → URL berakhir
   `/admin-panel?tab=users`, tombol aktif `Akun & Hak Akses`, hero tunggal,
   tidak ada header standalone lama, tanpa `Info Akun`. (b) Buka
   `/admin-panel?tab=users` langsung → tab `Akun & Hak Akses` aktif dengan hero
   yang sama.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\satu-pintu-02-redirect-user-management.png`
4. **Tautan dari Data Kepegawaian — LULUS.** `/staff-management` menampilkan
   tautan "Buka Akun Login & Hak Akses →" dengan `href="/admin-panel?tab=users"`;
   setelah diklik mendarat di `/admin-panel?tab=users` dengan tab
   `Akun & Hak Akses` aktif.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\satu-pintu-03-staff-management-link.png`,
     `satu-pintu-04-setelah-klik-link.png`
5. **Regresi tab Panel Admin lain — LULUS.** Klik `Master Data` → panel aktif
   menampilkan roster guru/pelanggaran (`GURU (ROSTER)…`, 4438 karakter);
   `Akses Menu` → panel "Akses Menu per Role…" (5756 karakter); `Statistik` →
   panel ringkasan poin "SEMUA WAKTU / BULAN INI / 7 HARI TERAKHIR…". Tidak ada
   error konsol (`Runtime.exceptionThrown` / `console.error` / `Log.entryAdded`)
   selama seluruh perjalanan.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\satu-pintu-05-tab-master-data.png`,
     `satu-pintu-06-tab-statistik.png`

Pemeriksaan terotomatisasi: `e2e-satu-pintu.mjs` (skrip CDP ad-hoc di folder
temp) — ringkasan `SUMMARY 9/9`, detail JSON di `satu-pintu-evidence.json`.
