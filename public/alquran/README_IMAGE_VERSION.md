# 📖 Mushaf Al-Quran - Image-based Version

## ⚠️ CRITICAL: JP2 Format Issue

**Your local images are in JP2 (JPEG 2000) format which is NOT supported by web browsers!**

**Action Required**: Convert JP2 to PNG/JPG first. See `CONVERT_JP2_TO_PNG.md` for detailed instructions.

Quick fix:
```bash
mkdir Mushaf_AlMadina_png
magick mogrify -format png -path ./Mushaf_AlMadina_png Mushaf_AlMadina_jp2/*.jp2
```

## 🎯 Konsep

Implementasi ini menggunakan **gambar halaman mushaf asli** dengan **overlay highlight** per ayat, persis seperti screenshot yang Anda berikan.

### Arsitektur 3 Layer:

```
┌─────────────────────────────────────────────────┐
│ Layer 1: Gambar Halaman Mushaf (PNG)            │
│          ↓ dari QuranHub CDN                     │
├─────────────────────────────────────────────────┤
│ Layer 2: Koordinat Posisi Ayat (JSON)           │
│          ↓ dari QuranHub ayat JSON               │
├─────────────────────────────────────────────────┤
│ Layer 3: Audio Per Ayat (MP3)                   │
│          ↓ dari everyayah.com                    │
└─────────────────────────────────────────────────┘
```

## 📁 File Baru

1. **page-image.html** - HTML untuk versi image-based
2. **mushaf-image.css** - CSS dengan overlay styling
3. **page-image.js** - JavaScript dengan image + coordinate logic

## 🌐 Data Sources

### 1. Gambar Halaman Mushaf

**Local (Requires Conversion)**:
```
./Mushaf_AlMadina_jp2/Mushaf_AlMadina_XXXX.jp2  ← NOT browser-compatible!
./Mushaf_AlMadina_png/Mushaf_AlMadina_XXXX.png  ← Convert to this
```

**Online CDN (Fallback)**:
```
https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/{page}.png
```
- Style: KFGQPC (King Fahd Glorious Quran Printing Complex)
- Format: PNG, high quality
- Pages: 1-604

### 2. Koordinat Posisi Ayat
```
https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/{page}.json
```

Format JSON:
```json
{
  "page": 1,
  "ayahs": [
    {
      "surah": 1,
      "ayah": 1,
      "x": 120,
      "y": 85,
      "w": 380,
      "h": 42
    },
    ...
  ]
}
```

### 3. Audio Per Ayat
```
https://everyayah.com/data/{qari}/{surah3digit}{ayah3digit}.mp3
```

Contoh:
- Al-Fatihah ayat 1: `https://everyayah.com/data/Alafasy_128kbps/001001.mp3`
- Al-Baqarah ayat 255: `https://everyayah.com/data/Alafasy_128kbps/002255.mp3`

Qari tersedia:
- `Alafasy_128kbps` - Misyari Rasyid Al-Afasi
- `Abdul_Basit_Murattal_128kbps` - Abdul Basit
- `Abdurrahmaan_As-Sudais_192kbps` - Al-Sudais
- `Abu_Bakr_Ash-Shaatree_128kbps` - Al-Shatri
- `Husary_128kbps` - Al-Husary
- `Minshawy_Murattal_128kbps` - Al-Minshawi

## 🎨 Cara Kerja

### 1. Load Halaman
```javascript
// Load gambar
img.src = `${IMAGE_CDN}/${pageNum}.png`;

// Load koordinat
const coordData = await fetch(`${COORD_CDN}/${pageNum}.json`);
```

### 2. Render Overlay
```javascript
// Buat div overlay per ayat
ayahsData.forEach(ayah => {
  const box = document.createElement('div');
  box.className = 'mq-ayah-box';
  
  // Convert koordinat ke percentage (responsive)
  box.style.left = (ayah.x / imgWidth) * 100 + '%';
  box.style.top = (ayah.y / imgHeight) * 100 + '%';
  box.style.width = (ayah.w / imgWidth) * 100 + '%';
  box.style.height = (ayah.h / imgHeight) * 100 + '%';
  
  // Click handler
  box.onclick = () => playAyah(ayah);
});
```

### 3. Highlight + Play
```javascript
// Klik ayat → highlight + play audio
function onAyahClick(ayah) {
  // Highlight
  box.classList.add('active', 'playing');
  
  // Play audio
  const audioUrl = `${AUDIO_BASE}/${qari}/${surah3}${ayah3}.mp3`;
  audio.play();
}
```

## 🎯 Fitur

### ✅ Sudah Diimplementasi:
- [x] Load gambar halaman mushaf dari CDN
- [x] Load koordinat ayat dari JSON
- [x] Render overlay per ayat (responsive)
- [x] Highlight ayat saat diklik
- [x] Play audio per ayat
- [x] Auto play ayat berikutnya
- [x] Player bar dengan kontrol
- [x] Ganti qari
- [x] Navigasi halaman (slider + swipe)
- [x] Bookmark ayat
- [x] Terjemahan ayat
- [x] Link ke tafsir (quran.com)
- [x] Responsive design

### 🎨 Styling:
- Overlay transparan dengan hover effect
- Highlight kuning saat diklik
- Highlight hijau + pulse animation saat playing
- Smooth transitions
- Mobile-friendly

## 🚀 Cara Pakai

### 1. Buka di Browser
```
public/alquran/page-image.html?page=1
```

### 2. Interaksi
- **Klik ayat** → Highlight + play audio
- **Swipe kiri/kanan** → Navigasi halaman
- **Slider** → Loncat ke halaman tertentu
- **Dropdown surah** → Loncat ke surah tertentu
- **Tombol Putar** → Toggle play/pause
- **Icon user** → Ganti qari
- **Tombol Terjemah** → Lihat terjemahan
- **Tombol Bookmark** → Simpan ayat

## 📊 Perbandingan dengan Versi Lama

| Fitur | Versi Lama (page.html) | Versi Baru (page-image.html) |
|-------|------------------------|------------------------------|
| Render | Text-based (API) | Image-based (PNG + overlay) |
| Authentic | ❌ Tidak persis mushaf | ✅ Persis mushaf asli |
| Highlight | Per span text | Per area koordinat |
| Performance | Render berat | Load image cepat |
| Offline | ❌ Perlu API | ✅ Bisa cache image |
| Styling | CSS font | Gambar asli |

## 🔧 Konfigurasi

### Ganti Qari Default
```javascript
// Di page-image.js, line ~20
const QARIS = [
    { id: 'Alafasy_128kbps', name: 'Misyari Rasyid Al-Afasi' }, // Default
    ...
];
```

### Ganti Style Mushaf
```javascript
// Di page-image.js, line ~15
const IMAGE_CDN = 'https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc';
// Ganti 'kfgqpc' dengan style lain jika tersedia
```

### Customize Highlight Color
```css
/* Di mushaf-image.css */
.mq-ayah-box.active {
    background: rgba(255, 215, 0, 0.35); /* Kuning */
}

.mq-ayah-box.playing {
    background: rgba(26, 107, 60, 0.25); /* Hijau */
}
```

## 🐛 Troubleshooting

### Gambar tidak muncul
- Periksa console untuk error CORS
- Pastikan koneksi internet aktif
- Coba hard refresh (Ctrl+Shift+R)

### Koordinat tidak akurat
- QuranHub data mungkin tidak 100% akurat untuk semua halaman
- Bisa di-adjust manual jika perlu

### Audio tidak play
- Periksa console untuk error
- Pastikan everyayah.com accessible
- Coba qari lain

### Highlight tidak tepat
- Koordinat dari JSON mungkin perlu adjustment
- Bisa tambahkan offset manual di code

## 📝 TODO / Improvement

- [ ] Cache gambar untuk offline mode
- [ ] Preload halaman berikutnya
- [ ] Zoom in/out gambar
- [ ] Word-by-word highlighting (perlu data tambahan)
- [ ] Tajweed color coding (perlu gambar tajweed)
- [ ] Download halaman untuk offline
- [ ] PWA support

## 🔗 Resources

- **QuranHub GitHub**: https://github.com/QuranHub/quran-pages-images
- **EveryAyah Audio**: https://everyayah.com
- **Quran.com API**: https://api.quran.com/api/v4
- **Tarteel (alternative)**: https://qul.tarteel.ai

## 💡 Tips

1. **Performance**: Gambar di-cache oleh browser, jadi load kedua kali lebih cepat
2. **Responsive**: Koordinat menggunakan percentage, jadi responsive di semua ukuran layar
3. **Offline**: Bisa tambahkan service worker untuk cache gambar
4. **Customization**: Ganti warna highlight di CSS sesuai selera

## 🎉 Keunggulan

✅ **Authentic** - Persis seperti mushaf cetak asli  
✅ **Simple** - Tidak perlu render text kompleks  
✅ **Fast** - Load image lebih cepat dari render text  
✅ **Responsive** - Koordinat percentage, auto-adjust  
✅ **Offline-ready** - Bisa cache gambar  
✅ **No API limit** - Gambar dari CDN gratis  

---

**Status**: ✅ Ready to use  
**Version**: 1.0  
**Date**: 2026-05-06  
**Recommended**: Gunakan versi ini untuk pengalaman mushaf yang authentic!
