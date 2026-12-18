# 🔧 Troubleshooting - Error 500 Bank Soal Theme

## ❌ Error yang Terjadi:
```
GET http://localhost:8080/src/pages/BankSoalPage.tsx?t=... 
net::ERR_ABORTED 500 (Internal Server Error)
```

## ✅ Perbaikan yang Sudah Dilakukan:

1. ✅ Memperbaiki struktur JSX closing tags
2. ✅ Menambahkan closing `</div>` yang hilang
3. ✅ Menghapus function `tabStyle` yang tidak digunakan
4. ✅ Import CSS module dengan benar
5. ✅ Semua syntax sudah valid (no TypeScript errors)

## 🔄 SOLUSI: Restart Dev Server

### Langkah-langkah:

#### 1. **Stop Dev Server yang Sedang Berjalan**
   - Tekan `Ctrl + C` di terminal yang menjalankan dev server
   - Atau tutup terminal tersebut

#### 2. **Restart Dev Server**
   ```bash
   npm run dev
   ```
   atau
   ```bash
   yarn dev
   ```

#### 3. **Clear Browser Cache (Opsional)**
   - Tekan `Ctrl + Shift + R` (hard refresh)
   - Atau buka DevTools → Network → centang "Disable cache"

#### 4. **Buka Halaman Bank Soal**
   - Navigate ke: http://localhost:8080/bank-soal
   - Atau klik menu Bank Soal dari dashboard

---

## 🎯 Yang Harus Terlihat Setelah Restart:

### ✅ Header Baru:
- Tombol kembali (←) di kiri
- Judul "☽ Ujian Tahfidz" di tengah
- **Tombol toggle theme (☀️/🌙) di kanan**

### ✅ Tab Navigation Modern:
- Design rounded dengan background gelap/terang
- Active tab dengan gradient gold
- Hover effect yang smooth

### ✅ Theme Toggle Berfungsi:
- Klik tombol ☀️ atau 🌙
- Halaman berubah dari dark → light atau sebaliknya
- Theme tersimpan otomatis

---

## 🐛 Jika Masih Error:

### A. Clear Node Modules Cache
```bash
# Stop dev server dulu
rm -rf node_modules/.vite
npm run dev
```

### B. Reinstall Dependencies (Jika Perlu)
```bash
# Stop dev server
rm -rf node_modules
npm install
npm run dev
```

### C. Check Console untuk Error Detail
1. Buka Browser DevTools (F12)
2. Tab "Console"
3. Lihat error message lengkap
4. Screenshot dan share jika perlu bantuan

### D. Verify File Integrity
```bash
# Check if CSS module exists
ls src/pages/BankSoal.module.css

# Check if TypeScript compiles
npx tsc --noEmit
```

---

## 📝 File yang Dimodifikasi:

### 1. **BankSoalPage.tsx**
- Baris 14: Import CSS module
- Baris 1467-1483: State `isDarkMode` dan `toggleTheme()`
- Baris 2309: Main div dengan className dynamic
- Baris 2333-2353: Header dengan CSS classes
- Baris 2448-2483: Tab navigation dengan CSS classes
- Baris 3937-3938: Closing tags yang benar

### 2. **BankSoal.module.css** (File Baru)
- CSS Variables untuk theme
- Class `.screen` (Dark Mode)
- Class `.screenLight` (Light Mode)
- Semua component styles

---

## 💡 Tips:

1. **Selalu restart dev server** setelah:
   - Menambah file baru (CSS module)
   - Mengubah import statements
   - Error 500 yang tidak jelas

2. **Hard refresh browser** (Ctrl + Shift + R) setelah:
   - Restart dev server
   - Perubahan CSS
   - Perubahan struktur HTML

3. **Check terminal** untuk error messages:
   - Syntax errors
   - Import errors
   - Module not found

---

## ✅ Checklist Verifikasi:

- [ ] Dev server sudah direstart
- [ ] Browser sudah di-refresh (hard refresh)
- [ ] File `BankSoal.module.css` ada di `src/pages/`
- [ ] Import statement benar: `import styles from './BankSoal.module.css';`
- [ ] Tidak ada error di terminal
- [ ] Tidak ada error di browser console
- [ ] Halaman Bank Soal bisa dibuka
- [ ] Tombol toggle theme muncul di header
- [ ] Theme bisa diubah dengan klik tombol

---

## 📞 Jika Masih Bermasalah:

1. Screenshot error di console
2. Screenshot terminal output
3. Pastikan semua file sudah tersimpan
4. Coba buka halaman lain dulu (misal: Dashboard)
5. Kembali ke Bank Soal

---

**Dibuat:** 10 Mei 2026  
**Status:** Menunggu restart dev server
