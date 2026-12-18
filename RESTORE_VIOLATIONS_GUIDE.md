# Panduan Pemulihan Data Pelanggaran dari Notifikasi

## Overview
Panduan ini menjelaskan cara memulihkan data pelanggaran yang hilang dengan menggunakan data notifikasi yang masih tersimpan di Firebase.

## Prerequisites
1. Node.js terinstall
2. Firebase Admin SDK atau konfigurasi Firebase
3. Akses ke database Firebase

## Script yang Tersedia

### 1. `restore-violations-complete.js` (RECOMMENDED)
Script utama yang melakukan pemulihan lengkap dengan fitur:
- Analisis data notifikasi
- Mapping data siswa
- Pencegahan duplikasi
- Update poin siswa otomatis
- Verifikasi hasil

### 2. `restore-violations-from-notifications.js`
Script dasar untuk pemulihan data dengan fitur minimal

### 3. `fix-restored-violations.js`
Script untuk memperbaiki data yang sudah dipulihkan (menambahkan kelas/tingkat)

## Cara Penggunaan

### Step 1: Konfigurasi Firebase
Edit file script dan tambahkan konfigurasi Firebase Anda:

```javascript
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
};
```

### Step 2: Jalankan Script

#### Untuk melihat statistik data:
```bash
node restore-violations-complete.js --stats
```

#### Untuk melakukan pemulihan lengkap:
```bash
node restore-violations-complete.js
```

#### Untuk memperbaiki data yang sudah dipulihkan:
```bash
node fix-restored-violations.js
```

#### Untuk melihat data yang dipulihkan:
```bash
node fix-restored-violations.js --show
```

## Proses Pemulihan

### 1. Analisis Data Notifikasi
Script akan menganalisis semua notifikasi dengan `type: 'violation'` dan mengkategorikan berdasarkan pattern pesan.

### 2. Mapping Data Siswa
Mengambil semua data siswa untuk mendapatkan informasi kelas dan tingkat.

### 3. Pencegahan Duplikasi
Script akan memeriksa data yang sudah ada untuk mencegah duplikasi berdasarkan kombinasi:
- Nama santri
- Tanggal
- Jenis pelanggaran

### 4. Parsing Pesan Notifikasi
Script mendukung multiple pattern untuk parsing pesan:

#### Pattern 1: "Pelanggaran baru: Ahmad - Terlambat (+5 poin)"
#### Pattern 2: "Pelanggaran: Ahmad terlambat absen Pagi (+1 poin)."
#### Pattern 3: "Ahmad terlambat absen Pagi (+1 poin)."

### 5. Pembuatan Data Pelanggaran
Data yang dipulihkan akan memiliki field tambahan:
- `restoredFromNotification: true`
- `restoredAt: Timestamp`
- `originalNotificationId: string`
- `studentId: string` (jika ditemukan)

### 6. Update Poin Siswa
Script akan otomatis memperbarui poin siswa berdasarkan data yang dipulihkan.

## Output Script

### Contoh Output Statistik:
```
📊 STATISTIK DATA PELANGGARAN

========================================
📋 Notifikasi Pelanggaran: 150
📋 Total Data Pelanggaran: 200
📋 Data yang Dipulihkan: 50
📋 Data Original: 150
👥 Total Siswa: 300

📝 Contoh Notifikasi:
   1. Pelanggaran baru: Ahmad - Terlambat (+5 poin)
   2. Pelanggaran: Budi terlambat absen Pagi (+1 poin).
   3. Candra terlambat absen Kembali Asrama (+5 poin).
```

### Contoh Output Pemulihan:
```
🔄 MEMULAI PROSES PEMULIHAN DATA PELANGGARAN LENGKAP
============================================================

📊 STEP 1: Analisis Data Notifikasi
----------------------------------------
📋 Total notifikasi pelanggaran: 150
📝 Pattern notifikasi:
   - new: 100 notifikasi
   - late: 45 notifikasi
   - other: 5 notifikasi

👥 STEP 2: Mapping Data Siswa
----------------------------------------
📊 Total data siswa: 300

📋 STEP 3: Analisis Data Pelanggaran Existing
----------------------------------------
📊 Total data pelanggaran existing: 200

🔄 STEP 4: Proses Pemulihan Data
----------------------------------------
✅ Dipulihkan: Ahmad - Terlambat (+5 poin) [ID: abc123]
✅ Dipulihkan: Budi - Terlambat Pagi (+1 poin) [ID: def456]
⏭️  Data sudah ada: Candra - Terlambat Kembali Asrama

📊 STEP 5: Update Poin Siswa
----------------------------------------
   ✅ Ahmad: 10 → 15 poin
   ✅ Budi: 5 → 6 poin
📊 Berhasil memperbarui poin 2 siswa

📋 STEP 6: Ringkasan Akhir
----------------------------------------
✅ Berhasil dipulihkan: 2 data
⏭️  Dilewati: 1 data
❌ Error: 0 data
📋 Total notifikasi diproses: 150
📊 Total data pelanggaran sekarang: 202

🔍 Verifikasi Final:
📊 Total data pelanggaran: 202
📊 Data yang dipulihkan: 2
📊 Data original: 200

🎉 PROSES PEMULIHAN SELESAI!
============================================================
```

## Troubleshooting

### Error: "Tidak ada notifikasi pelanggaran yang ditemukan"
- Pastikan collection `notifications` ada di Firebase
- Pastikan ada notifikasi dengan `type: 'violation'`

### Error: "Tidak dapat parse pesan"
- Script tidak dapat mengenali pattern pesan
- Periksa format pesan notifikasi di Firebase
- Tambahkan pattern baru jika diperlukan

### Data tidak lengkap (kelas/tingkat kosong)
- Jalankan `fix-restored-violations.js` untuk memperbaiki data
- Pastikan data siswa lengkap di collection `students`

### Error Firebase
- Periksa konfigurasi Firebase
- Pastikan memiliki permission yang cukup
- Periksa koneksi internet

## Keamanan

### Backup
- Script tidak menghapus data notifikasi original
- Data yang dipulihkan ditandai dengan `restoredFromNotification: true`
- Selalu backup database sebelum menjalankan script

### Validation
- Script memvalidasi data sebelum menyimpan
- Mencegah duplikasi data
- Membatasi poin siswa antara 0-100

## Monitoring

### Setelah Pemulihan
1. Periksa data di aplikasi web
2. Verifikasi poin siswa
3. Periksa laporan pelanggaran
4. Test fitur soft delete

### Logs
- Script menghasilkan log detail
- Simpan log untuk audit trail
- Monitor error dan warning

## Maintenance

### Regular Check
- Jalankan `--stats` secara berkala
- Monitor pertumbuhan data
- Periksa konsistensi data

### Cleanup
- Data notifikasi tetap tersimpan
- Data yang dipulihkan dapat dihapus jika diperlukan
- Gunakan soft delete untuk menghapus data

## Support

Jika mengalami masalah:
1. Periksa log error
2. Verifikasi konfigurasi Firebase
3. Periksa permission database
4. Hubungi administrator sistem
