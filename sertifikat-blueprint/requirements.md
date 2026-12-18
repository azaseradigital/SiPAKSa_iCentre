# Blueprint Sertifikat - SIPELTA

## Deskripsi
Blueprint lengkap modul Sertifikat untuk sistem SIPELTA. Modul ini menangani generate, preview, dan download sertifikat otomatis berdasarkan data ujian santri. Termasuk sertifikat keikutsertaan dan sertifikat juara.

---

## 1. ARSITEKTUR MODUL

### Halaman Utama
| File | Fungsi |
|------|--------|
| certificates-modern.html | Hub/landing page sertifikat (kartu pilihan) |
| certificates-auto.html | Generate sertifikat otomatis (utama) |
| certificates-custom.html | Sertifikat custom/manual |
| certificate-templates.js | Engine PDF generator (jsPDF) |
| template-manager.js | Manajemen template border/frame |

### Alur Pengguna
```
Dashboard → Sertifikat (certificates-modern.html)
                ↓
    ┌───────────────────────────┐
    │  Sertifikat Otomatis      │ → certificates-auto.html
    │  Sertifikat Custom        │ → certificates-custom.html
    └───────────────────────────┘
```

---

## 2. HALAMAN SERTIFIKAT OTOMATIS (certificates-auto.html)

### 2.1 Layout
```
┌─────────────────────────────────────────────────┐
│  [SIDEBAR]  │  Header: Sertifikat Otomatis      │
│             │  "Generate sertifikat berdasarkan  │
│             │   data ujian yang tersimpan"       │
│             │                                    │
│             │  ┌──────────────────────────────┐  │
│             │  │ [Tab: Jenis Sertifikat]      │  │
│             │  │ [Tab: Sertifikat Juara]      │  │
│             │  ├──────────────────────────────┤  │
│             │  │  [Filter Grid]               │  │
│             │  │  [Tombol: Cari]              │  │
│             │  └──────────────────────────────┘  │
│             │                                    │
│             │  ┌──────────────────────────────┐  │
│             │  │ Hasil Pencarian  [Download]  │  │
│             │  │ ┌────────────────────────┐   │  │
│             │  │ │ Cert Item 1  [Download]│   │  │
│             │  │ │ Cert Item 2  [Download]│   │  │
│             │  │ │ Cert Item 3  [Download]│   │  │
│             │  │ └────────────────────────┘   │  │
│             │  └──────────────────────────────┘  │
└─────────────────────────────────────────────────┘
```

### 2.2 Tab System

#### Tab 1: Jenis Sertifikat
Untuk generate sertifikat keikutsertaan (semua peserta).

**Dropdown "Jenis Sertifikat":**
| Value | Label | exam_category filter |
|-------|-------|---------------------|
| ujian_akhir | Sertifikat Ujian Akhir Program | 'Akhir' |
| pts1 | Sertifikat PTS 1 | 'PTS 1' |
| pts2 | Sertifikat PTS 2 | 'PTS 2' |
| pas1 | Sertifikat PAS 1 | 'PAS 1' |
| pas2 | Sertifikat PAS 2 | 'PAS 2' |
| kenaikan_juz | Ujian Kenaikan Juz | custom logic |
| marhalah | Ujian Marhalah | 'Juz Pilihan' |

**Filter tambahan:**
- Lembaga (SDITA/SMPITA/SMAITA/MTA)
- Periode (month picker)
- Guru Halaqah (dropdown)
- Santri (dropdown, cascade dari guru)
- Template Desain (8 pilihan)

#### Tab 2: Sertifikat Juara
Untuk generate sertifikat penghargaan juara (hanya top 3 yang tercapai target).

**Dropdown "Jenis Juara":**
| Value | Label | exam_category filter |
|-------|-------|---------------------|
| juara_pts1 | Juara Per Kelas - PTS 1 | 'PTS 1' |
| juara_pts2 | Juara Per Kelas - PTS 2 | 'PTS 2' |
| juara_pas1 | Juara Per Kelas - PAS 1 | 'PAS 1' |
| juara_pas2 | Juara Per Kelas - PAS 2 | 'PAS 2' |
| juara_umum | Juara Umum Akhir Program Tahfizh | 'Akhir' |

**Filter (cascade cerdas):**
- Lembaga → Kelas → Guru Halaqah
- Periode (month picker)

**Cascade Logic:**
```
Pilih Lembaga (SDITA) 
  → Kelas hanya tampil kelas SDITA (1A, 1B, ..., 6D)
    → Guru hanya tampil guru yang mengajar kelas terpilih
```

### 2.3 Tab CSS
```css
.tab-nav { display: flex; gap: 4px; background: #f1f5f9; border-radius: 10px; padding: 4px; }
.tab-btn { flex: 1; padding: 10px 16px; border-radius: 8px; font-size: 13px; font-weight: 600; }
.tab-btn.active { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; box-shadow: 0 2px 8px rgba(79,70,229,0.3); }
.tab-content { display: none; }
.tab-content.active { display: block; }
```

---

## 3. LOGIKA BISNIS

### 3.1 Sertifikat Keikutsertaan (Tab 1)
- Tampilkan **semua peserta** yang ikut ujian pada periode terpilih
- Tidak ada ranking/filter lulus
- 1 sertifikat per santri (group by student_id, rata-rata nilai)
- Ujian Akhir Program: semua kelas (tidak hanya 6/9/12)

### 3.2 Sertifikat Juara (Tab 2)

#### Kriteria Juara:
```
1. HARUS tercapai target kurikulum (juz lulus ≥ target)
2. Hanya juz dengan nilai ≥ 86 (KKM) yang dihitung lulus
3. Ranking: NILAI TERTINGGI dulu, baru juz terbanyak
4. Maksimal Top 3 per kelas/lembaga
```

#### Juara Per Kelas (PTS/PAS):
- Data: exam_results WHERE exam_category = 'PTS 1' (atau PTS 2/PAS 1/PAS 2)
- Group by student → hitung juz lulus & rata-rata
- Ranking per kelas: nilai tertinggi → juz terbanyak
- Filter: lembaga, kelas, guru halaqah
- Output: Juara 1, 2, 3 per kelas

#### Juara Umum Akhir Program Tahfizh:
- Data: exam_results WHERE exam_category = 'Akhir'
- Hanya kelas akhir (6/9/12)
- Group by student → hitung juz lulus & rata-rata
- Ranking per LEMBAGA (gabungan semua paralel A/B/C/D)
- Output: Juara Umum 1, 2, 3 per lembaga
- Yang tidak tercapai TIDAK ditampilkan

### 3.3 Kurikulum Target
```javascript
// Ambil target dari raportKurikulumConfig
const targets = raportKurikulumConfig.getKurikulumTargets(kelas, 'Target PAS 2');
const targetJuz = targets.sekolah.length || targets.kelas.length || 5; // default 5

// Tercapai = jumlah juz lulus >= targetJuz
const tercapai = lulusCount >= targetJuz;
```

---

## 4. DATABASE SCHEMA

### Tabel: exam_results
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid | Primary key |
| student_id | uuid | FK ke students |
| exam_type | text | 'hafalan', 'tajwid' |
| exam_category | text | 'PTS 1', 'PTS 2', 'PAS 1', 'PAS 2', 'Akhir', 'Juz Pilihan' |
| juz | integer | Nomor juz yang diuji |
| total_score | numeric | Nilai total |
| exam_date | date | Tanggal ujian |
| examiner_id | uuid | FK ke examiners |
| semester | text | '1' atau '2' |
| tahun_ajaran | text | '2025/2026' |

### Tabel: students
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid | Primary key |
| nama | text | Nama santri |
| kelas | text | '1A', '2B', '6C', '9A', '12B' |
| lembaga | text | 'SDITA', 'SMPITA', 'SMAITA', 'MTA' |
| guru_halaqah | text | Nama guru halaqah |
| jumlah_hafalan | numeric | Total hafalan (juz) |
| nisn | text | NISN |

### Tabel: examiners
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid | Primary key (= auth user id) |
| nama | text | Nama penguji |
| email | text | Email |
| lembaga | text | Lembaga |
| role | text | 'super_admin', 'admin_lembaga', 'penguji' |

---

## 5. PDF GENERATOR (certificate-templates.js)

### 5.1 Class: CertificateGenerator

#### Method Utama
```javascript
class CertificateGenerator {
    async generateCertificate(certData) { ... }  // Entry point
    generateKenaikanJuzCertificate(doc, certData) { ... }
    generateMarhalahCertificate(doc, certData) { ... }
    generateUjianAkhirCertificate(doc, certData) { ... }
    generatePrestasiCertificate(doc, certData) { ... }
    generateCustomPrestasiCertificate(doc, certData) { ... }  // Untuk juara
    async generateIjazahCertificate(doc, certData) { ... }
}
```

#### certData Object
```javascript
{
    type: 'prestasi_custom',  // Tipe sertifikat
    studentName: 'Nama Santri',
    studentClass: '6A',
    score: 98,
    date: '2026-05-14',
    examiner: 'Ustadz X',
    guru_halaqah: 'Ustadzah Y',
    lembaga: 'SDITA',
    template: 'professional-blue-white',
    
    // Khusus juara:
    peringkat: 1,  // 1, 2, atau 3
    juaraType: 'umum_jenjang',  // 'per_kelas' | 'umum_jenjang' | 'per_halaqah'
    totalJuz: 15,
    
    // Khusus ujian akhir:
    juzList: [1, 2, 3, 29, 30],
    totalDiuji: 15,
    allRows: [...],  // Raw exam results
    
    // Khusus marhalah:
    marhalah: 'Marhalah Ula',
    juzScores: [{juz: 1, score: 95, date: '...', examiner: '...'}]
}
```

### 5.2 Template Sertifikat Juara (generateCustomPrestasiCertificate)

#### Layout PDF (Landscape A4: 297x210mm)
```
┌─────────────────────────────────────────────────────────────┐
│  [BORDER TEMPLATE]                                          │
│                                                             │
│  [HEADER: Logo + Nama Lembaga]                              │
│                                                             │
│  UJIAN AKHIR PROGRAM TAHFIZH SDITA AT TAUHID PANGKALPINANG  │
│  Nomor: IC-AT/S1/SRT/2026-SDITA-1234                        │
│                                                             │
│  [WATERMARK: Logo lembaga, opacity 0.1]                     │
│                                                             │
│  Diberikan kepada:                                          │
│  **Nama Santri** (16px bold)                                │
│                                                             │
│  Sebagai penghargaan atas keberhasilan mengikuti             │
│  Ujian Akhir Program Tahfizh tahun 2025/2026                │
│  berhasil Meraih Peringkat 1 Tingkat SDITA                  │
│                                                             │
│  ┌──────────────┬──────────────┬──────────────┐             │
│  │  Nilai: 98   │Predikat:MUMTAZ│Total: 15 Juz│  ← Dark blue│
│  └──────────────┴──────────────┴──────────────┘             │
│                                                             │
│  Semoga pencapaian ini menjadi motivasi... (italic, 9.5px)  │
│                                                             │
│  Pangkalpinang, 14 Mei 2026                                 │
│                                                             │
│  Kepala SDITA                        Guru Halaqah           │
│                                                             │
│  Subrian Muji Putra, S.Pd           Ustadzah Raisa          │
└─────────────────────────────────────────────────────────────┘
```

#### Tabel Nilai (Dark Blue Style)
```css
Background: rgb(30, 58, 138)  /* #1e3a8a */
Text: white, bold, 10px
Height: 10mm
Width: 180mm (centered)
3 kolom equal width (60mm each)
Border: 0.5px solid #1e3a8a
```

#### Subtitle Logic
```javascript
if (juaraType === 'umum_jenjang') {
    subtitle = `UJIAN AKHIR PROGRAM TAHFIZH ${lembagaName} AT TAUHID PANGKALPINANG`;
    mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Akhir Program Tahfizh tahun ${tahunAjaran}`;
} else {
    subtitle = `UJIAN TAHFIZH ${examCategoryText} SEMESTER ${lembagaName} AT TAUHID PANGKALPINANG`;
    mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Tahfizh ${label} semester ${sem} tahun ${tahunAjaran}`;
}
```

#### Achievement Text
```javascript
if (juaraType === 'per_halaqah') → "berhasil Meraih Peringkat X Halaqah Y Kelas Z"
if (juaraType === 'per_kelas') → "berhasil Meraih Peringkat X Kelas Z"
if (juaraType === 'umum_jenjang') → "berhasil Meraih Peringkat X Tingkat SDITA"
```

### 5.3 Predikat
```javascript
getPredikat(score) {
    if (score >= 91) return 'MUMTAZ';
    if (score >= 87) return 'JAYYID JIDDAN';
    if (score >= 75) return 'JAYYID';
    return 'MAQBUL';
}
```

### 5.4 Footer (drawFooter)
```
Position: pageHeight - 74mm (dari atas)
Layout:
  - Tanggal: center, "Pangkalpinang, DD Bulan YYYY"
  - Kiri: "Kepala [LEMBAGA]" + nama
  - Kanan: "Guru Halaqah" + nama
```

---

## 6. TEMPLATE DESAIN

### Pilihan Template
| Value | Nama | Deskripsi |
|-------|------|-----------|
| professional-blue-white | Frame Biru Profesional | Border biru gelap, clean |
| elegant-frame-f1 | Frame Klasik Gelap | Border ornamental gelap |
| elegant-gold-frame | Frame Emas Elegan | Border emas mewah |
| classic-blue | Classic Blue | Biru klasik sederhana |
| elegant-gold | Elegant Gold | Emas elegan |
| modern-green | Modern Green | Hijau modern |
| royal-purple | Royal Purple | Ungu royal |
| warm-orange | Warm Orange | Oranye hangat |

### Template Manager (template-manager.js)
```javascript
class TemplateManager {
    async loadTemplates() { ... }  // Load dari folder templates/
    getTemplate(name) { ... }      // Get template by name
    drawBorder(doc, templateName) { ... }  // Draw border ke PDF
}
```

---

## 7. DOWNLOAD FLOW

### Single Download
```
User klik "Download" pada cert item
  → generateCertificate(resultId, type)
    → Jika juara/juara_umum: ambil dari currentLoadedCertificates (cache)
    → Jika lainnya: query exam_results by ID
    → Build certData object
    → new CertificateGenerator().generateCertificate(certData)
    → PDF auto-download
```

### Batch Download (Download Semua PDF)
```
User klik "Download Semua PDF"
  → Confirm dialog
  → Loop semua currentLoadedCertificates
  → Generate 1 PDF multi-page (1 sertifikat per page)
  → Save as: Sertifikat_[Type]_[Lembaga]_[timestamp].pdf
```

---

## 8. DISPLAY CERTIFICATE ITEM

### Layout Card
```
┌─────────────────────────────────────────────────────────┐
│  🏆 Juara Umum 1 - SDITA                    [Download]  │
│                                                          │
│  Santri: Naura Putri Shaliha                             │
│  Lembaga: SDITA (Kelas 6C)                               │
│  Guru Halaqah: Ustadzah Raisa                            │
│  Nilai: 98                                               │
│  Tanggal: 13/5/2026                                      │
│  Penguji: -                                              │
│                                                          │
│  [JUARA_UMUM]  ← badge                                   │
└─────────────────────────────────────────────────────────┘
```

### Badge Warna
| Type | Background | Text |
|------|-----------|------|
| ujian_akhir | #ef4444 (red) | UJIAN AKHIR |
| semester/pts | #3b82f6 (blue) | PTS 1 / PTS 2 |
| akhir_semester/pas | #8b5cf6 (purple) | PAS 1 / PAS 2 |
| juara | #f59e0b (amber) | JUARA |
| juara_umum | #f59e0b (amber) | JUARA_UMUM |
| kenaikan_juz | #10b981 (green) | KENAIKAN JUZ |
| marhalah | #6366f1 (indigo) | MARHALAH |

---

## 9. RANKING ALGORITHM

### addRankingPerKelas (untuk PTS/PAS sertifikat biasa)
```javascript
function addRankingPerKelas(certificates) {
    // 1. Group by kelas
    // 2. Per kelas: group by student (avg score)
    // 3. Filter tercapai (score >= 86 KKM)
    // 4. Sort: score desc
    // 5. Assign rank 1,2,3 → label 🥇🥈🥉
    // 6. Yang tidak tercapai: rank 999, label "❌ Tidak Tercapai"
}
```

### addRankingPerLembaga (untuk Ujian Akhir)
```javascript
function addRankingPerLembaga(certificates) {
    // 1. Group by lembaga
    // 2. Get kurikulum target per lembaga
    // 3. Check tercapai: totalJuz >= targetJuz
    // 4. Sort tercapai: score desc → totalJuz desc
    // 5. Assign rank 🥇🥈🥉
    // 6. Yang tidak tercapai: label + info juz
}
```

### getJuaraUmumCertificates (Juara Umum Akhir Program)
```javascript
async function getJuaraUmumCertificates(filters) {
    // 1. Query exam_results WHERE exam_category = 'Akhir', exam_type = 'hafalan'
    // 2. Filter kelas akhir (6/9/12) only
    // 3. Group by student
    // 4. Hitung: lulusRows (score >= 86), avgScore (dari lulus saja)
    // 5. Group by lembaga
    // 6. Get target kurikulum per lembaga
    // 7. Filter tercapai (lulusCount >= targetJuz)
    // 8. Sort: avgScore desc → lulusCount desc
    // 9. Top 3 per lembaga only
    // 10. Return certificates array
}
```

---

## 10. CSS STYLES

### Page
```css
body { background: #f0f2f5; font-family: 'Inter', sans-serif; }
.container { max-width: 1200px; margin: 0 auto; padding: 16px; }
```

### Header
```css
.header { background: #fff; padding: 20px 24px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); text-align: center; }
.header h1 { font-size: 32px; font-weight: 800; color: #1f2937; }
.header p { color: #6b7280; font-size: 17px; }
```

### Filter Card
```css
.filter-card { background: rgba(255,255,255,0.95); padding: 24px; border-radius: 20px; box-shadow: 0 10px 40px rgba(0,0,0,0.08); }
.filter-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
```

### Certificate Item
```css
.cert-item { background: white; border: 2px solid #f3f4f6; border-radius: 16px; padding: 24px; margin-bottom: 16px; display: flex; justify-content: space-between; }
.cert-item:hover { border-color: #667eea; box-shadow: 0 4px 12px rgba(102,126,234,0.2); }
```

### Buttons
```css
.btn-search { background: linear-gradient(135deg, #667eea, #764ba2); color: white; padding: 14px 28px; border-radius: 12px; font-weight: 600; }
.btn-download { background: linear-gradient(135deg, #10b981, #059669); color: white; padding: 12px 20px; border-radius: 10px; }
.btn-download-all { background: linear-gradient(135deg, #3b82f6, #2563eb); color: white; padding: 10px 20px; border-radius: 10px; }
```

### Responsive
```css
@media (max-width: 768px) {
    .filter-grid { grid-template-columns: 1fr; }
    .cert-item { flex-direction: column; gap: 10px; }
    .header h1 { font-size: 18px; }
}
```

---

## 11. DEPENDENCIES

| Library | Version | Fungsi |
|---------|---------|--------|
| jsPDF | 2.5.1 | Generate PDF |
| Supabase JS | v2 | Database client |
| Font Awesome | 6.x | Icons |

### Internal Files
| File | Fungsi |
|------|--------|
| config.js | Supabase URL/Key |
| SupabaseClient.js | DB client singleton |
| ResultsManager.js | Query helper |
| certificate-templates.js | PDF generator engine |
| template-manager.js | Border/frame templates |
| global-sidebar.js | Navigation sidebar |

---

## 12. CONSTANTS

```javascript
const KKM = 86;  // Kriteria Ketuntasan Minimal
const MAX_JUARA = 3;  // Top 3 per kelas/lembaga
const DEFAULT_TARGET_JUZ = 5;  // Fallback jika kurikulum tidak tersedia

// Exam categories
const CATEGORIES = ['PTS 1', 'PTS 2', 'PAS 1', 'PAS 2', 'Akhir', 'Juz Pilihan'];

// Lembaga
const LEMBAGA = ['SDITA', 'SMPITA', 'SMAITA', 'MTA'];

// Kelas akhir (untuk Ujian Akhir Program)
const KELAS_AKHIR = ['6', '9', '12'];  // startsWith check
```
