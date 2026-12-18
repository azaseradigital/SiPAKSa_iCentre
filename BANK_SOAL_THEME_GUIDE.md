# 🎨 Panduan Theme Bank Soal

## Fitur Baru: Mode Terang & Gelap

Halaman Bank Soal sekarang mendukung **Light Mode** dan **Dark Mode** dengan toggle yang mudah digunakan.

---

## 🌓 Cara Menggunakan

### Toggle Theme
- Klik tombol **☀️** (matahari) atau **🌙** (bulan) di pojok kanan atas header
- Theme akan otomatis tersimpan dan diingat saat Anda kembali ke halaman ini

### Mode yang Tersedia

#### 🌙 **Dark Mode** (Default)
- Background: Gelap (#0B1120 → #131D30)
- Text: Terang (#F0EAD6)
- Accent: Gold (#C9A84C)
- Cocok untuk: Penggunaan malam hari, mengurangi kelelahan mata

#### ☀️ **Light Mode**
- Background: Terang (#F5F6F8 → #E8EAF0)
- Text: Gelap (#1A1A2E)
- Accent: Coklat (#7A5C1E)
- Cocok untuk: Penggunaan siang hari, ruangan terang

---

## 🎨 Komponen yang Sudah Diupdate

### ✅ Header
- Gradient ungu-biru yang konsisten
- Tombol kembali dengan hover effect
- **Tombol toggle theme** dengan animasi rotate
- Responsive untuk mobile

### ✅ Tab Navigation
- Design modern dengan rounded corners
- Active state dengan gradient gold
- Hover effect yang smooth
- Badge counter untuk jumlah data

### ✅ Cards & Content
- Shadow yang menyesuaikan dengan theme
- Border dengan opacity yang tepat
- Hover effect yang konsisten
- Transition yang smooth

---

## 🔧 Technical Details

### File yang Dimodifikasi

1. **`BankSoal.module.css`** (Baru)
   - CSS Variables untuk theme switching
   - Class `.screen` untuk Dark Mode
   - Class `.screenLight` untuk Light Mode
   - Semua komponen styling (header, tabs, cards, buttons, tables, dll)

2. **`BankSoalPage.tsx`**
   - Import CSS module
   - State `isDarkMode` dengan localStorage persistence
   - Function `toggleTheme()` untuk switch mode
   - Update struktur HTML dengan CSS classes

### CSS Variables

```css
/* Dark Mode */
--bg-primary: #0B1120
--bg-secondary: #131D30
--text-primary: #F0EAD6
--accent-primary: #C9A84C

/* Light Mode */
--bg-primary: #F5F6F8
--bg-secondary: #FFFFFF
--text-primary: #1A1A2E
--accent-primary: #7A5C1E
```

### LocalStorage Key
```javascript
localStorage.getItem('bankSoalTheme') // 'dark' | 'light'
```

---

## 📱 Responsive Design

Theme bekerja sempurna di semua ukuran layar:
- **Desktop**: Full layout dengan semua fitur
- **Tablet** (≤768px): Adjusted spacing dan font size
- **Mobile** (≤480px): Single column layout, optimized touch targets

---

## 🚀 Fitur Mendatang

- [ ] Auto theme berdasarkan waktu (siang/malam)
- [ ] Sinkronisasi theme dengan halaman lain (PiketWeekend, dll)
- [ ] Custom color picker untuk personalisasi
- [ ] High contrast mode untuk aksesibilitas

---

## 💡 Tips Penggunaan

1. **Gunakan Dark Mode** saat bekerja di malam hari atau ruangan gelap
2. **Gunakan Light Mode** saat bekerja di siang hari atau ruangan terang
3. Theme akan **otomatis tersimpan** dan tidak perlu diatur ulang
4. Semua data dan fungsi tetap sama, hanya tampilan yang berubah

---

## 🐛 Troubleshooting

### Theme tidak tersimpan?
- Pastikan browser mengizinkan localStorage
- Clear cache browser dan coba lagi

### Warna tidak berubah?
- Refresh halaman (F5)
- Pastikan menggunakan browser modern (Chrome, Firefox, Edge, Safari)

### Tombol toggle tidak muncul?
- Pastikan file `BankSoal.module.css` sudah ada
- Check console browser untuk error

---

**Dibuat:** 10 Mei 2026  
**Versi:** 1.0.0  
**Status:** ✅ Production Ready
