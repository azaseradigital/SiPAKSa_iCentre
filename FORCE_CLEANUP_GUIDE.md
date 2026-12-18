# 🔧 Force Cleanup Tool - Panduan Penggunaan

## 📋 Deskripsi
**Force Cleanup Tool** adalah alat diagnostik untuk memeriksa dan membersihkan data santri yang masih memiliki **Musyrif Asrama** sebagai **Guru Halaqah**. Tool ini langsung query ke Firebase tanpa cache, sehingga menampilkan data real-time.

---

## 🎯 Kapan Menggunakan Tool Ini?

Gunakan tool ini ketika:
1. ✅ Sudah menjalankan **Data Cleanup Tool** tapi data di UI masih menampilkan musyrif sebagai guru halaqah
2. ✅ Ingin memverifikasi apakah data di Firebase sudah benar-benar bersih
3. ✅ Perlu melihat **semua santri bermasalah** sekaligus dalam satu tampilan
4. ✅ Ingin cleanup data secara manual per santri atau bulk

---

## 🚀 Cara Menggunakan

### **Akses Tool**
1. Login sebagai **Admin**
2. Buka menu **Sistem** → **Force Cleanup Tool**
3. Atau akses langsung: `http://localhost:8080/force-cleanup`

---

## 📑 Fitur Utama

### **Tab 1: Cari Per Santri** 🔍

**Fungsi:** Cari dan periksa data santri secara individual

**Langkah-langkah:**
1. Masukkan **NIS** atau **Nama** santri di kolom pencarian
2. Klik tombol **"Cari"**
3. Sistem akan menampilkan:
   - ✅ **Data Lengkap Santri** (Nama, Kelas, Tingkat, Asrama)
   - ✅ **Status Guru Halaqah** (Merah = bermasalah, Hijau = bersih)
   - ✅ **Status Nama Halaqah** (Merah = bermasalah, Hijau = bersih)

**Interpretasi Hasil:**
- 🟢 **Hijau "✓ Kosong (Sudah Bersih)"** → Data sudah benar, tidak ada musyrif di field guru halaqah
- 🔴 **Merah dengan nama musyrif** → Data masih bermasalah, perlu cleanup

**Jika Data Bermasalah:**
- Klik tombol **"Force Cleanup Sekarang"**
- Konfirmasi aksi
- Data akan langsung dibersihkan dari Firebase
- Setelah cleanup, **hard refresh browser** (Ctrl+Shift+R)

**Jika Data Sudah Bersih tapi UI Masih Salah:**
- Berarti masalah ada di **browser cache**, bukan di database
- Solusi:
  1. Hard refresh (Ctrl+Shift+R)
  2. Logout & login ulang
  3. Clear browser cache
  4. Restart browser

---

### **Tab 2: Semua Santri** 👥

**Fungsi:** Melihat semua santri bermasalah sekaligus dan cleanup bulk

**Langkah-langkah:**
1. Klik tab **"Semua Santri"**
2. Sistem akan otomatis memuat semua santri yang masih memiliki musyrif sebagai guru halaqah
3. Tampilan menunjukkan:
   - 📊 **Total santri bermasalah** (badge di tab)
   - 📋 **Daftar lengkap** dengan nama, kelas, tingkat, asrama
   - 🔴 **Guru Halaqah & Nama Halaqah** yang bermasalah (ditampilkan merah)

**Opsi Cleanup:**

**A. Cleanup Semua Sekaligus (Bulk)**
- Klik tombol **"Cleanup Semua"** di bagian atas
- Konfirmasi aksi
- Semua santri bermasalah akan dibersihkan sekaligus
- Refresh browser setelah selesai

**B. Cleanup Per Santri (Individual)**
- Klik tombol **"Cleanup"** di card masing-masing santri
- Konfirmasi aksi
- Hanya santri tersebut yang akan dibersihkan

**Refresh Data:**
- Klik tombol **"Refresh"** untuk memuat ulang data terbaru dari Firebase

---

## ⚠️ Penting!

### **Setelah Cleanup:**
1. ✅ **Selalu hard refresh browser** (Ctrl+Shift+R)
2. ✅ Jika masih muncul data lama, **logout & login ulang**
3. ✅ Periksa kembali di **Tab "Cari Per Santri"** untuk verifikasi

### **Perbedaan dengan Data Cleanup Tool:**
| Fitur | Data Cleanup Tool | Force Cleanup Tool |
|-------|-------------------|-------------------|
| **Fungsi** | Auto-scan & cleanup dengan backup | Manual diagnostic & force cleanup |
| **Backup** | ✅ Otomatis | ❌ Tidak ada backup |
| **Audit Log** | ✅ Ada | ❌ Tidak ada |
| **Dry Run** | ✅ Ada | ❌ Langsung eksekusi |
| **Use Case** | Cleanup rutin & aman | Diagnostic & emergency fix |

---

## 🔍 Troubleshooting

### **Problem 1: Data sudah bersih di Firebase tapi UI masih salah**
**Penyebab:** Browser cache  
**Solusi:**
1. Hard refresh (Ctrl+Shift+R)
2. Clear browser cache
3. Logout & login ulang
4. Restart browser

### **Problem 2: Setelah cleanup masih muncul di Tab "Semua Santri"**
**Penyebab:** Belum refresh data  
**Solusi:**
1. Klik tombol **"Refresh"** di Tab "Semua Santri"
2. Atau reload halaman (F5)

### **Problem 3: Tidak bisa cleanup (tombol disabled)**
**Penyebab:** Tidak punya permission admin  
**Solusi:**
- Login dengan akun **Admin** atau **Super Admin**

---

## 📊 Contoh Kasus

### **Kasus 1: Cek Santri Abyakta**
```
1. Buka Force Cleanup Tool
2. Tab "Cari Per Santri"
3. Masukkan NIS: 0126331951
4. Klik "Cari"
5. Lihat hasil:
   - Jika merah → Klik "Force Cleanup Sekarang"
   - Jika hijau → Data sudah bersih, masalah di cache browser
```

### **Kasus 2: Cleanup Semua Santri Bermasalah**
```
1. Buka Force Cleanup Tool
2. Tab "Semua Santri"
3. Lihat jumlah santri bermasalah di badge
4. Klik "Cleanup Semua"
5. Konfirmasi
6. Hard refresh browser (Ctrl+Shift+R)
```

---

## 🎓 Tips

1. ✅ **Gunakan Tab "Cari Per Santri"** untuk diagnostic individual
2. ✅ **Gunakan Tab "Semua Santri"** untuk melihat overview masalah
3. ✅ **Selalu hard refresh** setelah cleanup
4. ✅ **Gunakan Data Cleanup Tool** untuk cleanup rutin dengan backup
5. ✅ **Gunakan Force Cleanup Tool** hanya untuk emergency atau diagnostic

---

## 📞 Support

Jika masih ada masalah setelah menggunakan tool ini:
1. Screenshot hasil dari Force Cleanup Tool
2. Screenshot tampilan UI yang masih salah
3. Laporkan ke tim IT dengan kedua screenshot tersebut

---

**Dibuat:** 2026-05-10  
**Versi:** 1.0  
**Status:** ✅ Production Ready
