# E2E — Rapikan UI & Kode Mati Laporan Musyrif

- **Sumber kebutuhan:** Audit `/laporan-musyrif` nomor 5 — emoji 🔍 di tombol
  Buku Pedoman, tombol Simpan hanya ikon, hapus arsip tanpa konfirmasi, kop
  cetak "Surabaya" vs `exportPdf` "Pangkalpinang", dan ±11 file
  `components/*` serta method service mati.
- **Perilaku yang diuji:** Tombol pedoman tanpa emoji, tombol Simpan berlabel,
  hapus arsip meminta konfirmasi (dan batal tidak menghapus), kop cetak memakai
  Pangkalpinang, serta halaman tetap berfungsi tanpa komponen/method mati.
- **Rekomendasi:** Recommended — penghapusan kode mati dan label sudah dicek
  lewat `npm run check:musyrif-akses` dan `tsc`; alur konfirmasi hapus dan
  tampilan cetak belum diuji di browser.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 8080) dengan akun staf/musyrif uji dan minimal
  satu laporan tersimpan di arsip.

## Skenario

1. **Tombol pedoman tanpa emoji**
   - Tambah pelanggaran, lihat tombol "Pilih dari Buku Pedoman (Bab V)": ikon
     kaca pembesar Lucide saja, tanpa karakter 🔍; modal pedoman tetap terbuka
     dan memilih pasal mengisi bentuk pelanggaran + poin.
2. **Tombol Simpan berlabel**
   - Action bar bawah menampilkan tombol "Simpan" dengan ikon; saat menyimpan
     label berubah "Menyimpan..." dan tombol nonaktif; laporan tetap tersimpan.
3. **Konfirmasi hapus arsip**
   - Buka Arsip, klik hapus pada satu laporan: muncul dialog konfirmasi
     "Hapus laporan?" yang menyebut jumlah poin pelanggaran terkait bila ada.
   - Klik batal (atau Escape): laporan tetap di arsip, tidak ada request hapus.
   - Klik Hapus: laporan hilang dari arsip dan poin pelanggaran terkait ditarik
     seperti perilaku nomor 3.
4. **Kop cetak Pangkalpinang**
   - Cetak / Pratinjau cetak (Ctrl+P): header cetak bertuliskan "Ponpes Islamic
     Centre At-Tauhid Pangkalpinang", bukan Surabaya.
5. **Regresi halaman**
   - Simpan laporan baru, muat ulang halaman: tidak ada error console terkait
     modul laporan musyrif yang dihapus; arsip, roster presensi, dan sinkron
     pelanggaran tetap berjalan.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
