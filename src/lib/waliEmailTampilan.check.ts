/**
 * Cek: email akun yang ditampilkan di portal wali tidak memuat NIK/HP.
 * Jalankan: npm run check:email-tampilan-wali
 */
import { emailAkunUntukWali, emailAsliPertama, lokalVirtualSensitif } from './waliEmailTampilan.ts';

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

cek('NIK 16 digit terdeteksi sensitif', lokalVirtualSensitif('1901010709100004'), true);
cek('HP 08… terdeteksi sensitif', lokalVirtualSensitif('081234567890'), true);
cek('HP 628… terdeteksi sensitif', lokalVirtualSensitif('6281234567890'), true);
cek('HP tanpa nol depan terdeteksi sensitif', lokalVirtualSensitif('812345678901'), true);
cek('HP berawalan +62 terdeteksi sensitif', lokalVirtualSensitif('+628123456789'), true);
cek('HP gabung 24 digit terdeteksi sensitif', lokalVirtualSensitif('082170628314081367547342'), true);
cek('notasi ilmiah rusak terdeteksi sensitif', lokalVirtualSensitif('3.17e+15'), true);
cek('ID Santri kanonik 7 digit bukan sensitif', lokalVirtualSensitif('2204004'), false);
cek('ID Santri numerik 10 digit bukan sensitif', lokalVirtualSensitif('3175172162'), false);
cek('lokal kosong bukan sensitif', lokalVirtualSensitif(''), false);

cek('email asli dari Hijrah tunggal', emailAsliPertama('Ortu@gmail.com'), 'ortu@gmail.com');
cek('email asli dari Hijrah dengan mailto', emailAsliPertama('mailto:Ibu@Gmail.com'), 'ibu@gmail.com');
cek('email asli pertama dari beberapa alamat', emailAsliPertama(['', 'a@yahoo.com, b@gmail.com']), 'a@yahoo.com');
cek('email virtual internal ditolak', emailAsliPertama('1901010709100004@ortu.icentre.id'), '');
cek('email tidak sah ditolak', emailAsliPertama('bukan-email'), '');

cek('akun NIK@ortu + email Hijrah → tampil email Hijrah', emailAkunUntukWali({
  emailAkun: '1901010709100004@ortu.icentre.id',
  emailOrtu: ['ayah.rofi@gmail.com'],
}), 'ayah.rofi@gmail.com');
cek('akun HP@ortu + email Hijrah → tampil email Hijrah', emailAkunUntukWali({
  emailAkun: '081234567890@ortu.icentre.id',
  emailOrtu: ['ibu@gmail.com'],
}), 'ibu@gmail.com');
cek('akun NIK@ortu tanpa email Hijrah → disembunyikan', emailAkunUntukWali({
  emailAkun: '1901010709100004@ortu.icentre.id',
  emailOrtu: [],
}), '');
cek('akun HP@ortu tanpa email Hijrah → disembunyikan', emailAkunUntukWali({
  emailAkun: '081234567890@ortu.icentre.id',
}), '');
cek('akun NIK@ortu + email Hijrah virtual → tetap disembunyikan', emailAkunUntukWali({
  emailAkun: '1901010709100004@ortu.icentre.id',
  emailOrtu: ['2607030001@ortu.icentre.id'],
}), '');
cek('akun Google → email akun tetap tampil', emailAkunUntukWali({
  emailAkun: 'wali@gmail.com',
  emailOrtu: ['lain@gmail.com'],
}), 'wali@gmail.com');
cek('akun kanonik ID Santri → tetap tampil', emailAkunUntukWali({
  emailAkun: '2204004@ortu.icentre.id',
  emailOrtu: [],
}), '2204004@ortu.icentre.id');
cek('akun kanonik ID Santri + email Hijrah → utamakan email Hijrah', emailAkunUntukWali({
  emailAkun: '2204004@ortu.icentre.id',
  emailOrtu: ['ortu@gmail.com'],
}), 'ortu@gmail.com');
cek('email akun kosong → kosong', emailAkunUntukWali({ emailAkun: '', emailOrtu: [] }), '');

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lolos');
