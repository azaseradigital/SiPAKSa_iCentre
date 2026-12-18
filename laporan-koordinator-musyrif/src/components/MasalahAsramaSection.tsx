import React from 'react';
import { TEMPLATE_MASALAH_ASRAMA } from '../data/initialData';
import { Building2, Plus, Sparkles } from 'lucide-react';

interface Props {
  textValue: string;
  onTextChange: (text: string) => void;
}

export const MasalahAsramaSection: React.FC<Props> = ({
  textValue,
  onTextChange
}) => {
  const handleAddTemplate = (tpl: string) => {
    const updated = textValue.trim() ? `${textValue.trim()}\n- ${tpl}` : `- ${tpl}`;
    onTextChange(updated);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-100 text-blue-800 font-bold text-sm">
            4
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Masalah asrama:</h2>
            <p className="text-xs text-slate-500">Fasilitas air, listrik, kebersihan, ranjang, ketertiban gedung</p>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {/* Quick chips */}
        <div>
          <div className="flex items-center gap-1.5 mb-1.5 text-xs text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Pilihan Cepat Masalah Umum Asrama (Klik untuk menambahkan):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_MASALAH_ASRAMA.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAddTemplate(item)}
                className="text-[11px] text-left px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 border border-slate-200 rounded-lg text-slate-700 transition-colors"
              >
                + {item.length > 55 ? item.substring(0, 52) + '...' : item}
              </button>
            ))}
          </div>
        </div>

        <div>
          <textarea
            id="masalah-asrama-text"
            rows={3}
            value={textValue}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Tuliskan kendala sarana, fasilitas kamar mandi, air, listrik, atau dinamika asrama..."
            className="w-full p-3 text-sm text-slate-800 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
          />
        </div>
      </div>
    </div>
  );
};
