# 🧹 Face ID V1 Cleanup Plan

## Status: V1 Files Masih Aktif ⚠️

File-file Face ID V1 **masih digunakan** di beberapa komponen. Perlu cleanup bertahap untuk menghindari breaking changes.

---

## 📋 File V1 yang Masih Ada

### Services
- ❌ `src/services/faceRecognitionService.ts` - Service lama (masih diimport)

### Components
- ❌ `src/components/FaceEnrollmentDialog.tsx` - Enrollment lama (dipakai di EditStudentDialog)
- ❌ `src/components/FaceScannerCard.tsx` - Scanner lama (dipakai di 3 tempat)

### Hooks
- ❌ `src/hooks/useFaceRecognition.ts` - Hook lama (dipakai FaceScannerCard)

---

## 🔍 Lokasi Penggunaan V1

### 1. `src/pages/AbsenPage.tsx`
```tsx
import { FaceScannerCard } from '@/components/FaceScannerCard'; // ❌ V1

<FaceScannerCard
  onFaceMatch={handleFaceMatch}
  isProcessing={isProcessing}
  ...
/>
```

### 2. `src/components/BulkViolationForm.tsx`
```tsx
import { FaceScannerCard } from './FaceScannerCard'; // ❌ V1

<FaceScannerCard
  onFaceMatch={handleFaceMatchBulk}
  onClose={() => setIsFaceScannerOpen(false)}
  ...
/>
```

### 3. `src/components/PelanggaranForm.tsx`
```tsx
import { FaceScannerCard } from './FaceScannerCard'; // ❌ V1

<FaceScannerCard
  onFaceMatch={handleFaceDetectedForViolation}
  onClose={() => setIsFaceScannerOpen(false)}
  ...
/>
```

### 4. `src/components/EditStudentDialog.tsx`
```tsx
import { FaceEnrollmentDialog } from '@/components/FaceEnrollmentDialog'; // ❌ V1

<FaceEnrollmentDialog
  isOpen={isFaceEnrollmentOpen}
  onClose={() => setIsFaceEnrollmentOpen(false)}
  student={student}
  onEnrolledSuccess={() => ...}
/>
```

---

## 🔄 Cleanup Strategy

### Option A: Gradual Migration (RECOMMENDED) ✅

**Timeline**: 2-4 weeks

**Approach**: Parallel running V1 + V2, migrate one by one

**Pros**:
- ✅ Zero downtime
- ✅ A/B testing possible
- ✅ Easy rollback
- ✅ Low risk

**Steps**:
1. Keep V1 running (production)
2. Add V2 alongside (beta)
3. Migrate one component at a time
4. Test thoroughly
5. Remove V1 after validation

### Option B: Big Bang Migration ⚠️

**Timeline**: 1 week

**Approach**: Replace all at once

**Pros**:
- ✅ Faster cleanup
- ✅ No code duplication

**Cons**:
- ❌ Higher risk
- ❌ Hard to rollback
- ❌ Potential downtime

---

## 📋 Cleanup Checklist (Option A - Recommended)

### Phase 1: Preparation (Week 1)

- [ ] **Verify V2 components work**
  ```bash
  # Test each V2 component
  # - FaceEnrollmentStationV2
  # - FaceAutoScannerV2
  # - FacePersonalVerificationV2
  ```

- [ ] **Create migration wrapper** (backward compatibility)
  ```tsx
  // src/components/FaceScannerCardCompat.tsx
  // Wrapper that uses V2 but exposes V1 interface
  ```

- [ ] **Backup V1 code** (just in case)
  ```bash
  mkdir -p Backup/face_id_v1
  cp src/services/faceRecognitionService.ts Backup/face_id_v1/
  cp src/components/FaceEnrollmentDialog.tsx Backup/face_id_v1/
  cp src/components/FaceScannerCard.tsx Backup/face_id_v1/
  cp src/hooks/useFaceRecognition.ts Backup/face_id_v1/
  ```

### Phase 2: Migration - Component by Component (Week 2-3)

#### Step 1: Migrate AbsenPage.tsx
- [ ] Replace `FaceScannerCard` with `FaceAutoScannerV2`
- [ ] Test absensi flow
- [ ] Monitor for issues (24 hours)
- [ ] Rollback if critical bugs

**Code Change**:
```tsx
// OLD:
import { FaceScannerCard } from '@/components/FaceScannerCard';
<FaceScannerCard onFaceMatch={handleFaceMatch} ... />

// NEW:
import { FaceAutoScannerV2 } from '@/components/FaceAutoScannerV2';
<FaceAutoScannerV2 onFaceMatch={handleFaceMatchV2} ... />
```

#### Step 2: Migrate PelanggaranForm.tsx
- [ ] Replace `FaceScannerCard` with `FaceAutoScannerV2`
- [ ] Test pelanggaran flow
- [ ] Monitor for issues (24 hours)

#### Step 3: Migrate BulkViolationForm.tsx
- [ ] Replace `FaceScannerCard` with `FaceAutoScannerV2`
- [ ] Test bulk violation flow
- [ ] Monitor for issues (24 hours)

#### Step 4: Migrate EditStudentDialog.tsx
- [ ] Replace `FaceEnrollmentDialog` with `FaceEnrollmentStationV2`
- [ ] Test enrollment flow
- [ ] Monitor for issues (24 hours)

### Phase 3: Verification (Week 3)

- [ ] **All V2 components working** in production
- [ ] **No V1 imports** in active code
- [ ] **Performance metrics** meet targets
- [ ] **User feedback** positive

### Phase 4: Cleanup V1 Files (Week 4)

Only after ALL components migrated and verified:

#### Step 1: Mark as Deprecated (keep files, add warnings)
```typescript
// src/services/faceRecognitionService.ts
/**
 * @deprecated Use FaceRecognitionV2 instead
 * This service will be removed in the next release
 */
export class FaceRecognitionService {
  // ...
}
```

#### Step 2: Move to Archive (after 1 month)
```bash
# Move to archive folder
mkdir -p Backup/face_id_v1_archived_2026-09-20
mv src/services/faceRecognitionService.ts Backup/face_id_v1_archived_2026-09-20/
mv src/components/FaceEnrollmentDialog.tsx Backup/face_id_v1_archived_2026-09-20/
mv src/components/FaceScannerCard.tsx Backup/face_id_v1_archived_2026-09-20/
mv src/hooks/useFaceRecognition.ts Backup/face_id_v1_archived_2026-09-20/
```

#### Step 3: Delete V1 Files (after 2 months)
```bash
# Only if 100% confident no issues
rm -rf Backup/face_id_v1_archived_2026-09-20/
```

---

## 🔧 Migration Scripts

### Script 1: Find All V1 Usages
```bash
#!/bin/bash
# find-v1-usages.sh

echo "🔍 Searching for V1 Face ID usages..."
echo ""

echo "=== FaceEnrollmentDialog ==="
grep -r "FaceEnrollmentDialog" src/ --include="*.tsx" --include="*.ts" | grep -v "V2"

echo ""
echo "=== FaceScannerCard ==="
grep -r "FaceScannerCard" src/ --include="*.tsx" --include="*.ts" | grep -v "V2"

echo ""
echo "=== faceRecognitionService ==="
grep -r "from.*faceRecognitionService['\"]" src/ --include="*.tsx" --include="*.ts" | grep -v "V2"

echo ""
echo "=== useFaceRecognition ==="
grep -r "useFaceRecognition" src/ --include="*.tsx" --include="*.ts" | grep -v "V2"
```

### Script 2: Backup V1 Files
```bash
#!/bin/bash
# backup-v1.sh

BACKUP_DIR="Backup/face_id_v1_$(date +%Y-%m-%d)"
mkdir -p "$BACKUP_DIR"

echo "📦 Backing up V1 files to $BACKUP_DIR..."

cp src/services/faceRecognitionService.ts "$BACKUP_DIR/" 2>/dev/null
cp src/components/FaceEnrollmentDialog.tsx "$BACKUP_DIR/" 2>/dev/null
cp src/components/FaceScannerCard.tsx "$BACKUP_DIR/" 2>/dev/null
cp src/hooks/useFaceRecognition.ts "$BACKUP_DIR/" 2>/dev/null

echo "✅ Backup complete!"
ls -lh "$BACKUP_DIR/"
```

### Script 3: Verify No V1 Imports
```bash
#!/bin/bash
# verify-no-v1.sh

echo "🔍 Verifying no V1 imports remain..."

V1_COUNT=$(grep -r "FaceEnrollmentDialog\|FaceScannerCard\|faceRecognitionService[^V]" src/ \
  --include="*.tsx" --include="*.ts" | \
  grep -v "Backup\|node_modules\|V2\|deprecated" | \
  wc -l)

if [ "$V1_COUNT" -eq 0 ]; then
  echo "✅ SUCCESS: No V1 imports found!"
  exit 0
else
  echo "❌ FAIL: Found $V1_COUNT V1 imports"
  echo ""
  echo "Remaining V1 usages:"
  grep -r "FaceEnrollmentDialog\|FaceScannerCard\|faceRecognitionService[^V]" src/ \
    --include="*.tsx" --include="*.ts" | \
    grep -v "Backup\|node_modules\|V2\|deprecated"
  exit 1
fi
```

---

## 🎯 Success Criteria

### Before Cleanup
- ✅ All V2 components deployed
- ✅ All migrations tested in production
- ✅ Performance metrics acceptable
- ✅ No critical bugs reported
- ✅ Operator training complete
- ✅ Backup V1 files created

### After Cleanup
- ✅ No V1 imports in active code
- ✅ All tests passing
- ✅ No regression issues
- ✅ Documentation updated
- ✅ Team notified

---

## 📊 Migration Progress Tracker

| Component | Status | Migrated Date | Notes |
|-----------|--------|---------------|-------|
| AbsenPage.tsx | ⏳ Pending | - | Highest priority |
| PelanggaranForm.tsx | ⏳ Pending | - | Medium priority |
| BulkViolationForm.tsx | ⏳ Pending | - | Medium priority |
| EditStudentDialog.tsx | ⏳ Pending | - | Low priority |

**Legend**:
- ⏳ Pending
- 🚧 In Progress
- ✅ Complete
- ❌ Blocked

---

## ⚠️ Rollback Plan

If critical issues found after migration:

### Immediate Rollback (< 1 hour)
```bash
# 1. Restore from backup
cp Backup/face_id_v1/*.ts src/services/
cp Backup/face_id_v1/*.tsx src/components/
cp Backup/face_id_v1/*.ts src/hooks/

# 2. Revert git commit
git revert HEAD

# 3. Deploy
npm run build
firebase deploy
```

### Partial Rollback (specific component)
```bash
# Restore only affected files
# Example: AbsenPage.tsx
git checkout HEAD~1 -- src/pages/AbsenPage.tsx
```

---

## 🚨 Risk Assessment

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Breaking changes | High | Medium | Gradual migration, thorough testing |
| Performance regression | Medium | Low | Benchmarking before/after |
| User confusion | Low | Medium | Operator training, documentation |
| Data loss | High | Very Low | V1 data untouched, V2 separate structure |

---

## 📞 Emergency Contacts

| Issue Type | Contact |
|------------|---------|
| Migration bugs | IT Team Lead |
| Performance issues | Backend Team |
| User training | Training Team |
| Rollback decision | Project Manager |

---

## 📅 Timeline Summary

```
Week 1: Preparation + Backup
Week 2: Migrate AbsenPage + PelanggaranForm
Week 3: Migrate BulkViolation + EditStudent
Week 4: Verification + Mark deprecated
Month 2: Archive V1 files
Month 3: Delete V1 files (optional)
```

---

## 💡 Recommendations

1. **Start with AbsenPage** (highest usage)
2. **Test thoroughly** (24-48 hours per component)
3. **Keep V1 as backup** (2 months minimum)
4. **Monitor metrics** (speed, accuracy, errors)
5. **Collect feedback** (operators, santri)

**DO NOT delete V1 files until:**
- ✅ 100% components migrated
- ✅ 30+ days in production
- ✅ Zero critical issues
- ✅ Team approval

---

**Status**: 🔴 **V1 CLEANUP NEEDED**  
**Priority**: ⚠️ **MEDIUM** (not blocking V2 usage)  
**Next Action**: Run `find-v1-usages.sh` script

---

**Last Updated**: 2026-08-20
