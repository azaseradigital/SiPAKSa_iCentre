# Perbaikan Bug Santri Lanjutan

- Status: Pending
- Sumber harapan: temuan audit "cek apakah masih ada bug lain di santri" (2026-12-17)
- Rekomendasi E2E: Recommended
- Lingkup: 4 perbaikan — (1) HalaqahSayaPage mempertahankan guru pilihan manual Admin saat data santri refresh, (2) ubah status / hapus santri di Data Santri melaporkan kegagalan sungguhan (`res.ok`, `bulk-patch`), (3) AddNisDialog mengosongkan isian saat dibuka kembali / ganti santri, (4) BulkQrGenerator tidak menghapus centang manual saat data santri refresh.

## Prasyarat

- Dev lokal `http://localhost:5173` dengan akun Admin (bisa memilih guru di Halaqah Saya dan membuka Data Santri / Bulk QR).
- Data uji: minimal 2 guru halaqah dengan santri aktif; 2 santri tanpa NIS/NISN untuk dialog Tambah NIS.
- Jaringan: untuk skenario (2) cukup uji jalur sukses; kegagalan dapat disimulasikan dengan memutus sesi atau memblokir request `bulk-patch`.

## Skenario

1. **Halaqah Saya — pilihan guru manual bertahan**
   - Buka Halaqah Saya sebagai Admin, pilih guru halaqah lain dari dropdown.
   - Picu refresh data santri (pindah tab lalu kembali / aksi lain yang memperbarui cache santri).
   - Harapan: nama guru terpilih tetap, daftar santri mengikuti guru tersebut.

2. **Data Santri — ubah status massal**
   - Pilih 2+ santri, ubah status ke Non-Aktif lalu Aktif kembali.
   - Harapan: toast menyebut jumlah yang benar; status di tabel/DB berubah untuk semua; bila request gagal, muncul toast gagal (bukan sukses).

3. **Tambah NIS/NISN — isian tidak terbawa**
   - Buka dialog Tambah NIS untuk santri A, ketik angka, lalu Batal.
   - Buka dialog untuk santri B.
   - Harapan: kolom isian kosong.

4. **Bulk QR — centang manual bertahan**
   - Di Bulk QR Generator, kosongkan centang satu santri.
   - Picu refresh data santri (atau ganti filter lain lalu kembali).
   - Harapan: pada refresh data tanpa ganti filter, centang manual tetap; saat filter diganti, pilihan kembali ke semua hasil filter.

## Evidence

_(belum dijalankan)_
