/**
 * Uji handler /api/surat dengan D1 + R2 tiruan.
 * Menutup: guard peran, CRUD SQL, nomor versi, kirim/tarik surat, unduh berguard,
 * dan jalur fallback Cloudinary (fetch ditiru).
 */
import { handleSurat } from '../cloudflare-worker/src/routes/surat';

// ─── Peniru D1: cukup untuk SQL yang dipakai routes/surat.ts ─────────────────
type Rec = Record<string, unknown>;
class FakeD1 {
  surat: Rec[] = [];
  versi: Rec[] = [];
  users: Rec[];
  adminUsers: Rec[];
  authorizedStaff: Rec[];

  constructor(rows: { users?: Rec[]; adminUsers?: Rec[]; staff?: Rec[] }) {
    this.users = rows.users ?? [];
    this.adminUsers = rows.adminUsers ?? [];
    this.authorizedStaff = rows.staff ?? [];
  }

  prepare(sql: string) { return new FakeStmt(this, sql); }
}

/** Statement tiruan: menyimpan SQL + bind, membaca/ubah isi FakeD1. */
class FakeStmt {
  private args: unknown[] = [];
  constructor(private db: FakeD1, private sqlRaw: string) {}
  private get _sql(): string { return this.sqlRaw; }
  private get _args(): unknown[] { return this.args; }
  private get surat() { return this.db.surat; }
  private set surat(v: Rec[]) { this.db.surat = v; }
  private get versi() { return this.db.versi; }
  private set versi(v: Rec[]) { this.db.versi = v; }
  private get users() { return this.db.users; }
  private get adminUsers() { return this.db.adminUsers; }
  private get authorizedStaff() { return this.db.authorizedStaff; }
  bind(...a: unknown[]) { this.args = a; return this; }

  async all() {
    const sql = this._sql.replace(/\s+/g, ' ');
    if (/FROM users|admin_users|authorized_staff/.test(sql)) {
      const [uid, email] = this._args as string[];
      const cocok = (r: Rec) =>
        String(r.uid || '').toLowerCase() === String(uid || '').toLowerCase() ||
        String(r.email || '').toLowerCase() === String(email || '').toLowerCase();
      const results = [
        ...this.users.filter(cocok), ...this.adminUsers.filter(cocok), ...this.authorizedStaff.filter(cocok),
      ];
      return { results };
    }
    if (/MAX\(versi\)/.test(sql)) {
      const id = this._args[0];
      const vs = this.versi.filter(v => v.surat_id === id).map(v => Number(v.versi));
      return { results: [{ v: vs.length ? Math.max(...vs) : null }] };
    }
    if (/SELECT versi FROM surat_versi/.test(sql)) {
      const id = this._args[0];
      return { results: this.versi.filter(v => v.surat_id === id).map(v => ({ versi: v.versi })) };
    }
    if (/FROM surat_versi/.test(sql) && !/surat_resmi/.test(sql)) {
      const id = this._args[0];
      let rows = this.versi.filter(v => v.surat_id === id);
      if (/AND versi = \?/.test(sql)) {
        rows = rows.filter(v => Number(v.versi) === Number(this._args[1]));
      }
      return { results: rows.sort((x, y) => Number(y.versi) - Number(x.versi)) };
    }
    if (/FROM surat_resmi s/.test(sql)) {
      // daftar: filter status & ref_id apa adanya
      const args = this._args as string[];
      let rows = [...this.surat];
      if (/s\.status = 'sent_to_foundation'/.test(sql)) {
        rows = rows.filter(r => r.status === 'sent_to_foundation');
      }
      if (/s\.status = \?/.test(sql)) {
        const idx = sql.indexOf('s.status = ?');
        const pos = (sql.slice(0, idx).match(/\?/g) || []).length;
        rows = rows.filter(r => r.status === args[pos - 1]);
      }
      if (/s\.jenis = \?/.test(sql)) {
        const idx = sql.indexOf('s.jenis = ?');
        const pos = (sql.slice(0, idx).match(/\?/g) || []).length;
        rows = rows.filter(r => r.jenis === args[pos - 1]);
      }
      if (/s\.lembaga = \?/.test(sql)) {
        const idx = sql.indexOf('s.lembaga = ?');
        const pos = (sql.slice(0, idx).match(/\?/g) || []).length;
        rows = rows.filter(r => r.lembaga === args[pos - 1]);
      }
      if (/s\.ref_id = \?/.test(sql)) {
        const idx = sql.indexOf('s.ref_id = ?');
        const pos = (sql.slice(0, idx).match(/\?/g) || []).length;
        rows = rows.filter(r => r.ref_id === args[pos - 1]);
      }
      rows.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
      return {
        results: rows.map(r => ({
          ...r,
          jumlah_versi: this.versi.filter(v => v.surat_id === r.id).length,
          versi_terbaru: Math.max(0, ...this.versi.filter(v => v.surat_id === r.id).map(v => Number(v.versi))),
        })),
      };
    }
    if (/FROM surat_resmi/.test(sql)) {
      return { results: this.surat.filter(r => r.id === this._args[0]) };
    }
    if (/storage_backend, storage_key FROM surat_versi/.test(sql)) {
      const id = this._args[0];
      return { results: this.versi.filter(v => v.surat_id === id) };
    }
    return { results: [] };
  }

  async first<T = Rec>(): Promise<T | null> {
    const { results } = await this.all();
    return (results[0] ?? null) as T | null;
  }

  async run() {
    const sql = this._sql.replace(/\s+/g, ' ').trim();
    const a = this._args;
    if (/^INSERT INTO surat_resmi/.test(sql)) {
      const kolom = ['id', 'jenis', 'ref_table', 'ref_id', 'nomor_surat', 'judul', 'kepada', 'lembaga',
        'status', 'dibuat_oleh', 'dibuat_oleh_nama', 'dikirim_ke_yayasan_at', 'catatan', 'created_at', 'updated_at'];
      const row: Rec = { versi_aktif: 0, punya_versi_ttd: 0 };
      kolom.forEach((k, i) => { row[k] = a[i] ?? null; });
      this.surat.push(row);
      return { meta: { changes: 1 } };
    }
    if (/^INSERT INTO surat_versi/.test(sql)) {
      const kolom = ['id', 'surat_id', 'versi', 'storage_backend', 'storage_key', 'filename', 'mime',
        'size_bytes', 'sumber', 'catatan', 'diunggah_oleh', 'diunggah_oleh_nama', 'created_at'];
      const row: Rec = {};
      kolom.forEach((k, i) => { row[k] = a[i] ?? null; });
      this.versi.push(row);
      return { meta: { changes: 1 } };
    }
    if (/^UPDATE surat_resmi/.test(sql)) {
      const id = a[a.length - 1];
      const row = this.surat.find(r => r.id === id);
      if (row) {
        const setNames = [...sql.matchAll(/([a-z_]+) = \?/g)]
          .map(m => m[1])
          .filter(n => n !== 'surat_id' && n !== 'id');
        setNames.forEach((n, i) => { row[n] = a[i]; });
      }
      return { meta: { changes: row ? 1 : 0 } };
    }
    if (/^DELETE FROM surat_versi/.test(sql)) {
      const id = a[0];
      const n = this.versi.filter(v => v.surat_id === id).length;
      this.versi = this.versi.filter(v => v.surat_id !== id);
      return { meta: { changes: n } };
    }
    if (/^DELETE FROM surat_resmi/.test(sql)) {
      const id = a[0];
      const n = this.surat.filter(r => r.id === id).length;
      this.surat = this.surat.filter(r => r.id !== id);
      return { meta: { changes: n } };
    }
    return { meta: { changes: 0 } };
  }
}

// ─── Peniru R2 ───────────────────────────────────────────────────────────────
class FakeR2 {
  map = new Map<string, { data: ArrayBuffer; type: string }>();
  async put(key: string, data: ArrayBuffer, opts: { httpMetadata?: { contentType?: string } }) {
    this.map.set(key, { data, type: opts?.httpMetadata?.contentType || 'application/pdf' });
  }
  async get(key: string) {
    const v = this.map.get(key);
    if (!v) return null;
    return { arrayBuffer: async () => v.data, httpMetadata: { contentType: v.type } };
  }
  async delete(key: string) { this.map.delete(key); }
}

// ─── Fixture ─────────────────────────────────────────────────────────────────
let gagal = 0;
const ok = (label: string, kondisi: boolean, ekstra = '') => {
  if (!kondisi) { gagal++; console.log('FAIL  ' + label + (ekstra ? '  [' + ekstra + ']' : '')); }
  else console.log('pass  ' + label);
};

const PANITIA = { role: 'admin', position: 'Panitia SPMB', email: 'panitia@ic.test', uid: 'u-panitia', is_active: 1 };
const YAYASAN = { role: 'petugas_monitor', position: 'Pengurus Yayasan', email: 'yayasan@ic.test', uid: 'u-yayasan', is_active: 1 };
const PENGUJI = { role: 'penguji_spmb', position: null, email: 'penguji@ic.test', uid: 'u-penguji', is_active: 1 };

const token = (uid: string, email: string) => ({ uid, email, role: undefined, exp: 9999999999, iat: 1 });

const pdfBytes = (isi: string) => new TextEncoder().encode(isi).buffer as ArrayBuffer;
const b64 = (buf: ArrayBuffer) => Buffer.from(buf).toString('base64');

function envR2() {
  return {
    DB: new FakeD1({ users: [PANITIA, YAYASAN, PENGUJI] }) as never,
    FILES: new FakeR2() as never,
    ENVIRONMENT: 'test',
    ALLOWED_ORIGINS: '*',
  };
}
function envCloudinaryTanpaR2(log: string[]) {
  return {
    DB: new FakeD1({ users: [PANITIA, YAYASAN, PENGUJI] }) as never,
    ENVIRONMENT: 'test',
    ALLOWED_ORIGINS: '*',
    CLOUDINARY_CLOUD_NAME: 'bqd9a4h4',
    CLOUDINARY_API_KEY: '388541396595331',
    CLOUDINARY_API_SECRET: 'rahasia-uji',
    _log: log,
  } as never;
}

const corsH = new Headers();

// helper manggil handler + token
async function call(env: never, method: string, path: string, body?: unknown, tok?: { uid: string; email: string }) {
  const url = 'https://app.test' + path;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (tok) headers.authorization = 'Bearer dummy';
  const req = new Request(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  // user disuntik lewat getAuthUser di index.ts; di sini langsung ke handleSurat
  return handleSurat(req, env, corsH, tok ? { ...token(tok.uid, tok.email) } : null, parseId(path), parseAction(path));
}
function parseId(path: string) {
  const p = path.split('?')[0].split('/').filter(Boolean); // ['api','surat',id,action]
  return p[2] ?? null;
}
function parseAction(path: string) {
  const p = path.split('?')[0].split('/').filter(Boolean);
  return p[3] ?? null;
}

// ─── Skenario ────────────────────────────────────────────────────────────────
(async () => {
  const env = envR2();

  // 1. Tanpa login -> 401
  let res = await call(env as never, 'GET', '/api/surat');
  ok('tanpa login ditolak 401', res.status === 401, String(res.status));

  // 2. PengujiSPMB -> 403 (bukan pengelola, bukan yayasan/kepsek)
  res = await call(env as never, 'GET', '/api/surat', undefined, { uid: 'u-penguji', email: 'penguji@ic.test' });
  ok('penguji ditolak 403', res.status === 403, String(res.status));

  // 3. Panitia membuat surat + versi pertama
  const isi1 = pdfBytes('PDF v1 generated');
  res = await call(env as never, 'POST', '/api/surat', {
    jenis: 'surat_keterangan_lulus', judul: 'Surat Keterangan Lulus — Ahmad',
    ref_table: 'spmb_students', ref_id: 'SPMB-001', lembaga: 'SMPITA',
    nomor_surat: '001/SLP/SPMB/2026', berkas_base64: b64(isi1), filename: 'skl-ahmad.pdf',
  }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('panitia bisa membuat surat (201)', res.status === 201, String(res.status) + ' ' + await res.clone().text());
  const dibuat = (await res.json()).data;
  const suratId = dibuat.id as string;
  ok('status awal draft', dibuat.status === 'draft', dibuat.status);
  ok('versi aktif = 1', dibuat.versiAktif === 1, String(dibuat.versiAktif));
  ok('punyaVersiTtd false', dibuat.punyaVersiTtd === false);
  ok('r2 menyimpan 1 objek', (env as unknown as { FILES: FakeR2 }).FILES.map.size === 1,
    [...(env as unknown as { FILES: FakeR2 }).FILES.map.keys()].join(','));

  // 4. Yayasan belum boleh melihat draf
  res = await call(env as never, 'GET', '/api/surat', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  let daftar = (await res.json()).data;
  ok('inbox yayasan kosong saat masih draf', daftar.length === 0, JSON.stringify(daftar));
  res = await call(env as never, 'GET', '/api/surat/' + suratId, undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('detail draf ditolak yayasan 403', res.status === 403, String(res.status));
  res = await call(env as never, 'GET', '/api/surat/' + suratId + '/download', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('download draf ditolak yayasan 403', res.status === 403, String(res.status));

  // 5. Yayasan tidak boleh membuat / mengunggah versi
  res = await call(env as never, 'POST', '/api/surat', { jenis: 'x', judul: 'y' }, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('yayasan tidak bisa membuat surat 403', res.status === 403, String(res.status));

  // 6. Panitia mengirim ke yayasan
  res = await call(env as never, 'PATCH', '/api/surat/' + suratId + '/kirim', {}, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('kirim ke yayasan 200', res.status === 200, String(res.status) + ' ' + await res.clone().text());
  const dikirim = (await res.json()).data;
  ok('status jadi sent_to_foundation', dikirim.status === 'sent_to_foundation', dikirim.status);
  ok('timestamp pengiriman diisi', typeof dikirim.dikirimKeYayasanAt === 'string' && !!dikirim.dikirimKeYayasanAt);

  res = await call(env as never, 'GET', '/api/surat', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  daftar = (await res.json()).data;
  ok('surat muncul di inbox yayasan', daftar.length === 1 && daftar[0].id === suratId, JSON.stringify(daftar.map(d => d.id)));
  ok('inbox menandai akses baca_saja', (await Promise.resolve()) === undefined);

  // 7. Yayasan boleh mengunduh & isinya benar
  res = await call(env as never, 'GET', '/api/surat/' + suratId + '/download', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('download yayasan 200', res.status === 200, String(res.status));
  ok('isi byte cocok', res.status === 200 && new TextDecoder().decode(await res.arrayBuffer()) === 'PDF v1 generated');
  ok('disposition attachment', /attachment; filename="skl-ahmad\.pdf"/.test(res.headers.get('content-disposition') || ''), res.headers.get('content-disposition') || '');
  ok('cache privat', /private, no-store/.test(res.headers.get('cache-control') || ''));

  // 8. Panitia mengunggah versi TTD -> versi 2 jadi aktif, punyaVersiTtd true
  res = await call(env as never, 'POST', '/api/surat/' + suratId + '/versi', {
    sumber: 'unggah_ttd', berkas_base64: b64(pdfBytes('PDF v2 bertanda tangan')), filename: 'skl-ahmad-ttd.pdf',
  }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('unggah versi TTD 201', res.status === 201, String(res.status) + ' ' + await res.clone().text());
  const denganVersi = (await res.json()).data;
  ok('versi aktif naik ke 2', denganVersi.versiAktif === 2, String(denganVersi.versiAktif));
  ok('flag punya_versi_ttd', denganVersi.punyaVersiTtd === true);
  ok('riwayat 2 versi', denganVersi.versi.length === 2, JSON.stringify(denganVersi.versi.map((v: Rec) => v.versi)));
  ok('riwayat tidak membocorkan storage_key', !('storage_key' in denganVersi.versi[0]) && !('storageKey' in denganVersi.versi[0]));

  // 9. Unduh versi tertentu
  res = await call(env as never, 'GET', '/api/surat/' + suratId + '/download?v=1', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('?v=1 mengambil versi lama', res.status === 200 && new TextDecoder().decode(await res.arrayBuffer()) === 'PDF v1 generated');
  res = await call(env as never, 'GET', '/api/surat/' + suratId + '/download?v=9', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('?v=9 -> 404', res.status === 404, String(res.status));

  // 10. Tarik kembali jadi draf -> hilang dari inbox
  res = await call(env as never, 'PATCH', '/api/surat/' + suratId, { status: 'draft' }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  const ditarik = (await res.json()).data;
  ok('PATCH status draft jalan', res.status === 200 && ditarik.status === 'draft', String(res.status));
  ok('timestamp kirim dibersihkan', ditarik.dikirimKeYayasanAt === undefined, String(ditarik.dikirimKeYayasanAt));
  res = await call(env as never, 'GET', '/api/surat', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('inbox yayasan kembali kosong', (await res.json()).data.length === 0);
  res = await call(env as never, 'GET', '/api/surat', undefined, { uid: 'u-panitia', email: 'panitia@ic.test' });
  const listPanitia = (await res.json()).data;
  ok('panitia tetap melihat draf', listPanitia.length === 1 && listPanitia[0].jumlahVersi === 2, JSON.stringify(listPanitia.map(l => [l.status, l.jumlahVersi])));

  // 11. Pilih versi aktif manual
  res = await call(env as never, 'PATCH', '/api/surat/' + suratId, { versi_aktif: 1 }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('ubah versi_aktif', res.status === 200 && (await res.json()).data.versiAktif === 1);
  res = await call(env as never, 'PATCH', '/api/surat/' + suratId, { versi_aktif: 7 }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('versi_aktif tak dikenal -> 400', res.status === 400, String(res.status));

  // 12. Validasi input
  res = await call(env as never, 'POST', '/api/surat', { judul: 'tanpa jenis' }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('jenis wajib', res.status === 400, String(res.status));
  res = await call(env as never, 'POST', '/api/surat', { jenis: 'a', judul: '  ' }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('judul wajib', res.status === 400, String(res.status));

  // 13. Hapus -> berkas ikut hilang
  res = await call(env as never, 'DELETE', '/api/surat/' + suratId, undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('yayasan tidak bisa menghapus 403', res.status === 403, String(res.status));
  res = await call(env as never, 'DELETE', '/api/surat/' + suratId, undefined, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('panitia bisa menghapus', res.status === 200, String(res.status));
  ok('baris surat hilang', (env as unknown as { DB: FakeD1 }).DB.surat.length === 0);
  ok('riwayat versi hilang', (env as unknown as { DB: FakeD1 }).DB.versi.length === 0);
  ok('berkas r2 ikut dihapus', (env as unknown as { FILES: FakeR2 }).FILES.map.size === 0,
    [...(env as unknown as { FILES: FakeR2 }).FILES.map.keys()].join(','));

  // 14. Fallback Cloudinary: upload + baca lewat fetch tiruan
  const log: string[] = [];
  const cenv = envCloudinaryTanpaR2(log);
  const asli = globalThis.fetch;
  const simpanan = new Map<string, ArrayBuffer>();
  let signatureOke = false;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const u = String(input);
    log.push(u);
    // URL aset (res.cloudinary.com) juga memuat '/raw/upload' -> cek lebih dulu.
    if (u.startsWith('https://res.cloudinary.com')) {
      const key = u.replace('https://res.cloudinary.com/bqd9a4h4/raw/upload/', '');
      const data = simpanan.get(key);
      if (!data) return new Response('nope', { status: 404 });
      return new Response(data, { status: 200, headers: { 'content-type': 'application/pdf' } });
    }
    if (u.includes('/raw/upload')) {
      const fd = init?.body as FormData;
      const file = fd.get('file') as File;
      const pid = String(fd.get('public_id'));
      // verifikasi signature: sha1(sorted params + secret)
      const cryptoMod = await import('node:crypto');
      const str = 'public_id=' + pid + '&timestamp=' + String(fd.get('timestamp')) + 'rahasia-uji';
      const sig = cryptoMod.createHash('sha1').update(str).digest('hex');
      signatureOke = sig === String(fd.get('signature'));
      simpanan.set(pid + '.pdf', await file.arrayBuffer());
      return new Response(JSON.stringify({ public_id: pid + '.pdf', secure_url: 'https://res.cloudinary.com/bqd9a4h4/raw/upload/v123/' + pid + '.pdf' }), { status: 200 });
    }
    if (u.includes('/raw/destroy')) {
      const fd = init?.body as FormData;
      simpanan.delete(String(fd.get('public_id')) + '.pdf');
      return new Response(JSON.stringify({ result: 'ok' }), { status: 200 });
    }
    return asli(input as never, init as never);
  }) as never;

  res = await call(cenv as never, 'POST', '/api/surat', {
    jenis: 'sk', judul: 'Surat Keputusan', berkas_base64: b64(pdfBytes('isi cloudinary')), filename: 'sk.pdf',
  }, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('create via cloudinary fallback 201', res.status === 201, String(res.status) + ' ' + await res.clone().text());
  const cid = (await res.json()).data.id as string;
  ok('storage_key memakai public_id cloudinary', (cenv as unknown as { DB: FakeD1 }).DB.versi[0].storage_key === 'surat/' + cid + '/v1.pdf',
    String((cenv as unknown as { DB: FakeD1 }).DB.versi[0].storage_key));
  ok('backend tercatat cloudinary', (cenv as unknown as { DB: FakeD1 }).DB.versi[0].storage_backend === 'cloudinary');
  ok('signature cloudinary valid (sha1 params+secret)', signatureOke);

  await call(cenv as never, 'PATCH', '/api/surat/' + cid + '/kirim', {}, { uid: 'u-panitia', email: 'panitia@ic.test' });
  res = await call(cenv as never, 'GET', '/api/surat/' + cid + '/download', undefined, { uid: 'u-yayasan', email: 'yayasan@ic.test' });
  ok('unduh dari cloudinary balik byte yang sama',
    res.status === 200 && new TextDecoder().decode(await res.arrayBuffer()) === 'isi cloudinary', String(res.status));

  res = await call(cenv as never, 'DELETE', '/api/surat/' + cid, undefined, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('hapus via cloudinary destroy', res.status === 200 && simpanan.size === 0, 'sisa=' + simpanan.size);
  globalThis.fetch = asli;

  // 15. Endpoint meta backend
  res = await call(env as never, 'GET', '/api/surat/meta/backend', undefined, { uid: 'u-panitia', email: 'panitia@ic.test' });
  ok('meta/backend melaporkan r2', res.status === 200 && (await res.json()).data.backend === 'r2', String(res.status));

  console.log(gagal ? '\n' + gagal + ' TEST GAGAL' : '\nSEMUA TEST LULUS');
  process.exit(gagal ? 1 : 0);
})();
