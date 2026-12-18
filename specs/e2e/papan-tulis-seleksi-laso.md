# E2E — Papan Tulis: Seleksi Laso, Pindah, dan Ubah Ukuran

- **Target**: Halaman `/kegiatan-panitia/papan-tulis` — alat **Seleksi laso** untuk memilih goresan/tulisan, memindahkannya, serta memperbesar/memperkecil ukurannya.
- **Sumber kebutuhan**: permintaan user 2026-12-18 — "pada menu papan tulis, tambah fitur besar atau kecilkan objek. objek diseleksi [laso kalau di photoshop]. sehingga objek /teks/tulisan terselek bisa dipindah dan dicustom ukurannya."
- **Recommendation**: Recommended
- **Status**: **Pending** — helper murni (seleksi laso, batas, geser, skala) sudah lolos `npm run check:papan-tulis`; validasi browser penuh menunggu `/e2e-tester`.
- **Perilaku yang diharapkan**:
  - Tombol alat **Seleksi laso** (ikon laso) ada di toolbar di samping Penghapus.
  - Lingkaran laso memilih goresan yang **seluruh** titiknya berada di dalam laso; goresan yang hanya sebagian masuk tidak ikut terpilih.
  - Setelah terpilih muncul kotak putus-putus dengan 4 titik sudut; seret area terpilih untuk memindah; tarik titik sudut untuk skala proporsional (ketebalan garis ikut berskala).
  - Objek tidak bisa digeser/diperbesar melewati tepi kanvas.
  - Klik di area kosong membatalkan pilihan; pindah/ubah ukuran tercatat sebagai satu langkah undo/redo; hasil ikut tersimpan otomatis dan diekspor ke PNG/PDF.
  - Tidak ada perubahan backend/D1; format papan tersimpan tetap kompatibel.

## Environment

- Production setelah deploy Pages `sipaksa-icentre`, atau dev server lokal (port 5200) dengan sesi login.
- Halaman: `/kegiatan-panitia/papan-tulis`.
- Penyimpanan papan di browser: IndexedDB `sipaksa-papan-tulis` (store `papan`, key `terakhir`).

## Prerequisites

- Sesi login aktif pada browser uji (semua role boleh melihat menu).
- Profil browser bersih atau papan dikosongkan lewat tombol Bersihkan sebelum skenario.
- Pointer mouse; stylus opsional untuk skenario sentuh.

## Scenarios

1. **Tombol alat seleksi**
   - Buka halaman Papan Tulis Rapat → lihat toolbar.
   - Harapan: tombol berikon laso (`aria-label` "Seleksi laso — lingkari tulisan untuk memindah atau mengubah ukuran") tampil di samping Penghapus. Saat diklik, status alat aktif dan muncul petunjuk di bawah kanvas: "Lingkari tulisan untuk menyeleksi, lalu seret untuk memindah atau tarik titik sudut untuk mengubah ukuran".

2. **Menyeleksi dengan laso**
   - Gambar dua tulisan/coretan terpisah dengan Pulpen. Pilih Seleksi laso, lingkari coretan pertama tanpa menyentuh coretan kedua, lepas pointer.
   - Harapan: hanya coretan pertama yang terpilih; muncul kotak seleksi putus-putus biru dengan 4 titik sudut di sekelilingnya. Coretan kedua tidak berubah.

3. **Laso sebagian tidak memilih**
   - Lingkari setengah dari sebuah coretan (sebagian titik di luar laso).
   - Harapan: coretan tidak terpilih (tidak ada kotak seleksi).

4. **Klik kosong membatalkan pilihan**
   - Dengan seleksi aktif, klik (tanpa geser) di area kosong kanvas.
   - Harapan: kotak seleksi hilang; goresan tidak berubah.

5. **Memindah objek terpilih**
   - Seleksi satu coretan, lalu seret dari dalam kotak seleksi ke posisi lain dan lepas.
   - Harapan: coretan berpindah mengikuti pointer bersama kotak seleksinya; bentuk dan ketebalan tidak berubah; posisi baru bertahan setelah pointer dilepas.

6. **Memperbesar dan memperkecil objek**
   - Seleksi coretan, tarik titik sudut kanan-bawah ke luar → coretan membesar proporsional dan tebal garis ikut membesar.
   - Tarik titik sudut ke dalam → coretan mengecil proporsional dan tebal mengecil.
   - Harapan: sudut lawan (jangkar) tetap di tempat; bentuk tetap proporsional; ketebalan berskala sebanding.

7. **Batas kanvas**
   - Seret objek terpilih melewati tepi kanan/kiri/atas/bawah; perbesar objek sampai menyentuh tepi.
   - Harapan: objek berhenti di tepi kanvas, tidak terpotong atau hilang; perubahan ukuran tertahan di batas kanvas.

8. **Undo dan redo**
   - Setelah memindah objek, klik Urungkan → objek kembali ke posisi semula. Klik Ulangi → kembali ke posisi hasil pindah.
   - Ulangi untuk operasi skala.
   - Harapan: setiap operasi pindah/skala menjadi satu langkah riwayat; seleksi tetap menunjuk objek yang sama.

9. **Simpan otomatis dan ekspor**
   - Setelah pindah/skala, tunggu status "Tersimpan otomatis", muat ulang halaman.
   - Harapan: posisi dan ukuran hasil transformasi bertahan; ukuran berkas PNG hasil "Unduh sebagai PNG" menampilkan objek di posisi/ukuran barunya (tanpa kotak seleksi/petunjuk).

10. **Ganti alat**
    - Dengan seleksi aktif, pilih alat Pulpen (atau Stabilo/Penghapus).
    - Harapan: kotak seleksi dan petunjuk hilang; menggambar/menghapus berjalan seperti biasa tanpa memengaruhi objek yang tadi terseleksi.

11. **Memilih warna saat mode seleksi**
    - Saat alat Seleksi laso aktif, klik salah satu lingkaran warna.
    - Harapan: alat berpindah ke Pulpen dengan warna terpilih; seleksi dibersihkan.

12. **Stylus dan telapak tangan (opsional)**
    - Dengan stylus aktif, gunakan Seleksi laso lalu sentuhkan telapak tangan.
    - Harapan: sentuhan telapak diabaikan selama stylus dipakai; laso/pindah/skala tidak terputus.

## Evidence

(akan diisi setelah `/e2e-tester`)
