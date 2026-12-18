# 🏢 Perbedaan Manajemen Halaqah vs Manajemen Asrama

## ⚠️ **PENTING: Ini adalah 2 Sistem yang BERBEDA!**

**Manajemen Halaqah** dan **Manajemen Asrama** adalah dua sistem terpisah yang mengelola aspek berbeda dari kehidupan santri. **JANGAN DICAMPUR!**

---

## 📊 **Perbandingan Lengkap**

| Aspek | Manajemen Halaqah | Manajemen Asrama |
|-------|-------------------|------------------|
| **Tujuan** | Mengelola kelompok tahfidz/hafalan Al-Quran | Mengelola tempat tinggal santri |
| **Route** | `/halaqah` | `/asrama-management` |
| **Database Field** | `namaHalaqah`, `guruHalaqah` | `dormitory` |
| **Pembimbing** | Guru Halaqah (Ustadz Tahfidz) | Musyrif Asrama |
| **Grouping** | Berdasarkan kelompok tahfidz | Berdasarkan gedung/kamar asrama |
| **Contoh Nama** | Abu Bakar (kelompok), Umar, Utsman | Asrama Abu Bakar, Asrama Zaid |
| **Master Data** | Tidak ada (dinamis) | Ada (`admin_asrama` table) |
| **Import Excel** | Kolom: Nama Halaqah, Guru Halaqah | Kolom: Asrama, Musyrif |
| **Kapasitas** | Tidak ada limit | Ada kapasitas per asrama |
| **Fungsi Utama** | Plotting santri ke kelompok tahfidz | Plotting santri ke gedung asrama |

---

## 🎯 **1. MANAJEMEN HALAQAH**

### **Fungsi:**
Mengelola kelompok tahfidz (hafalan Al-Quran) santri.

### **URL:**
```
http://localhost:8080/halaqah
```

### **Database Fields:**
```typescript
{
  namaHalaqah: string;      // Nama kelompok halaqah (contoh: "Kelompok 1", "Halaqah A")
  guruHalaqah: string;      // Nama guru pembimbing tahfidz (contoh: "Ustadz Ahmad")
}
```

### **Contoh Data:**
```json
{
  "nama": "Zahid Azzam Ramadhan",
  "namaHalaqah": "Kelompok Abu Bakar",  // ← Nama kelompok tahfidz
  "guruHalaqah": "Ustadz Ahmad Subhi",  // ← Guru pembimbing tahfidz
  "dormitory": "Asrama Abu Bakar"       // ← Ini untuk asrama, bukan halaqah!
}
```

### **Format Excel untuk Import Halaqah:**
| Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga |
|-------------|-----|--------------|--------------|-------|---------|
| Zahid Azzam | 001 | Kelompok 1 | Ustadz Ahmad | 10A | SMAITA |
| Hizfar Fahlavi | 002 | Kelompok 1 | Ustadz Ahmad | 10A | SMAITA |
| Dzikril Huda | 003 | Kelompok 2 | Ustadz Budi | 10B | SMAITA |

**Kolom yang WAJIB:**
- ✅ **Nama Santri** - Nama lengkap santri
- ✅ **Nama Halaqah** - Nama kelompok tahfidz (bukan nama asrama!)
- ✅ **Guru Halaqah** - Nama guru pembimbing tahfidz (bukan musyrif asrama!)

**Kolom OPSIONAL:**
- NIS, Kelas, Lembaga

### **Fitur:**
1. ✅ Plotting santri ke kelompok tahfidz
2. ✅ Assign guru pembimbing per kelompok
3. ✅ Import Excel untuk plotting massal
4. ✅ Edit anggota kelompok
5. ✅ Edit guru pembimbing
6. ✅ View mode: Cards atau Table

### **Grouping Logic:**
```typescript
// Grouping berdasarkan namaHalaqah
const groupKey = `${lembaga}_${namaHalaqah}`;
// Contoh: "SMAITA_Kelompok 1"
```

---

## 🏠 **2. MANAJEMEN ASRAMA**

### **Fungsi:**
Mengelola tempat tinggal (gedung asrama) santri.

### **URL:**
```
http://localhost:8080/asrama-management
```

### **Database Fields:**
```typescript
{
  dormitory: string;        // Nama asrama (contoh: "Asrama Abu Bakar", "Asrama Zaid")
  // Tidak ada field guruHalaqah atau namaHalaqah di sini!
}
```

### **Master Data Asrama:**
Database: `admin_asrama`
```json
{
  "asrama-abu-bakar": {
    "name": "Asrama Abu Bakar",
    "code": "ABU",
    "capacity": 20,
    "musyrif": "Ustadz Wahyudi Abu Amr, Lc.",
    "location": "Gedung A"
  }
}
```

### **Contoh Data Santri:**
```json
{
  "nama": "Zahid Azzam Ramadhan",
  "dormitory": "Asrama Abu Bakar",      // ← Nama gedung asrama
  "namaHalaqah": "Kelompok 1",          // ← Ini untuk halaqah, bukan asrama!
  "guruHalaqah": "Ustadz Ahmad Subhi"   // ← Ini untuk halaqah, bukan asrama!
}
```

### **Format Excel untuk Import Asrama:**
| No | Asrama | Musyrif | Nama | Jam Masuk |
|----|--------|---------|------|-----------|
| 1 | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr | Zahid Azzam | 20:00 |
| 2 | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr | Hizfar Fahlavi | 20:15 |
| 3 | Asrama Zaid | Akh Ahmad Subhi | Dzikril Huda | 19:45 |

**Kolom yang WAJIB:**
- ✅ **Asrama** - Nama gedung asrama
- ✅ **Musyrif** - Nama musyrif asrama (pengawas asrama)
- ✅ **Nama** - Nama santri

**Kolom OPSIONAL:**
- Jam Masuk (untuk absensi kembali asrama)

### **Fitur:**
1. ✅ Master data asrama (CRUD)
2. ✅ Kapasitas tracking per asrama
3. ✅ Assign musyrif per asrama
4. ✅ Import Excel untuk absensi "Kembali Asrama"
5. ✅ View penghuni per asrama
6. ✅ Statistik kapasitas

### **Grouping Logic:**
```typescript
// Grouping berdasarkan dormitory
const groupKey = dormitory;
// Contoh: "Asrama Abu Bakar"
```

---

## ⚠️ **KESALAHAN UMUM**

### **❌ SALAH: Mencampur Data Asrama dengan Halaqah**

**Contoh Kesalahan:**
```json
{
  "nama": "Zahid Azzam",
  "namaHalaqah": "Asrama Abu Bakar",    // ❌ SALAH! Ini nama asrama, bukan halaqah
  "guruHalaqah": "Ustadz Wahyudi Abu Amr"  // ❌ SALAH! Ini musyrif asrama, bukan guru halaqah
}
```

**Akibat:**
- ❌ Sistem akan membuat group halaqah dengan nama "Asrama Abu Bakar"
- ❌ Musyrif asrama akan muncul sebagai guru halaqah
- ❌ Data tidak sesuai dengan tujuan sistem

---

### **✅ BENAR: Memisahkan Data Asrama dan Halaqah**

**Contoh Benar:**
```json
{
  "nama": "Zahid Azzam",
  
  // Data Asrama:
  "dormitory": "Asrama Abu Bakar",      // ✅ Nama gedung asrama
  
  // Data Halaqah:
  "namaHalaqah": "Kelompok 1",          // ✅ Nama kelompok tahfidz
  "guruHalaqah": "Ustadz Ahmad Subhi"   // ✅ Guru pembimbing tahfidz
}
```

**Hasil:**
- ✅ Santri tinggal di "Asrama Abu Bakar" (dikelola oleh Musyrif)
- ✅ Santri belajar tahfidz di "Kelompok 1" (dibimbing oleh Ustadz Ahmad)
- ✅ Data terpisah dan jelas

---

## 📋 **KAPAN MENGGUNAKAN YANG MANA?**

### **Gunakan MANAJEMEN HALAQAH untuk:**
- ✅ Plotting santri ke kelompok tahfidz
- ✅ Assign guru pembimbing tahfidz
- ✅ Monitoring hafalan per kelompok
- ✅ Absensi halaqah
- ✅ Evaluasi hafalan

### **Gunakan MANAJEMEN ASRAMA untuk:**
- ✅ Plotting santri ke gedung asrama
- ✅ Assign musyrif asrama
- ✅ Monitoring kapasitas asrama
- ✅ Absensi "Kembali Asrama"
- ✅ Manajemen fasilitas asrama

---

## 🔍 **CARA MENGIDENTIFIKASI DATA YANG SALAH**

### **Cek 1: Nama Group Halaqah**
```
❌ SALAH: "Asrama Abu Bakar", "Asrama Zaid", "Asrama Umar"
✅ BENAR: "Kelompok 1", "Halaqah A", "Kelompok Abu Bakar"
```

### **Cek 2: Nama Guru Halaqah**
```
❌ SALAH: "Ustadz Wahyudi Abu Amr" (ini musyrif asrama)
✅ BENAR: "Ustadz Ahmad Subhi" (guru tahfidz)
```

### **Cek 3: Field Database**
```typescript
// Cek di Firebase atau Force Cleanup Tool:
{
  "namaHalaqah": "Asrama Abu Bakar"  // ❌ SALAH! Ini nama asrama
}

// Seharusnya:
{
  "namaHalaqah": "Kelompok 1",       // ✅ Nama kelompok tahfidz
  "dormitory": "Asrama Abu Bakar"    // ✅ Nama asrama
}
```

---

## 🛠️ **CARA MEMPERBAIKI DATA YANG SALAH**

### **Jika Data Tercampur:**

**Step 1: Identifikasi Data Salah**
```
1. Buka Force Cleanup Tool
2. Tab "Semua Santri"
3. Cari santri dengan:
   - namaHalaqah = "Asrama ..." (nama asrama)
   - guruHalaqah = "Ustadz Wahyudi Abu Amr" (musyrif asrama)
```

**Step 2: Cleanup Data Salah**
```
1. Klik "Cleanup Semua" untuk menghapus data salah
2. Atau cleanup satu per satu
3. Hard refresh browser (Ctrl+Shift+R)
```

**Step 3: Import Data yang Benar**
```
1. Siapkan Excel dengan format yang BENAR:
   - Untuk Halaqah: Nama Halaqah, Guru Halaqah
   - Untuk Asrama: Asrama, Musyrif
2. Import ke sistem yang SESUAI:
   - Halaqah → /halaqah
   - Asrama → /asrama-management
```

---

## 📝 **TEMPLATE EXCEL**

### **Template untuk Manajemen Halaqah:**
```
Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga
------------|-----|--------------|--------------|-------|--------
Zahid       | 001 | Kelompok 1   | Ustadz Ahmad | 10A   | SMAITA
Hizfar      | 002 | Kelompok 1   | Ustadz Ahmad | 10A   | SMAITA
```

### **Template untuk Manajemen Asrama:**
```
No | Asrama           | Musyrif              | Nama   | Jam Masuk
---|------------------|----------------------|--------|----------
1  | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr | Zahid  | 20:00
2  | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr | Hizfar | 20:15
```

---

## 🎯 **KESIMPULAN**

| Sistem | Field Database | Contoh Nilai | Pembimbing |
|--------|----------------|--------------|------------|
| **Halaqah** | `namaHalaqah` | "Kelompok 1" | Guru Halaqah (Ustadz Tahfidz) |
| **Halaqah** | `guruHalaqah` | "Ustadz Ahmad" | - |
| **Asrama** | `dormitory` | "Asrama Abu Bakar" | Musyrif Asrama |

**Ingat:**
- ✅ **Halaqah** = Kelompok tahfidz (untuk belajar hafalan)
- ✅ **Asrama** = Gedung tempat tinggal (untuk tidur/istirahat)
- ❌ **JANGAN DICAMPUR!**

---

## 📞 **Troubleshooting**

**Q: Kenapa "Asrama Abu Bakar" muncul sebagai nama halaqah?**  
A: Karena data salah diimport. Field `namaHalaqah` terisi dengan nama asrama. Gunakan Force Cleanup Tool untuk membersihkan.

**Q: Kenapa musyrif asrama muncul sebagai guru halaqah?**  
A: Karena data salah diimport. Field `guruHalaqah` terisi dengan nama musyrif. Gunakan Force Cleanup Tool untuk membersihkan.

**Q: Excel saya hanya punya kolom Asrama dan Musyrif, bagaimana import halaqah?**  
A: Excel Anda untuk Asrama Management, bukan Halaqah Management. Buat Excel baru dengan kolom "Nama Halaqah" dan "Guru Halaqah".

**Q: Apakah satu santri bisa punya asrama DAN halaqah?**  
A: Ya! Satu santri HARUS punya keduanya:
- `dormitory` = Tempat tinggal (Asrama Abu Bakar)
- `namaHalaqah` = Kelompok tahfidz (Kelompok 1)

---

**Dibuat:** 2026-05-10  
**Status:** 📚 Dokumentasi Lengkap  
**Tujuan:** Mencegah kebingungan antara Manajemen Halaqah dan Manajemen Asrama
