/**
 * Cek: otorisasi tulis absensi (santri, staf/piket/PTK, bulk, hapus).
 * Jalankan: npm run check:absensi-tulis
 *
 * Staf bebas menulis; wali hanya boleh menyentuh baris anak yang tertaut
 * (dan hanya mengganti nama); akun login tanpa tautan ditolak 403.
 */
import {
  createAbsensiSantri,
  updateAbsensiSantri,
  deleteAbsensiSantri,
  bulkUpsertAbsensiSantri,
  handleAttendance,
} from './attendance.ts';

let failures = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    failures++;
    console.error(`FAIL  ${label}`);
  }
};

type Row = Record<string, any>;

interface Data {
  users: Row[];
  students: Row[];
  absensi: Row[];
}

const SANTRI: Row[] = [
  { id: 'mta_2526_03_0007', nama: 'Anak Satu', id_santri: '2526.03.0007', nis: '3181873001', nisn: '', nik: '', hpOrtu: '' },
  { id: 'mta_2526_03_0008', nama: 'Anak Dua', id_santri: '2526.03.0008', nis: '3181873002', nisn: '', nik: '', hpOrtu: '' },
];

const bersih = (v: unknown) =>
  String(v ?? '').toLowerCase().replace(/[_\-.]/g, '');

function rowsFor(sql: string, params: any[], data: Data): Row[] {
  const s = sql.replace(/\s+/g, ' ').trim();
  if (s.includes('UNION ALL')) return data.users;
  if (s.includes('SELECT santri_id, santri_ids_json')) return data.users;
  if (s.includes('SELECT nama FROM students WHERE id IN')) {
    return data.students.filter((st) => params.map(String).includes(String(st.id)));
  }
  if (s.includes('SELECT id FROM students WHERE id = ?')) {
    const key = String(params[0] ?? '');
    return data.students.filter((st) => st.id === key || st.id_santri === key || st.nis === key);
  }
  // Kueri identitas anak (kolom dibersihkan) — kembalikan hanya yang cocok.
  if (s.includes('FROM students WHERE') && s.includes('hpOrtu') && !s.includes('LIKE')) {
    const keys = params.map(bersih);
    return data.students.filter((st) =>
      [st.id, st.id_santri, st.nis, st.nisn, st.nik].some((v) => keys.includes(bersih(v)))
    );
  }
  // Kueri saudara lewat nomor HP: fixture tidak memakai nomor HP.
  if (s.includes('FROM students WHERE') && s.includes('LIKE')) return [];
  if (s.includes('FROM absensi_santri WHERE id = ?')) {
    return data.absensi.filter((r) => String(r.id) === String(params[0]));
  }
  return [];
}

function buatEnv(data: Data) {
  const log: string[] = [];
  const DB = {
    prepare(sql: string) {
      const state = { sql, params: [] as any[] };
      const api: any = {
        bind(...p: any[]) {
          state.params = p;
          return api;
        },
        async all() {
          return { results: rowsFor(state.sql, state.params, data) };
        },
        async first() {
          return rowsFor(state.sql, state.params, data)[0] ?? null;
        },
        async run() {
          log.push(state.sql);
          return { success: true };
        },
      };
      return api;
    },
    async batch(stmts: any[]) {
      log.push(`BATCH ${stmts.length}`);
      return stmts.map(() => ({ success: true }));
    },
  };
  return { env: { DB } as any, log };
}

const cors = new Headers();

const waliUser = { uid: 'u-wali', email: 'wali@gmail.com' } as any;
const stafUser = { uid: 'u-guru', email: 'guru@icentre.id' } as any;
const tanpaTautan = { uid: 'u-umum', email: 'nurjuharni72@gmail.com' } as any;

const ID_S1 = 'mta_2526_03_0007';
const ID_S2 = 'mta_2526_03_0008';

const userWali: Row = {
  role: 'ortu', position: 'Wali Santri', institution: 'SMPITA',
  santri_id: ID_S1, santri_ids_json: JSON.stringify([ID_S1]), raw_json: '{}',
  email: '2526030007@ortu.icentre.id',
};
const userStaf: Row = {
  role: 'guru', position: 'Guru', institution: 'SMPITA',
  santri_id: null, santri_ids_json: '[]', raw_json: '{}', email: 'guru@icentre.id',
};
const userUmum: Row = {
  role: 'user', position: 'Pengguna', institution: '',
  santri_id: null, santri_ids_json: '[]', raw_json: '{}', email: 'nurjuharni72@gmail.com',
};

const rowS1: Row = { id: 'r1', student_id: ID_S1, nama_santri: 'Anak Satu', raw_json: '{}' };
const rowS2: Row = { id: 'r2', student_id: ID_S2, nama_santri: 'Anak Dua', raw_json: '{}' };
const rowWarisan: Row = { id: 'r3', student_id: '', nama_santri: 'Anak Satu', raw_json: '{}' };

function dataUntuk(user: Row, absensi: Row[] = [rowS1, rowS2, rowWarisan]): Data {
  return { users: [user], students: SANTRI, absensi };
}

function req(method: string, body?: any, url = 'http://cek.local/api/attendance/santri'): Request {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function jalankan() {
  // 1) Akun login tanpa tautan tidak boleh menulis absensi santri mana pun.
  {
    const { env } = buatEnv(dataUntuk(userUmum));
    const res = await createAbsensiSantri(
      req('POST', { namaSantri: 'Anak Satu', aktivitas: 'Pagi', status: 'Hadir', studentId: ID_S1 }),
      env, cors, tanpaTautan
    );
    cek('akun tanpa tautan ditolak saat mencatat absensi', res.status === 403);
  }

  // 2) Wali boleh mencatat absensi anaknya sendiri.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const res = await createAbsensiSantri(
      req('POST', { namaSantri: 'Anak Satu', aktivitas: 'Kembali Pondok', status: 'Hadir', studentId: ID_S1 }),
      env, cors, waliUser
    );
    cek('wali mencatat absensi anaknya sendiri', res.status === 201);
  }

  // 3) Wali tidak boleh mencatat absensi anak orang lain.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const res = await createAbsensiSantri(
      req('POST', { namaSantri: 'Anak Dua', aktivitas: 'Pagi', status: 'Hadir', studentId: ID_S2 }),
      env, cors, waliUser
    );
    cek('wali ditolak saat mencatat absensi anak lain', res.status === 403);
  }

  // 4) Wali tidak boleh menimpa baris yang sudah milik santri lain lewat id tebakan.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const res = await createAbsensiSantri(
      req('POST', { id: 'r2', namaSantri: 'Anak Satu', aktivitas: 'Pagi', status: 'Hadir', studentId: ID_S1 }),
      env, cors, waliUser
    );
    cek('wali ditolak saat menimpa baris milik anak lain', res.status === 403);
  }

  // 5) Staf tetap bebas mencatat absensi santri mana pun.
  {
    const { env } = buatEnv(dataUntuk(userStaf));
    const res = await createAbsensiSantri(
      req('POST', { namaSantri: 'Anak Dua', aktivitas: 'Pagi', status: 'Hadir', studentId: ID_S2 }),
      env, cors, stafUser
    );
    cek('staf mencatat absensi santri mana pun', res.status === 201);
  }

  // 6) Wali hanya boleh mengganti nama pada baris anaknya.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const nilai = await updateAbsensiSantri(req('PATCH', { status: 'Sakit' }), env, cors, waliUser, 'r1');
    cek('wali ditolak mengubah status absensi', nilai.status === 403);

    const { env: env2 } = buatEnv(dataUntuk(userWali));
    const nama = await updateAbsensiSantri(req('PATCH', { namaSantri: 'Anak Satu Baru' }), env2, cors, waliUser, 'r1');
    cek('wali boleh mengganti nama pada baris anaknya', nama.status === 200);

    const { env: env3 } = buatEnv(dataUntuk(userWali));
    const warisan = await updateAbsensiSantri(req('PATCH', { namaSantri: 'Anak Satu Baru' }), env3, cors, waliUser, 'r3');
    cek('baris warisan tanpa student_id tetap dikenali lewat nama', warisan.status === 200);
  }

  // 7) Wali tidak boleh menyentuh baris anak lain.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const res = await updateAbsensiSantri(req('PATCH', { namaSantri: 'X' }), env, cors, waliUser, 'r2');
    cek('wali ditolak mengganti nama baris anak lain', res.status === 403);
  }

  // 8) Hapus dan bulk hanya staf.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const hapus = await deleteAbsensiSantri(req('DELETE'), env, cors, waliUser, 'r1');
    cek('wali ditolak menghapus absensi', hapus.status === 403);

    const { env: env2 } = buatEnv(dataUntuk(userWali));
    const bulk = await bulkUpsertAbsensiSantri(
      req('POST', { records: [{ namaSantri: 'Anak Satu', aktivitas: 'Pagi', status: 'Hadir' }] }),
      env2, cors, waliUser
    );
    cek('wali ditolak bulk upsert absensi', bulk.status === 403);

    const { env: env3 } = buatEnv(dataUntuk(userStaf));
    const bulkStaf = await bulkUpsertAbsensiSantri(
      req('POST', { records: [{ namaSantri: 'Anak Dua', aktivitas: 'Pagi', status: 'Hadir', studentId: ID_S2 }] }),
      env3, cors, stafUser
    );
    cek('staf boleh bulk upsert absensi', bulkStaf.status === 200);
  }

  // 9) Absensi staf/piket/PTK hanya staf, termasuk lewat rute REST.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const res = await handleAttendance(
      req('POST', { record: { uid: 'u-wali', tanggal: '2026-12-13', status: 'Hadir' } }, 'http://cek.local/api/attendance/staff'),
      env, cors as any, waliUser, 'staff'
    );
    cek('wali ditolak menulis absensi staf', res.status === 403);

    const { env: env2 } = buatEnv(dataUntuk(userStaf));
    const staf = await handleAttendance(
      req('POST', { record: { uid: 'u-guru', tanggal: '2026-12-13', status: 'Hadir' } }, 'http://cek.local/api/attendance/staff'),
      env2, cors as any, stafUser, 'staff'
    );
    cek('staf boleh menulis absensi staf', staf.status === 201);
  }

  // 10) Tanpa sesi login tetap 401.
  {
    const { env } = buatEnv(dataUntuk(userWali));
    const res = await deleteAbsensiSantri(req('DELETE'), env, cors, null, 'r1');
    cek('tanpa sesi login ditolak', res.status === 401);
  }

  if (failures) {
    console.error(`\n${failures} cek gagal`);
    process.exit(1);
  }
  console.log('\nSemua cek otorisasi tulis absensi lulus');
}

jalankan();
