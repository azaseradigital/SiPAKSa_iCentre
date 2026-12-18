# E2E — Dasar Laporan Musyrif: Tanggal Lokal, Presensi Jujur, Status & Auth

- **Sumber kebutuhan:** Audit `/laporan-musyrif` nomor 4 — kunci tanggal UTC
  mundur sehari untuk 00:00–06:59 WIB, presensi default semua "Hadir" + teks
  karangan, status pelanggaran `'Baru' as any` di luar tipe, dan jalur login
  Google + cek staf Firestore lama.
- **Perilaku yang diuji:** Tanggal/periode laporan baru memakai hari lokal,
  daftar presensi mulai dari status belum diisi tanpa teks default, ringkasan
  presensi menolak daftar yang belum lengkap, status pelanggaran "Baru" dan
  "Menunggu Sidang" tersedia, dan halaman tanpa sesi hanya mengarahkan ke
  halaman login SiPAKSa (tanpa tombol Google).
- **Rekomendasi:** Recommended — helper tanggal/presensi & formatter dicek
  lewat `npm run check:tanggal-musyrif`, `check:presensi-musyrif`, dan
  `check:musyrif-akses`; perilaku browser (jam pagi WIB dan UI roster) belum
  diuji.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 8080) dengan akun staf/musyrif uji.
- Untuk skenario pagi WIB: ubah jam sistem/emulasi waktu ke 03:30 WIB
  (atau jalankan dengan zona waktu yang memicu selisih UTC) sebelum membuka
  halaman.

## Skenario

1. **Tanggal & periode lokal**
   - Buka `/laporan-musyrif` > Laporan Baru pada 00:00–06:59 WIB.
   - Laporan baru memiliki `tanggal` = tanggal lokal hari itu dan `periode` =
     YYYY-MM lokal (bukan tanggal kemarin). Baris pelanggaran baru memakai
     tanggal lokal yang sama.
2. **Presensi belum diisi**
   - Laporan baru: textarea Kehadiran Musyrif kosong (tidak ada teks
     "Alhamdulillah seluruh musyrif hadir...").
   - Buka Roster Presensi: setiap musyrif berlabel "Belum diisi", tidak ada
     chip status yang terpilih, footer menyebut "N musyrif belum diisi".
   - Statistik "Musyrif Hadir" = 0 sampai ada yang ditandai.
3. **Ringkasan menolak data belum lengkap**
   - Dengan sebagian atau semua musyrif belum diisi, klik "Rangkum ke Kolom
     Kehadiran": muncul toast jumlah belum diisi, modal tetap terbuka, teks
     kehadiran tidak berubah.
   - Tandai semua Hadir lalu rangkum: teks terisi ringkasan lengkap dan modal
     tertutup. Ubah satu menjadi Izin dengan keterangan, rangkum ulang:
     ringkasan menyebut nama dan keterangan izin.
4. **Salin / WhatsApp tanpa teks karangan**
   - Dengan kehadiran kosong dan tanpa rincian, klik Salin Format WhatsApp:
     bagian "1. Kehadiran musyrif" berisi "• Belum diisi.", bukan klaim semua
     hadir.
5. **Status pelanggaran**
   - Tambah pelanggaran baru: Status default "Baru" tersimpan tanpa error dan
     pilihan dropdown memuat Baru, Dalam Pembinaan, Proses Takzir, Menunggu
     Sidang, Selesai.
6. **Tanpa sesi login (tanpa jalur Google)**
   - Buka `/laporan-musyrif` di jendela tanpa sesi Firebase.
   - Tampil ajakan masuk ke SiPAKSa dengan tombol "Masuk ke SiPAKSa" yang
     membuka `/login?redirect=%2Flaporan-musyrif`; tidak ada tombol "Masuk
     dengan Google" dan tidak ada request `checkIsStaffEmail`.
   - Akun yang login tetapi bukan staf tetap melihat kartu "Akses Terbatas".

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)
