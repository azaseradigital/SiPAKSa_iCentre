// Cek gerbang tulis /api/spmb-config: hanya Super Admin / Kepala Sekolah (atau x-api-key).
// Jalankan: npx tsx _surattest/spmb-config-gate.check.ts
// Status 400 = LOLOS gerbang (berhenti di validasi body), 401/403 = ditolak.
import { handleSpmbConfig } from '../cloudflare-worker/src/routes/spmb-config';

const env = (rows: Array<{ role: string | null; position: string | null }>) => ({
  API_SECRET_KEY: 'kunci-uji',
  DB: {
    prepare: () => ({ bind: () => ({ all: async () => ({ results: rows }) }) }),
  },
}) as any;

const req = (headers: Record<string, string> = {}) =>
  new Request('https://x/api/spmb-config/rubrik?lembaga=SMPITA', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', ...headers },
    body: '{}',
  });

const user = (role: string, email: string) => ({ uid: `u-${email}`, email, role }) as any;

const kasus: Array<[string, any, any, number, Record<string, string>?]> = [
  ['Anonim tanpa kunci', env([]), null, 401],
  ['x-api-key salah, tanpa login', env([]), null, 401, { 'x-api-key': 'kunci-salah' }],
  ['x-api-key benar (skrip)', env([]), null, 400, { 'x-api-key': 'kunci-uji' }],
  ['TU', env([{ role: 'tu', position: 'TU' }]), user('tu', 'tu@icentre.id'), 403],
  ['Pengurus Yayasan', env([{ role: 'pengurus_yayasan', position: 'Pengurus Yayasan' }]), user('pengurus_yayasan', 'y@icentre.id'), 403],
  ['Penguji', env([{ role: 'guru_tahfidz', position: 'Penguji Tahsin' }]), user('guru_tahfidz', 'g@icentre.id'), 403],
  ['Super Admin', env([{ role: 'super_admin', position: 'Super Admin' }]), user('super_admin', 'sa@icentre.id'), 400],
  ['Kepala Sekolah', env([{ role: 'kepala_sekolah', position: 'Kepala Sekolah' }]), user('kepala_sekolah', 'ks@icentre.id'), 400],
];

(async () => {
  let gagal = 0;
  for (const [nama, e, u, harap, headers] of kasus) {
    const res = await handleSpmbConfig(req(headers || {}), e, new Headers(), u, 'rubrik', null);
    const body = await res.clone().json().catch(() => ({})) as any;
    const tanda = res.status === harap ? 'OK ' : 'SALAH';
    if (res.status !== harap) gagal++;
    console.log(`${tanda} ${nama}: ${res.status} (harapan ${harap}) — ${body.error || body.message || ''}`);
  }
  console.log(gagal === 0 ? '\nsemua kasus lolos' : `\n${gagal} kasus gagal`);
  process.exit(gagal ? 1 : 0);
})();
