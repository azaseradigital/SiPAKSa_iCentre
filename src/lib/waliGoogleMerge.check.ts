/**
 * Cek: aturan penggabungan akun Google wali ke akun keluarga @ortu.
 * Jalankan: npm run check:wali-google-merge
 */
import {
  gabungIdSantri,
  harusPindahKeAkunKeluarga,
  isAkunKeluargaWali,
} from './waliGoogleMerge.ts';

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

const akunOrtu = { email: '1905012604180002@ortu.icentre.id', uid: 'uid-ortu' };

cek('akun @ortu dengan uid dikenali sebagai akun keluarga', isAkunKeluargaWali(akunOrtu), true);
cek('email Gmail bukan akun keluarga', isAkunKeluargaWali({ email: 'wali@gmail.com', uid: 'g' }), false);
cek('akun @ortu tanpa uid ditolak', isAkunKeluargaWali({ email: 'x@ortu.icentre.id', uid: '' }), false);
cek('akun null ditolak', isAkunKeluargaWali(null), false);

cek('Google baru + token + akun keluarga berbeda → pindah', harusPindahKeAkunKeluarga({
  currentUid: 'uid-google',
  loginToken: 'tok',
  akunTertaut: akunOrtu,
  hasStaffRole: false,
}), true);

cek('tanpa loginToken → tidak pindah', harusPindahKeAkunKeluarga({
  currentUid: 'uid-google',
  loginToken: '',
  akunTertaut: akunOrtu,
  hasStaffRole: false,
}), false);

cek('staf tidak boleh dipindah ke akun wali', harusPindahKeAkunKeluarga({
  currentUid: 'uid-guru',
  loginToken: 'tok',
  akunTertaut: akunOrtu,
  hasStaffRole: true,
}), false);

cek('uid sama (sudah akun keluarga) → tidak pindah', harusPindahKeAkunKeluarga({
  currentUid: 'uid-ortu',
  loginToken: 'tok',
  akunTertaut: akunOrtu,
  hasStaffRole: false,
}), false);

cek('akun tertaut Google lain → tidak pindah', harusPindahKeAkunKeluarga({
  currentUid: 'uid-google-baru',
  loginToken: 'tok',
  akunTertaut: { email: 'lain@gmail.com', uid: 'uid-google-lama' },
  hasStaffRole: false,
}), false);

cek('id hasil gabung: anak aktif dulu, duplikat dibuang', gabungIdSantri(
  'anak-2',
  ['anak-1', 'anak-2'],
  'anak-1',
  [{ id: 'anak-3' }, { id: 'anak-1' }],
  ['anak-4', '', null]
), ['anak-2', 'anak-1', 'anak-3', 'anak-4']);

cek('tanpa input lama tetap berisi anak aktif', gabungIdSantri('anak-1', undefined, null), ['anak-1']);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek wali Google merge lulus.');
