/**
 * Cek: kunci tautan wali (NIK polos, nis_*, id bertitik) diresolusi ke
 * `students.id` kanonik, tanpa tabrakan antar santri dan tanpa menghapus kunci
 * yang belum bisa diresolusi.
 * Jalankan: npm run check:santri-link
 */
import { cocokKunciSantri, siswaTertaut, susunKunciTertaut, varianKunciTautan } from './santriLink.ts';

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

const azril = {
  id: '24.01.005',
  id_santri: '24.01.005',
  nis: '3185302248',
  nisn: '0091234567',
  nik: '1901011805140001',
};
const hanifah = {
  id: '24.01.006',
  id_santri: '24.01.006',
  nis: '3185302249',
  nisn: '0091234568',
  nik: '1901011805140002',
};
const santri = [azril, hanifah];

// 1. Bentuk kunci yang lazim di profil lama maupun baru.
cek('nis_ berprefiks', cocokKunciSantri('nis_3185302248', azril), true);
cek('NIK polos', cocokKunciSantri('1901011805140001', azril), true);
cek('id bertitik', cocokKunciSantri('24.01.005', azril), true);
cek('NISN', cocokKunciSantri('0091234567', azril), true);
cek('id kanonik', cocokKunciSantri('24.01.005', azril), true);

// 2. Tidak salah sambung ke saudara.
cek('NIK kakak tidak cocok adik', cocokKunciSantri('1901011805140001', hanifah), false);

// 3. Sisa impor dan kunci HP tidak mengklaim santri.
cek('kunci "null" diabaikan', varianKunciTautan('null'), []);
cek('kunci kosong diabaikan', varianKunciTautan(''), []);
cek('nomor HP bukan identitas santri', cocokKunciSantri('081234567890', azril), false);

// 4. Resolusi daftar mengikuti urutan kunci profil dan membuang duplikat.
const tertaut = siswaTertaut(['1901011805140002', 'nis_3185302248', '24.01.005'], santri);
cek('urutan mengikuti kunci profil', tertaut.map((s) => s.id), ['24.01.006', '24.01.005']);

// 5. Kartu hantu: kunci tanpa baris santri tidak menghasilkan anak, dan dua kunci
//    untuk anak yang sama (kanonik + warisan) tidak tampil dobel.
cek(
  'kunci hantu diabaikan',
  siswaTertaut(['nis_9999999999', '081234567890', '1901011805140001'], santri).map((s) => s.id),
  ['24.01.005']
);
cek(
  'dua kunci satu anak tidak dobel',
  siswaTertaut(['24.01.005', 'nis_3185302248', '0091234567'], santri).map((s) => s.id),
  ['24.01.005']
);

// 6. Penyusunan ulang: kanonik dulu, kunci tak dikenal tetap disimpan.
const disusun = susunKunciTertaut(
  ['1901011805140001', '081234567890', '24.01.006'],
  siswaTertaut(['1901011805140001', '24.01.006'], santri)
);
cek('kanonik lebih dulu + sisa dipertahankan', disusun, ['24.01.005', '24.01.006', '081234567890']);

// 7. Profil tanpa kunci yang bisa diresolusi tidak menghapus apa pun.
const tanpaHasil = susunKunciTertaut(['081234567890'], []);
cek('tanpa resolusi mempertahankan kunci', tanpaHasil, ['081234567890']);

if (failures > 0) {
  throw new Error(`${failures} cek santri-link gagal`);
}
console.log('\nSemua cek santri-link lolos');
