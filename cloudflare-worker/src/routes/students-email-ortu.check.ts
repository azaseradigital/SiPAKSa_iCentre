/**
 * Cek: email ortu dari pendaftaran Hijrah (`students.emailOrtu`) ikut keluar
 * pada baris santri untuk wali, tetapi tidak untuk pembaca mesin (x-api-key).
 * Jalankan: npm run check:email-ortu-santri
 */
import { rowToStudent, redaksiWali, redaksiMesin } from './students.ts';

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

const baris = {
  id: 'mta_1',
  nama: 'Santri Uji',
  kelas: '4',
  tingkat: 'MTA',
  dormitory: 'Non Asrama',
  points: 0,
  status: 'Aktif',
  nik: '1901010709100004',
  hpOrtu: '081234567890',
  emailOrtu: 'ortu@gmail.com',
};

const santri = rowToStudent(baris);
cek('rowToStudent memetakan emailOrtu', santri.emailOrtu, 'ortu@gmail.com');
cek('emailOrtu null bila kolom kosong', rowToStudent({ ...baris, emailOrtu: null }).emailOrtu, null);

const untukWali = redaksiWali(santri);
cek('wali tetap menerima emailOrtu', untukWali.emailOrtu, 'ortu@gmail.com');
cek('wali tetap tanpa NIK', untukWali.nik, null);

const untukMesin = redaksiMesin(santri);
cek('pembaca mesin tidak menerima emailOrtu', untukMesin.emailOrtu, null);
cek('pembaca mesin tetap menerima id_santri', 'id_santri' in untukMesin, true);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lolos');
