import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { handleKedisiplinan } from './kedisiplinan';

const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync('migrations/096_kedisiplinan.sql', 'utf8'));
db.exec(`
  CREATE TABLE users (uid TEXT, email TEXT, role TEXT, position TEXT, institution TEXT, is_active INTEGER);
  CREATE TABLE admin_users (email TEXT, role TEXT, position TEXT, institution TEXT, is_active INTEGER);
  CREATE TABLE authorized_staff (
    id TEXT PRIMARY KEY, name TEXT, email TEXT, role TEXT, position TEXT,
    institution TEXT, auth_uid TEXT, status TEXT
  );
  CREATE TABLE staff_attendance (id TEXT PRIMARY KEY, uid TEXT, user_name TEXT, date TEXT, check_in TEXT, check_out TEXT);
  CREATE TABLE izin_ptk (
    id TEXT PRIMARY KEY, uid TEXT, user_name TEXT, jenis TEXT, tanggal_mulai TEXT, tanggal_selesai TEXT
  );
  CREATE TABLE ptk_absensi (id TEXT PRIMARY KEY, uid TEXT, nama TEXT, tanggal TEXT, status TEXT);
  CREATE TABLE piket_attendance (
    id TEXT PRIMARY KEY, date TEXT, piket_id TEXT, waktu_check_in TEXT, timestamp INTEGER, raw_json TEXT
  );
  CREATE TABLE guru_tahfizh_harian (
    staff_id TEXT, tanggal TEXT, hari_wajib INTEGER, entri INTEGER, terpenuhi INTEGER
  );
  CREATE TABLE guru_tindakan (
    id TEXT PRIMARY KEY, staff_id TEXT, periode_bulan TEXT, tingkat TEXT, status TEXT, dibuat_pada TEXT
  );
  CREATE TABLE general_supervisions (
    id TEXT PRIMARY KEY, teacher_name TEXT, supervision_date TEXT, period TEXT, percentage REAL
  );
  CREATE TABLE tahfidz_supervisions (
    id TEXT PRIMARY KEY, teacher_name TEXT, supervision_date TEXT, period TEXT, percentage REAL
  );
`);

const insUser = db.prepare('INSERT INTO users (uid, email, role, position, institution, is_active) VALUES (?, ?, ?, ?, ?, 1)');
insUser.run('u-guru', 'guru@x.id', 'guru', 'Guru', 'MTA');
insUser.run('u-guru2', 'guru2@x.id', 'guru', 'Guru', 'MTA');
insUser.run('u-kesis', 'kesis@x.id', 'kesiswaan', 'Kesiswaan', 'MTA');
insUser.run('u-kepsek', 'kepsek@x.id', 'kepala_sekolah', 'Kepala Sekolah', 'MTA');
insUser.run('u-admin', 'admin@x.id', 'admin', 'Admin', 'Pondok');
insUser.run('u-musyrif', 'musyrif@x.id', 'musyrif', 'Musyrif', 'MTA');
insUser.run('u-yayasan', 'yayasan@x.id', 'pengurus_yayasan', 'Pengurus Yayasan', 'Yayasan');
insUser.run('u-out', 'out@x.id', 'ortu', 'Wali', 'Luar');

const env = {
  DB: {
    prepare(sql: string) {
      const stmt = db.prepare(sql);
      const jalan = (args: unknown[]) => ({
        first: async () => stmt.get(...(args as any[])) ?? null,
        run: async () => stmt.run(...(args as any[])),
        all: async () => ({ results: stmt.all(...(args as any[])) }),
        bind: (...a: unknown[]) => jalan(a),
      });
      return jalan([]);
    },
  },
} as any;

const userOf = (uid: string) => ({ uid, email: `${uid}@x.id`, name: `Nama ${uid}`, exp: 0, iat: 0 }) as any;
const guru = userOf('u-guru');
const guru2 = userOf('u-guru2');
const kesis = userOf('u-kesis');
const kepsek = userOf('u-kepsek');
const admin = userOf('u-admin');
const musyrif = userOf('u-musyrif');
const yayasan = userOf('u-yayasan');
const outsider = userOf('u-out');

async function call(
  method: string,
  sub: string,
  recId: string | null,
  user: any,
  body?: Record<string, unknown>,
  query = ''
) {
  const path = `/api/kedisiplinan/${sub}${recId ? `/${encodeURIComponent(recId)}` : ''}${query}`;
  const request = new Request(`http://local${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const res = await handleKedisiplinan(request, env, new Headers(), user, sub, recId);
  const json = await res.json() as any;
  return { status: res.status, json, data: json?.data };
}

let gagal = 0;
function cek(nama: string, aktual: unknown, harap: unknown) {
  const ok = JSON.stringify(aktual) === JSON.stringify(harap);
  if (!ok) gagal++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${nama}${ok ? '' : ` (dapat ${JSON.stringify(aktual)}, harap ${JSON.stringify(harap)})`}`);
}
function cekTebak(nama: string, syarat: boolean, info?: unknown) {
  if (!syarat) gagal++;
  console.log(`${syarat ? 'ok  ' : 'FAIL'}  ${nama}${syarat ? '' : ` (${JSON.stringify(info)})`}`);
}

// ── 1. Auth & master ────────────────────────────────────────────────────────
cek('tanpa login ditolak 401', (await call('GET', 'master', null, null)).status, 401);
cek('akun ortu ditolak 403', (await call('GET', 'master', null, outsider)).status, 403);
const masterAdmin = await call('GET', 'master', null, admin);
cek('master: total adab 50', masterAdmin.data.totalAdab, 50);
cek('master: total indikator 155', masterAdmin.data.totalIndikator, 155);
cek('master: adab pertama G01', masterAdmin.data.adab[0].kode, 'G01');
cekTebak(
  'master: G01 punya indikator + tindak lanjut',
  masterAdmin.data.adab[0].indikator.length >= 3 && Boolean(masterAdmin.data.adab[0].indikator[0].tindakLanjut)
);
const masterGuru = await call('GET', 'master', null, yayasan, undefined, '?rumpun=guru');
cek('master rumpun=guru: 10 adab', masterGuru.data.totalAdab, 10);
cek('master rumpun salah ditolak 400', (await call('GET', 'master', null, yayasan, undefined, '?rumpun=xyz')).status, 400);
cek('sub-resource tak dikenal 404', (await call('GET', 'entah', null, admin)).status, 404);

// ── 2. Prioritas ────────────────────────────────────────────────────────────
cek('prioritas: guru biasa tak boleh membuat (403)',
  (await call('POST', 'prioritas', null, guru, { indikatorKode: 'G01.1', periode: '2026-12' })).status, 403);
cek('prioritas: yayasan tak boleh membuat (403)',
  (await call('POST', 'prioritas', null, yayasan, { indikatorKode: 'G01.1', periode: '2026-12' })).status, 403);

const pri1 = await call('POST', 'prioritas', null, kesis, {
  indikatorKode: 'G01.1', periode: '2026-12', lembaga: 'MTA', pic: 'Musyrif A', kesempatan: 'Sholat berjamaah',
});
cek('prioritas: kesiswaan membuat 201', pri1.status, 201);
cek('prioritas: id berawalan adp_', String(pri1.data.id).startsWith('adp_'), true);
cek('prioritas: join indikator ikut', pri1.data.adabIndikator.length > 0, true);
cek('prioritas: isActive default true', pri1.data.isActive, true);
cek('prioritas: duplikat ditolak 409', (await call('POST', 'prioritas', null, kesis, {
  indikatorKode: 'G01.1', periode: '2026-12', lembaga: 'MTA',
})).status, 409);
cek('prioritas: lembaga beda boleh 201', (await call('POST', 'prioritas', null, kesis, {
  indikatorKode: 'G01.1', periode: '2026-12', lembaga: 'SMPITA',
})).status, 201);
cek('prioritas: musyrif boleh membuat 201', (await call('POST', 'prioritas', null, musyrif, {
  indikatorKode: 'G01.2', periode: '2026-12', lembaga: 'MTA',
})).status, 201);
cek('prioritas: indikator asing ditolak 400', (await call('POST', 'prioritas', null, kesis, {
  indikatorKode: 'ZZZ.9', periode: '2026-12', lembaga: 'MTA',
})).status, 400);
cek('prioritas: periode tidak valid ditolak 400', (await call('POST', 'prioritas', null, kesis, {
  indikatorKode: 'G01.3', periode: '2026-13', lembaga: 'MTA',
})).status, 400);

const priList = await call('GET', 'prioritas', null, guru, undefined, '?periode=2026-12&lembaga=MTA');
cek('prioritas: list MTA berisi 2 baris', priList.data.length, 2);
const priUp = await call('PATCH', 'prioritas', pri1.data.id, kesis, { pic: 'Ustadz B', isActive: false });
cek('prioritas: patch pic', priUp.data.pic, 'Ustadz B');
cek('prioritas: patch isActive false', priUp.data.isActive, false);
const priAktif = await call('GET', 'prioritas', null, guru, undefined, '?periode=2026-12&aktif=1');
cek('prioritas: filter aktif=1 → 2 baris', priAktif.data.length, 2);

const pri3 = await call('POST', 'prioritas', null, kesis, { indikatorKode: 'G01.3', periode: '2026-12', lembaga: 'MTA' });
cek('prioritas: bentrok saat patch ditolak 409', (await call('PATCH', 'prioritas', pri3.data.id, kesis, {
  indikatorKode: 'G01.2', lembaga: 'MTA',
})).status, 409);
cek('prioritas: guru tak boleh hapus (403)', (await call('DELETE', 'prioritas', pri3.data.id, guru)).status, 403);
cek('prioritas: kesiswaan hapus 200', (await call('DELETE', 'prioritas', pri3.data.id, kesis)).status, 200);
cek('prioritas: yayasan boleh baca', (await call('GET', 'prioritas', null, yayasan)).status, 200);

// ── 3. Observasi adab ───────────────────────────────────────────────────────
const obsPayload = {
  santriId: 'S001', santriNama: 'Ahmad', kelas: '7A', lembaga: 'MTA', indikatorKode: 'G01.1',
  tanggal: '2026-12-10', kesempatan: 'Sholat', perilaku: 'Menyapa guru', bantuan: 'mandiri', status: 'B3',
};
const obs1 = await call('POST', 'observasi', null, guru, obsPayload);
cek('observasi: buat 201', obs1.status, 201);
cek('observasi: id berawalan ado_', String(obs1.data.id).startsWith('ado_'), true);
cek('observasi: pencatatUid = guru', obs1.data.pencatatUid, 'u-guru');
cek('observasi: status B3', obs1.data.status, 'B3');
cek('observasi: yayasan tak boleh tulis (403)',
  (await call('POST', 'observasi', null, yayasan, obsPayload)).status, 403);
cek('observasi: status B4 ditolak 400',
  (await call('POST', 'observasi', null, guru, { ...obsPayload, status: 'B4' })).status, 400);
cek('observasi: tanggal 2026-02-30 ditolak 400',
  (await call('POST', 'observasi', null, guru, { ...obsPayload, tanggal: '2026-02-30' })).status, 400);
cek('observasi: indikator asing ditolak 400',
  (await call('POST', 'observasi', null, guru, { ...obsPayload, indikatorKode: 'ZZZ.1' })).status, 400);
cek('observasi: BT tanpa alasan ditolak 400',
  (await call('POST', 'observasi', null, guru, { ...obsPayload, indikatorKode: 'G02.1', status: 'BT' })).status, 400);
const obsBT = await call('POST', 'observasi', null, guru, {
  ...obsPayload, indikatorKode: 'G02.1', status: 'BT', alasan: 'Kesempatan belum muncul',
});
cek('observasi: BT dengan alasan 201', obsBT.status, 201);
cek('observasi: jenis bukti asing ditolak 400',
  (await call('POST', 'observasi', null, guru, { ...obsPayload, jenisBukti: 'rapor' })).status, 400);

cek('observasi: edit oleh pencatat lain ditolak 403',
  (await call('PATCH', 'observasi', obs1.data.id, guru2, { status: 'B2' })).status, 403);
const obsUp = await call('PATCH', 'observasi', obs1.data.id, guru, { status: 'B2' });
cek('observasi: edit status jadi B2', obsUp.data.status, 'B2');
cek('observasi: edit BT tanpa alasan ditolak 400',
  (await call('PATCH', 'observasi', obs1.data.id, guru, { status: 'BT' })).status, 400);
cek('observasi: admin boleh edit', (await call('PATCH', 'observasi', obs1.data.id, admin, { kelas: '7B' })).status, 200);
cek('observasi: hapus oleh guru lain 403',
  (await call('DELETE', 'observasi', obs1.data.id, guru2)).status, 403);
cek('observasi: hapus oleh pencatat 200',
  (await call('DELETE', 'observasi', obs1.data.id, guru)).status, 200);
cek('observasi: list tanpa include_deleted → 2 baris (obsBT + obs1? obs1 terhapus)',
  (await call('GET', 'observasi', null, admin)).data.length, 1);
const obsDeleted = await call('GET', 'observasi', null, admin, undefined, '?include_deleted=1');
cek('observasi: admin include_deleted melihat 2 baris', obsDeleted.data.length, 2);
cek('observasi: non-admin include_deleted diabaikan',
  (await call('GET', 'observasi', null, guru, undefined, '?include_deleted=1')).data.length, 1);
cek('observasi: hapus ulang 404',
  (await call('DELETE', 'observasi', obs1.data.id, guru)).status, 404);

// data tambahan untuk rekap
const obsBudi = await call('POST', 'observasi', null, guru, {
  santriId: 'S002', santriNama: 'Budi', kelas: '7A', lembaga: 'MTA', indikatorKode: 'G01.1',
  tanggal: '2026-12-12', perilaku: 'Mengikuti instruksi', bantuan: 'pengingat', status: 'B1',
});
const obsAhmadBaru = await call('POST', 'observasi', null, guru, {
  santriId: 'S001', santriNama: 'Ahmad', kelas: '7A', lembaga: 'MTA', indikatorKode: 'G01.1',
  tanggal: '2026-12-11', perilaku: 'Menyapa guru', bantuan: 'mandiri', status: 'B3',
});
cek('observasi: data rekap dibuat', [obsBudi.status, obsAhmadBaru.status], [201, 201]);

// ── 4. Pendampingan ─────────────────────────────────────────────────────────
const pdpPayload = {
  santriId: 'S001', santriNama: 'Ahmad', kelas: '7A', lembaga: 'MTA', tanggal: '2026-12-11',
  gejala: 'Sering murung', kategoriAkar: 'rindu_rumah', tindakLanjut: 'Pendekatan personal',
};
const pdp1 = await call('POST', 'pendampingan', null, guru, pdpPayload);
cek('pendampingan: buat 201', pdp1.status, 201);
cek('pendampingan: id berawalan pdp_', String(pdp1.data.id).startsWith('pdp_'), true);
cek('pendampingan: status awal belum', pdp1.data.evaluasiStatus, 'belum');
cek('pendampingan: kategori asing ditolak 400',
  (await call('POST', 'pendampingan', null, guru, { ...pdpPayload, kategoriAkar: 'entah' })).status, 400);
cek('pendampingan: tanpa gejala ditolak 400',
  (await call('POST', 'pendampingan', null, guru, { ...pdpPayload, gejala: '' })).status, 400);
cek('pendampingan: evaluasi tanpa tanggal ditolak 400',
  (await call('PATCH', 'pendampingan', pdp1.data.id, guru, { evaluasiStatus: 'membaik' })).status, 400);
cek('pendampingan: tanggal evaluasi sebelum tanggal pendampingan ditolak 400',
  (await call('PATCH', 'pendampingan', pdp1.data.id, guru, {
    evaluasiStatus: 'membaik', evaluasiTanggal: '2026-12-01',
  })).status, 400);
const pdpUp = await call('PATCH', 'pendampingan', pdp1.data.id, guru, {
  evaluasiStatus: 'membaik', evaluasiTanggal: '2026-12-18', evaluasiCatatan: 'Lebih ceria',
});
cek('pendampingan: evaluasi membaik tersimpan', [pdpUp.data.evaluasiStatus, pdpUp.data.evaluasiTanggal], ['membaik', '2026-12-18']);
cek('pendampingan: edit oleh pencatat lain 403',
  (await call('PATCH', 'pendampingan', pdp1.data.id, guru2, { evaluasiCatatan: 'x' })).status, 403);
cek('pendampingan: list filter status membaik',
  (await call('GET', 'pendampingan', null, guru, undefined, '?status=membaik')).data.length, 1);
cek('pendampingan: hapus oleh pencatat 200',
  (await call('DELETE', 'pendampingan', pdp1.data.id, guru)).status, 200);

const pdpCitra = await call('POST', 'pendampingan', null, guru, {
  santriId: 'S003', santriNama: 'Citra', kelas: '8A', lembaga: 'MTA', tanggal: '2026-12-13',
  gejala: 'Sulit bergaul', kategoriAkar: 'konflik_teman', tindakLanjut: 'Dampingi bergabung',
});
cek('pendampingan: data rekap Citra dibuat', pdpCitra.status, 201);

// ── 5. Keteladanan guru ─────────────────────────────────────────────────────
const ktlSelf = await call('POST', 'keteladanan', null, guru, {
  uid: 'u-guru', namaGuru: 'Guru Satu', periode: '2026-12', tanggal: '2026-12-05',
  indikatorKey: 'hadir_lebih_awal', nilai: 'terlaksana', sumber: 'diri_sendiri',
});
cek('keteladanan: penilaian diri sendiri 201', ktlSelf.status, 201);
cek('keteladanan: lembaga fallback dari profil', ktlSelf.data.lembaga, 'MTA');
cek('keteladanan: diri_sendiri untuk orang lain 403', (await call('POST', 'keteladanan', null, guru, {
  uid: 'u-guru2', namaGuru: 'Guru Dua', periode: '2026-12', tanggal: '2026-12-05',
  indikatorKey: 'menyapa_santri', nilai: 'sebagian', sumber: 'diri_sendiri',
})).status, 403);
const ktlLain = await call('POST', 'keteladanan', null, guru, {
  uid: 'u-guru2', namaGuru: 'Guru Dua', periode: '2026-12', tanggal: '2026-12-06',
  indikatorKey: 'menyapa_santri', nilai: 'sebagian', sumber: 'pimpinan',
});
cek('keteladanan: pimpinan menilai rekan 201', ktlLain.status, 201);
cek('keteladanan: periode tak cocok tanggal 400', (await call('POST', 'keteladanan', null, guru, {
  uid: 'u-guru', namaGuru: 'Guru Satu', periode: '2026-11', tanggal: '2026-12-05',
  indikatorKey: 'hadir_lebih_awal', nilai: 'terlaksana',
})).status, 400);
cek('keteladanan: nilai asing ditolak 400', (await call('POST', 'keteladanan', null, guru, {
  uid: 'u-guru', namaGuru: 'Guru Satu', periode: '2026-12', tanggal: '2026-12-05',
  indikatorKey: 'hadir_lebih_awal', nilai: 'mantap',
})).status, 400);
cek('keteladanan: indikator asing ditolak 400', (await call('POST', 'keteladanan', null, guru, {
  uid: 'u-guru', namaGuru: 'Guru Satu', periode: '2026-12', tanggal: '2026-12-05',
  indikatorKey: 'entah', nilai: 'terlaksana',
})).status, 400);
cek('keteladanan: edit oleh pencatat lain 403',
  (await call('PATCH', 'keteladanan', ktlSelf.data.id, guru2, { catatan: 'x' })).status, 403);
cek('keteladanan: edit oleh pencatat 200',
  (await call('PATCH', 'keteladanan', ktlSelf.data.id, guru, { catatan: 'Datang 10 menit lebih awal' })).status, 200);
cek('keteladanan: list filter indikator',
  (await call('GET', 'keteladanan', null, guru, undefined, '?indikator_key=menyapa_santri')).data.length, 1);
cek('keteladanan: hapus oleh pencatat 200',
  (await call('DELETE', 'keteladanan', ktlLain.data.id, guru)).status, 200);

// ── 6. Evaluasi 90 hari ─────────────────────────────────────────────────────
const evalPayload = {
  periodeMulai: '2026-12-01', periodeSelesai: '2027-02-28', fase: 1,
  indikator: 'Satu adab prioritas berjalan di tiap kelas', target: '1 adab', realisasi: 'Mulai',
  sudah: true, skor: 4, penanggungJawab: 'Kesiswaan',
};
cek('evaluasi: guru ditolak 403', (await call('POST', 'evaluasi', null, guru, evalPayload)).status, 403);
cek('evaluasi: musyrif ditolak 403', (await call('POST', 'evaluasi', null, musyrif, evalPayload)).status, 403);
const evl1 = await call('POST', 'evaluasi', null, kepsek, evalPayload);
cek('evaluasi: kepsek membuat 201', evl1.status, 201);
cek('evaluasi: id berawalan evl_', String(evl1.data.id).startsWith('evl_'), true);
cek('evaluasi: skor 6 ditolak 400', (await call('POST', 'evaluasi', null, kepsek, { ...evalPayload, skor: 6 })).status, 400);
cek('evaluasi: skor 3.5 ditolak 400', (await call('POST', 'evaluasi', null, kepsek, { ...evalPayload, skor: 3.5 })).status, 400);
cek('evaluasi: fase 4 ditolak 400', (await call('POST', 'evaluasi', null, kepsek, { ...evalPayload, fase: 4 })).status, 400);
cek('evaluasi: periode selesai sebelum mulai ditolak 400',
  (await call('POST', 'evaluasi', null, kepsek, { ...evalPayload, periodeSelesai: '2026-11-01' })).status, 400);
const evlUp = await call('PATCH', 'evaluasi', evl1.data.id, admin, { skor: null, sudah: false });
cek('evaluasi: patch skor null & sudah false', [evlUp.data.skor, evlUp.data.sudah], [null, false]);
cek('evaluasi: edit oleh guru 403', (await call('PATCH', 'evaluasi', evl1.data.id, guru, { catatan: 'x' })).status, 403);
cek('evaluasi: list filter fase', (await call('GET', 'evaluasi', null, kepsek, undefined, '?fase=1')).data.length, 1);
cek('evaluasi: hapus kepsek 200', (await call('DELETE', 'evaluasi', evl1.data.id, kepsek)).status, 200);

// ── 7. Rekap santri ─────────────────────────────────────────────────────────
const rekapS = await call('GET', 'rekap-santri', null, guru, undefined, '?lembaga=MTA');
cek('rekap santri: urutan nama A-Z (bukan peringkat)', rekapS.data.santri.map((s: any) => s.santriNama), ['Ahmad', 'Budi', 'Citra']);
const ahmad = rekapS.data.santri.find((s: any) => s.santriNama === 'Ahmad');
cek('rekap santri: Ahmad obs total 2, B2 0 B3 1 BT 1', [ahmad.observasi.total, ahmad.observasi.B2, ahmad.observasi.B3, ahmad.observasi.BT], [2, 0, 1, 1]);
const budi = rekapS.data.santri.find((s: any) => s.santriNama === 'Budi');
cek('rekap santri: Budi obs B1 1', [budi.observasi.total, budi.observasi.B1], [1, 1]);
const citra = rekapS.data.santri.find((s: any) => s.santriNama === 'Citra');
cek('rekap santri: Citra pendampingan belum 1', [citra.observasi.total, citra.pendampingan.total, citra.pendampingan.belum], [0, 1, 1]);
const indG011 = rekapS.data.indikator.find((i: any) => i.indikatorKode === 'G01.1');
cek('rekap indikator: G01.1 total 2, 2 santri, B3 1 B1 1', [indG011.total, indG011.jumlahSantri, indG011.B3, indG011.B1], [2, 2, 1, 1]);
const indG021 = rekapS.data.indikator.find((i: any) => i.indikatorKode === 'G02.1');
cek('rekap indikator: G02.1 BT 1', [indG021.total, indG021.BT], [1, 1]);
const rekapAhmad = await call('GET', 'rekap-santri', null, guru, undefined, '?santri_id=S001');
cek('rekap santri filter santri_id: hanya Ahmad', rekapAhmad.data.santri.length, 1);
cek('rekap santri filter santri_id: G01.1 tinggal 1', rekapAhmad.data.indikator.find((i: any) => i.indikatorKode === 'G01.1').total, 1);
cek('rekap santri: tanggal tidak valid 400',
  (await call('GET', 'rekap-santri', null, guru, undefined, '?start_date=2026-99-99')).status, 400);

// ── 8. Rekap guru ───────────────────────────────────────────────────────────
const insStaff = db.prepare(`INSERT INTO authorized_staff (id, name, email, role, position, institution, auth_uid, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
insStaff.run('st-guru', 'Guru Satu', 'guru@x.id', 'guru', 'Guru', 'MTA', 'u-guru', 'aktif');
insStaff.run('st-kepsek', 'Kepala Sekolah', 'kepsek@x.id', 'kepala_sekolah', 'Kepala Sekolah', 'MTA', 'u-kepsek', 'aktif');
insStaff.run('st-musyrif', 'Musyrif Asrama', 'musyrif@x.id', 'musyrif', 'Musyrif', 'MTA', 'u-musyrif', 'aktif');
insStaff.run('st-none', 'Guru Tanpa Data', 'none@x.id', 'guru', 'Guru', 'MTA', 'u-none', 'aktif');
insStaff.run('st-smp', 'Guru SMP', 'smp@x.id', 'guru', 'Guru', 'SMPITA', 'u-smp', 'aktif');
insStaff.run('st-off', 'Guru Nonaktif', 'off@x.id', 'guru', 'Guru', 'MTA', null, 'nonaktif');

const insAtt = db.prepare('INSERT INTO staff_attendance (id, uid, user_name, date, check_in, check_out) VALUES (?, ?, ?, ?, ?, ?)');
insAtt.run('att1', 'u-guru', 'Guru Satu', '2026-12-01', '07:00', null);
insAtt.run('att2', 'u-guru', 'Guru Satu', '2026-12-02', '07:05', null);
insAtt.run('att3', 'u-guru', 'Guru Satu', '2026-12-03', null, null);
insAtt.run('att0', 'u-guru', 'Guru Satu', '2026-11-30', '07:00', null);

const insIzin = db.prepare('INSERT INTO izin_ptk (id, uid, user_name, jenis, tanggal_mulai, tanggal_selesai) VALUES (?, ?, ?, ?, ?, ?)');
insIzin.run('iz1', 'u-guru', 'Guru Satu', 'izin', '2026-11-28', '2026-12-02');
insIzin.run('iz2', 'u-guru', 'Guru Satu', 'sakit', '2026-12-10', '2026-12-10');
insIzin.run('iz3', 'u-kepsek', 'Kepala Sekolah', 'cuti', '2026-12-20', '2026-12-21');

const insPtk = db.prepare('INSERT INTO ptk_absensi (id, uid, nama, tanggal, status) VALUES (?, ?, ?, ?, ?)');
insPtk.run('ptk1', 'u-guru', 'Guru Satu', '2026-12-01', 'Hadir');
insPtk.run('ptk2', 'u-guru', 'Guru Satu', '2026-12-02', 'Hadir');
insPtk.run('ptk3', 'u-guru', 'Guru Satu', '2026-12-03', 'Terlambat');
insPtk.run('ptk0', 'u-guru', 'Guru Satu', '2026-11-30', 'Hadir');

const insPiket = db.prepare('INSERT INTO piket_attendance (id, date, piket_id, waktu_check_in, timestamp, raw_json) VALUES (?, ?, ?, ?, ?, ?)');
insPiket.run('pk1', '2026-12-01', 'u-guru_jadwal1', '06:45', 1, '{}');
insPiket.run('pk2', '2026-12-01', 'u-guru_jadwal2', '13:00', 2, '{}');
insPiket.run('pk3', '2026-12-04', 'u-guru_jadwal1', '06:50', 3, '{}');
insPiket.run('pk4', '2026-12-05', 'u-guru_jadwal1', null, 4, '{}');
insPiket.run('pk5', 'weekend', '2026-12-06', null, 5, JSON.stringify({
  'u-guru_sesi1': { nama: 'Guru Satu', waktuCheckIn: '07:00' },
}));
insPiket.run('pk0', '2026-11-30', 'u-guru_jadwal1', '06:30', 0, '{}');

const insTahfizh = db.prepare('INSERT INTO guru_tahfizh_harian (staff_id, tanggal, hari_wajib, entri, terpenuhi) VALUES (?, ?, ?, ?, ?)');
insTahfizh.run('st-guru', '2026-12-01', 1, 2, 1);
insTahfizh.run('st-guru', '2026-12-02', 1, 0, 0);
insTahfizh.run('st-guru', '2026-12-03', 0, 1, null);
insTahfizh.run('st-guru', '2026-11-29', 1, 5, 1);

const insTindakan = db.prepare('INSERT INTO guru_tindakan (id, staff_id, periode_bulan, tingkat, status, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?)');
insTindakan.run('gt1', 'st-guru', '2026-12', 'pengingat', 'disahkan', '2026-12-02T10:00:00Z');
insTindakan.run('gt2', 'st-guru', '2026-12', 'pembinaan', 'draf', '2026-12-10T10:00:00Z');
insTindakan.run('gt0', 'st-guru', '2026-11', 'teguran_lisan', 'selesai', '2026-11-10T10:00:00Z');

db.prepare(`INSERT INTO guru_keteladanan
  (id, uid, nama_guru, periode, tanggal, indikator_key, nilai, sumber, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`)
  .run('kt-staff-id', 'st-guru', 'Guru Satu', '2026-12', '2026-12-07', 'menyapa_santri', 'sebagian', 'pimpinan');
db.prepare(`INSERT INTO guru_keteladanan
  (id, uid, nama_guru, periode, tanggal, indikator_key, nilai, sumber, is_deleted, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))`)
  .run('kt-hapus', 'u-guru', 'Guru Satu', '2026-12', '2026-12-07', 'menyapa_santri', 'belum', 'pimpinan');

const insSup = db.prepare('INSERT INTO general_supervisions (id, teacher_name, supervision_date, period, percentage) VALUES (?, ?, ?, ?, ?)');
insSup.run('gs1', 'Guru Satu', '2026-12-08', null, 80);
insSup.run('gs2', 'Guru Satu', '2026-12-09', null, 90);
insSup.run('gs3', 'Guru Lain', '2026-12-08', null, 70);
insSup.run('gs0', 'Guru Satu', '2026-11-08', null, 50);
const insSupT = db.prepare('INSERT INTO tahfidz_supervisions (id, teacher_name, supervision_date, period, percentage) VALUES (?, ?, ?, ?, ?)');
insSupT.run('ts1', 'guru satu', null, '2026-12', 75);

const rekapG = await call('GET', 'rekap-guru', null, admin, undefined, '?periode=2026-12');
cek('rekap guru: status 200', rekapG.status, 200);
cek('rekap guru: staf nonaktif tidak ikut', rekapG.data.guru.some((g: any) => g.nama === 'Guru Nonaktif'), false);
const g1 = rekapG.data.guru.find((g: any) => g.staffId === 'st-guru');
cek('rekap guru: presensi', g1.presensi, { hariTercatat: 3, hariCheckIn: 2, checkInTerakhir: '2026-12-02' });
cek('rekap guru: izin per hari irisan', g1.izin, { jumlah: 2, hari: 3, perJenis: { sakit: 1, izin: 2, cuti: 0, dinas: 0 } });
cek('rekap guru: piket hari (termasuk weekend legacy)', g1.piket, { hari: 3 });
cek('rekap guru: absensi PTK', g1.ptkAbsensi, { total: 3, perStatus: { Hadir: 2, Terlambat: 1 } });
cek('rekap guru: tahfizh', g1.tahfizh, { hariTercatat: 3, hariWajib: 2, hariTerpenuhi: 1, hariBolong: 1, totalEntri: 3 });
cek('rekap guru: tindakan', [g1.tindakan.total, g1.tindakan.perTingkat.pengingat, g1.tindakan.perTingkat.pembinaan, g1.tindakan.terakhir.id], [2, 1, 1, 'gt2']);
cek('rekap guru: keteladanan (uid login + id staf, abaikan terhapus)',
  [g1.keteladanan.total, g1.keteladanan.perNilai.terlaksana, g1.keteladanan.perNilai.sebagian, g1.keteladanan.perIndikator.hadir_lebih_awal.terlaksana, g1.keteladanan.perIndikator.menyapa_santri.sebagian],
  [2, 1, 1, 1, 1]);
cek('rekap guru: supervisi umum', g1.supervisi.umum, { jumlah: 2, rataPersentase: 85 });
cek('rekap guru: supervisi tahfidz', g1.supervisi.tahfidz, { jumlah: 1, rataPersentase: 75 });

const gNone = rekapG.data.guru.find((g: any) => g.staffId === 'st-none');
cek('rekap guru: staf tanpa data → semua sumber null',
  [gNone.presensi, gNone.izin, gNone.piket, gNone.ptkAbsensi, gNone.tahfizh, gNone.tindakan, gNone.keteladanan, gNone.supervisi.umum, gNone.supervisi.tahfidz],
  [null, null, null, null, null, null, null, null, null]);
const gKepsek = rekapG.data.guru.find((g: any) => g.staffId === 'st-kepsek');
cek('rekap guru: kepsek izin cuti 2 hari', gKepsek.izin, { jumlah: 1, hari: 2, perJenis: { sakit: 0, izin: 0, cuti: 2, dinas: 0 } });
cek('rekap guru: filter lembaga SMPITA', (await call('GET', 'rekap-guru', null, admin, undefined, '?periode=2026-12&lembaga=SMPITA')).data.guru.map((g: any) => g.staffId), ['st-smp']);
cek('rekap guru: periode tidak valid 400',
  (await call('GET', 'rekap-guru', null, admin, undefined, '?periode=2026-1')).status, 400);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lolos');
