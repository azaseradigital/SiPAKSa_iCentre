import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Send, 
  Plus, 
  Trash2, 
  Sparkles, 
  PenTool, 
  FileText,
  User,
  Building,
  Calendar
} from 'lucide-react';
import { getReportById, saveReport } from '../services/giatLaporFirebaseService';
import { 
  ReportData, 
  Activity, 
  Achievement, 
  activityCategories, 
  ReportPeriodKey, 
  reportPeriodOptions,
  allDetailedEvaluationItems 
} from '../types/report';
import SignaturePadModal from '../components/SignaturePadModal';
import AIAssistantModal from '../components/AIAssistantModal';
import { useToast } from '@/components/ui/use-toast';

export const CreateReportPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [principalName, setPrincipalName] = useState('Ustadz Ahmad, M.Pd');
  const [schoolName, setSchoolName] = useState('SMAITA');
  const [period, setPeriod] = useState<ReportPeriodKey>('monthly');

  // Activities & Achievements
  const [activities, setActivities] = useState<Activity[]>([
    {
      id: 'act-1',
      category: 'Pembelajaran & Kurikulum',
      title: 'Pelaksanaan KBM & Supervision Class',
      description: 'Pengawasan KBM Tahfidz dan Diniyah berjalan dengan lancar.',
      date: new Date().toISOString().split('T')[0],
      time: '08:00',
      location: 'Ruang Kelas SMAITA',
      involvedParties: 'Guru & Santri',
      participants: 45,
      outcome: 'KBM berjalan tertib dan tepat waktu',
      islamicValue: 'Kedisiplinan & Amanah',
      goals: 'Tercapainya target kurikulum',
      results: 'Tercapai 95%',
      impact: 'Santri lebih fokus belajar',
      challenges: 'Beberapa santri perlu pendampingan ekstra',
      solutions: 'Mengatur sesi tambahan',
      followUpPlan: 'Evaluasi mingguan',
      documentationLink: '',
      attachmentLink: '',
      additionalNotes: ''
    }
  ]);

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [challenges, setChallenges] = useState<string[]>(['']);
  const [plans, setPlans] = useState<string[]>(['']);

  // Evaluations map itemId -> score
  const [evaluations, setEvaluations] = useState<{ [key: string]: number }>({});

  // Signatures
  const [signaturePrincipal, setSignaturePrincipal] = useState<string | null>(null);
  const [showSigModal, setShowSigModal] = useState(false);

  // AI Modal
  const [showAIModal, setShowAIModal] = useState(false);
  const [aiTargetIndex, setAiTargetIndex] = useState<number | null>(null);

  useEffect(() => {
    if (isEdit && id) {
      loadReport(id);
    }
  }, [id]);

  const loadReport = async (reportId: string) => {
    setLoading(true);
    try {
      const data = await getReportById(reportId);
      if (data) {
        setDate(data.date);
        setPrincipalName(data.principalName);
        setSchoolName(data.schoolName);
        setPeriod(data.period);
        if (data.activities) setActivities(data.activities);
        if (data.achievements) setAchievements(data.achievements);
        if (data.challenges) setChallenges(data.challenges);
        if (data.plans) setPlans(data.plans);
        if (data.principalEvaluation) setEvaluations(data.principalEvaluation);
        if (data.signaturePrincipal) setSignaturePrincipal(data.signaturePrincipal);
      }
    } catch (error) {
      console.error('Error loading report:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddActivity = () => {
    setActivities(prev => [
      ...prev,
      {
        id: `act-${Date.now()}`,
        category: 'Pembelajaran & Kurikulum',
        title: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
        time: '08:00',
        location: '',
        involvedParties: '',
        participants: 0,
        outcome: '',
        islamicValue: '',
        goals: '',
        results: '',
        impact: '',
        challenges: '',
        solutions: '',
        followUpPlan: '',
        documentationLink: '',
        attachmentLink: '',
        additionalNotes: ''
      }
    ]);
  };

  const handleRemoveActivity = (idx: number) => {
    setActivities(prev => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateActivity = (idx: number, field: keyof Activity, val: any) => {
    setActivities(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: val };
      return updated;
    });
  };

  const handleEvaluationScore = (itemId: string, score: number) => {
    setEvaluations(prev => ({ ...prev, [itemId]: score }));
  };

  const handleSaveForm = async (status: 'draft' | 'submitted') => {
    setLoading(true);
    try {
      const payload: Partial<ReportData> = {
        date,
        principalName,
        schoolName,
        period,
        activities,
        achievements,
        challenges: challenges.filter(c => c.trim() !== ''),
        plans: plans.filter(p => p.trim() !== ''),
        principalEvaluation: evaluations,
        signaturePrincipal,
        status
      };

      if (isEdit && id) {
        payload.id = id;
      } else {
        delete payload.id;
      }

      await saveReport(payload);
      toast({ title: `Laporan berhasil disimpan sebagai ${status.toUpperCase()}` });
      navigate('/giat-lapor');
    } catch (error) {
      console.error('Error saving report:', error);
      toast({ title: 'Gagal menyimpan laporan', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-20 text-slate-800 dark:text-slate-100">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/giat-lapor')}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold">
              {isEdit ? 'Edit Laporan Kegiatan Operasional' : 'Form Laporan Kegiatan Kepala Sekolah'}
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              Dokumentasi aktivitas, evaluasi 6 aspek kinerja, dan pengajuan ke Yayasan.
            </p>
          </div>
        </div>
      </div>

      {/* Metadata Section */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-emerald-600" /> Nama Kepala Sekolah / Pelapor
          </label>
          <input
            type="text"
            value={principalName}
            onChange={e => setPrincipalName(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <Building className="w-3.5 h-3.5 text-emerald-600" /> Unit Sekolah
          </label>
          <select
            value={schoolName}
            onChange={e => setSchoolName(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="SMAITA">SMAITA</option>
            <option value="SMPITA">SMPITA</option>
            <option value="SDITA">SDITA</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Tanggal Laporan
          </label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-emerald-600" /> Periode Laporan
          </label>
          <select
            value={period}
            onChange={e => setPeriod(e.target.value as ReportPeriodKey)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {Object.entries(reportPeriodOptions).map(([key, label]) => (
              key !== '' && <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Activities Section */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b">
          <h3 className="font-bold text-base flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            Rincian Kegiatan Terlaksana ({activities.length})
          </h3>
          <button
            onClick={handleAddActivity}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 transition"
          >
            <Plus className="w-4 h-4" /> Tambah Kegiatan
          </button>
        </div>

        {activities.map((act, idx) => (
          <div key={act.id} className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 relative space-y-3">
            <button
              onClick={() => handleRemoveActivity(idx)}
              className="absolute top-3 right-3 text-rose-500 hover:text-rose-700 p-1"
              title="Hapus Kegiatan"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Kategori Kegiatan</label>
                <select
                  value={act.category}
                  onChange={e => handleUpdateActivity(idx, 'category', e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border rounded-lg text-xs font-medium"
                >
                  {activityCategories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-400 mb-1">Nama / Judul Kegiatan</label>
                <input
                  type="text"
                  value={act.title}
                  onChange={e => handleUpdateActivity(idx, 'title', e.target.value)}
                  placeholder="Misal: Rapat Orientasi & Pembinaan Karakter PTK..."
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border rounded-lg text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-400">Deskripsi & Uraian Kegiatan</label>
                <button
                  type="button"
                  onClick={() => { setAiTargetIndex(idx); setShowAIModal(true); }}
                  className="text-xs text-emerald-600 font-bold hover:underline inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Asisten AI Narasi
                </button>
              </div>
              <textarea
                rows={2}
                value={act.description}
                onChange={e => handleUpdateActivity(idx, 'description', e.target.value)}
                placeholder="Uraikan detail pelaksanaan kegiatan..."
                className="w-full p-2.5 bg-white dark:bg-slate-800 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Evaluations Rubric Section */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <h3 className="font-bold text-base border-b pb-2">
          Penilaian Mandiri Aspek Kinerja Sekolah
        </h3>

        <div className="space-y-4">
          {allDetailedEvaluationItems.map(item => (
            <div key={item.id} className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-slate-100">{item.item}</span>
                <span className="text-[10px] uppercase font-bold text-emerald-600 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950 rounded">
                  {item.bidang}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                {item.bobotOptions.map(opt => (
                  <button
                    key={opt.score}
                    type="button"
                    onClick={() => handleEvaluationScore(item.id, opt.score)}
                    className={`p-2 rounded-lg text-left border transition text-[11px] ${
                      evaluations[item.id] === opt.score
                        ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-md'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-black text-xs">Skor {opt.score}</div>
                    <div className="line-clamp-2 opacity-90">{opt.description}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Digital Signature */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700">
        <h3 className="font-bold text-base border-b pb-2 mb-4">Tanda Tangan Kepala Sekolah</h3>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          {signaturePrincipal ? (
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-2 bg-white dark:bg-slate-900 inline-block">
              <img src={signaturePrincipal} alt="Signature" className="h-20 object-contain" />
            </div>
          ) : (
            <div className="h-20 w-48 border-2 border-dashed rounded-xl flex items-center justify-center text-xs text-slate-400">
              Belum ada tanda tangan
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowSigModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-semibold transition"
          >
            <PenTool className="w-4 h-4" />
            {signaturePrincipal ? 'Ubah Tanda Tangan' : 'Buat Tanda Tangan Digital'}
          </button>
        </div>
      </div>

      {/* Sticky Bottom Actions */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-800/90 backdrop-blur-md border-t p-4 shadow-xl z-30 flex justify-end gap-3 max-w-7xl mx-auto">
        <button
          disabled={loading}
          onClick={() => handleSaveForm('draft')}
          className="inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-700 px-5 py-2.5 rounded-xl font-medium text-sm"
        >
          <Save className="w-4 h-4" /> Simpan Draft
        </button>

        <button
          disabled={loading}
          onClick={() => handleSaveForm('submitted')}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-lg shadow-emerald-600/30"
        >
          <Send className="w-4 h-4" /> Kirim Laporan
        </button>
      </div>

      {/* Modals */}
      <SignaturePadModal
        isOpen={showSigModal}
        onClose={() => setShowSigModal(false)}
        onSave={img => setSignaturePrincipal(img)}
      />

      <AIAssistantModal
        isOpen={showAIModal}
        onClose={() => setShowAIModal(false)}
        initialContextText={aiTargetIndex !== null ? activities[aiTargetIndex]?.description : ''}
        onApplyText={txt => {
          if (aiTargetIndex !== null) {
            handleUpdateActivity(aiTargetIndex, 'description', txt);
          }
        }}
      />
    </div>
  );
};

export default CreateReportPage;
