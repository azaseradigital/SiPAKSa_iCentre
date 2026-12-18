# Email akun wali menampilkan email asli ortu, bukan NIK/HP

## Defect

Kartu **Email Akun** di `/ortu-profile` menampilkan alamat login virtual era lama
`1901010709100004@ortu.icentre.id` (bagian lokal = NIK anak), sehingga NIK
terlihat di akun orang tua. Greeting di `/ortu-dashboard` memakai sumber yang
sama.

## Expected behavior

- Email akun virtual berbasis NIK (15–16 digit) atau nomor HP tidak pernah
  ditampilkan.
- Kartu Email Akun dan greeting wali menampilkan email asli orang tua:
  1. email akun non-virtual (mis. Gmail dari login Google), lalu
  2. email pendaftaran Hijrah `students.emailOrtu`, lalu
  3. email `@ortu.icentre.id` kanonik berbasis ID Santri, selain itu `—`.
- Form edit profil menampilkan email asli tersebut sebagai nilai awal; membiarkannya
  tidak mengubah email login (tidak meminta password). Mengisi email baru tetap
  memakai alur ganti email Firebase seperti sebelumnya.
- Pembaca mesin `x-api-key` tetap tidak menerima `emailOrtu`; bacaan wali tetap
  tanpa NIK.

## Classification

Recommended — perubahan tampilan identitas akun di halaman profil wali;
perilaku inti dibuktikan unit check helper dan check Worker.

## Environment

- Frontend `/ortu-profile` dan `/ortu-dashboard` (mode wali).
- Worker `sipaksa`, D1 `sipaksa` (kolom `students.emailOrtu` hasil sinkron Hijrah).
- Akun uji: akun wali virtual lama berbasis NIK `1901010709100004@ortu.icentre.id`
  untuk anak Rofif Abqory (`22.04.004`) yang memiliki email ortu di Hijrah.

## Prerequisites

- Worker dengan `emailOrtu` pada `rowToStudent` sudah ter-deploy agar frontend
  menerima email Hijrah. Tanpa deploy Worker, kartu tetap menyembunyikan NIK dan
  menampilkan `—` bila tidak ada email kanonik.
- Tanpa migrasi D1 baru (kolom `emailOrtu` sudah ada dari migrasi 090).

## Scenarios

1. Login akun wali virtual NIK lalu buka `/ortu-profile`.
   - Harapan: kartu Email Akun menampilkan email asli ortu (dari Hijrah), tidak
     ada string NIK atau `@ortu.icentre.id` berbasis NIK.
2. Buka `/ortu-dashboard` untuk akun yang sama.
   - Harapan: baris kontak di bawah sapaan menampilkan email asli ortu, bukan
     alamat virtual NIK.
3. Akun wali virtual NIK yang belum punya email Hijrah.
   - Harapan: kartu Email Akun menampilkan `—`; NIK tidak tampil.
4. Klik Edit Profil Akun lalu simpan tanpa mengubah email.
   - Harapan: tersimpan tanpa meminta Password Saat Ini; email login tidak berubah.
5. Akun wali dengan email Google/Gmail.
   - Harapan: kartu tetap menampilkan email Google tersebut.

## Evidence

**2026-12-17 — E2E browser produksi `https://icentresmart.my.id` (Worker
`290fe7ac`, Pages `4c2fba36`, bundel `index-DuIfFpOB-1797515620606.js`)
dan lingkungan lokal terisolasi untuk skenario Google, Chrome CDP 9223.
Status: Passed (5/5).**

Catatan data uji: di D1 produksi, Rofif Abqory (`22.04.004`, akun
`1901010709100004@ortu.icentre.id`) ternyata `emailOrtu = null` (tidak cocok
dengan catatan Environment yang menyebutnya punya email Hijrah). Karena itu
skenario 1, 2, dan 4 memakai akun wali virtual NIK lain yang punya `emailOrtu`
Hijrah: Dzihni Karisma Risti (`24.02.051`, akun
`1971046304120002@ortu.icentre.id`, `emailOrtu = zhaandzhi@gmail.com`), sedangkan
Rofif dipakai untuk skenario 3 (tanpa email Hijrah). Semua akun Gmail yang
tertaut di D1 produksi memiliki akun `@ortu.icentre.id` pendamping sehingga
login manual produksi selalu memilih akun `@ortu` (preferensi
`pilihAkunLoginWali`); skenario 5 diuji di lokal terisolasi dengan sesi Google
yang tersedia di Chrome CDP.

1. **Login wali virtual NIK lalu buka `/ortu-profile` — Passed.** Login manual
   `24.02.051` + TTL `23/04/2012` (ketik `23042012` terformat `23/04/2012`) →
   `/ortu-dashboard`; buka `/ortu-profile` → kartu **EMAIL AKUN** menampilkan
   `zhaandzhi@gmail.com`; teks halaman tidak memuat NIK `1971046304120002`
   maupun alamat `@ortu.icentre.id` berbasis NIK.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-email-wali-01-profile.png`,
     `e2e-email-wali-02-dashboard.png`
2. **`/ortu-dashboard` akun yang sama — Passed.** Baris kontak di bawah
   "Assalamu'alaikum, Wali Santri Dzihni Karisma Risti" menampilkan
   `zhaandzhi@gmail.com`, bukan alamat virtual NIK/HP.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-email-wali-02-dashboard.png`
3. **Akun wali virtual NIK tanpa email Hijrah — Passed.** Login manual Rofif
   `22.04.004` + TTL `07/09/2010` → `/ortu-dashboard` (tanpa baris kontak
   email/NIK) → `/ortu-profile`: kartu **EMAIL AKUN** menampilkan `—`; string
   NIK `1901010709100004`, alamat virtual `@ortu.icentre.id`, dan pola
   `\d{15,16}@ortu` tidak muncul di halaman.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-email-wali-03-dashboard-kosong.png`,
     `e2e-email-wali-03-profile-kosong.png`
4. **Edit Profil Akun lalu simpan tanpa mengubah email — Passed.** Klik "Edit
   Profil Akun Wali Santri": nilai awal email `zhaandzhi@gmail.com`; form
   mewajibkan No. HP sehingga diisi nomor ortu tercatat di `students.hpOrtu`
   (`085268809994`). Klik "Simpan Perubahan" dengan semua kolom password kosong
   → toast "Profil berhasil disimpan! Perubahan akun telah tersimpan." tanpa
   permintaan Password Saat Ini; kartu EMAIL AKUN tetap `zhaandzhi@gmail.com`.
   Baris D1 `users` uid `GUGy9ck6DnMwkDyoHjax8avsCvI3` sebelum dan sesudah
   simpan tetap `email = 1971046304120002@ortu.icentre.id`.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-email-wali-04-simpan-tanpa-ubah-email.png`
5. **Akun wali dengan email Google/Gmail — Passed (lingkungan lokal
   terisolasi).** Worker `wrangler dev --local` port 8787 + D1 lokal, Vite port
   8788, Chrome CDP 9223. D1 lokal sementara: baris `users` uid
   `3G4fAXFMq9coP246huv9XWeSif12` (`ponpesic.attauhid@gmail.com`, sesi Google
   yang sudah login di Chrome) diubah menjadi `role='ortu'` tertaut satu santri
   dan `authorized_staff` email tersebut dinonaktifkan sementara. Klik
   "Lanjutkan dengan Akun Google" → pilih akun di popup → `/ortu-dashboard`
   menampilkan "Wali Uji Google" / `ponpesic.attauhid@gmail.com`; buka
   `/ortu-profile` → kartu **EMAIL AKUN** menampilkan
   `ponpesic.attauhid@gmail.com`. D1 produksi tidak disentuh; setelah uji D1
   lokal dipulihkan (`role='super_admin'`, `santri_id=NULL`,
   `authorized_staff.status='aktif'`), tab uji ditutup, dan server lokal
   dihentikan.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-email-wali-05-google-profile-lokal.png`
- Riwayat sebelumnya (dipertahankan): Belum dijalankan di browser (menunggu
  deploy Worker untuk verifikasi penuh).
- Unit check: `npm run check:email-tampilan-wali` (root) dan
  `npm run check:email-ortu-santri` (cloudflare-worker) lolos.
