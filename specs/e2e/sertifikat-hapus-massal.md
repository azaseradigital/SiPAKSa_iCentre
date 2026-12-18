# E2E — Hapus massal sertifikat yang sudah terbit

- **Fitur**: Tab **Sertifikat** pada detail acara mendapat kemampuan hapus massal: pilih beberapa/semua sertifikat lewat checkbox (termasuk checkbox kepala tabel "Pilih semua"), klik **Hapus terpilih (N)**, konfirmasi, lalu Worker menghapus dalam potongan 40 id (`DELETE /api/kegiatan-panitia/:id/sertifikat` body `{ ids }`).
- **Sumber kebutuhan**: permintaan user 2026-12-15 — "saya mau hapus secara massal sertifikat yg sdh terbit".
- **Recommendation**: Required — alur destruktif (state transition yang menghapus data permanen) dan tampil di UI; backend sudah ditutup cek lokal `check:kegiatan-sertifikat` (120 id, isolasi acara lain, ids kosong 400, id tak ada 0), tetapi bukti browser tetap diperlukan.
- **Status**: **Pending** — Worker `ef5b8576` dan Pages `f1c9a570` sudah tayang 2026-12-15; E2E browser siap dijalankan lewat `/e2e-tester`.

## Environment

- Pages produksi `https://icentresmart.my.id` (atau dev lokal yang memproksi Worker).
- Worker `sipaksa` sudah memuat `deleteSertifikatMassal` dan dispatch `DELETE /api/kegiatan-panitia/:id/sertifikat` tanpa `itemId`.
- Sesi login Super Admin / panitia yang boleh mengubah acara.

## Prerequisites

- Acara uji dengan **>40 sertifikat** (mis. acara uji atau salinan lokal; **jangan** menjalankan skenario hapus di `workshop-kepengasuhan-2026` produksi tanpa izin eksplisit user). Catat jumlah sertifikat sebelum uji.
- Akun dengan hak ubah acara, dan bila memungkinkan satu akun baca-saja (staf biasa) untuk memeriksa tombol hapus tersembunyi.
- DevTools terbuka di tab Network dan Console.

## Scenarios

1. **Hapus sebagian lewat checkbox**
   - Buka detail acara → tab **Sertifikat** → centang 2 sertifikat → klik **Hapus terpilih (2)** → konfirmasi dialog.
   - Harapan: `DELETE /api/kegiatan-panitia/:id/sertifikat` (body `{ ids: [...] }`) merespons HTTP 200 `{ ok: true, data: { deleted: 2 } }`; toast "2 sertifikat dihapus"; kedua baris hilang dari tabel; pilihan checkbox kosong kembali; tidak ada error konsol/CORS.

2. **Pilih semua + hapus massal (batas potongan)**
   - Klik checkbox kepala tabel (Pilih semua) → pastikan tombol berubah menjadi **Hapus terpilih (N)** dengan N = jumlah seluruh sertifikat → klik, konfirmasi.
   - Harapan: bila N > 40, Worker tetap 200 dan menghapus seluruh N (kueri dipecah per 40 id); tabel kosong menampilkan "Belum ada sertifikat."; deskripsi "0 sertifikat tercatat".

3. **Batal konfirmasi tidak menghapus**
   - Pilih 1–2 sertifikat → klik **Hapus terpilih** → tekan **Batal**.
   - Harapan: tidak ada request DELETE; jumlah sertifikat tidak berubah.

4. **Tombol nonaktif tanpa pilihan**
   - Kosongkan pilihan (atau muat ulang halaman).
   - Harapan: tombol **Hapus terpilih (0)** dalam keadaan nonaktif; tidak bisa memicu dialog.

5. **Hak akses baca-saja**
   - Login sebagai staf yang boleh melihat detail acara tetapi tidak boleh mengubah.
   - Harapan: tombol **Hapus terpilih** tidak tampil; tombol hapus per baris juga tidak tampil; hanya tombol cetak yang muncul.

6. **Isolasi acara & refresh**
   - Setelah menghapus di acara A, buka acara B yang punya sertifikat sendiri, lalu muat ulang acara A.
   - Harapan: sertifikat acara B utuh; acara A tetap menampilkan sisa sertifikat sesuai data server (tidak ada baris hantu); nomor sertifikat yang tersisa tidak berubah.

## Evidence

_(belum ada — menunggu deploy Worker + Pages dan `/e2e-tester`)_
