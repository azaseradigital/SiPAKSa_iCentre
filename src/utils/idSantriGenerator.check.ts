/**
 * Cek: kode lembaga 05 (TKTA) pada generator ID Santri frontend & Worker.
 * Jalankan: npm run check:id-santri
 */
import {
  getLembagaCode as getKodeFrontend,
  parseIdSantri,
  generateNextIdSantri,
} from './idSantriGenerator.ts';
import {
  getLembagaCode as getKodeWorker,
  buildIdSantriPrefix,
  generateNextIdSantri as generateWorker,
  idSantriDariHijrah,
} from '../../cloudflare-worker/src/lib/id-santri.ts';

let gagal = 0;
const cek = (label: string, aktual: unknown, harapan: unknown) => {
  const a = JSON.stringify(aktual);
  const e = JSON.stringify(harapan);
  if (a !== e) {
    gagal += 1;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

for (const [kode, label] of [['SDITA', 'SDITA'], ['SMPITA', 'SMPITA'], ['SMAITA', 'SMAITA'], ['MTA', 'MTA'], ['TKTA', 'TKTA'], ['TK', 'TK']] as const) {
  cek(`frontend ${label} terpetakan`, getKodeFrontend(kode), kode === 'TKTA' || kode === 'TK' ? '05' : { SDITA: '01', SMPITA: '02', SMAITA: '03', MTA: '04' }[kode as 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA']);
  cek(`worker ${label} terpetakan`, getKodeWorker(kode), kode === 'TKTA' || kode === 'TK' ? '05' : { SDITA: '01', SMPITA: '02', SMAITA: '03', MTA: '04' }[kode as 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA']);
}

cek('frontend TKTA -> 05', getKodeFrontend('TKTA'), '05');
cek('frontend TK -> 05', getKodeFrontend('TK'), '05');
cek('frontend kosong tetap default SDITA 01', getKodeFrontend(''), '01');
cek('worker TKTA -> 05', getKodeWorker('TKTA'), '05');
cek('worker TK -> 05', getKodeWorker('TK'), '05');
cek('worker kosong tetap default SDITA 01', getKodeWorker(''), '01');

cek('parse ID TKTA mengenal nama lembaga', parseIdSantri('25.05.153')?.namaLembaga, 'TKTA');
cek('prefix worker TKTA memakai 05', buildIdSantriPrefix({ tingkat: 'TKTA', kelas: 'TK A2', angkatan: '2025' }), '25.05.');
cek('prefix worker SDITA tidak regresi', buildIdSantriPrefix({ tingkat: 'SDITA', kelas: '2B', angkatan: '2025' }), '25.01.');

cek(
  'generate ID berikutnya untuk TKTA melanjutkan nomor 05',
  generateNextIdSantri({ tingkat: 'TKTA', kelas: 'TK A2', angkatan: '2025' }, [{ id_santri: '25.05.153' }], 2026),
  '25.05.154'
);
cek(
  'generate ID worker TKTA melanjutkan nomor 05',
  generateWorker({ tingkat: 'TKTA', kelas: 'TK A2', angkatan: '2025' }, ['25.05.153'], 2026),
  '25.05.154'
);
cek(
  'nomor 01 TK tidak lagi dipakai generator TKTA',
  generateNextIdSantri({ tingkat: 'TKTA', kelas: 'TK B1', angkatan: '2026' }, [{ id_santri: '25.01.153' }], 2026),
  '26.05.001'
);

cek('ID Hijrah valid dipakai apa adanya', idSantriDariHijrah('27.02.014'), '27.02.014');
cek('ID Hijrah berspasi dirapikan', idSantriDariHijrah(' 27.02.014 '), '27.02.014');
cek('ID Hijrah 4 digit dinormalkan', idSantriDariHijrah('27.02.0014'), '27.02.014');
cek('ID Hijrah null diabaikan', idSantriDariHijrah(null), null);
cek('ID Hijrah kosong diabaikan', idSantriDariHijrah(''), null);
cek('ID Hijrah bukan format diabaikan', idSantriDariHijrah('NISN'), null);

if (gagal > 0) {
  console.error(`\n${gagal} cek GAGAL`);
  process.exit(1);
}
console.log('\nSemua cek ID Santri lulus.');
