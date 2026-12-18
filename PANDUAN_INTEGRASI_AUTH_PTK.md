# 📋 PANDUAN INTEGRASI SISTEM AUTHENTICATION APP ICENTER DENGAN ABSEN TAHISN - KEGIATAN PTK

## 🎯 **Overview**
Panduan ini menjelaskan cara mengintegrasikan sistem Absen Tahsin - Kegiatan PTK dengan sistem authentication yang sudah ada di App iCenter.

## 🔍 **Analisis Sistem Auth yang Sudah Ada**

### **1. AuthContext Structure**
App iCenter menggunakan `AuthContext` yang terletak di:
```
src/contexts/AuthContext.tsx
```

**Key Features:**
- Menggunakan Firebase Authentication
- Menyimpan user data di Realtime Database (RTDB) node `users/{uid}`
- Role-based access control: `super_admin`, `admin`, `staff`, `viewer`, `ortu`
- Auto-sync dengan data staf di `authorizedStaff` node

### **2. User Data Structure di RTDB**
```javascript
{
  uid: string,
  email: string,
  displayName: string,
  nama: string,
  role: string, // 'super_admin', 'admin', 'staff', 'viewer', 'ortu'
  position: string,
  phoneNumber: string | null,
  institution: string | null,
  dutyLocation: string | null,
  createdAt: string
}
```

### **3. Available Hooks**
```typescript
import { useAuth } from '@/contexts/AuthContext';

// Contoh penggunaan:
const { currentUser, loading, role, position, institution, displayName } = useAuth();
```

## 🔧 **INTEGRASI DENGAN SISTEM ABSEN PTK**

### **1. Update AuthContext untuk Support Firestore Users**

#### **File: `src/contexts/AuthContext.tsx`**
Tambahkan fungsi untuk sync data user ke Firestore:

```typescript
// Import Firestore
import { firestore } from '@/firebase-config';
import { doc, setDoc, getDoc } from 'firebase/firestore';

// Di dalam useEffect onAuthStateChanged, setelah data RTDB berhasil diambil:
const syncUserToFirestore = async (user: User, userData: any) => {
  try {
    const userRef = doc(firestore, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
      // Buat user di Firestore jika belum ada
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email,
        displayName: userData.displayName || user.displayName,
        role: userData.role || 'guru', // Default role untuk sistem PTK
        jabatan: userData.position || 'Guru',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      console.log('User synced to Firestore');
    }
  } catch (error) {
    console.error('Error syncing user to Firestore:', error);
  }
};

// Panggil fungsi sync setelah userData berhasil diambil
await syncUserToFirestore(user, userData);
```

### **2. Update AbsenPtkService untuk Use Auth Context**

#### **File: `src/services/absenPtkService.ts`**
Update service untuk menggunakan data dari AuthContext:

```typescript
import { useAuth } from '@/contexts/AuthContext';

// Tambahkan fungsi helper untuk mendapatkan current user info
export const getCurrentUserInfo = () => {
  const { currentUser, role, displayName, position } = useAuth();
  
  return {
    uid: currentUser?.uid || '',
    email: currentUser?.email || '',
    displayName: displayName || currentUser?.displayName || '',
    role: role || 'guru',
    position: position || 'Guru'
  };
};

// Update submitAbsensi untuk menggunakan current user
export const submitAbsensi = async (absensiData: AbsensiInput) => {
  const userInfo = getCurrentUserInfo();
  
  const dataToSubmit = {
    ...absensiData,
    userId: userInfo.uid,
    namaGuru: userInfo.displayName,
    jabatan: userInfo.position,
    createdBy: userInfo.uid,
    createdAt: serverTimestamp()
  };
  
  // ... rest of the function
};
```

### **3. Update AbsenPtkPage untuk Integrasi Auth**

#### **File: `src/pages/AbsenPtkPage.tsx`**
Update komponen untuk menggunakan AuthContext:

```typescript
import { useAuth } from '@/contexts/AuthContext';

const AbsenPtkPage = () => {
  const { currentUser, loading, role, displayName, position } = useAuth();
  
  // Redirect jika belum login
  if (loading) {
    return <div>Loading...</div>;
  }
  
  if (!currentUser) {
    // Redirect ke login page
    window.location.href = '/login';
    return null;
  }
  
  // Check permissions
  const canSubmitAbsensi = role === 'guru' || role === 'admin' || role === 'super_admin';
  
  if (!canSubmitAbsensi) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Akses Ditolak</AlertTitle>
          <AlertDescription>
            Anda tidak memiliki izin untuk mengakses halaman ini. 
            Hanya guru dan admin yang dapat mengisi absensi.
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  
  // ... rest of the component with user info pre-filled
};
```

### **4. Update AbsenPtkDashboardPage untuk Role-based Access**

#### **File: `src/pages/AbsenPtkDashboardPage.tsx`**
Update dashboard untuk menampilkan data berdasarkan role:

```typescript
import { useAuth } from '@/contexts/AuthContext';

const AbsenPtkDashboardPage = () => {
  const { currentUser, loading, role } = useAuth();
  
  if (loading) return <div>Loading...</div>;
  
  if (!currentUser) {
    window.location.href = '/login';
    return null;
  }
  
  // Role-based data filtering
  const getFilteredData = async () => {
    if (role === 'guru') {
      // Hanya tampilkan data absensi guru tersebut
      return await getAbsensiByUserId(currentUser.uid);
    } else if (role === 'admin' || role === 'super_admin') {
      // Tampilkan semua data
      return await getAllAbsensi();
    }
    return [];
  };
  
  // ... rest of the component
};
```

## 🚀 **IMPLEMENTASI STEP-BY-STEP**

### **Step 1: Verifikasi Auth System Berfungsi**
```javascript
// Test di browser console
import { auth } from './src/firebase-config';
import { onAuthStateChanged } from 'firebase/auth';

onAuthStateChanged(auth, (user) => {
  console.log('Current user:', user?.email);
  console.log('User role from RTDB:', window.currentUserRole);
});
```

### **Step 2: Setup Firestore Users Collection**
1. Pastikan collection `users` sudah ada di Firestore
2. Pastikan struktur data sesuai dengan interface `UserData`
3. Test create user manual di Firebase Console

### **Step 3: Update AuthContext**
1. Backup file `AuthContext.tsx` yang ada
2. Implementasi fungsi `syncUserToFirestore`
3. Test login dengan user yang sudah ada

### **Step 4: Update Absen PTK Components**
1. Update `AbsenPtkPage.tsx` untuk menggunakan `useAuth`
2. Update `AbsenPtkDashboardPage.tsx` untuk role-based access
3. Update `absenPtkService.ts` untuk integrasi auth

### **Step 5: Testing Integration**
1. Login dengan user guru
2. Test submit absensi
3. Login dengan user admin
4. Test dashboard dengan semua data
5. Test permissions untuk different roles

## 🔒 **PERMISSIONS MATRIX**

| Role | Submit Absensi | View All Data | Manage Kegiatan | Export Data |
|------|----------------|---------------|-----------------|-------------|
| Guru | ✅ | ❌ (hanya data sendiri) | ❌ | ❌ (hanya data sendiri) |
| Admin | ✅ | ✅ | ✅ | ✅ |
| Super Admin | ✅ | ✅ | ✅ | ✅ |
| Staff | ❌ | ❌ | ❌ | ❌ |
| Viewer | ❌ | ❌ | ❌ | ❌ |
| Ortu | ❌ | ❌ | ❌ | ❌ |

## 🧪 **TESTING SCENARIOS**

### **Scenario 1: Guru Submit Absensi**
1. Login dengan akun guru
2. Akses `/absen-ptk`
3. Isi form absensi
4. Submit dan verifikasi data tersimpan
5. Cek dashboard hanya menampilkan data guru tersebut

### **Scenario 2: Admin Manage System**
1. Login dengan akun admin
2. Akses `/absen-ptk-dashboard`
3. Verifikasi bisa melihat semua data
4. Test filter berdasarkan guru/kegiatan
5. Test export data

### **Scenario 3: Unauthorized Access**
1. Login dengan role `viewer` atau `ortu`
2. Coba akses `/absen-ptk`
3. Verifikasi mendapatkan "Access Denied" message
4. Coba akses `/absen-ptk-dashboard`
5. Verifikasi tidak bisa mengakses

## 🚨 **TROUBLESHOOTING**

### **Problem 1: User Not Synced to Firestore**
**Symptoms:**
- User bisa login tapi tidak bisa submit absensi
- Error: "User not found in Firestore"

**Solutions:**
1. Check fungsi `syncUserToFirestore` di AuthContext
2. Verifikasi user memiliki role yang sesuai di RTDB
3. Check Firestore rules untuk collection `users`

### **Problem 2: Permission Denied**
**Symptoms:**
- Error: "FirebaseError: Missing or insufficient permissions"

**Solutions:**
1. Verifikasi Firestore rules sudah di-deploy
2. Check role user di RTDB
3. Verifikasi user sudah login

### **Problem 3: Data Not Showing in Dashboard**
**Symptoms:**
- Dashboard kosong padahal ada data
- Filter tidak berfungsi

**Solutions:**
1. Check koneksi Firestore
2. Verifikasi query conditions
3. Test dengan user admin untuk melihat semua data

## 📊 **MONITORING & LOGGING**

### **1. Auth Events Logging**
```typescript
// Tambahkan di AuthContext untuk debugging
console.log('Auth state changed:', {
  userId: user?.uid,
  email: user?.email,
  role: userData?.role,
  timestamp: new Date().toISOString()
});
```

### **2. Firestore Operations Logging**
```typescript
// Tambahkan di absenPtkService
console.log('Firestore operation:', {
  operation: 'submitAbsensi',
  userId: userInfo.uid,
  data: absensiData,
  timestamp: new Date().toISOString()
});
```

## 🔄 **AUTO-SYNC MECHANISM**

### **1. RTDB to Firestore Sync**
```typescript
// Fungsi untuk sync data user dari RTDB ke Firestore
const syncUserProfile = async (rtdbUserData: any, firebaseUser: User) => {
  const firestoreUserRef = doc(firestore, 'users', firebaseUser.uid);
  
  await setDoc(firestoreUserRef, {
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: rtdbUserData.displayName,
    role: rtdbUserData.role === 'staff' ? 'guru' : rtdbUserData.role,
    jabatan: rtdbUserData.position,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }, { merge: true });
};
```

### **2. Periodic Sync Check**
```typescript
// Check setiap 5 menit untuk sync yang terlewat
setInterval(async () => {
  if (currentUser) {
    await syncUserToFirestore(currentUser, userData);
  }
}, 5 * 60 * 1000);
```

## 📈 **PERFORMANCE OPTIMIZATION**

### **1. Caching User Data**
```typescript
// Cache user data untuk mengurangi Firestore reads
let userCache: { [key: string]: UserData } = {};

export const getUserData = async (userId: string): Promise<UserData | null> => {
  if (userCache[userId]) {
    return userCache[userId];
  }
  
  const userRef = doc(firestore, 'users', userId);
  const userSnap = await getDoc(userRef);
  
  if (userSnap.exists()) {
    const data = userSnap.data() as UserData;
    userCache[userId] = data;
    return data;
  }
  
  return null;
};
```

### **2. Batch Operations**
```typescript
// Gunakan batch untuk multiple writes
import { writeBatch } from 'firebase/firestore';

const batch = writeBatch(firestore);

// Add multiple operations
batch.set(doc1, data1);
batch.update(doc2, data2);
batch.delete(doc3);

await batch.commit();
```

## 🎯 **NEXT STEPS SETELAH INTEGRASI**

1. **User Training**: Training untuk guru dan admin
2. **Data Migration**: Import data existing ke Firestore
3. **Performance Monitoring**: Monitor usage patterns
4. **Feature Enhancement**: Tambahkan fitur berdasarkan feedback

## 📞 **SUPPORT**

Jika ada masalah dengan integrasi:
1. Check console logs untuk error messages
2. Verifikasi Firestore rules
3. Test dengan user yang berbeda roles
4. Hubungi tim developer untuk assistance

---

**✅ INTEGRASI SELESAI!** Sistem Absen Tahsin - Kegiatan PTK sekarang terintegrasi penuh dengan authentication system App iCenter.