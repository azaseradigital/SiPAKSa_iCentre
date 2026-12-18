/**
 * Cek: PDF susunan panitia (A4 portrait, kop acara, tabel per kelompok sie,
 * footer halaman). Memastikan email akun tidak ikut tercetak dan pengelompokan
 * sama dengan tab Ringkasan.
 * Jalankan: npm run check:susunan-panitia-pdf
 */
import { jsPDF } from 'jspdf';
import { buatPdfSusunanPanitia, namaBerkasSusunanPanitia } from './susunanPanitiaPdf.ts';
import type { AcaraSusunanPanitia } from './susunanPanitiaPdf.ts';
import type { AnggotaRow } from '../types/kegiatanPanitia';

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

const anggota = (id: string, nama: string, peran: string, lembaga = 'MTA'): AnggotaRow => ({
  id,
  kegiatan_id: 'workshop-kepengasuhan-2026',
  nama,
  peran,
  lembaga,
  user_uid: '',
  user_email: `${id}@rahasia.contoh`,
  peserta_id: '',
  urutan: 0,
  created_at: '',
});

const acara: AcaraSusunanPanitia = {
  nama: 'Workshop Kepengasuhan Pesantren',
  tanggal_mulai: '2026-12-13',
  tanggal_selesai: '2026-12-16',
  lokasi: 'Ponpes IC At-Tauhid',
  ketua_nama: 'Azali Abdul Ghani',
};

const DAFTAR = [
  anggota('a1', 'Ustadzah Za Ummu Raihan', 'Koordinator Ruang 1'),
  anggota('a2', 'Ustadz Surya', 'Koordinator Ruang 2'),
  anggota('a3', 'Rani', 'Sie Konsumsi', 'PPAK'),
  anggota('a4', 'Aisyah Pertiwi', 'Sie Konsumsi', 'SMPITA'),
  anggota('a5', 'Bagus', 'Koordinator Sie Konsumsi'),
  anggota('a6', 'Ustadz Faturrahman', ''),
];

const hasil = buatPdfSusunanPanitia({ event: acara, anggota: DAFTAR, tanggalCetak: '2026-12-12' });
const teks = teksSemua(hasil);

cek('ukuran: lebar A4 210 mm', Math.round(hasil.internal.pageSize.getWidth()), 210);
cek('ukuran: tinggi A4 297 mm', Math.round(hasil.internal.pageSize.getHeight()), 297);
cek('satu halaman untuk 6 panitia', hasil.getNumberOfPages(), 1);
cek('judul dokumen', teks.includes('SUSUNAN PANITIA'), true);
cek('nama acara', teks.includes('Workshop Kepengasuhan Pesantren'), true);
cek('rentang tanggal acara', teks.includes('16 Desember 2026'), true);
cek('lokasi acara', teks.includes('Ponpes IC At-Tauhid'), true);
cek('ketua pelaksana', teks.includes('Ketua pelaksana: Azali Abdul Ghani'), true);
cek('tanggal cetak', teks.includes('Dicetak: Sabtu, 12 Desember 2026'), true);

cek('kolom NO', teks.includes('NO'), true);
cek('kolom NAMA', teks.includes('NAMA'), true);
cek('kolom PERAN', teks.includes('PERAN'), true);
cek('kolom LEMBAGA', teks.includes('LEMBAGA'), true);

cek('ruang bernomor dilebur jadi satu kelompok', teks.includes('Ruang · 2 orang'), true);
cek('koordinator + anggota sie jadi satu kelompok', teks.includes('Konsumsi · 3 orang'), true);
cek('peran kosong jadi kelompok Panitia', teks.includes('Panitia · 1 orang'), true);
cek('urutan kelompok mengikuti susunan umum', (
  teks.indexOf('Konsumsi · 3 orang') < teks.indexOf('Ruang · 2 orang')
  && teks.indexOf('Ruang · 2 orang') < teks.indexOf('Panitia · 1 orang')
), true);

cek('nama semua panitia tercetak', DAFTAR.every(row => teks.includes(row.nama)), true);
cek('nama urut A–Z dalam kelompok', (
  teks.indexOf('Aisyah Pertiwi') < teks.indexOf('Bagus')
  && teks.indexOf('Bagus') < teks.indexOf('Rani')
), true);
cek('email akun tidak tercetak', teks.includes('@rahasia.contoh'), false);
cek('lembaga tercetak', teks.includes('SMPITA'), true);
cek('footer di halaman pertama', teksHalaman(hasil, 1).includes('SiPAKSa iCentre ·'), true);
cek('nomor halaman', teksHalaman(hasil, 1).includes('1 / 1'), true);

const kosong = buatPdfSusunanPanitia({ event: acara, anggota: [], tanggalCetak: '2026-12-12' });
cek('daftar kosong tetap satu halaman', kosong.getNumberOfPages(), 1);
cek('daftar kosong memberi keterangan', teksSemua(kosong).includes('Belum ada panitia terdaftar.'), true);

const banyak: AnggotaRow[] = Array.from({ length: 70 }, (_, indeks) => anggota(
  `b${indeks}`,
  `Panitia ${String(indeks + 1).padStart(2, '0')}`,
  indeks % 2 === 0 ? 'Sie Acara' : 'Sie Konsumsi',
));
const panjang = buatPdfSusunanPanitia({ event: acara, anggota: banyak, tanggalCetak: '2026-12-12' });
const jumlahHalaman = panjang.getNumberOfPages();
cek('banyak panitia memakai lebih dari satu halaman', jumlahHalaman > 1, true);
cek('kepala tabel diulang di halaman berikutnya', teksHalaman(panjang, 2).includes('NAMA'), true);
cek('footer ada di setiap halaman', Array.from(
  { length: jumlahHalaman },
  (_, indeks) => teksHalaman(panjang, indeks + 1).includes('SiPAKSa iCentre ·'),
).every(Boolean), true);

cek('nama berkas', namaBerkasSusunanPanitia('workshop-kepengasuhan-2026', 123), 'Susunan_Panitia_workshop_kepengasuhan_2026_123.pdf');

if (failures > 0) {
  console.error(`\n${failures} cek GAGAL`);
  process.exitCode = 1;
} else {
  console.log('\nsemua cek susunan-panitia-pdf lolos');
}
