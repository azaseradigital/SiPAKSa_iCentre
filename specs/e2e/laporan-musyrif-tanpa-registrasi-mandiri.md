# E2E — Jalur Registrasi Mandiri Laporan Musyrif Dicabut

- **Sumber kebutuhan:** Audit `/laporan-musyrif` — form "Daftar Akun Asatidzah"
  dengan kode akses hardcoded di bundle bisa diakses akun login mana pun yang
  bukan staf, lalu menulis `authorized_staff`/`users` (termasuk role
  `kepala_sekolah`) dari klien.
- **Perilaku yang diuji:** Akun non-staf yang membuka `/laporan-musyrif` hanya
  melihat kartu "Akses Terbatas" dan tombol "Kembali ke Beranda"; tidak ada
  form/kode akses registrasi, dan tidak ada penulisan ke `/api/staff` atau
  `/api/users`.
- **Rekomendasi:** Recommended — jalur ini hanya terlihat di browser, tetapi
  penghapusannya sudah dicek statis lewat `npm run check:musyrif-akses`.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 8080).
- Akun login non-staf uji (mis. akun wali `@ortu.icentre.id` atau akun yang
  tidak ada di `authorized_staff` dan bukan musyrif asrama).
- Akun staf/musyrif uji sebagai kontrol positif.

## Skenario

1. **Non-staf membuka halaman**
   - Login sebagai akun non-staf, buka `/laporan-musyrif`.
   - Tampil kartu "Akses Terbatas" berisi email akun; tidak ada input nama,
     peran, asrama, nomor WA, atau kode akses.
2. **Tidak ada API tulis dari klien**
   - Pantau jaringan saat halaman terbuka; tidak ada `POST /api/staff` maupun
     `PUT/POST /api/users`.
3. **Tombol kembali**
   - Klik "Kembali ke Beranda" → berpindah ke `/home` (atau halaman yang
     diizinkan untuk akun itu).
4. **Staf tetap bisa memakai halaman**
   - Login sebagai staf/musyrif, buka `/laporan-musyrif`; form laporan tampil,
     arsip, pelanggaran, dan tombol Simpan berfungsi seperti biasa.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
