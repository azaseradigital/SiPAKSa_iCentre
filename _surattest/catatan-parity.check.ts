import { readFileSync } from 'node:fs';
import { bersihkanCatatanAlamat } from '../src/services/spmbService';

const raw = JSON.parse(readFileSync('C:/Users/Asus/sipaksa icentre/catatan-parity.json', 'utf8'));
const rows: any[] = (Array.isArray(raw) ? raw[0] : raw).results;

let cocok = 0;
const beda: string[] = [];
let adaBarisWhitespaceSaja = 0;

for (const r of rows) {
  const asli: string = r.catatan_penguji;
  if (asli.split('\n').some((l: string, i: number) => i > 0 && l !== l.trim() && l.trim() === '')) adaBarisWhitespaceSaja++;
  const js = bersihkanCatatanAlamat(asli);
  const sql = String(r.sql_catatan ?? '');
  if (js === sql) cocok++;
  else beda.push(`${r.no_tes}: JS=${JSON.stringify(js)} SQL=${JSON.stringify(sql)}`);

  // alamat hasil SQL harus non-kosong dan tetap memuat potongan awal catatan lama
  const addr = String(r.sql_alamat ?? '');
  if (addr.length < 3) beda.push(`${r.no_tes}: alamat terlalu pendek (${JSON.stringify(addr)})`);
  if (!asli.startsWith('Alamat: ' + addr.slice(0, 10))) beda.push(`${r.no_tes}: alamat SQL tidak cocok dengan awalan: ${JSON.stringify(addr.slice(0, 20))}`);
}

console.log(`baris diekspor: ${rows.length}`);
console.log(`baris dengan baris kosong berisi spasi: ${adaBarisWhitespaceSaja}`);
console.log(`JS == SQL: ${cocok}/${rows.length}`);
if (beda.length) {
  console.log('PERBEDAAN:');
  beda.forEach(b => console.log('  ' + b));
  process.exit(1);
}
console.log('PARITAS PENUH — ekspresi SQL sama dengan aturan tampilan klien');
