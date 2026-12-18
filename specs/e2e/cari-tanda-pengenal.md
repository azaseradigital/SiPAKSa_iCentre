# E2E — Pencarian kartu di dialog Tanda Pengenal

- **Fitur**: Dialog **Tanda Pengenal** pada detail acara memiliki kolom cari yang menyaring kartu peserta dan panitia yang ditampilkan. Pencarian mencocokkan nama, kode peserta/panitia, instansi/lembaga, jabatan/peran, dan nomor ruang tanpa peka huruf besar/kecil. Penyaringan hanya memengaruhi tampilan; pilihan cetak, unduhan PDF, dan overlay cetak tetap memakai seluruh kartu yang tercentang. Tombol **Pilih semua** / **Kosongkan** per kelompok selalu berlaku untuk seluruh kelompok (bukan hanya kartu yang tampil), sehingga alur "kosongkan semua → cari → centang beberapa kartu" tetap bisa dipakai saat menyaring.
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "pada daftar pengenal tambah fitur cari peserta".
- **Recommendation**: Recommended — menambah kontrol UI di dialog cetak; data server tidak berubah.
- **Status**: Belum dijalankan.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026`, tab **Peserta** → tombol **Tanda Pengenal**.

## Prerequisites

- Sesi staf login (Super Admin).
- Data acara minimal memiliki beberapa peserta dan panitia (mis. data D1 saat ini: 190 peserta tanpa panitia + 37 panitia).
- Jangan mengubah data peserta/panitia selama uji.

## Scenarios

1. **Kolom cari tampil**
   - Buka tab Peserta → Tanda Pengenal.
   - Harapan: kolom "Cari nama, kode, atau instansi" tampil di atas daftar kartu; tanpa kueri seluruh kartu peserta dan panitia tampil seperti sebelumnya.

2. **Cari sebagian nama**
   - Ketik "nurul".
   - Harapan: hanya kartu yang namanya mengandung "nurul" (tanpa peduli huruf besar/kecil) yang tampil; keterangan "Menampilkan N dari M kartu" muncul dengan angka sesuai.

3. **Cari kode peserta**
   - Ketik kode yang tercetak di salah satu kartu (mis. "WKP-D024").
   - Harapan: kartu dengan kode tersebut tetap tampil walau namanya tidak mengandung kueri.

4. **Cari instansi / jabatan**
   - Ketik "SDITA" lalu "Guru Tahfizh".
   - Harapan: kartu peserta tersaring menurut instansi/jabatan dari data pendaftaran (fallback lembaga/unit), bukan hanya nama.

5. **Cari panitia**
   - Ketik nama salah satu panitia atau perannya.
   - Harapan: bagian **Panitia** menampilkan kartu yang cocok; bagian **Peserta tanpa panitia** disembunyikan bila tidak ada yang cocok.

6. **Tanpa hasil**
   - Ketik kueri acak (mis. "zzzz").
   - Harapan: muncul pesan "Tidak ada kartu yang cocok dengan pencarian." — tanpa grid kosong.

7. **Hapus kueri**
   - Kosongkan kolom cari.
   - Harapan: seluruh kartu kembali tampil dan centang **Pilih** yang sudah diatur sebelumnya tidak berubah.

8. **Kosongkan semua lalu pilih beberapa**
   - Cari "nurul" → klik **Kosongkan** pada kelompok peserta.
   - Harapan: **seluruh** anggota kelompok terlepas centangnya (judul menjadi "0/N dipilih"), bukan hanya kartu yang tampil. Setelah itu hanya kartu yang dicentang manual yang akan dicetak/diunduh. **Pilih semua** juga mencentang seluruh kelompok.

9. **Pilihan cetak tidak terpengaruh kueri**
   - Dengan kueri masih aktif, tekan "Siapkan cetak" lalu "Unduh PDF".
   - Harapan: overlay dan PDF berisi seluruh kartu tercentang (bukan hanya hasil pencarian), jumlah mengikuti keterangan "terpilih X dari Y kartu".

## Evidence

_(diisi saat E2E dijalankan)_
