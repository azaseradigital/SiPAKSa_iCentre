# 🔍 Panduan Name Matching Tool

## 📋 **Apa itu Name Matching Tool?**

**Name Matching Tool** adalah tool untuk mencocokkan nama santri di Excel dengan database. Tool ini sangat berguna ketika:
- ❌ Nama di Excel tidak sama persis dengan database
- ❌ Import Excel gagal karena nama tidak cocok
- ❌ Ada banyak nama yang perlu dicocokkan sekaligus
- ✅ Ingin melihat suggestions nama yang mirip
- ✅ Ingin bulk update nama di database

---

## 🎯 **Fitur Utama:**

### **1. Fuzzy Name Matching**
- Sistem pintar untuk mencocokkan nama yang mirip
- Mengabaikan gelar (Ustadz, Kh, dll)
- Mengabaikan huruf besar/kecil
- Matching berdasarkan kata kunci
- Similarity score 0-100%

### **2. 3 Kategori Status**
- ✅ **Perfect Match** (100%) - Nama cocok sempurna
- ⚠️ **Possible Match** (75-99%) - Nama mirip, perlu review
- ❌ **No Match** (0-74%) - Tidak ditemukan di database

### **3. Suggestions System**
- Tampilkan 5 nama terdekat dari database
- Setiap suggestion ada similarity score
- Pilih nama yang benar dari dropdown
- Preview perubahan sebelum apply

### **4. Bulk Update**
- Update banyak nama sekaligus
- Konfirmasi sebelum eksekusi
- Progress tracking
- Summary hasil update

### **5. Export Results**
- Export hasil matching ke Excel
- Termasuk suggestions dan score
- Untuk dokumentasi atau review

---

## 🚀 **Cara Menggunakan:**

### **Step 1: Akses Tool**

1. Login sebagai **Admin** atau **Super Admin**
2. Buka menu **"Name Matching Tool"**
   ```
   URL: http://localhost:8080/name-matching
   ```
3. Atau dari Home → Sistem → Name Matching Tool

---

### **Step 2: Siapkan Excel**

**Format Excel yang Diperlukan:**

| Nama |
|------|
| Muhammad Ahmad Subhi |
| Budi Santoso |
| Citra Dewi |

**Kolom yang Dikenali:**
- `Nama`
- `Nama Santri`
- `nama`
- `NAMA`

**Tips:**
- ✅ Satu kolom saja cukup (kolom Nama)
- ✅ Bisa ada kolom lain, akan diabaikan
- ✅ Nama boleh ada gelar (Ustadz, dll)
- ✅ Huruf besar/kecil tidak masalah
- ❌ Jangan ada baris kosong di tengah

**Contoh Excel Lengkap:**
```
Nama                    | NIS  | Kelas
------------------------|------|------
Muhammad Ahmad Subhi    | 001  | 10A
Budi Santoso           | 002  | 10B
Citra Dewi             | 003  | 10C
```

---

### **Step 3: Upload Excel**

1. **Klik area upload** atau drag & drop file
2. **Pilih file Excel** (.xlsx atau .xls)
3. **Tunggu proses** (beberapa detik)
4. **Lihat hasil** matching

**Notifikasi:**
```
✅ Berhasil! 50 nama berhasil diproses
```

---

### **Step 4: Review Hasil**

Setelah upload, Anda akan melihat:

#### **A. Statistik di Header**
```
┌─────────────┬──────────────┬──────────────┬──────────┐
│ Total Nama  │ Perfect Match│ Possible Match│ No Match │
│     50      │      35      │      10       │    5     │
└─────────────┴──────────────┴──────────────┴──────────┘
```

#### **B. Tabel Hasil Matching**

**Kolom-kolom:**
1. **No** - Nomor urut
2. **Nama di Excel** - Nama dari file Excel Anda
3. **Status** - Badge warna (hijau/kuning/merah)
4. **Match di Database** - Nama yang cocok di database
5. **Suggestions** - Dropdown untuk pilih nama lain
6. **Aksi** - Badge "Will Update" jika ada perubahan

**Contoh Baris:**
```
No | Nama di Excel        | Status   | Match di Database | Suggestions        | Aksi
---|----------------------|----------|-------------------|--------------------|------------
1  | Muhammad Ahmad Subhi | ✅ Perfect| M. Ahmad Subhi   | [Dropdown]         | -
2  | Budi Santoso        | ⚠️ Possible| Budi S.          | [Dropdown: 90%]    | Will Update
3  | Citra Dewi          | ❌ No Match| -                | [Dropdown: 5 items]| -
```

---

### **Step 5: Pilih Match yang Benar**

Untuk nama dengan status **Possible Match** atau **No Match**:

1. **Klik dropdown** di kolom "Suggestions"
2. **Lihat pilihan** nama dari database dengan score
   ```
   Budi Santoso (90%)
   Budi S. (85%)
   Budi Ahmad (75%)
   ```
3. **Pilih nama yang benar**
4. **Badge "Will Update"** akan muncul di kolom Aksi

**Tips:**
- ✅ Pilih yang score-nya paling tinggi
- ✅ Pastikan nama benar-benar cocok
- ✅ Jika tidak ada yang cocok, jangan pilih

---

### **Step 6: Filter & Search**

**Filter berdasarkan Status:**
```
[Dropdown: Semua Status ▼]
- Semua Status
- Perfect Match
- Possible Match
- No Match
```

**Search Nama:**
```
[🔍 Cari nama...]
```
Ketik nama untuk filter hasil

---

### **Step 7: Apply Changes**

Setelah review dan pilih match yang benar:

1. **Klik tombol "Apply Changes"** (hijau, di kanan atas)
2. **Dialog konfirmasi** akan muncul:
   ```
   ⚠️ Konfirmasi Update
   
   Anda akan mengupdate nama santri di database.
   Perubahan ini tidak bisa di-undo.
   
   10 nama akan diupdate
   
   Pastikan Anda sudah memeriksa semua perubahan
   sebelum melanjutkan.
   
   [Batal]  [Ya, Update Sekarang]
   ```
3. **Klik "Ya, Update Sekarang"**
4. **Tunggu proses** update
5. **Notifikasi berhasil:**
   ```
   ✅ Berhasil! 10 nama berhasil diupdate di database
   ```

---

### **Step 8: Export Hasil (Opsional)**

Untuk dokumentasi atau review:

1. **Klik tombol "Export"** (di kanan atas)
2. **File Excel** akan otomatis terdownload
3. **Nama file:** `name-matching-2026-05-10.xlsx`

**Isi Excel Export:**
```
Nama di Excel | Status | Nama di Database | Similarity Score | Suggestion 1 | Suggestion 2 | Suggestion 3
```

---

## 📊 **Contoh Penggunaan:**

### **Skenario 1: Import Halaqah Gagal**

**Masalah:**
- Import Excel halaqah gagal
- Banyak nama tidak cocok dengan database
- Perlu update nama di database

**Solusi:**
1. Buka Name Matching Tool
2. Upload Excel halaqah (kolom Nama Santri)
3. Review hasil matching
4. Pilih match yang benar untuk Possible Match
5. Apply changes
6. Import ulang Excel halaqah → Berhasil!

---

### **Skenario 2: Standardisasi Nama**

**Masalah:**
- Nama di database tidak konsisten
- Ada yang pakai singkatan, ada yang lengkap
- Ingin standardisasi semua nama

**Solusi:**
1. Export semua nama santri ke Excel
2. Edit nama di Excel sesuai standar
3. Upload ke Name Matching Tool
4. Review hasil (akan banyak Possible Match)
5. Pilih nama Excel sebagai nama baru
6. Apply changes → Database terstandarisasi!

---

### **Skenario 3: Cek Nama Sebelum Import**

**Masalah:**
- Punya Excel baru untuk import
- Tidak yakin apakah nama cocok dengan database
- Ingin cek dulu sebelum import

**Solusi:**
1. Upload Excel ke Name Matching Tool
2. Lihat statistik: berapa Perfect, Possible, No Match
3. Jika banyak No Match → Edit Excel dulu
4. Jika banyak Perfect → Aman untuk import
5. Export hasil untuk dokumentasi

---

## 🎨 **Memahami Status & Score:**

### **✅ Perfect Match (100%)**
```
Excel: "Muhammad Ahmad Subhi"
Database: "Muhammad Ahmad Subhi"
→ Nama sama persis (setelah normalisasi)
```

**Aksi:** Tidak perlu apa-apa, sudah cocok

---

### **⚠️ Possible Match (75-99%)**

**Score 90-99%:**
```
Excel: "Muhammad Ahmad Subhi"
Database: "M. Ahmad Subhi"
→ Substring match, sangat mirip
```

**Score 80-89%:**
```
Excel: "Ahmad Budi Santoso"
Database: "Ahmad Budi S."
→ 2+ kata sama, kemungkinan besar cocok
```

**Score 75-79%:**
```
Excel: "Ahmad"
Database: "Ahmad Subhi"
→ 1 kata sama, perlu review
```

**Aksi:** Review dan pilih match yang benar

---

### **❌ No Match (0-74%)**

**Score 50-74%:**
```
Excel: "Ahmad Budi"
Database: "Ahmad Subhi"
→ Mirip tapi tidak cukup yakin
```

**Score 0-49%:**
```
Excel: "Citra Dewi"
Database: (tidak ada yang mirip)
→ Kemungkinan santri baru
```

**Aksi:** 
- Cek suggestions, mungkin ada yang cocok
- Jika tidak ada, santri mungkin belum terdaftar

---

## 🔧 **Algoritma Matching:**

Tool ini menggunakan beberapa teknik:

### **1. Normalisasi Nama**
```typescript
"Ustadz Muhammad Ahmad, Lc."
→ "muhammadahmad" (lowercase, no special chars)
```

### **2. Exact Match**
```typescript
normalizeName(excel) === normalizeName(database)
→ Score: 100%
```

### **3. Substring Match**
```typescript
"muhammadahmad".includes("mahmad")
→ Score: 90%
```

### **4. Word Intersection**
```typescript
Excel: ["muhammad", "ahmad", "subhi"]
Database: ["m", "ahmad", "subhi"]
Shared: ["ahmad", "subhi"] (2 words)
→ Score: 80%
```

### **5. Levenshtein Distance**
```typescript
distance("ahmad", "ahmud") = 1
similarity = (1 - 1/5) * 100 = 80%
```

---

## ⚠️ **Hal yang Perlu Diperhatikan:**

### **1. Backup Database**
- ✅ Selalu backup database sebelum bulk update
- ✅ Gunakan Backup & Restore tool
- ✅ Perubahan tidak bisa di-undo

### **2. Review Sebelum Apply**
- ✅ Periksa semua Possible Match
- ✅ Pastikan nama benar-benar cocok
- ✅ Jangan asal pilih suggestion pertama

### **3. No Match Bukan Berarti Error**
- ✅ Bisa jadi santri memang belum terdaftar
- ✅ Cek manual di Students List
- ✅ Tambah santri baru jika perlu

### **4. Perfect Match Tetap Perlu Dicek**
- ✅ Meskipun Perfect, tetap review
- ✅ Bisa jadi ada 2 santri dengan nama sama
- ✅ Lihat NIS atau data lain untuk konfirmasi

---

## 🛠️ **Troubleshooting:**

### **Q: Upload Excel gagal**
**A:** Pastikan:
- ✅ File format .xlsx atau .xls
- ✅ Ada kolom "Nama" atau "Nama Santri"
- ✅ Tidak ada baris kosong di tengah
- ✅ File tidak corrupt

---

### **Q: Semua nama No Match**
**A:** Kemungkinan:
- ❌ Nama di Excel sangat berbeda dengan database
- ❌ Database kosong atau belum ada santri
- ❌ Kolom nama salah (bukan "Nama" atau "Nama Santri")

**Solusi:**
- Cek nama di Students List
- Pastikan database sudah ada santri
- Cek nama kolom di Excel

---

### **Q: Apply Changes gagal**
**A:** Kemungkinan:
- ❌ Koneksi database terputus
- ❌ Permission tidak cukup
- ❌ Data corrupt

**Solusi:**
- Refresh halaman
- Login ulang
- Coba lagi
- Hubungi admin jika masih gagal

---

### **Q: Ingin undo perubahan**
**A:** Sayangnya:
- ❌ Tidak ada fitur undo
- ✅ Restore dari backup database
- ✅ Edit manual satu per satu

**Pencegahan:**
- Selalu backup sebelum bulk update
- Review dengan teliti sebelum apply

---

## 📋 **Checklist Penggunaan:**

### **Sebelum Upload:**
- [ ] Backup database
- [ ] Siapkan Excel dengan kolom "Nama"
- [ ] Pastikan tidak ada baris kosong
- [ ] Login sebagai Admin

### **Setelah Upload:**
- [ ] Cek statistik (Perfect/Possible/No Match)
- [ ] Review semua Possible Match
- [ ] Pilih match yang benar dari suggestions
- [ ] Export hasil untuk dokumentasi

### **Sebelum Apply:**
- [ ] Review semua perubahan (badge "Will Update")
- [ ] Pastikan nama benar-benar cocok
- [ ] Konfirmasi jumlah yang akan diupdate
- [ ] Siap untuk tidak bisa undo

### **Setelah Apply:**
- [ ] Cek notifikasi berhasil
- [ ] Verifikasi di Students List
- [ ] Test import Excel yang gagal sebelumnya
- [ ] Dokumentasi perubahan

---

## 💡 **Tips & Trik:**

### **1. Gunakan Filter untuk Efisiensi**
```
Filter: Possible Match
→ Fokus review yang perlu dipilih
→ Skip yang Perfect Match
```

### **2. Export untuk Review Tim**
```
Export → Share ke tim
→ Review bersama
→ Diskusi nama yang meragukan
```

### **3. Batch Processing**
```
Upload 50 nama → Review → Apply
Upload 50 nama lagi → Review → Apply
→ Lebih aman daripada 500 sekaligus
```

### **4. Dokumentasi Perubahan**
```
Export sebelum apply
Export setelah apply
→ Ada record perubahan
→ Bisa trace jika ada masalah
```

---

## 🎯 **Best Practices:**

1. **Selalu Backup** sebelum bulk update
2. **Review Teliti** sebelum apply changes
3. **Batch Processing** untuk data besar
4. **Export Hasil** untuk dokumentasi
5. **Test Kecil** dulu sebelum data besar
6. **Komunikasi Tim** untuk perubahan besar
7. **Verifikasi Hasil** setelah apply

---

## 📞 **Bantuan Lebih Lanjut:**

Jika masih ada masalah:
1. Screenshot hasil matching
2. Screenshot error message (jika ada)
3. Export hasil ke Excel
4. Laporkan ke tim IT

---

**Dibuat:** 2026-05-10  
**Status:** 📚 Panduan Lengkap Name Matching Tool  
**Tujuan:** Memudahkan matching dan update nama santri secara bulk

