import React, { useState, useEffect, useMemo } from 'react';
import { ref, get } from '@/services/d1/rtdbShim';
import { useStudentData } from '@/hooks/useStudentData';
import { useAuth } from '@/contexts/AuthContext';
import { profileHasStaffEvidence } from '@/lib/authRole';
import { useToast } from '@/components/ui/use-toast';
import { useNavigate } from 'react-router-dom';
import { format, subDays, startOfDay, endOfDay, startOfMonth, eachDayOfInterval } from 'date-fns';
import { id } from 'date-fns/locale';
import { DateRange } from 'react-day-picker';
import {
  Users, AlertTriangle, BookOpenCheck, TrendingUp, TrendingDown,
  Calendar as CalendarIcon, Crown, Radio, Wifi, WifiOff,
  BarChart3, PieChart, Clock, ChevronRight, Activity,
  GraduationCap, Layers, UserCheck, Target, Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn, formatInstitution } from '@/lib/utils';
import { hitungStatistikSantri } from '@/utils/santriTerhalaqah';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart as RechartsPieChart, Pie, Cell, Legend, LineChart, Line, Area, AreaChart
} from 'recharts';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { formatDistanceToNow } from 'date-fns';

// ── Types ──────────────────────────────────────────────────────────────────
interface ViolationDoc {
  id: string;
  namaSantri: string;
  jenisPelanggaran: string;
  tanggal: { toDate: () => Date };
  isDeleted?: boolean;
}

interface LiveSettings {
  isLive?: boolean;
  youtubeUrl?: string;
  title?: string;
}

// ── Color palette ──────────────────────────────────────────────────────────
const CHART_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

// ── Mini components ────────────────────────────────────────────────────────
const StatCard = ({
  icon: Icon, label, value, sub, color, onClick, trend, loading
}: {
  icon: React.ElementType; label: string; value: string | number;
  sub?: string; color: string; onClick?: () => void; trend?: number; loading?: boolean;
}) => (
  <div
    onClick={onClick}
    className={cn(
      'relative overflow-hidden rounded-2xl p-5 transition-all duration-300',
      'border border-white/10 backdrop-blur-sm',
      'bg-gradient-to-br from-white/5 to-white/[0.02]',
      onClick && 'cursor-pointer hover:scale-[1.02] hover:shadow-xl hover:border-white/20'
    )}
    style={{ boxShadow: `0 4px 24px -4px ${color}30` }}
  >
    {/* Glow blob */}
    <div className="absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-20 blur-2xl" style={{ backgroundColor: color }} />

    <div className="relative flex items-start justify-between">
      <div className="flex-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-2">{label}</p>
        {loading ? (
          <Skeleton className="h-9 w-24 mb-1 bg-white/10" />
        ) : (
          <p className="text-3xl font-extrabold text-white tabular-nums">{value}</p>
        )}
        {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
        {trend !== undefined && !loading && (
          <div className={cn('flex items-center gap-1 mt-2 text-xs font-semibold', trend >= 0 ? 'text-red-400' : 'text-emerald-400')}>
            {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            <span>{Math.abs(trend)}% vs kemarin</span>
          </div>
        )}
      </div>
      <div className="p-3 rounded-xl" style={{ backgroundColor: `${color}25` }}>
        <Icon className="w-6 h-6" style={{ color }} />
      </div>
    </div>
  </div>
);

import { useLembaga } from '@/contexts/LembagaContext';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { LembagaSelector } from '@/components/LembagaSelector';

// ── Main component ─────────────────────────────────────────────────────────
const DashboardPage = () => {
  const { currentUser, role, roles, position, positions } = useAuth();
  const { students, loading: studentsLoading } = useStudentData();
  const { activeLembaga, isFiltered, activeLembagaInfo, filterByActiveLembaga } = useLembaga();
  const canSeeTkta = useCanSeeTkta();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Redirect parent to parent dashboard if they land here
  useEffect(() => {
    if (role === 'ortu') {
      const isStaff = profileHasStaffEvidence({ role, roles, position, positions });
      if (!isStaff) {
        navigate('/ortu-dashboard', { replace: true });
      }
    }
  }, [role, roles, position, positions, navigate]);

  // Filter students based on active lembaga
  const displayedStudents = useMemo(() => {
    return filterByActiveLembaga(students);
  }, [students, filterByActiveLembaga]);

  // Tabs
  const [activeTab, setActiveTab] = useState<'ringkasan' | 'statistik' | 'riwayat'>('ringkasan');

  // Date range
  const [date, setDate] = useState<DateRange | undefined>({
    from: subDays(new Date(), 29),
    to: new Date(),
  });

  // Data states
  const [stats, setStats] = useState({ totalInPeriod: 0, today: 0, yesterday: 0 });
  const [chartBar, setChartBar] = useState<{ label: string; total: number }[]>([]);
  const [chartPie, setChartPie] = useState<{ name: string; value: number }[]>([]);
  const [recentViolations, setRecentViolations] = useState<ViolationDoc[]>([]);
  const [trendLine, setTrendLine] = useState<{ date: string; total: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [liveSettings, setLiveSettings] = useState<LiveSettings>({});

  // ── Live settings (one-time read; this is config, not high-frequency state) ─────────────────────────────────────
  useEffect(() => {
    let isMounted = true;

    const fetchLiveSettings = async () => {
      try {
        const snap = await get(ref('liveSettings'));
        if (isMounted && snap.exists()) {
          setLiveSettings(snap.val());
        }
      } catch (error) {
        console.error('Error fetching liveSettings:', error);
      }
    };

    fetchLiveSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  // ── Violations data ──────────────────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      if (!date?.from || !date?.to) return;
      setLoading(true);
      try {
        const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
        const start = startOfDay(date.from).toISOString().split('T')[0];
        const end = endOfDay(date.to).toISOString().split('T')[0];

        // Fetch filtered by date range
        const qs = new URLSearchParams({ start_date: start, end_date: end, limit: '500' });
        const res = await fetch(`${BASE_URL}/api/pelanggaran?${qs}`);
        const json: any = await res.json();
        const allDocs: ViolationDoc[] = (json.ok && Array.isArray(json.data) ? json.data : [])
          .filter((v: any) => !v.isDeleted)
          .map((v: any) => ({ ...v, tanggal: { toDate: () => new Date(v.tanggal) } as any }));

        // Stats
        const todayStart = startOfDay(new Date());
        const yesterdayStart = startOfDay(subDays(new Date(), 1));
        const todayCount = allDocs.filter(v => v.tanggal.toDate() >= todayStart).length;
        const yesterdayCount = allDocs.filter(v => {
          const d = v.tanggal.toDate();
          return d >= yesterdayStart && d < todayStart;
        }).length;

        setStats({ totalInPeriod: allDocs.length, today: todayCount, yesterday: yesterdayCount });

        // Bar chart – daily for the last 14 days
        const days = eachDayOfInterval({ start: subDays(new Date(), 13), end: new Date() });
        const dailyMap: Record<string, number> = {};
        days.forEach(d => { dailyMap[format(d, 'dd/MM')] = 0; });
        allDocs.forEach(v => {
          const key = format(v.tanggal.toDate(), 'dd/MM');
          if (key in dailyMap) dailyMap[key]++;
        });
        setChartBar(Object.entries(dailyMap).map(([label, total]) => ({ label, total })));

        // Trend line (monthly buckets)
        const monthly: Record<string, number> = {};
        allDocs.forEach(v => {
          const key = format(v.tanggal.toDate(), 'MMM yy', { locale: id });
          monthly[key] = (monthly[key] || 0) + 1;
        });
        setTrendLine(Object.entries(monthly).map(([date, total]) => ({ date, total })));

        // Pie chart – by type
        const typeCounts: Record<string, number> = {};
        allDocs.forEach(v => {
          typeCounts[v.jenisPelanggaran] = (typeCounts[v.jenisPelanggaran] || 0) + 1;
        });
        setChartPie(
          Object.entries(typeCounts)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 6)
        );

        // Recent violations — ambil 8 terbaru
        const recentRes = await fetch(`${BASE_URL}/api/pelanggaran?limit=8`);
        const recentJson: any = await recentRes.json();
        setRecentViolations(
          (recentJson.ok && Array.isArray(recentJson.data) ? recentJson.data : [])
            .filter((v: any) => !v.isDeleted)
            .map((v: any) => ({ ...v, tanggal: { toDate: () => new Date(v.tanggal) } as any }))
        );

      } catch (err) {
        console.error(err);
        toast({ title: 'Gagal memuat data dashboard', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [date, toast]);

  // ── Computed ─────────────────────────────────────────────────────────────
  const trend = useMemo(() => {
    if (stats.yesterday === 0) return stats.today > 0 ? 100 : 0;
    return Math.round(((stats.today - stats.yesterday) / stats.yesterday) * 100);
  }, [stats]);

  // Official Lembaga Breakdown (TKTA hanya untuk staf TKTA & admin)
  const studentsByInstitution = useMemo(() => {
    const OFFICIAL_LEMBAGA = [
      ...(canSeeTkta
        ? [{ id: 'TKTA', label: 'TKTA', fullName: "TK Tahfizh Al-Qur'an", color: '#ec4899' }]
        : []),
      { id: 'MTA', label: 'MTA', fullName: "Manzhumah Takhoshush", color: '#0d9488' },
      { id: 'SDITA', label: 'SDITA', fullName: "SD Islam Tahfizh", color: '#f59e0b' },
      { id: 'SMPITA', label: 'SMPITA', fullName: "SMP Islam Tahfizh", color: '#2563eb' },
      { id: 'SMAITA', label: 'SMAITA', fullName: "SMA Islam Tahfizh", color: '#4f46e5' },
    ];

    return OFFICIAL_LEMBAGA.map(item => {
      const stats = hitungStatistikSantri(students.filter(s => formatInstitution(s.tingkat) === item.id));
      // TKTA tidak memakai halaqah; kartunya menghitung santri aktif.
      const pakaiHalaqah = item.id !== 'TKTA';
      return {
        name: item.label,
        fullName: item.fullName,
        color: item.color,
        count: pakaiHalaqah ? stats.terhalaqah : stats.aktif,
        belum: pakaiHalaqah ? stats.belumTerhalaqah : 0,
      };
    });
  }, [students, canSeeTkta]);

  const displayedSantri = useMemo(() => {
    if (!isFiltered) {
      return {
        count: studentsByInstitution.reduce((sum, inst) => sum + inst.count, 0),
        belum: studentsByInstitution.reduce((sum, inst) => sum + inst.belum, 0),
      };
    }
    const stats = hitungStatistikSantri(displayedStudents);
    return { count: stats.terhalaqah, belum: stats.belumTerhalaqah };
  }, [studentsByInstitution, displayedStudents, isFiltered]);

  const adminName = currentUser?.displayName?.split(' ')[0] || 'Admin';
  const isLive = liveSettings?.isLive === true;

  // ── Tab content ───────────────────────────────────────────────────────────
  const renderRingkasan = () => (
    <div className="space-y-6">
      {/* Live + Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Live Streaming Card */}
        <div
          className={cn(
            'relative rounded-2xl p-5 overflow-hidden transition-all duration-300 border col-span-1',
            isLive
              ? 'bg-gradient-to-br from-rose-900/80 to-slate-900 border-rose-500/40'
              : 'bg-gradient-to-br from-slate-800/80 to-slate-900 border-white/10'
          )}
          style={{ boxShadow: isLive ? '0 4px 24px -4px rgba(239,68,68,0.4)' : undefined }}
        >
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {isLive ? (
              <>
                <span className="animate-ping absolute h-2 w-2 rounded-full bg-red-400 opacity-75" />
                <span className="relative h-2 w-2 rounded-full bg-red-500" />
              </>
            ) : (
              <WifiOff className="w-4 h-4 text-slate-500" />
            )}
          </div>
          <Radio className={cn('w-7 h-7 mb-3', isLive ? 'text-red-400' : 'text-slate-500')} />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Live Streaming</p>
          <p className={cn('text-lg font-bold mt-1', isLive ? 'text-white' : 'text-slate-500')}>
            {isLive ? 'SEDANG LIVE' : 'TIDAK LIVE'}
          </p>
          {isLive && liveSettings.title && (
            <p className="text-xs text-red-300 mt-1 truncate">{liveSettings.title}</p>
          )}
        </div>

        <StatCard
          icon={BookOpenCheck}
          label="Total Periode"
          value={stats.totalInPeriod}
          sub="Pelanggaran tercatat"
          color="#ef4444"
          onClick={() => navigate('/pelanggaran')}
          loading={loading}
        />
        <StatCard
          icon={AlertTriangle}
          label="Hari Ini"
          value={stats.today}
          sub="Update terbaru"
          color="#f59e0b"
          onClick={() => navigate('/pelanggaran')}
          trend={trend}
          loading={loading}
        />
        <StatCard
          icon={Users}
          label={isFiltered ? `Santri ${activeLembagaInfo.shortName}` : 'Total Santri'}
          value={displayedSantri.count}
          sub={
            displayedSantri.belum > 0
              ? `${isFiltered ? `Unit ${activeLembagaInfo.shortName} · ` : ''}${displayedSantri.belum} belum terplot`
              : isFiltered
                ? `Unit ${activeLembagaInfo.shortName} · terhalaqah`
                : 'Santri terhalaqah'
          }
          color="#10b981"
          onClick={() => navigate('/students')}
          loading={studentsLoading}
        />
      </div>

      {/* Santri 4 Lembaga Resmi */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              {studentsByInstitution.length} Lembaga Resmi Ponpes
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Total: {studentsByInstitution.reduce((sum, inst) => sum + inst.count, 0)} santri
          </span>
        </div>

        <div className={`grid grid-cols-2 gap-3 ${canSeeTkta ? 'sm:grid-cols-3 lg:grid-cols-5' : 'sm:grid-cols-4'}`}>
          {studentsByInstitution.map((inst) => {
            const isSelected = activeLembaga === inst.name;
            return (
              <div
                key={inst.name}
                className={cn(
                  "rounded-2xl p-4 border transition-all cursor-pointer",
                  isSelected
                    ? "bg-white/15 border-emerald-400/60 shadow-lg"
                    : "border-white/10 bg-white/5 hover:bg-white/10"
                )}
                onClick={() => navigate('/students')}
                style={{ boxShadow: isSelected ? `0 4px 20px -4px ${inst.color}40` : undefined }}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 rounded-xl" style={{ backgroundColor: `${inst.color}25` }}>
                    <GraduationCap className="w-4 h-4" style={{ color: inst.color }} />
                  </div>
                  {isSelected && (
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Aktif
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-white">{inst.name}</p>
                  <p className="text-[10px] text-slate-400 truncate mb-1">{inst.fullName}</p>
                  <p className="text-2xl font-black text-white tabular-nums">{inst.count} <span className="text-xs font-normal text-slate-400">santri</span></p>
                  {inst.belum > 0 && (
                    <p className="text-[10px] font-semibold text-amber-300 mt-0.5">{inst.belum} belum terplot</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bar Chart – Pantauan Singkat */}
      <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-400" />
              PANTAUAN SINGKAT
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Pelanggaran 14 hari terakhir</p>
          </div>
          <Badge variant="outline" className="text-emerald-400 border-emerald-400/30 bg-emerald-400/10">
            Harian
          </Badge>
        </div>
        {loading ? (
          <Skeleton className="h-48 w-full bg-white/10 rounded-xl" />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartBar} barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12, color: '#f1f5f9' }}
                cursor={{ fill: '#ffffff08' }}
              />
              <Bar dataKey="total" name="Pelanggaran" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Recent Violations */}
      <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-400" />
            AKTIVITAS TERBARU
          </h3>
          <Button
            variant="ghost"
            size="sm"
            className="text-indigo-400 hover:text-indigo-300 hover:bg-indigo-400/10 text-xs"
            onClick={() => navigate('/pelanggaran')}
          >
            Lihat Semua <ChevronRight className="w-3 h-3 ml-1" />
          </Button>
        </div>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full bg-white/10" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-2/3 bg-white/10" />
                  <Skeleton className="h-3 w-1/3 bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        ) : recentViolations.length > 0 ? (
          <div className="space-y-3">
            {recentViolations.map((v) => (
              <div key={v.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 transition-all group">
                <Avatar className="h-10 w-10 ring-2 ring-white/10">
                  <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-sm font-bold">
                    {v.namaSantri?.charAt(0) || '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{v.namaSantri}</p>
                  <p className="text-xs text-slate-400 truncate">{v.jenisPelanggaran}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-slate-500">
                    {formatDistanceToNow(v.tanggal.toDate(), { addSuffix: true, locale: id })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500 text-sm text-center py-8">Tidak ada pelanggaran dalam periode ini.</p>
        )}
      </div>
    </div>
  );

  const renderStatistik = () => (
    <div className="space-y-6">
      {/* Trend Line */}
      <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              TREN PELANGGARAN
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Berdasarkan periode yang dipilih</p>
          </div>
        </div>
        {loading ? (
          <Skeleton className="h-52 w-full bg-white/10 rounded-xl" />
        ) : trendLine.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trendLine}>
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
              <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12, color: '#f1f5f9' }} />
              <Area type="monotone" dataKey="total" name="Pelanggaran" stroke="#10b981" fill="url(#colorTotal)" strokeWidth={2.5} dot={{ fill: '#10b981', r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-slate-500 text-sm text-center py-10">Tidak ada data untuk periode ini.</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie chart */}
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-6">
          <h3 className="text-base font-bold text-white flex items-center gap-2 mb-4">
            <PieChart className="w-5 h-5 text-purple-400" />
            DISTRIBUSI JENIS
          </h3>
          {loading ? (
            <Skeleton className="h-52 w-full bg-white/10 rounded-xl" />
          ) : chartPie.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <RechartsPieChart>
                <Pie data={chartPie} cx="50%" cy="50%" innerRadius={55} outerRadius={90} dataKey="value" paddingAngle={3} nameKey="name">
                  {chartPie.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12, color: '#f1f5f9' }} />
                <Legend formatter={(val) => <span style={{ color: '#94a3b8', fontSize: 11 }}>{val}</span>} />
              </RechartsPieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-slate-500 text-sm text-center py-10">Tidak ada data.</p>
          )}
        </div>

        {/* Santri per institusi bar */}
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-6">
          <h3 className="text-base font-bold text-white flex items-center gap-2 mb-4">
            <Layers className="w-5 h-5 text-sky-400" />
            SANTRI PER INSTITUSI
          </h3>
          {studentsLoading ? (
            <Skeleton className="h-52 w-full bg-white/10 rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={studentsByInstitution} layout="vertical" barSize={24}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis dataKey="name" type="category" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} width={70} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12, color: '#f1f5f9' }} />
                <Bar dataKey="count" name="Santri" fill="#06b6d4" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );

  const renderRiwayat = () => (
    <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm overflow-hidden">
      <div className="p-6 border-b border-white/10 flex items-center justify-between">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-400" />
          RIWAYAT PELANGGARAN
        </h3>
        <Button
          size="sm"
          className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30 text-xs"
          onClick={() => navigate('/pelanggaran')}
        >
          Kelola Data
        </Button>
      </div>
      {loading ? (
        <div className="p-6 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full bg-white/10 rounded-xl" />
          ))}
        </div>
      ) : recentViolations.length > 0 ? (
        <div className="divide-y divide-white/5">
          {recentViolations.map((v, i) => (
            <div key={v.id} className="flex items-center gap-4 px-6 py-4 hover:bg-white/5 transition-all">
              <span className="text-xs font-bold text-slate-600 w-5 text-center">{i + 1}</span>
              <Avatar className="h-9 w-9 ring-2 ring-white/10 shrink-0">
                <AvatarFallback className="bg-gradient-to-br from-amber-500 to-orange-600 text-white text-xs font-bold">
                  {v.namaSantri?.charAt(0) || '?'}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{v.namaSantri}</p>
                <p className="text-xs text-slate-400 truncate">{v.jenisPelanggaran}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-medium text-slate-300">
                  {format(v.tanggal.toDate(), 'dd MMM yyyy', { locale: id })}
                </p>
                <p className="text-xs text-slate-500">
                  {format(v.tanggal.toDate(), 'HH:mm')}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-500 text-sm text-center py-16">Tidak ada riwayat pelanggaran.</p>
      )}
    </div>
  );

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-4 md:p-6 lg:p-8">
      {/* ── Header Banner ──────────────────────────────────────────────────── */}
      <div className="relative rounded-2xl overflow-hidden mb-6 p-6 md:p-8"
        style={{
          background: 'linear-gradient(135deg, #064e3b 0%, #065f46 40%, #047857 70%, #0d9488 100%)',
          boxShadow: '0 8px 40px -8px rgba(16,185,129,0.5)'
        }}
      >
        {/* Decorative blobs */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-400/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-1/3 w-52 h-52 bg-teal-400/10 rounded-full blur-2xl translate-y-1/2" />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Crown className="w-5 h-5 text-yellow-400 fill-yellow-400" />
              <Badge className="bg-yellow-400/20 text-yellow-300 border-yellow-400/30 text-xs font-bold tracking-wider">
                ADMINISTRATOR
              </Badge>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              AHLAN, {adminName.toUpperCase()}! 👑
            </h1>
            <p className="text-emerald-200 text-sm mt-1 font-medium tracking-wide">
              APLIKASI ICENTRE PONDOK PESANTREN ATTAUHID
            </p>
          </div>

          {/* Date range picker */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="date-range-picker"
                variant="outline"
                className={cn(
                  'bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white',
                  'w-full sm:w-auto min-w-[240px] justify-start backdrop-blur-sm',
                  !date && 'text-emerald-300'
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4 text-emerald-300" />
                {date?.from ? (
                  date.to
                    ? `${format(date.from, 'd LLL yy', { locale: id })} – ${format(date.to, 'd LLL yy', { locale: id })}`
                    : format(date.from, 'd LLL yy', { locale: id })
                ) : (
                  <span className="text-emerald-300">Pilih rentang tanggal</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 border-slate-700 bg-slate-900" align="end">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={date?.from}
                selected={date}
                onSelect={setDate}
                numberOfMonths={2}
                className="text-white"
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* ── Tab Bar ─────────────────────────────────────────────────────────── */}
      <div className="flex gap-1 p-1 bg-white/5 rounded-xl border border-white/10 mb-6 w-fit">
        {([
          { key: 'ringkasan', label: 'RINGKASAN', icon: Activity },
          { key: 'statistik', label: 'STATISTIK', icon: BarChart3 },
          { key: 'riwayat', label: 'RIWAYAT', icon: Clock },
        ] as const).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            id={`tab-${key}`}
            onClick={() => setActiveTab(key)}
            className={cn(
              'flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest transition-all duration-200',
              activeTab === key
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            )}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* ── Tab Content ─────────────────────────────────────────────────────── */}
      <div>
        {activeTab === 'ringkasan' && renderRingkasan()}
        {activeTab === 'statistik' && renderStatistik()}
        {activeTab === 'riwayat' && renderRiwayat()}
      </div>
    </div>
  );
};

export default DashboardPage;