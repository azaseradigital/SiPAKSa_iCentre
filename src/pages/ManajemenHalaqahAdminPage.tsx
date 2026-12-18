import React, { useState, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData } from '@/hooks/useStudentData';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  BookOpen, 
  Sun, 
  Moon, 
  BarChart3, 
  FileText, 
  ShieldCheck, 
  Sparkles,
  ExternalLink,
  ArrowRight,
  RefreshCw,
  Database,
  Users,
  CheckCircle2,
  AlertCircle,
  Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { BulkAutoAbsenModal } from '@/components/tahfizh/BulkAutoAbsenModal';

// Import sub-pages directly for seamless multi-tab management
import HalaqahPage from '@/pages/HalaqahPage';
import HalaqahSorePage from '@/pages/HalaqahSorePage';
import MonitoringTahfidzPage from '@/pages/MonitoringTahfidzPage';
import TahfidzSyncPage from '@/pages/TahfidzSyncPage';

type AdminHalaqahTab = 'pagi' | 'sore' | 'monitoring' | 'sync' | 'sop';

export default function ManajemenHalaqahAdminPage() {
  const navigate = useNavigate();
  const { role, roles = [] } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin' || roles.includes('admin') || roles.includes('super_admin');
  const { students, loading: loadingStudents } = useStudentData();

  const [activeTab, setActiveTab] = useState<AdminHalaqahTab>('pagi');
  const [bulkModalOpen, setBulkModalOpen] = useState<boolean>(false);

  // Overview stats
  const stats = useMemo(() => {
    const total = students.length;
    const terplotPagi = students.filter(s => s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot').length;
    const belumPagi = total - terplotPagi;
    const percentPagi = total > 0 ? Math.round((terplotPagi / total) * 100) : 0;
    return { total, terplotPagi, belumPagi, percentPagi };
  }, [students]);

  return (
    <div className="pb-20">
      {/* Admin Top Hub Bar - Unified Modern Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-xs sticky top-0 z-30 backdrop-blur-md bg-white/95 dark:bg-slate-900/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Title & Brand */}
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-gradient-to-br from-purple-500/20 to-indigo-500/20 text-purple-600 dark:text-purple-400 rounded-2xl border border-purple-500/30 shadow-xs">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                    Pusat Kendali Halaqah
                  </h1>
                  <Badge className="bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg">
                    Admin Hub
                  </Badge>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                  Plotting kelompok santri, halaqah pagi & sore, monitoring setoran harian, dan sinkronisasi Mootabaah.
                </p>
              </div>
            </div>

            {/* Quick Live KPI Strip & Master Action */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <Button
                type="button"
                onClick={() => setBulkModalOpen(true)}
                className="h-11 px-4 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-700 hover:to-indigo-800 text-white font-bold text-xs shadow-md shadow-purple-600/25 flex items-center gap-2 shrink-0 border border-purple-400/30 transition-all hover:scale-[1.02]"
                title="Jalankan Auto-Absen Setoran Mootabaah untuk seluruh guru halaqah sekaligus"
              >
                <Zap className="w-4 h-4 text-amber-300 fill-amber-300 animate-bounce" />
                <span>Auto-Absen Massal ⚡</span>
              </Button>

              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap bg-slate-100/80 dark:bg-slate-800/80 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 text-xs">
                <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 shadow-xs border border-slate-200/50 dark:border-slate-700/50">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Total Santri</span>
                  <span className="font-black text-slate-800 dark:text-slate-100 text-sm">{stats.total}</span>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 shadow-xs border border-slate-200/50 dark:border-slate-700/50">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Terplot Pagi</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400 text-sm">{stats.terplotPagi} ({stats.percentPagi}%)</span>
                </div>
                <div 
                  onClick={() => setActiveTab('pagi')}
                  className={cn(
                    "px-3 py-1.5 rounded-xl shadow-xs border cursor-pointer transition-all",
                    stats.belumPagi > 0 
                      ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 hover:bg-rose-100" 
                      : "bg-white dark:bg-slate-900 border-slate-200/50 dark:border-slate-700/50"
                  )}
                  title="Klik untuk melihat plotting pagi"
                >
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Belum Terplot</span>
                  <span className={cn("font-black text-sm", stats.belumPagi > 0 ? "text-rose-600 dark:text-rose-400 font-black animate-pulse" : "text-slate-700 dark:text-slate-300")}>
                    {stats.belumPagi}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 🚀 Modern Pill Segmented Navigation */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 px-4 sm:px-6 py-2">
          <div className="max-w-7xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {/* Tab 1: Halaqah Pagi */}
            <button
              type="button"
              onClick={() => setActiveTab('pagi')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer select-none',
                activeTab === 'pagi'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <Sun className={cn('w-4 h-4 shrink-0', activeTab === 'pagi' ? 'text-amber-300' : 'text-amber-500')} />
              <span>1. Halaqah Pagi & Plotting</span>
              {stats.belumPagi > 0 && (
                <span className={cn(
                  'text-[10px] px-1.5 py-0.2 rounded-full font-black',
                  activeTab === 'pagi' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-600'
                )}>
                  {stats.belumPagi}
                </span>
              )}
            </button>

            {/* Tab 2: Halaqah Sore */}
            <button
              type="button"
              onClick={() => setActiveTab('sore')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer select-none',
                activeTab === 'sore'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <Moon className={cn('w-4 h-4 shrink-0', activeTab === 'sore' ? 'text-indigo-200' : 'text-indigo-500')} />
              <span>2. Halaqah Sore</span>
            </button>

            {/* Tab 3: Monitoring Setoran */}
            <button
              type="button"
              onClick={() => setActiveTab('monitoring')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer select-none',
                activeTab === 'monitoring'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <BarChart3 className={cn('w-4 h-4 shrink-0', activeTab === 'monitoring' ? 'text-emerald-200' : 'text-emerald-600')} />
              <span>3. Monitoring Setoran</span>
            </button>

            {/* Tab 4: Sinkronisasi Mootabaah */}
            <button
              type="button"
              onClick={() => setActiveTab('sync')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer select-none',
                activeTab === 'sync'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <RefreshCw className={cn('w-4 h-4 shrink-0', activeTab === 'sync' ? 'text-cyan-200' : 'text-cyan-600')} />
              <span>4. Sinkronisasi Mootabaah</span>
            </button>

            {/* Tab 5: SOP & Pedoman */}
            <button
              type="button"
              onClick={() => setActiveTab('sop')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer select-none',
                activeTab === 'sop'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <FileText className={cn('w-4 h-4 shrink-0', activeTab === 'sop' ? 'text-sky-200' : 'text-sky-600')} />
              <span>5. SOP & Pedoman</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="mt-1">
        {activeTab === 'pagi' && <HalaqahPage isEmbedded={true} />}
        {activeTab === 'sore' && <HalaqahSorePage isEmbedded={true} />}
        {activeTab === 'monitoring' && <MonitoringTahfidzPage />}
        {activeTab === 'sync' && <TahfidzSyncPage />}
        {activeTab === 'sop' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Dokumen Pedoman & Standar Operasional Halaqah
              </h2>
              <p className="text-xs text-slate-500">
                Akses cepat dokumen tata tertib, standar alur KBM, dan SOP guru tahfizh Ma'had At-Tauhid.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="border-slate-200 dark:border-slate-800 hover:shadow-md transition-all cursor-pointer group" onClick={() => navigate('/tata-tertib-halaqah')}>
                <CardHeader>
                  <div className="p-3 bg-amber-500/10 text-amber-600 rounded-xl w-fit mb-2">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base group-hover:text-purple-600 transition-colors">
                    Tata Tertib Halaqah
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Aturan disiplin santri, adab majelis Al-Qur'an, dan sanksi pelanggaran.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="ghost" size="sm" className="text-xs gap-1 text-purple-600 p-0 hover:bg-transparent">
                    <span>Buka Tata Tertib</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </CardContent>
              </Card>

              <Card className="border-slate-200 dark:border-slate-800 hover:shadow-md transition-all cursor-pointer group" onClick={() => navigate('/sop-guru-tahfizh')}>
                <CardHeader>
                  <div className="p-3 bg-emerald-500/10 text-emerald-600 rounded-xl w-fit mb-2">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base group-hover:text-purple-600 transition-colors">
                    SOP Guru Tahfizh
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Panduan tugas harian, adab pembinaan, dan standar kelulusan setoran santri.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="ghost" size="sm" className="text-xs gap-1 text-purple-600 p-0 hover:bg-transparent">
                    <span>Buka SOP Guru</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </CardContent>
              </Card>

              <Card className="border-slate-200 dark:border-slate-800 hover:shadow-md transition-all cursor-pointer group" onClick={() => navigate('/sop-alur-halaqah')}>
                <CardHeader>
                  <div className="p-3 bg-sky-500/10 text-sky-600 rounded-xl w-fit mb-2">
                    <FileText className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base group-hover:text-purple-600 transition-colors">
                    Alur KBM Halaqah
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Tahapan pembelajaran dari pembukaan, ziyadah, murojaah, hingga penutupan.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="ghost" size="sm" className="text-xs gap-1 text-purple-600 p-0 hover:bg-transparent">
                    <span>Buka Alur KBM</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* Modal Auto-Absen Massal untuk Kabid / Admin */}
      <BulkAutoAbsenModal
        open={bulkModalOpen}
        onOpenChange={setBulkModalOpen}
        students={students}
        defaultSesi={activeTab === 'sore' ? 'sore' : 'pagi'}
      />
    </div>
  );
}
