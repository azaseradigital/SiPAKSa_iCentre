/**
 * gemini.ts
 * Proxy panggilan Gemini agar API key TIDAK pernah ikut ke browser.
 *
 * Kenapa harus di server:
 *   - `VITE_GEMINI_API_KEY` ikut ter-bundle ke berkas JS publik. Siapa pun
 *     bisa membacanya lewat DevTools lalu memakai kuota/billing kita.
 *   - Worker menyimpan key di env binding (`GEMINI_API_KEY`) yang tidak
 *     pernah dikirim ke klien.
 *
 * Alur: klien → POST /api/ai/gemini { model, payload } → Google Generative
 * Language API → respons asli diteruskan kembali ke klien.
 *
 * Catatan:
 *   - Wajib login (global mutation-guard di index.ts + pengecekan di sini).
 *   - `model` divalidasi pola ketat dan dibatasi allowlist supaya endpoint
 *     tidak bisa dipakai memanggil model/URL liar.
 *   - Klien yang memakai API key sendiri (BYO key di localStorage) tetap
 *     boleh memanggil Google langsung — itu pilihan pengguna.
 *
 * POST /api/ai/gemini
 *   Body: { model: string, payload: object, endpoint?: string }
 *   `endpoint` default `generateContent`; `interactions` dipakai TTS 3.8 yang
 *   tidak menerima `:generateContent`.
 *   → respons Google apa adanya (agar klien bisa membaca candidates/error)
 */

import { Env } from '../types';
import { error } from '../cors';
import { DecodedToken } from '../auth';

/** Model yang boleh dipanggil lewat proxy ini. */
const ALLOWED_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.7-flash',
  'gemini-3.8-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  // TTS untuk modul Arabiyyah (pidato/hiwar berbahasa Arab). Panggilannya
  // tetap `:generateContent` dengan responseModalities: ["AUDIO"].
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-2.5-flash-preview-tts',
];

/** Cadangan bila daftar di atas ketinggalan model baru — tetap dibatasi bentuknya. */
const MODEL_PATTERN = /^[a-z0-9][a-z0-9.\-]{2,60}$/;

/**
 * Method Google yang boleh dituju. `interactions` diperlukan karena model TTS
 * 3.8 menolak `:generateContent`; selain dua ini endpoint tidak bisa dilewati.
 */
const ALLOWED_ENDPOINTS = ['generateContent', 'interactions'] as const;
type GeminiEndpoint = (typeof ALLOWED_ENDPOINTS)[number];

/** Batas ukuran body agar tidak dipakai mengirim muatan besar. */
const MAX_BODY_BYTES = 2_000_000;

interface GeminiProxyBody {
  model?: string;
  payload?: Record<string, unknown>;
  endpoint?: string;
}

export async function generateWithGemini(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  if (!user) {
    return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  }

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('[gemini] GEMINI_API_KEY belum dikonfigurasi di Worker');
    return error(
      'Fitur AI belum dikonfigurasi di server. Hubungi administrator.',
      503,
      corsHeaders
    );
  }

  let body: GeminiProxyBody;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return error('Permintaan terlalu besar', 413, corsHeaders);
    }
    body = raw.trim() ? (JSON.parse(raw) as GeminiProxyBody) : {};
  } catch {
    return error('Body JSON tidak valid', 400, corsHeaders);
  }

  const model = String(body.model || '').trim();
  if (!MODEL_PATTERN.test(model)) {
    return error('Nama model tidak valid', 400, corsHeaders);
  }
  if (!ALLOWED_MODELS.includes(model)) {
    // Bukan daftar model yang dikenal aplikasi — tolak supaya endpoint
    // tidak bisa dipakai sebagai jembatan umum ke API Google.
    return error(`Model '${model}' tidak diizinkan`, 400, corsHeaders);
  }

  const payload = body.payload;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return error('Payload wajib berupa objek', 400, corsHeaders);
  }

  const requested = String(body.endpoint || 'generateContent');
  if (!(ALLOWED_ENDPOINTS as readonly string[]).includes(requested)) {
    return error(`Endpoint '${requested}' tidak diizinkan`, 400, corsHeaders);
  }
  const endpoint = requested as GeminiEndpoint;

  const base = 'https://generativelanguage.googleapis.com/v1beta';
  const url =
    endpoint === 'interactions'
      ? `${base}/interactions?key=${encodeURIComponent(apiKey)}`
      : `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  // `interactions` membaca model dari dalam body, bukan dari URL.
  const requestBody =
    endpoint === 'interactions' ? JSON.stringify({ model, ...payload }) : JSON.stringify(payload);

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: requestBody,
    });
  } catch (e) {
    console.error('[gemini] Gagal menghubungi Google:', e);
    return error('Tidak dapat menghubungi layanan AI', 502, corsHeaders);
  }

  // Teruskan respons (termasuk kode galat) supaya klien bisa memilih model
  // berikutnya atau menampilkan pesan yang tepat.
  const text = await upstream.text();
  if (!upstream.ok) {
    // Browser hanya melihat kode status; pesan Google dicatat di sini supaya
    // `wrangler tail` bisa menjelaskan alasan penolakannya.
    console.error(`[gemini] ${endpoint}/${model} → ${upstream.status}`, text.slice(0, 400));
  }
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json');
  return new Response(text, { status: upstream.status, headers });
}
