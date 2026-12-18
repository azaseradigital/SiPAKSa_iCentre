# E2E — Unduh PDF susunan panitia

- **Target:** tombol **Unduh PDF** pada kartu *Panitia & akses* di tab Ringkasan (detail acara Panitia Kegiatan).
- **Sumber permintaan:** user 2026-12-12 — "saya mau donload susunan panitia yang akan dibagikan", memilih format PDF siap bagikan.
- **Rekomendasi:** Recommended
- **Status:** Pending
- **Lingkungan:** produksi `https://icentresmart.my.id` (atau dev lokal) dengan akun staf login.
- **Prasyarat:**
  - Acara `workshop-kepengasuhan-2026` dengan panitia terdaftar (lebih dari 12 orang agar pengelompokan terlihat).
  - Satu akun berhak ubah dan satu akun baca-saja (bila tersedia) untuk memeriksa tombol.
  - Pembaca PDF (browser / aplikasi) untuk memeriksa isi berkas.

## Skenario

1. **Tombol tersedia untuk pembaca**
   - Buka `/kegiatan-panitia/workshop-kepengasuhan-2026` → tab **Ringkasan**.
   - Harapan: tombol **Unduh PDF** tampil di kartu *Panitia & akses*; untuk akun baca-saja tombol **Tambah** tidak tampil tetapi Unduh PDF tetap aktif.

2. **Unduhan berhasil**
   - Klik **Unduh PDF**.
   - Harapan: berkas `Susunan_Panitia_workshop_kepengasuhan_2026_<ts>.pdf` terunduh; toast "Susunan panitia diunduh" menyebut jumlah panitia dan jumlah halaman A4.

3. **Kop dan judul dokumen**
   - Buka PDF halaman pertama.
   - Harapan: judul **SUSUNAN PANITIA**, nama acara, rentang tanggal (13–16 Desember 2026), lokasi, "Ketua pelaksana: …", dan baris "Dicetak: …" tampil rapi; ukuran kertas A4 portrait.

4. **Kelompok sie sama dengan layar**
   - Bandingkan kelompok di PDF dengan tabel di tab Ringkasan.
   - Harapan: urutan kelompok sama dengan layar — susunan umum (Penanggung Jawab, Ketua, Wakil Ketua, … lalu sie), label "Nama kelompok · N orang" sesuai jumlah, dan peran "Koordinator Ruang 1/2/3…" melebur menjadi satu kelompok **Ruang**.

5. **Isi tabel dan privasi**
   - Harapan: kolom NO, NAMA, PERAN, LEMBAGA terisi; nama dalam satu kelompok urut A–Z; **email/UID akun tidak tercetak**.

6. **Banyak panitia (lintas halaman)**
   - Unduh untuk acara dengan lebih dari 30 panitia (atau tambah data uji sementara).
   - Harapan: tabel berlanjut otomatis ke halaman berikutnya, kepala tabel diulang, dan footer `SiPAKSa iCentre · <tanggal>` + `halaman / total` muncul di setiap halaman.

7. **Keadaan kosong**
   - Acara tanpa panitia.
   - Harapan: tombol Unduh PDF nonaktif; bila dipicu lewat konsol, toast "Belum ada panitia untuk diunduh" dan tidak ada berkas terunduh.

8. **Regresi pengelolaan panitia**
   - Dengan akun berhak ubah: tambah, ubah, dan hapus panitia tetap bekerja; tombol Unduh PDF tidak mengganggu dialog.

## Bukti

_(kosong — diisi setelah eksekusi)_
