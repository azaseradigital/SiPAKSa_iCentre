import { resolveQrSelection, computeQrSelectAll } from './qrSelection.ts';

let failed = 0;
function cek(nama: string, kondisi: boolean) {
  if (kondisi) console.log(`ok - ${nama}`);
  else {
    failed++;
    console.error(`FAIL - ${nama}`);
  }
}

const eq = (a: Set<string>, b: string[]) => a.size === b.length && b.every(k => a.has(k));

cek('filter berubah → pilih semua hasil filter', eq(
  resolveQrSelection({ prevSelected: new Set(['a']), filteredStudents: ['b', 'c'], reset: true }),
  ['b', 'c']
));

cek('data santri refresh tanpa ganti filter → pilihan manual dipertahankan', eq(
  resolveQrSelection({ prevSelected: new Set(['a', 'c']), filteredStudents: ['a', 'b', 'c'], reset: false }),
  ['a', 'c']
));

cek('santri yang hilang dari hasil filter dibuang dari pilihan', eq(
  resolveQrSelection({ prevSelected: new Set(['a', 'c']), filteredStudents: ['a', 'b'], reset: false }),
  ['a']
));

cek('pilihan kosong tetap kosong saat data refresh', eq(
  resolveQrSelection({ prevSelected: new Set(), filteredStudents: ['a', 'b'], reset: false }),
  []
));

cek('select-all true bila semua hasil filter dipilih', computeQrSelectAll(['a', 'b'], new Set(['a', 'b'])) === true);
cek('select-all false bila sebagian dipilih', computeQrSelectAll(['a', 'b'], new Set(['a'])) === false);
cek('select-all false bila hasil filter kosong', computeQrSelectAll([], new Set(['a'])) === false);

if (failed > 0) {
  console.error(`${failed} pemeriksaan gagal`);
  process.exit(1);
}
console.log('semua pemeriksaan lolos');
