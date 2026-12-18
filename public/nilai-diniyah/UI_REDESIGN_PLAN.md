# UI Redesign Plan - Laporan Musyrif (User-Friendly untuk Orang Awam)

## Masalah Saat Ini:
1. Dropdown musyrif hanya menampilkan 4 staf (data tidak lengkap)
2. Form terlalu panjang dan membingungkan untuk orang awam
3. Tidak ada panduan visual yang jelas
4. Terlalu banyak field input manual

## Solusi Redesign:

### 1. **Debug Data Staff** 
Tambah console log untuk track kenapa hanya 4 staff yang muncul:
- Check `asramaList.length` 
- Check `authorizedStaffList.length`
- Log filter results

### 2. **Wizard-Style Form** (Step-by-Step)
Pecah form menjadi 3 step sederhana:

**Step 1: Identitas Laporan** (30 detik)
- Pilih periode (auto-fill bulan ini)
- Pilih nama musyrif (dropdown dengan search)
- Asrama otomatis ter-fill

**Step 2: Data Kehadiran & Pelanggaran** (2-3 menit)
- Checklist kehadiran musyrif (toggle on/off)
- Tambah pelanggaran santri (autocomplete)
- Santri perhatian khusus (opsional)

**Step 3: Evaluasi & Submit** (1 menit)
- Masalah asrama (textarea dengan template)
- Evaluasi musyrif (rating + catatan)
- Preview & submit

### 3. **Visual Improvements**
- **Card-based layout** - Setiap section dalam card terpisah
- **Icon guidance** - Icon untuk setiap section (👥 kehadiran, ️ pelanggaran, dll)
- **Progress indicator** - Step 1/3, 2/3, 3/3
- **Smart defaults** - Auto-fill "Alhamdulillah" untuk kehadiran lengkap
- **Template buttons** - Quick insert teks umum

### 4. **Better UX Features**
- **Searchable dropdown** - Ketik nama musyrif/santri
- **Auto-save draft** - Simpan otomatis setiap 30 detik
- **Undo button** - Batalkan perubahan terakhir
- **Help tooltips** - Hover untuk penjelasan field
- **Mobile-first** - Touch-friendly buttons

### 5. **Simplified Language**
Ganti istilah teknis dengan bahasa sehari-hari:
- "Musyrif / Koordinator" → "Nama Anda (Musyrif)"
- "Asrama Gedung Binaan" → "Asrama Tempat Tugas"
- "Pelanggaran Santri" → "Santri yang Melanggar Tata Tertib"
- "Evaluasi Musyrif" → "Catatan & Saran Perbaikan"

## Implementation Priority:
1. ✅ Fix data staff (debug + expand filter)
2. 🔜 Add searchable dropdown
3. 🔜 Card-based layout with icons
4. 🔜 Progress stepper
5. 🔜 Auto-save draft
6. 🔜 Template quick-insert buttons

## Expected Result:
Orang awam bisa isi laporan dalam **3-5 menit** tanpa bingung, dengan panduan visual yang jelas dan minimal typing.
