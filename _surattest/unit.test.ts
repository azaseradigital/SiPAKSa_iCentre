import { klasifikasiAkses, norm, hasExactRole } from '../cloudflare-worker/src/routes/surat-access';
import { pilihBackend, pesanBackendBelumSiap, bacaBerkas } from '../cloudflare-worker/src/routes/surat-storage';

let gagal = 0;
const ok = (label: string, kondisi: boolean, ekstra = '') => {
  if (!kondisi) { gagal++; console.log('FAIL  ' + label + (ekstra ? '  [' + ekstra + ']' : '')); }
  else console.log('pass  ' + label);
};

// ── klasifikasi akses ────────────────────────────────────────────────────────
const cases: Array<[string[], boolean, boolean, string]> = [
  [['admin'], true, true, 'admin mengelola + melihat'],
  [['super_admin'], true, true, 'super admin'],
  [['tu'], true, true, 'tu'],
  [['tata usaha'], true, true, 'tata usaha'],
  [['panitia spmb'], true, true, 'panitia spmb'],
  [['pengurus_yayasan'], false, true, 'yayasan baca saja'],
  [['pengurus yayasan'], false, true, 'yayasan spasi'],
  [['bendahara yayasan'], false, true, 'bendahara yayasan'],
  [['petugas_monitor', 'pengurus yayasan'], false, true, 'akun yayasan asli (bukan TU!)'],
  [['petugas_monitor'], false, false, 'petugas monitor saja -> tidak ada akses surat'],
  [['kepala_sekolah'], false, true, 'kepsek baca saja'],
  [['penguji_spmb'], false, false, 'penguji tidak punya akses arsip'],
  [['guru_tahfidz'], false, false, 'guru biasa ditolak'],
  [[], false, false, 'tanpa role ditolak'],
];
for (const [roles, manage, view, label] of cases) {
  const r = klasifikasiAkses(roles.map(norm));
  ok(label, r.canManage === manage && r.canView === view, JSON.stringify(r) + ' utk ' + roles.join('|'));
}
ok('lubang substring tu tertutup', hasExactRole(['petugas_monitor'], 'tu') === false);

// ── pemilihan backend penyimpanan ────────────────────────────────────────────
const dasar: Record<string, unknown> = { DB: {}, ENVIRONMENT: 'test', ALLOWED_ORIGINS: '' };
ok(
  'tanpa R2 & tanpa secret cloudinary -> backend null',
  pilihBackend(dasar as never) === null,
  String(pilihBackend(dasar as never))
);
ok(
  'secret cloudinary lengkap -> fallback raw',
  pilihBackend({ ...dasar, CLOUDINARY_CLOUD_NAME: 'x', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 's' } as never) === 'cloudinary'
);
ok(
  'secret cloudinary bocor sebagian -> backend null',
  pilihBackend({ ...dasar, CLOUDINARY_CLOUD_NAME: 'x', CLOUDINARY_API_KEY: '1' } as never) === null
);
ok(
  'binding FILES ada -> R2 menang',
  pilihBackend({
    ...dasar, FILES: { put() {}, get() {}, delete() {} },
    CLOUDINARY_CLOUD_NAME: 'x', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 's',
  } as never) === 'r2'
);
ok('pesan diagnosis menyebut R2 dan secret', /R2/.test(pesanBackendBelumSiap(dasar as never)) && /CLOUDINARY_API_SECRET/.test(pesanBackendBelumSiap(dasar as never)));

// ── bacaBerkas Cloudinary: bedakan "ACL menolak" dari "tidak ada" ────────────
// Kasus nyata 2026-10-10: surat pertama terunggah (Last-Modified cocok) tetapi
// res.cloudinary.com menjawab 401 `deny or ACL failure`. Kalau ini dilaporkan
// sebagai "berkas tidak ditemukan", user disuruh mengunggah ulang sia-sia.
const envCld = {
  ...dasar, CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 's',
} as never;
const kunci = 'surat/abc123/v1.pdf';
const fetchMeniru = (status: number, body = '') => {
  const asli = global.fetch;
  const panggilan: string[] = [];
  global.fetch = (async (u: string | URL) => {
    panggilan.push(String(u));
    return {
      ok: status >= 200 && status < 300, status,
      headers: { get: () => 'application/pdf' },
      arrayBuffer: async () => new TextEncoder().encode(body).buffer,
    };
  }) as never;
  return { panggilan, pulihkan: () => { global.fetch = asli; } };
};

{
  const f = fetchMeniru(401);
  let pesan = '';
  try { await bacaBerkas(envCld, 'cloudinary', kunci); } catch (e) { pesan = (e as Error).message; }
  f.pulihkan();
  ok(
    'ACL 401 -> error menyebut ACL + solusi R2, bukan "tidak ditemukan"',
    /ACL/.test(pesan) && /R2/.test(pesan) && !/tidak ditemukan/i.test(pesan),
    pesan
  );
  ok('URL yang dicoba = raw/upload/<key>', /\/raw\/upload\/surat\/abc123\/v1\.pdf$/.test(f.panggilan[0] || ''), f.panggilan[0]);
}
{
  const f = fetchMeniru(404);
  let hasil: unknown = 'tidak-dilempar'; let pesan = '';
  try { hasil = await bacaBerkas(envCld, 'cloudinary', kunci); } catch (e) { pesan = (e as Error).message; }
  f.pulihkan();
  ok('404 -> null (berkas memang hilang, layak diminta unggah ulang)', hasil === null, pesan);
}
{
  const f = fetchMeniru(200, 'ISI PDF');
  const hasil = await bacaBerkas(envCld, 'cloudinary', kunci);
  f.pulihkan();
  ok(
    '200 -> byte terbaca',
    !!hasil && new TextDecoder().decode(hasil.data) === 'ISI PDF' && hasil.key === kunci,
    JSON.stringify(hasil?.key)
  );
}
{
  // Key tanpa ekstensi (Cloudinary boleh menambah .pdf): kedua kandidat dicoba.
  const f = fetchMeniru(404);
  await bacaBerkas(envCld, 'cloudinary', 'surat/abc123/v1');
  f.pulihkan();
  ok('key tanpa ekstensi dicoba dua varian', f.panggilan.length === 2 && /v1$/.test(f.panggilan[0]) && /v1\.pdf$/.test(f.panggilan[1]), f.panggilan.join(' , '));
}

console.log(gagal ? '\n' + gagal + ' TEST GAGAL' : '\nSEMUA TEST LULUS');
process.exit(gagal ? 1 : 0);
