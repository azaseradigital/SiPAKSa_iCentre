# Sinkron Staf Hijrah tidak boleh menggabungkan guru bernama mirip

- Status: Pending
- Recommendation: Recommended
- Environment: production (https://sipaksa.azaseradigital.workers.dev)
- Prerequisites: akun staf/admin yang bisa membuka Data Pegawai dan menjalankan Sinkronisasi Hijrah (mode Pegawai & Staf); Worker baru (pencocok `cocokStafHijrah`/`identitasStafSama` ketat) sudah di-deploy; migrasi `087_pulihkan_staf_nur_azizah_dan_lia.sql` sudah dijalankan di D1 production.

## Sumber perilaku yang diharapkan

- Guru yang sudah ada di D1 tidak boleh dihapus/digabung hanya karena namanya berbagi satu kata dengan pegawai Hijrah lain.
- NIY yang sama tanpa nama yang cocok tidak boleh mengklaim/menggabungkan baris guru lain (kasus NIP Nur Azizah yang salah menempel di baris Lia).
- Sinkron staf tetap mencocokkan orang yang sama (id Hijrah sama, atau NIY sama dengan nama cocok, atau nama bersih sama tanpa NIY bertabrakan).

## Skenario

1. Regresi penghapusan
   - Buka Data Pegawai, cari "NUR".
   - Jalankan Sinkronisasi Hijrah mode "Pegawai & Staf".
   - Harapan: baris "Nur Azizah" (NIP 200303170720252242, Guru Tahfizh, SDITA, aktif) dan "Lia Alfiana Azizah, S.Pd." (NIP 199908210320222102, Wali Kelas, SDITA, aktif) sama-sama ada; hanya satu baris Lia; riwayat kerja Nur Azizah tetap menunjuk id `staff_1797208663939_cg33jf`.
2. Sinkron berulang
   - Jalankan Sinkronisasi Hijrah mode "Pegawai & Staf" dua kali berturut-turut.
   - Harapan: setelah tiap sinkron, baris Nur Azizah tetap ada dan tidak ada baris duplikat Lia/Nur baru.
3. Daftar staf
   - Setelah sinkron selesai, muat ulang Data Pegawai lalu cari "Nur Azizah".
   - Harapan: baris Nur Azizah muncul (Guru Tahfizh, SDITA, aktif) dengan NIP benar.
4. Skenario tetangga
   - Cari pegawai yang memang punya duplikat lama (nama sama persis / NIY sama + nama cocok) dan jalankan sinkron.
   - Harapan: duplikat tetap dilebur seperti biasa; tidak ada guru lain yang hilang.

## Bukti

- 2026-12-15: Worker `fbb7b21c-6d69-4342-bfa6-e386f14f9345` (pencocok `cocokStafHijrah`/`identitasStafSama` ketat) LIVE; migrasi `087_pulihkan_staf_nur_azizah_dan_lia.sql` diterapkan ke D1 production (19 query, 3 baris berubah). Verifikasi D1: Nur Azizah (`staff_1797208663939_cg33jf`, `azizaaan6@gmail.com`, NIY `200303170720252242`, Guru Tahfizh, SDITA, aktif) dan Lia (`-OviMmtPFBxlQxEsr4Q5`, NIY `199908210320222102`, Wali Kelas) masing-masing satu baris; riwayat kerja Nur tetap di id Nur (3 halaqah, 51 keaktifan, 1 penulis, 6 log akses). `/api/staff` live memuat keduanya.
- Skenario browser 1–4 belum dijalankan (menunggu `/e2e-tester`).
