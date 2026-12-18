/**
 * Cek: daftar Santri Perlu Perhatian Khusus terstruktur — hitungan hanya
 * menghitung santri bernama, baris kosong diabaikan, dan formatter memuat
 * baris terstruktur.
 * Jalankan: npm run check:perhatian-musyrif
 */
import {
  buatIdPerhatianKhusus,
  buatItemPerhatianKhusus,
  hitungSantriPerhatianKhusus,
} from './perhatianKhusus.ts';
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

// Pembuatan id & item
const id1 = buatIdPerhatianKhusus(1700000000000, 0.123456);
const id2 = buatIdPerhatianKhusus(1700000000000, 0.654321);
cek('id berawalan pkh-', id1.startsWith('pkh-'));
cek('id deterministik untuk input sama', id1 === buatIdPerhatianKhusus(1700000000000, 0.123456));
cek('id berbeda untuk acak berbeda', id1 !== id2);

const itemBaru = buatItemPerhatianKhusus(1700000000000, 0.5);
cek('item baru punya id', itemBaru.id.startsWith('pkh-'));
cek('item baru semua kolom kosong', itemBaru.santriId === '' && itemBaru.namaSantri === '' && itemBaru.kelas === '' && itemBaru.alasan === '' && itemBaru.tindakLanjut === '');

// Hitungan
cek('undefined -> 0', hitungSantriPerhatianKhusus(undefined) === 0);
cek('daftar kosong -> 0', hitungSantriPerhatianKhusus([]) === 0);
cek('baris tanpa nama tidak dihitung', hitungSantriPerhatianKhusus([buatItemPerhatianKhusus()]) === 0);
cek('nama hanya spasi tidak dihitung', hitungSantriPerhatianKhusus([{ ...buatItemPerhatianKhusus(), namaSantri: '   ' }]) === 0);
cek('baris bernama dihitung', hitungSantriPerhatianKhusus([
  { ...buatItemPerhatianKhusus(), namaSantri: 'Fatih' },
  { ...buatItemPerhatianKhusus(), namaSantri: 'Zikri' },
  buatItemPerhatianKhusus(),
]) === 2);

// Formatter memuat baris terstruktur tanpa teks bebas
const laporan: any = {
  id: 'lap-1',
  periode: '2026-12',
  tanggal: '2026-12-18',
  koordinatorId: '',
  namaKoordinator: '',
  asramaGedung: 'Semua Asrama / Gabungan',
  kehadiranMusyrifTeks: '',
  kehadiranMusyrifDetail: [],
  pelanggaranSantri: [],
  santriPerhatianKhususTeks: '',
  santriPerhatianKhususItems: [
    { id: 'pkh-1', santriId: 's1', namaSantri: 'Fatih', kelas: 'VII-B', alasan: 'Demam istirahat di UKS', tindakLanjut: 'Kontrol ke klinik' },
    { id: 'pkh-2', santriId: 's2', namaSantri: 'Zikri', kelas: 'X', alasan: 'Adaptasi hafalan' },
  ],
  masalahAsrama: '',
  evaluasiMusyrifTeks: '',
  evaluasiMusyrifItems: [],
  rekomendasi: '',
  createdAt: '',
  updatedAt: '',
};
const teks = formatLaporanToText(laporan, false);
cek('formatter memuat santri terstruktur', teks.includes('1. Fatih (VII-B): Demam istirahat di UKS [Tindak lanjut: Kontrol ke klinik]'));
cek('formatter memuat santri kedua', teks.includes('2. Zikri (X): Adaptasi hafalan'));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');
