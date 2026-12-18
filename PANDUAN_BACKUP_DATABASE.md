# 💾 Panduan Backup Database Firebase

## 📋 Overview
Panduan ini menjelaskan berbagai cara untuk melakukan backup database Firebase Firestore untuk aplikasi SiPAKSa.

## ⚠️ Peringatan Penting
- **Backup Rutin**: Lakukan backup secara berkala (minimal seminggu sekali)
- **Multiple Backup**: Simpan backup di beberapa lokasi berbeda
- **Test Restore**: Pastikan backup bisa di-restore dengan benar
- **Login Admin**: Pastikan Anda login sebagai admin untuk backup lengkap

## 🔄 **Cara 1: Firebase Console (Paling Mudah)**

### **Langkah-langkah:**
1. **Buka Firebase Console**
   - Kunjungi [console.firebase.google.com](https://console.firebase.google.com)
   - Login dengan akun Google
   - Pilih project `app-pelanggaranicete`

2. **Akses Firestore Database**
   - Klik **Firestore Database** di sidebar kiri
   - Pastikan Anda berada di tab **Data**

3. **Export Data**
   - Klik **⚙️ (Settings)** di pojok kanan atas
   - Pilih **Export/Import**
   - Klik tombol **Export**
   - Pilih format **JSON**
   - Klik **Export**

4. **Download File**
   - File ZIP akan di-download otomatis
   - Nama file: `firestore_export_[timestamp].zip`
   - Extract ZIP untuk mendapatkan file JSON

### **Keuntungan:**
- ✅ Mudah dan cepat
- ✅ Backup semua collection sekaligus
- ✅ Format standar Firebase
- ✅ Tidak perlu coding

### **Kekurangan:**
- ❌ Hanya bisa diakses admin Firebase
- ❌ Tidak bisa otomatis
- ❌ Tidak ada kontrol detail

---

## 🔄 **Cara 2: Script Browser Console (Lengkap & Fleksibel)**

### **Langkah-langkah:**

#### **Step 1: Login ke Aplikasi**
1. Buka aplikasi SiPAKSa di browser
2. Login sebagai admin
3. Pastikan Anda memiliki akses penuh

#### **Step 2: Buka Developer Tools**
1. Tekan **F12** atau klik kanan → **Inspect**
2. Pilih tab **Console**
3. Pastikan console bersih

#### **Step 3: Copy Script**
1. Buka file `backup-database-browser.js`
2. Copy seluruh isi file
3. Paste ke browser console
4. Tekan **Enter**

#### **Step 4: Jalankan Backup**

**A. Backup Semua Database:**
```javascript
backupDatabase()
```

**B. Backup Collection Tertentu:**
```javascript
// Backup data siswa saja
backupCollection("students")

// Backup data pelanggaran saja
backupCollection("pelanggaran")

// Backup notifikasi saja
backupCollection("notifications")
```

**C. Lihat Statistik Database:**
```javascript
showDatabaseStats()
```

### **Output yang Diharapkan:**
```
💾 MEMULAI PROSES BACKUP DATABASE FIREBASE

📊 STEP 1: Analisis Struktur Database
----------------------------------------
📋 Backup collection: users
   ✅ 5 dokumen
📋 Backup collection: students
   ✅ 300 dokumen
📋 Backup collection: pelanggaran
   ✅ 200 dokumen
📋 Backup collection: notifications
   ✅ 150 dokumen

💾 STEP 2: Generate Backup File
----------------------------------------

📥 STEP 3: Download Backup File
----------------------------------------

📋 STEP 4: Ringkasan Backup
----------------------------------------
📊 Total dokumen: 655
📁 Total collection: 8
📅 Timestamp: 2024-01-15T10:30:00.000Z
📦 Ukuran file: 245.67 KB

📊 Detail per Collection:
   ✅ users: 5 dokumen
   ✅ students: 300 dokumen
   ✅ pelanggaran: 200 dokumen
   ✅ notifications: 150 dokumen

🎉 BACKUP SELESAI!
============================================================
📁 File backup sudah di-download ke folder Downloads
💡 Simpan file backup di tempat yang aman
```

### **Keuntungan:**
- ✅ Backup selektif (collection tertentu)
- ✅ Statistik detail
- ✅ Kontrol penuh
- ✅ Bisa dijadwalkan
- ✅ Format JSON yang mudah dibaca

### **Kekurangan:**
- ❌ Perlu login admin
- ❌ Perlu akses browser
- ❌ Tidak otomatis (perlu manual)

---

## 🔄 **Cara 3: Firebase Admin SDK (Otomatis)**

### **Persiapan:**
1. **Install Firebase Admin SDK:**
   ```bash
   npm install firebase-admin
   ```

2. **Download Service Account Key:**
   - Buka Firebase Console → Project Settings
   - Tab **Service Accounts**
   - Klik **Generate New Private Key**
   - Download file JSON

3. **Buat Script Backup:**
   ```javascript
   const admin = require('firebase-admin');
   const fs = require('fs');
   
   // Initialize Firebase Admin
   const serviceAccount = require('./serviceAccountKey.json');
   admin.initializeApp({
     credential: admin.credential.cert(serviceAccount)
   });
   
   const db = admin.firestore();
   
   async function backupDatabase() {
     const collections = ['users', 'students', 'pelanggaran', 'notifications'];
     const backupData = {
       timestamp: new Date().toISOString(),
       collections: {}
     };
     
     for (const collectionName of collections) {
       const snapshot = await db.collection(collectionName).get();
       const documents = [];
       
       snapshot.forEach(doc => {
         documents.push({
           id: doc.id,
           data: doc.data()
         });
       });
       
       backupData.collections[collectionName] = documents;
     }
     
     fs.writeFileSync(
       `backup-${new Date().toISOString().split('T')[0]}.json`,
       JSON.stringify(backupData, null, 2)
     );
   }
   
   backupDatabase();
   ```

### **Keuntungan:**
- ✅ Otomatis penuh
- ✅ Bisa dijadwalkan dengan cron
- ✅ Tidak perlu login manual
- ✅ Backup server-side

### **Kekurangan:**
- ❌ Perlu setup server
- ❌ Perlu service account key
- ❌ Lebih kompleks

---

## 📁 **Struktur File Backup**

### **Format JSON:**
```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "projectId": "app-pelanggaranicete",
  "collections": {
    "users": {
      "count": 5,
      "documents": [
        {
          "id": "user123",
          "data": {
            "email": "admin@example.com",
            "role": "admin",
            "createdAt": "2024-01-01T00:00:00.000Z"
          }
        }
      ]
    },
    "students": {
      "count": 300,
      "documents": [
        {
          "id": "student123",
          "data": {
            "nama": "Ahmad",
            "kelas": "X-A",
            "points": 10
          }
        }
      ]
    }
  }
}
```

---

## 🔄 **Cara Restore dari Backup**

### **Menggunakan Script Browser:**

#### **Step 1: Load File Backup**
```javascript
// Baca file backup
const backupFile = await fetch('path/to/backup.json');
const backupData = await backupFile.json();
```

#### **Step 2: Restore Data**
```javascript
// Restore dari backup (HATI-HATI!)
restoreFromBackup(backupData)
```

### **Menggunakan Firebase Console:**
1. Buka Firebase Console
2. Firestore Database → Settings
3. Export/Import → Import
4. Upload file JSON backup

---

## 📊 **Jadwal Backup yang Direkomendasikan**

### **Backup Harian (Otomatis):**
- **Waktu**: Setiap hari jam 02:00 WIB
- **Target**: Data penting (students, pelanggaran, notifications)
- **Retensi**: 7 hari

### **Backup Mingguan (Manual):**
- **Waktu**: Setiap Minggu jam 10:00 WIB
- **Target**: Semua data
- **Retensi**: 4 minggu

### **Backup Bulanan (Manual):**
- **Waktu**: Setiap awal bulan
- **Target**: Semua data + konfigurasi
- **Retensi**: 12 bulan

---

## 🔒 **Keamanan Backup**

### **Lokasi Penyimpanan:**
- ✅ **Cloud Storage**: Google Drive, Dropbox
- ✅ **Local Storage**: Hard disk eksternal
- ✅ **Server**: Backup server terpisah
- ❌ **Jangan**: Simpan di komputer yang sama

### **Enkripsi:**
```bash
# Enkripsi file backup
gpg --encrypt --recipient admin@example.com backup.json

# Dekripsi file backup
gpg --decrypt backup.json.gpg > backup.json
```

### **Verifikasi Backup:**
```javascript
// Verifikasi integritas backup
function verifyBackup(backupData) {
  const requiredCollections = ['users', 'students', 'pelanggaran'];
  
  for (const collection of requiredCollections) {
    if (!backupData.collections[collection]) {
      throw new Error(`Missing collection: ${collection}`);
    }
  }
  
  return true;
}
```

---

## 🚨 **Troubleshooting**

### **Error: "Missing or insufficient permissions"**
**Penyebab**: Tidak login sebagai admin
**Solusi**: 
1. Login sebagai admin di aplikasi
2. Refresh halaman
3. Coba lagi

### **Error: "File too large"**
**Penyebab**: Database terlalu besar
**Solusi**:
1. Backup per collection
2. Gunakan Firebase Console
3. Kompres file backup

### **Error: "Download failed"**
**Penyebab**: Browser memblokir download
**Solusi**:
1. Izinkan popup di browser
2. Cek folder Downloads
3. Coba browser lain

---

## 📞 **Support**

Jika mengalami masalah:
1. **Periksa Console**: Lihat error di browser console
2. **Periksa Permissions**: Pastikan login sebagai admin
3. **Periksa Network**: Pastikan koneksi internet stabil
4. **Hubungi Admin**: Jika masalah berlanjut

---

## 🎯 **Kesimpulan**

**Rekomendasi Backup:**
1. **Harian**: Script browser console untuk data penting
2. **Mingguan**: Firebase Console untuk backup lengkap
3. **Bulanan**: Firebase Admin SDK untuk backup otomatis

**Best Practices:**
- ✅ Backup sebelum restore
- ✅ Test restore secara berkala
- ✅ Simpan di multiple lokasi
- ✅ Enkripsi file backup
- ✅ Dokumentasikan proses backup

Selamat melakukan backup! 💾
