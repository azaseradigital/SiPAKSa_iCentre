# Convert JP2 Images to PNG

## Problem
Your mushaf images are in **JP2 (JPEG 2000)** format, which is **NOT supported by web browsers**.

## Solution: Convert to PNG

### Option 1: Using ImageMagick (Recommended)

#### Install ImageMagick:
- **Windows**: Download from https://imagemagick.org/script/download.php
- **Mac**: `brew install imagemagick`
- **Linux**: `sudo apt install imagemagick`

#### Convert all JP2 files to PNG:

```bash
# Create output folder
mkdir Mushaf_AlMadina_png

# Convert all JP2 to PNG (this will take a few minutes)
magick mogrify -format png -path ./Mushaf_AlMadina_png Mushaf_AlMadina_jp2/*.jp2
```

Or if you're in the `public/alquran` directory:

```bash
cd public/alquran
mkdir Mushaf_AlMadina_png
magick mogrify -format png -path ./Mushaf_AlMadina_png Mushaf_AlMadina_jp2/*.jp2
```

#### Update the code:
After conversion, update `page-image.js`:

```javascript
const IMAGE_SOURCES = [
    {
        path: './Mushaf_AlMadina_png',  // ← Changed from jp2 to png
        format: 'png',                   // ← Changed format
        prefix: 'Mushaf_AlMadina_'
    },
    // ... fallback sources
];
```

### Option 2: Using Online Converter

1. Go to https://convertio.co/jp2-png/
2. Upload JP2 files (you can do batch upload)
3. Convert and download PNG files
4. Place them in `Mushaf_AlMadina_png` folder

### Option 3: Use Online CDN (No Conversion Needed)

If you don't want to convert, the code already has a fallback to use online images from QuranHub CDN. Just make sure you have internet connection.

## After Conversion

1. Verify PNG files exist in `Mushaf_AlMadina_png/`
2. Files should be named: `Mushaf_AlMadina_0001.png` to `Mushaf_AlMadina_0604.png`
3. Update `IMAGE_SOURCES` in `page-image.js` to point to PNG folder
4. Reload the page

## File Size Note

- JP2 files are compressed (~100-200 KB each)
- PNG files will be larger (~500 KB - 1 MB each)
- Total size: ~300-600 MB for all 604 pages
- Consider using JPG instead of PNG if size is a concern:
  ```bash
  magick mogrify -format jpg -quality 90 -path ./Mushaf_AlMadina_jpg Mushaf_AlMadina_jp2/*.jp2
  ```
