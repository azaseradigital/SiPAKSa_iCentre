# Panduan Mengatasi Masalah Login Admin SiPAKSa

## 🚨 Masalah: Tidak Bisa Login Sebagai Admin

Jika Anda tidak bisa login sebagai admin di aplikasi SiPAKSa, ikuti panduan ini untuk mendiagnosis dan memperbaiki masalahnya.

## 🔍 **Diagnosis Masalah**

### **Langkah 1: Jalankan Script Diagnosis**

1. **Buka aplikasi SiPAKSa** di browser
2. **Tekan F12** untuk membuka Developer Tools
3. **Pilih tab Console**
4. **Ketik:** `allow pasting` dan tekan Enter
5. **Copy dan paste** script dari file `debug-admin-login.js`
6. **Periksa hasil diagnosis** di console

### **Langkah 2: Periksa Hasil Diagnosis**

Script akan menampilkan:
- ✅ **Status autentikasi saat ini**
- 📋 **Daftar semua user di sistem**
- 👑 **Daftar user admin yang ada**
- 👥 **Daftar staff yang diotorisasi**
- 🧪 **Test akses admin untuk user saat ini**

## 🛠️ **Solusi Berdasarkan Diagnosis**

### **Solusi 1: Tidak Ada Admin di Sistem**

Jika diagnosis menunjukkan tidak ada admin:

#### **A. Buat Admin Pertama (Otomatis)**
1. **Copy dan paste** script dari file `create-first-admin.js`
2. **Script akan otomatis** membuat admin default:
   - Email: `admin@sipaksa.com`
   - Password: `admin123456`
   - Nama: `Administrator SiPAKSa`

#### **B. Buat Admin Manual**
1. **Jalankan:** `createDefaultAdmin()`
2. **Masukkan data admin** yang diminta
3. **Pastikan password minimal 6 karakter**

#### **C. Register Sebagai User Pertama**
1. **Buka halaman Register** (`/register`)
2. **Daftar dengan email baru**
3. **User pertama otomatis menjadi admin**

### **Solusi 2: Ada Admin Tapi Tidak Bisa Login**

Jika ada admin tapi Anda tidak bisa login:

#### **A. Periksa Email dan Password**
1. **Pastikan email benar** (tidak ada typo)
2. **Pastikan password benar** (case sensitive)
3. **Coba reset password** jika lupa

#### **B. Periksa Firebase Console**
1. **Buka Firebase Console** > Authentication
2. **Periksa apakah user ada dan enabled**
3. **Periksa apakah email sudah diverifikasi**

#### **C. Periksa Firestore Rules**
1. **Buka Firebase Console** > Firestore Database
2. **Periksa collection `users`**
3. **Pastikan user document ada dengan role `admin`**

### **Solusi 3: User Ada Tapi Bukan Admin**

Jika user ada tapi tidak memiliki akses admin:

#### **A. Update User Menjadi Admin**
1. **Jalankan:** `fixUserToAdmin('email@example.com')`
2. **Ganti email** dengan email Anda
3. **Logout dan login kembali**

#### **B. Update Manual di Firebase Console**
1. **Buka Firebase Console** > Firestore Database
2. **Buka collection `users`**
3. **Edit document user Anda**
4. **Ubah field `role` menjadi `admin`**
5. **Ubah field `position` menjadi `Admin`**

## 🚀 **Script Cepat untuk Admin**

### **Script 1: Diagnosis Lengkap**
```javascript
// Copy dan paste script dari debug-admin-login.js
// Jalankan untuk diagnosis lengkap
```

### **Script 2: Buat Admin Cepat**
```javascript
// Copy dan paste script dari create-first-admin.js
// Jalankan createQuickAdmin() untuk admin default
```

### **Script 3: Update User ke Admin**
```javascript
// Setelah menjalankan debug-admin-login.js
fixUserToAdmin('email@example.com') // Ganti dengan email Anda
```

## 📋 **Kredensial Admin Default**

Jika menggunakan script otomatis, kredensial default adalah:

- **Email:** `admin@sipaksa.com`
- **Password:** `admin123456`
- **Nama:** `Administrator SiPAKSa`

**⚠️ PENTING:** Ganti password setelah login pertama kali!

## 🔐 **Cara Ganti Password Admin**

### **Via Aplikasi**
1. **Login sebagai admin**
2. **Buka halaman Profile**
3. **Klik "Ganti Password"**
4. **Masukkan password baru**

### **Via Firebase Console**
1. **Buka Firebase Console** > Authentication
2. **Cari user admin**
3. **Klik "Reset Password"**
4. **Kirim email reset password**

## 🎯 **Verifikasi Admin Berhasil**

Setelah berhasil login sebagai admin, Anda akan melihat:

1. **Menu dropdown** di pojok kanan atas
2. **Opsi admin** seperti:
   - Tambah Siswa
   - Generate QR
   - Staff Management
   - Backup & Restore
   - User Management

## 🆘 **Jika Masih Bermasalah**

### **1. Clear Browser Cache**
1. **Tekan Ctrl+Shift+Delete**
2. **Pilih "Clear browsing data"**
3. **Pilih "All time"**
4. **Klik "Clear data"**

### **2. Coba Browser Lain**
1. **Buka aplikasi di Chrome/Firefox/Edge**
2. **Coba login dengan kredensial yang sama**

### **3. Periksa Network**
1. **Buka Developer Tools** > Network
2. **Coba login**
3. **Periksa apakah ada error di network**

### **4. Hubungi Support**
Jika semua solusi di atas tidak berhasil:
1. **Screenshot error** yang muncul
2. **Catat langkah-langkah** yang sudah dicoba
3. **Hubungi admin sistem** atau developer

## 📞 **Kontak Support**

Jika Anda masih mengalami masalah:
- **Email:** support@sipaksa.com
- **WhatsApp:** +62-xxx-xxx-xxxx
- **Telegram:** @sipaksa_support

---

**💡 TIP:** Selalu simpan kredensial admin dengan aman dan jangan bagikan kepada orang lain!

