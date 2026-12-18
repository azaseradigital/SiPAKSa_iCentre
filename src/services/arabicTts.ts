/**
 * arabicTts.ts
 * Suara Bahasa Arab untuk modul Arabiyyah.
 *
 * Panggilan audio lewat proxy Worker (`geminiGenerate`) supaya API key tidak
 * pernah ikut ke browser — sama seperti fitur AI lain di iCentre. Hasil
 * generasi disimpan di arsip D1 (`arabicAudioCache`) karena kuota free tier
 * Google hanya 10 permintaan per hari per model.
 * Bila arsip belum ada dan AI tidak bisa dipakai (kuota habis / belum login),
 * jatuh ke speechSynthesis bawaan peramban dengan logat `ar-SA`.
 */

import { ambilAudioArsip, simpanAudioArsip } from './arabicAudioCache';
import { getByoGeminiApiKey, geminiGenerate, hasGeminiAccess } from './geminiClient';

const TTS_MODELS = [
  // Versi penuh dipakai lebih dulu: hasilnya lebih bersih daripada versi
  // `lite`, yang noise floor-nya ikut terdengar sebagai desis di ujung.
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
];

/**
 * Kode galat yang berarti "model ini tidak bisa dipakai di sini" — hanya untuk
 * kasus ini mencoba model berikutnya berguna. Untuk 429 (kuota) dan 401/403
 * (sesi), model cadangan pasti ditolak juga, jadi mencoba lagi hanya membakar
 * kuota yang sama dan memperlambat suara.
 */
const GANTI_MODEL = new Set([400, 404, 405, 500, 502, 503, 504]);

const tunggu = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Badan request untuk endpoint `interactions`. Model TTS 3.8 tidak menerima
 * `:generateContent` lagi — panggilan lama itu dibalas Google dengan 400, dan
 * karena galatnya ditelan diam-diam aplikasi selalu jatuh ke suara peramban.
 */
function ttsPayload(text: string, voiceName: ArabicVoice): Record<string, unknown> {
  return {
    input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: voiceName }] },
  };
}

export const ARABIC_VOICE_OPTIONS = ['Charon', 'Fenrir', 'Orus', 'Puck'] as const;
export type ArabicVoice = (typeof ARABIC_VOICE_OPTIONS)[number];

export function isArabicTtsAvailable(): boolean {
  return hasGeminiAccess();
}

/** Bersihkan teks sebelum dibacakan agar audio 100% sesuai teks Arab. */
export function cleanArabicForSpeech(text: string): string {
  return text
    .replace(/^[؀-ۿ\w\s().\-–—:：]+[:：]\s*/, '') // "عُمَر (Umar): "
    .replace(/[A-Za-z()[\]{}]/g, '')
    .replace(/[•*_#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Rapikan PCM jadi berkas WAV utuh (header + data) — bentuk yang diarsipkan. */
function susunWav(pcm: Uint8Array, sampleRate = 24000): Uint8Array {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);          // PCM
  view.setUint16(22, 1, true);          // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcm.length, true);

  const wav = new Uint8Array(44 + pcm.byteLength);
  wav.set(new Uint8Array(header), 0);
  wav.set(pcm, 44);
  return wav;
}

function wavKeUrl(wav: Uint8Array): string {
  return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
}

/**
 * Rapikan PCM sebelum jadi WAV. Model TTS menyisakan embusan hening yang
 * berdesis sesudah kata terakhir (dan sebelum kata pertama); dipakai apa
 * adanya, desis itu terdengar di ujung audio.
 *
 * Carinya: bandingkan energi (RMS) tiap jendela 20 ms dengan jendela paling
 * keras, buang jendela di bawah ambang di kedua ujung, lalu fade tepi yang
 * tersisa supaya tidak ada klik.
 */
function tidyPcm(pcm: Uint8Array, sampleRate: number): Uint8Array {
  const total = Math.floor(pcm.length / 2);
  if (total < sampleRate * 0.2) return pcm;

  const view = new DataView(pcm.buffer, pcm.byteOffset, total * 2);
  const win = Math.max(1, Math.round(sampleRate * 0.02));
  const rms: number[] = [];
  for (let start = 0; start + win <= total; start += win) {
    let sum = 0;
    for (let i = start; i < start + win; i++) {
      const s = view.getInt16(i * 2, true);
      sum += s * s;
    }
    rms.push(Math.sqrt(sum / win));
  }
  if (!rms.length) return pcm;

  let peak = 0;
  for (const r of rms) peak = Math.max(peak, r);
  const gate = Math.max(peak * 0.05, 150);

  let lastWin = rms.length - 1;
  while (lastWin > 0 && rms[lastWin] < gate) lastWin--;
  let firstWin = 0;
  while (firstWin < lastWin && rms[firstWin] < gate) firstWin++;

  const begin = Math.max(0, firstWin * win - Math.round(sampleRate * 0.01));
  const end = Math.min(total, (lastWin + 1) * win + Math.round(sampleRate * 0.06));
  if (end - begin < sampleRate * 0.1) return pcm;

  const out = pcm.slice(begin * 2, end * 2);
  const samples = Math.floor(out.length / 2);
  const fadeIn = Math.max(1, Math.round(sampleRate * 0.01));
  const fadeOut = Math.max(1, Math.round(sampleRate * 0.15));
  const outView = new DataView(out.buffer, out.byteOffset, out.length);
  for (let i = 0; i < samples; i++) {
    let gain = 1;
    if (i < fadeIn) gain = i / fadeIn;
    else if (i >= samples - fadeOut) gain = (samples - 1 - i) / fadeOut;
    if (gain === 1) continue;
    outView.setInt16(i * 2, Math.round(outView.getInt16(i * 2, true) * gain), true);
  }
  return out;
}

/**
 * Baca header WAV dan keluarkan PCM-nya. `interactions` mengirim audio yang
 * sudah dibungkus WAV; kalau dibungkus lagi hasilnya noise berderak.
 */
function parseWav(bytes: Uint8Array): { pcm: Uint8Array; sampleRate: number } | null {
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) =>
    String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;

  let sampleRate = 24000;
  let bits = 16;
  for (let o = 12; o + 8 <= bytes.length; ) {
    const size = view.getUint32(o + 4, true);
    if (tag(o) === 'fmt ') {
      sampleRate = view.getUint32(o + 12, true) || sampleRate;
      bits = view.getUint16(o + 18, true) || bits;
    } else if (tag(o) === 'data') {
      if (bits !== 16) return null;
      const start = o + 8;
      const end = Math.min(bytes.length, start + size);
      return { pcm: bytes.subarray(start, start + ((end - start) & ~1)), sampleRate };
    }
    o += 8 + size + (size % 2);
  }
  return null;
}

/** Satu blok audio mentah seperti dikirim Google. */
interface AudioBlock {
  data?: string;
  mimeType?: string;
}

/**
 * Kumpulkan semua blok audio dari respons. Bentuknya beda-beda tergantung
 * API-nya: `output_audio` (interactions), `steps[].content[]`, atau
 * `candidates[].content.parts[].inlineData` (generateContent). Teks panjang
 * bisa dipecah beberapa blok, jadi semuanya dipakai — yang dulu hanya blok
 * pertama membuat bacaan terpotong di tengah.
 */
function audioBlocks(data: any): AudioBlock[] {
  const blocks: AudioBlock[] = [];
  const push = (b: any) => {
    if (b && typeof b.data === 'string' && b.data) blocks.push(b as AudioBlock);
  };

  push(data?.output_audio ?? data?.outputAudio);
  for (const c of Array.isArray(data?.content) ? data.content : []) push(c);
  for (const step of Array.isArray(data?.steps) ? data.steps : []) {
    for (const c of Array.isArray(step?.content) ? step.content : []) push(c);
    push(step?.output_audio ?? step?.outputAudio);
  }
  for (const cand of Array.isArray(data?.candidates) ? data.candidates : []) {
    for (const p of Array.isArray(cand?.content?.parts) ? cand.content.parts : []) {
      push(p?.inlineData ?? p?.inline_data);
    }
  }

  return blocks;
}

function rateOf(mimeType: string | undefined, fallback: number): number {
  return Number(String(mimeType || '').match(/rate=(\d+)/)?.[1] || fallback);
}

/**
 * Ubah blok audio jadi berkas WAV siap diputar, setelah PCM-nya dirapikan.
 * Model TTS menyisakan embusan hening yang berdesis di ujung (dan awal)
 * bacaan; dipakai apa adanya, desis itu terdengar. Yang dirapikan: energi
 * (RMS) tiap jendela 20 ms dibandingkan jendela paling keras, jendela di
 * bawah ambang di kedua ujung dibuang, lalu tepi yang tersisa di-fade supaya
 * tidak ada klik.
 *
 * Berkas WAV-nya ikut dikembalikan karena bentuk inilah yang diarsipkan ke D1 —
 * disimpan sebelum dirapikan berarti setiap perangkat mendengar desis yang sama.
 */
function audioDariBlok(blocks: AudioBlock[]): { url: string; wav: Uint8Array } | null {
  if (!blocks.length) return null;

  const first = blocks[0];
  const firstBytes = base64ToBytes(first.data as string);
  const parsed = parseWav(firstBytes);

  let pcm: Uint8Array;
  let sampleRate: number;

  if (parsed) {
    // Sudah WAV utuh: ambil PCM-nya, rapikan, tulis ulang header-nya.
    pcm = tidyPcm(parsed.pcm, parsed.sampleRate);
    sampleRate = parsed.sampleRate;
  } else {
    // PCM mentah: gabungkan semua blok sebelum dirapikan.
    const chunks = blocks.map((b) => base64ToBytes(b.data as string));
    pcm = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
    let offset = 0;
    for (const chunk of chunks) {
      pcm.set(chunk, offset);
      offset += chunk.length;
    }
    sampleRate = rateOf(first.mimeType, 24000);
    pcm = tidyPcm(pcm, sampleRate);
  }

  const wav = susunWav(pcm, sampleRate);
  return { url: wavKeUrl(wav), wav };
}

const audioCache = new Map<string, string>();
let currentAudio: HTMLAudioElement | null = null;

/** Mesin audio yang terakhir terpakai — dipakai penanda di UI Arabiyyah. */
export type SumberAudio = 'gemini' | 'browser';

/**
 * Selain mesin yang terpakai, simpan JUGA alasannya. Tanpa ini pengguna hanya
 * melihat "Suara bawaan perangkat" dan tidak tahu apakah sebabnya belum login,
 * kuota habis, atau modelnya ditolak server — dan di ponsel tooltip tidak bisa
 * dibaca, jadi alasannya harus ikut tampil.
 */
export interface StatusAudio {
  sumber: SumberAudio;
  alasan: string;
}

let statusTerakhir: StatusAudio | null = null;
const pendengarSumber = new Set<(s: StatusAudio) => void>();

export function getSumberAudioTerakhir(): StatusAudio | null {
  return statusTerakhir;
}

/** Berlangganan perubahan mesin audio; mengembalikan fungsi berhenti-langganan. */
export function langgananSumberAudio(cb: (s: StatusAudio) => void): () => void {
  pendengarSumber.add(cb);
  return () => pendengarSumber.delete(cb);
}

export function stopArabicPlayback(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowser(text: string, voiceName: ArabicVoice, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'ar-SA';
  utter.voice = pilihVoicePeramban(voiceName);
  utter.rate = 0.85;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
}

/**
 * Suara peramban tidak mengenal nama suara Gemini, jadi pilihan user dipetakan
 * ke salah satu logat Arab yang terpasang. Tanpa ini, setiap kegagalan TTS
 * menghasilkan suara robot yang sama entah Charon atau Puck yang dipilih.
 * Kalau peramban cuma punya satu logat Arab, pemetaan itu tidak bisa memberi
 * empat suara berbeda — indikator `langgananSumberAudio` yang memberi tahu.
 */
function pilihVoicePeramban(voiceName: ArabicVoice): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const arab = window.speechSynthesis.getVoices().filter(v => /^ar([-_]|$)/i.test(v.lang));
  if (!arab.length) return null;
  const urut = [...arab].sort((a, b) => a.name.localeCompare(b.name));
  const idx = ARABIC_VOICE_OPTIONS.indexOf(voiceName) % urut.length;
  return urut[idx] ?? urut[0];
}

/** Ambil pesan galat Google (atau Worker) tanpa bikin kode pemanggil gagal. */
async function pesanGoogle(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return String(data?.error?.message ?? data?.error ?? '').slice(0, 200);
  } catch {
    return '';
  }
}

function catatSumber(sumber: SumberAudio, alasan: string): StatusAudio {
  statusTerakhir = { sumber, alasan };
  pendengarSumber.forEach(cb => cb(statusTerakhir as StatusAudio));
  return statusTerakhir;
}

function pakaiPeramban(
  text: string,
  voiceName: ArabicVoice,
  alasan: string,
  onEnd?: () => void
): StatusAudio {
  speakWithBrowser(text, voiceName, onEnd);
  return catatSumber('browser', alasan);
}

/** Terjemahkan galat Google/Worker jadi satu kalimat yang bisa dibaca guru. */
function ringkasGalat(galat: string[]): string {
  const g = galat[0] ?? 'tidak ada model suara AI yang menjawab';
  const status = g.match(/(?:^|\s)(4\d{2}|5\d{2})(?:\s|$)/)?.[1];
  if (status === '429') {
    const jeda = g.match(/retry in ([^ ]+) or/i)?.[1];
    return jeda
      ? `Kuota suara AI habis — Google membuka lagi dalam ${jeda}. Materi yang sudah terarsip tidak memakan kuota.`
      : 'Kuota suara AI habis — coba lagi nanti. Materi yang sudah terarsip tidak memakan kuota.';
  }
  if (status === '401' || status === '403') return 'Server menolak sesi login ini — keluar lalu masuk ulang.';
  if (status === '404') return 'Model suara AI tidak tersedia di server.';
  if (status === '502' || status === '503') return 'Server AI sedang tidak dapat dihubungi.';
  return `Suara AI gagal (${g})`;
}

/**
 * Putar teks Arab. Mengembalikan mesin audio yang terpakai beserta alasannya
 * supaya UI bisa menampilkan penanda "audio AI" atau "suara peramban".
 */
export async function playArabicSpeech(
  text: string,
  voiceName: ArabicVoice = 'Charon',
  onEnd?: () => void
): Promise<StatusAudio> {
  stopArabicPlayback();

  const clean = cleanArabicForSpeech(text);
  if (!clean) {
    onEnd?.();
    return statusTerakhir ?? { sumber: 'browser', alasan: 'Teks tidak punya bagian Arab untuk dibacakan.' };
  }

  const cacheKey = `${voiceName}::${clean}`;
  const urlSesiIni = audioCache.get(cacheKey);
  if (urlSesiIni) return putarUrl(urlSesiIni, clean, voiceName, 'Audio AI (sudah pernah dibuat)', onEnd);

  // Arsip bersama di D1 didahulukan — bahkan sebelum memeriksa hak akses AI —
  // karena memutar berkas yang sudah ada tidak menyentuh kunci Google, jadi
  // halaman publik /arabiyyah tetap berbunyi suara AI tanpa login dan tanpa kuota.
  const arsip = await ambilAudioArsip(clean, voiceName);
  if (arsip) {
    const urlArsip = wavKeUrl(arsip);
    audioCache.set(cacheKey, urlArsip);
    return putarUrl(urlArsip, clean, voiceName, 'Audio AI (dari arsip sekolah)', onEnd);
  }

  if (!isArabicTtsAvailable()) {
    // Sengaja di-log: jalur ini tidak menyentuh jaringan sama sekali, jadi
    // tanpa log ia tidak meninggalkan jejak di console maupun di Worker.
    const alasan = 'Belum login dan materinya belum terarsip — suara AI memakai akun. Masuk dulu, atau isi kunci API sendiri di Pengaturan.';
    console.warn('[arabicTts] Suara AI dilewati:', alasan, {
      byoKey: Boolean(getByoGeminiApiKey()),
    });
    return pakaiPeramban(clean, voiceName, alasan, onEnd);
  }

  let url: string | undefined;
  const galatTTS: string[] = [];

  let kenaKuota = false;
  let kenaSesi = false;

  for (const model of TTS_MODELS) {
    if (kenaKuota || kenaSesi) break;
    for (let percobaan = 0; percobaan < 2; percobaan++) {
      try {
        const res = await geminiGenerate(model, ttsPayload(clean, voiceName), 'interactions');

        if (res.ok) {
          const audio = audioDariBlok(audioBlocks(await res.json()));
          if (audio) {
            url = audio.url;
            audioCache.set(cacheKey, url);
            void simpanAudioArsip(clean, voiceName, audio.wav);
            break;
          }
          galatTTS.push(`${model} → tidak ada audio di respons`);
          break;
        }

        galatTTS.push(`${model} → ${res.status} ${await pesanGoogle(res)}`);
        if (res.status === 429) {
          kenaKuota = true;
          // Jendela kuota per-menit: satu kali tunggu singkat sering cukup,
          // dan lebih baik daripada membakar kuota model cadangan.
          if (percobaan === 0) {
            await tunggu(3500);
            continue;
          }
        } else if (!GANTI_MODEL.has(res.status)) {
          // 401/403: model cadangan pasti ditolak juga — hentikan semuanya.
          kenaSesi = true;
        }
        break;
      } catch (e) {
        galatTTS.push(`${model} → ${e instanceof Error ? e.message : String(e)}`);
        break;
      }
    }
    if (url) break;
  }

  if (!url) {
    // Tanpa log ini kegagalan TTS tidak terlihat dan aplikasi tampak "berdesis"
    // padahal yang bersuara adalah logat Arab peramban.
    const alasan = ringkasGalat(galatTTS);
    console.warn('[arabicTts] Gemini TTS gagal, pakai suara peramban:', galatTTS);
    return pakaiPeramban(clean, voiceName, alasan, onEnd);
  }

  return putarUrl(url, clean, voiceName, 'Audio dibuat oleh Gemini TTS', onEnd);
}

/** Putar URL WAV hasil TTS; kalau pemutaran gagal, jatuh ke suara peramban. */
async function putarUrl(
  url: string,
  clean: string,
  voiceName: ArabicVoice,
  alasanBerhasil: string,
  onEnd?: () => void
): Promise<StatusAudio> {
  const audio = new Audio(url);
  let gagalPutar = false;
  audio.onended = () => { currentAudio = null; onEnd?.(); };
  audio.onerror = () => { currentAudio = null; gagalPutar = true; pakaiPeramban(clean, voiceName, 'Berkas audio AI gagal diputar.', onEnd); };
  currentAudio = audio;
  await audio.play().catch(() => {
    currentAudio = null;
    gagalPutar = true;
    pakaiPeramban(clean, voiceName, 'Peramban menolak memutar audio (biasanya karena belum ada sentuhan layar).', onEnd);
  });
  return gagalPutar ? (statusTerakhir ?? { sumber: 'browser', alasan: 'Pemutaran gagal.' }) : catatSumber('gemini', alasanBerhasil);
}
