/**
 * Cek: geometri dan keluaran PDF tanda pengenal 70 × 100 mm (vektor jsPDF).
 * Jalankan: npm run check:kartu-peserta-pdf
 */
import { inflateSync } from 'node:zlib';
import {
  GRID_LEBAR_MM,
  GRID_TINGGI_MM,
  GRID_X_MM,
  GRID_Y_MM,
  HALAMAN_LEBAR_MM,
  HALAMAN_MARGIN_MM,
  HALAMAN_TINGGI_MM,
  KARTU_JARAK_MM,
  KARTU_KOLOM,
  KARTU_LEBAR_MM,
  KARTU_PER_HALAMAN,
  KARTU_TINGGI_MM,
  hitungJumlahHalamanKartu,
  posisiKartu,
} from './kartuPesertaPdf.ts';
import { buatPdfKartuPeserta, type BadgePdfKartu } from './kartuPesertaBadgePdf.ts';

let failures = 0;
const cek = (label: string, actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

cek('ukuran kartu 70 × 100 mm', [KARTU_LEBAR_MM, KARTU_TINGGI_MM], [70, 100]);
cek('2 kolom per lembar', KARTU_KOLOM, 2);
cek('4 kartu per A4', KARTU_PER_HALAMAN, 4);
cek('jarak antar kartu 4 mm', KARTU_JARAK_MM, 4);

cek('0 kartu = 0 halaman', hitungJumlahHalamanKartu(0), 0);
cek('1 kartu = 1 halaman', hitungJumlahHalamanKartu(1), 1);
cek('4 kartu = 1 halaman', hitungJumlahHalamanKartu(4), 1);
cek('5 kartu = 2 halaman', hitungJumlahHalamanKartu(5), 2);
cek('9 kartu = 3 halaman', hitungJumlahHalamanKartu(9), 3);
cek('37 kartu = 10 halaman', hitungJumlahHalamanKartu(37), 10);

// Blok 2 × 2: 144 × 204 mm, ditempatkan di x=33, y=10 mm.
cek('blok grid 144 × 204 mm', [GRID_LEBAR_MM, GRID_TINGGI_MM], [144, 204]);
cek('blok grid di x=33, y=10 mm', [GRID_X_MM, GRID_Y_MM], [33, 10]);
cek(
  'blok grid di dalam area cetak A4',
  GRID_X_MM >= HALAMAN_MARGIN_MM
    && GRID_X_MM + GRID_LEBAR_MM <= HALAMAN_LEBAR_MM - HALAMAN_MARGIN_MM
    && GRID_Y_MM >= HALAMAN_MARGIN_MM
    && GRID_Y_MM + GRID_TINGGI_MM <= HALAMAN_TINGGI_MM - HALAMAN_MARGIN_MM,
  true,
);

cek('posisi kartu 1 di kiri atas', posisiKartu(0), { halaman: 0, x: 33, y: 10 });
cek('posisi kartu 2 di kanan atas', posisiKartu(1), { halaman: 0, x: 107, y: 10 });
cek('posisi kartu 3 di kiri bawah', posisiKartu(2), { halaman: 0, x: 33, y: 114 });
cek('posisi kartu 4 di kanan bawah', posisiKartu(3), { halaman: 0, x: 107, y: 114 });
cek('posisi kartu 5 mulai halaman 2', posisiKartu(4), { halaman: 1, x: 33, y: 10 });

const semuaPosisi = Array.from({ length: 37 }, (_, i) => posisiKartu(i));
cek(
  'semua kartu di dalam area cetak A4',
  semuaPosisi.every(slot =>
    slot.x >= HALAMAN_MARGIN_MM
    && slot.x + KARTU_LEBAR_MM <= HALAMAN_LEBAR_MM - HALAMAN_MARGIN_MM
    && slot.y >= HALAMAN_MARGIN_MM
    && slot.y + KARTU_TINGGI_MM <= HALAMAN_TINGGI_MM - HALAMAN_MARGIN_MM),
  true,
);
cek(
  'tidak ada posisi kartu bertumpuk',
  new Set(semuaPosisi.map(slot => `${slot.halaman}:${slot.x}:${slot.y}`)).size,
  37,
);

// PNG 1 × 1 sebagai pengganti QR/logo: yang diuji struktur PDF, bukan isi gambar.
const PNG_KECIL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const kartuContoh = (indeks: number): BadgePdfKartu => ({
  tone: indeks % 2 === 0 ? 'peserta' : 'panitia',
  label: indeks % 2 === 0 ? 'PESERTA' : 'PANITIA',
  nama: `Nama Peserta Uji ${indeks + 1}`,
  fields: [
    { label: 'Instansi', value: 'Ponpes Islamic Centre At-Tauhid' },
    { label: 'Jabatan', value: 'Peserta Workshop' },
  ],
  qr: PNG_KECIL,
  kode: `WKP-D${String(indeks + 1).padStart(3, '0')}`,
  kodeLabel: 'No. Peserta',
});

const hasil = await buatPdfKartuPeserta({
  kartu: Array.from({ length: 5 }, (_, i) => kartuContoh(i)),
  acara: {
    nama: 'Workshop Kepengasuhan Santri 2026',
    lokasi: 'Ponpes IC At-Tauhid – Bangka Belitung',
    rentang: '14 – 16 Desember 2026',
  },
  logoDataUrl: PNG_KECIL,
});

const dekat = (nilai: number, target: number) => Math.abs(nilai - target) < 0.01;
cek(
  'halaman PDF A4 portrait 210 × 297 mm',
  [
    dekat(hasil.pdf.internal.pageSize.getWidth(), 210),
    dekat(hasil.pdf.internal.pageSize.getHeight(), 297),
  ],
  [true, true],
);
cek('5 kartu menghasilkan 2 halaman', hasil.pdf.getNumberOfPages(), 2);
cek('jumlah halaman dilaporkan 2', hasil.jumlahHalaman, 2);
cek('jumlah kartu dilaporkan 5', hasil.jumlahKartu, 5);

const berkas = Buffer.from(hasil.pdf.output('arraybuffer') as ArrayBuffer);
const keluaran = berkas.toString('latin1');
cek(
  'PDF memakai MediaBox A4 (595 × 842 pt)',
  /\/MediaBox \[0 0 595\.\d+ 841\.\d+\]/.test(keluaran),
  true,
);
cek('PDF memuat dua objek halaman', (keluaran.match(/\/Type \/Page\b/g) || []).length, 2);
cek('PDF berisi aliran gambar', keluaran.includes('/Subtype /Image'), true);

const aliranHalaman = (() => {
  const buf = berkas;
  let pos = 0;
  while (pos < buf.length) {
    let awal = buf.indexOf('stream', pos);
    // Jangan tertipu kata "endstream" milik stream sebelumnya.
    while (awal >= 0 && buf.subarray(Math.max(0, awal - 3), awal).toString('latin1') === 'end') {
      awal = buf.indexOf('stream', awal + 6);
    }
    if (awal < 0) return '';
    let start = awal + 6;
    if (buf[start] === 13) start++;
    if (buf[start] === 10) start++;
    const akhir = buf.indexOf('endstream', start);
    if (akhir < 0) return '';
    try {
      const teks = inflateSync(buf.subarray(start, akhir)).toString('latin1');
      if (teks.includes(' re')) return teks;
    } catch {
      // streaming gambar, bukan content stream
    }
    pos = akhir + 9;
  }
  return '';
})();
// 70 mm = 198,425 pt; 100 mm = 283,465 pt — ukuran kartu yang benar-benar ditulis.
cek(
  'kartu digambar 70 × 100 mm pada halaman',
  aliranHalaman.includes('198.425') && aliranHalaman.includes('283.464'),
  true,
);

// Teks "Ponpes …" header (bold) dan lokasi footer (normal) dipatok 7 pt.
cek('teks Ponpes header 7 pt', /\/F2 7 Tf/.test(aliranHalaman), true);
cek('teks Ponpes footer 7 pt', /\/F1 7 Tf/.test(aliranHalaman), true);

const progres: number[] = [];
await buatPdfKartuPeserta({
  kartu: Array.from({ length: 9 }, (_, i) => kartuContoh(i)),
  acara: { nama: 'Uji Progres', lokasi: '', rentang: '1 Januari 2027' },
  onProgres: selesai => progres.push(selesai),
});
cek('progres dilaporkan per kartu', progres, [1, 2, 3, 4, 5, 6, 7, 8, 9]);

if (failures > 0) {
  console.error(`\n${failures} cek GAGAL`);
  process.exitCode = 1;
} else {
  console.log('\nsemua cek lolos');
}
