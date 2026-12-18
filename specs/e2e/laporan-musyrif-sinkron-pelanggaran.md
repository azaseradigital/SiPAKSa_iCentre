# E2E — Sinkron Pelanggaran Laporan Musyrif Dua Arah

- **Sumber kebutuhan:** Audit `/laporan-musyrif` nomor 3 — edit baris pelanggaran
  setelah `syncedToPelanggaran` tidak memperbarui catatan D1/poin, hapus baris
  atau laporan tidak menarik poin, dan id `musyrif_plg-${Date.now()}` bisa bentrok.
- **Perilaku yang diuji:** Baris tersinkron ditulis ulang saat laporan disimpan
  (PATCH `/api/pelanggaran/:id`, poin menyesuaikan selisih), baris yang dihapus
  dari laporan menarik poinnya saat disimpan, hapus laporan di arsip menarik
  semua poin pelanggarannya, pindah santri memindahkan poin, dan id baris baru
  selalu unik.
- **Rekomendasi:** Recommended — logika rencana sinkron dan PATCH Worker sudah
  dicek lewat `npm run check:sinkron-musyrif` dan `check:pelanggaran-points`,
  tetapi alur simpan/hapus di browser + D1 nyata belum diuji.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 8080) dengan proxy `/api` ke Worker yang sudah
  memuat PATCH `studentId` (perlu deploy Worker terbaru) dan akun staf/musyrif uji.
- Dua santri uji berbeda dengan poin awal tercatat (mis. Santri A poin 0,
  Santri B poin 0) untuk skenario pindah santri.

## Skenario

1. **Baris baru tersinkron saat simpan**
   - Tambah pelanggaran baru (santri A, 2 poin), simpan laporan.
   - Ada `POST /api/pelanggaran` dengan id `musyrif_plg-...`; poin Santri A naik
     2; badge baris menjadi "Poin Tersinkron".
2. **Edit baris tersinkron memperbarui poin**
   - Ubah jenis pelanggaran dan poin baris tersinkron (2 → 4), simpan laporan.
   - Ada `PATCH /api/pelanggaran/musyrif_...`; poin Santri A naik 2 lagi
     (total 4). Simpan ulang tanpa perubahan: tidak ada kenaikan ganda.
3. **Hapus baris tersinkron menarik poin**
   - Hapus baris tersebut dari laporan, simpan laporan.
   - Ada `DELETE /api/pelanggaran/musyrif_...`; poin Santri A kembali 0 dan
     catatan hilang dari riwayat pelanggaran aktif.
4. **Pindah santri memindahkan poin**
   - Tambah pelanggaran untuk Santri A (2 poin), simpan; lalu ganti pilihan
     santri ke Santri B pada baris yang sama, simpan.
   - Poin Santri A kembali 0, poin Santri B naik 2, `student_id` catatan pusat
     menjadi Santri B.
5. **Hapus laporan di arsip menarik poin**
   - Buka Arsip, hapus laporan yang memiliki pelanggaran tersinkron.
   - Ada `DELETE /api/pelanggaran/musyrif_...` untuk tiap baris tersinkron,
     poin santri terkait berkurang, lalu laporan hilang dari arsip.
   - Jika jaringan gagal di tengah, laporan tetap ada di arsip dan percobaan
     ulang berhasil tanpa mengurangi poin dua kali.
6. **Id baris unik**
   - Tambah dua pelanggaran berturut-turut cepat; id baris berbeda dan kedua
     catatan pusat tercipta terpisah saat disimpan.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
