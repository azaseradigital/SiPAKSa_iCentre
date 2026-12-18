# Panduan Setup Google Apps Script untuk Absen Tahsin PTK

## 📊 Link Spreadsheet
**Spreadsheet Utama:** [Klik Disini](https://docs.google.com/spreadsheets/d/1y_PDaEsumxXpYVe650GmHfQkoVWoS_lVCnXwRhqlJR8/edit?gid=496729660)

---

## Cara Menggunakan Kode Ini

### 1. Buat Google Apps Script Project
1. Buka [Google Apps Script](https://script.google.com/)
2. Klik **Blank Project**
3. Hapus kode default yang ada

### 2. Upload File
1. Copy isi file `code.gs` dan paste ke editor Google Apps Script
2. Buat file baru dengan nama `Index` (File → New → HTML)
3. Copy isi file `Index.html` ke file HTML tersebut

### 3. Konfigurasi Spreadsheet
1. Spreadsheet sudah terkonfigurasi dengan URL: `https://docs.google.com/spreadsheets/d/1y_PDaEsumxXpYVe650GmHfQkoVWoS_lVCnXwRhqlJR8/edit?gid=496729660`
2. Pastikan spreadsheet memiliki 3 sheet:
   - **DaftarGuru**: Kolom A (Nama), Kolom B (Jabatan)
   - **DaftarKegiatan**: Kolom A (Nama Kegiatan), Kolom B (Kategori)
   - **DataAbsen**: Akan dibuat otomatis saat absensi pertama kali

### 4. Deploy Web App
1. Klik **Deploy** → **New deployment**
2. Pilih tipe: **Web app**
3. Configure:
   - Description: "Absen Tahsin PTK v3"
   - Execute as: **Me** (Anda)
   - Who has access: **Anyone**
4. Klik **Deploy**
5. Copy URL web app yang diberikan

### 5. Permissions
1. Klik **Authorize app** saat pertama kali diakses
2. Pilih akun Google Anda
3. Review permissions dan klik **Allow**

---

## 📋 Struktur Spreadsheet

### Sheet: DaftarGuru
| A (Nama) | B (Jabatan) |
|----------|-------------|
| Ahmad    | Kepala Sekolah |
| Budi     | Guru Tahsin |
| Cici     | Guru MTs |

### Sheet: DaftarKegiatan
| A (Nama Kegiatan) | B (Kategori) |
|-------------------|--------------|
| Mengajar Kelas 1 | Tahsin |
| Bimbingan Tahsin | Tahsin |
| Evaluasi Hafalan | Tahsin |
| Koordinasi Guru | PTK |
| Rapat PTK | PTK |
| Workshop Pendidikan | PTK |

### Sheet: DataAbsen (Otomatis)
| A (Timestamp) | B (Tanggal) | C (Jam Masuk) | D (Nama Guru) | E (Jabatan) | F (Kegiatan) | G (Status) | H (Keterangan) |
|---------------|-------------|---------------|---------------|-------------|--------------|------------|----------------|
| 12/05/2026 08:00:00 | 12/05/2026 | 08:00 | Ahmad | Kepala Sekolah | Mengajar Tahsin | Hadir | - |

---

## ✨ Fitur Unggulan

✅ **Auto-create sheet** DataAbsen jika belum ada  
✅ **Format timestamp** otomatis (GMT+7)  
✅ **Validasi data** sebelum menyimpan  
✅ **Responsive design** untuk mobile  
✅ **Success/error feedback** untuk user  
✅ **Dual Mode**: Absen Tahsin & Absen PTK  
✅ **Dynamic Kegiatan**: Load dari spreadsheet  
✅ **Tab Switching**: Mudah pilih mode Tahsin atau PTK  
✅ **Spreadsheet Terintegrasi**: Langsung terhubung ke spreadsheet utama  

---

## 🚀 Cara Menggunakan

### Mode Tahsin
1. Klik tab **📖 Tahsin**
2. Pilih nama guru dari dropdown
3. Pilih jabatan dari dropdown
4. Isi jam masuk (otomatis terisi)
5. Pilih kegiatan tahsin (Mengajar, Membimbing, Evaluasi, Koordinasi)
6. Pilih status (Hadir/Izin/Sakit/Alpha)
7. Isi keterangan (opsional)
8. Klik **Simpan Absensi**

### Mode PTK
1. Klik tab **📋 PTK**
2. Pilih nama guru dari dropdown
3. Pilih jabatan dari dropdown
4. Isi jam masuk (otomatis terisi)
5. Pilih kegiatan PTK (Rapat, Workshop, dll - sesuai data di spreadsheet)
6. Pilih status (Hadir/Izin/Sakit/Alpha)
7. Isi keterangan (opsional)
8. Klik **Simpan Absensi**

---

## 🎨 Kustomisasi

### Ubah Warna Theme
Edit bagian `<style>` di `Index.html`:
```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
```

### Tambah Kegiatan Baru
1. Buka sheet **DaftarKegiatan** di spreadsheet
2. Tambah baris baru dengan format:
   - Kolom A: Nama kegiatan (contoh: "Workshop Kurikulum")
   - Kolom B: Kategori (contoh: "PTK")

### Ubah Deadline Jam Masuk
Edit di `code.gs`:
```javascript
const cutoffTime = new Date(now);
cutoffTime.setHours(7, 30, 0, 0); // Jam 07:30
```

### Tambah Field Baru
1. Tambah kolom di sheet DataAbsen
2. Update `submitAbsensi()` di `code.gs`
3. Tambah input di `Index.html`

---

## 🔧 Troubleshooting

### Error: "Sheet not found"
- Pastikan nama sheet persis sama (case-sensitive)
- Cek URL spreadsheet benar
- Pastikan sheet **DaftarGuru** dan **DaftarKegiatan** ada di spreadsheet

### Error: "Access denied"
- Pastikan deploy dengan access "Anyone"
- Refresh halaman setelah deploy
- Cek permission spreadsheet

### Data kegiatan tidak muncul
- Pastikan sheet **DaftarKegiatan** ada di spreadsheet
- Pastikan sheet memiliki data
- Cek console browser untuk error
- Refresh halaman setelah menambah data

### Tab tidak berpindah
- Pastikan JavaScript tidak error
- Refresh halaman
- Cek browser console

### Data tidak tersimpan
- Pastikan spreadsheet URL sudah benar di `code.gs`
- Cek permission spreadsheet (harus bisa diakses oleh siapa saja)
- Cek console browser untuk error

---

## 📊 Perbedaan Mode Tahsin & PTK

| Fitur | Mode Tahsin | Mode PTK |
|-------|-------------|----------|
| Kegiatan | Mengajar, Membimbing, Evaluasi, Koordinasi | Rapat, Workshop, Koordinasi, dll |
| Kategori | Khusus Tahsin | Khusus PTK |
| Data | Load dari spreadsheet | Load dari spreadsheet |
| Display | Tab aktif otomatis | Tab aktif otomatis |
| Kegiatan Default | 4 pilihan | Sesuai data spreadsheet |

---

## 📱 Cara Mengakses

1. **Deploy Web App** di Google Apps Script
2. **Copy URL** yang diberikan
3. **Share URL** ke guru/PTK yang akan menggunakan sistem
4. **Buka URL** di browser (mobile/desktop)
5. **Isi absensi** sesuai mode yang dipilih

---

## 📞 Kontak & Support

Jika ada pertanyaan atau masalah, silakan hubungi developer.

---

## 🔄 Update History

### v3 (Latest)
- ✅ Link spreadsheet baru: `1y_PDaEsumxXpYVe650GmHfQkoVWoS_lVCnXwRhqlJR8`
- ✅ GID: `496729660`
- ✅ Auto-configure spreadsheet URL

### v2
- ✅ Dual mode (Tahsin & PTK)
- ✅ Tab switching
- ✅ Dynamic kegiatan load

### v1
- ✅ Basic absensi system
- ✅ Spreadsheet integration

---

**Selamat menggunakan sistem Absen Tahsin PTK! 🎉**
