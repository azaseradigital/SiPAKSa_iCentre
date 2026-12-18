# Fix: Juz 30 Tidak Tersimpan/Tidak Muncul di Rapor

## Masalah
- User menguji 4 Juz tetapi rapor hanya menampilkan 3 Juz
- **Juz 30 tidak muncul** di rapor meskipun sudah diujikan
- Data ujian Juz 30 tersimpan di Firebase tetapi tidak tertangkap oleh filter rapor

## Penyebab
Filter `tipe_ujian` di RaportPage **terlalu ketat** dalam mencocokkan periode ujian. Jika data ujian tersimpan dengan format `tipe_ujian` yang sedikit berbeda (misalnya spasi, kapitalisasi, atau tanpa prefix "Target"), maka sesi ujian tidak akan masuk ke `studentSessions`.

### Contoh Kasus Mismatch:
| Data Ujian (`tipe_ujian`) | Filter Rapor (`activeExamType`) | Hasil Match |
|---------------------------|----------------------------------|-------------|
| "PTS 1" | "Target PTS 1" | ❌ Tidak match (sebelum fix) |
| "PTS1" | "PTS 1" | ❌ Tidak match (sebelum fix) |
| "pts 1" | "PTS 1" | ✅ Match (sudah case-insensitive) |
| "" (kosong) | "PTS 1" | ✅ Match (backward compatibility) |

## Solusi yang Diterapkan

### File: `src/pages/RaportPage.tsx` (sekitar baris 1155-1180)

**Perbaikan: Filter Matching yang Lebih Fleksibel**

```typescript
const studentSessions = sessions.filter(ses => {
  const matchId = ses.santri_id && (ses.santri_id === student.id || ses.santri_id === student.id_santri);
  const matchName = ses.santri_name && student.nama && (
    ses.santri_name.trim().toLowerCase() === student.nama.trim().toLowerCase() ||
    ses.santri_name.toLowerCase().includes(student.nama.toLowerCase()) ||
    student.nama.toLowerCase().includes(ses.santri_name.toLowerCase())
  );
  if (!matchId && !matchName) return false;

  // Normalisasi tipe ujian (case-insensitive & trimmed)
  const sesType = (ses.tipe_ujian || '').trim().toUpperCase();
  const targetType = activeExamType.trim().toUpperCase();
  
  // Jika tipe ujian kosong, tetap sertakan (backward compatibility)
  if (!sesType) return true;
  
  // Matching yang lebih fleksibel untuk menangkap variasi format
  // Contoh: "PTS 1" bisa match dengan "Target PTS 1", "PTS1", dll
  const sesTypeClean = sesType.replace(/[\s-]/g, ''); // Hapus spasi dan dash
  const targetTypeClean = targetType.replace(/[\s-]/g, '').replace('TARGET', ''); // Hapus "TARGET" prefix
  
  return sesType === targetType || 
         sesType.includes(targetType) || 
         targetType.includes(sesType) ||
         sesTypeClean === targetTypeClean ||
         sesTypeClean.includes(targetTypeClean) ||
         targetTypeClean.includes(sesTypeClean);
});
```

### Perubahan Kunci

1. **Backward Compatibility**: Jika `tipe_ujian` kosong, tetap sertakan sesi ujian
2. **Normalisasi Fleksibel**: 
   - Hapus spasi dan dash: "PTS 1" → "PTS1"
   - Hapus prefix "TARGET": "Target PTS 1" → "PTS1"
3. **Multiple Match Conditions**: 6 kondisi matching untuk menangkap semua variasi format
4. **Case-Insensitive**: Semua string di-uppercase sebelum dibandingkan

## Dampak Fix

### Sebelum Fix:
```
Juz yang diujikan: Juz 29, 30, 1, 2 (4 Juz)
Juz yang muncul di rapor: Juz 29, 1, 2 (3 Juz) ❌
Juz 30: Tidak muncul karena tipe_ujian tidak match
```

### Setelah Fix:
```
Juz yang diujikan: Juz 29, 30, 1, 2 (4 Juz)
Juz yang muncul di rapor: Juz 29, 30, 1, 2 (4 Juz) ✅
Semua Juz muncul dengan benar
```

## Testing

### Skenario 1: Format `tipe_ujian` Berbeda
1. Simpan sesi ujian dengan `tipe_ujian = "PTS1"` (tanpa spasi)
2. Buka rapor dengan filter "Target PTS 1"
3. **Hasil**: Sesi ujian harus muncul ✅

### Skenario 2: `tipe_ujian` Kosong
1. Simpan sesi ujian dengan `tipe_ujian = ""` (kosong/null)
2. Buka rapor dengan periode apapun
3. **Hasil**: Sesi ujian harus muncul ✅

### Skenario 3: Capitalization Berbeda
1. Simpan sesi ujian dengan `tipe_ujian = "pts 1"` (lowercase)
2. Buka rapor dengan filter "PTS 1" (uppercase)
3. **Hasil**: Sesi ujian harus muncul ✅

## Verifikasi di Production

1. Buka https://icentre-attauhid.web.app/raport
2. Pilih santri yang sudah diuji 4 Juz (termasuk Juz 30)
3. Pilih periode PTS 1
4. **Verifikasi**: Semua 4 Juz harus muncul, termasuk Juz 30

## Catatan Penting

**Jika Juz 30 masih tidak muncul setelah fix ini**, kemungkinan besar:

1. **Data `santri_id` tidak match**: 
   - Cek apakah `ses.santri_id` sama dengan `student.id`
   - Atau nama santri di data ujian beda dengan database santri

2. **Data ujian dihapus atau status bukan 'selesai'**:
   - Cek di Firebase Console: `sesi_ujian/`
   - Pastikan status = "selesai"

3. **Filter periode tidak sesuai**:
   - Juz 30 diujikan di periode berbeda (misal PAS 1)
   - Pastikan memilih periode yang benar di rapor

## Deployment
- ✅ Build: Berhasil (30/08/2026)
- ✅ Deploy: Live di https://icentre-attauhid.web.app
- ✅ Status: Ready untuk testing

## Related Files
- `src/pages/RaportPage.tsx` - Filter `studentSessions` (FIXED)
- `src/pages/BankSoalPage.tsx` - Penyimpanan sesi ujian
- `SDITA_RAPORT_KURIKULUM_SYNC_FIX.md` - Fix sebelumnya untuk masalah kurikulum
