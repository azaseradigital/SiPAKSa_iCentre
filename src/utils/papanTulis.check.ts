/**
 * Cek: helper papan tulis rapat.
 * Jalankan: npm run check:papan-tulis
 */
import {
  goresanTersentuh,
  jarakTitikKeSegmen,
  LATAR_PAPAN,
  normalisasiTitik,
  parsePapan,
  VERSI_PAPAN,
} from './papanTulis.ts';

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

// ── Normalisasi titik ────────────────────────────────────────────────────────
const KOTAK = { left: 100, top: 50, width: 800, height: 600 };
cek('titik di tengah kanvas', normalisasiTitik(500, 350, KOTAK), { x: 0.5, y: 0.5, t: 0.5 });
cek('titik di luar kanvas dibatasi 0', normalisasiTitik(0, 0, KOTAK, -1), { x: 0, y: 0, t: 0 });
cek('titik di luar kanvas dibatasi 1', normalisasiTitik(2000, 2000, KOTAK, 2), { x: 1, y: 1, t: 1 });
cek('kanvas berukuran nol tidak NaN', normalisasiTitik(10, 10, { left: 0, top: 0, width: 0, height: 0 }), {
  x: 0, y: 0, t: 0.5,
});

// ── Jarak titik ke ruas garis ────────────────────────────────────────────────
cek('titik tepat di ruas', jarakTitikKeSegmen(5, 0, 0, 0, 10, 0), 0);
cek('titik tegak lurus di tengah', jarakTitikKeSegmen(5, 3, 0, 0, 10, 0), 3);
cek('titik di luar ujung ruas', jarakTitikKeSegmen(13, 4, 0, 0, 10, 0), 5);
cek('ruas titik (degenerat)', jarakTitikKeSegmen(3, 4, 0, 0, 0, 0), 5);

// ── Penghapus berbasis goresan ───────────────────────────────────────────────
const GARIS = { tebal: 4, titik: [
  { x: 0.1, y: 0.5, t: 0.5 },
  { x: 0.9, y: 0.5, t: 0.5 },
] };
const TITIK_TUNGGAL = { tebal: 4, titik: [{ x: 0.5, y: 0.5, t: 0.5 }] };
cek('garis tersentuh di tengah', goresanTersentuh(GARIS, 0.5, 0.5, 16, 1000, 1000), true);
cek('garis tidak tersentuh jauh', goresanTersentuh(GARIS, 0.5, 0.9, 16, 1000, 1000), false);
cek('titik tunggal tersentuh', goresanTersentuh(TITIK_TUNGGAL, 0.51, 0.5, 12, 1000, 1000), true);
cek('titik tunggal jauh tidak tersentuh', goresanTersentuh(TITIK_TUNGGAL, 0.7, 0.5, 12, 1000, 1000), false);
cek('goresan kosong tidak tersentuh', goresanTersentuh({ tebal: 4, titik: [] }, 0.5, 0.5, 16, 1000, 1000), false);

// ── Parse data tersimpan ─────────────────────────────────────────────────────
const PAPAN_VALID = {
  versi: VERSI_PAPAN,
  latar: 'grid',
  goresan: [{
    id: 'g1', alat: 'pen', warna: '#0f172a', tebal: 4,
    titik: [{ x: 0.2, y: 0.3, t: 0.8 }, { x: 0.4, y: 0.6, t: 0.8 }],
  }],
  diperbarui: '2026-12-09T02:00:00.000Z',
};
const papan = parsePapan(JSON.stringify(PAPAN_VALID));
cek('parse papan valid: versi', papan?.versi, VERSI_PAPAN);
cek('parse papan valid: latar', papan?.latar, 'grid');
cek('parse papan valid: jumlah goresan', papan?.goresan.length, 1);
cek('parse papan valid: titik utuh', papan?.goresan[0].titik.length, 2);
cek('parse JSON rusak', parsePapan('{bukan json'), null);
cek('parse kosong', parsePapan(''), null);
cek('parse versi tak dikenal', parsePapan(JSON.stringify({ ...PAPAN_VALID, versi: 99 })), null);
cek('parse latar tak dikenal jatuh ke putih', parsePapan(JSON.stringify({ ...PAPAN_VALID, latar: 'hitam' }))?.latar, 'putih');
const papanRusak = parsePapan(JSON.stringify({
  versi: VERSI_PAPAN,
  latar: 'putih',
  goresan: [
    { alat: 'pen', warna: '#000', tebal: 4, titik: [] },
    { alat: 'spidol', warna: '#000', tebal: 4, titik: [{ x: 0.1, y: 0.1 }] },
    { alat: 'pen', warna: '#000', tebal: 0, titik: [{ x: 0.1, y: 0.1 }] },
    'bukan goresan',
  ],
}));
cek('parse membuang goresan tidak sah', papanRusak?.goresan.length, 0);
cek('daftar latar tersedia', LATAR_PAPAN, ['putih', 'grid', 'titik']);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek papan-tulis lolos');
