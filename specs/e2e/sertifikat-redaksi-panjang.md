# E2E — Redaksi panjang sertifikat (paragraf kegiatan + penutup)

- **Fitur**: Badan sertifikat kegiatan memakai redaksi formal dua paragraf yang menggantikan tumpukan pendek lama ("Atas partisipasinya sebagai / PESERTA / dalam kegiatan / nama acara"). Susunannya: **Diberikan kepada** → nama penerima → jenis sertifikat (mis. PESERTA) → paragraf kegiatan → paragraf penutup. Paragraf kegiatan terisi otomatis dari data acara dalam **tiga baris eksplisit**: `Dalam kegiatan Pelatihan {{acara}}` / `yang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal {{tanggal_acara}},` / `bertempat di {{lokasi}}.`; paragraf penutup berisi harapan/manfaat. Keduanya dapat diubah di "Pengaturan sertifikat", dengan token `{{acara}}`, `{{tanggal_acara}}`, `{{lokasi}}` yang tetap terisi otomatis. Ketujuh template (tiga template biasa dan empat template blueprint) memakai lapisan teks terpisah dengan kotak redaksi yang cukup lebar sehingga klausa penyelenggara tetap satu baris; ukuran "Teks redaksi" (8–10,5 pt) menyesuaikan tinggi kedua paragraf dan menggeser pemisah/segel/tanda tangan tanpa melewati batas bawah. Redaksi lama di localStorage (satu baris maupun dua baris) dimigrasikan ke redaksi tiga baris dengan kata pembuka kustom dipertahankan.
- **Sumber kebutuhan**: permintaan user 2026-12-12 — "bagaimana kalau dimasukkan redaksi ini …" (dua paragraf formal), dengan pilihan "Ganti redaksi pendek" dan "Otomatis dari data acara".
- **Recommendation**: Recommended — mengubah tampilan berkas sertifikat yang dicetak/diunduh; tidak menambah data server.
- **Status**: **Passed** — E2E browser penuh dijalankan 2026-12-15 di lingkungan lokal terisolasi (10/10 skenario lolos; lihat Evidence).

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara; minimal 1 sertifikat terbit untuk uji cetak/PDF.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Catatan produk: redaksi, pilihan template, dan ukuran font disimpan **per perangkat** (localStorage), bukan di server.
- Untuk uji migrasi, siapkan localStorage lama secara manual sebelum membuka tab.

## Scenarios

1. **Urutan redaksi baru tampil benar**
   - Buka tab Sertifikat acara.
   - Harapan: pratinjau menampilkan berurutan: SERTIFIKAT → PENGHARGAAN → "Diberikan kepada" → nama penerima → "PESERTA" (tebal) → paragraf kegiatan (tiga baris eksplisit) → paragraf penutup; klausa "yang diselenggarakan oleh … pada tanggal …, " tampil utuh dalam satu baris; tidak ada teks bertumpuk atau keluar bingkai.

2. **Klausa penyelenggara satu baris di semua template**
   - Buka "Pilih template" dan pilih ketujuh template (tiga template biasa dan empat blueprint).
   - Harapan: pada setiap template, baris "yang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal 14–16 Desember 2026," tidak terpotong ke baris berikutnya; jarak ke paragraf penutup dan pemisah tetap rapi.

3. **Ketiga template konsisten**
   - Buka "Pilih template" dan klik tiap template (Zamrud Emas, Navy Klasik, Maroon Ornamen).
   - Harapan: pratinjau besar dan thumbnail menampilkan susunan dua paragraf yang sama; pada Maroon Ornamen ornamen kerawang tidak menabrak paragraf; pemisah, segel, dan tanda tangan tidak bertabrakan.

4. **Isi otomatis dari data acara**
   - Periksa paragraf kegiatan pada pratinjau.
   - Harapan: nama acara, rentang tanggal pelaksanaan (mis. "13–16 Desember 2026"), dan lokasi acara terisi otomatis; bila lokasi kosong memakai "Ponpes Islamic Centre At-Tauhid Bangka Belitung".

5. **Redaksi kustom di Pengaturan**
   - Buka "Pengaturan sertifikat" → ubah "Kalimat kegiatan" (termasuk token `{{acara}}`/`{{tanggal_acara}}`/`{{lokasi}}`) dan "Kalimat penutup" → Simpan.
   - Harapan: pratinjau memakai teks kustom dengan token tetap terisi dari data acara; kunci `sipak:sertifikat-redaksi:<eventId>` berisi `{pembuka, kegiatan, penutup}`; buka ulang dialog menampilkan nilai tersimpan.

6. **Batas dua baris dan pergeseran blok bawah**
   - Isi kalimat kegiatan dan penutup sampai mendekati 240 karakter.
   - Harapan: masing-masing dibungkus maksimal dua baris; pemisah, segel, dan tanda tangan bergeser turun secukupnya dan tidak melewati batas bawah halaman.

7. **Ukuran "Teks redaksi" menyesuaikan tata letak**
   - Di "Pengaturan sertifikat" ubah "Teks redaksi" menjadi 10,5 pt → Simpan.
   - Harapan: kedua paragraf membesar; blok pemisah/segel/tanda tangan turun; seluruh blok tetap di dalam bingkai; kunci `sipak:sertifikat-font:<eventId>` berisi `{"keterangan":10.5}`; kembalikan ke 9,5 pt menghasilkan tata letak semula.

8. **Migrasi redaksi lama**
   - Set localStorage `sipak:sertifikat-redaksi:<eventId>` ke nilai lama `{"pembuka":"Diberikan kepada","keterangan":"Telah mengikuti kegiatan workshop","jenis":"sebagai"}` lalu muat ulang.
   - Harapan: pratinjau menampilkan paragraf kegiatan dan penutup bawaan (bukan teks lama); pembuka kustom tetap dipertahankan.

9. **Cetak dan PDF**
   - "Cetak sertifikat ini" → "Unduh PDF".
   - Harapan: PDF A4 landscape memakai dua paragraf yang sama dengan pratinjau, teks tetap vektor, dan tidak ada baris terpotong.

10. **Regresi alur sertifikat**
   - Ubah jumlah penanda tangan, tempat/tanggal, warna, bingkai, dan tampilan → pratinjau/cetak/PDF.
   - Harapan: alur lama tetap berjalan; susunan redaksi baru tidak mengubah posisi relatif blok tanda tangan kecuali pergeseran vertikal yang disengaja.

## Evidence

- 2026-12-12 (QA visual lokal, bukan E2E browser penuh): pratinjau ketiga template dengan redaksi panjang terverifikasi — masing-masing paragraf dua baris, jenis di bawah garis nama, pemisah/segel/tanda tangan tidak bertabrakan (capture: `redaksi-panjang-zamrud.png`, `redaksi-panjang-navy.png`, `redaksi-panjang-maroon.png`).
- 2026-12-12: dialog "Pengaturan sertifikat" menampilkan "Redaksi pembuka", "Kalimat kegiatan", "Kalimat penutup", dan "Teks redaksi" 8–10,5 pt; simpan menulis `{pembuka, kegiatan, penutup}` dan `{keterangan:10.5}`; pratinjau langsung memakai penutup kustom dan paragraf 10,5 pt.
- 2026-12-15 (cek statis, belum E2E browser): redaksi bawaan diubah menjadi tiga baris eksplisit sehingga klausa penyelenggara satu baris di ketujuh template; kotak keterangan blueprint dilebarkan ke 210 mm; tinggi keterangan template biasa dinaikkan ke 14,27 mm dan penutup/pemisah/tanda tangan digeser turun; `check:sertifikat-template` dan `check:sertifikat-pdf` lolos.
- E2E browser penuh belum dijalankan — jalankan `/e2e-tester specs/e2e/sertifikat-redaksi-panjang.md`.

### 2026-12-15 — E2E browser penuh (Passed, 10/10)

Lingkungan: `http://localhost:5173/kegiatan-panitia/workshop-kepengasuhan-2026` (Vite dev lokal + Worker lokal `wrangler dev --local` port 8787 + D1 lokal dengan migrasi 085/088; data uji sintetis `psrt_e2e_1`/`srt_e2e_1`, lokasi acara diubah sementara lalu dipulihkan, localStorage uji dibersihkan setelah pengujian). Chrome CDP 9223. Semua bukti media di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-redaksi\`.

1. **Urutan redaksi baru tampil benar** — Passed. Pratinjau Zamrud Emas (skala 0,24) berurutan: NOMOR SERTIFIKAT → WKP-E2E-001 → SERTIFIKAT → PENGHARGAAN → "Diberikan kepada" → "Peserta Uji E2E" → "PESERTA" → paragraf kegiatan 3 baris eksplisit (`Dalam kegiatan Pelatihan Workshop Kepengasuhan Pesantren` / `yang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal 14–16 Desember 2026,` / `bertempat di Ponpes IC  At-Tauhid – Bangka Belitung.`) → paragraf penutup 2 baris. Tidak ada teks bertumpuk/keluar bingkai (`scrollHeight=clientHeight`: keterangan 54, penutup 37). Bukti: `s1-preview-zamrud.png`.
2. **Klausa penyelenggara satu baris di semua template** — Passed. Ketujuh template di Galeri (Zamrud Emas, Navy Klasik, Maroon Ornamen, Zamrud Tradisional, Klasik Bingkai, Sacred Midnight, Modern Minimal): klausa penyelenggara utuh 1 baris, paragraf kegiatan 3 baris tanpa wrap/overflow (kotak regular 467,7×29,7 px; blueprint 436,5×40,8 px; `scrollHeight=clientHeight`), jarak ke penutup/pemisah rapi. Bukti: `s2-zamrud-emas.png`, `s2-navy-klasik.png`, `s2-maroon-ornamen.png`, `s2-zamrud-tradisional.png`, `s2-klasik-bingkai.png`, `s2-midnight-sacred.png`, `s2-modern-minimal.png`.
3. **Ketiga template konsisten** — Passed. Thumbnail di Galeri memuat dua paragraf yang sama dengan pratinjau besar; Maroon Ornamen tidak menabrak ornamen kerawang; pemisah, segel, dan tanda tangan tidak bertabrakan di ketiga template. Bukti: `s2-*.png`.
4. **Isi otomatis dari data acara** — Passed. Pratinjau menampilkan nama acara "Workshop Kepengasuhan Pesantren", rentang tanggal "14–16 Desember 2026" (data acara), lokasi "Ponpes IC  At-Tauhid – Bangka Belitung". Saat `lokasi` dikosongkan sementara di D1 lokal dan halaman dimuat ulang, baris ketiga menjadi "bertempat di Ponpes Islamic Centre At-Tauhid Bangka Belitung."; setelah dipulihkan tampil kembali lokasi acara. Bukti: `s4-fallback-lokasi.png`.
5. **Redaksi kustom di Pengaturan** — Passed. Kalimat kegiatan `Mengikuti kegiatan {{acara}} di {{lokasi}} pada {{tanggal_acara}}.\nSebagai peserta aktif.` dan penutup `Semoga bermanfaat untuk pengabdian kepada umat.` disimpan → toast "Pengaturan sertifikat disimpan", pratinjau mengisi token dari data acara, localStorage `sipak:sertifikat-redaksi:workshop-kepengasuhan-2026` berisi `{"pembuka":"Diberikan kepada","kegiatan":"Mengikuti kegiatan {{acara}} di {{lokasi}} pada {{tanggal_acara}}.\nSebagai peserta aktif.","penutup":"Semoga bermanfaat untuk pengabdian kepada umat."}`; dialog dibuka ulang menampilkan nilai tersimpan. Bukti: `s5-preview-kustom.png`, `s5-dialog-tersimpan.png`.
6. **Batas dua baris dan pergeseran blok bawah** — Passed (dengan catatan). Kalimat kegiatan dan penutup masing-masing 228 karakter: keduanya terbungkus 2 baris, `scrollHeight=clientHeight` (54/37; tanpa overflow), elemen terbawah (footer) berakhir 776,8 px di dalam lembar (bawah 783,4 px). Catatan: blok pemisah/segel/tanda tangan memakai posisi tetap template (kapasitas kotak 3 baris untuk kegiatan) sehingga tidak bergeser dinamis karena panjang teks; pergeseran vertikal blok bawah terjadi lewat ukuran font (terverifikasi di skenario 7, +2,5 mm). Bukti: `s6-redaksi-panjang.png`.
7. **Ukuran "Teks redaksi" menyesuaikan tata letak** — Passed. Ubah ke 10,5 pt → toast sukses, localStorage `sipak:sertifikat-font:workshop-kepengasuhan-2026` = `{"keterangan":10.5}`; font terhitung 14 px; kegiatan 3 baris (`scrollHeight=clientHeight=60`), penutup 2 baris (41); kotak keterangan 14,3→15,8 mm, penutup turun 126,5→128,0, pemisah/segel/tanda tangan turun +2,5 mm (tanggal 139,2→141,7; segel 148,9→151,4) tetap di dalam bingkai (footer 176,7–182,7 mm). Kembalikan ke 9,5 pt → kunci localStorage terhapus (`null`) dan geometri kembali identik dengan baseline (109,7/14,3; 126,5/9,8; 146,2; 148,9; 139,2). Bukti: `s7-font-95.png`, `s7-font-105.png`.
8. **Migrasi redaksi lama** — Passed. localStorage diisi `{"pembuka":"Diberikan kepada","keterangan":"Telah mengikuti kegiatan workshop","jenis":"sebagai"}` lalu muat ulang: pratinjau menampilkan paragraf kegiatan bawaan 3 baris dan penutup bawaan; teks lama dan "sebagai" tidak tampil. Uji tambahan dengan `pembuka:"Dianugerahkan kepada"`: pembuka kustom dipertahankan, paragraf tetap bawaan baru. Bukti: `s8-migrasi-pembuka-kustom.png`.
9. **Cetak dan PDF** — Passed. "Cetak sertifikat ini" membuka overlay `.sertifikat-print-root` (1 lembar, 1046,9×718,1 px) dengan dua paragraf yang sama dengan pratinjau; "Unduh PDF" → toast "PDF sertifikat diunduh", berkas `Sertifikat_workshop-kepengasuhan-2026_1797308690263.pdf` (56.944 bytes, 1 halaman, MediaBox `[0 0 841.89 595.28]` = A4 landscape, 16 `Tj` teks vektor Times/Helvetica, 3 baris kegiatan + 2 baris penutup utuh tanpa terpotong diverifikasi `pdftotext -layout`). Bukti: `s9-print-view.png`, `unduhan/Sertifikat_workshop-kepengasuhan-2026_1797308690263.pdf`.
10. **Regresi alur sertifikat** — Passed. Diubah ke 2 penanda tangan (Ketua Pelaksana/Azali + Sekretaris/Muhammad Uji), tempat/tanggal "Pangkalpinang, 16 Des 2026", warna header `#7f1d1d`, bingkai tebal, ornamen tegas → pratinjau menampilkan kedua penanda tangan, tanggal, dan warna baru dengan redaksi baru utuh; localStorage `sipak:sertifikat-tampilan:...` mencatat `tebal`, `tegas`, `tempatTanggal`; overlay cetak sama; PDF `Sertifikat_workshop-kepengasuhan-2026_1797308855917.pdf` (57.044 bytes, 1 halaman A4 landscape, 18 `Tj`) memuat 2 penanda tangan, tanggal tempat baru, dan dua paragraf utuh. Bukti: `s10-regresi-2ttd-warna.png`, `s10-print-view-2ttd.png`, `unduhan/Sertifikat_workshop-kepengasuhan-2026_1797308855917.pdf`.

Temuan lain: muat ulang halaman memunculkan warning React lama `Invalid prop data-dyad-id supplied to React.Fragment` di `RingkasanTab.tsx` (di luar modul sertifikat); tidak ada respons HTTP >=400 selama pengujian. Tidak ada perubahan kode produk selama E2E.
