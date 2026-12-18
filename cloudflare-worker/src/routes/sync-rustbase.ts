/**
 * routes/sync-rustbase.ts
 *
 * Sinkronisasi satu arah D1 `students` → RustBase project SiPAKSa (`santri`).
 * D1 tetap sumber kebenaran; tabel RustBase hanya cermin untuk table-editor.
 * Dapat dipanggil via HTTP (POST /api/sync/rustbase) atau Cloudflare Scheduled (Cron).
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

// Kolom pilot: sengaja tanpa PII sensitif (nik, alamat, hpOrtu, nfcUid, nama
// orang tua). Tambahkan di sini DAN di tabel RustBase kalau memang perlu.
export const KOLOM_SANTRI_RUSTBASE = [
  'id', 'id_santri', 'nama', 'nis', 'nisn', 'jenisKelamin', 'kelas', 'tingkat',
  'angkatan', 'namaHalaqah', 'guruHalaqah', 'totalHafalan', 'targetJuz',
  'dormitory', 'points', 'status', 'createdAt', 'updatedAt',
] as const;

const UKURAN_HALAMAN_D1 = 200;
const UKURAN_HALAMAN_ID_RUSTBASE = 500;
const UKURAN_HAPUS = 100;

export type PayloadSantriRustbase = Record<string, string | number | null>;

export interface HasilSyncRustbase {
  table: 'santri';
  total: number;
  batch: number;
  dihapus: number;
  timestamp: string;
}

export function rustbaseTerkonfigurasi(
  env: Pick<Env, 'RUSTBASE_URL' | 'RUSTBASE_SERVICE_KEY'>,
): boolean {
  return Boolean(env.RUSTBASE_URL?.trim() && env.RUSTBASE_SERVICE_KEY?.trim());
}

export function selisihIdUntukDihapus(
  idRustbase: string[],
  idD1: Set<string> | string[],
): string[] {
  const known = idD1 instanceof Set ? idD1 : new Set(idD1);
  return idRustbase.filter(id => id && !known.has(id));
}

export async function daftarIdSantriRustbase(
  baseUrl: string,
  serviceKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const ids = new Set<string>();
  const base = baseUrl.replace(/\/+$/, '');
  let offset = 0;

  for (;;) {
    const url = `${base}/rest/v1/santri?select=id&order=id.asc`
      + `&limit=${UKURAN_HALAMAN_ID_RUSTBASE}&offset=${offset}`;
    const res = await fetchImpl(url, {
      headers: {
        'apikey': serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
        'Accept': 'application/json',
      },
    });
    if (!res.ok) {
      const teks = (await res.text()).slice(0, 300);
      throw new Error(`RustBase baca daftar id gagal (${res.status}): ${teks}`);
    }

    const baris = await res.json() as Array<{ id?: unknown }>;
    if (!Array.isArray(baris) || baris.length === 0) break;

    let baru = 0;
    for (const b of baris) {
      const id = b?.id === undefined || b?.id === null ? '' : String(b.id);
      if (id && !ids.has(id)) {
        ids.add(id);
        baru += 1;
      }
    }
    // Server yang mengabaikan offset akan mengembalikan halaman yang sama terus;
    // berhenti saat tidak ada id baru agar tidak looping.
    if (baris.length < UKURAN_HALAMAN_ID_RUSTBASE || baru === 0) break;
    offset += baris.length;
  }

  return [...ids];
}

export async function hapusSantriRustbase(
  baseUrl: string,
  serviceKey: string,
  ids: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (ids.length === 0) return;

  const base = baseUrl.replace(/\/+$/, '');
  for (let i = 0; i < ids.length; i += UKURAN_HAPUS) {
    const potongan = ids.slice(i, i + UKURAN_HAPUS);
    const daftar = potongan
      .map(id => encodeURIComponent(`"${String(id).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`))
      .join(',');
    const res = await fetchImpl(`${base}/rest/v1/santri?id=in.(${daftar})`, {
      method: 'DELETE',
      headers: {
        'apikey': serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
        'Prefer': 'return=minimal',
      },
    });
    if (!res.ok) {
      const teks = (await res.text()).slice(0, 300);
      throw new Error(`RustBase hapus santri gagal (${res.status}): ${teks}`);
    }
  }
}

const KOLOM_ANGKA_SANTRI = new Set<string>(['totalHafalan', 'targetJuz', 'points']);

export function barisKePayloadSantri(baris: Record<string, unknown>): PayloadSantriRustbase {
  const payload: PayloadSantriRustbase = {};
  for (const kolom of KOLOM_SANTRI_RUSTBASE) {
    const nilai = baris[kolom];
    if (nilai === undefined || nilai === null) {
      payload[kolom] = null;
    } else if (KOLOM_ANGKA_SANTRI.has(kolom)) {
      const angka = typeof nilai === 'number' ? nilai : Number(nilai);
      payload[kolom] = Number.isFinite(angka) ? angka : null;
    } else {
      payload[kolom] = String(nilai);
    }
  }
  return payload;
}

export async function upsertBatchSantriKeRustbase(
  baseUrl: string,
  serviceKey: string,
  baris: PayloadSantriRustbase[],
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (baris.length === 0) return;

  const url = `${baseUrl.replace(/\/+$/, '')}/rest/v1/santri?on_conflict=id`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'apikey': serviceKey,
      'Authorization': `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      'Prefer': 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(baris),
  });

  if (!res.ok) {
    const teks = (await res.text()).slice(0, 300);
    throw new Error(`RustBase upsert gagal (${res.status}): ${teks}`);
  }
}

export async function performRustbaseSantriSync(
  env: Env,
  fetchImpl: typeof fetch = fetch,
): Promise<HasilSyncRustbase> {
  if (!rustbaseTerkonfigurasi(env)) {
    throw new Error('RustBase belum dikonfigurasi: isi RUSTBASE_URL dan RUSTBASE_SERVICE_KEY');
  }

  const kolom = KOLOM_SANTRI_RUSTBASE.join(', ');
  const idD1 = new Set<string>();
  let total = 0;
  let batch = 0;

  for (let offset = 0; ; offset += UKURAN_HALAMAN_D1) {
    const hasil = await env.DB
      .prepare(`SELECT ${kolom} FROM students ORDER BY id LIMIT ? OFFSET ?`)
      .bind(UKURAN_HALAMAN_D1, offset)
      .all();

    const baris = (hasil.results || []).map(r => barisKePayloadSantri(r as Record<string, unknown>));
    if (baris.length === 0) break;

    await upsertBatchSantriKeRustbase(
      env.RUSTBASE_URL!.trim(),
      env.RUSTBASE_SERVICE_KEY!.trim(),
      baris,
      fetchImpl,
    );
    total += baris.length;
    batch += 1;
    for (const b of baris) {
      if (typeof b.id === 'string' && b.id) idD1.add(b.id);
    }

    if (baris.length < UKURAN_HALAMAN_D1) break;
  }

  // D1 kosong bisa berarti query bermasalah (mis. DB lokal baru) — jangan
  // kosongkan RustBase karena itu. Hapus hanya bila D1 memang terbaca.
  let dihapus = 0;
  if (total > 0) {
    const idRustbase = await daftarIdSantriRustbase(
      env.RUSTBASE_URL!.trim(),
      env.RUSTBASE_SERVICE_KEY!.trim(),
      fetchImpl,
    );
    const idHapus = selisihIdUntukDihapus(idRustbase, idD1);
    await hapusSantriRustbase(
      env.RUSTBASE_URL!.trim(),
      env.RUSTBASE_SERVICE_KEY!.trim(),
      idHapus,
      fetchImpl,
    );
    dihapus = idHapus.length;
  }

  return {
    table: 'santri',
    total,
    batch,
    dihapus,
    timestamp: new Date().toISOString(),
  };
}

export async function handleSyncRustbase(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
): Promise<Response> {
  if (request.method.toUpperCase() !== 'POST') {
    return error('Method tidak didukung (harus POST)', 405, corsHeaders);
  }
  if (!user) {
    return error('Unauthorized: Login diperlukan untuk sinkronisasi RustBase', 401, corsHeaders);
  }
  if (!rustbaseTerkonfigurasi(env)) {
    return error('RustBase belum dikonfigurasi (RUSTBASE_URL / RUSTBASE_SERVICE_KEY)', 503, corsHeaders);
  }

  try {
    const hasil = await performRustbaseSantriSync(env);
    return json({
      ok: true,
      message: 'Sinkronisasi santri ke RustBase berhasil!',
      data: hasil,
    }, 200, corsHeaders);
  } catch (err) {
    console.error('[Sync RustBase] Error:', err);
    return error(`Gagal sinkronisasi RustBase: ${(err as Error).message}`, 500, corsHeaders);
  }
}
