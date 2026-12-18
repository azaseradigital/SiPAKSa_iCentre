/**
 * Cek pemetaan formulir "Keterangan Tentang Diri Peserta Didik".
 * Jalankan: npm run check:keterangan-diri
 */
import {
  bangunIsianKeteranganDiri,
  formatTanggalIndonesia,
  namaBerkasKeteranganDiri,
  normalisasiJenisKelamin,
  pilihNamaKepalaSekolah,
  susunBarisKeteranganDiri,
} from './keteranganDiriData.ts';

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

cek('tanggal ISO tanpa geser hari', formatTanggalIndonesia('2017-11-13'), '13 November 2017');
cek('tanggal dengan jam tetap di hari lokal', formatTanggalIndonesia('2017-11-13T00:00:00.000Z'), '13 November 2017');
cek('tanggal kosong', formatTanggalIndonesia(null), '');
cek('tanggal tidak dikenal diteruskan apa adanya', formatTanggalIndonesia('entah'), 'entah');

cek('JK L jadi Laki-laki', normalisasiJenisKelamin('L'), 'Laki-laki');
cek('JK P jadi Perempuan', normalisasiJenisKelamin('P'), 'Perempuan');
cek('JK teks utuh', normalisasiJenisKelamin('Laki-laki'), 'Laki-laki');
cek('JK kosong', normalisasiJenisKelamin(''), '');

const isian = bangunIsianKeteranganDiri({
  nama: '  Agus Muhammad Sukarno ',
  nisn: 25593918,
  tempatLahir: 'Cianjur',
  tanggalLahir: '2002-08-17',
  jenisKelamin: 'L',
  alamat: 'Kp. Gombong 001/007 Ds. Salagedang, Kec. Cibeber',
  namaAyah: 'Unang',
  namaIbu: 'Ii',
  hpOrtu: '081234567890',
});

cek('nama dipangkas', isian.nama, 'Agus Muhammad Sukarno');
cek('NISN jadi teks', isian.nisn, '25593918');
cek('tempat tanggal lahir', isian.tempatTanggalLahir, 'Cianjur, 17 Agustus 2002');
cek('jenis kelamin', isian.jenisKelamin, 'Laki-laki');
cek('agama default', isian.agama, 'Islam');
cek('alamat orang tua fallback ke alamat santri', isian.alamatOrangTua, 'Kp. Gombong 001/007 Ds. Salagedang, Kec. Cibeber');
cek('telepon orang tua dari HP ortu', isian.teleponOrangTua, '081234567890');
cek('status keluarga belum tersimpan', isian.statusDalamKeluarga, '');
cek('anak ke belum tersimpan', isian.anakKe, '');
cek('sekolah asal belum tersimpan', isian.sekolahAsal, '');
cek('diterima di kelas belum tersimpan', isian.diterimaDiKelas, '');
cek('nama wali belum tersimpan', isian.namaWali, '');

const tanpaIbu = bangunIsianKeteranganDiri({
  nama: 'Santri Tanpa Ibu',
  namaOrangTua: 'Bapak Tunggal',
});
cek('nama ayah fallback ke nama orang tua', tanpaIbu.namaAyah, 'Bapak Tunggal');

const baris = susunBarisKeteranganDiri(isian);
cek('jumlah baris formulir', baris.length, 25);
cek(
  'nomor urut 1 sampai 17 lengkap',
  baris.filter(b => b.nomor !== undefined).map(b => b.nomor),
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
);
cek(
  'baris judul tanpa titik dua',
  baris.filter(b => b.nilai === undefined).map(b => b.nomor),
  [11, 12, 15],
);
cek(
  'baris anak tidak bernomor',
  baris.filter(b => b.sub).every(b => b.nomor === undefined),
  true,
);
cek(
  'label baris terakhir',
  baris[baris.length - 1].label,
  'Pekerjaan Wali Peserta Didik',
);
cek(
  'baris 8 memuat alamat',
  baris.find(b => b.nomor === 8)?.nilai?.startsWith('Kp. Gombong'),
  true,
);

const staf = [
  { name: 'Kepala SD', role: 'kepala_sekolah', position: 'Kepala Sekolah', institution: 'SDITA', status: 'aktif' },
  { name: 'Kepala SMP Lama', role: 'kepala_sekolah', position: 'Kepala Sekolah', institution: 'SMPITA', status: 'nonaktif' },
  { name: 'Kepala SMP', role: 'kepala_sekolah', position: 'Kepala Sekolah', institution: 'SMPITA', status: 'aktif' },
  { name: 'Guru', role: 'guru', position: 'Guru', institution: 'SDITA', status: 'aktif' },
];
cek('kepala sekolah SDITA', pilihNamaKepalaSekolah(staf, 'SDITA'), 'Kepala SD');
cek('kepala sekolah TK memakai SDITA', pilihNamaKepalaSekolah(staf, 'TKTA'), 'Kepala SD');
cek('kepala sekolah SMPITA abaikan nonaktif', pilihNamaKepalaSekolah(staf, 'SMPITA'), 'Kepala SMP');
cek('lembaga tanpa kepala sekolah', pilihNamaKepalaSekolah(staf, 'SMAITA'), '');

cek('nama berkas dari nama santri', namaBerkasKeteranganDiri('Agus Muhammad Sukarno'), 'Keterangan_Diri_Agus_Muhammad_Sukarno.pdf');
cek('nama berkas kosong', namaBerkasKeteranganDiri(''), 'Keterangan_Diri_Peserta_Didik.pdf');

if (failures > 0) {
  console.error(`\n${failures} cek gagal.`);
  process.exit(1);
}
console.log('\nSemua cek keterangan diri lolos.');
