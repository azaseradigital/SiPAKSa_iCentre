# Debug Guide - X Buttons Not Working

## Masalah
Dua tombol X tidak berfungsi:
1. Tombol X di topbar (kanan atas) - seharusnya menutup/kembali
2. Tombol X di panel Qari - seharusnya menutup panel

## Solusi yang Diterapkan

### 1. Export Fungsi ke Window
Semua fungsi yang dipanggil dari HTML onclick handler sekarang di-export ke `window`:
- `window.closePage`
- `window.closeQariPanel`
- `window.closeTransPanel`
- `window.closeAllPanels`
- Dan fungsi-fungsi lainnya

### 2. Console Logging
Ditambahkan console.log untuk debugging:
- Saat script dimuat
- Saat fungsi dipanggil
- Saat fungsi selesai dieksekusi

### 3. Fix Logic closeQariPanel
Diperbaiki logic untuk tidak menutup overlay jika panel translation masih terbuka.

## Cara Test

### Test 0: Simple Test (MULAI DARI SINI)
1. Buka browser
2. Navigate ke: `public/alquran/test-simple.html`
3. Klik semua tombol X dan button test
4. Periksa console log di halaman
5. **Jika test ini berhasil**, lanjut ke Test 1
6. **Jika test ini gagal**, ada masalah dengan browser atau JavaScript dinonaktifkan

### Test 1: Buka Test Page
1. Buka browser
2. Navigate ke: `public/alquran/test-buttons.html`
3. Lihat console log di halaman
4. Klik tombol-tombol test
5. Periksa apakah fungsi tersedia dan bisa dipanggil
6. **Jika test ini berhasil**, lanjut ke Test 2
7. **Jika test ini gagal**, ada masalah dengan loading script dependencies

### Test 2: Buka Page Asli
1. Buka browser
2. Navigate ke: `public/alquran/page.html?page=1`
3. Buka Developer Console (F12)
4. Periksa console log:
   - Harus ada: "page-mushaf.js loaded"
   - Harus ada: "All functions exported to window"
   - Harus ada: "closePage available: function"
   - Harus ada: "closeQariPanel available: function"

### Test 3: Test Tombol X di Topbar
1. Di page.html, klik tombol X di kanan atas
2. Periksa console - harus ada: "closePage called"
3. Browser harus kembali ke halaman sebelumnya

### Test 4: Test Tombol X di Panel Qari
1. Di page.html, klik tombol "Putar" untuk membuka player
2. Klik icon user (qari) untuk membuka panel qari
3. Klik tombol X di header panel qari
4. Periksa console - harus ada: "closeQariPanel called"
5. Panel qari harus tertutup

## Kemungkinan Masalah

### Jika fungsi tidak tersedia:
- Periksa apakah ada error JavaScript di console
- Periksa apakah file `settings.js` dan `audio-player.js` dimuat dengan benar
- Periksa urutan script di HTML (settings.js → audio-player.js → page-mushaf.js)

### Jika fungsi tersedia tapi tidak dipanggil:
- Periksa apakah ada elemen lain yang menutupi tombol (z-index)
- Periksa apakah CSS pointer-events diset ke none
- Periksa apakah ada event listener lain yang mencegah propagasi

### Jika fungsi dipanggil tapi tidak bekerja:
- Periksa console untuk error
- Periksa apakah elemen DOM yang diakses ada (mqQariPanel, mqOverlay, dll)
- Periksa apakah class 'open' ditambahkan/dihapus dengan benar

## File yang Dimodifikasi
- `public/alquran/page-mushaf.js` - Export fungsi ke window + console logging
- `public/alquran/test-buttons.html` - File test baru
- `public/alquran/DEBUG_GUIDE.md` - Dokumentasi ini

## Next Steps
1. Buka test-buttons.html untuk verifikasi fungsi tersedia
2. Buka page.html dan test kedua tombol X
3. Periksa console untuk error atau warning
4. Jika masih tidak bekerja, screenshot console log dan kirim ke developer
