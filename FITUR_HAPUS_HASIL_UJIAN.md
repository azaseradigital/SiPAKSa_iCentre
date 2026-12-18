# 🗑️ Fitur Hapus Hasil Ujian (Admin Only)

## 📋 Overview
Fitur untuk menghapus hasil ujian/riwayat yang hanya dapat diakses oleh **Admin** dan **Super Admin**. Fitur ini tersedia di 2 halaman:
1. **Halaman Hasil Ujian** (`/hasil-ujian`)
2. **Bank Soal → Tab Riwayat** (`/bank-soal` → tab History)

---

## ✅ Fitur yang Diimplementasikan

### 1. **Permission Check**
```typescript
// HasilUjianPage.tsx
const isAdmin = role === 'admin' || role === 'super_admin';

// BankSoalPage.tsx
// Menggunakan existing permission: canManageQuestionBank
```

**Hak Akses:**
- ✅ **Admin** - Dapat menghapus
- ✅ **Super Admin** - Dapat menghapus
- ❌ **Guru Tahfidz** - Tidak dapat menghapus
- ❌ **User biasa** - Tidak dapat menghapus

---

### 2. **Delete Function**

#### A. HasilUjianPage.tsx
```typescript
const handleDeleteSession = async (sessionId: string, sessionName: string, e?: React.MouseEvent) => {
  // Stop propagation to prevent opening detail modal
  if (e) {
    e.stopPropagation();
  }

  if (!isAdmin) {
    alert('⚠️ Hanya admin yang dapat menghapus hasil ujian!');
    return;
  }

  const confirmed = window.confirm(
    `🗑️ Hapus Hasil Ujian?\n\n` +
    `Santri: ${sessionName}\n` +
    `ID: ${sessionId}\n\n` +
    `Data yang dihapus tidak dapat dikembalikan. Lanjutkan?`
  );

  if (!confirmed) return;

  try {
    const sessionRef = ref(db, `sesi_ujian/${sessionId}`);
    await remove(sessionRef);
    alert('✅ Hasil ujian berhasil dihapus!');
  } catch (error) {
    console.error('Error deleting session:', error);
    alert('❌ Gagal menghapus hasil ujian. Silakan coba lagi.');
  }
};
```

#### B. BankSoalPage.tsx
```typescript
const handleDeleteHistory = async (sessionId: string, sessionName: string) => {
  if (!canManageQuestionBank) {
    alert('⚠️ Hanya admin yang dapat menghapus riwayat ujian!');
    return;
  }

  const confirmed = window.confirm(
    `🗑️ Hapus Riwayat Ujian?\n\n` +
    `Santri: ${sessionName}\n` +
    `ID: ${sessionId}\n\n` +
    `Data yang dihapus tidak dapat dikembalikan. Lanjutkan?`
  );

  if (!confirmed) return;

  try {
    const sessionRef = ref(db, `sesi_ujian/${sessionId}`);
    await remove(sessionRef);
    alert('✅ Riwayat ujian berhasil dihapus!');
  } catch (error) {
    console.error('Error deleting session:', error);
    alert('❌ Gagal menghapus riwayat ujian. Silakan coba lagi.');
  }
};
```

---

### 3. **UI Implementation**

#### A. Halaman Hasil Ujian - Table View (Per Ujian)

**Kolom "Aksi" (hanya tampil untuk admin):**
```tsx
{isAdmin && (
  <th>Aksi</th>
)}
```

**Tombol Delete di setiap row:**
```tsx
{isAdmin && (
  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
    <button
      onClick={(e) => handleDeleteSession(session.id, session.santri_name, e)}
      style={{
        background: `${C.err}15`,
        border: `1px solid ${C.err}40`,
        borderRadius: 6,
        padding: '6px 12px',
        color: C.err,
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
      }}
    >
      🗑️ Hapus
    </button>
  </td>
)}
```

**Visual:**
```
┌─────────────────────────────────────────────────────────┐
│ No │ Santri │ Juz │ Paket │ Skor │ ... │ Aksi         │
├─────────────────────────────────────────────────────────┤
│ 1  │ Ahmad  │ 1   │ 1     │ 95   │ ... │ [🗑️ Hapus]  │
│ 2  │ Fatima │ 2   │ 2     │ 88   │ ... │ [🗑️ Hapus]  │
└─────────────────────────────────────────────────────────┘
```

---

#### B. Halaman Hasil Ujian - Card View (Per Santri)

**Tombol Delete di setiap exam card:**
```tsx
{isAdmin && (
  <button
    onClick={(e) => handleDeleteSession(session.id, session.santri_name, e)}
    style={{
      background: `${C.err}15`,
      border: `1px solid ${C.err}40`,
      borderRadius: 6,
      padding: '6px 10px',
      color: C.err,
      fontSize: 11,
      fontWeight: 600,
      cursor: 'pointer',
    }}
  >
    🗑️
  </button>
)}
```

**Visual:**
```
┌─────────────────────────────────────────────────────────┐
│ Ahmad Fauzi                                             │
│ Kelas 7A • SMPITA                                       │
│                                                         │
│ ┌─────────────────────────────────────────────────┐   │
│ │ Juz 1 • Paket 1 • 10/05/2026    95  LULUS  [🗑️] │   │
│ │ Juz 2 • Paket 2 • 11/05/2026    88  LULUS  [🗑️] │   │
│ └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

---

#### C. Bank Soal - Tab Riwayat

**Tombol Delete di setiap history card:**
```tsx
{canManageQuestionBank && (
  <button 
    onClick={() => handleDeleteHistory(sesi.id!, sesi.santri_name ?? 'Tidak dicatat')} 
    style={{ 
      background: `${C.err}15`, 
      border: `1px solid ${C.err}40`, 
      color: C.err, 
      padding: '4px 8px', 
      borderRadius: 6, 
      fontSize: 11, 
      cursor: 'pointer',
    }}
  >
    🗑️ Hapus
  </button>
)}
```

**Visual:**
```
┌─────────────────────────────────────────────────────────┐
│ Ahmad Fauzi — Juz 1                                     │
│ Pekanan · Paket 1 · 10/05/2026 14:30                   │
│                                                         │
│ [🖨️ PDF]  [🗑️ Hapus]  95  LULUS                        │
│                                                         │
│ [Sambung Ayat (30)] [Potongan Tengah (30)] ...         │
└─────────────────────────────────────────────────────────┘
```

---

## 🎨 Visual Design

### Button States

**Normal:**
```css
background: rgba(239, 68, 68, 0.15)  /* C.err + 15% opacity */
border: 1px solid rgba(239, 68, 68, 0.4)
color: #EF4444  /* C.err */
```

**Hover:**
```css
background: rgba(239, 68, 68, 0.3)  /* C.err + 30% opacity */
border: 1px solid #EF4444  /* C.err */
color: #EF4444
```

**Transition:**
```css
transition: all 0.2s ease
```

---

## 🔒 Security Features

### 1. **Permission Check**
- Cek role sebelum menampilkan tombol
- Cek role lagi sebelum eksekusi delete
- Double validation (UI + Function)

### 2. **Confirmation Dialog**
```
🗑️ Hapus Hasil Ujian?

Santri: Ahmad Fauzi
ID: -NxYz123abc

Data yang dihapus tidak dapat dikembalikan. Lanjutkan?

[Cancel] [OK]
```

### 3. **Error Handling**
- Try-catch untuk Firebase operation
- Alert sukses/gagal
- Console.error untuk debugging

### 4. **Event Propagation**
```typescript
onClick={(e) => {
  e.stopPropagation(); // Prevent opening detail modal
  handleDeleteSession(...);
}}
```

---

## 📊 User Flow

### Scenario 1: Admin Delete dari Table View
```
1. Admin login
2. Buka halaman "Hasil Ujian"
3. Lihat kolom "Aksi" (hanya admin yang lihat)
4. Klik tombol "🗑️ Hapus" pada row tertentu
5. Muncul confirmation dialog
6. Klik "OK"
7. Data dihapus dari Firebase
8. Alert "✅ Hasil ujian berhasil dihapus!"
9. Table auto-update (realtime listener)
```

### Scenario 2: Admin Delete dari Card View
```
1. Admin login
2. Buka halaman "Hasil Ujian"
3. Toggle ke "Per Santri" view
4. Klik tombol "🗑️" pada exam card
5. Muncul confirmation dialog
6. Klik "OK"
7. Data dihapus dari Firebase
8. Alert "✅ Hasil ujian berhasil dihapus!"
9. Card auto-update (realtime listener)
```

### Scenario 3: Admin Delete dari History Tab
```
1. Admin login
2. Buka halaman "Bank Soal"
3. Klik tab "🕐 Riwayat"
4. Klik tombol "🗑️ Hapus" pada history card
5. Muncul confirmation dialog
6. Klik "OK"
7. Data dihapus dari Firebase
8. Alert "✅ Riwayat ujian berhasil dihapus!"
9. History list auto-update (realtime listener)
```

### Scenario 4: Non-Admin Attempt (Blocked)
```
1. Guru Tahfidz login
2. Buka halaman "Hasil Ujian"
3. Tidak melihat kolom "Aksi" atau tombol delete
4. (Jika somehow bisa akses function via console)
5. Alert "⚠️ Hanya admin yang dapat menghapus hasil ujian!"
6. Delete operation dibatalkan
```

---

## 🔧 Technical Details

### Files Modified
1. **`src/pages/HasilUjianPage.tsx`**
   - Added `isAdmin` check
   - Added `handleDeleteSession()` function
   - Added "Aksi" column in table
   - Added delete button in table rows
   - Added delete button in card view
   - Updated colspan for empty state

2. **`src/pages/BankSoalPage.tsx`**
   - Added `handleDeleteHistory()` function
   - Added delete button in history cards
   - Added `remove` import from Firebase

### Firebase Operations
```typescript
import { remove } from 'firebase/database';

const sessionRef = ref(db, `sesi_ujian/${sessionId}`);
await remove(sessionRef);
```

**Path:** `sesi_ujian/{sessionId}`

### Realtime Updates
Data otomatis ter-update karena menggunakan Firebase Realtime Database listener:
```typescript
useEffect(() => {
  const sessionsRef = ref(db, 'sesi_ujian');
  const q = query(sessionsRef, orderByChild('status'), equalTo('selesai'));
  
  const unsubscribe = onValue(q, (snapshot) => {
    // Auto-update when data changes
  });
  
  return () => unsubscribe();
}, []);
```

---

## ⚠️ Important Notes

### 1. **Data Permanence**
- Data yang dihapus **TIDAK DAPAT DIKEMBALIKAN**
- Tidak ada fitur "Undo" atau "Restore"
- Pastikan confirmation dialog jelas

### 2. **Cascade Delete**
- Saat ini hanya menghapus data di `sesi_ujian/{id}`
- Tidak menghapus data terkait di collection lain (jika ada)
- Pertimbangkan cascade delete jika ada relasi

### 3. **Audit Trail**
- Saat ini tidak ada log siapa yang menghapus
- Pertimbangkan menambahkan audit log:
  ```typescript
  {
    action: 'delete',
    target: 'sesi_ujian',
    targetId: sessionId,
    deletedBy: user.uid,
    deletedAt: new Date().toISOString(),
    deletedData: sessionSnapshot
  }
  ```

### 4. **Bulk Delete**
- Function `handleBulkDelete()` sudah dibuat di HasilUjianPage
- Belum ada UI untuk select multiple
- Bisa ditambahkan checkbox + "Delete Selected" button

---

## 🎯 Future Enhancements

### 1. **Soft Delete**
```typescript
// Instead of remove(), update status
await update(sessionRef, {
  deleted: true,
  deleted_at: new Date().toISOString(),
  deleted_by: user.uid
});
```

### 2. **Bulk Delete UI**
```tsx
<input type="checkbox" onChange={handleSelectAll} />
<button onClick={() => handleBulkDelete(selectedIds)}>
  🗑️ Hapus Terpilih ({selectedIds.length})
</button>
```

### 3. **Restore Feature**
```tsx
<button onClick={() => handleRestore(sessionId)}>
  ↩️ Restore
</button>
```

### 4. **Audit Log**
```tsx
<div>
  Dihapus oleh: {deletedBy}
  Pada: {deletedAt}
</div>
```

### 5. **Export Before Delete**
```tsx
<button onClick={() => {
  exportToPDF(session);
  handleDeleteSession(session.id);
}}>
  🖨️ Export & Hapus
</button>
```

---

## ✅ Testing Checklist

- [x] Admin dapat melihat tombol delete
- [x] Non-admin tidak dapat melihat tombol delete
- [x] Confirmation dialog muncul saat klik delete
- [x] Data terhapus dari Firebase saat confirm
- [x] Alert sukses muncul setelah delete
- [x] Alert error muncul jika delete gagal
- [x] UI auto-update setelah delete (realtime)
- [x] Event propagation tidak trigger detail modal
- [x] Hover effect berfungsi dengan baik
- [x] Delete berfungsi di table view
- [x] Delete berfungsi di card view
- [x] Delete berfungsi di history tab
- [x] Permission check di function level
- [x] No TypeScript errors

---

## 🎉 Status: COMPLETED ✅

Fitur hapus hasil ujian sudah selesai diimplementasikan dan siap digunakan!

**Lokasi Fitur:**
1. ✅ Halaman Hasil Ujian → Table View → Kolom "Aksi"
2. ✅ Halaman Hasil Ujian → Card View → Tombol 🗑️ per exam
3. ✅ Bank Soal → Tab Riwayat → Tombol "🗑️ Hapus"

**Hak Akses:**
- ✅ Admin & Super Admin: Dapat menghapus
- ❌ Guru Tahfidz & User: Tidak dapat menghapus
