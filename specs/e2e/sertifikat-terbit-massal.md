# E2E — Terbitkan sertifikat massal (acara >100 peserta)

- **Defect**: Menekan **Terbitkan … sertifikat** di tab **Sertifikat** untuk banyak peserta (mis. acara `workshop-kepengasuhan-2026`) gagal dengan `POST /api/kegiatan-panitia/:id/sertifikat` → HTTP 500 dan pesan browser "blocked by CORS policy: No 'Access-Control-Allow-Origin' header".
- **Sumber kebutuhan**: laporan user 2026-12-15 (stack `createSertifikat` di `PanitiaKegiatanDetailPage` / `SertifikatTab`).
- **Recommendation**: Recommended — defect muncul di batas browser (fetch lintas origin + error 500); root cause (batas 100 parameter D1 dan rejection async yang lolos dari catch) sudah ditutup cek lokal `check:kegiatan-sertifikat`.
- **Status**: **Pending** — perbaikan Worker belum di-deploy; E2E browser dijalankan setelah deploy Worker.

## Environment

- Pages produksi `https://icentresmart.my.id` (atau dev lokal yang memproksi Worker).
- Worker `sipaksa` sudah memuat perbaikan `saveSertifikat` (query `IN` dipecah per 40 id, INSERT multi-baris 9 baris, dispatch `await`) dan DB D1 punya acara dengan **lebih dari 100 peserta** yang belum punya sertifikat jenis tersebut.
- Sesi login Super Admin / panitia yang boleh mengubah acara.

## Prerequisites

- Acara uji dengan >100 peserta (mis. `workshop-kepengasuhan-2026`); catat jumlah peserta eligible dan jumlah sertifikat yang sudah ada sebelum uji agar tahu angka harapan.
- Jangan menghapus data acara; gunakan acara uji atau jenis sertifikat yang belum dipakai bila perlu.
- DevTools terbuka pada tab Network dan Console.

## Scenarios

1. **Terbitkan massal >100 peserta**
   - Buka detail acara → tab **Sertifikat** → pilih **Pilih semua** (atau centang >100 peserta) → klik **Terbitkan N sertifikat**.
   - Harapan: `POST /api/kegiatan-panitia/:id/sertifikat` merespons HTTP 200 dengan `{ ok: true, data: { created: N, ids: [...] } }`, tidak ada pesan CORS di Console, toast "N sertifikat dibuat", daftar **Sertifikat terbit** bertambah N dengan nomor berurutan unik.

2. **Penerbitan ulang tidak menggandakan**
   - Ulangi langkah 1 untuk jenis yang sama.
   - Harapan: respons 200 `created: 0`, seluruh peserta dilewati, jumlah sertifikat tidak bertambah, tidak ada error.

3. **Penerima manual**
   - Klik **Penerima manual** → isi nama → **Buat Sertifikat**.
   - Harapan: respons 200, satu sertifikat baru berjenis sesuai pilihan dengan nomor lanjutan, toast sukses.

4. **Cetak/unduh PDF setelah terbit massal**
   - Centang beberapa sertifikat → **Cetak terpilih** → **Unduh PDF**.
   - Harapan: PDF terbentuk untuk semua sertifikat terpilih, nama dan nomor sesuai data, tidak ada error konsol.

5. **Regresi tab lain**
   - Muat ulang detail acara; buka tab Ringkasan/Peserta/Absensi.
   - Harapan: statistik sertifikat terbit sesuai jumlah baru; tab lain tetap berfungsi.

## Evidence

_(belum ada — menunggu deploy Worker dan `/e2e-tester`)_
