# 🛡️ Sistem Anti-Manipulasi Paket Soal

## 🎯 Tujuan

Mencegah penguji yang tidak amanah memanipulasi tingkat kesulitan ujian dengan cara:
- Selalu memilih **Paket 1** (mudah) untuk meluluskan santri
- Memilih paket yang tidak sesuai dengan kemampuan santri
- Mengabaikan rekomendasi sistem

---

## 🤖 Fitur Anti-Manipulasi

### 1. **Sistem Rekomendasi Paket Otomatis**

Sistem akan **otomatis menghitung** paket yang sesuai berdasarkan:

#### 📊 Data yang Dianalisis:
- **Total ujian** yang pernah diikuti santri
- **Rata-rata nilai** keseluruhan
- **Persentase kelulusan** (% ujian lulus)
- **Paket terakhir** yang digunakan
- **Tren performa** (naik/turun/stabil)

#### 🧮 Algoritma Rekomendasi:

```javascript
// 1. Santri Baru (< 3 ujian)
if (totalUjian < 3) {
  return Paket 1; // Baseline assessment
}

// 2. Performa Sangat Baik (rata-rata ≥ 90, lulus ≥ 80%)
if (rataRata >= 90 && persenLulus >= 80%) {
  if (paketTerakhir < 3) {
    return paketTerakhir + 1; // Naik level
  }
  return Paket 3; // Pertahankan level tinggi
}

// 3. Performa Baik (rata-rata ≥ 86, lulus ≥ 70%)
if (rataRata >= 86 && persenLulus >= 70%) {
  if (paketTerakhir === 1) {
    return Paket 2; // Naik bertahap
  }
  return paketTerakhir; // Pertahankan level
}

// 4. Perlu Perbaikan (rata-rata < 86 atau lulus < 50%)
if (rataRata < 86 || persenLulus < 50%) {
  if (paketTerakhir > 1) {
    return paketTerakhir - 1; // Turun level
  }
  return Paket 1; // Penguatan dasar
}
```

#### 💡 Contoh Rekomendasi:

**Santri A - Pemula:**
```
Riwayat: 2 ujian
Rata-rata: 75
Rekomendasi: Paket 1
Alasan: "Ujian baru (2x) - gunakan Paket 1 untuk baseline"
```

**Santri B - Performa Baik:**
```
Riwayat: 8 ujian
Rata-rata: 88.5
Lulus: 87.5%
Paket terakhir: 1
Rekomendasi: Paket 2
Alasan: "Performa baik (rata-rata 88.5) - naik ke Paket 2"
```

**Santri C - Performa Sangat Baik:**
```
Riwayat: 15 ujian
Rata-rata: 92.3
Lulus: 93.3%
Paket terakhir: 2
Rekomendasi: Paket 3
Alasan: "Performa sangat baik (rata-rata 92.3, 93% lulus) - naik ke Paket 3"
```

**Santri D - Perlu Perbaikan:**
```
Riwayat: 10 ujian
Rata-rata: 78.2
Lulus: 40%
Paket terakhir: 2
Rekomendasi: Paket 1
Alasan: "Perlu perbaikan (rata-rata 78.2, 40% lulus) - turun ke Paket 1"
```

---

### 2. **Warning System (Peringatan Visual)**

Sistem akan menampilkan **peringatan** jika paket yang dipilih tidak sesuai rekomendasi:

#### ⚠️ Level Peringatan:

**Level 1 - Peringatan Biasa (Kuning):**
```
Kondisi: Paket dipilih berbeda 1 level dari rekomendasi
Contoh: Rekomendasi Paket 2, dipilih Paket 1 atau 3

Pesan:
"⚠️ PERHATIAN: Paket 1 lebih mudah dari rekomendasi sistem 
(Paket 2). Performa baik (rata-rata 88.5) - naik ke Paket 2"
```

**Level 2 - Peringatan Keras (Merah):**
```
Kondisi: Paket dipilih berbeda 2 level dari rekomendasi
Contoh: Rekomendasi Paket 3, dipilih Paket 1

Pesan:
"🚨 PERINGATAN KERAS: Paket 1 jauh lebih mudah dari rekomendasi 
sistem (Paket 3). Performa sangat baik (rata-rata 92.3, 93% lulus) 
- pertahankan Paket 3"
```

#### 🎨 Tampilan Visual:

- **Paket Rekomendasi** ditandai dengan:
  - Border biru (highlight)
  - Icon bintang (★) di pojok kanan atas
  - Label "Rekomendasi Sistem"

- **Warning Box** dengan:
  - Background kuning/merah (sesuai level)
  - Animasi pulse (berkedip lembut)
  - Icon peringatan (⚠️ atau 🚨)
  - Penjelasan lengkap

---

### 3. **Audit Log (Pencatatan Otomatis)**

Setiap kali soal di-generate, sistem akan **otomatis mencatat**:

#### 📝 Data yang Dicatat:

```javascript
{
  timestamp: "2026-05-09T10:30:00.000Z",
  santri_id: "santri_001",
  santri_name: "Ahmad Fauzi",
  juz: 1,
  paket_dipilih: 1,
  paket_rekomendasi: 2,
  alasan_rekomendasi: "Performa baik (rata-rata 88.5) - naik ke Paket 2",
  sesuai_rekomendasi: false, // ❌ Tidak sesuai!
  warning: "⚠️ PERHATIAN: Paket 1 lebih mudah dari rekomendasi..."
}
```

#### 💾 Lokasi Penyimpanan:

Data disimpan di Firebase Realtime Database:
```
sesi_ujian/
  └── {session_id}/
      ├── santri_name: "Ahmad Fauzi"
      ├── juz: 1
      ├── paket: 1
      ├── audit_log: { ... } ← Data audit
      └── ...
```

#### 🔍 Kegunaan Audit Log:

1. **Tracking Penguji:**
   - Melihat penguji mana yang sering tidak mengikuti rekomendasi
   - Identifikasi pola manipulasi

2. **Analisis Kualitas Ujian:**
   - Apakah paket yang dipilih sesuai dengan kemampuan santri?
   - Apakah ada bias dalam pemilihan paket?

3. **Laporan untuk Admin:**
   - Dashboard monitoring
   - Export data untuk evaluasi

---

### 4. **Dashboard Admin (Monitoring)**

#### 📊 Fitur Dashboard (Rencana):

**A. Statistik Pemilihan Paket:**
```
┌─────────────────────────────────────────┐
│ Statistik Pemilihan Paket (30 Hari)    │
├─────────────────────────────────────────┤
│ Total Ujian: 150                        │
│ Sesuai Rekomendasi: 120 (80%)          │
│ Tidak Sesuai: 30 (20%)                 │
│                                         │
│ Breakdown:                              │
│ • Paket 1: 60 ujian (40%)              │
│ • Paket 2: 55 ujian (37%)              │
│ • Paket 3: 35 ujian (23%)              │
└─────────────────────────────────────────┘
```

**B. Penguji dengan Tingkat Ketidaksesuaian Tinggi:**
```
┌─────────────────────────────────────────┐
│ Penguji Perlu Perhatian                 │
├─────────────────────────────────────────┤
│ 1. Ustadz Ahmad                         │
│    • Total ujian: 25                    │
│    • Tidak sesuai: 15 (60%) ⚠️         │
│    • Pola: Selalu pilih Paket 1         │
│                                         │
│ 2. Ustadzah Fatimah                     │
│    • Total ujian: 20                    │
│    • Tidak sesuai: 8 (40%) ⚠️          │
│    • Pola: Jarang naik level            │
└─────────────────────────────────────────┘
```

**C. Tren Pemilihan Paket per Santri:**
```
Santri: Ahmad Fauzi
┌─────────────────────────────────────────┐
│ Ujian #1: Paket 1 ✓ (Rekomendasi: 1)  │
│ Ujian #2: Paket 1 ✓ (Rekomendasi: 1)  │
│ Ujian #3: Paket 1 ⚠️ (Rekomendasi: 2)  │
│ Ujian #4: Paket 1 ⚠️ (Rekomendasi: 2)  │
│ Ujian #5: Paket 2 ✓ (Rekomendasi: 2)  │
└─────────────────────────────────────────┘
```

---

## 🚨 Skenario Manipulasi & Pencegahan

### Skenario 1: Penguji Selalu Pilih Paket 1

**Manipulasi:**
```
Penguji: Ustadz Ahmad
Pola: Selalu memilih Paket 1 untuk semua santri
Tujuan: Meluluskan semua santri dengan mudah
```

**Pencegahan:**
```
✅ Sistem mendeteksi:
   - 15 dari 25 ujian tidak sesuai rekomendasi (60%)
   - Semua ketidaksesuaian: memilih paket lebih mudah

✅ Warning muncul setiap kali:
   "⚠️ PERHATIAN: Paket 1 lebih mudah dari rekomendasi..."

✅ Audit log mencatat semua ketidaksesuaian

✅ Dashboard admin menampilkan:
   "Ustadz Ahmad - Tingkat ketidaksesuaian tinggi (60%)"
```

**Tindakan Admin:**
```
1. Review audit log Ustadz Ahmad
2. Diskusi dengan penguji
3. Pelatihan ulang jika perlu
4. Monitoring ketat untuk ujian berikutnya
```

---

### Skenario 2: Penguji Tidak Naik Level Santri

**Manipulasi:**
```
Penguji: Ustadzah Fatimah
Pola: Santri sudah performa baik, tapi tetap di Paket 1
Tujuan: Menghindari tanggung jawab ujian sulit
```

**Pencegahan:**
```
✅ Sistem mendeteksi:
   - Santri rata-rata 90+, tapi tetap Paket 1
   - Rekomendasi: Paket 3

✅ Warning keras muncul:
   "🚨 PERINGATAN KERAS: Paket 1 jauh lebih mudah..."

✅ Audit log mencatat pola tidak naik level

✅ Dashboard menampilkan tren stagnasi
```

---

### Skenario 3: Penguji Pilih Paket Terlalu Sulit

**Manipulasi:**
```
Penguji: Ustadz Budi
Pola: Santri baru langsung Paket 3
Tujuan: Menggagalkan santri tertentu
```

**Pencegahan:**
```
✅ Sistem mendeteksi:
   - Santri baru (2 ujian), dipilih Paket 3
   - Rekomendasi: Paket 1

✅ Warning keras muncul:
   "🚨 PERINGATAN KERAS: Paket 3 jauh lebih sulit..."

✅ Audit log mencatat ketidaksesuaian ekstrem

✅ Admin dapat review dan batalkan ujian jika perlu
```

---

## 📈 Manfaat Sistem

### 1. **Transparansi**
- Semua keputusan tercatat
- Data dapat diaudit kapan saja
- Tidak ada "black box"

### 2. **Akuntabilitas**
- Penguji bertanggung jawab atas pilihan paket
- Admin dapat tracking performa penguji
- Evaluasi objektif

### 3. **Konsistensi**
- Standar ujian terjaga
- Tidak ada bias personal
- Keadilan untuk semua santri

### 4. **Peningkatan Kualitas**
- Penguji lebih hati-hati dalam memilih paket
- Santri mendapat ujian sesuai kemampuan
- Hasil ujian lebih valid

---

## 🔧 Implementasi Teknis

### Frontend (React):
```typescript
// 1. Hitung rekomendasi
const calculateRecommendedPackage = (santriId: string) => {
  // Analisis riwayat santri
  // Return: { package, reason }
};

// 2. Update warning saat paket berubah
useEffect(() => {
  if (selectedPackage !== recommendedPackage) {
    setPackageWarning("⚠️ PERHATIAN: ...");
  }
}, [selectedPackage, recommendedPackage]);

// 3. Simpan audit log saat generate
const auditLog = {
  paket_dipilih: selectedPackage,
  paket_rekomendasi: recommendedPackage,
  sesuai_rekomendasi: selectedPackage === recommendedPackage,
  warning: packageWarning
};
```

### Backend (Firebase):
```javascript
// Struktur data
sesi_ujian/{sessionId}/audit_log: {
  timestamp,
  santri_id,
  paket_dipilih,
  paket_rekomendasi,
  sesuai_rekomendasi,
  warning
}
```

---

## 📊 Metrik Keberhasilan

### Target:
- **≥ 80%** ujian sesuai rekomendasi sistem
- **< 5%** penguji dengan tingkat ketidaksesuaian > 40%
- **100%** audit log tercatat

### Monitoring:
- Review bulanan dashboard admin
- Evaluasi penguji per semester
- Penyesuaian algoritma rekomendasi jika perlu

---

## 🎓 Pelatihan Penguji

### Materi Pelatihan:
1. **Memahami Sistem Paket**
   - Perbedaan Paket 1, 2, 3
   - Kapan menggunakan masing-masing paket

2. **Menggunakan Rekomendasi Sistem**
   - Cara membaca rekomendasi
   - Kapan boleh menyimpang dari rekomendasi

3. **Interpretasi Warning**
   - Arti warning kuning vs merah
   - Tindakan yang harus diambil

4. **Akuntabilitas**
   - Audit log dan transparansi
   - Konsekuensi manipulasi

---

## ⚖️ Kebijakan Penggunaan

### Boleh Menyimpang dari Rekomendasi Jika:
1. **Kondisi Khusus Santri:**
   - Santri sakit/tidak fit
   - Baru kembali dari cuti panjang
   - Ada kondisi psikologis tertentu

2. **Ujian Khusus:**
   - Ujian remedial (turun level)
   - Ujian percobaan (naik level)
   - Ujian diagnostik

3. **Keputusan Pedagogis:**
   - Penguji punya alasan kuat
   - Didiskusikan dengan koordinator
   - Dicatat di catatan ujian

### Wajib Mengikuti Rekomendasi Untuk:
1. **Ujian Resmi:**
   - Ujian semester
   - Ujian akhir tahun
   - Ujian wisuda

2. **Ujian Reguler:**
   - Ujian mingguan/bulanan
   - Tanpa kondisi khusus

---

## 📞 Kontak & Dukungan

Jika ada pertanyaan tentang sistem anti-manipulasi:
1. Hubungi koordinator tahfizh
2. Lihat dokumentasi lengkap
3. Konsultasi dengan admin sistem

---

**Terakhir diperbarui:** 9 Mei 2026  
**Versi Sistem:** SiPAKSa v2.0 - Anti-Manipulation Module
