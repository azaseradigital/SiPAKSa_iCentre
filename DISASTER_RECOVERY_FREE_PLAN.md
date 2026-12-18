# 🆓 DISASTER RECOVERY PLAN - Firebase Free Plan

## 🎯 **SOLUSI UNTUK FIREBASE FREE PLAN**

### 1. **BACKUP MANUAL HARIAN** ⭐ PRIORITAS TERTINGGI
```bash
# Jalankan setiap hari jam 2 pagi
cd firebase-backup
node scheduled-backup.js

# Atau buat shortcut desktop untuk backup 1-click
```

**Setup Windows Task Scheduler:**
1. Buka Task Scheduler
2. Create Task → "SiPAKSa Daily Backup"
3. Trigger: Daily 2:00 AM
4. Action: `node C:\path\to\firebase-backup\scheduled-backup.js`

### 2. **SOFT DELETE UNIVERSAL** ⭐ CRITICAL
```javascript
// Update semua form delete dengan soft delete
const softDeleteData = {
  isDeleted: true,
  deletedAt: new Date(),
  deletedBy: currentUser.uid,
  deletedByName: currentUser.name,
  deleteReason: reason // optional
};

// Jangan gunakan .delete(), gunakan .update()
await doc.ref.update(softDeleteData);
```

### 3. **GOOGLE DRIVE BACKUP** 💾 GRATIS & UNLIMITED
```javascript
// Export to Google Drive setiap backup
const { google } = require('googleapis');

async function uploadToGoogleDrive(filePath) {
  // Upload backup file ke Google Drive
  // 15GB gratis storage
}
```

### 4. **LOCAL BACKUP + CLOUD SYNC** 
- Backup lokal di komputer admin
- Sync otomatis ke Google Drive/OneDrive
- Duplikasi ke USB/external storage

### 5. **SIMPLE AUDIT LOG** 
```javascript
// Simpan log penting ke collection 'audit_logs'
const auditLog = {
  action: 'DELETE_STUDENT',
  userId: user.uid,
  timestamp: new Date(),
  details: { studentId, studentName },
  userAgent: navigator.userAgent
};

// Quota friendly - batch multiple logs
```

## 🛠️ **IMPLEMENTASI MUDAH (FREE)**

### **Option 1: Manual Backup (5 menit setup)**
```bash
# Buat batch file Windows
@echo off
cd /d "C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup"
node scheduled-backup.js
pause
```

Simpan sebagai `backup-sipaksa.bat`, jalankan setiap hari.

### **Option 2: Browser Extension Backup**
- Tambahkan button "Export Data" di dashboard
- Download JSON file langsung dari browser
- Simpan ke Google Drive manual

### **Option 3: WhatsApp Bot Reminder**
```javascript
// Kirim reminder WhatsApp untuk backup manual
// Gunakan WhatsApp Web API (gratis)
```

## 📊 **MONITORING QUOTA FIREBASE**

### **Cek Usage Harian:**
```javascript
// Di dashboard admin, tampilkan:
- Reads today: X / 50,000
- Writes today: Y / 20,000  
- Storage: Z MB / 1024 MB

// Alert jika > 80% quota
```

### **Optimasi Quota:**
1. **Batch Operations** - Group multiple writes
2. **Local Cache** - Reduce reads
3. **Efficient Queries** - Avoid unnecessary reads
4. **Pagination** - Limit results per page

## 🔥 **IMPLEMENTASI SEGERA (HARI INI)**

### **1. Tambah Soft Delete ke Forms (30 menit)**
```javascript
// Di setiap form delete, ganti:
// await deleteDoc(doc.ref); ❌

// Dengan:
await updateDoc(doc.ref, {
  isDeleted: true,
  deletedAt: new Date(),
  deletedBy: user.uid
}); ✅
```

### **2. Setup Manual Backup (15 menit)**
```bash
# Test backup sekarang
cd firebase-backup
node scheduled-backup.js

# Cek hasil di folder backups/
```

### **3. Setup Windows Task (10 menit)**
1. Win+R → `taskschd.msc`
2. Create Basic Task
3. Daily 2:00 AM  
4. Start Program: `node`
5. Arguments: `C:\path\to\scheduled-backup.js`

### **4. Google Drive Integration (20 menit)**
```bash
npm install googleapis
# Setup Google Drive API
# Auto-upload backup files
```

## 💰 **COST BREAKDOWN (FREE PLAN)**

**What's FREE:**
- ✅ Firebase Firestore: 50k reads, 20k writes/day
- ✅ Google Drive: 15GB storage
- ✅ Manual backup scripts
- ✅ Local storage unlimited
- ✅ Windows Task Scheduler

**Minimal Cost Options:**
- Google Drive 100GB: $2/month
- External HDD 1TB: $50 one-time
- Cloud VPS for automation: $5/month

## 🚨 **EMERGENCY PROCEDURES**

### **If Data Lost:**
1. **STOP all operations immediately**
2. Check latest backup in `firebase-backup/backups/`
3. Run: `node scheduled-backup.js --restore YYYY-MM-DD`
4. Verify data integrity
5. Resume operations

### **If Quota Exceeded:**
1. Wait until next day (quota resets)
2. Use backup/restore from local files
3. Upgrade to Blaze plan if critical

### **If Script Fails:**
1. Check `serviceAccountKey.json` exists
2. Verify internet connection
3. Check Firebase project status
4. Run backup manually from different computer

## 📋 **DAILY CHECKLIST**

**Morning (5 menit):**
- [ ] Cek backup berhasil (lihat timestamp file)
- [ ] Cek Firebase quota usage
- [ ] Verify Google Drive sync

**Evening (2 menit):**
- [ ] Manual backup jika quota cukup
- [ ] Copy backup file ke USB/external

**Weekly (10 menit):**
- [ ] Test restore dari backup terbaru
- [ ] Cleanup backup files lama (>30 hari)
- [ ] Verify all systems working

## 🎯 **SUCCESS METRICS**

- ✅ **Zero data loss** dalam 3 bulan terakhir
- ✅ **Daily backup** success rate > 95%
- ✅ **Recovery time** < 2 jam jika ada masalah
- ✅ **Quota usage** < 80% per hari

## 📞 **SUPPORT**

**Self-Help:**
1. Cek log error di console
2. Restart backup script
3. Verify Firebase keys
4. Check internet connection

**Escalation:**
- Technical Issue: Check documentation
- Data Recovery: Use latest backup
- Critical Error: Upgrade to paid plan

## 💡 **UPGRADE TRIGGER**

**Consider Paid Plan When:**
- Daily users > 100
- Data size > 500MB  
- Need real-time backup
- Business critical operations
- 24/7 availability required

**Firebase Blaze Plan Benefits:**
- Unlimited quota
- Cloud Functions
- Automated backups
- Better performance
- Priority support