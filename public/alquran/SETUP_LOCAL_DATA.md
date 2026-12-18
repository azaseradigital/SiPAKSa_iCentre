# 📦 Setup Local Data - Offline Mode

Jika CDN bermasalah atau ingin mode offline, download data lokal.

## 📁 Struktur Folder

```
public/alquran/
├── data/
│   ├── images/          # 604 gambar halaman (PNG)
│   │   ├── 1.png
│   │   ├── 2.png
│   │   └── ...
│   ├── ayat/            # 604 file koordinat (JSON)
│   │   ├── 1.json
│   │   ├── 2.json
│   │   └── ...
│   └── audio/           # Audio per qari (optional)
│       ├── Alafasy_128kbps/
│       │   ├── 001001.mp3
│       │   ├── 001002.mp3
│       │   └── ...
│       └── Abdul_Basit_Murattal_128kbps/
│           └── ...
```

## 🔽 Download Data

### 1. Download Images (Required)

**Option A: Git Clone**
```bash
git clone https://github.com/QuranHub/quran-pages-images.git
cd quran-pages-images
cp -r kfgqpc/* ../public/alquran/data/images/
```

**Option B: Manual Download**
1. Buka: https://github.com/QuranHub/quran-pages-images/tree/main/kfgqpc
2. Download semua file PNG (1.png - 604.png)
3. Simpan di `public/alquran/data/images/`

**Option C: Script Download**
```bash
# Linux/Mac
mkdir -p public/alquran/data/images
cd public/alquran/data/images
for i in {1..604}; do
  wget "https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/${i}.png"
done

# Windows PowerShell
New-Item -ItemType Directory -Force -Path "public\alquran\data\images"
cd public\alquran\data\images
1..604 | ForEach-Object {
  Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/$_.png" -OutFile "$_.png"
}
```

### 2. Download Coordinates (Required)

**Option A: Git Clone**
```bash
cd quran-pages-images
cp -r ayat/* ../public/alquran/data/ayat/
```

**Option B: Manual Download**
1. Buka: https://github.com/QuranHub/quran-pages-images/tree/main/ayat
2. Download semua file JSON (1.json - 604.json)
3. Simpan di `public/alquran/data/ayat/`

**Option C: Script Download**
```bash
# Linux/Mac
mkdir -p public/alquran/data/ayat
cd public/alquran/data/ayat
for i in {1..604}; do
  wget "https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/${i}.json"
done

# Windows PowerShell
New-Item -ItemType Directory -Force -Path "public\alquran\data\ayat"
cd public\alquran\data\ayat
1..604 | ForEach-Object {
  Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/$_.json" -OutFile "$_.json"
}
```

### 3. Download Audio (Optional, Large!)

**Warning**: Audio files sangat besar (~2GB per qari)

**Option A: Download Specific Qari**
```bash
# Linux/Mac - Alafasy only
mkdir -p public/alquran/data/audio/Alafasy_128kbps
cd public/alquran/data/audio/Alafasy_128kbps

# Download all ayahs (6236 files)
for surah in {1..114}; do
  # Get ayah count for each surah (simplified, adjust as needed)
  for ayah in {1..286}; do
    s=$(printf "%03d" $surah)
    a=$(printf "%03d" $ayah)
    wget "https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3" 2>/dev/null || break
  done
done
```

**Option B: Download on Demand**
Biarkan audio di-download otomatis saat diputar (browser akan cache).

## ⚙️ Update Configuration

Edit `page-image.js`:

```javascript
// Ganti CDN URLs dengan local paths
const IMAGE_CDN = './data/images';
const COORD_CDN = './data/ayat';
const AUDIO_BASE = './data/audio';  // Optional, jika sudah download audio
```

## 🚀 Test Local Setup

1. Pastikan struktur folder benar
2. Buka `page-image.html?page=1`
3. Periksa console untuk error
4. Test klik ayat untuk play audio

## 📊 Storage Requirements

| Data | Size | Required |
|------|------|----------|
| Images (604 PNG) | ~50 MB | ✅ Yes |
| Coordinates (604 JSON) | ~5 MB | ✅ Yes |
| Audio - 1 Qari | ~2 GB | ❌ Optional |
| Audio - All 6 Qaris | ~12 GB | ❌ Optional |

**Total Required**: ~55 MB  
**Total with Audio**: ~2-12 GB

## 🔄 Update Data

Untuk update data terbaru:

```bash
cd quran-pages-images
git pull origin main
cp -r kfgqpc/* ../public/alquran/data/images/
cp -r ayat/* ../public/alquran/data/ayat/
```

## 🌐 Hybrid Mode (Recommended)

Gunakan local untuk images + coordinates, CDN untuk audio:

```javascript
const IMAGE_CDN = './data/images';
const COORD_CDN = './data/ayat';
const AUDIO_BASE = 'https://everyayah.com/data';  // Keep CDN
```

**Keuntungan**:
- ✅ Fast loading (images local)
- ✅ Reliable (no CDN dependency for images)
- ✅ Small storage (~55MB)
- ✅ Audio on-demand (no need to download all)

## 🔧 Service Worker (Advanced)

Untuk true offline mode, tambahkan service worker:

```javascript
// sw.js
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open('mushaf-v1').then((cache) => {
      return cache.addAll([
        './page-image.html',
        './mushaf-image.css',
        './page-image.js',
        // Add all images and coordinates
        ...Array.from({length: 604}, (_, i) => `./data/images/${i+1}.png`),
        ...Array.from({length: 604}, (_, i) => `./data/ayat/${i+1}.json`),
      ]);
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
```

Register di `page-image.html`:
```javascript
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js');
}
```

## ✅ Verification

Setelah setup, verify:

```javascript
// Test di console
fetch('./data/images/1.png').then(r => console.log('Image:', r.ok));
fetch('./data/ayat/1.json').then(r => console.log('Coord:', r.ok));
```

Harus return `true` untuk kedua-duanya.

---

**Recommended**: Hybrid mode (local images + CDN audio)  
**Storage**: ~55 MB  
**Setup Time**: ~10 minutes
