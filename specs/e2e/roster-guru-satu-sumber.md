# E2E — Roster Guru Satu Sumber dari Data Staf Hijrah

- **Sumber kebutuhan:** Permintaan pengguna — "Rapikan sekalian data pegawai,
  bisa sinkron dgn API hijrah", dengan pilihan: (1) satu sumber data staf D1
  hasil sinkronisasi API Hijrah, (2) migrasi/cleanup disiapkan dulu dan belum
  dijalankan ke produksi, (3) perbaiki bug hapus roster sekalian.
- **Perilaku yang diuji:** Kartu "Roster Guru" di `/staff-management` tidak
  lagi punya input/tambah/edit/hapus/bulk paste sendiri; daftar guru diambil
  dari daftar staf D1 (`authorized_staff` via `/api/staff`) dan hanya
  urutannya yang disimpan di dokumen `roster/urutan` (`{ ids: [...] }`).
  Naik/turun urutan tersimpan dan bertahan setelah reload. Perbaikan hapus
  dokumen lewat `update(ref, { path: null })` dan penggabungan baris Rendi
  ber-NIY placeholder `"-"` sudah tercakup di pemeriksaan non-browser.
- **Rekomendasi:** Recommended — perubahan UI terlihat dan menyentuh alur
  simpan urutan, tetapi perubahan data produksi (migrasi 097 dan sinkronisasi
  Hijrah) sengaja belum dijalankan.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (default port 8080). Idealnya terhubung ke Worker
  staging/lokal (`SIPAKSA_API_TARGET`) agar penulisan `roster/urutan` dan data
  uji staf tidak menyentuh produksi.
- Jika tetap memakai Worker produksi: hanya lakukan baca + tulis dokumen
  `roster/urutan`; catat isi awal dokumen (`GET /api/docs/roster/urutan?allow_null=1`)
  lalu kembalikan seperti semula (hapus dokumen bila awalnya belum ada) setelah
  pengujian. Jangan menjalankan Sinkronisasi Hijrah ke produksi tanpa izin.
- Sesi login admin/super admin; browser utama QA (Chrome CDP 9223 atau
  browser-use).
- Pemeriksaan statis prasyarat: `npm run check:roster-staf`,
  `npm run check:cocok-staf`, `npm run check:rtdb-shim`.

## Skenario

1. **Kartu Roster Guru satu sumber**
   - Buka `/staff-management` sebagai admin.
   - Kartu "Roster Guru" tampil dengan deskripsi bahwa daftar diambil dari
     data staf hasil sinkronisasi API Hijrah dan pengelolaan data guru ada di
     kartu Daftar Staf.
   - Tidak ada tombol "Tambah Guru", "Bulk Paste", ikon Edit, atau ikon Hapus;
     hanya pencarian dan panah naik/turun.
   - Tabel berkolom Urutan, Nama, Jabatan, Aksi; nomor urut `#1..#n` berurutan
     tanpa lubang; baris pertama panah naik nonaktif, baris terakhir panah
     turun nonaktif.
2. **Pencarian roster**
   - Ketik sebagian nama/jabatan guru → baris tersaring sesuai.
   - Kata yang tidak cocok menampilkan pesan kosong netral "Tidak ada guru
     yang cocok dengan pencarian." tanpa error konsol.
3. **Naik/turun urutan tersimpan**
   - Catat dua baris teratas (nama A, B). Klik panah turun pada baris pertama
     → A berpindah ke urutan kedua, B naik ke urutan pertama; saat menyimpan
     tombol panah nonaktif dan teks "Menyimpan urutan..." tampil bila perlu.
   - Terminal/DevTools menunjukkan `PUT`/`PATCH` ke `/api/docs/roster/urutan`
     dengan body `{ ids: [...] }` yang urutannya sesuai tampilan.
   - Reload halaman → urutan A/B tetap seperti setelah diubah.
   - Klik panah naik pada baris yang terlihat saat pencarian aktif (mis.
     cari "A") → urutan dihitung terhadap daftar lengkap, bukan hanya baris
     hasil filter, dan urutan tetap konsisten.
4. **Satu sumber dengan Daftar Staf (dan perbaikan hapus staf)**
   - Pada lingkungan staging/lokal: tambah staf uji lewat kartu "Kelola Staf"
     (atau ubah nama satu staf uji) → setelah daftar staf diperbarui, baris
     staf uji langsung muncul/berubah di Roster Guru tanpa input terpisah.
   - Hapus staf uji dari kartu "Daftar Staf yang Diotorisasi" → konfirmasi →
     baris staf uji hilang dari Daftar Staf dan dari Roster Guru; tidak ada
     sisa baris di `authorized_staff`.
   - Jika memakai produksi: gunakan hanya data uji yang dibuat sendiri dan
     hapus kembali setelah verifikasi; jangan mengubah/menghapus staf asli.
5. **Modal Sinkronisasi Hijrah mode Pegawai & Staf**
   - Klik "Sinkronisasi Hijrah" di kartu Daftar Staf → modal terbuka dengan
     pilihan "Pegawai & Staf" terpilih (default `staff`) dan penjelasan mode
     yang sesuai.
   - Pada staging/lokal saja: jalankan sinkronisasi mode staf → panel hasil
     menampilkan statistik pegawai (total Hijrah, diperbarui, baru, nonaktif)
     dan daftar staf/roster memuat data terbaru. Di produksi cukup verifikasi
     modal terbuka tanpa menekan tombol jalankan.
6. **Konsumen roster tetap berfungsi**
   - Buka `/jadwal-piket`, `/piket-weekend`, dan `/piket-report` → halaman
     terbuka tanpa error boundary, nama guru dari roster termuat, dan urutan
     pada pemilih/builder mengikuti urutan `roster/urutan`.
   - Selesaikan dengan urutan kembali seperti semula (jika diuji di produksi).
7. **Kebersihan konsol**
   - Tidak ada `Runtime.exceptionThrown`, `console.error`, atau error jaringan
     tak terduga selama seluruh skenario.

## Catatan Data & Pekerjaan Lanjutan

- Migrasi `cloudflare-worker/migrations/097_rapikan_staf_rendi.sql` (pindahkan
  riwayat guru dari baris Rendi lama `-OxcHLnWBpVNi4E30IXS` ke baris primer
  `da2111f5-fbb9-4a04-9ba2-8445fb3b69ca`, normalkan NIY placeholder) sudah
  diuji di SQLite in-memory tetapi **belum diterapkan ke produksi**.
- Sinkronisasi Hijrah produksi tidak dijalankan dalam tugas ini; penggabungan
  duplikat Rendi oleh sinkronisasi sudah diperbaiki lewat `niyBersih` dan
  tercakup `npm run check:cocok-staf`.
- Dokumen lama `roster` (entri manual lama) tidak lagi dibaca aplikasi; tidak
  dihapus otomatis.

## Bukti

_(kosong — diisi oleh `/e2e-tester`)_
