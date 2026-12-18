import React, { useState } from 'react';
import { LaporanMusyrif } from '../types';
import { formatLaporanToText, copyToClipboard } from '../utils/formatter';
import { Copy, Check, Share2, Printer, Download, ExternalLink, X, FileText } from 'lucide-react';

interface Props {
  laporan: LaporanMusyrif;
  onClose?: () => void;
  isModal?: boolean;
}

export const ReportPreview: React.FC<Props> = ({ laporan, onClose, isModal = false }) => {
  const [copied, setCopied] = useState(false);

  const formattedText = formatLaporanToText(laporan, false);
  const waFormattedText = formatLaporanToText(laporan, true);

  const handleCopy = async () => {
    const success = await copyToClipboard(waFormattedText);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleOpenWhatsApp = () => {
    const encoded = encodeURIComponent(waFormattedText);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([formattedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan_Musyrif_${laporan.periode.replace(/\s+/g, '_') || 'Periode'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`flex flex-col bg-white ${isModal ? 'max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden' : 'rounded-xl border border-slate-200'}`}>
      {/* Header action bar */}
      <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-400" />
          <span className="font-bold text-sm tracking-wide">Pratinjau Dokumen Laporan</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            id="preview-copy-btn"
            onClick={handleCopy}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Tersalin!' : 'Salin Teks WA'}
          </button>

          <button
            type="button"
            id="preview-wa-btn"
            onClick={handleOpenWhatsApp}
            className="px-3 py-1.5 bg-emerald-800/80 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
            title="Buka WhatsApp"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kirim ke WA</span>
          </button>

          <button
            type="button"
            id="preview-print-btn"
            onClick={handlePrint}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors"
            title="Cetak Laporan"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cetak</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1 transition-colors"
            title="Unduh File Teks"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Document Sheet - Styled identically to the prompt's document structure */}
      <div className="p-6 md:p-10 overflow-y-auto bg-slate-50/50 flex justify-center">
        <div 
          id="printable-report-sheet"
          className="w-full max-w-2xl bg-white p-8 md:p-12 rounded-lg shadow-sm border border-slate-200/90 text-slate-800 font-sans leading-relaxed"
        >
          {/* Document Title (Matches screenshot) */}
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight mb-6">
            Laporan Koordinator Musyrif
          </h1>

          {/* Periode */}
          <div className="mb-6">
            <span className="font-bold text-slate-900">Periode:</span>{' '}
            <span className="text-slate-700 font-medium">
              {laporan.periode || '.....................'}
            </span>
            {laporan.namaKoordinator && (
              <div className="text-xs text-slate-500 mt-1">
                Koordinator: <span className="font-semibold text-slate-800">{laporan.namaKoordinator}</span>
                {laporan.asramaGedung && ` • ${laporan.asramaGedung}`}
              </div>
            )}
          </div>

          {/* 1. Kehadiran musyrif */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 mb-2">1. Kehadiran musyrif:</h2>
            <div className="text-slate-700 pl-4 whitespace-pre-line text-sm">
              {laporan.kehadiranMusyrifTeks ? (
                laporan.kehadiranMusyrifTeks
              ) : (
                <span className="text-slate-400 font-mono tracking-widest">.....................</span>
              )}
            </div>
            {laporan.kehadiranMusyrifDetail && laporan.kehadiranMusyrifDetail.length > 0 && (
              <div className="pl-4 mt-2.5 pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                <span className="font-semibold text-slate-700">Rincian Presensi:</span>
                {laporan.kehadiranMusyrifDetail.map((k) => (
                  <div key={k.staffId} className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span className="font-medium text-slate-800">{k.nama}</span>
                    <span className="text-slate-500">({k.peran})</span>:
                    <span className="font-semibold text-slate-700">{k.status}</span>
                    {k.keterangan && <span className="text-slate-500 italic">- {k.keterangan}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Pelanggaran santri */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 mb-2">2. Pelanggaran santri:</h2>
            {laporan.pelanggaranSantri && laporan.pelanggaranSantri.length > 0 ? (
              <div className="pl-4 space-y-4 text-sm">
                {laporan.pelanggaranSantri.map((item, idx) => (
                  <div key={item.id || idx} className="space-y-1">
                    {laporan.pelanggaranSantri.length > 1 && (
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                        [Santri {idx + 1}]
                      </div>
                    )}
                    <div className="flex items-start">
                      <span className="text-slate-900 font-bold mr-1.5">• Nama:</span>
                      <span className="text-slate-800 font-semibold">{item.namaSantri || '.....................'}</span>
                    </div>
                    <div className="flex items-start">
                      <span className="text-slate-900 font-bold mr-1.5">• Kelas:</span>
                      <span className="text-slate-800">{item.kelas || '.....................'}</span>
                    </div>
                    <div className="flex items-start">
                      <span className="text-slate-900 font-bold mr-1.5">• Pelanggaran:</span>
                      <span className="text-slate-800">
                        {item.pelanggaran || '.....................'}
                        {item.kategori && (
                          <span className="ml-1.5 text-xs px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-600">
                            {item.kategori}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-start">
                      <span className="text-slate-900 font-bold mr-1.5">• Tindakan:</span>
                      <span className="text-slate-800">{item.tindakan || '.....................'}</span>
                    </div>
                    <div className="flex items-start">
                      <span className="text-slate-900 font-bold mr-1.5">• Status:</span>
                      <span className="text-slate-800 font-medium">{item.status || '.....................'}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="pl-4 space-y-1 text-sm text-slate-400 font-mono tracking-wider">
                <div>• Nama: .....................</div>
                <div>• Kelas: .....................</div>
                <div>• Pelanggaran: .....................</div>
                <div>• Tindakan: .....................</div>
                <div>• Status: .....................</div>
              </div>
            )}
          </div>

          {/* 3. Santri yang perlu perhatian khusus */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 mb-2">3. Santri yang perlu perhatian khusus:</h2>
            <div className="text-slate-700 pl-4 whitespace-pre-line text-sm">
              {laporan.santriPerhatianKhususTeks ? (
                laporan.santriPerhatianKhususTeks
              ) : (
                <span className="text-slate-400 font-mono tracking-widest">.....................</span>
              )}
            </div>
          </div>

          {/* 4. Masalah asrama */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 mb-2">4. Masalah asrama:</h2>
            <div className="text-slate-700 pl-4 whitespace-pre-line text-sm">
              {laporan.masalahAsrama ? (
                laporan.masalahAsrama
              ) : (
                <span className="text-slate-400 font-mono tracking-widest">.....................</span>
              )}
            </div>
          </div>

          {/* 5. Evaluasi musyrif */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 mb-2">5. Evaluasi musyrif:</h2>
            <div className="text-slate-700 pl-4 whitespace-pre-line text-sm">
              {laporan.evaluasiMusyrifTeks ? (
                laporan.evaluasiMusyrifTeks
              ) : (
                <span className="text-slate-400 font-mono tracking-widest">.....................</span>
              )}
            </div>
          </div>

          {/* 6. Rekomendasi */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 mb-2">6. Rekomendasi:</h2>
            <div className="text-slate-700 pl-4 whitespace-pre-line text-sm">
              {laporan.rekomendasi ? (
                laporan.rekomendasi
              ) : (
                <span className="text-slate-400 font-mono tracking-widest">.....................</span>
              )}
            </div>
          </div>

          {/* Signature / Footer */}
          <div className="mt-12 pt-6 border-t border-slate-200 flex justify-between text-xs text-slate-500">
            <div>
              Dicetak pada: {new Date().toLocaleDateString('id-ID', { dateStyle: 'full' })}
            </div>
            <div className="text-right">
              <p>Koordinator Musyrif,</p>
              <p className="mt-10 font-bold text-slate-800 underline">
                {laporan.namaKoordinator || 'Ust. .....................'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
