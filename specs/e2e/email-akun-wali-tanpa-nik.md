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

- Belum dijalankan di browser (menunggu deploy Worker untuk verifikasi penuh).
- Unit check: `npm run check:email-tampilan-wali` (root) dan
  `npm run check:email-ortu-santri` (cloudflare-worker) lolos.
