# Implementasi Soft Delete untuk Data Pelanggaran

## Overview
Implementasi soft delete telah ditambahkan ke sistem pelanggaran SiPAKSa untuk memungkinkan penghapusan data yang aman dengan kemampuan untuk mengembalikan data yang telah dihapus.

## Fitur yang Ditambahkan

### 1. Field Soft Delete
Setiap dokumen pelanggaran sekarang memiliki field tambahan:
- `isDeleted`: boolean - menandakan apakah data telah dihapus
- `deletedAt`: Date - timestamp kapan data dihapus
- `deletedBy`: string - user yang menghapus data

### 2. Fungsi Soft Delete
- **handleDelete**: Menghapus data secara soft (tidak menghapus dari database)
- **handleBulkDelete**: Menghapus multiple data secara soft
- **handleRestore**: Mengembalikan data yang telah dihapus
- **handleBulkRestore**: Mengembalikan multiple data yang telah dihapus

### 3. UI Components
- **Toggle "Tampilkan Data Terhapus"**: Checkbox untuk menampilkan/menyembunyikan data yang dihapus
- **Tombol Restore**: Tombol untuk mengembalikan data yang dihapus
- **Visual Indicator**: Data yang dihapus ditampilkan dengan background merah dan opacity rendah

### 4. Filter Data
- Data yang dihapus secara default tidak ditampilkan
- Admin dapat mengaktifkan toggle untuk melihat data yang dihapus
- Semua komponen yang menampilkan data pelanggaran telah diperbarui untuk mendukung soft delete

## Komponen yang Diperbarui

### 1. DailyReportTab (`src/components/reports/DailyReportTab.tsx`)
- Menambahkan state `showDeleted`
- Memodifikasi `fetchLaporan` untuk filter data yang dihapus
- Menambahkan fungsi `handleRestore` dan `handleBulkRestore`
- Menambahkan UI untuk toggle dan tombol restore

### 2. DailyViolationTable (`src/components/DailyViolationTable.tsx`)
- Menambahkan prop `onRestore`
- Menampilkan tombol restore untuk data yang dihapus
- Menambahkan visual indicator untuk data yang dihapus

### 3. PelanggaranPage (`src/pages/PelanggaranPage.tsx`)
- Memperbarui interface Violation dengan field soft delete

### 4. StudentProfilePage (`src/pages/StudentProfilePage.tsx`)
- Memodifikasi fungsi delete untuk soft delete
- Memperbarui `fetchViolations` untuk filter data yang dihapus

### 5. RecentViolations (`src/components/RecentViolations.tsx`)
- Memperbarui fetch untuk hanya menampilkan data yang tidak dihapus

### 6. StudentViolationHistory (`src/components/student-profile/StudentViolationHistory.tsx`)
- Memperbarui interface dengan field soft delete

## Cara Penggunaan

### Untuk Admin:
1. **Menghapus Data**: Klik tombol trash icon pada baris data
2. **Menampilkan Data Terhapus**: Aktifkan checkbox "Tampilkan Data Terhapus"
3. **Mengembalikan Data**: Klik tombol restore (icon refresh) pada data yang dihapus
4. **Bulk Operations**: Pilih multiple data dan gunakan tombol bulk delete/restore

### Untuk User Biasa:
- Tidak dapat menghapus atau mengembalikan data
- Hanya dapat melihat data yang aktif (tidak dihapus)

## Keuntungan Soft Delete

1. **Data Safety**: Data tidak benar-benar hilang dari database
2. **Audit Trail**: Dapat melacak kapan dan siapa yang menghapus data
3. **Recovery**: Data dapat dikembalikan jika diperlukan
4. **Compliance**: Memenuhi persyaratan retensi data
5. **User Experience**: Mengurangi kesalahan penghapusan permanen

## Database Impact

- Data yang dihapus tetap ada di database dengan flag `isDeleted: true`
- Query performance tetap optimal karena menggunakan filter sederhana
- Storage usage meningkat sedikit karena data tidak dihapus

## Security Considerations

- Hanya admin yang dapat menghapus dan mengembalikan data
- Semua operasi delete/restore dicatat dengan timestamp dan user info
- Backup system tetap berfungsi untuk data yang dihapus

## Migration Notes

- Data yang sudah ada di database tidak terpengaruh
- Field soft delete akan otomatis `undefined` untuk data lama
- Tidak ada migration script yang diperlukan

## Future Enhancements

1. **Permanent Delete**: Menambahkan opsi untuk menghapus data secara permanen setelah periode tertentu
2. **Auto Cleanup**: Menghapus data yang sudah di-soft delete setelah periode tertentu
3. **Export Deleted Data**: Kemampuan untuk mengekspor data yang dihapus
4. **Advanced Filtering**: Filter berdasarkan tanggal penghapusan atau user yang menghapus
