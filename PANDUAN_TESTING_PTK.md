# 🧪 PANDUAN TESTING END-TO-END SISTEM ABSEN TAHISN - KEGIATAN PTK

## 🎯 **Overview**
Panduan ini menjelaskan prosedur testing menyeluruh untuk memastikan sistem Absen Tahsin - Kegiatan PTK berfungsi dengan baik sebelum deployment.

## 📋 **CHECKLIST TESTING**

### **✅ Prasyarat Testing**
- [ ] Firebase project `icentre-attauhid` aktif
- [ ] Firestore database sudah setup dengan collections: `users`, `kegiatan`, `absensi`, `settings`
- [ ] Security rules sudah di-deploy
- [ ] App iCenter berjalan di localhost
- [ ] User test accounts sudah dibuat

### **✅ Test Accounts**
Buat minimal 3 user untuk testing:
1. **Guru Test** (role: `guru`)
   - Email: `guru.test@icentre.com`
   - Password: `Test123!`
   - Position: `Guru Tahsin`

2. **Admin Test** (role: `admin`)
   - Email: `admin.test@icentre.com`
   - Password: `Admin123!`
   - Position: `Admin Sistem`

3. **Viewer Test** (role: `viewer`)
   - Email: `viewer.test@icentre.com`
   - Password: `Viewer123!`
   - Position: `Viewer Only`

## 🔧 **TESTING SETUP**

### **1. Setup Local Environment**
```bash
# Clone/update project
cd d:\DATA\PROJEK\icentre attauhid

# Install dependencies
npm install

# Start development server
npm run dev
```

### **2. Verify Firebase Connection**
```javascript
// Test di browser console
import { auth, firestore } from './src/firebase-config';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, getDocs } from 'firebase/firestore';

// Test auth connection
onAuthStateChanged(auth, (user) => {
  console.log('Auth connection:', user ? 'Connected' : 'Not connected');
});

// Test Firestore connection
async function testFirestore() {
  try {
    const querySnapshot = await getDocs(collection(firestore, 'users'));
    console.log('Firestore connection:', 'Connected');
    console.log('Users count:', querySnapshot.size);
  } catch (error) {
    console.error('Firestore connection error:', error);
  }
}
testFirestore();
```

## 🚀 **TEST SCENARIOS**

### **SCENARIO 1: AUTHENTICATION & AUTHORIZATION**

#### **Test 1.1: Login dengan User Berbeda**
```javascript
// Expected Results:
// - Guru: Bisa akses /absen-ptk, tidak bisa akses admin features
// - Admin: Bisa akses semua halaman
// - Viewer: Tidak bisa akses /absen-ptk atau /absen-ptk-dashboard
```

**Steps:**
1. Logout dari semua session
2. Login dengan `guru.test@icentre.com`
3. Verifikasi:
   - [ ] Redirect ke halaman utama
   - [ ] Menu "Absen Tahsin - Kegiatan PTK" muncul
   - [ ] Bisa akses `/absen-ptk`
   - [ ] Tidak bisa akses `/absen-ptk-dashboard` (jika role bukan admin)

4. Logout
5. Login dengan `admin.test@icentre.com`
6. Verifikasi:
   - [ ] Bisa akses `/absen-ptk`
   - [ ] Bisa akses `/absen-ptk-dashboard`
   - [ ] Bisa melihat semua data

7. Logout
8. Login dengan `viewer.test@icentre.com`
9. Verifikasi:
   - [ ] Tidak bisa akses `/absen-ptk`
   - [ ] Tidak bisa akses `/absen-ptk-dashboard`
   - [ ] Mendapatkan "Access Denied" message

#### **Test 1.2: Auto-sync User ke Firestore**
**Steps:**
1. Login dengan user baru yang belum ada di Firestore
2. Check Firestore console:
   - [ ] Collection `users` memiliki document dengan UID user
   - [ ] Data sesuai dengan RTDB user data
   - [ ] Fields: `uid`, `email`, `displayName`, `role`, `jabatan`, `createdAt`, `updatedAt`

### **SCENARIO 2: ABSENSI FORM OPERATIONS**

#### **Test 2.1: Submit Absensi Tahsin**
**Steps:**
1. Login sebagai guru
2. Akses `/absen-ptk`
3. Pilih tab "Tahsin"
4. Isi form:
   - Nama Guru: (auto-filled dari auth)
   - Jabatan: (auto-filled dari auth)
   - Kegiatan: Pilih "Tahsin Al-Quran Level 1"
   - Tanggal: Pilih hari ini
   - Waktu: "08:00"
   - Status: "Hadir"
   - Keterangan: "Test absensi tahsin"

5. Click "Submit Absensi"
6. Verifikasi:
   - [ ] Success message muncul
   - [ ] Form reset ke default
   - [ ] Data muncul di "Recent Absensi" section
   - [ ] Data tersimpan di Firestore collection `absensi`

#### **Test 2.2: Submit Absensi PTK**
**Steps:**
1. Di halaman yang sama, pilih tab "PTK"
2. Isi form:
   - Kegiatan: Pilih "Workshop Metodologi Pengajaran"
   - Tanggal: Pilih hari ini
   - Waktu: "10:00"
   - Status: "Hadir"
   - Keterangan: "Test absensi PTK"

3. Click "Submit Absensi"
4. Verifikasi:
   - [ ] Success message muncul
   - [ ] Data tersimpan dengan kategori `ptk`

#### **Test 2.3: Submit dengan Status Berbeda**
**Test cases:**
- [ ] Status: "Izin" dengan keterangan "Sakit keluarga"
- [ ] Status: "Sakit" dengan keterangan "Demam tinggi"
- [ ] Status: "Alpha" dengan keterangan kosong

#### **Test 2.4: Validation Errors**
**Test invalid inputs:**
- [ ] Kosongkan required fields → Error message
- [ ] Pilih tanggal di masa depan → Error message
- [ ] Input waktu invalid format → Error message

### **SCENARIO 3: DASHBOARD OPERATIONS**

#### **Test 3.1: Dashboard Statistics (Admin)**
**Steps:**
1. Login sebagai admin
2. Akses `/absen-ptk-dashboard`
3. Verifikasi:
   - [ ] Title "Absen-Kegiatan-PTK" muncul
   - [ ] Statistik cards menampilkan data: Total, Hadir, Izin, Sakit, Alpha
   - [ ] Charts menampilkan data: Monthly trends, Status distribution
   - [ ] Recent activity table menampilkan 10 data terbaru

#### **Test 3.2: Dashboard Filtering**
**Test filters:**
- [ ] Date range: Pilih minggu ini vs bulan ini
- [ ] Status filter: Filter hanya "Hadir"
- [ ] Kategori filter: Filter hanya "tahsin"
- [ ] Guru filter: Filter berdasarkan guru tertentu
- [ ] Multiple filters: Date range + Status + Kategori

#### **Test 3.3: Dashboard Export**
**Test export formats:**
- [ ] Export to CSV: Download file dengan format .csv
- [ ] Export to PDF: Download file dengan format .pdf
- [ ] Export to Excel: Download file dengan format .xlsx
- [ ] Export dengan filter: Export hanya data yang difilter

#### **Test 3.4: Dashboard Permissions**
**Test access control:**
- [ ] Guru login → Dashboard hanya menampilkan data sendiri
- [ ] Admin login → Dashboard menampilkan semua data
- [ ] Viewer login → Tidak bisa akses dashboard

### **SCENARIO 4: DATA MANAGEMENT**

#### **Test 4.1: CRUD Operations - Kegiatan**
**Steps (Admin only):**
1. Login sebagai admin
2. Akses dashboard
3. Test:
   - [ ] Add new kegiatan: "Tahsin Al-Quran Level 3"
   - [ ] Update existing kegiatan: Ubah nama
   - [ ] Deactivate kegiatan: Set `aktif` ke false
   - [ ] Reactivate kegiatan: Set `aktif` ke true

#### **Test 4.2: Data Integrity**
**Verify:**
- [ ] Absensi data memiliki referensi valid ke `users` collection
- [ ] Absensi data memiliki referensi valid ke `kegiatan` collection
- [ ] Timestamps konsisten: `createdAt` ≤ `updatedAt`
- [ ] Required fields tidak null

#### **Test 4.3: Bulk Operations**
**Test:**
- [ ] Submit multiple absensi dalam waktu singkat
- [ ] Export large dataset (>100 records)
- [ ] Apply complex filters dengan banyak data

### **SCENARIO 5: REAL-TIME UPDATES**

#### **Test 5.1: Live Dashboard Updates**
**Steps:**
1. Buka dashboard di dua browser/tab berbeda
2. Di tab 1 (admin), submit absensi baru
3. Di tab 2, verifikasi:
   - [ ] Statistics update otomatis
   - [ ] Recent activity table update
   - [ ] Charts refresh dengan data baru

#### **Test 5.2: Concurrent Operations**
**Test:**
- [ ] Dua user submit absensi secara bersamaan
- [ ] Admin update kegiatan while guru submit absensi
- [ ] Multiple exports secara bersamaan

### **SCENARIO 6: ERROR HANDLING & EDGE CASES**

#### **Test 6.1: Network Issues**
**Simulate:**
- [ ] Submit absensi saat offline → Error message
- [ ] Go online setelah offline → Data sync otomatis
- [ ] Slow network → Loading indicators muncul

#### **Test 6.2: Invalid States**
**Test:**
- [ ] User dihapus dari RTDB tapi masih ada di Firestore
- [ ] Kegiatan dihapus tapi masih direferensi di absensi
- [ ] Invalid date/time values

#### **Test 6.3: Security Tests**
**Test unauthorized access:**
- [ ] Direct API calls tanpa authentication
- [ ] Manipulate Firestore data dari client
- [ ] Access data user lain

## 📊 **PERFORMANCE TESTING**

### **Test 7.1: Load Testing**
**Metrics to monitor:**
- [ ] Page load time: < 3 detik
- [ ] Form submission: < 2 detik
- [ ] Dashboard load dengan 1000+ records: < 5 detik
- [ ] Export large dataset: < 10 detik

### **Test 7.2: Memory Usage**
**Monitor:**
- [ ] Memory leak setelah prolonged use
- [ ] Large dataset handling
- [ ] Multiple tab operations

### **Test 7.3: Mobile Performance**
**Test di devices:**
- [ ] Smartphone (iOS/Android)
- [ ] Tablet
- [ ] Responsive design di berbagai screen sizes

## 🔒 **SECURITY TESTING**

### **Test 8.1: Authentication Bypass**
**Attempt:**
- [ ] Access protected routes tanpa login
- [ ] Manipulate JWT tokens
- [ ] Session hijacking attempts

### **Test 8.2: Data Privacy**
**Verify:**
- [ ] Guru hanya bisa melihat data sendiri
- [ ] Sensitive data tidak exposed di client
- [ ] Proper data encryption in transit

### **Test 8.3: Input Validation**
**Test malicious inputs:**
- [ ] SQL injection attempts
- [ ] XSS attacks
- [ ] Path traversal attempts

## 📱 **USER EXPERIENCE TESTING**

### **Test 9.1: Usability**
**Evaluate:**
- [ ] Intuitive navigation
- [ ] Clear error messages
- [ ] Helpful tooltips
- [ ] Consistent UI patterns

### **Test 9.2: Accessibility**
**Check:**
- [ ] Screen reader compatibility
- [ ] Keyboard navigation
- [ ] Color contrast ratios
- [ ] ARIA labels

### **Test 9.3: Cross-browser Compatibility**
**Test di:**
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)

## 📈 **REPORTING & METRICS**

### **Test 10.1: Analytics Integration**
**Verify:**
- [ ] User actions tracked
- [ ] Error logging
- [ ] Performance metrics collection

### **Test 10.2: Audit Trail**
**Check:**
- [ ] All operations logged
- [ ] User attribution correct
- [ ] Timestamps accurate

## 🚨 **DISASTER RECOVERY TESTING**

### **Test 11.1: Backup & Restore**
**Procedure:**
1. Backup Firestore data
2. Simulate data loss
3. Restore dari backup
4. Verify data integrity

### **Test 11.2: Rollback Procedures**
**Test:**
- [ ] Rollback code changes
- [ ] Database schema rollback
- [ ] Configuration rollback

## 📋 **TEST EXECUTION CHECKLIST**

### **Pre-test Setup**
- [ ] Backup existing data
- [ ] Notify stakeholders
- [ ] Prepare test environment
- [ ] Create test data

### **During Testing**
- [ ] Document semua test cases
- [ ] Record bugs/issues
- [ ] Monitor system performance
- [ ] Collect user feedback

### **Post-test Activities**
- [ ] Analyze test results
- [ ] Prioritize bug fixes
- [ ] Update documentation
- [ ] Plan deployment

## 🐛 **BUG REPORTING TEMPLATE**

```markdown
## Bug Report

### Description
[Clear description of the bug]

### Steps to Reproduce
1. [Step 1]
2. [Step 2]
3. [Step 3]

### Expected Behavior
[What should happen]

### Actual Behavior
[What actually happens]

### Environment
- Browser: [e.g., Chrome 120]
- OS: [e.g., Windows 11]
- App Version: [e.g., 1.0.0]

### Screenshots/Logs
[Attach relevant screenshots or console logs]

### Severity
[Critical/High/Medium/Low]

### Additional Context
[Any other relevant information]
```

## 🎯 **ACCEPTANCE CRITERIA**

### **Must Have**
- [ ] User bisa login dengan credentials valid
- [ ] Role-based access control berfungsi
- [ ] Form absensi bisa di-submit dengan data valid
- [ ] Dashboard menampilkan data sesuai permissions
- [ ] Export functionality bekerja
- [ ] Real-time updates berfungsi

### **Should Have**
- [ ] Responsive design di semua devices
- [ ] Performance acceptable (< 3s load time)
- [ ] Error messages helpful
- [ ] Data integrity maintained

### **Could Have**
- [ ] Advanced filtering options
- [ ] Bulk operations
- [ ] Custom reporting

### **Won't Have**
- [ ] Offline mode full functionality
- [ ] Multi-language support
- [ ] Advanced analytics

## 📞 **SUPPORT & ESCALATION**

### **Level 1: Self-service**
- Documentation
- FAQ
- Troubleshooting guides

### **Level 2: IT Support**
- Email support
- Chat support
- Phone support

### **Level 3: Developer Support**
- Bug fixes
- Feature requests
- System enhancements

---

**✅ TESTING SELESAI!** Sistem siap untuk deployment setelah semua test cases pass.