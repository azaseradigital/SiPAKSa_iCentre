import { geminiGenerate } from './geminiClient';
import {
  MODEL_TRANSKRIPSI_PAPAN,
  ambilTeksDariResponsGemini,
  bersihkanTranskripsi,
  buatPayloadTranskripsiPapan,
  pesanGalatAiPapan,
} from '@/utils/papanTulisAi';

/**
 * Kirim gambar tulisan tangan ke Gemini (lewat Worker SiPAKSa / kunci sendiri)
 * dan kembalikan transkripsinya sebagai teks biasa.
 */
export async function konversiTulisanTanganKeTeks(
  dataBase64: string,
  mimeType = 'image/jpeg',
): Promise<string> {
  if (!dataBase64) throw new Error('Gambar tulisan kosong.');
  const payload = buatPayloadTranskripsiPapan(dataBase64, mimeType);
  let galatTerakhir = 'Gagal mengubah tulisan tangan menjadi teks.';

  for (const model of MODEL_TRANSKRIPSI_PAPAN) {
    try {
      const res = await geminiGenerate(model, payload);
      if (!res.ok) {
        galatTerakhir = pesanGalatAiPapan(res.status);
        if (res.status === 401 || res.status === 403 || res.status === 503) break;
        continue;
      }
      const data = await res.json();
      const teks = bersihkanTranskripsi(ambilTeksDariResponsGemini(data));
      if (teks) return teks;
      galatTerakhir = 'Tulisan pada papan tidak terbaca oleh AI.';
    } catch (e) {
      galatTerakhir = e instanceof Error && e.message
        ? e.message
        : 'Tidak dapat menghubungi layanan AI.';
    }
  }

  throw new Error(galatTerakhir);
}
