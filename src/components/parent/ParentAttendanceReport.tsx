import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calendar,
  Check,
  Clock,
  AlertCircle,
  FileText,
  RefreshCw,
  Sunrise,
  BookOpen,
  Sunset,
  Home,
  ChevronLeft,
  ChevronRight,
  Info,
  CalendarDays,
  CheckCircle2,
  XCircle,
  X,
  HeartPulse,
  DoorOpen,
  Filter,
  UserCheck,
} from 'lucide-react';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isWeekend,
  parseISO,
  isSameDay,
} from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { attendanceApi, AbsensiRecord } from '@/services/sipaksaApi';
import { cn } from '@/lib/utils';
import { normalizeAsramaKey, getStudentDormitoryDisplay } from '@/utils/studentUtils';

export interface ChildItem {
  id: string;
  nama: string;
  gender?: string;
  tingkat?: string;
  kelas?: string;
  dormitory?: string;
  points?: number;
  guruHalaqah?: string;
}

interface ParentAttendanceReportProps {
  childrenList: ChildItem[];
  selectedChildId: string;
  onSelectChild?: (childId: string) => void;
}

const ACTIVITIES = [
  { id: 'all', label: 'Semua Aktivitas', icon: CalendarDays },
  { id: 'Pagi', label: 'Pagi (Sekolah)', icon: Sunrise },
  { id: 'Halaqah Pagi', label: 'Halaqah Pagi', icon: BookOpen },
  { id: 'Halaqah Sore', label: 'Halaqah Sore', icon: Sunset },
  { id: 'Kembali Pondok', label: 'Kembali Pondok', icon: Home },
];

const STATUS_META = {
  Hadir: {
    label: 'Hadir',
    symbol: '✓',
    bgBadge: 'bg-primary/10 text-emerald-800 dark:text-primary border-primary/20',
    dotBg: 'bg-primary',
    cardBorder: 'border-primary',
    badgeClass: 'bg-primary/15 text-emerald-800 dark:text-primary border border-primary/30',
  },
  Sakit: {
    label: 'Sakit',
    symbol: 'S',
    bgBadge: 'bg-warning/10 text-amber-800 dark:text-warning border-warning/25',
    dotBg: 'bg-warning',
    cardBorder: 'border-warning',
    badgeClass: 'bg-warning/15 text-amber-800 dark:text-warning border border-warning/30',
  },
  Izin: {
    label: 'Izin',
    symbol: 'I',
    bgBadge: 'bg-info/10 text-info border-info/20',
    dotBg: 'bg-info',
    cardBorder: 'border-info',
    badgeClass: 'bg-info/15 text-info border border-info/30',
  },
  Alfa: {
    label: 'Alfa',
    symbol: 'A',
    bgBadge: 'bg-destructive/10 text-destructive dark:text-red-300 border-destructive/20',
    dotBg: 'bg-destructive',
    cardBorder: 'border-destructive',
    badgeClass: 'bg-destructive/15 text-destructive dark:text-red-300 border border-destructive/30',
  },
};

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const ParentAttendanceReport: React.FC<ParentAttendanceReportProps> = ({
  childrenList,
  selectedChildId,
  onSelectChild,
}) => {
  const [internalChildId, setInternalChildId] = useState<string>(
    selectedChildId || (childrenList[0]?.id || '')
  );

  useEffect(() => {
    if (selectedChildId) {
      setInternalChildId(selectedChildId);
    } else if (childrenList.length > 0 && !internalChildId) {
      setInternalChildId(childrenList[0].id);
    }
  }, [selectedChildId, childrenList, internalChildId]);

  const currentChild = useMemo(() => {
    return childrenList.find((c) => c.id === internalChildId) || childrenList[0] || null;
  }, [childrenList, internalChildId]);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [attendanceRecords, setAttendanceRecords] = useState<AbsensiRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedDayDetails, setSelectedDayDetails] = useState<{
    dateStr: string;
    records: AbsensiRecord[];
  } | null>(null);

  const fetchAttendance = useCallback(async () => {
    if (!currentChild) {
      setAttendanceRecords([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const startDate = startOfMonth(new Date(selectedYear, selectedMonth));
      const endDate = endOfMonth(startDate);
      const startStr = format(startDate, 'yyyy-MM-dd');
      const endStr = format(endDate, 'yyyy-MM-dd');

      const params: any = {
        start_date: startStr,
        end_date: endStr,
        student_id: currentChild.id,
        nama: currentChild.nama,
        limit: 1000,
      };

      if (activityFilter !== 'all') {
        params.aktivitas = activityFilter;
      }

      const records = await attendanceApi.list(params);

      // Pastikan hanya record santri yang bersangkutan
      const normChild = String(currentChild.nama || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, '');

      const filtered = (records || []).filter((r: any) => {
        if (r.studentId && (r.studentId === currentChild.id || r.student_id === currentChild.id)) {
          return true;
        }
        const normRec = String(r.namaSantri || '')
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]/g, '');
        if (normRec === normChild) return true;
        if (
          normChild.length >= 5 &&
          (normRec.includes(normChild) || normChild.includes(normRec))
        ) {
          return true;
        }
        return false;
      });

      setAttendanceRecords(filtered);
    } catch (err) {
      console.error('Error fetching parent attendance report:', err);
      setAttendanceRecords([]);
    } finally {
      setLoading(false);
    }
  }, [currentChild, selectedMonth, selectedYear, activityFilter]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  // Days in selected month
  const daysInMonth = useMemo(() => {
    const start = startOfMonth(new Date(selectedYear, selectedMonth));
    const end = endOfMonth(start);
    return eachDayOfInterval({ start, end });
  }, [selectedYear, selectedMonth]);

  // Aggregated Daily Attendance Map & Statistics
  const { dailyMap, dailyTimes, stats, totalRecorded, attendancePct } = useMemo(() => {
    const map: Record<string, string> = {};
    const times: Record<string, string> = {};
    const s = { Hadir: 0, Sakit: 0, Izin: 0, Alfa: 0 };

    attendanceRecords.forEach((rec) => {
      try {
        const dStr = format(parseISO(rec.tanggal), 'yyyy-MM-dd');
        // Prioritas status Hadir jika dalam 1 hari terdapat multi sesi
        if (!map[dStr] || rec.status === 'Hadir') {
          map[dStr] = rec.status;
        }
        if (rec.jamMasuk && (!times[dStr] || rec.status === 'Hadir')) {
          times[dStr] = rec.jamMasuk;
        }
        if (rec.status === 'Hadir') s.Hadir++;
        else if (rec.status === 'Sakit') s.Sakit++;
        else if (rec.status === 'Izin') s.Izin++;
        else if (rec.status === 'Alfa' || rec.status === 'Alpha') s.Alfa++;
      } catch {
        // ignore
      }
    });

    const tot = s.Hadir + s.Sakit + s.Izin + s.Alfa;
    const pct = tot > 0 ? Math.round((s.Hadir / tot) * 100) : 100;

    return {
      dailyMap: map,
      dailyTimes: times,
      stats: s,
      totalRecorded: tot,
      attendancePct: pct,
    };
  }, [attendanceRecords]);

  // Calendar grouped into weeks (Pekan 1 s.d. 5)
  const weekGroups = useMemo(() => {
    const groups: { label: string; days: Date[] }[] = [];
    let currentWeek: Date[] = [];
    let weekIndex = 1;

    daysInMonth.forEach((day) => {
      currentWeek.push(day);
      if (day.getDay() === 6 || day.getTime() === daysInMonth[daysInMonth.length - 1].getTime()) {
        groups.push({ label: `PEKAN ${weekIndex}`, days: currentWeek });
        currentWeek = [];
        weekIndex++;
      }
    });

    return groups;
  }, [daysInMonth]);

  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleDayClick = (d: Date) => {
    const dStr = format(d, 'yyyy-MM-dd');
    const dayRecords = attendanceRecords.filter((rec) => {
      try {
        return format(parseISO(rec.tanggal), 'yyyy-MM-dd') === dStr;
      } catch {
        return false;
      }
    });
    setSelectedDayDetails({ dateStr: dStr, records: dayRecords });
  };

  return (
    <div className="space-y-4">
      {/* ─── PEMILIH SANTRI (JIKA LEBIH DARI 1 ANAK) ─── */}
      {childrenList.length > 1 && (
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <label className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground block mb-2">
            Pilih Ananda
          </label>
          <div className="flex flex-wrap gap-2">
            {childrenList.map((c) => {
              const isSelected = c.id === internalChildId;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setInternalChildId(c.id);
                    onSelectChild?.(c.id);
                  }}
                  className={cn(
                    'px-3 h-9 rounded-xl text-xs font-medium transition-colors flex items-center gap-2 border',
                    isSelected
                      ? 'bg-primary/10 text-emerald-800 dark:text-primary border-primary/40 shadow-sm'
                      : 'bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground'
                  )}
                >
                  <span className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-primary' : 'bg-muted-foreground/50')} />
                  <span>{c.nama}</span>
                  {c.tingkat && (
                    <span className="text-[11px] font-normal text-muted-foreground px-1.5 py-0.5 rounded-md bg-muted">
                      {c.tingkat} {c.kelas ? `· ${c.kelas}` : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── HEADER RINGKASAN SANTRI TERPILIH ─── */}
      {currentChild && (
        <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-emerald-800 dark:text-primary text-[11px] font-medium">
                  <CalendarDays size={12} /> Laporan Kehadiran Santri
                </span>
                {currentChild.tingkat && (
                  <span className="px-2 py-0.5 rounded-full bg-muted border border-border text-muted-foreground text-[11px] font-medium">
                    {currentChild.tingkat} {currentChild.kelas ? `· ${currentChild.kelas}` : ''}
                  </span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-semibold tracking-tight text-foreground mt-2 leading-tight">{currentChild.nama}</h3>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-3 flex-wrap">
                {currentChild.dormitory && (
                  <span className="flex items-center gap-1">
                    <DoorOpen className="w-3.5 h-3.5" />
                    {currentChild.dormitory}
                  </span>
                )}
                {currentChild.guruHalaqah && (
                  <span className="flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5" />
                    Guru: {currentChild.guruHalaqah}
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 sm:self-center shrink-0">
              <div className="bg-muted/50 border border-border rounded-xl px-4 py-2 text-center">
                <span className="text-[11px] font-medium text-muted-foreground block">
                  Tingkat Kehadiran
                </span>
                <span className="text-xl font-semibold tabular-nums text-foreground">{attendancePct}%</span>
              </div>
              <button
                onClick={fetchAttendance}
                disabled={loading}
                aria-label="Segarkan data presensi"
                className="w-9 h-9 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors disabled:opacity-50"
                title="Segarkan Data"
              >
                <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── KONTROL BULAN & AKTIVITAS ─── */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-3">
        {/* Stepper Bulan & Tahun */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={handlePrevMonth}
            aria-label="Bulan sebelumnya"
            className="w-9 h-9 rounded-lg border border-border bg-card text-foreground hover:bg-muted flex items-center justify-center transition-colors"
            title="Bulan Sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="text-center">
            <span className="text-sm font-semibold text-foreground tracking-tight">
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </span>
            <p className="text-[11px] text-muted-foreground font-normal">Periode Rekapitulasi</p>
          </div>

          <button
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
            className="w-9 h-9 rounded-lg border border-border bg-card text-foreground hover:bg-muted flex items-center justify-center transition-colors"
            title="Bulan Berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Filter Aktivitas */}
        <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl border border-border bg-muted/50">
          {ACTIVITIES.map((act) => {
            const Icon = act.icon;
            const isActive = activityFilter === act.id;
            return (
              <button
                key={act.id}
                onClick={() => setActivityFilter(act.id)}
                className={cn(
                  'h-8 px-3 rounded-lg text-xs font-medium shrink-0 transition-colors flex items-center gap-1.5 border',
                  isActive
                    ? 'bg-card text-foreground border-border shadow-sm'
                    : 'text-muted-foreground border-transparent hover:text-foreground hover:bg-card/60'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{act.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── 4 KARTU STATISTIK ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-muted-foreground block">Hadir</span>
            <span className="text-xl font-semibold tabular-nums text-foreground mt-0.5 block">{stats.Hadir}</span>
            <span className="text-[11px] text-muted-foreground">Sesi kehadiran</span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/15 text-primary flex items-center justify-center shrink-0">
            <Check className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-muted-foreground block">Sakit</span>
            <span className="text-xl font-semibold tabular-nums text-foreground mt-0.5 block">{stats.Sakit}</span>
            <span className="text-[11px] text-muted-foreground">Hari sakit</span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-warning/10 border border-warning/20 text-amber-800 dark:text-warning flex items-center justify-center shrink-0">
            <HeartPulse className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-muted-foreground block">Izin</span>
            <span className="text-xl font-semibold tabular-nums text-foreground mt-0.5 block">{stats.Izin}</span>
            <span className="text-[11px] text-muted-foreground">Hari izin</span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-info/10 border border-info/20 text-info flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-muted-foreground block">Alfa</span>
            <span className="text-xl font-semibold tabular-nums text-foreground mt-0.5 block">{stats.Alfa}</span>
            <span className="text-[11px] text-muted-foreground">Tanpa keterangan</span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive dark:text-red-300 flex items-center justify-center shrink-0">
            <XCircle className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* ─── KALENDER MINGGUAN INTERAKTIF ─── */}
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-semibold tracking-tight text-foreground">
                Kalender Kehadiran Bulanan
              </h4>
              <p className="text-[11px] text-muted-foreground">Klik tanggal untuk rincian</p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <RefreshCw className="w-5 h-5 animate-spin text-primary" />
            <span className="text-xs font-medium">Memuat rekaman presensi...</span>
          </div>
        ) : (
          <div className="space-y-3">
            {weekGroups.map((w, wi) => (
              <div key={wi} className="bg-muted/30 rounded-xl p-3 border border-border">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-2 px-0.5">
                  {w.label}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {w.days.map((d) => {
                    const dStr = format(d, 'yyyy-MM-dd');
                    const status = dailyMap[dStr];
                    const jamMasuk = dailyTimes[dStr];
                    const isCurrentDay = dStr === todayStr;
                    const meta = status ? STATUS_META[status as keyof typeof STATUS_META] : null;

                    return (
                      <button
                        key={dStr}
                        onClick={() => handleDayClick(d)}
                        className={cn(
                          'flex flex-col items-center justify-center w-9 h-11 rounded-lg text-[11px] font-medium transition-colors relative',
                          isCurrentDay && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
                          meta
                            ? meta.badgeClass
                            : isWeekend(d)
                            ? 'bg-muted text-muted-foreground border border-border'
                            : 'bg-card text-foreground border border-border hover:bg-muted'
                        )}
                        title={`${format(d, 'dd MMMM yyyy', { locale: localeId })}: ${status || (isWeekend(d) ? 'Libur Akhir Pekan' : 'Tidak Ada Catatan')}${jamMasuk ? ` (Jam ${jamMasuk})` : ''}`}
                      >
                        <span className="text-[11px] leading-none opacity-70">
                          {format(d, 'EEEEE', { locale: localeId })}
                        </span>
                        <span className="text-[12px] font-semibold leading-tight mt-0.5">
                          {format(d, 'd')}
                        </span>
                        {meta && (
                          <span className="text-[10px] font-semibold leading-none mt-0.5">
                            {meta.symbol}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Legenda Indikator */}
            <div className="pt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-medium text-muted-foreground border-t border-border">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary inline-block" /> Hadir
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-warning inline-block" /> Sakit
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-info inline-block" /> Izin
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-destructive inline-block" /> Alfa
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm ring-2 ring-primary inline-block" /> Hari ini
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ─── LOG RIWAYAT HARIAN (TIMELINE) ─── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-info/10 text-info border border-info/15 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-semibold tracking-tight text-foreground">
                Log Riwayat Presensi Detail
              </h4>
              <p className="text-[11px] text-muted-foreground">{attendanceRecords.length} catatan</p>
            </div>
          </div>
        </div>

        {attendanceRecords.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground text-xs">
            Belum ada rekaman data presensi untuk periode {MONTH_NAMES[selectedMonth]} {selectedYear}.
          </div>
        ) : (
          <div className="divide-y divide-border max-h-96 overflow-y-auto">
            {attendanceRecords.map((a, idx) => {
              const d = parseISO(a.tanggal);
              const tglStr = format(d, 'EEEE, d MMMM yyyy', { locale: localeId });
              const meta = STATUS_META[a.status as keyof typeof STATUS_META] || STATUS_META.Hadir;

              return (
                <div key={a.id || idx} className="p-4 hover:bg-muted/40 transition-colors flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0',
                        meta.badgeClass
                      )}
                    >
                      {meta.symbol}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">
                        {a.aktivitas} {a.subAktivitas ? `· ${a.subAktivitas}` : ''}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {tglStr}
                        {a.jamMasuk ? ` · Pukul ${a.jamMasuk} WIB` : ''}
                      </p>
                      {a.guruHalaqah && (
                        <p className="text-[11px] text-emerald-800 dark:text-primary font-medium truncate">
                          Guru: {a.guruHalaqah}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className={cn(
                      'text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0',
                      meta.bgBadge
                    )}
                  >
                    {a.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── MODAL RINCIAN TANGGAL ─── */}
      {selectedDayDetails && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full shadow-2xl animate-in zoom-in-95">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-border">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground block">
                  Detail Presensi Tanggal
                </span>
                <h4 className="text-sm font-semibold text-foreground mt-0.5">
                  {format(parseISO(selectedDayDetails.dateStr), 'EEEE, d MMMM yyyy', {
                    locale: localeId,
                  })}
                </h4>
              </div>
              <button
                onClick={() => setSelectedDayDetails(null)}
                aria-label="Tutup rincian tanggal"
                className="w-8 h-8 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-2.5 max-h-60 overflow-y-auto">
              {selectedDayDetails.records.length === 0 ? (
                <p className="text-xs text-center text-muted-foreground py-4">
                  Tidak ada rekaman presensi pada tanggal ini.
                </p>
              ) : (
                selectedDayDetails.records.map((r, i) => {
                  const meta = STATUS_META[r.status as keyof typeof STATUS_META] || STATUS_META.Hadir;
                  return (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-muted/40 border border-border flex items-center justify-between gap-3"
                    >
                      <div>
                        <span className="text-xs font-medium text-foreground block">
                          {r.aktivitas}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {r.jamMasuk ? `Jam Masuk: ${r.jamMasuk} WIB` : 'Waktu tidak tercatat'}
                        </span>
                        {r.guruHalaqah && (
                          <span className="text-[11px] text-emerald-800 dark:text-primary block">
                            Guru: {r.guruHalaqah}
                          </span>
                        )}
                      </div>
                      <span className={cn('text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0', meta.bgBadge)}>
                        {r.status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <button
              onClick={() => setSelectedDayDetails(null)}
              className="w-full h-10 rounded-xl bg-card border border-border text-foreground font-medium text-xs hover:bg-muted transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParentAttendanceReport;
