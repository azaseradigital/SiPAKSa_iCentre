# Blueprint Kurikulum Hafalan - SIPELTA

## Deskripsi
Blueprint lengkap modul Kurikulum Hafalan Al-Qur'an untuk semua lembaga. Mencakup viewer kurikulum, kalkulator/pembuat kurikulum otomatis, dan integrasi dengan raport & sertifikat.

---

## 1. ARSITEKTUR MODUL

### File Utama
| File | Fungsi |
|------|--------|
| kurikulum-viewer.html | Viewer & editor kurikulum (CRUD, import/export) |
| kurikulum-calculator.html | Kalkulator pembuat kurikulum otomatis |
| raport-kurikulum-config.js | Config loader untuk integrasi raport |
| target-hafalan-config.js | Fallback static config |
| kurikulum-management-functions.js | Helper CRUD functions |
| kurikulum/juz_mapping.js | Mapping juz → halaman → surah |
| kurikulum/quran_page_map.js | Mapping halaman → surah untuk text range |

### Alur Pengguna
```
Admin → Kalkulator Kurikulum → Hitung → Terapkan ke Database
                                              ↓
Admin → Viewer Kurikulum → Lihat/Edit/Import Excel
                                              ↓
Sistem → Raport (baca target) → Bandingkan dengan capaian santri
Sistem → Sertifikat Juara (baca target) → Tentukan tercapai/tidak
```

---

## 2. DATABASE SCHEMA

### Tabel: kurikulum_raport (PRIMARY)
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | serial | Primary key |
| lembaga | text | 'MTA', 'SDITA', 'SMPITA', 'SMAITA' |
| kelas | text | 'MTA 1', 'Kelas 1', '1', '7', '10' |
| periode | text | 'PTS 1', 'PAS 1', 'PTS 2', 'PAS 2' |
| tipe_target | text | 'Kelas' (per-periode) atau 'Sekolah' (kumulatif) |
| kurikulum_detail | jsonb | Detail target (lihat di bawah) |
| durasi_hari | integer | Durasi dalam hari |
| bulan_ke | integer | Bulan ke-berapa dalam tahun |
| hari_aktif | integer | Jumlah hari aktif |
| created_at | timestamp | Auto |
| updated_at | timestamp | Auto |

### JSONB: kurikulum_detail
```json
{
    "juz": "30, 29",
    "halaman": 40,
    "target": 2.0,
    "range": "QS. An-Nas - QS. Al-Mujadilah",
    "detail_per_juz": "Juz 30: QS. An-Nas - QS. An-Naba'\nJuz 29: QS. Al-Mulk - QS. Al-Mujadilah",
    "page_range": "582-604",
    "durasi_hari": 90,
    "bulan_ke": 1,
    "hari_aktif": 60
}
```

### View: kurikulum_view (flattened)
```sql
CREATE VIEW kurikulum_view AS
SELECT
    id, lembaga, kelas, periode, tipe_target,
    (kurikulum_detail->>'juz')::text AS juz,
    (kurikulum_detail->>'halaman')::integer AS halaman,
    (kurikulum_detail->>'halaman')::integer AS target_hafalan,
    (kurikulum_detail->>'target')::numeric AS target_juz,
    COALESCE(kurikulum_detail->>'detail_per_juz', kurikulum_detail->>'range', '') AS rangkaian_hafalan,
    durasi_hari, bulan_ke, hari_aktif
FROM kurikulum_raport;
```

---

## 3. KONSEP UTAMA

### 3.1 Dua Tipe Target
| Tipe | Nama | Keterangan |
|------|------|------------|
| **Kelas** | Per-Periode | Target yang harus dicapai HANYA di periode ini |
| **Sekolah** | Kumulatif | Total target dari awal masuk sekolah sampai periode ini |

**Contoh SDITA Kelas 3:**
| Periode | Target Kelas | Target Sekolah |
|---------|-------------|----------------|
| PTS 1 | 4 halaman (0.2 juz) | 30 halaman (1.5 juz) |
| PAS 1 | 8 halaman (0.4 juz) | 34 halaman (1.7 juz) |
| PTS 2 | 4 halaman (0.2 juz) | 38 halaman (1.9 juz) |
| PAS 2 | 9 halaman (0.45 juz) | 43 halaman (2.15 juz) |

### 3.2 Empat Periode per Tahun
```
PTS 1 → PAS 1 → PTS 2 → PAS 2
(Tengah Sem 1) (Akhir Sem 1) (Tengah Sem 2) (Akhir Sem 2)
```

### 3.3 Empat Lembaga
| Lembaga | Kelas | Durasi | Target Total |
|---------|-------|--------|--------------|
| SDITA | 1-6 | 6 tahun | 5 juz |
| SMPITA | 7-9 | 3 tahun | 5 juz |
| SMAITA | 10-12 | 3 tahun | 5 juz |
| MTA | MTA 1-6 | 6 tahun | 30 juz |

---

## 4. KALKULATOR KURIKULUM (kurikulum-calculator.html)

### 4.1 Parameter Input
| Parameter | Default | Keterangan |
|-----------|---------|------------|
| Lembaga | MTA | Pilih lembaga |
| Total Tahun | 6 | Durasi program |
| Target Total | 30 | Total juz yang harus dihafal |
| Hari Efektif/Minggu | 5 | Hari belajar per minggu |
| Halaman/Hari | 1 | Target halaman per hari |
| Halaman/Juz | 20 | Standar halaman per juz |
| Periode/Tahun | 4 | PTS1, PAS1, PTS2, PAS2 |
| Bulan/Periode | 3 | Durasi per periode |
| Mode Distribusi | equal | Cara pembagian target |
| Juz Awal | 30 | Mulai dari juz berapa |
| Arah Baca | mundur | 30→1 atau 1→30 |
| Periode Akhir | 4 | Berakhir di periode ke-berapa tahun terakhir |

### 4.2 Mode Distribusi
| Mode | Keterangan |
|------|------------|
| **equal** | Sama rata setiap periode |
| **progressive** | Makin lama makin banyak |
| **frontload** | Awal banyak, akhir sedikit |
| **backload** | Awal sedikit, akhir banyak |
| **custom_min** | Linear progression dari minimum yang ditentukan |

### 4.3 Custom Min (Arithmetic Progression)
```
Formula:
  a = minimum juz per periode (user input)
  n = total periode
  d = 2 × (targetTotal - n × a) / (n × (n-1))
  
  Periode ke-i: target = a + (i-1) × d
  
Contoh: a=0.5, target=30, n=24 periode
  d = 2 × (30 - 24×0.5) / (24×23) = 0.065
  Periode 1: 0.5 juz
  Periode 2: 0.565 juz
  ...
  Periode 24: 2.0 juz
```

### 4.4 Algoritma Generate Target
```javascript
function generateTargets(config) {
    // 1. Hitung total periode
    const totalPeriods = (totalYears - 1) * periodsPerYear + endPeriod;
    
    // 2. Generate urutan Al-Quran (page sequence)
    const targetSequence = getQuranSequence(startJuz, direction, targetTotal);
    
    // 3. Loop setiap tahun & periode
    for (year = 1; year <= totalYears; year++) {
        for (period = 0; period < periodsPerYear; period++) {
            
            // 4. Hitung target juz untuk periode ini
            periodTargetJuz = calculatePeriodTargetJuz(year, period, config, ...);
            
            // 5. Map ke halaman fisik Al-Quran
            startIdx, endIdx = mapToPhysicalPages(cumulativeJuz, periodTargetJuz);
            
            // 6. Generate text rangkaian hafalan
            rangeText = getSurahBySequenceRange(targetSequence, startIdx, endIdx);
            
            // 7. Simpan target Kelas (per-periode)
            targets.kelas.push({
                kelas, periode, tipe_target: 'Kelas',
                target_juz, target_hafalan, juz, rangkaian_hafalan
            });
            
            // 8. Simpan target Sekolah (kumulatif)
            targets.sekolah.push({
                kelas, periode, tipe_target: 'Sekolah',
                target_juz: cumulativeJuz, target_hafalan: cumulativePages,
                juz: cumulativeJuzList, rangkaian_hafalan: cumulativeRangeText
            });
        }
    }
}
```

### 4.5 Quran Sequence & JUZ_MAPPING
```javascript
// JUZ_MAPPING: Array 30 entries
[
    { juz: 1, start_page: 1, end_page: 21, total_pages: 21, start_surah: "Al-Fatihah", end_surah: "Al-Baqarah" },
    { juz: 2, start_page: 22, end_page: 41, total_pages: 20, ... },
    ...
    { juz: 30, start_page: 582, end_page: 604, total_pages: 23, start_surah: "An-Naba'", end_surah: "An-Nas" }
]

// getQuranSequence: Generate page-by-page sequence
// direction 'mundur': Juz 30 → 29 → 28 → ... → 1
// direction 'maju': Juz 1 → 2 → 3 → ... → 30
```

### 4.6 Apply to Database
```javascript
async function applyTargets() {
    // 1. Hapus data lama untuk lembaga ini
    await supabase.from('kurikulum_raport').delete().eq('lembaga', lembaga);
    
    // 2. Insert semua target (kelas + sekolah)
    for (target of [...targets.kelas, ...targets.sekolah]) {
        await supabase.from('kurikulum_raport').insert({
            lembaga, kelas: target.kelas,
            periode: target.periode.replace('Target ', ''),
            tipe_target: target.tipe_target,
            kurikulum_detail: {
                juz: target.juz,
                halaman: target.target_hafalan,
                target: target.target_juz,
                range: target.rangkaian_hafalan,
                detail_per_juz: target.rangkaian_hafalan
            }
        });
    }
}
```

---

## 5. VIEWER KURIKULUM (kurikulum-viewer.html)

### 5.1 Layout
```
┌─────────────────────────────────────────────────────────────┐
│  📖 Kurikulum Hafalan Al-Qur'an                             │
│  [MTA ▼] [Mode▼] [☑Pakai lembaga] [Kelas▼] [Periode▼]     │
│  [Tipe▼] [🔍 Cari] [+Tambah] [Upload] [Template] [Export]  │
│  [Sync Sekolah] [Sinkron ke Raport] [🔄 Refresh] [🗑 Clear] │
├─────────────────────────────────────────────────────────────┤
│  [40 records] [5 Kelas] [4 Periode] [Min 3 hal] [Max 604]  │
├─────────────────────────────────────────────────────────────┤
│  No│Kelas│Periode│Tipe│Juz│Target Hal│Target Juz│Rangkaian  │
│  1 │MTA 1│PTS 1 │Kelas│30│   20    │   1     │QS. An-Nas..│
│  2 │MTA 1│PTS 1 │Sekolah│30│ 20   │   1     │QS. An-Nas..│
│  ...                                                        │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 Fitur CRUD
| Aksi | Fungsi |
|------|--------|
| + Tambah | Modal form: lembaga, kelas, periode, tipe, juz, halaman, target, range |
| Edit (✏️) | Edit record existing |
| Delete (🗑) | Hapus record |
| Upload Excel | Import dari file .xlsx |
| Export Excel | Download semua data sebagai .xlsx |
| Template Excel | Download template kosong |

### 5.3 Sync Sekolah
Menghitung ulang target "Sekolah" (kumulatif) dari data "Kelas":
```javascript
function buildSekolahPayloadsFromKelasRows(lembaga, kelas, kelasRows) {
    let cumulativeHalaman = 0;
    
    for (row of kelasRows) {  // sorted by periode order
        cumulativeHalaman += row.halaman;
        
        payloads.push({
            lembaga, kelas, periode: row.periode,
            tipe: 'Sekolah',
            halaman: cumulativeHalaman,
            target_juz: cumulativeHalaman / 20,
            rangkaian_hafalan: `Kumulatif ${cumulativeHalaman} halaman dari awal`
        });
    }
}
```

### 5.4 Excel Import Format
| Kolom Excel | Mapping Database |
|-------------|-----------------|
| lembaga | lembaga |
| kelas | kelas |
| periode | periode |
| tipe_target | tipe_target |
| juz | kurikulum_detail.juz |
| halaman / target_hafalan | kurikulum_detail.halaman |
| target_juz | kurikulum_detail.target |
| rangkaian_hafalan | kurikulum_detail.range |
| detail_per_juz | kurikulum_detail.detail_per_juz |
| durasi_hari | durasi_hari |
| bulan_ke | bulan_ke |
| hari_aktif | hari_aktif |

---

## 6. INTEGRASI DENGAN RAPORT

### 6.1 Class: RaportKurikulumConfig
```javascript
class RaportKurikulumConfig {
    // Load dari database
    async loadFromDatabase() { ... }
    async ensureLoaded() { ... }
    
    // Get target untuk kelas & periode tertentu
    getKurikulumTargets(kelas, jenisUjian) {
        // Returns: { sekolah: [...], kelas: [...] }
        // Setiap item: { juz, range, detailPerJuz, halaman, juzTotal, rangkaian_hafalan }
    }
    
    // Get semua kelas yang tersedia
    getAllKelas() { ... }
}
```

### 6.2 Penggunaan di Raport
```javascript
// Di raport-generator.js:
const kurikulumTargets = raportKurikulumConfig.getKurikulumTargets(student.kelas, `Target ${periode}`);

// Target Kelas (per-periode): berapa halaman harus dihafal periode ini
const targetKelas = kurikulumTargets.kelas;

// Target Sekolah (kumulatif): total hafalan dari awal sampai sekarang
const targetSekolah = kurikulumTargets.sekolah;

// Bandingkan dengan capaian:
// capaian >= target → "Tercapai"
// capaian > target → "Terlampaui"
// capaian < target → "Tidak Tercapai"
```

### 6.3 Penggunaan di Sertifikat Juara
```javascript
// Di certificates-auto.html:
// Tercapai = jumlah juz lulus >= target kurikulum
const targets = raportKurikulumConfig.getKurikulumTargets(kelas, 'Target PAS 2');
const targetJuz = targets.sekolah.length || targets.kelas.length || 5;
const tercapai = lulusCount >= targetJuz;
```

---

## 7. TARGET PER LEMBAGA (Static Fallback)

### SDITA (Kelas 1-6, Target 5 Juz)
| Kelas | PTS 1 | PAS 1 | PTS 2 | PAS 2 | Sekolah PAS 2 |
|-------|-------|-------|-------|-------|---------------|
| 1 | 3 hal | 5 hal | 5 hal | 9 hal | 11 hal (0.55 juz) |
| 2 | 4 hal | 8 hal | 4 hal | 8 hal | 26 hal (1.30 juz) |
| 3 | 4 hal | 8 hal | 4 hal | 9 hal | 43 hal (2.15 juz) |
| 4 | 5 hal | 10 hal | 6 hal | 12 hal | 66 hal (3.30 juz) |
| 5 | 5 hal | 10 hal | 5 hal | 11 hal | 89 hal (4.45 juz) |
| 6 | 5 hal | 10 hal | 5 hal | - | 100 hal (5.00 juz) |

### SMPITA (Kelas 7-9, Target 5 Juz)
| Kelas | PTS 1 | PAS 1 | PTS 2 | PAS 2 | Sekolah PAS 2 |
|-------|-------|-------|-------|-------|---------------|
| 7 | 5 hal | 10 hal | 10 hal | 20 hal | 30 hal (1.50 juz) |
| 8 | 10 hal | 20 hal | 10 hal | 20 hal | 70 hal (3.50 juz) |
| 9 | 10 hal | 20 hal | 10 hal | - | 100 hal (5.00 juz) |

### MTA (MTA 1-6, Target 30 Juz)
- Distribusi progressive/custom_min
- Arah baca: mundur (Juz 30 → 1)
- Halaman per juz: 20 (rata-rata)
- Total: 600 halaman = 30 juz

---

## 8. CONSTANTS

```javascript
// Periode valid
const VALID_PERIODES = ['PTS 1', 'PAS 1', 'PTS 2', 'PAS 2'];
const PERIODE_ORDER = { 'PTS 1': 1, 'PAS 1': 2, 'PTS 2': 3, 'PAS 2': 4 };

// Lembaga
const LEMBAGA_LIST = ['SDITA', 'SMPITA', 'SMAITA', 'MTA'];

// Kelas per lembaga
const KELAS_MAP = {
    'SDITA': ['1', '2', '3', '4', '5', '6'],
    'SMPITA': ['7', '8', '9'],
    'SMAITA': ['10', '11', '12'],
    'MTA': ['MTA 1', 'MTA 2', 'MTA 3', 'MTA 4', 'MTA 5', 'MTA 6']
};

// Target total per lembaga
const TARGET_TOTAL = {
    'SDITA': 5,    // 5 juz dalam 6 tahun
    'SMPITA': 5,   // 5 juz dalam 3 tahun
    'SMAITA': 5,   // 5 juz dalam 3 tahun
    'MTA': 30      // 30 juz dalam 6 tahun
};

// Standar
const PAGES_PER_JUZ = 20;
const TOTAL_JUZ_QURAN = 30;
const TOTAL_PAGES_QURAN = 604;
```

---

## 9. DEPENDENCIES

| Library | Fungsi |
|---------|--------|
| Supabase JS v2 | Database |
| XLSX (SheetJS) | Excel import/export |
| Font Awesome 6 | Icons |

### Internal Files
| File | Fungsi |
|------|--------|
| kurikulum-viewer.html | Viewer & CRUD |
| kurikulum-calculator.html | Kalkulator |
| raport-kurikulum-config.js | Config loader |
| target-hafalan-config.js | Static fallback |
| kurikulum-management-functions.js | CRUD helpers |
| kurikulum/juz_mapping.js | Juz → pages mapping |
| kurikulum/quran_page_map.js | Pages → surah mapping |
| global-sidebar.js | Navigation |

---

## 10. RBAC

| Role | Viewer | Calculator | Edit/Delete |
|------|--------|-----------|-------------|
| super_admin | ✅ | ✅ | ✅ |
| admin_lembaga | ✅ | ✅ | ✅ |
| penguji | ✅ (read-only) | ❌ | ❌ |
| guru_halaqah | ✅ (read-only) | ❌ | ❌ |
