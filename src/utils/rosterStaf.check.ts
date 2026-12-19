/**
 * Cek: roster guru satu sumber dari daftar staf D1 + urutan tersimpan.
 * Jalankan: npm run check:roster-staf
 */
import { bacaUrutanRoster, susunRosterStaf, tukarUrutanIds } from './rosterStaf.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const staf = [
  { id: 'b', name: 'Bagas, S.Pd.', position: 'Guru', institution: 'SDITA', gender: 'Ikhwan' },
  { id: 'a', name: 'Aisyah', position: '', institution: 'SMPITA', gender: 'Akhwat', authUid: 'uid-a' },
  { id: 'c', name: 'Citra', position: 'Guru Tahfizh', institution: 'MTA', gender: 'Akhwat' },
];

// ── bacaUrutanRoster ─────────────────────────────────────────────────────────
cek('urutan kosong', bacaUrutanRoster(null).length === 0 && bacaUrutanRoster({}).length === 0);
cek(
  'urutan dibaca sesuai dokumen',
  JSON.stringify(bacaUrutanRoster({ ids: ['b', 'a'] })) === JSON.stringify(['b', 'a'])
);
cek(
  'id duplikat/kosong/bukan string dibuang',
  JSON.stringify(bacaUrutanRoster({ ids: ['b', '', 'b', 3, ' a '] })) === JSON.stringify(['b', 'a'])
);

// ── susunRosterStaf ──────────────────────────────────────────────────────────
const tanpaUrutan = susunRosterStaf(staf, []);
cek('tanpa urutan: alfabetis', tanpaUrutan.map(g => g.nama).join(',') === 'Aisyah,Bagas, S.Pd.,Citra');
cek('nomor urut 1..n', tanpaUrutan.map(g => g.order).join(',') === '1,2,3');
cek(
  'field lama tetap ada (nama, jabatan, jenisKelamin, name)',
  tanpaUrutan[0].nama === 'Aisyah' &&
    tanpaUrutan[0].name === 'Aisyah' &&
    tanpaUrutan[0].jabatan === 'Staf' &&
    tanpaUrutan[0].jenisKelamin === 'Akhwat' &&
    tanpaUrutan[0].lembaga === 'SMPITA' &&
    tanpaUrutan[0].authUid === 'uid-a'
);
cek('entri tanpa authUid tidak punya properti authUid', !('authUid' in tanpaUrutan[1]));

const berurutan = susunRosterStaf(staf, ['c', 'b']);
cek(
  'urutan tersimpan didahulukan, sisanya alfabetis di belakang',
  berurutan.map(g => g.id).join(',') === 'c,b,a'
);
cek(
  'id urutan yang tidak ada di daftar staf dilewati',
  susunRosterStaf(staf, ['tidak-ada', 'c', 'c']).map(g => g.id).join(',') === 'c,a,b'
);
cek(
  'staf tanpa nama atau tanpa id dibuang',
  susunRosterStaf([{ id: 'x', name: '  ' }, { id: '', name: 'Y' }, ...staf], [])
    .map(g => g.id).join(',') === 'a,b,c'
);

// ── tukarUrutanIds ───────────────────────────────────────────────────────────
cek('naik menukar dengan tetangga atas', tukarUrutanIds(['a', 'b', 'c'], 2, -1).join(',') === 'a,c,b');
cek('turun menukar dengan tetangga bawah', tukarUrutanIds(['a', 'b', 'c'], 0, 1).join(',') === 'b,a,c');
cek('naik di indeks pertama tidak berubah', tukarUrutanIds(['a', 'b'], 0, -1).join(',') === 'a,b');
cek('turun di indeks terakhir tidak berubah', tukarUrutanIds(['a', 'b'], 1, 1).join(',') === 'a,b');
cek('indeks di luar batas tidak berubah', tukarUrutanIds(['a', 'b'], 5, -1).join(',') === 'a,b');
cek('array asli tidak dimutasi', (() => {
  const asli = ['a', 'b'];
  tukarUrutanIds(asli, 0, 1);
  return asli.join(',') === 'a,b';
})());

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exitCode = 1;
} else {
  console.log('\nSemua cek roster staf lolos');
}
