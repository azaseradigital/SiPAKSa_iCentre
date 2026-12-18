import { bacaDataCacheSantri, kepemilikanCacheBerubah, serialisasiCacheSantri } from './santriCacheScope.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) console.log(`ok    ${label}`);
  else { gagal++; console.error(`FAIL  ${label}`); }
};

cek('cache tanpa pemilik tidak dianggap milik akun mana pun', bacaDataCacheSantri('{"data":[{"id":"x"}]}', 'uid-a') === null);
cek('cache milik uid sama terbaca', JSON.stringify(bacaDataCacheSantri(serialisasiCacheSantri('uid-a', [{ id: 'x' }])!, 'uid-a')) === JSON.stringify([{ id: 'x' }]));
cek('cache milik uid lain ditolak', bacaDataCacheSantri(serialisasiCacheSantri('uid-a', [{ id: 'x' }])!, 'uid-b') === null);
cek('uid kosong tidak pernah membaca cache', bacaDataCacheSantri(serialisasiCacheSantri('uid-a', [{ id: 'x' }])!, '') === null);
cek('serialisasi uid kosong ditolak', serialisasiCacheSantri('', [{ id: 'x' }]) === null);
cek('serialisasi data kosong ditolak', serialisasiCacheSantri('uid-a', []) === null);
cek('JSON rusak ditolak', bacaDataCacheSantri('{rusak', 'uid-a') === null);
cek('entri tanpa data ditolak', bacaDataCacheSantri('{"uid":"uid-a","data":[]}', 'uid-a') === null);
cek('pemilik belum tercatat bukan perubahan', kepemilikanCacheBerubah(null, 'uid-a') === false);
cek('uid sama bukan perubahan', kepemilikanCacheBerubah('uid-a', 'uid-a') === false);
cek('uid berbeda dianggap perubahan', kepemilikanCacheBerubah('uid-a', 'uid-b') === true);

if (gagal) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek cakupan cache santri lulus');
