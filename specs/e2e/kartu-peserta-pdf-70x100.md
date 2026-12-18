# E2E — Unduh PDF tanda pengenal 70 × 100 mm

- **Fitur**: Tombol "Unduh PDF" pada dialog Tanda Pengenal modul Panitia Kegiatan. Badge digambar **langsung sebagai PDF vektor** (teks, bentuk, QR, logo) pada geometri mm tetap 70 × 100, 4 kartu per A4 portrait — tanpa html2canvas/tangkapan layar.
- **Sumber kebutuhan**: laporan user 2026-12-09 — "Ukuran kartu di file download Barcode peserta masih 60x90mm, harusnya 70x100mm", lalu "optimasi ekspor" dan "unduh 100% PDF, bukan tangkapan layar" setelah ekspor 155 kartu tidak selesai di browser.
- **Recommendation**: Recommended — mengubah berkas yang dibagikan/dicetak panitia, tanpa perubahan data.
- **Status**: **Executed 2026-12-09 — 7 Passed, 1 Blocked, 0 Failed (overall Blocked)**. Ekspor vektor terverifikasi di production (202 kartu / 51 halaman / 1,78 MB, ±5 detik). Skenario 8 (keadaan kosong) tidak dapat dibuka dari UI karena tombol "Tanda Pengenal" nonaktif saat peserta kosong; lihat Evidence.

## Environment

- Dev server lokal (`npm run dev`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.

## Prerequisites

- Tab Peserta acara berisi minimal 5 peserta/panitia (atau pakai data workshop yang ada; jangan ubah data acara).
- Unduhan browser diizinkan; pembaca PDF dengan alat ukur (Acrobat/Edge/pdf.js) untuk memeriksa ukuran objek.
- Tidak perlu mencetak ke printer fisik.

## Scenarios

1. **Unduh PDF dari dialog**
   - Tab Peserta → "Tanda Pengenal" → klik "Unduh PDF".
   - Harapan: berkas `Tanda_Pengenal_<id-acara>_70x100_<timestamp>.pdf` terunduh; toast "PDF tanda pengenal diunduh" menyebut jumlah kartu dan jumlah halaman A4.

2. **Ukuran kartu 70 × 100 mm**
   - Buka PDF, pilih satu kartu, periksa kotak kartu.
   - Harapan: lebar 70 mm dan tinggi 100 mm (toleransi ±0,5 mm); halaman A4 portrait (210 × 297 mm); dua kolom dengan jarak 4 mm; posisi kolom kiri 33 mm, kolom kanan 107 mm, baris atas 10 mm, baris bawah 114 mm.

3. **Pemecahan halaman**
   - Gunakan acara dengan lebih dari 4 kartu.
   - Harapan: 4 kartu di halaman 1 (2 × 2), kartu ke-5 mulai di halaman 2 posisi kiri atas; jumlah halaman = ceil(jumlah kartu / 4).

4. **Umpan balik selama proses**
   - Klik "Unduh PDF" pada 20+ kartu.
   - Harapan: overlay cetak tampil dengan teks "Menyiapkan PDF n/N…" yang bertambah; tombol "Cetak" dan "Tutup" nonaktif selama proses; setelah selesai overlay bisa ditutup dan berkas tersimpan.

5. **Isi kartu tidak berubah**
   - Bandingkan kartu di PDF dengan pratinjau dialog.
   - Harapan: nama, instansi · jabatan (peserta) atau peran · lembaga (panitia), QR, kode peserta/ID panitia, dan footer acara sama; tidak ada kartu kosong atau QR hilang. Teks di PDF bisa diseleksi (vektor, bukan gambar).

6. **Volume penuh acara (regresi performa)**
   - Unduh seluruh kartu pada acara 155 badge (151 peserta + 34 panitia saat uji, atau jumlah live saat itu).
   - Harapan: 39 halaman A4, proses selesai dalam hitungan detik (target < 15 detik termasuk unduhan), tab **tidak** reload, toast sukses muncul, berkas wajar (±1–3 MB).

7. **Cetak tetap 70 × 100 (regresi)**
   - Klik "Siapkan cetak" → "Cetak" (boleh lewat emulasi media print).
   - Harapan: perilaku lama tidak berubah — A4 portrait, 2 kolom badge 70 × 100 mm, kontrol tidak tercetak.

8. **Keadaan kosong**
   - Acara tanpa peserta/panitia → buka "Tanda Pengenal".
   - Harapan: pesan "Belum ada peserta atau panitia untuk dicetak." tanpa tombol "Unduh PDF" maupun "Siapkan cetak".

## Evidence

### Riwayat pendekatan lama (html2canvas)

- **2026-12-09 ±13.00 WIB — production** `icentresmart.my.id`, bundel `index-BwmvIbrg-1796794662303.js`, sesi Super Admin (Chrome CDP port 9223). Dialog Tanda Pengenal saat uji: 121→151 peserta + 34 panitia; tombol **Unduh PDF** tampil bersama Tutup/Siapkan cetak.
- **Skenario 1–2 (subset 4 kartu) — Passed.** Berkas 637.446 byte (`badge-unduh-4kartu.pdf`); 1 halaman A4 portrait `MediaBox 595,28 × 841,89 pt`; 4 gambar `w=198,43 pt (70,00 mm)`, `h=283,46 pt (100,00 mm)` pada x `93,54 pt (33 mm)` / `303,31 pt (107 mm)`, y `530,08 pt` / `235,28 pt`. Tidak ada error JS.
- **Skenario 1 seluruh kartu — Failed (pendekatan lama).** Progres "87/155…" selama ±15 menit, lalu halaman ter-*reload*; tidak ada berkas/toast. Penyebab: html2canvas meng-clone dokumen per kartu dan kanvas menumpuk. Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\kartu-unduh-dialog.png`, `kartu-unduh-tombol.png`, `badge-unduh-4kartu.pdf`.

### Implementasi vektor (2026-12-09, lokal — belum E2E browser)

- `npm run check:kartu-peserta-pdf` lolos 34 cek: geometri 70 × 100 mm, 4/A4, posisi 33/107 × 10/114 mm, semua di area cetak, tidak bertumpuk; PDF 5 kartu = 2 halaman dengan MediaBox A4; content stream memuat `198.425 × 283.464` pt (= 70 × 100 mm); progres dilaporkan per kartu.
- Benchmark Node 155 kartu / QR unik 256 px: pembuatan QR ±0,8 dtk, render PDF ±2,6 dtk, 39 halaman, 1,21 MB (QR 512 px: ±8,3 dtk, 2,08 MB). Bandingkan pendekatan lama ±6–13 dtk **per kartu**.
- `npx tsc -p tsconfig.app.json --noEmit`: 674 error baseline (tidak ada tambahan dari modul kartu); `vite build` sukses (chunk `kartuPesertaBadgePdf` ±5,8 KB, dimuat lazy).
- Render visual berkas contoh oleh PDFium Chrome: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\badge-vektor-7.png` — header logo + wave, chip PESERTA/PANITIA, nama, instansi/jabatan, QR 24 mm, kode, footer lokasi + rentang tanggal; motif dan watermark tampil selembut pratinjau.
- **Belum dijalankan:** klik "Unduh PDF" dari dialog pada browser (butuh deploy/dev server dengan sesi login) — termasuk skenario 6 volume 155 kartu.

### E2E browser produksi (2026-12-09 ±17.00–17.50 WIB)

Lingkungan: `https://icentresmart.my.id`, deployment Pages `5643b62e`, sesi Super Admin (Chrome CDP port 9223). Data live saat uji: **168 peserta + 34 panitia = 202 badge** (kode WKP-D024…, ID panitia wkp26-a01…). Jumlah peserta live berubah setelah uji (175/175 di halaman) — angka di bawah adalah kondisi saat ekspor.

- **Skenario 1 — Passed.** "Unduh PDF" menghasilkan berkas `Tanda_Pengenal_workshop_kepengasuhan_2026_70x100_1796812496730.pdf`, 1.777.059 byte (≈1,7 MB) di folder unduhan. Toast: "PDF tanda pengenal diunduh" + "202 kartu ukuran 70×100 mm dalam 51 halaman A4." Tab tidak reload (window.name utuh), tanpa error konsol.
- **Skenario 2 — Passed.** Parsing isi PDF (inflate content stream): `MediaBox 595,280 × 841,890 pt` (A4 portrait); kotak kartu `198,4251968 × 283,4645669 pt` = **70,0000 × 100,0000 mm**; kolom kiri x `93,5433 pt` (33,00 mm), kanan `303,3071 pt` (107,00 mm); baris atas 10 mm dan baris kedua 114 mm dari tepi atas; 204 objek gambar = 202 QR + 2 alias logo.
- **Skenario 3 — Passed.** 51 halaman; urutan kartu per halaman `4×50, 2` (total 202); kartu ke-5 mulai di halaman 2 posisi kiri atas (x 93,54 pt / y 813,54 pt); halaman terakhir berisi 2 kartu di kolom kiri dan kanan baris atas.
- **Skenario 4 — Passed.** Overlay menampilkan "Menyiapkan PDF n/202…" yang bertambah (mis. 108/202, 128/202); tombol "Cetak" dan "Tutup" berstatus `disabled` selama proses (cek DOM); setelah selesai overlay dapat ditutup dan berkas tersimpan. Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-badge-progress.png`.
- **Skenario 5 — Passed.** Jumlah chip per jenis kartu: 168 `PESERTA` + 34 `PANITIA` = 202; label `NO. PESERTA` 168 dan `ID PANITIA` 34; isi kartu sama dengan pratinjau (mis. Nurul Khairina / INSTANSI SMPITA / JABATAN Guru Mupel / WKP-D024; Nurrahma Firmania / WKP-D025). Teks memakai font Type1 tertanam (dapat diseleksi), QR tergambar per kartu. Bukti dialog: `e2e-badge-dialog.png` (168 peserta, 34 panitia).
- **Skenario 6 — Passed dengan catatan lingkungan.** 202 kartu selesai dalam **5.219 ms** dan **4.573 ms** (dua kali uji), 51 halaman, 1,78 MB, tanpa reload — target < 15 detik terpenuhi. Catatan: jendela Chrome di sesi CDP ini berstatus `visibilityState: hidden` sehingga timer tab di-throttle; uji waktu memakai shim test-only `setTimeout(0) → MessageChannel`. Tanpa shim, ekspor pertama tertahan sampai ±614 detik karena penjadwalan timer Chrome (artefak lingkungan, bukan produk); halaman tetap tidak reload.
- **Skenario 7 — Passed.** Emulasi media `print`: item kartu `264,562 × 377,953 px` (= 70 × 100 mm @96 dpi), grid 2 kolom masing-masing `264,562 px`, jarak `15,118 px` (4 mm), root ber-`page: kartu`, kontrol `display: none`, aturan `@page kartu { size: A4 portrait; margin: 10mm }`.
- **Skenario 8 — Blocked.** Tombol "Tanda Pengenal" memakai `disabled={peserta.length === 0}` (`src/components/kegiatan/PesertaTab.tsx:182`), sehingga dialog tidak dapat dibuka saat acara tanpa peserta. Diuji dengan intersepsi respons klien (GET detail acara dikosongkan di memori; **tanpa penulisan ke server**): tab menjadi "Peserta (0)", tombol nonaktif, klik tidak membuka dialog — `e2e-badge-empty.png`; halaman dipulihkan normal setelah intersepsi dilepas. Pesan "Belum ada peserta atau panitia untuk dicetak." tetap ada sebagai render defensif (`src/components/kegiatan/KartuPesertaDialog.tsx:362-365`) untuk keadaan peserta dan panitia sama-sama kosong.

**Hasil:** 7 Passed, 1 Blocked, 0 Failed → **overall Blocked** (bukan full pass). Tidak ada regresi produk yang ditemukan; skenario 8 tidak dapat dieksekusi melalui UI sebagaimana tertulis.

**Risiko sisa:** render visual berkas PDF production tidak dapat ditangkap layar karena jendela Chrome tersembunyi (pelukis PDFium berhenti); verifikasi memakai parsing geometri/teks + render lokal `badge-vektor-7.png`. Selain itu, karena tombol hanya memeriksa `peserta.length`, acara dengan 0 peserta tetapi panitia > 0 masih membuka dialog (isi: kartu panitia saja) — perlu keputusan produk bila perilaku itu tidak diinginkan.

### Perubahan 2026-12-11 — tipografi header/footer + ID panitia (lokal + produksi Passed)

- **Sumber:** user "periksa font header dan footer. terlalu kecil. besarkan lagi. kemudian warna teks tertutup tinta. warna teks belobor" dan "ID PANITIA PERIKSA LAGI".
- **Perubahan:** header org 6,8 px → nama acara 9,8 px (PDF), footer lokasi/label 6,6 px dan rentang 7,2 px, `FOOTER_TINGGI_MM` 7,4 → 8,4; warna teks hampir putih penuh; `pnt_<uuid>` dicetak `PNT-XXXXXXXX` (QR tetap id penuh) lewat `kodePanitiaBadge`.
- **Cek lokal:** `npm run check:kartu-peserta-anggota` (7 cek baru) dan `check:kartu-peserta-pdf` lolos; tsc 674 baseline; pratinjau dialog 10 kartu (7 peserta + 3 panitia) footer pas (`scrollWidth = clientWidth = 263 px`); PDF belum dirender ulang di browser.
- **Status:** Recommended, **Passed di produksi 2026-12-11** (`icentresmart.my.id`, sesi Panitia, acara workshop-kepengasuhan-2026, bundel `index-D2ZnTioL`).
- **Pratinjau DOM — Passed.** 233 kartu (192 peserta + 41 panitia); header org 7 px putih, nama acara 10 px putih; footer lokasi 6,6 px `rgba(255,255,255,0.95)`, label 6,6 px, rentang 7,2 px; footer 263/263 px pada semua kartu (tidak meluber). ID Panitia yang dibuat lewat UI tampil `PNT-D175A11B` (bukan `pnt_…`).
- **PDF — Passed.** "Unduh PDF" selesai tanpa reload; blob 2.516.274 byte, 59 halaman A4 (`MediaBox 595,28 × 841,89 pt`), geometri kartu 70 × 100 mm di x 33/107 mm. Parsing stream: ukuran font baru hadir (org 5,1 pt, nama acara 7,35 pt, footer 4,95 pt, rentang 5,4 pt), org `(PONPES ISLAMIC CENTRE AT-TAUHID)` berwarna `0.953 0.973 0.973 rg` (hampir putih), 233 nama acara, 41 `ID PANITIA` + 192 `NO. PESERTA`; 18 ID unik tercetak `PNT-XXXXXXXX` dan **tidak ada** `pnt_…` mentah; QR 235 objek gambar.
- **Catatan lingkungan:** jendela Chrome QA tersembunyi sehingga timer tab di-throttle (ekspor tersendat di 116/233); uji memakai shim test-only `setTimeout(0) → MessageChannel` seperti uji 2026-12-09, tanpa penulisan data. Unduhan blob tidak tersimpan di folder Downloads karena klik programatik tanpa gesture; berkas diverifikasi langsung dari blob `URL.createObjectURL` yang sama.

### Koreksi 2026-12-11 (lanjutan) — teks Ponpes header & footer tepat 7 pt

- **Sumber:** user "teks Ponpes ... header dan footer ganti = 7pt".
- **Perubahan:** `PONPES ISLAMIC CENTRE AT-TAUHID` (header) dan lokasi `Ponpes …` (footer) diset `7` pt pada PDF (sebelumnya 5,1 pt dan 4,95 pt); pratinjau DOM disetarakan 9,3 px (≈7 pt), jarak org→nama acara 2,9 mm. Dua cek regresi baru: `/F2 7 Tf` dan `/F1 7 Tf`.
- **Status:** Recommended, **Pending produksi** — belum di-commit/deploy. Verifikasi lokal: `check:kartu-peserta-pdf` lolos (termasuk 2 cek 7 pt), tsc 674 baseline, pratinjau 10 kartu satu baris tanpa luber (`header 173 px`, `footer 239 px`).
- **Verifikasi produksi 2026-12-11 (`e2e-badge-prod-7pt.pdf`):** Pages `fe872c2f`, bundel `index-DdekSrI1-1796967910004.js`. Ekspor 237 kartu → 60 halaman A4, 2,56 MB; geometri 70 × 100 mm tetap. Parsing stream: `7 Tf` muncul **237× untuk header** (`/F2 7 Tf`) dan **237× untuk lokasi footer** (`/F1 7 Tf`), ukuran 5,1 pt sudah hilang; warna org `0.953 0.973 0.973 rg`; nama acara 7,35 pt, label footer 4,95 pt, rentang 5,4 pt; 21 ID unik `PNT-XXXXXXXX`.
