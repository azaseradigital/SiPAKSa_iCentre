# E2E — Absensi QR Panitia Kegiatan Hanya untuk Petugas Terpilih

- **Sumber kebutuhan:** Permintaan pengguna — Pindai QR absensi Panitia Kegiatan
  dibatasi untuk petugas yang ditunjuk per guru melalui Admin Control → Akses Menu.
- **Perilaku yang diuji:** Staf tetap bisa membuka menu dan membaca data; hanya
  petugas terpilih, anggota panitia tertaut, Admin, dan Kepala Sekolah yang bisa
  mencatat kehadiran (Pindai QR, tandai massal, ubah status, hapus absensi).
- **Rekomendasi:** Required — menyangkut otorisasi dan penulisan data kehadiran.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 5200, proxy `/api` ke Worker).
- Worker staging/lokal dengan D1 berisi minimal 1 acara `kegiatan_panitia`.
- Akun uji:
  - Admin (super admin) — dapat membuka Admin Control.
  - Guru A — staf tanpa penugasan (bukan anggota panitia, tidak di-whitelist).
  - Guru B — staf yang akan ditunjuk sebagai petugas absensi.
- Kartu peserta acara (format `pnt_` / `PNT-`) atau QR yang valid untuk diuji.

## Skenario

1. **Admin menunjuk petugas (Per Guru)**
   - Buka Admin Control → Akses Menu → tab Per Guru → pilih Guru B.
   - Pada baris `/kegiatan-panitia`, badge menunjukkan "Baca saja — semua staf"
     dan switch berlabel "Bukan petugas".
   - Nyalakan switch → badge berubah "Petugas absensi", label "Petugas".
   - Reload halaman → status tetap "Petugas" (tersimpan di `allowed_users`).

2. **Guru B (petugas) memindai QR**
   - Login Guru B → buka detail acara → tab Absensi.
   - Tombol "Pindai QR" dan "Tandai hadir" terlihat; ubah status memakai Select.
   - Pindai kartu peserta yang valid → toast sukses, baris peserta menjadi hadir.

3. **Guru A (bukan petugas) tidak dapat menulis absensi**
   - Login Guru A → detail acara → tab Absensi tetap bisa dibuka dan daftar
     peserta terbaca.
   - Tombol "Pindai QR"/"Tandai hadir" tidak tampil; status tampil teks statis.
   - Panggil langsung `PUT /api/kegiatan-panitia/{id}/absensi` dengan token
     Guru A → respons `403 Forbidden: Tidak berhak mencatat absensi acara ini`.

4. **Petugas tidak mendapat hak kelola lain**
   - Login Guru B (whitelist saja, bukan anggota panitia).
   - Tombol Tambah/Edit/Hapus acara, Tugas, Peserta, Rundown, Sertifikat tidak
     tampil; `PUT /api/kegiatan-panitia/{id}/absensi` sukses tetapi
     `PATCH /api/kegiatan-panitia/{id}` (edit acara) → `403`.

5. **Cabut penugasan**
   - Admin mematikan switch Guru B → badge kembali "Baca saja — semua staf".
   - Login ulang/reload Guru B → tombol absensi hilang; `PUT .../absensi` → `403`.

6. **Anggota panitia tertaut tetap bisa absensi**
   - Acara dengan anggota yang akunnya tertaut (`user_uid`/`user_email`) → anggota
     bisa absensi dan mengelola acara tanpa perlu whitelist.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
