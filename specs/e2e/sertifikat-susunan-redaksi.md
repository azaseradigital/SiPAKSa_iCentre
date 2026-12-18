# E2E — Susunan redaksi sertifikat empat baris dan tanda tangan lebih besar

> **Digantikan (2026-12-12)**: susunan empat baris pendek diganti redaksi formal dua paragraf. Gunakan `specs/e2e/sertifikat-redaksi-panjang.md`.

- **Fitur**: Badan sertifikat kegiatan memakai susunan redaksi tetap: **Diberikan kepada** → nama penerima → **Atas partisipasinya sebagai** → jenis sertifikat berdiri sendiri (mis. PESERTA, tebal 12 pt) → **dalam kegiatan** → nama acara. Ketiga template (Zamrud Emas, Navy Klasik, Maroon Ornamen) memakai lapisan teks terpisah untuk setiap baris sehingga ukuran font kustom, pratinjau, cetak, dan PDF vektor tetap sinkron. Redaksi lama di localStorage (`Atas keikutsertaan dan kontribusi aktif dalam kegiatan` / `sebagai`) dimigrasikan otomatis ke susunan baru, sedangkan redaksi kustom user dipertahankan. Teks tanggal, jabatan penanda tangan, dan nama penanda tangan diperbesar menjadi 9,5 / 9,5 / 11 pt pada DOM dan PDF.
- **Sumber kebutuhan**: permintaan user 2026-12-12 — gambar tumpukan teks sertifikat dengan instruksi "susunan redaksi buat seperti ini", dilanjutkan "terlalu kecil, ukuran fontnya" untuk blok tanda tangan.
- **Recommendation**: Recommended — mengubah tampilan berkas sertifikat yang dicetak/diunduh; tidak menambah data server.
- **Status**: **Superseded** — digantikan `specs/e2e/sertifikat-redaksi-panjang.md`.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` dengan sesi login panitia/Super Admin.
- Tab **Sertifikat** acara; minimal 1 sertifikat terbit untuk uji cetak/PDF.

## Prerequisites

- Unduhan browser diizinkan; pembaca PDF untuk memeriksa hasil.
- Catatan produk: redaksi dan ukuran font disimpan **per perangkat** (localStorage), bukan di server.
- Untuk uji migrasi, siapkan localStorage lama secara manual sebelum membuka tab.

## Scenarios

1. **Urutan redaksi tampil benar**
   - Buka tab Sertifikat acara.
   - Harapan: pratinjau menampilkan berurutan: SERTIFIKAT → PENGHARGAAN → "Diberikan kepada" → nama penerima → "Atas partisipasinya sebagai" → "PESERTA" (huruf kapital, tebal) → "dalam kegiatan" → nama acara; tidak ada teks yang bertumpuk atau keluar bingkai.

2. **Ketiga template konsisten**
   - Buka "Pilih template" dan klik tiap template (Zamrud Emas, Navy Klasik, Maroon Ornamen).
   - Harapan: pratinjau besar dan thumbnail menampilkan susunan empat baris yang sama; jenis sertifikat tetap tebal dan berwarna sesuai template; tidak ada baris yang terpotong.

3. **Jenis sertifikat mengikuti data panitia/peserta**
   - Pratinjau sertifikat untuk penerima berjenis Peserta, Panitia, dan Narasumber (bila tersedia; jika tidak, ganti jenis lewat data uji) .
   - Harapan: baris jenis menampilkan PESERTA / PANITIA / NARASUMBER dalam huruf kapital, dengan ukuran dan warna yang sama.

4. **Redaksi kustom pengaturan tetap berlaku**
   - Buka "Pengaturan sertifikat" → ubah kata pengantar acara (mis. "pada kegiatan") dan keterangan (mis. "Sebagai bentuk apresiasi kepada") → Simpan.
   - Harapan: pratinjau memakai teks kustom pada baris yang benar; urutan dan ukuran font tidak berubah.

5. **Keterangan panjang tetap dua baris**
   - Isi keterangan sampai 160 karakter → Simpan.
   - Harapan: teks dibungkus maksimal dua baris dan tidak menabrak baris jenis/acara; pada ukuran font maksimum (Keterangan 12 pt) seluruh blok tetap di atas zona tanda tangan.

6. **Migrasi redaksi lama**
   - Set localStorage `sipak:sertifikat-redaksi:<eventId>` ke nilai lama `{"pembuka":"Diberikan kepada","keterangan":"Atas keikutsertaan dan kontribusi aktif dalam kegiatan","jenis":"sebagai"}` lalu muat ulang; ulangi dengan keterangan `"Telah mengikuti kegiatan workshop"`.
   - Harapan: pratinjau menampilkan redaksi baru ("Atas partisipasinya sebagai" dan "dalam kegiatan"), bukan kalimat lama.

7. **Redaksi kustom tidak tertimpa migrasi**
   - Set localStorage ke redaksi kustom yang berbeda dari nilai lama, mis. keterangan "Sebagai apresiasi" dan jenis "pada acara".
   - Harapan: redaksi kustom tampil apa adanya setelah muat ulang.

8. **Ukuran font kustom tetap bekerja**
   - Di "Pengaturan sertifikat" ubah Keterangan ke 12, Nama acara ke 15, Jenis ke 12 → Simpan.
   - Harapan: keempat baris redaksi ikut membesar; "dalam kegiatan" mengikuti ukuran keterangan; blok acara/pemisah/tanda tangan bergeser turun tanpa tabrakan; kunci localStorage `sipak:sertifikat-font:*` berisi nilai tersebut.

9. **Tanda tangan lebih besar**
   - Periksa pratinjau kartu dan galeri.
   - Harapan: tanggal dan jabatan (Mudir/Ketua Pelaksana) tampil 9,5 pt, nama penanda tangan 11 pt; teks tidak bertabrakan dengan garis nama atau bingkai.

10. **Cetak dan PDF**
    - "Cetak sertifikat ini" → "Unduh PDF".
    - Harapan: PDF A4 landscape memakai susunan empat baris dan ukuran tanda tangan yang sama dengan pratinjau; teks tetap vektor, tidak terpotong.

11. **Regresi alur sertifikat**
    - Ubah jumlah penanda tangan, tempat/tanggal, warna, dan tampilan → pratinjau/cetak/PDF.
    - Harapan: alur lama tetap berjalan; susunan redaksi baru tidak mengubah posisi relatif blok tanda tangan kecuali pergeseran vertikal yang disengaja.

## Evidence

Belum ada — dijalankan melalui `/e2e-tester specs/e2e/sertifikat-susunan-redaksi.md`.
