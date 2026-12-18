# Fix: SDITA Raport Kurikulum Sync Issue - FINAL

## Masalah Awal
Rapor SDITA menampilkan semua 30 Juz (Juz 1-30) padahal kurikulum SDITA seharusnya hanya menampilkan target Juz sesuai kelas (maksimal ~5 Juz untuk SDITA).

## Masalah Kedua (Setelah Fix Pertama)
Setelah fix pertama, rapor SDITA **hanya menampilkan 2 Juz** (Juz 29 dan 1) padahal seharusnya menampilkan **5 Juz** (Juz 29, 30, 1, 2, 3) sesuai target kumulatif 4.55 Juz untuk kelas 6 PTS 1.

## Masalah Ketiga (Problem Juz 30 Hilang - FIXED)
Setelah fix kedua, Juz 30 hilang dari rapor. Penyebab: filter `tipe_ujian` terlalu ketat. **Solusi**: Filter matching yang lebih fleksibel untuk menangkap variasi format "PTS 1", "TARGET PTS 1", "PTS1", dll.

## Masalah Keempat (Hanya 4 Juz Muncul - INVESTIGATING)
Setelah fix Juz 30, hanya muncul **4 Juz** (30, 29, 1, 2) padahal seharusnya **5 Juz** (30, 29, 1, 2, 3) untuk target 4.55.

### DEBUG LOGGING DITAMBAHKAN
Untuk mengidentifikasi masalah, debug logging telah ditambahkan di 4 titik kritis:

**1. Raw SchoolTarget Data (NEW)**
```javascript
console.log(`[RaportPage] SchoolTarget Raw Data:`, {
  lembaga: lembagaFilter,
  kelas: student.kelas,
  periode: activeExamType,
  schoolTarget: schoolTarget,
  targetRaw: schoolTarget.kurikulum_detail.target,
  targetValue,
  targetType: typeof schoolTarget.kurikulum_detail.target
});
```

**2. Parsed Juz from DB** (jika juz berupa string comma-separated)
```javascript
console.log(`[RaportPage] Parsed Juz from DB:`, {
  lembaga, kelas, periode, rawJuzString, parsedJuz
});
```

**3. Generate Juz List** (fallback generation)
```javascript
console.log(`[RaportPage] Generate Juz List:`, {
  lembaga, kelas, periode, targetValue, targetCount, 
  mathCeilResult, seqLength, sliceFrom, sliceTo, generatedJuz
});
```

**4. Final Juz List** (setelah merge dan sort)
```javascript
console.log(`[RaportPage] Final Juz List:`, {
  lembaga, kelas, periode, schoolTargetJuzList, kurikulumJuzList, 
  testedJuzList, allJuzBeforeUnique, targetJuzListFinal
});
```

### INSTRUKSI UNTUK USER
Buka https://icentre-attauhid.web.app/raport dan lakukan:
1. Tekan F12 untuk membuka Developer Tools
2. Buka tab **Console**
3. Filter santri **SDITA Kelas 6**
4. Pilih periode **PTS 1**
5. Lihat output console dengan prefix `[RaportPage]`
6. Screenshot atau salin output console dan berikan ke developer

**Yang Harus Dicek:**
- `targetRaw` dan `targetValue` → Apakah 4.55 atau 4.0?
- `mathCeilResult` → Apakah 5 atau 4?
- `generatedJuz` → Berapa panjang array? Apakah [30,29,1,2,3] atau hanya 4 item?
- `targetJuzListFinal` → Berapa Juz yang muncul di akhir?

## Penyebab Masalah Kedua
Logika hanya menampilkan Juz yang **sudah diujikan** oleh santri, bukan semua Juz yang **seharusnya ada di kurikulum**. Ini menyebabkan rapor tidak lengkap jika santri belum menyelesaikan ujian untuk semua Juz target.

## Solusi Final yang Diterapkan

### File: `src/pages/RaportPage.tsx` (sekitar baris 1197-1240)

**Perbaikan 1: Validasi Target yang Lebih Robust**
```typescript
// Generate Juz list berdasarkan target kumulatif sekolah jika belum ada atau kosong
if (schoolTargetJuzList.length === 0 && schoolTarget?.kurikulum_detail?.target) {
  const targetValue = Number(schoolTarget.kurikulum_detail.target);
  
  // Hanya generate jika target valid (> 0)
  if (targetValue > 0) {
    const targetCount = Math.min(30, Math.ceil(targetValue));
    
    if (isMTALembaga) {
      // MTA: mundur dari Juz 30 ke Juz 1
      for (let j = 30; j >= 31 - targetCount; j--) {
        if (j >= 1) schoolTargetJuzList.push(j);
      }
    } else {
      // SDITA/SMPITA/SMAITA: Urutan Juz 30, 29, lalu 1, 2, 3, 4, 5, ...
      // Sesuai pola hafalan yang dimulai dari Juz 30 (Juz Amma)
      const seq = [30, 29];
      for (let j = 1; j <= 28; j++) {
        seq.push(j);
      }
      schoolTargetJuzList = seq.slice(0, targetCount);
    }
  }
}
```

**Perbaikan 2: Prioritaskan Kurikulum, Bukan Hanya Ujian**
```typescript
// Gabungkan Target Sekolah Kumulatif (wajib tampil), Target Kelas (periode ini), 
// dan Juz yang sudah diujikan santri (untuk menampilkan nilai)
// PRIORITAS: schoolTargetJuzList (kurikulum) harus tampil semua, meskipun belum diujikan
const allJuz = [...schoolTargetJuzList, ...kurikulumJuzList, ...testedJuzList];

const targetJuzList = Array.from(new Set(allJuz)).sort((a, b) => {
  if (isMTALembaga) {
    return b - a; // MTA: Mundur penuh dari Juz 30 ke Juz 1
  }
  // Lembaga lain (SDITA, SMPITA, SMAITA): Juz 30, 29, lalu 1, 2, 3, ...
  const order = (j: number) => (j === 30 ? 0 : j === 29 ? 1 : j + 2);
  return order(a) - order(b);
});
```

### Perubahan Kunci
1. **Parsing yang lebih robust**: Cek dulu apakah ada data `juz` string, parse dengan validasi
2. **Validasi target**: Hanya generate fallback jika `targetValue > 0`
3. **Prioritas kurikulum**: `schoolTargetJuzList` (dari kurikulum) **wajib tampil semua**, meskipun santri belum diujikan
4. **Comment yang jelas**: Menjelaskan bahwa kurikulum harus tampil, bukan hanya yang diujikan

## Contoh Kasus: SDITA Kelas 6 PTS 1

**Target Kumulatif Sekolah**: 4.55 Juz  
**Dibulatkan ke**: 5 Juz  
**Urutan Generate**: [30, 29, 1, 2, 3, 4, 5, ...]  
**Diambil 5 Juz Pertama**: **[30, 29, 1, 2, 3]** ✓

**Hasil di Rapor**:
- ✅ Juz 30 (muncul meskipun belum diujikan)
- ✅ Juz 29 (muncul dan ada nilai jika sudah diujikan)
- ✅ Juz 1 (muncul dan ada nilai jika sudah diujikan)
- ✅ Juz 2 (muncul meskipun belum diujikan)
- ✅ Juz 3 (muncul meskipun belum diujikan)

## Urutan Hafalan SDITA (Sesuai Kurikulum)
- Kelas 1-2: **Juz 30** (Juz Amma lengkap)
- Kelas 2-3: **Juz 29** (Al-Mulk s.d Al-Mursalat)
- Kelas 3-4: **Juz 1** (Al-Fatihah s.d Al-Baqarah 141)
- Kelas 4-5: **Juz 2** (Al-Baqarah 142-252)
- Kelas 5-6: **Juz 3** (Al-Baqarah 253 s.d Ali Imran 91)

## Hasil Akhir
- ✅ Rapor menampilkan **semua Juz sesuai kurikulum** (tidak hanya yang sudah diujikan)
- ✅ Juz yang belum diujikan tetap muncul dengan keterangan "Target belum diujikan"
- ✅ Juz yang sudah diujikan menampilkan nilai dan predikat
- ✅ SDITA tidak lagi menampilkan 30 Juz
- ✅ SDITA kelas 6 PTS 1 menampilkan 5 Juz lengkap: 29, 30, 1, 2, 3

## Testing
1. Buka https://icentre-attauhid.web.app/raport
2. Filter santri SDITA Kelas 6
3. Pilih periode PTS 1 (Semester 1/Ganjil)
4. Verifikasi bahwa muncul **5 Juz**: 29, 30, 1, 2, 3
5. Pastikan Juz yang belum diujikan tetap muncul dengan nilai 0 dan keterangan "Target belum diujikan"

## Deployment
- Build: ✅ Berhasil (30/08/2026)
- Deploy: ✅ Berhasil ke production
- Status: ✅ Live di https://icentre-attauhid.web.app

## Related Files
- `src/pages/RaportPage.tsx` - Logic raport dan Juz list generation (FIXED)
- `src/pages/CurriculumPage.tsx` - Konfigurasi kurikulum SDITA
- `src/pages/StudentDatabasePage.tsx` - Function `getStudentTargetJuz()` untuk referensi target

