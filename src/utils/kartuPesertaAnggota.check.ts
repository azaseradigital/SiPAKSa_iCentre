/**
 * Cek: peserta yang ditautkan ke panitia hanya mendapat kartu panitia, dan
 * daftar penerbitan sertifikat mengikuti tautan tersebut.
 * Jalankan: npm run check:kartu-peserta-anggota
 */
import {
  kodePanitiaBadge,
  kodePesertaAcara,
  kunciNamaAnggota,
  namaAnggotaMirip,
  petaKodePendaftaran,
  pesertaUntukJenisSertifikat,
  pisahkanPesertaPanitia,
  saranTautanPanitia,
} from './kartuPesertaAnggota.ts';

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

const peserta = (id: string, nama: string) => ({ id, nama } as never);
const panitia = (id: string, nama: string, pesertaId = '') => ({ id, nama, peserta_id: pesertaId } as never);

cek('kunci nama: huruf kecil', kunciNamaAnggota('Muhlis  Annas'), 'muhlis annas');
cek('kunci nama: spasi tepi', kunciNamaAnggota('  Rahayu '), 'rahayu');
cek('kunci nama: kosong', kunciNamaAnggota('   '), '');

const PESERTA = [
  peserta('p1', 'Muhlis Annas'),
  peserta('p2', 'Nur Aisyah'),
  peserta('p3', 'Rahayu '),
];
const ANGGOTA = [
  panitia('a1', 'MUHLIS ANNAS', 'p1'),
  panitia('a2', 'Rahayu', 'p3'),
];

const hasil = pisahkanPesertaPanitia(PESERTA, ANGGOTA);
cek('peserta tertaut dikeluarkan dari kartu peserta', hasil.pesertaUnik.map(row => row.id), ['p2']);
cek('pasangan tertaut dilaporkan', hasil.ganda, [
  { nama: 'Muhlis Annas', pesertaId: 'p1', anggotaId: 'a1' },
  { nama: 'Rahayu ', pesertaId: 'p3', anggotaId: 'a2' },
]);
cek('nama sama tanpa tautan BUKAN rangkap', pisahkanPesertaPanitia(
  [peserta('p1', 'Muhlis Annas')],
  [panitia('a1', 'Muhlis Annas')],
).pesertaUnik.length, 1);
cek('tautan ke peserta lain tidak mengubah kartu', pisahkanPesertaPanitia(
  [peserta('p1', 'Ali')],
  [panitia('a1', 'Ali', 'p9')],
).pesertaUnik.map(row => row.id), ['p1']);
cek('tanpa panitia semua peserta tetap', pisahkanPesertaPanitia(PESERTA, []).pesertaUnik.length, 3);
cek('tanpa peserta tidak ada rangkap', pisahkanPesertaPanitia([], ANGGOTA).ganda.length, 0);
cek('input kosong', pisahkanPesertaPanitia([], []), { pesertaUnik: [], ganda: [] });
cek('urutan peserta tidak berubah', pisahkanPesertaPanitia(
  [peserta('p9', 'Zaid'), peserta('p8', 'Ali')],
  [panitia('a1', 'Orang Lain')],
).pesertaUnik.map(row => row.id), ['p9', 'p8']);
cek('dua panitia menautkan peserta yang sama memakai yang pertama', pisahkanPesertaPanitia(
  [peserta('p1', 'Rahayu')],
  [panitia('a1', 'Rahayu', 'p1'), panitia('a2', 'RAHAYU', 'p1')],
).ganda[0].anggotaId, 'a1');
cek('peserta_id kosong tidak dianggap tautan', pisahkanPesertaPanitia(
  [peserta('p1', 'Rahayu')],
  [panitia('a1', 'Rahayu', '   ')],
).pesertaUnik.length, 1);
cek('daftar asli tidak diubah', [PESERTA.length, ANGGOTA.length], [3, 2]);

cek('jenis peserta: hanya yang tidak tertaut', pesertaUntukJenisSertifikat(
  PESERTA, ANGGOTA, 'peserta',
).map(row => row.id), ['p2']);
cek('jenis panitia: hanya yang tertaut', pesertaUntukJenisSertifikat(
  PESERTA, ANGGOTA, 'panitia',
).map(row => row.id), ['p1', 'p3']);
cek('jenis narasumber: semua peserta', pesertaUntukJenisSertifikat(
  PESERTA, ANGGOTA, 'narasumber',
).map(row => row.id), ['p1', 'p2', 'p3']);
cek('tanpa tautan: jenis panitia kosong', pesertaUntukJenisSertifikat(
  PESERTA, [], 'panitia',
).length, 0);
cek('tanpa tautan: jenis peserta semua', pesertaUntukJenisSertifikat(
  PESERTA, [], 'peserta',
).length, 3);
cek('tautan ganda tidak menduplikasi penerima', pesertaUntukJenisSertifikat(
  [peserta('p1', 'Rahayu')],
  [panitia('a1', 'Rahayu', 'p1'), panitia('a2', 'Rahayu', 'p1')],
  'panitia',
).length, 1);

cek('kode panitia: pnt_<uuid> dipersingkat', kodePanitiaBadge(
  'pnt_0f3c9b7e-4a1d-4e88-9c02-5d6b71f0a2e4',
), 'PNT-0F3C9B7E');
cek('kode panitia: uuid huruf kecil dinaikkan', kodePanitiaBadge(
  'pnt_abcdef12-0000-0000-0000-000000000000',
), 'PNT-ABCDEF12');
cek('kode panitia: id seed dibiarkan utuh', kodePanitiaBadge('wkp26-a01'), 'wkp26-a01');
cek('kode panitia: id lokal dibiarkan utuh', kodePanitiaBadge('uji-koord-1'), 'uji-koord-1');
cek('kode panitia: kosong', kodePanitiaBadge(''), '');
cek('kode panitia: spasi tepi dibuang', kodePanitiaBadge('  wkp26-a02 '), 'wkp26-a02');
cek('kode panitia: bukan pnt_ tetapi memuat pnt_ tidak dipotong', kodePanitiaBadge('xpnt_abc'), 'xpnt_abc');

const KODE_MAP = petaKodePendaftaran([
  { peserta_id: 'p1', kode: 'WKP-D001' },
  { peserta_id: 'p1', kode: 'WKP-D999' },
  { peserta_id: '', kode: 'WKP-D002' },
  { peserta_id: 'p3', kode: '  WKP-D003 ' },
] as never);
cek('peta kode pendaftaran: kode pertama dipakai', kodePesertaAcara('p1', KODE_MAP), 'WKP-D001');
cek('peta kode pendaftaran: kode dirapikan', kodePesertaAcara('p3', KODE_MAP), 'WKP-D003');
cek('nomor peserta tanpa pendaftaran memakai id', kodePesertaAcara('psrt_0a1b2c3d-....', KODE_MAP), 'ID 0A1B2C3D');
cek('nomor peserta id kosong', kodePesertaAcara('  ', KODE_MAP), '');

// ── Nama mirip: variasi ejaan, singkatan, dan tanda baca ────────────────────
cek('mirip: beda satu huruf pada token', namaAnggotaMirip('Dzaki Akmal', 'Dzaky Akmal Falah'), true);
cek('mirip: singkatan bertitik', namaAnggotaMirip('M. Yunus', 'M yunus'), true);
cek('mirip: beda huruf di tengah', namaAnggotaMirip('Rizki Kurniawan', 'Riski Kurniawan'), true);
cek('mirip: nama panggilan jadi awalan', namaAnggotaMirip('Senandung Rinai', 'Senandung Rinai Fatihah'), true);
cek('mirip: beda satu huruf nama depan dan belakang', namaAnggotaMirip('David Revaldin', 'David Rivaldin'), true);
cek('mirip: huruf besar kecil dan spasi berlebih', namaAnggotaMirip('  rahayu   putri ', 'RAHAYU PUTRI'), true);
cek('tidak mirip: awalan kebetulan', namaAnggotaMirip('Azali', 'Asha Azalia Hidayat'), false);
cek('tidak mirip: nama belakang beda', namaAnggotaMirip('Rizki Kurniawan', 'Rizki Novita'), false);
cek('tidak mirip: token pertama beda', namaAnggotaMirip('Dzaki Akmal', 'M. Dzaky Al-Kahfi'), false);
cek('tidak mirip: nama satu kata beda panjang', namaAnggotaMirip('Yoyok', 'Yoyok Santoso'), false);
cek('nama mirip kosong', namaAnggotaMirip('   ', 'Rahayu'), false);

const SARAN_PESERTA = [
  { id: 'p1', nama: 'Dzaky Akmal Falah' },
  { id: 'p2', nama: 'M yunus' },
  { id: 'p3', nama: 'Rizki Novita' },
  { id: 'p4', nama: 'Senandung Rinai Fatihah' },
  { id: 'p5', nama: 'Rahayu' },
  { id: 'p6', nama: 'David Rivaldin' },
  { id: 'p7', nama: 'Riski Kurniawan' },
];
const SARAN_ANGGOTA = [
  { id: 'a1', nama: 'Dzaki Akmal', peserta_id: '' },
  { id: 'a2', nama: 'M. Yunus', peserta_id: '' },
  { id: 'a3', nama: 'Rizki Kurniawan', peserta_id: '' },
  { id: 'a4', nama: 'Senandung Rinai', peserta_id: '' },
  { id: 'a5', nama: 'Rahayu', peserta_id: 'p5' },
  { id: 'a6', nama: 'David Revaldin', peserta_id: '' },
];
const saran = saranTautanPanitia(SARAN_PESERTA, SARAN_ANGGOTA);
cek('saran tautan: lima pasangan nama bervariasi', saran.map(pair => pair.anggota.id), [
  'a1', 'a2', 'a3', 'a4', 'a6',
]);
cek('saran tautan: peserta tertaut dilewati', saran.some(pair => pair.peserta.id === 'p5'), false);
cek('saran tautan: nama beda orang tidak disarankan', saran.some(pair => pair.peserta.id === 'p3'), false);
cek('saran tautan: satu peserta dua panitia dianggap ambigu', saranTautanPanitia(
  [peserta('p1', 'Rahayu Putri')],
  [panitia('a1', 'Rahayu Putri'), panitia('a2', 'Rahayu Putri')],
).length, 0);
cek('saran tautan: panitia sudah tertaut dilewati', saranTautanPanitia(
  [peserta('p1', 'Rahayu')],
  [panitia('a1', 'Rahayu', 'p1')],
).length, 0);
cek('saran tautan: daftar kosong', saranTautanPanitia([], []), []);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek kartu peserta-anggota lolos');
