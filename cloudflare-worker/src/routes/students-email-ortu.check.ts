/**
 * Cek: email ortu dari pendaftaran Hijrah (`students.emailOrtu`) ikut keluar
 * pada baris santri untuk wali, tetapi tidak untuk pembaca mesin (x-api-key).
 * Jalankan: npm run check:email-ortu-santri
 */
import { rowToStudent, redaksiWali, redaksiMesin, redaksiMootabaah } from './students.ts';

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
  namaHalaqah: 'Halaqah Uji',
  guruHalaqah: 'Ust. Uji',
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

const untukMootabaah = redaksiMootabaah(santri);
cek('pembaca mootabaah menerima nik', untukMootabaah.nik, '1901010709100004');
cek('pembaca mootabaah menerima hpOrtu', untukMootabaah.hpOrtu, '081234567890');
cek('pembaca mootabaah tidak menerima emailOrtu', untukMootabaah.emailOrtu, null);
cek('pembaca mootabaah tidak menerima nfcUid', untukMootabaah.nfcUid, null);
cek('pembaca mootabaah tetap menerima id_santri', 'id_santri' in untukMootabaah, true);
cek('pembaca mootabaah menerima namaHalaqah & guruHalaqah', [untukMootabaah.namaHalaqah, untukMootabaah.guruHalaqah], ['Halaqah Uji', 'Ust. Uji']);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lolos');
