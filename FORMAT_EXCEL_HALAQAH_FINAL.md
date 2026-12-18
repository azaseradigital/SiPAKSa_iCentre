# 📊 Format Excel Halaqah - Sesuai Kebutuhan Anda

## ✅ **Format Excel yang BENAR (Berdasarkan Screenshot Anda)**

### **Kolom-kolom yang Ada:**

| No | Kolom | Contoh Data | Keterangan |
|----|-------|-------------|------------|
| 1 | **NIS** | 0103940406 | Nomor Induk Siswa |
| 2 | **NISN** | 19040221110000 | Nomor Induk Siswa Nasional |
| 3 | **NIK** | 19710210000000 | Nomor Induk Kependudukan |
| 4 | **Nama Halaqah** | Ustadz Sujeng | ⚠️ Nama kelompok halaqah |
| 5 | **Guru Halaqah** | Ustadz Sujeng | ✅ Nama guru pembimbing |
| 6 | **Kelas** | 10A | Kelas santri |
| 7 | **Nama Santri** | Ahmad Nizam | Nama lengkap santri |
| 8 | **Lembaga** | SMAITA | Tingkat pendidikan |
| 9 | **Status** | Lengkap / Alumni / NISN kosong | Status data |
| 10 | **Alumni/Non Alumni** | Alumni / Non Alumni | Status kelulusan |

---

## 🎯 **Analisis Format Anda:**

### **Yang SUDAH BENAR:**
1. ✅ Ada kolom "Nama Halaqah"
2. ✅ Ada kolom "Guru Halaqah"
3. ✅ Ada kolom identitas lengkap (NIS, NISN, NIK)
4. ✅ Ada kolom Kelas dan Lembaga

### **Yang PERLU DIPERHATIKAN:**
1. ⚠️ **Kolom "Nama Halaqah" diisi dengan "Ustadz Sujeng"**
   - Ini seharusnya nama KELOMPOK, bukan nama guru
   - Contoh yang lebih baik: "Kelompok Ustadz Sujeng", "Halaqah 1", "Kelompok A"

2. ⚠️ **Kolom "Guru Halaqah" juga diisi dengan "Ustadz Sujeng"**
   - Ini sudah benar jika Ustadz Sujeng adalah guru pembimbing
   - Tapi nama kelompok dan nama guru sebaiknya dibedakan

---

## 📋 **Rekomendasi Format yang Lebih Baik:**

### **Opsi 1: Nama Kelompok = "Kelompok [Nama Guru]"**

| NIS | NISN | NIK | Nama Halaqah | Guru Halaqah | Kelas | Nama Santri | Lembaga | Status | Alumni/Non Alumni |
|-----|------|-----|--------------|--------------|-------|-------------|---------|--------|-------------------|
| 0103940406 | 19040221110000 | 19710210000000 | **Kelompok Ustadz Sujeng** | Ustadz Sujeng | 10A | Ahmad Nizam | SMAITA | Lengkap | Non Alumni |
| 0004188556 | 19710210000000 | 19710210000000 | **Kelompok Ustadz Sujeng** | Ustadz Sujeng | 10A | Alfattah Fayadhan Ispan | SMAITA | Lengkap | Non Alumni |
| 0061055465 | 31710090908000 | - | **Kelompok Ustadz Sujeng** | Ustadz Sujeng | 10A | Ahmad Hafiz El Haeqi | SMAITA | Lengkap | Non Alumni |

**Keuntungan:**
- ✅ Jelas bahwa ini kelompok, bukan nama guru
- ✅ Mudah dibedakan dengan kolom "Guru Halaqah"
- ✅ Konsisten dengan konsep "kelompok"

---

### **Opsi 2: Nama Kelompok = Nomor/Huruf**

| NIS | NISN | NIK | Nama Halaqah | Guru Halaqah | Kelas | Nama Santri | Lembaga | Status | Alumni/Non Alumni |
|-----|------|-----|--------------|--------------|-------|-------------|---------|--------|-------------------|
| 0103940406 | 19040221110000 | 19710210000000 | **Halaqah 1** | Ustadz Sujeng | 10A | Ahmad Nizam | SMAITA | Lengkap | Non Alumni |
| 0004188556 | 19710210000000 | 19710210000000 | **Halaqah 1** | Ustadz Sujeng | 10A | Alfattah Fayadhan Ispan | SMAITA | Lengkap | Non Alumni |
| 0061055465 | 31710090908000 | - | **Halaqah 1** | Ustadz Sujeng | 10A | Ahmad Hafiz El Haeqi | SMAITA | Lengkap | Non Alumni |
| 0061998604 | 19710110000000 | - | **Halaqah 2** | Ustadz Budi | 10A | Acka Ruhul Afta'isry | SMAITA | Lengkap | Alumni |
| 0068474652 | 18050114120800 | - | **Halaqah 2** | Ustadz Budi | 10A | Davin f achrozi | SMAITA | Lengkap | Non Alumni |

**Keuntungan:**
- ✅ Lebih sederhana
- ✅ Mudah diingat (Halaqah 1, 2, 3, dst.)
- ✅ Tidak tergantung nama guru (jika guru ganti, nama kelompok tetap)

---

### **Opsi 3: Tetap Pakai Format Anda (Nama Halaqah = Nama Guru)**

Jika Anda ingin tetap menggunakan format seperti screenshot:

| NIS | NISN | NIK | Nama Halaqah | Guru Halaqah | Kelas | Nama Santri | Lembaga | Status | Alumni/Non Alumni |
|-----|------|-----|--------------|--------------|-------|-------------|---------|--------|-------------------|
| 0103940406 | 19040221110000 | 19710210000000 | **Ustadz Sujeng** | Ustadz Sujeng | 10A | Ahmad Nizam | SMAITA | Lengkap | Non Alumni |
| 0004188556 | 19710210000000 | 19710210000000 | **Ustadz Sujeng** | Ustadz Sujeng | 10A | Alfattah Fayadhan Ispan | SMAITA | Lengkap | Non Alumni |

**Catatan:**
- ⚠️ Nama Halaqah dan Guru Halaqah sama
- ⚠️ Sistem akan membuat group dengan nama "Ustadz Sujeng"
- ✅ Masih bisa digunakan, tapi kurang ideal

---

## 🔧 **Update Sistem untuk Mendukung Format Anda:**

Saya perlu update sistem agar bisa membaca kolom tambahan:

### **Kolom yang Perlu Ditambahkan:**
1. ✅ **NISN** - Sudah ada di sistem
2. ✅ **NIK** - Sudah ada di sistem
3. ✅ **Status** - Perlu ditambahkan
4. ✅ **Alumni/Non Alumni** - Perlu ditambahkan

### **Mapping Kolom Excel ke Database:**

```typescript
// Kolom Excel → Field Database
{
  "NIS" → "nis",
  "NISN" → "nisn",
  "NIK" → "nik",
  "Nama Halaqah" → "namaHalaqah",
  "Guru Halaqah" → "guruHalaqah",
  "Kelas" → "kelas",
  "Nama Santri" → "nama",
  "Lembaga" → "tingkat",
  "Status" → "statusData",        // NEW
  "Alumni/Non Alumni" → "statusAlumni"  // NEW
}
```

---

## 📊 **Template Excel Final (Sesuai Format Anda):**

### **Header Row:**
```
NIS | NISN | NIK | Nama Halaqah | Guru Halaqah | Kelas | Nama Santri | Lembaga | Status | Alumni/Non Alumni
```

### **Contoh Data (Opsi 1 - Recommended):**
```
0103940406 | 19040221110000 | 19710210000000 | Kelompok Ustadz Sujeng | Ustadz Sujeng | 10A | Ahmad Nizam | SMAITA | Lengkap | Non Alumni
0004188556 | 19710210000000 | 19710210000000 | Kelompok Ustadz Sujeng | Ustadz Sujeng | 10A | Alfattah Fayadhan Ispan | SMAITA | Lengkap | Non Alumni
0061055465 | 31710090908000 | - | Kelompok Ustadz Sujeng | Ustadz Sujeng | 10A | Ahmad Hafiz El Haeqi | SMAITA | Lengkap | Non Alumni
```

### **Contoh Data (Opsi 2 - Simpler):**
```
0103940406 | 19040221110000 | 19710210000000 | Halaqah 1 | Ustadz Sujeng | 10A | Ahmad Nizam | SMAITA | Lengkap | Non Alumni
0004188556 | 19710210000000 | 19710210000000 | Halaqah 1 | Ustadz Sujeng | 10A | Alfattah Fayadhan Ispan | SMAITA | Lengkap | Non Alumni
0061055465 | 31710090908000 | - | Halaqah 1 | Ustadz Sujeng | 10A | Ahmad Hafiz El Haeqi | SMAITA | Lengkap | Non Alumni
```

### **Contoh Data (Opsi 3 - Sesuai Screenshot Anda):**
```
0103940406 | 19040221110000 | 19710210000000 | Ustadz Sujeng | Ustadz Sujeng | 10A | Ahmad Nizam | SMAITA | Lengkap | Non Alumni
0004188556 | 19710210000000 | 19710210000000 | Ustadz Sujeng | Ustadz Sujeng | 10A | Alfattah Fayadhan Ispan | SMAITA | Lengkap | Non Alumni
0061055465 | 31710090908000 | - | Ustadz Sujeng | Ustadz Sujeng | 10A | Ahmad Hafiz El Haeqi | SMAITA | Lengkap | Non Alumni
```

---

## 🎯 **Rekomendasi Saya:**

### **Gunakan Opsi 1: "Kelompok [Nama Guru]"**

**Alasan:**
1. ✅ Jelas bahwa ini nama kelompok, bukan nama guru
2. ✅ Konsisten dengan konsep halaqah (kelompok belajar)
3. ✅ Mudah dibedakan dengan kolom "Guru Halaqah"
4. ✅ Jika guru ganti, nama kelompok masih relevan

**Contoh:**
- Kelompok Ustadz Sujeng
- Kelompok Ustadz Budi
- Kelompok Ustadz Ahmad

---

## ⚠️ **PENTING: Bedakan dengan Data Asrama!**

**Format Halaqah (yang Anda tunjukkan):**
```
Nama Halaqah: Ustadz Sujeng (atau Kelompok Ustadz Sujeng)
Guru Halaqah: Ustadz Sujeng
```

**Format Asrama (BERBEDA!):**
```
Asrama: Asrama Abu Bakar
Musyrif: Ustadz Wahyudi Abu Amr
```

**Jangan dicampur!**

---

## 📋 **Checklist Sebelum Import:**

- [ ] Header Excel sesuai: NIS, NISN, NIK, Nama Halaqah, Guru Halaqah, Kelas, Nama Santri, Lembaga, Status, Alumni/Non Alumni
- [ ] Kolom "Nama Halaqah" diisi dengan nama kelompok (bukan nama asrama!)
- [ ] Kolom "Guru Halaqah" diisi dengan nama guru tahfidz (bukan musyrif asrama!)
- [ ] Nama santri sesuai dengan data di sistem
- [ ] File format .xlsx
- [ ] Tidak ada baris kosong

---

## 🔄 **Langkah Import:**

1. ✅ Cleanup data lama (Force Cleanup Tool)
2. ✅ Siapkan Excel dengan format di atas
3. ✅ Import ke `/halaqah`
4. ✅ Verifikasi hasil

---

**Dibuat:** 2026-05-10  
**Status:** 📊 Format Final Sesuai Kebutuhan  
**Rekomendasi:** Gunakan Opsi 1 (Kelompok [Nama Guru])
