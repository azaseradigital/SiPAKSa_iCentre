import React, { useState } from 'react';
import { Sparkles, X, Copy, Check, RefreshCw } from 'lucide-react';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyText?: (text: string) => void;
  initialContextText?: string;
  mode?: 'refine' | 'analyze' | 'generate';
}

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  isOpen,
  onClose,
  onApplyText,
  initialContextText = '',
  mode = 'refine'
}) => {
  const [inputText, setInputText] = useState(initialContextText);
  const [resultText, setResultText] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleRunAI = async () => {
    if (!inputText.trim()) return;
    setLoading(true);

    try {
      // Simulation of AI refinement / smart analysis
      await new Promise(res => setTimeout(res, 1200));

      if (mode === 'refine') {
        setResultText(
          `[Narasi Resmi & Profesional]\n\n` +
          `Berdasarkan pelaksanaan kegiatan tersebut, telah terlaksana dengan lancar dan sesuai standar operasional lembaga. ` +
          `Program ini memberikan dampak positif signifikan terhadap pembentukan karakter santri serta peningkatan efektivitas KBM. ` +
          `Selanjutnya, direkomendasikan pemantauan berkala guna mempertahankan konsistensi capaian.`
        );
      } else if (mode === 'analyze') {
        setResultText(
          `[Hasil Analisis & Rekomendasi AI]\n\n` +
          `1. Kekuatan: Keterlibatan tim pendamping sudah optimal.\n` +
          `2. Catatan Evaluasi: Perlu koordinasi lebih awal terkait persiapan fasilitas pendukung.\n` +
          `3. Rekomendasi Tindak Lanjut: Mengagendakan rapat bulanan rutin sebelum pelaksanaan event berikutnya.`
        );
      } else {
        setResultText(
          `[Rancangan Program Kerja]\n\n` +
          `• Target: Peningkatan kualitas hafalan santri sebesar 15%.\n` +
          `• Strategi: Penambahan sesi talaqqi harian dan muraja'ah bersama musyrif.`
        );
      }
    } catch (error) {
      console.error('AI Error:', error);
      setResultText('Gagal menghubungkan dengan asisten AI. Silakan coba beberapa saat lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(resultText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    if (onApplyText && resultText) {
      onApplyText(resultText);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 max-w-xl w-full shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700 mb-4">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold">
            <Sparkles className="w-5 h-5" />
            <span>Asisten AI Giat-Lapor</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              {mode === 'refine' ? 'Teks Asli / Draf Narasi Laporan' : 'Konstruksi Poin Catatan'}
            </label>
            <textarea
              rows={3}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder="Tuliskan draf poin-poin kegiatan atau laporan Anda di sini..."
              className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              disabled={loading || !inputText.trim()}
              onClick={handleRunAI}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md transition disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? 'Memproses dengan AI...' : 'Proses Narasi AI'}
            </button>
          </div>

          {resultText && (
            <div className="bg-emerald-50/60 dark:bg-emerald-950/40 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">Hasil Rekomendasi AI</span>
                <button
                  onClick={handleCopy}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 inline-flex items-center gap-1"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Tercopy' : 'Copy'}
                </button>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{resultText}</p>

              {onApplyText && (
                <div className="pt-2 text-right">
                  <button
                    onClick={handleApply}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition"
                  >
                    Gunakan Teks Ini
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIAssistantModal;
