import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
// Laporan muroqobah dibaca dari Cloudflare D1 (koleksi: muroqobah).
import { ref, get } from '@/services/d1/rtdbShim';
import { format, startOfMonth, endOfMonth, getWeekOfMonth } from 'date-fns';
import { id } from 'date-fns/locale';
import {
  Calendar,
  Clock,
  ChevronLeft,
  CalendarDays,
  FileSpreadsheet,
  BarChart3,
  Settings,
  Plus,
  Trash2,
  Home,
  TrendingUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { MuroqobahService } from '@/services/muroqobahService';
import { AdminDataService, AsramaData } from '@/services/adminDataService';
import { ASRAMA_LIST } from '@/utils/monicaShared';

interface MuroqobahRecord {
  id: string;
  asrama: string;
  officerId: string;
  officerName: string;
  date: string;
  time: string;
  score: number;
  maxScore: number;
  percentage: number;
  results: Record<string, string>;
  notes?: Record<string, string>;
  timestamp: number;
}

type PeriodMode = 'bulanan' | 'pekanan' | 'tahunan' | 'rentang';

function getStatusBadgeClass(pct: number): string {
  if (pct >= 80) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (pct >= 60) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

function getStatusLabel(pct: number): string {
  if (pct >= 80) return 'Baik';
  if (pct >= 60) return 'Cukup';
  return 'Perlu Pembinaan';
}

export default function MuroqobahReportPage() {
  const navigate = useNavigate();
  const { role, roles = [] } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin' || roles.includes('admin') || roles.includes('super_admin');
  const isMusyrif = role === 'musyrif' || roles.includes('musyrif') || role === 'admin_asrama' || roles.includes('admin_asrama');
  const { toast } = useToast();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<MuroqobahRecord[]>([]);
  const [dynamicCats, setDynamicCats] = useState<any[]>([]);
  const [asramaList, setAsramaList] = useState<AsramaData[]>([]);

  const now = new Date();
  const currentYear = now.getFullYear();
  const [periodMode, setPeriodMode] = useState<PeriodMode>('bulanan');
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth().toString());
  const [selectedYear, setSelectedYear] = useState(currentYear.toString());
  const [selectedAsrama, setSelectedAsrama] = useState<string>('all');
  const [startDate, setStartDate] = useState(format(startOfMonth(now), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(endOfMonth(now), 'yyyy-MM-dd'));

  const [selectedDetail, setSelectedDetail] = useState<MuroqobahRecord | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Edit State
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editChecklist, setEditChecklist] = useState<Record<string, string>>({});
  const [editNotes, setEditNotes] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const yearOptions = useMemo(() => {
    const start = 2024;
    const end = Math.max(2026, currentYear + 1);
    const list: number[] = [];
    for (let y = start; y <= end; y++) list.push(y);
    return list;
  }, [currentYear]);

  const mergedAsramaOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; musyrif?: string }>();
    ASRAMA_LIST.forEach((a) => map.set(a.id, { id: a.id, name: a.name }));
    asramaList.forEach((a) => map.set(a.id, { id: a.id, name: a.name, musyrif: a.musyrif }));
    return Array.from(map.values());
  }, [asramaList]);

  const getAsramaName = (asramaId: string) => {
    return mergedAsramaOptions.find((a) => a.id === asramaId)?.name || asramaId;
  };

  useEffect(() => {
    setLoading(true);
    // OPTIMIZED: muroqobah - one-time fetch (laporan historis)
    get(ref(null, 'muroqobah'))
      .then((snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();
          const list = Object.keys(data).map((key) => ({
            ...data[key],
            id: key,
          })) as MuroqobahRecord[];
          list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
          setRecords(list);
        } else {
          setRecords([]);
        }
      })
      .catch((err) => {
        console.error(err);
        toast({ title: 'Gagal memuat data', description: 'Periksa koneksi Anda.', variant: 'destructive' });
      })
      .finally(() => setLoading(false));

    const unsubSettings = MuroqobahService.subscribeToSettings(setDynamicCats);
    const unsubAsrama = AdminDataService.subscribeToAsrama(setAsramaList);

    return () => {
      unsubSettings();
      unsubAsrama();
    };
  }, [toast]);

  const handleSaveEdit = async () => {
    if (!selectedDetail) return;
    setSavingEdit(true);
    try {
      const totalItems = dynamicCats.reduce((acc, cat) => acc + cat.items.length, 0);
      const score = Object.values(editChecklist).filter((v) => v === 'yes').length;
      const percentage = totalItems > 0 ? Math.round((score / totalItems) * 100) : 0;

      const muroRef = ref(null, `muroqobah/${selectedDetail.id}`);
      const updatedRecord: MuroqobahRecord = {
        ...selectedDetail,
        results: editChecklist,
        notes: editNotes,
        score,
        maxScore: totalItems || selectedDetail.maxScore,
        percentage,
      };

      // Tulis ulang satu dokumen muroqobah di D1 (koleksi: muroqobah, id = kunci entri).
      const { set } = await import('@/services/d1/rtdbShim');
      await set(muroRef, updatedRecord);

      toast({ title: 'Berhasil diperbarui', description: 'Laporan Muroqobah berhasil diubah.' });
      setIsEditDialogOpen(false);
      setRecords((prev) => prev.map((r) => (r.id === selectedDetail.id ? updatedRecord : r)));
    } catch (error) {
      console.error(error);
      toast({ title: 'Gagal memperbarui', variant: 'destructive' });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteRecord = async (rec: MuroqobahRecord) => {
    if (!isAdmin) return;
    const ok = await confirm({
      title: 'Hapus laporan Muroqobah ini?',
      description: `Asrama ${getAsramaName(rec.asrama)} — tanggal ${rec.date}. Data akan dihapus permanen.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      await MuroqobahService.deleteSession(rec.id);
      setRecords((prev) => prev.filter((r) => r.id !== rec.id));
      toast({ title: 'Laporan dihapus', description: 'Data muroqobah berhasil dihapus.' });
    } catch (error) {
      console.error(error);
      toast({ title: 'Gagal menghapus', variant: 'destructive' });
    }
  };

  const filteredData = useMemo(() => {
    const month = parseInt(selectedMonth, 10);
    const year = parseInt(selectedYear, 10);

    return records.filter((rec) => {
      if (!rec.date) return false;
      const aMatch = selectedAsrama === 'all' || rec.asrama === selectedAsrama;
      if (!aMatch) return false;

      if (periodMode === 'rentang') {
        if (startDate && rec.date < startDate) return false;
        if (endDate && rec.date > endDate) return false;
        return true;
      }

      const d = new Date(`${rec.date}T00:00:00`);
      if (Number.isNaN(d.getTime())) return false;

      if (periodMode === 'tahunan') {
        return d.getFullYear() === year;
      }

      // bulanan & pekanan sama-sama menyaring bulan + tahun terpilih
      return d.getMonth() === month && d.getFullYear() === year;
    });
  }, [records, periodMode, selectedMonth, selectedYear, selectedAsrama, startDate, endDate]);

  const averagePercentage = useMemo(() => {
    if (filteredData.length === 0) return 0;
    return Math.round(
      filteredData.reduce((acc, r) => acc + (r.percentage || 0), 0) / filteredData.length
    );
  }, [filteredData]);

  // Rekap Pekanan dalam bulan terpilih (Pekan 1 - Pekan 5)
  const weeklyRecap = useMemo(() => {
    const buckets: Record<
      number,
      { week: number; count: number; totalPct: number; totalScore: number; maxTotal: number; asramaSet: Set<string> }
    > = {};

    filteredData.forEach((rec) => {
      const d = new Date(`${rec.date}T00:00:00`);
      const weekNum = getWeekOfMonth(d, { weekStartsOn: 1 });
      if (!buckets[weekNum]) {
        buckets[weekNum] = { week: weekNum, count: 0, totalPct: 0, totalScore: 0, maxTotal: 0, asramaSet: new Set() };
      }
      buckets[weekNum].count += 1;
      buckets[weekNum].totalPct += rec.percentage || 0;
      buckets[weekNum].totalScore += rec.score || 0;
      buckets[weekNum].maxTotal += rec.maxScore || 0;
      buckets[weekNum].asramaSet.add(rec.asrama);
    });

    return Object.values(buckets)
      .sort((a, b) => a.week - b.week)
      .map((b) => ({
        ...b,
        avgPct: b.count > 0 ? Math.round(b.totalPct / b.count) : 0,
        asramaCount: b.asramaSet.size,
      }));
  }, [filteredData]);

  // Rekap Bulanan dalam tahun terpilih (12 bulan)
  const monthlyRecap = useMemo(() => {
    const year = parseInt(selectedYear, 10);
    const months = Array.from({ length: 12 }, (_, idx) => ({
      monthIdx: idx,
      label: format(new Date(year, idx, 1), 'MMMM', { locale: id }),
      count: 0,
      totalPct: 0,
      asramaSet: new Set<string>(),
    }));

    records.forEach((rec) => {
      if (!rec.date) return;
      const aMatch = selectedAsrama === 'all' || rec.asrama === selectedAsrama;
      if (!aMatch) return;
      const d = new Date(`${rec.date}T00:00:00`);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== year) return;
      const m = months[d.getMonth()];
      m.count += 1;
      m.totalPct += rec.percentage || 0;
      m.asramaSet.add(rec.asrama);
    });

    return months.map((m) => ({
      monthIdx: m.monthIdx,
      label: m.label,
      count: m.count,
      avgPct: m.count > 0 ? Math.round(m.totalPct / m.count) : 0,
      asramaCount: m.asramaSet.size,
    }));
  }, [records, selectedYear, selectedAsrama]);

  // Rekap Per Asrama pada periode aktif
  const asramaRecap = useMemo(() => {
    const map: Record<
      string,
      {
        asramaId: string;
        count: number;
        totalPct: number;
        minPct: number;
        maxPct: number;
        lastDate: string;
      }
    > = {};

    filteredData.forEach((rec) => {
      const pct = rec.percentage || 0;
      if (!map[rec.asrama]) {
        map[rec.asrama] = {
          asramaId: rec.asrama,
          count: 0,
          totalPct: 0,
          minPct: pct,
          maxPct: pct,
          lastDate: rec.date,
        };
      }
      const entry = map[rec.asrama];
      entry.count += 1;
      entry.totalPct += pct;
      entry.minPct = Math.min(entry.minPct, pct);
      entry.maxPct = Math.max(entry.maxPct, pct);
      if (rec.date > entry.lastDate) entry.lastDate = rec.date;
    });

    return Object.values(map)
      .map((entry) => ({
        ...entry,
        name: getAsramaName(entry.asramaId),
        avgPct: entry.count > 0 ? Math.round(entry.totalPct / entry.count) : 0,
      }))
      .sort((a, b) => b.avgPct - a.avgPct);
  }, [filteredData, mergedAsramaOptions]);

  const periodLabel = useMemo(() => {
    const year = parseInt(selectedYear, 10);
    const month = parseInt(selectedMonth, 10);
    if (periodMode === 'tahunan') return `Tahun ${year}`;
    if (periodMode === 'rentang') return `${startDate} s.d. ${endDate}`;
    return format(new Date(year, month, 1), 'MMMM yyyy', { locale: id });
  }, [periodMode, selectedYear, selectedMonth, startDate, endDate]);

  const exportCSV = () => {
    let csvContent = `Rekap Laporan Muroqobah (${periodMode.toUpperCase()}) - ${periodLabel}\n\n`;

    csvContent += 'RINGKASAN PER ASRAMA\n';
    csvContent += 'Asrama,Jumlah Pemeriksaan,Rata-rata Skor,Skor Terendah,Skor Tertinggi,Terakhir Diperiksa\n';
    asramaRecap.forEach((row) => {
      csvContent += `"${row.name}","${row.count}","${row.avgPct}%","${row.minPct}%","${row.maxPct}%","${row.lastDate}"\n`;
    });

    if (periodMode === 'pekanan') {
      csvContent += '\nREKAP PEKANAN\n';
      csvContent += 'Pekan,Jumlah Laporan,Asrama Terpantau,Rata-rata Skor,Status\n';
      weeklyRecap.forEach((w) => {
        csvContent += `"Pekan ${w.week}","${w.count}","${w.asramaCount}","${w.avgPct}%","${getStatusLabel(w.avgPct)}"\n`;
      });
    } else if (periodMode === 'tahunan') {
      csvContent += '\nREKAP BULANAN\n';
      csvContent += 'Bulan,Jumlah Laporan,Asrama Terpantau,Rata-rata Skor,Status\n';
      monthlyRecap.forEach((m) => {
        csvContent += `"${m.label}","${m.count}","${m.asramaCount}","${m.avgPct}%","${m.count > 0 ? getStatusLabel(m.avgPct) : '-'}"\n`;
      });
    }

    csvContent += '\nDETAIL LAPORAN HARIAN\n';
    csvContent += 'Tanggal,Waktu,Asrama,Musyrif/Petugas,Skor,Persentase\n';
    filteredData.forEach((row) => {
      csvContent += `"${row.date}","${row.time || '-'}","${getAsramaName(row.asrama)}","${row.officerName}","${row.score}/${row.maxScore}","${row.percentage}%"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Rekap_Muroqobah_${periodLabel.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-slate-200/50 text-slate-600 flex items-center justify-center hover:bg-slate-300 transition-all"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-indigo-900">Rekap Laporan Muroqobah</h1>
            <p className="text-gray-500 text-sm">Monitoring & rekap berkala kebersihan, kegiatan, dan adab asrama.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => navigate('/muroqobah')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
          >
            <Plus size={16} /> Isi Muroqobah
          </Button>
          {isAdmin && (
            <Button
              onClick={() => navigate('/admin?tab=categories')}
              variant="outline"
              className="border-slate-200 text-slate-700 hover:bg-slate-50 gap-2"
            >
              <Settings size={16} /> Pengaturan
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-indigo-600 text-white border-none shadow-md">
          <CardContent className="p-6">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-indigo-100 text-xs font-bold uppercase tracking-wider">Total Laporan</p>
                <h3 className="text-3xl font-black mt-1">{filteredData.length}</h3>
              </div>
              <Calendar className="opacity-20" size={40} />
            </div>
            <p className="text-indigo-200 text-[11px] mt-4 font-medium italic">Periode: {periodLabel}</p>
          </CardContent>
        </Card>

        <Card className="bg-emerald-600 text-white border-none shadow-md">
          <CardContent className="p-6">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-emerald-100 text-xs font-bold uppercase tracking-wider">Rata-rata Skor</p>
                <h3 className="text-3xl font-black mt-1">{averagePercentage}%</h3>
              </div>
              <BarChart3 className="opacity-20" size={40} />
            </div>
            <p className="text-emerald-200 text-[11px] mt-4 font-medium italic">
              Status: {filteredData.length > 0 ? getStatusLabel(averagePercentage) : 'Belum ada data'}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-amber-500 text-white border-none shadow-md">
          <CardContent className="p-6">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-amber-100 text-xs font-bold uppercase tracking-wider">Asrama Terpantau</p>
                <h3 className="text-3xl font-black mt-1">
                  {asramaRecap.length}
                  <span className="text-base font-semibold opacity-75">/{mergedAsramaOptions.length}</span>
                </h3>
              </div>
              <Home className="opacity-20" size={40} />
            </div>
            <p className="text-amber-100 text-[11px] mt-4 font-medium italic">Asrama aktif dengan laporan masuk</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Mode Rekap Berkala */}
      <Card className="border-none shadow-lg">
        <CardHeader className="bg-slate-50 border-b border-slate-100 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'bulanan', label: 'Bulanan (Log)', icon: Calendar },
                { id: 'pekanan', label: 'Rekap Pekanan', icon: CalendarDays },
                { id: 'tahunan', label: 'Rekap Tahunan', icon: TrendingUp },
                { id: 'rentang', label: 'Rentang Tanggal', icon: Clock },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = periodMode === tab.id;
              return (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  onClick={() => setPeriodMode(tab.id)}
                  className={cn(
                    'gap-1.5 text-xs font-bold',
                    active
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-none'
                      : 'bg-white text-slate-600 border-slate-200'
                  )}
                >
                  <Icon size={14} /> {tab.label}
                </Button>
              );
            })}
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={selectedAsrama} onValueChange={setSelectedAsrama}>
                <SelectTrigger className="w-full md:w-[200px] bg-white border-slate-200">
                  <SelectValue placeholder="Pilih Asrama" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Asrama</SelectItem>
                  {mergedAsramaOptions.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {(periodMode === 'bulanan' || periodMode === 'pekanan') && (
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="w-full md:w-[150px] bg-white border-slate-200">
                    <SelectValue placeholder="Pilih Bulan" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }).map((_, i) => (
                      <SelectItem key={i} value={i.toString()}>
                        {format(new Date(2020, i, 1), 'MMMM', { locale: id })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {periodMode !== 'rentang' && (
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="w-full md:w-[110px] bg-white border-slate-200">
                    <SelectValue placeholder="Tahun" />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((y) => (
                      <SelectItem key={y} value={y.toString()}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {periodMode === 'rentang' && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-auto bg-white border-slate-200 text-xs"
                  />
                  <span className="text-xs text-slate-500 font-semibold">s.d.</span>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-auto bg-white border-slate-200 text-xs"
                  />
                </div>
              )}
            </div>

            <Button
              onClick={exportCSV}
              variant="outline"
              className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 gap-2"
            >
              <FileSpreadsheet size={16} /> Unduh Rekap CSV
            </Button>
          </div>
        </CardHeader>

        {/* Bagian Rekap Berkala (Pekanan / Tahunan) */}
        {periodMode === 'pekanan' && (
          <CardContent className="p-6 border-b border-slate-100 bg-indigo-50/30">
            <h3 className="text-xs font-black uppercase tracking-wider text-indigo-900 mb-3">
              Rekap Pekanan — {periodLabel}
            </h3>
            {weeklyRecap.length === 0 ? (
              <p className="text-sm text-slate-400 italic">Belum ada laporan pada bulan ini untuk direkap per pekan.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {weeklyRecap.map((w) => (
                  <div key={w.week} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-black text-indigo-700 uppercase">Pekan {w.week}</span>
                      <span
                        className={cn(
                          'text-[10px] font-black px-2 py-0.5 rounded-full border',
                          getStatusBadgeClass(w.avgPct)
                        )}
                      >
                        {w.avgPct}%
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-800">{w.count} Laporan</div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {w.asramaCount} asrama terpantau • {getStatusLabel(w.avgPct)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        )}

        {periodMode === 'tahunan' && (
          <CardContent className="p-6 border-b border-slate-100 bg-indigo-50/30">
            <h3 className="text-xs font-black uppercase tracking-wider text-indigo-900 mb-3">
              Rekap Bulanan — Tahun {selectedYear} (Klik bulan untuk lihat log)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {monthlyRecap.map((m) => (
                <button
                  key={m.monthIdx}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(m.monthIdx.toString());
                    setPeriodMode('bulanan');
                  }}
                  className="text-left bg-white hover:border-indigo-400 rounded-xl border border-slate-200 p-4 shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-black text-slate-800">{m.label}</span>
                    {m.count > 0 && (
                      <span
                        className={cn(
                          'text-[10px] font-black px-2 py-0.5 rounded-full border',
                          getStatusBadgeClass(m.avgPct)
                        )}
                      >
                        {m.avgPct}%
                      </span>
                    )}
                  </div>
                  <div className="text-lg font-black text-indigo-700">{m.count} Laporan</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {m.count > 0 ? `${m.asramaCount} asrama` : 'Belum ada data'}
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        )}

        {/* Ringkasan Kinerja Per Asrama */}
        {asramaRecap.length > 0 && (
          <CardContent className="p-6 border-b border-slate-100">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3">
              Ringkasan Per Asrama ({periodLabel})
            </h3>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="text-[10px] font-black uppercase text-slate-400">Asrama</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Jumlah Cek</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Rata-rata</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Rentang Skor</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-slate-400 text-right">Terakhir Cek</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {asramaRecap.map((row) => (
                    <TableRow key={row.asramaId}>
                      <TableCell className="font-bold text-slate-800 text-sm">{row.name}</TableCell>
                      <TableCell className="text-center font-bold text-indigo-700">{row.count}x</TableCell>
                      <TableCell className="text-center">
                        <span
                          className={cn(
                            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black border',
                            getStatusBadgeClass(row.avgPct)
                          )}
                        >
                          {row.avgPct}% ({getStatusLabel(row.avgPct)})
                        </span>
                      </TableCell>
                      <TableCell className="text-center text-xs text-slate-600">
                        {row.minPct}% – {row.maxPct}%
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-600">
                        {format(new Date(`${row.lastDate}T00:00:00`), 'dd MMM yyyy', { locale: id })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        )}

        {/* Tabel Log Pemeriksaan */}
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow>
                  <TableHead className="py-4 px-6 text-[10px] font-black uppercase text-slate-400">Tanggal</TableHead>
                  <TableHead className="py-4 px-6 text-[10px] font-black uppercase text-slate-400">Asrama</TableHead>
                  <TableHead className="py-4 px-6 text-[10px] font-black uppercase text-slate-400">Musyrif / Petugas</TableHead>
                  <TableHead className="py-4 px-6 text-[10px] font-black uppercase text-slate-400 text-center">Skor</TableHead>
                  <TableHead className="py-4 px-6 text-[10px] font-black uppercase text-slate-400 text-center">Status</TableHead>
                  <TableHead className="py-4 px-6 text-[10px] font-black uppercase text-slate-400 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-slate-400">
                      Memuat data...
                    </TableCell>
                  </TableRow>
                ) : filteredData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-slate-400 italic">
                      Belum ada laporan muroqobah untuk periode ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredData.map((rec) => (
                    <TableRow key={rec.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell className="px-6 py-4">
                        <div className="text-sm font-bold text-slate-700">
                          {format(new Date(`${rec.date}T00:00:00`), 'dd MMM yyyy', { locale: id })}
                        </div>
                        <div className="text-[10px] text-slate-400">{rec.time}</div>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">🏠</span>
                          <div>
                            <div className="text-sm font-bold text-slate-900">{getAsramaName(rec.asrama)}</div>
                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">
                              ID: {rec.asrama}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <div className="text-sm text-slate-600 font-medium">{rec.officerName}</div>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center font-black text-indigo-600 text-lg">
                        {rec.score || 0}
                        <span className="text-xs text-slate-300 font-normal">/{rec.maxScore || 21}</span>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                        <div
                          className={cn(
                            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border',
                            getStatusBadgeClass(rec.percentage || 0)
                          )}
                        >
                          {rec.percentage || 0}%
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-right whitespace-nowrap">
                        {(isAdmin || isMusyrif) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-amber-600 font-bold text-[10px] hover:bg-amber-50 mr-1"
                            onClick={() => {
                              setSelectedDetail(rec);
                              setEditChecklist(rec.results || {});
                              setEditNotes(rec.notes || {});
                              setIsEditDialogOpen(true);
                            }}
                          >
                            EDIT
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-indigo-600 font-bold text-[10px] hover:bg-indigo-50"
                          onClick={() => {
                            setSelectedDetail(rec);
                            setIsDialogOpen(true);
                          }}
                        >
                          DETAIL
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50 ml-1"
                            onClick={() => handleDeleteRecord(rec)}
                            title="Hapus laporan"
                          >
                            <Trash2 size={14} />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      {selectedDetail && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto p-0 border-none">
            <DialogHeader className="p-6 bg-indigo-900 text-white">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-2xl">🏠</div>
                <div>
                  <DialogTitle className="text-xl font-black text-white uppercase tracking-tight">
                    {getAsramaName(selectedDetail.asrama)}
                  </DialogTitle>
                  <DialogDescription className="text-indigo-200 font-medium text-xs">
                    Laporan oleh {selectedDetail.officerName} •{' '}
                    {format(new Date(`${selectedDetail.date}T00:00:00`), 'dd MMMM yyyy', { locale: id })}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
                  <div className="text-[10px] font-black text-indigo-400 uppercase mb-1">Skor Akhir</div>
                  <div className="text-3xl font-black text-indigo-900">
                    {selectedDetail.score}
                    <span className="text-sm text-indigo-300"> / {selectedDetail.maxScore}</span>
                  </div>
                </div>
                <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                  <div className="text-[10px] font-black text-emerald-400 uppercase mb-1">Kelayakan</div>
                  <div className="text-3xl font-black text-emerald-900">{selectedDetail.percentage}%</div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">
                  Rincian Checklist
                </h4>
                {dynamicCats.map((cat) => (
                  <div key={cat.id} className="space-y-2">
                    <div className="text-[10px] font-bold text-slate-900 flex items-center gap-2">
                      <span style={{ color: cat.color }}>{cat.icon}</span> {cat.name}
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 space-y-2">
                      {cat.items.map((item: string, idx: number) => {
                        const status = selectedDetail.results?.[`${cat.id}_${item}`];
                        return (
                          <div key={idx} className="flex justify-between items-start gap-4">
                            <div className="text-[11px] text-slate-600 leading-tight flex-1">{item}</div>
                            <div
                              className={cn(
                                'text-[10px] font-black uppercase px-2 py-0.5 rounded-md',
                                status === 'yes'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : status === 'no'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-slate-200 text-slate-600'
                              )}
                            >
                              {status === 'yes' ? 'YA' : status === 'no' ? 'TIDAK' : '-'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {selectedDetail.notes && Object.keys(selectedDetail.notes).length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">
                    Catatan Khusus
                  </h4>
                  <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                    {Object.entries(selectedDetail.notes).map(([key, val]) => (
                      <div key={key} className="mb-2 last:mb-0">
                        <div className="text-[9px] font-bold text-amber-700 uppercase">
                          {key.split('_')[1] || key}
                        </div>
                        <div className="text-xs text-slate-700">"{val}"</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Dialog */}
      {selectedDetail && (
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 border-none">
            <DialogHeader className="p-6 bg-amber-500 text-white sticky top-0 z-10">
              <div className="flex justify-between items-center">
                <div>
                  <DialogTitle className="text-xl font-black text-white uppercase tracking-tight">
                    Edit Muroqobah {getAsramaName(selectedDetail.asrama)}
                  </DialogTitle>
                  <DialogDescription className="text-amber-100 font-medium text-xs">
                    {format(new Date(`${selectedDetail.date}T00:00:00`), 'dd MMMM yyyy', { locale: id })}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="p-6 space-y-6">
              {dynamicCats.map((cat) => (
                <div key={cat.id} className="space-y-3">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b pb-2">
                    <span style={{ color: cat.color }}>{cat.icon}</span> {cat.name}
                  </div>
                  <div className="grid gap-3">
                    {cat.items.map((item: string, idx: number) => {
                      const itemKey = `${cat.id}_${item}`;
                      const status = editChecklist[itemKey];
                      return (
                        <div
                          key={idx}
                          className="bg-slate-50 p-3 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="text-xs text-slate-700 font-medium md:flex-1">{item}</div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant={status === 'yes' ? 'default' : 'outline'}
                              size="sm"
                              className={cn(
                                'h-8 text-[10px]',
                                status === 'yes' ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-none' : ''
                              )}
                              onClick={() => setEditChecklist((prev) => ({ ...prev, [itemKey]: 'yes' }))}
                            >
                              YA
                            </Button>
                            <Button
                              variant={status === 'no' ? 'default' : 'outline'}
                              size="sm"
                              className={cn(
                                'h-8 text-[10px]',
                                status === 'no' ? 'bg-rose-600 hover:bg-rose-700 text-white border-none' : ''
                              )}
                              onClick={() => setEditChecklist((prev) => ({ ...prev, [itemKey]: 'no' }))}
                            >
                              TIDAK
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Catatan {cat.name}</label>
                    <Input
                      placeholder="Tambahkan catatan jika perlu..."
                      className="mt-1 h-9 text-xs"
                      value={editNotes[cat.id] || ''}
                      onChange={(e) => setEditNotes((prev) => ({ ...prev, [cat.id]: e.target.value }))}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 bg-slate-50 border-t sticky bottom-0 flex justify-end gap-3 z-10">
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Batal
              </Button>
              <Button
                onClick={handleSaveEdit}
                disabled={savingEdit}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
