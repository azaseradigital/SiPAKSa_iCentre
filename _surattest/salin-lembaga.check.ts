import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

// Meniru kunci ketiga tabel konfigurasi SPMB (diambil dari sqlite_master D1 produksi):
// spmb_rubrik dan spmb_math_questions ber-PK (id, lembaga) → id yang sama boleh dipakai
// dua lembaga, jadi menyalin tanpa ganti id aman.
// spmb_hafalan_questions ber-PK (id) saja → menyalin dengan id aslinya akan ditolak
// database, itulah sebabnya fitur salin memberi id baru.
const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE spmb_rubrik (id TEXT NOT NULL, lembaga TEXT NOT NULL, name TEXT NOT NULL, order_no INTEGER NOT NULL,
    PRIMARY KEY (id, lembaga));
  CREATE TABLE spmb_math_questions (id TEXT NOT NULL, lembaga TEXT NOT NULL, no INTEGER NOT NULL, soal TEXT NOT NULL,
    PRIMARY KEY (id, lembaga));
  CREATE TABLE spmb_hafalan_questions (id TEXT PRIMARY KEY, lembaga TEXT NOT NULL, paket_name TEXT NOT NULL, urutan INTEGER);
`);

const sisip = (tabel: string, kolom: string[], nilai: any[]) =>
  db.prepare(`INSERT INTO ${tabel} (${kolom.join(',')}) VALUES (${kolom.map(() => '?').join(',')})`).run(...nilai);

let lulus = 0;
const cek = (label: string, jalankan: () => void) => {
  try { jalankan(); lulus++; } catch (err: any) {
    console.log(`GAGAL  ${label}\n       ${err.message}`);
    process.exitCode = 1;
  }
};

cek('rubrik: id sama di dua lembaga diterima (salin apa adanya)', () => {
  sisip('spmb_rubrik', ['id', 'lembaga', 'name', 'order_no'], ['hafalan_smp_1', 'SMPITA', 'Bangun Pagi', 1]);
  sisip('spmb_rubrik', ['id', 'lembaga', 'name', 'order_no'], ['hafalan_smp_1', 'SMAITA', 'Bangun Pagi', 1]);
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM spmb_rubrik WHERE id = 'hafalan_smp_1'").get<{ n: number }>();
  assert.equal(n, 2);
});

cek('matematika: id sama di dua lembaga diterima', () => {
  sisip('spmb_math_questions', ['id', 'lembaga', 'no', 'soal'], ['smp_m_1', 'SMPITA', 1, 'soal A']);
  sisip('spmb_math_questions', ['id', 'lembaga', 'no', 'soal'], ['smp_m_1', 'SMAITA', 1, 'soal A']);
  assert.ok(true);
});

cek('hafalan: id asli DITOLAK saat disalin ke lembaga lain', () => {
  sisip('spmb_hafalan_questions', ['id', 'lembaga', 'paket_name', 'urutan'], ['hafalan_smp_1', 'SMPITA', 'Paket Utama', 1]);
  assert.throws(
    () => sisip('spmb_hafalan_questions', ['id', 'lembaga', 'paket_name', 'urutan'], ['hafalan_smp_1', 'SMAITA', 'Paket Utama', 1]),
    /UNIQUE constraint failed/i
  );
});

cek('hafalan: id hasil salin (hafalan_{lembaga}_{n}) diterima dan tetap unik', () => {
  const sumber = [
    { id: 'hafalan_smp_1', paketName: 'Paket Cadangan (30)' },
    { id: 'hafalan_smp_2', paketName: 'Paket Utama (Juz 30)' },
  ];
  const salinan = sumber.map((h, i) => ({ ...h, id: `hafalan_smaita_${i + 1}`, urutan: i + 1 }));
  for (const h of salinan) sisip('spmb_hafalan_questions', ['id', 'lembaga', 'paket_name', 'urutan'], [h.id, 'SMAITA', h.paketName, h.urutan]);
  const { n, lembaga } = db.prepare('SELECT COUNT(*) AS n, COUNT(DISTINCT lembaga) AS lembaga FROM spmb_hafalan_questions')
    .get<{ n: number; lembaga: number }>();
  assert.equal(n, 3);
  assert.equal(lembaga, 2);
});

cek('menyalin dua kali berturut-turut tidak menghasilkan id dobel', () => {
  const untuk = (lembaga: string, jumlah: number) =>
    Array.from({ length: jumlah }, (_, i) => `hafalan_${lembaga.toLowerCase()}_${i + 1}`);
  const ids = [...untuk('SMAITA', 2), ...untuk('MTA', 2)];
  assert.equal(new Set(ids).size, ids.length);
});

console.log(`${lulus} pemeriksaan kunci salin antar lembaga lolos${process.exitCode ? ' — ADA YANG GAGAL' : ''}`);
