import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onClose: () => void;
}

export default function KonfirmasiModal({
  open, title, description, confirmLabel, tone = 'danger', onConfirm, onClose,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-xl border border-slate-100">
        <div className="flex items-center gap-3 mb-4">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            tone === 'danger' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
          }`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-lg text-slate-800">{title}</h3>
        </div>
        <div className="text-slate-600 text-sm mb-6">{description}</div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} className="rounded-xl hover:bg-slate-100">
            Batal
          </Button>
          <Button
            onClick={onConfirm}
            className={`rounded-xl text-white ${
              tone === 'danger' ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
