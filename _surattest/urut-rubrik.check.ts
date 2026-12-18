import assert from 'node:assert/strict';
import { pindahIndex, saveSpmbRubrikConfig, saveSpmbMathQuestions, saveSpmbHafalanQuestions, RubrikItem, LembagaRubrikConfig } from '../src/services/spmbTestConfigService';

let lulus = 0;
const cek = (label: string, jalankan: () => void) => {
  try {
    jalankan();
    lulus++;
  } catch (err: any) {
    console.log(`GAGAL  ${label}\n       ${err.message}`);
    process.exitCode = 1;
  }
};

const item = (nama: string, order: number, category: 'anak' | 'ortu' = 'anak'): RubrikItem => ({
  id: nama, name: nama, category, active: true, order, criteria: {},
});

// ── pindahIndex ──────────────────────────────────────────────────────────────
const asal = ['A', 'B', 'C', 'D', 'E'];

cek('turun satu: B ke posisi C', () => {
  assert.deepEqual(pindahIndex(asal, 1, 2), ['A', 'C', 'B', 'D', 'E']);
});

cek('naik satu: E ke posisi D', () => {
  assert.deepEqual(pindahIndex(asal, 4, 3), ['A', 'B', 'C', 'E', 'D']);
});

cek('loncat jauh: A ke paling bawah', () => {
  assert.deepEqual(pindahIndex(asal, 0, 4), ['B', 'C', 'D', 'E', 'A']);
});

cek('array asal tidak diubah', () => {
  pindahIndex(asal, 0, 4);
  assert.deepEqual(asal, ['A', 'B', 'C', 'D', 'E']);
});

cek('naik lalu turun = kembali seperti semula', () => {
  assert.deepEqual(pindahIndex(pindahIndex(asal, 2, 0), 0, 2), asal);
});

cek('jumlah item tetap, tidak ada yang hilang atau ganda', () => {
  for (let dari = 0; dari < asal.length; dari++) {
    for (let ke = 0; ke < asal.length; ke++) {
      const hasil = pindahIndex(asal, dari, ke);
      assert.equal(hasil.length, asal.length);
      assert.deepEqual([...hasil].sort(), [...asal].sort());
    }
  }
});

// ── saveSpmbRubrikConfig: urutan layar yang dikirim, bukan order lama ────────
type Kiriman = { url: string; method: string; body: any };
let kiriman: Kiriman[] = [];
const fetchAsli = global.fetch;
global.fetch = (async (url: any, init: any): Promise<any> => {
  kiriman.push({ url: String(url), method: init?.method, body: JSON.parse(init?.body || '{}') });
  return { ok: true, json: async () => ({ ok: true }) } as any;
}) as typeof fetch;

const rubrik: LembagaRubrikConfig = {
  // order lama sengaja acak: inilah keadaan setelah user menukar posisi lewat tombol
  anak: [item('Prestasi', 13, 'anak'), item('Bangun Pagi', 1, 'anak'), item('Sholat Lima Waktu', 7, 'anak')],
  ortu: [item('Komitmen aturan', 16, 'ortu'), item('Alasan memilih', 2, 'ortu')],
};

const jalankan = async () => {
  kiriman = [];
  await saveSpmbRubrikConfig('SMPITA', rubrik);
  const items = kiriman[0].body.items as RubrikItem[];

  cek('payload berisi seluruh item (anak + ortu)', () => assert.equal(items.length, 5));
  cek('nomor urut anak = posisi di layar (1,2,3)', () => {
    assert.deepEqual(items.filter(i => i.category === 'anak').map(i => [i.name, i.order]),
      [['Prestasi', 1], ['Bangun Pagi', 2], ['Sholat Lima Waktu', 3]]);
  });
  cek('nomor urut ortu dihitung sendiri (1,2), tidak meneruskan nomor anak', () => {
    assert.deepEqual(items.filter(i => i.category === 'ortu').map(i => [i.name, i.order]),
      [['Komitmen aturan', 1], ['Alasan memilih', 2]]);
  });
  cek('nama kriteria tidak berubah saat menukar posisi', () => {
    assert.deepEqual([...items.map(i => i.name)].sort(), ['Alasan memilih', 'Bangun Pagi', 'Komitmen aturan', 'Prestasi', 'Sholat Lima Waktu']);
  });

  // Soal matematika: `no` di server mengikuti posisi array, jadi klien harus mengirim
  // daftar yang sudah ditukar + dinomori ulang agar badge & lembar cetak cocok.
  kiriman = [];
  await saveSpmbMathQuestions('SMPITA', [
    { id: 'q2', no: 1, soal: 'soal kedua', pilihan: { A: '', B: '', C: '', D: '' }, kunci: 'B', pembahasan: '' },
    { id: 'q1', no: 2, soal: 'soal pertama', pilihan: { A: '', B: '', C: '', D: '' }, kunci: 'A', pembahasan: '' },
  ]);
  cek('soal dikirim apa adanya dan tetap 2 butir', () => {
    assert.equal(kiriman[0].url.includes('/api/spmb-config/math?lembaga=SMPITA'), true);
    assert.deepEqual(kiriman[0].body.items.map((q: any) => q.soal), ['soal kedua', 'soal pertama']);
  });
  // Paket hafalan: `urutan` kolom barunya (migrasi D1 056), jadi posisi array harus ikut terkirim.
  kiriman = [];
  await saveSpmbHafalanQuestions('SMPITA', [
    { id: 'hafalan_smp_2', paketName: 'Paket Cadangan (30)', surahNumber: 67, surahName: 'Al-Mulk', halaman: 562, ayatMulai: 1, ayatAkhir: 12, targetBaris: 10, urutan: 7 },
    { id: 'hafalan_smp_1', paketName: 'Paket Utama (Juz 30)', surahNumber: 78, surahName: "An-Naba'", halaman: 582, ayatMulai: 1, ayatAkhir: 20, targetBaris: 10, urutan: 2 },
  ]);
  cek('paket hafalan terkirim dengan urutan = posisi layar (bukan urutan lama)', () => {
    assert.equal(kiriman[0].url.includes('/api/spmb-config/hafalan?lembaga=SMPITA'), true);
    assert.deepEqual(kiriman[0].body.items.map((h: any) => [h.paketName, h.urutan]),
      [['Paket Cadangan (30)', 1], ['Paket Utama (Juz 30)', 2]]);
  });
  cek('isi paket hafalan tidak berubah saat ditata ulang', () => {
    const utama = kiriman[0].body.items.find((h: any) => h.paketName === 'Paket Utama (Juz 30)');
    assert.equal(utama.targetBaris, 10);
    assert.equal(utama.surahNumber, 78);
  });
};

jalankan().then(() => {
  global.fetch = fetchAsli;
  console.log(`${lulus} pemeriksaan lolos${process.exitCode ? ' — ADA YANG GAGAL' : ''}`);
});
