# 🔧 Troubleshooting - Image Version

## ❌ Error: "Load page error: Event"

### Penyebab:
1. **Koordinat JSON tidak tersedia** - QuranHub mungkin tidak memiliki data koordinat untuk semua halaman
2. **CORS issue** - Browser memblokir request ke CDN
3. **Network error** - Koneksi internet bermasalah

### Solusi:

#### Solusi 1: Gunakan Fallback Mode
Script sudah diupdate dengan fallback otomatis. Jika koordinat tidak tersedia, akan menggunakan layout sederhana dari Quran.com API.

**Cek console log:**
```
✓ Image loaded successfully
⚠ QuranHub coordinates not available
✓ Using fallback layout
```

#### Solusi 2: Test dengan Halaman Lain
Beberapa halaman mungkin tidak memiliki data koordinat. Coba halaman lain:
```
page-image.html?page=2
page-image.html?page=10
page-image.html?page=100
```

#### Solusi 3: Gunakan Data Lokal
Download koordinat dari QuranHub dan simpan lokal:

1. Download dari: https://github.com/QuranHub/quran-pages-images/tree/main/ayat
2. Simpan di folder `public/alquran/data/ayat/`
3. Update `COORD_CDN` di `page-image.js`:
```javascript
const COORD_CDN = './data/ayat';
```

#### Solusi 4: Gunakan Alternatif - Tarteel
Tarteel menyediakan data koordinat yang lebih lengkap:

1. Download dari: https://qul.tarteel.ai
2. Format data berbeda, perlu adjust parser

## ❌ Gambar Tidak Muncul

### Penyebab:
- CDN QuranHub down atau slow
- CORS issue
- Network error

### Solusi:

#### Solusi 1: Download Gambar Lokal
1. Download semua gambar dari: https://github.com/QuranHub/quran-pages-images/tree/main/kfgqpc
2. Simpan di folder `public/alquran/images/`
3. Update `IMAGE_CDN` di `page-image.js`:
```javascript
const IMAGE_CDN = './images';
```

#### Solusi 2: Gunakan CDN Alternatif
Coba CDN lain:
```javascript
// jsDelivr (current)
const IMAGE_CDN = 'https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc';

// GitHub raw (alternative)
const IMAGE_CDN = 'https://raw.githubusercontent.com/QuranHub/quran-pages-images/main/kfgqpc';
```

## ❌ Audio Tidak Play

### Penyebab:
- everyayah.com down
- Format URL salah
- Browser autoplay policy

### Solusi:

#### Solusi 1: Test URL Manual
Buka di browser:
```
https://everyayah.com/data/Alafasy_128kbps/001001.mp3
```

Jika tidak bisa diakses, everyayah.com mungkin down.

#### Solusi 2: Gunakan CDN Alternatif
Update `AUDIO_BASE` di `page-image.js`:
```javascript
// Quran.com CDN (alternative)
const AUDIO_BASE = 'https://verses.quran.com';
// Format: https://verses.quran.com/Alafasy/mp3/001001.mp3
```

#### Solusi 3: Download Audio Lokal
1. Download audio dari everyayah.com
2. Simpan di folder `public/alquran/audio/{qari}/`
3. Update `AUDIO_BASE`:
```javascript
const AUDIO_BASE = './audio';
```

## ❌ Highlight Tidak Tepat

### Penyebab:
- Koordinat dari QuranHub tidak 100% akurat
- Image size berbeda dari expected

### Solusi:

#### Solusi 1: Adjust Offset
Tambahkan offset di `renderAyahOverlay()`:
```javascript
const left = ((x + offsetX) / imgWidth) * 100;
const top = ((y + offsetY) / imgHeight) * 100;
```

#### Solusi 2: Manual Adjustment
Edit koordinat di JSON file untuk halaman tertentu.

#### Solusi 3: Gunakan Data Tarteel
Tarteel memiliki koordinat yang lebih akurat.

## 🔍 Debug Mode

Tambahkan di console untuk debug:
```javascript
// Lihat state
console.log(state);

// Lihat ayah data
console.log(state.ayahsData);

// Lihat image dimensions
const img = document.getElementById('mqPageImage');
console.log(img.naturalWidth, img.naturalHeight);

// Test audio URL
const audioUrl = `https://everyayah.com/data/Alafasy_128kbps/001001.mp3`;
new Audio(audioUrl).play();
```

## 📊 Status Data Sources

### QuranHub (Images + Coordinates)
- **Status**: ✅ Active (as of 2026-05-06)
- **Reliability**: Medium (some pages may be missing)
- **Speed**: Fast (CDN)
- **Alternative**: Download and host locally

### EveryAyah (Audio)
- **Status**: ✅ Active
- **Reliability**: High
- **Speed**: Medium
- **Alternative**: Quran.com CDN, local hosting

### Quran.com API (Fallback)
- **Status**: ✅ Active
- **Reliability**: High
- **Speed**: Fast
- **Rate Limit**: Unknown

## 💡 Recommended Setup

Untuk production, disarankan:

1. **Download semua assets lokal**:
   - Images (604 files, ~50MB)
   - Coordinates (604 JSON files, ~5MB)
   - Audio (optional, ~2GB per qari)

2. **Setup CDN sendiri**:
   - Upload ke hosting/CDN sendiri
   - Lebih reliable dan cepat

3. **Implement caching**:
   - Service Worker untuk offline mode
   - IndexedDB untuk store data

4. **Add error recovery**:
   - Retry logic
   - Fallback ke versi text-based

## 🆘 Masih Bermasalah?

Jika masih error setelah troubleshooting:

1. **Cek console log lengkap** (F12 → Console)
2. **Cek network tab** (F12 → Network)
3. **Screenshot error** dan kirim
4. **Coba versi text-based** (`page.html`) sebagai fallback

---

**Last Updated**: 2026-05-06  
**Version**: 1.0
