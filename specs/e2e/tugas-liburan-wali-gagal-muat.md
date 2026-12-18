# Tugas Liburan wali gagal memuat data santri di browser lama

Status: Pending

## Defect

Wali santri Amora Maharani (kelas 7C, ID Santri `26.02.050`) membuka halaman
`/tugas-liburan` dan langsung mendapat toast merah "Gagal memuat data santri —
Terjadi kesalahan saat mengambil data santri dari database." Banner rentang
liburan tetap tampil (sumbernya RTDB Firebase), tetapi daftar anak kosong dan
halaman menampilkan kartu "Santri Belum Terhubung".

Server sehat: uji live `POST /api/wali-login-links` untuk `26.02.050` +
`05/11/2013` mengembalikan akun keluarga `qHzjIV3gfSOpqR9uv05BI4lkAw73`, dan
`GET /api/students?status=all&limit=2000&offset=0` dengan Bearer token akun itu
menjawab HTTP 200 berisi 1 santri (Amora Maharani).

Akar masalah di klien: `src/services/globalStudentCache.ts` memanggil
`AbortSignal.timeout(15000)` langsung. API ini baru ada di Chrome 103 / Safari
16.4; browser atau WebView HP yang lebih lama melempar `TypeError` pada setiap
percobaan fetch sehingga `getStudents()` selalu gagal, tidak pernah mengisi
cache, lalu `useStudentData` menampilkan toast generik dan halaman menampilkan
kartu "Santri Belum Terhubung" yang menyesatkan.

## Expected behavior

- Wali membuka `/tugas-liburan` (atau menekan "Isi Tugas Liburan Hari Ini" di
  dashboard wali) tanpa toast merah; data anak tampil dan formulir tugas dapat
  diisi, termasuk di browser yang tidak memiliki `AbortSignal.timeout`.
- Bila pengambilan data santri benar-benar gagal (jaringan/server), halaman
  menampilkan kartu "Gagal Memuat Data Santri" dengan tombol "Coba Lagi",
  bukan klaim "Santri Belum Terhubung".
- Kartu "Santri Belum Terhubung" hanya tampil bila data santri berhasil dimuat
  tetapi akun memang belum tertaut ke anak mana pun.
- Fitur lain yang memakai timeout fetch (sinkronisasi santri, Mootabaah,
  Raport Diniyah, cek health API) tetap berfungsi di browser lama.

## Recommendation

Recommended — perbaikan menyentuh jalur kritis wali di boundary browser dan
bergantung pada kemampuan browser perangkat wali.

## Environment

- Frontend development (`npm run dev`, port 5200) dan production
  `https://icentresmart.my.id`.
- Worker `sipaksa`, D1 `sipaksa`, Firebase Auth/RTDB.
- Uji browser tanpa `AbortSignal.timeout` dapat disimulasikan dengan menghapus
  `AbortSignal.timeout` di awal dokumen sebelum bundle dieksekusi.

## Prerequisites

- Perubahan `src/utils/fetchTimeout.ts`, `globalStudentCache.ts`,
  `useStudentData.ts`, `TugasLiburanPage.tsx` ter-build di halaman uji.
- Akun wali keluarga Amora (`26.02.050`, tanggal lahir `05/11/2013`) atau akun
  uji wali lain yang sudah tertaut ke minimal 1 santri aktif.
- Akun staf/guru untuk uji regresi halaman yang sama.

## Scenarios

1. Login wali Amora lalu buka `/tugas-liburan`.
   - Harapan: tidak ada toast merah; nama/anak Amora tampil; grid tugas liburan
     dapat dibuka.
2. Simulasikan browser lama: hapus `AbortSignal.timeout` sebelum aplikasi
   dimuat, login wali, lalu buka `/tugas-liburan` dan klik "Isi Tugas Liburan
   Hari Ini".
   - Harapan: data anak tetap termuat, dialog pengisian hari ini terbuka tanpa
     error.
3. Simulasikan kegagalan jaringan/server saat memuat data santri (mis. blokir
   `/api/students`).
   - Harapan: kartu "Gagal Memuat Data Santri" dengan tombol "Coba Lagi"
     tampil; setelah blokir dilepas, "Coba Lagi" memuat data anak.
4. Regresi: akun wali yang benar-benar belum tertaut membuka `/tugas-liburan`.
   - Harapan: kartu "Santri Belum Terhubung" tetap tampil dengan teks
     penautan lewat Admin iCentre At-Tauhid.
5. Regresi staf: guru membuka `/tugas-liburan`, memilih santri, dan membuka
   dialog edit tugas.
   - Harapan: perilaku sama seperti sebelumnya.

## Evidence

-
