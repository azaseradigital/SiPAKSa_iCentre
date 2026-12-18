import { readFileSync } from 'node:fs';
import { calculateKelulusan } from '../src/services/spmbService';

const rows: any[] = (JSON.parse(readFileSync('C:/Users/Asus/sipaksa icentre/nilai-verify-src.json', 'utf8')) as any[])[0].results;

let cocok = 0;
const masalah: string[] = [];
let dinilai = 0;

for (const r of rows) {
  const anak = JSON.parse(r.penilaian_anak_json || '{}');
  const ortu = JSON.parse(r.penilaian_ortu_json || '{}');
  const math = Number(r.math_correct) || 0;
  const hafalan = Number(r.hafalan_benar) || 0;
  if (r.lembaga === 'SDITA') {
    const e = calculateKelulusan(anak, ortu, math, hafalan, r.lembaga, 15);
    if (Math.round(e.finalScore) !== Number(r.nilai_akhir)) masalah.push(`${r.no_tes} (SD/TK): tersimpan ${r.nilai_akhir}, rumus ${Math.round(e.finalScore)}`);
    else cocok++;
    continue;
  }
  dinilai++;
  const target = Number(r.min_target) || 15;
  const e = calculateKelulusan(anak, ortu, math, hafalan, r.lembaga, target);
  const bulat = Math.round(e.finalScore);
  if (bulat !== Number(r.nilai_akhir)) masalah.push(`${r.no_tes}: tersimpan ${r.nilai_akhir}, rumus skala ${target} = ${bulat}`);
  else cocok++;
  if (hafalan > 0 && String(r.kelulusan || '') !== e.status) masalah.push(`${r.no_tes}: kelulusan ${r.kelulusan} != auto ${e.status} (nilai ${bulat})`);
}

console.log(`baris diperiksa          : ${rows.length} (non-SD/TK dinilai hafalan: ${dinilai})`);
console.log(`nilai == rumus skala baru: ${cocok}`);
console.log(masalah.length ? `MASALAH (${masalah.length}):\n  ` + masalah.join('\n  ') : 'SEMUA COCOK — tidak ada baris yang perlu dihitung ulang lagi');
process.exit(masalah.length ? 1 : 0);
