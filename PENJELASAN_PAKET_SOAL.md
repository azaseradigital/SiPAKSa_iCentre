# 📦 Sistem Paket Soal - Bank Soal Tahfizh

## 🎯 Tujuan Sistem Paket

Sistem paket soal dirancang untuk memberikan **tingkat kesulitan yang terukur dan konsisten** dalam ujian tahfizh. Setiap paket memiliki komposisi ayat dengan tingkat kesulitan yang berbeda, disesuaikan dengan kemampuan santri.

---

## 📊 Tingkat Kesulitan Ayat

Tingkat kesulitan ayat ditentukan secara **otomatis** berdasarkan **panjang ayat** (jumlah kata):

| Tingkat | Jumlah Kata | Karakteristik |
|---------|-------------|---------------|
| 🟢 **Mudah** | < 10 kata | Ayat pendek, mudah dihafal |
| 🟡 **Sedang** | 10-19 kata | Ayat menengah |
| 🔴 **Sulit** | ≥ 20 kata | Ayat panjang, kompleks |

> **Catatan:** Sistem akan otomatis mendeteksi tingkat kesulitan saat ayat diimpor dari Mushaf atau ditambahkan manual.

---

## 📦 Paket 1 - Mudah

### 🎯 Target Santri
- Santri **pemula**
- Hafalan **baru** (< 6 bulan)
- Santri yang sedang **memperkuat** hafalan dasar

### 📋 Komposisi Minimal
- **Minimal 5 ayat mudah**
- Tidak ada persyaratan ayat sedang/sulit
- Total soal: 2-4 soal (tergantung kategori yang dipilih)

### 💡 Contoh Penggunaan
```
Juz 30 - Paket 1
✅ 5 ayat mudah dari surah-surah pendek
✅ Cocok untuk ujian harian/mingguan santri baru
```

### ⚙️ Algoritma Pemilihan Soal
```
Soal 1 (Sambung Ayat)    → Ayat Mudah
Soal 2 (Potongan Tengah) → Ayat Mudah
Soal 3 (Mundur/Reverse)  → Ayat Mudah (opsional)
Soal 4 (Identifikasi)    → Ayat Mudah (opsional)
```

---

## 📦 Paket 2 - Sedang

### 🎯 Target Santri
- Santri **menengah**
- Hafalan **6-12 bulan**
- Santri yang sudah **lancar** dengan ayat pendek

### 📋 Komposisi Minimal
- **Minimal 3 ayat mudah**
- **Minimal 2 ayat sedang**
- Total soal: 2-4 soal (tergantung kategori yang dipilih)

### 💡 Contoh Penggunaan
```
Juz 1-29 - Paket 2
✅ 3 ayat mudah + 2 ayat sedang
✅ Cocok untuk ujian bulanan santri menengah
```

### ⚙️ Algoritma Pemilihan Soal
```
Soal 1 (Sambung Ayat)    → Ayat Mudah
Soal 2 (Potongan Tengah) → Ayat Mudah
Soal 3 (Mundur/Reverse)  → Ayat Sedang (opsional)
Soal 4 (Identifikasi)    → Ayat Mudah (opsional)
```

---

## 📦 Paket 3 - Sulit

### 🎯 Target Santri
- Santri **mahir**
- Hafalan **> 12 bulan**
- Ujian **akhir semester/tahun**
- Santri yang akan **wisuda**

### 📋 Komposisi Minimal
- **Minimal 2 ayat mudah**
- **Minimal 2 ayat sedang**
- **Minimal 1 ayat sulit**
- Total soal: 2-4 soal (tergantung kategori yang dipilih)

### 💡 Contoh Penggunaan
```
Juz 1-29 - Paket 3
✅ 2 ayat mudah + 2 ayat sedang + 1 ayat sulit
✅ Cocok untuk ujian akhir atau wisuda
```

### ⚙️ Algoritma Pemilihan Soal
```
Soal 1 (Sambung Ayat)    → Ayat Mudah
Soal 2 (Potongan Tengah) → Ayat Sedang
Soal 3 (Mundur/Reverse)  → Ayat Sulit (opsional)
Soal 4 (Identifikasi)    → Ayat Sedang (opsional)
```

---

## 🔄 Sistem Pemilihan Soal

### 1️⃣ Validasi Komposisi
Sebelum generate soal, sistem akan **memvalidasi** apakah bank soal memiliki cukup ayat sesuai paket:

```
❌ Gagal Generate:
"Komposisi level belum memenuhi syarat Paket 2.
Tersedia: Mudah 2, Sedang 1, Sulit 0.
Minimal Paket 2: Mudah 3, Sedang 2, Sulit 0."
```

### 2️⃣ Anti-Duplikasi Cerdas
Sistem akan menghindari soal yang baru saja diujikan:
- ✅ Cek riwayat **global** (semua santri)
- ✅ Cek riwayat **per santri**
- ✅ Cek **sesi saat ini**

### 3️⃣ Fallback Mechanism
Jika tidak ada ayat yang belum pernah diujikan:
- Sistem akan **reset** dan mengambil dari semua ayat
- Memastikan ujian tetap bisa dilaksanakan

---

## 📊 Sistem Penilaian

### Total Skor: 100 Poin
Distribusi poin **dinamis** berdasarkan jumlah soal:

| Jumlah Soal | Distribusi Poin | Total |
|-------------|-----------------|-------|
| 2 soal | 50 + 50 | 100 |
| 3 soal | 33 + 33 + 34 | 100 |
| 4 soal | 25 + 25 + 25 + 25 | 100 |
| 5 soal | 20 + 20 + 20 + 20 + 20 | 100 |

### Perhitungan Nilai Akhir
```javascript
nilaiAkhir = (totalSkorDiperoleh / maxSkor) × 100
```

### KKM (Kriteria Ketuntasan Minimal)
- **LULUS**: Nilai ≥ 86
- **TIDAK LULUS**: Nilai < 86

---

## 🎓 Rekomendasi Penggunaan

### Ujian Harian/Mingguan
- **Paket 1** untuk semua santri
- Fokus pada **kelancaran** hafalan

### Ujian Bulanan
- **Paket 1** untuk santri baru (< 6 bulan)
- **Paket 2** untuk santri menengah (6-12 bulan)
- **Paket 3** untuk santri mahir (> 12 bulan)

### Ujian Semester/Akhir Tahun
- **Paket 2** untuk santri menengah
- **Paket 3** untuk santri mahir
- Kombinasi dengan **4 kategori soal** (Sambung + Potongan + Mundur + Identifikasi)

### Ujian Wisuda
- **Paket 3** wajib
- **4 kategori soal** wajib
- Penilaian tajwid **ketat**

---

## ⚠️ Catatan Penting

### 1. Persiapan Bank Soal
Pastikan bank soal memiliki **cukup ayat** untuk setiap tingkat kesulitan:
- Paket 1: Min. 5 ayat mudah
- Paket 2: Min. 3 mudah + 2 sedang
- Paket 3: Min. 2 mudah + 2 sedang + 1 sulit

### 2. Auto-Seed dari Quran.com
Gunakan fitur **⚡ Auto-Seed** untuk mengimpor ayat otomatis:
- Sistem akan otomatis mendeteksi tingkat kesulitan
- Mendukung import per Juz atau semua Juz
- Skip duplikat otomatis

### 3. Konsistensi Penilaian
- Gunakan **paket yang sama** untuk santri dengan level yang sama
- Dokumentasikan paket yang digunakan di setiap ujian
- Review berkala untuk penyesuaian tingkat kesulitan

---

## 📞 Bantuan

Jika ada pertanyaan tentang sistem paket soal:
1. Buka **📘 Panduan** di halaman Bank Soal
2. Lihat **ℹ️ Info Box** saat memilih paket
3. Hubungi admin sistem

---

**Terakhir diperbarui:** 9 Mei 2026  
**Versi Sistem:** SiPAKSa v2.0
