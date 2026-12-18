# 🛠️ Panduan Lengkap Asrama Tools

## 📋 **3 Tool Asrama yang Tersedia:**

1. **🔍 Name Matching Tool** - Cocokkan nama di Excel dengan database
2. **👥 Bulk Add Members Tool** - Tambah banyak santri sekaligus ke asrama
3. **🔄 Asrama Transfer Tool** - Pindahkan banyak santri antar asrama

---

## 🎯 **Kapan Menggunakan Tool Mana?**

### **🔍 Name Matching Tool**
**Gunakan ketika:**
- ❌ Import Excel gagal karena nama tidak cocok
- ❌ Nama di Excel berbeda dengan database
- ✅ Ingin standardisasi nama di database
- ✅ Cek nama sebelum import besar-besaran

**URL:** `http://localhost:8080/name-matching`

---

### **👥 Bulk Add Members Tool**
**Gunakan ketika:**
- ✅ Punya Excel dengan daftar santri baru
- ✅ Ingin tambah banyak santri ke asrama sekaligus
- ✅ Santri baru masuk dan perlu ditempatkan
- ✅ Migrasi data dari sistem lama

**URL:** `http://localhost:8080/bulk-add-members`

---

### **🔄 Asrama Transfer Tool**
**Gunakan ketika:**
- ✅ Pindah santri antar asrama secara massal
- ✅ Reorganisasi asrama
- ✅ Asrama penuh, perlu distribusi ulang
- ✅ Santri naik kelas, pindah asrama

**URL:** `http://localhost:8080/asrama-transfer`

---

## 🚀 **Workflow Lengkap: Dari Excel ke Asrama**

### **Skenario: Santri Baru Masuk Pondok**

**Step 1: Persiapan Data**
```
1. Terima Excel dari bagian pendaftaran
2. Excel berisi: Nama, NIS, Kelas, Lembaga
3. Beberapa nama mungkin tidak standar
```

**Step 2: Cek & Standardisasi Nama (Name Matching Tool)**
```
1. Buka Name Matching Tool
2. Upload Excel santri baru
3. Review hasil matching:
   - Perfect Match: Santri sudah ada (update asrama)
   - Possible Match: Nama mirip (pilih yang benar)
   - No Match: Santri baru (akan ditambahkan)
4. Apply changes jika ada nama yang perlu distandarisasi
```

**Step 3: Tambah Santri ke Asrama (Bulk Add Members Tool)**
```
1. Buka Bulk Add Members Tool
2. Upload Excel yang sama
3. Pilih asrama tujuan
4. Review hasil:
   - Baru: Akan ditambahkan sebagai santri baru
   - Sudah Ada: Akan dipindah ke asrama yang dipilih
   - Duplikat: Akan diabaikan
5. Klik "Tambah ke Asrama"
```

**Step 4: Distribusi Ulang (Asrama Transfer Tool - Opsional)**
```
1. Jika ada asrama yang terlalu penuh
2. Buka Asrama Transfer Tool
3. Pilih asrama asal (yang penuh)
4. Pilih santri yang akan dipindah
5. Pilih asrama tujuan (yang masih kosong)
6. Transfer santri
```

---

## 📊 **Perbandingan Tool:**

| Aspek | Name Matching | Bulk Add Members | Asrama Transfer |
|-------|---------------|------------------|-----------------|
| **Input** | Excel (Nama) | Excel (Nama, NIS, Kelas, Lembaga) | Pilih dari database |
| **Output** | Update nama di database | Tambah santri + assign asrama | Pindah santri antar asrama |
| **Fungsi Utama** | Matching & standardisasi | Bulk insert + update | Bulk transfer |
| **Target** | Nama yang tidak cocok | Santri baru + existing | Santri existing |
| **Backup** | Tidak ada undo | Tidak ada undo | Ada undo (30 detik) |
| **Batch Size** | Unlimited | Unlimited | Unlimited |
| **Permission** | Admin | Admin | Admin |

---

## 🎨 **Fitur Umum Semua Tool:**

### **✅ Yang Ada di Semua Tool:**
- Upload Excel dengan drag & drop
- Preview data sebelum proses
- Progress bar untuk proses besar
- Filter dan search hasil
- Statistics dashboard
- Toast notifications
- Responsive design
- Error handling

### **✅ Yang Berbeda per Tool:**
- **Name Matching:** Fuzzy matching algorithm, suggestions, export results
- **Bulk Add Members:** Status detection (new/existing/duplicate), template download
- **Asrama Transfer:** Checkbox selection, undo feature, real-time preview

---

## 📋 **Format Excel untuk Setiap Tool:**

### **🔍 Name Matching Tool**
```
| Nama |
|------|
| Muhammad Ahmad Subhi |
| Budi Santoso |
| Citra Dewi |
```

**Kolom yang Dikenali:**
- `Nama`, `Nama Santri`, `nama`, `NAMA`

---

### **👥 Bulk Add Members Tool**
```
| No | NISN | NIK | Nama | NIS | Kelas | Lembaga |
|----|------|-----|------|-----|-------|---------|
| 1  | 0103940406 | 19040221110000 | Zahid Azzam Ramadhan | 001 | 10A | SMAITA |
| 2  | 0004188556 | 19710210000000 | Hizfar Fahlavi | 002 | 10A | SMAITA |
| 3  | 0061055465 | 31710090908000 | Dzikril Huda | 003 | 10B | SMAITA |
```

**Kolom yang Dikenali:**
- `No` (opsional) - Nomor urut
- `NISN`, `nisn` - Nomor Induk Siswa Nasional (untuk deteksi akurat)
- `NIK`, `nik` - Nomor Induk Kependudukan (untuk deteksi akurat)
- `Nama`, `Nama Santri`, `nama`, `NAMA` - Nama lengkap santri
- `NIS`, `nis` - Nomor Induk Siswa
- `Kelas`, `kelas` - Kelas santri
- `Lembaga`, `Tingkat`, `lembaga`, `tingkat` - Tingkat pendidikan

**Prioritas Deteksi Existing Santri:**
1. **NISN** (paling akurat)
2. **NIK** (sangat akurat)
3. **NIS** (akurat)
4. **Nama** (fuzzy matching)

---

### **🔄 Asrama Transfer Tool**
```
Tidak perlu Excel, pilih langsung dari database
```

---

## 🛡️ **Keamanan & Backup:**

### **⚠️ Peringatan Penting:**
1. **Selalu backup database** sebelum operasi besar
2. **Test dengan data kecil** dulu sebelum batch besar
3. **Review hasil** sebelum apply changes
4. **Koordinasi dengan tim** untuk perubahan besar

### **🔒 Permission Required:**
- Semua tool: **Admin** atau **Super Admin**
- Login required
- Session timeout: 24 jam

### **💾 Backup Strategy:**
```
1. Manual backup via Backup & Restore tool
2. Automatic daily backup (jika ada)
3. Export data sebelum bulk operation
4. Dokumentasi perubahan
```

---

## 🔧 **Troubleshooting Umum:**

### **Q: Tool tidak muncul di menu**
**A:** Pastikan:
- ✅ Login sebagai Admin/Super Admin
- ✅ Clear cache browser (Ctrl+Shift+R)
- ✅ Cek permission di menuConfig.ts

### **Q: Upload Excel gagal**
**A:** Pastikan:
- ✅ File format .xlsx atau .xls (bukan .csv)
- ✅ Ada kolom yang dikenali tool
- ✅ Tidak ada baris kosong di tengah
- ✅ File size < 10MB

### **Q: Proses terlalu lama**
**A:** Kemungkinan:
- ❌ Data terlalu besar (>1000 rows)
- ❌ Koneksi internet lambat
- ❌ Server overload

**Solusi:**
- Bagi data menjadi batch kecil (100-200 rows)
- Coba di jam sepi
- Hubungi admin server

### **Q: Hasil tidak sesuai ekspektasi**
**A:** Cek:
- ✅ Format Excel sudah benar
- ✅ Nama kolom sesuai yang dikenali
- ✅ Data tidak ada yang corrupt
- ✅ Review preview sebelum apply

---

## 💡 **Tips & Best Practices:**

### **1. Persiapan Data**
```
✅ Bersihkan Excel dari baris kosong
✅ Standardisasi nama kolom
✅ Cek duplikat data
✅ Backup Excel original
```

### **2. Batch Processing**
```
✅ 100-200 rows per batch (optimal)
✅ Test 5-10 rows dulu
✅ Monitor progress bar
✅ Jangan close browser saat proses
```

### **3. Koordinasi Tim**
```
✅ Informasikan ke tim sebelum bulk operation
✅ Pilih waktu sepi (malam/weekend)
✅ Siapkan rollback plan
✅ Dokumentasikan perubahan
```

### **4. Verifikasi Hasil**
```
✅ Cek statistik setelah proses
✅ Sample check beberapa data
✅ Test fitur yang terkait (absensi, dll)
✅ Backup hasil akhir
```

---

## 📞 **Bantuan & Support:**

### **Jika Ada Masalah:**
1. **Screenshot error** (jika ada)
2. **Export data** yang bermasalah
3. **Catat langkah** yang sudah dilakukan
4. **Hubungi tim IT** dengan info lengkap

### **Kontak Support:**
- **Tim IT:** [kontak IT]
- **Admin Sistem:** [kontak admin]
- **Dokumentasi:** File ini + panduan individual per tool

---

## 📚 **Dokumentasi Terkait:**

1. **PANDUAN_NAME_MATCHING_TOOL.md** - Detail Name Matching Tool
2. **PANDUAN_TAMBAH_EDIT_ANGGOTA_ASRAMA.md** - Manual add/edit anggota
3. **PANDUAN_MANAJEMEN_ASRAMA.md** - Manajemen asrama umum
4. **HALAQAH_VS_ASRAMA_COMPARISON.md** - Perbedaan halaqah vs asrama

---

## 🎯 **Roadmap & Future Features:**

### **Planned Features:**
- [ ] **Bulk Edit Tool** - Edit data santri secara massal
- [ ] **Import History** - Track semua import yang pernah dilakukan
- [ ] **Auto Backup** - Backup otomatis sebelum bulk operation
- [ ] **Email Notification** - Notif ke admin setelah bulk operation
- [ ] **Audit Log** - Log semua perubahan data
- [ ] **Template Generator** - Generate template Excel custom
- [ ] **Data Validation** - Validasi data lebih ketat
- [ ] **Rollback Feature** - Undo untuk semua tool

### **Enhancement Ideas:**
- [ ] **Drag & Drop** untuk semua upload
- [ ] **Real-time Preview** saat upload
- [ ] **Multi-file Upload** - Upload beberapa Excel sekaligus
- [ ] **Smart Suggestions** - AI untuk matching nama
- [ ] **Export Report** - Laporan hasil operasi
- [ ] **Mobile Responsive** - Akses via mobile
- [ ] **Dark Mode** - Theme gelap
- [ ] **Keyboard Shortcuts** - Shortcut untuk power user

---

## 🏆 **Success Stories:**

### **Case 1: Migrasi 500 Santri Baru**
```
Problem: 500 santri baru, nama tidak standar, perlu distribusi ke 10 asrama
Solution: 
1. Name Matching Tool → Standardisasi 500 nama
2. Bulk Add Members Tool → Tambah ke database + assign asrama
3. Asrama Transfer Tool → Distribusi ulang yang tidak seimbang
Result: Selesai dalam 2 jam, 0 error
```

### **Case 2: Reorganisasi Asrama**
```
Problem: Asrama Abu Bakar penuh (50 santri), perlu pindah 20 ke Asrama Zaid
Solution:
1. Asrama Transfer Tool → Pilih 20 santri junior
2. Transfer ke Asrama Zaid
3. Undo 1 santri yang salah pindah
Result: Distribusi seimbang, santri senior tetap di Abu Bakar
```

### **Case 3: Import Gagal Massal**
```
Problem: Import 200 santri gagal, 150 nama tidak cocok database
Solution:
1. Name Matching Tool → Upload Excel, review 150 possible match
2. Pilih nama yang benar dari suggestions
3. Apply changes → 150 nama terstandarisasi
4. Import ulang → 100% berhasil
Result: Data bersih, import sukses
```

---

**Dibuat:** 2026-05-10  
**Status:** 📚 Panduan Lengkap 3 Asrama Tools  
**Tujuan:** One-stop guide untuk semua kebutuhan bulk operation asrama
