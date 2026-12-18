import { hasGeminiAccess, geminiGenerate } from './geminiClient';
import { SpmbMathQuestion, getDefaultMathQuestions } from './spmbTestConfigService';

export interface GenerateMathQuestionsOptions {
  lembaga: 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA' | string;
  count?: number; // default 5
  difficulty?: 'Standar' | 'Sedang' | 'Tinggi';
  topics?: string; // e.g. "Aritmatika, Pecahan, Soal Cerita Logika, Aljabar Dasar"
}

export async function generateSpmbMathQuestionsAI(options: GenerateMathQuestionsOptions): Promise<SpmbMathQuestion[]> {
  const { lembaga, count = 5, difficulty = 'Standar', topics = '' } = options;

  let targetGradeDesc = 'Tingkat Masuk SMP (Lulusan SD): Operasi hitung bilangan bulat, pecahan, FPB/KPK, rasio/perbandingan, soal cerita sehari-hari.';
  if (lembaga === 'SDITA') {
    targetGradeDesc = 'Tingkat Masuk SD (Usia 6-7 tahun / TK B): Berhitung dasar 1-20, penjumlahan sederhana, pengurangan, perbandingan benda (lebih banyak/sedikit), pola angka.';
  } else if (lembaga === 'SMAITA' || lembaga === 'MTA') {
    targetGradeDesc = 'Tingkat Masuk SMA/Aliyah (Lulusan SMP): Aljabar sederhana, persamaan linear, persentase diskon/aritmatika sosial, statistika dasar (rata-rata), penalaran logika.';
  }

  const prompt = `Anda adalah tim penyusun soal seleksi SPMB (Sistem Penerimaan Murid Baru) di Pondok Pesantren Islamic Centre At-Tauhid.
Buatkan ${count} butir soal tes matematika pilihan ganda yang bermutu, jelas, dan adil untuk calon santri jenjang ${lembaga}.

Karakteristik peserta:
- Jenjang Seleksi: ${lembaga}
- Ruang Lingkup Materi: ${targetGradeDesc}
- Tingkat Kesulitan: ${difficulty}
${topics ? `- Topik Tambahan Khusus: ${topics}` : ''}

Format Output:
Berikan HANYA JSON array valid tanpa teks pengantar atau penutup (tanpa markdown backticks jika memungkinkan, atau dalam \`\`\`json).
Struktur tiap objek JSON:
[
  {
    "no": 1,
    "soal": "Teks pertanyaan matematika yang jelas...",
    "pilihan": {
      "A": "Pilihan A",
      "B": "Pilihan B",
      "C": "Pilihan C",
      "D": "Pilihan D"
    },
    "kunci": "A",
    "pembahasan": "Langkah penyelesaian singkat dan jelas..."
  }
]

Pastikan:
1. Pilihan A, B, C, D masuk akal dan ada tepat satu kunci jawaban yang benar.
2. Soal nomor 1 sampai ${count}.
3. Bahasa Indonesia baku, sopan dan bernuansa islami jika berbentuk soal cerita (misal nama Ahmad, Umar, kurma, infak, masjid, santri).`;

  if (hasGeminiAccess()) {
    try {
      const models = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'];
      for (const model of models) {
        try {
          const res = await geminiGenerate(model, {
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.3
            }
          });

          if (res.ok) {
            const data = await res.json();
            const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            const cleaned = textResponse.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
            const parsed = JSON.parse(cleaned);

            if (Array.isArray(parsed) && parsed.length > 0) {
              return parsed.map((item: any, idx: number) => ({
                id: `ai_${lembaga.toLowerCase()}_${Date.now()}_${idx + 1}`,
                no: idx + 1,
                soal: String(item.soal || '').trim(),
                pilihan: {
                  A: String(item.pilihan?.A || 'A').trim(),
                  B: String(item.pilihan?.B || 'B').trim(),
                  C: String(item.pilihan?.C || 'C').trim(),
                  D: String(item.pilihan?.D || 'D').trim(),
                },
                kunci: (['A', 'B', 'C', 'D'].includes(item.kunci) ? item.kunci : 'A') as 'A' | 'B' | 'C' | 'D',
                pembahasan: String(item.pembahasan || '').trim()
              }));
            }
          }
        } catch (mErr) {
          console.warn(`Model ${model} gagal, coba fallback model lain:`, mErr);
        }
      }
    } catch (e) {
      console.error('Error memanggil Gemini API untuk soal SPMB:', e);
    }
  }

  // Fallback: Default randomized variations
  const defaults = getDefaultMathQuestions(lembaga);
  return defaults.map((q, idx) => ({
    ...q,
    id: `fallback_${lembaga.toLowerCase()}_${Date.now()}_${idx + 1}`,
    no: idx + 1
  }));
}
