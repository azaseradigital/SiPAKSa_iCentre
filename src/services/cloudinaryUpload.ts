/**
 * cloudinaryUpload.ts
 * Upload ke Cloudinary dengan tanda tangan dari server.
 *
 * PENTING: repo ini sebelumnya menaruh `apiSecret` Cloudinary langsung di
 * kode klien (RedaksiPengumumanPage.tsx). Secret itu bocor ke browser —
 * siapa pun bisa membacanya dari DevTools lalu memakai akun Cloudinary kita.
 *
 * Sekarang alurnya:
 *   1. Minta signature ke SiPAKSA Worker (butuh login).
 *   2. Worker menghitung signature memakai `CLOUDINARY_API_SECRET` dari env
 *      Worker — secret tidak pernah keluar dari server.
 *   3. Klien mengunggah file langsung ke Cloudinary memakai signature itu.
 *
 * Kalau Worker tidak tersedia/konfigurasi secret belum diisi, modul ini
 * otomatis jatuh ke unsigned upload preset, sama seperti perilakunya
 * sebelumnya (lihat catatan pada fallback di bawah).
 */

import { getAuth } from 'firebase/auth';

const BASE_URL =
  import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';

/** Preset unsigned yang sudah dipakai sebelum fitur ini dipindah ke server. */
const UNSIGNED_VIDEO_PRESET = 'video upload';
const UNSIGNED_IMAGE_PRESET = 'sipaksa';

/** Cloud name hanya untuk fallback unsigned; bukan rahasia. */
const CLOUD_NAME = 'bqd9a4h4';

type ResourceType = 'image' | 'video' | 'raw';

export interface SignUploadOptions {
  resourceType?: ResourceType;
  folder?: string;
  uploadPreset?: string;
}

interface SignUploadResult {
  cloudName: string;
  uploadUrl: string;
  params: Record<string, string>;
}

// ─── Auth helper ──────────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const user = getAuth().currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

// ─── Minta signature dari worker ──────────────────────────────────────────────

async function requestSignature(
  options: SignUploadOptions
): Promise<SignUploadResult | null> {
  const token = await getIdToken();
  if (!token) return null;

  try {
    const resp = await fetch(`${BASE_URL}/api/cloudinary/sign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(options),
    });

    if (!resp.ok) return null;

    const json = await resp.json();
    if (!json?.ok || !json?.data?.uploadUrl || !json?.data?.params) return null;

    return json.data as SignUploadResult;
  } catch {
    // Worker offline / tidak terjangkau.
    return null;
  }
}

// ─── Upload ───────────────────────────────────────────────────────────────────

/**
 * Unggah satu file ke Cloudinary.
 * Coba signed upload dulu (via worker), lalu jatuh ke unsigned preset.
 * Mengembalikan `secure_url` dari Cloudinary.
 */
export async function uploadToCloudinarySigned(
  file: Blob,
  filename: string,
  options: SignUploadOptions = {}
): Promise<string> {
  const resourceType: ResourceType = options.resourceType || 'video';

  const signed = await requestSignature({ ...options, resourceType });

  if (signed) {
    const formData = new FormData();
    formData.append('file', file, filename);
    // Kirim persis seperti apa yang Ditandatangani server.
    for (const [key, value] of Object.entries(signed.params)) {
      formData.append(key, value);
    }

    const resp = await fetch(signed.uploadUrl, { method: 'POST', body: formData });

    if (resp.ok) {
      const data = await resp.json();
      if (data?.secure_url) return data.secure_url as string;
    }

    // Signature ditolak → lanjut ke fallback unsigned di bawah.
    console.warn('[cloudinary] Signed upload gagal, mencoba unsigned preset.');
  }

  // ── Fallback: unsigned upload preset ───────────────────────────────────────
  // Preset 'sipaksa' dan 'video upload' di akun Cloudinary sudah dikonfigurasi
  // sebagai unsigned, jadi tidak butuh apiSecret sama sekali.
  const preset =
    options.uploadPreset ||
    (resourceType === 'video' ? UNSIGNED_VIDEO_PRESET : UNSIGNED_IMAGE_PRESET);

  const fallbackData = new FormData();
  fallbackData.append('file', file, filename);
  fallbackData.append('upload_preset', preset);
  if (options.folder) fallbackData.append('folder', options.folder);

  const fallbackResp = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`,
    { method: 'POST', body: fallbackData }
  );

  if (!fallbackResp.ok) {
    const errText = await fallbackResp.text();
    throw new Error(`Cloudinary Upload Failed: ${errText}`);
  }

  const fallbackJson = await fallbackResp.json();
  if (!fallbackJson?.secure_url) {
    throw new Error('Cloudinary Upload Failed: tidak ada secure_url di respons');
  }
  return fallbackJson.secure_url as string;
}