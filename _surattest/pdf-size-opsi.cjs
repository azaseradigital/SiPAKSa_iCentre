/** Lanunan ukur: kualitas JPEG untuk logo KOP pada resolusi yang di-cap. */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');
const root = path.join(__dirname, '..');
const { jsPDF } = require(path.join(root, 'node_modules', 'jspdf', 'dist', 'jspdf.node.min.js'));
const DIR = path.join(root, 'public', 'logo');

const baca = n => PNG.sync.read(fs.readFileSync(path.join(DIR, n)));

function kecilkan(png, maxPx) {
  const s = Math.min(1, maxPx / Math.max(png.width, png.height));
  if (s >= 1) return png;
  const w = Math.round(png.width * s), h = Math.round(png.height * s);
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    const sy = Math.min(png.height - 1, Math.floor((y + 0.5) / s));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(png.width - 1, Math.floor((x + 0.5) / s));
      const si = (sy * png.width + sx) * 4, di = (y * w + x) * 4;
      out.data[di] = png.data[si]; out.data[di + 1] = png.data[si + 1];
      out.data[di + 2] = png.data[si + 2]; out.data[di + 3] = png.data[si + 3];
    }
  }
  return out;
}

/** Flatten ke putih + JPEG — setara canvas.drawImage di atas ctx putih lalu toDataURL('image/jpeg', q). */
function jpg(png, q) {
  const raw = Buffer.alloc(png.width * png.height * 4);
  for (let i = 0; i < png.width * png.height; i++) {
    const a = png.data[i * 4 + 3] / 255;
    raw[i * 4] = Math.round(png.data[i * 4] * a + 255 * (1 - a));
    raw[i * 4 + 1] = Math.round(png.data[i * 4 + 1] * a + 255 * (1 - a));
    raw[i * 4 + 2] = Math.round(png.data[i * 4 + 2] * a + 255 * (1 - a));
    raw[i * 4 + 3] = 255;
  }
  return 'data:image/jpeg;base64,' + jpeg.encode({ data: new Uint8Array(raw), width: png.width, height: png.height }, q).data.toString('base64');
}

function pngRgba(png) {
  return 'data:image/png;base64,' + PNG.sync.write(png, { colorType: 6 }).toString('base64');
}

function ukuranPdf(kiri, kanan) {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [210, 330] });
  [[kiri, 15], [kanan, 173]].forEach(([im, x]) => {
    const r = im.ratio;
    let w = 22, h = 22 / r;
    if (h > 22) { h = 22; w = h * r; }
    pdf.addImage(im.url, im.fmt, x + (22 - w) / 2, 14 + (22 - h) / 2, w, h);
  });
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12);
  pdf.text('SURAT KETERANGAN TES SPMB 2027/2028', 105, 65, { align: 'center' });
  return pdf.output('arraybuffer').byteLength;
}

const mb = n => (n / 1024).toFixed(0).padStart(6) + ' KB';
const pasangan = [
  ['SDITA (surat yang terarsip)', 'logo Yayasan.png', 'logo-sdita.png'],
  ['SMPITA', 'ikon-ict.png', 'logo-smpita.png'],
  ['MTA (logo terbesar)', 'ikon-ict.png', 'logo-mta.png'],
];

console.log('KOP                       konfigurasi           hasil PDF');
for (const [label, f1, f2] of pasangan) {
  const a = baca(f1), b = baca(f2);
  console.log('');
  console.log(label + '  (' + a.width + 'x' + a.height + ' + ' + b.width + 'x' + b.height + ')');
  const im = (png, fmt, url) => ({ url, fmt, ratio: png.width / png.height });
  console.log('  sekarang: PNG native        ' + mb(ukuranPdf(
    im(a, 'PNG', pngRgba(a)), im(b, 'PNG', pngRgba(b)))));
  for (const px of [300, 420, 600]) {
    const ka = kecilkan(a, px), kb = kecilkan(b, px);
    console.log('  usulan : PNG ' + px + 'px           ' + mb(ukuranPdf(im(ka, 'PNG', pngRgba(ka)), im(kb, 'PNG', pngRgba(kb)))));
    for (const q of [90, 92]) {
      console.log('  usulan : JPEG ' + px + 'px q' + q + '        ' + mb(ukuranPdf(im(ka, 'JPEG', jpg(ka, q)), im(kb, 'JPEG', jpg(kb, q)))));
    }
  }
}
