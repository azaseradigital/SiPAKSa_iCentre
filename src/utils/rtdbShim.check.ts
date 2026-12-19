/**
 * Cek: semantik update() shim RTDB — nilai null pada multi-path berarti hapus.
 * Jalankan: npm run check:rtdb-shim
 */
import { update, ref } from '@/services/d1/rtdbShim';

type Panggilan = { url: string; method: string; body?: string };
const panggilan: Panggilan[] = [];

(globalThis as any).fetch = async (url: string, init: any = {}) => {
  const method = String(init.method || 'GET').toUpperCase();
  panggilan.push({ url: String(url), method, body: init.body ? String(init.body) : undefined });
  return new Response(JSON.stringify({ ok: true, data: [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const reset = () => { panggilan.length = 0; };

async function main() {
// ── null berarti hapus (regresi: dulu terkirim PATCH {}) ─────────────────────
reset();
await update(ref(null), { 'roster/temp-1': null });
cek('null mengirim DELETE ke dokumen', panggilan[0]?.method === 'DELETE' && panggilan[0]?.url.includes('/api/docs/roster/temp-1'));
cek('null tidak mengirim PATCH kosong', !panggilan.some(p => p.method === 'PATCH'));

// ── nilai biasa tetap PATCH ──────────────────────────────────────────────────
reset();
await update(ref(null), { 'jadwal/2026-12-19': { senin: ['a'] } });
cek(
  'nilai biasa tetap PATCH dengan isi JSON',
  panggilan.some(p => p.method === 'PATCH' && p.url.includes('/api/docs/jadwal/2026-12-19') && p.body === JSON.stringify({ senin: ['a'] }))
);

// ── campuran null dan nilai dalam satu update ────────────────────────────────
reset();
await update(ref(null), { 'roster/lama': null, 'roster/urutan': { ids: ['a', 'b'] } });
cek('campuran: satu DELETE', panggilan.filter(p => p.method === 'DELETE').length === 1);
cek('campuran: satu PATCH untuk nilai', panggilan.some(p => p.method === 'PATCH' && p.url.includes('/api/docs/roster/urutan') && p.body === JSON.stringify({ ids: ['a', 'b'] })));

// ── array tetap diganti utuh, bukan di-merge ─────────────────────────────────
reset();
await update(ref(null), { 'roster/urutan': { ids: ['x', 'y'] } });
cek('array ids terkirim utuh', panggilan.some(p => p.method === 'PATCH' && p.body === JSON.stringify({ ids: ['x', 'y'] })));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exitCode = 1;
} else {
  console.log('\nSemua cek shim RTDB lolos');
}
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
