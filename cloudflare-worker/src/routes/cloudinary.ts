/**
 * cloudinary.ts
 * Endpoint penandatanganan upload Cloudinary (SIGNED upload).
 *
 * Endpoint ini TIDAK menaruh apiSecret Cloudinary di kode klien.
 * Klien hanya meminta "tanda tangan" di sini, lalu mengunggah file
 * langsung ke Cloudinary memakai signature tersebut.
 *
 * Kenapa harus di server:
 *   - `api_secret` bersifat privat. Bila ikut ter-bundle ke browser,
 *     siapa pun bisa membacanya lalu mengunggah / menghapus aset
 *     di akun Cloudinary kita.
 *   - Worker memakai secret dari env binding (`CLOUDINARY_API_SECRET`),
 *     yang tidak pernah dikirim ke browser.
 *
 * POST /api/cloudinary/sign
 *   Body (opsional): { folder?, uploadPreset?, resourceType? }
 *   → { cloudName, uploadUrl, params: { ...isi form-data yang WAJIB
 *       dikirim apa adanya junto file } }
 *
 * Catatan keamanan:
 *   - `timestamp` SELALU dibuat di server (tidak pernah dari klien),
 *     sehingga signature tidak bisa diputar ulang.
 *   - Nilai param divalidasi ketat lewat allowlist/pola agar klien
 *     tidak bisa memakainya menandatangani param liar.
 *   - Wajib login (Firebase ID token), tidak bisa dipanggil anonim.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import { DecodedToken } from '../auth';

/** Resource type yang boleh diunggah. */
const ALLOWED_RESOURCE_TYPES = ['image', 'video', 'raw'] as const;
type ResourceType = typeof ALLOWED_RESOURCE_TYPES[number];

/** Preset yang boleh dipakai (allowlist — bukan input bebas dari klien). */
const ALLOWED_UPLOAD_PRESETS = ['sipaksa', 'video upload'] as const;

/**
 * Pola aman untuk nama folder Cloudinary.
 * Cloudinary sendiri menolak karakter kontrol di path, tapi kita validasi
 * di sisi worker juga supaya folder tidak bisa dipakai untuk mencium
 * struktur aset lain.
 */
const FOLDER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_\/-]{0,99}$/;

interface SignRequestBody {
  folder?: string;
  uploadPreset?: string;
  resourceType?: string;
}

/**
 * SHA-1 hex dari string — sama dengan algoritma signature Cloudinary.
 * Cloudflare Workers mendukung SHA-1 lewat Web Crypto.
 *
 * Diekspor agar routes/surat.ts dapat menandatangani upload `raw` sisi server
 * dengan algoritma yang sama, tanpa menyalin implementasinya.
 */
export async function sha1Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-1',
    new TextEncoder().encode(input)
  );
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Bangun signature Cloudinary.
 * Aturan resmi: params yang ikut ditandatangani harus diurutkan
 * berdasarkan nama (ASCII), digabung `k=v&k=v`, lalu ditambahkan
 * api_secret di akhir, hasilnya SHA-1 hex.
 */
export async function buildSignature(
  params: Record<string, string>,
  apiSecret: string
): Promise<string> {
  const paramString = Object.keys(params)
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join('&');

  return sha1Hex(`${paramString}${apiSecret}`);
}

export async function signCloudinaryUpload(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  // Wajib login. Global mutation-guard di index.ts juga sudah menolak
  // request tanpa user, tapi kita tegaskan di sini karena ini endpoint
  // yang menyentuh kredensial privat.
  if (!user) {
    return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  }

  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const apiSecret = env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    console.error('[cloudinary] Secret belum dikonfigurasi di Worker');
    return error(
      'Upload belum dikonfigurasi di server. Hubungi administrator.',
      503,
      corsHeaders
    );
  }

  // Body opsional — default ke preset gambar yang sudah dipakai aplikasi.
  let body: SignRequestBody = {};
  try {
    const raw = await request.text();
    if (raw.trim()) body = JSON.parse(raw) as SignRequestBody;
  } catch {
    return error('Body JSON tidak valid', 400, corsHeaders);
  }

  const resourceType: ResourceType =
    (ALLOWED_RESOURCE_TYPES as readonly string[]).includes(body.resourceType || '')
      ? (body.resourceType as ResourceType)
      : 'image';

  const uploadPreset = ALLOWED_UPLOAD_PRESETS.includes(
    body.uploadPreset as typeof ALLOWED_UPLOAD_PRESETS[number]
  )
    ? (body.uploadPreset as string)
    : 'sipaksa';

  const folder = (body.folder || '').trim();
  if (folder && !FOLDER_PATTERN.test(folder)) {
    return error('Folder tidak valid', 400, corsHeaders);
  }

  // Timestamp dibuat di server — inilah yang membuat signature
  // tidak bisa dipakai ulang oleh pihak lain.
  const timestamp = Math.floor(Date.now() / 1000).toString();

  // Params yang ikut ditandatangani. Klien WAJIB mengirim ulang
  // objek ini persis apa adanya bersama file-nya.
  const params: Record<string, string> = {
    timestamp,
    upload_preset: uploadPreset,
  };
  if (folder) params.folder = folder;

  return json(
    {
      ok: true,
      data: {
        cloudName,
        uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
        params: {
          ...params,
          // `signature` dan `api_key` ikut dikirim ke Cloudinary tapi
          // TIDAK ikut dihitung ke dalam signature itu sendiri.
          signature: await buildSignature(params, apiSecret),
          api_key: apiKey,
        },
      },
    },
    200,
    corsHeaders
  );
}