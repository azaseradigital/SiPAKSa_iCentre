# 🕐 Windows Task Scheduler Setup - SiPAKSa Backup

## 📋 **PANDUAN SETUP OTOMATISASI BACKUP**

### **Langkah 1: Buka Task Scheduler**
1. Tekan `Win + R`, ketik `taskschd.msc`
2. Atau cari "Task Scheduler" di Start Menu
3. Klik "Create Basic Task..." di panel kanan

### **Langkah 2: Konfigurasi Basic Task**

#### **General Tab:**
- **Name:** `SiPAKSa Daily Backup`
- **Description:** `Backup otomatis harian untuk database SiPAKSa ke folder lokal`
- **Security Options:**
  - ✅ Run only when user is logged on
  - ✅ Run with highest privileges

#### **Trigger Tab:**
- **Begin the task:** `On a schedule`
- **Settings:** `Daily`
- **Start date:** Hari ini
- **Start time:** `02:00:00` (2 pagi)
- **Recur every:** `1 days`
- ✅ **Enabled**

#### **Actions Tab:**
- **Action:** `Start a program`
- **Program/script:** `C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup\run-backup.bat`
- **Start in (optional):** `C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup`

#### **Conditions Tab:**
- ✅ **Start the task only if the computer is on AC power**
- ✅ **Wake the computer to run this task**
- ❌ Start only if the following network connection is available

#### **Settings Tab:**
- ✅ **Allow task to be run on demand**
- ✅ **Run task as soon as possible after a scheduled start is missed**
- ✅ **If the running task does not end when requested, force it to stop**
- **Stop the task if it runs longer than:** `30 minutes`
- **If the task is already running, then the following rule applies:** `Do not start a new instance`

### **Langkah 3: Test Manual Execution**

1. Klik kanan pada task yang baru dibuat
2. Pilih "Run"
3. Monitor di Task Scheduler History
4. Check folder backup: `C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup\backups\`

## 🛠️ **TROUBLESHOOTING**

### **Problem: Task tidak jalan**
**Solution:**
```cmd
# Check task status
schtasks /query /tn "SiPAKSa Daily Backup"

# Run manual test
cd C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup
run-backup.bat
```

### **Problem: Node.js not found**
**Solution:** 
- Pastikan Node.js ada di System PATH
- Atau ubah run-backup.bat dengan full path:
```batch
"C:\Program Files\nodejs\node.exe" scheduled-backup.js
```

### **Problem: Backup folder permission**
**Solution:**
```cmd
# Set folder permissions
icacls "C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup\backups" /grant Everyone:(OI)(CI)F
```

## 📊 **MONITORING BACKUP**

### **Check Last Backup:**
```cmd
dir "C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup\backups" /od
```

### **Check Task History:**
1. Buka Task Scheduler
2. Klik pada "SiPAKSa Daily Backup"
3. Tab "History" di bagian bawah

### **Log File (Optional):**
Uncomment baris terakhir di `run-backup.bat` untuk logging:
```batch
echo %date% %time% - Backup completed with exit code %errorlevel% >> backup-log.txt
```

## ⚠️ **IMPORTANT NOTES**

### **Backup Retention:**
- Script otomatis keep 7 hari terakhir
- Backup lama dihapus otomatis
- Total storage ~5-10 MB per hari

### **Backup Location:**
```
C:\Users\Lenovo\dyad-apps\SiPAKSa\firebase-backup\backups\
├── 2024-08-30\
│   ├── students-2024-08-30.json (890 docs)
│   ├── pelanggaran-2024-08-30.json (645 docs)
│   ├── absensi-2024-08-30.json (234 docs)
│   ├── users-2024-08-30.json (12 docs)
│   ├── authorizedStaff-2024-08-30.json (8 docs)
│   ├── violationTypes-2024-08-30.json (15 docs)
│   ├── settings-2024-08-30.json (3 docs)
│   └── notifications-2024-08-30.json (375 docs)
└── backup-summary-2024-08-30.json
```

### **System Requirements:**
- Windows 10/11
- Node.js installed
- Internet connection (untuk Firebase)
- ~100 MB free space (for 7 days retention)

## 🚀 **ADVANCED CONFIGURATION**

### **Multiple Backup Times:**
Create additional tasks for:
- **Morning:** 06:00 (before work starts)
- **Evening:** 18:00 (after work ends)  
- **Night:** 22:00 (before system maintenance)

### **Backup to External Drive:**
Modify `scheduled-backup.js` line 15:
```javascript
// Original
const backupFolder = path.join(__dirname, 'backups', timestamp);

// External drive
const backupFolder = path.join('E:', 'SiPAKSa-Backups', timestamp);
```

### **Email Notifications:**
Add PowerShell email script to `run-backup.bat`:
```batch
REM Send email notification (requires SMTP setup)
powershell -Command "Send-MailMessage -To 'admin@school.edu' -Subject 'SiPAKSa Backup Status' -Body 'Daily backup completed successfully' -SmtpServer 'smtp.gmail.com'"
```

---

**🎯 RESULT:** Backup otomatis setiap hari jam 2 pagi, keep 7 hari, total ~50-70 MB storage usage.