import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// Skema + baris nyata D1 produksi (November 2026), dipakai untuk membuktikan
// migrasi 056 memberi nomor urut SAMA dengan urutan yang sudah tampil di layar.
const SKEMA = `
CREATE TABLE spmb_hafalan_questions (
  id              TEXT PRIMARY KEY,
  lembaga         TEXT NOT NULL,
  paket_name      TEXT NOT NULL,
  surah_name      TEXT NOT NULL,
  surah_number    INTEGER NOT NULL,
  ayat_mulai      INTEGER NOT NULL,
  ayat_akhir      INTEGER NOT NULL,
  halaman         INTEGER NOT NULL,
  target_baris    INTEGER NOT NULL,
  catatan_penguji TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
)`;

const BARIS: [string, string, string, number][] = [
  ['hafalan_mta_1', 'MTA', 'Paket A  SURAT MARYAM', 15],
  ['hafalan_mta_2', 'MTA', 'Paket B', 15],
  ['sdita_tambahan', 'SDITA', 'Paket Tambahan', 4],
  ['sdita_utama', 'SDITA', 'Paket Utama (Juz 30)', 5],
  ['hafalan_sma_1', 'SMAITA', 'Paket A', 10],
  ['hafalan_sma_2', 'SMAITA', 'Paket B', 10],
  ['hafalan_smp_2', 'SMPITA', 'Paket Cadangan (30)', 10],
  ['hafalan_smp_1', 'SMPITA', 'Paket Utama (Juz 30)', 10],
];

const MIGRASI = readFileSync('cloudflare-worker/migrations/056_spmb_hafalan_urutan.sql', 'utf8');
const ORDER_BARU = 'COALESCE(urutan, 1000000), paket_name';

const db = new DatabaseSync(':memory:');
db.exec(SKEMA);
const sisip = db.prepare(`INSERT INTO spmb_hafalan_questions
  (id, lembaga, paket_name, surah_name, surah_number, ayat_mulai, ayat_akhir, halaman, target_baris, created_at, updated_at)
  VALUES (?, ?, ?, 'An-Naba', 78, 1, 20, 582, ?, '2026-09-21', '2026-09-21')`);
for (const [id, lembaga, paket, baris] of BARIS) sisip.run(id, lembaga, paket, baris);

const urutanLembaga = (lembaga: string, order = ORDER_BARU) =>
  db.prepare(`SELECT paket_name FROM spmb_hafalan_questions WHERE lembaga = ? ORDER BY ${order}`)
    .all<{ paket_name: string }>(lembaga).map(r => r.paket_name);

// Urutan lama: murni nama paket, kolom `urutan` belum ada.
const sebelum = ['MTA', 'SDITA', 'SMAITA', 'SMPITA'].map(l => ({ lembaga: l, daftar: urutanLembaga(l, 'paket_name') }));

db.exec(MIGRASI);

let lulus = 0;
const cek = (label: string, jalankan: () => void) => {
  try { jalankan(); lulus++; } catch (err: any) {
    console.log(`GAGAL  ${label}\n       ${err.message}`);
    process.exitCode = 1;
  }
};

cek('kolom urutan ada dan terisi untuk semua baris', () => {
  const { n, terisi } = db.prepare('SELECT COUNT(*) AS n, COUNT(urutan) AS terisi FROM spmb_hafalan_questions')
    .get<{ n: number; terisi: number }>();
  assert.equal(n, 8);
  assert.equal(terisi, 8);
});

cek('nomor urut selalu 1..n per lembaga, tanpa dobel', () => {
  const rusak = db.prepare(`SELECT lembaga FROM spmb_hafalan_questions GROUP BY lembaga
    HAVING COUNT(*) <> COUNT(DISTINCT urutan) OR MIN(urutan) <> 1 OR MAX(urutan) <> COUNT(*)`)
    .all<{ lembaga: string }>();
  assert.deepEqual(rusak, []);
});

cek('urutan hasil GET sama persis dengan urutan sebelum migrasi', () => {
  for (const { lembaga, daftar } of sebelum) {
    assert.deepEqual(urutanLembaga(lembaga), daftar, `lembaga ${lembaga}`);
  }
});

cek('SMPITA: paket pertama tetap "Paket Cadangan (30)" seperti sebelumnya', () => {
  assert.equal(urutanLembaga('SMPITA')[0], 'Paket Cadangan (30)');
});

cek('baris tanpa urutan (jalur lama) tidak hilang, tampil paling akhir', () => {
  db.prepare(`INSERT INTO spmb_hafalan_questions
    (id, lembaga, paket_name, surah_name, surah_number, ayat_mulai, ayat_akhir, halaman, target_baris, created_at, updated_at)
    VALUES ('warisan', 'MTA', 'Paket Warisan', 'Al-Mulk', 67, 1, 12, 562, 15, '2026-09-21', '2026-09-21')`).run();
  const daftar = urutanLembaga('MTA');
  assert.equal(daftar.length, 3);
  assert.equal(daftar[2], 'Paket Warisan');
  db.prepare("DELETE FROM spmb_hafalan_questions WHERE id = 'warisan'").run();
});

cek('migrasi tidak menimpa urutan yang sudah terisi (dijalankan ulang)', () => {
  db.prepare('UPDATE spmb_hafalan_questions SET urutan = 99 WHERE lembaga = ?').run('MTA');
  db.exec(MIGRASI.split(';').filter(s => /UPDATE/i.test(s)).join(';') + ';');
  const { semua99 } = db.prepare('SELECT COUNT(*) AS semua99 FROM spmb_hafalan_questions WHERE lembaga = ? AND urutan = 99')
    .get<{ semua99: number }>('MTA');
  assert.equal(semua99, 2);
});

console.log(`${lulus} pemeriksaan migrasi 056 lolos${process.exitCode ? ' — ADA YANG GAGAL' : ''}`);
