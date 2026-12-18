# Panduan Restore Data SiPAKSa

## 🚨 Data Terhapus? Jangan Panik!

Jika data Anda terhapus di Firebase Firestore, ada beberapa cara untuk mengembalikannya. Berikut adalah panduan lengkap:

## 📋 Opsi Restore Data

### 1. **Menggunakan Sistem Backup & Restore (Direkomendasikan)**

Jika Anda sudah memiliki backup data:

1. **Buka aplikasi SiPAKSa** di browser
2. **Login sebagai Admin**
3. **Klik menu dropdown** (ikon user di pojok kanan atas)
4. **Pilih "Backup & Restore"**
5. **Pilih backup** yang ingin di-restore
6. **Klik tombol "Restore"**
7. **Konfirmasi restore** di dialog yang muncul

### 2. **Menggunakan Console Browser (Untuk Data Spesifik)**

Jika Anda tahu data apa yang terhapus:

1. **Buka aplikasi SiPAKSa** di browser
2. **Buka Developer Console** (F12 → Console)
3. **Copy dan paste script** dari file `restore-deleted-data.js`
4. **Tambahkan data yang terhapus** menggunakan fungsi `addDeletedData()`
5. **Jalankan restore** dengan fungsi `restoreDeletedData()`

## 🔧 Cara Menggunakan Script Console

### Langkah 1: Buka Console Browser
```
F12 → Console tab
```

### Langkah 2: Paste Script
Copy seluruh isi file `restore-deleted-data.js` dan paste ke console.

### Langkah 3: Tambahkan Data yang Terhapus

#### Untuk Data Absensi:
```javascript
addDeletedData('absensi', {
  namaSantri: 'Ahmad Fatih Rizqie Oetama',
  kelas: 'MTA I',
  tingkat: 'MTA',
  status: 'Hadir',
  tanggal: new Date('2025-07-31T14:42:07.000Z'),
  aktivitas: 'Pagi'
});
```

#### Untuk Data Pelanggaran:
```javascript
addDeletedData('pelanggaran', {
  namaSantri: 'Nama Santri',
  kelas: 'Kelas',
  tingkat: 'Tingkat',
  jenisPelanggaran: 'Jenis Pelanggaran',
  keterangan: 'Keterangan',
  pointsAdded: 5,
  tanggal: new Date('2025-07-31T14:42:07.000Z'),
  pencatatNama: 'Nama Pencatat'
});
```

#### Untuk Data Siswa:
```javascript
addDeletedData('students', {
  nama: 'Nama Siswa',
  nis: 'NIS',
  kelas: 'Kelas',
  tingkat: 'Tingkat',
  guruHalaqah: 'Nama Guru Halaqah',
  dormitory: 'Asrama/Non Asrama',
  points: 0
});
```

### Langkah 4: Restore Data
```javascript
restoreDeletedData();
```

## 📊 Fungsi yang Tersedia

### `addDeletedData(type, data)`
- **type**: 'absensi', 'pelanggaran', atau 'students'
- **data**: Object atau array of objects

### `showAvailableData()`
Menampilkan semua data yang akan di-restore

### `restoreDeletedData()`
Menjalankan proses restore data

### `clearRestoreData()`
Menghapus semua data yang akan di-restore

## ⚠️ Peringatan Penting

1. **Backup Terlebih Dahulu**: Selalu buat backup sebelum melakukan restore
2. **Data Duplikat**: Restore dapat membuat data duplikat jika data sudah ada
3. **Timestamp**: Data yang di-restore akan memiliki timestamp restore
4. **Validasi**: Pastikan data yang akan di-restore sudah benar

## 🔍 Troubleshooting

### Error "Firebase tidak ditemukan"
- Pastikan Anda berada di halaman aplikasi SiPAKSa
- Pastikan aplikasi sudah ter-load sempurna

### Error "Permission denied"
- Pastikan Anda login sebagai admin
- Periksa Firebase security rules

### Data tidak muncul setelah restore
- Refresh halaman aplikasi
- Periksa console untuk error messages
- Pastikan data sudah benar formatnya

## 📞 Bantuan

Jika mengalami masalah:

1. **Periksa Console Browser** untuk error messages
2. **Screenshot error** jika ada
3. **Catat langkah-langkah** yang sudah dilakukan
4. **Hubungi admin sistem** dengan informasi lengkap

## 🛡️ Pencegahan Kehilangan Data

1. **Backup Rutin**: Buat backup secara berkala
2. **Validasi Input**: Pastikan data yang dimasukkan sudah benar
3. **Konfirmasi Hapus**: Selalu konfirmasi sebelum menghapus data
4. **Monitoring**: Pantau aktivitas database secara rutin

---

**Catatan**: Panduan ini dibuat untuk membantu restore data yang terhapus. Selalu berhati-hati dalam melakukan restore dan pastikan Anda memiliki backup yang valid.
