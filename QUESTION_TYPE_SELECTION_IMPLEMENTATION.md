# Implementasi Pemilihan Kategori Soal - Bank Soal Page

## 📋 Overview
Fitur ini memungkinkan penguji untuk memilih kategori soal yang akan di-generate, dengan aturan:
- **Kategori 1-2 (WAJIB)**: Minimal 1 harus dipilih
  - 1. Sambung Ayat
  - 2. Potongan Tengah
- **Kategori 3-4 (OPTIONAL)**: Boleh dipilih atau tidak
  - 3. Mundur/Reverse
  - 4. Identifikasi Halaman

**Total: 4 Kategori Soal**

## ✅ Fitur yang Sudah Diimplementasikan

### 1. **State Management**
```typescript
const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<Record<string, boolean>>({
  [TIPE.SAMBUNG]: true,      // Default: aktif
  [TIPE.MUNDUR]: false,       // Default: tidak aktif
  [TIPE.POTONGAN]: true,      // Default: aktif
  [TIPE.HALAMAN]: false,      // Default: tidak aktif
});
```

### 2. **UI Checkbox Selection**
Lokasi: Step 3 Generator (setelah pilih Juz & Paket, sebelum tombol Generate)

**Tampilan:**
- Grid layout responsif (auto-fit, minmax 200px)
- Kategori WAJIB (1-2): border gold saat dipilih
- Kategori OPTIONAL (3-4): border primary (biru) saat dipilih
- Icon visual untuk setiap kategori:
  - 🔗 1. Sambung Ayat
  - ✂️ 2. Potongan Tengah
  - ⏪ 3. Mundur/Reverse
  - 📄 4. Identifikasi Halaman
- Label "WAJIB" / "OPTIONAL" di bawah nama kategori

### 3. **Validasi Sebelum Generate**
```typescript
const hasRequired = selectedQuestionTypes[TIPE.SAMBUNG] !== false || 
                   selectedQuestionTypes[TIPE.POTONGAN] !== false;

if (!hasRequired) {
  alert('⚠️ Minimal 1 kategori soal dari kategori 1-2 harus dipilih!');
  return;
}
```

### 4. **Dynamic Scoring System**
Sistem poin dinamis berdasarkan jumlah soal yang di-generate:

```typescript
const TIPE_POIN_CONFIG: Record<number, number[]> = {
  2: [48, 50],               // Total 98
  3: [30, 30, 38],           // Total 98
  4: [20, 20, 28, 30],       // Total 98
};
```

**Cara Kerja:**
1. User pilih kategori soal (misal: Sambung Ayat + Potongan Tengah = 2 soal)
2. `generateSoal()` hanya generate soal untuk kategori yang dipilih
3. Setelah semua soal terkumpul, assign `maxScore` berdasarkan jumlah total:
   - Jika 2 soal → [48, 50]
   - Jika 3 soal → [30, 30, 38]
   - Jika 4 soal → [20, 20, 28, 30]
4. Skor akhir dikonversi ke skala 100: `(totalScore / 98) × 100`

### 5. **Integration dengan generateSoal()**
```typescript
let finalSoal = await generateSoal(
  pool, 
  smartUsedIds, 
  selectedPackage, 
  selectedQuestionTypes  // ✅ Pass selected types
);
```

Fungsi `generateSoal()` sudah dimodifikasi untuk:
- Menerima parameter `selectedTypes`
- Hanya generate soal untuk tipe yang dipilih (checked)
- Skip soal untuk tipe yang tidak dipilih (unchecked atau false)

## 🎯 Contoh Skenario

### Skenario 1: Minimal (2 soal)
**Pilihan User:**
- ✅ Sambung Ayat
- ❌ Potongan Tengah
- ❌ Mundur/Reverse
- ❌ Identifikasi Halaman

**Hasil:**
- Generate 2 soal (1 Sambung Ayat saja, karena hanya 1 kategori dipilih)
- Poin: [48, 50] = 98 total
- Skor akhir: (totalScore / 98) × 100

### Skenario 2: Default (2 soal)
**Pilihan User:**
- ✅ Sambung Ayat
- ✅ Potongan Tengah
- ❌ Mundur/Reverse
- ❌ Identifikasi Halaman

**Hasil:**
- Generate 2 soal (1 Sambung + 1 Potongan)
- Poin: [48, 50] = 98 total
- Skor akhir: (totalScore / 98) × 100

### Skenario 3: Lengkap (4 soal)
**Pilihan User:**
- ✅ Sambung Ayat
- ✅ Potongan Tengah
- ✅ Mundur/Reverse
- ✅ Identifikasi Halaman

**Hasil:**
- Generate 4 soal (1 Sambung + 1 Potongan + 1 Mundur + 1 Halaman)
- Poin: [20, 20, 28, 30] = 98 total
- Skor akhir: (totalScore / 98) × 100

### Skenario 4: Invalid (akan ditolak)
**Pilihan User:**
- ❌ Sambung Ayat
- ❌ Potongan Tengah
- ✅ Mundur/Reverse
- ✅ Identifikasi Halaman

**Hasil:**
- ⚠️ Alert: "Minimal 1 kategori soal dari kategori 1-2 harus dipilih!"
- Generate tidak dijalankan

## 🔧 Technical Details

### File Modified
- `d:\DATA\PROJEK\icentre attauhid\src\pages\BankSoalPage.tsx`

### Key Functions
1. **`getMaxScoreForQuestion(questionIndex, totalQuestions)`**
   - Helper untuk mendapatkan poin per soal
   - Input: index soal (0-based), total jumlah soal
   - Output: poin maksimal untuk soal tersebut

2. **`generateSoal(pool, usedIds, packageNum, selectedTypes)`**
   - Generate soal berdasarkan kategori yang dipilih
   - Assign `maxScore` setelah semua soal terkumpul
   - Return array `SoalGenerated[]` dengan field `maxScore`

3. **`handleGenerate()`**
   - Validasi minimal 1 kategori wajib dipilih
   - Pass `selectedQuestionTypes` ke `generateSoal()`

4. **`finalizeExam()`**
   - Hitung skor per soal: `maxScore - (KR×1) - (KS×2) - (KB×3)`
   - Total skor hafalan: sum of all question scores
   - Konversi ke skala 100: `(totalSkor / maxSkorTotal) × 100`

### Backward Compatibility
```typescript
const maxScore = s.maxScore || 20; // Fallback untuk soal lama
```
Soal yang di-generate sebelum update ini akan menggunakan fallback 20 poin per soal.

## 📊 Grading System (Konsisten dengan SIPELTA)

### Penilaian per Soal
- **KR (Kesalahan Ringan)**: -1 poin
- **KS (Kesalahan Sedang)**: -2 poin
- **KB (Kesalahan Berat)**: -3 poin
- **Skor Soal**: `max(0, maxScore - KR - 2×KS - 3×KB)`

### Nilai Akhir
- **Total Skor Hafalan**: Sum of all question scores (max 98)
- **Konversi ke 100**: `(totalSkor / 98) × 100`
- **KKM (Kriteria Ketuntasan Minimal)**: 86
- **Status**:
  - ≥ 86 → **LULUS** (hijau)
  - < 86 → **TIDAK LULUS** (merah)

## 🎨 UI/UX Features

### Visual Indicators
- **Kategori WAJIB**: 
  - Background: `${C.gold}15` saat dipilih
  - Border: `1px solid ${C.gold}`
  - Label: "WAJIB" (warning color)
  
- **Kategori OPTIONAL**:
  - Background: `${C.primary}15` saat dipilih
  - Border: `1px solid ${C.primary}`
  - Label: "OPTIONAL" (muted color)

### Responsive Design
- Grid auto-fit dengan minmax(200px, 1fr)
- Checkbox 16×16px dengan cursor pointer
- Smooth transition (0.2s) saat hover/select

### User Feedback
- Alert validation jika tidak ada kategori wajib dipilih
- Helper text: "(Minimal 1 dari kategori 1-3 wajib dipilih)"
- Visual distinction antara kategori wajib vs optional

## ✨ Next Steps (Optional Enhancements)

1. **Preset Templates**
   - "Mudah" → Sambung Ayat + Potongan Tengah
   - "Sedang" → + Mundur
   - "Sulit" → Semua kategori

2. **Save User Preferences**
   - Simpan pilihan terakhir user di localStorage
   - Auto-load saat buka halaman

3. **Statistics Dashboard**
   - Tampilkan distribusi kategori soal yang paling sering digunakan
   - Analisis tingkat kesulitan per kategori

4. **Custom Scoring**
   - Allow admin to customize point distribution
   - Different scoring for different exam types

## 📝 Testing Checklist

- [x] State initialization dengan default values
- [x] Checkbox toggle untuk setiap kategori
- [x] Validasi minimal 1 kategori wajib
- [x] Generate soal sesuai kategori yang dipilih
- [x] Dynamic scoring berdasarkan jumlah soal
- [x] Konversi skor ke skala 100
- [x] Backward compatibility dengan soal lama
- [x] UI responsif dan accessible
- [x] No TypeScript errors
- [x] Visual distinction antara wajib vs optional

## 🎉 Status: COMPLETED ✅

Semua fitur sudah diimplementasikan dan siap digunakan!
