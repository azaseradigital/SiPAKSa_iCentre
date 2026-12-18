/**
 * Cek: deteksi format identitas & tanggal lahir login wali.
 * Jalankan: npm run check:format-login
 */
import {
  formatTanggalIndonesia,
  jenisIdentitasLogin,
  petunjukIdentitasSantri,
  petunjukTanggalLahirLogin,
} from './formatLoginSantri.ts';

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

cek('kosong -> kosong', jenisIdentitasLogin(''), 'kosong');
cek('ID Santri bertitik 26.03.025', jenisIdentitasLogin('26.03.025'), 'id_santri');
cek('ID Santri lama 22.04.004', jenisIdentitasLogin('22.04.004'), 'id_santri');
cek('ID Santri tanpa titik 2603025', jenisIdentitasLogin('2603025'), 'id_santri');
cek('NIS bertitik 2223.03.0029', jenisIdentitasLogin('2223.03.0029'), 'nis');
cek('NISN 10 digit 0114621862', jenisIdentitasLogin('0114621862'), 'nisn');
cek('HP 081234567890', jenisIdentitasLogin('081234567890'), 'hp');
cek('HP +62 812-3456-7890', jenisIdentitasLogin('+62 812-3456-7890'), 'hp');
cek('ketikan sebagian 26.03 -> proses', jenisIdentitasLogin('26.03'), 'proses');
cek('ketikan sebagian 0812 -> proses', jenisIdentitasLogin('0812'), 'proses');
cek('huruf -> tidak_dikenal', jenisIdentitasLogin('abc'), 'tidak_dikenal');
cek('11 digit acak -> tidak_dikenal', jenisIdentitasLogin('12345678901'), 'tidak_dikenal');

cek('petunjuk ID Santri valid', petunjukIdentitasSantri('26.03.025').nada, 'valid');
cek('petunjuk NIS valid', petunjukIdentitasSantri('2223.03.0029').nada, 'valid');
cek('petunjuk NISN valid', petunjukIdentitasSantri('0114621862').nada, 'valid');
cek('petunjuk HP valid', petunjukIdentitasSantri('081234567890').nada, 'valid');
cek('petunjuk kosong netral', petunjukIdentitasSantri('').nada, 'netral');
cek('petunjuk huruf peringatan', petunjukIdentitasSantri('abc').nada, 'peringatan');
cek('petunjuk NISN menyebut 10 digit', petunjukIdentitasSantri('0114621862').pesan.includes('10 digit'), true);

cek('tanggal kosong netral', petunjukTanggalLahirLogin('').nada, 'netral');
cek('tanggal kosong menyebut 07092010', petunjukTanggalLahirLogin('').pesan.includes('07092010'), true);
cek('tanggal sebagian 07/09 netral', petunjukTanggalLahirLogin('07/09').nada, 'netral');
cek('tanggal lengkap valid', petunjukTanggalLahirLogin('07/09/2010').nada, 'valid');
cek('tanggal valid 7 September 2010', petunjukTanggalLahirLogin('07/09/2010').pesan.includes('7 September 2010'), true);
cek('31 Februari peringatan', petunjukTanggalLahirLogin('31/02/2010').nada, 'peringatan');
cek('bulan 13 peringatan', petunjukTanggalLahirLogin('07/13/2010').nada, 'peringatan');
cek('formatTanggalIndonesia 07/09/2010', formatTanggalIndonesia('07/09/2010'), '7 September 2010');
cek('formatTanggalIndonesia tanggal salah kosong', formatTanggalIndonesia('31/02/2010'), '');

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek format login lulus');
