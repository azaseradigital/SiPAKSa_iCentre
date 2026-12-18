import { readFileSync } from 'node:fs';
import { bersihkanCatatanAlamat } from '../src/services/spmbService';

const raw = JSON.parse(readFileSync('C:/Users/Asus/sipaksa icentre/catatan-parity.json', 'utf8'));
const rows: any[] = (Array.isArray(raw) ? raw[0] : raw).results;

let cocok = 0;
const masalah: string[] = [];

for (const r of rows) {
  const asli: string = r.catatan_penguji;
  const js = bersihkanCatatanAlamat(asli);
  const sql = String(r.sql_catatan ?? '');
  if (js === sql) cocok++;
  else masalah.push(`${r.no_tes}: JS=${JSON.stringify(js)} SQL=${JSON.stringify(sql)}`);
  const addr = String(r.sql_alamat ?? '');
  if (addr.length < 3) masalah.push(`${r.no_tes}: alamat hasil SQL terlalu pendek (${JSON.stringify(addr)})`);
  if (!asli.startsWith('Alamat: ')) masalah.push(`${r.no_tes}: awalan bukan 'Alamat: '`);
  if (addr !== asli.slice(8).split('\n\n')[0].replace(/[ \n\t]+$/, ''))
    masalah.push(`${r.no_tes}: alamat SQL != potongan JS (${JSON.stringify(addr.slice(0, 30))})`);
}

const tersisa = rows.filter(r => String(r.sql_catatan ?? '') !== '').length;
console.log(`baris diperiksa       : ${rows.length}`);
console.log(`JS == SQL (catatan)   : ${cocok}`);
console.log(`catatan sejati tersisa: ${tersisa}`);
console.log(`jadi kosong           : ${rows.length - tersisa}`);
if (masalah.length) {
  console.log('MASALAH:');
  masalah.slice(0, 12).forEach(m => console.log('  ' + m));
  process.exit(1);
}
console.log('PARITAS PENUH — ekspresi pembersihan sama dengan aturan tampilan klien');
