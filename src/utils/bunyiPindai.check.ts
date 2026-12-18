/**
 * Cek: pola nada umpan balik pemindaian.
 * Jalankan: npm run check:bunyi-pindai
 */
import {
  GETAR_PINDAI,
  JENIS_GELOMBANG,
  NADA_PINDAI,
  PUNCAK_GAIN,
  putarNadaPindai,
} from './bunyiPindai.ts';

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

cek('berhasil satu nada', NADA_PINDAI.berhasil.length, 1);
cek('ganda dua nada', NADA_PINDAI.ganda.length, 2);
cek('gagal satu nada', NADA_PINDAI.gagal.length, 1);
cek('berhasil lebih tinggi dari ganda', NADA_PINDAI.berhasil[0].frekuensi > NADA_PINDAI.ganda[0].frekuensi, true);
cek('gagal paling rendah', NADA_PINDAI.gagal[0].frekuensi < NADA_PINDAI.ganda[0].frekuensi, true);
cek('durasi positif', Object.values(NADA_PINDAI).flat().every(nada => nada.durasi > 0), true);
cek('nada ganda tidak tumpang tindih', NADA_PINDAI.ganda[1].mulai >= NADA_PINDAI.ganda[0].mulai + NADA_PINDAI.ganda[0].durasi, true);
cek('pola getar berbeda per hasil', new Set(Object.values(GETAR_PINDAI).map(pola => JSON.stringify(pola))).size, 3);
cek('getar ganda berupa pola', Array.isArray(GETAR_PINDAI.ganda), true);
cek('gelombang square agar menembus suara luar', JENIS_GELOMBANG, 'square');
cek('puncak gain cukup keras', PUNCAK_GAIN >= 0.6 && PUNCAK_GAIN <= 0.9, true);
cek('nada berhasil minimal 0,15 dtk', NADA_PINDAI.berhasil[0].durasi >= 0.15, true);

// Node tidak punya AudioContext; pemutaran harus gagal senyap, bukan melempar.
let melempar = false;
try {
  putarNadaPindai('berhasil');
  putarNadaPindai('ganda');
  putarNadaPindai('gagal');
} catch {
  melempar = true;
}
cek('pemutaran aman tanpa audio', melempar, false);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek bunyi pindai lolos');
