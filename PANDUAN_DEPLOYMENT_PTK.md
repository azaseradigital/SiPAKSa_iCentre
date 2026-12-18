# 🚀 PANDUAN DEPLOYMENT SISTEM ABSEN TAHISN - KEGIATAN PTK KE APP ICENTER

## 🎯 **Overview**
Panduan ini menjelaskan langkah-langkah untuk mendeploy sistem Absen Tahsin - Kegiatan PTK ke App iCenter production environment.

## 📋 **PREDEPLOYMENT CHECKLIST**

### **✅ System Requirements**
- [ ] Node.js v18+ terinstall
- [ ] Firebase CLI terinstall (`npm install -g firebase-tools`)
- [ ] Git terinstall untuk version control
- [ ] Access ke Firebase Console project `icentre-attauhid`
- [ ] Access ke hosting environment App iCenter

### **✅ Code Quality Checks**
- [ ] Semua TypeScript errors fixed
- [ ] ESLint warnings addressed
- [ ] Build process successful (`npm run build`)
- [ ] Unit tests passing (`npm test` jika ada)
- [ ] Integration tests completed

### **✅ Data Migration Prepared**
- [ ] Backup existing data (jika ada migration)
- [ ] Migration scripts ready
- [ ] Rollback plan prepared

## 🔧 **DEPLOYMENT STEPS**

### **STEP 1: Environment Preparation**

#### **1.1 Update Environment Variables**
```bash
# File: .env.production
VITE_FIREBASE_API_KEY=AIzaSyBen3fbdb2bXkW17YQJG92xA8_LACkShcM
VITE_FIREBASE_AUTH_DOMAIN=icentre-attauhid.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=icentre-attauhid
VITE_FIREBASE_STORAGE_BUCKET=icentre-attauhid.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=830687096074
VITE_FIREBASE_APP_ID=1:830687096074:web:728f435af14e3ba5f69ef3
VITE_FIREBASE_MEASUREMENT_ID=G-C6WR7X056V
```

#### **1.2 Build Production Version**
```bash
# Clean previous builds
rm -rf dist
rm -rf .next

# Install dependencies
npm ci --only=production

# Build production bundle
npm run build

# Verify build output
ls -la dist/
```

**Expected Output:**
```
dist/
├── index.html
├── assets/
│   ├── index-[hash].js
│   ├── index-[hash].css
│   └── ...
└── ...
```

### **STEP 2: Firebase Deployment**

#### **2.1 Login to Firebase**
```bash
# Login (jika belum)
firebase login

# Verify project
firebase use icentre-attauhid

# List available projects
firebase projects:list
```

#### **2.2 Deploy Firestore Rules**
```bash
# Deploy security rules
firebase deploy --only firestore:rules

# Expected output:
# ✔  firestore: rules file firestore.rules compiled successfully
# i  firestore: deploying rules
# ✔  firestore: released rules firebase.firestore
```

#### **2.3 Deploy Firebase Functions (Opsional)**
```bash
# Navigate ke functions directory
cd absen-tahsin-ptk-firebase/functions

# Install dependencies
npm install

# Deploy functions
firebase deploy --only functions

# Kembali ke root
cd ../..
```

#### **2.4 Deploy Hosting**
```bash
# Deploy ke Firebase Hosting
firebase deploy --only hosting

# Expected output:
# ✔  hosting[icentre-attauhid]: file upload complete
# i  hosting[icentre-attauhid]: finalizing version...
# ✔  hosting[icentre-attauhid]: version finalized
# i  hosting[icentre-attauhid]: releasing new version...
# ✔  hosting[icentre-attauhid]: release complete

# Get deployment URL
firebase hosting:channel:list
```

### **STEP 3: App iCenter Integration**

#### **3.1 Update App.tsx Routes**
Pastikan routes sudah ditambahkan:
```typescript
// File: src/App.tsx
<Route path="/absen-ptk" element={<AbsenPtkPage />} />
<Route path="/absen-ptk-dashboard" element={<AbsenPtkDashboardPage />} />
```

#### **3.2 Update Menu Configuration**
Pastikan menu items sudah ditambahkan:
```typescript
// File: src/config/menuConfig.ts
{
  icon: BookOpenCheck,
  label: 'Absen Tahsin - Kegiatan PTK',
  color: 'bg-purple-500',
  isNew: true,
  category: 'kepegawaian',
  route: '/absen-ptk',
  permission: 'all'
},
{
  icon: CalendarCheck,
  label: 'Dashboard Absensi PTK',
  color: 'bg-indigo-500',
  isNew: true,
  category: 'kepegawaian',
  route: '/absen-ptk-dashboard',
  permission: 'admin' // Hanya admin yang bisa akses
}
```

#### **3.3 Build & Deploy App iCenter**
```bash
# Build App iCenter
npm run build

# Deploy ke hosting target
# (Proses ini tergantung pada deployment setup App iCenter)
```

### **STEP 4: Database Migration**

#### **4.1 Migrate Existing Data (Jika Ada)**
```bash
# Jalankan migration script
node scripts/setup-firestore-ptk.js

# Expected output:
# 🚀 Memulai setup Firestore database untuk Absen Tahsin - Kegiatan PTK...
# 📁 Setup collection: users
#   ✅ Created: guru001
#   ✅ Created: guru002
#   ✅ Created: admin001
# 📁 Setup collection: kegiatan
#   ✅ Created: keg001
#   ✅ Created: keg002
#   ✅ Created: keg003
#   ✅ Created: keg004
# 📁 Setup collection: absensi
#   ✅ Created: [auto-id-1]
#   ✅ Created: [auto-id-2]
# 📁 Setup collection: settings
#   ✅ Created: [auto-id-1]
#   ✅ Created: [auto-id-2]
#   ✅ Created: [auto-id-3]
# 🎉 Setup database selesai!
```

#### **4.2 Verify Data Integrity**
```javascript
// Test di Firebase Console atau dengan script
// File: scripts/verify-data.js
const verifyCollections = async () => {
  const collections = ['users', 'kegiatan', 'absensi', 'settings'];
  
  for (const col of collections) {
    const snapshot = await db.collection(col).get();
    console.log(`${col}: ${snapshot.size} documents`);
    
    // Sample data check
    if (snapshot.size > 0) {
      const firstDoc = snapshot.docs[0].data();
      console.log(`  Sample: ${JSON.stringify(firstDoc).substring(0, 100)}...`);
    }
  }
};
```

### **STEP 5: Post-deployment Verification**

#### **5.1 Smoke Tests**
```bash
# Test URLs accessibility
curl -I https://icentre-attauhid.web.app/absen-ptk
curl -I https://icentre-attauhid.web.app/absen-ptk-dashboard

# Expected: HTTP 200 OK
```

#### **5.2 Functional Tests**
Test dengan user berbeda:

1. **Guru User:**
   ```bash
   # Test login & form submission
   # Expected: Bisa submit absensi, hanya lihat data sendiri
   ```

2. **Admin User:**
   ```bash
   # Test dashboard access
   # Expected: Bisa lihat semua data, export, manage kegiatan
   ```

3. **Viewer User:**
   ```bash
   # Test access restrictions
   # Expected: Tidak bisa akses absensi/dashboard
   ```

#### **5.3 Performance Tests**
```bash
# Test page load times
# Use tools: Lighthouse, PageSpeed Insights

# Expected metrics:
# - First Contentful Paint: < 2s
# - Time to Interactive: < 3s
# - Total Blocking Time: < 200ms
```

## 🔒 **SECURITY DEPLOYMENT**

### **Security Rules Verification**
```bash
# Test Firestore rules
firebase firestore:rules:test firestore.rules

# Expected: All tests pass
```

### **SSL/TLS Verification**
```bash
# Check SSL certificate
openssl s_client -connect icentre-attauhid.web.app:443

# Expected: Valid certificate, no warnings
```

### **CORS Configuration**
```javascript
// Verify CORS settings di Firebase Functions
const cors = require('cors')({ origin: true });
```

## 📊 **MONITORING SETUP**

### **6.1 Firebase Analytics**
```typescript
// Enable analytics tracking
import { getAnalytics, logEvent } from "firebase/analytics";

const analytics = getAnalytics(app);
logEvent(analytics, 'page_view', {
  page_title: 'Absen PTK',
  page_location: window.location.href
});
```

### **6.2 Error Tracking**
```typescript
// Setup error logging
import { getPerformance, trace } from "firebase/performance";

const perf = getPerformance(app);
const t = trace(perf, 'absensi_submission');
t.start();
// ... operation
t.stop();
```

### **6.3 Usage Metrics**
Monitor metrics:
- [ ] Daily active users
- [ ] Absensi submissions per day
- [ ] Dashboard access frequency
- [ ] Export operations count

## 🔄 **ROLLBACK PROCEDURE**

### **7.1 Code Rollback**
```bash
# Jika menggunakan Git
git log --oneline -5
git checkout <previous-commit-hash>

# Rebuild dan redeploy
npm run build
firebase deploy --only hosting
```

### **7.2 Database Rollback**
```bash
# Restore dari backup
# File: scripts/restore-backup.js
const restoreBackup = async (backupFile) => {
  const backupData = require(backupFile);
  
  for (const [collectionName, documents] of Object.entries(backupData)) {
    for (const docData of documents) {
      await db.collection(collectionName).doc(docData.id).set(docData);
    }
  }
};
```

### **7.3 Configuration Rollback**
```bash
# Revert environment variables
cp .env.backup .env.production

# Revert Firebase rules
cp firestore.rules.backup firestore.rules
firebase deploy --only firestore:rules
```

## 📈 **POST-DEPLOYMENT ACTIVITIES**

### **8.1 User Training**
**Schedule training sessions:**
- [ ] Admin training: Dashboard, export, settings management
- [ ] Guru training: Form submission, view own data
- [ ] IT support training: Troubleshooting, user management

**Training materials:**
- [ ] User manual PDF
- [ ] Video tutorials
- [ ] FAQ document

### **8.2 Documentation Update**
Update documentation:
- [ ] Update README dengan deployment info
- [ ] Update troubleshooting guide
- [ ] Update API documentation (jika ada)

### **8.3 Support Channel Setup**
Setup support channels:
- [ ] Email support: absen-ptk@icentre.com
- [ ] Help desk ticketing system
- [ ] User feedback form

## 🚨 **EMERGENCY PROCEDURES**

### **9.1 System Down**
**Immediate actions:**
1. Check Firebase Console status
2. Check hosting deployment
3. Check domain DNS
4. Rollback ke stable version

**Communication:**
- Notify stakeholders immediately
- Provide estimated recovery time
- Regular status updates

### **9.2 Data Corruption**
**Recovery steps:**
1. Stop all write operations
2. Restore dari latest backup
3. Verify data integrity
4. Resume operations

### **9.3 Security Breach**
**Response protocol:**
1. Isolate affected systems
2. Change all access credentials
3. Audit logs for suspicious activities
4. Notify security team

## 📋 **DEPLOYMENT SIGN-OFF**

### **10.1 Deployment Checklist**
- [ ] Code deployed to production
- [ ] Database migrated successfully
- [ ] Security rules applied
- [ ] SSL certificates valid
- [ ] Monitoring configured
- [ ] Backup system operational
- [ ] Rollback plan documented
- [ ] Support channels established

### **10.2 Stakeholder Sign-off**
**Required approvals:**
- [ ] Technical Lead
- [ ] Product Owner
- [ ] Security Officer
- [ ] Operations Manager

### **10.3 Handover Documentation**
**Deliverables:**
- [ ] Deployment report
- [ ] System architecture diagram
- [ ] Support procedures
- [ ] Contact list

## 📞 **POST-DEPLOYMENT SUPPORT**

### **Support Levels:**
- **Level 1**: User support (password reset, basic usage)
- **Level 2**: Technical support (bugs, performance issues)
- **Level 3**: Developer support (system enhancements)

### **On-call Schedule:**
- Weekdays: 08:00 - 17:00 (IT support)
- Weekends: Emergency only
- Holidays: Emergency only

### **Escalation Path:**
1. User → Help Desk
2. Help Desk → IT Support
3. IT Support → Developer Team
4. Developer Team → System Architect

## 📊 **PERFORMANCE BASELINE**

### **Acceptable Metrics:**
- Page load time: < 3 seconds
- Form submission: < 2 seconds
- Dashboard load: < 5 seconds (with 1000+ records)
- API response: < 1 second

### **Monitoring Thresholds:**
- Alert jika: Load time > 5 seconds
- Critical jika: System unavailable > 5 minutes
- Emergency jika: Data loss detected

## 🎯 **GO-LIVE ANNOUNCEMENT**

### **Communication Plan:**
1. **Pre-announcement** (1 week before):
   - Email to all users
   - Post di internal portal

2. **Go-live announcement**:
   - Official email announcement
   - Social media post (jika applicable)
   - Team meeting announcement

3. **Post-launch follow-up**:
   - Weekly status updates (first month)
   - User feedback collection
   - Performance report

### **Success Criteria:**
- [ ] 95% of users can access system
- [ ] < 5% error rate on form submissions
- [ ] Average load time < 3 seconds
- [ ] No critical security issues

---

**🚀 DEPLOYMENT SELESAI!** Sistem Absen Tahsin - Kegiatan PTK sekarang live di App iCenter production environment.