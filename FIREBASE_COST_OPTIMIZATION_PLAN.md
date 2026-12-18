# 🔥 Firebase Realtime Database - Cost Optimization Plan

## 📊 Current Issue
- **Cost**: Rp939,024 (Sep 1-20, 2026)
- **Main Driver**: Outgoing Bandwidth from excessive real-time listeners
- **Project**: icentre-attauhid
- **Region**: asia-southeast1

---

## 🔴 Root Causes

### 1. Excessive Real-time Listeners (100+ `onValue` calls)
**High-traffic pages:**
- `RaportPage.tsx` - Large student report data
- `StudentDatabasePage.tsx` - All students data
- `LeaderboardTvPage.tsx` - Exam sessions + holiday tasks
- `OrtuDashboardPage.tsx` - Multiple listeners (students, exams, tasks, attendance, violations)
- `TugasLiburanPage.tsx` - All students' holiday tasks

### 2. Full Collection Downloads
- No query filtering on large datasets
- Multiple pages loading same data independently
- No pagination implemented

### 3. Missing Optimizations
- No caching strategy
- No listener cleanup in some components
- Real-time listeners for static/rarely-changing data

---

## ✅ SOLUTION ROADMAP

### 🎯 Phase 1: Quick Wins (Target: 50-70% cost reduction)

#### A. Convert One-time Reads (Non-realtime Data)
Replace `onValue` with `get` for:

**Files to Update:**
1. `src/pages/MonitoringTahfidzPage.tsx` - Line 30
2. `src/pages/StaffAttendanceReportPage.tsx` - Line 7
3. `src/pages/TahfidzSyncPage.tsx` - Line 9
4. `src/pages/PedomanPage.tsx` - Line 22
5. `src/pages/CurriculumPage.tsx` - Settings/config data

**Example Change:**
```typescript
// ❌ BEFORE (real-time)
useEffect(() => {
  const configRef = ref(rtdb, 'settings/config');
  const unsubscribe = onValue(configRef, (snap) => {
    setConfig(snap.val());
  });
  return () => unsubscribe();
}, []);

// ✅ AFTER (one-time)
useEffect(() => {
  const configRef = ref(rtdb, 'settings/config');
  get(configRef).then(snap => {
    setConfig(snap.val());
  });
}, []);
```

#### B. Add Query Filters
**Critical Files:**
1. `src/pages/StudentDatabasePage.tsx`
   - Filter by `tingkat` (lembaga)
   - Filter by `status === 'Aktif'`
   - Implement pagination (50 records/page)

2. `src/pages/LeaderboardTvPage.tsx`
   - Filter exams by date range
   - Filter by `status === 'selesai'`

3. `src/pages/OrtuDashboardPage.tsx`
   - Only load data for logged-in parent's children
   - Use child IDs to query specific students

**Example Implementation:**
```typescript
// ❌ BEFORE (loads ALL students - bandwidth heavy!)
const studentsRef = ref(rtdb, 'students');
onValue(studentsRef, (snap) => { ... });

// ✅ AFTER (filtered query)
import { query, orderByChild, equalTo } from 'firebase/database';

const activeStudentsQuery = query(
  ref(rtdb, 'students'),
  orderByChild('status'),
  equalTo('Aktif')
);
get(activeStudentsQuery).then(snap => { ... });
```

#### C. Implement Caching Service

Create: `src/services/cacheService.ts`
```typescript
interface CacheItem<T> {
  data: T;
  timestamp: number;
}

class CacheService {
  private cache = new Map<string, CacheItem<any>>();
  private readonly DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

  get<T>(key: string): T | null {
    const item = this.cache.get(key);
    if (!item) return null;
    
    if (Date.now() - item.timestamp > this.DEFAULT_TTL) {
      this.cache.delete(key);
      return null;
    }
    
    return item.data as T;
  }

  set<T>(key: string, data: T): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  clear(key?: string): void {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
    }
  }
}

export const cacheService = new CacheService();
```

**Usage in components:**
```typescript
const fetchStudents = async () => {
  // Check cache first
  const cached = cacheService.get('students_active');
  if (cached) {
    setStudents(cached);
    return;
  }

  // Fetch if not cached
  const snap = await get(ref(rtdb, 'students'));
  const data = snap.val();
  cacheService.set('students_active', data);
  setStudents(data);
};
```

---

### 🎯 Phase 2: Architecture Improvements (Target: 70-85% cost reduction)

#### A. Implement Pagination Helper
Create: `src/utils/paginationHelper.ts`

```typescript
import { ref, query, orderByChild, limitToFirst, startAt, get } from 'firebase/database';
import { rtdb } from '@/firebase-config';

export const fetchPaginatedData = async <T>(
  path: string,
  orderBy: string,
  limit: number,
  startAtValue?: string
): Promise<{ data: T[]; lastKey: string | null }> => {
  let q = query(
    ref(rtdb, path),
    orderByChild(orderBy),
    limitToFirst(limit + 1) // +1 to check if more data exists
  );

  if (startAtValue) {
    q = query(q, startAt(startAtValue));
  }

  const snapshot = await get(q);
  if (!snapshot.exists()) {
    return { data: [], lastKey: null };
  }

  const items = Object.entries(snapshot.val()).map(([id, val]: any) => ({
    id,
    ...val
  }));

  // Check if more data exists
  const hasMore = items.length > limit;
  if (hasMore) items.pop(); // Remove extra item

  const lastKey = hasMore && items.length > 0 ? items[items.length - 1][orderBy] : null;

  return { data: items as T[], lastKey };
};
```

**Usage:**
```typescript
const [students, setStudents] = useState([]);
const [lastKey, setLastKey] = useState(null);

const loadMore = async () => {
  const { data, lastKey: newLastKey } = await fetchPaginatedData(
    'students',
    'nama',
    50,
    lastKey
  );
  setStudents(prev => [...prev, ...data]);
  setLastKey(newLastKey);
};
```

#### B. Lazy Load Components
Only load data when component is visible:

```typescript
import { useEffect, useState } from 'react';
import { useInView } from 'react-intersection-observer';

const LazyDataComponent = () => {
  const { ref, inView } = useInView({ triggerOnce: true });
  const [data, setData] = useState(null);

  useEffect(() => {
    if (inView) {
      // Only fetch when component is visible
      fetchData().then(setData);
    }
  }, [inView]);

  return <div ref={ref}>{data ? renderData() : <Skeleton />}</div>;
};
```

#### C. Debounce Real-time Updates
For truly real-time features, throttle updates:

```typescript
import { debounce } from 'lodash';

useEffect(() => {
  const debouncedUpdate = debounce((newData) => {
    setData(newData);
  }, 1000); // Update max once per second

  const unsubscribe = onValue(ref(rtdb, 'path'), (snap) => {
    debouncedUpdate(snap.val());
  });

  return () => unsubscribe();
}, []);
```

---

### 🎯 Phase 3: Long-term Strategy (Target: 85-95% cost reduction)

#### A. Migrate to Firestore (Hybrid Approach)
- Keep Realtime DB for: true real-time features (chat, live attendance)
- Move to Firestore: large collections (students, exams, reports)

**Benefits:**
- Firestore: $0.06 per 100K reads (cheaper for many reads)
- Realtime DB: $1 per GB bandwidth (expensive for large data)

#### B. Implement Backend API Layer
Create Firebase Functions to aggregate data:

```typescript
// functions/src/index.ts
export const getStudentsByLembaga = functions.https.onCall(async (data) => {
  const { lembaga, limit = 50 } = data;
  
  // Server-side filtering and pagination
  const snapshot = await admin.database()
    .ref('students')
    .orderByChild('tingkat')
    .equalTo(lembaga)
    .limitToFirst(limit)
    .once('value');
  
  return snapshot.val();
});
```

**Client Usage:**
```typescript
const { data } = await httpsCallable(functions, 'getStudentsByLembaga')({
  lembaga: 'SDITA',
  limit: 50
});
```

#### C. Implement Service Worker Caching
Use browser cache API for offline-first:

```typescript
// Cache API responses
const cacheData = async (key: string, data: any) => {
  const cache = await caches.open('icentre-v1');
  await cache.put(
    new Request(key),
    new Response(JSON.stringify(data))
  );
};
```

---

## 📋 Implementation Checklist

### Week 1: Quick Wins
- [ ] Audit all `onValue` usage (create spreadsheet)
- [ ] Convert config/settings reads to `get`
- [ ] Implement cacheService
- [ ] Add filters to StudentDatabasePage
- [ ] Add filters to LeaderboardTvPage

### Week 2: Core Pages
- [ ] Optimize RaportPage (biggest bandwidth consumer)
- [ ] Optimize OrtuDashboardPage (multiple listeners)
- [ ] Implement pagination in StudentDatabasePage
- [ ] Add debouncing to remaining real-time listeners

### Week 3: Testing & Monitoring
- [ ] Test all optimized pages
- [ ] Monitor Firebase usage dashboard
- [ ] Compare costs week-over-week
- [ ] Document new patterns for team

### Week 4: Long-term Planning
- [ ] Evaluate Firestore migration
- [ ] Design backend API architecture
- [ ] Create migration plan for large collections

---

## 📈 Expected Results

| Phase | Timeline | Cost Reduction | Monthly Savings (est.) |
|-------|----------|----------------|------------------------|
| Phase 1 (Quick Wins) | 1-2 weeks | 50-70% | Rp600,000 - Rp850,000 |
| Phase 2 (Architecture) | 3-4 weeks | 70-85% | Rp850,000 - Rp1,100,000 |
| Phase 3 (Long-term) | 2-3 months | 85-95% | Rp1,100,000 - Rp1,200,000 |

---

## 🔧 Quick Reference: Common Patterns

### Pattern 1: Static Data (Settings, Config)
```typescript
// Use: get (one-time read)
const config = await get(ref(rtdb, 'settings/config'));
```

### Pattern 2: User-specific Data
```typescript
// Use: Filtered query + get
const userQuery = query(
  ref(rtdb, 'students'),
  orderByChild('parentId'),
  equalTo(currentUser.uid)
);
const data = await get(userQuery);
```

### Pattern 3: Large Lists
```typescript
// Use: Pagination + caching
const { data, lastKey } = await fetchPaginatedData('students', 'nama', 50);
cacheService.set('students_page1', data);
```

### Pattern 4: True Real-time (Chat, Live Updates)
```typescript
// Keep: onValue, but with cleanup
useEffect(() => {
  const unsub = onValue(ref(rtdb, 'live_attendance'), callback);
  return () => unsub();
}, []);
```

---

## 📞 Monitoring & Alerts

### Setup Firebase Budget Alerts
1. Go to: https://console.firebase.google.com/project/icentre-attauhid/usage
2. Set budget alert at Rp500,000/month
3. Get email notifications at 50%, 90%, 100%

### Weekly Monitoring
Check these metrics every Monday:
- Total bandwidth usage (target: < 5GB/week)
- Number of concurrent connections (target: < 50)
- Average read operations (target: < 100K/day)

---

## 🎓 Team Training

### Developer Guidelines
1. **Always ask**: "Does this need real-time updates?"
   - Yes: Use `onValue` with cleanup
   - No: Use `get`

2. **Always filter** server-side before downloading data

3. **Always implement** pagination for lists > 50 items

4. **Always cache** data that doesn't change frequently

5. **Always cleanup** listeners in `useEffect` return

---

## 📚 Resources

- [Firebase Realtime Database Best Practices](https://firebase.google.com/docs/database/usage/best-practices)
- [Firestore Pricing Calculator](https://firebase.google.com/pricing)
- [React Query for Firebase](https://tanstack.com/query/latest) - Alternative data fetching library

---

**Created**: September 21, 2026
**Last Updated**: September 21, 2026
**Owner**: Development Team - iCentre Attauhid
