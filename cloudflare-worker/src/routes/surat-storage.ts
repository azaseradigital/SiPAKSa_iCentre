/**
 * routes/surat-storage.ts
 *
 * Satu helper penyimpanan berkas untuk arsip surat, dengan DUA backend yang
 * dipilih otomatis:
 *
 *   1. R2 (bucket `sipaksa-files`, binding `FILES`) — target utama.
 *      Key: `surat/{surat_id}/v{versi}.pdf`.
 *   2. Cloudinary resource `raw` — fallback yang dipakai selagi R2 belum
 *      diaktifkan pada akun Cloudflare. Public id: `surat/{surat_id}/v{versi}`.
 *
 * Pemilihannya ada di satu tempat (`pilihBackend`) supaya mengaktifkan R2 nanti
 * cukup menambah binding `[[r2_buckets]]` di wrangler.toml — tidak ada perubahan
 * kode, dan berkas lama tetap terbaca karena backend-nya tercatat per versi di
 * kolom `surat_versi.storage_backend`.
 *
 * Keamanan: browser TIDAK pernah menerima URL berkas. Byte PDF selalu diambil
 * oleh Worker lalu dialirkan lewat GET /api/surat/:id/download yang sudah
 * memeriksa login + peran. Pada backend Cloudinary object-nya memang bertanda
 * public, tetapi public_id-nya memuat UUID surat sehingga tidak dapat ditebak,
 * dan aplikasinya sendiri tidak pernah membocorkan lokasinya.
 */

import { Env } from '../types';
import { buildSignature } from './cloudinary';

export type SuratBackend = 'r2' | 'cloudinary';

export interface BerkasTersimpan {
  backend: SuratBackend;
  key: string;
  sizeBytes: number;
}

export interface BerkasTerbaca {
  backend: SuratBackend;
  key: string;
  data: ArrayBuffer;
  mime: string;
}

/** Backend yang aktif saat ini. R2 bila binding-nya ada, selain itu Cloudinary. */
export function pilihBackend(env: Env): SuratBackend | null {
  if (env.FILES) return 'r2';
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    return 'cloudinary';
  }
  return null;
}

/** Pesan diagnosis untuk 503 — supaya admin tahu harus menyalakan apa. */
export function pesanBackendBelumSiap(env: Env): string {
  if (pilihBackend(env)) return '';
  return (
    'Penyimpanan berkas belum siap. Aktifkan bucket R2 `sipaksa-files` ' +
    '(binding FILES) atau isi secret CLOUDINARY_API_SECRET di Worker.'
  );
}

function cloudinaryBaseUrl(env: Env): string {
  return `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}`;
}

function cloudinaryAssetUrl(env: Env, key: string): string {
  return `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/raw/upload/${key
    .split('/')
    .map(seg => encodeURIComponent(seg))
    .join('/')}`;
}

/**
 * Unggah byte ke Cloudinary `raw` dengan signature yang dibuat di server.
 * Mengembalikan key kanonik (public_id, bisa termasuk ekstensi).
 */
async function simpanKeCloudinary(
  env: Env,
  publicId: string,
  data: ArrayBuffer,
  mime: string,
  filename: string
): Promise<string> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = await buildSignature({ public_id: publicId, timestamp }, env.CLOUDINARY_API_SECRET || '');

  const form = new FormData();
  // Part pertama harus bernama `file`; nama berkas menentukan ekstensi raw.
  form.set('file', new Blob([data], { type: mime || 'application/pdf' }), filename || 'berkas.pdf');
  form.set('api_key', env.CLOUDINARY_API_KEY || '');
  form.set('timestamp', timestamp);
  form.set('signature', signature);
  form.set('public_id', publicId);

  const resp = await fetch(`${cloudinaryBaseUrl(env)}/raw/upload`, { method: 'POST', body: form });
  const teks = await resp.text();
  if (!resp.ok) {
    throw new Error(`Cloudinary raw upload gagal (${resp.status}): ${teks.slice(0, 300)}`);
  }

  const hasil = JSON.parse(teks) as { public_id?: string; secure_url?: string };
  if (hasil.public_id) return hasil.public_id;

  // Cadangan: turunkan key dari secure_url (`.../raw/upload/v123/surat/x/v1.pdf`).
  if (hasil.secure_url) {
    try {
      const u = new URL(hasil.secure_url);
      const dipotong = u.pathname.replace(/^\/[^/]+\/raw\/upload\//, '').replace(/^v\d+\//, '');
      if (dipotong) return decodeURIComponent(dipotong);
    } catch {
      /* jatuh ke public_id yang diminta */
    }
  }
  return publicId;
}

/**
 * Simpan satu berkas. `key` selalu berbentuk `surat/{surat_id}/v{versi}`.
 * Catatan: untuk Cloudinary kita biarkan backend menambah ekstensi `.pdf`.
 */
export async function simpanBerkas(
  env: Env,
  key: string,
  data: ArrayBuffer,
  mime: string,
  filename: string
): Promise<BerkasTersimpan> {
  const backend = pilihBackend(env);
  if (!backend) throw new Error(pesanBackendBelumSiap(env));

  if (backend === 'r2') {
    await env.FILES!.put(key, data, { httpMetadata: { contentType: mime || 'application/pdf' } });
    return { backend, key, sizeBytes: data.byteLength };
  }

  const kunci = await simpanKeCloudinary(env, key, data, mime, filename);
  return { backend, key: kunci, sizeBytes: data.byteLength };
}

/** Baca kembali byte. Mengembalikan null bila berkas benar-benar tidak ada. */
export async function bacaBerkas(env: Env, backend: SuratBackend, key: string): Promise<BerkasTerbaca | null> {
  if (backend === 'r2') {
    if (!env.FILES) throw new Error(pesanBackendBelumSiap(env));
    const obj = await env.FILES.get(key);
    if (!obj) return null;
    return {
      backend,
      key,
      data: await obj.arrayBuffer(),
      mime: obj.httpMetadata?.contentType || 'application/pdf',
    };
  }

  if (!env.CLOUDINARY_CLOUD_NAME) throw new Error(pesanBackendBelumSiap(env));
  // Key bisa tersimpan dengan atau tanpa ekstensi; coba keduanya.
  const kandidat = /\.pdf$/i.test(key) ? [key] : [key, `${key}.pdf`];
  const status: number[] = [];
  for (const k of kandidat) {
    const resp = await fetch(cloudinaryAssetUrl(env, k));
    if (resp.ok) {
      return {
        backend,
        key: k,
        data: await resp.arrayBuffer(),
        mime: resp.headers.get('content-type') || 'application/pdf',
      };
    }
    status.push(resp.status);
  }
  // 401/403 dengan `x-cld-error: deny or ACL failure` berarti berkasnya ADA di Cloudinary
  // tetapi pengirimannya ditolak akun. Penyebab terverifikasi 2026-10-13: paket Free
  // Cloudinary memblokir pengiriman format PDF/ZIP secara bawaan (bukan ACL per-aset —
  // gambar dari cloud yang sama terjawab 200, dan path `raw` yang tidak ada terjawab 404,
  // jadi edge menolak SETELAH mengenali asetnya). Signed URL tidak menembus blokir format.
  // Tanpa pembeda ini pengguna menerima pesan "berkas tidak ditemukan, unggah ulang",
  // yang salah diagnosis dan mengulang unggahan sia-sia.
  const ditolak = status.find(s => s === 401 || s === 403);
  if (ditolak) {
    throw new Error(
      `Berkas surat ada di Cloudinary tetapi pengirimannya ditolak (HTTP ${ditolak}). ` +
      'Cloudinary paket Free memblokir pengiriman file PDF/ZIP secara bawaan. Solusi: centang ' +
      '"Allow delivery of PDF and ZIP files" di Console → Settings (gerigi) → tab Security, ' +
      'atau aktifkan R2 (`sipaksa-files`) agar berkas surat tidak lagi lewat Cloudinary.'
    );
  }
  return null;
}

/** Hapus berkas — best effort; kegagalan di sini tidak memblokir penghapusan metadata. */
export async function hapusBerkas(env: Env, backend: SuratBackend, key: string): Promise<void> {
  try {
    if (backend === 'r2') {
      if (env.FILES) await env.FILES.delete(key);
      return;
    }
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) return;
    const publicId = key.replace(/\.pdf$/i, '');
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = await buildSignature({ public_id: publicId, timestamp }, env.CLOUDINARY_API_SECRET);
    const form = new FormData();
    form.set('api_key', env.CLOUDINARY_API_KEY);
    form.set('timestamp', timestamp);
    form.set('signature', signature);
    form.set('public_id', publicId);
    await fetch(`${cloudinaryBaseUrl(env)}/raw/destroy`, { method: 'POST', body: form });
  } catch (err) {
    console.warn('[surat-storage] gagal menghapus berkas', backend, key, (err as Error).message);
  }
}
