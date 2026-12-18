# Changelog - Input Nilai Diniyah

## 2026-10-09 - Sinkronisasi dengan Raport Diniyah

### 🐛 **Masalah yang Diperbaiki**

1. **Data mapel hilang/tidak sinkron**
   - File input nilai menggunakan `MAPEL_LIST` hardcoded yang terpisah dari sistem Raport Diniyah
   - Data tersimpan di key berbeda antara Input Nilai (`diniyah_mapel_list`) dan Raport Diniyah (`raport_diniyah_mapel`)

2. **Tidak ada konfirmasi sinkronisasi**
   - User tidak tahu apakah perubahan mapel di Input Nilai akan muncul di Raport Diniyah
   - Tidak ada cara mudah mengecek data yang sudah tersimpan di server

### ✅ **Perbaikan yang Dilakukan**

#### 1. **Sinkronisasi Mapel ke Cloudflare D1**
- Fungsi `saveCustomMapel()` sekarang async dan menunggu konfirmasi dari server
- Menampilkan toast notification apakah penyimpanan berhasil atau gagal
- Data mapel disimpan dengan struktur yang sama seperti Raport Diniyah

#### 2. **Auto-load Mapel dari Server**
- Saat halaman dimuat, otomatis mengambil daftar mapel terbaru dari Cloudflare D1
- Jika server kosong, gunakan default dan simpan ke server untuk pertama kali
- LocalStorage digunakan sebagai cache untuk performa

#### 3. **Fitur Cek Data Server**
- Tombol baru di sidebar: **"Cek Data Server"**
- Memeriksa status draft dan nilai submitted untuk kelas/mapel aktif
- Menampilkan tanggal terakhir simpan dan jumlah santri

#### 4. **Info Sinkronisasi di Modal Mapel**
- Banner informasi bahwa perubahan mapel akan disinkronkan dengan Raport Diniyah
- User lebih aware bahwa kedua modul terhubung

#### 5. **Perbaikan Load Draft**
- Saat memuat draft dengan mapel custom yang belum ada di daftar, otomatis ditambahkan
- Nama mapel diformat dengan benar (capitalize, replace underscore)

### 📋 **Struktur Data**

Data mapel sekarang disimpan di Cloudflare D1 dengan format:
```json
{
  "fiqih": "Fiqih",
  "akidah": "Akidah Akhlak",
  "nahwu": "Nahwu",
  "shorof": "Shorof",
  "imla": "Imla",
  "tauhid": "Tauhid"
}
```

Key setting: `diniyah_mapel_list`

### 🔄 **Cara Kerja Sinkronisasi**

1. **Saat edit mapel di Input Nilai:**
   - Simpan ke localStorage (instant)
   - Kirim ke Cloudflare D1 via `window._fb.saveMapelList()`
   - Tunggu konfirmasi sukses/gagal
   - Tampilkan pesan ke user

2. **Saat halaman dimuat:**
   - Ambil mapel dari Cloudflare D1
   - Simpan ke localStorage sebagai cache
   - Render dropdown dengan data terbaru

3. **Raport Diniyah:**
   - Membaca dari key yang sama (`diniyah_mapel_list`)
   - Atau dari key spesifik per kelas (`raport_diniyah_mapel`)
   - Kedua modul sekarang menggunakan sumber data yang sama

### 🎯 **Testing Checklist**

- [ ] Edit mapel di Input Nilai → cek apakah muncul di Raport Diniyah
- [ ] Tambah mapel baru → cek tersedia di kedua modul
- [ ] Hapus mapel → pastikan tidak error di kedua modul
- [ ] Klik "Cek Data Server" → lihat status draft/nilai
- [ ] Refresh halaman → pastikan mapel tetap sinkron
- [ ] Input nilai → submit → cek di Raport Diniyah bisa tarik nilai

### ⚠️ **Catatan Penting**

- Perubahan mapel bersifat **global** (berlaku untuk semua kelas)
- Untuk mapel per-kelas spesifik, gunakan fitur di **Raport Diniyah Page**
- Data nilai tersimpan per kombinasi: tingkat + kelas + mapel + semester + tahun ajaran
