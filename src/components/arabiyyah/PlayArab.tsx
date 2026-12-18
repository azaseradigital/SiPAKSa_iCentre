/**
 * PlayArab.tsx
 * Tombol putar teks Arab. Audio AI dibuat lewat proxy Worker (`arabicTts`);
 * bila model TTS tidak tersedia, otomatis jatuh ke suara peramban.
 */

import { useEffect, useRef, useState } from 'react';
import { Loader2, Volume2 } from 'lucide-react';
import { playArabicSpeech, stopArabicPlayback, type ArabicVoice, type StatusAudio } from '@/services/arabicTts';

interface Props {
  text: string;
  voice: ArabicVoice;
  /** 'ikon' = tombol bulat kecil, 'teks' = tombol berlabel. */
  variant?: 'ikon' | 'teks';
  className?: string;
}

export default function PlayArab({ text, voice, variant = 'ikon', className = '' }: Props) {
  const [main, setMain] = useState(false);
  const [sumber, setSumber] = useState<StatusAudio | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      stopArabicPlayback();
    };
  }, []);

  const putar = async () => {
    if (main) {
      stopArabicPlayback();
      setMain(false);
      return;
    }
    setMain(true);
    const hasil = await playArabicSpeech(text, voice, () => {
      if (mountedRef.current) setMain(false);
    });
    setSumber(hasil);
  };

  const gaya = variant === 'ikon'
    ? 'h-9 w-9 rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
    : 'h-9 gap-2 rounded-full bg-emerald-50 px-4 text-xs font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-100';

  return (
    <button
      type="button"
      onClick={putar}
      title={
        !sumber ? 'Dengarkan'
          : sumber.sumber === 'gemini' ? `Audio AI (Gemini TTS) — ${sumber.alasan}`
          : `Suara peramban — ${sumber.alasan}`
      }
      className={`inline-flex shrink-0 items-center justify-center transition-colors ${gaya} ${className}`}
    >
      {main
        ? <Loader2 size={16} className="animate-spin" />
        : <Volume2 size={16} />}
      {variant === 'teks' && <span>Dengar</span>}
    </button>
  );
}
