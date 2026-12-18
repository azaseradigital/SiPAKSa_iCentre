# 📋 PANDUAN SETUP FIRESTORE DATABASE UNTUK ABSEN TAHISN - KEGIATAN PTK

## 🎯 **Overview**
Panduan ini menjelaskan cara setup Firestore database untuk sistem Absen Tahsin - Kegiatan PTK di App iCenter.

## 🔧 **Prasyarat**
1. **Firebase Project**: Project `icentre-attauhid` sudah aktif
2. **Firestore Database**: Sudah dibuat di region `asia-southeast1`
3. **Firebase CLI**: Terinstall (opsional untuk script)

## 📊 **STRUKTUR DATABASE YANG DIBUTUHKAN**

### **1. Collection: `users`**
Data guru dan admin sistem.

**Fields:**
- `uid` (string): ID unik user
- `email` (string): Email user
- `displayName` (string): Nama lengkap
- `role` (string): 'guru' | 'admin' | 'super_admin'
- `jabatan` (string): Jabatan/posisi
- `createdAt` (timestamp): Waktu dibuat
- `updatedAt` (timestamp): Waktu terakhir update

**Contoh Data:**
```json
{
  "uid": "guru001",
  "email": "guru1@icentre.com",
  "displayName": "Ahmad Syafii",
  "role": "guru",
  "jabatan": "Guru Tahsin",
  "createdAt": "2024-01-15T08:00:00Z",
  "updatedAt": "2024-01-15T08:00:00Z"
}
```

### **2. Collection: `kegiatan`**
Daftar kegiatan Tahsin dan PTK.

**Fields:**
- `id` (string): ID kegiatan
- `nama` (string): Nama kegiatan
- `kategori` (string): 'tahsin' | 'ptk'
- `aktif` (boolean): Status aktif/tidak
- `createdAt` (timestamp): Waktu dibuat

**Contoh Data:**
```json
{
  "id": "keg001",
  "nama": "Tahsin Al-Quran Level 1",
  "kategori": "tahsin",
  "aktif": true,
  "createdAt": "2024-01-15T08:00:00Z"
}
```

### **3. Collection: `absensi`**
Data absensi guru.

**Fields:**
- `userId` (string): ID user/guru
- `namaGuru` (string): Nama guru
- `jabatan` (string): Jabatan guru
- `kegiatanId` (string): ID kegiatan
- `kegiatanNama` (string): Nama kegiatan
- `kategori` (string): 'tahsin' | 'ptk'
- `tanggal` (timestamp): Tanggal absensi
- `waktu` (string): Waktu absensi (format: HH:mm)
- `status` (string): 'hadir' | 'izin' | 'sakit' | 'alpha'
- `keterangan` (string): Keterangan tambahan
- `createdAt` (timestamp): Waktu dibuat
- `createdBy` (string): ID user yang membuat

**Contoh Data:**
```json
{
  "userId": "guru001",
  "namaGuru": "Ahmad Syafii",
  "jabatan": "Guru Tahsin",
  "kegiatanId": "keg001",
  "kegiatanNama": "Tahsin Al-Quran Level 1",
  "kategori": "tahsin",
  "tanggal": "2024-01-15T08:00:00Z",
  "waktu": "08:00",
  "status": "hadir",
  "keterangan": "Hadir tepat waktu",
  "createdAt": "2024-01-15T08:00:00Z",
  "createdBy": "admin001"
}
```

### **4. Collection: `settings`**
Pengaturan sistem.

**Fields:**
- `key` (string): Kunci pengaturan
- `value` (string): Nilai pengaturan
- `description` (string): Deskripsi pengaturan
- `updatedAt` (timestamp): Waktu terakhir update

**Contoh Data:**
```json
{
  "key": "system_name",
  "value": "Sistem Absensi Tahsin & Kegiatan PTK",
  "description": "Nama sistem absensi",
  "updatedAt": "2024-01-15T08:00:00Z"
}
```

## 🚀 **METODE SETUP**

### **METODE 1: Menggunakan Script (Rekomendasi)**

#### **Langkah 1: Download Service Account Key**
1. Buka [Firebase Console](https://console.firebase.google.com/)
2. Pilih project `icentre-attauhid`
3. Klik **Project Settings** (⚙️)
4. Klik **Service accounts** tab
5. Klik **Generate new private key**
6. Download file `.json`
7. Rename menjadi `serviceAccountKey.json`
8. Letakkan di folder root project

#### **Langkah 2: Install Dependencies**
```bash
npm install firebase-admin
```

#### **Langkah 3: Jalankan Script**
```bash
node scripts/setup-firestore-ptk.js
```

#### **Output yang Diharapkan:**
```
🚀 Memulai setup Firestore database untuk Absen Tahsin - Kegiatan PTK...

📁 Setup collection: users
  ✅ Created: guru001
  ✅ Created: guru002
  ✅ Created: admin001

📁 Setup collection: kegiatan
  ✅ Created: keg001
  ✅ Created: keg002
  ✅ Created: keg003
  ✅ Created: keg004

📁 Setup collection: absensi
  ✅ Created: [auto-id-1]
  ✅ Created: [auto-id-2]

📁 Setup collection: settings
  ✅ Created: [auto-id-1]
  ✅ Created: [auto-id-2]
  ✅ Created: [auto-id-3]

🎉 Setup database selesai!

📊 Struktur database yang telah dibuat:
  1. Collection: users (data guru/admin)
  2. Collection: kegiatan (daftar kegiatan Tahsin & PTK)
  3. Collection: absensi (data absensi)
  4. Collection: settings (pengaturan sistem)

🔍 Verifikasi data:
  Total data absensi: 2
  Total kegiatan: 4
  Total users: 3
```

### **METODE 2: Manual Setup via Firebase Console**

#### **Langkah 1: Akses Firestore Database**
1. Buka [Firebase Console](https://console.firebase.google.com/)
2. Pilih project `icentre-attauhid`
3. Klik **Firestore Database** di sidebar kiri

#### **Langkah 2: Buat Collections**
Untuk setiap collection di atas:
1. Klik **Start collection**
2. Masukkan nama collection (users, kegiatan, absensi, settings)
3. Klik **Next**
4. Tambahkan document dengan data contoh di atas
5. Klik **Save**

#### **Langkah 3: Verifikasi Data**
1. Pastikan semua 4 collections sudah dibuat
2. Pastikan setiap collection memiliki minimal 1 document
3. Verifikasi field-field sesuai dengan struktur di atas

## 🔒 **SECURITY RULES UPDATE**

### **Rules yang Dibutuhkan:**
Tambahkan rules berikut ke file `firestore.rules`:

```javascript
// Collection: users
match /users/{userId} {
  allow read: if request.auth != null;
  allow write: if request.auth != null && 
               (request.auth.uid == userId || 
                get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'super_admin']);
}

// Collection: kegiatan
match /kegiatan/{kegiatanId} {
  allow read: if request.auth != null;
  allow write: if request.auth != null && 
               get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'super_admin'];
}

// Collection: absensi
match /absensi/{absensiId} {
  allow read: if request.auth != null;
  allow create: if request.auth != null;
  allow update, delete: if request.auth != null && 
                        (resource.data.userId == request.auth.uid ||
                         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'super_admin']);
}

// Collection: settings
match /settings/{settingId} {
  allow read: if request.auth != null;
  allow write: if request.auth != null && 
               get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'super_admin'];
}
```

### **Cara Deploy Rules:**
```bash
firebase deploy --only firestore:rules
```

## 🧪 **TESTING SETUP**

### **Test 1: Verifikasi Collections**
```javascript
// Test di browser console
import { firestore } from './src/firebase-config';
import { collection, getDocs } from 'firebase/firestore';

async function testCollections() {
  const collections = ['users', 'kegiatan', 'absensi', 'settings'];
  
  for (const colName of collections) {
    const querySnapshot = await getDocs(collection(firestore, colName));
    console.log(`${colName}: ${querySnapshot.size} documents`);
  }
}
```

### **Test 2: Test CRUD Operations**
```javascript
// Test create absensi
import { addDoc, collection } from 'firebase/firestore';

async function testCreateAbsensi() {
  const absensiData = {
    userId: 'test001',
    namaGuru: 'Test Guru',
    jabatan: 'Guru Test',
    kegiatanId: 'keg001',
    kegiatanNama: 'Tahsin Al-Quran Level 1',
    kategori: 'tahsin',
    tanggal: new Date(),
    waktu: '09:00',
    status: 'hadir',
    keterangan: 'Test absensi',
    createdBy: 'test001'
  };
  
  const docRef = await addDoc(collection(firestore, 'absensi'), absensiData);
  console.log('Absensi created:', docRef.id);
}
```

## 🚨 **TROUBLESHOOTING**

### **Problem 1: Script Error "Service account not found"**
**Solution:**
1. Pastikan file `serviceAccountKey.json` ada di folder root
2. Pastikan format JSON valid
3. Regenerate service account key jika perlu

### **Problem 2: Permission Denied**
**Solution:**
1. Pastikan security rules sudah di-deploy
2. Pastikan user sudah login
3. Check role permissions di rules

### **Problem 3: Collection Not Found**
**Solution:**
1. Pastikan collection sudah dibuat
2. Check spelling collection name
3. Refresh Firebase Console

## 📈 **NEXT STEPS SETELAH SETUP**

1. **Test Integration**: Test komponen React dengan data Firestore
2. **Setup Authentication**: Integrasi dengan sistem auth App iCenter
3. **Deploy Functions**: Deploy Firebase Functions untuk backend logic
4. **User Training**: Training penggunaan sistem untuk admin dan guru

## 📞 **SUPPORT**

Jika ada masalah dengan setup:
1. Check error message di console
2. Verifikasi Firebase project configuration
3. Pastikan billing enabled jika menggunakan plan paid
4. Hubungi developer jika masalah berlanjut

---

**🎉 SELAMAT!** Database Firestore untuk sistem Absen Tahsin - Kegiatan PTK sudah siap digunakan.