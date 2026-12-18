# Fix: Sinkronisasi Data Santri - Bank Soal vs Database Santri

## 🐛 Masalah yang Dilaporkan

Daftar santri yang akan diuji di halaman **Bank Soal** (`/bank-soal`) berbeda dengan database santri di halaman **Students** (`/students`).

## 🔍 Analisis Masalah

### Investigasi

1. **Kedua halaman menggunakan sumber data yang SAMA**:
   - Sumber: Firebase Realtime Database → path `students`
   - Bukan perbedaan antara Supabase vs Firebase

2. **Perbedaan implementasi yang ditemukan**:

   | Aspek | BankSoalPage (Sebelum) | StudentDatabasePage |
   |-------|----------------------|---------------------|
   | **Timing Load** | Hanya saat `view === 'generator' && currentStep === 1` | Saat component mount |
   | **Method** | `onValue()` (real-time listener) | `onValue()` via `useStudentData` hook |
   | **Filter Aktif** | ✅ `isStudentActive(val)` | ✅ `isStudentActive(s)` |
   | **Normalisasi Data** | ❌ Minimal | ✅ Lengkap (lembaga, kelas, dll) |

3. **Akar Masalah**:
   - BankSoalPage hanya load data santri ketika user membuka tab "Generator" dan berada di Step 1
   - Jika user langsung ke tab lain atau kembali ke Generator setelah data berubah, data bisa berbeda
   - Data tidak ter-load ulang secara konsisten seperti di StudentDatabasePage

## ✅ Solusi yang Diterapkan

### Perubahan di `BankSoalPage.tsx`

**SEBELUM:**
```typescript
useEffect(() => {
  if (view === 'generator' && currentStep === 1) {  // ❌ Conditional load
    setLoadingStudents(true);
    const studentsRef = ref(db, 'students');
    const unsub = onValue(studentsRef, snap => {
      // ... load data without proper filtering & normalization
    });
    return () => unsub();
  }
}, [view, currentStep]);  // ❌ Dependent on view & step
```

**SESUDAH:**
```typescript
useEffect(() => {
  // ✅ Load once on mount, then listen to real-time updates
  setLoadingStudents(true);
  const studentsRef = ref(db, 'students');
  const unsub = onValue(studentsRef, snap => {
    if (snap.exists()) {
      const raw = snap.val() as Record<string, any>;
      const items: Student[] = Object.entries(raw)
        // ✅ Filter santri aktif (konsisten dengan StudentDatabasePage)
        .filter(([_, val]) => val && typeof val === 'object' && isStudentActive(val))
        .map(([key, val]) => {
          // ✅ Normalisasi data lembaga
          const canonicalLembaga = formatInstitution(val.lembaga || val.tingkat || val.institution || '');
          return {
            ...val,
            id: key,
            nama: val.nama || val.Nama || '',
            tingkat: canonicalLembaga,
            lembaga: canonicalLembaga,
            institution: canonicalLembaga,
            // ... mapping lengkap
          };
        });
      setStudents(items);
    }
  });
  return () => unsub();
}, []); // ✅ Load once on mount
```

### Perubahan yang Dilakukan:

1. **Load Data Segera Saat Component Mount**
   - Tidak lagi menunggu user masuk ke tab Generator Step 1
   - Data langsung tersedia sejak halaman dibuka

2. **Konsistensi Filter `isStudentActive()`**
   - Sama persis dengan StudentDatabasePage
   - Menyaring santri dengan status:
     - ❌ Non-Aktif, Alumni, Lulus, Keluar, Pindah, Drop Out, Mutasi
     - ✅ Aktif (default jika tidak ada status)

3. **Normalisasi Data Lembaga**
   - Menggunakan `formatInstitution()` untuk standarisasi nama lembaga
   - SMPITA, SMAITA, MTA, SDITA → format konsisten

4. **Real-time Sync**
   - Tetap menggunakan `onValue()` untuk mendapat update real-time
   - Setiap perubahan di Firebase langsung ter-update di UI

## 🧪 Cara Verifikasi

### Test Case 1: Konsistensi Data Awal
1. Buka halaman `/students` → catat jumlah santri aktif
2. Buka halaman `/bank-soal` → catat jumlah santri di dropdown
3. **Expected**: Jumlah dan nama santri harus sama persis

### Test Case 2: Real-time Update
1. Buka `/bank-soal` di browser tab 1
2. Buka `/students` di browser tab 2
3. Edit status santri menjadi "Non-Aktif" di tab 2
4. **Expected**: Santri tersebut langsung hilang dari dropdown di tab 1 (setelah beberapa detik)

### Test Case 3: Filter Status
1. Pastikan ada santri dengan status:
   - Aktif ✅
   - Non-Aktif ❌
   - Alumni ❌
   - Lulus ❌
2. **Expected**: Hanya santri "Aktif" yang muncul di Bank Soal

## 📋 Kriteria Santri Aktif

Berdasarkan `src/utils/studentUtils.ts` → fungsi `isStudentActive()`:

### Santri AKTIF ✅ jika:
- Tidak ada field `status` (default: Aktif)
- `status = 'Aktif'` (case-insensitive)
- `isDeleted !== true`
- `isInactive !== true`

### Santri TIDAK AKTIF ❌ jika:
- `isDeleted === true`
- `isInactive === true`
- `status` atau `mutationStatus` bernilai:
  - non-aktif
  - non aktif
  - nonaktif
  - alumni
  - lulus
  - keluar
  - pindah
  - drop out
  - do
  - tidak aktif
  - mutasi

## 📝 File yang Dimodifikasi

1. ✅ `src/pages/BankSoalPage.tsx` (Main file - Production)
2. ✅ `BankSoalPage_HEAD.tsx` (Backup file - Konsistensi)

## 🎯 Impact & Benefits

### Sebelum Fix:
- ❌ Data santri bisa berbeda antara Bank Soal dan Database
- ❌ Data tidak load jika langsung ke tab selain Generator
- ❌ Santri non-aktif mungkin masih muncul (tergantung timing)

### Setelah Fix:
- ✅ Data santri konsisten di semua halaman
- ✅ Load data segera saat halaman dibuka
- ✅ Real-time sync dengan perubahan status santri
- ✅ Filter santri aktif sesuai aturan bisnis yang jelas
- ✅ Normalisasi data lembaga untuk konsistensi

## 🔗 Related Files

- **Data Source**: Firebase Realtime Database → `students`
- **Filter Function**: `src/utils/studentUtils.ts` → `isStudentActive()`
- **Hook**: `src/hooks/useStudentData.ts` (reference implementation)
- **UI Component**: `src/pages/BankSoalPage.tsx`

---

**Date**: 2026-08-29  
**Status**: ✅ Fixed  
**Tested**: Pending User Verification
