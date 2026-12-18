# E2E — Bingkai dan ornamen sertifikat

- **Fitur**: Dialog **Pengaturan sertifikat** di tab **Sertifikat** (modul Panitia Kegiatan) mendapat dua bagian baru. **Bingkai**: tampil/sembunyi, warna, ketebalan (tipis/sedang/tebal), dan sudut (membulat/tegak) untuk garis luar dan dalam. **Ornamen**: tampil/sembunyi, warna, dan kepekatan (halus/sedang/tegas) untuk motif dekoratif — watermark, arabesque, lengkung, dan kerawang. Stempel segel tidak termasuk ornamen. Pengaturan disimpan per acara (localStorage `sipak:sertifikat-tampilan:<eventId>`) dan dipakai bersama oleh pratinjau kartu, galeri template, cetak, dan PDF vektor.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "atur frame dan warna frame; atur ornamen".
- **Recommendation**: Recommended — mengubah tampilan berkas sertifikat yang dicetak/diunduh; tidak menambah data server.
- **Status**: **Passed** — 11/11 skenario lolos E2E browser pada 2026-12-10 (dev lokal; lihat Evidence).

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara, minimal 1 sertifikat terbit untuk uji cetak/PDF.
- Template aktif awal: Zamrud Emas.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Catatan produk: pengaturan bingkai/ornamen disimpan **per perangkat** (localStorage), bukan di server.
- Jangan mengubah data acara/sertifikat selama uji.

## Scenarios

1. **Kontrol bingkai dan ornamen tampil**
   - Tab Sertifikat → "Pengaturan sertifikat".
   - Harapan: bagian "Bingkai" dan "Ornamen" tampil di antara warna blok header dan penanda tangan; bingkai/ornamen aktif secara bawaan; input warna menampilkan warna bawaan template aktif dengan label "Bawaan template".

2. **Warna dan ketebalan bingkai**
   - Pilih warna bingkai (mis. `#7c2d12`) dan ketebalan "Tebal" → Simpan.
   - Harapan: garis bingkai luar dan dalam berubah ke warna pilihan; ketebalan luar 0,8 mm dan dalam 0,4 mm (0,5/0,25 × 1,6); lingkaran segel tetap emas; localStorage berisi `warna: "#7c2d12"` dan `tebal: "tebal"`.

3. **Sudut tegak**
   - Ubah sudut menjadi "Tegak" → Simpan.
   - Harapan: kedua bingkai tampil tanpa radius sudut; memilih "Membulat (bawaan)" mengembalikan radius 3 mm/2 mm khas template.

4. **Sembunyikan bingkai**
   - Nonaktifkan "Bingkai" → Simpan.
   - Harapan: garis luar dan dalam hilang dari pratinjau; teks, pita, segel, dan tanda tangan tetap utuh dan tidak bergeser.

5. **Warna dan kepekatan ornamen**
   - Pilih warna ornamen (mis. `#1d4ed8`) dan kepekatan "Tegas" → Simpan.
   - Harapan: watermark berubah warna dengan opasitas 0,08 (0,05 × 1,5); arabesque/kerawang pada template lain memakai warna dan kepekatan yang sama; stempel bintang di dalam segel tidak berubah.

6. **Sembunyikan ornamen**
   - Nonaktifkan "Ornamen" → Simpan.
   - Harapan: watermark dan motif dekoratif hilang; stempel segel dan seluruh teks tetap tampil; template Maroon kehilangan lengkung/kerawang tetapi segelnya tetap.

7. **Galeri mengikuti pengaturan**
   - Buka "Pilih template".
   - Harapan: pratinjau besar dan thumbnail memakai warna/ketebalan bingkai serta warna/kepekatan ornamen yang aktif; menyembunyikan bingkai/ornamen juga berlaku di galeri.

8. **Cetak dan PDF**
   - "Cetak sertifikat ini" → periksa pratinjau → "Unduh PDF".
   - Harapan: pratinjau cetak dan PDF A4 landscape memakai bingkai/ornamen yang sama dengan layar; garis tetap vektor; tata letak nama, redaksi, dan tanda tangan tidak berubah.

9. **Bertahan setelah muat ulang**
   - Set warna bingkai, ketebalan, sudut, dan ornamen kustom → muat ulang halaman → buka tab Sertifikat.
   - Harapan: semua pengaturan tampil kembali pada pratinjau; pengaturan penanda tangan, redaksi, dan warna header tidak berubah.

10. **Kembalikan bawaan**
    - Buka pengaturan → tombol "Kembalikan bawaan" pada warna bingkai dan ornamen, kembalikan pilihan ketebalan/sudut/kepekatan → Simpan.
    - Harapan: bingkai dan motif kembali ke desain asli template; nilai localStorage menjadi `warna: ""`, `tebal: "sedang"`, `membulat: true`, `kepekatan: "sedang"`; aktifkan kembali bingkai/ornamen bila sebelumnya disembunyikan.

11. **Regresi warna header dan alur sertifikat**
    - Tetapkan warna blok header lalu ubah bingkai/ornamen; ubah jumlah penanda tangan dan redaksi; cetak/unduh PDF.
    - Harapan: warna header, kontras teks, geometri tanda tangan, dan redaksi tetap berjalan seperti sebelumnya.

## Evidence

Dijalankan **2026-12-10** (WIB) di dev lokal `http://localhost:5199/kegiatan-panitia/workshop-kepengasuhan-2026`, sesi Super Admin (Azali Abdul Ghani), template aktif Zamrud Emas. Artefak di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.

1. **Kontrol bingkai dan ornamen tampil** — Passed
   - Tindakan: buka tab Sertifikat → "Pengaturan sertifikat".
   - Hasil: bagian "Bingkai" dan "Ornamen" tampil setelah warna blok header dan sebelum penanda tangan; checkbox aktif; warna menampilkan "Bawaan template" dengan nilai bawaan template; kontrol ketebalan/sudut/kepekatan tampil.
   - Bukti: `e2e-bingkai-01-dialog.png`.

2. **Warna dan ketebalan bingkai** — Passed
   - Tindakan: warna `#7c2d12`, ketebalan "Tebal" → Simpan.
   - Hasil: garis bingkai luar dan dalam berubah ke `rgb(124, 45, 18)`; tebal luar 0,8 mm dan dalam 0,4 mm (0,5/0,25 × 1,6); segel tetap emas; localStorage `sipak:sertifikat-tampilan:workshop-kepengasuhan-2026` berisi `"warna":"#7c2d12","tebal":"tebal"`.
   - Bukti: `e2e-bingkai-02-warna-tebal.png`.

3. **Sudut tegak** — Passed
   - Tindakan: sudut "Tegak" → Simpan; lalu "Membulat (bawaan)" → Simpan.
   - Hasil: kedua bingkai tampil tanpa radius (0); kembali ke membulat memulihkan radius 3 mm/2 mm.
   - Bukti: `e2e-bingkai-03-sudut-tegak.png`.

4. **Sembunyikan bingkai** — Passed
   - Tindakan: nonaktifkan "Bingkai" → Simpan.
   - Hasil: garis luar dan dalam hilang dari pratinjau kartu; pita, teks, segel, dan tanda tangan tetap utuh tanpa pergeseran.
   - Bukti: `e2e-bingkai-04-tanpa-bingkai.png`.

5. **Warna dan kepekatan ornamen** — Passed
   - Tindakan: bingkai diaktifkan kembali; warna ornamen `#1d4ed8`, kepekatan "Tegas" → Simpan.
   - Hasil: watermark berubah biru dengan opasitas 0,08 (0,05 × 1,5); stempel bintang dalam segel tidak berubah.
   - Bukti: `e2e-bingkai-05-ornamen.png`.

6. **Sembunyikan ornamen** — Passed
   - Tindakan: nonaktifkan "Ornamen" → Simpan; buka galeri dan cek Maroon Ornamen.
   - Hasil: watermark/motif dekoratif hilang; segel dan teks tetap; pratinjau Maroon kehilangan lengkung/kerawang tetapi segelnya tetap.
   - Bukti: `e2e-bingkai-06-tanpa-ornamen.png`, `e2e-bingkai-06b-galeri-maroon.png`.

7. **Galeri mengikuti pengaturan** — Passed
   - Tindakan: buka "Pilih template".
   - Hasil: pratinjau besar dan semua thumbnail memakai warna/ketebalan bingkai serta warna/kepekatan ornamen yang aktif; status bingkai/ornamen tersembunyi ikut berlaku.
   - Bukti: `e2e-bingkai-07-galeri.png`.

8. **Cetak dan PDF** — Passed
   - Tindakan: "Cetak sertifikat ini" → periksa pratinjau → "Unduh PDF".
   - Hasil: overlay cetak dan PDF A4 landscape memakai bingkai/ornamen yang sama dengan layar; garis dan teks tetap vektor; tata letak nama, redaksi, dan tanda tangan tidak berubah. PDF 56.775 byte.
   - Bukti: `e2e-bingkai-08-cetak.png`, `e2e-bingkai-08-pdf.png`, `unduhan-sertifikat/Sertifikat_workshop-kepengasuhan-2026_1796857032759.pdf`.

9. **Bertahan setelah muat ulang** — Passed
   - Tindakan: atur warna/ketebalan/sudut bingkai dan ornamen kustom → muat ulang halaman → buka tab Sertifikat.
   - Hasil: seluruh pengaturan tampil kembali; penanda tangan, redaksi, dan warna header tidak berubah.
   - Bukti: `e2e-bingkai-09-reload.png`.

10. **Kembalikan bawaan** — Passed
    - Tindakan: "Kembalikan bawaan" pada warna bingkai dan ornamen; kembalikan ketebalan/sudut/kepekatan → Simpan.
    - Hasil: bingkai dan motif kembali ke desain template; localStorage `"warna":"","tebal":"sedang","membulat":true,"kepekatan":"sedang"` dengan `tampil: true`; tampilan visual sama dengan awal.
    - Bukti: `e2e-bingkai-10-bawaan.png`.

11. **Regresi warna header dan alur sertifikat** — Passed
    - Tindakan: warna blok header `#facc15`; ubah redaksi menjadi berakhiran " (uji E2E)"; penanda tangan diubah ke "1 orang"; lalu "Cetak sertifikat ini" → "Unduh PDF".
    - Hasil: pita header kartu dan overlay cetak `rgb(250, 204, 21)`; "SERTIFIKAT", "PENGHARGAAN", label, dan nomor memakai teks gelap (`rgb(15, 23, 42)` / `rgb(107, 83, 16)`) sehingga terbaca; redaksi " (uji E2E)" tampil di overlay dan PDF; hanya 1 blok tanda tangan (Mudir, Ustadz Ali Agustian. LC) tanpa sisa penanda tangan kedua; geometri garis tanda tangan dan nama tidak bertabrakan dengan bingkai; PDF vektor 56.705 byte.
    - Pemulihan perangkat: `sipak:sertifikat-ttd` dan `sipak:sertifikat-redaksi` dikembalikan ke nilai awal (2 penanda tangan, redaksi tanpa " (uji E2E)"), kunci `sipak:sertifikat-tampilan:*` dan `sipak:sertifikat-warna-header:*` dihapus; setelah muat ulang kartu kembali ke Zamrud Emas bawaan dengan 2 penanda tangan.
    - Bukti: `e2e-bingkai-11-header-ttd.png`, `e2e-bingkai-11-cetak.png`, `e2e-bingkai-11-pdf.png`, `e2e-bingkai-11-pdf-sheet.png`, `unduhan-sertifikat/Sertifikat_workshop-kepengasuhan-2026_1796857336829.pdf`, `e2e-bingkai-11-pulih.png`.
