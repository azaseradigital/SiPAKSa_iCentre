# E2E — Ukuran font sertifikat kustom dan tipografi seimbang

- **Fitur**: Tab **Sertifikat** (modul Panitia Kegiatan) mendapat bagian **Ukuran font** di dialog **Pengaturan sertifikat** dengan empat peran: Nama penerima (26–38 pt), Keterangan (8–12 pt), Nama acara (11–16 pt), dan Jenis sertifikat (8–12 pt), masing-masing bertombol **Kembalikan bawaan**. Nilai disimpan per acara di perangkat (localStorage `sipak:sertifikat-font:<eventId>`), hanya bila berbeda dari bawaan template. Pratinjau kartu, galeri template, cetak, dan PDF vektor memakai ukuran yang sama. Bawaan template juga diseimbangkan: keterangan 11 pt (baris 1.4), acara 14 pt, jenis 11 pt; blok keterangan hingga tanda tangan digeser otomatis dan dibatasi agar tetap di dalam bidang 277 × 190 mm.
- **Sumber kebutuhan**: permintaan user 2026-12-12 — "ukuran font tidak seimbang, teks keterangan dan jenis terlalu kecil" dan "buat ukuran font bisa custom juga di pengaturan sertifikat".
- **Recommendation**: Recommended — mengubah tampilan berkas sertifikat yang dicetak/diunduh; tidak menambah data server.
- **Status**: **Pending** — belum dijalankan sebagai E2E browser penuh.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara; minimal 1 sertifikat terbit untuk uji cetak/PDF.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Catatan produk: ukuran font disimpan **per perangkat** (localStorage), bukan di server.
- Jangan mengubah data acara/sertifikat selama uji.

## Scenarios

1. **Bagian ukuran font tampil**
   - Tab Sertifikat → "Pengaturan sertifikat" → gulir ke bagian **Ukuran font**.
   - Harapan: empat input angka (Nama penerima, Keterangan, Nama acara, Jenis sertifikat) masing-masing menampilkan bawaan template aktif (mis. 32 / 11 / 14 / 11 pt) dengan petunjuk "Bawaan X pt · min–max pt", serta tombol "Kembalikan bawaan".

2. **Pratinjau kartu mengikuti ukuran**
   - Ubah Keterangan ke 12, Nama acara ke 15, Jenis ke 12 → Simpan.
   - Harapan: pratinjau kartu langsung memperbesar teks keterangan/acara/jenis; kotak keterangan tumbuh dan blok acara, jenis, garis pemisah, serta tanda tangan bergeser ke bawah tanpa menabrak bingkai; localStorage `sipak:sertifikat-font:*` berisi `{"keterangan":12,"acara":15,"jenis":12}`.

3. **Galeri mengikuti ukuran**
   - Buka "Pilih template".
   - Harapan: pratinjau besar dan thumbnail memakai ukuran kustom; tidak ada teks terpotong pada ketiga template (Zamrud Emas, Navy Klasik, Maroon Ornamen).

4. **Nilai maksimum tetap muat**
   - Set Nama penerima 38, Keterangan 12, Nama acara 16, Jenis 12 → Simpan.
   - Harapan: semua teks tetap di dalam bingkai; keterangan maksimal tiga baris tidak menabrak nama acara; zona tanda tangan tidak melewati batas bawah bidang (178 mm).

5. **Batas nilai dijaga**
   - Isi nilai di luar rentang (mis. Keterangan 20 atau 5), nilai desimal (11.26), dan kosongkan satu input.
   - Harapan: saat disimpan nilai dijepit ke rentang aman dan dibulatkan 0,5 pt; input kosong kembali ke bawaan template.

6. **Kembalikan bawaan**
   - Ubah beberapa ukuran → "Kembalikan bawaan" → Simpan.
   - Harapan: input kembali ke bawaan template aktif; pratinjau kembali ke tipografi bawaan; kunci localStorage `sipak:sertifikat-font:<eventId>` terhapus.

7. **Bertahan setelah muat ulang**
   - Set ukuran kustom → muat ulang halaman → buka tab Sertifikat → "Pengaturan sertifikat".
   - Harapan: nilai kustom masih tampil di input dan pratinjau; pengaturan penanda tangan, redaksi, warna, dan tampilan tidak berubah.

8. **Pindah template memakai bawaan template baru**
   - Dengan ukuran kustom aktif, pilih template lain yang bawaannya berbeda → "Gunakan template".
   - Harapan: peran yang tidak diubah mengikuti bawaan template baru; peran yang diubah tetap memakai nilai kustom; geometri tetap rapi.

9. **Cetak dan PDF**
   - "Cetak sertifikat ini" → periksa pratinjau → "Unduh PDF".
   - Harapan: pratinjau cetak dan PDF A4 landscape memakai ukuran font yang sama; teks tetap vektor, tidak terpotong dan tidak saling menabrak; isi lain (nomor, tanda tangan, footer) tidak berubah.

10. **Regresi alur sertifikat**
    - Ubah jumlah penanda tangan, redaksi, dan tempat/tanggal, lalu cetak/unduh PDF dengan ukuran font kustom.
    - Harapan: seluruh alur lama tetap berjalan; ukuran font tidak mengubah posisi relatif tanda tangan dan tanggal.

## Evidence

Belum ada — dijalankan melalui `/e2e-tester specs/e2e/sertifikat-ukuran-font.md`.
