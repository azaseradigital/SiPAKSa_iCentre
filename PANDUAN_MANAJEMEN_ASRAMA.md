# 🏠 Panduan Lengkap Manajemen Asrama

## 📋 **Apa itu Manajemen Asrama?**

**Manajemen Asrama** adalah sistem untuk mengelola:
- 🏢 Gedung asrama (tempat tinggal santri)
- 👤 Musyrif asrama (pengawas asrama)
- 📊 Kapasitas dan penghuni asrama
- 📝 Absensi "Kembali Asrama"

**BERBEDA dengan Manajemen Halaqah** (kelompok tahfidz)!

---

## 🎯 **Fungsi Utama:**

### **1. Master Data Asrama**
- Kelola database asrama (CRUD)
- Set kapasitas per asrama
- Assign musyrif per asrama

### **2. Monitoring Penghuni**
- Lihat daftar penghuni per asrama
- Tracking kapasitas (berapa yang sudah terisi)
- Pindahkan santri antar asrama

### **3. Import Excel untuk Absensi**
- Import Excel "Kembali Asrama"
- Otomatis absen santri yang sudah kembali
- Update data asrama jika ada perubahan

---

## 🌐 **URL Akses:**

```
http://localhost:8080/asrama-management
```

**Permission:** Super Admin only

---

## 📊 **Format Excel untuk Import Asrama:**

### **Kolom yang WAJIB:**

| No | Asrama | Musyrif | Nama | Jam Kedatangan |
|----|--------|---------|------|----------------|
| 1 | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr, Lc. | Zahid Azzam Ramadhan | 20:00 |
| 2 | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr, Lc. | Hizfar Fahlavi | 20:15 |
| 3 | Asrama Zaid | Akh Ahmad Subhi | Dzikril Huda | 19:45 |
| 4 | Asrama Zaid | Akh Ahmad Subhi | Ilpan Nuriski | 20:30 |

### **Penjelasan Kolom:**

1. **No** (Opsional)
   - Nomor urut
   - Tidak digunakan oleh sistem

2. **Asrama** (WAJIB)
   - Nama gedung asrama
   - Contoh: "Asrama Abu Bakar", "Asrama Zaid", "Asrama Umar"
   - **BUKAN nama kelompok halaqah!**

3. **Musyrif** (WAJIB)
   - Nama musyrif asrama (pengawas asrama)
   - Contoh: "Ustadz Wahyudi Abu Amr, Lc.", "Akh Ahmad Subhi"
   - **BUKAN guru halaqah!**

4. **Nama** (WAJIB)
   - Nama lengkap santri
   - Harus sesuai dengan data di sistem

5. **Jam Kedatangan** (WAJIB untuk absensi)
   - Jam santri kembali ke asrama
   - Format: HH:MM (contoh: 20:00, 19:45)
   - Jika kosong, tidak akan diabsen

---

## 🔄 **Cara Import Excel:**

### **Step 1: Siapkan Excel**
```
1. Buat Excel dengan format di atas
2. Pastikan kolom: Asrama, Musyrif, Nama, Jam Kedatangan
3. Isi data santri yang kembali asrama
4. Simpan sebagai .xlsx
```

### **Step 2: Buka Asrama Management**
```
URL: http://localhost:8080/asrama-management
```

### **Step 3: Klik "Import Absen & Asrama"**
```
Tombol: "Import Absen & Asrama" (warna hijau, icon Upload)
```

### **Step 4: Pilih Tanggal**
```
1. Dialog akan muncul
2. Pilih tanggal kedatangan asrama
3. Default: hari ini
```

### **Step 5: Upload File**
```
1. Klik tombol "Pilih File Excel"
2. Pilih file .xlsx Anda
3. Klik "Open"
4. Tunggu proses import
```

### **Step 6: Verifikasi Hasil**
```
Notifikasi akan muncul:
"Import Selesai: Update X santri, Y absensi, dan Z Asrama baru"

Cek:
- Apakah santri sudah masuk ke asrama yang benar?
- Apakah absensi sudah tercatat?
- Apakah musyrif sudah benar?
```

---

## 🎯 **Fitur-Fitur:**

### **1. View Asrama**
```
- Lihat daftar semua asrama
- Lihat kapasitas dan penghuni
- Lihat musyrif per asrama
- Progress bar kapasitas
```

### **2. Expand Asrama**
```
- Klik card asrama untuk expand
- Lihat daftar lengkap penghuni
- Lihat detail per santri (kelas, tingkat)
```

### **3. Ganti Musyrif**
```
1. Klik icon titik tiga (⋮) di card asrama
2. Pilih "Ganti Musyrif"
3. Masukkan nama musyrif baru
4. Klik "Simpan Perubahan"
```

### **4. Pindahkan Santri**
```
1. Expand asrama
2. Klik icon titik tiga (⋮) di card santri
3. Pilih "Pindahkan Asrama"
4. Pilih asrama tujuan
5. Klik "Pindahkan Sekarang"
```

### **5. Lihat Profil Santri**
```
1. Expand asrama
2. Klik icon titik tiga (⋮) di card santri
3. Pilih "Lihat Profil"
4. Akan redirect ke halaman profil santri
```

---

## 📊 **Statistik yang Ditampilkan:**

### **Header Dashboard:**
```
- Total Asrama: Jumlah gedung asrama
- Total Santri: Jumlah seluruh santri
- Terhuni: Santri yang sudah punya asrama
- Musyrif Aktif: Jumlah musyrif yang bertugas
```

### **Per Asrama:**
```
- Nama Asrama
- Kode Asrama (3 huruf)
- Musyrif
- Penghuni: X / Y (X = terisi, Y = kapasitas)
- Progress bar kapasitas (hijau/kuning/merah)
```

---

## ⚠️ **PENTING: Bedakan dengan Halaqah!**

### **❌ JANGAN DICAMPUR!**

| Aspek | Asrama | Halaqah |
|-------|--------|---------|
| **Tujuan** | Tempat tinggal | Kelompok tahfidz |
| **Excel** | Asrama, Musyrif, Jam Kedatangan | Nama Halaqah, Guru Halaqah |
| **Route** | `/asrama-management` | `/halaqah` |
| **Field DB** | `dormitory` | `namaHalaqah`, `guruHalaqah` |
| **Pembimbing** | Musyrif Asrama | Guru Halaqah |

### **Contoh Data BENAR:**

**Di Database:**
```json
{
  "nama": "Zahid Azzam Ramadhan",
  "dormitory": "Asrama Abu Bakar",      // ← Untuk Asrama Management
  "namaHalaqah": "Kelompok 1",          // ← Untuk Halaqah Management
  "guruHalaqah": "Ustadz Ahmad Subhi"   // ← Untuk Halaqah Management
}
```

**Satu santri HARUS punya keduanya:**
- ✅ Asrama (tempat tinggal)
- ✅ Halaqah (kelompok tahfidz)

---

## 🔧 **Fitur Auto-Create Asrama:**

Jika di Excel ada nama asrama yang belum ada di database, sistem akan **otomatis membuat** asrama baru dengan:
- **Nama:** Sesuai Excel
- **Kode:** 3 huruf pertama (uppercase)
- **Musyrif:** Sesuai Excel
- **Kapasitas:** 30 (default)
- **Status:** Aktif

**Contoh:**
```
Excel: Asrama = "Asrama Utsman", Musyrif = "Ustadz Budi"
Sistem akan create:
- Nama: Asrama Utsman
- Kode: UTM
- Musyrif: Ustadz Budi
- Kapasitas: 30
```

---

## 📝 **Template Excel:**

### **Template Kosong:**
```
No | Asrama | Musyrif | Nama | Jam Kedatangan
---|--------|---------|------|---------------
1  |        |         |      |
2  |        |         |      |
```

### **Template dengan Contoh:**
```
No | Asrama           | Musyrif                    | Nama                  | Jam Kedatangan
---|------------------|----------------------------|-----------------------|---------------
1  | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr, Lc.| Zahid Azzam Ramadhan  | 20:00
2  | Asrama Abu Bakar | Ustadz Wahyudi Abu Amr, Lc.| Hizfar Fahlavi        | 20:15
3  | Asrama Zaid      | Akh Ahmad Subhi            | Dzikril Huda          | 19:45
4  | Asrama Zaid      | Akh Ahmad Subhi            | Ilpan Nuriski         | 20:30
5  | Asrama Umar      | Ustadz Ibrohim             | Yoga Fadli            | 21:00
```

---

## 🛠️ **Troubleshooting:**

### **Q: Import gagal, muncul error "File tidak terbaca"**
**A:** Pastikan:
- ✅ File format .xlsx (bukan .xls atau .csv)
- ✅ Kolom: Asrama, Musyrif, Nama, Jam Kedatangan
- ✅ Tidak ada baris kosong di tengah data
- ✅ Nama santri sesuai dengan data di sistem

### **Q: Import berhasil tapi santri tidak masuk ke asrama**
**A:** Kemungkinan:
- ❌ Nama santri di Excel tidak sesuai dengan data di sistem
- ❌ Ada typo atau perbedaan penulisan
- **Solusi:** Cek nama santri di `/students`, pastikan persis sama

### **Q: Absensi tidak tercatat**
**A:** Kemungkinan:
- ❌ Kolom "Jam Kedatangan" kosong
- ❌ Format jam salah (harus HH:MM)
- **Solusi:** Isi kolom "Jam Kedatangan" dengan format yang benar

### **Q: Musyrif tidak berubah setelah import**
**A:** Kemungkinan:
- ❌ Asrama sudah ada di database dengan musyrif lama
- **Solusi:** Ganti musyrif manual via menu "Ganti Musyrif"

### **Q: Kapasitas asrama penuh**
**A:** Kemungkinan:
- ❌ Penghuni sudah mencapai kapasitas
- **Solusi:** 
  1. Pindahkan beberapa santri ke asrama lain
  2. Atau update kapasitas di Admin Panel

---

## 📋 **Checklist Import:**

- [ ] Excel format .xlsx
- [ ] Kolom: Asrama, Musyrif, Nama, Jam Kedatangan
- [ ] Nama santri sesuai dengan data di sistem
- [ ] Jam Kedatangan format HH:MM
- [ ] Tidak ada baris kosong
- [ ] Tanggal kedatangan sudah dipilih
- [ ] Login sebagai Super Admin

---

## 🎯 **Workflow Lengkap:**

### **Skenario: Absensi Kembali Asrama Sabtu Malam**

**Step 1: Siapkan Data**
```
1. Catat santri yang kembali asrama
2. Catat jam kedatangan masing-masing
3. Buat Excel dengan format yang benar
```

**Step 2: Import ke Sistem**
```
1. Buka /asrama-management
2. Klik "Import Absen & Asrama"
3. Pilih tanggal: Sabtu (tanggal kedatangan)
4. Upload Excel
5. Tunggu proses selesai
```

**Step 3: Verifikasi**
```
1. Cek di Asrama Management: apakah penghuni bertambah?
2. Cek di Absensi: apakah absensi tercatat?
3. Cek profil santri: apakah asrama sudah benar?
```

---

## 📞 **Bantuan Lebih Lanjut:**

Jika masih ada masalah:
1. Screenshot Excel Anda
2. Screenshot error message (jika ada)
3. Screenshot hasil import
4. Laporkan ke tim IT

---

**Dibuat:** 2026-05-10  
**Status:** 📚 Dokumentasi Lengkap  
**Tujuan:** Panduan Manajemen Asrama yang Jelas dan Terpisah dari Halaqah
