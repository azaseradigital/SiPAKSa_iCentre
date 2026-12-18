# E2E — Rekap dan filter Akhwat/Ikhwan di tab Peserta

- **Fitur**: Tab **Peserta** pada detail acara menampilkan jumlah peserta **Akhwat** dan **Ikhwan** di deskripsi kartu, plus filter **Semua / Akhwat / Ikhwan** dengan hitungan. Jenis kelamin dibaca dari baris pendaftaran publik (`kegiatan_panitia_pendaftaran.jenis_kelamin` lewat `peserta_id`); peserta tanpa tautan pendaftaran dihitung "belum terdata" dan tetap tampil saat filter Semua.
- **Sumber kebutuhan**: pertanyaan user 2026-12-10 — "bagaimana saya bisa tau jumlah peserta akhwat dan ikhwan"; user menyetujui tawaran ringkasan + filter.
- **Recommendation**: Recommended — perubahan baca-saja tanpa migrasi/Worker, tetapi menambah tampilan dan interaksi di browser.
- **Status**: **Pending** — QA lokal 2026-12-10 mencakup skenario 1–4 dan 7; sisanya menunggu `/e2e-tester` dan deploy Pages. Data `WKP-D072` sudah diperbaiki 2026-12-12 sehingga tidak ada lagi peserta "belum terdata".

## Environment

- Dev lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` → tab **Peserta**.
- Data acuan (D1 2026-12-10, arsip): 211 peserta; 121 akhwat, 89 ikhwan, 1 belum terdata (Tarmizi — baris pendaftaran `WKP-D072` saat itu masih menunjuk peserta lama yang sudah dihapus).
- Data acuan (D1 2026-12-12): 222 peserta; 128 akhwat, 94 ikhwan, 0 belum terdata. Pendaftaran `WKP-D072` sudah di-repoint dari `psrt_39903d5f-43f9-4ee7-bd18-d2071d21ef7c` (terhapus) ke `psrt_83b87c51-167d-4783-8ca3-bc6861d4f44a` (Tarmizi, hadir).

## Scenarios

1. **Ringkasan gender di deskripsi**
   - Buka tab Peserta.
   - Harapan: deskripsi memuat segmen "· 128 akhwat · 94 ikhwan" tanpa akhiran "belum terdata" (data D1 2026-12-12); segmen gender tidak muncul bila acara belum punya pendaftaran bergender.

2. **Filter Akhwat**
   - Klik **Akhwat (128)**.
   - Harapan: tabel menampilkan 128 baris; tombol aktif `data-state=on`; hanya peserta akhwat yang tampil.

3. **Filter Ikhwan**
   - Klik **Ikhwan (94)**.
   - Harapan: 94 baris (termasuk Tarmizi); tombol aktif.

4. **Kembali ke Semua**
   - Klik **Semua (222)**.
   - Harapan: 222 baris; karena tidak ada peserta tanpa data gender, jumlah akhwat + ikhwan sama dengan total.

5. **Pencarian + filter digabung**
   - Pilih **Ikhwan**, ketik "monica" (akhwat).
   - Harapan: 0 baris dan pesan "Tidak ada peserta yang cocok dengan pencarian atau filter."; pilih Akhwat → 1 baris.

6. **Acara tanpa pendaftaran**
   - Buka acara yang belum punya baris pendaftaran bergender (atau kosongkan lewat data uji).
   - Harapan: tidak ada segmen akhwat/ikhwan di deskripsi dan tidak ada ToggleGroup; tabel tetap normal.

7. **Peserta tanpa tautan pendaftaran**
   - Kasus Tarmizi sudah diperbaiki 2026-12-12, jadi perlu data uji: tambahkan peserta tanpa baris pendaftaran (atau putuskan tautan satu baris pendaftaran di lingkungan uji).
   - Harapan: peserta itu tetap muncul di filter Semua; tidak muncul di Akhwat/Ikhwan; dihitung pada "belum terdata".

## Evidence

### 2026-12-10 — QA lokal (dev 5199, Data D1 production)

- Deskripsi kartu: "211 peserta · 211 hadir · 0 izin · 0 tidak hadir · 0 belum konfirmasi · 121 akhwat · 89 ikhwan · 1 belum terdata".
- Filter Akhwat → 121 baris (`data-state=on`); Ikhwan → 89 baris; Semua → 211 baris.
- Bukti: `gender-peserta-lokal.png` (`C:\Users\Asus\.qoder\tmp\sipaksa-visual\`).
- Unit: `npm run check:kegiatan-panitia` lolos, termasuk 5 cek baru (`rekap gender peserta`, `peta gender: baris pertama menang`, `peta gender: tanpa peserta dilewati`, `rekap gender tanpa pendaftaran`, `rekap gender kosong`). `tsc -p tsconfig.app.json`: 674 error baseline, 0 error di berkas terkait.

### 2026-12-12 — perbaikan data tautan `WKP-D072` (D1 production)

- Penyebab "1 belum terdata": pendaftaran `WKP-D072` (Tarmizi, ikhwan) menautkan `peserta_id` lama `psrt_39903d5f-43f9-4ee7-bd18-d2071d21ef7c` yang sudah dihapus.
- Perbaikan (atas izin user, menulis D1 production): `UPDATE kegiatan_panitia_pendaftaran SET peserta_id='psrt_83b87c51-167d-4783-8ca3-bc6861d4f44a' WHERE id='dfr_9f39abef-6ef5-40ab-9eb5-63de27b7f258'` → 1 baris berubah.
- Verifikasi query ulang: `WKP-D072` tertaut ke `nama_tertaut` = Tarmizi dengan `jenis_kelamin` = ikhwan; rekap acara 222 peserta, 128 akhwat, 94 ikhwan, 0 tautan mati.
- Dampak tampilan: label "belum terdata" hilang pada pemuatan berikutnya tanpa deploy; Tarmizi kini ikut filter Ikhwan.
