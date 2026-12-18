# E2E — Sembunyikan panitia dari daftar peserta dan tautkan nama yang mirip

- **Fitur**: Tab **Peserta** pada modul Panitia Kegiatan menyembunyikan peserta yang sudah tertaut panitia secara default (toggle **Peserta saja / Semua**). Tombol **Tautkan N panitia** mencocokkan panitia yang belum tertaut dengan peserta bernama hampir sama (beda satu huruf, tanda baca, atau nama panggilan yang menjadi awalan) dan menautkan semuanya setelah konfirmasi. Setelah tertaut, kartu peserta tidak lagi dicetak dobel (dialog Tanda Pengenal hanya mencetak kartu panitia). Tab **Daftar anggota** memakai aturan yang sama: peserta yang sudah tertaut panitia hanya muncul sekali sebagai Panitia, tidak lagi di kelompok Peserta.
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "banyak dobel saya cetak kartu, karena yg panitia juga ada dipeserta. bagaiamana cara agar yg sdh jadi panitia tdk lagi ada didaftar peserta."
- **Recommendation**: **Recommended** — alur cetak tanda pengenal sudah dijaga unit check, tetapi perubahan daftar dan pencocokan nama perlu dibuktikan di browser dengan data yang mirip produksi.
- **Status**: **Pending**

## Environment

- Dev lokal `npm run dev` (`http://localhost:5199`) dengan Worker production, atau production Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/<id-acara>` → tab **Peserta**.
- Data produksi saat spec ditulis: 221 peserta, 37 panitia, 27 tautan; setelah tautkan massal 36 panitia dengan 29 tautan, 192 peserta tanpa panitia. 5 pasangan nama mirip semula (`Dzaki Akmal↔Dzaky Akmal Falah`, `M. Yunus↔M yunus`, `Rizki Kurniawan↔Riski Kurniawan`, `Senandung Rinai↔Senandung Rinai Fatihah`, `David Revaldin↔David Rivaldin`).

### Prerequisites

- Login staf dengan `canEdit` pada acara.
- Acara uji dengan minimal 3 peserta dan 2 panitia; satu panitia sudah tertaut (`peserta_id` terisi), satu panitia belum tertaut dengan nama yang ejaannya sedikit berbeda dari peserta.
- Catat jumlah peserta dan panitia sebelum mulai agar bisa dipulihkan.
- Tab **Absensi** acara yang sama untuk skenario regresi.

## Scenarios

1. **Panitia tersembunyi secara default**
   - Buka tab Peserta.
   - Harapan: tabel hanya menampilkan peserta tanpa tautan panitia; deskripsi menyebut "`N` panitia disembunyikan"; toggle **Peserta saja (X)** aktif dan **Semua (Y)** menampilkan seluruh baris; baris yang muncul di **Semua** punya label **Panitia · peran**.

2. **Pencarian mengikuti pilihan tampilan**
   - Cari nama panitia yang sudah tertaut saat toggle **Peserta saja** aktif, lalu ulangi saat **Semua** aktif.
   - Harapan: pada **Peserta saja** nama itu tidak muncul; pada **Semua** muncul beserta label Panitia.

3. **Tombol tautkan massal muncul dan bisa dibatalkan**
   - Amati tombol di atas tabel.
   - Harapan: tombol **Tautkan N panitia** tampil hanya jika ada pasangan nama mirip yang belum tertaut; klik → dialog konfirmasi menyebut N dan pasangan nama; **Batal** tidak mengubah data, tombol tetap ada setelah dialog ditutup.

4. **Tautkan massal berhasil**
   - Klik **Tautkan N panitia** → konfirmasi.
   - Harapan: toast "`N` panitia ditautkan ke peserta"; data dimuat ulang; baris peserta terkait hilang dari **Peserta saja**; jumlah "panitia disembunyikan" bertambah; tombol tautkan hilang bila tidak ada saran tersisa; label Panitia benar pada tampilan **Semua**.

5. **Kartu tidak lagi dobel**
   - Setelah skenario 4, buka **Tanda Pengenal**.
   - Harapan: teks ringkasan menunjukkan "`N` peserta tanpa panitia + `M` panitia"; pasangan yang baru tertaut **tidak** muncul sebagai kartu peserta; peringatan "panitia namanya mirip peserta tetapi belum tertaut" tidak lagi menyebut mereka; PDF/print tetap 70×100 mm.

6. **Pencocokan tidak salah orang**
   - Pastikan ada peserta dengan nama depan sama tetapi nama belakang berbeda (mis. `Rizki Kurniawan` panitia dan `Rizki Novita` peserta).
   - Harapan: pasangan itu **tidak** disarankan/ditautkan; tombol tautkan tidak mencantumkannya.

7. **Saran per baris di dialog Atur status panitia**
   - Klik ikon **Atur status panitia** pada peserta yang namanya mirip panitia belum tertaut.
   - Harapan: Select **Data panitia** sudah terpilih ke panitia yang disarankan; **Simpan** menautkan dan toast muncul; setelah muat ulang baris ikut tersembunyi.

8. **Absensi tidak berubah**
   - Buka tab **Absensi** setelah penautan.
   - Harapan: orang yang baru ditautkan tetap ada di daftar absensi dan bisa dicatat seperti biasa; tidak ada error konsol.

9. **Tanpa hak ubah**
   - Masuk sebagai akun `canEdit` = false.
   - Harapan: tombol **Tautkan N panitia**, **Tambah Peserta**, dan ikon aksi tidak tampil; toggle **Peserta saja/Semua** tetap bisa dipakai untuk melihat daftar.

10. **Daftar anggota tidak mencatat orang yang sama dua kali**
    - Buka tab **Daftar anggota** pada acara yang punya peserta tertaut panitia (mis. `Achmad Surya`).
    - Harapan: label tab **Anggota (X)** = jumlah panitia + peserta tanpa panitia (bukan panitia + seluruh peserta); filter **Peserta** tidak lagi memuat peserta tertaut; angka **Semua** = jumlah **Panitia** + **Peserta** tanpa panitia dan sama dengan X; catatan berbunyi "`N` peserta juga tercatat sebagai panitia … tidak lagi muncul di kelompok peserta"; baris panitia tetap menampilkan "Juga peserta: …"; pencarian nama tersebut pada filter **Peserta** tidak menemukan baris.

## Evidence

_(belum dijalankan)_
