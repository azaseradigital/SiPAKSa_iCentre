# E2E — Papan Tulis: Teks Ketik dan Konversi Tulisan Tangan ke Teks (AI)

- **Target**: Halaman `/kegiatan-panitia/papan-tulis` — alat **Teks** untuk mengetik teks langsung di papan dan tombol **Tulisan ke teks** untuk mengubah tulisan tangan menjadi teks dengan AI SiPAKSa.
- **Sumber kebutuhan**: permintaan user 2026-12-18 — "di siipaksa sdh tertanam ai, tambah juga fitur konvert ke teks tuilsan tangan yg ditulis. tambah fitur teks dgn ketik".
- **Recommendation**: Recommended
- **Status**: **Pending** — helper murni dan integrasi sudah lolos `npm run check:papan-tulis`, `tsc`, serta QA browser lokal dengan respons Gemini tiruan (29/29 cek); validasi browser penuh dengan AI asli menunggu `/e2e-tester`.
- **Perilaku yang diharapkan**:
  - Toolbar memiliki tombol alat **Teks** (ikon huruf T) dan tombol **Tulisan ke teks** (ikon kilau, judul "Ubah tulisan tangan menjadi teks dengan AI").
  - Dengan alat Teks aktif, klik di kanvas membuka kotak ketik di titik klik; teks bisa multi-baris (Enter = baris baru, Ctrl+Enter atau tombol **Tambahkan** = simpan, Esc atau **Batal** = batal). Mengganti alat saat kotak ketik terbuka otomatis menyimpan teks yang sudah diketik.
  - Saat alat Teks aktif, pilihan ketebalan garis berganti menjadi ukuran teks Kecil/Sedang/Besar; lingkaran warna tetap berlaku untuk teks.
  - Objek teks bisa diseleksi dengan laso, dipindah, diperbesar/diperkecil proporsional (ukuran font ikut berskala), dihapus dengan penghapus, di-undo/redo, tersimpan otomatis, dan ikut diekspor PNG/PDF.
  - Format papan tersimpan tetap kompatibel: papan lama tanpa teks tetap terbuka; versi papan tidak berubah.
  - Tombol **Tulisan ke teks** memerlukan login (atau kunci Gemini milik pengguna di Pengaturan). Tanpa akses → toast "Login diperlukan". Tanpa goresan tangan (hanya objek teks/kosong) → toast "Belum ada tulisan tangan".
  - Permintaan AI hanya mengirim gambar goresan tangan (pulpen/stabilo) yang dipotong sesuai area tulisan sebagai JPEG; hasil tampil di dialog "Tulisan tangan menjadi teks", bisa dirapikan, disalin, atau ditempel ke papan sebagai objek teks di tengah kanvas.

## Environment

- Production setelah deploy Pages `sipaksa-icentre` + Worker SiPAKSa (endpoint `POST /api/ai/gemini` dengan `GEMINI_API_KEY`), atau dev server lokal (port 5200) dengan sesi login.
- Halaman: `/kegiatan-panitia/papan-tulis`.
- Penyimpanan papan di browser: IndexedDB `sipaksa-papan-tulis` (store `papan`, key `terakhir`).
- Koneksi internet untuk skenario AI asli.

## Prerequisites

- Profil browser bersih atau papan dikosongkan lewat tombol Bersihkan sebelum skenario.
- Sesi login aktif (untuk skenario AI sukses). Siapkan satu akun tanpa login/kunci Gemini untuk skenario gerbang.
- Pointer mouse; keyboard untuk mengetik.

## Scenarios

1. **Tombol alat baru**
   - Buka halaman Papan Tulis Rapat → lihat toolbar.
   - Harapan: tombol berikon huruf T (`aria-label` "Teks — klik di papan untuk mengetik teks") dan tombol "Tulisan ke teks" (`aria-label` "Ubah tulisan tangan menjadi teks dengan AI") tampil rapi tanpa membungkus toolbar secara rusak di desktop maupun layar sempit.

2. **Mengetik teks satu dan beberapa baris**
   - Pilih alat Teks → muncul petunjuk "Klik di papan untuk mengetik teks, lalu tekan Ctrl+Enter atau Tambahkan". Klik di posisi tertentu pada kanvas.
   - Harapan: kotak ketik muncul di titik klik dan langsung fokus. Ketik "Catatan rapat", tekan Enter, ketik "Baris kedua". Tekan Ctrl+Enter (atau klik Tambahkan).
   - Harapan: kotak ketik tertutup; teks dua baris tergambar di kanvas pada posisi klik dengan warna dan ukuran teks terpilih; status "Tersimpan otomatis" muncul.

3. **Batal, klik di luar, dan ganti alat**
   - Buka kotak ketik, ketik sesuatu, tekan Esc → teks tidak ditambahkan.
   - Buka lagi, ketik teks, lalu klik tombol alat lain (mis. Pulpen) tanpa menekan Tambahkan → teks tetap tersimpan ke papan.
   - Harapan: tidak ada teks yatim/duplikat; perilaku sesuai petunjuk.

4. **Ukuran dan warna teks**
   - Saat alat Teks aktif, pilih ukuran "Besar" lalu klik kanvas dan tambahkan teks. Ganti warna Merah lalu tambahkan teks kedua.
   - Harapan: tombol ukuran hanya menampilkan pilihan ukuran teks (bukan ketebalan garis); teks pertama berukuran besar dan teks kedua berwarna merah. Warna tetap pada alat Teks saat lingkaran warna diklik.

5. **Teks ikut seleksi laso: pindah dan ubah ukuran**
   - Pilih Seleksi laso, lingkari objek teks hingga seluruh kotaknya masuk, lalu seret dari dalam kotak; tarik titik sudut kanan-bawah keluar/masuk.
   - Harapan: teks terpilih dengan kotak putus-putus rapat tanpa padding berlebih; pindah menggeser teks; skala mengubah lebar/tinggi sekaligus ukuran font secara proporsional; isi teks tetap; hasil bertahan setelah dilepas dan tersimpan otomatis.

6. **Penghapus, undo/redo, dan pembersihan**
   - Pilih Penghapus, klik/seret di atas objek teks → objek teks terhapus. Klik Urungkan → teks kembali. Klik Bersihkan → konfirmasi → semua goresan dan teks hilang; Urungkan memulihkan.
   - Harapan: objek teks diperlakukan sama seperti goresan lain dalam riwayat.

7. **Ekspor dan muat ulang**
   - Tambah teks multi-baris, tunggu "Tersimpan otomatis", muat ulang halaman.
   - Unduh PNG dan PDF lewat menu Simpan.
   - Harapan: teks tetap tampil pada posisi/ukuran/warna yang sama setelah muat ulang; hasil PNG/PDF memuat teks tanpa kotak seleksi atau petunjuk. Papan lama (hanya goresan) tetap terbuka normal.

8. **Gerbang akses AI**
   - Klik "Tulisan ke teks" tanpa sesi login dan tanpa kunci Gemini (atau sesi kedaluwarsa).
   - Harapan: toast merah "Login diperlukan" dengan penjelasan masuk ke akun SiPAKSa; tidak ada permintaan jaringan.

9. **Belum ada tulisan tangan**
   - Saat login/berkunci, papan hanya berisi objek teks ketik (tanpa goresan pulpen/stabilo), klik "Tulisan ke teks".
   - Harapan: toast merah "Belum ada tulisan tangan" dengan saran menulis dengan pulpen atau stabilo; tidak ada dialog hasil.

10. **Konversi tulisan tangan berhasil (AI asli)**
    - Tulis beberapa baris tulisan tangan dengan Pulpen/Stabilo (mis. "Catatan rapat:" lalu "1. Persiapan kegiatan"), lalu klik "Tulisan ke teks".
    - Harapan: tombol menampilkan status memuat ("Membaca…" dengan ikon berputar) dan nonaktif selama proses; lalu muncul dialog "Tulisan tangan menjadi teks" yang memuat transkripsi tulisan tangan dan dapat diedit.
    - Klik **Salin** → toast "Teks disalin"; tempel di tempat lain untuk memverifikasi isi papan klip.
    - Klik **Tempel ke papan** → dialog tertutup, toast "Teks ditempel ke papan", objek teks baru tampil di tengah kanvas dengan isi sesuai kotak dialog; teks bisa dipindah/diubah ukurannya dengan Seleksi laso.

11. **Kegagalan AI ramah pengguna**
    - Dengan koneksi diputus atau layanan AI gagal, klik "Tulisan ke teks" pada papan yang berisi tulisan tangan.
    - Harapan: tombol kembali aktif; toast merah "Gagal mengubah tulisan tangan" dengan pesan yang dapat dimengerti (mis. gangguan jaringan/layanan AI bermasalah); papan tidak berubah dan tidak ada dialog kosong.

12. **Hanya goresan tangan yang dikirim**
    - Papan berisi campuran objek teks ketik dan coretan pulpen; jalankan "Tulisan ke teks".
    - Harapan: gambar yang dikirim ke AI hanya memuat wilayah coretan pulpen (latar putih, tanpa objek teks ketik); transkripsi hanya memuat tulisan tangan.

13. **Layar penuh dan perangkat sentuh (opsional)**
    - Ulangi skenario 2 dan 5 dalam mode layar penuh; dengan perangkat sentuh, ketuk kanvas saat alat Teks aktif.
    - Harapan: kotak ketik tetap muncul di posisi ketukan, dapat difokuskan, dan teks tersimpan dengan benar; tidak ada konflik dengan gestur pan/zoom halaman.

## Evidence

(akan diisi setelah `/e2e-tester`)
