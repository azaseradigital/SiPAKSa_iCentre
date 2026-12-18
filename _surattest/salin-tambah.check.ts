import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  gabungRubrik, gabungMath, gabungHafalan,
  saveSpmbHafalanQuestions, saveSpmbRubrikConfig,
  kunciSalin, saringRubrik, saringMath, saringHafalan,
  kunciKriteria, kunciSoalMath, kunciPaketHafalan,
  RubrikItem, LembagaRubrikConfig, SpmbMathQuestion, SpmbHafalanQuestion,
} from '../src/services/spmbTestConfigService';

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

const kriteria = (id: string, name: string, order: number, category: 'anak' | 'ortu' = 'anak'): RubrikItem =>
  ({ id, name, category, active: true, order, criteria: { '1': 'jelek', '5': 'bagus' } });

const soal = (id: string, no: number, teks: string): SpmbMathQuestion => ({
  id, no, soal: teks, pilihan: { A: '1', B: '2', C: '3', D: '4' }, kunci: 'A', pembahasan: '',
});

const paket = (id: string, paketName: string, surah: number, ayat: [number, number], baris: number): SpmbHafalanQuestion => ({
  id, paketName, surahNumber: surah, surahName: `Surah ${surah}`, halaman: 500 + surah,
  ayatMulai: ayat[0], ayatAkhir: ayat[1], targetBaris: baris, urutan: 0,
});

// ── RUBRIK: pencocokan memakai NAMA, bukan id ────────────────────────────────
const tujuanRubrik: LembagaRubrikConfig = {
  anak: [kriteria('anak_1', 'Bangun Pagi', 1), kriteria('anak_2', 'Sholat Lima Waktu', 2)],
  ortu: [kriteria('ortu_1', 'Komitmen aturan', 1, 'ortu')],
};
const sumberRubrik: LembagaRubrikConfig = {
  // id 'anak_1' sengaja sama: salinan mode ganti dari lembaga lain pasti begitu
  anak: [kriteria('anak_1', 'bangun pagi   ', 1), kriteria('anak_9', 'Prestasi', 2), kriteria('anak_x', '', 3)],
  ortu: [kriteria('ortu_1', 'Komitmen aturan', 1, 'ortu'), kriteria('ortu_7', 'Alasan memilih', 2, 'ortu')],
};
const hasilRubrik = gabungRubrik(sumberRubrik, tujuanRubrik);

cek('kriteria yang namanya sudah ada dilewati (kapital & spasi diabaikan)', () => {
  assert.equal(hasilRubrik.dilewati, 2); // 'bangun pagi   ' dan 'Komitmen aturan'
  assert.equal(hasilRubrik.config.anak.length, 3);
  assert.equal(hasilRubrik.config.ortu.length, 2);
});

cek('kriteria tanpa nama tidak ikut disalin', () => {
  assert.equal(hasilRubrik.config.anak.some(i => i.name === ''), false);
});

cek('item lama tidak digeser: yang baru dipasang paling belakang', () => {
  assert.deepEqual(hasilRubrik.config.anak.map(i => i.name), ['Bangun Pagi', 'Sholat Lima Waktu', 'Prestasi']);
  assert.deepEqual(hasilRubrik.config.ortu.map(i => i.name), ['Komitmen aturan', 'Alasan memilih']);
});

cek('item lama tetap objek aslinya (id, order, indikator tidak berubah)', () => {
  assert.equal(hasilRubrik.config.anak[0], tujuanRubrik.anak[0]);
  assert.equal(hasilRubrik.config.anak[1].id, 'anak_2');
  assert.equal(hasilRubrik.config.anak[1].order, 2);
});

cek('id tempelan tidak menabrak id yang sudah ada di lembaga tujuan', () => {
  const ids = [...hasilRubrik.config.anak, ...hasilRubrik.config.ortu].map(i => i.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.includes('anak_1'), true); // milik tujuan, salinan sumber tidak mengambilnya
});

cek('kategori dijaga: item tempelan ikut kategorinya, tidak nyangkut ke daftar lain', () => {
  assert.equal(hasilRubrik.config.anak.every(i => i.category === 'anak'), true);
  assert.equal(hasilRubrik.config.ortu.every(i => i.category === 'ortu'), true);
});

cek('menyalin ulang dari sumber yang sama tidak menambah apa pun', () => {
  const duaKali = gabungRubrik(sumberRubrik, hasilRubrik.config);
  assert.equal(duaKali.baru, 0);
  assert.equal(duaKali.config.anak.length, 3);
});

// ── MATEMATIKA: identitas = teks soal ────────────────────────────────────────
const tujuanMath = [soal('m_1', 1, 'Hasil dari 12 + 7?')];
const sumberMath = [soal('m_9', 4, ' hasil dari  12 + 7? '), soal('m_8', 5, 'Keliling persegi 4 cm?')];
const hasilMath = gabungMath(sumberMath, tujuanMath);

cek('soal dengan teks sama dianggap sama meski no & id berbeda', () => {
  assert.equal(hasilMath.dilewati, 1);
  assert.equal(hasilMath.baru, 1);
  assert.deepEqual(hasilMath.items.map(q => q.soal), ['Hasil dari 12 + 7?', 'Keliling persegi 4 cm?']);
});

// ── HAFALAN: identitas = paket + surah + rentang ayat, id wajib baru ─────────
const tujuanHafalan = [paket('hafalan_mta_1', 'Paket Utama', 78, [1, 20], 15)];
const sumberHafalan = [
  paket('hafalan_smp_1', 'Paket Cadangan (30)', 67, [1, 12], 10),
  paket('hafalan_smp_2', 'Paket Utama', 78, [1, 20], 15), // sama isinya dengan punyanya MTA
];
const hasilHafalan = gabungHafalan(sumberHafalan, tujuanHafalan, 'MTA');

cek('paket hafalan yang sama isinya dilewati meski id lembaga beda', () => {
  assert.equal(hasilHafalan.dilewati, 1);
  assert.equal(hasilHafalan.baru, 1);
});

cek('paket #1 lembaga tujuan tidak bergeser (dialah pembagi nilai setor)', () => {
  assert.equal(hasilHafalan.items[0].id, 'hafalan_mta_1');
  assert.equal(hasilHafalan.items[0].paketName, 'Paket Utama');
  assert.equal(hasilHafalan.items[0].targetBaris, 15);
});

cek('id salinan memakai kunci lembaga tujuan, bukan id lembaga sumber', () => {
  const baru = hasilHafalan.items[1];
  assert.equal(baru.id.startsWith('hafalan_mta_'), true);
  assert.equal(baru.id === 'hafalan_smp_1', false);
  assert.equal(baru.paketName, 'Paket Cadangan (30)'); // isinya utuh, hanya kuncinya yang baru
});

// ── Centang per butir: hanya yang dipilih yang boleh berpindah lembaga ────────
const pilih = (daftar: string[]) => new Set(daftar);
const RUB = { prestasi: kunciSalin.rubrik(sumberRubrik.anak[1]), alasan: kunciSalin.rubrik(sumberRubrik.ortu[1]), kembar: kunciSalin.rubrik(sumberRubrik.anak[0]) };
const MTH = kunciSalin.math(soal('m_1', 1, 'Hasil dari 12 + 7?'));
const HAF = kunciSalin.hafalan(sumberHafalan[0]);

cek('satu centangan rubrik = satu kriteria baru, kategori lain tidak tersentuh', () => {
  const saring = saringRubrik(sumberRubrik, pilih([RUB.prestasi]));
  const hasil = gabungRubrik(saring, tujuanRubrik);
  assert.equal(hasil.baru, 1);
  assert.deepEqual(saring.anak.map(i => i.name), ['Prestasi']);
  assert.equal(saring.ortu.length, 0, 'ortu tidak boleh ikut kecopet');
  assert.equal(hasil.config.ortu.length, 1); // hanya daftar lama
  assert.equal(hasil.config.anak[2].name, 'Prestasi');
});

cek('centangan dua butir dari dua kategori sekaligus ikut keduanya', () => {
  const hasil = gabungRubrik(saringRubrik(sumberRubrik, pilih([RUB.prestasi, RUB.alasan])), tujuanRubrik);
  assert.equal(hasil.config.anak.length, 3);
  assert.equal(hasil.config.ortu.length, 2);
  assert.equal(hasil.baru, 2);
});

cek('centangan paket hafalan: hanya paket itu yang ditempel, paket #1 tujuan aman', () => {
  const hasil = gabungHafalan(saringHafalan(sumberHafalan, pilih([HAF])), tujuanHafalan, 'MTA');
  assert.equal(hasil.baru, 1);
  assert.equal(hasil.items.length, 2);
  assert.equal(hasil.items[0].id, 'hafalan_mta_1', 'paket #1 pembagi nilai tidak boleh berpindah');
  assert.equal(hasil.items[0].targetBaris, 15);
  assert.equal(hasil.items[1].paketName, 'Paket Cadangan (30)');
});

cek('centangan soal matematika: yang tidak dicentang tidak ikut nyangkut', () => {
  const hasil = gabungMath(saringMath(sumberMath, pilih([kunciSalin.math(sumberMath[1])])), tujuanMath);
  assert.equal(hasil.baru, 1);
  assert.equal(hasil.dilewati, 0);
  assert.deepEqual(hasil.items.map(q => q.soal), ['Hasil dari 12 + 7?', 'Keliling persegi 4 cm?']);
});

cek('butir yang dicentang tapi sudah ada di tujuan = tidak ada yang baru', () => {
  const hasil = gabungRubrik(saringRubrik(sumberRubrik, pilih([RUB.kembar])), tujuanRubrik);
  assert.equal(hasil.baru, 0);
  assert.equal(hasil.config.anak.length, 2, 'daftar tujuan tidak boleh bertambah');
});

cek('kunci butir berbeda antar jenis meski id sama (centang soal ≠ centang kriteria)', () => {
  const hanyaMath = new Set([MTH]);
  assert.equal(saringHafalan(sumberHafalan, hanyaMath).length, 0);
  assert.equal(saringRubrik(sumberRubrik, hanyaMath).anak.length, 0);
  // id 'm_1' dipakai soal tujuan; kunci rubrik 'anak_1' tidak menabraknya
  assert.notEqual(MTH, kunciSalin.rubrik(tujuanRubrik.anak[0]));
});

cek('kelompok yang tidak dicentang sama sekali tidak menghasilkan tulisan baru', () => {
  // persis jalur modal: ambil(key) hanya bila hasil[key].baru > 0
  const matematika = gabungMath(saringMath(sumberMath, new Set()), tujuanMath);
  const hafalan = gabungHafalan(saringHafalan(sumberHafalan, new Set()), tujuanHafalan, 'MTA');
  assert.equal(matematika.baru, 0);
  assert.equal(hafalan.baru, 0);
  assert.deepEqual(matematika.items, tujuanMath, 'daftar lama dikembalikan utuh');
  assert.equal(hafalan.items.length, 1);
});

cek('"Pilih semua" = hasil yang sama dengan menyalin seluruh daftar', () => {
  const semua = new Set([
    ...sumberRubrik.anak.map(kunciSalin.rubrik),
    ...sumberRubrik.ortu.map(kunciSalin.rubrik),
  ]);
  const seluruhnya = gabungRubrik(sumberRubrik, tujuanRubrik);
  const hasil = gabungRubrik(saringRubrik(sumberRubrik, semua), tujuanRubrik);
  assert.equal(hasil.baru, seluruhnya.baru);
  assert.deepEqual(hasil.config.anak.map(i => i.name), seluruhnya.config.anak.map(i => i.name));
});

cek('penanda "sudah ada di tujuan" memakai kunci yang sama dengan gabungan', () => {
  // anak_1 sumber = 'bangun pagi   ' → sudah ada → ditandai, bukan dihitung baru
  assert.equal(kunciKriteria(sumberRubrik.anak[0]), kunciKriteria(tujuanRubrik.anak[0]));
  assert.notEqual(kunciKriteria(sumberRubrik.anak[1]), kunciKriteria(tujuanRubrik.anak[0]));
  assert.equal(kunciSoalMath(soal('m_9', 4, ' Hasil dari  12 + 7? ')), kunciSoalMath(tujuanMath[0]));
  assert.equal(kunciPaketHafalan(paket('hafalan_x_1', 'Paket Utama', 78, [1, 20], 10)), kunciPaketHafalan(tujuanHafalan[0]));
});

// ── Payload nyata: yang terkirim ke Worker = lama + baru, bernomor posisi ────
type Kiriman = { url: string; method?: string; body: any };
let kiriman: Kiriman[] = [];
const fetchAsli = global.fetch;
global.fetch = (async (url: any, init: any): Promise<any> => {
  kiriman.push({ url: String(url), method: init?.method, body: JSON.parse(init?.body || '{}') });
  return { ok: true, json: async () => ({ ok: true }) } as any;
}) as typeof fetch;

const jalankan = async () => {
  kiriman = [];
  // persis yang dilakukan modal: dinomori ulang dari posisi array sebelum disimpan
  await saveSpmbHafalanQuestions('MTA', hasilHafalan.items.map((h, i) => ({ ...h, urutan: i + 1 })));
  const terkirim = kiriman[0].body.items as SpmbHafalanQuestion[];

  cek('hafalan terkirim berisi daftar lama + baru dengan urutan = posisi', () => {
    assert.equal(kiriman[0].url.includes('/api/spmb-config/hafalan?lembaga=MTA'), true);
    assert.deepEqual(terkirim.map(h => [h.paketName, h.urutan]), [['Paket Utama', 1], ['Paket Cadangan (30)', 2]]);
  });
  cek('id dalam satu payload tidak ada yang dobel', () => {
    assert.equal(new Set(terkirim.map(h => h.id)).size, terkirim.length);
  });

  kiriman = [];
  await saveSpmbRubrikConfig('MTA', hasilRubrik.config);
  const rubrikTerkirim = kiriman[0].body.items as RubrikItem[];
  cek('rubrik hasil tambah dikirim dengan order 1..n per kategori', () => {
    assert.deepEqual(rubrikTerkirim.filter(i => i.category === 'anak').map(i => [i.name, i.order]),
      [['Bangun Pagi', 1], ['Sholat Lima Waktu', 2], ['Prestasi', 3]]);
    assert.deepEqual(rubrikTerkirim.filter(i => i.category === 'ortu').map(i => [i.name, i.order]),
      [['Komitmen aturan', 1], ['Alasan memilih', 2]]);
  });
  cek('indikator poin 1-5 ikut tersalin ke kriteria baru', () => {
    const prestasi = rubrikTerkirim.find(i => i.name === 'Prestasi');
    assert.deepEqual(prestasi?.criteria, { '1': 'jelek', '5': 'bagus' });
  });

  global.fetch = fetchAsli;

  // ── Kunci tabel sungguhan: mode tambah tidak boleh menolak / menghapus ─────
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE spmb_hafalan_questions (id TEXT PRIMARY KEY, lembaga TEXT NOT NULL, paket_name TEXT NOT NULL, urutan INTEGER);
    CREATE TABLE spmb_rubrik (id TEXT NOT NULL, lembaga TEXT NOT NULL, name TEXT NOT NULL, order_no INTEGER NOT NULL,
      PRIMARY KEY (id, lembaga));
  `);
  const sisipHafalan = db.prepare('INSERT INTO spmb_hafalan_questions (id, lembaga, paket_name, urutan) VALUES (?,?,?,?)');
  // baris lembaga sumber + tujuan yang sudah ada
  sisipHafalan.run('hafalan_smp_1', 'SMPITA', 'Paket Cadangan (30)', 1);
  sisipHafalan.run('hafalan_mta_1', 'MTA', 'Paket Utama', 1);

  cek('penulisan hasil tambah lolos UNIQUE dan baris lembaga lain tidak hilang', () => {
    db.prepare("DELETE FROM spmb_hafalan_questions WHERE lembaga = 'MTA'").run();
    terkirim.forEach(h => sisipHafalan.run(h.id, 'MTA', h.paketName, h.urutan));
    const { n, mta, smp } = db.prepare(`SELECT COUNT(*) AS n,
      SUM(lembaga='MTA') AS mta, SUM(lembaga='SMPITA') AS smp FROM spmb_hafalan_questions`)
      .get<{ n: number; mta: number; smp: number }>();
    assert.equal(n, 3);
    assert.equal(mta, 2);
    assert.equal(smp, 1, 'bulk-replace hanya menghapus lembaga tujuan');
  });

  const sisipRubrik = db.prepare('INSERT INTO spmb_rubrik (id, lembaga, name, order_no) VALUES (?,?,?,?)');
  cek('rubrik tujuan boleh memakai id yang sama dengan id lembaga sumber', () => {
    sisipRubrik.run('anak_1', 'SMPITA', 'Bangun Pagi', 1);
    for (const i of rubrikTerkirim) sisipRubrik.run(i.id, 'MTA', i.name, i.order);
    const { c } = db.prepare("SELECT COUNT(*) AS c FROM spmb_rubrik WHERE id='anak_1'").get<{ c: number }>();
    assert.equal(c, 2);
  });

  const sisa = hasilHafalan.items.length;
  cek('penyalinan kedua kali dari sumber yang sama tidak menambah baris', () => {
    const lagi = gabungHafalan(sumberHafalan, hasilHafalan.items, 'MTA');
    assert.equal(lagi.baru, 0);
    assert.equal(lagi.items.length, sisa);
  });
};

jalankan().then(() => {
  console.log(`${lulus} pemeriksaan salin-tambah lolos${process.exitCode ? ' — ADA YANG GAGAL' : ''}`);
}).catch(err => {
  global.fetch = fetchAsli;
  console.log('GAGAL  skrip uji:', err?.message);
  process.exitCode = 1;
});
