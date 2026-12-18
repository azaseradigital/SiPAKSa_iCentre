# 📊 Template Excel untuk Manajemen Halaqah

## ✅ **Format Excel yang BENAR untuk Import Halaqah**

### **Kolom yang WAJIB:**

| Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga |
|-------------|-----|--------------|--------------|-------|---------|
| Zahid Azzam Ramadhan | 0126331951 | Kelompok 1 | Ustadz Ahmad Subhi | 10A | SMAITA |
| Hizfar Fahlavi | 0126331952 | Kelompok 1 | Ustadz Ahmad Subhi | 9B | SMPITA |
| Dzikril Huda | 0126331953 | Kelompok 2 | Ustadz Budi Santoso | 10A | SMAITA |
| Ilpan Nuriski | 0126331954 | Kelompok 2 | Ustadz Budi Santoso | 10B | SMAITA |
| Yoga Fadli | 0126331955 | Kelompok 3 | Ustadz Mahmudin | 11A | SMAITA |

---

## 📝 **Penjelasan Kolom:**

### **1. Nama Santri** (WAJIB)
- Nama lengkap santri
- Harus sesuai dengan data di sistem
- Contoh: "Zahid Azzam Ramadhan"

### **2. NIS** (OPSIONAL tapi DIREKOMENDASIKAN)
- Nomor Induk Siswa
- Untuk matching data yang lebih akurat
- Contoh: "0126331951"

### **3. Nama Halaqah** (WAJIB)
- Nama kelompok tahfidz/hafalan
- **BUKAN nama asrama!**
- Contoh yang BENAR:
  - ✅ "Kelompok 1"
  - ✅ "Halaqah A"
  - ✅ "Kelompok Abu Bakar" (nama kelompok, bukan asrama)
  - ✅ "Tahfidz Pagi 1"
- Contoh yang SALAH:
  - ❌ "Asrama Abu Bakar" (ini nama asrama)
  - ❌ "Abu bakar" (jika ini nama asrama)

### **4. Guru Halaqah** (WAJIB)
- Nama guru pembimbing tahfidz
- **BUKAN musyrif asrama!**
- Contoh yang BENAR:
  - ✅ "Ustadz Ahmad Subhi"
  - ✅ "Ustadz Budi Santoso"
  - ✅ "Ustadz Mahmudin"
- Contoh yang SALAH:
  - ❌ "Ustadz Wahyudi Abu Amr, Lc." (jika ini musyrif asrama)
  - ❌ "Akh Ahmad Subhi" (jika ini musyrif asrama)

### **5. Kelas** (OPSIONAL)
- Kelas santri
- Contoh: "10A", "9B", "11A"

### **6. Lembaga** (OPSIONAL)
- Tingkat pendidikan
- Contoh: "SMAITA", "SMPITA", "SDITA", "MTA"

---

## 🎯 **Contoh Data LENGKAP:**

### **Skenario: 3 Kelompok Halaqah**

| Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga |
|-------------|-----|--------------|--------------|-------|---------|
| M. Raffa Azzaky | 001 | Kelompok 1 | Ustadz Ahmad | 10A | SMAITA |
| M. Daffa Ichsan | 002 | Kelompok 1 | Ustadz Ahmad | 10A | SMAITA |
| M. Dzaky Al Kahfi | 003 | Kelompok 1 | Ustadz Ahmad | 10A | SMAITA |
| Hafidz Rafie Rabbani | 004 | Kelompok 2 | Ustadz Budi | 10B | SMAITA |
| Ilhamsyah Salamoni | 005 | Kelompok 2 | Ustadz Budi | 10B | SMAITA |
| Daffa Ichsan | 006 | Kelompok 2 | Ustadz Budi | 10B | SMAITA |
| Zahid Azzam Ramadhan | 007 | Kelompok 3 | Ustadz Mahmudin | 9A | SMPITA |
| Hizfar Fahlavi | 008 | Kelompok 3 | Ustadz Mahmudin | 9A | SMPITA |
| Dzikril Huda | 009 | Kelompok 3 | Ustadz Mahmudin | 9B | SMPITA |
| Ahmad Nizam | 010 | Kelompok 3 | Ustadz Mahmudin | 9B | SMPITA |

**Hasil setelah import:**
- ✅ Kelompok 1: 3 santri, dibimbing Ustadz Ahmad
- ✅ Kelompok 2: 3 santri, dibimbing Ustadz Budi
- ✅ Kelompok 3: 4 santri, dibimbing Ustadz Mahmudin

---

## ⚠️ **KESALAHAN UMUM**

### **❌ SALAH: Menggunakan Data Asrama**

| Nama Santri | NIS | Asrama | Musyrif | Kelas | Lembaga |
|-------------|-----|--------|---------|-------|---------|
| Zahid Azzam | 001 | Abu bakar | Ustadz Wahyudi Abu Amr | 10A | SMAITA |

**Masalah:**
- ❌ Kolom "Asrama" bukan "Nama Halaqah"
- ❌ Kolom "Musyrif" bukan "Guru Halaqah"
- ❌ Ini data untuk Asrama Management, bukan Halaqah Management

---

### **✅ BENAR: Menggunakan Data Halaqah**

| Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga |
|-------------|-----|--------------|--------------|-------|---------|
| Zahid Azzam | 001 | Kelompok 1 | Ustadz Ahmad | 10A | SMAITA |

**Benar karena:**
- ✅ Kolom "Nama Halaqah" = nama kelompok tahfidz
- ✅ Kolom "Guru Halaqah" = nama guru pembimbing tahfidz
- ✅ Ini data untuk Halaqah Management

---

## 📋 **Cara Membuat Excel:**

### **Step 1: Buka Excel/Google Sheets**

### **Step 2: Buat Header (Baris 1):**
```
A1: Nama Santri
B1: NIS
C1: Nama Halaqah
D1: Guru Halaqah
E1: Kelas
F1: Lembaga
```

### **Step 3: Isi Data (Mulai Baris 2):**
```
A2: Zahid Azzam Ramadhan
B2: 0126331951
C2: Kelompok 1
D2: Ustadz Ahmad Subhi
E2: 10A
F2: SMAITA
```

### **Step 4: Simpan sebagai Excel (.xlsx)**
```
File → Save As → Excel Workbook (.xlsx)
Nama file: halaqah_import.xlsx
```

---

## 🔄 **Cara Import ke Sistem:**

### **Step 1: Buka Halaqah Management**
```
URL: http://localhost:8080/halaqah
```

### **Step 2: Klik "Import Excel"**
```
Tombol: "Import Excel" (warna hijau)
```

### **Step 3: Pilih File Excel**
```
Pilih file: halaqah_import.xlsx
```

### **Step 4: Tunggu Proses Import**
```
Sistem akan:
1. Membaca data Excel
2. Mencari santri berdasarkan NIS atau Nama
3. Update field namaHalaqah dan guruHalaqah
4. Tampilkan notifikasi berhasil
```

### **Step 5: Verifikasi Hasil**
```
1. Refresh halaman (F5)
2. Cek apakah kelompok halaqah sudah muncul
3. Klik kelompok untuk lihat anggota
4. Pastikan guru pembimbing sudah benar
```

---

## 🛠️ **Troubleshooting**

### **Q: Import gagal, muncul error "File tidak terbaca"**
**A:** Pastikan:
- ✅ File format .xlsx (bukan .xls atau .csv)
- ✅ Header di baris pertama
- ✅ Tidak ada baris kosong di tengah data
- ✅ Tidak ada karakter aneh (emoji, symbol)

### **Q: Import berhasil tapi data tidak muncul**
**A:** Kemungkinan:
- ❌ Nama santri tidak sesuai dengan data di sistem
- ❌ NIS tidak sesuai
- **Solusi:** Cek nama santri di `/students`, pastikan persis sama

### **Q: Setelah import, anggota halaqah tidak sesuai**
**A:** Kemungkinan:
- ❌ Masih ada data lama yang belum dibersihkan
- **Solusi:** Gunakan Force Cleanup Tool terlebih dahulu

### **Q: Kolom "Nama Halaqah" saya isi dengan nama asrama, boleh?**
**A:** ❌ **TIDAK BOLEH!**
- Nama Halaqah = nama kelompok tahfidz
- Asrama = nama gedung tempat tinggal
- Ini 2 hal yang BERBEDA!

---

## 📊 **Template Download**

Saya sudah buatkan template Excel yang bisa Anda gunakan:

### **Template 1: Kosong (untuk diisi manual)**
```
Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga
------------|-----|--------------|--------------|-------|--------
            |     |              |              |       |
```

### **Template 2: Contoh Data**
```
Nama Santri | NIS | Nama Halaqah | Guru Halaqah | Kelas | Lembaga
------------|-----|--------------|--------------|-------|--------
Santri 1    | 001 | Kelompok 1   | Ustadz Ahmad | 10A   | SMAITA
Santri 2    | 002 | Kelompok 1   | Ustadz Ahmad | 10A   | SMAITA
Santri 3    | 003 | Kelompok 2   | Ustadz Budi  | 10B   | SMAITA
```

---

## 🎯 **Checklist Sebelum Import:**

- [ ] Header Excel sudah benar (Nama Santri, NIS, Nama Halaqah, Guru Halaqah)
- [ ] Kolom "Nama Halaqah" diisi dengan nama kelompok tahfidz (BUKAN nama asrama)
- [ ] Kolom "Guru Halaqah" diisi dengan nama guru tahfidz (BUKAN musyrif asrama)
- [ ] Nama santri sesuai dengan data di sistem
- [ ] File format .xlsx
- [ ] Tidak ada baris kosong
- [ ] Sudah cleanup data lama (jika ada)

---

## 📞 **Bantuan Lebih Lanjut**

Jika masih bingung, silakan:
1. Baca dokumentasi: `HALAQAH_VS_ASRAMA_COMPARISON.md`
2. Gunakan Force Cleanup Tool untuk cleanup data lama
3. Tanyakan ke tim IT dengan screenshot Excel Anda

---

**Dibuat:** 2026-05-10  
**Status:** 📊 Template Excel Siap Pakai  
**Tujuan:** Memudahkan import data halaqah yang benar
