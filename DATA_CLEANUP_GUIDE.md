# 🧹 Data Cleanup Tool - Panduan Penggunaan

## 📋 Deskripsi

**Data Cleanup Tool** adalah halaman admin khusus untuk membersihkan data santri yang memiliki **nama Musyrif Asrama** di field **Guru Halaqah**. 

### ❌ Masalah yang Diperbaiki

Beberapa santri memiliki data yang salah:
- Field `guruHalaqah` berisi nama **Musyrif Asrama** (contoh: "Akh Ahmad Subhi")
- Seharusnya field `guruHalaqah` berisi nama **Guru Tahfidz/Halaqah**
- Musyrif adalah pengawas asrama, bukan guru halaqah

### ✅ Solusi

Tool ini akan:
1. **Memindai** semua data santri di database
2. **Mendeteksi** santri yang guru halaqahnya adalah musyrif
3. **Menampilkan** daftar santri yang bermasalah
4. **Membersihkan** data dengan menghapus nama musyrif dari field `guruHalaqah`

---

## 🚀 Cara Menggunakan

### 1. Akses Halaman

**URL:** `http://localhost:8080/data-cleanup`

**Permission:** Admin atau Super Admin

**Menu:** 
- Buka Dashboard → Kategori **Sistem** → **Data Cleanup Tool** (badge NEW)

### 2. Pemindaian Otomatis

Saat halaman dibuka, sistem akan otomatis:
- Memindai seluruh database santri
- Mendeteksi data yang bermasalah
- Menampilkan statistik:
  - **Total Santri**: Jumlah seluruh santri
  - **Data Bermasalah**: Santri dengan musyrif sebagai guru halaqah
  - **Data Bersih**: Santri dengan data yang benar

### 3. Review Data Bermasalah

Halaman akan menampilkan:
- **Daftar santri** yang akan dibersihkan
- **Dikelompokkan** berdasarkan nama musyrif
- **Detail santri**: Nama, Kelas, Lembaga, Asrama

### 4. Eksekusi Pembersihan

1. Klik tombol **"Bersihkan X Data Sekarang"**
2. Dialog konfirmasi akan muncul dengan detail:
   - Jumlah data yang akan dibersihkan
   - Perubahan yang akan terjadi
   - Peringatan bahwa perubahan langsung tersimpan
3. Klik **"Ya, Bersihkan Sekarang"** untuk melanjutkan
4. Tunggu proses selesai (biasanya < 5 detik)
5. Toast notification akan muncul jika berhasil

### 5. Verifikasi

Setelah pembersihan:
- Statistik akan update otomatis
- **Data Bermasalah** akan menjadi **0**
- Santri yang dibersihkan akan hilang dari daftar
- Field `guruHalaqah` santri akan kosong

---

## 🔧 Detail Teknis

### Daftar Musyrif yang Dideteksi

```typescript
const MUSYRIF_NAMES = [
  'Ustadz Wahyudi Abu Amr',
  'Ustadz Ibrohim',
  'Ustadz Wahyudi',
  'Davin',
  'Akh Ahmad Subhi',  // Musyrif Asrama Zaid
  'Dzaky Akmal',
  'Imam',
  'Septian'
];
```

### Perubahan yang Dilakukan

Untuk setiap santri yang terdeteksi:

```javascript
// Field yang dikosongkan:
guruHalaqah: '' // Dihapus jika berisi nama musyrif
namaHalaqah: '' // Dihapus jika berisi nama musyrif

// Field yang TIDAK berubah:
dormitory: // Tetap (data asrama aman)
kelas: // Tetap
tingkat: // Tetap
points: // Tetap
// ... field lainnya tetap
```

### Fungsi Deteksi

```typescript
const isMusyrif = (name: string | undefined): boolean => {
  if (!name) return false;
  const nameLower = name.toLowerCase().trim();
  return MUSYRIF_NAMES.some(musyrif => 
    nameLower.includes(musyrif.toLowerCase()) || 
    musyrif.toLowerCase().includes(nameLower)
  );
};
```

---

## 📊 Contoh Kasus

### Sebelum Pembersihan

**Santri: Abyakta Andes Prabaswara**
```json
{
  "nama": "Abyakta Andes Prabaswara",
  "kelas": "8A",
  "tingkat": "SMPITA",
  "dormitory": "Zaid",
  "guruHalaqah": "Akh Ahmad Subhi", // ❌ SALAH (ini musyrif)
  "namaHalaqah": "",
  "points": 13
}
```

### Setelah Pembersihan

```json
{
  "nama": "Abyakta Andes Prabaswara",
  "kelas": "8A",
  "tingkat": "SMPITA",
  "dormitory": "Zaid", // ✅ Tetap aman
  "guruHalaqah": "", // ✅ Dibersihkan
  "namaHalaqah": "",
  "points": 13 // ✅ Tetap aman
}
```

---

## 🔄 Integrasi dengan Sistem Lain

### 1. BankSoalPage

File: `src/pages/BankSoalPage.tsx`

**Perubahan:**
```typescript
// SEBELUM
const MUSYRIF_NAMES = [
  'Subhi', // ❌ Terlalu umum
  // ...
];

// SESUDAH
const MUSYRIF_NAMES = [
  'Akh Ahmad Subhi', // ✅ Lebih spesifik
  // ...
];
```

**Efek:**
- Santri dengan guru halaqah = musyrif akan tampil "Belum diisi"
- Filter guru halaqah tidak akan menampilkan nama musyrif

### 2. HalaqahPage

File: `src/pages/HalaqahPage.tsx`

**Efek setelah cleanup:**
- Santri yang dibersihkan akan masuk kategori **"Belum Terplot"**
- Admin bisa assign guru halaqah yang benar melalui halaman ini

### 3. StudentDetailsCard

File: `src/components/student-profile/StudentDetailsCard.tsx`

**Efek:**
- Field "Guru Halaqah" akan kosong atau tidak ditampilkan
- Data asrama tetap ditampilkan dengan benar

---

## ⚠️ Peringatan & Catatan

### ⚠️ Backup Data

Meskipun tool ini aman, disarankan untuk:
1. Backup database sebelum menjalankan cleanup massal
2. Test di environment development terlebih dahulu
3. Verifikasi hasil setelah cleanup

### ⚠️ Tidak Dapat Di-Undo

- Perubahan langsung tersimpan ke Firebase Realtime Database
- Tidak ada fitur undo otomatis
- Jika perlu restore, gunakan backup manual

### ⚠️ Permission

- Hanya **Admin** dan **Super Admin** yang bisa akses
- User lain akan di-redirect ke halaman home

### ⚠️ Data Asrama Aman

- Tool ini **TIDAK** mengubah field `dormitory`
- Santri tetap terdaftar di asrama mereka
- Hanya field `guruHalaqah` dan `namaHalaqah` yang dibersihkan

---

## 🎯 Workflow Lengkap

```mermaid
graph TD
    A[Buka /data-cleanup] --> B[Sistem Memindai Database]
    B --> C{Ada Data Bermasalah?}
    C -->|Tidak| D[Tampilkan: Data Sudah Bersih ✅]
    C -->|Ya| E[Tampilkan Daftar Santri]
    E --> F[Admin Review Data]
    F --> G[Klik Bersihkan]
    G --> H[Dialog Konfirmasi]
    H --> I{Konfirmasi?}
    I -->|Batal| F
    I -->|Ya| J[Proses Pembersihan]
    J --> K[Update Firebase]
    K --> L[Toast Notification]
    L --> M[Refresh Data]
    M --> D
```

---

## 📝 Checklist Setelah Cleanup

- [ ] Verifikasi statistik: Data Bermasalah = 0
- [ ] Cek halaman `/halaqah` - santri masuk "Belum Terplot"
- [ ] Cek halaman `/bank-soal` - guru halaqah tampil "Belum diisi"
- [ ] Cek profil santri - field guru halaqah kosong
- [ ] Assign guru halaqah yang benar via `/halaqah`

---

## 🆘 Troubleshooting

### Problem: Data tidak berubah setelah cleanup

**Solusi:**
1. Refresh halaman (F5)
2. Cek console browser untuk error
3. Verifikasi permission user (harus admin)
4. Cek koneksi Firebase

### Problem: Musyrif baru tidak terdeteksi

**Solusi:**
1. Tambahkan nama musyrif ke array `MUSYRIF_NAMES`
2. Update di 2 file:
   - `src/pages/DataCleanupPage.tsx`
   - `src/pages/BankSoalPage.tsx`

### Problem: Santri yang benar ikut terhapus

**Solusi:**
1. Cek fungsi `isMusyrif()` - mungkin terlalu luas
2. Gunakan nama lengkap musyrif, bukan kata kunci umum
3. Restore dari backup jika perlu

---

## 🔮 Future Improvements

- [ ] Export daftar santri yang dibersihkan (CSV/Excel)
- [ ] History log pembersihan
- [ ] Undo functionality (simpan snapshot sebelum cleanup)
- [ ] Bulk assign guru halaqah setelah cleanup
- [ ] Auto-detect musyrif dari database asrama
- [ ] Dry-run mode (preview tanpa eksekusi)

---

## 📞 Support

Jika ada masalah atau pertanyaan:
1. Cek dokumentasi ini terlebih dahulu
2. Review code di `src/pages/DataCleanupPage.tsx`
3. Hubungi developer sistem

---

**Dibuat:** 10 Mei 2026  
**Versi:** 1.0.0  
**Status:** ✅ Production Ready
