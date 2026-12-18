/**
 * Cek: normalisasi email ortu dari pendaftaran Hijrah.
 * Jalankan: npm run check:email-ortu
 */
import { emailOrtuTercatat, emailOrtuUtama } from './email-ortu.ts';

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

cek('email tunggal dinormalkan huruf kecil', emailOrtuUtama('  Budi.Santoso@Gmail.COM '), 'budi.santoso@gmail.com');
cek('beberapa email dipisah koma', emailOrtuTercatat('a@yahoo.com, b@gmail.com'), ['a@yahoo.com', 'b@gmail.com']);
cek('beberapa email dipisah spasi/;', emailOrtuTercatat('a@yahoo.com; b@gmail.com c@icloud.com'), ['a@yahoo.com', 'b@gmail.com', 'c@icloud.com']);
cek('awalan mailto dibuang', emailOrtuUtama('mailto:Ibu@Gmail.com'), 'ibu@gmail.com');
cek('email duplikat dihapus', emailOrtuTercatat('A@gmail.com a@gmail.com'), ['a@gmail.com']);
cek('kosong/null tidak menghasilkan email', emailOrtuTercatat(null), []);
cek('teks bukan email diabaikan', emailOrtuTercatat('- ; tidak ada ; 08123456789'), []);
cek('email tanpa TLD diabaikan', emailOrtuTercatat('budi@gmail'), []);
cek('domain virtual internal ditolak', emailOrtuTercatat('2627030001@ortu.icentre.id'), []);
cek('domain icentre.id ditolak', emailOrtuTercatat('guru@icentre.id'), []);
cek('campuran sah dan virtual menyisakan yang sah', emailOrtuTercatat('x@ortu.icentre.id, ortu@gmail.com'), ['ortu@gmail.com']);
cek('email utama null bila tidak sah', emailOrtuUtama('bukan-email'), null);

if (gagal > 0) {
  console.error(`\n${gagal} cek GAGAL`);
  process.exit(1);
}
console.log('\nSemua cek email ortu lulus.');
