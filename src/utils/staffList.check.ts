/**
 * Cek: helper tampilan daftar staf.
 * Jalankan: npm run check:staff-list
 */
import { lembagaSingkat, inisialStaf, hitungHalaman } from './staffList.ts';

let failures = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${label}`);
  }
};

// ── Lembaga singkat ──────────────────────────────────────────────────────────
cek('SDITA jadi SD', lembagaSingkat('SDITA') === 'SD');
cek('SMPITA jadi SMP', lembagaSingkat('SMPITA') === 'SMP');
cek('SMAITA jadi SMA', lembagaSingkat('SMAITA') === 'SMA');
cek('MTA tetap MTA', lembagaSingkat('MTA') === 'MTA');
cek('PONDOK jadi Pondok', lembagaSingkat('PONDOK') === 'Pondok');
cek('Yayasan tetap', lembagaSingkat('Yayasan') === 'Yayasan');
cek('gabungan dipetakan per bagian',
  lembagaSingkat('PONDOK, SMAITA, SMPITA') === 'Pondok, SMA, SMP');
cek('kosong jadi strip', lembagaSingkat('') === '-' && lembagaSingkat(null) === '-');
cek('nilai tak dikenal dipertahankan', lembagaSingkat('Unit Baru') === 'Unit Baru');

// ── Inisial avatar ───────────────────────────────────────────────────────────
cek('inisial Nur Azizah = N', inisialStaf('Nur Azizah') === 'N');
cek('inisial melewati spasi/tanda baca', inisialStaf('  dr. Ahmad') === 'D');
cek('inisial kosong = ?', inisialStaf('') === '?' && inisialStaf(null) === '?');

// ── Pagination ───────────────────────────────────────────────────────────────
const satu = hitungHalaman(1, 1, 25);
cek('1 data: halaman 1/1, rentang 1-1',
  satu.currentPage === 1 && satu.totalPages === 1 && satu.mulai === 1 && satu.akhir === 1);
const dua = hitungHalaman(51, 2, 25);
cek('halaman tengah 26-50',
  dua.currentPage === 2 && dua.totalPages === 3 && dua.mulai === 26 && dua.akhir === 50);
const akhir = hitungHalaman(51, 3, 25);
cek('halaman terakhir 51-51',
  akhir.currentPage === 3 && akhir.totalPages === 3 && akhir.mulai === 51 && akhir.akhir === 51);
const lewat = hitungHalaman(51, 99, 25);
cek('halaman melewati batas dijepit ke halaman terakhir', lewat.currentPage === 3);
const nol = hitungHalaman(0, 1, 25);
cek('0 data: halaman 1/1, rentang 0-0',
  nol.currentPage === 1 && nol.totalPages === 1 && nol.mulai === 0 && nol.akhir === 0);
const negatif = hitungHalaman(10, -4, 25);
cek('halaman negatif dijepit ke 1', negatif.currentPage === 1 && negatif.mulai === 1);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek util daftar staf lulus');
