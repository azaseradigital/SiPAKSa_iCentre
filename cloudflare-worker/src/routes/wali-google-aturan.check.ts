/**
 * Cek: aturan tautan Google wali dan deteksi profil staf.
 * Jalankan: npm run check:wali-google
 */
import { bolehCatatTautanGoogle, profilWaliStaf, tokenPeranStaf } from './wali-google-aturan.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const dasar = {
  googleUid: 'google-uid-1',
  googleEmail: 'ortu@gmail.com',
  waliUid: 'wali-uid-keluarga',
  waliEmail: '2627030001@ortu.icentre.id',
};

cek('google wali + akun keluarga @ortu boleh dicatat', bolehCatatTautanGoogle(dasar));
cek('email wali huruf besar tetap dikenali', bolehCatatTautanGoogle({ ...dasar, waliEmail: '2627030001@ORTU.ICENTRE.ID' }));
cek('uid Google sama dengan akun wali tidak perlu dicatat', !bolehCatatTautanGoogle({ ...dasar, waliUid: 'google-uid-1' }));
cek('akun wali bukan @ortu tidak dicatat', !bolehCatatTautanGoogle({ ...dasar, waliEmail: 'ortu@gmail.com' }));
cek('google email kosong ditolak', !bolehCatatTautanGoogle({ ...dasar, googleEmail: '' }));
cek('google uid kosong ditolak', !bolehCatatTautanGoogle({ ...dasar, googleUid: '' }));
cek('akun Google staf tidak dipindah ke akun wali', !bolehCatatTautanGoogle({ ...dasar, googleStaf: true }));

cek('role guru dianggap staf', tokenPeranStaf('guru'));
cek('role super_admin dianggap staf', tokenPeranStaf('super_admin'));
cek('jabatan Kepala Sekolah dianggap staf', tokenPeranStaf('Kepala Sekolah'));
cek('jabatan Wali Santri bukan staf', !tokenPeranStaf('Wali Santri'));
cek('role ortu bukan staf', !tokenPeranStaf('ortu'));

cek('profil role guru terdeteksi staf', profilWaliStaf('guru', 'Wali Santri', null));
cek('profil jabatan hanya Wali Santri bukan staf', !profilWaliStaf('ortu', 'Wali Santri', '{"roles":["ortu"]}'));
cek('raw_json roles memuat guru terdeteksi staf', profilWaliStaf('', '', '{"roles":["ortu","guru_tahfidz"]}'));
cek('raw_json rusak tidak dianggap staf', !profilWaliStaf('', '', '{rusak'));

if (gagal > 0) {
  console.error(`\n${gagal} cek GAGAL`);
  process.exit(1);
}
console.log('\nSemua cek tautan Google wali lulus.');
