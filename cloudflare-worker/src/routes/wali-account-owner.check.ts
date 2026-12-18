/**
 * Cek: pemilihan akun wali keluarga berdasarkan identitas anak.
 * Jalankan: npm run check:wali-akun
 */
import { pilihAkunPemilik, akunUtamaWali, pilihAkunLoginWali } from './wali-account-owner.ts';

let failures = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    failures++;
    console.error(`FAIL  ${label}`);
  }
};

const adik = {
  id: 'uid-adik-001',
  nama: 'Adik',
  id_santri: '2627.03.0001',
  nis: '3181875207',
  nisn: '3181875208',
  nik: '',
};
const kakak = {
  id: 'uid-kakak-002',
  nama: 'Sumayyah Aafiyah',
  id_santri: '2526.03.0007',
  nis: '3181873001',
  nisn: '3181873002',
  nik: '1902123456780001',
};

const akunKakak = { email: '2526030007@ortu.icentre.id', uid: 'uid-akun-kakak' };
const akunAdik = { email: '2627030001@ortu.icentre.id', uid: 'uid-akun-adik' };

const hasilKakak = pilihAkunPemilik([adik, kakak], [akunKakak]);
cek('akun kakak dipasangkan ke anak pemilik', hasilKakak?.anak?.nama === 'Sumayyah Aafiyah');
cek('uid akun ikut dikembalikan', hasilKakak?.akun.uid === 'uid-akun-kakak');

const hasilAdik = pilihAkunPemilik([adik, kakak], [akunAdik]);
cek('akun adik dipasangkan ke anak yang datanya diketik', hasilAdik?.anak?.nama === 'Adik');

const hasilNis = pilihAkunPemilik([adik, kakak], [{ email: '3181873001@ortu.icentre.id', uid: 'u' }]);
cek('email berbasis NIS juga dikenali', hasilNis?.anak?.nama === 'Sumayyah Aafiyah');

const hasilNisn = pilihAkunPemilik([adik, kakak], [{ email: '3181875208@ortu.icentre.id', uid: 'u' }]);
cek('email berbasis NISN juga dikenali', hasilNisn?.anak?.nama === 'Adik');

const hasilNik = pilihAkunPemilik([adik, kakak], [{ email: '1902123456780001@ortu.icentre.id', uid: 'u' }]);
cek('email warisan berbasis NIK dikenali', hasilNik?.anak?.nama === 'Sumayyah Aafiyah');

const hasilHp = pilihAkunPemilik([adik, kakak], [{ email: '085273841848@ortu.icentre.id', uid: 'u' }]);
cek('akun lama berbasis nomor HP tidak dipaksakan ke satu anak', hasilHp === null);

cek('akun tanpa uid dilewati', pilihAkunPemilik([adik], [{ email: '2627030001@ortu.icentre.id', uid: '' }]) === null);
cek('daftar akun kosong aman', pilihAkunPemilik([adik], []) === null);
cek('daftar anak kosong aman', pilihAkunPemilik([], [akunAdik]) === null);

const utama = akunUtamaWali([
  { email: 'wali@gmail.com', uid: 'google' },
  { email: '085273841848@ortu.icentre.id', uid: 'hp' },
]);
cek('akun Google tidak dipakai untuk custom token', utama?.uid === 'hp');
cek('akun utama null bila hanya Google', akunUtamaWali([{ email: 'wali@gmail.com', uid: 'google' }]) === null);

const loginOrtu = pilihAkunLoginWali(
  [adik, kakak],
  [
    { email: 'wali@gmail.com', uid: 'google' },
    { email: '2526030007@ortu.icentre.id', uid: 'uid-akun-kakak' },
  ]
);
cek('login manual mengutamakan akun @ortu', loginOrtu?.akun.uid === 'uid-akun-kakak');

const loginGoogleSaja = pilihAkunLoginWali([adik], [{ email: 'wali@gmail.com', uid: 'google' }]);
cek('login manual tetap memakai akun Google tertaut', loginGoogleSaja?.akun.uid === 'google');
cek('akun Google tanpa uid dilewati', pilihAkunLoginWali([adik], [{ email: 'wali@gmail.com', uid: '' }]) === null);
cek('keluarga tanpa akun tertaut -> null', pilihAkunLoginWali([adik], []) === null);

if (failures) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek pemilik akun wali lulus');
