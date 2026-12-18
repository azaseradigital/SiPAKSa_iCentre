/**
 * Cek: pilihan kartu tanda pengenal (centang sebagian kartu sebelum cetak).
 * Jalankan: npm run check:kartu-peserta-pilihan
 */
import {
  aturPilihanKelompok,
  saringKartu,
  saringTerpilih,
  semuaTerpilih,
  togglePilihan,
} from './kartuPesertaPilihan.ts';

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

const urut = (set: ReadonlySet<string>) => [...set].sort();

cek('toggle: id belum dipilih ditambahkan', urut(togglePilihan(new Set(), 'p1')), ['p1']);
cek('toggle: id sudah dipilih dilepas', urut(togglePilihan(new Set(['p1', 'p2']), 'p1')), ['p2']);
cek('toggle: set asli tidak berubah', urut(togglePilihan(new Set(['p1']), 'p2')), ['p1', 'p2']);
cek('toggle: id kosong tetap ditambahkan apa adanya', urut(togglePilihan(new Set(), '')), ['']);

cek('kelompok: pilih semua menambah', urut(aturPilihanKelompok(new Set(['x']), ['p1', 'p2'], true)), [
  'p1', 'p2', 'x',
]);
cek('kelompok: kosongkan hanya menghapus anggota kelompok', urut(
  aturPilihanKelompok(new Set(['p1', 'p2', 'a1']), ['p1', 'p2'], false),
), ['a1']);
cek('kelompok: daftar kosong tidak mengubah', urut(aturPilihanKelompok(new Set(['p1']), [], false)), ['p1']);
cek('kelompok: duplikat id aman', urut(aturPilihanKelompok(new Set(), ['p1', 'p1'], true)), ['p1']);

cek('semua terpilih: seluruh id ada', semuaTerpilih(new Set(['p1', 'p2']), ['p1', 'p2']), true);
cek('semua terpilih: satu id hilang', semuaTerpilih(new Set(['p1']), ['p1', 'p2']), false);
cek('semua terpilih: daftar kosong dianggap belum dipilih', semuaTerpilih(new Set(), []), false);

const BARIS = [
  { id: 'p1', nama: 'Satu' },
  { id: 'p2', nama: 'Dua' },
  { id: 'a1', nama: 'Tiga' },
];
cek('saring: hanya yang terpilih', saringTerpilih(BARIS, new Set(['p2', 'a1'])).map(row => row.id), [
  'p2', 'a1',
]);
cek('saring: urutan asli dipertahankan', saringTerpilih(BARIS, new Set(['a1', 'p2'])).map(row => row.id), [
  'p2', 'a1',
]);
cek('saring: pilihan kosong', saringTerpilih(BARIS, new Set()).length, 0);

const idKartu = (rows: readonly { id: string }[]) => rows.map(row => row.id);

cek('cari: kueri kosong mengembalikan semua', idKartu(saringKartu(BARIS, '   ', row => [row.nama])), [
  'p1', 'p2', 'a1',
]);
cek('cari: cocok nama tanpa peduli huruf besar', idKartu(saringKartu(BARIS, 'dUa', row => [row.nama])), [
  'p2',
]);
cek('cari: cocok sebagian teks', idKartu(saringKartu(BARIS, 'ga', row => [row.nama])), ['a1']);
cek('cari: cocok di kolom kedua', idKartu(saringKartu(BARIS, 'a1', row => [row.nama, row.id])), ['a1']);
cek('cari: spasi tepi diabaikan', idKartu(saringKartu(BARIS, '  satu  ', row => [row.nama])), ['p1']);
cek('cari: tidak ada hasil', idKartu(saringKartu(BARIS, 'zzz', row => [row.nama])).length, 0);
cek('cari: nilai kosong/null aman', idKartu(
  saringKartu(BARIS, 'dua', row => [row.id === 'p1' ? null : row.nama]),
), ['p2']);
cek('cari: urutan asli dipertahankan', idKartu(saringKartu(
  [...BARIS].reverse(),
  'a',
  row => [row.nama],
)), ['a1', 'p2', 'p1']);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek pilihan kartu peserta lolos');
