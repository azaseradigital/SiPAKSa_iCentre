import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Printer, 
  Edit, 
  User, 
  Calendar, 
  Building, 
  CheckCircle,
  BookOpen,
  Award,
  Download,
  Loader2
} from 'lucide-react';
import { getTahfidzSupervisionById } from '../services/tahfidzSupervisionService';
import { 
  TahfidzSupervision, 
  getCategoryColor, 
  getStatusColor,
  getCategoryFromPercentage,
  getMaxScore,
  SUPERVISION_CATEGORIES 
} from '../types/tahfidzSupervision';
import { generateTahfidzSupervisionPDF } from '../utils/tahfidzSupervisionPdfGenerator';
import SupervisionGallery from '../components/SupervisionGallery';
import { useAuth } from '@/contexts/AuthContext';
import { isYayasanContext } from '@/components/SupervisionRoute';
import { useToast } from '@/components/ui/use-toast';

// Helper: Rekomendasi Kenaikan Golongan — KKM >= 70%
const getPromotionRecommendation = (percentage: number): string => {
  if (percentage >= 90) return '✅ Sangat Layak Naik Golongan — Pertahankan & Jadikan Teladan';
  if (percentage >= 70) return '✅ Layak Naik Golongan';
  if (percentage >= 60) return '⚠️ Perlu Peningkatan Sebelum Naik Golongan';
  if (percentage >= 40) return '❌ Belum Layak Naik Golongan — Butuh Pembinaan';
  if (percentage > 0)   return '❌ Tidak Layak — Perlu Pembinaan Intensif & Evaluasi Ulang';
  return 'Belum Dapat Ditentukan';
};

const getPromotionColor = (percentage: number): string => {
  if (percentage >= 70) return 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200';
  if (percentage >= 60) return 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200';
  if (percentage >= 40) return 'bg-orange-50 dark:bg-orange-950/30 border-orange-300 dark:border-orange-700 text-orange-800 dark:text-orange-200';
  if (percentage > 0)   return 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200';
  return 'bg-slate-50 dark:bg-slate-900/30 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400';
};

export const TahfidzSupervisionViewPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id } = useParams<{ id: string }>();
  const { role, position, roles, positions } = useAuth();
  const isYayasan = isYayasanContext(role, position, roles || [], positions || []);

  const [supervision, setSupervision] = useState<TahfidzSupervision | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Derived values — recalculated from items if Firestore fields are missing (old data compatibility)
  const effectiveCategory = (() => {
    if (!supervision) return '';
    if (supervision.category) return supervision.category;
    // Recalculate from items
    if (supervision.items && supervision.items.length > 0) {
      const totalScore = supervision.items.reduce((s, i) => s + (i.score || 0), 0);
      const maxScore = getMaxScore();
      const pct = Math.round((totalScore / maxScore) * 100);
      return getCategoryFromPercentage(pct);
    }
    return '';
  })();

  const effectivePercentage = (() => {
    if (!supervision) return 0;
    if (supervision.percentage && supervision.percentage > 0) return supervision.percentage;
    if (supervision.items && supervision.items.length > 0) {
      const totalScore = supervision.items.reduce((s, i) => s + (i.score || 0), 0);
      const maxScore = getMaxScore();
      return Math.round((totalScore / maxScore) * 100);
    }
    return 0;
  })();

  const effectiveTotalScore = (() => {
    if (!supervision) return 0;
    if (supervision.total_score && supervision.total_score > 0) return supervision.total_score;
    if (supervision.items && supervision.items.length > 0) {
      return supervision.items.reduce((s, i) => s + (i.score || 0), 0);
    }
    return 0;
  })();

  const effectiveMaxScore = (() => {
    if (!supervision) return getMaxScore();
    if (supervision.max_score && supervision.max_score > 0) return supervision.max_score;
    return getMaxScore();
  })();

  useEffect(() => {
    if (id) {
      loadData(id);
    }
  }, [id]);

  const loadData = async (supId: string) => {
    setLoading(true);
    try {
      const data = await getTahfidzSupervisionById(supId);
      setSupervision(data);
    } catch (error) {
      console.error('Error loading supervision detail:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!supervision) return;
    setExporting(true);
    try {
      await generateTahfidzSupervisionPDF(supervision);
    } catch (err) {
      console.error('Error generating PDF download:', err);
      toast({ title: 'Gagal mendownload PDF', description: 'Silakan gunakan tombol Cetak / Print.', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (!supervision) {
    return (
      <div className="min-h-[60vh] text-center">
        <p className="text-slate-500">Data supervisi tidak ditemukan.</p>
        <button
          onClick={() => navigate('/tahfidz-supervision')}
          className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold"
        >
          Kembali ke Daftar Supervisi
        </button>
      </div>
    );
  }

  const calculatedScore = effectiveMaxScore > 0
    ? (() => {
        const val = (effectiveTotalScore / effectiveMaxScore) * 100;
        return val % 1 === 0 ? val.toFixed(0) : val.toFixed(2);
      })()
    : '0';

  return (
    <div className="text-slate-800 dark:text-slate-100 print:bg-white print:p-0 print:text-black">
      {/* Top Action Bar (hidden when printing) */}
      <div className="flex items-center justify-between gap-4 mb-6 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/tahfidz-supervision')}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold">Laporan Detail Supervisi Guru Tahfidz</h1>
            <p className="text-xs text-slate-500">ID: {supervision.id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isYayasan && (
            <button
              onClick={() => navigate(`/tahfidz-supervision/edit/${supervision.id}`)}
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-bold transition"
            >
              <Edit className="w-4 h-4" />
              Edit
            </button>
          )}

          <button
            disabled={exporting}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md transition"
          >
            {exporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Mengeksport PDF...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download PDF
              </>
            )}
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-600 transition"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* Printable Report Document Card */}
      <div id="supervision-report-document" className="bg-white dark:bg-slate-800 rounded-2xl p-6 md:p-8 shadow-sm border border-slate-200 dark:border-slate-700 max-w-4xl mx-auto print:shadow-none print:border-none print:p-0">
        
        {/* Document Header / Kop */}
        <div className="text-center border-b-2 border-slate-900 dark:border-slate-100 pb-5 mb-6 print:border-black">
          <h2 className="text-lg md:text-xl font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-400 print:text-black">
            PONPES IC AT-TAUHID BANGKA BELITUNG
          </h2>
          <h3 className="text-sm font-bold uppercase mt-0.5 text-slate-700 dark:text-slate-300 print:text-black">
            BIDANG TAHFIZH AL-QUR'AN
          </h3>
          <h4 className="text-base md:text-lg font-extrabold uppercase mt-2 text-emerald-950 dark:text-emerald-200 print:text-black">
            LAPORAN EVALUASI & SUPERVISI GURU TAHFIDZ AL-QUR'AN
          </h4>
          <p className="text-xs text-slate-500 print:text-gray-600 mt-1">
            Tahun Ajaran {supervision.year} — Periode: {supervision.period}
          </p>
        </div>

        {/* Metadata Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl mb-6 border border-slate-200 dark:border-slate-700 print:bg-gray-50 print:border-gray-300">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Nama Guru</span>
            <span className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
              <User className="w-4 h-4 text-emerald-600 print:hidden" />
              {supervision.teacher_name}
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 font-semibold block">Lembaga / Unit</span>
            <span className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
              <Building className="w-4 h-4 text-emerald-600 print:hidden" />
              {supervision.institution || 'SMAITA'}
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 font-semibold block">Tanggal Pengamatan</span>
            <span className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
              <Calendar className="w-4 h-4 text-emerald-600 print:hidden" />
              {supervision.supervision_date}
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 font-semibold block">Status Berkas</span>
            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase mt-1 ${getStatusColor(supervision.status)}`}>
              {supervision.status}
            </span>
          </div>
        </div>

        {/* Score Highlight Box */}
        <div className="flex items-center justify-between p-6 bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl mb-4 print:bg-none print:text-black print:border print:border-black">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-200 print:text-gray-600">Hasil Akhir Evaluasi</p>
            <h4 className="text-3xl font-extrabold mt-0.5">
              {calculatedScore}
            </h4>
          </div>

          <div className="text-right">
            <span className="text-xs uppercase tracking-wider text-emerald-200 print:text-gray-600 block mb-1">Predikat Kinerja</span>
            <span className={`inline-flex items-center justify-center px-4 py-1 bg-white font-black rounded-xl text-base shadow-md print:border print:border-black leading-none ${
              effectiveCategory === 'Mumtaz' ? 'text-emerald-700' :
              effectiveCategory === 'Jayyid Jiddan' ? 'text-blue-700' :
              effectiveCategory === 'Jayyid' ? 'text-amber-700' :
              effectiveCategory === 'Maqbul' ? 'text-orange-700' : 'text-rose-700'
            }`}>
              {effectiveCategory || '-'}
            </span>
          </div>
        </div>

        {/* Rekomendasi Kenaikan Golongan */}
        <div className={`mb-6 p-4 rounded-xl border-2 flex items-center gap-4 ${getPromotionColor(effectivePercentage)}`}>
          <Award className="w-7 h-7 flex-shrink-0" />
          <div>
            <p className="text-xs font-semibold opacity-75 mb-0.5">Rekomendasi Kenaikan Golongan</p>
            <p className="text-base font-bold">{getPromotionRecommendation(effectivePercentage)}</p>
          </div>
        </div>

        {/* Detailed Items Breakdown per Category */}
        <div className="space-y-6 mb-8">
          <h4 className="font-bold text-base border-b pb-2 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-600 print:hidden" />
            Rincian Nilai Kategori Supervisi
          </h4>

          {(() => {
            if (supervision.items && supervision.items.length > 0) {
              const catMap = new Map<number, { number: number; name: string; items: typeof supervision.items }>();
              supervision.items.forEach(item => {
                const cNum = item.category_number || 1;
                if (!catMap.has(cNum)) {
                  catMap.set(cNum, {
                    number: cNum,
                    name: item.category_name || `Kategori ${cNum}`,
                    items: []
                  });
                }
                catMap.get(cNum)!.items.push(item);
              });

              return Array.from(catMap.values()).map(cat => (
                <div key={cat.number} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden print:border-gray-300">
                  <div className="bg-slate-100 dark:bg-slate-900 px-4 py-2 border-b border-slate-200 dark:border-slate-700 font-bold text-xs uppercase text-slate-700 dark:text-slate-300 print:bg-gray-100">
                    Kategori {cat.number}: {cat.name}
                  </div>

                  <div className="p-3 divide-y divide-slate-100 dark:divide-slate-800">
                    {cat.items.map((item, idx) => (
                      <div key={item.indicator_number || idx} className="py-2 flex items-center justify-between text-xs gap-4">
                        <div className="flex-1">
                          <span className="font-medium">{item.indicator_number}. {item.indicator_text}</span>
                          {item.notes && (
                            <p className="text-slate-400 dark:text-slate-500 italic mt-0.5">Catatan: {item.notes}</p>
                          )}
                        </div>
                        <span className="inline-flex items-center justify-center font-bold px-3 py-1 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0 print:bg-none print:border-gray-300">
                          Skor: {item.score} / 5
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ));
            }

            return SUPERVISION_CATEGORIES.map(category => (
              <div key={category.number} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden print:border-gray-300">
                <div className="bg-slate-100 dark:bg-slate-900 px-4 py-2 border-b border-slate-200 dark:border-slate-700 font-bold text-xs uppercase text-slate-700 dark:text-slate-300 print:bg-gray-100">
                  Kategori {category.number}: {category.name}
                </div>

                <div className="p-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {category.indicators.map(indicator => (
                    <div key={indicator.number} className="py-2 flex items-center justify-between text-xs gap-4">
                      <div className="flex-1">
                        <span className="font-medium">{indicator.number}. {indicator.text}</span>
                      </div>
                      <span className="inline-flex items-center justify-center font-bold px-3 py-1 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0 print:bg-none print:border-gray-300">
                        Skor: - / 5
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ));
          })()}
        </div>

        {/* Strengths, Weaknesses, Recommendations, Action Plan */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 mt-6">
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-800">
            <h5 className="font-bold text-xs uppercase text-emerald-700 dark:text-emerald-300 mb-2">✅ Kelebihan Utama Guru (Strengths)</h5>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.strengths || '-'}</p>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-800">
            <h5 className="font-bold text-xs uppercase text-amber-700 dark:text-amber-300 mb-2">⚠️ Hal yang Perlu Diperbaiki (Weaknesses)</h5>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.weaknesses || '-'}</p>
          </div>

          <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-xl border border-blue-200 dark:border-blue-800">
            <h5 className="font-bold text-xs uppercase text-blue-700 dark:text-blue-300 mb-2">💡 Rekomendasi</h5>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.recommendations || '-'}</p>
          </div>

          <div className="p-4 bg-purple-50 dark:bg-purple-950/20 rounded-xl border border-purple-200 dark:border-purple-800">
            <h5 className="font-bold text-xs uppercase text-purple-700 dark:text-purple-300 mb-2">📋 Rencana Tindak Lanjut (Action Plan)</h5>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.action_plan || '-'}</p>
          </div>
        </div>

        {supervision.notes && (
          <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 mb-6">
            <h5 className="font-bold text-xs uppercase text-slate-500 mb-2">📝 Catatan Tambahan</h5>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.notes}</p>
          </div>
        )}

        {/* MASUKAN DAN SARAN UNTUK PEMBINAAN HALAQAH TAHFIZH */}
        {(supervision.student_feedback || supervision.parent_feedback || supervision.principal_feedback || supervision.student_rating || supervision.parent_rating || supervision.principal_rating) && (
          <div className="mb-8 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <h5 className="font-bold text-xs uppercase text-slate-700 dark:text-slate-200 border-b pb-2 flex items-center justify-between">
              <span>MASUKAN DAN SARAN UNTUK PEMBINAAN HALAQAH TAHFIZH</span>
            </h5>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Santri */}
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-emerald-200 dark:border-slate-700">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">👦 1. Santri (Observasi)</span>
                  {supervision.student_rating && (
                    <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 font-bold text-[10px] rounded-md">
                      Skor: {supervision.student_rating} / 5 ★
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap mt-1">
                  {supervision.student_feedback || '-'}
                </p>
              </div>

              {/* Ortu */}
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-sky-200 dark:border-slate-700">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-sky-700 dark:text-sky-300">👨‍👩‍👧 2. Orang Tua (WA)</span>
                  {supervision.parent_rating && (
                    <span className="px-2 py-0.5 bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-200 font-bold text-[10px] rounded-md">
                      Skor: {supervision.parent_rating} / 5 ★
                    </span>
                  )}
                </div>
                {supervision.parent_phone && (
                  <p className="text-[10px] text-slate-400 font-mono mb-1">No WA: {supervision.parent_phone}</p>
                )}
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap mt-1">
                  {supervision.parent_feedback || '-'}
                </p>
              </div>

              {/* Kepsek */}
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-purple-200 dark:border-slate-700">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-300">🏫 3. Kepala Sekolah</span>
                  {supervision.principal_rating && (
                    <span className="px-2 py-0.5 bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 font-bold text-[10px] rounded-md">
                      Skor: {supervision.principal_rating} / 5 ★
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap mt-1">
                  {supervision.principal_feedback || '-'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Dokumentasi Foto Supervisi */}
        {supervision.documentation_photos && supervision.documentation_photos.length > 0 && (
          <div className="mb-8 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
            <h5 className="font-bold text-xs uppercase text-slate-500 border-b pb-2 mb-4">📸 Dokumentasi Foto Supervisi</h5>
            <SupervisionGallery photos={supervision.documentation_photos} readOnly={true} />
          </div>
        )}

        {/* Signatures Footer */}
        <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-700 grid grid-cols-2 text-center text-xs">
          <div>
            <p className="text-slate-500 font-semibold mb-12">Supervisor Tahfidz / Observer</p>
            <p className="font-bold text-slate-900 dark:text-slate-100">( ____________________ )</p>
          </div>

          <div>
            <p className="text-slate-500 font-semibold mb-12">Guru Tahfidz Ter-evaluasi</p>
            <p className="font-bold text-slate-900 dark:text-slate-100">( {supervision.teacher_name} )</p>
          </div>
        </div>

      </div>
    </div>
  );
};

export default TahfidzSupervisionViewPage;
