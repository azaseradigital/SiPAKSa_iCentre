/**
 * Cek: bulk-upsert santri tidak boleh menghapus poin saat payload tidak
 * mengirim `points` (regresi Generate ID Santri 2026-12-15).
 * Jalankan: npm run check:points-bulk
 */
import { DatabaseSync } from 'node:sqlite';
import {
  buildBulkUpsertStudentStatement,
  resolusiPointsBulkUpsert,
} from './students.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

// ── Unit: keputusan overwrite ────────────────────────────────────────────────
cek('points undefined → jangan timpa', !resolusiPointsBulkUpsert(undefined).overwrite);
cek('points null → jangan timpa', !resolusiPointsBulkUpsert(null).overwrite);
cek('points kosong → jangan timpa', !resolusiPointsBulkUpsert('').overwrite);
cek('points NaN → jangan timpa', !resolusiPointsBulkUpsert('abc').overwrite);
cek('points 0 eksplisit → timpa dengan 0', resolusiPointsBulkUpsert(0).overwrite && resolusiPointsBulkUpsert(0).value === 0);
cek('points 5 → timpa dengan 5', resolusiPointsBulkUpsert(5).overwrite && resolusiPointsBulkUpsert(5).value === 5);
cek('points "12" → timpa dengan 12', resolusiPointsBulkUpsert('12').overwrite && resolusiPointsBulkUpsert('12').value === 12);

// ── Integrasi: SQL asli dijalankan di SQLite ─────────────────────────────────
const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE students (
    id TEXT PRIMARY KEY,
    nama TEXT NOT NULL,
    nis TEXT, nisn TEXT, nik TEXT, jenisKelamin TEXT,
    kelas TEXT NOT NULL DEFAULT '', tingkat TEXT NOT NULL DEFAULT '', angkatan TEXT,
    namaHalaqah TEXT, guruHalaqah TEXT, totalHafalan REAL, targetJuz REAL,
    dormitory TEXT NOT NULL DEFAULT 'Non Asrama', points REAL NOT NULL DEFAULT 0,
    tempatLahir TEXT, tanggalLahir TEXT, alamat TEXT,
    namaAyah TEXT, namaIbu TEXT, hpOrtu TEXT, nfcUid TEXT, id_santri TEXT,
    noTes TEXT, status TEXT NOT NULL DEFAULT 'Aktif', createdAt TEXT, updatedAt TEXT
  );
`);

const now = '2026-12-16T00:00:00.000Z';
const jalankan = (s: Record<string, unknown>) => {
  const stmt = buildBulkUpsertStudentStatement(s as any, now, String(s.id_santri ?? ''));
  db.prepare(stmt.sql).run(...stmt.params);
};
const baca = (id: string) => db.prepare('SELECT * FROM students WHERE id = ?').get(id) as Record<string, any>;

db.prepare(`INSERT INTO students (id, nama, kelas, points, id_santri, status) VALUES (?, ?, ?, ?, ?, ?)`)
  .run('s1', 'Nama Lama', 'Lama', 7, '2526.03.0001', 'Aktif');

// Payload parsial ala Generate ID Santri: tanpa points.
jalankan({ id: 's1', nama: 'Nama Baru', id_santri: '2526.03.0001', updatedAt: now });
const setelahParsial = baca('s1');
cek('tanpa points: saldo lama (7) tetap', setelahParsial.points === 7);
cek('tanpa points: field lain tetap ter-update', setelahParsial.nama === 'Nama Baru');

// Payload eksplisit points: 0 tetap boleh menimpa (mis. koreksi admin).
jalankan({ id: 's1', nama: 'Nama Baru', points: 0 });
cek('points 0 eksplisit: saldo jadi 0', baca('s1').points === 0);

// Payload eksplisit points: 12.
jalankan({ id: 's1', nama: 'Nama Baru', points: 12 });
cek('points 12 eksplisit: saldo jadi 12', baca('s1').points === 12);

// Santri baru tanpa points: default 0.
jalankan({ id: 's2', nama: 'Santri Baru' });
cek('santri baru tanpa points: saldo 0', baca('s2').points === 0);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lolos');
