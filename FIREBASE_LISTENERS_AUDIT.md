# Firebase Listeners Audit Report

**Generated**: 2026-09-21T15:33:24.263Z

## 📊 Summary

- **Total Files Scanned**: 398
- **Files with onValue**: 26
- **Total onValue Usage**: 51 ⚠️
- **Total get Usage**: 424 ✅
- **Total query Usage**: 87 ✅

### Priority Breakdown

- 🔴 **High Priority** (5+ onValue): 1 files
- 🟡 **Medium Priority** (3-4 onValue): 3 files
- 🟢 **Low Priority** (1-2 onValue): 22 files

### 💰 Estimated Impact

- **Estimated Daily Bandwidth**: ~25.50 MB
- **Estimated Monthly Bandwidth**: ~765.00 MB
- **Estimated Monthly Cost**: ~Rp 382.500

*Note: Actual costs may vary based on data size and user activity*

## 🔴 High Priority Files (Need Immediate Optimization)

### pages\PiketWeekendPage.tsx

- **onValue Count**: 5 ⚠️
- **get Count**: 2
- **Has Query Optimization**: No ❌
- **Has Pagination**: No ❌

**onValue Locations:**
- Line 115: `const unsubAttendance = onValue(ref(rtdb, `piketAttendance/weekend/${todayISO}`)...`
- Line 171: `const unsubAreasPagi  = onValue(aPagiRef,  snap => syncAreas(snap, setAreasPagi)...`
- Line 172: `const unsubAreasSiang = onValue(aSiangRef, snap => syncAreas(snap, setAreasSiang...`
- Line 173: `const unsubPrayer = onValue(pRef, snap => {...`
- Line 177: `const unsubViolations = onValue(vRef, snap => {...`

**Recommended Actions:**
1. Evaluate if real-time updates are truly needed
2. If not real-time: Replace `onValue` with `get`
3. If real-time needed: Add throttling/debouncing
4. Implement caching for frequently accessed data
5. Add pagination with `limitToFirst` for large datasets
6. Add server-side filtering with `query` and `orderByChild`

## 🟡 Medium Priority Files

### services\adminDataService.ts
- onValue: 12, get: 13, query: 2, pagination: No

### pages\OrtuDashboardPage.tsx
- onValue: 4, get: 16, query: 0, pagination: No

### pages\PiketReportPage.tsx
- onValue: 3, get: 1, query: 0, pagination: No

## 🟢 Low Priority Files

- **hooks\useAuthorizedStaff.ts**: onValue: 2, get: 0
- **hooks\useJadwalPiket.ts**: onValue: 2, get: 0
- **pages\LeaderboardTvPage.tsx**: onValue: 2, get: 0
- **services\muroqobahService.ts**: onValue: 2, get: 1
- **services\staffChatService.ts**: onValue: 2, get: 2
- **components\admin\StatsDashboard.tsx**: onValue: 1, get: 1
- **hooks\useFirebaseOptimized.ts**: onValue: 1, get: 2
- **hooks\useHalaqahSore.ts**: onValue: 1, get: 0
- **pages\ArsipUjianPage.tsx**: onValue: 1, get: 0
- **pages\BankSoalGuidePage.tsx**: onValue: 1, get: 0
- **pages\BankSoalPage.tsx**: onValue: 1, get: 8
- **pages\CertificatePage.tsx**: onValue: 1, get: 0
- **pages\CurriculumPage.tsx**: onValue: 1, get: 4
- **pages\DashboardPage.tsx**: onValue: 1, get: 0
- **pages\HalaqahSoreDetailPage.tsx**: onValue: 1, get: 0
- **pages\LiveStreamPage.tsx**: onValue: 1, get: 0
- **pages\OrtuProfilePage.tsx**: onValue: 1, get: 1
- **pages\PanduanUjianKelas7Page.tsx**: onValue: 1, get: 3
- **pages\StaffAttendancePage.tsx**: onValue: 1, get: 3
- **pages\TugasLiburanPage.tsx**: onValue: 1, get: 8
- **services\laporanMusyrifService.ts**: onValue: 1, get: 0
- **services\pedomanService.ts**: onValue: 1, get: 1

## 📋 Optimization Guidelines

### When to use `onValue` (Real-time):
- ✅ Live attendance/check-in systems
- ✅ Chat/messaging features
- ✅ Real-time dashboard/monitoring
- ✅ Collaborative features (multiple users editing)

### When to use `get` (One-time):
- ✅ Settings/configuration
- ✅ Static data (curriculum, schedules)
- ✅ Historical data (reports, archives)
- ✅ User profiles
- ✅ Student/teacher databases

### Optimization Techniques:
1. **Caching**: Store frequently accessed data in memory
2. **Pagination**: Use `limitToFirst` for large lists
3. **Filtering**: Use `query` + `orderByChild` + `equalTo` for server-side filtering
4. **Throttling**: Limit update frequency for real-time listeners
5. **Lazy Loading**: Only fetch data when component is visible

## 🚀 Next Steps

1. Start with **High Priority** files
2. Use the new optimization utilities:
   - `useFirebaseGet` for one-time reads with caching
   - `useFirebaseQuery` for filtered queries
   - `useFirebaseRealtime` for throttled real-time updates
3. Test each optimized file thoroughly
4. Monitor Firebase usage in console after changes
5. Re-run this audit after optimization to track progress

---

**Re-run audit**: `node scripts/audit-firebase-listeners.js`
