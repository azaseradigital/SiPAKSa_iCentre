# 📊 Template Excel - Bulk Add Members Tool

## 🎯 **Format Excel yang Direkomendasikan:**

### **Template Lengkap (Recommended):**

| No | NISN | NIK | Nama | NIS | Kelas | Lembaga |
|----|------|-----|------|-----|-------|---------|
| 1 | 0103940406 | 19040221110000 | Zahid Azzam Ramadhan | 001 | 10A | SMAITA |
| 2 | 0004188556 | 19710210000000 | Hizfar Fahlavi | 002 | 10A | SMAITA |
| 3 | 0061055465 | 31710090908000 | Dzikril Huda | 003 | 10B | SMAITA |
| 4 | 0061998604 | 19710110000000 | Ilpan Nuriski | 004 | 11A | SMAITA |
| 5 | 0068474652 | 18050114120800 | Yoga Fadli | 005 | 11B | SMAITA |

---

## 📋 **Penjelasan Kolom:**

### **1. No (Opsional)**
- Nomor urut
- Tidak digunakan oleh sistem
- Hanya untuk memudahkan pembacaan

### **2. NISN (Sangat Direkomendasikan)**
- **Nomor Induk Siswa Nasional**
- **Prioritas #1** untuk deteksi santri existing
- Format: 10 digit angka
- Contoh: `0103940406`
- **Keuntungan:** Deteksi 100% akurat, tidak ada duplikat

### **3. NIK (Sangat Direkomendasikan)**
- **Nomor Induk Kependudukan**
- **Prioritas #2** untuk deteksi santri existing
- Format: 16 digit angka
- Contoh: `19040221110000`
- **Keuntungan:** Deteksi 100% akurat, unik per individu

### **4. Nama (WAJIB)**
- **Nama lengkap santri**
- **Prioritas #4** untuk deteksi (fuzzy matching)
- Contoh: `Zahid Azzam Ramadhan`
- **Catatan:** Bisa ada variasi penulisan

### **5. NIS (Direkomendasikan)**
- **Nomor Induk Siswa** (internal sekolah)
- **Prioritas #3** untuk deteksi santri existing
- Format: bebas (biasanya 3-6 digit)
- Contoh: `001`, `2024001`
- **Keuntungan:** Deteksi akurat dalam satu lembaga

### **6. Kelas (Direkomendasikan)**
- Kelas santri saat ini
- Format: bebas
- Contoh: `10A`, `11 IPA 1`, `XII-A`

### **7. Lembaga (Direkomendasikan)**
- Tingkat pendidikan
- Pilihan: `SDITA`, `MTA`, `SMPIT`, `SMAITA`
- Contoh: `SMAITA`

---

## 🎯 **Prioritas Deteksi Existing Santri:**

### **1. NISN (Prioritas Tertinggi)**
```
✅ Akurasi: 100%
✅ Unik nasional
✅ Tidak berubah
❌ Tidak semua santri punya
```

### **2. NIK (Prioritas Tinggi)**
```
✅ Akurasi: 100%
✅ Unik nasional
✅ Tidak berubah
❌ Data sensitif
```

### **3. NIS (Prioritas Sedang)**
```
✅ Akurasi: 95%
✅ Unik per lembaga
❌ Bisa berubah saat pindah
❌ Bisa duplikat antar lembaga
```

### **4. Nama (Prioritas Rendah)**
```
✅ Selalu ada
❌ Akurasi: 70-90%
❌ Bisa ada variasi penulisan
❌ Bisa ada nama yang sama
```

---

## 📊 **Contoh Skenario Deteksi:**

### **Skenario 1: Data Lengkap**
```
Excel: NISN=0103940406, NIK=19040221110000, Nama=Zahid Azzam Ramadhan, NIS=001
Database: NISN=0103940406, NIK=19040221110000, Nama=Zahid A. Ramadhan, NIS=001

Result: ✅ MATCH by NISN (100% akurat)
Action: Update asrama santri existing
```

### **Skenario 2: Hanya NISN**
```
Excel: NISN=0103940406, Nama=Zahid Azzam Ramadhan
Database: NISN=0103940406, Nama=Zahid A. Ramadhan

Result: ✅ MATCH by NISN (100% akurat)
Action: Update asrama santri existing
```

### **Skenario 3: Hanya NIK**
```
Excel: NIK=19040221110000, Nama=Zahid Azzam Ramadhan
Database: NIK=19040221110000, Nama=Zahid A. Ramadhan

Result: ✅ MATCH by NIK (100% akurat)
Action: Update asrama santri existing
```

### **Skenario 4: Hanya NIS**
```
Excel: NIS=001, Nama=Zahid Azzam Ramadhan, Lembaga=SMAITA
Database: NIS=001, Nama=Zahid A. Ramadhan, Lembaga=SMAITA

Result: ✅ MATCH by NIS (95% akurat)
Action: Update asrama santri existing
```

### **Skenario 5: Hanya Nama**
```
Excel: Nama=Zahid Azzam Ramadhan
Database: Nama=Zahid A. Ramadhan

Result: ⚠️ POSSIBLE MATCH by Name (80% akurat)
Action: Update asrama (dengan risiko salah orang)
```

### **Skenario 6: Tidak Ada Match**
```
Excel: Nama=Ahmad Baru, NIS=999
Database: (tidak ada yang cocok)

Result: ✅ NEW STUDENT
Action: Buat santri baru + assign ke asrama
```

---

## 🔍 **Template Minimal (Jika Data Terbatas):**

### **Jika Hanya Punya Nama:**
```
| Nama |
|------|
| Zahid Azzam Ramadhan |
| Hizfar Fahlavi |
| Dzikril Huda |
```
**Risiko:** Deteksi tidak akurat, bisa salah orang

### **Jika Punya Nama + NIS:**
```
| Nama | NIS |
|------|-----|
| Zahid Azzam Ramadhan | 001 |
| Hizfar Fahlavi | 002 |
| Dzikril Huda | 003 |
```
**Akurasi:** 95% (cukup baik)

### **Jika Punya NISN (Ideal):**
```
| NISN | Nama |
|------|------|
| 0103940406 | Zahid Azzam Ramadhan |
| 0004188556 | Hizfar Fahlavi |
| 0061055465 | Dzikril Huda |
```
**Akurasi:** 100% (sangat direkomendasikan)

---

## 📥 **Cara Download Template:**

### **Via Tool:**
1. Buka **Bulk Add Members Tool**
2. Klik tombol **"Download Template Excel"**
3. File `template-bulk-add-members.xlsx` akan terdownload
4. Buka file, isi data sesuai format
5. Upload kembali ke tool

### **Manual:**
1. Buat Excel baru
2. Buat header sesuai format di atas
3. Isi data santri
4. Simpan sebagai `.xlsx`
5. Upload ke tool

---

## ⚠️ **Tips Penting:**

### **1. Kelengkapan Data**
```
✅ Semakin lengkap data, semakin akurat deteksi
✅ NISN + NIK = deteksi 100% akurat
✅ Minimal: Nama + NIS untuk akurasi 95%
❌ Hanya nama = risiko tinggi salah deteksi
```

### **2. Format Data**
```
✅ NISN: 10 digit angka (tanpa spasi/tanda baca)
✅ NIK: 16 digit angka (tanpa spasi/tanda baca)
✅ NIS: angka atau huruf+angka (sesuai sistem sekolah)
✅ Nama: huruf dan spasi (hindari karakter khusus)
```

### **3. Konsistensi**
```
✅ Gunakan format yang sama untuk semua baris
✅ Jangan ada baris kosong di tengah data
✅ Pastikan header kolom sesuai yang dikenali
✅ Simpan sebagai .xlsx (bukan .csv atau .xls)
```

### **4. Validasi**
```
✅ Cek duplikat NISN/NIK dalam Excel
✅ Pastikan NISN/NIK valid (10/16 digit)
✅ Cek nama tidak ada typo
✅ Backup Excel sebelum upload
```

---

## 🚀 **Workflow Recommended:**

### **Step 1: Persiapan**
```
1. Kumpulkan data santri dari berbagai sumber
2. Gabungkan dalam satu Excel
3. Lengkapi NISN dan NIK sebanyak mungkin
4. Cek duplikat dan data kosong
```

### **Step 2: Upload & Review**
```
1. Upload Excel ke Bulk Add Members Tool
2. Review hasil deteksi:
   - Hijau (Baru): Santri akan ditambahkan
   - Kuning (Sudah Ada): Santri akan dipindah asrama
   - Merah (Duplikat): Akan diabaikan
3. Hapus duplikat jika perlu
```

### **Step 3: Pilih Asrama & Execute**
```
1. Pilih asrama tujuan
2. Klik "Tambah ke Asrama"
3. Konfirmasi operasi
4. Tunggu proses selesai
```

### **Step 4: Verifikasi**
```
1. Cek statistik hasil
2. Verifikasi beberapa santri di Asrama Management
3. Test fitur terkait (absensi, dll)
4. Backup database hasil akhir
```

---

## 📞 **Troubleshooting:**

### **Q: Banyak santri terdeteksi sebagai "Baru" padahal sudah ada**
**A:** Kemungkinan:
- NISN/NIK tidak ada atau salah
- Nama di Excel berbeda dengan database
- **Solusi:** Gunakan Name Matching Tool dulu untuk standardisasi

### **Q: Ada duplikat dalam Excel**
**A:** Kemungkinan:
- NISN/NIK/NIS sama dalam Excel
- Nama persis sama
- **Solusi:** Hapus duplikat manual atau gunakan Excel remove duplicates

### **Q: Deteksi tidak akurat**
**A:** Kemungkinan:
- Data tidak lengkap (hanya nama)
- Nama banyak variasi penulisan
- **Solusi:** Lengkapi NISN/NIK atau gunakan Name Matching Tool

---

**Dibuat:** 2026-05-10  
**Status:** 📊 Template Excel Lengkap dengan NISN & NIK  
**Tujuan:** Meningkatkan akurasi deteksi existing santri hingga 100%
