import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Download, 
  Edit3, 
  User, 
  Calendar, 
  Award, 
  CheckCircle2, 
  Clock, 
  BookOpen, 
  Users, 
  Building2 
} from 'lucide-react';
import { 
  GeneralSupervision, 
  GENERAL_SUPERVISION_CATEGORIES, 
  getGeneralCategoryColor,
  isCategoryActiveForPosition,
  isIndicatorActiveForPosition
} from '../types/generalSupervision';
import { getGeneralSupervisionById } from '../services/generalSupervisionService';
import { generateGeneralSupervisionPDF } from '../utils/generalSupervisionPdfGenerator';
import SupervisionGallery from '../components/SupervisionGallery';
import { useAuth } from '@/contexts/AuthContext';
import { isYayasanContext } from '@/components/SupervisionRoute';

export const GeneralSupervisionViewPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { role, position, roles, positions } = useAuth();
  const isYayasan = isYayasanContext(role, position, roles || [], positions || []);

  const [loading, setLoading] = useState(true);
  const [supervision, setSupervision] = useState<GeneralSupervision | null>(null);

  useEffect(() => {
    if (id) loadSupervision();
  }, [id]);

  const loadSupervision = async () => {
    setLoading(true);
    try {
      if (id) {
        const data = await getGeneralSupervisionById(id);
        setSupervision(data);
      }
    } catch (error) {
      console.error('Error loading supervision:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-400">Memuat detail laporan supervisi...</div>;
  }

  if (!supervision) {
    return (
      <div className="p-12 text-center space-y-4">
        <p className="text-sm font-bold text-slate-600 dark:text-slate-400">Berkas supervisi tidak ditemukan.</p>
        <button onClick={() => navigate('/general-supervision')} className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold">
          Kembali ke Daftar Supervisi
        </button>
      </div>
    );
  }

  const calculatedScore = supervision.max_score > 0
    ? (() => {
        const val = (supervision.total_score / supervision.max_score) * 100;
        return val % 1 === 0 ? val.toFixed(0) : val.toFixed(2);
      })()
    : '0';

  const institutionUpper = (supervision.institution || '').toUpperCase();
  const kepsekTitle = institutionUpper.includes('SD')
    ? 'Kepala SDITA At-Tauhid'
    : institutionUpper.includes('SMA')
    ? 'Kepala SMAITA At-Tauhid'
    : institutionUpper.includes('MTA')
    ? 'Rais MTA At-Tauhid'
    : 'Kepala SMPITA At Tauhid';

  const kepsekDefaultName = institutionUpper.includes('SD')
    ? 'Subrian Muji Putra, S.Pd'
    : institutionUpper.includes('SMA')
    ? 'Delly Arhadath, S.Pd'
    : institutionUpper.includes('MTA')
    ? 'Azali'
    : 'Meditoma, S.Pd';

  const mudirName = supervision.mudir_name || 'Ali Agustian Bahri, S.Pt., Lc.';
  const kepsekName = supervision.headmaster_name || kepsekDefaultName;

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6 pb-16">
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 print:hidden">
        <button
          onClick={() => navigate('/general-supervision')}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition"
        >
          <ArrowLeft size={16} />
          <span>Kembali</span>
        </button>

        <div className="flex items-center gap-2">
          {!isYayasan && (
            <button
              onClick={() => navigate(`/general-supervision/edit/${id}`)}
              className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition shadow-sm"
            >
              <Edit3 size={14} />
              <span>Edit Berkas</span>
            </button>
          )}

          <button
            onClick={() => generateGeneralSupervisionPDF(supervision).catch(console.error)}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-sm active:scale-95"
          >
            <Download size={14} />
            <span>Unduh PDF Resmi</span>
          </button>
        </div>
      </div>

      {/* Printable Report Document Card */}
      <div id="general-supervision-document" className="bg-white dark:bg-slate-800 rounded-2xl p-6 md:p-8 shadow-sm border border-slate-200 dark:border-slate-700 print:shadow-none print:border-none print:p-0">
        {/* Document Header / Kop Surat */}
        <div className="text-center border-b-2 border-slate-900 dark:border-slate-100 pb-5 mb-6 print:border-black">
          <h2 className="text-sm md:text-base font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 print:text-black">
            PONDOK PESANTREN ISLAMIC CENTRE BANGKA BELITUNG
          </h2>
          <h3 className="text-base md:text-lg font-black uppercase mt-0.5 text-slate-900 dark:text-slate-100 print:text-black">
            SMPIT AL-QUR’AN AT-TAUHID
          </h3>
          <p className="text-[11px] text-slate-500 print:text-gray-600 mt-1">
            Jl. Gerunggang Dalam, Kel. Air Kepala Tujuh Kec. Gerunggang, Pangkalpinang<br />
            Telp. 0812-7459-7362 | E-mail: smpalquranattauhid@pangkalpinangkota.go.id | NPSN: 70012126
          </p>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700">
            <h4 className="text-sm md:text-base font-black uppercase text-blue-950 dark:text-blue-200 print:text-black">
              LAPORAN EVALUASI & SUPERVISI GURU UMUM / WALI KELAS
            </h4>
            <p className="text-xs text-slate-500 print:text-gray-600 mt-0.5">
              Tahun Ajaran {supervision.year} — Periode: {supervision.period}
            </p>
          </div>
        </div>

        {/* Metadata Summary Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl mb-6 border border-slate-200 dark:border-slate-700 print:bg-gray-50 print:border-gray-300">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Nama Guru</span>
            <span className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
              <User className="w-4 h-4 text-blue-600 print:hidden" />
              {supervision.teacher_name}
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 font-semibold block">Jabatan / Mapel</span>
            <span className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
              <Building2 className="w-4 h-4 text-blue-600 print:hidden" />
              {supervision.position} {supervision.subject ? `(${supervision.subject})` : ''}
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 font-semibold block">Tanggal Observasi</span>
            <span className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
              <Calendar className="w-4 h-4 text-blue-600 print:hidden" />
              {supervision.supervision_date}
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 font-semibold block">Status Berkas</span>
            <span className="text-xs font-extrabold flex items-center gap-1 mt-1">
              {supervision.status === 'submitted' ? (
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">SUBMITTED</span>
              ) : (
                <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded font-bold">DRAFT</span>
              )}
            </span>
          </div>
        </div>

        {/* Score & Category Highlight Box */}
        <div className="p-5 bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-2xl mb-6 shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <span className="text-xs text-blue-200 font-semibold uppercase block tracking-wider">Hasil Akhir Evaluasi</span>
            <div className="text-3xl font-black mt-1">
              {calculatedScore}
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-blue-200 font-semibold uppercase block tracking-wider mb-1">Predikat Kinerja</span>
            <span className="inline-flex items-center justify-center px-4 py-1.5 bg-white text-blue-950 font-black text-sm rounded-full shadow-sm">
              {supervision.category || 'Belum Evaluasi'}
            </span>
          </div>
        </div>

        {/* 4 Categories Breakdown Tables */}
        <div className="space-y-6 mb-8">
          {GENERAL_SUPERVISION_CATEGORIES.filter(cat => isCategoryActiveForPosition(cat.code, supervision.position)).map((cat, idx) => {
            let catSubtotal = 0;
            let catMax = 0;
            if (cat.code === 'mengajar') {
              catSubtotal = supervision.score_mengajar || 0;
              catMax = supervision.max_mengajar || 85;
            }
            if (cat.code === 'pengelolaan_kelas') {
              catSubtotal = supervision.score_pengelolaan_kelas || 0;
              catMax = supervision.max_pengelolaan_kelas || 45;
            }
            if (cat.code === 'wawancara_siswa') {
              catSubtotal = supervision.score_wawancara_siswa || 0;
              catMax = supervision.max_wawancara_siswa || (supervision.position === 'Guru Mata Pelajaran' ? 45 : 50);
            }
            if (cat.code === 'luar_kelas') {
              catSubtotal = supervision.score_luar_kelas || 0;
              catMax = supervision.max_luar_kelas || (supervision.position === 'Guru Mata Pelajaran' ? 25 : 30);
            }

            const visibleIndicators = cat.indicators.filter(ind => isIndicatorActiveForPosition(cat.code, ind.number, supervision.position));
            const catDisplayNum = idx + 1;

            return (
              <div key={cat.code} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                <div className="p-3 bg-blue-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <h5 className="font-extrabold text-xs text-blue-900 dark:text-blue-200 uppercase">
                    KATEGORI {catDisplayNum}: {cat.name} ({visibleIndicators.length} Indikator)
                  </h5>
                  <span className="text-xs font-bold text-blue-800 dark:text-blue-300">
                    Subtotal: {catMax > 0 ? ((catSubtotal / catMax) * 100 % 1 === 0 ? ((catSubtotal / catMax) * 100).toFixed(0) : ((catSubtotal / catMax) * 100).toFixed(2)) : '0'}
                  </span>
                </div>

                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-2.5 text-center w-10">No</th>
                      <th className="p-2.5">Indikator Penilaian Supervisi</th>
                      <th className="p-2.5">Catatan Observer</th>
                      <th className="p-2.5 text-center w-20">Skor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {visibleIndicators.map(ind => {
                      const itemData = supervision.items ? supervision.items.find(i => i.category_code === cat.code && i.indicator_number === ind.number) : null;
                      return (
                        <tr key={ind.number}>
                          <td className="p-2.5 text-center font-bold text-slate-400">{ind.number}</td>
                          <td className="p-2.5 font-semibold text-slate-800 dark:text-slate-200">{ind.text}</td>
                          <td className="p-2.5 text-slate-500 italic">{itemData?.notes || '-'}</td>
                          <td className="p-2.5 text-center font-bold text-blue-600 dark:text-blue-400">{itemData?.score || '-'} / 5</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>

        {/* Tabel Hasil Wawancara Siswa */}
        {supervision.student_interviews && supervision.student_interviews.length > 0 && (
          <div className="mb-8 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <div className="p-3 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
              <h5 className="font-extrabold text-xs text-slate-800 dark:text-slate-200 uppercase">
                👥 Hasil Pengamatan & Wawancara Siswa
              </h5>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-2.5 text-center w-10">No</th>
                  <th className="p-2.5 w-48">Siswa yang Diwawancara</th>
                  <th className="p-2.5">Hasil Pengamatan / Respon Siswa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {supervision.student_interviews.map((st, idx) => (
                  <tr key={st.id || idx}>
                    <td className="p-2.5 text-center font-bold text-slate-400">{idx + 1}</td>
                    <td className="p-2.5 font-bold text-slate-800 dark:text-slate-200">
                      {st.student_name} {st.class_name ? `(${st.class_name})` : ''}
                    </td>
                    <td className="p-2.5 text-slate-700 dark:text-slate-300">{st.observation_result || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Qualitative Summary Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-800">
            <h5 className="font-bold text-xs uppercase text-emerald-700 dark:text-emerald-300 mb-2">[+] Kelebihan Utama (Strengths)</h5>
            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.strengths || '-'}</p>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-800">
            <h5 className="font-bold text-xs uppercase text-amber-700 dark:text-amber-300 mb-2">[-] Hal yang Perlu Diperbaiki (Weaknesses)</h5>
            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.weaknesses || '-'}</p>
          </div>

          <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-xl border border-blue-200 dark:border-blue-800">
            <h5 className="font-bold text-xs uppercase text-blue-700 dark:text-blue-300 mb-2">[*] Rekomendasi</h5>
            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.recommendations || '-'}</p>
          </div>

          <div className="p-4 bg-purple-50 dark:bg-purple-950/20 rounded-xl border border-purple-200 dark:border-purple-800">
            <h5 className="font-bold text-xs uppercase text-purple-700 dark:text-purple-300 mb-2">[&gt;] Rencana Tindak Lanjut (Action Plan)</h5>
            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{supervision.action_plan || '-'}</p>
          </div>
        </div>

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
            <p className="text-slate-500 font-semibold mb-1">Mengetahui,</p>
            <p className="text-slate-500 font-semibold mb-12">Mudir Umum</p>
            <p className="font-bold text-slate-900 dark:text-slate-100">( {mudirName} )</p>
          </div>

          <div>
            <p className="text-slate-500 font-semibold mb-1">Pangkalpinang, {supervision.supervision_date}</p>
            <p className="text-slate-500 font-semibold mb-12">{kepsekTitle}</p>
            <p className="font-bold text-slate-900 dark:text-slate-100">( {kepsekName} )</p>
          </div>
        </div>

      </div>
    </div>
  );
};

export default GeneralSupervisionViewPage;
