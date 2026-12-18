# E2E — Ruang akhwat pada tanda pengenal

- **Fitur**: Tanda pengenal peserta (dialog **Tanda Pengenal**, badge 70×100 mm) kini mencetak penempatan ruang untuk acara yang punya aturan ruang. Workshop Kepengasuhan 2026: peserta akhwat dibagi rata ke 5 ruang; nomor ruang dicetak **tanpa nama kelas** sebagai chip menonjol di bawah nama — **RUANG / 01** sampai **RUANG / 05**. Peserta ikhwan (dan peserta tanpa data jenis kelamin) mendapat field biasa **Lokasi: Masjid Thalabul Ilmi**. Pembagian dihitung dari daftar peserta saat dialog dibuka (bukan disimpan di server), mengikuti urutan peserta; sisa pembagian diberikan ke ruang awal.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "ada 5 ruangan kelas 7A/B, 8A/B, 9A khusus untuk akhwat, buat pembagian kelompok berdasarkan jumlah peserta akhwat dibagi jumlah ruang; pada pengenal cantumkan No ruangannya; mulai 7A Ruang 01 dst; khusus ikhwan Masjid Thalabul Ilmi", lalu "nama ruang buat tanpa kelas, nomor saja, nomor ruang dibuat menonjol".
- **Recommendation**: Recommended — mengubah badge yang dicetak/diunduh; data server tidak berubah.
- **Status**: **Passed** — E2E browser formal **2026-12-10**, dijalankan ulang lengkap 9/9 setelah perbaikan tata letak chip ruang dan ruang kosong blok QR (1 skenario N/A karena hanya ada satu acara di D1, 2 skenario berupa uji unit sesuai definisi spec). QA visual parsial sebelumnya tetap dipertahankan di bawah.
- **Amandemen 2026-12-10**: ruang **05** dikhususkan untuk **ibu dengan anak** (24 akhwat, ruang sudah disiapkan); akhwat lain dibagi ke ruang 01–04. Skenario "pembagian 115 akhwat rata 23×5" dan angka 115/226 di bawah adalah riwayat sebelum amandemen — lihat bagian **Amandemen — ruang ibu dengan anak** di akhir berkas.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026`, tab **Peserta** → tombol **Tanda Pengenal**.
- Data D1 acara: 192 peserta (115 akhwat, 76 ikhwan, 1 tanpa baris pendaftaran) + 34 panitia.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Tab lokal harus aktif (foreground) saat menekan "Unduh PDF"; tab background membuat ekspor 226 kartu tertahan.
- Jangan mengubah data peserta/panitia selama uji.

## Scenarios

1. **Chip ruang tampil menonjol**
   - Buka Tanda Pengenal → periksa badge akhwat pertama (Nurul Khairina).
   - Harapan: chip berbingkai di bawah nama berisi label kecil "RUANG" dan nomor besar "01"; hanya angka, tanpa nama kelas/7A; ukuran badge tetap 70×100 mm; QR, No. Peserta, footer, dan tanggal tidak bergeser.

2. **Pembagian 115 akhwat ke 5 ruang**
   - Hitung badge per nomor ruang di dialog.
   - Harapan: 23 badge pada masing-masing 01, 02, 03, 04, 05; akhwat ke-23 masih 01 dan ke-24 masuk 02.

3. **Ikhwan di Masjid Thalabul Ilmi**
   - Periksa badge ikhwan (mis. Tio Duarte) dan peserta tanpa data pendaftaran (Tarmizi).
   - Harapan: field **Lokasi** bernilai "Masjid Thalabul Ilmi" (field biasa, bukan chip); tidak ada nomor ruang.

4. **Panitia tidak berubah**
   - Periksa badge panitia.
   - Harapan: tetap hanya Peran + Lembaga; tidak ada chip ruang/lokasi.

5. **Cetak layar**
   - "Siapkan cetak" → periksa overlay.
   - Harapan: semua badge pada overlay memakai penempatan yang sama; grid 2 kolom 70 mm tetap rapi tanpa teks terpotong.

6. **PDF vektor**
   - "Unduh PDF" dengan tab aktif → buka PDF.
   - Harapan: 226 kartu, 4 per halaman A4 (57 halaman); teks chip "RUANG" + "01"…"05" dan "Masjid Thalabul Ilmi" tercetak sebagai teks vektor; chip tidak tumpang tindih dengan Instansi/QR; tata letak QR/kode/footer sama dengan layar.

7. **Acara tanpa aturan ruang**
   - Buka Tanda Pengenal pada acara lain (bila ada).
   - Harapan: badge tidak menampilkan chip ruang maupun field Lokasi; tetap Instansi + Jabatan.

8. **Pembagian tidak bulat**
   - Uji unit: 12 akhwat → 3-3-2-2-2.
   - Harapan: ruang awal menerima sisa; tidak ada badge tanpa penempatan.

9. **Data berubah**
   - Tambah/reassign peserta akhwat lalu buka ulang dialog.
   - Harapan: pembagian dihitung ulang otomatis; tidak ada nilai ruang yang tersimpan permanen atau basi setelah muat ulang.

## Evidence

QA visual parsial **2026-12-10** (WIB) di dev lokal `http://localhost:5199/kegiatan-panitia/workshop-kepengasuhan-2026`, sesi Super Admin. Artefak di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.

1. **Chip ruang tampil menonjol** — Passed (QA parsial)
   - Badge Nurul Khairina dkk. menampilkan chip "RUANG" dengan angka besar "01" di bawah nama; tanpa nama kelas; field Instansi/Jabatan dan QR tetap utuh. Bukti: `e2e-ruang-04-chip.png`, `e2e-ruang-05-pdf-chip.png`.

2. **Pembagian 115 akhwat** — Passed (QA parsial)
   - Hitungan DOM: 23 badge per nomor ruang × 5 (01–05); 77 badge "Masjid Thalabul Ilmi"; 34 badge panitia tanpa penempatan.

3. **Ikhwan di masjid** — Passed (QA parsial)
   - Badge Tio Duarte menampilkan "Masjid Thalabul Ilmi" sebagai field pertama, satu baris tanpa terpotong; Tarmizi (tanpa data pendaftaran) ikut lokasi masjid. Bukti: `e2e-ruang-06-pdf-ikhwan.png`.

4. **PDF vektor** — Passed (QA parsial)
   - `Tanda_Pengenal_workshop_kepengasuhan_2026_70x100_1796863544064.pdf` 2.102.048 byte, 57 halaman; text PDF: RUANG 115×, "01"…"05" masing-masing 23×, "Masjid Thalabul Ilmi" 77×. Bukti: `e2e-ruang-05-pdf-chip.png`, `e2e-ruang-06-pdf-ikhwan.png`.

5. **Skenario 4–9** — Belum dijalankan E2E formal; perlu `/e2e-tester`.

## Evidence — E2E formal 2026-12-10

Lokal `http://localhost:5199/kegiatan-panitia/workshop-kepengasuhan-2026`, sesi Super Admin, data D1 production dibaca saja. Artefak di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.

1. **Skenario 1 — chip ruang menonjol** — **Passed**
   - Buka tab Peserta → Tanda Pengenal. Badge pertama Nurul Khairina menampilkan chip berbingkai `RUANG` + angka besar `01` di bawah nama; tanpa nama kelas; field Instansi `SMPITA` dan Jabatan `Guru Mupel` utuh; ukuran kartu 70×100 mm (print media 264,56×377,95 px); QR, No. Peserta `WKP-D024`, footer, dan tanggal tetap.
   - Bukti: `e2e-ruang-10-chip-01.png`.

2. **Skenario 2 — pembagian 115 akhwat** — **Passed**
   - DOM 226 badge (192 peserta + 34 panitia): ruang `01`–`05` masing-masing **23**; akhwat ke-23 `Nurhayati Hasibuan` masih ruang 01, ke-24 `inaki sahrul f` masuk ruang 02.

3. **Skenario 3 — ikhwan di Masjid Thalabul Ilmi** — **Passed**
   - `Tio Duarte`: field `LOKASI: Masjid Thalabul Ilmi` (field biasa, tanpa chip). `Tarmizi` (tanpa baris pendaftaran) sama. Total 77 badge peserta memakai lokasi masjid (76 ikhwan + 1 tanpa data); tidak ada badge peserta tanpa penempatan.
   - Bukti: `e2e-ruang-11-ikhwan-tio.png`, `e2e-ruang-15-pdf-page3.png`.

4. **Skenario 4 — panitia tidak berubah** — **Passed**
   - 34 badge panitia, 0 chip ruang; hanya `PERAN` + `LEMBAGA` (contoh Ustadz Ali Agustian, LC). Bukti: `e2e-ruang-12-panitia.png`.

5. **Skenario 5 — cetak layar** — **Passed**
   - Overlay media print: 226 kartu, `grid-template-columns` = 2 × 70 mm (264,562 px), gap 4 mm, kartu 70×100 mm, kontrol disembunyikan, `body > #root` disembunyikan; chip 115 dan lokasi masjid 77 konsisten dengan dialog. Bukti: `e2e-ruang-13-print.png`.

6. **Skenario 6 — PDF vektor** — **Passed**
   - `unduhan-badge/Tanda_Pengenal_workshop_kepengasuhan_2026_70x100_1796864233203.pdf`: 2.102.048 byte, **57 halaman** A4 (595,28×841,89 pt). Teks vektor persis: `RUANG` 115×, `01`…`05` masing-masing 23×, `Masjid Thalabul Ilmi` 77×. Halaman 1 dan 3 menunjukkan chip/field tidak bertumpuk dengan Instansi/QR; tata letak QR/kode/footer sama dengan layar.
   - Bukti: `e2e-ruang-14-pdf-page1.png`, `e2e-ruang-15-pdf-page3.png`, `e2e-ruang-16-pdf-tio-zoom.png`.

7. **Skenario 7 — acara tanpa aturan ruang** — **Passed (N/A di browser)**
   - D1 hanya memiliki satu acara (`workshop-kepengasuhan-2026`), sehingga tidak ada acara lain untuk dibuka. Perilaku benar untuk acara tanpa aturan tercakup uji unit `acara tanpa aturan tidak menambah field` (lolos).

8. **Skenario 8 — pembagian tidak bulat** — **Passed**
   - `npm run check:kartu-peserta-ruangan`: 13/13 lolos, termasuk 12 akhwat → 3-3-2-2-2, akhwat ke-4 di ruang 02, dan tanpa akhwat semua ke masjid.

9. **Skenario 9 — data berubah & tidak basi** — **Passed**
   - Data peserta tidak diubah di D1. Respons `GET /api/kegiatan-panitia/workshop-kepengasuhan-2026` diintervensi di browser (CDP Fetch, hapus 2 baris akhwat dari `pendaftaran`): akhwat 114 → ruang `23,23,23,23,22`, lokasi 78, tanpa badge tanpa penempatan. Setelah intercept dimatikan dan halaman dimuat ulang: kembali `23×5`, lokasi 77 — pembagian dihitung ulang, tidak ada nilai tersimpan. Log jaringan endpoint kegiatan hanya `GET` (0 non-GET).
   - Bukti: `mock-akhwat-result.json`.

**Konsol**: muat ulang + buka dialog Tanda Pengenal menghasilkan 0 error/exception konsol.

## Tindak lanjut — tata letak nama panjang (2026-12-10)

Pemeriksaan ulang setelah chip ruang menemukan 3 badge dengan nama 2 baris terpotong di footer: `Khansa 'Ashimah Qurrotuainy` (lebih 14,8 px), `Muhammad Yasser Aldi Pratama` (6,2 px), `Althaf Fatan Davino Amdani` (6,2 px). Kotak No. Peserta tertutup footer karena blok QR memakai `my-auto` dengan tinggi tetap.

**Perbaikan** di `src/components/kegiatan/KartuPesertaDialog.tsx`: blok QR menjadi pengalokasi fleksibel (`flex min-h-0 flex-1`) berisi bingkai persegi `aspect-square h-full max-h-[26.5mm]`; gambar QR `max-h-full` mengecil hanya pada kartu padat. Renderer PDF tidak berubah — posisi QR sudah dijepit `Math.min(yQr, batasBawah - blokBawah)`.

**Verifikasi ulang** (dialog skala penuh 264,6×378 px = 70×100 mm, 226 kartu):

- Layar: 0 kartu terpotong/overflow, 0 bingkai tidak persegi; bingkai 19,8–26,5 mm; QR 17,2–24,0 mm; jarak kode→footer minimal 1,06 mm.
- Media cetak: 0 terpotong, 0 bingkai tidak persegi; bingkai 19,76–26,51 mm; QR 17,22–23,97 mm; jarak kode→footer minimal 1,06 mm.
- Unit: `check:kartu-peserta-ruangan` dan `check:kartu-peserta-pdf` lolos; `tsc -p tsconfig.app.json` tanpa error pada berkas badge (674 error lama di berkas lain, tidak terkait).
- Bukti: `e2e-ruang-22-khansa-final.png`, `e2e-ruang-23-nurul-final.png`, `e2e-ruang-24-yasser-final.png`, `e2e-ruang-25-tio-final.png`, `e2e-ruang-26-print-final.png`.

## Tindak lanjut — ruang kosong blok QR (2026-12-10)

Laporan pengguna: masih ada pita kosong antara baris data terakhir dan blok QR (contoh: kartu Asih citra kirana). Penyebabnya dua ritme vertikal berbeda: pratinjau memakai jarak data lebih longgar (7,1 mm/baris) dengan batas bingkai 26,5 mm, sedangkan PDF 5,7 mm/baris dengan kotak QR tetap 26,2 mm — QR melayang sehingga menyisakan ±5 mm (akhwat) dan ±8,5 mm (panitia).

**Perbaikan**:

- `src/components/kegiatan/KartuPesertaDialog.tsx`: margin blok QR dirapatkan (`mt-1`, `pt-0.5`), batas bingkai dinaikkan ke `max-h-[34mm]`, resolusi QR 320 px.
- `src/utils/kartuPesertaBadgePdf.ts`: jarak chip (3,6 mm), chip ruang (7,4 mm + 1,6 mm), dan baris data (pitch 7,1 mm, garis 5,9 mm) disamakan dengan pratinjau; kotak QR adaptif mengisi sisa ruang (dijepit 18–36 mm) dan gambar QR diskalakan ke kotak.

**Verifikasi ulang** (226 kartu):

- Dialog layar: 0 kartu terpotong/overflow, 0 nama terklip, 0 bingkai tidak persegi; bingkai 20,27–32,31 mm; QR 17,86–29,90 mm; jarak field→bingkai 1,51–2,46 mm; jarak kode→footer minimal 1,01 mm.
- Media cetak: 0 terpotong, 0 bingkai tidak persegi; bingkai 21,35–34,00 mm; QR 18,81–31,46 mm; jarak kode→footer minimal 1,06 mm.
- PDF baru: 226 kartu, 57 halaman A4, 2.571.498 byte; 3.325 teks, 0 terpotong. Sela garis data→bingkai 2,2 mm (Asih, bingkai 28,3 mm), 2,2 mm (Yasser 2 baris + 3 field, bingkai 25,0 mm), 2,85 mm (panitia, bingkai 36 mm); kode→footer 1,5 mm.
- Unit: `check:kartu-peserta-pdf` dan `check:kartu-peserta-ruangan` lolos; `tsc -p tsconfig.app.json` tanpa error pada berkas badge.
- Bukti: `e2e-ruang-28-asih-dialog.png`, `e2e-ruang-29-yasser-dialog.png`, `e2e-ruang-30-khansa-dialog.png`, `e2e-ruang-31-panitia-dialog.png`, `e2e-ruang-32-asih-print.png`, `e2e-ruang-33-panitia-print.png`, `e2e-ruang-34-pdf-page1.png`, `e2e-ruang-35-pdf-yasser.png`, `e2e-ruang-36-pdf-panitia.png`; PDF `unduhan-badge/Tanda_Pengenal_workshop_kepengasuhan_2026_70x100_1796867340729.pdf`.

## E2E lengkap ulang 2026-12-10 (setelah perbaikan ruang kosong)

Lokal `http://localhost:5199/kegiatan-panitia/workshop-kepengasuhan-2026`, sesi Super Admin, 226 kartu (192 peserta + 34 panitia), tata letak chip ruang dan blok QR versi terbaru. Data D1 hanya dibaca; skenario 9 memakai intersepsi respons di browser.

1. **Chip ruang menonjol** — **Passed**
   - Badge pertama Nurul Khairina: chip `RUANG` + angka besar `01`, tanpa nama kelas; Instansi `SMPITA`, Jabatan `Guru Mupel`, QR, No. Peserta `WKP-D024`, footer, dan tanggal utuh. Bukti: `e2e-full-01-nurul-chip.png`.
   - Pemindaian geometri 226 kartu: 0 terpotong/overflow, 0 bingkai tidak persegi; bingkai QR 20,27–32,31 mm; QR 17,86–29,90 mm; jarak field→bingkai 1,51–2,46 mm; jarak kode→footer minimal 1,01 mm.

2. **Pembagian 115 akhwat ke 5 ruang** — **Passed**
   - `01`–`05` masing-masing **23** badge; akhwat ke-23 `Nurhayati Hasibuan` tetap ruang `01`, ke-24 `inaki sahrul f` masuk ruang `02`; akhwat terakhir (`Khairina`) di ruang `05`. Bukti: `e2e-full-02-batas-23.png`, `e2e-full-02-batas-24.png`.

3. **Ikhwan di Masjid Thalabul Ilmi** — **Passed**
   - 77 badge peserta memakai field biasa `LOKASI: Masjid Thalabul Ilmi` (76 ikhwan + 1 tanpa baris pendaftaran, termasuk Tarmizi); 0 badge peserta tanpa penempatan. Bukti: `e2e-full-03-tio-ikhwan.png`.

4. **Panitia tidak berubah** — **Passed**
   - 34 badge panitia: 0 chip ruang, hanya `PERAN` + `LEMBAGA`. Bukti: `e2e-full-04-panitia.png`.

5. **Cetak layar** — **Passed**
   - Overlay cetak: 226 kartu, `grid-template-columns` 2 × 70 mm, gap 4 mm, kartu 70×100 mm, kontrol dan `body > #root` disembunyikan; 115 chip ruang dan 77 lokasi masjid konsisten. Media cetak: 0 terpotong/overflow, 0 bingkai tidak persegi; bingkai 21,35–34,00 mm; QR 18,81–31,46 mm; jarak kode→footer minimal 1,06 mm. Bukti: `e2e-full-05-print.png`, `e2e-full-05-asih-cetak.png`.

6. **PDF vektor** — **Passed**
   - `unduhan-badge/Tanda_Pengenal_workshop_kepengasuhan_2026_70x100_1796869267754.pdf`: 2.571.498 byte, **57 halaman** A4 (595,28×841,89 pt), 4 kartu/halaman. Teks vektor: `RUANG` 115×, `01`…`05` masing-masing 23×, `Masjid Thalabul Ilmi` 77×; 3.325 teks, **0 terpotong**. Halaman 1 (Nurul/Nurrahma/Asih/Muzalifah), 11 (Yasser 2 baris + 3 field; ikhwan masjid), dan 49 (panitia) menunjukkan kotak QR adaptif tanpa pita kosong dan tanpa tumpang tindih.
   - Catatan lingkungan: ekspor sempat tertahan saat tab QA `hidden` (timer di-throttle, 196–226/226 dan unduhan tidak tersimpan). Setelah jendela Chrome dipulihkan (minimized→normal→maximized, `Page.bringToFront`) ekspor dan unduhan berjalan normal — kegagalan itu lingkungan QA, bukan kode.
   - Bukti: `e2e-full-06-pdf-page1.png`, `e2e-full-06-pdf-page11.png`, `e2e-full-06-pdf-page49.png`.

7. **Acara tanpa aturan ruang** — **Passed (N/A di browser)**
   - Halaman `/kegiatan-panitia` hanya memuat satu acara (`Workshop Kepengasuhan Pesantren`), jadi tidak ada acara lain untuk diuji di browser. Perilaku benar tercakup unit `acara tanpa aturan tidak menambah field` (lolos).

8. **Pembagian tidak bulat** — **Passed**
   - `npm run check:kartu-peserta-ruangan`: **13/13 lolos**, termasuk 12 akhwat → 3-3-2-2-2, akhwat ke-4 di ruang `02`, akhwat ke-115 di ruang `05`, dan tanpa akhwat semua ke masjid.

9. **Data berubah & tidak basi** — **Passed**
   - Respons `GET /api/kegiatan-panitia/workshop-kepengasuhan-2026` diintersepsi (CDP Fetch): 2 baris akhwat **tertaut** dihapus (`Khairina`, `Desvika Adhani`; pendaftaran 205→203, akhwat tertaut 115→113). Dialog: tab `Pendaftar (203)`, ruang `23,23,23,22,22`, lokasi **79**, 0 tanpa penempatan, `Maryam Afifah Salsabila` kini terakhir di ruang `05`.
   - Setelah intercept dimatikan dan halaman dimuat ulang: `Pendaftar (205)`, ruang `23×5`, lokasi **77**, `Khairina` kembali di ruang `05` — pembagian dihitung ulang, tidak ada nilai tersimpan/basi. Jaringan endpoint kegiatan hanya **GET** (2 permintaan, 0 non-GET).
   - Catatan metode: penghapusan harus memilih baris `pendaftaran` dengan `peserta_id` yang tertaut ke `peserta`; baris tak tertaut tidak mengubah badge. Bukti: `mock-akhwat-result.json`.

**Konsol**: muat ulang + buka dialog Tanda Pengenal = **0 error/exception**.

## Amandemen — ruang ibu dengan anak (2026-12-10)

**Sumber kebutuhan**: user mengirim 25 nama peserta yang membawa anak dan meminta "pserta yg bawa anak satukan 1 raungan".

**Aturan baru** (`src/utils/kartuPesertaRuangan.ts`):

- `AturanRuanganBadge` mendapat `pesertaRuangKhusus` (daftar ID peserta) dan `nomorRuangKhusus` (default 1).
- Workshop Kepengasuhan 2026: 24 ID ibu dengan anak, `nomorRuangKhusus: 5` (ruang sudah disiapkan). Anggota khusus masuk **Ruang 05**; akhwat sisanya dibagi rata ke **Ruang 01–04**; ikhwan/tanpa data tetap **Masjid Thalabul Ilmi**.
- Pengecualian ruang khusus hanya aktif bila ada anggota khusus yang benar-benar akhwat dan hadir di daftar peserta; bila tidak, pembagian kembali rata 01–05.
- Fungsi murni `hitungPenempatan(aturan, peserta, pendaftaran)` dipisah dari lookup `penempatanPeserta(eventId, …)` agar aturan sintetis bisa diuji.

**Pencocokan 25 nama (baca-saja, data live)**:

- 24 akhwat unik masuk Ruang 05: Nurul Khairina, Muzalifah, Putri Pancawati, Rahma kemala putri, Yusiana, Viliva Magdalina, Nurhayati Hasibuan, Eka Novana, Annisa Novia, Nafesa Islah, Windi Dwi Apriani, Septianeri, Oktaviani, Sapitri, Lia Alfiana Azizah, Melisa, Ana Masyitoh, Nurlela, Annun, Nurjannah, Sulistiana, Siti Aziza, Intan Permatasari, Monica Fachreni.
- "Rahma k.p" = **Rahma kemala putri**.
- "Nayotama" awalnya hanya cocok ke **Andhika Nayottama (ikhwan)**; user mengoreksi 2026-12-10: **diganti Monica Fachreni** (akhwat, `psrt_28b9d7e6…`), kini di Ruang 05.
- "Siti Aziza" tertulis dua kali, tetapi peserta bernama itu hanya satu (`psrt_df9831e5…`) → satu badge, tetap Ruang 05.

**Verifikasi**:

- Unit `npm run check:kartu-peserta-ruangan`: **30 cek lolos** (pembagian rata lama, ruang khusus di 01/tengah, satu ruang, ID khusus non-akhwat diabaikan, konfigurasi tanpa ID ganda). `tsc -p tsconfig.app.json`: 674 error baseline lama, **0 error** di berkas terkait.
- Browser lokal (`localhost:5199`, dialog Tanda Pengenal, data D1 live 210 peserta + 34 panitia): **244 kartu**, chip ruang **05=24, 01=25, 02=24, 03=24, 04=24**, lokasi masjid **89**, tanpa penempatan **0**; seluruh 24 nama ibu (termasuk Monica Fachreni) tampil di Ruang 05. Bukti: `verify-ruang-ibu.json`.
- Produksi Pages **`30b73a22`** (commit `2239f0a`, bundel `index-C3d6q19a-1796881756400.js`, chunk `kartuPesertaBadgePdf-DjdIg66D`), live `icentresmart.my.id`: bundel tersaji **byte-identik** dengan `dist`; dialog Tanda Pengenal di `/kegiatan-panitia/workshop-kepengasuhan-2026` menunjukkan **244 kartu**, **05=24** (Monica Fachreni ada), 01=25, 02=24, 03=24, 04=24, lokasi 89, tanpa penempatan 0.
- Belum dijalankan ulang: unduh PDF/cetak untuk susunan baru. Dialog, cetak, dan renderer PDF memakai objek penempatan yang sama (`KartuPesertaDialog` → `penempatanPeserta`), jadi risiko sisa terbatas pada jumlah halaman (239 kartu ≈ 60 halaman A4).

