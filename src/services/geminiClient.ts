/**
 * geminiClient.ts
 * Satu pintu untuk semua panggilan Gemini dari aplikasi.
 *
 * KENAPA: dulu API key Gemini ditulis di `VITE_GEMINI_API_KEY` sehingga ikut
 * ter-bundle ke berkas JS publik — siapa pun bisa membacanya lewat DevTools
 * lalu memakai kuota/biaya kita. Sekarang:
 *
 *   1. Kalau pengguna mengisi key sendiri (Pengaturan → localStorage
 *      `ic_gemini_api_key`), panggilan tetap langsung ke Google. Itu pilihan
 *      pengguna dan key-nya milik sendiri.
 *   2. Kalau tidak, panggilan diteruskan ke Worker SiPAKSa
 *      (`POST /api/ai/gemini`) yang menyimpan key di env server. Key tidak
 *      pernah sampai ke browser.
 *
 * Fungsi ini mengembalikan `Response` apa adanya supaya kode pemanggil yang
 * sudah ada (res.ok / res.json()) tidak perlu banyak diubah.
 */

import { getAuth } from 'firebase/auth';

const BASE_URL =
  import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';

/** Nama key di localStorage untuk pengguna yang ingin memakai key sendiri. */
export const BYO_GEMINI_KEY_STORAGE = 'ic_gemini_api_key';

/** Method Google yang bisa dituju lewat klien ini. */
export type GeminiEndpoint = 'generateContent' | 'interactions';

/** Key milik pengguna sendiri (kalau ada). Bukan key server. */
export function getByoGeminiApiKey(): string {
  try {
    const localKey = localStorage.getItem(BYO_GEMINI_KEY_STORAGE);
    return localKey && localKey.trim().length > 5 ? localKey.trim() : '';
  } catch {
    return '';
  }
}

/**
 * Apakah fitur AI bisa dipakai?
 * - Ada key sendiri, atau
 * - Sudah login (panggilan akan lewat Worker).
 */
export function hasGeminiAccess(): boolean {
  if (getByoGeminiApiKey()) return true;
  return Boolean(getAuth().currentUser);
}

/** Respons tiruan saat request ditolak sebelum sampai ke jaringan. */
function responsGagal(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: { code: status, message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Panggil Gemini.
 * @param model   nama model, mis. 'gemini-3.6-flash'
 * @param payload body request (contents/generationConfig, atau input untuk interactions)
 * @param endpoint `generateContent` (default) atau `interactions` — yang terakhir
 *                 dipakai model TTS 3.8, yang tidak menerima `:generateContent`.
 */
export async function geminiGenerate(
  model: string,
  payload: Record<string, unknown>,
  endpoint: GeminiEndpoint = 'generateContent'
): Promise<Response> {
  const byoKey = getByoGeminiApiKey();

  // ── Jalur 1: key milik pengguna sendiri ────────────────────────────────────
  if (byoKey) {
    const url =
      endpoint === 'interactions'
        ? `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(byoKey)}`
        : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(byoKey)}`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(endpoint === 'interactions' ? { model, ...payload } : payload),
    });
  }

  // ── Jalur 2: lewat Worker (key ada di server) ──────────────────────────────
  const user = getAuth().currentUser;
  if (!user) {
    return responsGagal(401, 'Login diperlukan untuk memakai fitur AI.');
  }

  let token = '';
  try {
    token = await user.getIdToken();
  } catch {
    return responsGagal(401, 'Sesi login tidak valid. Silakan login ulang.');
  }

  try {
    return await fetch(`${BASE_URL}/api/ai/gemini`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ model, payload, endpoint }),
    });
  } catch {
    return responsGagal(502, 'Tidak dapat menghubungi server SiPAKSa.');
  }
}
