import React from 'react';
import { LaporanMusyrif } from '../types';
import { formatLaporanToText, copyToClipboard } from '../utils/formatter';
import { History, Calendar, User, Eye, Trash2, Copy, Check, X, FileText, ArrowRight } from 'lucide-react';

interface Props {
  laporanList: LaporanMusyrif[];
  onLoadLaporan: (laporan: LaporanMusyrif) => void;
  onDeleteLaporan: (id: string) => void;
  onClose: () => void;
}

export const HistoryReportsModal: React.FC<Props> = ({
  laporanList,
  onLoadLaporan,
  onDeleteLaporan,
  onClose
}) => {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const handleCopy = async (lap: LaporanMusyrif) => {
    const text = formatLaporanToText(lap, true);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(lap.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold">Riwayat Laporan Musyrif</h2>
              <p className="text-xs text-slate-400">Arsip laporan berkala yang telah disimpan</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-3 flex-1 bg-slate-50/50">
          {laporanList.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <FileText className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-medium">Belum ada riwayat laporan tersimpan.</p>
            </div>
          ) : (
            laporanList.map((lap) => (
              <div
                key={lap.id}
                className="p-4 bg-white rounded-xl border border-slate-200 hover:border-emerald-300 hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">
                      Periode: {lap.periode || 'Tanpa Periode'}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
                      {lap.tanggal || '2026-09-20'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      {lap.namaKoordinator || 'Koordinator Musyrif'}
                    </span>
                    <span>•</span>
                    <span>{lap.pelanggaranSantri?.length || 0} Santri Pelanggar</span>
                    <span>•</span>
                    <span>{lap.asramaGedung || 'Semua Asrama'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => handleCopy(lap)}
                    className="p-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg text-xs font-medium flex items-center gap-1 border border-slate-200 transition-colors"
                    title="Salin Teks WhatsApp"
                  >
                    {copiedId === lap.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{copiedId === lap.id ? 'Tersalin' : 'Salin'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onLoadLaporan(lap);
                      onClose();
                    }}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Buka Laporan
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Hapus arsip laporan periode "${lap.periode}"?`)) {
                        onDeleteLaporan(lap.id);
                      }
                    }}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Hapus Laporan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
