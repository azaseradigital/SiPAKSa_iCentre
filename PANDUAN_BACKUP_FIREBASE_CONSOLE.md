# 📋 PANDUAN BACKUP DATABASE FIREBASE CONSOLE

## 🎯 **Solusi Terbaik untuk Firebase Free Plan**

Karena script console tidak berhasil mendeteksi Firebase, **Firebase Console** adalah solusi terbaik untuk backup database Anda.

---

## 📊 **METODE 1: Firebase Console (Manual)**

### **Langkah 1: Akses Firebase Console**
1. Buka [Firebase Console](https://console.firebase.google.com/)
2. Pilih project **app-pelanggaranicete**
3. Login dengan akun Google Anda

### **Langkah 2: Backup Collection per Collection**
1. Klik **Firestore Database** di sidebar kiri
2. Pilih collection yang ingin di-backup (misal: `users`)
3. **Copy semua data** dengan cara:
   - Klik kanan pada tabel → **Select All**
   - **Ctrl+C** untuk copy
   - Paste ke file `.json` atau `.txt`

### **Langkah 3: Collections yang Perlu Di-backup**
```
✅ users
✅ authorizedStaff  
✅ students
✅ pelanggaran
✅ absensi
✅ violationTypes
✅ settings
✅ notifications
```

---

## 🔧 **METODE 2: Google Cloud Console (Advanced)**

### **Langkah 1: Akses Google Cloud Console**
1. Buka [Google Cloud Console](https://console.cloud.google.com/)
2. Pilih project **app-pelanggaranicete**
3. Pastikan billing enabled (untuk export)

### **Langkah 2: Export Firestore Data**
1. Buka **Firestore** di sidebar
2. Klik **Export/Import** tab
3. Pilih **Export**
4. Pilih collections yang ingin di-export
5. Pilih lokasi export (Cloud Storage)
6. Klik **Export**

---

## 📱 **METODE 3: Firebase Admin SDK (Node.js)**

### **Langkah 1: Setup Project**
```bash
mkdir firebase-backup
cd firebase-backup
npm init -y
npm install firebase-admin
```

### **Langkah 2: Buat Script Backup**
```javascript
// backup-firebase-admin.js
const admin = require('firebase-admin');
const fs = require('fs');

// Inisialisasi Firebase Admin
const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// Collections yang akan di-backup
const collections = [
  'users',
  'authorizedStaff',
  'students', 
  'pelanggaran',
  'absensi',
  'violationTypes',
  'settings',
  'notifications'
];

async function backupCollection(collectionName) {
  try {
    console.log(`Backing up ${collectionName}...`);
    const snapshot = await db.collection(collectionName).get();
    
    const documents = [];
    snapshot.forEach(doc => {
      documents.push({
        id: doc.id,
        data: doc.data()
      });
    });
    
    const backupData = {
      timestamp: new Date().toISOString(),
      collection: collectionName,
      count: documents.length,
      documents: documents
    };
    
    // Simpan ke file
    const filename = `backup-${collectionName}-${new Date().toISOString().split('T')[0]}.json`;
    fs.writeFileSync(filename, JSON.stringify(backupData, null, 2));
    
    console.log(`✅ ${collectionName}: ${documents.length} documents backed up to ${filename}`);
    return backupData;
    
  } catch (error) {
    console.error(`❌ Error backing up ${collectionName}:`, error.message);
    return null;
  }
}

async function backupAllCollections() {
  console.log('🚀 Starting Firebase backup...\n');
  
  for (const collectionName of collections) {
    await backupCollection(collectionName);
  }
  
  console.log('\n🎉 Backup completed!');
}

backupAllCollections();
```

### **Langkah 3: Dapatkan Service Account Key**
1. Buka [Firebase Console](https://console.firebase.google.com/)
2. Pilih project **app-pelanggaranicete**
3. Klik **Project Settings** (⚙️)
4. Klik **Service accounts** tab
5. Klik **Generate new private key**
6. Download file `.json`
7. Rename menjadi `serviceAccountKey.json`
8. Letakkan di folder project

### **Langkah 4: Jalankan Backup**
```bash
node backup-firebase-admin.js
```

---

## 📋 **METODE 4: Firebase CLI (Command Line)**

### **Langkah 1: Install Firebase CLI**
```bash
npm install -g firebase-tools
```

### **Langkah 2: Login dan Setup**
```bash
firebase login
firebase use app-pelanggaranicete
```

### **Langkah 3: Export Data**
```bash
# Export semua data
firebase firestore:export ./backup-data

# Export collection tertentu
firebase firestore:export ./backup-data --collection-ids users,students
```

---

## 🔍 **METODE 5: Browser Extension (Firebase Viewer)**

### **Langkah 1: Install Extension**
1. Install **Firebase Viewer** extension di Chrome
2. Atau **Firebase Admin** extension

### **Langkah 2: Setup dan Export**
1. Buka extension
2. Masukkan Firebase config
3. Browse collections
4. Export data ke JSON

---

## 📊 **METODE 6: Manual Copy-Paste (Sederhana)**

### **Langkah 1: Firebase Console**
1. Buka [Firebase Console](https://console.firebase.google.com/)
2. Pilih project **app-pelanggaranicete**
3. Klik **Firestore Database**

### **Langkah 2: Copy Data**
1. Pilih collection (misal: `users`)
2. **Ctrl+A** untuk select all
3. **Ctrl+C** untuk copy
4. Paste ke file `.json`

### **Langkah 3: Format Data**
```json
{
  "collection": "users",
  "timestamp": "2025-08-30T10:00:00.000Z",
  "documents": [
    {
      "id": "user1",
      "data": {
        "email": "user@example.com",
        "role": "admin"
      }
    }
  ]
}
```

---

## ⚠️ **PERINGATAN PENTING**

### **Sebelum Backup:**
1. ✅ Pastikan Anda login sebagai admin
2. ✅ Backup semua collections penting
3. ✅ Simpan file backup di tempat aman
4. ✅ Test restore di environment development

### **Setelah Backup:**
1. ✅ Verifikasi file backup tidak kosong
2. ✅ Cek jumlah dokumen sesuai
3. ✅ Simpan multiple copies
4. ✅ Dokumentasikan proses backup

---

## 🎯 **REKOMENDASI**

### **Untuk Firebase Free Plan:**
1. **🔥 METODE 1** (Firebase Console) - **TERBAIK**
2. **🔥 METODE 6** (Manual Copy-Paste) - **SEDERHANA**
3. **🔥 METODE 3** (Admin SDK) - **OTOMATIS**

### **Urutan Prioritas:**
1. **Pertama:** Firebase Console (manual)
2. **Kedua:** Manual Copy-Paste
3. **Ketiga:** Admin SDK (jika ada service account)

---

## 📞 **BANTUAN**

Jika mengalami kesulitan:
1. Pastikan login dengan akun yang benar
2. Cek permission di Firebase Console
3. Verifikasi project ID: `app-pelanggaranicete`
4. Coba refresh halaman jika ada error

---

## 🎉 **KESIMPULAN**

**Firebase Console** adalah solusi terbaik untuk backup database Anda karena:
- ✅ Tidak memerlukan coding
- ✅ Kompatibel dengan Free plan
- ✅ Mudah dan cepat
- ✅ Reliable dan aman

**Mulai backup sekarang menggunakan Firebase Console!** 🚀
