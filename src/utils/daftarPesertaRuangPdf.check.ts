/**
 * Cek: PDF daftar peserta per ruang (A4 portrait, satu ruang satu halaman).
 * Memastikan urutan ruang mengikuti `urutan`, peserta A–Z di dalam ruang,
 * peserta ruang lain tidak bocor, kontak tidak tercetak, dan halaman lanjutan
 * memakai kepala tabel + label (lanjutan).
 * Jalankan: npm run check:daftar-peserta-ruang-pdf
 */
import { jsPDF } from 'jspdf';
import {
  buatPdfDaftarPesertaRuang,
  kelompokkanPesertaRuang,
  namaBerkasDaftarPesertaRuang,
} from './daftarPesertaRuangPdf.ts';
import type { AcaraDaftarRuang } from './daftarPesertaRuangPdf.ts';
import type { PesertaRow, RuangRow } from '../types/kegiatanPanitia';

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

const bukaEscape = (teks: string) => teks.replace(/\\([()\\])/g, '$1');

const aliranHalaman = (pdf: jsPDF): string[] => {
  const halaman = (pdf.internal as unknown as { pages: Record<number, string[]> }).pages;
  return Object.keys(halaman)
    .map(Number)
    .sort((a, b) => a - b)
    .map(nomor => (halaman[nomor] ?? []).join('\n'));
};

const teksHalaman = (pdf: jsPDF, nomor: number): string => {
  const aliran = aliranHalaman(pdf)[nomor - 1] ?? '';
  return [...aliran.matchAll(/\(((?:\\.|[^)])*)\)\s*Tj/g)]
    .map(cocok => bukaEscape(cocok[1]))
    .join('\n');
};

const teksSemua = (pdf: jsPDF): string =>
  aliranHalaman(pdf)
    .map((_, indeks) => teksHalaman(pdf, indeks + 1))
    .join('\n');

const acara: AcaraDaftarRuang = {
  nama: 'Workshop Kepengasuhan Pesantren',
  tanggal_mulai: '2026-12-13',
  tanggal_selesai: '2026-12-16',
  lokasi: 'Ponpes IC At-Tauhid',
};

const ruang = (id: string, nama: string, jenis: RuangRow['jenis'], urutan: number, kapasitas: number, koordinator: string[] = []): RuangRow => ({
  id,
  kegiatan_id: 'workshop-kepengasuhan-2026',
  nama,
  jenis,
  kapasitas,
  urutan,
  created_at: '',
  updated_at: '',
  koordinator: koordinator.map((namaKoordinator, indeks) => ({
    anggota_id: `k${indeks}`,
    nama: namaKoordinator,
    kontak: '',
  })),
});

const peserta = (id: string, nama: string, ruangId: string, lembaga: string, unit: string): PesertaRow => ({
  id,
  kegiatan_id: 'workshop-kepengasuhan-2026',
  nama,
  lembaga,
  unit,
  kontak: '081234567890',
  status_konfirmasi: 'hadir',
  catatan: '',
  ruang_id: ruangId,
  urutan: 0,
  created_at: '',
  updated_at: '',
});

const RUANG = [
  ruang('r2', 'Ruang 02', 'ikhwan', 2, 10, ['Ustadz Surya']),
  ruang('r1', 'Ruang 01', 'akhwat', 1, 25, ['Ustadzah Za Ummu Raihan']),
  ruang('r3', 'Aula Utama', 'umum', 3, 0),
  ruang('r4', 'Ruang 03', 'ikhwan', 4, 12),
];

const PESERTA = [
  peserta('p1', 'Khadijah', 'r1', 'MTA', 'Kelas 5'),
  peserta('p2', 'Aisyah Pertiwi', 'r1', 'SMPITA', 'Kelas 8'),
  peserta('p3', 'Fatimah Azzahra', 'r1', 'PPAK', 'Kelas 6'),
  peserta('p4', 'Zulkifli', 'r2', 'MTA', 'Kelas 7'),
  peserta('p5', 'Ahmad Fauzi', 'r2', 'SMPITA', 'Kelas 9'),
  peserta('p6', 'Bagus Setiawan', 'r2', 'PPAK', 'Kelas 4'),
  peserta('p7', 'Rani', 'r3', 'MTA', 'Guru'),
  peserta('p8', 'Umar Belum', '', 'MTA', 'Kelas 3'),
  peserta('p9', 'Hasan Hilang', 'r99', 'MTA', 'Kelas 2'),
];

const hasil = buatPdfDaftarPesertaRuang({
  event: acara,
  ruang: RUANG,
  peserta: PESERTA,
  tanggalCetak: '2026-12-12',
});
const teks = teksSemua(hasil);
const h1 = teksHalaman(hasil, 1);
const h2 = teksHalaman(hasil, 2);
const h3 = teksHalaman(hasil, 3);
const h4 = teksHalaman(hasil, 4);

cek('ukuran: lebar A4 210 mm', Math.round(hasil.internal.pageSize.getWidth()), 210);
cek('ukuran: tinggi A4 297 mm', Math.round(hasil.internal.pageSize.getHeight()), 297);
cek('satu ruang satu halaman (4 ruang)', hasil.getNumberOfPages(), 4);
cek('judul dokumen', teks.includes('DAFTAR PESERTA RUANG'), true);
cek('nama acara', teks.includes('Workshop Kepengasuhan Pesantren'), true);
cek('tanggal acara', teks.includes('16 Desember 2026'), true);
cek('lokasi acara', teks.includes('Ponpes IC At-Tauhid'), true);
cek('tanggal cetak', teks.includes('Dicetak: Sabtu, 12 Desember 2026'), true);
cek('halaman 1 = Ruang 01 (urutan)', h1.includes('Ruang 01'), true);
cek('halaman 2 = Ruang 02 (urutan)', h2.includes('Ruang 02'), true);
cek('halaman 3 = Aula Utama (urutan)', h3.includes('Aula Utama'), true);
cek('halaman 4 = Ruang 03 (urutan)', h4.includes('Ruang 03'), true);
cek('baris jenis, jumlah, kapasitas', h1.includes('Akhwat · 3 peserta · kapasitas 25'), true);
cek('kapasitas nol = tanpa batas', h3.includes('Umum · 1 peserta · tanpa batas'), true);
cek('koordinator ruang tercetak', h1.includes('Koordinator: Ustadzah Za Ummu Raihan'), true);
cek('ruang tanpa koordinator tidak mengarang baris', h3.includes('Koordinator:'), false);
cek('kepala tabel di halaman pertama', ['NO', 'NAMA', 'LEMBAGA', 'UNIT'].every(label => h1.includes(label)), true);
cek('nama urut A–Z dalam ruang', h1.indexOf('Aisyah Pertiwi') < h1.indexOf('Fatimah Azzahra') && h1.indexOf('Fatimah Azzahra') < h1.indexOf('Khadijah'), true);
cek('peserta ruang lain tidak bocor', h1.includes('Ahmad Fauzi'), false);
cek('lembaga tercetak', h1.includes('SMPITA'), true);
cek('unit tercetak', h1.includes('Kelas 8'), true);
cek('kontak tidak tercetak', teks.includes('081234567890'), false);
cek('peserta belum ditempatkan tidak tercetak', teks.includes('Umar Belum'), false);
cek('ruang terhapus tidak tercetak', teks.includes('Hasan Hilang'), false);
cek('ruang kosong tetap satu halaman', h4.includes('Belum ada peserta ditempatkan di ruang ini.'), true);
cek('footer di setiap halaman', [h1, h2, h3, h4].every(isi => isi.includes('SiPAKSa iCentre')), true);
cek('nomor halaman', h4.includes('4 / 4') && h1.includes('1 / 4'), true);

cek(
  'pengelompokan: jumlah per ruang',
  kelompokkanPesertaRuang(RUANG, PESERTA).map(item => item.peserta.length),
  [3, 3, 1, 0],
);

const banyak = Array.from({ length: 90 }, (_, i) => peserta(
  `b${i}`,
  `Peserta ${String(i + 1).padStart(2, '0')}`,
  'r1',
  'MTA',
  'Kelas 5',
));
const panjang = buatPdfDaftarPesertaRuang({
  event: acara,
  ruang: [ruang('r1', 'Ruang 01', 'akhwat', 1, 100)],
  peserta: banyak,
  tanggalCetak: '2026-12-12',
});
const halamanPanjang = aliranHalaman(panjang).length;
cek('90 peserta memakai lebih dari satu halaman', halamanPanjang > 1, true);
cek('label (lanjutan) di halaman berikutnya', teksHalaman(panjang, 2).includes('(lanjutan)'), true);
cek('kepala tabel diulang di halaman berikutnya', teksHalaman(panjang, 2).includes('NAMA'), true);
cek('nomor peserta terakhir tetap tercetak', teksSemua(panjang).includes('90'), true);
cek('footer nomor halaman akhir', teksHalaman(panjang, halamanPanjang).includes(`${halamanPanjang} / ${halamanPanjang}`), true);

cek('nama berkas', namaBerkasDaftarPesertaRuang('acara uji/01', 123), 'Daftar_Peserta_Ruang_acara_uji_01_123.pdf');

if (failures > 0) {
  console.error(`\n${failures} cek daftar-peserta-ruang-pdf GAGAL`);
  process.exit(1);
}
console.log('\nsemua cek daftar-peserta-ruang-pdf lolos');
