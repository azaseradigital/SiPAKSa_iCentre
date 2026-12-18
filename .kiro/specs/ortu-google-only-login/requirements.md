# Requirements Document

## Introduction

Fitur ini memigrasi mekanisme login orang tua / wali santri (ortu) pada aplikasi SiPAKSa iCentre dari sistem dual-login (email/password manual `@ortu.icentre.id` + Google Sign-In) menjadi **Google-only authentication**. Tujuannya adalah menghilangkan kompleksitas akun massal berbasis NIK/HP yang sering bermasalah, mengurangi beban admin, dan memberikan pengalaman login yang lebih sederhana dan aman bagi ortu. Guru dan staf tetap menggunakan mekanisme email/password yang tidak berubah.

---

## Glossary

- **Ortu**: Orang tua atau wali santri yang menggunakan portal SiPAKSa untuk memantau perkembangan santri.
- **Santri**: Peserta didik yang terdaftar di Ponpes iCentre.
- **NIS**: Nomor Induk Santri — identitas unik santri per lembaga.
- **Tanggal Lahir Santri**: Tanggal lahir santri yang digunakan untuk verifikasi kepemilikan data.
- **Akun Legacy**: Akun `@ortu.icentre.id` yang dibuat sebelum migrasi, menggunakan email berbasis NIK atau nomor HP dengan password tanggal lahir.
- **Akun Google Ortu**: Akun Firebase Authentication dengan provider Google yang digunakan oleh ortu setelah migrasi.
- **Taut Santri**: Proses menghubungkan akun Google ortu ke data santri menggunakan NIS + tanggal lahir.
- **Profil Ortu**: Dokumen di koleksi Firestore `users` yang berisi `uid`, `email`, `role: 'ortu'`, dan `santriIds`.
- **AuthContext**: Komponen React context yang mendeteksi role dan data pengguna setelah login.
- **LoginPage**: Halaman login utama aplikasi (`src/pages/LoginPage.tsx`).
- **GoogleAuthService**: Service yang menangani `signInWithGoogle()` dan `verifyAndLinkStudent()`.
- **AccountService**: Service lama yang mengelola pembuatan akun massal `@ortu.icentre.id`.
- **OrtuAccountManagerPage**: Halaman admin untuk manajemen akun massal ortu (akan dideprekasi).
- **Guru/Staf**: Asatidzah dan tenaga kependidikan yang login menggunakan email resmi dan password — tidak terpengaruh oleh perubahan ini.
- **Masa Transisi**: Periode di mana akun Legacy masih dapat digunakan sebelum dihapus secara permanen.
- **Modal Taut Santri**: Dialog UI yang muncul setelah Google Sign-In untuk menghubungkan akun ke santri.
- **Lembaga**: Unit pendidikan (MTA, SDITA, SMPITA, SMAITA) di bawah Ponpes iCentre.

---

## Requirements

### Requirement 1: Google-Only Login untuk Ortu

**User Story:** Sebagai orang tua santri, saya ingin login menggunakan akun Google saya, sehingga saya tidak perlu mengingat NIK atau nomor HP sebagai username dan tanggal lahir sebagai password.

#### Acceptance Criteria

1. THE `LoginPage` SHALL menampilkan tombol "Masuk dengan Akun Google" sebagai metode login utama untuk ortu.
2. WHEN ortu menekan tombol "Masuk dengan Akun Google", THE `GoogleAuthService` SHALL memulai Google Sign-In popup via Firebase Authentication.
3. IF Google Sign-In popup ditutup oleh pengguna sebelum selesai, THEN THE `LoginPage` SHALL menampilkan pesan kesalahan "Jendela login Google ditutup sebelum selesai." tanpa mengubah state halaman.
4. IF Google Sign-In popup diblokir oleh browser, THEN THE `LoginPage` SHALL menampilkan instruksi untuk mengizinkan pop-up di browser.
5. WHEN Google Sign-In berhasil dan akun Google terdeteksi sebagai Guru/Staf di `authorizedStaff`, THE `LoginPage` SHALL mengarahkan pengguna ke `/home` tanpa memunculkan Modal Taut Santri.
6. WHEN Google Sign-In berhasil dan Profil Ortu sudah memiliki `santriIds` yang tidak kosong, THE `LoginPage` SHALL mengarahkan ortu ke `/ortu-dashboard` tanpa meminta verifikasi ulang.
7. WHEN Google Sign-In berhasil dan Profil Ortu belum memiliki `santriIds`, THE `LoginPage` SHALL menampilkan Modal Taut Santri untuk verifikasi NIS dan tanggal lahir.

---

### Requirement 2: Verifikasi dan Taut Santri via Modal

**User Story:** Sebagai orang tua santri baru (pertama kali login dengan Google), saya ingin menghubungkan akun Google saya ke data anak saya dengan NIS dan tanggal lahir, sehingga saya dapat mengakses dashboard ortu.

#### Acceptance Criteria

1. THE Modal Taut Santri SHALL menampilkan field pilihan Lembaga (MTA, SDITA, SMPITA, SMAITA), input NIS, dan input Tanggal Lahir Santri.
2. WHEN ortu mengisi NIS dan Tanggal Lahir lalu menekan tombol konfirmasi, THE `GoogleAuthService` SHALL memanggil `verifyAndLinkStudent()` untuk memvalidasi data ke Cloudflare D1 API.
3. WHEN data NIS dan Tanggal Lahir cocok dengan data santri, THE `GoogleAuthService` SHALL menyimpan `santriIds`, `role: 'ortu'`, dan data profil ke dokumen Firestore `users/{uid}`.
4. WHEN penyimpanan profil berhasil, THE `LoginPage` SHALL menutup Modal Taut Santri dan mengarahkan ortu ke `/ortu-dashboard`.
5. IF data NIS dan Tanggal Lahir tidak cocok dengan data santri manapun, THEN THE Modal Taut Santri SHALL menampilkan pesan "Data santri tidak ditemukan. Pastikan Lembaga, NIS / ID Santri, dan Tanggal Lahir sudah sesuai dengan data resmi santri." tanpa menutup modal.
6. IF jaringan tidak tersedia saat pemanggilan API verifikasi, THEN THE Modal Taut Santri SHALL menampilkan pesan kesalahan sistem dan mempertahankan input yang sudah diisi ortu.
7. WHEN ortu membatalkan Modal Taut Santri, THE `LoginPage` SHALL memanggil `signOut()` Firebase dan mengembalikan tampilan ke halaman login awal.
8. WHERE ortu memiliki lebih dari satu santri, THE `GoogleAuthService` SHALL menambahkan `santriId` baru ke array `santriIds` yang sudah ada tanpa menghapus data santri sebelumnya.

---

### Requirement 3: Nonaktifkan Login Email/Password untuk Ortu

**User Story:** Sebagai administrator sistem, saya ingin menonaktifkan login email/password untuk ortu, sehingga tidak ada lagi dua jalur login yang berpotensi konflik dan membingungkan.

#### Acceptance Criteria

1. THE `LoginPage` SHALL menyembunyikan form input email/password dari tampilan utama ketika portal diakses tanpa parameter `?portal=guru`.
2. WHEN `LoginPage` diakses dengan parameter URL `?portal=guru`, THE `LoginPage` SHALL menampilkan form email/password hanya untuk Guru/Staf.
3. THE `LoginPage` SHALL menampilkan Google Sign-In sebagai satu-satunya opsi login yang terlihat pada tampilan default (tanpa parameter portal).
4. IF pengguna mencoba login manual dengan email berakhiran `@ortu.icentre.id` melalui mekanisme yang tersisa, THEN THE `AuthContext` SHALL tetap memproses sesi tersebut sebagai role `ortu` untuk menjaga kompatibilitas selama Masa Transisi.

---

### Requirement 4: Deteksi Role Ortu di AuthContext

**User Story:** Sebagai sistem, saya ingin mendeteksi role ortu secara konsisten dari Profil Ortu di Firestore, sehingga tidak ada ortu yang kehilangan akses hanya karena perubahan mekanisme deteksi.

#### Acceptance Criteria

1. WHEN pengguna login dengan akun Google dan Profil Ortu di Firestore memiliki `role: 'ortu'`, THE `AuthContext` SHALL menetapkan role `ortu` untuk sesi tersebut.
2. WHEN pengguna login dengan akun Google dan Profil Ortu di Firestore memiliki `santriIds` yang tidak kosong tanpa `role` eksplisit, THE `AuthContext` SHALL menetapkan role `ortu` secara otomatis.
3. WHILE pengguna adalah Guru/Staf dengan role di `ADMIN_ROLES`, THE `AuthContext` SHALL mempertahankan role Guru/Staf dan tidak menimpa dengan `ortu` meskipun `santriIds` ada di profil.
4. WHEN pengguna login dengan email berakhiran `@ortu.icentre.id` (Akun Legacy), THE `AuthContext` SHALL menetapkan role `ortu` untuk menjaga kompatibilitas Masa Transisi.
5. THE `AuthContext` SHALL menyinkronisasi dokumen Firestore `users/{uid}` setelah setiap login untuk memastikan `role`, `santriIds`, dan `displayName` selalu terkini.

---

### Requirement 5: Fitur Tautkan Anak Tambahan di Dashboard Ortu

**User Story:** Sebagai orang tua yang sudah login, saya ingin menambahkan santri lain ke akun saya dari dashboard, sehingga saya dapat memantau semua anak saya dari satu akun.

#### Acceptance Criteria

1. THE `OrtuDashboardPage` SHALL menampilkan tombol "Tautkan Anak" yang dapat diakses oleh ortu yang sudah login.
2. WHEN ortu menekan tombol "Tautkan Anak", THE `OrtuDashboardPage` SHALL menampilkan form verifikasi NIS dan Tanggal Lahir santri tambahan.
3. WHEN verifikasi santri tambahan berhasil, THE `GoogleAuthService` SHALL menambahkan `santriId` baru ke array `santriIds` di Profil Ortu tanpa menghapus data santri yang sudah ada sebelumnya.
4. WHEN verifikasi santri tambahan berhasil, THE `OrtuDashboardPage` SHALL memperbarui tampilan daftar santri tanpa memerlukan logout dan login ulang.
5. IF NIS santri yang dimasukkan sudah ada di `santriIds` ortu tersebut, THEN THE `OrtuDashboardPage` SHALL menampilkan pesan "Santri ini sudah terhubung ke akun Anda." tanpa menduplikasi data.

---

### Requirement 6: Masa Transisi Akun Legacy

**User Story:** Sebagai administrator, saya ingin akun `@ortu.icentre.id` lama tetap dapat berfungsi selama periode tertentu, sehingga ortu tidak kehilangan akses secara mendadak saat fitur baru diluncurkan.

#### Acceptance Criteria

1. WHILE Masa Transisi berlangsung, THE `AuthContext` SHALL menerima login dari akun berakhiran `@ortu.icentre.id` dan menetapkan role `ortu`.
2. WHILE Masa Transisi berlangsung, THE `LoginPage` SHALL menampilkan banner informasi yang memberitahu ortu bahwa metode login lama akan segera dihapus dan menganjurkan migrasi ke Google Sign-In.
3. THE `OrtuAccountManagerPage` SHALL menampilkan status bahwa fitur Generate Akun Massal telah dideprekasi dan tidak merekomendasikan penggunaannya.
4. WHERE admin memilih untuk memulai penghapusan akun Legacy, THE `AccountService` SHALL menyediakan fungsi `clearAllGuardianData()` untuk menghapus semua profil `@ortu.icentre.id` dari Firestore secara massal.
5. IF pengguna dengan Akun Legacy belum memiliki akun Google yang ditautkan dan Masa Transisi berakhir, THEN THE `LoginPage` SHALL menampilkan instruksi migrasi untuk membuat akun Google dan menautkan ke santri.

---

### Requirement 7: Keamanan dan Isolasi untuk Guru/Staf

**User Story:** Sebagai guru atau staf, saya ingin memastikan perubahan mekanisme login ortu tidak memengaruhi akses saya, sehingga operasional sehari-hari tetap berjalan tanpa gangguan.

#### Acceptance Criteria

1. THE `LoginPage` SHALL mempertahankan form email/password yang berfungsi penuh untuk Guru/Staf yang mengakses melalui URL dengan parameter `?portal=guru` atau memasukkan email yang mengandung `@`.
2. WHEN Guru/Staf login menggunakan Google Sign-In dan email terdaftar di koleksi `authorizedStaff`, THE `LoginPage` SHALL mengarahkan ke `/home` tanpa menampilkan Modal Taut Santri.
3. THE `AuthContext` SHALL tidak pernah menetapkan role `ortu` pada pengguna yang memiliki role dalam `ADMIN_ROLES`, meskipun data `santriIds` ada di profil mereka.
4. WHEN Guru/Staf login dengan Google dan email tidak terdaftar di `authorizedStaff` dan tidak memiliki `santriIds`, THE `LoginPage` SHALL memunculkan Modal Taut Santri — Guru/Staf tersebut dapat mendaftarkan anak mereka.

---

### Requirement 8: Konsistensi Data Profil Ortu

**User Story:** Sebagai sistem, saya ingin memastikan setiap Profil Ortu memiliki data yang konsisten dan lengkap, sehingga tidak ada ortu yang kehilangan akses karena `santriIds` kosong atau data tidak sinkron.

#### Acceptance Criteria

1. WHEN `verifyAndLinkStudent()` berhasil, THE `GoogleAuthService` SHALL menyimpan minimal `uid`, `email`, `role: 'ortu'`, `roles: ['ortu']`, `santriId`, `santriIds`, `displayName`, dan `updatedAt` ke Firestore `users/{uid}`.
2. THE `GoogleAuthService` SHALL membaca `santriIds` yang sudah ada dari Firestore sebelum menambahkan santri baru, sehingga data santri sebelumnya tidak tertimpa.
3. WHEN `displayName` disimpan ke Firestore, THE `GoogleAuthService` SHALL menggunakan format "Wali Santri {nama_santri}" untuk satu santri, dan "Wali Santri {nama_santri} (+{n})" untuk lebih dari satu santri.
4. IF dokumen `users/{uid}` belum ada saat verifikasi pertama, THEN THE `GoogleAuthService` SHALL membuat dokumen baru dengan `createdAt` yang diisi dengan waktu saat ini.
5. THE `AuthContext` SHALL menyinkronisasi perubahan `santriIds` ke Firestore pada setiap sesi login aktif untuk memastikan data selalu konsisten antara Firebase Auth dan Firestore.
