import { DatabaseSync } from 'node:sqlite';
import { updatePelanggaran } from './pelanggaran';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE students (id TEXT PRIMARY KEY, id_santri TEXT, nis TEXT, points INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE pelanggaran (
    id TEXT PRIMARY KEY, is_deleted INTEGER NOT NULL DEFAULT 0, points_added INTEGER NOT NULL DEFAULT 0,
    student_id TEXT, raw_json TEXT, jenis_pelanggaran TEXT, keterangan TEXT, status TEXT,
    is_draft INTEGER NOT NULL DEFAULT 0, tanggal TEXT, nama_santri TEXT, kelas TEXT, lembaga TEXT,
    deleted_at TEXT, deleted_by TEXT
  );
`);
db.prepare('INSERT INTO students (id, id_santri, nis, points) VALUES (?, ?, ?, ?)').run('st1', '24.01.001', '1001', 5);
db.prepare('INSERT INTO pelanggaran (id, student_id, points_added, is_deleted, status, raw_json) VALUES (?, ?, ?, 0, ?, ?)')
  .run('pel-1', 'st1', 2, 'applied', '{}');

const env = {
  DB: {
    prepare(sql: string) {
      const stmt = db.prepare(sql);
      const bound = {
        bind(...args: unknown[]) {
          return {
            first: async () => stmt.get(...(args as any[])) ?? null,
            run: async () => stmt.run(...(args as any[])),
            all: async () => ({ results: stmt.all(...(args as any[])) }),
          };
        },
      };
      return bound;
    },
  },
} as any;

const studentPoints = () => Number((db.prepare('SELECT points FROM students WHERE id = ?').get('st1') as any).points);
const rowPoints = () => Number((db.prepare('SELECT points_added FROM pelanggaran WHERE id = ?').get('pel-1') as any).points_added);
const deleted = () => Number((db.prepare('SELECT is_deleted FROM pelanggaran WHERE id = ?').get('pel-1') as any).is_deleted);

async function patch(body: Record<string, unknown>) {
  const req = new Request('http://local/api/pelanggaran/pel-1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const res = await updatePelanggaran(req, env, new Headers(), null, 'pel-1');
  return await res.json() as any;
}

let gagal = 0;
function cek(nama: string, aktual: unknown, harap: unknown) {
  const ok = JSON.stringify(aktual) === JSON.stringify(harap);
  if (!ok) gagal++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${nama}${ok ? '' : ` (dapat ${JSON.stringify(aktual)}, harap ${JSON.stringify(harap)})`}`);
}

let r = await patch({ pointsAdded: 4 });
cek('edit poin 2 → 4: poin santri +2 (5 → 7)', studentPoints(), 7);
cek('edit poin: pointsAdjusted = 2', r.data.pointsAdjusted, 2);
cek('edit poin: kolom points_added = 4', rowPoints(), 4);

r = await patch({ pointsAdded: 4 });
cek('edit ulang nominal sama: poin tetap 7', studentPoints(), 7);
cek('edit ulang nominal sama: pointsAdjusted = 0', r.data.pointsAdjusted, 0);

r = await patch({ isDeleted: true });
cek('arsipkan: poin santri −4 (7 → 3)', studentPoints(), 3);
cek('arsipkan: is_deleted = 1', deleted(), 1);

r = await patch({ pointsAdded: 2 });
cek('edit nominal saat arsip: poin tetap 3', studentPoints(), 3);
cek('edit nominal saat arsip: points_added = 2', rowPoints(), 2);

r = await patch({ isDeleted: false });
cek('pulihkan: poin santri +2 (3 → 5)', studentPoints(), 5);
cek('pulihkan: is_deleted = 0', deleted(), 0);

r = await patch({ pointsAdded: -3 });
cek('edit jadi reward −3: poin 5 + (−3 − 2) → 0 (floor)', studentPoints(), 0);
cek('edit jadi reward: pointsAdjusted = −5', r.data.pointsAdjusted, -5);

r = await patch({ status: 'applied' });
cek('update status saja: poin tetap 0', studentPoints(), 0);
cek('update status saja: pointsAdjusted = 0', r.data.pointsAdjusted, 0);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lolos');
