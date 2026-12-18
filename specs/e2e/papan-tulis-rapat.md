# E2E — Papan Tulis Rapat

- **Fitur**: Halaman `/kegiatan-panitia/papan-tulis` — kanvas tulis tangan untuk rapat kegiatan (pen, stabilo, penghapus, latar grid/titik, undo/redo, simpan otomatis di perangkat, unduh PNG/PDF).
- **Sumber kebutuhan**: permintaan user 2026-12-09 — "saya ketika rapat, menggunakan layar besar Hisense, ada menu whiteboard. saya mau di sipaksa di menu kegiatan dan acara ditambah menu whiteboard yg sama untuk rapat kegiatan. bisa dgn pen seperti hisense". Pilihan yang disetujui: penyimpanan **lokal di perangkat** (IndexedDB, tanpa backend) dan gaya kanvas **putih polos** (grid/titik opsional lewat toolbar).
- **Recommendation**: Recommended
- **Status**: **Pending** — validasi komponen sudah dilakukan via harness tanpa login (12/12 skenario komponen lolos, 2026-12-09), tetapi alur penuh lewat aplikasi (login, menu sidebar, route, persist setelah reload) menunggu deploy.

## Environment

- Production setelah deploy Pages `sipaksa-icentre`, atau dev server dengan Worker yang sama.
- Halaman: `https://<domain>/kegiatan-panitia/papan-tulis` (butuh sesi pengguna; semua role boleh melihat menu).
- Tidak ada perubahan Worker, D1, atau migrasi pada fitur ini — seluruh data papan disimpan di browser (IndexedDB `sipaksa-papan-tulis`, store `papan`, key `terakhir`).

## Prerequisites

- Sesi login aktif pada browser uji (akun Super Admin atau role lain).
- Area uji memakai profil browser bersih agar papan tersimpan tidak memengaruhi skenario (atau bersihkan papan dulu lewat tombol Bersihkan).
- Perangkat dengan pen/stylus untuk skenario tekanan (opsional; mouse tetap bisa).

## Scenarios

1. **Login dan sidebar**
   - Login → buka grup **Kegiatan & Acara** di sidebar.
   - Harapan: item **Papan Tulis Rapat** tampil (tanda "baru" boleh muncul) tanpa error.

2. **Menu dan halaman**
   - Klik **Papan Tulis Rapat**.
   - Harapan: route `/kegiatan-panitia/papan-tulis`, judul halaman "Papan Tulis Rapat", toolbar muncul di atas kanvas putih besar, status "Tersimpan otomatis" di kanan atas. Tidak ada kode teknis internal pada UI.

3. **Menggambar dengan pulpen**
   - Pilih Pulpen, warna hitam, garis sedang → gambar satu kurva di kanvas.
   - Harapan: goresan mengikuti pointer dengan halus (tanpa sudut patah), muncul saat menggerakkan pointer.

4. **Ganti warna dan ukuran**
   - Pilih warna merah dan garis tebal → gambar garis kedua.
   - Harapan: garis baru merah dan lebih tebal; garis pertama tidak berubah.

5. **Stabilo**
   - Pilih Stabilo → gambar di area kosong.
   - Harapan: goresan lebar, warna transparan (bisa menembus latar/garis di bawahnya). Memilih warna saat mode penghapus aktif otomatis kembali ke Pulpen.

6. **Latar kanvas**
   - Klik tombol latar tiga kali: putih → grid → titik → putih.
   - Harapan: latar berubah sesuai urutan, goresan tetap terlihat; pilihan latar ikut tersimpan.

7. **Undo dan redo**
   - Klik Urungkan → goresan terakhir hilang. Klik Ulangi → goresan kembali. Ulangi beberapa kali melampaui riwayat.
   - Harapan: tombol nonaktif saat tumpukan kosong; riwayat maksimum 50 langkah; menggambar baru setelah undo mengosongkan tumpukan redo.

8. **Penghapus**
   - Pilih Penghapus → sapu melintasi satu goresan.
   - Harapan: hanya goresan yang tersentuh yang hilang seluruhnya (penghapus berbasis goresan, bukan piksel); latar tidak ikut terhapus.

9. **Simpan otomatis dan persistensi**
   - Setelah menggambar, tunggu ±1 detik hingga status "Tersimpan otomatis", lalu muat ulang halaman (F5).
   - Harapan: goresan dan pilihan latar kembali seperti sebelum reload; status kembali "Tersimpan otomatis".

10. **Unduh PNG**
    - Buka menu Simpan → Unduh sebagai PNG.
    - Harapan: berkas `papan-rapat-YYYY-MM-DD-HHmm.png` terunduh, isi sama dengan kanvas (termasuk latar).

11. **Unduh PDF**
    - Buka menu Simpan → Unduh sebagai PDF.
    - Harapan: berkas `papan-rapat-YYYY-MM-DD-HHmm.pdf` terunduh (A4 landscape), gambar di tengah dengan margin, toast "Papan diunduh sebagai PDF".
    - Catatan: ukuran PDF bergantung latar (grid/titik menambah noise kompresi) — pantau bila melebihi ±5 MB.

12. **Bersihkan papan**
    - Klik tombol Bersihkan → dialog konfirmasi. Pilih Batal → papan utuh. Ulangi, pilih Bersihkan → papan kosong. Klik Urungkan.
    - Harapan: Batal tidak mengubah apa pun; setelah konfirmasi papan kosong dan kosongnya ikut tersimpan; Undo memulihkan seluruh goresan sebelumnya.

13. **Layar penuh**
    - Klik tombol Layar penuh → kanvas memenuhi layar; klik lagi → kembali.
    - Harapan: toolbar tetap terjangkau; bila browser menolak, muncul toast "Layar penuh tidak tersedia … Gunakan F11 sebagai gantinya" (bukan kegagalan diam).

14. **Stylus dan telapak tangan**
    - Dengan pen aktif (stylus), sentuhkan telapak tangan ke kanvas saat menggambar.
    - Harapan: sentuhan jari/telapak diabaikan selama stylus dipakai; goresan tidak terputus.

## Evidence

(akan diisi setelah `/e2e-tester`)
