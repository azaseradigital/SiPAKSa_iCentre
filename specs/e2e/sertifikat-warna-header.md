# E2E — Warna blok header sertifikat

- **Fitur**: Dialog **Penanda tangan & redaksi** di tab **Sertifikat** (modul Panitia Kegiatan) mendapat kontrol **Warna blok header**. Warna disimpan per acara (localStorage `sipak:sertifikat-warna-header:<eventId>`) dan diterapkan pada blok header template yang memilikinya — Zamrud Emas (pita 56 mm) dan Maroon Ornamen (pita 24 mm). Navy Klasik tidak punya blok header, sehingga tidak berubah. Bila warna blok terang, teks di atas blok otomatis memakai warna gelap agar tetap terbaca. Pratinjau kartu, galeri template, cetak, dan PDF vektor memakai warna yang sama.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "tambah fitur atur warna blok header".
- **Recommendation**: Recommended — mengubah tampilan berkas sertifikat yang dicetak/diunduh; tidak menambah data server.
- **Status**: **Pending** — belum dijalankan sebagai E2E browser penuh.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara, minimal 1 sertifikat terbit untuk uji cetak/PDF.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Catatan produk: warna header disimpan **per perangkat** (localStorage), bukan di server.
- Jangan mengubah data acara/sertifikat selama uji.

## Scenarios

1. **Kontrol warna tampil**
   - Tab Sertifikat → "Penanda tangan & redaksi".
   - Harapan: bagian "Warna blok header" tampil sebelum bagian penanda tangan; input warna menampilkan warna bawaan template aktif; label "Bawaan template"; tanpa tombol reset.

2. **Warna terang + kontras otomatis**
   - Pilih warna terang (mis. `#facc15`) → Simpan.
   - Harapan: pita header pratinjau kartu berubah kuning; teks "SERTIFIKAT", "PENGHARGAAN", label dan nomor sertifikat menjadi gelap dan terbaca; localStorage `sipak:sertifikat-warna-header:*` berisi `#facc15`.

3. **Galeri mengikuti warna**
   - Buka "Pilih template".
   - Harapan: pratinjau besar Zamrud dan thumbnail Zamrud/Maroon memakai warna yang dipilih; thumbnail Navy tidak berubah.

4. **Cetak dan PDF**
   - "Cetak sertifikat ini" → periksa pratinjau → "Unduh PDF".
   - Harapan: pratinjau cetak dan PDF A4 landscape memakai warna header yang sama; teks header tetap vektor dan tidak menabrak bingkai; isi lain (nama, redaksi, tanda tangan) tidak berubah.

5. **Warna diterapkan pada template lain**
   - Kembali tanpa reset → pilih "Maroon Ornamen" → "Gunakan template".
   - Harapan: pita Maroon ikut berwarna pilihan; nomor sertifikat di pita memakai teks kontras; judul "SERTIFIKAT" di bawah pita tetap maroon (bukan bagian blok header).

6. **Warna gelap menjaga teks terang**
   - Ubah warna ke gelap (mis. `#12284c`) → Simpan.
   - Harapan: pita menjadi navy; teks/nomor di atas pita tetap terang (putih/emas); tidak ada teks yang berubah menjadi gelap.

7. **Kembalikan bawaan**
   - Buka pengaturan → "Kembalikan bawaan" → Simpan.
   - Harapan: pita kembali ke warna bawaan template aktif; kunci localStorage warna header terhapus; label kembali "Bawaan template".

8. **Bertahan setelah muat ulang**
   - Set warna kustom → muat ulang halaman → buka tab Sertifikat.
   - Harapan: warna kustom masih aktif pada pratinjau; pengaturan penanda tangan dan redaksi tidak berubah.

9. **Regresi Navy Klasik**
   - Pilih template Navy dengan warna header kustom aktif.
   - Harapan: tampilan Navy sama seperti sebelumnya (tanpa pita warna); catatan di dialog menjelaskan bahwa warna berlaku pada template berblok header.

10. **Regresi alur sertifikat**
    - Ubah jumlah penanda tangan dan redaksi, lalu cetak/unduh PDF.
    - Harapan: seluruh alur lama tetap berjalan; warna header tidak mengubah geometri tanda tangan, redaksi, dan nomor.

## Evidence

Belum ada — dijalankan melalui `/e2e-tester specs/e2e/sertifikat-warna-header.md`.
