import { DatabaseSync } from 'node:sqlite';
import { updatePelanggaran } from './pelanggaran';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE students (id TEXT PRIMARY KEY, id_santri TEXT, nis TEXT, nama TEXT, status TEXT, points INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE pelanggaran (
    id TEXT PRIMARY KEY, is_deleted INTEGER NOT NULL DEFAULT 0, points_added INTEGER NOT NULL DEFAULT 0,
    student_id TEXT, raw_json TEXT, jenis_pelanggaran TEXT, keterangan TEXT, status TEXT,
    is_draft INTEGER NOT NULL DEFAULT 0, tanggal TEXT, nama_santri TEXT, kelas TEXT, lembaga TEXT,
    deleted_at TEXT, deleted_by TEXT
  );
`);
db.prepare('INSERT INTO students (id, id_santri, nis, nama, status, points) VALUES (?, ?, ?, ?, ?, ?)').run('st1', '24.01.001', '1001', 'Santri Satu', 'Aktif', 5);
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

// ── pindah santri & edit dari laporan musyrif ───────────────────────────────
db.prepare('INSERT INTO students (id, id_santri, nis, nama, status, points) VALUES (?, ?, ?, ?, ?, ?)').run('st2', '24.01.002', '1002', 'Santri Dua', 'Aktif', 1);
db.prepare("UPDATE students SET points = 10 WHERE id = 'st1'").run();
db.prepare("INSERT INTO pelanggaran (id, student_id, points_added, is_deleted, status, raw_json) VALUES ('pel-2', 'st1', 3, 0, 'applied', '{}')").run();

const studentPointsById = (id: string) => Number((db.prepare('SELECT points FROM students WHERE id = ?').get(id) as any).points);

async function patchPada(id: string, body: Record<string, unknown>) {
  const req = new Request(`http://local/api/pelanggaran/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const res = await updatePelanggaran(req, env, new Headers(), null, id);
  return { status: res.status, body: await res.json() as any };
}

let p = await patchPada('pel-2', { studentId: 'st2', namaSantri: 'Santri Dua', jenisPelanggaran: 'Terlambat', pointsAdded: 3 });
cek('pindah santri: status 200', p.status, 200);
cek('pindah santri: st1 −3 (10 → 7)', studentPointsById('st1'), 7);
cek('pindah santri: st2 +3 (1 → 4)', studentPointsById('st2'), 4);
cek('pindah santri: kolom student_id = st2', (db.prepare("SELECT student_id FROM pelanggaran WHERE id = 'pel-2'").get() as any).student_id, 'st2');
cek('pindah santri: pointsAdjusted = 3', p.body.data.pointsAdjusted, 3);

p = await patchPada('pel-2', { studentId: 'st2', pointsAdded: 5 });
cek('edit poin setelah pindah: st2 +2 (4 → 6)', studentPointsById('st2'), 6);
cek('edit poin setelah pindah: st1 tetap 7', studentPointsById('st1'), 7);

p = await patchPada('pel-2', { studentId: '', namaSantri: 'Santri Satu' });
cek('pindah tanpa id (lewat nama): st2 −5 (6 → 1)', studentPointsById('st2'), 1);
cek('pindah tanpa id (lewat nama): st1 +5 (7 → 12)', studentPointsById('st1'), 12);

p = await patchPada('pel-2', { studentId: '', namaSantri: 'Tidak Ada' });
cek('santri tujuan tak dikenal ditolak 400', p.status, 400);
cek('penolakan: poin tak berubah', [studentPointsById('st1'), studentPointsById('st2')], [12, 1]);

p = await patchPada('pel-2', { jenisPelanggaran: 'Terlambat sholat' });
cek('edit tanpa studentId: poin tetap', [studentPointsById('st1'), studentPointsById('st2')], [12, 1]);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lolos');
