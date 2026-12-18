import React from 'react';
import { TEMPLATE_REKOMENDASI } from '../data/initialData';
import { Lightbulb, Plus, Sparkles } from 'lucide-react';

interface Props {
  textValue: string;
  onTextChange: (text: string) => void;
}

export const RekomendasiSection: React.FC<Props> = ({
  textValue,
  onTextChange
}) => {
  const handleAddTemplate = (tpl: string) => {
    const updated = textValue.trim() ? `${textValue.trim()}\n- ${tpl}` : `- ${tpl}`;
    onTextChange(updated);
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-teal-100 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 font-bold text-sm">
            6
          </span>
          <div>
            <h2 className="text-lg font-bold text-foreground">Rekomendasi:</h2>
            <p className="text-xs text-muted-foreground">Saran kebijakan untuk Mudir, Kesiswaan, atau Pengasuhan Pondok</p>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {/* Quick chips */}
        <div>
          <div className="flex items-center gap-1.5 mb-1.5 text-xs text-muted-foreground">
            <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Pilihan Cepat Rekomendasi (Klik untuk menambahkan):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_REKOMENDASI.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAddTemplate(item)}
                className="text-[11px] text-left px-2.5 py-1 bg-muted hover:bg-teal-50 dark:hover:bg-teal-500/10 hover:text-teal-700 dark:hover:text-teal-300 hover:border-teal-200 dark:hover:border-teal-500/30 border border-border rounded-lg text-foreground transition-colors"
              >
                + {item.length > 55 ? item.substring(0, 52) + '...' : item}
              </button>
            ))}
          </div>
        </div>

        <div>
          <textarea
            id="rekomendasi-text"
            rows={3}
            value={textValue}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Tuliskan rekomendasi tindak lanjut bagi pihak pimpinan pondok pesantren..."
            className="w-full p-3 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-colors"
          />
        </div>
      </div>
    </div>
  );
};
