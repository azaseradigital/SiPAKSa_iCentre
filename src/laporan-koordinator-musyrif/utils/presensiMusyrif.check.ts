/**
 * Cek: presensi musyrif tidak mengarang kehadiran — status awal belum diisi,
 * ringkasan menolak daftar kosong / baris yang belum diisi.
 * Jalankan: npm run check:presensi-musyrif
 */
import {
  STATUS_KEHADIRAN_TERISI,
  statusKehadiranTerisi,
  hitungBelumDiisi,
  ringkasPresensiMusyrif,
} from './presensiMusyrif.ts';
import { formatLaporanToText } from './formatter.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const orang = (nama: string, status: any, keterangan?: string) =>
  ({ staffId: nama.toLowerCase(), nama, peran: 'Musyrif Asrama', status, keterangan } as any);

// Status terisi
cek('Belum Diisi bukan status terisi', !statusKehadiranTerisi('Belum Diisi'));
cek('status kosong/undefined bukan status terisi', !statusKehadiranTerisi(undefined) && !statusKehadiranTerisi(null));
cek('kelima status resmi dianggap terisi', STATUS_KEHADIRAN_TERISI.every(statusKehadiranTerisi));
cek('daftar status tidak memuat Belum Diisi', !STATUS_KEHADIRAN_TERISI.includes('Belum Diisi' as any));

// Hitung belum diisi
cek('daftar undefined -> 0 belum diisi', hitungBelumDiisi(undefined) === 0);
cek('dua baris belum diisi terhitung', hitungBelumDiisi([orang('A', 'Belum Diisi'), orang('B', 'Hadir'), orang('C', 'Belum Diisi')]) === 2);
cek('status aneh dianggap belum diisi', hitungBelumDiisi([orang('A', 'Libur')]) === 1);

// Ringkasan
cek('daftar kosong -> null', ringkasPresensiMusyrif([]) === null);
cek('undefined -> null', ringkasPresensiMusyrif(undefined) === null);
cek('masih ada belum diisi -> null', ringkasPresensiMusyrif([orang('A', 'Hadir'), orang('B', 'Belum Diisi')]) === null);
cek('semua belum diisi -> null', ringkasPresensiMusyrif([orang('A', 'Belum Diisi')]) === null);

const semuaHadir = ringkasPresensiMusyrif([orang('A', 'Hadir'), orang('B', 'Hadir')]);
cek('semua hadir -> ringkasan lengkap', !!semuaHadir && semuaHadir.includes('seluruh musyrif (2 orang) hadir lengkap'));

const campur = ringkasPresensiMusyrif([
  orang('A', 'Hadir'),
  orang('B', 'Izin', 'pulang'),
  orang('C', 'Sakit'),
  orang('D', 'Tugas Luar', 'surabaya'),
  orang('E', 'Alpa'),
]);
cek('campuran menyebut total & hadir', !!campur && campur.includes('Total musyrif: 5 orang. Hadir: 1.'));
cek('campuran menyebut izin + keterangan', !!campur && campur.includes('Izin: B (pulang).'));
cek('campuran menyebut sakit', !!campur && campur.includes('Sakit: C.'));
cek('campuran menyebut tugas luar', !!campur && campur.includes('Tugas Luar: D (surabaya).'));
cek('campuran menyebut alpa', !!campur && campur.includes('Tanpa Keterangan: E.'));

// Formatter tidak mengarang hadir saat teks kosong
const laporanDasar: any = {
  id: 'lap-1',
  periode: 'Desember 2026',
  tanggal: '2026-12-18',
  koordinatorId: '',
  namaKoordinator: '',
  asramaGedung: 'Semua Asrama / Gabungan',
  kehadiranMusyrifTeks: '',
  kehadiranMusyrifDetail: [],
  pelanggaranSantri: [],
  santriPerhatianKhususTeks: '',
  santriPerhatianKhususItems: [],
  masalahAsrama: '',
  evaluasiMusyrifTeks: '',
  evaluasiMusyrifItems: [],
  rekomendasi: '',
  createdAt: '',
  updatedAt: '',
};
const teksKosong = formatLaporanToText(laporanDasar, false);
cek('teks kehadiran kosong -> Belum diisi', teksKosong.includes('1. Kehadiran musyrif:\n• Belum diisi.'));
cek('teks kosong tidak mengklaim semua hadir', !teksKosong.includes('Semua musyrif hadir'));
cek('teks kosong tidak mengklaim sesuai jadwal', !teksKosong.includes('sesuai jadwal'));

const teksBelum = formatLaporanToText({
  ...laporanDasar,
  kehadiranMusyrifDetail: [orang('A', 'Belum Diisi')],
}, true);
cek('rincian menampilkan status Belum Diisi', teksBelum.includes('• A: *Belum Diisi*'));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');
