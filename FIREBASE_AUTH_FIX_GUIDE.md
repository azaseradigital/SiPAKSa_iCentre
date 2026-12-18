# Panduan Mengatasi Error 403 Firebase Authentication

## 🚨 **Masalah: Error 403 pada Firebase Authentication**

Error 403 pada `identitytoolkit.googleapis.com` menunjukkan masalah dengan konfigurasi Firebase Authentication. Berikut adalah solusi lengkapnya.

## 🔍 **Diagnosis Masalah**

### **Langkah 1: Jalankan Script Diagnosis**

1. **Buka aplikasi SiPAKSa** di browser
2. **Tekan F12** untuk membuka Developer Tools
3. **Pilih tab Console**
4. **Ketik:** `allow pasting` dan tekan Enter
5. **Copy dan paste** script dari file `fix-firebase-auth.js`
6. **Periksa hasil diagnosis** di console

## 🛠️ **Solusi Berdasarkan Error 403**

### **Solusi 1: Periksa Firebase Console**

#### **A. Aktifkan Email/Password Authentication**
1. **Buka Firebase Console** > https://console.firebase.google.com
2. **Pilih project** `app-pelanggaranicete`
3. **Klik "Authentication"** di sidebar kiri
4. **Klik tab "Sign-in method"**
5. **Cari "Email/Password"** dan klik
6. **Aktifkan toggle "Enable"**
7. **Klik "Save"**

#### **B. Periksa Authorized Domains**
1. **Di Firebase Console** > Authentication
2. **Klik tab "Settings"**
3. **Scroll ke "Authorized domains"**
4. **Pastikan domain Anda ada dalam daftar**
5. **Untuk development, pastikan ada:**
   - `localhost`
   - `127.0.0.1`
   - Domain production Anda

### **Solusi 2: Periksa API Key Restrictions**

#### **A. Buka Google Cloud Console**
1. **Buka** https://console.cloud.google.com
2. **Pilih project** `app-pelanggaranicete`
3. **Klik "APIs & Services"** > "Credentials"
4. **Cari API Key:** `AIzaSyA8ESdeDBZPN_noGNOrmT9bcQ3e0grL8ss`

#### **B. Periksa API Key Restrictions**
1. **Klik API Key** untuk membuka detail
2. **Periksa "Application restrictions"**
3. **Jika ada restrictions, pastikan domain Anda diizinkan**
4. **Periksa "API restrictions"**
5. **Pastikan "Firebase Authentication API" diizinkan**

### **Solusi 3: Periksa Quota dan Limits**

#### **A. Periksa Quota**
1. **Di Google Cloud Console** > APIs & Services > Quotas
2. **Cari "Firebase Authentication API"**
3. **Periksa apakah quota terlampaui**
4. **Jika ya, tunggu atau upgrade plan**

#### **B. Periksa Billing**
1. **Di Google Cloud Console** > Billing
2. **Pastikan billing aktif**
3. **Periksa apakah ada outstanding charges**

### **Solusi 4: Update Firebase Config**

#### **A. Dapatkan Config Baru**
1. **Di Firebase Console** > Project Settings
2. **Scroll ke "Your apps"**
3. **Klik ikon web (</>)**
4. **Copy config baru**

#### **B. Update firebase-config.ts**
```typescript
const firebaseConfig = {
  apiKey: "API_KEY_BARU",
  authDomain: "app-pelanggaranicete.firebaseapp.com",
  databaseURL: "https://app-pelanggaranicete-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "app-pelanggaranicete",
  storageBucket: "app-pelanggaranicete.firebasestorage.app",
  messagingSenderId: "294387952818",
  appId: "1:294387952818:web:74fc09e4716da14ac6adab",
  measurementId: "G-8L3PEL0PK5"
};
```

## 🚀 **Script Cepat untuk Testing**

### **Script 1: Test Login dengan Error Handling**
```javascript
// Setelah menjalankan fix-firebase-auth.js
testLoginWithBetterError('email@example.com', 'password')
```

### **Script 2: Test Create User dengan Error Handling**
```javascript
// Setelah menjalankan fix-firebase-auth.js
createUserWithBetterError('email@example.com', 'password', 'Nama Lengkap')
```

### **Script 3: Diagnosis Lengkap**
```javascript
// Copy dan paste script dari fix-firebase-auth.js
// Jalankan untuk diagnosis lengkap
```

## 🔧 **Langkah-langkah Perbaikan Cepat**

### **Langkah 1: Periksa Firebase Console**
1. **Buka** https://console.firebase.google.com
2. **Pilih project** `app-pelanggaranicete`
3. **Authentication** > Sign-in method > Email/Password > Enable
4. **Authentication** > Settings > Authorized domains > Add domain

### **Langkah 2: Periksa Google Cloud Console**
1. **Buka** https://console.cloud.google.com
2. **APIs & Services** > Credentials > API Key
3. **Periksa restrictions** dan hapus jika terlalu ketat
4. **APIs & Services** > Quotas > Periksa limit

### **Langkah 3: Test di Browser**
1. **Clear browser cache** (Ctrl+Shift+Delete)
2. **Buka aplikasi SiPAKSa**
3. **Jalankan script diagnosis**
4. **Test login/register**

## 🎯 **Verifikasi Perbaikan**

Setelah melakukan perbaikan, Anda akan melihat:

1. **Tidak ada error 403** di console browser
2. **Login berhasil** tanpa error
3. **Register berhasil** tanpa error
4. **Firebase Auth API** merespons dengan status 400 (untuk invalid credentials) bukan 403

## 🆘 **Jika Masih Bermasalah**

### **1. Periksa Network Tab**
1. **Buka Developer Tools** > Network
2. **Coba login/register**
3. **Periksa request ke `identitytoolkit.googleapis.com`**
4. **Lihat response status dan error message**

### **2. Periksa Firebase Status**
1. **Buka** https://status.firebase.google.com
2. **Periksa apakah ada outage**

### **3. Coba Browser Lain**
1. **Buka aplikasi di Chrome/Firefox/Edge**
2. **Test login/register**

### **4. Periksa Environment**
1. **Pastikan tidak ada firewall/proxy** yang memblokir
2. **Coba di jaringan lain**
3. **Coba di device lain**

## 📞 **Kontak Support**

Jika semua solusi di atas tidak berhasil:

### **Firebase Support**
- **Firebase Console** > Help > Contact support
- **Stack Overflow** dengan tag `firebase-authentication`

### **Google Cloud Support**
- **Google Cloud Console** > Support
- **Billing support** jika ada masalah billing

---

## 💡 **Tips Pencegahan**

1. **Selalu backup** konfigurasi Firebase
2. **Monitor quota** secara berkala
3. **Test di multiple environment** (dev, staging, prod)
4. **Gunakan environment variables** untuk config
5. **Monitor Firebase Console** untuk perubahan

---

**⚠️ PENTING:** Jangan pernah share API key atau config Firebase ke publik!

