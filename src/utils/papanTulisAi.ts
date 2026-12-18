/**
 * Helper murni untuk konversi tulisan tangan papan tulis menjadi teks (AI).
 * Tanpa dependensi jaringan/DOM supaya bisa diuji lewat check script.
 */

export const MODEL_TRANSKRIPSI_PAPAN = [
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
];

export const buatPromptTranskripsiPapan = (): string => [
  'Anda adalah ahli membaca tulisan tangan pada papan tulis rapat.',
  'Perhatikan gambar papan tulis berikut, lalu transkripsikan seluruh tulisan tangan di dalamnya menjadi teks biasa.',
  'Aturan:',
  '1. Tulis persis apa yang tertulis, termasuk bahasa Arab, angka, simbol, dan singkatan.',
  '2. Pertahankan urutan baris, baris baru, serta tanda daftar seperti poin atau nomor.',
  '3. Jangan menambahkan penjelasan, judul, komentar, atau tanda kutip pembungkus.',
  '4. Jangan memakai format markdown atau blok kode.',
  '5. Bila ada bagian yang sulit dibaca, tebak sebaik mungkin tanpa memberi catatan.',
  '6. Jika tidak ada tulisan yang terbaca, balas dengan teks kosong.',
].join('\n');

export const buatPayloadTranskripsiPapan = (dataBase64: string, mimeType = 'image/jpeg') => ({
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType, data: dataBase64 } },
        { text: buatPromptTranskripsiPapan() },
      ],
    },
  ],
  generationConfig: { temperature: 0.1 },
});

/** Ambil gabungan bagian teks yang bukan 'thought' dari respons Gemini. */
export const ambilTeksDariResponsGemini = (data: unknown): string => {
  if (!data || typeof data !== 'object') return '';
  const candidates = (data as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';
  const pertama = candidates[0] as { content?: { parts?: unknown } } | null;
  const parts = pertama?.content?.parts;
  if (!Array.isArray(parts)) return '';
  const teks: string[] = [];
  for (const part of parts) {
    if (!part || typeof part !== 'object') continue;
    const item = part as { thought?: unknown; text?: unknown };
    if (item.thought === true) continue;
    if (typeof item.text === 'string' && item.text.trim().length > 0) {
      teks.push(item.text);
    }
  }
  return teks.join('').trim();
};

/** Rapikan hasil transkripsi: seragamkan baris baru dan lepas pagar kode bila terbungkus. */
export const bersihkanTranskripsi = (teks: string): string => {
  let hasil = teks.replace(/\r\n?/g, '\n').trim();
  const pagar = hasil.match(/^```[a-zA-Z0-9-]*\n([\s\S]*?)\n```$/);
  if (pagar) hasil = pagar[1].trim();
  return hasil;
};

export const pesanGalatAiPapan = (status: number): string => {
  if (status === 401) return 'Sesi login berakhir. Silakan login ulang untuk memakai fitur AI.';
  if (status === 403) return 'Akun Anda tidak memiliki akses ke fitur AI.';
  if (status === 413) return 'Gambar tulisan terlalu besar untuk dikirim.';
  if (status === 429) return 'Batas pemakaian AI tercapai. Coba lagi beberapa saat.';
  if (status === 503) return 'Fitur AI belum dikonfigurasi di server. Hubungi administrator.';
  if (status >= 500) return 'Layanan AI sedang bermasalah. Coba lagi sebentar.';
  return `Permintaan AI gagal (kode ${status}).`;
};
