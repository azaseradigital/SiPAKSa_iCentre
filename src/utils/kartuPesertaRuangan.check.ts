/**
 * Cek: pembagian ruang badge peserta per acara.
 * Jalankan: npm run check:kartu-peserta-ruangan
 */
import { hitungPenempatan, nomorRuangAkhwat, penempatanPeserta, RUANGAN_BADGE_KEGIATAN } from './kartuPesertaRuangan.ts';
import type { PendaftaranRow, PesertaRow } from '@/types/kegiatanPanitia';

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

const EVENT = 'workshop-kepengasuhan-2026';
const peserta = (id: string): PesertaRow => ({ id } as PesertaRow);
const daftar = (peserta_id: string, jenis_kelamin: PendaftaranRow['jenis_kelamin']): PendaftaranRow =>
  ({ peserta_id, jenis_kelamin } as PendaftaranRow);
const ruang = (nomor: string) => ({ jenis: 'ruang', nomor });
const lokasi = (value: string) => ({ jenis: 'lokasi', value });

cek('nomor ruang dua digit', [nomorRuangAkhwat(1), nomorRuangAkhwat(10)], ['01', '10']);

// Aturan polos tanpa ruang khusus untuk menguji pembagian rata.
const aturanPolos = { jumlahRuang: 5, lokasiIkhwan: 'Masjid Thalabul Ilmi' };

// 115 akhwat, 5 ruang → 23 per ruang.
const akhwat115 = Array.from({ length: 115 }, (_, i) => peserta(`a${i + 1}`));
const hasil115 = hitungPenempatan(aturanPolos, akhwat115, akhwat115.map(row => daftar(row.id, 'akhwat')));
cek('akhwat pertama di Ruang 01', hasil115.get('a1'), ruang('01'));
cek('akhwat ke-23 tetap Ruang 01', hasil115.get('a23'), ruang('01'));
cek('akhwat ke-24 pindah Ruang 02', hasil115.get('a24'), ruang('02'));
cek('akhwat ke-115 di Ruang 05', hasil115.get('a115'), ruang('05'));

// 12 akhwat → 3, 3, 2, 2, 2.
const akhwat12 = Array.from({ length: 12 }, (_, i) => peserta(`b${i + 1}`));
const hasil12 = hitungPenempatan(aturanPolos, akhwat12, akhwat12.map(row => daftar(row.id, 'akhwat')));
const perRuang12 = ['01', '02', '03', '04', '05'].map(
  nomor => [...hasil12.values()].filter(v => v.jenis === 'ruang' && v.nomor === nomor).length,
);
cek('12 akhwat dibagi 3-3-2-2-2', perRuang12, [3, 3, 2, 2, 2]);
cek('akhwat ke-4 di Ruang 02', hasil12.get('b4'), ruang('02'));
cek('akhwat terakhir di Ruang 05', hasil12.get('b12'), ruang('05'));

// Ikhwan, peserta tanpa pendaftaran, dan acara tanpa aturan.
const campur = [peserta('c1'), peserta('c2'), peserta('c3')];
const hasilCampur = hitungPenempatan(aturanPolos, campur, [daftar('c1', 'akhwat'), daftar('c2', 'ikhwan')]);
cek('akhwat mendapat ruang', hasilCampur.get('c1'), ruang('01'));
cek('ikhwan mendapat lokasi masjid', hasilCampur.get('c2'), lokasi('Masjid Thalabul Ilmi'));
cek('tanpa data pendaftaran ikut lokasi masjid', hasilCampur.get('c3'), lokasi('Masjid Thalabul Ilmi'));

const hasilAcaraLain = penempatanPeserta('acara-lain', campur, [daftar('c1', 'akhwat')]);
cek('acara tanpa aturan tidak menambah field', hasilAcaraLain.size, 0);

const tanpaAkhwat = hitungPenempatan(aturanPolos, [peserta('d1')], [daftar('d1', 'ikhwan')]);
cek('tanpa akhwat semua ke masjid', tanpaAkhwat.get('d1'), lokasi('Masjid Thalabul Ilmi'));

// Konfigurasi acara asli: anggota terdaftar di daftar khusus masuk ruang khusus
// (Ruang 05), akhwat lain tetap mendapat ruang sisanya.
const aturanAcara = RUANGAN_BADGE_KEGIATAN[EVENT];
const daftarKhususAcara = aturanAcara.pesertaRuangKhusus ?? [];
cek('daftar ruang khusus tanpa ID ganda', new Set(daftarKhususAcara).size, daftarKhususAcara.length);
const nomorKhususAcara = aturanAcara.nomorRuangKhusus ?? 1;
const nomorUmumPertama = nomorKhususAcara === 1 ? 2 : 1;
const duaIbu = daftarKhususAcara.slice(0, 2).map(id => peserta(id));
const akhwatLain = [peserta('e1'), peserta('e2')];
const hasilAcaraAsli = penempatanPeserta(
  EVENT,
  [...duaIbu, ...akhwatLain],
  [...duaIbu, ...akhwatLain].map(row => daftar(row.id, 'akhwat')),
);
cek('ibu dengan anak di ruang khusus acara', hasilAcaraAsli.get(duaIbu[0].id), ruang(nomorRuangAkhwat(nomorKhususAcara)));
cek('ibu dengan anak kedua juga di ruang khusus', hasilAcaraAsli.get(duaIbu[1].id), ruang(nomorRuangAkhwat(nomorKhususAcara)));
cek('akhwat di luar daftar khusus tidak ke ruang khusus', hasilAcaraAsli.get('e1'), ruang(nomorRuangAkhwat(nomorUmumPertama)));

// Ruang khusus (ibu dengan anak): 3 dari 12 akhwat dikumpulkan di Ruang 01,
// 9 akhwat sisanya dibagi ke Ruang 02–05 → 3, 2, 2, 2.
const aturanKhusus = {
  jumlahRuang: 5,
  lokasiIkhwan: 'Masjid Thalabul Ilmi',
  pesertaRuangKhusus: ['x1', 'x2', 'x3'],
};
const akhwat12x = Array.from({ length: 12 }, (_, i) => peserta(`x${i + 1}`));
const hasilKhusus = hitungPenempatan(aturanKhusus, akhwat12x, akhwat12x.map(row => daftar(row.id, 'akhwat')));
const perRuangKhusus = ['01', '02', '03', '04', '05'].map(
  nomor => [...hasilKhusus.values()].filter(v => v.jenis === 'ruang' && v.nomor === nomor).length,
);
cek('12 akhwat + 3 ruang khusus dibagi 3-3-2-2-2', perRuangKhusus, [3, 3, 2, 2, 2]);
cek('anggota khusus pertama di Ruang 01', hasilKhusus.get('x1'), ruang('01'));
cek('anggota khusus terakhir tetap Ruang 01', hasilKhusus.get('x3'), ruang('01'));
cek('akhwat umum pertama pindah Ruang 02', hasilKhusus.get('x4'), ruang('02'));
cek('akhwat umum ke-4 pindah Ruang 03', hasilKhusus.get('x7'), ruang('03'));
cek('akhwat umum terakhir di Ruang 05', hasilKhusus.get('x12'), ruang('05'));

// Nomor ruang khusus bisa berbeda: khusus di Ruang 03.
const aturanKhususTengah = { ...aturanKhusus, nomorRuangKhusus: 3, pesertaRuangKhusus: ['x1', 'x2'] };
const hasilKhususTengah = hitungPenempatan(aturanKhususTengah, akhwat12x, akhwat12x.map(row => daftar(row.id, 'akhwat')));
const perRuangTengah = ['01', '02', '03', '04', '05'].map(
  nomor => [...hasilKhususTengah.values()].filter(v => v.jenis === 'ruang' && v.nomor === nomor).length,
);
cek('ruang khusus di tengah jadi 3-3-2-2-2', perRuangTengah, [3, 3, 2, 2, 2]);
cek('anggota khusus di Ruang 03', hasilKhususTengah.get('x1'), ruang('03'));

// Hanya satu ruang: kelompok khusus dan akhwat lain berbagi ruang yang sama.
const aturanSatuRuang = { jumlahRuang: 1, lokasiIkhwan: 'Masjid Thalabul Ilmi', pesertaRuangKhusus: ['x1'] };
const hasilSatuRuang = hitungPenempatan(aturanSatuRuang, akhwat12x, akhwat12x.map(row => daftar(row.id, 'akhwat')));
cek('satu ruang: anggota khusus Ruang 01', hasilSatuRuang.get('x1'), ruang('01'));
cek('satu ruang: akhwat lain juga Ruang 01', hasilSatuRuang.get('x12'), ruang('01'));

// ID khusus yang bukan akhwat (atau tanpa pendaftaran) tidak ditarik ke ruang khusus.
const aturanKhususSalah = { ...aturanKhusus, pesertaRuangKhusus: ['y1', 'y2'] };
const campurKhusus = [peserta('y1'), peserta('y2'), peserta('y3')];
const hasilCampurKhusus = hitungPenempatan(
  aturanKhususSalah,
  campurKhusus,
  [daftar('y1', 'ikhwan'), daftar('y3', 'akhwat')],
);
cek('ID khusus berjenis ikhwan tetap ke masjid', hasilCampurKhusus.get('y1'), lokasi('Masjid Thalabul Ilmi'));
cek('ID khusus tanpa pendaftaran tetap ke masjid', hasilCampurKhusus.get('y2'), lokasi('Masjid Thalabul Ilmi'));
// Bila tak satu pun anggota khusus benar-benar akhwat, ruang khusus tidak dikunci.
cek('akhwat biasa tetap mendapat Ruang 01', hasilCampurKhusus.get('y3'), ruang('01'));

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nsemua cek lolos');
