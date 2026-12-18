/**
 * Cek: helper papan tulis rapat.
 * Jalankan: npm run check:papan-tulis
 */
import {
  batasFaktorSkala,
  batasGoresan,
  batasiGeser,
  buatGoresanTeks,
  gabungPerubahanGoresan,
  geserGoresan,
  goresanDalamLaso,
  goresanTersentuh,
  jarakTitikKeSegmen,
  kotakTampilanSeleksi,
  LATAR_PAPAN,
  normalisasiTitik,
  parsePapan,
  skalaGoresan,
  titikDalamPoligon,
  ukuranKotakTeks,
  VERSI_PAPAN,
} from './papanTulis.ts';
import {
  MODEL_TRANSKRIPSI_PAPAN,
  ambilTeksDariResponsGemini,
  bersihkanTranskripsi,
  buatPayloadTranskripsiPapan,
  buatPromptTranskripsiPapan,
  pesanGalatAiPapan,
} from './papanTulisAi.ts';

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

// ── Seleksi laso ─────────────────────────────────────────────────────────────
const LASO_KOTAK = [
  { x: 0.2, y: 0.2 },
  { x: 0.8, y: 0.2 },
  { x: 0.8, y: 0.8 },
  { x: 0.2, y: 0.8 },
];
cek('titik di dalam poligon', titikDalamPoligon(0.5, 0.5, LASO_KOTAK), true);
cek('titik di luar poligon', titikDalamPoligon(0.1, 0.5, LASO_KOTAK), false);
cek('titik jauh di luar poligon', titikDalamPoligon(2, 2, LASO_KOTAK), false);
cek('poligon kurang dari 3 titik', titikDalamPoligon(0.5, 0.5, LASO_KOTAK.slice(0, 2)), false);

const GORESAN_DALAM = { titik: [
  { x: 0.3, y: 0.3, t: 0.5 },
  { x: 0.7, y: 0.7, t: 0.5 },
] };
const GORESAN_SEBAGIAN = { titik: [
  { x: 0.3, y: 0.3, t: 0.5 },
  { x: 0.9, y: 0.3, t: 0.5 },
] };
cek('goresan seluruhnya di dalam laso', goresanDalamLaso(GORESAN_DALAM, LASO_KOTAK), true);
cek('goresan sebagian di luar laso tidak terpilih', goresanDalamLaso(GORESAN_SEBAGIAN, LASO_KOTAK), false);
cek('titik tunggal di dalam laso', goresanDalamLaso({ titik: [{ x: 0.5, y: 0.5, t: 0.5 }] }, LASO_KOTAK), true);
cek('goresan tanpa titik tidak terpilih', goresanDalamLaso({ titik: [] }, LASO_KOTAK), false);
cek('laso kosong tidak memilih apa pun', goresanDalamLaso(GORESAN_DALAM, []), false);

// ── Batas, geser, dan skala seleksi ──────────────────────────────────────────
cek('batas dua goresan', batasGoresan([
  { titik: [{ x: 0.2, y: 0.6, t: 0.5 }, { x: 0.5, y: 0.1, t: 0.5 }] },
  { titik: [{ x: 0.8, y: 0.4, t: 0.5 }, { x: 0.3, y: 0.9, t: 0.5 }] },
]), { kiri: 0.2, atas: 0.1, kanan: 0.8, bawah: 0.9 });
cek('batas daftar kosong', batasGoresan([]), null);
cek('batas goresan tanpa titik', batasGoresan([{ titik: [] }]), null);

const BATAS = { kiri: 0.25, atas: 0.25, kanan: 0.75, bawah: 0.75 };
cek('geser dibatasi kanan', batasiGeser(BATAS, 0.5, 0.5), { dx: 0.25, dy: 0.25 });
cek('geser dibatasi kiri', batasiGeser(BATAS, -0.5, -0.5), { dx: -0.25, dy: -0.25 });
cek('geser dalam batas tetap', batasiGeser(BATAS, 0.05, -0.1), { dx: 0.05, dy: -0.1 });

const GORESAN_ASLI = {
  id: 'g1', alat: 'pen' as const, warna: '#0f172a', tebal: 4,
  titik: [{ x: 0.5, y: 0.5, t: 0.5 }, { x: 1, y: 0, t: 0.5 }],
};
const GESER = geserGoresan(GORESAN_ASLI, 0.1, -0.2);
cek('geser titik', GESER.titik.map(t => ({ x: t.x, y: t.y })), [{ x: 0.6, y: 0.3 }, { x: 1, y: 0 }]);
cek('geser tidak mengubah tebal', GESER.tebal, 4);
cek('geser tidak memutasi asli', GORESAN_ASLI.titik[0].x, 0.5);

const SKALA_ASLI = {
  id: 'g2', alat: 'stabilo' as const, warna: '#dc2626', tebal: 4,
  titik: [{ x: 0.2, y: 0.2, t: 0.5 }, { x: 0.6, y: 0.6, t: 0.5 }],
};
const DIPERBESAR = skalaGoresan(SKALA_ASLI, 0.2, 0.2, 1.5);
cek('skala poin jangkar tetap', { x: DIPERBESAR.titik[0].x, y: DIPERBESAR.titik[0].y }, { x: 0.2, y: 0.2 });
cek('skala ujung membesar', { x: DIPERBESAR.titik[1].x, y: DIPERBESAR.titik[1].y }, { x: 0.8, y: 0.8 });
cek('skala menyesuaikan tebal', DIPERBESAR.tebal, 6);
cek('skala mempertahankan alat', DIPERBESAR.alat, 'stabilo');
const DIPERKECIL = skalaGoresan({ ...SKALA_ASLI, tebal: 0.4 }, 0.2, 0.2, 0.5);
cek('skala memperkecil titik', DIPERKECIL.titik[1], { x: 0.4, y: 0.4, t: 0.5 });
cek('tebal minimum dijaga', DIPERKECIL.tebal, 0.5);

cek('faktor maks skala jangkar kiri atas', batasFaktorSkala(
  { kiri: 0.25, atas: 0.25, kanan: 0.75, bawah: 0.75 }, 0.25, 0.25,
), 1.5);
cek('faktor maks skala jangkar kanan bawah', batasFaktorSkala(
  { kiri: 0.25, atas: 0.25, kanan: 0.75, bawah: 0.75 }, 0.75, 0.75,
), 1.5);
cek('faktor maks skala dibatasi sumbu terketat', Math.abs(batasFaktorSkala(
  { kiri: 0.1, atas: 0.2, kanan: 0.6, bawah: 0.8 }, 0.1, 0.2,
) - (0.8 / 0.6)) < 1e-9, true);
cek('faktor maks skala titik tunggal tak terbatas', batasFaktorSkala(
  { kiri: 0.5, atas: 0.5, kanan: 0.5, bawah: 0.5 }, 0.5, 0.5,
), Infinity);

const GANTI = gabungPerubahanGoresan(
  [{ ...GORESAN_ASLI }, { ...SKALA_ASLI }],
  [{ ...GORESAN_ASLI, tebal: 9 }],
);
cek('gabung mengganti id cocok mempertahankan urutan', GANTI.map(item => item.id), ['g1', 'g2']);
cek('gabung memakai versi baru', GANTI[0].tebal, 9);
cek('gabung mempertahankan yang lain', GANTI[1].tebal, 4);

const KOTAK_TUNGGAL = kotakTampilanSeleksi([
  { alat: 'pen', tebal: 4, titik: [{ x: 0.5, y: 0.5, t: 0.5 }] },
], 1000, 1000);
cek('kotak tampilan titik tunggal menutup tepi garis', KOTAK_TUNGGAL, {
  x: 498, y: 498, lebar: 4, tinggi: 4,
});
const KOTAK_STABILO = kotakTampilanSeleksi([
  { alat: 'stabilo', tebal: 4, titik: [{ x: 0.5, y: 0.5, t: 0.5 }] },
], 1000, 1000);
cek('kotak tampilan stabilo memakai skala 3x', KOTAK_STABILO, {
  x: 494, y: 494, lebar: 12, tinggi: 12,
});
cek('kotak tampilan dibatasi tepi kanvas', kotakTampilanSeleksi([
  { alat: 'pen', tebal: 4, titik: [{ x: 0, y: 0, t: 0.5 }] },
], 1000, 1000), { x: 0, y: 0, lebar: 2, tinggi: 2 });
cek('kotak tampilan kosong', kotakTampilanSeleksi([], 1000, 1000), null);

const PAPAN_SELEKSI = parsePapan(JSON.stringify({
  ...PAPAN_VALID,
  goresan: [{ ...SKALA_ASLI, titik: DIPERBESAR.titik }],
}));
cek('hasil skala tetap terbaca parsePapan', PAPAN_SELEKSI?.goresan[0]?.titik.length, 2);

// ── Objek teks ketik ─────────────────────────────────────────────────────────
const ukurPalsu = (baris: string, ukuran: number) => baris.length * ukuran * 0.5;
cek('ukuran kotak teks satu baris', ukuranKotakTeks('Halo', 20, ukurPalsu), { lebar: 40, tinggi: 25 });
cek('ukuran kotak teks banyak baris', ukuranKotakTeks('Halo\nDunia!', 20, ukurPalsu), { lebar: 60, tinggi: 50 });
cek('ukuran kotak teks baris kosong tetap terukur', ukuranKotakTeks('', 20, ukurPalsu), { lebar: 1, tinggi: 25 });

const TEKS_BARU = buatGoresanTeks({
  teks: '  Halo dunia  ', warna: '#0f172a', ukuran: 20,
  lebarKanvas: 1000, tinggiKanvas: 500, ukurLebar: ukurPalsu, xPx: 100, yPx: 50,
});
cek('buat teks: alat dan isi', { alat: TEKS_BARU?.alat, teks: TEKS_BARU?.teks, tebal: TEKS_BARU?.tebal }, {
  alat: 'teks', teks: 'Halo dunia', tebal: 20,
});
cek('buat teks: titik sudut ternormalisasi', TEKS_BARU?.titik.map(t => ({ x: t.x, y: t.y })), [
  { x: 0.1, y: 0.1 }, { x: 0.2, y: 0.15 },
]);
cek('buat teks kosong ditolak', buatGoresanTeks({
  teks: '   \n ', warna: '#000', ukuran: 20,
  lebarKanvas: 1000, tinggiKanvas: 500, ukurLebar: ukurPalsu,
}), null);
cek('buat teks kanvas nol ditolak', buatGoresanTeks({
  teks: 'Halo', warna: '#000', ukuran: 20,
  lebarKanvas: 0, tinggiKanvas: 500, ukurLebar: ukurPalsu,
}), null);

const TEKS_POJOK = buatGoresanTeks({
  teks: 'Halo dunia', warna: '#000', ukuran: 20,
  lebarKanvas: 1000, tinggiKanvas: 500, ukurLebar: ukurPalsu, xPx: 950, yPx: 490,
});
cek('buat teks dijepit di dalam kanvas', TEKS_POJOK?.titik.map(t => ({ x: t.x, y: t.y })), [
  { x: 0.9, y: 0.95 }, { x: 1, y: 1 },
]);

const TEKS_LEBAR = buatGoresanTeks({
  teks: 'x'.repeat(60), warna: '#000', ukuran: 20,
  lebarKanvas: 300, tinggiKanvas: 100, ukurLebar: ukurPalsu,
});
cek('buat teks terlalu lebar mengecilkan font', {
  tebal: TEKS_LEBAR?.tebal,
  lebar: Math.round(((TEKS_LEBAR?.titik[1].x ?? 0) - (TEKS_LEBAR?.titik[0].x ?? 0)) * 300),
}, { tebal: 10, lebar: 300 });

const TEKS_TENGAH = buatGoresanTeks({
  teks: 'Halo', warna: '#000', ukuran: 20,
  lebarKanvas: 1000, tinggiKanvas: 500, ukurLebar: ukurPalsu, tengah: true,
});
cek('buat teks di tengah kanvas', TEKS_TENGAH?.titik.map(t => ({ x: t.x, y: t.y })), [
  { x: 0.48, y: 0.475 }, { x: 0.52, y: 0.525 },
]);

cek('penghapus mengenai kotak teks', goresanTersentuh(TEKS_BARU!, 0.15, 0.12, 10, 1000, 500), true);
cek('penghapus meleset dari kotak teks', goresanTersentuh(TEKS_BARU!, 0.3, 0.12, 10, 1000, 500), false);
cek('penghapus mengenai tepi kotak teks', goresanTersentuh(TEKS_BARU!, 0.095, 0.12, 10, 1000, 500), true);

const LASO_TEKS_UTUH = [
  { x: 0.05, y: 0.05 }, { x: 0.3, y: 0.05 }, { x: 0.3, y: 0.3 }, { x: 0.05, y: 0.3 },
];
const LASO_SEBAGIAN = [
  { x: 0.15, y: 0.05 }, { x: 0.3, y: 0.05 }, { x: 0.3, y: 0.3 }, { x: 0.15, y: 0.3 },
];
cek('laso memilih teks bila semua sudut masuk', goresanDalamLaso(TEKS_BARU!, LASO_TEKS_UTUH), true);
cek('laso tidak memilih teks bila sudut terpotong', goresanDalamLaso(TEKS_BARU!, LASO_SEBAGIAN), false);

const bulat6 = (nilai: number) => Math.round(nilai * 1e6) / 1e6;
const titikBulat = (daftar: { x: number; y: number }[]) => daftar.map(t => ({ x: bulat6(t.x), y: bulat6(t.y) }));
const TEKS_GESER = geserGoresan(TEKS_BARU!, 0.05, -0.02);
cek('geser teks mempertahankan isi', TEKS_GESER.teks, 'Halo dunia');
cek('geser teks menggeser kotak', titikBulat(TEKS_GESER.titik), [
  { x: 0.15, y: 0.08 }, { x: 0.25, y: 0.13 },
]);
const TEKS_SKALA = skalaGoresan(TEKS_BARU!, 0.1, 0.1, 2);
cek('skala teks menyesuaikan ukuran font', TEKS_SKALA.tebal, 40);
cek('skala teks memperbesar kotak dari jangkar', titikBulat(TEKS_SKALA.titik), [
  { x: 0.1, y: 0.1 }, { x: 0.3, y: 0.2 },
]);
cek('skala teks mempertahankan isi', TEKS_SKALA.teks, 'Halo dunia');

cek('kotak seleksi teks tanpa tambahan padding', kotakTampilanSeleksi([TEKS_BARU!], 1000, 500), {
  x: 100, y: 50, lebar: 100, tinggi: 25,
});

const PAPAN_TEKS = parsePapan(JSON.stringify({
  versi: VERSI_PAPAN,
  latar: 'putih',
  goresan: [
    {
      id: 't1', alat: 'teks', warna: '#2563eb', tebal: 24, teks: 'Catatan rapat',
      titik: [{ x: 0.4, y: 0.6, t: 0.5 }, { x: 0.1, y: 0.2, t: 0.5 }],
    },
    { id: 't2', alat: 'teks', warna: '#000', tebal: 24, teks: '   ', titik: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }] },
    { id: 't3', alat: 'teks', warna: '#000', tebal: 24, teks: 'Satu titik', titik: [{ x: 0.1, y: 0.1 }] },
    PAPAN_VALID.goresan[0],
  ],
  diperbarui: '2026-12-18T02:00:00.000Z',
}));
cek('parse papan teks: menyisakan teks dan goresan sah', PAPAN_TEKS?.goresan.length, 2);
cek('parse papan teks: urutan kotak dirapikan', PAPAN_TEKS?.goresan[0]?.titik.map(t => ({ x: t.x, y: t.y })), [
  { x: 0.1, y: 0.2 }, { x: 0.4, y: 0.6 },
]);
cek('parse papan teks: isi teks utuh', PAPAN_TEKS?.goresan[0]?.teks, 'Catatan rapat');
cek('parse papan teks: goresan lama tetap terbaca', PAPAN_TEKS?.goresan[1]?.alat, 'pen');

// ── Helper AI transkripsi papan ──────────────────────────────────────────────
cek('daftar model transkripsi tidak kosong', MODEL_TRANSKRIPSI_PAPAN.length > 0, true);
cek('model transkripsi mencakup model utama', MODEL_TRANSKRIPSI_PAPAN.includes('gemini-3.6-flash'), true);

const PAYLOAD_AI = buatPayloadTranskripsiPapan('QUJD', 'image/jpeg');
cek('payload AI: inlineData', PAYLOAD_AI.contents[0].parts[0].inlineData, {
  mimeType: 'image/jpeg', data: 'QUJD',
});
cek('payload AI: prompt teks', PAYLOAD_AI.contents[0].parts[1].text, buatPromptTranskripsiPapan());
cek('prompt meminta transkripsi tanpa markdown', buatPromptTranskripsiPapan().includes('transkripsikan seluruh tulisan tangan'), true);

cek('ambil teks Gemini melewati bagian thought', ambilTeksDariResponsGemini({
  candidates: [{
    content: {
      parts: [
        { thought: true, text: 'rencana internal' },
        { text: 'Halo\n' },
        { text: 'Dunia' },
      ],
    },
  }],
}), 'Halo\nDunia');
cek('ambil teks Gemini tanpa candidates', ambilTeksDariResponsGemini({}), '');
cek('ambil teks Gemini hanya thought kosong', ambilTeksDariResponsGemini({
  candidates: [{ content: { parts: [{ thought: true, text: 'x' }, { text: '   ' }] } }],
}), '');
cek('ambil teks Gemini data bukan objek', ambilTeksDariResponsGemini(null), '');

cek('bersihkan transkripsi lepas pagar kode', bersihkanTranskripsi('```text\r\nHalo\r\nDunia\r\n```'), 'Halo\nDunia');
cek('bersihkan transkripsi teks biasa', bersihkanTranskripsi('  Halo\nDunia  '), 'Halo\nDunia');

cek('pesan galat 401 menyebut login', pesanGalatAiPapan(401).includes('login'), true);
cek('pesan galat 503 menyebut konfigurasi', pesanGalatAiPapan(503).includes('dikonfigurasi'), true);
cek('pesan galat lain menyebut kode', pesanGalatAiPapan(418), 'Permintaan AI gagal (kode 418).');

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek papan-tulis lolos');
