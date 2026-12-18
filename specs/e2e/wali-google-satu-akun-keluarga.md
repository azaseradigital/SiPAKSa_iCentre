# E2E — Login Google Wali Menyatu ke Akun Keluarga yang Sudah Ada

- **Sumber kebutuhan:** Pengguna memilih "Akun Google jadi satu akun" — wali
  cukup memakai satu akun Google untuk semua anak dan tidak boleh lahir akun
  wali kedua saat keluarga sudah punya akun `@ortu.icentre.id`.
- **Perilaku yang diuji:** Setelah Google Sign-In dan validasi ID Santri/NIS +
  tanggal lahir, bila keluarga sudah punya akun wali `@ortu.icentre.id`, sesi
  berpindah ke akun keluarga itu lewat custom token Worker; profil sementara uid
  Google dibersihkan dan semua anak keluarga tampil di satu akun.
- **Rekomendasi:** Required — perubahan pada alur login wali dan identitas sesi.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 5200) atau build staging terbaru.
- Akun Google uji yang **belum** tertaut ke santri (uid Auth Google baru) dan
  bukan staf.
- Satu keluarga dengan akun wali `@ortu.icentre.id` yang sudah tertaut minimal
  satu anak (mis. data Wibowo hasil penggabungan tiga akun).
- ID Santri/NIS + tanggal lahir anak keluarga tersebut.
- Browser: Chrome CDP 9223 dengan login Google manual.

## Skenario

1. **Google wali menyatu ke akun keluarga**
   - Buka `/login`, klik "Masuk dengan Google", selesaikan popup dengan akun uji.
   - Dialog verifikasi terbuka; isi ID Santri/NIS + tanggal lahir anak.
   - Harapan: toast "Berhasil Menautkan Santri" menyebut akun Google disatukan,
     URL `/ortu-dashboard`, seluruh anak keluarga tampil, bukan hanya anak yang
     baru diverifikasi.
   - Cek D1 `users`: hanya ada baris akun keluarga `@ortu` yang memuat semua
     anak; baris uid Google uji tidak ada.
   - Cek Firebase Auth sesi aktif: `auth.currentUser` adalah uid akun keluarga
     (`@ortu.icentre.id`), bukan uid Google.

2. **Login Google ulang tidak perlu verifikasi lagi (sekali per akun)**
   - Setelah skenario 1 berhasil, logout, lalu klik "Masuk dengan Google"
     dengan akun Google yang sama.
   - Harapan: dialog verifikasi ID Santri TIDAK muncul; sesi langsung masuk
     `/ortu-dashboard` dengan akun keluarga `@ortu.icentre.id`; toast sambutan
     wali. Cek D1 `wali_google_links`: satu baris `google_uid` uji menunjuk
     `wali_uid` akun keluarga.
   - Hapus akun Google uji dari browser baru (session baru), login Google lagi
     dengan akun yang sama: tetap langsung masuk tanpa modal.

3. **Anak kedua dari akun Google yang sama**
   - Logout, login Google lagi dengan akun uji yang sama, verifikasi anak
     keluarga lainnya.
   - Harapan: tetap kembali ke akun keluarga yang sama; tidak ada baris uid
     Google baru di D1; semua anak tetap satu daftar.

4. **Saudara terdeteksi lewat email ortu dari pendaftaran**
   - Dua santri bersaudara dengan nomor HP ortu berbeda tetapi email ortu sama
     (kolom `students.emailOrtu` hasil sinkron pendaftaran Hijrah).
   - Login wali memakai ID Santri salah satu anak + tanggal lahir.
   - Harapan: daftar saudara di respons `/api/wali-login-links` serta tautan
     akun mencakup kedua anak; login manual maupun Google menampilkan semua
     anak keluarga.

5. **Perilaku lama tanpa akun keluarga**
   - Login Google dengan akun uji untuk keluarga yang belum punya akun
     `@ortu.icentre.id`.
   - Harapan: seperti sebelumnya — uid Google menjadi akun wali (`role='ortu'`),
     tautan santri tersimpan di uid Google.

6. **Staf guru yang juga wali**
   - Login Google dengan akun staf yang sudah punya anak tertaut.
   - Harapan: tidak dipindah ke akun wali `@ortu`; tetap masuk `/home` dengan
     role staf. Bila email staf pernah tercatat di `wali_google_links`, endpoint
     `/api/wali-login-links/google` membalas `linked: false`.

7. **Penautan anak dari dashboard wali**
   - Setelah login sebagai akun keluarga, buka menu tautkan anak lain dan
     verifikasi ID Santri + tanggal lahir anak kedua.
   - Harapan: anak kedua ditambahkan ke akun keluarga yang sama; tidak ada akun
     baru.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
