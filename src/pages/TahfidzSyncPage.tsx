import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Database, RefreshCw, CheckCircle, XCircle, Info, ChevronRight,
  Users, Search, Filter, AlertCircle, ExternalLink, Sparkles
} from 'lucide-react';
import { mootabaahService } from '@/services/mootabaahService';
import { guruTahfizhApi, GuruTahfizhMember } from '@/services/sipaksaApi';
import { mootabaahSsoService } from '@/services/mootabaahSsoService';
import { useToast } from '@/components/ui/use-toast';

type ActiveTab = 'santri' | 'guru';

const LEVELS = [
  { id: 'sd'  as const, name: 'SDITA (SD)',    color: 'from-emerald-500 to-emerald-600' },
  { id: 'smp' as const, name: 'SMPITA (SMP)',  color: 'from-blue-500 to-blue-600'       },
  { id: 'sma' as const, name: 'SMAITA (SMA)',  color: 'from-purple-500 to-purple-600'   },
  { id: 'mta' as const, name: 'MTA / Tahfizh', color: 'from-amber-500 to-amber-600'     },
];

const TahfidzSyncPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('santri');
  const { toast } = useToast();

  // ── TAB 1: Tarik Hafalan Mootabaah → SiPAKSa ────────────────────────────
  const [syncing, setSyncing] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [currentLevel, setCurrentLevel] = useState<string | null>(null);

  const addLog = (msg: string) => setLogs(prev => [msg, ...prev].slice(0, 60));

  const handleSync = async (level: 'sd' | 'smp' | 'sma' | 'mta') => {
    if (syncing) return;
    setSyncing(true);
    setCurrentLevel(level);
    setLogs([]);
    addLog(`Memulai sinkronisasi hafalan ${level.toUpperCase()} dari Mootabaah...`);
    try {
      await mootabaahService.syncAllByLevel(level, addLog);
      toast({ title: 'Sinkronisasi Berhasil', description: `Data hafalan ${level.toUpperCase()} telah diperbarui.`, variant: 'success' });
    } catch (err: any) {
      addLog(`ERROR: ${err.message}`);
      toast({ title: 'Sinkronisasi Gagal', description: err.message, variant: 'destructive' });
    } finally {
      setSyncing(false);
      setCurrentLevel(null);
    }
  };

  // ── TAB 2: Guru Tahfizh ──────────────────────────────────────────────────
  const [loadingGuru, setLoadingGuru] = useState(false);
  const [guruList, setGuruList] = useState<GuruTahfizhMember[]>([]);
  const [mootabaahTeachers, setMootabaahTeachers] = useState<string[]>([]);
  const [filterLembaga, setFilterLembaga] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const loadGuruData = async () => {
    setLoadingGuru(true);
    try {
      const [tahfizh, mootTeachers] = await Promise.all([
        guruTahfizhApi.list(),
        mootabaahService.fetchMootabaahTeachers()
      ]);
      setGuruList(tahfizh);
      setMootabaahTeachers(mootTeachers);
    } catch (err: any) {
      toast({ title: 'Gagal Memuat Data Guru', description: err.message, variant: 'destructive' });
    } finally {
      setLoadingGuru(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'guru') loadGuruData();
  }, [activeTab]);

  const mootabaahTeacherSet = useMemo(() =>
    new Set(mootabaahTeachers.map(n => n.toLowerCase().replace(/[^a-z0-9]/g, '')))
  , [mootabaahTeachers]);

  const filteredGuru = useMemo(() => guruList.filter(g => {
    if (filterLembaga !== 'all' && !(g.institution || '').toUpperCase().includes(filterLembaga.toUpperCase())) return false;
    if (searchQuery && !g.name.toLowerCase().includes(searchQuery.toLowerCase().trim())) return false;
    return true;
  }), [guruList, filterLembaga, searchQuery]);

  const guruStats = useMemo(() => {
    let synced = 0, notSynced = 0;
    guruList.forEach(g => {
      mootabaahTeacherSet.has(g.name.toLowerCase().replace(/[^a-z0-9]/g, '')) ? synced++ : notSynced++;
    });
    return { total: guruList.length, synced, notSynced };
  }, [guruList, mootabaahTeacherSet]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Database className="h-9 w-9 text-emerald-600 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold">Sinkronisasi Mootabaah</h1>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full border border-emerald-300">
                Read-only API
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Tarik data hafalan & informasi guru dari Mootabaah ke SiPAKSa
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => mootabaahSsoService.openMootabaahSso()}
            className="flex items-center gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50 rounded-xl shadow-sm text-sm"
          >
            <ExternalLink className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold">Buka Mootabaah Web</span>
          </Button>

          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 shadow-inner">
            <button
              onClick={() => setActiveTab('santri')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all ${
                activeTab === 'santri'
                  ? 'bg-emerald-600 text-white font-bold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
              }`}
            >
              <Database className="w-4 h-4" />
              <span>Tarik Hafalan</span>
            </button>
            <button
              onClick={() => setActiveTab('guru')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all ${
                activeTab === 'guru'
                  ? 'bg-emerald-600 text-white font-bold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Guru ({guruStats.total || '...'})</span>
            </button>
          </div>
        </div>
      </div>

      {/* ═══ TAB 1: Tarik Hafalan ═══════════════════════════════════════════ */}
      {activeTab === 'santri' && (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-start gap-3 text-sm text-blue-800">
            <Info className="w-5 h-5 shrink-0 mt-0.5 text-blue-500" />
            <span>
              Tarik data <strong>totalHafalan</strong>, guruHalaqah, dan kelas santri langsung dari
              <code className="mx-1 px-1.5 py-0.5 bg-blue-100 rounded text-xs">mootabaah.pages.dev/api/profil</code>
              lalu perbarui database santri SiPAKSa.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {LEVELS.map(level => (
              <Card key={level.id} className="overflow-hidden border-none shadow-sm hover:shadow-md transition-shadow">
                <div className={`h-2 bg-gradient-to-r ${level.color}`} />
                <CardContent className="p-5">
                  <h3 className="font-bold text-lg mb-4">{level.name}</h3>
                  <Button
                    onClick={() => handleSync(level.id)}
                    disabled={syncing}
                    className={`w-full bg-gradient-to-r ${level.color} hover:opacity-90 text-white rounded-xl h-12 flex items-center justify-between px-4`}
                  >
                    {syncing && currentLevel === level.id
                      ? <RefreshCw className="h-5 w-5 animate-spin mx-auto" />
                      : <><span>Tarik Hafalan</span><ChevronRight size={18} /></>
                    }
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ═══ TAB 2: Guru Tahfizh ════════════════════════════════════════════ */}
      {activeTab === 'guru' && (
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'Total Guru Tahfizh SiPAKSa', value: guruStats.total,     icon: <Users className="w-6 h-6" />,      bg: 'bg-emerald-50 text-emerald-600', color: 'text-slate-900' },
              { label: 'Terdaftar di Mootabaah',      value: guruStats.synced,    icon: <CheckCircle className="w-6 h-6" />, bg: 'bg-blue-50 text-blue-600',    color: 'text-blue-600'    },
              { label: 'Belum Terdaftar',              value: guruStats.notSynced, icon: <AlertCircle className="w-6 h-6" />, bg: 'bg-amber-50 text-amber-600',  color: 'text-amber-600'   },
            ].map(s => (
              <Card key={s.label} className="border border-slate-200 bg-white shadow-sm p-4 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl ${s.bg}`}>{s.icon}</div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{s.label}</p>
                    <p className={`text-2xl font-extrabold ${s.color}`}>
                      {s.value} <span className="text-xs font-normal text-slate-400">Guru</span>
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Tabel */}
          <Card className="border border-slate-200 bg-white shadow-sm rounded-2xl overflow-hidden p-5">
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <div className="relative min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Cari nama Guru Tahfizh..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={filterLembaga}
                  onChange={e => setFilterLembaga(e.target.value)}
                  className="border border-slate-200 rounded-lg px-2.5 py-2 text-xs bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="all">Semua Lembaga</option>
                  <option value="SDITA">SDITA</option>
                  <option value="SMPITA">SMPITA</option>
                  <option value="SMAITA">SMAITA</option>
                  <option value="MTA">MTA</option>
                </select>
              </div>
              <Button variant="ghost" size="sm" onClick={loadGuruData} disabled={loadingGuru} className="text-xs text-slate-600 h-9">
                <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loadingGuru ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>

            <div className="border border-slate-100 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4 w-12">No</th>
                    <th className="py-3 px-4">Nama Lengkap & Gelar</th>
                    <th className="py-3 px-4">Lembaga</th>
                    <th className="py-3 px-4">Gender</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Status di Mootabaah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGuru.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        {loadingGuru ? 'Memuat daftar Guru Tahfizh...' : 'Tidak ada Guru Tahfizh ditemukan.'}
                      </td>
                    </tr>
                  ) : filteredGuru.map((g, idx) => {
                    const isSynced = mootabaahTeacherSet.has(g.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
                    return (
                      <tr key={g.id || idx} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-4 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="py-3 px-4 font-semibold text-slate-800">
                          {g.name}
                          {g.niy && <span className="block text-[10px] text-slate-400 font-normal">NIY: {g.niy}</span>}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">{g.institution}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{g.gender || '-'}</td>
                        <td className="py-3 px-4 text-slate-600 text-[11px] font-mono">{g.email || '-'}</td>
                        <td className="py-3 px-4">
                          {isSynced
                            ? <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle className="w-3 h-3" />Terdaftar</span>
                            : <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200"><AlertCircle className="w-3 h-3" />Belum Ada</span>
                          }
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ═══ Log Aktivitas ══════════════════════════════════════════════════ */}
      <Card className="border-emerald-100 bg-white shadow-sm overflow-hidden rounded-2xl">
        <CardHeader className="bg-slate-50 border-b border-slate-100 flex flex-row items-center justify-between py-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <RefreshCw className={`h-5 w-5 ${syncing ? 'animate-spin' : ''} text-emerald-600`} />
            Log Aktivitas Sinkronisasi
          </CardTitle>
          {syncing && (
            <span className="text-xs font-bold text-emerald-600 animate-pulse uppercase tracking-widest">Processing...</span>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <div className="bg-slate-900 text-slate-300 p-6 font-mono text-sm h-52 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
            {logs.length === 0
              ? <div className="text-slate-600 italic">Belum ada aktivitas...</div>
              : logs.map((log, i) => (
                <div key={i} className="mb-1.5 flex items-start gap-2">
                  <span className="text-slate-500 shrink-0">[{new Date().toLocaleTimeString()}]</span>
                  <span className={log.startsWith('ERROR') ? 'text-red-400' : 'text-emerald-400'}>
                    {log.startsWith('ERROR') ? <XCircle size={13} className="inline mr-1" /> : <ChevronRight size={13} className="inline mr-1" />}
                  </span>
                  <span>{log}</span>
                </div>
              ))
            }
          </div>
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-sm text-blue-800">
          <strong>Informasi Sinkronisasi:</strong> Data ditarik menggunakan REST API Cloudflare Mootabaah
          (<code>mootabaah.pages.dev</code>) dengan autentikasi API key. Data yang disinkronisasi mencakup
          totalHafalan, guruHalaqah, kelas, serta profil lengkap santri per jenjang.
        </div>
      </div>
    </div>
  );
};

export default TahfidzSyncPage;
