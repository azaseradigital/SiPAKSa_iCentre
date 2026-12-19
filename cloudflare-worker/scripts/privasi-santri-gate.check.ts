/**
 * scripts/privasi-santri-gate.check.ts
 *
 * Cek gerbang privasi data santri (2026-10-23) tanpa menyentuh produksi:
 * D1 ditiru, jadi yang diuji murni logika rute.
 *
 * Jalankan dari folder cloudflare-worker:
 *   npx tsx scripts/privasi-santri-gate.check.ts
 */
import { getStudent, getStudentsByPhone, listStudents, deleteStudent, patchStudent, bulkDeleteStudents } from '../src/routes/students';
import { waliLoginLinks } from '../src/routes/user-profiles';
import type { DecodedToken } from '../src/auth';

const bersih = (v: unknown) => String(v ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

interface Baris { [k: string]: any }

const santri: Baris[] = [
  {
    id: 'uidSantriA', nama: 'Anak Satu', nis: '24.01.136', nisn: '00998877', nik: '1970010120000001',
    id_santri: '24.01.136', tempatLahir: 'Sungailiat', tanggalLahir: '2017-11-13', hpOrtu: '6281234567890', kelas: '7A',
    tingkat: 'SMPITA', status: 'Aktif', nfcUid: '04:A5:B6', namaAyah: 'AYAH SATU', namaIbu: 'IBU SATU',
    alamat: 'Jl. Rahasia 1', emailOrtu: 'ortu.satu@gmail.com', jenisKelamin: 'L', dormitory: 'B', points: 0,
    namaHalaqah: 'Halaqah A', guruHalaqah: 'Ust. Guru',
  },
  {
    id: 'uidSantriB', nama: 'Anak Dua', nis: '24.01.137', nisn: '00998878', nik: '1970010120000002',
    id_santri: '24.01.137', tanggalLahir: '2016-05-02', hpOrtu: '08111222333', kelas: '8A',
    tingkat: 'SMPITA', status: 'Aktif', nfcUid: '04:A5:B7', namaAyah: 'AYAH DUA', namaIbu: 'IBU DUA',
    alamat: 'Jl. Rahasia 2', jenisKelamin: 'P', dormitory: 'A', points: 0,
  },
  // Saudara kandung Anak Satu: nomor HP ortu sama, hanya bentuknya berbeda.
  {
    id: 'uidSantriC', nama: 'Anak Tiga', nis: '24.01.138', nisn: '00998879', nik: '1970010120000003',
    id_santri: '24.01.138', tanggalLahir: '2019-03-08', hpOrtu: '0812 3456 7890', kelas: '5A',
    tingkat: 'SDITA', status: 'Aktif', nfcUid: '04:A5:B8', namaAyah: 'AYAH SATU', namaIbu: 'IBU SATU',
    alamat: 'Jl. Rahasia 1', jenisKelamin: 'L', dormitory: 'Non Asrama', points: 0,
  },
  // Santri tanpa nomor HP ortu — tidak boleh dianggap saudara siapa pun.
  {
    id: 'uidSantriD', nama: 'Anak Empat', nis: '24.01.139', nisn: '00998880', nik: '1970010120000004',
    id_santri: '24.01.139', tanggalLahir: '2018-07-20', hpOrtu: null, kelas: '7B',
    tingkat: 'SMPITA', status: 'Aktif', nfcUid: null, namaAyah: 'AYAH EMPAT', namaIbu: 'IBU EMPAT',
    alamat: 'Jl. Rahasia 4', jenisKelamin: 'P', dormitory: 'C', points: 0,
  },
];

const profil: Baris[] = [
  { uid: 'uidGuru', email: 'guru@icentre.id', role: 'guru', position: 'Guru', institution: 'SMPITA', santri_id: null, santri_ids_json: '[]', raw_json: '{}' },
  { uid: 'uidWaliA', email: '2401136@ortu.icentre.id', role: 'ortu', position: 'Wali Santri', institution: 'SMPITA', santri_id: '24.01.136', santri_ids_json: '["24.01.136"]', raw_json: '{"santriIds":["24.01.136"]}' },
  { uid: 'uidWaliTanpaTaut', email: 'baru@gmail.com', role: 'ortu', position: '', institution: '', santri_id: null, santri_ids_json: null, raw_json: '{}' },
];

/** Peniru D1: cukup mengenali pola query yang dipakai dua rute di atas. */
function buatDb() {
  const percobaan = new Map<string, { n: number; mulai: number }>();

  const cocokParam = (r: Baris, params: any[]) => {
    const set = new Set(params.map((p) => String(p)));
    const kunci = [r.id, r.id_santri, r.nis, r.nisn, bersih(r.id_santri), bersih(r.nis), bersih(r.nisn)];
    return kunci.some((k) => k && set.has(String(k)));
  };

  const rows = (sql: string, params: any[]): Baris[] => {
    // ---- pembatas percobaan login wali ----
    if (sql.includes('wali_login_attempts')) {
      if (sql.includes('INSERT INTO')) {
        const key = String(params[0]);
        const sekarang = Number(params[1]);
        const lama = percobaan.get(key);
        const diJendela = !!lama && sekarang - lama.mulai < 60;
        percobaan.set(key, { n: diJendela ? lama.n + 1 : 1, mulai: diJendela ? lama.mulai : sekarang });
        return [];
      }
      if (sql.includes('SELECT percobaan')) {
        return [{ percobaan: percobaan.get(String(params[0]))?.n ?? 0 }];
      }
      return [];
    }

    // ---- peran pemanggil (resolveUserRole) ----
    if (sql.includes('FROM admin_users')) {
      const email = String(params[1] || '').toLowerCase();
      return profil
        .filter((p) => p.uid === params[0] || String(p.email).toLowerCase() === email)
        .map((p) => ({ role: p.role, position: p.position, institution: p.institution }));
    }

    // ---- taut wali -> santri (profil users) ----
    if (/^SELECT santri_id, santri_ids_json, raw_json(?:, email)? FROM users/.test(sql)) {
      const email = String(params[1] || '').toLowerCase();
      return profil.filter((p) => p.uid === params[0] || String(p.email).toLowerCase() === email);
    }

    // ---- id santri milik akun wali (gerbang baca): identitas & nomor HP ----
    if (/^SELECT id, hpOrtu FROM students/.test(sql.trim())) {
      if (sql.includes("LIKE '%'")) {
        const nomorDicari = params.map((p) => String(p).replace(/\D/g, ''));
        return santri.filter((r) => {
          const hp = String(r.hpOrtu ?? '').replace(/\D/g, '');
          return hp && nomorDicari.some((n) => n && hp.includes(n));
        }).map((r) => ({ id: r.id, hpOrtu: r.hpOrtu }));
      }
      const dicari = new Set(params.map((p) => String(p)));
      const cocokIdentitas = (r: Baris) =>
        [r.id, r.id_santri, r.nis, r.nisn, r.nik].some((v) => bersih(v) && dicari.has(bersih(v)));
      return santri.filter(cocokIdentitas).map((r) => ({ id: r.id, hpOrtu: r.hpOrtu }));
    }

    // ---- akun tertaut satu santri (wali-login-links) ----
    if (sql.includes('FROM users') && sql.includes('json_each')) {
      const set = new Set(params.map((p) => String(p)));
      return profil.filter((p) => {
        const kuncinya = [p.santri_id, ...safeArray(p.santri_ids_json)].filter(Boolean).map(String);
        return kuncinya.some((k) => set.has(k));
      });
    }

    // ---- akun wali lewat bagian lokal email @ortu.icentre.id ----
    if (sql.includes('FROM users') && sql.includes('@ortu.icentre.id')) {
      const set = new Set(params.map((p) => String(p)));
      return profil.filter((p) => {
        const email = String(p.email || '').toLowerCase();
        if (!email.endsWith('@ortu.icentre.id')) return false;
        return set.has(email.slice(0, email.indexOf('@')));
      });
    }

    // ---- daftar santri penuh ----
    if (/^SELECT \* FROM students/.test(sql.trim())) {
      const hasil = santri.slice();
      if (sql.includes('id = ?') || sql.includes('id IN (')) {
        return hasil.filter((r) => cocokParam(r, params));
      }
      if (sql.includes('hpOrtu LIKE ?')) {
        const q = String(params[0] || '').replace(/%/g, '');
        return hasil.filter((r) => String(r.hpOrtu).includes(q));
      }
      return hasil;
    }

    if (sql.trim().startsWith('SELECT id FROM students')) {
      return santri.filter((r) => cocokParam(r, params)).map((r) => ({ id: r.id }));
    }

    // ---- scan identitas untuk gerbang login wali (kolom PII lain tidak diambil) ----
    if (/^SELECT id, id_santri, nis, nisn, nik, tanggalLahir/.test(sql.trim())) {
      return santri.map((s) => {
        const { nfcUid, namaAyah, namaIbu, alamat, ...ringkas } = s;
        return ringkas;
      });
    }

    return [];
  };

  const statement = (sql: string, params: any[]) => ({
    sql,
    get params() { return params; },
    bind(...values: any[]) {
      params = values;
      return this;
    },
    async all() { return { results: rows(sql, params) }; },
    async first<T = any>() { return (rows(sql, params)[0] as T) ?? null; },
    async run() { rows(sql, params); return { success: true }; },
  });

  return {
    DB: {
      prepare(sql: string) { return statement(sql, []); },
      async batch(statements: { sql: string; params: any[] }[]) {
        return statements.map((s) => ({ results: rows(s.sql, s.params) }));
      },
    },
  };
}

function safeArray(raw: unknown): unknown[] {
  if (!raw) return [];
  try { const p = JSON.parse(String(raw)); return Array.isArray(p) ? p : []; } catch { return []; }
}

const env = buatDb() as any;
const cors = new Headers();
const tokenGuru: DecodedToken = { uid: 'uidGuru', email: 'guru@icentre.id', exp: 0, iat: 0 };
const tokenWali: DecodedToken = { uid: 'uidWaliA', email: '2401136@ortu.icentre.id', exp: 0, iat: 0 };
const tokenWaliBaru: DecodedToken = { uid: 'uidWaliTanpaTaut', email: 'baru@gmail.com', exp: 0, iat: 0 };

const hasil: { nama: string; lulus: boolean; catatan: string }[] = [];
function cek(nama: string, lulus: boolean, catatan = '') {
  hasil.push({ nama, lulus, catatan });
  console.log(`${lulus ? 'LULUS' : 'GAGAL '} — ${nama}${catatan ? ` (${catatan})` : ''}`);
}

async function request(url: string, init?: RequestInit) {
  return new Request(url, init);
}

async function main() {
  // 1. Anonim tidak boleh membaca daftar santri
  const anonim = await listStudents(await request('https://w/api/students?limit=100'), env, cors, null);
  const bodyAnonim = await anonim.json() as any;
  cek('GET /api/students anonim -> 401', anonim.status === 401, `status ${anonim.status}, ${JSON.stringify(bodyAnonim).slice(0, 80)}`);

  // 2. Staf tetap mendapat data penuh
  const staf = await listStudents(await request('https://w/api/students?limit=100'), env, cors, tokenGuru);
  const jsonStaf = await staf.json() as any;
  const barisStaf = jsonStaf?.data || [];
  cek('GET /api/students staf -> 200 semua baris + NIK', staf.status === 200 && barisStaf.length === 4 && !!barisStaf[0].nik, `count ${barisStaf.length}`);

  // 3. Wali melihat anak tertaut + saudara sekeluarga (hpOrtu sama), tanpa NIK/kartu
  const wali = await listStudents(await request('https://w/api/students?limit=100'), env, cors, tokenWali);
  const jsonWali = await wali.json() as any;
  const barisWali = jsonWali?.data || [];
  const idWali = barisWali.map((s: any) => s.id).sort();
  cek(
    'GET /api/students wali -> anak tertaut + saudara sekeluarga, nik & nfcUid null',
    wali.status === 200
      && idWali.length === 2 && idWali[0] === 'uidSantriA' && idWali[1] === 'uidSantriC'
      && barisWali.every((s: any) => s.nik === null && s.nfcUid === null),
    JSON.stringify(barisWali.map((s: any) => ({ id: s.id, nik: s.nik })))
  );

  // 4. Wali tanpa tautan -> 403
  const yatim = await listStudents(await request('https://w/api/students?limit=100'), env, cors, tokenWaliBaru);
  cek('GET /api/students wali tanpa tautan -> 403', yatim.status === 403, `status ${yatim.status}`);

  // 5. Detail santri orang lain: 404 (bukan 403, agar tidak bisa menguji keberadaan)
  const detailOrang = await getStudent(await request('https://w/x'), env, cors, tokenWali, 'uidSantriB');
  cek('GET /api/students/:id wali -> santri lain 404', detailOrang.status === 404, `status ${detailOrang.status}`);

  const detailMilik = await getStudent(await request('https://w/x'), env, cors, tokenWali, '24.01.136');
  const jsonDetail = await detailMilik.json() as any;
  cek(
    'GET /api/students/:id wali -> anak sendiri lewat ID Santri bertitik',
    detailMilik.status === 200 && jsonDetail?.data?.nama === 'Anak Satu' && jsonDetail?.data?.nik === null,
    JSON.stringify({ status: detailMilik.status, nama: jsonDetail?.data?.nama, nik: jsonDetail?.data?.nik })
  );

  const detailStaf = await getStudent(await request('https://w/x'), env, cors, tokenGuru, 'uidSantriB');
  const jsonDetailStaf = await detailStaf.json() as any;
  cek('GET /api/students/:id staf -> NIK tetap ada', detailStaf.status === 200 && !!jsonDetailStaf?.data?.nik);

  // 6. Pencarian lewat no. HP / NFC khusus staf
  const hpAnonim = await getStudentsByPhone(await request('https://w/x'), env, cors, null, '081234567890');
  cek('GET /api/students/by-phone anonim -> 401', hpAnonim.status === 401, `status ${hpAnonim.status}`);
  const hpWali = await getStudentsByPhone(await request('https://w/x'), env, cors, tokenWali, '081234567890');
  cek('GET /api/students/by-phone wali -> 403', hpWali.status === 403, `status ${hpWali.status}`);

  // 7. Gerbang login wali: ID + TTL sah
  const link = await waliLoginLinks(await request('https://w/api/wali-login-links', {
    method: 'POST', body: JSON.stringify({ id_santri: '24.01.136', ttl: '13-11-2017' }),
  }), env, cors);
  const jsonLink = await link.json() as any;
  const siswa = jsonLink?.data?.student;
  cek(
    'wali-login-links ID+TTL -> 200, email tertaut, identitas anak tanpa NIK/TTL/HP',
    link.status === 200 && (jsonLink?.data?.emails || []).includes('2401136@ortu.icentre.id')
      && siswa?.id === 'uidSantriA' && siswa?.nik === undefined && siswa?.tanggalLahir === undefined && siswa?.hpOrtu === undefined,
    JSON.stringify({ status: link.status, emails: jsonLink?.data?.emails, siswa })
  );

  // 8. TTL salah -> 403
  const ttlSalah = await waliLoginLinks(await request('https://w/api/wali-login-links', {
    method: 'POST', body: JSON.stringify({ id_santri: '24.01.136', ttl: '13-11-2016' }),
  }), env, cors);
  cek('wali-login-links TTL salah -> 403', ttlSalah.status === 403, `status ${ttlSalah.status}`);

  // 9. Nomor HP sebagai kunci (bentuk 62… maupun 08…)
  const hpBenar = await waliLoginLinks(await request('https://w/api/wali-login-links', {
    method: 'POST', body: JSON.stringify({ hp: '+62 812-3456-7890', ttl: '13 November 2017' }),
  }), env, cors);
  const jsonHp = await hpBenar.json() as any;
  cek('wali-login-links no.HP + TTL -> 200', hpBenar.status === 200 && jsonHp?.data?.student?.id === 'uidSantriA', `status ${hpBenar.status}`);

  // 10. Pembatas percobaan per kunci
  let statusTerakhir = 0;
  for (let i = 0; i < 12; i++) {
    const r = await waliLoginLinks(await request('https://w/api/wali-login-links', {
      method: 'POST',
      headers: { 'cf-connecting-ip': '203.0.113.9' },
      body: JSON.stringify({ id_santri: '24.01.136', ttl: '13-11-2016' }),
    }), env, cors);
    statusTerakhir = r.status;
  }
  cek('wali-login-links >10 percobaan per menit -> 429', statusTerakhir === 429, `status terakhir ${statusTerakhir}`);

  // 11. Wali dengan lebih dari satu anak: saudara satu keluarga ikut kembali
  const linkSaudara = await waliLoginLinks(await request('https://w/api/wali-login-links', {
    method: 'POST', body: JSON.stringify({ id_santri: '24.01.138', ttl: '08-03-2019' }),
  }), env, cors);
  const jsonSaudara = await linkSaudara.json() as any;
  const idSaudara = (jsonSaudara?.data?.siblings || []).map((s: any) => s.id);
  cek(
    'wali-login-links anak kedua -> 200, saudara kandung + akun wali keluarga ikut dikembalikan',
    linkSaudara.status === 200
      && idSaudara.includes('uidSantriA')
      && !idSaudara.includes('uidSantriB')
      && (jsonSaudara?.data?.emails || []).includes('2401136@ortu.icentre.id'),
    JSON.stringify({ status: linkSaudara.status, siblings: idSaudara, emails: jsonSaudara?.data?.emails })
  );

  const saudaraKasar = (jsonSaudara?.data?.siblings || [])[0] || {};
  cek(
    'daftar saudara tidak memuat NIK / TTL / no. HP',
    saudaraKasar.id === 'uidSantriA' && saudaraKasar.nik === undefined
      && saudaraKasar.tanggalLahir === undefined && saudaraKasar.hpOrtu === undefined,
    JSON.stringify(Object.keys(saudaraKasar))
  );

  const linkTanpaHp = await waliLoginLinks(await request('https://w/api/wali-login-links', {
    method: 'POST', body: JSON.stringify({ id_santri: '24.01.139', ttl: '20-07-2018' }),
  }), env, cors);
  const jsonTanpaHp = await linkTanpaHp.json() as any;
  cek(
    'santri tanpa no. HP ortu -> tidak dianggap punya saudara',
    linkTanpaHp.status === 200 && (jsonTanpaHp?.data?.siblings || []).length === 0,
    `siblings ${(jsonTanpaHp?.data?.siblings || []).length}`
  );

  // 12. Gerbang tulis: wali hanya baris anaknya, balasan tetap diredaksi
  const patchAnonim = await patchStudent(await request('https://w/x', { method: 'PATCH', body: '{}' }), env, cors, null, 'uidSantriA');
  cek('PATCH /api/students/:id anonim -> 401', patchAnonim.status === 401, `status ${patchAnonim.status}`);

  const patchMilik = await patchStudent(await request('https://w/x', {
    method: 'PATCH', body: JSON.stringify({ nama: 'Anak Satu', alamat: 'Jl. Baru 1' }),
  }), env, cors, tokenWali, 'uidSantriA');
  const jsonPatch = await patchMilik.json() as any;
  cek(
    'PATCH /api/students/:id wali -> anak sendiri 200, nik & nfcUid tidak ikut kembali',
    patchMilik.status === 200 && jsonPatch?.data?.nik === null && jsonPatch?.data?.nfcUid === null,
    `status ${patchMilik.status}, nik=${jsonPatch?.data?.nik}`
  );

  const patchOrang = await patchStudent(await request('https://w/x', {
    method: 'PATCH', body: JSON.stringify({ nama: 'Anak Dua' }),
  }), env, cors, tokenWali, 'uidSantriB');
  cek('PATCH /api/students/:id wali -> santri lain 403', patchOrang.status === 403, `status ${patchOrang.status}`);

  const patchStaf = await patchStudent(await request('https://w/x', {
    method: 'PATCH', body: JSON.stringify({ guruHalaqah: 'Ustadz X' }),
  }), env, cors, tokenGuru, 'uidSantriB');
  const jsonPatchStaf = await patchStaf.json() as any;
  cek('PATCH /api/students/:id staf -> 200 dengan NIK penuh', patchStaf.status === 200 && !!jsonPatchStaf?.data?.nik, `status ${patchStaf.status}`);

  // 13. Hapus & bulk khusus staf
  const hapusWali = await deleteStudent(await request('https://w/x', { method: 'DELETE' }), env, cors, tokenWali, 'uidSantriA');
  cek('DELETE /api/students/:id wali -> 403', hapusWali.status === 403, `status ${hapusWali.status}`);

  const bulkWali = await bulkDeleteStudents(await request('https://w/x', {
    method: 'POST', body: JSON.stringify({ ids: ['uidSantriA'] }),
  }), env, cors, tokenWali);
  cek('POST /api/students/bulk-delete wali -> 403', bulkWali.status === 403, `status ${bulkWali.status}`);

  // 14. Kunci baca tanpa sesi: mesin (Hijrah) tetap 11 kolom, mootabaah + 7 kolom
  const mesin = await listStudents(await request('https://w/api/students?limit=100'), env, cors, null, 'mesin');
  const jsonMesin = await mesin.json() as any;
  const barisMesin = jsonMesin?.data || [];
  cek(
    'x-api-key mesin -> 200 11 kolom akademik, PII tetap null',
    mesin.status === 200 && barisMesin.length === 4
      && barisMesin[0].id_santri === '24.01.136' && barisMesin[0].kelas === '7A'
      && barisMesin[0].nik === null && barisMesin[0].tempatLahir === null && barisMesin[0].tanggalLahir === null
      && barisMesin[0].namaAyah === null && barisMesin[0].namaIbu === null && barisMesin[0].alamat === null
      && barisMesin[0].hpOrtu === null,
    JSON.stringify(barisMesin[0] && { nik: barisMesin[0].nik, hpOrtu: barisMesin[0].hpOrtu })
  );

  const mitra = await listStudents(await request('https://w/api/students?limit=100'), env, cors, null, 'mootabaah');
  const jsonMitra = await mitra.json() as any;
  const barisMitra = jsonMitra?.data || [];
  const a = barisMitra.find((s: any) => s.id === 'uidSantriA') || {};
  cek(
    'x-api-key mootabaah -> 200 11 kolom akademik + halaqah + nik/tempatLahir/tanggalLahir/namaAyah/namaIbu/alamat/hpOrtu',
    mitra.status === 200 && barisMitra.length === 4
      && a.id_santri === '24.01.136' && a.kelas === '7A'
      && a.namaHalaqah === 'Halaqah A' && a.guruHalaqah === 'Ust. Guru'
      && a.nik === '1970010120000001' && a.tempatLahir === 'Sungailiat'
      && a.tanggalLahir === '2017-11-13' && a.namaAyah === 'AYAH SATU'
      && a.namaIbu === 'IBU SATU' && a.alamat === 'Jl. Rahasia 1' && a.hpOrtu === '6281234567890',
    JSON.stringify({ nik: a.nik, hpOrtu: a.hpOrtu, namaIbu: a.namaIbu, guruHalaqah: a.guruHalaqah })
  );
  cek(
    'x-api-key mootabaah -> kolom sensitif lain (nfcUid, emailOrtu, nik_hijrah, nik_dapodik) tetap null',
    a.nfcUid === null && a.emailOrtu === null && a.nik_hijrah === null && a.nik_dapodik === null,
    JSON.stringify({ nfcUid: a.nfcUid, emailOrtu: a.emailOrtu })
  );

  const detailMitra = await getStudent(await request('https://w/x'), env, cors, null, 'uidSantriA', 'mootabaah');
  const jsonDetailMitra = await detailMitra.json() as any;
  cek(
    'GET /api/students/:id kunci mootabaah -> nik & hpOrtu keluar, nfcUid null',
    detailMitra.status === 200 && jsonDetailMitra?.data?.nik === '1970010120000001'
      && jsonDetailMitra?.data?.hpOrtu === '6281234567890' && jsonDetailMitra?.data?.nfcUid === null,
    `status ${detailMitra.status}`
  );

  const detailMesin = await getStudent(await request('https://w/x'), env, cors, null, 'uidSantriA', 'mesin');
  const jsonDetailMesin = await detailMesin.json() as any;
  cek(
    'GET /api/students/:id kunci mesin -> nik tetap null',
    detailMesin.status === 200 && jsonDetailMesin?.data?.nik === null && jsonDetailMesin?.data?.hpOrtu === null,
    `status ${detailMesin.status}`
  );

  const mitraFilterHp = await listStudents(await request('https://w/api/students?hp_ortu=0812'), env, cors, null, 'mootabaah');
  cek('x-api-key mootabaah + filter hp_ortu -> 403', mitraFilterHp.status === 403, `status ${mitraFilterHp.status}`);

  const mitraLimit = await listStudents(await request('https://w/api/students?limit=10000'), env, cors, null, 'mootabaah');
  const jsonMitraLimit = await mitraLimit.json() as any;
  cek('x-api-key mootabaah limit 10000 dipotong ke 1000', mitraLimit.status === 200 && jsonMitraLimit?.meta?.limit === 1000, `limit ${jsonMitraLimit?.meta?.limit}`);

  // 15. Kunci baca tidak bisa menulis (gerbang tulis tetap butuh sesi login)
  const patchKunci = await patchStudent(await request('https://w/x', {
    method: 'PATCH', body: JSON.stringify({ alamat: 'Jl. Ubah' }),
  }), env, cors, null, 'uidSantriA');
  cek('PATCH /api/students/:id tanpa sesi (kunci baca) -> 401', patchKunci.status === 401, `status ${patchKunci.status}`);

  const lulus = hasil.filter((h) => h.lulus).length;
  console.log(`\n${lulus}/${hasil.length} cek lulus`);
  if (lulus !== hasil.length) process.exitCode = 1;
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
