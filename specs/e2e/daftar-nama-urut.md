# E2E — Urut nama A–Z di daftar Peserta, Absensi, dan Panitia

- **Fitur**:
  - Tab **Peserta**: daftar terurut abjad A–Z secara bawaan; kolom **No. Peserta** (kode yang sama dengan teks "No. Peserta" pada tanda pengenal) dan kolom **Ruangan** (nama ruang dari penempatan tersimpan; `—` bila belum ditempatkan). Klik judul **Nama** membalik urutan Z–A, klik lagi kembali A–Z.
  - Tab **Absensi**: urutan A–Z dan kolom **No. Peserta** serta **Ruangan** yang sama.
  - Tab **Anggota** (daftar panitia + peserta): **hanya** urutan nama A–Z; tidak ada kolom nomor atau ruangan tambahan.
  - Peserta atau panitia yang baru ditambahkan langsung tampil pada posisi abjadnya setelah data dimuat ulang, tanpa perlu mengklik sortir.
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "daftar nama buat sortir per abjad A-Z, no peserta, Ruangan", dilanjutkan "peserta, absensi, panitia" dan "Panitia hanya nama saja A-Z", serta "buat auto sorting jika peserta/panitia baru masuk".
- **Recommendation**: **Recommended** — perubahan tampilan daftar yang dipakai panitia; bukan alur autentikasi/pembayaran, tetapi perilaku hanya terbukti di browser.
- **Status**: **Pending**

## Environment

- Dev lokal `npm run dev` (`http://localhost:5199`) atau production Pages setelah deploy.
- Detail acara: `/kegiatan-panitia/<id-acara>` → tab **Peserta**, **Anggota**, dan **Absensi**.

### Prerequisites

- Login staf dengan akses lihat pada acara.
- Acara dengan minimal 5 peserta berurutan nama acak (tidak A–Z) dan minimal 2 ruang pada tab **Ruang**, sebagian peserta sudah ditempatkan dan sebagian belum.
- Minimal 1 peserta tertaut pendaftaran (punya kode `WKP-Dxxx`) dan 1 peserta manual tanpa pendaftaran.
- Minimal 1 panitia di tab Anggota (boleh dari "Jadikan panitia dari peserta").
- Tanda pengenal (Tanda Pengenal) dapat dibuka untuk mencocokkan No. Peserta.

## Scenarios

1. **Peserta: nama terurut A–Z secara bawaan**
   - Buka tab Peserta tanpa mengubah apa pun.
   - Harapan: baris berurutan abjad A–Z (abai huruf besar/kecil); ikon panah A–Z tampil di judul kolom Nama.

2. **Peserta: balik urutan Z–A**
   - Klik judul **Nama** sekali, lalu sekali lagi.
   - Harapan: klik pertama membalik urutan menjadi Z–A dan ikon berubah; klik kedua kembali A–Z. Isi tabel dan filter jenis kelamin tidak berubah.

3. **Peserta: No. Peserta dan Ruangan**
   - Bandingkan kolom **No. Peserta** satu baris dengan teks "No. Peserta" pada kartunya di dialog Tanda Pengenal; amati kolom **Ruangan**.
   - Harapan: No. Peserta identik dengan kartu (`WKP-D001`; peserta manual `ID XXXXXXXX`). Ruangan menampilkan nama ruang dari tab Ruang atau `—` bila belum ditempatkan.

4. **Absensi: urutan dan kolom yang sama**
   - Buka tab Absensi.
   - Harapan: nama terurut A–Z; kolom **No. Peserta** dan **Ruangan** tampil dengan nilai yang sama seperti tab Peserta; chip **Tercatat/Belum** dan tombol **Tandai N hadir** tidak berubah oleh urutan.

5. **Anggota/panitia: hanya nama A–Z**
   - Buka tab Anggota, lalu klik judul **Nama**.
   - Harapan: daftar panitia + peserta terurut A–Z/Z–A; **tidak ada** kolom No. Peserta, ID Panitia, atau Ruangan; filter Semua/Panitia/Peserta tetap bekerja seperti sebelumnya.

6. **Peserta baru otomatis di posisi abjad**
   - Tambah peserta baru dengan nama yang jatuh di tengah alfabet (mis. "Ana Rahma"), simpan.
   - Harapan: setelah data dimuat ulang, baris baru langsung berada di posisi abjadnya tanpa mengklik sortir; `urutan` tidak memaksa baris baru ke bawah.

7. **Panitia baru otomatis di posisi abjad**
   - Dari tab Peserta, pilih satu peserta → **Atur status panitia** → **Jadikan panitia dari peserta ini** → **Buat & tautkan**.
   - Harapan: di tab Anggota, panitia baru langsung berada pada posisi abjadnya tanpa mengklik sortir.

8. **Absensi tetap berjalan pada urutan baru**
   - Pindai QR satu peserta (atau isi kode manual), lalu ubah status peserta lain lewat Select.
   - Harapan: jam sesi dan status tercatat pada baris yang benar; urutan A–Z tidak berubah setelah data dimuat ulang; tidak ada error konsol.

9. **Tanpa hak ubah**
   - Masuk sebagai akun tanpa `canEdit`.
   - Harapan: kolom baru tetap tampil di Peserta dan Absensi; kontrol ubah data tetap tersembunyi seperti sebelumnya.

## Evidence

_(kosong — diisi saat skenario dijalankan)_
