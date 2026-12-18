import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { PetunjukFormat } from '@/utils/formatLoginSantri';

const WARNA: Record<PetunjukFormat['nada'], string> = {
  netral: '#64748b',
  valid: '#34d399',
  peringatan: '#fbbf24',
};

export function FormatHint({ petunjuk, style }: { petunjuk: PetunjukFormat; style?: React.CSSProperties }) {
  const warna = WARNA[petunjuk.nada];
  return (
    <p
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 5,
        fontSize: 10.5,
        lineHeight: 1.45,
        margin: '6px 2px 0',
        color: warna,
        ...style,
      }}
    >
      {petunjuk.nada === 'valid' && <CheckCircle2 size={12} style={{ flexShrink: 0, marginTop: 1 }} />}
      {petunjuk.nada === 'peringatan' && <AlertCircle size={12} style={{ flexShrink: 0, marginTop: 1 }} />}
      <span>{petunjuk.pesan}</span>
    </p>
  );
}
