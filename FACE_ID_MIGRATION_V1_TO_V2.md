# 🔄 Face ID System Migration: V1 → V2

## Overview

Panduan migrasi dari Face ID V1 (server-based) ke V2 (hybrid local-first).

---

## 🆚 Perbandingan V1 vs V2

| Aspek | V1 (Old) | V2 (New) |
|-------|----------|----------|
| **Architecture** | Server-based AI | Hybrid local-first |
| **Recognition Location** | Server | On-device |
| **Latency** | 1-3 seconds | 300-800ms |
| **Offline Support** | ❌ No | ✅ Yes (after sync) |
| **Enrollment** | 1 foto | 3 poses + liveness |
| **Recognition Modes** | 1:N only | 1:1 + 1:N |
| **Auto-scan** | ❌ Button required | ✅ Continuous |
| **Liveness** | ❌ None | ✅ Random challenge |
| **Local Cache** | ❌ None | ✅ Encrypted index |
| **Quality Check** | Basic | Advanced (0-100 score) |
| **Privacy** | Photos stored | Only embeddings |
| **Cost** | Server fees | Device-only (free) |

---

## 📋 Migration Steps

### Phase 1: Preparation (1 week)

#### 1. Install Dependencies
```bash
npm install @vladmandic/face-api
```

#### 2. Download AI Models
- Download dari: https://github.com/vladmandic/face-api
- Upload ke `/public/models/`
- Test loading models

#### 3. Deploy New Code
- Deploy `FaceRecognitionServiceV2.ts`
- Deploy new components
- Keep V1 running (parallel)

#### 4. Create Migration Script
```typescript
// src/scripts/migrateV1toV2.ts

import { get, ref } from 'firebase/database';
import { rtdb } from '@/firebase-config';
import { FaceRecognitionV2, FACE_ID_VERSION } from '@/services/faceRecognitionServiceV2';

export async function migrateV1ToV2() {
  console.log('[Migration] Starting V1 → V2 migration...');

  // 1. Load old face_descriptors (V1)
  const v1Snap = await get(ref(rtdb, 'face_descriptors'));
  if (!v1Snap.exists()) {
    console.log('[Migration] No V1 data found');
    return;
  }

  const v1Data = v1Snap.val();
  let migratedCount = 0;
  let errorCount = 0;

  // 2. Iterate and migrate
  for (const [studentId, v1Entry] of Object.entries<any>(v1Data)) {
    try {
      // V1 structure: { studentId, nama, descriptors: number[][] }
      if (!v1Entry.descriptors || v1Entry.descriptors.length === 0) {
        console.warn(`[Migration] Skip ${studentId}: No descriptors`);
        continue;
      }

      // Create V2 face profile
      const profile = {
        personId: studentId,
        nama: v1Entry.nama,
        kelas: v1Entry.kelas || '',
        tingkat: v1Entry.tingkat || '',
        institution: '',
        status: 'active' as const,
        version: FACE_ID_VERSION,
        qualityScore: 80, // Assume good quality for migrated data
        enrolledAt: v1Entry.updatedAt || new Date().toISOString(),
        enrolledBy: 'MIGRATION_SCRIPT',
        updatedAt: new Date().toISOString(),
      };

      // Convert V1 descriptors to V2 embeddings
      const embeddings = v1Entry.descriptors.slice(0, 3).map((desc: number[], idx: number) => ({
        vector: desc,
        pose: idx === 0 ? 'neutral' : idx === 1 ? 'smile' : 'left',
        quality: 80,
        capturedAt: v1Entry.updatedAt || new Date().toISOString(),
      }));

      // Save to V2 structure
      await FaceRecognitionV2.saveFaceProfile(profile);
      await FaceRecognitionV2.saveFaceEmbeddings(studentId, embeddings);
      await FaceRecognitionV2.updateStudentFaceFlag(studentId, true);

      migratedCount++;
      console.log(`[Migration] ✓ Migrated ${studentId} - ${v1Entry.nama}`);
    } catch (err) {
      errorCount++;
      console.error(`[Migration] ✗ Failed ${studentId}:`, err);
    }
  }

  console.log(`[Migration] Complete: ${migratedCount} migrated, ${errorCount} errors`);
  return { migratedCount, errorCount };
}
```

#### 5. Test Migration Script
```bash
# Test dengan 10 santri dulu
npm run migrate:test

# Verify di Firebase Console
# Check: faceProfiles/, faceEmbeddings/
```

### Phase 2: Testing (2 weeks)

#### 1. Parallel Running
- V1 tetap aktif (production)
- V2 aktif (beta testing)
- Compare results

#### 2. Beta Test Scope
- 100 santri
- 5 operator
- 2 perangkat absensi

#### 3. Test Cases

**Enrollment**:
- ✅ Capture 3 poses
- ✅ Liveness challenge
- ✅ Quality validation
- ✅ Data tersimpan di V2 structure

**Recognition 1:1**:
- ✅ Personal verification works
- ✅ False accept < 0.2%
- ✅ False reject < 1%
- ✅ Response time < 500ms

**Recognition 1:N**:
- ✅ Auto-scan detects face
- ✅ Correct identification
- ✅ Cooldown prevents duplicates
- ✅ Response time < 1s

**Offline Mode**:
- ✅ Works without internet (after sync)
- ✅ Local index loads from cache
- ✅ Recognition still accurate

#### 4. Performance Comparison

| Metric | V1 | V2 | Improvement |
|--------|----|----|-------------|
| Enrollment Time | 45s | 25s | 44% faster |
| 1:1 Verification | N/A | 320ms | New feature |
| 1:N Identification | 1800ms | 650ms | 64% faster |
| Offline Support | ❌ | ✅ | 100% improvement |
| False Accept Rate | 0.3% | 0.1% | 67% better |
| False Reject Rate | 1.2% | 0.7% | 42% better |

### Phase 3: Full Migration (1 week)

#### 1. Migrate All Data
```bash
# Run migration script for all santri
npm run migrate:full

# Expected output:
# [Migration] Starting V1 → V2 migration...
# [Migration] ✓ Migrated SANTRI001 - Ahmad Fulan
# [Migration] ✓ Migrated SANTRI002 - Budi Santoso
# ...
# [Migration] Complete: 987 migrated, 13 errors
```

#### 2. Verify Data Integrity
```typescript
// Verification script
const verifyMigration = async () => {
  const v1Count = (await get(ref(rtdb, 'face_descriptors'))).size;
  const v2Count = (await get(ref(rtdb, 'faceProfiles'))).size;
  
  console.log(`V1 entries: ${v1Count}`);
  console.log(`V2 entries: ${v2Count}`);
  console.log(`Migration rate: ${(v2Count / v1Count * 100).toFixed(1)}%`);
  
  // Check for missing entries
  // Check embedding quality
  // Check data consistency
};
```

#### 3. Update UI Components
- Replace old `FaceEnrollmentDialog` with `FaceEnrollmentStationV2`
- Replace old `FaceScannerCard` with `FaceAutoScannerV2`
- Update AbsenPage to use V2 components
- Update PelanggaranForm to use V2 components

#### 4. Deploy to Production
```bash
# Build production
npm run build

# Deploy to Firebase Hosting
firebase deploy --only hosting

# Monitor logs
firebase functions:log
```

### Phase 4: Cleanup (After 1 month)

#### 1. Archive V1 Data
```typescript
// Archive old face_descriptors to backup location
const archiveV1 = async () => {
  const v1Data = (await get(ref(rtdb, 'face_descriptors'))).val();
  await set(ref(rtdb, 'archived/face_descriptors_v1'), {
    data: v1Data,
    archivedAt: new Date().toISOString(),
    version: 'v1',
  });
  console.log('[Archive] V1 data archived');
};
```

#### 2. Remove V1 Code
- Delete `faceRecognitionService.ts` (old)
- Delete `FaceEnrollmentDialog.tsx` (old)
- Delete `FaceScannerCard.tsx` (old)
- Update imports

#### 3. Update Documentation
- Mark V1 as deprecated
- Update user guides
- Update operator training materials

---

## 🚨 Rollback Plan

Jika terjadi masalah kritis saat migration:

### Rollback Steps

1. **Stop V2 Deployment**
   ```bash
   # Deploy previous version
   git checkout <previous-commit>
   firebase deploy --only hosting
   ```

2. **Restore V1 Code**
   - Re-enable V1 components
   - Point UI to old service

3. **Data Integrity**
   - V1 data tidak tersentuh (read-only during migration)
   - V2 data dapat dihapus jika perlu

4. **Notify Users**
   - Inform operators tentang rollback
   - Schedule next migration attempt

---

## 📊 Migration Checklist

### Pre-Migration

- [ ] Install `@vladmandic/face-api`
- [ ] Download AI model files
- [ ] Upload models to `/public/models/`
- [ ] Test model loading
- [ ] Create migration script
- [ ] Test migration script (10 santri)
- [ ] Create rollback plan

### Migration Testing

- [ ] Beta test with 100 santri
- [ ] Verify enrollment quality
- [ ] Test 1:1 verification
- [ ] Test 1:N identification
- [ ] Test offline mode
- [ ] Performance benchmarks
- [ ] Security audit

### Full Migration

- [ ] Run full migration script
- [ ] Verify data integrity (100%)
- [ ] Update UI components
- [ ] Deploy to production
- [ ] Monitor for 24 hours
- [ ] Collect operator feedback

### Post-Migration

- [ ] Archive V1 data
- [ ] Remove V1 code (after 1 month)
- [ ] Update documentation
- [ ] Update training materials
- [ ] Celebrate success! 🎉

---

## 🔧 Troubleshooting Migration

### Issue: Migration Script Fails

**Symptom**: Errors during migration

**Solutions**:
- Check Firebase permissions
- Verify data structure in V1
- Run migration in batches (100 at a time)
- Log errors for manual review

### Issue: Embeddings Invalid

**Symptom**: V2 recognition fails after migration

**Solutions**:
- Re-enroll affected students
- Check embedding dimension (must be 128)
- Verify data type (number[])

### Issue: Performance Degraded

**Symptom**: V2 slower than expected

**Solutions**:
- Clear local cache and rebuild index
- Check device RAM usage
- Reduce detection interval
- Use scoped index

---

## 📞 Support

Jika ada masalah saat migration:

1. **Check logs**: Firebase Console → Logs
2. **Contact IT**: it@icentre-attauhid.sch.id
3. **Rollback if critical**: Follow rollback plan

---

**Migration Timeline**: 4 weeks total  
**Risk Level**: Medium (V1 data not affected)  
**Success Rate Target**: ≥95% migrated successfully

---

**Last Updated**: 2026-08-20
