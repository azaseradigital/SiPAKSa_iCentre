import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Filter, 
  FileText, 
  Download, 
  Eye, 
  Edit3, 
  Trash2, 
  Award, 
  UserCheck, 
  TrendingUp, 
  CheckCircle2, 
  Clock,
  RotateCcw,
  BookOpen
} from 'lucide-react';
import { GeneralSupervision, getGeneralCategoryColor } from '../types/generalSupervision';
import { getGeneralSupervisions, deleteGeneralSupervision } from '../services/generalSupervisionService';
import { generateGeneralSupervisionPDF } from '../utils/generalSupervisionPdfGenerator';
import { useAuth } from '@/contexts/AuthContext';
import { isYayasanContext } from '@/components/SupervisionRoute';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

export const GeneralSupervisionListPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const getCalculatedScore = (total: number, max: number) => {
    if (!max || max <= 0) return '0';
    const val = (total / max) * 100;
    return val % 1 === 0 ? val.toFixed(0) : val.toFixed(2);
  };
  const { role, position, roles, positions } = useAuth();
  const isYayasan = isYayasanContext(role, position, roles || [], positions || []);
  const [loading, setLoading] = useState(true);
  const [supervisions, setSupervisions] = useState<GeneralSupervision[]>([]);

  // Filter & Search states
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedPosition, setSelectedPosition] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getGeneralSupervisions();
      setSupervisions(data);
    } catch (error) {
      console.error('Error loading supervisions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const confirmed = await confirm({
      title: 'Hapus data supervisi?',
      description: `Yakin ingin menghapus data supervisi untuk ${name}?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteGeneralSupervision(id);
      setSupervisions(prev => prev.filter(s => s.id !== id));
    } catch (error) {
      toast({ title: 'Gagal menghapus data supervisi.', variant: 'destructive' });
    }
  };

  // Filtered List Computation
  const filteredSupervisions = supervisions.filter(item => {
    const matchSearch = item.teacher_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (item.position || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (item.subject || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchPeriod = selectedPeriod === 'all' || item.period === selectedPeriod;
    const matchYear = selectedYear === 'all' || item.year === selectedYear;
    const matchPosition = selectedPosition === 'all' || item.position === selectedPosition;
    const matchCategory = selectedCategory === 'all' || item.category === selectedCategory;

    return matchSearch && matchPeriod && matchYear && matchPosition && matchCategory;
  });

  // Calculate Stat Summaries
  const totalRecords = supervisions.length;
  const avgPercentage = totalRecords > 0 
    ? Math.round(supervisions.reduce((acc, curr) => acc + (curr.percentage || 0), 0) / totalRecords)
    : 0;
  const sangatBaikCount = supervisions.filter(s => s.category === 'Sangat Baik').length;
  const pendingCount = supervisions.filter(s => s.status === 'draft').length;

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <BookOpen className="text-blue-600 dark:text-blue-400" size={26} />
            <span>Supervisi Guru Umum & Wali Kelas</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Evaluasi 4 Kategori (Mengajar, Pengelolaan Kelas, Wawancara Siswa, & Penilaian Luar Kelas) SMPIT Al-Qur'an At-Tauhid
          </p>
        </div>

        {!isYayasan && (
          <button
            onClick={() => navigate('/general-supervision/new')}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition active:scale-95 self-start md:self-auto"
          >
            <Plus size={16} />
            <span>Buat Supervisi Baru</span>
          </button>
        )}
      </div>

      {/* Stats KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 dark:bg-blue-950/50 rounded-xl text-blue-600 dark:text-blue-400">
            <FileText size={20} />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-semibold block">Total Berkas</span>
            <span className="text-lg font-black text-slate-800 dark:text-slate-100">{totalRecords} Berkas</span>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/50 rounded-xl text-emerald-600 dark:text-emerald-400">
            <TrendingUp size={20} />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-semibold block">Rata-Rata Skor</span>
            <span className="text-lg font-black text-slate-800 dark:text-slate-100">{avgPercentage}%</span>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 dark:bg-amber-950/50 rounded-xl text-amber-600 dark:text-amber-400">
            <Award size={20} />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-semibold block">Predikat Sangat Baik</span>
            <span className="text-lg font-black text-slate-800 dark:text-slate-100">{sangatBaikCount} Guru</span>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-purple-50 dark:bg-purple-950/50 rounded-xl text-purple-600 dark:text-purple-400">
            <Clock size={20} />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-semibold block">Draft Pending</span>
            <span className="text-lg font-black text-slate-800 dark:text-slate-100">{pendingCount} Draft</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700 space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search Bar */}
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Cari nama guru, jabatan, atau mapel..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-100"
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Periode */}
            <select
              value={selectedPeriod}
              onChange={e => setSelectedPeriod(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">Semua Periode</option>
              <option value="Semester Ganjil">Semester Ganjil</option>
              <option value="Semester Genap">Semester Genap</option>
            </select>

            {/* Tahun Ajaran */}
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">Semua Tahun</option>
              <option value="2025/2026">2025/2026</option>
              <option value="2024/2025">2024/2025</option>
            </select>

            {/* Jabatan */}
            <select
              value={selectedPosition}
              onChange={e => setSelectedPosition(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">Semua Jabatan</option>
              <option value="Guru Mata Pelajaran">Guru Mata Pelajaran</option>
              <option value="Wali Kelas">Wali Kelas</option>
              <option value="Guru & Wali Kelas">Guru & Wali Kelas</option>
            </select>

            {/* Predikat */}
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">Semua Predikat</option>
              <option value="Sangat Baik">Sangat Baik</option>
              <option value="Baik">Baik</option>
              <option value="Cukup">Cukup</option>
              <option value="Kurang">Kurang</option>
            </select>

            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedPeriod('all');
                setSelectedYear('all');
                setSelectedPosition('all');
                setSelectedCategory('all');
              }}
              className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition"
              title="Reset Filter"
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Table Data */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">Memuat data supervisi...</div>
        ) : filteredSupervisions.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <UserCheck className="mx-auto text-slate-500 dark:text-slate-400" size={48} />
            <p className="text-sm font-bold text-slate-600 dark:text-slate-400">Belum ada data supervisi yang ditemukan.</p>
            <button
              onClick={() => navigate('/general-supervision/new')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold"
            >
              Tambah Supervisi Baru
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 uppercase font-bold text-slate-500">
                <tr>
                  <th className="p-4">Guru / Jabatan</th>
                  <th className="p-4">Tanggal & Periode</th>
                  <th className="p-4 text-center">Hasil 4 Kategori (Mengajar/Kelas/Siswa/Luar)</th>
                  <th className="p-4 text-center">Total Skor & Predikat</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filteredSupervisions.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/30 transition">
                    <td className="p-4">
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-sm block">
                        {item.teacher_name}
                      </span>
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold block">
                        {item.position} {item.subject ? `• ${item.subject}` : ''}
                      </span>
                    </td>

                    <td className="p-4">
                      <span className="font-semibold block">{item.supervision_date || '-'}</span>
                      <span className="text-slate-400 text-[11px] block">{item.period} ({item.year})</span>
                    </td>

                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1 font-mono text-[11px]">
                        <span className="px-1.5 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded font-bold" title="Mengajar">
                          M: {item.score_mengajar || 0}/85
                        </span>
                        <span className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded font-bold" title="Pengelolaan Kelas">
                          K: {item.score_pengelolaan_kelas || 0}/45
                        </span>
                        <span className="px-1.5 py-0.5 bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 rounded font-bold" title="Wawancara Siswa">
                          S: {item.score_wawancara_siswa || 0}/50
                        </span>
                        <span className="px-1.5 py-0.5 bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 rounded font-bold" title="Luar Kelas">
                          L: {item.score_luar_kelas || 0}/30
                        </span>
                      </div>
                    </td>

                    <td className="p-4 text-center">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-slate-100 block">
                        {item.total_score || 0} / {item.max_score || 210} ({getCalculatedScore(item.total_score || 0, item.max_score || 210)})
                      </span>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border mt-0.5 ${getGeneralCategoryColor(item.category)}`}>
                        {item.category || 'Belum Evaluasi'}
                      </span>
                    </td>

                    <td className="p-4 text-center">
                      {item.status === 'submitted' ? (
                        <span className="px-2 py-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 text-[10px] font-bold rounded-md flex items-center justify-center gap-1 w-fit mx-auto">
                          <CheckCircle2 size={12} /> Submitted
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[10px] font-bold rounded-md flex items-center justify-center gap-1 w-fit mx-auto">
                          <Clock size={12} /> Draft
                        </span>
                      )}
                    </td>

                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => navigate(`/general-supervision/view/${item.id}`)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950 rounded-lg transition"
                          title="Lihat Detail Laporan"
                        >
                          <Eye size={16} />
                        </button>

                        <button
                          onClick={() => generateGeneralSupervisionPDF(item).catch(console.error)}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 rounded-lg transition"
                          title="Unduh PDF Resmi"
                        >
                          <Download size={16} />
                        </button>

                        {!isYayasan && (
                          <>
                            <button
                              onClick={() => navigate(`/general-supervision/edit/${item.id}`)}
                              className="p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950 rounded-lg transition"
                              title="Edit Berkas"
                            >
                              <Edit3 size={16} />
                            </button>

                            <button
                              onClick={() => item.id && handleDelete(item.id, item.teacher_name)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 rounded-lg transition"
                              title="Hapus Berkas"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default GeneralSupervisionListPage;
