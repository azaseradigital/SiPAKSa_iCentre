import { getActiveOpenAiApiKey } from './aiChatService';
import { geminiGenerate, hasGeminiAccess } from './geminiClient';

export interface TajwidAiGenerationOptions {
  provider?: 'gemini' | 'openai';
  topic: string; // e.g. "Hukum Nun Sukun & Tanwin", "Izhar Halqi", "Hukum Mim Sukun", "Qalqalah", "Hukum Mad", dll.
  juzRange: string; // e.g. "Juz 1 s/d 5", "Juz 6 s/d 10", "Juz 11 s/d 20", "Juz 21 s/d 27", "Juz 28", "Juz 29", "Juz 30", "Juz 1 s/d 29 (Lintas Juz Bebas)", "Seluruh Al-Qur'an (Juz 1-30)"
  difficulty?: 'Dasar' | 'Menengah' | 'Tantangan Tinggi';
  count?: number; // Jumlah ayat atau soal
  startNumber?: number; // Nomor awal (misal 8 untuk praktik, 1 untuk PG)
  customNotes?: string; // Catatan tambahan dari ustadz/penguji
}

export interface GeneratedPraktikAyat {
  no: number;
  namaAyat: string;
  ayatArab: string;
  fokus: string;
  tindakanPenguji: string;
}

export interface GeneratedSoalPG {
  no: number;
  pertanyaan: string;
  opsi: { label: string; text: string }[];
  kunci: string;
  penjelasan: string;
  tindakanPenguji: string;
}

export interface GeneratedExamPackage {
  title: string;
  subtitle: string;
  soalPilihanGanda: GeneratedSoalPG[];
  praktikAyat: GeneratedPraktikAyat[];
}

/**
 * Panggil Gemini Flash (prioritas gemini-3.6-flash, fallback gemini-3.5-flash-lite, gemini-2.5-flash)
 */
async function callGeminiFlash(prompt: string): Promise<string> {
  const models = [
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash'
  ];

  let lastError: any = null;

  for (const model of models) {
    try {
      const res = await geminiGenerate(model, {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2
        }
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        console.warn(`[Tajwid AI] Model ${model} status ${res.status}:`, errData);
        lastError = errData;
        continue;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      // Ambil part yang bukan 'thought'
      for (const p of parts) {
        if (!p.thought && p.text && p.text.trim().length > 0) {
          return p.text.trim();
        }
      }
      // Fallback jika tidak ada flag thought
      if (parts[0]?.text) {
        return parts[0].text.trim();
      }
    } catch (e) {
      console.warn(`[Tajwid AI] Call error ${model}:`, e);
      lastError = e;
    }
  }

  throw new Error(`Semua model Gemini Flash tidak dapat merespons. Detail: ${JSON.stringify(lastError || 'Unknown error')}`);
}

/**
 * Panggil OpenAI ChatGPT (gpt-4o-mini)
 */
async function callOpenAiGpt(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'Anda adalah Pakar Ahli Tajwid Al-Qur\'an dan Penyusun Soal Ujian Tahsin di Pesantren. Berikan respon HANYA dalam format JSON valid tanpa format markdown.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.2
    })
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(`OpenAI API error (${res.status}): ${JSON.stringify(errData)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('OpenAI tidak mengembalikan teks jawaban.');
  }
  return text.trim();
}

/**
 * Bersihkan output teks dari AI agar menjadi JSON murni
 */
function cleanJsonOutput(rawText: string): any {
  let cleaned = rawText.trim();
  // Hilangkan ```json ... ``` atau ``` ... ```
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }

  // Jika ada teks sebelum '[' atau '{', ambil substring
  const firstBracket = cleaned.indexOf('[');
  const firstBrace = cleaned.indexOf('{');
  let startIndex = -1;

  if (firstBracket !== -1 && firstBrace !== -1) {
    startIndex = Math.min(firstBracket, firstBrace);
  } else if (firstBracket !== -1) {
    startIndex = firstBracket;
  } else if (firstBrace !== -1) {
    startIndex = firstBrace;
  }

  if (startIndex > 0) {
    cleaned = cleaned.substring(startIndex);
  }

  // Ambil hingga kurung penutup terakhir
  const lastBracket = cleaned.lastIndexOf(']');
  const lastBrace = cleaned.lastIndexOf('}');
  const endIndex = Math.max(lastBracket, lastBrace);
  if (endIndex !== -1 && endIndex < cleaned.length - 1) {
    cleaned = cleaned.substring(0, endIndex + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    console.error('[Tajwid AI] Gagal parse JSON:', cleaned);
    throw new Error(`Format JSON dari AI tidak valid. Respon mentah: ${rawText.substring(0, 300)}...`);
  }
}

/**
 * Panggil AI Engine sesuai konfigurasi pengguna (Gemini Flash bawaan / ChatGPT)
 */
async function callAiEngine(prompt: string, preferredProvider?: 'gemini' | 'openai'): Promise<string> {
  const openAiKey = getActiveOpenAiApiKey();
  const bisaGemini = hasGeminiAccess();

  // Jika memilih openai dan kunci tersedia
  if (preferredProvider === 'openai' && openAiKey) {
    try {
      return await callOpenAiGpt(prompt, openAiKey);
    } catch (e: any) {
      console.warn('[Tajwid AI] OpenAI gagal, mencoba beralih ke Gemini Flash:', e.message);
      if (bisaGemini) {
        return await callGeminiFlash(prompt);
      }
      throw e;
    }
  }

  // Prioritas utama: Gemini Flash (native & gratis)
  if (bisaGemini) {
    try {
      return await callGeminiFlash(prompt);
    } catch (e: any) {
      console.warn('[Tajwid AI] Gemini gagal, mencoba OpenAI jika ada:', e.message);
      if (openAiKey) {
        return await callOpenAiGpt(prompt, openAiKey);
      }
      throw e;
    }
  }

  // Jika keduanya tidak ada
  throw new Error('API Key untuk Gemini Flash maupun OpenAI belum terpasang di sistem. Silakan periksa konfigurasi API Key.');
}

/**
 * 1. GENERATE AYAT PRAKTIK TAJWID (Soal 8 - 12) DARI JUZ PILIHAN
 */
export async function generatePraktikAyatWithAi(
  options: TajwidAiGenerationOptions
): Promise<GeneratedPraktikAyat[]> {
  const count = options.count || 5;
  const startNo = options.startNumber ?? 8;
  const difficulty = options.difficulty || 'Menengah';

  const prompt = `Anda adalah Dewan Penguji Tahsin & Pakar Tajwid Al-Qur'an Standar Riwayat Hafsh 'an 'Ashim (Thariq Asy-Syathibiyyah).
TUGAS:
Buatkan ${count} butir potongan ayat Al-Qur'an ASLI & NYATA untuk UJIAN PRAKTIK BACAAN TAJWID santri.

SPESIFIKASI WAJIB:
1. Rentang Juz / Al-Qur'an: WAJIB MENGAMBIL DARI: "${options.juzRange}".
   (PENTING: Jangan ambil dari Juz 30 jika rentang yang diminta adalah Juz 1-29 atau luar Juz 30, agar santri tidak hanya menghafal surat pendek).
2. Topik Materi Ujian: "${options.topic}".
   Pastikan potongan ayat menguji variasi kaidah hukum tajwid tersebut (misal jika Nun Sukun: ada Izhar Halqi, Idgham Bighunnah, Idgham Bilaghunnah, Iqlab, dan Ikhfa' Haqiqi).
3. Tingkat Kesulitan: "${difficulty}".
4. ${options.customNotes ? `Catatan Khusus dari Penguji: "${options.customNotes}"` : ''}

ATURAN PENULISAN:
- Teks Arab (ayatArab): WAJIB berharakat LENGKAP, akurat, jelas tanda sukun, tanwin, tasydid, dan mad-nya.
- Nama Surat & Ayat (namaAyat): Nama surat resmi dan nomor ayat yang tepat dalam Mushaf Utsmani (Contoh: "QS. Al-Baqarah: 27", "QS. Al-Ma'idah: 3").
- Titik Fokus Telinga Penguji (fokus): Jelaskan secara ringkas dan presisi kaidah tajwid yang harus didengar penguji (misal: "Hukum Iqlab: Nun sukun bertemu Ba. Suara nun membalik jadi Mim berghunnah 2 harakat dengan bibir rapat ringan").
- Tindakan Penguji (tindakanPenguji): Panduan tombol penguji (contoh: "Tekan LULUS jika membalik jadi mim berdengung halus; Tekan TIDAK LULUS jika dibaca N jelas atau tanpa dengung").

FORMAT OUTPUT WAJIB:
Kirim HANYA JSON array tanpa pembungkus markdown (tanpa \`\`\`json):
[
  {
    "no": ${startNo},
    "namaAyat": "QS. ...: ...",
    "ayatArab": "...",
    "fokus": "...",
    "tindakanPenguji": "Tekan LULUS jika ...; Tekan TIDAK LULUS jika ..."
  }
]`;

  const raw = await callAiEngine(prompt, options.provider);
  const parsed = cleanJsonOutput(raw);

  if (!Array.isArray(parsed)) {
    throw new Error('AI tidak mengembalikan daftar array ayat.');
  }

  // Validasi dan normalisasi nomor
  return parsed.map((item: any, idx: number) => ({
    no: typeof item.no === 'number' ? item.no : startNo + idx,
    namaAyat: item.namaAyat || `Ayat Ujian ${startNo + idx}`,
    ayatArab: item.ayatArab || '',
    fokus: item.fokus || '',
    tindakanPenguji: item.tindakanPenguji || 'Tekan LULUS jika bacaan benar; Tekan TIDAK LULUS jika keliru.'
  }));
}

/**
 * 2. GENERATE SOAL TEORI PILIHAN GANDA (Soal 1 - 5)
 */
export async function generateSoalPGWithAi(
  options: TajwidAiGenerationOptions
): Promise<GeneratedSoalPG[]> {
  const count = options.count || 5;
  const startNo = options.startNumber ?? 1;
  const difficulty = options.difficulty || 'Menengah';

  const prompt = `Anda adalah Dewan Penguji Tahsin & Pakar Tajwid Al-Qur'an.
TUGAS:
Buatkan ${count} butir SOAL TEORI PILIHAN GANDA (Oral/Lisan atau Tertulis) tentang kaidah tajwid.

SPESIFIKASI:
- Topik Materi: "${options.topic}"
- Tingkat Kesulitan: "${difficulty}"
- Referensi Contoh Ayat / Kaidah: "${options.juzRange}"
- ${options.customNotes ? `Catatan Tambahan: "${options.customNotes}"` : ''}

KETENTUAN TIAP SOAL:
1. Nomor urut mulai dari ${startNo}.
2. Opsi jawaban tepat 4 pilihan: A, B, C, D.
3. Kunci jawaban: hanya satu huruf kapital ('A', 'B', 'C', atau 'D').
4. Penjelasan: Landasan hukum tajwid ilmiah yang ringkas dan mudah dipahami.
5. Tindakan Penguji: Panduan lisan bagi penguji ketika membacakan soal ke santri.

FORMAT OUTPUT:
Kirim HANYA JSON array tanpa pembungkus markdown:
[
  {
    "no": ${startNo},
    "pertanyaan": "...",
    "opsi": [
      { "label": "A", "text": "..." },
      { "label": "B", "text": "..." },
      { "label": "C", "text": "..." },
      { "label": "D", "text": "..." }
    ],
    "kunci": "A",
    "penjelasan": "...",
    "tindakanPenguji": "Bacakan pertanyaan dengan jelas. Tekan LULUS jika santri menjawab benar (...)."
  }
]`;

  const raw = await callAiEngine(prompt, options.provider);
  const parsed = cleanJsonOutput(raw);

  if (!Array.isArray(parsed)) {
    throw new Error('AI tidak mengembalikan daftar array soal pilihan ganda.');
  }

  return parsed.map((item: any, idx: number) => ({
    no: typeof item.no === 'number' ? item.no : startNo + idx,
    pertanyaan: item.pertanyaan || '',
    opsi: Array.isArray(item.opsi) ? item.opsi : [
      { label: 'A', text: 'Opsi A' },
      { label: 'B', text: 'Opsi B' },
      { label: 'C', text: 'Opsi C' },
      { label: 'D', text: 'Opsi D' }
    ],
    kunci: (item.kunci || 'A').toUpperCase().trim(),
    penjelasan: item.penjelasan || '',
    tindakanPenguji: item.tindakanPenguji || 'Tekan LULUS jika santri menjawab benar.'
  }));
}

/**
 * 3. GENERATE PAKET LENGKAP UJIAN TAJWID SEKALIGUS (Judul + 5 Soal PG + 5 Praktik Ayat)
 */
export async function generateFullTajwidPackageWithAi(
  options: TajwidAiGenerationOptions
): Promise<GeneratedExamPackage> {
  const difficulty = options.difficulty || 'Menengah';

  const prompt = `Anda adalah Pakar Kurikulum Tahfizh & Penguji Tajwid Al-Qur'an.
TUGAS:
Rancanglah SATU PAKET LENGKAP PANDUAN & SOAL UJIAN TAJWID dengan spesifikasi:
- Materi Ujian: "${options.topic}"
- Sumber / Rentang Ayat: "${options.juzRange}" (utamakan ayat-ayat di luar Juz 30 jika rentang luas, agar menguji pemahaman sejati santri)
- Tingkat Kesulitan: "${difficulty}"
- ${options.customNotes ? `Catatan Penguji: "${options.customNotes}"` : ''}

ISI PAKET YANG WAJIB ADA:
1. "title": Judul resmi panduan ujian (contoh: "Panduan Ujian Lisan Tajwid: Hukum Nun Sukun & Tanwin Lintas Juz")
2. "subtitle": Sub-judul / jenjang (contoh: "SMP Islam Tahfizh Al-Qur'an At-Tauhid (SMPITA At-Tauhid)")
3. "soalPilihanGanda": Tepat 5 butir soal pilihan ganda (no 1 s/d 5) dengan 4 opsi (A, B, C, D), kunci, penjelasan, dan tindakan penguji.
4. "praktikAyat": Tepat 5 butir soal praktik ayat Al-Qur'an (no 8 s/d 12) dengan teks Arab berharakat lengkap, nama surat & nomor ayat dari rentang yang ditentukan, fokus telinga penguji, dan tindakan penguji.

FORMAT OUTPUT WAJIB:
Kirim HANYA JSON objek valid tanpa pembungkus markdown:
{
  "title": "...",
  "subtitle": "...",
  "soalPilihanGanda": [
    {
      "no": 1,
      "pertanyaan": "...",
      "opsi": [
        { "label": "A", "text": "..." },
        { "label": "B", "text": "..." },
        { "label": "C", "text": "..." },
        { "label": "D", "text": "..." }
      ],
      "kunci": "A",
      "penjelasan": "...",
      "tindakanPenguji": "..."
    }
  ],
  "praktikAyat": [
    {
      "no": 8,
      "namaAyat": "QS. ...: ...",
      "ayatArab": "...",
      "fokus": "...",
      "tindakanPenguji": "..."
    }
  ]
}`;

  const raw = await callAiEngine(prompt, options.provider);
  const parsed = cleanJsonOutput(raw);

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI tidak mengembalikan objek paket ujian yang valid.');
  }

  const pGList: GeneratedSoalPG[] = (Array.isArray(parsed.soalPilihanGanda) ? parsed.soalPilihanGanda : []).map((item: any, idx: number) => ({
    no: idx + 1,
    pertanyaan: item.pertanyaan || '',
    opsi: Array.isArray(item.opsi) ? item.opsi : [
      { label: 'A', text: 'Opsi A' },
      { label: 'B', text: 'Opsi B' },
      { label: 'C', text: 'Opsi C' },
      { label: 'D', text: 'Opsi D' }
    ],
    kunci: (item.kunci || 'A').toUpperCase().trim(),
    penjelasan: item.penjelasan || '',
    tindakanPenguji: item.tindakanPenguji || 'Tekan LULUS jika santri menjawab benar.'
  }));

  const ayatList: GeneratedPraktikAyat[] = (Array.isArray(parsed.praktikAyat) ? parsed.praktikAyat : []).map((item: any, idx: number) => ({
    no: idx + 8,
    namaAyat: item.namaAyat || `Ayat ${idx + 8}`,
    ayatArab: item.ayatArab || '',
    fokus: item.fokus || '',
    tindakanPenguji: item.tindakanPenguji || 'Tekan LULUS jika bacaan benar; Tekan TIDAK LULUS jika keliru.'
  }));

  return {
    title: parsed.title || `Panduan Ujian Tajwid: ${options.topic}`,
    subtitle: parsed.subtitle || 'SMP Islam Tahfizh Al-Qur\'an At-Tauhid (SMPITA At-Tauhid)',
    soalPilihanGanda: pGList,
    praktikAyat: ayatList
  };
}
