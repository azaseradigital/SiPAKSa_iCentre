# 🏠 Panduan Tambah & Edit Anggota Asrama

## 📋 **Situasi Anda:**
- ✅ Anggota asrama sudah ada
- ❓ Ingin tambah anggota baru
- ❓ Nama anggota tidak sama dengan database santri

---

## 🎯 **Solusi 1: Tambah Anggota Asrama Baru**

### **Cara 1: Tambah Santri Baru ke Database (Jika Santri Belum Terdaftar)**

**Langkah-langkah:**

1. **Buka Halaman Tambah Santri**
   ```
   URL: http://localhost:8080/add-student
   ```
   Atau klik tombol **"Tambah Santri"** di menu Asrama Management

2. **Isi Form Data Santri**
   - **Nama Lengkap** (WAJIB)
   - **NIS** (WAJIB)
   - **Kelas** (WAJIB) - Contoh: 10A, 11B, 12C
   - **Lembaga/Tingkat** (WAJIB) - Pilih: SDITA, MTA, SMPIT, SMAITA
   - **Asrama** (OPSIONAL) - Pilih asrama dari dropdown
   - **NISN** (Opsional)
   - **NIK** (Opsional)
   - **Tanggal Lahir** (Opsional)
   - **Alamat** (Opsional)

3. **Klik "Simpan Data Santri"**
   - Sistem akan otomatis menambahkan santri ke database
   - Santri akan langsung masuk ke asrama yang dipilih

4. **Verifikasi**
   - Buka halaman Asrama Management
   - Expand asrama yang dipilih
   - Santri baru akan muncul di daftar anggota

---

### **Cara 2: Pindahkan Santri yang Sudah Ada ke Asrama**

**Jika santri sudah ada di database tapi belum punya asrama:**

1. **Buka Halaman Asrama Management**
   ```
   URL: http://localhost:8080/asrama-management
   ```

2. **Expand Asrama yang Diinginkan**
   - Klik card asrama untuk expand
   - Lihat daftar anggota saat ini

3. **Cari Santri di Database**
   - Buka halaman **Students List** (`/students`)
   - Cari nama santri yang ingin ditambahkan
   - Klik nama santri untuk buka profil

4. **Edit Profil Santri**
   - Di halaman profil santri, klik tombol **"Edit Profil"**
   - Ubah field **"Asrama"** ke asrama yang diinginkan
   - Klik **"Simpan Perubahan"**

5. **Verifikasi**
   - Kembali ke Asrama Management
   - Santri akan muncul di asrama yang baru

---

### **Cara 3: Import Excel untuk Tambah Banyak Anggota Sekaligus**

**Jika ingin tambah banyak santri sekaligus:**

1. **Siapkan Excel dengan Format:**
   ```
   | No | Asrama | Musyrif | Nama | Jam Kedatangan |
   |----|--------|---------|------|----------------|
   | 1  | Asrama Abu Bakar | Ustadz Wahyudi | Nama Santri Baru | 20:00 |
   ```

2. **Buka Asrama Management**
   - Klik tombol **"Import Absen & Asrama"** (hijau, icon Upload)

3. **Pilih Tanggal**
   - Pilih tanggal kedatangan asrama
   - Default: hari ini

4. **Upload File Excel**
   - Klik **"Pilih File Excel"**
   - Pilih file .xlsx Anda
   - Tunggu proses import

5. **Hasil:**
   - Sistem akan otomatis:
     - ✅ Update asrama santri yang sudah ada
     - ✅ Absen santri yang ada jam kedatangan
     - ✅ Buat asrama baru jika belum ada

**⚠️ CATATAN PENTING:**
- Nama santri di Excel **HARUS SAMA PERSIS** dengan nama di database
- Jika nama tidak sama, santri tidak akan diupdate
- Lihat solusi di bawah untuk masalah nama tidak cocok

---

## 🔧 **Solusi 2: Edit Nama Santri yang Tidak Cocok dengan Database**

### **Masalah:**
- Nama di Excel: "Muhammad Ahmad"
- Nama di Database: "M. Ahmad"
- Sistem tidak bisa mencocokkan → Import gagal

### **Solusi A: Edit Nama di Database (Recommended)**

**Langkah-langkah:**

1. **Buka Students List**
   ```
   URL: http://localhost:8080/students
   ```

2. **Cari Santri yang Bermasalah**
   - Gunakan search box
   - Ketik nama santri (versi database)
   - Contoh: cari "M. Ahmad"

3. **Buka Profil Santri**
   - Klik nama santri
   - Akan redirect ke halaman profil

4. **Edit Nama**
   - Klik tombol **"Edit Profil"**
   - Ubah field **"Nama Lengkap"** sesuai dengan Excel
   - Contoh: ubah "M. Ahmad" menjadi "Muhammad Ahmad"
   - Klik **"Simpan Perubahan"**

5. **Import Ulang Excel**
   - Sekarang nama sudah cocok
   - Import Excel akan berhasil

---

### **Solusi B: Edit Nama di Excel (Alternatif)**

**Jika tidak ingin ubah database:**

1. **Buka Excel Anda**

2. **Cari Nama yang Bermasalah**
   - Contoh: "Muhammad Ahmad"

3. **Ubah Sesuai Database**
   - Lihat nama di database: "M. Ahmad"
   - Ubah di Excel menjadi: "M. Ahmad"
   - **HARUS SAMA PERSIS** (huruf besar/kecil, spasi, titik)

4. **Simpan Excel**

5. **Import Ulang**
   - Sekarang nama sudah cocok
   - Import akan berhasil

---

### **Solusi C: Gunakan Tool Bulk Edit (Untuk Banyak Santri)**

**Jika ada banyak nama yang tidak cocok:**

Saya bisa buatkan tool khusus untuk:
- ✅ Scan semua santri yang nama-nya tidak standar
- ✅ Bulk edit nama santri
- ✅ Preview perubahan sebelum disimpan
- ✅ Undo jika salah

**Apakah Anda perlu tool ini?** Beritahu saya jika ya.

---

## 🔍 **Cara Cek Nama Santri di Database**

### **Metode 1: Via Students List**

1. Buka `/students`
2. Gunakan search box
3. Ketik nama santri
4. Lihat hasil pencarian
5. Nama yang muncul = nama di database

### **Metode 2: Via Force Cleanup Tool**

1. Buka Force Cleanup Tool
   ```
   URL: http://localhost:8080/force-cleanup
   ```

2. Tab **"Cari Santri"**
   - Ketik nama santri
   - Sistem akan tampilkan data lengkap
   - Termasuk nama persis di database

3. Tab **"Semua Santri"**
   - Lihat semua santri
   - Filter berdasarkan lembaga/kelas
   - Export ke Excel jika perlu

---

## 📊 **Tips Matching Nama**

### **Sistem Import Menggunakan Fuzzy Matching:**

Sistem sudah cukup pintar untuk mencocokkan nama dengan:
- ✅ Mengabaikan gelar (Ustadz, Ust, Kh, dll)
- ✅ Mengabaikan gelar akademik (Lc, MA, S.Pd, dll)
- ✅ Mengabaikan huruf besar/kecil
- ✅ Mengabaikan karakter spesial
- ✅ Matching berdasarkan kata kunci

**Contoh yang BISA dicocokkan:**
```
Excel: "Muhammad Ahmad Subhi"
Database: "M. Ahmad Subhi"
→ ✅ COCOK (kata "ahmad" dan "subhi" sama)

Excel: "Ustadz Ahmad Budi, Lc."
Database: "Ahmad Budi"
→ ✅ COCOK (gelar diabaikan)

Excel: "AHMAD SUBHI"
Database: "ahmad subhi"
→ ✅ COCOK (huruf besar/kecil diabaikan)
```

**Contoh yang TIDAK BISA dicocokkan:**
```
Excel: "Ahmad"
Database: "Ahmad Subhi"
→ ❌ TIDAK COCOK (terlalu pendek, hanya 1 kata)

Excel: "Ahmad Budi"
Database: "Ahmad Subhi"
→ ❌ TIDAK COCOK (kata kedua berbeda)

Excel: "M. Ahmad"
Database: "Muhammad Ahmad Subhi"
→ ❌ TIDAK COCOK (terlalu berbeda)
```

---

## 🛠️ **Troubleshooting**

### **Q: Import Excel berhasil tapi santri tidak masuk ke asrama**

**A: Kemungkinan:**
1. ❌ Nama di Excel tidak cocok dengan database
2. ❌ Ada typo atau perbedaan penulisan
3. ❌ Santri belum terdaftar di database

**Solusi:**
1. Cek nama santri di database (via Students List)
2. Pastikan nama di Excel **SAMA PERSIS**
3. Jika santri belum ada, tambah dulu via Add Student

---

### **Q: Bagaimana cara tahu nama santri yang tidak cocok?**

**A: Cara Cek:**
1. Buka Force Cleanup Tool (`/force-cleanup`)
2. Tab "Cari Santri"
3. Ketik nama dari Excel
4. Jika tidak muncul = nama tidak cocok
5. Coba variasi nama (dengan/tanpa gelar, singkatan, dll)

---

### **Q: Santri sudah ada di asrama, tapi ingin pindah ke asrama lain**

**A: Cara Pindah:**
1. Buka Asrama Management
2. Expand asrama lama
3. Cari santri di daftar anggota
4. Klik icon titik tiga (⋮) di card santri
5. Pilih **"Pindahkan Asrama"**
6. Pilih asrama tujuan
7. Klik **"Pindahkan Sekarang"**

---

### **Q: Ingin hapus santri dari asrama (tanpa hapus dari database)**

**A: Cara Hapus:**
1. Buka profil santri (`/students/[nama-santri]`)
2. Klik **"Edit Profil"**
3. Ubah field **"Asrama"** menjadi **"Non Asrama"**
4. Klik **"Simpan Perubahan"**
5. Santri akan keluar dari asrama tapi tetap ada di database

---

## 📋 **Checklist Sebelum Tambah Anggota**

### **Via Form Manual:**
- [ ] Nama lengkap sudah benar
- [ ] NIS sudah diisi
- [ ] Kelas sudah dipilih
- [ ] Lembaga sudah dipilih
- [ ] Asrama sudah dipilih (jika ingin langsung masuk asrama)

### **Via Import Excel:**
- [ ] File format .xlsx
- [ ] Kolom: Asrama, Musyrif, Nama, Jam Kedatangan
- [ ] Nama santri di Excel **SAMA PERSIS** dengan database
- [ ] Tidak ada baris kosong
- [ ] Tanggal kedatangan sudah dipilih

---

## 🎯 **Workflow Lengkap: Tambah Anggota Asrama**

### **Skenario: Tambah 10 Santri Baru ke Asrama Abu Bakar**

**Step 1: Cek Apakah Santri Sudah Ada di Database**
```
1. Buka Students List (/students)
2. Cari nama santri satu per satu
3. Catat mana yang sudah ada, mana yang belum
```

**Step 2: Tambah Santri yang Belum Ada**
```
1. Buka Add Student (/add-student)
2. Isi form untuk setiap santri baru
3. Pilih asrama: "Asrama Abu Bakar"
4. Klik "Simpan Data Santri"
5. Ulangi untuk semua santri baru
```

**Step 3: Pindahkan Santri yang Sudah Ada**
```
1. Buka profil santri (/students/[nama])
2. Klik "Edit Profil"
3. Ubah asrama menjadi "Asrama Abu Bakar"
4. Klik "Simpan Perubahan"
5. Ulangi untuk semua santri yang sudah ada
```

**Step 4: Verifikasi**
```
1. Buka Asrama Management (/asrama-management)
2. Expand "Asrama Abu Bakar"
3. Cek apakah semua 10 santri sudah masuk
4. Jika ada yang kurang, ulangi step 2-3
```

---

## 💡 **Rekomendasi Saya**

### **Untuk Tambah Anggota Baru:**
1. ✅ **Gunakan Form Manual** jika santri baru (belum di database)
2. ✅ **Gunakan Edit Profil** jika santri sudah ada (tinggal pindah asrama)
3. ✅ **Gunakan Import Excel** jika banyak santri sekaligus (>10 orang)

### **Untuk Edit Nama yang Tidak Cocok:**
1. ✅ **Edit di Database** (lebih permanen, data jadi standar)
2. ❌ **Jangan edit di Excel** (hanya solusi sementara)

### **Untuk Cek Data:**
1. ✅ **Gunakan Students List** untuk cek nama santri
2. ✅ **Gunakan Force Cleanup Tool** untuk cek data detail
3. ✅ **Gunakan Asrama Management** untuk cek anggota per asrama

---

## 🚀 **Fitur Tambahan yang Bisa Saya Buatkan**

Jika Anda butuh, saya bisa buatkan:

### **1. Bulk Add Members Tool**
- Upload Excel dengan daftar nama santri
- Sistem otomatis tambahkan ke asrama yang dipilih
- Preview sebelum disimpan
- Undo jika salah

### **2. Name Matching Tool**
- Scan Excel vs Database
- Tampilkan nama yang tidak cocok
- Suggest nama yang mirip
- Bulk edit nama

### **3. Asrama Transfer Tool**
- Pindahkan banyak santri sekaligus
- Dari asrama A ke asrama B
- Preview perubahan
- Konfirmasi sebelum eksekusi

**Apakah Anda perlu salah satu tool di atas?** Beritahu saya!

---

**Dibuat:** 2026-05-10  
**Status:** 📚 Panduan Lengkap Tambah & Edit Anggota Asrama  
**Tujuan:** Membantu menambah anggota baru dan memperbaiki nama yang tidak cocok

