import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Filter, 
  Eye, 
  Edit, 
  Trash2, 
  Calendar, 
  Award, 
  FileCheck,
  Building,
  CheckCircle,
  Clock,
  BookOpen,
  Settings
} from 'lucide-react';
import { 
  getTahfidzSupervisions, 
  deleteTahfidzSupervision 
} from '../services/tahfidzSupervisionService';
import { 
  TahfidzSupervision, 
  getCategoryColor, 
  getStatusColor,
  getCategoryFromPercentage,
  getMaxScore
} from '../types/tahfidzSupervision';
import { useAuth } from '@/contexts/AuthContext';
import { hasQuestionManagementAccess, isYayasanContext } from '../components/SupervisionRoute';
import TahfidzQuestionManagerModal from '../components/TahfidzQuestionManagerModal';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

// Recalculate predikat from items if category field is missing (old data backward-compat)
const getEffectiveCategory = (item: TahfidzSupervision): string => {
  if (item.category) return item.category;
  if (item.items && item.items.length > 0) {
    const totalScore = item.items.reduce((s, i) => s + (i.score || 0), 0);
    const pct = Math.round((totalScore / getMaxScore()) * 100);
    return getCategoryFromPercentage(pct);
  }
  // Fallback: recalculate from stored total_score / max_score
  const storedTotal = (item as any).total_score || 0;
  const storedMax = (item as any).max_score || getMaxScore();
  if (storedTotal > 0) {
    const pct = Math.round((storedTotal / storedMax) * 100);
    return getCategoryFromPercentage(pct);
  }
  return '-';
};

export const TahfidzSupervisionListPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const getCalculatedScore = (total: number, max: number) => {
    if (!max || max <= 0) return '0';
    const val = (total / max) * 100;
    return val % 1 === 0 ? val.toFixed(0) : val.toFixed(2);
  };
  const { role, position, roles, positions } = useAuth();
  const canManageQuestions = hasQuestionManagementAccess(role, position, roles || [], positions || []);
  const isYayasan = isYayasanContext(role, position, roles || [], positions || []);
  const [supervisions, setSupervisions] = useState<TahfidzSupervision[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInstitution, setSelectedInstitution] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [filterPeriod, setFilterPeriod] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [isQuestionManagerOpen, setIsQuestionManagerOpen] = useState(false);

  useEffect(() => {
    fetchData();
  }, [selectedInstitution]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getTahfidzSupervisions(selectedInstitution);
      setSupervisions(data);
    } catch (error) {
      console.error('Failed to load supervisions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const confirmed = await confirm({
      title: 'Hapus data supervisi?',
      description: `Apakah Anda yakin ingin menghapus data supervisi untuk ${name}?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteTahfidzSupervision(id);
      setSupervisions(prev => prev.filter(item => item.id !== id));
    } catch (error) {
      console.error('Failed to delete supervision:', error);
      toast({ title: 'Gagal menghapus data supervisi.', variant: 'destructive' });
    }
  };

  const filteredSupervisions = supervisions.filter(item => {
    const teacherName = (item.teacher_name ?? '').toLowerCase();
    const matchesSearch = teacherName.includes(searchQuery.toLowerCase()) ||
                          (item.notes && item.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = selectedStatus === 'all' || item.status === selectedStatus;
    const matchesPeriod = !filterPeriod || (item.period ?? '') === filterPeriod;
    const matchesYear = !filterYear || (item.year ?? '') === filterYear;
    const effCat = getEffectiveCategory(item);
    const matchesCategory = !filterCategory || effCat === filterCategory;
    return matchesSearch && matchesStatus && matchesPeriod && matchesYear && matchesCategory;
  });

  // Mumtaz count uses effective category
  const mumtazCount = supervisions.filter(s => getEffectiveCategory(s) === 'Mumtaz').length;
  const uniquePeriods = [...new Set(supervisions.map(s => s.period).filter(Boolean))];
  const uniqueYears = [...new Set(supervisions.map(s => s.year).filter(Boolean))].sort().reverse();
  const categories = ['Mumtaz', 'Jayyid Jiddan', 'Jayyid', 'Maqbul', "Dha'if"];

  // Calculate statistics
  const totalCount = supervisions.length;
  const submittedCount = supervisions.filter(s => s.status === 'submitted' || s.status === 'approved').length;
  const avgScore = totalCount > 0
    ? Math.round(supervisions.reduce((acc, curr) => {
        const pct = curr.percentage && curr.percentage > 0
          ? curr.percentage
          : (curr.items && curr.items.length > 0
              ? Math.round((curr.items.reduce((s, i) => s + (i.score || 0), 0) / getMaxScore()) * 100)
              : 0);
        return acc + pct;
      }, 0) / totalCount)
    : 0;

  return (
    <div className="text-slate-800 dark:text-slate-100">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 rounded-2xl p-6 mb-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-200 text-sm font-semibold mb-1">
              <BookOpen className="w-5 h-5" />
              <span>Modul Supervisi Guru Tahfidz</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Daftar Evaluasi Supervisi Guru Tahfidz
            </h1>
            <p className="text-emerald-100/90 text-sm mt-1">
              Pengamatan, rubrik penilaian, dan dokumentasi kualitas pengajaran Hifzh Al-Qur'an.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => navigate('/tahfidz-supervision-schedule')}
              className="inline-flex items-center gap-2 bg-emerald-800/60 hover:bg-emerald-800/80 text-white px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm font-medium transition"
            >
              <Calendar className="w-4 h-4" />
              Jadwal Supervisi
            </button>

            <button
              onClick={() => navigate('/tahfidz-annual-schedule')}
              className="inline-flex items-center gap-2 bg-emerald-800/60 hover:bg-emerald-800/80 text-white px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm font-medium transition"
            >
              <Award className="w-4 h-4" />
              Jadwal Tahunan
            </button>

            {canManageQuestions && (
              <button
                onClick={() => setIsQuestionManagerOpen(true)}
                className="inline-flex items-center gap-2 bg-emerald-800/80 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl border border-emerald-400/40 text-sm font-medium transition shadow-sm"
              >
                <Settings className="w-4 h-4" />
                Kelola Pertanyaan
              </button>
            )}

            {!isYayasan && (
              <button
                onClick={() => navigate('/tahfidz-supervision/new')}
                className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold px-4 py-2.5 rounded-xl shadow-lg transition transform active:scale-95 text-sm"
              >
                <Plus className="w-4 h-4" />
                Buat Supervisi Baru
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
          <div className="p-3 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <FileCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Supervisi</p>
            <p className="text-2xl font-bold">{totalCount}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
          <div className="p-3 bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Predikat Mumtaz</p>
            <p className="text-2xl font-bold">{mumtazCount}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
          <div className="p-3 bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 rounded-xl">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Tersubmit / Disetujui</p>
            <p className="text-2xl font-bold">{submittedCount}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
          <div className="p-3 bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-xl">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Rata-rata Skor (%)</p>
            <p className="text-2xl font-bold">{avgScore}%</p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl p-4 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-3">
        {/* Row 1: Search + Lembaga + Status */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama guru atau catatan..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Building className="w-4 h-4" />
              <span>Lembaga:</span>
            </div>
            <select
              value={selectedInstitution}
              onChange={e => setSelectedInstitution(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">Semua Lembaga</option>
              <option value="SMAITA">SMAITA</option>
              <option value="SMPITA">SMPITA</option>
              <option value="SDITA">SDITA</option>
            </select>

            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Filter className="w-4 h-4" />
              <span>Status:</span>
            </div>
            <select
              value={selectedStatus}
              onChange={e => setSelectedStatus(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">Semua Status</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
            </select>
          </div>
        </div>

        {/* Row 2: Filter Periode, Tahun, Kategori */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-700">
          <span className="text-xs text-slate-400 font-semibold">Filter lanjutan:</span>

          <select
            value={filterPeriod}
            onChange={e => setFilterPeriod(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua Periode</option>
            {uniquePeriods.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          <select
            value={filterYear}
            onChange={e => setFilterYear(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua Tahun</option>
            {uniqueYears.map(y => <option key={y} value={y}>{y}</option>)}
          </select>

          <select
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua Kategori</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          {(filterPeriod || filterYear || filterCategory) && (
            <button
              onClick={() => { setFilterPeriod(''); setFilterYear(''); setFilterCategory(''); }}
              className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs rounded-lg border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-emerald-600 mx-auto mb-3"></div>
            <p>Memuat data supervisi guru...</p>
          </div>
        ) : filteredSupervisions.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <FileCheck className="w-12 h-12 mx-auto mb-3 text-slate-500 dark:text-slate-400" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">Belum ada data supervisi.</p>
            <p className="text-sm mt-1">Klik tombol "Buat Supervisi Baru" untuk menambahkan penilaian supervisi guru.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">Guru Tahfidz</th>
                  <th className="px-4 py-3">Tanggal / Periode</th>
                  <th className="px-4 py-3">Lembaga</th>
                  <th className="px-4 py-3 text-center">Skor Total</th>
                  <th className="px-4 py-3 text-center">Predikat</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {filteredSupervisions.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/50 transition">
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {item.teacher_name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      <div>{item.supervision_date}</div>
                      <div className="text-xs text-slate-400">{item.period} ({item.year})</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                        {item.institution || 'Umum'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-emerald-600 dark:text-emerald-400">
                      {item.total_score} <span className="text-xs text-slate-400 font-normal">/ {item.max_score}</span>
                      <div className="text-xs font-medium text-slate-500">({getCalculatedScore(item.total_score || 0, item.max_score || 0)})</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getCategoryColor(getEffectiveCategory(item))}`}>
                        {getEffectiveCategory(item)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${getStatusColor(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        onClick={() => navigate(`/tahfidz-supervision/view/${item.id}`)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
                        title="Lihat Detail"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {!isYayasan && (
                        <>
                          <button
                            onClick={() => navigate(`/tahfidz-supervision/edit/${item.id}`)}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition"
                            title="Edit Data"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleDelete(item.id, item.teacher_name)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TahfidzQuestionManagerModal
        isOpen={isQuestionManagerOpen}
        onClose={() => setIsQuestionManagerOpen(false)}
      />
    </div>
  );
};

export default TahfidzSupervisionListPage;
