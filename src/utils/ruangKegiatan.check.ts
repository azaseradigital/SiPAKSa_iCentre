/**
 * Cek: penempatan ruang peserta (D1) — pembagian otomatis, rekap kapasitas,
 * badge mengikuti ruang tersimpan, dan fallback aturan lama.
 * Jalankan: npm run check:ruang-kegiatan
 */
import {
  bagiRuangOtomatis,
  kontakAwalKoordinator,
  labelRuangPeserta,
  nomorRuangSingkat,
  penempatanDenganRuang,
  pesertaBelumRuang,
  rekapRuang,
  ringkasNamaKoordinator,
  tautanWhatsApp,
  urutkanRuang,
} from './ruangKegiatan.ts';
import type { AnggotaRow, PendaftaranRow, PesertaRow, RuangRow } from '@/types/kegiatanPanitia';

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

const ruang = (
  id: string,
  jenis: RuangRow['jenis'],
  nama: string,
  urutan: number,
  kapasitas = 25,
): RuangRow => ({
  id, kegiatan_id: 'keg-uji', nama, jenis, kapasitas, urutan,
  created_at: '', updated_at: '',
});
const peserta = (id: string, ruang_id = ''): PesertaRow => ({ id, ruang_id } as PesertaRow);
const daftar = (
  peserta_id: string,
  jenis_kelamin: PendaftaranRow['jenis_kelamin'],
): PendaftaranRow => ({ peserta_id, jenis_kelamin } as PendaftaranRow);

const rA1 = ruang('r_akhwat_1', 'akhwat', 'Ruang 01', 1);
const rA2 = ruang('r_akhwat_2', 'akhwat', 'Ruang 02', 2);
const rIkhwan = ruang('r_ikhwan', 'ikhwan', 'Masjid Thalabul Ilmi', 3, 0);
const ruangDasar = [rA1, rA2, rIkhwan];

cek('nomor ruang dua digit', [
  nomorRuangSingkat('Ruang 05'),
  nomorRuangSingkat('Ruang 1'),
  nomorRuangSingkat('Masjid Thalabul Ilmi'),
], ['05', '01', '']);
cek('urutan ruang mengikuti kolom urutan', urutkanRuang([rIkhwan, rA2, rA1]).map(row => row.id), ['r_akhwat_1', 'r_akhwat_2', 'r_ikhwan']);

// ── Label ruang publik (halaman jadwal peserta) ──
cek('label publik ruang akhwat bernomor', labelRuangPeserta({ nama: 'Ruang 02', jenis: 'akhwat' }), { label: 'Ruang', value: '02' });
cek('label publik masjid menjadi lokasi', labelRuangPeserta({ nama: 'Masjid Thalabul Ilmi', jenis: 'ikhwan' }), { label: 'Lokasi', value: 'Masjid Thalabul Ilmi' });
cek('label publik akhwat tanpa nomor menjadi lokasi', labelRuangPeserta({ nama: 'Aula Akhwat', jenis: 'akhwat' }), { label: 'Lokasi', value: 'Aula Akhwat' });
cek('label publik ruang umum menjadi lokasi', labelRuangPeserta({ nama: 'Aula', jenis: 'umum' }), { label: 'Lokasi', value: 'Aula' });
cek('label publik tanpa ruang', labelRuangPeserta(null), null);

// ── Koordinator ruang ──
cek('tautan WhatsApp dari awalan nol', tautanWhatsApp('0812 3456 7890'), '6281234567890');
cek('tautan WhatsApp dari awalan plus enam dua', tautanWhatsApp('+62 812-3456-7890'), '6281234567890');
cek('tautan WhatsApp dari angka delapan', tautanWhatsApp('81234567890'), '6281234567890');
cek('tautan WhatsApp kosong', tautanWhatsApp(''), null);
cek('tautan WhatsApp tidak wajar', tautanWhatsApp('12345'), null);
cek('nama koordinator dirangkai', ringkasNamaKoordinator([{ nama: 'Ustadz A' }, { nama: ' ' }, { nama: 'Ustadzah B' }]), 'Ustadz A, Ustadzah B');
cek('nama koordinator kosong', ringkasNamaKoordinator([]), '');

const pesertaTertaut = { id: 'p-1', kontak: '081200001111' } as PesertaRow;
const anggotaTertaut = { id: 'a-1', peserta_id: 'p-1' } as AnggotaRow;
const anggotaLepas = { id: 'a-2', peserta_id: '' } as AnggotaRow;
cek('kontak awal dari peserta tertaut', kontakAwalKoordinator(anggotaTertaut, [pesertaTertaut]), '081200001111');
cek('kontak awal tanpa tautan', kontakAwalKoordinator(anggotaLepas, [pesertaTertaut]), '');
cek('kontak awal anggota tidak ada', kontakAwalKoordinator(undefined, [pesertaTertaut]), '');

// ── Badge dari penempatan tersimpan ──
const badge = penempatanDenganRuang(
  'keg-uji',
  [peserta('p1', 'r_akhwat_1'), peserta('p2', 'r_ikhwan'), peserta('p3')],
  ruangDasar,
  [daftar('p1', 'akhwat'), daftar('p2', 'ikhwan')],
);
cek('akhwat tersimpan jadi chip ruang', badge.get('p1'), { jenis: 'ruang', nomor: '01' });
cek('ikhwan tersimpan jadi lokasi', badge.get('p2'), { jenis: 'lokasi', value: 'Masjid Thalabul Ilmi' });
cek('peserta tanpa ruang tidak ditebak', badge.has('p3'), false);

const badgeLama = penempatanDenganRuang(
  'workshop-kepengasuhan-2026',
  [peserta('w1')],
  [],
  [daftar('w1', 'akhwat')],
);
cek('acara tanpa data ruang tetap memakai aturan lama', badgeLama.get('w1'), { jenis: 'ruang', nomor: '01' });

// ── Bagi otomatis ──
const akhwat3 = [peserta('a1'), peserta('a2'), peserta('a3')];
const ikhwan2 = [peserta('i1'), peserta('i2')];
const pendaftaranCampur = [
  daftar('a1', 'akhwat'), daftar('a2', 'akhwat'), daftar('a3', 'akhwat'),
  daftar('i1', 'ikhwan'), daftar('i2', 'ikhwan'),
];
const hasilBagi = bagiRuangOtomatis(ruangDasar, [...akhwat3, ...ikhwan2], pendaftaranCampur);
const jumlahPer = (map: Map<string, string>, id: string) =>
  [...map.values()].filter(value => value === id).length;
cek('3 akhwat dibagi 2 ruang (sisa ke awal)', [jumlahPer(hasilBagi, 'r_akhwat_1'), jumlahPer(hasilBagi, 'r_akhwat_2')], [2, 1]);
cek('ikhwan semua ke satu lokasi', [hasilBagi.get('i1'), hasilBagi.get('i2')], ['r_ikhwan', 'r_ikhwan']);

const tanpaIkhwan = bagiRuangOtomatis(
  [rA1, rA2],
  [peserta('a1'), peserta('x1')],
  [daftar('a1', 'akhwat'), daftar('x1', 'ikhwan')],
);
cek('tanpa ruang ikhwan peserta ikhwan tetap tanpa ruang', tanpaIkhwan.has('x1'), false);
cek('akhwat tetap mendapat ruang', tanpaIkhwan.get('a1'), 'r_akhwat_1');
cek('tanpa ruang sama sekali hasil kosong', bagiRuangOtomatis([], [peserta('a1')], []).size, 0);

const tanpaData = bagiRuangOtomatis(ruangDasar, [peserta('t1')], []);
cek('peserta tanpa pendaftaran masuk ruang ikhwan', tanpaData.get('t1'), 'r_ikhwan');

// Ruang umum menjadi cadangan bila jenis kelamin belum punya ruang sendiri.
const rUmum = ruang('r_umum', 'umum', 'Aula', 1);
const hasilUmum = bagiRuangOtomatis([rUmum], [peserta('a1'), peserta('i1')], [daftar('a1', 'akhwat'), daftar('i1', 'ikhwan')]);
cek('ruang umum menampung akhwat dan ikhwan', [hasilUmum.get('a1'), hasilUmum.get('i1')], ['r_umum', 'r_umum']);

// ── Isi yang belum ditempatkan ──
const sudahAda = [
  peserta('b1', 'r_akhwat_1'), peserta('b2', 'r_akhwat_1'),
  peserta('b3', 'r_akhwat_2'),
];
const baru = [peserta('b4'), peserta('b5', 'r_terhapus')];
const hasilIsi = bagiRuangOtomatis(
  ruangDasar,
  [...sudahAda, ...baru],
  [...sudahAda, ...baru].map(row => daftar(row.id, 'akhwat')),
  { hanyaKosong: true },
);
cek('penempatan lama tidak dipindah', [hasilIsi.get('b1'), hasilIsi.get('b2'), hasilIsi.get('b3')], ['r_akhwat_1', 'r_akhwat_1', 'r_akhwat_2']);
cek('peserta baru masuk ruang paling ringan', hasilIsi.get('b4'), 'r_akhwat_2');
cek('ruang terhapus dianggap kosong lalu diisi', hasilIsi.get('b5'), 'r_akhwat_1');
cek('ikhwan yang sudah ada tetap dipertahankan', bagiRuangOtomatis(
  ruangDasar,
  [peserta('i9', 'r_ikhwan')],
  [daftar('i9', 'ikhwan')],
  { hanyaKosong: true },
).get('i9'), 'r_ikhwan');

// ── Rekap kapasitas (peringatan lembut) ──
const rekap = rekapRuang(
  [ruang('r_kecil', 'akhwat', 'Ruang 07', 1, 1), rIkhwan],
  [
    peserta('k1', 'r_kecil'), peserta('k2', 'r_kecil'),
    peserta('k3', 'r_ikhwan'), peserta('k4'), peserta('k5', 'r_hilang'),
  ],
);
cek('rekap jumlah per ruang', rekap.baris.map(row => [row.ruang.id, row.jumlah]), [['r_kecil', 2], ['r_ikhwan', 1]]);
cek('ruang melebihi kapasitas ditandai', rekap.baris.map(row => row.melebihi), [true, false]);
cek('kapasitas 0 berarti tanpa batas', rekap.baris[1].melebihi, false);
cek('belum ditempatkan termasuk ruang terhapus', rekap.belumDitempatkan, 2);
cek('daftar peserta belum ditempatkan', pesertaBelumRuang(
  [peserta('z1'), peserta('z2', 'r_ikhwan'), peserta('z3', 'r_hilang')],
  [rIkhwan],
).map(row => row.id), ['z1', 'z3']);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nsemua cek lolos');
