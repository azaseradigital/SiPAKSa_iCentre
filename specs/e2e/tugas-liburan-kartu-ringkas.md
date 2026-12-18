# Tugas Liburan: kartu ringkas (hari terisi, sesi terisi, per pekan)

Status: **Passed** (2026-12-15) — divalidasi di dev lokal sebagai wali santri,
dengan data tiruan untuk skenario hari terisi (lihat Evidence).

## Defect

Tampilan Kartu di `/tugas-liburan` merender 31 kartu penuh sekaligus. Setiap
kartu selalu menampilkan lima tombol sholat, enam blok sesi Quran (termasuk
"Tidak Tilawah"/"Tidak Muroja'ah"), dan blok ziyadah, sehingga halaman wali
menjadi sangat panjang (±23.800 px) meski jurnal kosong.

## Expected behavior

- Kartu hanya merender hari yang punya isian; hari kosong tidak membuat kartu
  (default filter "Hari Terisi").
- Tersedia pil "Semua Hari" dengan navigasi per pekan (7 hari) agar tetap bisa
  membuka hari kosong untuk diisi.
- Di dalam kartu, sesi Tilawah/Muroja'ah hanya tampil bila terisi; bila tidak
  ada catatan Quran sama sekali, tampil satu baris ringkas. Blok Ziyadah hanya
  tampil bila terisi.
- Bulan tanpa isian menampilkan panel kosong satu baris dengan jalan pintas
  "Lihat semua hari".

## Recommendation

Recommended — perubahan menyentuh alur utama wali mengisi jurnal harian.

## Environment

- Dev lokal `http://localhost:8080` (`npm run dev`, proxy `/api` ke Worker).
- Data `holiday_tasks` Desember 2026 dan `settings/holiday_tasks`
  (`startDate 2026-12-13`, `endDate 2027-01-06`).

## Prerequisites

- Sesi wali santri (Yoanza Alkhaziem, `26.03.025` + `17/06/2011`).
- Skenario hari terisi memakai respons `fetch` tiruan untuk
  `/api/docs/holiday_tasks` (6 hari: sholat, tilawah sesi, murojaah sesi,
  murojaah format lama, ziyadah, catatan).

## Scenarios

1. Buka `/tugas-liburan`, mode Kartu, bulan Desember 2026 tanpa isian.
   - Harapan: pil "Hari Terisi (0)" aktif dan panel "Belum ada hari yang
     terisi pada bulan ini" tampil; tinggi halaman jauh lebih pendek.
2. Tekan "Semua Hari".
   - Harapan: muncul "Pekan 1 / 5" dan 7 kartu pekan pertama.
3. Tekan panah pekan berikutnya.
   - Harapan: label menjadi "Pekan 2 / 5", kartu berganti ke tanggal 8-14.
4. Muat data tiruan (6 hari terisi), lalu pindah bulan dan kembali.
   - Harapan: pil menjadi "Hari Terisi (6)"; hanya hari 2, 3, 5, 13, 14, 15
     yang dirender.
5. Periksa isi kartu hari 2 (sholat 3 waktu, 2 sesi tilawah, 1 sesi murojaah,
     ziyadah) dan hari 3/15 (hanya sholat/catatan).
   - Harapan: hanya sesi terisi yang tampil; hari tanpa catatan Quran
     menampilkan satu baris "Belum ada catatan tilawah, muroja'ah, atau
     ziyadah"; blok Ziyadah hanya pada hari berziyadah; catatan udzur tampil.
6. Pindah bulan ke Januari 2027 (tanpa data).
   - Harapan: kembali ke panel kosong tanpa error.

## Evidence

### 2026-12-15 — Passed (dev lokal, sesi wali)

- Data asli wali (Desember 2026 kosong): mode Kartu menampilkan panel kosong,
  `document.documentElement.scrollHeight` **1.555 px** (sebelumnya 31 kartu
  penuh ±23.848 px).
- "Semua Hari": "Pekan 1 / 5" tampil, 7 kartu dirender, tinggi **2.818 px**;
  panah pekan berikutnya mengubah label ke "Pekan 2 / 5".
- Data tiruan 6 hari: pil "Hari Terisi (6)"; hanya sesi terisi yang tampil
  (hari 2: Subuh + satu sesi tilawah + murojaah + ziyadah; hari 13: tilawah +
  catatan; hari 14: murojaah format lama; hari 3 dan 15: baris ringkas).
  Tinggi mode terisi **2.998 px**.
- Console bersih (hanya log Vite/React dan cache siswa). Mock dihapus dengan
  memuat ulang halaman; data production tidak diubah.
- Batasan media: screenshot tidak tersedia karena tab browser otomasi berstatus
  hidden (`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`); bukti memakai pengukuran DOM
  dan snapshot aksesibilitas.