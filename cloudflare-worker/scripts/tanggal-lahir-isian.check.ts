/**
 * scripts/tanggal-lahir-isian.check.ts
 *
 * Bukti level rute untuk laporan 2026-12-19 (santri 25.03.999): koreksi tanggal
 * lahir lewat dialog Edit Data Santri harus tersimpan, bukan balik ke turunan NIK
 * sambil tetap memberi toast "berhasil".
 *
 * D1 ditiru SQLite in-memory, jadi tidak ada satu pun baris produksi yang tersentuh.
 *
 * Jalankan dari folder cloudflare-worker:
 *   npm run check:ttl-isian
 */
import { DatabaseSync } from 'node:sqlite';
import { patchStudent, updateStudent, bulkPatchStudents } from '../src/routes/students';
import type { DecodedToken } from '../src/auth';

// NIK contoh (bukan data nyata): wilayah 19.01.01, perempuan 15 Mei 2010, urut 9999.
const NIK = '1901015505109999';
const TANGGAL_DARI_NIK = '2010-05-15';
const TANGGAL_KOREKSI = '2010-05-20';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE students (
    id TEXT PRIMARY KEY, nama TEXT NOT NULL, nis TEXT, nisn TEXT, nik TEXT,
    nik_hijrah TEXT, nik_dapodik TEXT, hijrah_id TEXT, jenisKelamin TEXT,
    kelas TEXT NOT NULL DEFAULT '', tingkat TEXT NOT NULL DEFAULT '', angkatan TEXT,
    namaHalaqah TEXT, guruHalaqah TEXT, totalHafalan REAL, targetJuz REAL,
    dormitory TEXT NOT NULL DEFAULT 'Non Asrama', points REAL NOT NULL DEFAULT 0,
    tempatLahir TEXT, tanggalLahir TEXT, alamat TEXT, namaAyah TEXT, namaIbu TEXT,
    hpOrtu TEXT, nfcUid TEXT, id_santri TEXT, noTes TEXT, status TEXT NOT NULL DEFAULT 'Aktif',
    nama_arab TEXT, tempat_lahir_arab TEXT, nama_ayah_arab TEXT,
    emailOrtu TEXT, createdAt TEXT, updatedAt TEXT
  );
  CREATE TABLE users (uid TEXT, email TEXT, role TEXT, position TEXT, institution TEXT, is_active INTEGER);
  CREATE TABLE admin_users (email TEXT, role TEXT, position TEXT, institution TEXT, is_active INTEGER);
  CREATE TABLE authorized_staff (email TEXT, auth_uid TEXT, role TEXT, position TEXT, institution TEXT);
`);
db.prepare(`INSERT INTO authorized_staff (email, auth_uid, role, position, institution) VALUES (?, ?, ?, ?, ?)`)
  .run('staf@icentre.id', 'uidStaf', 'super_admin', 'Super Admin', '');

const env = {
  DB: {
    prepare(sql: string) {
      let params: unknown[] = [];
      const stmt = db.prepare(sql);
      return {
        bind(...values: unknown[]) {
          params = values.map((v) => (typeof v === 'boolean' ? Number(v) : v ?? null));
          return this;
        },
        async all() { return { results: stmt.all(...(params as any[])) as any[] }; },
        async first() { return (stmt.get(...(params as any[])) as any) ?? null; },
        async run() { stmt.run(...(params as any[])); return { success: true }; },
      };
    },
  },
} as any;

const tokenStaf: DecodedToken = { uid: 'uidStaf', email: 'staf@icentre.id', exp: 0, iat: 0 };
const cors = new Headers();
const hasil: { nama: string; lulus: boolean; catatan: string }[] = [];
function cek(nama: string, lulus: boolean, catatan = '') {
  hasil.push({ nama, lulus, catatan });
  console.log(`${lulus ? 'LULUS' : 'GAGAL '} — ${nama}${catatan ? ` (${catatan})` : ''}`);
}
const baris = () => db.prepare('SELECT * FROM students WHERE id = ?').get('uidContoh') as any;

function resetBaris(tanggalLahir: string | null = TANGGAL_DARI_NIK) {
  db.exec('DELETE FROM students');
  db.prepare(`INSERT INTO students (id, nama, nik, tanggalLahir, tempatLahir, kelas, tingkat, status, id_santri)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run('uidContoh', 'Anak Contoh', NIK, tanggalLahir, 'Pangkalpinang', '7A', 'SMPITA', 'Aktif', '25.03.999');
}

async function patch(body: Record<string, unknown>) {
  resetBaris();
  return patchStudent(new Request('https://w/x', { method: 'PATCH', body: JSON.stringify(body) }), env, cors, tokenStaf, 'uidContoh');
}

async function main() {
  // 1. Inti laporan: tanggal dikoreksi manual harus mengalahkan NIK yang valid.
  const koreksi = await patch({ tanggalLahir: TANGGAL_KOREKSI });
  const jsonKoreksi = await koreksi.json() as any;
  cek(
    'PATCH tanggalLahir manual -> tersimpan, bukan kembali ke turunan NIK',
    koreksi.status === 200 && baris().tanggalLahir === TANGGAL_KOREKSI && jsonKoreksi?.data?.tanggalLahir === TANGGAL_KOREKSI,
    `status ${koreksi.status}, DB ${baris().tanggalLahir}`
  );

  // 2. Isian urutan Indonesia hh/bb/tttt dari dialog juga diterima.
  await patch({ tanggalLahir: '20/05/2010' });
  cek('PATCH tanggalLahir hh/bb/tttt -> dinormalisasi ke ISO', baris().tanggalLahir === TANGGAL_KOREKSI, `DB ${baris().tanggalLahir}`);

  // 3. Dikosongkan: NIK kembali jadi pengisi (kebijakan 2026-12-19).
  await patch({ tanggalLahir: null });
  cek('PATCH tanggalLahir null -> diisi dari NIK', baris().tanggalLahir === TANGGAL_DARI_NIK, `DB ${baris().tanggalLahir}`);

  // 4. Hanya NIK yang diubah: penyelarasan lama tetap berlaku.
  const gantiNik = await patch({ nik: '1901011606109999' });
  await gantiNik.json();
  cek('PATCH nik saja -> tanggal diselaraskan dari NIK baru', baris().tanggalLahir === '2010-06-16', `DB ${baris().tanggalLahir}`);

  // 5. Field lain tidak boleh senyap menimpa hasil koreksi manual.
  resetBaris(TANGGAL_KOREKSI);
  await patchStudent(new Request('https://w/x', { method: 'PATCH', body: JSON.stringify({ alamat: 'Jl. Contoh 1' }) }), env, cors, tokenStaf, 'uidContoh');
  cek('PATCH tanpa tanggalLahir/nik -> koreksi manual tidak disentuh', baris().tanggalLahir === TANGGAL_KOREKSI, `DB ${baris().tanggalLahir}`);

  // 6. Jalur PUT penuh (dipakai sebagian pemanggil lama) juga menghormati isian.
  resetBaris();
  const put = await updateStudent(new Request('https://w/x', {
    method: 'PUT',
    body: JSON.stringify({ nama: 'Anak Contoh', kelas: '7A', tingkat: 'SMPITA', dormitory: 'Non Asrama', status: 'Aktif', nik: NIK, tanggalLahir: TANGGAL_KOREKSI }),
  }), env, cors, tokenStaf, 'uidContoh');
  const jsonPut = await put.json() as any;
  cek(
    'PUT tanggalLahir manual -> tersimpan',
    put.status === 200 && baris().tanggalLahir === TANGGAL_KOREKSI && jsonPut?.data?.nama === 'Anak Contoh',
    `status ${put.status}, DB ${baris().tanggalLahir}`
  );

  // 7. Bulk-patch (satu nilai ke banyak santri) tidak disentuh perbaikan ini:
  //    tanpa NIK terkirim nilai lewat apa adanya, dengan NIK terkirim NIK menang.
  resetBaris(TANGGAL_KOREKSI);
  const bulk = await bulkPatchStudents(new Request('https://w/x', {
    method: 'POST',
    body: JSON.stringify({ ids: ['uidContoh'], patch: { tanggalLahir: '2010-07-07' } }),
  }), env, cors, tokenStaf);
  await bulk.json();
  cek(
    'POST bulk-patch tanggalLahir (tanpa nik) -> nilai terkirim tersimpan',
    bulk.status === 200 && baris().tanggalLahir === '2010-07-07',
    `status ${bulk.status}, DB ${baris().tanggalLahir}`
  );

  resetBaris(TANGGAL_KOREKSI);
  const bulkNik = await bulkPatchStudents(new Request('https://w/x', {
    method: 'POST',
    body: JSON.stringify({ ids: ['uidContoh'], patch: { tanggalLahir: '2010-07-07', nik: NIK } }),
  }), env, cors, tokenStaf);
  await bulkNik.json();
  cek(
    'POST bulk-patch tanggalLahir + nik -> tetap ikut NIK (jalur massal)',
    bulkNik.status === 200 && baris().tanggalLahir === TANGGAL_DARI_NIK,
    `status ${bulkNik.status}, DB ${baris().tanggalLahir}`
  );

  const lulus = hasil.filter((h) => h.lulus).length;
  console.log(`\n${lulus}/${hasil.length} cek lulus`);
  if (lulus !== hasil.length) process.exitCode = 1;
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
