/**
 * Cek: keluaran PDF vektor sertifikat untuk template terang dan Sacred Midnight.
 * Memeriksa ukuran halaman, teks vektor, posisi di dalam bidang cetak, warna
 * tinta per template, dan tata letak satu/dua penanda tangan.
 * Jalankan: npm run check:sertifikat-pdf
 */
import { jsPDF } from 'jspdf';
import {
  BIDANG_LEBAR_MM,
  BIDANG_TINGGI_MM,
  HALAMAN_MARGIN_MM,
  REDAKSI_BAWAAN,
  type PenandaTangan,
} from './sertifikatTemplate.ts';
import { buatPdfSertifikat } from './sertifikatPdf.ts';
import { cariTemplateSertifikat } from './sertifikatTemplates.ts';
import type { GambarTtdSertifikat, KegiatanRow, SertifikatRow } from '../types/kegiatanPanitia.ts';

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

const dekat = (nilai: number, target: number) => Math.abs(nilai - target) < 0.01;
const PT_PER_MM = 72 / 25.4;
const KIRI = HALAMAN_MARGIN_MM * PT_PER_MM;
const KANAN = (HALAMAN_MARGIN_MM + BIDANG_LEBAR_MM) * PT_PER_MM;
const BAWAH = HALAMAN_MARGIN_MM * PT_PER_MM;
const ATAS = (HALAMAN_MARGIN_MM + BIDANG_TINGGI_MM) * PT_PER_MM;

interface PotonganTeks {
  teks: string;
  x: number;
  y: number;
  warna: string;
}

const keHex = (r: string, g: string, b: string) =>
  `#${[r, g, b]
    .map(nilai => Math.round(Number(nilai) * 255).toString(16).padStart(2, '0'))
    .join('')}`;

const bukaEscape = (teks: string) => teks.replace(/\\([()\\])/g, '$1');

const bacaTeks = (pdf: jsPDF): { potongan: PotonganTeks[]; aliran: string } => {
  const halaman = (pdf.internal as unknown as { pages: Record<number, string[]> }).pages[1] ?? [];
  const aliran = halaman.join('\n');
  const potongan: PotonganTeks[] = [];
  const polaWarna = /(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) rg/;
  for (const cocok of aliran.matchAll(/BT[\s\S]*?ET/g)) {
    const blok = cocok[0];
    const isi = blok.match(/\(((?:\\.|[^)])*)\)\s*Tj/);
    const posisi = blok.match(/(-?[\d.]+) (-?[\d.]+) Td/);
    if (!isi || !posisi) continue;
    // jsPDF tidak selalu mengulang operator rg bila warna teks sama; pakai
    // warna terakhir yang masih berlaku.
    const warnaBlok = blok.match(polaWarna);
    const warnaSebelum = warnaBlok
      ? null
      : [...aliran.slice(0, cocok.index ?? 0).matchAll(new RegExp(polaWarna.source, 'g'))].pop();
    const warna = warnaBlok ?? warnaSebelum;
    if (!warna) continue;
    potongan.push({
      teks: bukaEscape(isi[1]),
      x: Number(posisi[1]),
      y: Number(posisi[2]),
      warna: keHex(warna[1], warna[2], warna[3]),
    });
  }
  return { potongan, aliran };
};

const acara: KegiatanRow = {
  id: 'workshop-kepengasuhan-2026',
  nama: 'Workshop Kepengasuhan Pesantren',
  kategori: 'Workshop',
  lokasi: "Ma'had At-Tauhid - Bangka Belitung",
  tanggal_mulai: '2026-12-13',
  tanggal_selesai: '2026-12-16',
  ketua_nama: 'Azali',
  kode_sertifikat: 'WKP',
  status: 'persiapan',
  catatan: '',
  created_at: '2026-12-01',
  updated_at: '2026-12-01',
};

const penerima: SertifikatRow = {
  id: 'sert-1',
  kegiatan_id: 'workshop-kepengasuhan-2026',
  peserta_id: 'peserta-1',
  nama: 'Nama Penerima',
  jenis: 'peserta',
  nomor: '001/SERT/2026',
  tanggal_terbit: '2026-12-16',
  status: 'terbit',
  created_at: '2026-12-01',
  updated_at: '2026-12-01',
};

const duaOrang: PenandaTangan[] = [
  { jabatan: 'Mudir', nama: 'Ustadz Ali Agustian. LC' },
  { jabatan: 'Ketua Pelaksana', nama: 'Azali' },
];
const satuOrang: PenandaTangan[] = [duaOrang[0]];

const buat = async (
  templateId: string,
  penandaTangan: PenandaTangan[],
  gambarTtd?: GambarTtdSertifikat,
  namaPenerima = penerima.nama,
) => {
  const progres: Array<[number, number]> = [];
  const template = cariTemplateSertifikat(templateId);
  const hasil = await buatPdfSertifikat({
    template,
    event: acara,
    items: [{ ...penerima, nama: namaPenerima }],
    penandaTangan,
    redaksi: REDAKSI_BAWAAN,
    tempatTanggal: { tempat: 'Pangkalpinang', tanggal: '2026-12-16' },
    logoDataUrl: '',
    gambarTtd,
    onProgres: (selesai, total) => progres.push([selesai, total]),
  });
  const teks = bacaTeks(hasil.pdf);
  const berkas = Buffer.from(hasil.pdf.output('arraybuffer') as ArrayBuffer);
  return { template, hasil, teks: teks.potongan, aliran: teks.aliran, berkas, progres };
};

const cari = (daftar: PotonganTeks[], awalan: string) =>
  daftar.find(item => item.teks.startsWith(awalan));

const punya = (daftar: PotonganTeks[], teks: string) => daftar.some(item => item.teks === teks);

const periksaTemplate = async (templateId: string, label: string) => {
  const { template, hasil, teks, aliran, berkas, progres } = await buat(templateId, duaOrang);
  const keluaran = berkas.toString('latin1');
  const blueprint = template.lapisan.some(lapisan => lapisan.id === 'plat-nama');
  const namaCetak = blueprint ? 'NAMA PENERIMA' : 'Nama Penerima';

  cek(`${label}: halaman A4 landscape 297 × 210 mm`, [
    dekat(hasil.pdf.internal.pageSize.getWidth(), 297),
    dekat(hasil.pdf.internal.pageSize.getHeight(), 210),
  ], [true, true]);
  cek(`${label}: satu sertifikat satu halaman`, [hasil.jumlahHalaman, hasil.jumlahSertifikat], [1, 1]);
  cek(`${label}: progres dilaporkan`, progres, [[1, 1]]);
  cek(`${label}: PDF memakai MediaBox landscape`, /\/MediaBox \[0 0 841\.\d+ 595\.\d+\]/.test(keluaran), true);
  cek(`${label}: teks tetap vektor`, [teks.length >= 15, (aliran.match(/ Tj\b/g) || []).length >= 15], [true, true]);
  cek(`${label}: tanpa gambar raster`, keluaran.includes('/Subtype /Image'), false);

  cek(`${label}: nama penerima tercetak`, punya(teks, namaCetak), true);
  cek(`${label}: jenis tercetak`, punya(teks, 'PESERTA'), true);
  cek(`${label}: nama acara terisi dari data acara`, teks.some(item => item.teks.includes('Workshop Kepengasuhan Pesantren')), true);
  cek(`${label}: dua penanda tangan tercetak`, [punya(teks, 'Mudir'), punya(teks, 'Ketua Pelaksana'), punya(teks, 'Azali')], [true, true, true]);

  const nama = cari(teks, namaCetak);
  cek(`${label}: warna nama mengikuti template`, nama?.warna, template.lapisan
    .filter(lapisan => lapisan.tipe === 'teks' && lapisan.id === 'nama')
    .map(lapisan => (lapisan.tipe === 'teks' ? lapisan.warna.toLowerCase() : ''))[0]);

  const diDalamBidang = teks.every(item =>
    item.x >= KIRI - 0.5 && item.x <= KANAN + 0.5
    && item.y >= BAWAH - 0.5 && item.y <= ATAS + 0.5);
  cek(`${label}: semua teks di dalam bidang 277 × 190 mm`, diDalamBidang, true);

  const mudir = cari(teks, 'Mudir');
  const ketua = cari(teks, 'Ketua Pelaksana');
  cek(`${label}: penanda tangan dua kolom kiri-kanan`, !!mudir && !!ketua && mudir.x < ketua.x, true);

  return { template, teks, aliran };
};

const terang = await periksaTemplate('zamrud-emas', 'zamrud-emas');
cek('zamrud-emas: warna tanda tangan bawaan', cari(terang.teks, 'Mudir')?.warna, '#475569');
await periksaTemplate('zamrud-tradisional', 'zamrud-tradisional');
await periksaTemplate('klasik-bingkai', 'klasik-bingkai');
await periksaTemplate('modern-minimal', 'modern-minimal');

const namaDenganGelar = 'Muhammad Arifin Siregar, S. Kom, Lc., M. Pd., CPS.';
const panjangBlueprint = await buat('klasik-bingkai', duaOrang, undefined, namaDenganGelar);
cek(
  'nama + gelar panjang tercetak satu baris di PDF blueprint',
  punya(panjangBlueprint.teks, namaDenganGelar.toUpperCase()),
  true,
);
const panjangScript = await buat('zamrud-emas', duaOrang, undefined, namaDenganGelar);
cek(
  'nama + gelar panjang tercetak satu baris di PDF template script',
  punya(panjangScript.teks, 'Muhammad Arifin Siregar, S. Kom, Lc., M. Pd., CPS.'),
  true,
);

const gelap = await periksaTemplate('midnight-sacred', 'midnight-sacred');
cek('midnight: warna nama terang di latar gelap', cari(gelap.teks, 'NAMA PENERIMA')?.warna, '#d4af37');
cek('midnight: jabatan memakai emas', [cari(gelap.teks, 'Mudir')?.warna, cari(gelap.teks, 'Ketua Pelaksana')?.warna], ['#d4af37', '#d4af37']);
const warnaGarisMidnight = [...gelap.aliran.matchAll(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) RG/g)]
  .map(m => [Number(m[1]), Number(m[2]), Number(m[3])]);
const [gr, gg, gb] = [0xe8 / 255, 0xe4 / 255, 0xd4 / 255];
const garisMidnightAda = warnaGarisMidnight.some(([r, g, b]) =>
  Math.abs(r - gr) < 0.01 && Math.abs(g - gg) < 0.01 && Math.abs(b - gb) < 0.01);
cek('midnight: garis tanda tangan memakai warna template', garisMidnightAda, true);
cek(
  'midnight: latar bergradasi digambar sebagai pita vektor',
  (gelap.aliran.match(/ re\b/g) || []).length > 32,
  true,
);

const satuHasil = await buat('midnight-sacred', satuOrang);
cek('satu penanda tangan: hanya satu blok tanda tangan', [punya(satuHasil.teks, 'Mudir'), punya(satuHasil.teks, 'Ketua Pelaksana')], [true, false]);
const tanggalSatu = cari(satuHasil.teks, 'Pangkalpinang');
cek('satu penanda tangan: tanggal di kolom kanan', !!tanggalSatu && tanggalSatu.x > satuHasil.hasil.pdf.internal.pageSize.getWidth() / 2, true);

// ─── Gambar tanda tangan & stempel di PDF ───────────────────────────────────
const pngA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const pngB = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const keLatin1 = (hasil: { pdf: jsPDF }) =>
  Buffer.from(hasil.pdf.output('arraybuffer') as ArrayBuffer).toString('latin1');
const jumlahGambar = (aliran: string) => (aliran.match(/ Do\b/g) || []).length;

const duaGambar = await buat('modern-minimal', duaOrang, { tandaTangan: [pngA, pngB], stempel: null });
const latinDua = keLatin1(duaGambar.hasil);
cek('gambar TTD dua penanda tertanam di PDF', [
  latinDua.includes('/Subtype /Image'),
  (latinDua.match(/\/Subtype \/Image/g) || []).length >= 2,
], [true, true]);
cek('satu gambar per penanda tangan', jumlahGambar(duaGambar.aliran), 2);
cek('teks tetap vektor saat ada gambar TTD', [
  punya(duaGambar.teks, 'PESERTA'),
  punya(duaGambar.teks, 'NAMA PENERIMA'),
  (duaGambar.aliran.match(/ Tj\b/g) || []).length >= 15,
], [true, true, true]);

const satuKan = await buat('modern-minimal', satuOrang, { tandaTangan: [pngA, null], stempel: null });
cek('satu penanda: gambar slot kanan tertanam', [
  jumlahGambar(satuKan.aliran),
  punya(satuKan.teks, 'Mudir'),
], [1, true]);
const satuKosong = await buat('modern-minimal', satuOrang, { tandaTangan: [null, pngA], stempel: null });
cek('satu penanda: gambar slot tak terpakai diabaikan', [
  keLatin1(satuKosong.hasil).includes('/Subtype /Image'),
  jumlahGambar(satuKosong.aliran),
], [false, 0]);

const lengkap = await buat('zamrud-emas', duaOrang, { tandaTangan: [pngA, pngB], stempel: pngB });
cek('stempel + dua TTD tertanam di zamrud-emas', [
  keLatin1(lengkap.hasil).includes('/Subtype /Image'),
  jumlahGambar(lengkap.aliran),
  punya(lengkap.teks, 'Mudir'),
  (lengkap.aliran.match(/ Tj\b/g) || []).length >= 15,
], [true, 3, true, true]);
const stempelSaja = await buat('zamrud-emas', duaOrang, { tandaTangan: [null, null], stempel: pngA });
cek('stempel saja: satu gambar tertanam', jumlahGambar(stempelSaja.aliran), 1);

const gelapGambar = await buat('midnight-sacred', duaOrang, { tandaTangan: [pngA, pngB], stempel: pngB });
cek('midnight: gambar TTD & stempel tertanam', [
  keLatin1(gelapGambar.hasil).includes('/Subtype /Image'),
  jumlahGambar(gelapGambar.aliran),
], [true, 3]);

const rusak = await buat('zamrud-emas', duaOrang, { tandaTangan: ['data:image/png;base64,AAAA', null], stempel: null });
cek('gambar rusak tidak menggagalkan PDF', [
  rusak.hasil.jumlahHalaman,
  punya(rusak.teks, 'Mudir'),
], [1, true]);

if (failures > 0) {
  console.error(`\n${failures} cek GAGAL`);
  process.exitCode = 1;
} else {
  console.log('\nsemua cek lolos');
}
