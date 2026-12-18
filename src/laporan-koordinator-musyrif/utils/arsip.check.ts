/**
 * Cek: arsip laporan musyrif pindah ke D1 (bukan localStorage), tanpa seed contoh
 * dan tanpa filter nama dummy. Jalankan: npm run check:arsip-musyrif
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  laporanSah,
  laporanSahDariBaris,
  bacaArsipLokalLama,
  urutkanLaporanTerbaru,
  LEGACY_TEMPLATE_ID,
} from './arsip.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

function laporan(id: string, updatedAt: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    periode: 'Pekan 1 Januari 2027',
    tanggal: '2027-01-02',
    koordinatorId: 'k1',
    namaKoordinator: 'Ustadz Fulan',
    asramaGedung: 'Asrama Ali',
    kehadiranMusyrifTeks: 'Hadir semua',
    kehadiranMusyrifDetail: [],
    pelanggaranSantri: [],
    santriPerhatianKhususTeks: '',
    santriPerhatianKhususItems: [],
    masalahAsrama: '',
    evaluasiMusyrifTeks: '',
    evaluasiMusyrifItems: [],
    rekomendasi: '',
    createdAt: updatedAt,
    updatedAt,
    ...extra,
  };
}

// ── validasi bentuk laporan ─────────────────────────────────────────────────
cek('laporan skema baru sah', laporanSah(laporan('lap-1', '2027-01-02T00:00:00.000Z')));
cek('null / primitif bukan laporan sah', !laporanSah(null) && !laporanSah('x') && !laporanSah(42));
cek('laporan tanpa id ditolak', !laporanSah(laporan('', '2027-01-02T00:00:00.000Z')));
cek('pelanggaranSantri bukan array ditolak', !laporanSah(laporan('lap-2', '2027-01-02T00:00:00.000Z', { pelanggaranSantri: null })));
cek(
  'dokumen skema lama (presensiMusyrifList/tanggalLaporan) ditolak',
  !laporanSah({
    id: 'lama-1',
    periode: 'Jan 2026',
    tanggalLaporan: '2026-01-01',
    koordinatorName: 'Ustadz Lama',
    kehadiranMusyrif: 'Hadir',
    presensiMusyrifList: [],
    pelanggaranSantri: [],
  }),
);

// ── penyaringan baris D1 + urutan ──────────────────────────────────────────
const baris = [
  laporan('lap-lama', '2027-01-01T00:00:00.000Z'),
  laporan('lap-baru', '2027-01-05T00:00:00.000Z'),
  laporan(LEGACY_TEMPLATE_ID, '2027-01-09T00:00:00.000Z'),
  { id: 'rusak' },
  { id: 'lama-2', periode: 'Jan', kehadiranMusyrif: 'Hadir', pelanggaranSantri: [] },
];
const hasil = laporanSahDariBaris(baris);
cek('templat contoh lama tidak ikut dimuat', hasil.every(l => l.id !== LEGACY_TEMPLATE_ID));
cek('baris rusak / skema lama dilewati', hasil.length === 2 && hasil.every(l => l.id === 'lap-baru' || l.id === 'lap-lama'));
cek('urutan terbaru dulu berdasarkan updatedAt', hasil[0]?.id === 'lap-baru' && hasil[1]?.id === 'lap-lama');

const createdAtSaja = [
  laporan('a', '', { updatedAt: '', createdAt: '2027-01-03T00:00:00.000Z' }),
  laporan('b', '', { updatedAt: '', createdAt: '2027-01-04T00:00:00.000Z' }),
];
const urut = urutkanLaporanTerbaru(createdAtSaja);
cek('updatedAt kosong jatuh ke createdAt', urut[0]?.id === 'b' && urut[1]?.id === 'a');
cek('laporan dengan tanggal tak terbaca tidak crash', urutkanLaporanTerbaru([laporan('c', 'bukan-tanggal')]).length === 1);

// ── arsip localStorage lama untuk migrasi ───────────────────────────────────
cek('arsip lokal null/kosong -> []', bacaArsipLokalLama(null).length === 0 && bacaArsipLokalLama('').length === 0);
cek('arsip lokal JSON rusak -> []', bacaArsipLokalLama('{bukan json').length === 0 && bacaArsipLokalLama('{}').length === 0);
const lokal = bacaArsipLokalLama(
  JSON.stringify([laporan('lap-a', '2027-01-01T00:00:00.000Z'), laporan(LEGACY_TEMPLATE_ID, '2026-09-20T00:00:00.000Z'), { foo: 1 }]),
);
cek('arsip lokal sah dimigrasi, templat & rusak dibuang', lokal.length === 1 && lokal[0]?.id === 'lap-a');

// ── sumber kode: D1 dipakai, seed & filter dummy hilang ────────────────────
const here = dirname(fileURLToPath(import.meta.url));
const storage = readFileSync(join(here, 'storage.ts'), 'utf8');
const initialData = readFileSync(join(here, '..', 'data', 'initialData.ts'), 'utf8');
const app = readFileSync(join(here, '..', 'App.tsx'), 'utf8');
cek('storage menulis/membaca ke D1 lewat docsApi', storage.includes('docsApi.set') && storage.includes('docsApi.list') && storage.includes('docsApi.remove'));
cek('storage tidak memakai seed contoh / filter nama dummy', !storage.includes('SAMPLE_INITIAL_LAPORAN') && !storage.includes('DUMMY_NAMES') && !storage.includes('isDummyReport'));
cek('initialData tidak lagi mengekspor SAMPLE_INITIAL_LAPORAN', !initialData.includes('SAMPLE_INITIAL_LAPORAN'));
cek('App memakai API arsip D1', app.includes('loadLaporanMusyrif') && app.includes('saveLaporanMusyrif') && app.includes('deleteLaporanMusyrif'));
cek('App tidak lagi memakai getStoredLaporan/saveStoredLaporan', !app.includes('getStoredLaporan') && !app.includes('saveStoredLaporan'));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');
