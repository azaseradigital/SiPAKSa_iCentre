# E2E — Tempat & tanggal pelaksanaan sertifikat

- **Fitur**: Dialog **Pengaturan sertifikat** di tab **Sertifikat** (modul Panitia Kegiatan) mendapat bagian **Tempat & tanggal pelaksanaan**. Baris "At-Tauhid, 9 Des 2026" di atas kolom tanda tangan kini bisa diganti: tempat bebas (maks 40 karakter) dan tanggal pelaksanaan sendiri (input tanggal). Tempat kosong tetap berarti "At-Tauhid"; tanggal kosong tetap berarti tanggal terbit sertifikat. Pengaturan disimpan per acara (localStorage `sipak:sertifikat-tampilan:<eventId>`) dan dipakai bersama oleh pratinjau kartu, galeri template, overlay cetak, dan PDF vektor.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "apakah tempat dan tanggal pelaksana sudah bisa custom juga" dan "sambil sekalian tanggal pelaksanaan acara juga bisa custom".
- **Recommendation**: Recommended — mengubah teks/berkas sertifikat yang dicetak dan diunduh; tidak menambah data server.
- **Status**: **Pending** — QA visual parsial sudah dilakukan 2026-12-10 (lihat Evidence); E2E browser formal perlu dijalankan ulang via `/e2e-tester`.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara, minimal 1 sertifikat terbit untuk uji cetak/PDF.
- Template aktif awal: Zamrud Emas; penanda tangan awal: 2 orang (Mudir, Ketua Pelaksana).
- Tanggal terbit sertifikat contoh: 9 Des 2026 (fallback tanggal kosong).

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Catatan produk: pengaturan tempat/tanggal disimpan **per perangkat** (localStorage), bukan di server.
- Kunci `sipak:sertifikat-tampilan:<eventId>` dihapus sebelum uji agar mulai dari bawaan; jangan mengubah data acara/sertifikat selama uji.

## Scenarios

1. **Bagian Tempat & tanggal tampil**
   - Tab Sertifikat → "Pengaturan sertifikat".
   - Harapan: bagian "Tempat & tanggal pelaksanaan" tampil sebelum bagian penanda tangan; input Tempat (placeholder "At-Tauhid", maks 40 karakter) dan input Tanggal (tipe date) tersedia; deskripsi menjelaskan fallback tempat dan tanggal.

2. **Tempat kustom**
   - Isi Tempat "Pangkalpinang" → Simpan.
   - Harapan: baris tanda tangan pada kartu, galeri, overlay cetak, dan PDF berubah menjadi "Pangkalpinang, 9 Des 2026" (tanggal tetap terbit); spasi berlebih dipangkas; localStorage berisi `"tempat":"Pangkalpinang"`.

3. **Tanggal pelaksanaan kustom**
   - Kosongkan Tempat, isi Tanggal `2026-12-13` → Simpan.
   - Harapan: baris menjadi "At-Tauhid, 13 Des 2026"; tanggal tidak mengubah tanggal terbit di bagian atas sertifikat maupun nomor sertifikat; tombol "Kosongkan" menghapus tanggal dan mengembalikan fallback.

4. **Tempat + tanggal sekaligus**
   - Isi Tempat "Pangkalpinang" dan Tanggal `2026-12-13` → Simpan.
   - Harapan: baris "Pangkalpinang, 13 Des 2026" tampil konsisten di kartu, galeri (semua lembar), overlay cetak, dan PDF; posisi baris tetap di atas kolom (bukan menimpa jabatan/garis tanda tangan).

5. **Fallback bawaan**
   - Kosongkan kedua isian → Simpan.
   - Harapan: baris kembali "At-Tauhid, 9 Des 2026"; localStorage berisi `"tempat":""` dan `"tanggal":""`; tampilan identik dengan sebelum fitur ada.

6. **Konsistensi galeri**
   - Buka "Pilih template" dengan tempat/tanggal kustom aktif.
   - Harapan: pratinjau besar dan semua thumbnail memakai tempat/tanggal yang sama; berpindah template tidak menghapus pengaturan tempat/tanggal.

7. **Cetak & PDF vektor**
   - "Cetak sertifikat ini" → periksa pratinjau → "Unduh PDF".
   - Harapan: overlay cetak menampilkan baris kustom; PDF A4 landscape memuat teks yang sama sebagai teks vektor (bukan gambar); geometri blok tanda tangan 1 dan 2 penanda tangan tetap sesuai template.

8. **Bertahan setelah muat ulang**
   - Set tempat/tanggal kustom → muat ulang halaman → buka tab Sertifikat.
   - Harapan: nilai tampil kembali; pengaturan bingkai/ornamen, warna header, penanda tangan, dan redaksi tidak berubah.

9. **Input tanggal tidak sah**
   - Coba isi tanggal di luar format/rentang (mis. mengetik manual `2026-02-30` bila browser mengizinkan).
   - Harapan: nilai tidak sah tidak disimpan (localStorage `"tanggal":""`) dan baris memakai fallback tanggal terbit; tidak ada galat konsol.

10. **Regresi alur sertifikat**
    - Dari kondisi kustom, ubah jumlah penanda tangan (1 ↔ 2), ubah redaksi, ubah warna header, sembunyikan bingkai/ornamen, lalu cetak/PDF.
    - Harapan: seluruh pengaturan lain tetap berjalan; baris tempat/tanggal tetap di posisi yang benar untuk 1 maupun 2 kolom tanda tangan; tidak ada pergeseran nama/jabatan.

## Evidence

QA visual parsial **2026-12-10** (WIB) di dev lokal `http://localhost:5199/kegiatan-panitia/workshop-kepengasuhan-2026`, sesi Super Admin, template Zamrud Emas, 2 penanda tangan. Artefak di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.

1. **Bagian Tempat & tanggal tampil** — Passed (QA parsial)
   - Bagian tampil sebelum penanda tangan; `#ttd-tempat` (placeholder At-Tauhid) dan `#ttd-tanggal` (date) tersedia. Bukti: `e2e-tempat-01-dialog.png`, `e2e-tempat-02-bagian.png`.

2. **Skenario 2–4 (tempat + tanggal kustom)** — Passed (QA parsial)
   - Diisi "Pangkalpinang" + `2026-12-13`; kartu, galeri, dan overlay cetak menampilkan "Pangkalpinang, 13 Des 2026". Bukti: `e2e-tempat-03-kartu.png`, `e2e-tempat-04-cetak.png`.

3. **Cetak & PDF vektor** — Passed (QA parsial)
   - PDF 56.759 byte memuat operator teks `(Pangkalpinang, 13 Des 2026) Tj` di atas "Mudir"/"Ketua Pelaksana"; render PDF sesuai. Bukti: `e2e-tempat-05-pdf.png`, `unduhan-sertifikat/Sertifikat_workshop-kepengasuhan-2026_1796858113398.pdf`.

4. **Bertahan setelah muat ulang & fallback** — Passed (QA parsial)
   - Setelah muat ulang nilai tersimpan dan baris tetap kustom; kunci tampilan dihapus → setelah muat ulang baris kembali "At-Tauhid, 9 Des 2026", penanda tangan 2 orang utuh.

5. **Skenario 5–6 dan 9–10** — Belum dijalankan E2E formal; perlu `/e2e-tester`.
