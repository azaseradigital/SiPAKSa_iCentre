/**
 * Cek: PDF daftar hadir peserta per tanggal dan sesi (A4 portrait).
 * Memastikan hanya peserta yang tercatat pada sesi/tanggal terpilih yang
 * tercetak, urut A–Z, jam tiap sesi dan kolom tanda tangan tersedia, kontak
 * tidak ikut, serta halaman lanjutan memakai kepala tabel + label (lanjutan).
 * Jalankan: npm run check:daftar-hadir-pdf
 */
import { jsPDF } from 'jspdf';
import {
  buatPdfDaftarHadirPeserta,
  daftarPesertaHadirSesi,
  namaBerkasDaftarHadirPeserta,
} from './daftarHadirPesertaPdf.ts';
import type { AcaraDaftarHadir, BarisJamAbsensi } from './daftarHadirPesertaPdf.ts';
import type { PesertaRow } from '../types/kegiatanPanitia';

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

const acara: AcaraDaftarHadir = {
  nama: 'Workshop Kepengasuhan Pesantren',
  tanggal_mulai: '2026-12-13',
  tanggal_selesai: '2026-12-16',
  lokasi: 'Ponpes IC At-Tauhid',
};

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

const PESERTA = [
  peserta('p1', 'Khadijah', 'r1', 'MTA', 'Kelas 5'),
  peserta('p2', 'Aisyah Pertiwi', 'r1', 'SMPITA', 'Kelas 8'),
  peserta('p3', 'Fatimah Azzahra', 'r2', 'PPAK', 'Kelas 6'),
  peserta('p4', 'Zulkifli', 'r2', 'MTA', 'Kelas 7'),
  peserta('p5', 'Ahmad Fauzi', '', 'SMPITA', 'Kelas 9'),
];

const absensi: BarisJamAbsensi[] = [
  { peserta_id: 'p1', tanggal: '2026-12-14', jam_pagi: '07:45', jam_siang: '', jam_pulang: '' },
  { peserta_id: 'p2', tanggal: '2026-12-14', jam_pagi: '08:02', jam_siang: '13:10', jam_pulang: '17:05' },
  { peserta_id: 'p3', tanggal: '2026-12-14', jam_pagi: '', jam_siang: '13:30', jam_pulang: '' },
  { peserta_id: 'p4', tanggal: '2026-12-13', jam_pagi: '07:30', jam_siang: '', jam_pulang: '' },
  { peserta_id: 'p5', tanggal: '2026-12-14', jam_pagi: '07:50', jam_siang: '', jam_pulang: '' },
];

const RUANG = [
  { id: 'r1', nama: 'Ruang 01' },
  { id: 'r2', nama: 'Ruang 02' },
];

const KODE = new Map<string, string>([
  ['p1', 'WKP-D001'],
  ['p2', 'WKP-D002'],
]);

cek(
  'peserta hadir sesi pagi tanggal 14',
  daftarPesertaHadirSesi(PESERTA, absensi, '2026-12-14', 'pagi').map(row => row.id),
  ['p5', 'p2', 'p1'],
);
cek(
  'peserta hadir sesi siang tanggal 14',
  daftarPesertaHadirSesi(PESERTA, absensi, '2026-12-14', 'siang').map(row => row.id),
  ['p2', 'p3'],
);
cek(
  'tanggal lain tidak ikut sesi pagi 14',
  daftarPesertaHadirSesi(PESERTA, absensi, '2026-12-14', 'pagi').some(row => row.id === 'p4'),
  false,
);
cek(
  'tanggal 13 hanya p4',
  daftarPesertaHadirSesi(PESERTA, absensi, '2026-12-13', 'pagi').map(row => row.id),
  ['p4'],
);

const hasil = buatPdfDaftarHadirPeserta({
  event: acara,
  peserta: PESERTA,
  absensi,
  ruang: RUANG,
  kodeByPeserta: KODE,
  tanggal: '2026-12-14',
  sesi: 'pagi',
  tanggalCetak: '2026-12-14',
});
const teks = teksSemua(hasil);
const h1 = teksHalaman(hasil, 1);

cek('ukuran: lebar A4 210 mm', Math.round(hasil.internal.pageSize.getWidth()), 210);
cek('ukuran: tinggi A4 297 mm', Math.round(hasil.internal.pageSize.getHeight()), 297);
cek('satu halaman untuk 3 peserta', hasil.getNumberOfPages(), 1);
cek('judul dokumen', h1.includes('DAFTAR HADIR PESERTA'), true);
cek('nama acara', h1.includes('Workshop Kepengasuhan Pesantren'), true);
cek('tanggal acara', h1.includes('16 Desember 2026'), true);
cek('lokasi acara', h1.includes('Ponpes IC At-Tauhid'), true);
cek('tanggal absensi', h1.includes('Senin, 14 Desember 2026'), true);
cek('label sesi dan jendela', h1.includes('Masuk pagi (Sebelum 13.00 WIB)'), true);
cek('jumlah peserta hadir', h1.includes('3 peserta hadir'), true);
cek('tanggal cetak', h1.includes('Dicetak: Senin, 14 Desember 2026'), true);
cek(
  'kepala tabel lengkap',
  ['NO', 'NO. PESERTA', 'NAMA', 'LEMBAGA', 'RUANGAN', 'PAGI', 'SIANG', 'PULANG', 'TANDA TANGAN']
    .every(label => h1.includes(label)),
  true,
);
cek(
  'nama urut A–Z',
  h1.indexOf('Ahmad Fauzi') < h1.indexOf('Aisyah Pertiwi') && h1.indexOf('Aisyah Pertiwi') < h1.indexOf('Khadijah'),
  true,
);
cek('kode pendaftaran tercetak', h1.includes('WKP-D001'), true);
cek('kode fallback id tetap tercetak', h1.includes('ID P5'), true);
cek('lembaga dan unit tercetak', h1.includes('SMPITA · Kelas 8'), true);
cek('ruangan tercetak', h1.includes('Ruang 01'), true);
cek('ruangan peserta hadir lain tercetak di sesi siang', teksSemua(buatPdfDaftarHadirPeserta({
  event: acara,
  peserta: PESERTA,
  absensi,
  ruang: RUANG,
  tanggal: '2026-12-14',
  sesi: 'siang',
  tanggalCetak: '2026-12-14',
})).includes('Ruang 02'), true);
cek('jam sesi tercetak', h1.includes('07:45') && h1.includes('08:02') && h1.includes('13:10') && h1.includes('17:05'), true);
cek('peserta hanya sesi siang tidak ikut daftar pagi', h1.includes('Fatimah Azzahra'), false);
cek('peserta tanggal lain tidak ikut', h1.includes('Zulkifli'), false);
cek('kontak tidak tercetak', teks.includes('081234567890'), false);
cek('footer halaman', h1.includes('SiPAKSa iCentre'), true);
cek('nomor halaman', h1.includes('1 / 1'), true);

const siang = buatPdfDaftarHadirPeserta({
  event: acara,
  peserta: PESERTA,
  absensi,
  ruang: RUANG,
  kodeByPeserta: KODE,
  tanggal: '2026-12-14',
  sesi: 'siang',
  tanggalCetak: '2026-12-14',
});
const teksSiang = teksSemua(siang);
cek('sesi siang: label dan jumlah', teksSiang.includes('Masuk siang') && teksSiang.includes('2 peserta hadir'), true);
cek('sesi siang: Fatimah ikut', teksSiang.includes('Fatimah Azzahra'), true);
cek('sesi siang: Khadijah tidak ikut', teksSiang.includes('Khadijah'), false);

const kosong = buatPdfDaftarHadirPeserta({
  event: acara,
  peserta: PESERTA,
  absensi,
  tanggal: '2026-12-15',
  sesi: 'pulang',
  tanggalCetak: '2026-12-14',
});
const teksKosong = teksSemua(kosong);
cek('daftar kosong: pesan kosong', teksKosong.includes('Belum ada peserta hadir pada sesi ini.'), true);
cek('daftar kosong: jumlah 0', teksKosong.includes('0 peserta hadir'), true);
cek('daftar kosong: kepala tabel tetap ada', teksKosong.includes('TANDA TANGAN'), true);

const banyakPeserta = Array.from({ length: 90 }, (_, i) => peserta(
  `b${i}`,
  `Peserta ${String(i + 1).padStart(2, '0')}`,
  'r1',
  'MTA',
  'Kelas 5',
));
const banyakAbsensi: BarisJamAbsensi[] = banyakPeserta.map((row, i) => ({
  peserta_id: row.id,
  tanggal: '2026-12-14',
  jam_pagi: '07:30',
  jam_siang: '',
  jam_pulang: '',
}));
const panjang = buatPdfDaftarHadirPeserta({
  event: acara,
  peserta: banyakPeserta,
  absensi: banyakAbsensi,
  ruang: [RUANG[0]],
  tanggal: '2026-12-14',
  sesi: 'pagi',
  tanggalCetak: '2026-12-14',
});
const halamanPanjang = aliranHalaman(panjang).length;
cek('90 peserta memakai lebih dari satu halaman', halamanPanjang > 1, true);
cek('label (lanjutan) di halaman berikutnya', teksHalaman(panjang, 2).includes('DAFTAR HADIR PESERTA (lanjutan)'), true);
cek('kepala tabel diulang di halaman berikutnya', teksHalaman(panjang, 2).includes('NAMA'), true);
cek('nomor peserta terakhir tetap tercetak', teksSemua(panjang).includes('90'), true);
cek('footer nomor halaman akhir', teksHalaman(panjang, halamanPanjang).includes(`${halamanPanjang} / ${halamanPanjang}`), true);

cek(
  'nama berkas',
  namaBerkasDaftarHadirPeserta('acara uji/01', '2026-12-14', 123),
  'Daftar_Hadir_Peserta_acara_uji_01_2026_12_14_123.pdf',
);

if (failures > 0) {
  console.error(`\n${failures} cek daftar-hadir-pdf GAGAL`);
  process.exit(1);
}
console.log('\nsemua cek daftar-hadir-pdf lolos');
