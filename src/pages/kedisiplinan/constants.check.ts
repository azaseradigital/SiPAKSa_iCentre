/**
 * Cek: label opsi Status Rubrik tidak mengulang kode status (B0–B3, BT).
 * Jalankan: npm run check:kedisiplinan-label
 */
import { OBS_STATUS_LABEL, OBS_STATUS_ORDER, labelOpsiStatusRubrik } from './constants.ts';

let gagal = 0;
const cek = (label: string, aktual: unknown, harapan: unknown) => {
  const a = JSON.stringify(aktual);
  const e = JSON.stringify(harapan);
  if (a !== e) {
    gagal++;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

cek('B0 tanpa kode ganda', labelOpsiStatusRubrik('B0'), 'Belum tampak');
cek('B1 tanpa kode ganda', labelOpsiStatusRubrik('B1'), 'Dengan bantuan');
cek('B2 tanpa kode ganda', labelOpsiStatusRubrik('B2'), 'Mulai mandiri');
cek('B3 tanpa kode ganda', labelOpsiStatusRubrik('B3'), 'Mandiri & konsisten');
cek('BT tanpa kode ganda', labelOpsiStatusRubrik('BT'), 'Bukti belum cukup');
cek(
  'semua label memakai awalan kode + em dash',
  OBS_STATUS_ORDER.every(s => OBS_STATUS_LABEL[s].startsWith(`${s} — `)),
  true,
);
cek(
  'hasil tidak mengandung kode status',
  OBS_STATUS_ORDER.every(s => !/^[A-Z0-9]+\s—\s/.test(labelOpsiStatusRubrik(s))),
  true,
);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek label Status Rubrik lulus.');
