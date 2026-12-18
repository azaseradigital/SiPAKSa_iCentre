# Panduan Sistem Anti-Kecurangan Absensi

## 🎯 **Tujuan**
Mencegah kecurangan absensi di luar lokasi yang ditentukan dengan sistem verifikasi multi-layer.

## 🏗️ **Arsitektur Sistem**

### 1. **Lapisan Verifikasi**
```
┌─────────────────────────────────────────┐
│           ANTI-FRAUD SYSTEM             │
├─────────────────────────────────────────┤
│ 1. Geolocation Verification (30%)       │
│ 2. Timestamp Verification (25%)         │
│ 3. Device Info Verification (20%)       │
│ 4. IP Address Verification (15%)        │
│ 5. Historical Pattern (10%)             │
└─────────────────────────────────────────┘
```

### 2. **Komponen Utama**

#### **A. Interface & Data Models**
```typescript
// KegiatanData dengan konfigurasi lokasi
interface KegiatanData {
  id: string;
  nama: string;
  kategori: 'tahsin' | 'ptk';
  aktif: boolean;
  
  // Konfigurasi lokasi untuk anti-fraud
  locationConfig?: {
    enabled: boolean;
    latitude: number;
    longitude: number;
    radius: number; // dalam meter
    name?: string;
    description?: string;
  };
  
  // Konfigurasi waktu untuk verifikasi
  timeConfig?: {
    allowedHours: {
      startHour: number; // 0-23
      endHour: number;   // 0-23
    };
    allowedDays: number[]; // 0-6 (Minggu-Sabtu)
  };
}

// AbsensiData dengan data verifikasi
interface AbsensiData {
  // ... existing fields
  
  verification?: {
    geolocation?: {
      latitude: number;
      longitude: number;
      accuracy: number;
      timestamp: Timestamp;
    };
    deviceInfo?: {
      userAgent: string;
      platform: string;
      language: string;
      timezone: string;
    };
    ipAddress?: string;
    verificationScore: number; // 0-100
    flags?: string[];
  };
}
```

#### **B. Fungsi Utama**
```typescript
// 1. Submit dengan verifikasi
submitAbsensiWithVerification(
  absensiData: AbsensiInput,
  expectedLocation?: { latitude: number; longitude: number; radius: number }
): Promise<string>

// 2. Kalkulasi score verifikasi
calculateVerificationScore(
  geolocation: any,
  expectedLocation: { latitude: number; longitude: number; radius: number },
  deviceInfo: any,
  submissionTime: Date
): Promise<{ score: number; flags: string[] }>

// 3. Sistem audit trail
logAuditEvent(
  eventType: 'absensi_submission' | 'suspicious_activity' | 'admin_action' | 'system_event',
  userId: string,
  details: any,
  severity: 'low' | 'medium' | 'high'
): Promise<void>
```

## 🔧 **Implementasi**

### **1. Setup Konfigurasi Lokasi**

#### **A. Tambah Konfigurasi ke Kegiatan**
```javascript
// Contoh: Setup lokasi untuk kegiatan Tahsin
const kegiatanData = {
  id: 'tahsin-mingguan',
  nama: 'Tahsin Mingguan',
  kategori: 'tahsin',
  aktif: true,
  locationConfig: {
    enabled: true,
    latitude: -6.2088,   // Koordinat sekolah
    longitude: 106.8456,
    radius: 100,         // 100 meter radius
    name: 'Masjid Sekolah',
    description: 'Lokasi utama kegiatan Tahsin'
  },
  timeConfig: {
    allowedHours: {
      startHour: 7,      // 07:00
      endHour: 17        // 17:00
    },
    allowedDays: [1, 3, 5] // Senin, Rabu, Jumat
  }
};
```

#### **B. Update Konfigurasi Lokasi**
```javascript
// Update lokasi untuk kegiatan yang sudah ada
await updateKegiatanLocationConfig('kegiatan-id-123', {
  enabled: true,
  latitude: -6.2100,
  longitude: 106.8500,
  radius: 150,
  name: 'Aula Utama',
  description: 'Lokasi kegiatan PTK'
});
```

### **2. Penggunaan di Frontend**

#### **A. AbsenPtkPage.tsx**
```typescript
// State untuk verifikasi
const [useVerification, setUseVerification] = useState<boolean>(true);
const [verificationScore, setVerificationScore] = useState<number | null>(null);

// Handle submit dengan verifikasi
const handleSubmitAbsensi = async () => {
  if (useVerification) {
    // Dapatkan lokasi yang diharapkan dari konfigurasi kegiatan
    const expectedLocation = await getExpectedLocationForKegiatan(selectedKegiatanData.id);
    
    // Submit dengan verifikasi
    const absensiId = await submitAbsensiWithVerification(
      absensiData, 
      expectedLocation || undefined
    );
    
    // Tampilkan score verifikasi
    setVerificationScore(85); // Contoh score
  }
};
```

#### **B. UI untuk Kontrol Verifikasi**
```jsx
{/* Toggle untuk verifikasi */}
<div className="flex items-center justify-between">
  <div className="space-y-1">
    <Label className="text-base font-medium">Verifikasi Keamanan</Label>
    <p className="text-sm text-gray-500">
      Aktifkan untuk mencegah kecurangan absensi di luar lokasi
    </p>
  </div>
  <div className="flex items-center space-x-2">
    <Label htmlFor="verification-toggle" className="text-sm">
      {useVerification ? 'Aktif' : 'Nonaktif'}
    </Label>
    {/* Toggle switch */}
  </div>
</div>
```

### **3. Sistem Audit Trail**

#### **A. Logging Events**
```typescript
// Contoh: Log absensi submission
await logAuditEvent(
  'absensi_submission',
  userId,
  {
    absensiId: 'absensi-123',
    kegiatanId: 'kegiatan-456',
    verificationScore: 85,
    flags: []
  },
  'low'
);

// Contoh: Log suspicious activity
await logAuditEvent(
  'suspicious_activity',
  userId,
  {
    absensiId: 'absensi-789',
    score: 45,
    flags: ['suspicious_location', 'unusual_time'],
    location: { latitude: -6.3000, longitude: 106.9000 }
  },
  'high'
);
```

#### **B. Query Audit Logs**
```typescript
// Dapatkan aktivitas mencurigakan
const suspiciousActivities = await getSuspiciousActivities(
  startDate,
  endDate,
  50 // limit
);
```

## 🧪 **Testing**

### **1. Test Script**
```bash
# Jalankan test script
node scripts/test-anti-fraud-system.js
```

### **2. Test Scenarios**

#### **A. Valid Absensi**
- **Lokasi**: Dalam radius 100 meter dari sekolah
- **Waktu**: Jam kerja (07:00-17:00)
- **Device**: Browser normal
- **IP**: Public IP normal
- **Expected Score**: 90-100

#### **B. Suspicious Absensi**
- **Lokasi**: Di luar radius (>500 meter)
- **Waktu**: Jam kerja
- **Device**: Browser normal
- **IP**: Public IP normal
- **Expected Score**: 50-70

#### **C. Fraud Attempt**
- **Lokasi**: Tidak ada data GPS
- **Waktu**: Malam hari (22:00)
- **Device**: Headless browser
- **IP**: Private IP (192.168.x.x)
- **Expected Score**: 0-50

## ⚙️ **Konfigurasi**

### **1. Lokasi Default**
```typescript
// Jika tidak ada konfigurasi lokasi untuk kegiatan
const defaultLocation = {
  latitude: -6.2088,   // Jakarta
  longitude: 106.8456,
  radius: 100          // 100 meter
};
```

### **2. Threshold Score**
```typescript
const scoreThresholds = {
  highRisk: 50,    // Score < 50: Risiko tinggi
  mediumRisk: 70,  // Score < 70: Risiko sedang
  lowRisk: 70      // Score >= 70: Risiko rendah
};
```

### **3. Time Configuration**
```typescript
const defaultTimeConfig = {
  allowedHours: {
    startHour: 7,   // 07:00
    endHour: 17     // 17:00
  },
  allowedDays: [1, 2, 3, 4, 5] // Senin-Jumat
};
```

## 📊 **Monitoring & Reporting**

### **1. Dashboard Metrics**
- **Total Absensi**: Jumlah semua absensi
- **Suspicious Activities**: Absensi dengan score < 70
- **High Risk Activities**: Absensi dengan score < 50
- **Verification Score Distribution**: Histogram score

### **2. Alert System**
```typescript
// Alert untuk admin jika ada aktivitas mencurigakan
if (verificationScore < 50) {
  // Kirim notifikasi ke admin
  await notifyAdmin({
    type: 'HIGH_RISK_ABSENSI',
    absensiId: docRef.id,
    userId: absensiData.userId,
    score: verificationScore,
    flags: flags
  });
}
```

### **3. Reporting**
- **Daily Report**: Ringkasan absensi harian
- **Weekly Report**: Trend mingguan
- **Monthly Report**: Analisis bulanan

## 🔒 **Security Considerations**

### **1. Data Privacy**
- **Geolocation**: Hanya disimpan untuk verifikasi
- **Device Info**: Digunakan untuk fingerprinting
- **IP Address**: Dilog untuk audit trail

### **2. Access Control**
- **Admin**: Bisa lihat semua data verifikasi
- **Guru**: Hanya bisa lihat data sendiri
- **Public**: Tidak ada akses

### **3. Data Retention**
- **Absensi Data**: Disimpan selama 1 tahun
- **Audit Logs**: Disimpan selama 6 bulan
- **Verification Data**: Disimpan selama 3 bulan

## 🚀 **Deployment**

### **1. Prerequisites**
```bash
# Install dependencies
npm install firebase firebase-admin

# Setup Firebase project
firebase init firestore
```

### **2. Setup Firestore Indexes**
```json
// firestore.indexes.json
{
  "indexes": [
    {
      "collectionGroup": "absensi",
      "queryScope": "COLLECTION",
      "fields": [
        {"fieldPath": "kategori", "order": "ASCENDING"},
        {"fieldPath": "tanggal", "order": "DESCENDING"}
      ]
    }
  ]
}
```

### **3. Deploy**
```bash
# Deploy Firestore rules
firebase deploy --only firestore:rules

# Deploy indexes
firebase deploy --only firestore:indexes
```

## 📝 **Best Practices**

### **1. Untuk Admin**
- **Setup lokasi** untuk setiap kegiatan
- **Monitor** aktivitas mencurigakan
- **Review** audit logs secara berkala

### **2. Untuk Guru**
- **Aktifkan GPS** saat absen
- **Gunakan device** yang konsisten
- **Absen pada waktu** yang sesuai

### **3. Untuk Developer**
- **Test semua scenario** verifikasi
- **Monitor performance** sistem
- **Update thresholds** berdasarkan data

## 🆘 **Troubleshooting**

### **1. Common Issues**

#### **A. GPS Tidak Bekerja**
```
Problem: Geolocation tidak terdeteksi
Solution: 
1. Pastikan browser support geolocation
2. Izinkan akses lokasi
3. Coba di device berbeda
```

#### **B. Score Verifikasi Rendah**
```
Problem: Score selalu rendah meski lokasi valid
Solution:
1. Periksa konfigurasi lokasi kegiatan
2. Cek timezone device
3. Verifikasi IP address
```

#### **C. Audit Log Tidak Tercatat**
```
Problem: Event tidak masuk ke audit trail
Solution:
1. Periksa Firestore rules
2. Cek permissions user
3. Verifikasi fungsi logAuditEvent
```

### **2. Support**
- **Documentation**: Lihat README.md
- **Issues**: Gunakan GitHub Issues
- **Contact**: Tim IT sekolah

---

## 📈 **Future Enhancements**

### **1. Planned Features**
- **QR Code Check-in**: Scan QR untuk verifikasi lokasi
- **Photo Verification**: Foto selfie saat absen
- **Biometric Verification**: Fingerprint/face recognition

### **2. Integration**
- **Calendar Integration**: Sync dengan kalender kegiatan
- **Notification System**: Reminder untuk absen
- **Analytics Dashboard**: Advanced reporting

### **3. Optimization**
- **Machine Learning**: Predictive fraud detection
- **Real-time Monitoring**: Live dashboard
- **Automated Alerts**: Smart notification system

---

**Terakhir Diupdate**: 12 Mei 2026  
**Versi**: 1.0.0  
**Status**: Production Ready