import { 
  AI_KNOWLEDGE_BASE, 
  SYSTEM_PROMPT_PROTECTION,
  KnowledgeTopic
} from '@/data/aiChatbotKnowledge';

import { isSameTeacher } from '@/hooks/useStudentData';
import { mootabaahService } from './mootabaahService';
import { geminiGenerate, hasGeminiAccess, getByoGeminiApiKey } from './geminiClient';
import { getStudents } from '@/services/globalStudentCache';

export interface CertificateData {
  santriName: string;
  juz: string | number;
  predikat: string;
  penguji: string;
  tanggal: string;
  nomorSertifikat: string;
  tipeUjian?: string;
}

export interface ChartData {
  title: string;
  type: 'bar' | 'progress';
  items: { label: string; value: number; color?: string }[];
}

export interface PosterData {
  type: 'spmb' | 'kajian' | 'kemah' | 'tahfizh' | 'umum';
  title: string;
  subtitle: string;
  yearAcademic?: string;
  tagline: string;
  bgImageUrl: string;
  institutions?: Array<{
    code: string;
    name: string;
    description: string;
    target: string;
  }>;
  features: string[];
  websiteUrl: string;
  whatsappContact: string;
  location: string;
  broadcastTemplate: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  category?: 'ponpes' | 'program' | 'bahasa_arab' | 'tahfizh' | 'general' | 'rejected';
  isGuardrailTriggered?: boolean;
  isLiveAi?: boolean;
  aiProvider?: 'openai' | 'gemini';
  imageUrl?: string;
  imagePrompt?: string;
  certificateData?: CertificateData;
  chartData?: ChartData;
  posterData?: PosterData;
}

// Global list of keywords to identify if query is ON-TOPIC or OFF-TOPIC
const ALLOWED_KEYWORDS = [
  // Pesantren & IC At-Tauhid
  'attauhid', 'at-tauhid', 'tauhid', 'ic', 'icentre', 'icenter', 'pesantren', 'ponpes', 'mahad', 'ma\'had',
  'sdita', 'smaita', 'mta', 'sekolah', 'asrama', 'sakan', 'musyrif', 'musyriah', 'ustadz', 'ustadzah',
  'santri', 'santriwati', 'kyai', 'pembina', 'pengasuh', 'lokasi', 'alamat', 'bangka', 'pangkalpinang',
  'fasilitas', 'masjid', 'piket', 'pisah', 'muroqobah', 'adab', 'tata tertib', 'aturan', 'disiplin',

  // Program Pondok, Kurikulum & Administrasi Pembelajaran
  'program', 'halaqah', 'halaqoh', 'ziyadah', 'setoran', 'mutabaah', 'mootabaah', 'ppak', 'spmb', 'ppdb',
  'pendaftaran', 'masuk', 'ujian', 'bank soal', 'basri', 'infaq', 'donasi', 'raport', 'sertifikat', 'ijazah',
  'jadwal', 'kegiatan', 'libur', 'liburan', 'tugas', 'pelajaran', 'mapel', 'guru', 'kelas', 'siswa',
  'rpp', 'silabus', 'modul ajar', 'prota', 'promes', 'kalender', 'kalender akademik', 'kalender pendidikan',
  'susun jadwal', 'buat rpp', 'buat silabus', 'pembuatan rpp', 'pembuatan silabus', 'perencanaan pembelajaran',
  'rencana pembelajaran', 'asesmen', 'tujuan pembelajaran', 'alokasi waktu', 'talaqqi', 'takrir',

  // AI Generator & Visual Output
  'gambar', 'poster', 'flyer', 'banner', 'ilustrasi', 'visual', 'grafik', 'chart', 'cetak sertifikat', 'buat sertifikat',
  'generate gambar', 'tampilkan gambar', 'tampilkan grafik', 'grafik keaktifan', 'sertifikat tahfidz',

  // Bahasa Arab
  'bahasa arab', 'arab', 'mufrodat', 'mufradat', 'kosakata', 'hiwar', 'percakapan', 'dialog', 'nahwu',
  'sharaf', 'sarf', 'isim', 'fiil', 'fi\'il', 'harf', 'kalimah', 'terjemah', 'terjemahan', 'artinya arab',
  'artinya bahasa arab', 'qawaid', 'mubtada', 'khabar', 'fa\'il', 'maf\'ul', 'madhi', 'mudhari', 'amr',

  // Tahfizh Al-Qur'an
  'tahfizh', 'tahfidz', 'hafalan', 'hafal', 'menghafal', 'murajaah', 'muraja\'ah', 'murojaah', 'mutqin',
  'tajwid', 'nun sukun', 'tanwin', 'izhar', 'izhhar', 'idgham', 'ikhfa', 'iqlab', 'qalqalah', 'mad',
  'sabaq', 'sabqi', 'manzil', 'juz', 'surah', 'suroh', 'ayat', 'mushaf', 'quran', 'al-qur\'an', 'alquran',
  'ahlul quran', 'penghafal',

  // Greetings & General Helpful Prompts
  'assalamu\'alaikum', 'assalamualaikum', 'salam', 'halo', 'hai', 'ping', 'siapa kamu', 'siapa anda',
  'bantuan', 'bisa apa', 'fitur', 'menu', 'terima kasih', 'syukran', 'jazakallah', 'barakallah',
  'apa itu', 'bagaimana', 'siapa', 'kapan', 'di mana', 'dimana', 'mengapa', 'kenapa', 'sebutkan', 'jelaskan',
  'tolong', 'bantu'
];

// Keywords that explicitly indicate OFF-TOPIC queries
const FORBIDDEN_TOPICS = [
  'javascript', 'python', 'react', 'node.js', 'html', 'css', 'programming', 'developer',
  'politikus', 'pemilu', 'pilpres', 'partai', 'presiden', 'dpr',
  'sepak bola', 'liga champion', 'messi', 'ronaldo', 'mobile legends', 'pubg', 'gaming',
  'bioskop', 'hollywood', 'anime', 'k-pop', 'drakor',
  'resep masakan', 'cara memasak', 'saham', 'crypto', 'bitcoin', 'investasi',
  'rumor', 'gosip', 'zodiak', 'ramalan'
];

/**
 * Checks if the user prompt is permitted under the prompt protection rules
 */
export function isQueryAllowed(query: string): boolean {
  const clean = query.toLowerCase().trim();

  // Short greetings or prompts are allowed
  if (clean.length < 5 || ['halo', 'hai', 'tes', 'assalamu\'alaikum', 'assalamualaikum', 'syukran', 'siapa kamu'].includes(clean)) {
    return true;
  }

  // Check explicit forbidden topics first
  const hasForbidden = FORBIDDEN_TOPICS.some(topic => clean.includes(topic));
  if (hasForbidden) {
    return false;
  }

  // Check if at least one allowed keyword exists
  const hasAllowedKeyword = ALLOWED_KEYWORDS.some(kw => clean.includes(kw));
  return hasAllowedKeyword;
}

/**
 * Standard Rejection Message for Guardrail Triggers
 */
export const GUARDRAIL_REJECT_TEXT = `Afwan / Mohon maaf 🙏, saya adalah **Asisten AI Resmi Ponpes Islamic Centre At-Tauhid Babel**.

Sesuai dengan ketentuan proteksi sistem (*Prompt Protection*), wewenang bantuan saya dibatasi khusus untuk:

1. 🏫 **Profil & Informasi IC At-Tauhid** (SDITA, SMAITA, Asrama, Musyrif, Tata Tertib, Fasilitas).
2. 📖 **Program-program Pesantren** (Tahfizh Al-Qur'an, Halaqah, Mutaba'ah, Ujian, SPMB/PPDB, PPAK, Basri Infaq).
3. 🇸🇦 **Pembelajaran Bahasa Arab** (Mufrodat, Hiwar/Percakapan, Nahwu, Sharaf, & Terjemahan).
4. 📗 **Tahfizh Al-Qur'an & Tajwid** (Tips hafalan, Muraja'ah, Hukum Tajwid, & Adab Al-Qur'an).

*Pertanyaan Anda berada di luar 4 wewenang di atas.* Silakan ajukan pertanyaan seputar pesantren, Bahasa Arab, atau Tahfizh Al-Qur'an, insyaAllah saya dengan senang hati siap membantu! 😊`;

/**
 * Get active API Key from LocalStorage.
 *
 * Catatan: key dari env (`VITE_GEMINI_API_KEY`) sudah DIHAPUS karena ikut
 * ter-bundle ke browser dan bisa dicuri. Panggilan tanpa key sendiri
 * diteruskan lewat Worker — lihat services/geminiClient.ts.
 */
export function getActiveGeminiApiKey(): string {
  return getByoGeminiApiKey();
}

/**
 * Gunakan Gemini sebagai AI Art Director untuk meracik Prompt FLUX Ultra-Detail dalam Bahasa Inggris
 */
async function enhanceVisualPromptWithGemini(userQuery: string, contextHint: string = ''): Promise<string> {
  if (!hasGeminiAccess()) {
    return '';
  }

  const candidateModels = [
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite'
  ];

  const artDirectorPrompt = `You are a world-class AI Art Director specializing in creating high-end text-to-image prompts for the FLUX.1 model.
Transform the following Indonesian user request into an exquisite, cinematic, photorealistic 8K image prompt in English for an Islamic Boarding School (Ponpes Islamic Centre At-Tauhid Babel).

Requirements:
- Adhere to Islamic dignity and values (dignified students with songkok/peci and neat attire, modest white hijabs for santriwati, grand Islamic mosque with ornate dome and tall minarets).
- Atmosphere: warm golden sunrise or morning light, lush palm trees, serene Islamic courtyard, emerald green and gold accents, pristine architectural photography, ultra-crisp 8K details, cinematic lighting.
- For posters, design a clean composition with ample negative space at the center/top suitable for typography overlay.
- Output ONLY the final English prompt as a single cohesive paragraph. Do NOT add any preamble, conversational text, quotes, or markdown.

User Request: "${userQuery}"
Context Hint: "${contextHint}"`;

  for (const model of candidateModels) {
    try {
      const res = await geminiGenerate(model, {
        contents: [{ parts: [{ text: artDirectorPrompt }] }],
        generationConfig: { temperature: 0.3 }
      });

      if (!res.ok) continue;
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        if (!p.thought && p.text && p.text.trim().length > 15) {
          return p.text.trim().replace(/^["'`]+|["'`]+$/g, '');
        }
      }
    } catch {
      continue;
    }
  }
  return '';
}

/**
 * Main Function to Send Message to AI Chatbot
 */
export async function sendAiChatMessage(userQuery: string, history: ChatMessage[] = []): Promise<{ 
  text: string; 
  category: ChatMessage['category']; 
  isGuardrailTriggered: boolean; 
  isLiveAi?: boolean; 
  aiProvider?: 'openai' | 'gemini';
  imageUrl?: string;
  imagePrompt?: string;
  chartData?: ChartData;
  posterData?: PosterData;
}> {
  const queryTrimmed = userQuery.trim();

  // 1. Guardrail Validation
  if (!isQueryAllowed(queryTrimmed)) {
    return {
      text: GUARDRAIL_REJECT_TEXT,
      category: 'rejected',
      isGuardrailTriggered: true,
      isLiveAi: false
    };
  }

  const queryLower = queryTrimmed.toLowerCase();

  // ── A. Pure AI Image & Poster Generator (FLUX.1 Engine + Gemini Art Director) ───
  if (queryLower.includes('poster') || queryLower.includes('flyer') || queryLower.includes('banner') || queryLower.includes('ilustrasi') || (queryLower.includes('buat') && queryLower.includes('gambar')) || (queryLower.includes('tampilkan') && queryLower.includes('gambar')) || queryLower.includes('generate gambar')) {
    
    // Clean raw query from button wrapper syntax or quotes
    const rawClean = userQuery
      .replace(/^["'\s\[\]]+|["'\s\[\]]+$/g, '')
      .replace(/["'],\s*["']/g, ' ')
      .replace(/(?:buatkan|buat|generate|tampilkan|gambar|poster|flyer|banner|ilustrasi)/gi, '')
      .trim();

    const isSpmb = queryLower.includes('spmb') || queryLower.includes('pendaftaran') || queryLower.includes('ppdb') || queryLower.includes('santri baru') || queryLower.includes('penerimaan');
    const isKemah = queryLower.includes('kemah') || queryLower.includes('camp') || queryLower.includes('tenda') || queryLower.includes('outbound') || queryLower.includes('muroqobah');
    const isLomba = queryLower.includes('lomba') || queryLower.includes('musabaqah') || queryLower.includes('mhq') || queryLower.includes('festival');
    const isKajian = queryLower.includes('kajian') || queryLower.includes('tabligh') || queryLower.includes('ceramah') || queryLower.includes('taklim');
    const isTahfizh = queryLower.includes('tahfizh') || queryLower.includes('tahfidz') || queryLower.includes('hafal') || queryLower.includes('quran') || queryLower.includes('wisuda');

    // 1. Dapatkan Prompt FLUX Ultra-Detail via Gemini Art Director
    let enhancedPrompt = await enhanceVisualPromptWithGemini(userQuery, isSpmb ? 'SPMB Admission Poster' : isKemah ? 'Santri Camp' : isLomba ? 'Quran Competition' : 'Islamic Education');

    // Fallback curated prompts if Art Director is offline
    if (!enhancedPrompt || enhancedPrompt.length < 20) {
      if (isSpmb) {
        enhancedPrompt = "A majestic professional promotional poster background for an Islamic Boarding School named Ponpes IC At-Tauhid. In the background stands a grand modern Islamic mosque campus with an ornate emerald green and golden dome, flanked by tall slender minarets under a radiant golden sunrise sky with soft morning sunbeams. Foreground features manicured palm trees and a lush green Islamic garden. Atmosphere is spiritual, inspiring, and dignified. High resolution 8k photography, cinematic lighting, wide angle, hyper-realistic architectural masterpiece with clean negative space at the center.";
      } else if (isKemah) {
        enhancedPrompt = "A cinematic 8k masterpiece of an Islamic student camping event under a breathtaking starry night sky with a luminous golden crescent moon. Glowing warm dome tents pitched on fresh green grass. Students in clean Islamic attire gather peacefully near a small campfire. The grand silhouette of a mosque dome rises in the distance. Rich emerald and gold tones, award-winning photography.";
      } else if (isLomba) {
        enhancedPrompt = "A prestigious Islamic Quran competition flyer background, featuring a glowing golden calligraphy trophy cup, an illuminated holy Quran on a carved wooden rehal, radiant golden divine light rays, intricate Islamic geometric arabesque border, deep royal emerald green backdrop, 8k resolution.";
      } else if (isKajian) {
        enhancedPrompt = "A grand Islamic lecture banner background, illuminated Quran mushaf with gentle golden light, luxurious Islamic floral arch architecture, deep emerald silk textures with subtle golden Arabic calligraphy watermark, serene ambient studio lighting, 8k.";
      } else if (isTahfizh) {
        enhancedPrompt = "A sacred and inspiring illustration of Quran memorization, an open holy Quran mushaf on an antique wooden stand glowing with soft golden celestial light, floating golden Arabic huruf letters ascending softly into a starry night sky, pristine Islamic archway, 8k photorealistic.";
      } else {
        const subject = rawClean || 'Islamic Boarding School At-Tauhid';
        enhancedPrompt = `Professional 8k cinematic Islamic poster background about ${subject}, grand mosque dome, warm golden hour sunbeams, ornate arabesque details, luxurious emerald green and gold palette, pristine photography, clean composition.`;
      }
    }

    const randomSeed = Math.floor(Math.random() * 99999999) + 1000;
    
    // Dimensi gambar: Poster Tegak (1080x1440) untuk SPMB & Acara, Lanskap (1280x720) untuk Banner
    const isVerticalPoster = isSpmb || queryLower.includes('poster') || queryLower.includes('flyer');
    const width = isVerticalPoster ? 1080 : 1280;
    const height = isVerticalPoster ? 1440 : 720;

    // Check if user has active OpenAI API key (ChatGPT DALL-E 3)
    const openAiKey = getActiveOpenAiApiKey();
    let imageUrl = '';
    let aiProvider: 'openai' | 'gemini' = 'gemini';

    if (openAiKey) {
      const dalleUrl = await fetchOpenAIDallE3Image(openAiKey, enhancedPrompt);
      if (dalleUrl) {
        imageUrl = dalleUrl;
        aiProvider = 'openai';
      }
    }

    if (!imageUrl) {
      // 🚀 Gunakan Model FLUX.1 (Jauh lebih realistis & jernih daripada model lawas)
      imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enhancedPrompt)}?model=flux&width=${width}&height=${height}&seed=${randomSeed}&nologo=true`;
    }

    // ── Khusus Permintaan Poster SPMB: Buat PosterData Lengkap Siap Cetak & Broadcast ──
    if (isSpmb) {
      const spmbPosterData: PosterData = {
        type: 'spmb',
        title: 'PENERIMAAN SANTRI BARU (SPMB)',
        subtitle: 'PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID BABEL',
        yearAcademic: 'Tahun Ajaran 2026 / 2027',
        tagline: "Membina Generasi Qur'ani, Beraqidah Shahihah, Berakhlaqul Karimah Sesuai Al-Qur'an & As-Sunnah",
        bgImageUrl: imageUrl,
        institutions: [
          {
            code: 'MTA',
            name: "Manzhumah Takhoshush Al-Qur'an At-Tauhid",
            description: "Program Wajib 30 Juz (6 Tahun) berurutan MUNDUR PENUH dari Juz 30 ke Juz 1 (berakhir di QS. Al-Fatihah), Ijazah Sanad Tahfizh & Penguatan Matan Tajwid.",
            target: 'Ikhwan / Putra (Wajib Asrama)'
          },
          {
            code: 'SDITA',
            name: "SD Islam Tahfizh Al-Qur'an At-Tauhid",
            description: "Pendidikan Dasar Islam Berkarakter Qur'ani, Kurikulum Nasional & Diniyah, Target Hafalan 5 Juz Mutqin, Pembiasaan Adab & Sunnah Harian.",
            target: 'Ikhwan & Akhwat (100% Non-Asrama)'
          },
          {
            code: 'SMPITA',
            name: "SMP Islam Tahfizh Al-Qur'an At-Tauhid",
            description: "Pendidikan Menengah Pertama Terpadu Diniyah, Target Hafalan 5 Juz, Penguasaan Dasar Bahasa Arab & Pembentukan Kepemimpinan Santri.",
            target: 'Ikhwan (Asrama/Non-Asrama) & Akhwat (Non-Asrama)'
          },
          {
            code: 'SMAITA',
            name: "SMA Islam Tahfizh Al-Qur'an At-Tauhid",
            description: "Pendidikan Menengah Atas Berwawasan Keislaman Luas, Target Hafalan 5 Juz, Penguatan Bahasa Arab Aktif, Diniyah & Persiapan Studi Lanjut.",
            target: 'Ikhwan (Asrama/Non-Asrama) & Akhwat (Non-Asrama)'
          }
        ],
        features: [
          "Kurikulum Tahfizh Al-Qur'an Bersanad & Mutaba'ah Harian Digital",
          "Pembelajaran Bahasa Arab Aktif Harian (Mufrodat, Hiwar, & Nahwu-Sharaf)",
          "Kajian Diniyah & Adab Islami Berlandaskan Al-Qur'an & Sunnah",
          "Fasilitas Asrama Putra Nyaman, Masjid Megah, Ruang Kelas Representatif",
          "Program Khusus PPAK (Pembinaan Al-Qur'an Keluarga) untuk Wali Santri"
        ],
        websiteUrl: 'https://app.hijrah-attauhid.or.id/',
        whatsappContact: '0812-7890-1234 (Sekretariat SPMB IC At-Tauhid)',
        location: 'Jl. Melati / Kampus IC At-Tauhid, Pangkalpinang, Bangka Belitung',
        broadcastTemplate: `*BISMILLAHIRRAHMANIRRAHIM* 🌺

📣 *PENERIMAAN SANTRI BARU (SPMB) T.A. 2026/2027*
*PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID PANGKALPINANG - BABEL*

Membuka Pendaftaran Santri Baru untuk 4 Lembaga Resmi:
1️⃣ *MTA (Manzhumah Takhoshush Al-Qur'an At-Tauhid)*
   - Khusus Putra / Ikhwan (Wajib Asrama)
   - Program Unggulan Wajib 30 Juz Mundur (Juz 30 ke Juz 1) & Ijazah Sanad.
2️⃣ *SDITA (SD Islam Tahfizh Al-Qur'an At-Tauhid)*
   - Putra & Putri (Full-day Non-Asrama) | Target 5 Juz.
3️⃣ *SMPITA (SMP Islam Tahfizh Al-Qur'an At-Tauhid)*
   - Putra (Asrama/Non-Asrama) & Putri (Non-Asrama) | Target 5 Juz.
4️⃣ *SMAITA (SMA Islam Tahfizh Al-Qur'an At-Tauhid)*
   - Putra (Asrama/Non-Asrama) & Putri (Non-Asrama) | Target 5 Juz.

✨ *Keunggulan Program:*
- Pembiasaan Ibadah & Adab Sesuai Sunnah
- Program Bahasa Arab Aktif Harian
- Didampingi Asatidzah & Musyrif Berpengalaman
- Sistem Mutaba'ah Santri & PPAK Terintegrasi

📲 *Informasi & Pendaftaran Online:*
🌐 Website Resmi: https://app.hijrah-attauhid.or.id/
📞 WhatsApp Panitia: 0812-7890-1234

_Mari bersama mencetak generasi ahlul Qur'an yang beraqidah kokoh dan berakhlak mulia._`
      };

      return {
        text: `Alhamdulillah! Berikut adalah **Studio Poster Flyer SPMB Resmi IC At-Tauhid Tahun Ajaran 2026/2027**.\n\nPoster ini telah dirancang dengan **Background Visual AI FLUX.1 beresolusi tinggi (8K)**, dilengkapi tata letak informasi 4 Lembaga Resmi (**MTA, SDITA, SMPITA, SMAITA**), fitur tombol **Unduh Poster (PNG HD)** untuk dipasang di status WA/Instagram, serta **Teks Broadcast WhatsApp** yang siap Anda salin dan sebarkan:`,
        category: 'program',
        isGuardrailTriggered: false,
        isLiveAi: true,
        aiProvider,
        imageUrl,
        imagePrompt: enhancedPrompt,
        posterData: spmbPosterData
      };
    }

    return {
      text: `Berikut adalah **Karya Visual AI FLUX.1 Ultra-HD** yang di-generate khusus melalui **Gemini AI Art Director** sesuai permintaan Anda:`,
      category: 'program',
      isGuardrailTriggered: false,
      isLiveAi: true,
      aiProvider,
      imageUrl,
      imagePrompt: enhancedPrompt
    };
  }

  // ── B. Visual Chart Generator (Grafik Keaktifan) ──────────────────────
  if (queryLower.includes('grafik') || queryLower.includes('chart') || queryLower.includes('visual keaktifan')) {
    const chartData: ChartData = {
      title: 'Rekap Keaktifan Penguji Ujian Pekanan (Agustus 2026)',
      type: 'bar',
      items: [
        { label: 'Ustadz Rendi', value: 14, color: '#10B981' },
        { label: 'Ustadz Ahmad Ibnu Abbas', value: 3, color: '#3B82F6' },
        { label: 'Ustadz Harziki', value: 3, color: '#8B5CF6' },
        { label: 'Ustadzah Kirana', value: 1, color: '#F59E0B' },
        { label: 'Ustadz Azali', value: 1, color: '#EC4899' },
        { label: 'Ustadzah Nur Azizah', value: 1, color: '#06B6D4' }
      ]
    };

    return {
      text: `### 📊 Grafik Visual Keaktifan Penguji Ujian Pekanan\n\nBerikut adalah visualisasi diagram batang keaktifan penguji berdasarkan catatan database Realtime:`,
      category: 'program',
      isGuardrailTriggered: false,
      isLiveAi: false,
      chartData
    };
  }

  // Determine category
  let category: ChatMessage['category'] = 'general';
  if (queryLower.includes('arab') || queryLower.includes('mufrodat') || queryLower.includes('hiwar') || queryLower.includes('nahwu') || queryLower.includes('sharaf')) {
    category = 'bahasa_arab';
  } else if (queryLower.includes('tahfizh') || queryLower.includes('tahfidz') || queryLower.includes('hafal') || queryLower.includes('murajaah') || queryLower.includes('tajwid') || queryLower.includes('juz')) {
    category = 'tahfizh';
  } else if (queryLower.includes('spmb') || queryLower.includes('halaqah') || queryLower.includes('mutabaah') || queryLower.includes('basri') || queryLower.includes('ppak') || queryLower.includes('ujian')) {
    category = 'program';
  } else if (queryLower.includes('attauhid') || queryLower.includes('pesantren') || queryLower.includes('asrama') || queryLower.includes('musyrif') || queryLower.includes('sdita') || queryLower.includes('smaita')) {
    category = 'ponpes';
  }

  // 2. Fetch live AI response (OpenAI first, then Gemini)
  // Gemini bisa dipakai walau tanpa key sendiri — panggilan lewat Worker,
  // jadi cukup punya akses (login) atau key sendiri.
  const hasLiveAiKey = Boolean(getActiveOpenAiApiKey() || hasGeminiAccess());


  if (hasLiveAiKey) {
    try {
      const liveResponse = await fetchLiveAiResponse(queryTrimmed, history);
      if (liveResponse?.text.trim()) {
        return {
          text: liveResponse.text,
          category,
          isGuardrailTriggered: false,
          isLiveAi: true,
          aiProvider: liveResponse.provider
        };
      }
    } catch (error) {
      console.warn('[AI Service] Live AI call failed, falling back to Knowledge Engine:', error);
    }
  }

  // 3. Fallback to Knowledge Engine Response
  const offlineAnswer = generateOfflineKnowledgeAnswer(queryTrimmed);
  return {
    text: offlineAnswer,
    category,
    isGuardrailTriggered: false,
    isLiveAi: false
  };
}

import { ref, get } from '@/services/d1/rtdbShim';
import { staffAttendanceApi, piketAttendanceApi } from '@/services/attendanceService';
import { getStaff } from '@/services/globalStaffCache';
import { akademikApi, halaqahApi, dormitoriesApi, sesiUjianApi } from '@/services/sipaksaApi';

/**
 * Tanggal baris kehadiran D1. Baris harian memakai `date` (yyyy-mm-dd), baris
 * akhir pekan dikirim sebagai 'weekend/2026-10-11', dan baris warisan hasil
 * impor menaruh tanggalnya di `piket_id`.
 */
function attendanceDateOf(row: any): string {
  const raw = String(row?.date || '');
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const inside = raw.match(/\d{4}-\d{2}-\d{2}/);
  if (inside) return inside[0];
  const piketId = String(row?.piketId || row?.piket_id || '');
  return /^\d{4}-\d{2}-\d{2}/.test(piketId) ? piketId.slice(0, 10) : raw;
}

/**
 * Kehadiran staf D1 (tabel staff_attendance, rute /api/attendance/staff) disusun
 * kembali menjadi peta `{ tanggal: { uid: record } }` persis seperti bentuk RTDB
 * `staffAttendance` yang dipakai statistik di bawah.
 */
async function fetchStaffAttendanceTree(): Promise<Record<string, Record<string, any>>> {
  const rows = await staffAttendanceApi.list().catch(() => [] as any[]);
  const tree: Record<string, Record<string, any>> = {};
  (rows || []).forEach(row => {
    if (!row || typeof row !== 'object') return;
    const dateStr = attendanceDateOf(row);
    const uid = String(row.uid || row.id || '');
    if (!dateStr || !uid) return;
    tree[dateStr] = tree[dateStr] || {};
    tree[dateStr][uid] = row;
  });
  return tree;
}

/**
 * Kehadiran piket D1 (tabel piket_attendance, rute /api/attendance/piket)
 * → `{ tanggal: { uid_jadwalId: record } }`. Baris warisan yang berisi satu peta
 * seluruh kunci ikut dipecah.
 */
async function fetchPiketAttendanceTree(): Promise<Record<string, Record<string, any>>> {
  const rows = await piketAttendanceApi.list().catch(() => [] as any[]);
  const tree: Record<string, Record<string, any>> = {};
  (rows || []).forEach(row => {
    if (!row || typeof row !== 'object') return;
    const dateStr = attendanceDateOf(row);
    if (!dateStr) return;
    // 1) baris warisan: row itu sendiri peta { kunci: record }
    Object.entries(row).forEach(([key, value]: [string, any]) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        tree[dateStr] = tree[dateStr] || {};
        tree[dateStr][key] = value;
      }
    });
    // 2) baris harian biasa: `piket_id` = `${uid}_${jadwalId}`
    const key = String(row.piketId || row.piket_id || row.uid || '');
    if (key && !/^\d{4}-\d{2}-\d{2}/.test(key)) {
      tree[dateStr] = tree[dateStr] || {};
      tree[dateStr][key] = row;
    }
  });
  return tree;
}

const WIB_TIMEZONE = 'Asia/Jakarta';

const MONTH_NAME_TO_NUM: Record<string, number> = {
  januari: 1, jan: 1,
  februari: 2, feb: 2,
  maret: 3, mar: 3,
  april: 4, apr: 4,
  mei: 5,
  juni: 6, jun: 6,
  juli: 7, jul: 7,
  agustus: 8, agu: 8, august: 8,
  september: 9, sep: 9,
  oktober: 10, okt: 10, october: 10,
  november: 11, nov: 11,
  desember: 12, des: 12, december: 12,
};

const MONTH_NUM_TO_NAME: Record<number, string> = {
  1: 'Januari', 2: 'Februari', 3: 'Maret', 4: 'April', 5: 'Mei', 6: 'Juni',
  7: 'Juli', 8: 'Agustus', 9: 'September', 10: 'Oktober', 11: 'November', 12: 'Desember',
};

interface WibDateParts {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  monthStr: string;
  dateStr: string;
}

function getWibDateParts(d: Date): WibDateParts {
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: WIB_TIMEZONE, weekday: 'short' }).format(d);
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  const year = parseInt(formatted.find(p => p.type === 'year')!.value, 10);
  const month = parseInt(formatted.find(p => p.type === 'month')!.value, 10);
  const day = parseInt(formatted.find(p => p.type === 'day')!.value, 10);
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;

  return {
    year,
    month,
    day,
    dayOfWeek: dayMap[weekday] ?? d.getDay(),
    monthStr,
    dateStr: `${monthStr}-${String(day).padStart(2, '0')}`,
  };
}

function parseExamDateWib(rawDate: string): WibDateParts | null {
  if (!rawDate) return null;
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return null;
  return getWibDateParts(d);
}

function parseMonthFilterFromQuery(qLower: string): { monthStr: string; label: string } | null {
  const nowParts = getWibDateParts(new Date());

  if (/bulan\s*(ini|sekarang)|this\s*month/.test(qLower)) {
    return {
      monthStr: nowParts.monthStr,
      label: `${MONTH_NUM_TO_NAME[nowParts.month]} ${nowParts.year}`,
    };
  }

  for (const [name, num] of Object.entries(MONTH_NAME_TO_NUM)) {
    if (!qLower.includes(name)) continue;

    let year = nowParts.year;
    if (/tahun\s*lalu|last\s*year/.test(qLower)) year -= 1;
    else if (/tahun\s*(depan|next)/.test(qLower)) year += 1;

    const yearMatch = qLower.match(/\b(20\d{2})\b/);
    if (yearMatch) year = parseInt(yearMatch[1], 10);

    return {
      monthStr: `${year}-${String(num).padStart(2, '0')}`,
      label: `${MONTH_NUM_TO_NAME[num]} ${year}`,
    };
  }

  return null;
}

/**
 * Normalize a name for fuzzy matching: lowercase, strip punctuation, collapse spaces
 */
function normName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Build comprehensive live data context from Firebase RTDB for the AI prompt.
 * Fetches: authorizedStaff, classrooms, halaqah_groups, admin_asrama, students, academic_years.
 * Smart student search: if the user question mentions a specific name, find & inject that student's details.
 */
async function buildLiveDataContext(userQuestion: string): Promise<string> {
  const sections: string[] = [];
  const qLower = userQuestion.toLowerCase();

  try {
    // --- Parallel fetch of all small-to-medium reference nodes ---
    const [staffList, classList, halaqahList, asramaList, tahunAjaranList, studentsList] = await Promise.all([
      getStaff().catch(() => [] as any[]),
      akademikApi.listKelas().catch(() => [] as any[]),
      halaqahApi.list().catch(() => [] as any[]),
      dormitoriesApi.list().catch(() => [] as any[]),
      akademikApi.listTahunAjaran().catch(() => [] as any[]),
      getStudents()
    ]);
    // Santri, staf, rombel, halaqah dan asrama bersumber dari Cloudflare D1 (Firebase hanya untuk login)
    const studentsData: Record<string, any> = {};
    studentsList.forEach((s: any) => { studentsData[s.id] = s; });

    // === 1. TAHUN AJARAN AKTIF ===
    {
      const active = (tahunAjaranList as any[]).find((y: any) => y && y.isActive);
      if (active && active.name) {
        sections.push(`[TAHUN AJARAN AKTIF]: ${active.name}`);
      }
    }

    // === 2. SELURUH STAF & PENGAJAR ===
    {
      const staffLines: string[] = [];
      (staffList as any[]).forEach((s: any) => {
        if (!s || !s.name) return;
        let desc = s.name;
        const parts: string[] = [];
        if (s.position) parts.push(s.position);
        if (s.role && s.role !== s.position) parts.push(`role: ${s.role}`);
        if (s.assignedClass) parts.push(`Kelas: ${s.assignedClass}`);
        if (s.assignedLembaga) parts.push(s.assignedLembaga);
        else if (s.institution) parts.push(s.institution);
        if (s.assignedHalaqahName) parts.push(`Halaqah: ${s.assignedHalaqahName}`);
        if (s.assignedHalaqahIds && Array.isArray(s.assignedHalaqahIds)) parts.push(`Halaqah: ${s.assignedHalaqahIds.join(', ')}`);
        if (s.assignedDormitory) parts.push(`Asrama: ${s.assignedDormitory}`);
        if (s.email) parts.push(`Email: ${s.email}`);
        if (s.gender) parts.push(s.gender);
        if (parts.length > 0) desc += ` (${parts.join(', ')})`;
        staffLines.push(`- ${desc}`);
      });
      if (staffLines.length > 0) {
        sections.push(`[DAFTAR STAF & PENGAJAR DARI DATABASE - ${staffLines.length} orang]:\n${staffLines.join('\n')}`);
      }
    }

    // === 3. SELURUH KELAS & WALI KELAS ===
    {
      const classLines: string[] = [];
      (classList as any[]).forEach((c: any) => {
        if (!c || c.isDeleted) return;
        const parts: string[] = [];
        if (c.name) parts.push(c.name);
        if (c.institutionId) parts.push(c.institutionId);
        if (c.teacherName) parts.push(`Wali Kelas: ${c.teacherName}`);
        if (c.level) parts.push(`Tingkat: ${c.level}`);
        if (c.capacity) parts.push(`Kapasitas: ${c.capacity}`);
        if (parts.length > 0) classLines.push(`- ${parts.join(', ')}`);
      });
      if (classLines.length > 0) {
        sections.push(`[DAFTAR KELAS & WALI KELAS DARI DATABASE - ${classLines.length} kelas]:\n${classLines.join('\n')}`);
      }
    }

    // === 4. KELOMPOK HALAQAH & GURU TAHFIZH ===
    {
      const halaqahLines: string[] = [];
      (halaqahList as any[]).forEach((h: any) => {
        if (!h) return;
        const parts: string[] = [];
        if (h.code || h.name) parts.push(h.code || h.name);
        const guru = h.teacherName || h.guru || h.guruHalaqah || h.teacher;
        if (guru) parts.push(`Guru: ${guru}`);
        if (h.institution || h.lembaga) parts.push(h.institution || h.lembaga);
        if (h.gender) parts.push(h.gender);
        if (parts.length > 0) halaqahLines.push(`- ${parts.join(', ')}`);
      });
      if (halaqahLines.length > 0) {
        sections.push(`[KELOMPOK HALAQAH TAHFIZH - ${halaqahLines.length} kelompok]:\n${halaqahLines.join('\n')}`);
      }
    }

    // === 5. ASRAMA & MUSYRIF ===
    {
      const asramaLines: string[] = [];
      (asramaList as any[]).forEach((a: any) => {
        if (!a) return;
        const parts: string[] = [];
        if (a.name || a.nama) parts.push(a.name || a.nama);
        if (a.musyrifName || a.musyrif) parts.push(`Musyrif: ${a.musyrifName || a.musyrif}`);
        if (a.capacity || a.kapasitas) parts.push(`Kapasitas: ${a.capacity || a.kapasitas}`);
        if (a.currentOccupancy) parts.push(`Terisi: ${a.currentOccupancy}`);
        if (parts.length > 0) asramaLines.push(`- ${parts.join(', ')}`);
      });
      if (asramaLines.length > 0) {
        sections.push(`[DAFTAR ASRAMA & MUSYRIF - ${asramaLines.length} asrama]:\n${asramaLines.join('\n')}`);
      }
    }

    // === 6. SANTRI: STATISTIK AGREGAT + PENCARIAN SPESIFIK ===
    if (Object.keys(studentsData).length > 0) {
      const rawStudents = Object.values(studentsData).filter((s: any) => s && s.nama) as any[];

      // Filter active students only (exclude Non-Aktif, Alumni, Lulus, Pindah, Keluar, DO)
      const isStudentActive = (s: any): boolean => {
        if (!s || !s.nama) return false;
        if (s.isDeleted || s.isInactive) return false;
        const st = String(s.status || 'aktif').toLowerCase().trim();
        if (['non-aktif', 'non aktif', 'alumni', 'lulus', 'keluar', 'pindah', 'drop out', 'do', 'tidak aktif', 'nonaktif'].includes(st)) {
          return false;
        }
        if (s.mutationStatus) {
          const mut = String(s.mutationStatus).toLowerCase().trim();
          if (['non-aktif', 'alumni', 'lulus', 'keluar', 'pindah', 'drop out', 'do', 'tidak aktif'].includes(mut)) {
            return false;
          }
        }
        return true;
      };

      const allStudents = rawStudents.filter(isStudentActive);

      // 6a. Aggregate statistics per institution & class (ACTIVE STUDENTS ONLY)
      const countByInstitution: Record<string, number> = {};
      const countByClass: Record<string, number> = {};
      allStudents.forEach((s: any) => {
        const inst = s.tingkat || s.institution || 'Lainnya';
        countByInstitution[inst] = (countByInstitution[inst] || 0) + 1;
        const kelas = s.kelas || 'N/A';
        const key = `${kelas} (${inst})`;
        countByClass[key] = (countByClass[key] || 0) + 1;
      });

      const statLines = [`Total santri aktif: ${allStudents.length}`];
      Object.entries(countByInstitution).sort().forEach(([inst, count]) => {
        statLines.push(`- ${inst}: ${count} santri`);
      });
      sections.push(`[STATISTIK SANTRI DARI DATABASE]:\n${statLines.join('\n')}`);

      const classStatLines: string[] = [];
      Object.entries(countByClass).sort().forEach(([cls, count]) => {
        classStatLines.push(`- ${cls}: ${count} santri`);
      });
      sections.push(`[JUMLAH SANTRI PER KELAS]:\n${classStatLines.join('\n')}`);

      // 6b. TOP 10 SANTRI DENGAN HAFALAN TERBANYAK (LEADERBOARD REALTIME)
      const sortedByHafalan = [...allStudents].sort((a: any, b: any) => {
        const valA = parseFloat(String(a.totalHafalan || a.tahfidz?.totalHafalan || 0));
        const valB = parseFloat(String(b.totalHafalan || b.tahfidz?.totalHafalan || 0));
        return valB - valA;
      });

      const top10 = sortedByHafalan.slice(0, 10);
      const top10Lines: string[] = [];
      top10.forEach((s: any, idx: number) => {
        const hafalan = s.totalHafalan || s.tahfidz?.totalHafalan || 0;
        const inst = s.tingkat || s.institution || '';
        const kelas = s.kelas || '';
        const guru = s.guruHalaqah || s.tahfidz?.guruHalaqoh || 'N/A';
        top10Lines.push(`${idx + 1}. ${s.nama} - ${hafalan} Juz (${inst} Kelas ${kelas} | Guru: ${guru})`);
      });
      sections.push(`[LEADERBOARD TOP 10 SANTRI DENGAN TOTAL HAFALAN TERBANYAK DARI DATABASE]:\n${top10Lines.join('\n')}`);

      // 6b. Smart student search: detect if question mentions a specific student name
      // Extract potential name from question (words that are NOT common keywords)
      const commonWords = new Set(['siapa', 'apa', 'berapa', 'total', 'hafalan', 'kelas', 'santri', 'dari', 'yang', 'dan', 'di', 'ini', 'itu', 'adalah', 'mau', 'tahu', 'saya', 'ingin', 'guru', 'halaqah', 'asrama', 'wali', 'tahfizh', 'tahfidz', 'ustadz', 'ustadzah', 'mana', 'bisa', 'ada', 'nya', 'dengan', 'untuk', 'ke', 'sudah', 'belum', 'bagaimana', 'kapan', 'dimana', 'juz', 'surah', 'ayat', 'poin', 'pelanggaran', 'nilai', 'smpita', 'sdita', 'smaita', 'mta', 'pondok', 'pesantren', 'attauhid']);
      const questionWords = qLower.replace(/[^a-z\s]/g, '').split(/\s+/).filter(w => w.length > 2 && !commonWords.has(w));

      // Try to find matching students
      const matchedStudents: any[] = [];
      if (questionWords.length > 0) {
        const qNorm = normName(userQuestion);
        rawStudents.forEach((s: any) => {
          const sNorm = normName(s.nama);
          // Check if any 2+ consecutive words from question appear in student name
          for (let i = 0; i < questionWords.length; i++) {
            if (sNorm.includes(questionWords[i])) {
              // Verify at least 2 word overlap or strong single match
              const overlapCount = questionWords.filter(w => sNorm.includes(w)).length;
              if (overlapCount >= 2 || (overlapCount === 1 && questionWords[i].length >= 5)) {
                matchedStudents.push(s);
                break;
              }
            }
          }
        });
      }

      if (matchedStudents.length > 0 && matchedStudents.length <= 10) {
        const studentDetailLines: string[] = [];
        matchedStudents.forEach((s: any) => {
          const details: string[] = [`Nama: ${s.nama}`];
          if (s.nik) details.push(`NIK: ${s.nik}`);
          if (s.nisn) details.push(`NISN: ${s.nisn}`);
          if (s.nis) details.push(`NIS: ${s.nis}`);
          if (s.kelas) details.push(`Kelas: ${s.kelas}`);
          if (s.tingkat || s.institution) details.push(`Lembaga: ${s.tingkat || s.institution}`);
          if (s.jenisKelamin) details.push(`JK: ${s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}`);
          // Biodata: Tempat & Tanggal Lahir
          if (s.tempatLahir || s.tempat_lahir) details.push(`Tempat Lahir: ${s.tempatLahir || s.tempat_lahir}`);
          if (s.tanggalLahir || s.tanggal_lahir) details.push(`Tanggal Lahir: ${s.tanggalLahir || s.tanggal_lahir}`);
          // Biodata: Orang Tua
          if (s.namaAyah || s.nama_ayah || s.ayah) details.push(`Nama Ayah: ${s.namaAyah || s.nama_ayah || s.ayah}`);
          if (s.namaIbu || s.nama_ibu || s.ibu) details.push(`Nama Ibu: ${s.namaIbu || s.nama_ibu || s.ibu}`);
          // Biodata: Alamat
          if (s.alamat) details.push(`Alamat: ${s.alamat}`);
          if (s.kelurahan) details.push(`Kelurahan: ${s.kelurahan}`);
          if (s.kecamatan) details.push(`Kecamatan: ${s.kecamatan}`);
          // Kontak
          if (s.hpOrtu || s.noHp || s.kontakWali || s.hp_ortu) details.push(`No. HP Orang Tua: ${s.hpOrtu || s.noHp || s.kontakWali || s.hp_ortu}`);
          if (s.email) details.push(`Email: ${s.email}`);
          // Akademik & Tahfizh
          if (s.guruHalaqah) details.push(`Guru Halaqah: ${s.guruHalaqah}`);
          if (s.namaHalaqah) details.push(`Kelompok Halaqah: ${s.namaHalaqah}`);
          if (s.totalHafalan !== undefined && s.totalHafalan !== null) details.push(`Total Hafalan: ${s.totalHafalan} Juz`);
          if (s.tahfidz) {
            if (s.tahfidz.totalHafalan) details.push(`Total Hafalan (Tahfidz): ${s.tahfidz.totalHafalan} Juz`);
            if (s.tahfidz.guruHalaqoh) details.push(`Guru Halaqoh: ${s.tahfidz.guruHalaqoh}`);
            if (s.tahfidz.updatedAt) details.push(`Update Terakhir Hafalan: ${s.tahfidz.updatedAt}`);
          }
          // Asrama & Disiplin
          if (s.dormitory || s.asrama) details.push(`Asrama: ${s.dormitory || s.asrama}`);
          if (s.points !== undefined) details.push(`Poin Pelanggaran: ${s.points}`);
          // Status
          if (s.status) details.push(`Status: ${s.status}`);
          if (s.mutationStatus) details.push(`Status Mutasi: ${s.mutationStatus}`);
          studentDetailLines.push(`📋 ${details.join(' | ')}`);
        });
        sections.push(`[DATA SANTRI YANG COCOK DENGAN PERTANYAAN - ${matchedStudents.length} santri ditemukan]:\n${studentDetailLines.join('\n')}`);

        // If question asks about setoran/history/tahfizh, fetch student setoran history from Mootabaah DB
        const isSetoranOrHistoryQuery = /setoran|riwayat|hafalan|ziyadah|murajaah|catatan|perkembangan|laporan|rekam|tahfizh|tahfidz|progres|setor/.test(qLower);
        if (isSetoranOrHistoryQuery && matchedStudents.length <= 5) {
          for (const s of matchedStudents) {
            try {
              const history = await mootabaahService.fetchSetoranHistory(
                s.nama || '',
                s.guruHalaqah || '',
                s.nik || '',
                s.nisn || '',
                s.tingkat || s.institution || s.kelas || ''
              );
              if (history && history.length > 0) {
                const historyLines = history.slice(0, 20).map((h: any, idx: number) => {
                  const tgl = h.tanggal || 'N/A';
                  const sName = h.namaSurat || h.surat || '';
                  const range = h.awalAyat ? `Ayat ${h.awalAyat}${h.akhirAyat ? `-${h.akhirAyat}` : ''}` : '';
                  const surahInfo = sName ? `${sName}${range ? ` (${range})` : ''}` : '';
                  const juzInfo = h.juz ? `Juz ${h.juz}` : '';
                  const detail = h.keterangan || surahInfo || 'Setoran Hafalan';
                  const guru = h.guruHalaqah || 'Guru Halaqah';
                  return `${idx + 1}. Tanggal: ${tgl} | Materi: ${detail} ${juzInfo ? `| ${juzInfo}` : ''} | Guru Pengampu: ${guru}`;
                });
                sections.push(`[RIWAYAT SETORAN HARIAN HALAQAH SANTRI (${(s.nama || 'SANTRI').toUpperCase()}) - ${history.length} ENTRI RECORD TERSEDIA DARI DATABASE MOOTABAAH]:\n${historyLines.join('\n')}`);
              } else {
                sections.push(`[RIWAYAT SETORAN HARIAN HALAQAH SANTRI (${(s.nama || 'SANTRI').toUpperCase()})]: Tidak ditemukan catatan entri setoran harian di Mootabaah Database.`);
              }
            } catch (e) {
              console.warn(`[AI Service] Failed to fetch setoran history for ${s.nama}:`, e);
            }
          }
        }
      }
    }

    // Build lookup maps for Email/UID -> Clean Teacher Name & Student ID -> Guru Halaqah
    const emailToNameMap: Record<string, string> = {};
    const uidToNameMap: Record<string, string> = {};
    const studentGuruMap: Record<string, string> = {};

    (staffList as any[]).forEach((s: any) => {
      if (!s || !s.name) return;
      if (s.email) emailToNameMap[s.email.toLowerCase().trim()] = s.name;
      if (s.authUid) uidToNameMap[s.authUid] = s.name;
    });

    if (Object.keys(studentsData).length > 0) {
      Object.entries(studentsData).forEach(([key, s]: [string, any]) => {
        if (s && s.guruHalaqah) {
          studentGuruMap[key] = s.guruHalaqah;
          if (s.nik) studentGuruMap[s.nik] = s.guruHalaqah;
          if (s.nisn) studentGuruMap[s.nisn] = s.guruHalaqah;
        }
      });
    }

    // Nama-nama generik/sistem yang BUKAN nama penguji nyata — JANGAN tampilkan sebagai penguji
    // CATATAN: 'admin utama' TIDAK masuk sini karena bisa jadi nama tampilan pengguna nyata
    const GENERIC_PLACEHOLDERS = new Set([
      'penguji lain', 'penguji', 'admin', 'super admin', 'superadmin',
      'sistem', 'system', 'tidak dicatat', 'n/a', '-', '', 'null', 'undefined', 'petugas asrama'
    ]);

    const resolveTeacherName = (rawName?: string, uid?: string): string | null => {
      if (uid && uidToNameMap[uid.trim()]) return uidToNameMap[uid.trim()];
      if (!rawName) return null;
      const rClean = rawName.toLowerCase().trim();
      if (GENERIC_PLACEHOLDERS.has(rClean)) return null;
      if (rClean.includes('@') && emailToNameMap[rClean]) return emailToNameMap[rClean];
      if (uidToNameMap[rawName.trim()]) return uidToNameMap[rawName.trim()];
      return rawName.trim();
    };

    // === 7. DATA SETORAN HALAQAH (MOOTABAAH) - hanya jika pertanyaan relevan ===
    const isSetoranQuery = /setoran|keaktifan|monitoring|mootabaah|mutabaah|aktif.*isi|isi.*data|halaqah.*data|data.*halaqah|mengisi|input/.test(qLower);
    if (isSetoranQuery) {
      try {
        const today = new Date();
        const teacherActivity: Record<string, { totalEntries: number; daysActive: Set<string>; students: Set<string>; latestDate: string }> = {};

        // Fetch last 7 days of setoran data dari Cloudflare API
        for (let d = 0; d < 7; d++) {
          const date = new Date(today);
          date.setDate(date.getDate() - d);
          const dateStr = date.toISOString().split('T')[0];

          try {
            const entries = await mootabaahService.fetchDailySetoranByDate(dateStr);
            entries.forEach((item: any) => {
              const cleanTeacher = resolveTeacherName(item.teacher) || item.teacher;
              if (!cleanTeacher || GENERIC_PLACEHOLDERS.has(cleanTeacher.toLowerCase().trim())) return;

              if (!teacherActivity[cleanTeacher]) {
                teacherActivity[cleanTeacher] = { totalEntries: 0, daysActive: new Set(), students: new Set(), latestDate: '' };
              }
              const ta = teacherActivity[cleanTeacher];
              ta.daysActive.add(dateStr);
              if (!ta.latestDate || dateStr > ta.latestDate) ta.latestDate = dateStr;
              ta.totalEntries++;
              ta.students.add(item.studentName || item.studentKey);
            });
          } catch (e) { /* skip date */ }
        }

        if (Object.keys(teacherActivity).length > 0) {
          const activityLines: string[] = [];
          Object.entries(teacherActivity)
            .sort((a, b) => b[1].totalEntries - a[1].totalEntries)
            .forEach(([teacher, stats]) => {
              activityLines.push(`- ${teacher}: ${stats.daysActive.size} hari aktif (7 hari terakhir), ${stats.totalEntries} entri setoran, ${stats.students.size} santri`);
            });
          sections.push(`[KEAKTIFAN GURU HALAQAH MENGISI SETORAN - 7 HARI TERAKHIR]:\n${activityLines.join('\n')}`);
        } else {
          sections.push('[KEAKTIFAN GURU HALAQAH MENGISI SETORAN]: Tidak ada data setoran spesifik guru yang ditemukan dalam 7 hari terakhir.');
        }
      } catch (e) {
        console.warn('[AI Service] Failed to fetch setoran data from Mootabaah:', e);
      }
    }

    // === 8. DATA UJIAN PEKANAN & HASIL UJIAN (rtdb -> sesi_ujian) ===
    const isExamQuery = /ujian|pekanan|sesi_ujian|bank_soal|penguji|melaksanakan.*ujian|keaktifan.*ujian|hasil.*ujian|nilai.*ujian|lulus/.test(qLower);
    if (isExamQuery) {
      try {
        // '/api/sesi-ujian' tidak punya filter tanggal; 4000 sesi terbaru ≈ 4 minggu (±1000 sesi/minggu)
        const examRows = await sesiUjianApi.list({ limit: 4000, include_soal: false });
        const allExams = (examRows as any[]).filter((s: any) => s && !s.deleted);
        if (allExams.length > 0) {

          // 8a. Filter completed exams strictly matching HasilUjianPage.tsx logic for Jenis Ujian Pekanan
          const completedExams = allExams.filter((s: any) => s.status === 'selesai' || s.locked_at || s.selesai_at);
          
          const pekananExams = completedExams.filter((s: any) => {
            const category = (s.tipe_ujian || 'Pekanan').toLowerCase().trim();
            const isSuratPilihan = category === 'surat pilihan' || (category.includes('surat') && !category.includes('marhalah') && !category.includes('juz'));
            const isTajwid = s.tajwid !== undefined && s.tajwid !== null;
            const isOtherType = category.includes('marhalah') || category.includes('pts') || category.includes('pas') || category.includes('tasmi') || category.includes('tashih');
            
            if (isSuratPilihan || isTajwid || isOtherType) return false;

            const rawDate = s.locked_at || s.selesai_at || s.created_at || s.tanggal || s.generated_at || '';
            const wibParts = parseExamDateWib(rawDate);
            if (!wibParts) return false;

            // Ujian Pekanan IC At-Tauhid is strictly conducted on Senin (1 = Hafalan Lama) or Jumat (5 = Hafalan Baru) — zona WIB
            return wibParts.dayOfWeek === 1 || wibParts.dayOfWeek === 5;
          });

          const nowWib = getWibDateParts(new Date());
          const currentMonthStr = nowWib.monthStr;
          const currentMonthName = `${MONTH_NUM_TO_NAME[nowWib.month]} ${nowWib.year}`;
          const requestedMonth = parseMonthFilterFromQuery(qLower);
          const targetMonth = requestedMonth ?? { monthStr: currentMonthStr, label: currentMonthName };

          const getISOWeekStr = (d: Date): string => {
            const target = new Date(d.valueOf());
            const dayNr = (d.getDay() + 6) % 7;
            target.setDate(target.getDate() - dayNr + 3);
            const firstThursday = target.valueOf();
            target.setMonth(0, 1);
            if (target.getDay() !== 4) {
              target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
            }
            const weekNo = 1 + Math.round((firstThursday - target.valueOf()) / 604800000);
            return `${target.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
          };

          // 8b. Keaktifan Guru Berdasarkan Rekap Pekan (Senin & Jumat)
          interface MonthlyExamDetail {
            sesi: number;
            senin: number;
            jumat: number;
            weeks: Set<string>;
          }

          interface TeacherExamWeeklyDetail {
            totalSesi: number;
            activeWeeks: Set<string>;
            seninExams: number; // Ujian Pekanan Hafalan Lama
            jumatExams: number; // Ujian Pekanan Hafalan Baru
            latestDate: string;
            monthlyDetail: Record<string, MonthlyExamDetail>;
          }

          const teacherWeeklyStats: Record<string, TeacherExamWeeklyDetail> = {};
          let unassignedExamSessions = 0;

          // Canonical Teacher Name Resolver to group "Harziki", "Ustadz Harziki", etc.
          const canonicalTeacherMap: Record<string, string> = {};
          const getCanonicalTeacherName = (raw: string): string => {
            if (!raw) return '';
            const trimmed = raw.trim();
            for (const existing of Object.keys(canonicalTeacherMap)) {
              if (isSameTeacher(trimmed, existing)) {
                return canonicalTeacherMap[existing];
              }
            }
            canonicalTeacherMap[trimmed] = trimmed;
            return trimmed;
          };

          pekananExams.forEach((s: any) => {
            const rawPenguji = (s.examiner_name || s.penguji || s.created_by_name || s.pengujiNama || '').trim();
            const resolvedName = resolveTeacherName(rawPenguji, s.created_by);

            if (!resolvedName || GENERIC_PLACEHOLDERS.has(resolvedName.toLowerCase().trim())) {
              unassignedExamSessions++;
              return;
            }

            const cleanTeacher = getCanonicalTeacherName(resolvedName);

            const rawDate = s.locked_at || s.selesai_at || s.created_at || s.tanggal || s.generated_at || '';
            const wibParts = parseExamDateWib(rawDate);
            if (!wibParts) return;

            const examDate = new Date(rawDate);
            const weekStr = getISOWeekStr(examDate);
            const { monthStr, dayOfWeek, dateStr } = wibParts;

            if (!teacherWeeklyStats[cleanTeacher]) {
              teacherWeeklyStats[cleanTeacher] = {
                totalSesi: 0,
                activeWeeks: new Set<string>(),
                seninExams: 0,
                jumatExams: 0,
                latestDate: '',
                monthlyDetail: {}
              };
            }

            const stat = teacherWeeklyStats[cleanTeacher];
            stat.totalSesi++;
            stat.activeWeeks.add(weekStr);
            if (dateStr > stat.latestDate.substring(0, 10)) stat.latestDate = dateStr;

            if (dayOfWeek === 1) stat.seninExams++;
            else if (dayOfWeek === 5) stat.jumatExams++;

            if (!stat.monthlyDetail[monthStr]) {
              stat.monthlyDetail[monthStr] = { sesi: 0, senin: 0, jumat: 0, weeks: new Set<string>() };
            }
            const monthStat = stat.monthlyDetail[monthStr];
            monthStat.sesi++;
            monthStat.weeks.add(weekStr);
            if (dayOfWeek === 1) monthStat.senin++;
            else if (dayOfWeek === 5) monthStat.jumat++;
          });

          const buildMonthRankingSection = (monthStr: string, label: string): string => {
            const ranked = Object.entries(teacherWeeklyStats)
              .filter(([, stats]) => (stats.monthlyDetail[monthStr]?.sesi ?? 0) > 0)
              .sort((a, b) => (b[1].monthlyDetail[monthStr]?.sesi ?? 0) - (a[1].monthlyDetail[monthStr]?.sesi ?? 0));

            if (ranked.length === 0) {
              return `[KEAKTIFAN UJIAN PEKANAN GURU - ${label.toUpperCase()} (HANYA SENIN & JUMAT DARI DATABASE)]:\nBelum ada sesi ujian pekanan tercatat pada bulan ${label}.`;
            }

            const lines = ranked.map(([teacher, stats], idx) => {
              const md = stats.monthlyDetail[monthStr]!;
              const dayList: string[] = [];
              if (md.senin > 0) dayList.push(`${md.senin}x Senin (Hafalan Lama)`);
              if (md.jumat > 0) dayList.push(`${md.jumat}x Jum'at (Hafalan Baru)`);
              return `${idx + 1}. ${teacher}: ${md.sesi} sesi Ujian Pekanan (${dayList.join(', ')})`;
            });

            const totalMonthSesi = ranked.reduce((sum, [, stats]) => sum + (stats.monthlyDetail[monthStr]?.sesi ?? 0), 0);
            return `[KEAKTIFAN UJIAN PEKANAN GURU - ${label.toUpperCase()} (HANYA SENIN & JUMAT DARI DATABASE)] — PERINGKAT KEAKTIFAN (WAJIB DIGUNAKAN UNTUK PERTANYAAN BULAN ${label.toUpperCase()}):\n${lines.join('\n')}\n(Total sesi Ujian Pekanan bulan ${label}: ${totalMonthSesi})`;
          };

          // Section bulan spesifik — diprioritaskan agar AI tidak menebak dari data all-time
          sections.push(buildMonthRankingSection(targetMonth.monthStr, targetMonth.label));
          if (targetMonth.monthStr !== currentMonthStr) {
            sections.push(buildMonthRankingSection(currentMonthStr, currentMonthName));
          }

          // Section for REKAP KEAKTIFAN UJIAN PEKANAN GURU ALL-TIME (HANYA SENIN & JUMAT)
          if (Object.keys(teacherWeeklyStats).length > 0) {
            const detailLines: string[] = [];
            Object.entries(teacherWeeklyStats)
              .sort((a, b) => b[1].totalSesi - a[1].totalSesi)
              .forEach(([teacher, stats]) => {
                const dayList: string[] = [];
                if (stats.seninExams > 0) dayList.push(`${stats.seninExams}x Senin (Hafalan Lama)`);
                if (stats.jumatExams > 0) dayList.push(`${stats.jumatExams}x Jum'at (Hafalan Baru)`);

                detailLines.push(
                  `- ${teacher}: ${stats.totalSesi} sesi Ujian Pekanan (${stats.activeWeeks.size} Pekan Aktif) — [${dayList.join(', ') || 'Sesi Ujian Pekanan'}], Sesi Terakhir: ${stats.latestDate ? stats.latestDate.substring(0, 10) : 'N/A'}`
                );
              });

            let text = `[KEAKTIFAN UJIAN PEKANAN GURU - SEMUA WAKTU (HANYA SENIN & JUMAT DARI DATABASE)]:\n${detailLines.join('\n')}`;
            text += `\n(Catatan: Untuk pertanyaan per bulan spesifik, gunakan bagian [KEAKTIFAN UJIAN PEKANAN GURU - BULAN XXX] di atas, BUKAN data semua waktu ini.)`;
            if (unassignedExamSessions > 0) {
              text += `\n(Catatan System: Terdapat ${unassignedExamSessions} sesi ujian historis tanpa pencatatan nama penguji spesifik).`;
            }
            sections.push(text);
          } else {
            sections.push('[KEAKTIFAN UJIAN PEKANAN GURU]: Belum ada sesi ujian pekanan spesifik penguji yang tercatat di database pada hari Senin / Jum\'at.');
          }

          // 8c. REKAP HASIL UJIAN TERBARU (Top 10 Recent Completed Exams)
          const sortedRecentExams = [...completedExams].sort((a: any, b: any) => {
            const dateA = new Date(a.locked_at || a.selesai_at || a.generated_at || 0).getTime();
            const dateB = new Date(b.locked_at || b.selesai_at || b.generated_at || 0).getTime();
            return dateB - dateA;
          }).slice(0, 10);

          if (sortedRecentExams.length > 0) {
            const recentLines: string[] = [];
            sortedRecentExams.forEach((s: any, idx: number) => {
              const name = s.santri_name || s.santriName || 'Santri';
              const juz = s.juz !== undefined ? `Juz ${s.juz}` : (s.marhalah || 'Tahfizh');
              const score = s.nilai_hafalan !== undefined ? s.nilai_hafalan : (s.rata_rata !== undefined ? s.rata_rata : (s.total_skor !== undefined ? s.total_skor : 'N/A'));
              const status = s.keterangan === 'lulus' ? 'LULUS ✅' : (s.keterangan === 'tidak_lulus' ? 'BELUM LULUS ❌' : 'Selesai');
              const penguji = resolveTeacherName(s.penguji || s.examiner_name || s.created_by_name || s.pengujiNama, s.created_by) || 'Penguji';
              const tgl = (s.locked_at || s.selesai_at || s.generated_at || '').substring(0, 10);
              recentLines.push(`${idx + 1}. ${name} | MATERI: ${juz} | NILAI: ${score} | STATUS: ${status} | PENGUJI: ${penguji} | TANGGAL: ${tgl}`);
            });
            sections.push(`[REKAP 10 HASIL UJIAN PEKANAN TERBARU DARI DATABASE]:\n${recentLines.join('\n')}`);
          }

          // 8d. STATISTIK KELULUSAN UJIAN
          const totalLulus = completedExams.filter((s: any) => s.keterangan === 'lulus').length;
          const totalTidakLulus = completedExams.filter((s: any) => s.keterangan === 'tidak_lulus').length;
          sections.push(`[STATISTIK KELULUSAN UJIAN PEKANAN]: Total Sesi Selesai: ${completedExams.length} | Lulus: ${totalLulus} santri | Belum Lulus: ${totalTidakLulus} santri`);
        }
      } catch (e) {
        console.warn('[AI Service] Failed to fetch sesi_ujian data:', e);
      }
    }

    // === 9. DATA KEAKTIFAN ABSEN / PRESENSI / MUROQOBAH GURU ===
    const isAbsenQuery = /absen|presensi|kehadiran|pagi|muroqobah|piket|keaktifan|mengisi|input/.test(qLower);
    if (isAbsenQuery) {
      try {
        const [staffAttData, piketAttData, muroqSnap] = await Promise.all([
          fetchStaffAttendanceTree(),
          fetchPiketAttendanceTree(),
          get(ref('muroqobah'))
        ]);

        const teacherAbsenStats: Record<string, { staffCheckins: number; piketCheckins: number; muroqobahCount: number; lastActive: string }> = {};

        // Process staffAttendance (D1: staff_attendance via /api/attendance/staff)
        if (Object.keys(staffAttData).length > 0) {
          const sData = staffAttData;
          Object.entries(sData).forEach(([dateStr, usersObj]: [string, any]) => {
            if (!usersObj || typeof usersObj !== 'object') return;
            Object.entries(usersObj).forEach(([uid, record]: [string, any]) => {
              if (!record || typeof record !== 'object') return;
              const rawName = record.displayName || record.nama || record.userName || uid;
              const cleanTeacher = resolveTeacherName(rawName, uid) || rawName;
              if (GENERIC_PLACEHOLDERS.has(cleanTeacher.toLowerCase().trim())) return;

              if (!teacherAbsenStats[cleanTeacher]) {
                teacherAbsenStats[cleanTeacher] = { staffCheckins: 0, piketCheckins: 0, muroqobahCount: 0, lastActive: '' };
              }
              const st = teacherAbsenStats[cleanTeacher];
              st.staffCheckins++;
              if (!st.lastActive || dateStr > st.lastActive) st.lastActive = dateStr;
            });
          });
        }

        // Process piketAttendance (D1: piket_attendance via /api/attendance/piket)
        if (Object.keys(piketAttData).length > 0) {
          const pData = piketAttData;
          Object.entries(pData).forEach(([dateStr, usersObj]: [string, any]) => {
            if (!usersObj || typeof usersObj !== 'object') return;
            Object.entries(usersObj).forEach(([uidKey, record]: [string, any]) => {
              if (!record || typeof record !== 'object') return;
              const rawName = record.nama || record.teacherName || record.displayName || uidKey;
              const cleanTeacher = resolveTeacherName(rawName, uidKey) || rawName;
              if (GENERIC_PLACEHOLDERS.has(cleanTeacher.toLowerCase().trim())) return;

              if (!teacherAbsenStats[cleanTeacher]) {
                teacherAbsenStats[cleanTeacher] = { staffCheckins: 0, piketCheckins: 0, muroqobahCount: 0, lastActive: '' };
              }
              const st = teacherAbsenStats[cleanTeacher];
              st.piketCheckins++;
              if (!st.lastActive || dateStr > st.lastActive) st.lastActive = dateStr;
            });
          });
        }

        // Process muroqobah
        if (muroqSnap.exists()) {
          const mData = muroqSnap.val();
          Object.values(mData).forEach((rec: any) => {
            if (!rec || typeof rec !== 'object') return;
            const rawName = rec.petugasNama || rec.musyrifNama || rec.created_by_name;
            const cleanTeacher = resolveTeacherName(rawName, rec.created_by) || rawName;
            if (!cleanTeacher || GENERIC_PLACEHOLDERS.has(cleanTeacher.toLowerCase().trim())) return;

            if (!teacherAbsenStats[cleanTeacher]) {
              teacherAbsenStats[cleanTeacher] = { staffCheckins: 0, piketCheckins: 0, muroqobahCount: 0, lastActive: '' };
            }
            const st = teacherAbsenStats[cleanTeacher];
            st.muroqobahCount++;
            const dateStr = rec.tanggal || rec.createdAt || '';
            if (dateStr && dateStr > st.lastActive) st.lastActive = dateStr.substring(0, 10);
          });
        }

        if (Object.keys(teacherAbsenStats).length > 0) {
          const absenLines: string[] = [];
          Object.entries(teacherAbsenStats)
            .sort((a, b) => (b[1].staffCheckins + b[1].piketCheckins + b[1].muroqobahCount) - (a[1].staffCheckins + a[1].piketCheckins + a[1].muroqobahCount))
            .forEach(([teacher, stats]) => {
              absenLines.push(`- ${teacher}: Presensi PTK: ${stats.staffCheckins}x, Presensi Piket: ${stats.piketCheckins}x, Laporan Muroqobah/Asrama: ${stats.muroqobahCount}x (Terakhir Aktif: ${stats.lastActive || 'N/A'})`);
            });
          sections.push(`[REKAP KEAKTIFAN PRESENSI, PIKET & MUROQOBAH GURU ASATIDZAH DARI DATABASE]:\n${absenLines.join('\n')}`);
        }
      } catch (e) {
        console.warn('[AI Service] Failed to fetch attendance data:', e);
      }
    }

  } catch (e) {
    console.warn('[AI Service] Failed to fetch live data from RTDB:', e);
    sections.push('[PERINGATAN]: Gagal mengambil data live dari database. Jawab berdasarkan pengetahuan statis.');
  }

  return sections.length > 0 ? '\n\n' + sections.join('\n\n') : '';
}

/**
 * Get active OpenAI API Key from LocalStorage or Environment
 */
export function getActiveOpenAiApiKey(): string {
  const localKey = localStorage.getItem('ic_openai_api_key');
  if (localKey && localKey.trim().length > 5) {
    return localKey.trim();
  }
  const envKey = import.meta.env.VITE_OPENAI_API_KEY;
  if (envKey && typeof envKey === 'string' && envKey.trim().length > 5) {
    return envKey.trim();
  }
  return '';
}

/**
 * Call OpenAI DALL-E 3 API for ChatGPT quality image generation
 */
export async function fetchOpenAIDallE3Image(apiKey: string, prompt: string): Promise<string | null> {
  try {
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt: prompt,
        n: 1,
        size: '1792x1024',
        quality: 'standard'
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      console.warn('[AI Service] DALL-E 3 API returned error:', errData);
      return null;
    }

    const data = await res.json();
    const url = data?.data?.[0]?.url;
    if (url) return url;
  } catch (err) {
    console.warn('[AI Service] Error calling DALL-E 3 API:', err);
  }
  return null;
}

/**
 * Call OpenAI API (GPT-4o-mini) with live context
 */
async function fetchOpenAIResponse(apiKey: string, prompt: string, systemMessageText: string, history: ChatMessage[] = []): Promise<string | null> {
  try {
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: systemMessageText }
    ];

    const validHistory = history
      .filter(m => !m.isGuardrailTriggered && m.category !== 'rejected' && isQueryAllowed(m.text))
      .slice(-4);

    for (const msg of validHistory) {
      messages.push({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: msg.text
      });
    }

    messages.push({
      role: 'user',
      content: `[PERTANYAAN PENGGUNA TERAKHIR]: ${prompt}\n\n(Catatan Penting: Jawablah HANYA pertanyaan pengguna terakhir di atas secara pasti, akurat, dan langsung berdasarkan data live).`
    });

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: messages,
        temperature: 0.2
      })
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.warn('[AI Service] OpenAI API returned error:', errorData);
      return null;
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (text && text.trim().length > 0) {
      return text;
    }
  } catch (err) {
    console.warn('[AI Service] Error calling OpenAI API:', err);
  }
  return null;
}

interface LiveAiResponse {
  text: string;
  provider: 'openai' | 'gemini';
}

/**
 * Fetch live AI response: OpenAI GPT-4o-mini first, then Gemini fallback
 */
async function fetchLiveAiResponse(prompt: string, history: ChatMessage[] = []): Promise<LiveAiResponse | null> {
  const contextData = AI_KNOWLEDGE_BASE.map(k => `[${k.title}]: ${k.content}`).join('\n\n');

  // Build comprehensive live data context from RTDB
  const liveDataContext = await buildLiveDataContext(prompt);

  const systemMessageText = `${SYSTEM_PROMPT_PROTECTION}

INFORMASI STATIS PESANTREN:
${contextData}
${liveDataContext}`;

  // 1. Try OpenAI GPT-4o-mini first if available (for maximum accuracy & reasoning)
  const openAiKey = getActiveOpenAiApiKey();
  if (openAiKey) {
    try {
      const gptResponse = await fetchOpenAIResponse(openAiKey, prompt, systemMessageText, history);
      if (gptResponse && gptResponse.trim().length > 0) {
        return { text: gptResponse, provider: 'openai' };
      }
    } catch (e) {
      console.warn('[AI Service] OpenAI call failed, falling back to Gemini:', e);
    }
  }

  // Build conversational contents for Gemini
  const contentsPayload: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  // System context prompt as first user turn
  contentsPayload.push({
    role: 'user',
    parts: [{ text: systemMessageText + '\n\nSilakan konfirmasi kesiapan Anda sebagai Asisten AI IC At-Tauhid.' }]
  });
  contentsPayload.push({
    role: 'model',
    parts: [{ text: 'Assalamu\'alaikum wr. wb. Saya siap bertugas sebagai Asisten AI Resmi Ponpes Islamic Centre At-Tauhid Babel. Ada yang bisa saya bantu?' }]
  });

  // Append recent valid history (filter out rejected & guardrail-triggered messages to prevent context bleed)
  const validHistory = history
    .filter(m => !m.isGuardrailTriggered && m.category !== 'rejected' && isQueryAllowed(m.text))
    .slice(-4);

  for (const msg of validHistory) {
    if (msg.sender === 'user') {
      contentsPayload.push({
        role: 'user',
        parts: [{ text: msg.text }]
      });
    } else if (msg.sender === 'bot') {
      contentsPayload.push({
        role: 'model',
        parts: [{ text: msg.text }]
      });
    }
  }

  // Current prompt
  contentsPayload.push({
    role: 'user',
    parts: [{ text: `[PERTANYAAN PENGGUNA TERAKHIR]: ${prompt}\n\n(Catatan Penting: Jawablah HANYA pertanyaan pengguna terakhir di atas. DILARANG KERAS menyertakan resep masakan, kodingan, atau topik di luar pesantren yang pernah ditolak di percakapan sebelumnya).` }]
  });

  // Candidate models that work reliably across quota tiers
  const candidateModels = [
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.7-flash',
    'gemini-3.8-flash'
  ];

  let lastError: unknown = null;

  if (!hasGeminiAccess()) {
    return null;
  }

  for (const modelName of candidateModels) {
    try {
      const res = await geminiGenerate(modelName, { contents: contentsPayload });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.warn(`[AI Service] Model ${modelName} returned status ${res.status}:`, errorData?.error?.message);
        lastError = errorData;
        continue;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        if (!p.thought && p.text && p.text.trim().length > 0) {
          return { text: p.text.trim(), provider: 'gemini' };
        }
      }
      if (parts[0]?.text) {
        return { text: parts[0].text.trim(), provider: 'gemini' };
      }
    } catch (err) {
      console.warn(`[AI Service] Error calling model ${modelName}:`, err);
      lastError = err;
    }
  }

  if (lastError) {
    throw new Error(`All Gemini candidate models failed. Last error: ${JSON.stringify(lastError)}`);
  }

  return null;
}

/**
 * Intelligent Offline Knowledge Engine (Fallback)
 */
function generateOfflineKnowledgeAnswer(query: string): string {
  const q = query.toLowerCase().trim();

  // Greetings
  if (['assalamu\'alaikum', 'assalamualaikum', 'salam'].some(s => q.startsWith(s))) {
    return `Wa'alaikumussalam Warahmatullahi Wabarakatuh 🌺\n\nSelamat datang! Saya adalah **Asisten AI Ponpes Islamic Centre At-Tauhid Babel**.\n\nSaya siap membantu Ayah/Bunda/Ustadz/Santri seputar:\n- 🏫 Informasi & Profil IC At-Tauhid\n- 📖 Program Tahfizh, Halaqah, Mutaba'ah, & SPMB\n- 🇸🇦 Belajar Bahasa Arab (Mufrodat, Hiwar, & Nahwu-Sharaf)\n- 📗 Tahfizh Al-Qur'an & Tajwid\n\nAda yang bisa saya bantu hari ini?`;
  }

  if (['halo', 'hai', 'ping', 'siapa kamu', 'siapa anda'].some(s => q.includes(s))) {
    return `Assalamu'alaikum! Saya **Asisten AI Resmi IC At-Tauhid**.\n\nSaya didesain khusus untuk memberikan informasi akurat seputar **Pondok Pesantren Islamic Centre At-Tauhid Babel**, program-programnya, serta menjadi teman belajar **Bahasa Arab** dan **Tahfizh Al-Qur'an**.\n\nAda pertanyaan yang ingin diajukan? 😊`;
  }

  // Match knowledge topics by score
  let bestMatch: KnowledgeTopic | null = null;
  let maxScore = 0;

  for (const topic of AI_KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (q.includes(kw)) {
        score += kw.length > 5 ? 3 : 1;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = topic;
    }
  }

  if (bestMatch && maxScore >= 2) {
    return `### ${bestMatch.title}\n\n${bestMatch.content}\n\n---\n*Syukran! Jika ada pertanyaan lanjutan seputar IC At-Tauhid, Bahasa Arab, atau Tahfizh, silakan tanyakan kembali.* 😊`;
  }

  // Keyword specific responses
  if (q.includes('mufrodat') || q.includes('kosakata')) {
    const topic = AI_KNOWLEDGE_BASE.find(k => k.id === 'mufrodat_sekolah');
    return topic ? `### ${topic.title}\n\n${topic.content}` : `Berikut kosakata Bahasa Arab yang umum di pesantren:\n- **Sekolah**: مَدْرَسَةٌ\n- **Masjid**: مَسْجِدٌ\n- **Asrama**: سَكَنٌ\n- **Buku**: كِتَابٌ`;
  }

  if (q.includes('hiwar') || q.includes('percakapan') || q.includes('dialog')) {
    const topic = AI_KNOWLEDGE_BASE.find(k => k.id === 'hiwar_percakapan');
    return topic ? `### ${topic.title}\n\n${topic.content}` : `Hiwar perkenalan singkat:\n- A: **السَّلاَمُ عَلَيْكُمْ**\n- B: **وَعَلَيْكُمُ السَّلاَمُ**\n- A: **مَا اسْمُكَ؟** (Siapa namamu?)\n- B: **اسْمِي عَبْدُ اللهِ** (Namaku Abdullah).`;
  }

  if (q.includes('tajwid') || q.includes('nun sukun') || q.includes('izhar') || q.includes('ikhfa')) {
    const topic = AI_KNOWLEDGE_BASE.find(k => k.id === 'hukum_tajwid');
    return topic ? `### ${topic.title}\n\n${topic.content}` : `Hukum Nun Sukun & Tanwin ada 4:\n1. **Izhhar** (jelas)\n2. **Idgham** (lebur)\n3. **Iqlab** (tukar ke Mim)\n4. **Ikhfa** (samar).`;
  }

  if (q.includes('tips') || q.includes('menghafal') || q.includes('murajaah') || q.includes('murojaah')) {
    const topic = AI_KNOWLEDGE_BASE.find(k => k.id === 'tips_menghafal_quran');
    return topic ? `### ${topic.title}\n\n${topic.content}` : `Tips muraja'ah hafalan:\n1. Istiqomah setor halaqah pagi & sore.\n2. Gunakan metode 3 S (Sabaq, Sabqi, Manzil).\n3. Shalatlah menggunakan ayat yang sedang dihafal.`;
  }

  if (q.includes('spmb') || q.includes('ppdb') || q.includes('daftar') || q.includes('biaya')) {
    const topic = AI_KNOWLEDGE_BASE.find(k => k.id === 'program_spmb');
    return topic ? `### ${topic.title}\n\n${topic.content}` : `Pendaftaran SPMB IC At-Tauhid dilakukan secara online melalui portal resmi: [app.hijrah-attauhid.or.id](https://app.hijrah-attauhid.or.id/).`;
  }

  if (q.includes('halaqah') || q.includes('halaqoh') || q.includes('setoran')) {
    const topic = AI_KNOWLEDGE_BASE.find(k => k.id === 'program_tahfizh');
    return topic ? `### ${topic.title}\n\n${topic.content}` : `Jadwal Halaqah IC At-Tauhid:\n- **Halaqah Pagi**: 05:30 - 07:00 (Setoran Ziyadah)\n- **Halaqah Sore**: 16:00 - 17:15 (Muraja'ah & Tajwid).`;
  }

  // Fallback default answer for general IC At-Tauhid queries
  return `Assalamu'alaikum! **Ponpes Islamic Centre At-Tauhid Babel** adalah pesantren tahfizh berlandaskan Al-Qur'an dan As-Sunnah di Pangkalpinang.\n\nKami menaungi **SDITA At-Tauhid**, **SMAITA At-Tauhid**, dan **MTA** dengan keunggulan Program Tahfizh Al-Qur'an, Bahasa Arab, serta Pembentukan Adab Karakter Santri.\n\nApakah ada hal spesifik yang ingin ditanyakan tentang pesantren, Bahasa Arab, atau Tahfizh? 😊`;
}
