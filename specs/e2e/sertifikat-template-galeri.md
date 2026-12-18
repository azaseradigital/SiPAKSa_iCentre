# E2E — Galeri template sertifikat & unduh PDF vektor

- **Fitur**: Tab **Sertifikat** modul Panitia Kegiatan mendapat kartu "Desain sertifikat": galeri 3 template (Zamrud Emas, Navy Klasik, Maroon Ornamen) dengan pratinjau langsung, pengaturan **penanda tangan 1–2 orang** dan **redaksi kustom** (pembuka, keterangan, kata pengantar jenis). Pilihan template, penanda tangan, dan redaksi dipakai bersama oleh pratinjau DOM, cetak, dan **unduhan PDF vektor A4 landscape** (area cetak 277 × 190 mm).
- **Sumber kebutuhan**: permintaan user 2026-12-09 — galeri template sertifikat dengan pratinjau langsung dan ekspor PDF vektor, dilanjutkan "penanda tangan bisa diatur 1 atau bisa 2 org juga" dan "redaksi juga bisa dicustom untuk berbagai keperluan redaksi".
- **Recommendation**: Recommended — mengubah berkas sertifikat yang dibagikan/dicetak panitia; tidak menambah data baru di server.
- **Status**: **Blocked** — 10/12 skenario lolos (2026-12-09, dev server lokal). #11 terblokir karena data dev hanya punya 1 acara; #12 lolos pada 900 px tetapi ≤640 px tidak dapat dinilai di lingkungan ini.

## Environment

- Dev server lokal (`npm run dev`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara, minimal 2 sertifikat terdaftar (peserta/panitia) agar unduhan multi-halaman bisa diuji.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF dengan alat ukur (Acrobat/Edge/pdf.js) untuk memeriksa geometri.
- Catatan produk: template, penanda tangan, dan redaksi disimpan **per perangkat** (localStorage `sipak:sertifikat-*:<eventId>`), bukan di server.
- Jangan mengubah data acara/sertifikat selama uji.

## Scenarios

1. **Buka galeri template**
   - Tab Sertifikat → kartu "Desain sertifikat" → klik "Pilih template".
   - Harapan: dialog "Galeri template sertifikat" terbuka; pratinjau besar tampil di kiri, 3 template di kanan; template aktif bertanda centang; tidak ada scrollbar horizontal di area pratinjau.

2. **Klik template mengganti pratinjau**
   - Klik "Navy Klasik", lalu "Maroon Ornamen".
   - Harapan: pratinjau besar langsung berganti (bingkai/ornamen/warna sesuai), centang berpindah; pratinjau tidak keluar dari bidang 277 × 190.

3. **Gunakan template**
   - Pilih satu template → "Gunakan template".
   - Harapan: dialog tertutup; pratinjau kartu "Desain sertifikat" memakai template itu; toast sukses tampil.

4. **Template bertahan setelah muat ulang**
   - Muat ulang halaman dan buka kembali tab Sertifikat.
   - Harapan: template yang dipilih tetap aktif (tersimpan di perangkat). Uji di perangkat/incognito lain: kembali ke Zamrud Emas (default).

5. **Penanda tangan 2 orang**
   - Klik "Penanda tangan & redaksi" → pilih jumlah **2** → isi jabatan+nama orang pertama dan kedua → Simpan.
   - Harapan: pratinjau menampilkan tanggal di atas, jabatan, garis, dan nama dua kolom sejajar di zona tanda tangan; nama orang kedua tampil.

6. **Penanda tangan 1 orang**
   - Buka lagi pengaturan → pilih jumlah **1** → Simpan.
   - Harapan: satu kolom tanda tangan (maksimum 90 mm, di tengah zona), tanpa kolom kedua.

7. **Redaksi kustom**
   - Ubah pembuka ("Dengan bangga diberikan kepada"), keterangan, dan kata pengantar jenis ("dalam peran") → Simpan.
   - Harapan: pratinjau memakai redaksi baru; field kosong kembali ke redaksi bawaan; teks panjang tetap terpotong dalam lebar halaman.

8. **Unduh PDF vektor**
   - Klik "Siapkan cetak" → "Unduh PDF".
   - Harapan: berkas `Sertifikat_<id-acara>_<timestamp>.pdf` terunduh; halaman A4 **landscape** (297 × 210 mm), satu halaman per sertifikat; teks dapat diseleksi (vektor, bukan gambar); judul, nama, redaksi, nomor, dan penanda tangan/redaksi sesuai pilihan; logo Pondok tampil di lingkaran.

9. **Geometri PDF**
   - Periksa satu halaman PDF dengan alat ukur.
   - Harapan: MediaBox 841,89 × 595,28 pt; bingkai luar template berada di margin 10 mm (area bidang 277 × 190 mm); teks ber-spasi (judul/subjudul) rata tengah; tidak ada teks yang melewati bidang cetak.

10. **Cetak tetap A4 landscape (regresi)**
    - Pratinjau cetak → "Cetak" (boleh lewat emulasi media print).
    - Harapan: A4 landscape, lembar 190 mm, kontrol tidak tercetak, isi sama dengan unduhan PDF.

11. **Keadaan sertifikat kosong**
    - Acara tanpa sertifikat → tab Sertifikat.
    - Harapan: kartu desain tetap bisa dibuka; tombol "Siapkan cetak"/unduh tidak menawarkan ekspor kosong (pesan keadaan kosong yang ada tetap tampil).

12. **Lebar layar sempit**
    - Perkecil lebar jendela (≤ 640 px) → buka galeri.
    - Harapan: dialog tetap muat (w-[95vw]); daftar template dapat digulir/dipilih; pratinjau tidak terpotong aneh.

## Evidence

Uji 2026-12-09 di dev server lokal (`http://localhost:5199/kegiatan-panitia/workshop-kepengasuhan-2026`), Super Admin, data acara tidak diubah (pengaturan hanya localStorage). Tangkapan layar di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.

1. **Buka galeri template — Passed**
   - Aksi: tab Sertifikat → "Pilih template".
   - Hasil: dialog "Galeri template sertifikat" terbuka; pratinjau besar kiri (575,8 × 395 px), 3 template kanan, Zamrud Emas bertanda centang; `overflow-x-auto` yang menggulir horizontal = 0.
   - Bukti: `e2e-1-galeri-terbuka.png`.

2. **Klik template mengganti pratinjau — Passed**
   - Aksi: klik "Navy Klasik", lalu "Maroon Ornamen".
   - Hasil: latar pratinjau berubah `rgb(253,253,251)` → `rgb(255,248,242)`; `aria-pressed` berpindah ke kartu yang diklik; bidang tetap 277 × 190 mm.
   - Bukti: `e2e-2-navy.png`, `e2e-2-maroon.png`.

3. **Gunakan template — Passed**
   - Aksi: "Gunakan template" saat Maroon Ornamen aktif.
   - Hasil: dialog tertutup, toast "Template sertifikat diperbarui · Maroon Ornamen", kartu menampilkan "Maroon Ornamen", localStorage `sipak:sertifikat-template:workshop-kepengasuhan-2026` = `maroon-ornamen`.
   - Bukti: `e2e-3-diterapkan.png`, `e2e-3-kartu-maroon.png`.

4. **Template bertahan setelah muat ulang — Passed**
   - Aksi: muat ulang halaman, buka tab Sertifikat.
   - Hasil: kartu tetap "Maroon Ornamen"; localStorage tetap `maroon-ornamen`.
   - Bukti: `e2e-4-setelah-reload.png`.

5. **Penanda tangan 2 orang — Passed**
   - Aksi: pengaturan → jumlah 2 → "Sekretaris" / "Ustadzah Nurul Khairina" → Simpan.
   - Hasil: pratinjau menampilkan dua kolom sejajar (Ketua Pelaksana-Azali, Sekretaris-Ustadzah Nurul Khairina) dengan tanggal di atas; ringkasan kartu "2 penanda tangan · Azali"; localStorage berisi 2 entri.
   - Bukti: `e2e-5-dialog-2ttd.png`, `e2e-5-galeri-2ttd.png`, `e2e-5-preview-2ttd.png`.

6. **Penanda tangan 1 orang — Passed**
   - Aksi: pengaturan → jumlah 1 → Simpan.
   - Hasil: kolom kedua hilang dari dialog dan pratinjau; satu kolom tanda tangan di tengah zona; kartu "1 penanda tangan · Azali"; localStorage berisi 1 entri.
   - Bukti: `e2e-6-dialog-1ttd.png`, `e2e-6-galeri-1ttd.png`.

7. **Redaksi kustom — Passed**
   - Aksi: ubah pembuka "Diberikan dengan bangga kepada", keterangan "Sebagai peserta aktif dan berkontribusi", jenis "dalam kegiatan" → Simpan.
   - Hasil: pratinjau memakai ketiga teks baru; localStorage `sipak:sertifikat-redaksi:*` menyimpan ketiganya; field kosong tetap jatuh ke redaksi bawaan (diverifikasi unit check `sertifikatTemplate.check.ts`).
   - Bukti: `e2e-7-dialog-redaksi.png`, `e2e-7-galeri-redaksi.png`.

8. **Unduh PDF vektor — Passed (1 halaman)**
   - Aksi: baris sertifikat → "Cetak sertifikat ini" → "Unduh PDF" (blob ditangkap untuk diperiksa).
   - Hasil: `%PDF-1.3`, 58.417 byte; nama berkas pola `Sertifikat_<id-acara>_<timestamp>.pdf` (SertifikatPrintView.tsx:38); satu halaman karena hanya 1 sertifikat terdaftar; teks nyata: "Nurul Khairina", "Azali", "Sekretaris", "Ustadzah Nurul Khairina", "Workshop Kepengasuhan Pesantren", "WKP/2026/001"; 17 operator `Tj`, 148 operasi garis/vektor; 2 XObject gambar (logo + hiasan) — bukan rasterisasi halaman.
   - Bukti: `e2e-8-print-overlay.png`, berkas `e2e-unduhan.pdf` + hasil `parsepdf.mjs`.

9. **Geometri PDF — Passed**
   - Hasil: MediaBox `0 0 841,89 595,28 pt` (A4 landscape); bingkai mulai x = 28,346 pt (10 mm) dengan lebar 785,197 pt (277 mm); tinggi bidang 190 mm (matematika layout + unit check `sertifikatTemplate.check.ts`).
   - Bukti: keluaran `parsepdf.mjs` (rect `[28.34645669291339, 566.9335433070866, 785.1968503937009, -68.03149606299213]`).

10. **Cetak tetap A4 landscape (regresi) — Passed**
    - Aksi: media print diemulasikan saat pratinjau cetak terbuka.
    - Hasil: `.sertifikat-sheet` dalam `.sertifikat-print-root` = 1046,9 × 718,1 px CSS = 277 × 190 mm; kontrol "Unduh PDF/Cetak/Tutup" tidak tercetak; isi sama dengan PDF (2 penanda tangan saat uji).
    - Bukti: `e2e-10-print-emulasi.png`.

11. **Keadaan sertifikat kosong — Blocked**
    - Data dev hanya memiliki 1 acara (Workshop Kepengasuhan, 1 sertifikat terbit). Membuat acara baru berarti menulis ke D1 production, tidak dilakukan tanpa izin. Tidak ada tab Sertifikat acara tanpa sertifikat yang bisa diuji.

12. **Lebar layar sempit — Passed (900 px) / Blocked (≤640 px)**
    - 900 px: dialog 812,3 px, grid satu kolom 805,4 px, lembar 547 px, tanpa overflow horizontal dokumen.
    - ≤640 px: tidak dapat dinilai — tab Chrome berjalan dalam keadaan `visibilityState: hidden`, sehingga `ResizeObserver` galeri tidak memperkecil pratinjau (skala tetap 0,55 → 547–576 px) dan pengukuran antar-panggilan CDP tidak stabil. Artefak lingkungan, bukan temuan produk; perlu diulang di jendela browser yang terlihat.
    - Bukti: `e2e-12-viewport-900.png`.

Catatan lingkungan: klik CDP `Input.dispatchMouseEvent` berhenti diterima setelah tab tersembunyi; interaksi dilanjutkan dengan dispatch event sintetis (pointer/mouse/click) pada elemen. Dialog Radix yang sudah `data-state="closed"` tetap tertinggal di DOM tanpa menyelesaikan animasi keluar, sehingga overlay menutupi halaman sampai muat ulang — artefak animasi pada tab tersembunyi, bukan temuan produk. Setelah uji, pengaturan perangkat dikembalikan ke bawaan (Zamrud Emas, 1 penanda tangan Azali, redaksi bawaan).
