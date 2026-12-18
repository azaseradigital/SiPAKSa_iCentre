# 🚀 Face ID System V2 - Quick Start

## Instalasi Cepat

```bash
# 1. Install dependencies
npm install @vladmandic/face-api

# 2. Download model files dan upload ke /public/models/

# 3. Test import
import { FaceRecognitionV2 } from '@/services/faceRecognitionServiceV2';
```

---

## 🎯 Cara Pakai

### 1. Enrollment (Pendaftaran Santri)

```tsx
import { FaceEnrollmentStationV2 } from '@/components/FaceEnrollmentStationV2';

<FaceEnrollmentStationV2
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  student={{
    id: 'SANTRI001',
    nama: 'Ahmad Fulan',
    kelas: '1 MTA',
    tingkat: 'MTA',
  }}
  operatorId={currentUser.uid}
  onSuccess={() => {
    toast({ title: 'Berhasil!', description: 'Santri terdaftar' });
  }}
/>
```

**Flow**:
1. Pose Netral → Capture
2. Pose Senyum → Capture
3. Pose Kiri/Kanan → Capture
4. Liveness Challenge → Verify
5. ✅ Tersimpan

**Target**: 20-30 detik per santri

---

### 2. Auto-Scanner (Mode 1:N - Absensi)

```tsx
import { FaceAutoScannerV2 } from '@/components/FaceAutoScannerV2';

<FaceAutoScannerV2
  onFaceMatch={(result) => {
    console.log(`Identified: ${result.nama} (${result.confidence})`);
    // Save absensi
    saveAbsensi(result.personId, result.nama);
  }}
  title="Scan Absensi Pagi"
  description="Arahkan kamera ke santri"
  onClose={() => setScannerOpen(false)}
/>
```

**Features**:
- ✅ Continuous auto-scan (no button)
- ✅ Visual quality indicators
- ✅ 5-second cooldown per santri
- ✅ Sound notification
- ✅ Works offline (after sync)

---

### 3. Personal Verification (Mode 1:1 - Login/TUQA)

```tsx
import { FacePersonalVerificationV2 } from '@/components/FacePersonalVerificationV2';

<FacePersonalVerificationV2
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  personId="SANTRI001"
  personNama="Ahmad Fulan"
  requireLiveness={true}
  onVerified={(result) => {
    console.log(`Verified: ${result.nama}`);
    // Allow login
    loginUser(result.personId);
  }}
  onRejected={() => {
    console.log('Verification failed');
    // Reject login
  }}
/>
```

**Use Cases**:
- Login santri
- TUQA (ujian hafalan)
- UKJ (ujian)
- Izin keluar
- Perubahan data sensitif

---

### 4. Dashboard

```tsx
import { FaceIDDashboard } from '@/pages/FaceIDDashboard';

// Render as full page
<FaceIDDashboard />
```

**Features**:
- Enrollment statistics
- Status overview
- System health
- Quick actions

---

## 🔧 Custom Hook

```tsx
import { useFaceRecognitionV2 } from '@/hooks/useFaceRecognitionV2';

function MyComponent() {
  const {
    isModelLoading,
    modelsReady,
    isIndexLoading,
    localIndex,
    error,
    loadModels,
    refreshIndex,
    clearIndex,
    getStats,
  } = useFaceRecognitionV2({ autoLoad: true });

  // Use states and actions
}
```

---

## 📊 Service API

```typescript
import { FaceRecognitionV2 } from '@/services/faceRecognitionServiceV2';

// Load AI models
await FaceRecognitionV2.loadModels();

// Detect face
const detection = await FaceRecognitionV2.detectSingleFace(videoElement);

// Check quality
const quality = FaceRecognitionV2.assessFaceQuality(detection, { width: 1280, height: 720 });

// Extract embedding
const embedding = FaceRecognitionV2.extractEmbedding(detection);

// Build local index
const index = await FaceRecognitionV2.buildLocalIndex();

// Verify face (1:1)
const result = await FaceRecognitionV2.verifyFace(embedding, 'SANTRI001', index);

// Identify face (1:N)
const result = await FaceRecognitionV2.identifyFace(embedding, index);

// Save profile
await FaceRecognitionV2.saveFaceProfile({
  personId: 'SANTRI001',
  nama: 'Ahmad',
  status: 'active',
  version: 'v2',
  // ...
});

// Get stats
const stats = await FaceRecognitionV2.getEnrollmentStats();
// { total: 987, active: 950, notEnrolled: 37, ... }
```

---

## 🗄️ Database Structure

```
faceProfiles/{personId}/
  - nama, kelas, tingkat
  - status: "active" | "not_enrolled" | "needs_reenroll" | "disabled"
  - version: "v2"
  - qualityScore: 85
  - enrolledAt, enrolledBy

faceEmbeddings/{personId}/
  - version: "v2"
  - vectors: [
      { vector: [128 numbers], pose: "neutral", quality: 90 },
      { vector: [128 numbers], pose: "smile", quality: 88 },
      { vector: [128 numbers], pose: "left", quality: 85 }
    ]

faceVerificationLogs/{logId}/
  - personId, nama
  - event: "absensi" | "verification" | ...
  - result: "success" | "failed"
  - similarity, liveness, quality
  - timestamp, deviceId
```

---

## 🔐 Encryption

```typescript
import { encryptData, decryptData, getDeviceId } from '@/utils/encryption';

// Get device ID
const deviceId = getDeviceId(); // "DEV_1724140800_abc123"

// Encrypt local index
const encrypted = encryptData(JSON.stringify(index), deviceId);
localStorage.setItem('faceIDIndex', encrypted);

// Decrypt local index
const decrypted = decryptData(encrypted, deviceId);
const index = JSON.parse(decrypted);
```

---

## 📈 Performance

| Operation | Time | Notes |
|-----------|------|-------|
| Load Models | 2-3s | One time |
| Build Index (1000) | 3-5s | Download once |
| Face Detection | 50-80ms | Per frame |
| 1:1 Verify | 250-350ms | Fast |
| 1:N Identify | 500-800ms | 1000 santri |

**Recommendations**:
- Use scoped index for large datasets
- Set detection interval 400-500ms
- Clear cache on logout

---

## 🐛 Common Issues

### Face Not Detected
```
✗ Wajah tidak terdeteksi

Solutions:
- Improve lighting
- Adjust distance (15-60cm)
- Remove mask/sunglasses
```

### Low Quality
```
✗ Kualitas kurang baik (score: 45)

Solutions:
- Better lighting
- Clean camera lens
- Steady camera
```

### Slow Performance
```
✗ Recognition > 2 seconds

Solutions:
- Use scoped index
- Close background apps
- Increase detection interval
```

### Index Stale
```
✗ Newly enrolled not found

Solutions:
- Refresh index: refreshIndex()
- Auto-refresh on app start
```

---

## 📞 Quick Help

**Enrollment tidak jalan**:
```tsx
// Check models loaded
console.log('Models ready:', FaceRecognitionV2.isReady());

// Check camera permissions
navigator.mediaDevices.getUserMedia({ video: true })
  .then(() => console.log('Camera OK'))
  .catch((err) => console.error('Camera error:', err));
```

**Recognition tidak akurat**:
```tsx
// Check local index
const index = FaceRecognitionV2.loadLocalIndex(deviceId);
console.log('Index persons:', index?.personCount);

// Check similarity threshold
// Default: 0.50 (lower = stricter)
// Adjust in: faceRecognitionServiceV2.ts → SIMILARITY_THRESHOLD
```

**Performance lambat**:
```tsx
// Use scoped index
const scopedPersonIds = students
  .filter(s => s.tingkat === 'MTA')
  .map(s => s.id);

const index = await FaceRecognitionV2.buildLocalIndex(scopedPersonIds);
```

---

## 🎓 Training Checklist

**Operator Face ID Station**:
- [ ] Cara membuka enrollment station
- [ ] Memilih santri dari database
- [ ] Mengarahkan santri (jarak, posisi, lighting)
- [ ] 3-pose capture workflow
- [ ] Liveness challenge instructions
- [ ] Troubleshooting (wajah tidak terdeteksi, kualitas rendah)
- [ ] Verifikasi data tersimpan

**Operator Absensi Scanner**:
- [ ] Cara membuka auto-scanner
- [ ] Posisi kamera yang optimal
- [ ] Memahami visual indicators (hijau, kuning, abu)
- [ ] Cooldown system (5 detik per santri)
- [ ] Refresh database wajah
- [ ] Troubleshooting (santri tidak terdeteksi, salah identifikasi)

**Admin Dashboard**:
- [ ] Membaca enrollment statistics
- [ ] Status face ID per santri
- [ ] Export/import data
- [ ] Verification logs
- [ ] System health monitoring

---

## 📚 Dokumentasi Lengkap

- **Full Documentation**: `FACE_ID_SYSTEM_V2.md`
- **Migration Guide**: `FACE_ID_MIGRATION_V1_TO_V2.md`
- **API Reference**: TypeScript types in `faceRecognitionServiceV2.ts`

---

**Version**: 2.0  
**Last Updated**: 2026-08-20  
**Support**: it@icentre-attauhid.sch.id
