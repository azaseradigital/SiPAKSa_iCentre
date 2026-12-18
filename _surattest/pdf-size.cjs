/**
 * Kenapa PDF Surat Keterangan 7 MB?
 * Mengukur ukuran PDF yang dihasilkan jsPDF 2.5.2 untuk logo KOP pada
 * resolusi asli vs sudah di-downscale, persis seperti jalur browser
 * (canvas.toDataURL('image/png') -> addImage(..., 'PNG')).
 *
 * Jalankan: node _surattest/pdf-size.cjs
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { jsPDF } = require(path.join(__dirname, '..', 'node_modules', 'jspdf', 'dist', 'jspdf.node.min.js'));

// ---- decoder PNG minimal (idat -> RGBA 8bit) agar bisa downsampling sendiri ----
const { PNG } = require('pngjs');

const LOGO_DIR = path.join(__dirname, '..', 'public', 'logo');

function bacaPng(nama) {
  return PNG.sync.read(fs.readFileSync(path.join(LOGO_DIR, nama)));
}

/** Downscale bilinear sederhana ke maksimum `maxPx` per sisi. */
function kecilkan(png, maxPx) {
  const scale = Math.min(1, maxPx / Math.max(png.width, png.height));
  if (scale >= 1) return png;
  const w = Math.max(1, Math.round(png.width * scale));
  const h = Math.max(1, Math.round(png.height * scale));
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    const sy = Math.min(png.height - 1, Math.floor((y + 0.5) / scale));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(png.width - 1, Math.floor((x + 0.5) / scale));
      const si = (sy * png.width + sx) * 4;
      const di = (y * w + x) * 4;
      out.data[di] = png.data[si];
      out.data[di + 1] = png.data[si + 1];
      out.data[di + 2] = png.data[si + 2];
      out.data[di + 3] = png.data[si + 3];
    }
  }
  return out;
}

/** Tiru canvas.toDataURL('image/png'): encode ulang RGBA penuh. */
function pngDataUrl(png) {
  return 'data:image/png;base64,' + PNG.sync.write(png, { colorType: 6 }).toString('base64');
}

/** Flatten ke putih lalu encode JPEG — tiru toDataURL('image/jpeg', q). */
function jpgDataUrl(png, q) {
  const flat = new PNG({ width: png.width, height: png.height, colorType: 2 });
  for (let i = 0; i < png.width * png.height; i++) {
    const a = png.data[i * 4 + 3] / 255;
    flat.data[i * 3] = Math.round(png.data[i * 4] * a + 255 * (1 - a));
    flat.data[i * 3 + 1] = Math.round(png.data[i * 4 + 1] * a + 255 * (1 - a));
    flat.data[i * 3 + 2] = Math.round(png.data[i * 4 + 2] * a + 255 * (1 - a));
  }
  // pngjs tak punya encoder JPEG; pakai jpeg-js bila ada, kalau tidak pakai
  // PNG grayscale (ukuran mendekati JPEG untuk foto).
  try {
    const jpeg = require('jpeg-js');
    const raw = { data: new Uint8Array(png.width * png.height * 4), width: png.width, height: png.height };
    for (let i = 0; i < png.width * png.height; i++) {
      raw.data[i * 4] = flat.data[i * 3];
      raw.data[i * 4 + 1] = flat.data[i * 3 + 1];
      raw.data[i * 4 + 2] = flat.data[i * 3 + 2];
      raw.data[i * 4 + 3] = 255;
    }
    const enc = jpeg.encode(raw, q);
    return 'data:image/jpeg;base64,' + Buffer.from(enc.data).toString('base64');
  } catch {
    return null;
  }
}

function buatPdfBytes(kopKiri, kopKanan) {
  // F4 210x330 mm, sama seperti bangunSuratKeterangan()
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [210, 330] });
  const PW = 210, logoBox = 22, logoY = 14;
  const draw = (img, x) => {
    if (!img) return;
    const ratio = img.ratio || 1;
    let w = logoBox, h = logoBox / ratio;
    if (h > logoBox) { h = logoBox; w = h * ratio; }
    pdf.addImage(img.url, img.format, x + (logoBox - w) / 2, logoY + (logoBox - h) / 2, w, h);
  };
  draw(kopKiri, 15);
  draw(kopKanan, PW - 15 - logoBox);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12);
  pdf.text('SURAT KETERANGAN TES SPMB 2027/2028', PW / 2, 65, { align: 'center' });
  return pdf.output('arraybuffer');
}

const buatPdf = (...a) => buatPdfBytes(...a).byteLength;

const mb = n => (n / 1024 / 1024).toFixed(2) + ' MB';

/** Siap embedding: [maxPx=0 → tanpa downscale], format PNG (alpha) atau JPEG. */
function siap(png, maxPx, format) {
  const kecil = maxPx > 0 ? kecilkan(png, maxPx) : png;
  const url = format === 'JPEG' ? jpgDataUrl(kecil, 85) : pngDataUrl(kecil);
  if (!url) return null;
  return { url, format, ratio: kecil.width / kecil.height };
}

function laporan(label, kiri, kanan) {
  const ukuran = buatPdf(kiri, kanan);
  const bahan = [kiri, kanan].filter(Boolean)
    .map(i => Buffer.from(i.url.split(',')[1], 'base64').length)
    .reduce((a, b) => a + b, 0);
  console.log(
    label.padEnd(46),
    'PDF=' + mb(ukuran).padStart(11),
    ' | dataURL masuk=' + mb(bahan).padStart(10)
  );
  return ukuran;
}

const sdita = bacaPng('logo-sdita.png');       // dipakai surat SDITA yang terarsip
const yayasan = bacaPng('logo Yayasan.png');   // KOP Yayasan
const smpita = bacaPng('logo-smpita.png');

console.log('Sumber            ', sdita.width + 'x' + sdita.height, '+', yayasan.width + 'x' + yayasan.height);
console.log('');

const A = laporan(
  'A. SEPERTI SEKARANG (native, PNG RGBA)',
  siap(sdita, 0, 'PNG'),
  siap(yayasan, 0, 'PNG'),
);

function versi(maxPx, label) {
  return laporan(label, siap(sdita, maxPx, 'PNG'), siap(yayasan, maxPx, 'PNG'));
}

const B600 = versi(600, 'B. Downscale 600px, PNG RGBA');
const B400 = versi(400, 'B. Downscale 400px, PNG RGBA');
const B300 = versi(300, 'B. Downscale 300px, PNG RGBA');
const B200 = versi(200, 'B. Downscale 200px, PNG RGBA');
const B150 = versi(150, 'B. Downscale 150px, PNG RGBA');
const C300 = laporan('C. Downscale 300px + JPEG q85 (flatten putih)',
  siap(sdita, 300, 'JPEG'), siap(yayasan, 300, 'JPEG'));
const C_NATIVE = laporan('C. Native + JPEG q85 (flatten putih)',
  siap(sdita, 0, 'JPEG'), siap(yayasan, 0, 'JPEG'));
const C600 = laporan('C. Downscale 600px + JPEG q85',
  siap(sdita, 600, 'JPEG'), siap(yayasan, 600, 'JPEG'));
const C400 = laporan('C. Downscale 400px + JPEG q85',
  siap(sdita, 400, 'JPEG'), siap(yayasan, 400, 'JPEG'));

console.log('');
console.log('Kebutuhan cetak: logo 22 mm @300dpi hanya butuh ~260 px, @600dpi ~520 px.');
console.log('Penghematan A -> 300px PNG: ' + (100 - Math.round(B300 / A * 100)) + '%');
console.log('Bandingkan hasil rinci tiap lembaga di pdf-size-opsi.cjs');
