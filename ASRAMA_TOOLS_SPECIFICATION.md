# 🛠️ Spesifikasi Tool Asrama

## 📋 **3 Tool yang Akan Dibuat:**

### **1. Bulk Add Members Tool**
**Tujuan:** Tambah banyak santri sekaligus ke asrama tertentu

**Fitur:**
- Upload Excel dengan kolom: Nama, NIS, Kelas, Lembaga
- Pilih asrama tujuan dari dropdown
- Preview daftar santri sebelum disimpan
- Validasi: cek apakah santri sudah ada di database
- Jika sudah ada: update asrama
- Jika belum ada: buat santri baru + assign ke asrama
- Progress bar saat proses
- Summary hasil: berapa yang ditambah, berapa yang diupdate

**Format Excel:**
```
Nama | NIS | Kelas | Lembaga
-----|-----|-------|--------
Ahmad Subhi | 001 | 10A | SMAITA
Budi Santoso | 002 | 10B | SMAITA
```

---

### **2. Name Matching Tool**
**Tujuan:** Scan Excel vs Database, tampilkan nama yang tidak cocok

**Fitur:**
- Upload Excel dengan kolom: Nama
- Sistem scan database untuk matching
- Tampilkan 3 kategori:
  - ✅ **Perfect Match** - Nama cocok 100%
  - ⚠️ **Possible Match** - Nama mirip (fuzzy match)
  - ❌ **No Match** - Tidak ditemukan
- Untuk Possible Match: tampilkan suggestions dari database
- Bulk edit: pilih nama yang benar dari suggestions
- Export hasil ke Excel
- Apply changes: update nama di database

**Output:**
```
Excel Name | Status | Database Match | Action
-----------|--------|----------------|-------
Muhammad Ahmad | ⚠️ Possible | M. Ahmad | [Select] [Edit]
Budi Santoso | ✅ Perfect | Budi Santoso | -
Citra Dewi | ❌ No Match | - | [Add New]
```

---

### **3. Asrama Transfer Tool**
**Tujuan:** Pindahkan banyak santri sekaligus antar asrama

**Fitur:**
- Pilih asrama asal (dropdown)
- Tampilkan semua anggota asrama asal
- Checkbox untuk pilih santri yang akan dipindah
- Select all / Deselect all
- Pilih asrama tujuan (dropdown)
- Preview perubahan
- Konfirmasi sebelum eksekusi
- Progress bar saat proses
- Summary hasil: berapa santri yang dipindah
- Undo feature (simpan backup sebelum transfer)

**UI Flow:**
```
1. Pilih Asrama Asal: [Dropdown: Asrama Abu Bakar ▼]
2. Daftar Anggota: [☑ Ahmad] [☑ Budi] [☐ Citra]
3. Pilih Asrama Tujuan: [Dropdown: Asrama Zaid ▼]
4. [Preview Transfer] → [Konfirmasi & Pindahkan]
```

---

## 🎨 **Design Pattern:**

### **Layout:**
- Gunakan Tabs untuk 3 tool
- Tab 1: Bulk Add Members
- Tab 2: Name Matching
- Tab 3: Asrama Transfer

### **Styling:**
- Konsisten dengan AsramaManagementPage
- Gradient header: emerald-600 to teal-800
- Rounded cards: rounded-[2rem]
- Modern shadows dan hover effects

### **Components:**
- Reuse existing UI components (Card, Button, Badge, Dialog, etc.)
- File upload dengan drag & drop
- Progress bar untuk proses async
- Toast notifications untuk feedback

---

## 📁 **File Structure:**

```
src/pages/AsramaToolsPage.tsx (Main page dengan 3 tabs)
src/components/asrama-tools/
  ├── BulkAddMembers.tsx (Tool 1)
  ├── NameMatching.tsx (Tool 2)
  └── AsramaTransfer.tsx (Tool 3)
```

---

## 🔧 **Technical Details:**

### **Dependencies:**
- xlsx (untuk read Excel)
- firebase/database (untuk CRUD operations)
- react-hook-form (untuk form handling)
- zod (untuk validation)

### **Helper Functions:**
```typescript
// Fuzzy name matching
function fuzzyMatch(name1: string, name2: string): number {
  // Return similarity score 0-100
}

// Normalize name
function normalizeName(name: string): string {
  // Remove titles, special chars, lowercase
}

// Batch update students
async function batchUpdateStudents(updates: any[]): Promise<void> {
  // Firebase batch update
}
```

---

## 🚀 **Implementation Plan:**

### **Phase 1: Setup**
1. Create AsramaToolsPage.tsx with Tabs
2. Create component folder structure
3. Add route to App.tsx
4. Add menu item to menuConfig.ts

### **Phase 2: Tool 1 - Bulk Add Members**
1. Create BulkAddMembers.tsx
2. Implement Excel upload
3. Implement preview table
4. Implement add/update logic
5. Add progress bar & summary

### **Phase 3: Tool 2 - Name Matching**
1. Create NameMatching.tsx
2. Implement fuzzy matching algorithm
3. Implement suggestions UI
4. Implement bulk edit
5. Add export feature

### **Phase 4: Tool 3 - Asrama Transfer**
1. Create AsramaTransfer.tsx
2. Implement member selection
3. Implement transfer logic
4. Add undo feature
5. Add confirmation dialog

### **Phase 5: Testing & Polish**
1. Test all features
2. Add error handling
3. Add loading states
4. Polish UI/UX
5. Write documentation

---

## 📝 **User Guide:**

Akan dibuat file terpisah: `PANDUAN_ASRAMA_TOOLS.md`

---

**Status:** 📋 Spesifikasi Lengkap  
**Next Step:** Implementasi Phase 1  
**Estimasi:** 3-4 hours untuk semua tool

