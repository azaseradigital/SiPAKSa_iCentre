# E2E — Unduh PDF daftar peserta per ruang

- **Target:** tombol **Unduh PDF** pada kartu *Penempatan ruang* di tab Ruang (detail acara Panitia Kegiatan).
- **Sumber permintaan:** user 2026-12-12 — "saya mau donload juga daftar peserta masing masing ruangan, untuk dibagikan" (setelah unduhan susunan panitia).
- **Rekomendasi:** Recommended
- **Status:** Pending
- **Lingkungan:** produksi `https://icentresmart.my.id` (atau dev lokal) dengan akun staf login.
- **Prasyarat:**
  - Acara dengan beberapa ruang (minimal 2, berisi peserta) dan 1 ruang kosong; lebih baik bila ada ruang berkoordinator.
  - Ada peserta yang belum ditempatkan agar perilaku pengecualian terlihat.
  - Satu akun berhak ubah dan satu akun baca-saja (bila tersedia) untuk memeriksa tombol.
  - Pembaca PDF (browser / aplikasi) untuk memeriksa isi berkas.

## Skenario

1. **Tombol tersedia untuk pembaca**
   - Buka detail acara → tab **Ruang**.
   - Harapan: tombol **Unduh PDF** tampil; untuk akun baca-saja tombol **Kelola ruang**, **Isi yang belum**, dan **Bagi otomatis** tidak tampil, tetapi Unduh PDF tetap aktif.
   - Harapan tambahan: pada acara tanpa ruang, tombol Unduh PDF nonaktif.

2. **Unduhan berhasil**
   - Klik **Unduh PDF**.
   - Harapan: berkas `Daftar_Peserta_Ruang_<id acara>_<ts>.pdf` terunduh; toast "Daftar peserta ruang diunduh" menyebut jumlah ruang, peserta, halaman A4, dan jumlah peserta yang belum ditempatkan tidak ikut.

3. **Satu ruang satu halaman**
   - Buka PDF.
   - Harapan: setiap ruang mendapat halaman sendiri sesuai urutan "Urutan" di Kelola ruang; kertas A4 portrait.

4. **Kop dan identitas ruang**
   - Harapan: judul **DAFTAR PESERTA RUANG**, nama acara, rentang tanggal, lokasi, "Dicetak: …", lalu nama ruang, baris "Akhwat/Ikhwan/Umum · N peserta · kapasitas X" (atau "tanpa batas"), dan "Koordinator: …" bila ruang punya koordinator.

5. **Isi tabel dan privasi**
   - Harapan: kolom NO, NAMA, LEMBAGA, UNIT terisi; peserta dalam ruang urut A–Z; nomor mulai dari 1 di setiap ruang; **kontak, email, dan catatan tidak tercetak**; peserta ruang lain tidak muncul.

6. **Pengecualian**
   - Harapan: peserta tanpa ruang atau yang merujuk ruang terhapus tidak tercetak di halaman mana pun; ruang kosong menampilkan "Belum ada peserta ditempatkan di ruang ini." pada halamannya sendiri.

7. **Ruang besar (lintas halaman)**
   - Uji pada ruang dengan lebih dari 50 peserta (atau data uji sementara).
   - Harapan: tabel berlanjut ke halaman berikutnya, nama ruang diberi label "(lanjutan)", kepala tabel diulang, dan footer `SiPAKSa iCentre · <tanggal>` + `halaman / total` muncul di setiap halaman.

8. **Regresi pengelolaan ruang**
   - Dengan akun berhak ubah: kelola ruang, pindahkan peserta, isi yang belum, dan bagi otomatis tetap bekerja; tombol Unduh PDF tidak mengganggu dialog.

## Bukti

_(kosong — diisi setelah eksekusi)_
