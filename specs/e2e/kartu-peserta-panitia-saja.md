# E2E — Kartu panitia saja untuk peserta yang merangkap panitia

- **Fitur**: Pada dialog **Tanda Pengenal** acara `workshop-kepengasuhan-2026`, orang yang tercatat sebagai peserta sekaligus panitia (dicocokkan dari nama, dinormalisasi huruf kecil/spasi) hanya menerima **satu kartu: kartu panitia**. Kartu peserta untuk mereka tidak dicetak, tidak ditampilkan, dan tidak masuk PDF. Dialog, overlay cetak, dan tab **Anggota** menampilkan info **peserta tanpa panitia** (204 orang) dan jumlah rangkap (6 orang). Penempatan ruang tetap dihitung dari **seluruh** peserta agar nomor ruang peserta lain tidak bergeser.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "untuk yg panitia, terbitkan kartu cukup panitia saja. mohon info peserta tanpa panitia."
- **Recommendation**: Recommended — mengubah isi kartu yang dicetak; data server tidak berubah.
- **Status**: **Superseded** — perilaku pencocokan nama otomatis diganti tautan peserta ↔ panitia yang diatur admin; lihat [`tautkan-peserta-panitia.md`](tautkan-peserta-panitia.md).

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026`, tab **Peserta** → tombol **Tanda Pengenal**; tab **Anggota**.
- Data D1 acara saat spec dibuat: 210 peserta + 34 panitia, 6 nama rangkap → 204 peserta tanpa panitia, 238 kartu.

## Prerequisites

- Sesi staf login (Super Admin).
- Unduhan browser diizinkan; tab lokal harus aktif (foreground) saat menekan "Unduh PDF" — tab background men-throttle timer ekspor.
- Jangan mengubah data peserta/panitia selama uji.

## Scenarios

1. **Ringkasan dialog**
   - Buka tab Peserta → Tanda Pengenal.
   - Harapan: deskripsi berbunyi "204 peserta tanpa panitia + 34 panitia (238 kartu)" dan menyebut "6 peserta juga tercatat panitia — hanya kartu panitia yang dicetak."

2. **Jumlah kartu per jenis**
   - Hitung kartu peserta dan panitia di dialog.
   - Harapan: 204 badge `PESERTA` + 34 badge `PANITIA` = 238 kartu; judul seksi "Peserta tanpa panitia (204)" dan "Panitia (34)".

3. **Nama rangkap hanya sebagai panitia**
   - Cari 6 nama: Muhlis Annas, Adi Saputra, Rahayu, Dessy Maulina, Mahmudin, Mardiansyah.
   - Harapan: masing-masing muncul **tepat satu kartu** berlabel `PANITIA`; tidak ada kartu `PESERTA` untuk mereka (pencocokan tidak peka huruf besar/kecil dan spasi).

4. **Penempatan ruang tidak bergeser**
   - Hitung chip ruang dan field lokasi pada 204 kartu peserta.
   - Harapan: chip `RUANG` total 119 — 01=24, 02=23, 03=24, 04=24, 05=24; lokasi "Masjid Thalabul Ilmi" 85 kartu; tidak ada peserta tanpa penempatan.

5. **Overlay cetak**
   - "Siapkan cetak" → periksa overlay.
   - Harapan: teks "238 badge siap dicetak"; grid 2 kolom 70 mm; hanya kartu peserta-tanpa-panitia + panitia; tidak ada kartu ganda.

6. **PDF vektor**
   - "Unduh PDF" dengan tab aktif → buka PDF.
   - Harapan: 238 kartu, 60 halaman A4 (4 kartu/halaman, 595,28×841,89 pt); teks vektor `PESERTA` 204×, `PANITIA` 34×, `RUANG` 119×, `01`…`05` = 24/23/24/24/24, "Masjid Thalabul Ilmi" 85×; tiap nama rangkap 1×; tidak ada teks terpotong.

7. **Info di tab Anggota**
   - Buka tab **Anggota**.
   - Harapan: catatan "6 peserta juga tercatat sebagai panitia — tanda pengenal mereka diterbitkan sebagai kartu panitia. Peserta tanpa panitia: 204."; daftar tetap 244 baris (34 panitia + 210 peserta) karena tab ini adalah direktori, bukan sumber kartu.

8. **Tanpa data rangkap**
   - Uji unit: daftar peserta tanpa nama yang cocok dengan panitia.
   - Harapan: semua peserta dipertahankan; `ganda` kosong; jumlah kartu = seluruh peserta + panitia.

## Evidence

_(diisi saat E2E dijalankan)_
