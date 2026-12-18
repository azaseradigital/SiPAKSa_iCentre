# 🎨 Preview UI - Pemilihan Kategori Soal

## Lokasi
**Halaman:** Bank Soal → Tab Generator → Step 3 (Pilih Juz & Paket)  
**Posisi:** Setelah dropdown Juz & tombol Paket, sebelum tombol "Generate Paket Soal"

---

## 📐 Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│  📋 KATEGORI SOAL                                           │
│  (Minimal 1 dari kategori 1-3 wajib dipilih)               │
│                                                             │
│  ┌──────────────────┐  ┌──────────────────┐               │
│  │ ☑ 🔗             │  │ ☑ ✂️             │               │
│  │ 1. Sambung Ayat  │  │ 2. Potongan      │               │
│  │ WAJIB            │  │    Tengah        │               │
│  └──────────────────┘  │ WAJIB            │               │
│                        └──────────────────┘               │
│  ┌──────────────────┐  ┌──────────────────┐               │
│  │ ☐ ⏪             │  │ ☐ 📄             │               │
│  │ 3. Mundur/       │  │ 4. Identifikasi  │               │
│  │    Reverse       │  │    Halaman       │               │
│  │ OPTIONAL         │  │ OPTIONAL         │               │
│  └──────────────────┘  └──────────────────┘               │
└─────────────────────────────────────────────────────────────┘

              ┌──────────────────────────┐
              │ ⚡ Generate Paket Soal   │
              └──────────────────────────┘
```

---

## 🎨 Visual Design

### Header Section
```
📋 KATEGORI SOAL (Minimal 1 dari kategori 1-3 wajib dipilih)
└─ Font: 11px, color: muted, weight: 600
└─ Warning text: 10px, color: warning (orange)
```

### Checkbox Cards - WAJIB (Kategori 1-3)

**State: CHECKED (Selected)**
```
┌────────────────────────────────────┐
│ ☑  🔗  1. Sambung Ayat            │ ← Gold border
│         WAJIB                      │ ← Gold background (15% opacity)
└────────────────────────────────────┘
   ↑   ↑   ↑
   │   │   └─ Text: 13px, weight: 600, color: gold
   │   └───── Icon: 18px
   └───────── Checkbox: 16×16px
```

**State: UNCHECKED**
```
┌────────────────────────────────────┐
│ ☐  🔗  1. Sambung Ayat            │ ← No border
│         WAJIB                      │ ← Dark background
└────────────────────────────────────┘
   ↑   ↑   ↑
   │   │   └─ Text: 13px, weight: 600, color: white
   │   └───── Icon: 18px
   └───────── Checkbox: 16×16px
```

### Checkbox Cards - OPTIONAL (Kategori 4-5)

**State: CHECKED (Selected)**
```
┌────────────────────────────────────┐
│ ☑  ⏪  3. Mundur/Reverse          │ ← Primary (blue) border
│         OPTIONAL                   │ ← Primary background (15% opacity)
└────────────────────────────────────┘
   ↑   ↑   ↑
   │   │   └─ Text: 13px, weight: 600, color: primary
   │   └───── Icon: 18px
   └───────── Checkbox: 16×16px
```

**State: UNCHECKED**
```
┌────────────────────────────────────┐
│ ☐  ⏪  3. Mundur/Reverse          │ ← No border
│         OPTIONAL                   │ ← Dark background
└────────────────────────────────────┘
   ↑   ↑   ↑
   │   │   └─ Text: 13px, weight: 600, color: white
   │   └───── Icon: 18px
   └───────── Checkbox: 16×16px
```

---

## 🎯 Interactive Behavior

### 1. **Hover Effect**
```css
transition: all 0.2s ease
cursor: pointer
/* Smooth color transition on hover */
```

### 2. **Click to Toggle**
- Click anywhere on the card → toggle checkbox
- Checkbox state changes immediately
- Background & border color animate smoothly

### 3. **Validation on Generate**
```javascript
if (no category 1-3 selected) {
  alert('⚠️ Minimal 1 kategori soal dari kategori 1-3 harus dipilih!')
  // Prevent generate
}
```

---

## 📱 Responsive Grid

```css
display: grid
grid-template-columns: repeat(auto-fit, minmax(200px, 1fr))
gap: 10px
```

**Behavior:**
- Desktop (>800px): 4 columns (all cards in one row)
- Tablet (400-800px): 2 columns (2×2 grid)
- Mobile (<400px): 1 column (stacked vertically)

---

## 🎨 Color Palette

### Kategori WAJIB (1-3)
- **Selected Border**: `#C9A84C` (gold)
- **Selected Background**: `rgba(201, 168, 76, 0.15)` (gold 15%)
- **Selected Text**: `#C9A84C` (gold)
- **Label**: `#F59E0B` (warning/orange)

### Kategori OPTIONAL (4-5)
- **Selected Border**: `#667eea` (primary/blue)
- **Selected Background**: `rgba(102, 126, 234, 0.15)` (primary 15%)
- **Selected Text**: `#667eea` (primary)
- **Label**: `#6B82A8` (muted)

### Unselected (All)
- **Border**: `transparent`
- **Background**: `#1D2B42` (cardB)
- **Text**: `#F0EAD6` (text)

---

## 🔢 Default State (Initial Load)

```javascript
{
  'Sambung Ayat': true,        // ✅ CHECKED
  'Potongan Tengah': true,     // ✅ CHECKED
  'Mundur/Reverse': false,     // ❌ UNCHECKED
  'Identifikasi Halaman': false // ❌ UNCHECKED
}
```

**Result:** Generate 3 soal (2 Sambung + 1 Potongan)  
**Scoring:** [30, 30, 38] = 98 total

---

## ✨ User Experience Flow

### Scenario 1: Default (Recommended)
```
1. User opens Step 3
2. Sees 2 categories pre-selected (Sambung + Potongan)
3. Clicks "Generate Paket Soal"
4. ✅ Validation passes → Generate 3 soal
```

### Scenario 2: Custom Selection
```
1. User unchecks "Sambung Ayat"
2. Checks "Mundur/Reverse"
3. Checks "Identifikasi Halaman"
4. Clicks "Generate Paket Soal"
5. ✅ Validation passes → Generate 3 soal (Potongan + Mundur + Halaman)
```

### Scenario 3: Invalid Selection
```
1. User unchecks "Sambung Ayat"
2. User unchecks "Potongan Tengah"
3. Only "Mundur" and "Halaman" checked
4. Clicks "Generate Paket Soal"
5. ❌ Alert: "Minimal 1 kategori soal dari kategori 1-3 harus dipilih!"
6. Generate blocked
```

---

## 🎯 Accessibility Features

### Keyboard Navigation
- Tab through checkboxes
- Space to toggle
- Enter to submit (on Generate button)

### Screen Reader Support
- Label wraps entire card (clickable area)
- Checkbox has proper checked/unchecked state
- Icon provides visual context

### Visual Indicators
- Clear distinction between WAJIB vs OPTIONAL
- Color-coded borders (gold vs blue)
- Icon + text for redundancy (not color-only)

---

## 📊 Technical Specs

### Component Type
- Controlled component (React state)
- Inline styles (no external CSS)
- Responsive grid layout

### Performance
- No re-renders on hover (CSS only)
- State updates only on checkbox change
- Validation runs only on Generate click

### Browser Support
- Modern browsers (Chrome, Firefox, Safari, Edge)
- CSS Grid support required
- Flexbox for card internals

---

## 🎉 Final Result

**Before Generate:**
```
User sees:
- Clear category selection UI
- Visual feedback on selection
- Validation hint text
- Responsive layout
```

**After Generate:**
```
System generates:
- Only selected question types
- Dynamic scoring (98 total)
- Proper maxScore per question
- Backward compatible with old data
```

---

## 📝 Notes for Developers

1. **State Management**: Uses `selectedQuestionTypes` object with boolean values
2. **Validation**: Runs inline in onClick handler before calling `handleGenerate()`
3. **Styling**: All inline styles for consistency with existing codebase
4. **Icons**: Unicode emojis (no external icon library needed)
5. **Grid**: Auto-responsive with `auto-fit` and `minmax()`

---

## 🚀 Ready to Use!

The UI is fully implemented and ready for production. Users can now:
- ✅ Select which question types to include
- ✅ See clear visual feedback
- ✅ Get validation before generating
- ✅ Generate exams with dynamic scoring
