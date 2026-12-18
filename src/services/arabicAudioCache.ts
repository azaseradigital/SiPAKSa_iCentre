/**
 * arabicAudioCache.ts
 * Arsip audio Arab di D1 (lewat Worker) supaya satu (teks, suara) hanya sekali
 * memanggil Gemini.
 *
 * KENAPA: kunci AI di server memakai free tier Google yang dibatasi 10 permintaan
 * per hari per model, jadi tanpa arsip suara AI habis di beberapa materi pertama
 * dan sisanya jatuh ke logat peramban perangkat.
 *
 * Kunci arsip = sha256(voice + 0x00 + teks). Harus SAMA persis dengan hitungan
 * di `cloudflare-worker/src/routes/arabiyyah.ts`, kalau tidak tiap perangkat
 * membuat entri baru dan kuota tetap terbakar.
 */

import { getAuth } from 'firebase/auth';

const BASE_URL =
  import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';

export async function hashAudioTts(text: string, voice: string): Promise<string> {
  const data = new TextEncoder().encode(`${voice}\u0000${text}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

async function tokenLogin(): Promise<string> {
  try {
    return (await getAuth().currentUser?.getIdToken()) || '';
  } catch {
    return '';
  }
}

/** Base64 tanpa baris baru; dipakai per potongan agar tidak menumpuk string raksasa. */
function bytesKeBase64(bytes: Uint8Array): string {
  const POTONG = 0x8000;
  let bin = '';
  for (let i = 0; i < bytes.length; i += POTONG) {
    bin += String.fromCharCode(...bytes.subarray(i, i + POTONG));
  }
  return btoa(bin);
}

function base64KeBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Ambil berkas WAV yang sudah terarsip; `null` kalau belum ada atau offline.
 * Sengaja boleh tanpa login: /arabiyyah adalah halaman publik, dan memutar
 * berkas yang sudah ada tidak menyentuh kunci AI sama sekali.
 */
export async function ambilAudioArsip(text: string, voice: string): Promise<Uint8Array | null> {
  try {
    const token = await tokenLogin();
    const hash = await hashAudioTts(text, voice);
    const res = await fetch(`${BASE_URL}/api/arabiyyah/audio?hash=${hash}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.found || typeof data.audio !== 'string' || !data.audio) return null;
    return base64KeBytes(data.audio);
  } catch {
    return null;
  }
}

/**
 * Simpan hasil generasi ke arsip bersama. Panggilan ini sengaja "api": audio
 * sudah ada di tangan pemanggil, jadi kegagalan arsip tidak boleh menghentikan
 * pemutaran.
 */
export async function simpanAudioArsip(
  text: string,
  voice: string,
  wav: Uint8Array
): Promise<void> {
  const token = await tokenLogin();
  if (!token || !wav.length) return;
  try {
    await fetch(`${BASE_URL}/api/arabiyyah/audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text, voice, mime: 'audio/wav', bytes: wav.length, audio: bytesKeBase64(wav) }),
    });
  } catch {
    /* arsip cadangan — audio tetap diputar */
  }
}
