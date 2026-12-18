# E2E — Ruang peserta di halaman jadwal publik

- **Fitur**: Halaman publik `/jadwal/:id` kini menampilkan ruang penempatan peserta ("Ruang Anda: 02" untuk ruang akhwat bernomor, "Lokasi: Masjid Thalabul Ilmi" untuk ruang non-nomor) setelah verifikasi kode pendaftaran + nomor WhatsApp.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "apakah peserta bisa cek ruangannya di App", disetujui dengan "ya lanjut" (implementasi saja; deploy belum diminta).
- **Recommendation**: Recommended
- **Status**: **Passed sebagian (production 1, 2, 5)** — 2026-12-10 deploy Worker `15b36bcd` + Pages `9f947af0` (commit `6aba5bb`). Skenario 3–4 tidak ada datanya di production (0 peserta belum ditempatkan), 6–7 butuh mengubah data nyata sehingga tidak dijalankan; ketiganya sudah diverifikasi di QA lokal.

## Environment

- Production setelah deploy Worker `sipaksa` + Pages `sipaksa-icentre`, atau dev lokal (`wrangler dev --local` 8787 + Vite 5199).
- Halaman publik: `/jadwal/<id-acara>` tanpa sesi login (jendela incognito).
- Prasyarat data: acara punya baris di `kegiatan_panitia_ruang`, peserta tertaut lewat `kegiatan_panitia_pendaftaran.peserta_id`, dan `kegiatan_panitia_peserta.ruang_id` terisi.

## Prerequisites

- Acara dengan data ruang: `workshop-kepengasuhan-2026` di production (Ruang 01–05 akhwat + Masjid Thalabul Ilmi ikhwan).
- Minimal tiga pendaftar yang diketahui kode + nomor WhatsApp-nya:
  - akhwat yang sudah ditempatkan di ruang bernomor (mis. Ruang 01/02),
  - ikhwan yang ditempatkan di Masjid Thalabul Ilmi,
  - peserta yang belum ditempatkan (`ruang_id` kosong) atau acara tanpa data ruang.
- Akun panitia untuk memindahkan/menghapus ruang bila skenario 6–7 dijalankan (ubah data, kembalikan setelahnya).

## Scenarios

1. **Akhwat di ruang bernomor**
   - Buka `/jadwal/<id>` di jendela incognito, isi kode + nomor WhatsApp akhwat yang sudah ditempatkan, kirim.
   - Harapan: di bawah identitas peserta muncul pita "Ruang Anda: 02" (dua digit, ikon pintu), warna teal senada kartu verifikasi.

2. **Ikhwan di lokasi bernama**
   - Verifikasi dengan kode + nomor ikhwan di Masjid Thalabul Ilmi.
   - Harapan: pita "Lokasi: Masjid Thalabul Ilmi" (bukan "Ruang Anda").

3. **Peserta belum ditempatkan**
   - Verifikasi dengan peserta yang `ruang_id` kosong (atau ruangnya sudah dihapus).
   - Harapan: tidak ada pita ruang/lokasi sama sekali; jadwal tetap tampil normal.

4. **Acara tanpa data ruang**
   - Verifikasi di acara yang belum punya baris `kegiatan_panitia_ruang`.
   - Harapan: tidak ada pita; perilaku lama tetap (identitas + rundown).

5. **Verifikasi gagal tidak membocorkan ruang**
   - Kode benar + nomor salah, lalu kode salah + nomor benar.
   - Harapan: pesan "Kode atau nomor WhatsApp tidak cocok…" seperti sebelumnya; tidak ada nama/ruang peserta yang tampil.

6. **Ruang diganti panitia**
   - Panitia memindahkan peserta akhwat dari Ruang 01 ke Ruang 03 (tab Ruang → pindahkan), lalu peserta membuka ulang halaman jadwal.
   - Harapan: pita berubah menjadi "Ruang Anda: 03" pada verifikasi berikutnya. Kembalikan penempatan setelah uji.

7. **Ruang dihapus setelah penempatan**
   - Panitia menghapus ruang tempat peserta berada, lalu peserta membuka ulang halaman jadwal.
   - Harapan: pita hilang (dianggap belum ditempatkan), tidak ada nama ruang basi.

## Evidence

### 2026-12-10 — production (Passed: 1, 2, 5)

Lingkungan: `https://icentresmart.my.id`, Chrome CDP 504×960, bundel live `index-ClJtVWeG-1796903245651.js` (identik dengan `dist`). Worker `15b36bcd-96ff-417f-b458-bed74812d174`, Pages deployment `9f947af0`, commit `6aba5bb`.

- [x] 1. Akhwat ruang bernomor — PASS: `WKP-D001` (Nur Azizah) menampilkan pita "Ruang Anda: 01" di atas rundown 4 hari. Screenshot `jadwal-ruang-produksi.png`; API mengembalikan `ruang: { nama: "Ruang 01", jenis: "akhwat" }`.
- [x] 2. Ikhwan lokasi — PASS: API `WKP-D004` (Tio Duarte) mengembalikan `ruang: { nama: "Masjid Thalabul Ilmi", jenis: "ikhwan" }`.
- [x] 5. Verifikasi gagal — PASS: `WKP-D001` + nomor salah → HTTP 404, tidak ada data peserta/ruang yang tampil.
- [ ] 3. Peserta belum ditempatkan — tidak dijalankan di production: 0 pendaftar tertaut tanpa ruang saat ini; diuji lokal (`ruang: null`, tanpa pita).
- [ ] 4. Acara tanpa ruang — tidak dijalankan di production: semua acara aktif sudah punya ruang atau tidak punya pendaftar; diuji lokal (`ruang: null`).
- [ ] 6. Ruang diganti — tidak dijalankan: mengubah penempatan peserta nyata; perilaku diuji lokal lewat PUT penempatan.
- [ ] 7. Ruang dihapus — tidak dijalankan: menghapus ruang produksi; diuji lokal (`ruang: null`).

### QA lokal 2026-12-10 (Worker `wrangler dev --local` + Vite 5199, Chrome CDP)

Data uji lokal `uji-ruang-lokal` (tidak ada di production), divariasikan lewat baris pendaftaran sementara yang dihapus setelah uji.

- Endpoint `POST /api/kegiatan-panitia/uji-ruang-lokal/jadwal-peserta`:
  - `URL-D001` → `ruang: { nama: "Ruang 02", jenis: "akhwat" }`.
  - `URL-D004` → `ruang: { nama: "Masjid Thalabul Ilmi", jenis: "ikhwan" }`.
  - `URL-D007` (peserta tanpa ruang) → `ruang: null`.
  - Acara `uji-tanpa-ruang` → `ruang: null`.
  - `URL-D008` (ruang tersimpan sudah dihapus) → `ruang: null`.
  - Kode salah / nomor salah → HTTP 404.
- Browser 504×960: "Ruang Anda: 02", "Lokasi: Masjid Thalabul Ilmi", peserta tanpa ruang tanpa pita. Screenshot `jadwal-ruang-akhwat.png`, `jadwal-ruang-ikhwan.png`, `jadwal-ruang-gelap.png` di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.
- Unit check `npm run check:ruang-kegiatan` (5 cek baru `labelRuangPeserta`): lolos. `npm run check:kegiatan-panitia`: lolos. `tsc` app 674 error baseline (0 di berkas terkait); Worker hanya error `index.ts` Headers yang sudah ada. `npm run build`: sukses.
