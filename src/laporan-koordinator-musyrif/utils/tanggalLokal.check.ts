/**
 * Cek: kunci tanggal laporan musyrif memakai hari lokal (bukan UTC).
 * Jalankan: npm run check:tanggal-musyrif
 */
import { tanggalLokalIso, bulanLokalIso } from './tanggalLokal.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

// Pagi WIB (00:00–06:59) masih tanggal yang sama di lokal, meski UTC sudah mundur sehari.
const pagiWib = new Date(2026, 11, 18, 3, 30, 0);
cek('tanggal lokal pagi hari tidak mundur', tanggalLokalIso(pagiWib) === '2026-12-18');
cek('bulan lokal pagi hari sesuai', bulanLokalIso(pagiWib) === '2026-12');

const malam = new Date(2026, 0, 1, 23, 59, 0);
cek('tanggal lokal malam hari sesuai', tanggalLokalIso(malam) === '2026-01-01');
cek('bulan lokal awal tahun dua digit', bulanLokalIso(malam) === '2026-01');

cek('format yyyy-mm-dd', /^\d{4}-\d{2}-\d{2}$/.test(tanggalLokalIso(new Date(2026, 8, 5))));
cek('tanggal satu digit dipad', tanggalLokalIso(new Date(2026, 8, 5)) === '2026-09-05');

const takValid = new Date('bukan-tanggal');
cek('input tidak valid jatuh ke hari ini', /^\d{4}-\d{2}-\d{2}$/.test(tanggalLokalIso(takValid)));
cek('bulan dari string tanggal lokal', bulanLokalIso('2026-12-18') === '2026-12');

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');
