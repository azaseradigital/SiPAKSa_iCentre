/**
 * Cek: gerbang TTL login wali menerima tanggal tersimpan maupun turunan NIK.
 * Jalankan: npm run check:tanggal-lahir
 */
import { tanggalLahirCocokUntukWali } from '../lib/tanggal-lahir.ts';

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

// Yoanza: tanggal tersimpan salah (17 Juli), NIK & data ortu benar (17 Juni).
const yoanza = { tanggalLahir: '2011-07-17', nik: '1971011706110003' };
cek('TTL benar dari NIK tetap diterima walau tanggal tersimpan salah', tanggalLahirCocokUntukWali(yoanza, '17062011'), true);
cek('TTL dari tanggal tersimpan lama tetap diterima', tanggalLahirCocokUntukWali(yoanza, '17072011'), true);
cek('tanggal lain yang tidak cocok ditolak', tanggalLahirCocokUntukWali(yoanza, '17082011'), false);
cek('tanggal tersimpan yang benar cocok', tanggalLahirCocokUntukWali({ tanggalLahir: '17/06/2011' }, '17062011'), true);
cek('ISO dari input tanggal HTML cocok', tanggalLahirCocokUntukWali({ tanggalLahir: '2011-06-17' }, '17062011'), true);
cek('tanpa tanggal dan NIK ditolak', tanggalLahirCocokUntukWali({}, '17062011'), false);
cek('NIK tidak sah tidak meloloskan TTL', tanggalLahirCocokUntukWali({ tanggalLahir: null, nik: '123' }, '17062011'), false);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek TTL wali lulus');
