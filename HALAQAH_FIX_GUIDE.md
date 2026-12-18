# 🔧 Fix: Anggota Halaqah Tidak Sesuai dengan Data Import Excel

## ✅ **Masalah Sudah Diperbaiki**

### **Bug yang Ditemukan:**
Sistem membuat grouping halaqah berdasarkan `namaHalaqah` ATAU `guruHalaqah`. Ini menyebabkan:
1. ❌ Musyrif asrama menjadi nama group halaqah
2. ❌ Santri dengan `namaHalaqah` kosong tapi `guruHalaqah` terisi masuk ke group yang salah
3. ❌ Anggota halaqah tidak sesuai dengan data import Excel

### **Perbaikan yang Dilakukan:**
✅ Grouping halaqah HANYA berdasarkan `namaHalaqah`  
✅ `guruHalaqah` hanya digunakan untuk menentukan pembimbing, bukan untuk grouping  
✅ Musyrif asrama tidak akan menjadi nama group halaqah lagi

---

## 🚀 **Langkah Setelah Fix**

### **Step 1: Cleanup Data Lama**
Sebelum fix ini efektif, Anda perlu membersihkan data santri yang masih punya musyrif sebagai guru halaqah.

**Cara:**
```
1. Buka Force Cleanup Tool (Menu Sistem → Force Cleanup Tool)
2. Tab "Semua Santri"
3. Lihat berapa santri yang masih bermasalah
4. Klik "Cleanup Semua" untuk membersihkan sekaligus
5. Hard refresh browser (Ctrl+Shift+R)
```

**Atau gunakan Data Cleanup Tool:**
```
1. Buka Data Cleanup Tool (Menu Sistem → Data Cleanup Tool)
2. Tab "Pemindaian"
3. Klik "Mulai Pemindaian"
4. Review hasil
5. Klik "Bersihkan Semua Data"
```

---

### **Step 2: Re-import Excel (Jika Perlu)**
Jika setelah cleanup masih ada data yang tidak sesuai, re-import Excel:

**Cara:**
```
1. Buka Halaqah Management
2. Klik "Import Excel"
3. Pilih file Excel dengan kolom:
   - Nama Santri
   - NIS
   - Nama Halaqah
   - Guru Halaqah
   - Kelas
   - Lembaga
4. Klik "Import"
5. Tunggu proses selesai
```

**Format Excel yang Benar:**
| Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga |
|-------------|-----|--------------|--------------|-------|---------|
| Ahmad | 001 | Abu Bakar | Ustadz Wahyudi | 10A | SMAITA |
| Budi | 002 | Abu Bakar | Ustadz Wahyudi | 10A | SMAITA |
| Citra | 003 | Umar | Ustadz Ahmad | 10B | SMAITA |

**⚠️ PENTING:**
- Kolom **"Nama Halaqah"** = Nama kelompok halaqah (contoh: Abu Bakar, Umar, Utsman)
- Kolom **"Guru Halaqah"** = Nama pembimbing tahfidz (contoh: Ustadz Wahyudi, Ustadz Ahmad)
- **JANGAN** isi "Guru Halaqah" dengan nama musyrif asrama!

---

### **Step 3: Verifikasi**
Setelah cleanup dan re-import, verifikasi hasilnya:

**Cara:**
```
1. Buka Halaqah Management
2. Cari group "Abu Bakar" (atau nama halaqah lainnya)
3. Klik untuk melihat detail
4. Periksa daftar anggota
5. Bandingkan dengan data Excel
```

**Cek juga:**
- ✅ Tidak ada group dengan nama musyrif asrama (contoh: "Akh Ahmad Subhi")
- ✅ Semua santri masuk ke group yang sesuai dengan kolom "Nama Halaqah" di Excel
- ✅ Guru pembimbing sesuai dengan kolom "Guru Halaqah" di Excel

---

## 🔍 **Troubleshooting**

### **Problem 1: Masih ada group dengan nama musyrif**
**Penyebab:** Masih ada santri dengan `namaHalaqah` kosong tapi `guruHalaqah` terisi musyrif  
**Solusi:**
1. Gunakan Force Cleanup Tool
2. Tab "Semua Santri"
3. Cleanup semua santri bermasalah
4. Hard refresh browser

### **Problem 2: Anggota halaqah masih tidak sesuai**
**Penyebab:** Data di Excel tidak konsisten (typo, spasi, huruf besar/kecil)  
**Solusi:**
1. Cek file Excel, pastikan "Nama Halaqah" konsisten
2. Contoh SALAH: "Abu Bakar" vs "Abu bakar" vs "Abubakar"
3. Contoh BENAR: Semua "Abu Bakar" (konsisten)
4. Re-import Excel setelah diperbaiki

### **Problem 3: Santri tidak masuk ke halaqah manapun**
**Penyebab:** Kolom "Nama Halaqah" di Excel kosong  
**Solusi:**
1. Isi kolom "Nama Halaqah" di Excel
2. Re-import Excel
3. Atau tambahkan manual di Halaqah Management → Atur Anggota

---

## 📊 **Perbedaan Sebelum & Sesudah Fix**

### **SEBELUM FIX:**
```
Grouping Logic:
const gNameRaw = s.namaHalaqah || s.guruHalaqah || 'Belum Terplot';

Hasil:
- Group "Abu Bakar" → Santri dengan namaHalaqah = "Abu Bakar"
- Group "Akh Ahmad Subhi" → Santri dengan guruHalaqah = "Akh Ahmad Subhi" (SALAH!)
- Group "Ustadz Wahyudi" → Santri dengan guruHalaqah = "Ustadz Wahyudi" (SALAH!)
```

### **SESUDAH FIX:**
```
Grouping Logic:
const gNameRaw = s.namaHalaqah || 'Belum Terplot';

Hasil:
- Group "Abu Bakar" → Santri dengan namaHalaqah = "Abu Bakar" (BENAR!)
- Group "Umar" → Santri dengan namaHalaqah = "Umar" (BENAR!)
- Group "Belum Terplot" → Santri dengan namaHalaqah kosong (BENAR!)
- Tidak ada group dengan nama musyrif! ✅
```

---

## 📝 **Catatan Penting**

1. ✅ **namaHalaqah** = Nama kelompok halaqah (untuk grouping)
2. ✅ **guruHalaqah** = Nama pembimbing tahfidz (untuk display saja)
3. ❌ **JANGAN** gunakan nama musyrif asrama sebagai guru halaqah
4. ✅ Setelah fix, selalu cleanup data lama terlebih dahulu
5. ✅ Pastikan data Excel konsisten (tidak ada typo atau variasi nama)

---

## 🎯 **Checklist Setelah Fix**

- [ ] Cleanup data lama menggunakan Force Cleanup Tool atau Data Cleanup Tool
- [ ] Hard refresh browser (Ctrl+Shift+R)
- [ ] Re-import Excel jika perlu
- [ ] Verifikasi anggota halaqah sudah sesuai
- [ ] Cek tidak ada group dengan nama musyrif
- [ ] Test dengan beberapa halaqah untuk memastikan

---

**Dibuat:** 2026-05-10  
**Status:** ✅ Fixed  
**File yang Diubah:** `src/pages/HalaqahPage.tsx` (line 104)
