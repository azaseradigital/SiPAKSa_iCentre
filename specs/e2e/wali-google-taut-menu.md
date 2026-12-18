# E2E — Login Google Wali + Validasi ID Santri Menampilkan Menu Wali

- **Sumber kebutuhan:** Laporan pengguna — login Google wali dengan validasi ID
  Santri berhasil, tetapi menu yang tampil tidak sesuai (contoh uji: Khoiri
  Ramdhani, MTA kelas 4).
- **Perilaku yang diuji:** Setelah Google Sign-In dan penautan santri lewat
  dialog validasi ID Santri + tanggal lahir, akun wali murni langsung masuk ke
  `/ortu-dashboard` dengan layout wali (header ParentLayout: Beranda, Presensi,
  Tanya Guru, Layanan, Profil) — bukan sidebar/menu staf di `/home`. Setelah
  halaman dimuat ulang, layout wali tetap.
- **Rekomendasi:** Required — cacat hanya muncul pada transisi state browser
  sesaat setelah penautan (role context masih `user`, guard melempar ke `/home`).
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 5200) atau build staging/production terbaru.
- Akun Google uji yang **belum** tertaut ke santri mana pun dan bukan staf
  (`authorized_staff` kosong untuk email tersebut).
- Data santri aktif yang ID Santri + tanggal lahirnya diketahui (mis. Khoiri
  Ramdhani MTA kelas 4).
- Browser: Chrome CDP 9223 dengan login Google manual (popup Google tidak jalan
  di browser otomatis in-app).

## Skenario

1. **Taut akun baru via Google + ID Santri**
   - Buka `/login`, klik "Masuk dengan Google", selesaikan popup dengan akun uji.
   - Dialog verifikasi terbuka. Pilih lembaga MTA, isi ID Santri (atau NIS) dan
     tanggal lahir santri, lalu kirim.
   - Harapan: toast "Taut Akun Berhasil", URL `/ortu-dashboard`, tampil layout
     wali (ParentLayout) — tidak ada sidebar staf, tidak diarahkan ke `/home`.
   - Cek D1 `users`: baris uid akun berisi `role='ortu'`, `roles=['ortu']`,
     `position='Wali Santri'`, `santriId` = id kanonik anak, `santriIds` memuat
     id anak.

2. **Reload setelah penautan**
   - Muat ulang `/ortu-dashboard`.
   - Harapan: tetap layout wali; menu/tautan wali berfungsi; tidak ada sidebar
     staf.

3. **Login Google ulang akun yang sudah tertaut**
   - Logout, login Google lagi dengan akun yang sama.
   - Harapan: langsung `/ortu-dashboard` dengan layout wali tanpa dialog taut.

4. **Regresi akun ganda staf + wali**
   - Login Google/email staf yang punya anak tertaut.
   - Harapan: tetap masuk dashboard staf `/home` dengan sidebar staf; akses
     dashboard wali tetap tersedia bila dibuka.

5. **Akses langsung URL wali**
   - Saat login sebagai wali murni, buka `/ortu-dashboard` dan `/ortu-profile`.
   - Harapan: diizinkan; membuka halaman staf (mis. `/students`) dialihkan
     kembali ke `/ortu-dashboard`.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
