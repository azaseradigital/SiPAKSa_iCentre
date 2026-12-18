import React, { useState } from 'react';
import { LaporanMusyrif } from '../types';
import { formatLaporanToText, copyToClipboard } from '../utils/formatter';
import { Copy, Check, Share2, Printer, Download, X, FileText, CheckCircle2 } from 'lucide-react';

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
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([formattedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan_Musyrif_${(laporan.periode || 'Periode').replace(/\s+/g, '_')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`flex flex-col bg-white dark:bg-card ${isModal ? 'max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 dark:border-border overflow-hidden' : 'rounded-xl border border-slate-200 dark:border-border'}`}>
      {/* Header action bar */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-muted text-foreground border-b border-border">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span className="font-bold text-xs sm:text-sm tracking-wide">Pratinjau Dokumen & WA</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            id="preview-copy-btn"
            onClick={handleCopy}
            className="px-2.5 sm:px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Tersalin!' : 'Salin WA'}</span>
          </button>

          <button
            type="button"
            id="preview-wa-btn"
            onClick={handleOpenWhatsApp}
            className="px-2.5 sm:px-3 py-1.5 bg-emerald-800/80 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
            title="Buka WhatsApp"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kirim ke WA</span>
          </button>

          <button
            type="button"
            id="preview-print-btn"
            onClick={handlePrint}
            className="px-2.5 py-1.5 bg-background hover:bg-muted text-foreground border border-border text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors"
            title="Cetak Laporan"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Cetak</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="p-1.5 bg-background hover:bg-muted text-foreground border border-border text-xs font-medium rounded-lg flex items-center justify-center transition-colors"
            title="Unduh File Teks"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-background transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Document Sheet */}
      <div className="p-3 sm:p-6 md:p-8 overflow-y-auto bg-slate-100/70 dark:bg-muted flex justify-center">
        <div 
          id="printable-report-sheet"
          className="w-full max-w-2xl bg-white dark:bg-card p-5 sm:p-8 md:p-10 rounded-xl shadow-xs border border-slate-200/90 dark:border-border text-slate-800 dark:text-slate-100 font-sans leading-relaxed text-sm"
        >
          {/* Document Title */}
          <div className="pb-4 mb-5 border-b border-slate-200 dark:border-border">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              Laporan Koordinator Musyrif
            </h1>
            <div className="mt-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              <span className="font-bold text-slate-900 dark:text-slate-50">Periode:</span>{' '}
              <span className="font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800">
                {laporan.periode || '.....................'}
              </span>
            </div>
            {laporan.namaKoordinator && (
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 flex flex-wrap items-center gap-1.5">
                <span>Koordinator:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{laporan.namaKoordinator}</span>
                {laporan.asramaGedung && (
                  <span className="text-[11px] font-medium bg-slate-100 dark:bg-muted px-2 py-0.5 rounded text-slate-700 dark:text-slate-200">
                    {laporan.asramaGedung}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 1. Kehadiran musyrif */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base mb-2">1. Kehadiran musyrif:</h2>
            <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line text-xs sm:text-sm pl-2 sm:pl-3">
              {laporan.kehadiranMusyrifTeks ? (
                laporan.kehadiranMusyrifTeks
              ) : (
                <span className="text-slate-600 dark:text-slate-300 font-mono tracking-widest">• Belum diisi ringkasan kehadiran</span>
              )}
            </div>

            {/* Rincian Presensi Cards - Clean & Responsive Layout */}
            {laporan.kehadiranMusyrifDetail && laporan.kehadiranMusyrifDetail.length > 0 && (
              <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-border space-y-2">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider pl-1">
                  Rincian Presensi Musyrif:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {laporan.kehadiranMusyrifDetail.map((k) => {
                    const statusBadgeColor =
                      k.status === 'Hadir' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' :
                      k.status === 'Izin' ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' :
                      k.status === 'Sakit' ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' :
                      k.status === 'Tugas Luar' ? 'bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' :
                      'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';

                    const dormText = k.asrama
                      ? (k.asrama.toLowerCase().startsWith('asrama') ? k.asrama : `Asrama ${k.asrama}`)
                      : (k.peran && !k.peran.toLowerCase().includes('musyrif asrama') ? k.peran : '');

                    return (
                      <div
                        key={k.staffId || k.nama}
                        className="bg-slate-50 dark:bg-muted/50 border border-slate-200/80 dark:border-border rounded-lg p-2.5 flex flex-col justify-between gap-1 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 dark:text-slate-100 text-xs sm:text-sm truncate">
                              {k.nama}
                            </div>
                            {dormText && (
                              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 truncate mt-0.5">
                                {dormText}
                              </div>
                            )}
                          </div>
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] border shrink-0 ${statusBadgeColor}`}>
                            {k.status}
                          </span>
                        </div>
                        {k.keterangan && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 italic mt-0.5 pt-1 border-t border-slate-200/60 dark:border-border">
                            "{k.keterangan}"
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Pelanggaran santri */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base mb-2">2. Pelanggaran santri:</h2>
            {laporan.pelanggaranSantri && laporan.pelanggaranSantri.length > 0 ? (
              <div className="space-y-3 pl-1">
                {laporan.pelanggaranSantri.map((item, idx) => (
                  <div key={item.id || idx} className="p-3 bg-slate-50 dark:bg-muted/50 border border-slate-200 dark:border-border rounded-lg space-y-1.5 text-xs sm:text-sm">
                    {laporan.pelanggaranSantri.length > 1 && (
                      <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                        Santri #{idx + 1}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="font-bold text-slate-900 dark:text-slate-50 text-sm">
                        {item.namaSantri || '.....................'}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-card px-2 py-0.5 rounded border border-slate-200 dark:border-border font-medium">
                        {item.kelas || '-'}
                      </div>
                    </div>

                    <div className="text-slate-800 dark:text-slate-100 pt-1 border-t border-slate-200/70 dark:border-border">
                      <span className="font-bold text-slate-700 dark:text-slate-200">Pelanggaran:</span> {item.pelanggaran || '-'}
                      {item.points ? (
                        <span className="ml-1.5 text-[11px] font-bold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800">
                          +{item.points} Poin
                        </span>
                      ) : null}
                    </div>

                    <div className="text-slate-700 dark:text-slate-200 text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-200">Tindakan:</span> {item.tindakan || '-'}
                    </div>

                    <div className="text-slate-700 dark:text-slate-200 text-xs flex items-center gap-1.5">
                      <span className="font-bold text-slate-700 dark:text-slate-200">Status:</span>
                      <span className="font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded text-[11px] border border-emerald-200 dark:border-emerald-800">
                        {item.status || 'Selesai'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-slate-600 dark:text-slate-300 italic text-xs sm:text-sm pl-2 sm:pl-3">
                • Nihil (Tidak ada pelanggaran tercatat)
              </div>
            )}
          </div>

          {/* 3. Santri yang perlu perhatian khusus */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base mb-2">3. Santri yang perlu perhatian khusus:</h2>
            <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line text-xs sm:text-sm pl-2 sm:pl-3">
              {laporan.santriPerhatianKhususTeks ? (
                laporan.santriPerhatianKhususTeks
              ) : (
                <span className="text-slate-600 dark:text-slate-300 italic">• Seluruh santri dalam keadaan aman, tertib, dan sehat.</span>
              )}
            </div>
          </div>

          {/* 4. Masalah asrama */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base mb-2">4. Masalah asrama:</h2>
            <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line text-xs sm:text-sm pl-2 sm:pl-3">
              {laporan.masalahAsrama ? (
                laporan.masalahAsrama
              ) : (
                <span className="text-slate-600 dark:text-slate-300 italic">• Tidak ada kendala fasilitas atau dinamika asrama yang mendesak.</span>
              )}
            </div>
          </div>

          {/* 5. Evaluasi musyrif */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base mb-2">5. Evaluasi musyrif:</h2>
            <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line text-xs sm:text-sm pl-2 sm:pl-3">
              {laporan.evaluasiMusyrifTeks ? (
                laporan.evaluasiMusyrifTeks
              ) : (
                <span className="text-slate-600 dark:text-slate-300 italic">• Koordinasi antarmusyrif berjalan kondusif dan pendampingan santri terlaksana baik.</span>
              )}
            </div>
          </div>

          {/* 6. Rekomendasi */}
          <div className="mb-6">
            <h2 className="font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base mb-2">6. Rekomendasi:</h2>
            <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line text-xs sm:text-sm pl-2 sm:pl-3">
              {laporan.rekomendasi ? (
                laporan.rekomendasi
              ) : (
                <span className="text-slate-600 dark:text-slate-300 italic">• Tetap pertahankan kedisiplinan dan mutabaah yaumiyah santri.</span>
              )}
            </div>
          </div>

          {/* Signature / Footer */}
          <div className="mt-8 pt-4 border-t border-slate-200 dark:border-border flex justify-between text-xs text-slate-600 dark:text-slate-300">
            <div>
              Dicetak pada: {new Date().toLocaleDateString('id-ID', { dateStyle: 'full' })}
            </div>
            <div className="text-right">
              <p>Koordinator Musyrif,</p>
              <p className="mt-8 font-bold text-slate-800 dark:text-slate-100 underline">
                {laporan.namaKoordinator || 'Ust. .....................'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
