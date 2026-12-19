# Tugas Liburan: hapus sesi tilawah/murojaah harus benar-benar tersimpan

Status: **Pending** — perbaikan kode selesai dan lolos cek unit, menunggu validasi browser.

## Defect

Di halaman Pantau Giat Santri (`/tugas-liburan`), pengguna menghapus satu sesi
Tilawah Al-Qur'an, menekan Simpan, dan dialog menampilkan pesan berhasil. Namun
setelah data dimuat ulang, sesi yang dihapus masih muncul kembali.

## Expected behavior

- Setelah sesi tilawah/murojaah dihapus dan hari disimpan, sesi tersebut tidak
  ikut tersimpan di dokumen D1 (`tilawahSesi`/`murojaahSesi` hanya memuat sesi
  terisi) dan tetap hilang setelah reload maupun pindah bulan lalu kembali.
- Menghapus sesi mereset seluruh isinya (juz, surat, ayat, halaman, keterangan)
  dan membuka kembali kunci sesi.
- Field lama satu-entri (`tilawah`/`murojaah`) dikosongkan saat simpan sehingga
  fallback pembaca tidak menghidupkan kembali sesi yang dihapus.
- Statistik halaman dan status hari mengikuti sesi terisi tanpa menghitung ganda
  data lama + sesi.
- Penghapusan data di luar rentang tanggal dan sinkronisasi Mootabaah memuat
  ulang tampilan langsung setelah selesai.

## Recommendation

Recommended — memperbaiki alur utama simpan jurnal liburan yang hanya bisa
dibuktikan penuh di browser.

## Environment

- Dev lokal `http://localhost:8080` (`npm run dev`, proxy `/api` ke Worker).
- Data `holiday_tasks` bulan aktif dan `settings/holiday_tasks`.

## Prerequisites

- Akun guru/admin yang dapat membuka Pantau Giat Santri dan mengedit tugas
  liburan satu santri.
- Santri dengan minimal satu hari berisi sesi Tilawah atau Murojaah (bisa
  disiapkan lewat UI dengan mengisi sesi lalu menyimpan).

## Scenarios

1. Buka `/tugas-liburan`, pilih santri dan bulan yang punya sesi Tilawah terisi.
   - Harapan: kartu menampilkan sesi terisi (mis. Sesi Subuh, Juz 30, Al-Qari'ah).
2. Buka edit hari, tekan Hapus pada sesi Tilawah tersebut, lalu Simpan.
   - Harapan: dialog menutup dengan toast sukses; kartu langsung tidak lagi
     menampilkan sesi itu tanpa reload manual.
3. Muat ulang halaman, lalu pindah bulan dan kembali.
   - Harapan: sesi yang dihapus tetap tidak muncul.
4. Ulangi langkah 2-3 untuk sesi Murojaah.
   - Harapan: sesi murojaah yang dihapus juga tetap hilang setelah reload.
5. Hapus sesi Tilawah yang terakhir pada satu hari (semua sesi kosong), simpan,
   lalu buka ulang edit hari tersebut.
   - Harapan: tidak ada sesi yang muncul kembali; blok tilawah kembali kosong.
6. Buka tampilan rekap semua santri setelah penghapusan.
   - Harapan: statistik hari terisi dan total halaman tilawah tidak menghitung
     sesi yang sudah dihapus.
7. Regresi: isi sesi baru (Tilawah dan Murojaah) lalu simpan dan reload.
   - Harapan: sesi baru tersimpan utuh (juz, surat, ayat, halaman, keterangan)
     dan statistik bertambah sesuai sesi terisi.

## Evidence

_(belum ada — diisi setelah `/e2e-tester` dijalankan)_
