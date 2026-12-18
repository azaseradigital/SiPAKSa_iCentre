# E2E — Arsip Laporan Musyrif Pindah ke D1

- **Sumber kebutuhan:** Audit `/laporan-musyrif` nomor 2 — arsip sebelumnya hanya
  di `localStorage`, ter-seed `SAMPLE_INITIAL_LAPORAN`, dan menyaring nama dummy.
  Kini arsip disimpan di D1 (`app_documents`, koleksi `laporan_koordinator_musyrif`)
  lewat `/api/docs`, dengan migrasi satu kali dari localStorage lama.
- **Perilaku yang diuji:** Staf/musyrif melihat arsip dari server (tanpa laporan
  contoh palsu), simpan/hapus menulis ke D1, arsip lokal lama ikut termigrasi,
  dan koleksi tidak bisa dibaca anonim.
- **Rekomendasi:** Recommended — logika penyaringan/urutan dan gerbang Worker
  sudah dicek lewat `npm run check:arsip-musyrif` dan `npm run check:docs-hydrate`,
  tetapi alur muat/simpan/hapus di browser belum diuji.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 8080) dengan proxy `/api` ke Worker (staging/dev
  yang mendukung `/api/docs` + auth token Firebase).
- Akun staf/musyrif uji (ada di `authorized_staff` dan lolos cek musyrif).
- Untuk skenario migrasi: isi `localStorage['app_musyrif_laporan_v2']` dengan
  satu laporan sah + satu `lap-clean-template` sebelum halaman dibuka pertama.

## Skenario

1. **Muat arsip dari server (tanpa seed palsu)**
   - Buka `/laporan-musyrif` sebagai staf pada profil browser baru (localStorage
     kosong) dan koleksi D1 kosong.
   - Guard "Memuat arsip laporan..." tampil sekilas; daftar arsip kosong; tidak
     ada "1 Laporan Tersimpan" palsu atau templat contoh.
2. **Migrasi arsip localStorage lama**
   - Dengan `app_musyrif_laporan_v2` berisi 1 laporan sah + templat contoh,
     buka halaman.
   - Laporan sah muncul di arsip; templat tidak muncul; kunci localStorage
     terhapus setelah berhasil; muat ulang halaman menampilkan laporan yang sama
     dari server.
3. **Simpan laporan ke server**
   - Isi dan simpan laporan baru.
   - Ada `PUT /api/docs/laporan_koordinator_musyrif/<id>` (dengan header
     Authorization) dan respons sukses; muat ulang halaman di perangkat/profil
     lain (akun staf sama) menampilkan laporan tersebut.
4. **Hapus laporan dari server**
   - Hapus satu laporan di arsip.
   - Ada `DELETE /api/docs/laporan_koordinator_musyrif/<id>`; muat ulang halaman
     laporan tidak muncul lagi.
5. **Gagal jaringan saat simpan/muat**
   - Blokir `/api/docs` (offline) lalu coba simpan: toast gagal, laporan tidak
     hilang dari form, "Laporan Baru" tidak membersihkan form.
   - Muat ulang saat offline: banner "Gagal memuat arsip dari server" + tombol
     "Coba lagi" yang memulihkan daftar setelah koneksi kembali.
6. **Gerbang baca anonim (setelah Worker di-deploy)**
   - `GET /api/docs/laporan_koordinator_musyrif` tanpa token → 401.
   - `GET /api/docs/laporan_koordinator_musyrif/<id>` tanpa token → 401.
   - Dengan token login staf → 200 dan data arsip.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
