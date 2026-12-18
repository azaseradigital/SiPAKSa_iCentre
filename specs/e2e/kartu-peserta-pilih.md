# E2E — Cetak tanda pengenal hanya kartu yang dipilih

- **Fitur**: Dialog **Tanda Pengenal** (tab Peserta) menampilkan centang **Pilih** pada setiap badge. Semua kartu tercentang saat dialog dibuka; pengguna melepas kartu yang tidak perlu lalu menekan **Unduh PDF (N)** atau **Siapkan cetak (N)**. Tombol pemilih kelompok menyediakan **Pilih semua** / **Kosongkan** untuk bagian Peserta dan Panitia.
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "saya mau cetak kartu dari peserta yg bisa dipilih. tapi tdk perlu donload semua. donload yg terplih saja".
- **Recommendation**: **Recommended** — inti perubahan adalah alur pilih-berbagian lalu ekspor; perlu dibuktikan di browser bahwa PDF/cetak hanya memuat kartu terpilih dan geometri 70×100 mm tetap.
- **Status**: **Pending**

## Environment

- Dev lokal `npm run dev` (`http://localhost:5199`) dengan Worker production, atau production Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/<id-acara>` → tab **Peserta** → tombol **Tanda Pengenal**.

### Prerequisites

- Login staf dengan `canEdit` pada acara.
- Acara dengan minimal 3 peserta (satu sudah tertaut panitia) dan 2 panitia.
- Catat jumlah kartu default: `peserta tanpa panitia + panitia`.

## Scenarios

1. **Default semua terpilih**
   - Buka dialog Tanda Pengenal.
   - Harapan: setiap badge punya centang **Pilih** aktif; ringkasan menyebut "terpilih X dari Y kartu"; tombol **Unduh PDF (X)** dan **Siapkan cetak (X)** aktif dengan X = Y.

2. **Melepas satu kartu**
   - Lepas centang satu peserta.
   - Harapan: ringkasan dan label tombol turun satu (X−1); badge lainnya tetap tercentang.

3. **Unduh hanya yang terpilih**
   - Dengan 3 kartu terpilih, klik **Unduh PDF (3)**.
   - Harapan: toast menyebut "3 kartu ukuran 70×100 mm dalam 1 halaman A4"; PDF berisi tepat 3 badge (nama/kode sesuai yang tercentang), geometri 70×100 mm tetap.

4. **Pemilih kelompok peserta**
   - Klik **Kosongkan** pada bagian Peserta lalu **Pilih semua**.
   - Harapan: semua centang peserta hilang lalu kembali; label tombol mengikuti jumlah; bagian Panitia tidak ikut berubah.

5. **Pemilih kelompok panitia**
   - Klik **Kosongkan** pada bagian Panitia.
   - Harapan: hanya kartu panitia yang hilang dari pilihan; **Unduh PDF (N)** menghitung ulang dan PDF tidak memuat badge panitia.

6. **Tidak ada kartu terpilih**
   - Kosongkan kedua bagian.
   - Harapan: tombol **Unduh PDF (0)** dan **Siapkan cetak (0)** nonaktif; tidak ada unduhan/print yang dimulai.

7. **Siapkan cetak mengikuti pilihan**
   - Pilih 2 kartu lalu klik **Siapkan cetak (2)**.
   - Harapan: overlay cetak menampilkan "2 badge siap dicetak" dan grid hanya berisi 2 kartu; tombol **Cetak** memakai daftar yang sama.

8. **Pilihan direset saat dialog dibuka ulang**
   - Tutup dialog setelah melepas beberapa centang, lalu buka lagi.
   - Harapan: semua kartu tercentang kembali (bukan menyimpan pilihan lama).

9. **Regresi tanpa hak ubah dan kartu panitia**
   - Masuk sebagai akun `canEdit` = false.
   - Harapan: dialog tetap bisa menampilkan badge dan pilihan; tidak ada error konsol; peserta yang tertaut panitia tetap hanya mendapat kartu panitia.

## Evidence

_(belum dijalankan)_
