# E2E — Template sertifikat dari blueprint (7 template)

- **Fitur**: Katalog template sertifikat kegiatan berisi 7 desain. Empat desain baru adalah **port langsung** dari blueprint `sertifikat-blueprint/CertificateTemplates.tsx` (bukan sekadar penggantian warna):
  - **Zamrud Tradisional** — latar `#FBFAF4`, empat blok sudut organik bergradasi `#0A3A22→#1C7A4A` dengan garis emas melengkung, bingkai emas tipis 50%, plat nama krem berbingkai emas ganda, pita hijau, judul Cinzel.
  - **Klasik Bingkai** — latar `#FFFDF5`, pola bintang halus, bingkai luar emas 4 px dan bingkai dalam maroon, siku sudut dengan wajik emas, plat nama krem, pita maroon.
  - **Sacred Midnight** — latar navy bergradasi `#0E1F3A→#0A1628`, pola bintang emas, bingkai emas + hijau, siku sudut berwajik, judul dan nama emas, paragraf/jabatan/nama tanda tangan terang.
  - **Modern Minimal** — bidang putih, pilar hijau di kedua sisi dengan garis emas, segitiga diagonal, bilah emas bawah; tanpa bingkai dan tanpa segel.
  - Tipografi blueprint: Cinzel (judul/jenis), Cormorant Garamond (nama/pembuka/penutup), Lora (isi/jabatan); nama penerima beserta gelarnya mengecil otomatis agar muat satu baris di lebar plat.
  - Engine bersama DOM (`SertifikatLembar`) dan PDF vektor (`sertifikatPdf`) mendukung jalur absolut (`m/l/c/q/z`), isi gradasi diagonal, poligon, motif `pola-bintang-besar`/`sudut-hias`, huruf besar, tengah vertikal, serta warna/jabatan/font/tata letak tanda tangan per zona. Jumlah penanda tangan tetap 1 atau 2 orang.
- **Sumber kebutuhan**: permintaan user 2026-12-12 — "tambah template dan desain : `sertifikat-blueprint/CertificateTemplates.tsx`", "penanda tangan tetap bisa 1 dan bisa 2", lalu "belum mengambil apa adanya dari kode saya".
- **Recommendation**: Recommended — mengubah berkas sertifikat yang dicetak/diunduh; tidak menambah data server.
- **Status**: **Pending** — implementasi port blueprint dan seluruh cek non-browser lolos 2026-12-12; blok tanda tangan Zamrud Tradisional dinaikkan agar nama tidak menimpa sudut/lengkung bawah. QA visual implementasi (bukan E2E formal) sudah dilakukan untuk galeri, besar pratinjau keempat template, 1 penanda tangan, satu toggle ornamen, dan tanda tangan Zamrud Tradisional 1/2 orang. Skenario E2E lengkap di bawah belum dijalankan ulang sebagai satu rangkaian.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara; minimal 1 sertifikat terbit untuk uji cetak/PDF.
- Font Google (Cinzel, Cormorant Garamond, Lora) harus dapat dimuat; tanpa jaringan, pratinjau DOM memakai fallback Georgia.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Catatan produk: pilihan template, redaksi, ukuran font, tampilan, dan penanda tangan disimpan **per perangkat** (localStorage), bukan di server.
- Untuk uji 1/2 penanda tangan, gunakan dialog "Pengaturan sertifikat".
- Dokumentasi hasil: PDF memakai Times sebagai pengganti Cinzel/Cormorant Garamond/Lora karena font webfont tidak disematkan.

## Scenarios

1. **Galeri menampilkan tujuh template**
   - Buka tab Sertifikat → "Pilih template".
   - Harapan: daftar berisi 7 template: Zamrud Emas, Navy Klasik, Maroon Ornamen, Zamrud Tradisional, Klasik Bingkai, Sacred Midnight, Modern Minimal; setiap baris menampilkan thumbnail yang dapat diklik dan pratinjau besar ikut berubah.
   - Tutup dan buka ulang galeri tanpa reload; pratinjau besar harus tetap tampil (regresi perbaikan ResizeObserver).

2. **Zamrud Tradisional sesuai blueprint**
   - Pilih Zamrud Tradisional.
   - Harapan: empat sudut organik hijau bergradasi, garis emas melengkung di atasnya, bingkai emas tipis, plat nama krem berbingkai ganda, pita hijau "PESERTA", judul Cinzel; paragraf kegiatan dan penutup berada di tengah tanpa menembus bingkai; baris kaki tetap di dalam bidang.
   - Blok tanda tangan berada di bidang krem: baris jabatan, garis nama, dan nama penanda tangan harus di atas lengkung emas serta tidak menimpa blok sudut hijau, baik untuk 1 maupun 2 penanda tangan (penyesuaian keterbacaan dari komposisi blueprint).

3. **Klasik Bingkai sesuai blueprint**
   - Pilih Klasik Bingkai.
   - Harapan: pola bintang halus memenuhi latar, bingkai luar emas tebal dan bingkai dalam maroon, siku sudut berwajik di empat pojok, plat nama krem, pita maroon, judul maroon; tidak ada teks yang bertumpuk dengan bingkai.

4. **Sacred Midnight terbaca di latar gelap**
   - Pilih Sacred Midnight.
   - Harapan: latar navy bergradasi, pola bintang emas, bingkai emas + hijau dengan siku berwajik; judul emas, nama penerima emas di plat navy; paragraf terang; tanggal dan nama penanda tangan `#E8E4D4`, jabatan emas `#D4AF37`, garis tanda tangan terang; tidak ada teks gelap di atas latar gelap.

5. **Modern Minimal rapi**
   - Pilih Modern Minimal.
   - Harapan: pilar hijau penuh di kiri–kanan, garis emas di sisi dalam pilar, segitiga diagonal di pojok atas, bilah emas di bawah; seluruh teks di area putih; tidak ada bingkai maupun segel; nama penanda tangan tidak menimpa bilah bawah.

6. **Satu penanda tangan**
   - Pengaturan sertifikat → pilih "1 orang" → isi jabatan/nama → Simpan.
   - Harapan: satu blok tanda tangan di slot kanan, baris tempat/tanggal di atas kolom tersebut, segel tengah tetap terlihat (kecuali Modern Minimal yang tanpa segel); berlaku untuk keempat template baru. Pada Zamrud Tradisional, nama tetap berada di bidang krem di atas lengkung emas.

7. **Dua penanda tangan**
   - Pengaturan sertifikat → pilih "2 orang" → isi kedua jabatan/nama → Simpan.
   - Harapan: kolom kiri–kanan simetris di dalam zona, tanggal di tengah, tidak ada kolom bertumpuk atau keluar bidang; berlaku untuk keempat template baru. Pada Zamrud Tradisional, kedua nama berada di bidang krem tanpa menyentuh lengkung emas/sudut hijau.

8. **Pengaturan tampilan pada template baru**
   - Pada masing-masing template baru: sembunyikan bingkai, ubah warna/ketebalan/sudut bingkai, sembunyikan ornamen, ubah warna/kepekatan ornamen, lalu kembalikan.
   - Harapan: bingkai kotak serta ornamen `jalur`/`poligon`/`motif` mengikuti pengaturan; stempel segel tidak ikut tersembunyi; susunan teks tidak berubah. Warna blok header hanya berlaku pada Zamrud Emas dan Maroon Ornamen.

9. **Ukuran font**
   - Bawaan tiap template baru: nama 26 pt (mengecil otomatis agar nama + gelar muat satu baris), teks redaksi 10,5 pt, jenis 14,9 pt. Uji juga nilai maksimum 38 / 10,5 / 16 pt.
   - Harapan: kedua paragraf redaksi menyesuaikan tinggi dan blok tanda tangan bergeser turun, tetapi seluruhnya tetap di dalam bidang 277 × 190 mm dan tidak menabrak segel/tanda tangan.

10. **Cetak dan PDF**
    - "Cetak sertifikat ini" → "Unduh PDF" untuk minimal satu template terang dan Sacred Midnight.
    - Harapan: PDF A4 landscape memakai geometri, motif, warna, dan susunan tanda tangan yang sama dengan pratinjau; teks tetap vektor; gradasi tergambar sebagai pita vektor; tidak ada baris terpotong. Font PDF memakai Times (pengganti webfont) — perbedaan ini diketahui dan dicatat.

11. **Regresi tiga template lama**
    - Pilih Zamrud Emas, Navy Klasik, dan Maroon Ornamen.
    - Harapan: tampilan dan perilaku tidak berubah dibanding sebelum penambahan template.

## Evidence

### Status bukti

- **Belum ada bukti E2E formal** untuk desain hasil port blueprint. Spec ini tetap Pending sampai rangkaian skenario di atas dijalankan.
- Bukti E2E 2026-12-12 di bawah **mengacu pada desain adaptasi sebelumnya** (sebelum port blueprint) dan tidak lagi mewakili tampilan saat ini, kecuali skenario 1 (perbaikan galeri) dan skenario 10 (jalur generator PDF) yang masih relevan secara mekanisme.

### QA implementasi 2026-12-12 (bukan E2E)

Dijalankan di dev lokal `http://localhost:5199`, acara `/kegiatan-panitia/workshop-kepengasuhan-2026`, lewat Chrome headless (CDP port 9223). Tangkapan di `C:\Users\Asus\.qoder\tmp\sipaksa-visual`.

1. **Galeri + pratinjau besar keempat template** — terlihat berbeda jelas dari tiga template lama.
   - Zamrud Tradisional: `galeri-zamrud-tradisional.png`, `tab-zamrud-tradisional.png`
   - Klasik Bingkai: `galeri-klasik-bingkai3.png`
   - Sacred Midnight: `galeri-midnight.png`
   - Modern Minimal: `galeri-modern.png`
2. **Pilihan template tersimpan** — "Gunakan template" menulis `localStorage` `sipak:sertifikat-template:workshop-kepengasuhan-2026` = `zamrud-tradisional`; kartu "Desain sertifikat" langsung menampilkan template baru.
3. **Satu penanda tangan** — `galeri-satu-ttd.png`: satu blok tanda tangan pindah ke slot kanan; tanggal di atas kolom; kartu ringkasan menyebut "1 penanda tangan".
4. **Toggle ornamen** — `galeri-ornamen-off.png`: garis emas lengkung (lapisan `jalur`) hilang saat ornamen dimatikan, blok sudut dan teks tetap; ornamen dipulihkan sesudahnya.
5. **Pengaturan template baru** — `pengaturan-zamrud-tradisional.png`, `pengaturan-bawah.png`: bingkai/ornamen aktif; bawaan font terbaca Nama 26 (26–38), Teks redaksi 10,5 (8–10,5), Jenis 14,9 (8–16).
6. **Perbaikan keterbacaan tanda tangan Zamrud Tradisional (2026-12-12)** — zona tanda tangan dinaikkan dari `y = PY(628)` ke `PY(612)` dan jarak internal dirapatkan (`jabatan PY(22)`, `garis PY(51)`, `nama PY(56)`) sehingga jabatan, garis, dan nama berada di bidang krem di atas lengkung emas. Bukti 2 penanda tangan: `sig-fix-zoom.png`; 1 penanda tangan: `sig-fix-zoom-1ttd.png`; konteks galeri: `sig-fix-galeri.png`. Tidak ada nama yang menimpa blok sudut atau lengkung emas.
7. **Pemulihan baseline** — template dikembalikan ke `zamrud-emas`, penanda tangan ke 2 orang, ornamen aktif.
8. **Nama + gelar satu baris (2026-12-15)** — pratinjau Klasik Bingkai dengan "ZA UMMU RAIHAN, AMD. KEB., C. HTECH, CTRS." (14,6 pt) dan "MUHAMMAD ARIFIN SIREGAR, S. KOM, LC., M. PD., CPS." (12,2 pt) tampil satu baris di dalam plat; Zamrud Emas dengan "Muhammad Arifin Siregar, S. Kom, Lc., M. Pd., CPS." tampil satu baris (24 pt). `scrollWidth = clientWidth` pada lapisan nama; bukti `nama-baris-0.png`, `nama-baris-1.png`, `nama-baris-2.png`. PDF memakai satu baris teks (`check:sertifikat-pdf`).

### Cek non-browser (lolos 2026-12-12)

- `npm run check:sertifikat-template` — katalog 7 template; geometri jalur/poligon/motif di dalam bidang; tipografi dan font tiap template; 1/2 kolom tanda tangan; batas ukuran font maksimum; pengaturan bingkai/ornamen; regresi khusus Zamrud Tradisional memastikan dasar nama penanda tangan berada di atas lengkung emas pada titik tengah kolom untuk 1 dan 2 penanda tangan.
- `npm run check:sertifikat-pdf` — PDF vektor untuk Zamrud Emas, Zamrud Tradisional, Klasik Bingkai, Modern Minimal, Sacred Midnight: A4 landscape 297 × 210 mm, teks vektor tanpa raster, semua teks di bidang 277 × 190 mm, warna nama/ttd per template, gradasi Midnight sebagai pita vektor, 1/2 penanda tangan.
- `npx tsc -p tsconfig.app.json --noEmit` — tidak ada error pada berkas sertifikat.
- `npx eslint` pada berkas engine, template, PDF, dua cek, `SertifikatLembar`, `SertifikatGaleriDialog` — bersih.

### Bukti E2E sebelumnya (arsip, desain adaptasi lama)

1. **Galeri 7 template — FAILED saat eksekusi, lalu DIPERBAIKI dan PASSED**
   - Penyebab: effect `[open]` pada `SertifikatGaleriDialog.tsx` meng-observe node yang sedang animasi keluar; saat reopen `wadahRef.current` masih null.
   - Perbaikan: observer dipasang lewat callback ref; entri selebar 0 diabaikan.
   - Bukti: `e2e-fix-01-buka-pertama.png`, `e2e-fix-02-buka-ulang.png`, `e2e-fix-03-ganti-setelah-reopen.png`.
2. Skenario 2–9 lama: `e2e-tmpl-02a…`, `e2e-tmpl-03a…`, `e2e-tmpl-04a…`, `e2e-tmpl-05a…`, `e2e-tmpl-06a–i`, `07b–d`, `08a–g`, `09a–e` (tampilan adaptasi lama).
3. **Cetak dan PDF** — Tombol tetap Blocked (tidak ada sertifikat terbit; tulis D1 produksi tidak diotorisasi). Jalur generator `buatPdfSertifikat` yang dipanggil `SertifikatPrintView.tsx` diuji langsung lewat `npm run check:sertifikat-pdf`. PDF contoh lama: `sertifikat-pdf-zamrud-emas.pdf`, `sertifikat-pdf-midnight-sacred.pdf`.
4. **Regresi tiga template lama** — `e2e-tmpl-11a-zamrud-emas.png`, `11b-navy.png`, `11c-maroon.png`.

### Risiko sisa

- E2E formal untuk desain blueprint belum dijalankan.
- PDF memakai Times, bukan Cinzel/Cormorant Garamond/Lora, sehingga tipografi PDF tidak identik dengan pratinjau DOM.
- Blok tanda tangan Zamrud Tradisional sengaja dinaikkan dari posisi blueprint agar nama terbaca di bidang krem; jarak antara jabatan dan garis tanda tangan jadi lebih rapat daripada blueprint.
