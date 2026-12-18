import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData, stripTeacherPrefix, isSameTeacher } from '@/hooks/useStudentData';
import { getStudentDormitoryDisplay, normalizeAsramaKey } from '@/utils/studentUtils';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { attendanceApi } from '@/services/sipaksaApi';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isWeekend,
  parseISO,
  isSameDay,
} from 'date-fns';
import { id } from 'date-fns/locale';
import {
  ArrowLeft,
  Search,
  Users,
  Check,
  FileSpreadsheet,
  FileDown,
  LayoutGrid,
  LayoutList,
  Sun,
  Moon,
  Download,
  X,
  AlertTriangle,
  Trash2,
  Loader2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Sunrise,
  BookOpen,
  GraduationCap,
  Sunset,
  Home,
  Clock,
  TrendingUp,
  HeartPulse,
  XCircle,
  ArrowUpRight,
  Calendar,
  History,
  BadgeCheck,
  DoorOpen,
  School,
  Landmark,
  UserRound,
  SlidersHorizontal,
  RotateCcw,
  PieChart as PieIcon,
  BarChart3,
  Info,
  CheckCircle2,
  CalendarRange,
  CalendarDays,
  ChevronRight,
  Printer,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';

interface AttendanceRecord {
  id: string;
  namaSantri: string;
  tanggal: string;
  status: string;
  aktivitas: string;
  institution?: string;
  kelas?: string;
  jamMasuk?: string | null;
}

type QuickFilter = 'all' | 'perfect' | 'attention' | 'alfa3';
type ViewMode = 'table' | 'card';
type ExportFormat = 'pdf' | 'csv';

const STATUS_COLORS: Record<string, string> = {
  Hadir: '#10b981',
  Sakit: '#f59e0b',
  Izin: '#0ea5e9',
  Alfa: '#f43f5e',
};

const STATUS_META = {
  Hadir: {
    label: 'Hadir',
    symbol: '✓',
    cell: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300 font-extrabold hover:bg-emerald-500/25',
    chip: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  Sakit: {
    label: 'Sakit',
    symbol: 'S',
    cell: 'bg-amber-500/15 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300 font-extrabold hover:bg-amber-500/25',
    chip: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    dot: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
  },
  Izin: {
    label: 'Izin',
    symbol: 'I',
    cell: 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/25 dark:text-sky-300 font-extrabold hover:bg-sky-500/25',
    chip: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    dot: 'bg-sky-500',
    text: 'text-sky-600 dark:text-sky-400',
  },
  Alfa: {
    label: 'Alfa',
    symbol: 'A',
    cell: 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/25 dark:text-rose-300 font-extrabold hover:bg-rose-500/25',
    chip: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    dot: 'bg-rose-500',
    text: 'text-rose-600 dark:text-rose-400',
  },
};

const AKTIVITAS_CONFIG: Record<
  string,
  { icon: React.ElementType; label: string; short: string; time: string }
> = {
  Pagi: {
    icon: Sunrise,
    label: 'Absen Masuk Pagi',
    short: 'Pagi',
    time: '04:45 - 05:45',
  },
  KBM: {
    icon: BookOpen,
    label: 'Kegiatan Belajar Mengajar',
    short: 'KBM',
    time: '06:55 - 07:30',
  },
  Halaqah: {
    icon: GraduationCap,
    label: 'Halaqah Tahfizh (Pagi)',
    short: 'Halaqah Pagi',
    time: '06:00 - 06:50',
  },
  'Halaqah Sore': {
    icon: Sunset,
    label: 'Halaqah Tahfizh (Sore)',
    short: 'Halaqah Sore',
    time: '15:30 - 16:20',
  },
  'Kembali Pondok': {
    icon: Home,
    label: 'Kembali ke Pondok',
    short: 'Kembali Pondok',
    time: '17:30 - 18:30',
  },
};

const AVATAR_BG = [
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300',
];

function getAvatarColor(idStr: string): string {
  let hash = 0;
  for (let i = 0; i < idStr.length; i++) hash += idStr.charCodeAt(i);
  return AVATAR_BG[hash % AVATAR_BG.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const COL_NO = 44;
const COL_NAMA = 210;
const COL_GURU = 148;
const STICKY_GURU = COL_NO + COL_NAMA; // 254

export default function StudentAttendanceReportPage() {
  const { currentUser, role, institution: userInstitution, roles, linkedSantriId, linkedSantriIds } = useAuth();
  const isOrtu = (role || '').toLowerCase() === 'ortu';
  const isAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    const userRoles = (roles || []).map((x) => x.toLowerCase());
    return (
      r === 'admin' ||
      r === 'super_admin' ||
      r === 'superadmin' ||
      userRoles.includes('admin') ||
      userRoles.includes('super_admin')
    );
  }, [role, roles]);

  const { toast } = useToast();
  const { students, loading: loadingStudents, institutions, dormitoryOptions } =
    useStudentData();

  // UI State
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('darkMode') === 'true'
  );
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf');
  const [isExporting, setIsExporting] = useState(false);
  const [selectedStudentForDetail, setSelectedStudentForDetail] = useState<any | null>(null);

  // Filter State
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth().toString());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear().toString());
  const [activityFilter, setActivityFilter] = useState('Pagi');
  const [institutionFilter, setInstitutionFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState('all');
  const [halaqahFilter, setHalaqahFilter] = useState('all');
  const [dormitoryFilter, setDormitoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Range delete state
  const [deleteStartMonth, setDeleteStartMonth] = useState(now.getMonth().toString());
  const [deleteStartYear, setDeleteStartYear] = useState(now.getFullYear().toString());
  const [deleteEndMonth, setDeleteEndMonth] = useState(now.getMonth().toString());
  const [deleteEndYear, setDeleteEndYear] = useState(now.getFullYear().toString());

  useEffect(() => {
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    localStorage.setItem('darkMode', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    if (!isAdmin && userInstitution) setInstitutionFilter(userInstitution);
  }, [isAdmin, userInstitution, institutions]);

  // Mode tampilan otomatis layar mobile -> kartu, atau jika akun ortu -> kartu
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => setViewMode(mq.matches || isOrtu ? 'card' : 'table');
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [isOrtu]);

  // Reset filter kontekstual saat tab berganti
  const handleActivityChange = (act: string) => {
    setActivityFilter(act);
    setClassFilter('all');
    setHalaqahFilter('all');
    setDormitoryFilter('all');
    setQuickFilter('all');
  };

  // Fetch data absensi dari Backend Worker D1
  const fetchAttendance = useCallback(async (showToast = false) => {
    setLoading(true);
    setIsRefreshing(true);
    try {
      const monthInt = parseInt(selectedMonth, 10);
      const yearInt = parseInt(selectedYear, 10);

      const startDate = startOfMonth(new Date(yearInt, monthInt));
      const endDate = endOfMonth(startDate);
      const startStr = format(startDate, 'yyyy-MM-dd');
      const endStr = format(endDate, 'yyyy-MM-dd');

      const records = await attendanceApi.list({
        start_date: startStr,
        end_date: endStr,
        aktivitas: activityFilter,
        limit: 10000,
      });

      setAttendanceRecords(
        records.map((r: any) => ({
          id: r.id,
          namaSantri: r.namaSantri,
          status: r.status,
          aktivitas: r.aktivitas,
          tanggal: r.tanggal,
          institution: r.lembaga || '',
          kelas: r.kelas || '',
          jamMasuk: r.jamMasuk || r.waktu || null,
        }))
      );

      if (showToast) {
        toast({
          title: 'Data Disegarkan',
          description: `Berhasil memuat data absensi ${activityFilter} periode terpilih.`,
        });
      }
    } catch (err) {
      console.error('Error fetching attendance:', err);
      toast({ title: 'Gagal memuat data absensi', variant: 'destructive' });
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedMonth, selectedYear, activityFilter, toast]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const daysInMonth = useMemo(() => {
    const start = startOfMonth(new Date(parseInt(selectedYear, 10), parseInt(selectedMonth, 10)));
    const end = endOfMonth(start);
    return eachDayOfInterval({ start, end });
  }, [selectedMonth, selectedYear]);

  // Kelompokkan hari per pekan (Pekan 1 s/d Pekan 5)
  const weekGroups = useMemo(() => {
    const groups: { label: string; days: Date[] }[] = [];
    let weekIdx = 0;
    let currentWeekDays: Date[] = [];
    daysInMonth.forEach((day, i) => {
      const weekNum = Math.floor(i / 7);
      if (weekNum !== weekIdx) {
        if (currentWeekDays.length > 0) {
          groups.push({ label: `Pekan ${weekIdx + 1}`, days: currentWeekDays });
        }
        currentWeekDays = [];
        weekIdx = weekNum;
      }
      currentWeekDays.push(day);
    });
    if (currentWeekDays.length > 0) {
      groups.push({ label: `Pekan ${weekIdx + 1}`, days: currentWeekDays });
    }
    return groups;
  }, [daysInMonth]);

  const availableClasses = useMemo(() => {
    const classSet = new Set<string>();
    students.forEach((s) => {
      if (institutionFilter === 'all' || s.tingkat === institutionFilter) {
        if (s.kelas) classSet.add(s.kelas);
      }
    });
    return Array.from(classSet).sort();
  }, [students, institutionFilter]);

  const availableHalaqah = useMemo(() => {
    const halSet = new Set<string>();
    const ambilGuru = (s: (typeof students)[number]) =>
      activityFilter === 'Halaqah Sore' ? s.guruHalaqahSore : s.guruHalaqah;
    students.forEach((s) => {
      const g = ambilGuru(s);
      if (g) {
        const clean = stripTeacherPrefix(g).trim();
        if (clean && clean.toLowerCase() !== 'alif') {
          halSet.add(clean);
        }
      }
    });
    return Array.from(halSet).sort();
  }, [students, activityFilter]);

  const baseReportData = useMemo(() => {
    const filteredStudents = students.filter((s) => {
      // Jika akun wali santri (ortu), batasi HANYA santri milik akun ortu yang bersangkutan
      if (isOrtu) {
        const allowedIds = new Set<string>([
          ...(linkedSantriIds || []),
          ...(linkedSantriId ? [linkedSantriId] : []),
        ]);
        const sId = String(s.id || '');
        const sIdSantri = String(s.id_santri || '');
        const sNis = String(s.nis || '');
        const isMatched =
          allowedIds.has(sId) ||
          allowedIds.has(sIdSantri) ||
          allowedIds.has(sNis) ||
          (allowedIds.size === 0 && (
            (s.hpOrtu && currentUser?.phoneNumber && s.hpOrtu.includes(currentUser.phoneNumber)) ||
            (s.namaOrtu && currentUser?.displayName && s.namaOrtu.toLowerCase() === currentUser.displayName.toLowerCase())
          ));
        if (!isMatched) return false;
      }

      if (institutionFilter !== 'all') {
        if (s.tingkat !== institutionFilter) return false;
      }
      if (classFilter !== 'all' && s.kelas !== classFilter) return false;
      if (halaqahFilter !== 'all') {
        const guru = activityFilter === 'Halaqah Sore' ? s.guruHalaqahSore : s.guruHalaqah;
        if (!isSameTeacher(guru || '', halaqahFilter)) return false;
      }
      if (
        activityFilter === 'Kembali Pondok' &&
        dormitoryFilter !== 'all'
      ) {
        const studentDorm = getStudentDormitoryDisplay(s);
        if (normalizeAsramaKey(studentDorm) !== normalizeAsramaKey(dormitoryFilter)) {
          return false;
        }
      }
      if (
        searchQuery &&
        !s.nama.toLowerCase().includes(searchQuery.toLowerCase().trim()) &&
        !(s.nis && s.nis.toLowerCase().includes(searchQuery.toLowerCase().trim()))
      )
        return false;
      return true;
    });

    return filteredStudents
      .map((student) => {
        const normStudent = String(student.nama || '')
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]/g, '');

        const studentReports = attendanceRecords.filter((rec) => {
          const normRec = String(rec.namaSantri || '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]/g, '');
          if (
            normRec !== normStudent &&
            !(
              normStudent.length >= 5 &&
              (normRec.includes(normStudent) || normStudent.includes(normRec))
            )
          ) {
            return false;
          }
          if (activityFilter === 'Pagi') return rec.aktivitas === 'Pagi' || rec.aktivitas === 'Masuk';
          if (activityFilter === 'Kembali Pondok')
            return (
              rec.aktivitas === 'Kembali Pondok' ||
              rec.aktivitas === 'Kembali Asrama' ||
              rec.id.includes('Kembali')
            );
          return rec.aktivitas === activityFilter;
        });

        const dailyStatus: Record<string, string> = {};
        const dailyTime: Record<string, string> = {};
        const stats = { Hadir: 0, Sakit: 0, Izin: 0, Alfa: 0 };

        studentReports.forEach((rec) => {
          try {
            const dStr = format(parseISO(rec.tanggal), 'yyyy-MM-dd');
            dailyStatus[dStr] = rec.status;
            if (rec.jamMasuk) dailyTime[dStr] = rec.jamMasuk;
            if (rec.status === 'Hadir') stats.Hadir++;
            else if (rec.status === 'Sakit') stats.Sakit++;
            else if (rec.status === 'Izin') stats.Izin++;
            else if (rec.status === 'Alfa' || rec.status === 'Alpha') stats.Alfa++;
          } catch {
            // Abaikan parsing error tanggal jika format tanggal berbeda
          }
        });

        const totalRecorded = stats.Hadir + stats.Sakit + stats.Izin + stats.Alfa;
        const progress = totalRecorded > 0 ? Math.round((stats.Hadir / totalRecorded) * 100) : 0;

        return {
          ...student,
          attendance: dailyStatus,
          waktu: dailyTime,
          stats,
          progress,
          lembaga: student.tingkat || student.institution || '-',
          asrama: getStudentDormitoryDisplay(student),
        };
      })
      .sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
  }, [
    students,
    attendanceRecords,
    activityFilter,
    institutionFilter,
    classFilter,
    halaqahFilter,
    dormitoryFilter,
    searchQuery,
  ]);

  const reportData = useMemo(() => {
    switch (quickFilter) {
      case 'perfect':
        return baseReportData.filter((s) => s.progress === 100 && s.stats.Hadir > 0);
      case 'attention':
        return baseReportData.filter((s) => s.progress < 80 && s.stats.Hadir > 0);
      case 'alfa3':
        return baseReportData.filter((s) => s.stats.Alfa > 3);
      default:
        return baseReportData;
    }
  }, [baseReportData, quickFilter]);

  // Statistik Agregasi Ringkasan
  const summaryStats = useMemo(() => {
    const total = baseReportData.length;
    const totalHadir = baseReportData.reduce((a, s) => a + s.stats.Hadir, 0);
    const totalSakit = baseReportData.reduce((a, s) => a + s.stats.Sakit, 0);
    const totalIzin = baseReportData.reduce((a, s) => a + s.stats.Izin, 0);
    const totalAlfa = baseReportData.reduce((a, s) => a + s.stats.Alfa, 0);
    const totalSakitIzin = totalSakit + totalIzin;
    const totalRec = totalHadir + totalSakitIzin + totalAlfa;

    return {
      total,
      totalHadir,
      totalSakit,
      totalIzin,
      totalAlfa,
      totalRec,
      avgHadir: totalRec > 0 ? Math.round((totalHadir / totalRec) * 100) : 0,
      persenSakitIzin: totalRec > 0 ? Math.round((totalSakitIzin / totalRec) * 100) : 0,
      persenAlfa: totalRec > 0 ? Math.round((totalAlfa / totalRec) * 100) : 0,
      lowAttendance: baseReportData.filter((s) => s.progress < 75 && s.stats.Hadir > 0).length,
      perfectCount: baseReportData.filter((s) => s.progress === 100 && s.stats.Hadir > 0).length,
    };
  }, [baseReportData]);

  // Distribusi Donut Chart
  const statusDistribution = useMemo(() => {
    if (!summaryStats) return null;
    return [
      { name: 'Hadir', value: summaryStats.totalHadir },
      { name: 'Sakit', value: summaryStats.totalSakit },
      { name: 'Izin', value: summaryStats.totalIzin },
      { name: 'Alfa', value: summaryStats.totalAlfa },
    ];
  }, [summaryStats]);

  // Rata-rata per kelas (Bar Chart)
  const perKelas = useMemo(() => {
    const map = new Map<string, { sum: number; n: number }>();
    for (const r of baseReportData) {
      if (!r.kelas || r.stats.Hadir === 0) continue;
      const e = map.get(r.kelas) ?? { sum: 0, n: 0 };
      e.sum += r.progress;
      e.n += 1;
      map.set(r.kelas, e);
    }
    return Array.from(map.entries())
      .map(([kelas, { sum, n }]) => ({ kelas, rata: Math.round(sum / n), santri: n }))
      .sort((a, b) => a.rata - b.rata)
      .slice(0, 8);
  }, [baseReportData]);

  const exportCSV = () => {
    const monthName = format(
      new Date(parseInt(selectedYear, 10), parseInt(selectedMonth, 10)),
      'MMMM yyyy',
      { locale: id }
    );
    const dayHeaders = daysInMonth.map((d) => format(d, 'yyyy-MM-dd')).join(',');
    const header = `No,NIS,Nama Santri,Kelas,Lembaga,Guru Halaqah,Asrama,${dayHeaders},Hadir,Sakit,Izin,Alfa,% Hadir\n`;
    const rows = reportData
      .map((r, i) => {
        const daysValues = daysInMonth
          .map((d) => {
            const s = r.attendance[format(d, 'yyyy-MM-dd')];
            return s === 'Hadir' ? 'H' : s === 'Sakit' ? 'S' : s === 'Izin' ? 'I' : s ? 'A' : '';
          })
          .join(',');
        return `${i + 1},"${r.nis || '-'}","${r.nama}","${r.kelas || '-'}","${r.lembaga || '-'}","${
          r.guruHalaqah || '-'
        }","${r.asrama || '-'}",${daysValues},${r.stats.Hadir},${r.stats.Sakit},${r.stats.Izin},${
          r.stats.Alfa
        },"${r.progress}%"`;
      })
      .join('\n');

    const csvContent = '\ufeff' + header + rows;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Rekap_Absen_${activityFilter.replace(/\s+/g, '_')}_${monthName.replace(/\s+/g, '_')}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const monthName = format(
      new Date(parseInt(selectedYear, 10), parseInt(selectedMonth, 10)),
      'MMMM yyyy',
      { locale: id }
    );
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setTextColor(5, 150, 105);
    doc.text('PONPES ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG', 14, 12);
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`REKAPITULASI PRESENSI SANTRI: ${activityFilter.toUpperCase()}`, 14, 18);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Periode: ${monthName} | Lembaga: ${
        institutionFilter === 'all' ? 'Semua Lembaga' : institutionFilter
      } | Total: ${reportData.length} Santri`,
      14,
      23
    );

    const dateHeaders = daysInMonth.map((d) => format(d, 'd'));
    autoTable(doc, {
      head: [['No', 'Nama Santri', 'Kls', ...dateHeaders, 'H', 'S', 'I', 'A', '%']],
      body: reportData.map((s, i) => [
        i + 1,
        s.nama.toUpperCase(),
        s.kelas || '-',
        ...daysInMonth.map((d) => {
          const st = s.attendance[format(d, 'yyyy-MM-dd')];
          if (st === 'Hadir') return 'H';
          if (st === 'Sakit') return 'S';
          if (st === 'Izin') return 'I';
          if (st === 'Alfa' || st === 'Alpha') return 'A';
          return '';
        }),
        s.stats.Hadir,
        s.stats.Sakit,
        s.stats.Izin,
        s.stats.Alfa,
        `${s.progress}%`,
      ]),
      startY: 27,
      theme: 'grid',
      styles: { fontSize: 6, cellPadding: 1, halign: 'center', valign: 'middle' },
      headStyles: { fillColor: [5, 150, 105], textColor: 255, fontSize: 6.5, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 7 }, 1: { cellWidth: 36, halign: 'left' } },
    });
    doc.save(
      `Rekap_Absen_${activityFilter.replace(/\s+/g, '_')}_${monthName.replace(/\s+/g, '_')}.pdf`
    );
  };

  const handleDownload = () => {
    setIsExporting(true);
    setTimeout(() => {
      if (exportFormat === 'pdf') exportPDF();
      else exportCSV();
      setIsExporting(false);
      setShowExportModal(false);
      toast({
        title: `Ekspor ${exportFormat.toUpperCase()} Berhasil`,
        description: `Laporan ${activityFilter} (${reportData.length} santri) telah diunduh.`,
      });
    }, 600);
  };

  const handleDeletePeriodAttendance = async () => {
    if (!isAdmin) return;
    setIsDeleting(true);
    try {
      const startM = parseInt(deleteStartMonth, 10);
      const startY = parseInt(deleteStartYear, 10);
      const endM = parseInt(deleteEndMonth, 10);
      const endY = parseInt(deleteEndYear, 10);

      const startDate = startOfMonth(new Date(startY, startM));
      const endDate = endOfMonth(new Date(endY, endM));

      if (startDate > endDate) {
        toast({
          title: 'Rentang Tidak Valid',
          description: 'Bulan mulai tidak boleh lebih baru daripada bulan selesai.',
          variant: 'destructive',
        });
        setIsDeleting(false);
        return;
      }

      const labelStart = format(startDate, 'MMMM yyyy', { locale: id });
      const labelEnd = format(endDate, 'MMMM yyyy', { locale: id });
      const rangeLabel = labelStart === labelEnd ? labelStart : `${labelStart} s.d. ${labelEnd}`;

      const recordsToDelete = await attendanceApi.list({
        start_date: format(startDate, 'yyyy-MM-dd'),
        end_date: format(endDate, 'yyyy-MM-dd'),
        limit: 10000,
      });

      if (recordsToDelete.length === 0) {
        toast({
          title: 'Tidak Ada Data',
          description: `Tidak ada catatan absensi yang ditemukan pada rentang ${rangeLabel}.`,
        });
        setIsDeleting(false);
        setShowDeleteModal(false);
        return;
      }

      await Promise.all(recordsToDelete.map((r: any) => attendanceApi.delete(r.id)));

      toast({
        title: 'Absensi Dihapus',
        description: `Berhasil menghapus ${recordsToDelete.length} catatan absensi untuk rentang ${rangeLabel}.`,
      });

      setAttendanceRecords([]);
      setShowDeleteModal(false);
      fetchAttendance();
    } catch (err: any) {
      console.error('Error deleting attendance records:', err);
      toast({
        title: 'Gagal Menghapus',
        description: err.message || 'Terjadi kesalahan saat menghapus data absensi.',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const activityOptions = ['Pagi', 'KBM', 'Halaqah', 'Halaqah Sore', 'Kembali Pondok'];
  const todayStr = format(now, 'yyyy-MM-dd');
  const periodeLabel = `${format(
    new Date(parseInt(selectedYear, 10), parseInt(selectedMonth, 10)),
    'MMMM yyyy',
    { locale: id }
  )}`;

  const isFiltered =
    institutionFilter !== 'all' ||
    classFilter !== 'all' ||
    halaqahFilter !== 'all' ||
    dormitoryFilter !== 'all' ||
    searchQuery.trim() !== '' ||
    quickFilter !== 'all';

  const resetFilters = () => {
    if (isAdmin) setInstitutionFilter('all');
    setClassFilter('all');
    setHalaqahFilter('all');
    setDormitoryFilter('all');
    setSearchQuery('');
    setQuickFilter('all');
  };

  return (
    <div className="text-foreground antialiased">
      {/* ── HEADER BAR ── */}
      <header className="sticky top-0 z-40 border-b border-emerald-500/20 bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 text-white shadow-xl shadow-emerald-950/25 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-3.5 py-3 md:px-6 md:py-3.5">
          <div className="flex items-center justify-between gap-3">
            {/* Kiri: Tombol Back & Identitas */}
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
              <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => window.history.back()}
                      aria-label="Kembali ke halaman sebelumnya"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-all hover:scale-105 hover:bg-white/25 active:scale-95"
                    >
                      <ArrowLeft className="h-4.5 w-4.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Kembali</TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <div className="flex min-w-0 items-center gap-2.5">
                <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-emerald-100 shadow-inner sm:flex">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg md:text-xl">
                      {isOrtu ? 'Laporan Presensi Ananda' : 'Rekap Presensi Santri'}
                    </h1>
                    <span className="hidden rounded-full bg-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-300/30 md:inline-flex">
                      {isOrtu ? 'Wali Santri' : 'iCentre Smart'}
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-medium text-emerald-100/90 sm:text-xs">
                    {isOrtu
                      ? 'Laporan Kehadiran & Kalender Presensi Ananda Terhubung'
                      : 'Laporan Kehadiran Berkala · PONPES Islamic Centre At-Tauhid Bangka Belitung'}
                  </p>
                </div>
              </div>
            </div>

            {/* Kanan: Refresh, Ekspor, Dark Mode Toggle */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => fetchAttendance(true)}
                      disabled={isRefreshing}
                      aria-label="Segarkan data presensi"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95"
                    >
                      <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Segarkan Data</TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <button
                onClick={() => setShowExportModal(true)}
                className="flex h-9 items-center rounded-xl border border-white/20 bg-white/15 px-3 text-xs font-bold text-white shadow-sm backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-white/25 active:scale-95"
                aria-label="Buka dialog ekspor laporan"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                <span>Ekspor</span>
              </button>

              <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => setDarkMode(!darkMode)}
                      aria-label={darkMode ? 'Mode Terang' : 'Mode Gelap'}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-transform duration-300 hover:rotate-45 hover:bg-white/20 active:scale-95"
                    >
                      {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {darkMode ? 'Mode Terang' : 'Mode Gelap'}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </div>
      </header>

      {/* ── KONTEN UTAMA ── */}
      <main className="mx-auto max-w-[1440px] space-y-4 px-3.5 py-4 md:space-y-5 md:px-6 md:py-6">
        {/* Navigasi Aktivitas Presensi */}
        <section aria-label="Jenis aktivitas presensi" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-sm font-black tracking-tight text-foreground sm:text-base">
                {AKTIVITAS_CONFIG[activityFilter]?.label ?? activityFilter}
              </h2>
            </div>
            {(loading || loadingStudents) && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                <span>Memuat data absensi...</span>
              </span>
            )}
          </div>

          {/* Activity Tabs Segmented Control */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5"
          >
            {activityOptions.map((act) => {
              const cfg = AKTIVITAS_CONFIG[act] ?? {
                icon: BookOpen,
                label: act,
                short: act,
                time: '-',
              };
              const Icon = cfg.icon;
              const active = activityFilter === act;
              return (
                <button
                  key={act}
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleActivityChange(act)}
                  className={cn(
                    'group relative flex flex-1 min-w-[140px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 sm:px-4 sm:py-3',
                    active
                      ? 'border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-700/25 ring-2 ring-emerald-500/30 ring-offset-1 ring-offset-background'
                      : 'border-border/70 bg-card/80 text-muted-foreground hover:border-emerald-500/40 hover:bg-card hover:text-foreground hover:shadow-sm'
                  )}
                >
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-500/20 dark:text-emerald-400'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold leading-tight tracking-tight">
                      {cfg.short}
                    </span>
                    <p
                      className={cn(
                        'mt-0.5 flex items-center gap-1 text-[10px] font-medium leading-none',
                        active ? 'text-emerald-100' : 'text-muted-foreground/80'
                      )}
                    >
                      <Clock className="h-2.5 w-2.5 shrink-0 opacity-70" />
                      <span className="truncate">{cfg.time}</span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Ringkasan Statistik Utama (Stat Cards) */}
        <section aria-label="Statistik kehadiran" className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {/* Card 1: Total Santri */}
          <button
            onClick={() => setQuickFilter('perfect')}
            title="Klik untuk filter santri hadir 100%"
            className="group relative rounded-2xl border border-border/70 bg-card p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-md sm:p-4"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Total Santri
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="tnum text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                {summaryStats.total}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] font-medium text-muted-foreground">
              <span className="truncate">{summaryStats.perfectCount} hadir sempurna (100%)</span>
            </div>
          </button>

          {/* Card 2: Rata-rata Hadir */}
          <div className="rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Rata-rata Hadir
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-teal-500/20 bg-teal-500/15 text-teal-600 dark:text-teal-400">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={cn(
                  'tnum text-2xl font-black tracking-tight sm:text-3xl',
                  summaryStats.avgHadir >= 80
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : summaryStats.avgHadir >= 60
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                )}
              >
                {summaryStats.avgHadir}%
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] font-medium text-muted-foreground">
              <span className="truncate">
                {summaryStats.lowAttendance > 0
                  ? `${summaryStats.lowAttendance} santri di bawah 75%`
                  : 'Seluruh santri memenuhi target'}
              </span>
            </div>
          </div>

          {/* Card 3: Sakit / Izin */}
          <div className="rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Sakit / Izin
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <HeartPulse className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="tnum text-2xl font-black tracking-tight text-amber-600 dark:text-amber-400 sm:text-3xl">
                {summaryStats.persenSakitIzin}%
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] font-medium text-muted-foreground">
              <span className="truncate">
                Sakit: {summaryStats.totalSakit} · Izin: {summaryStats.totalIzin}
              </span>
            </div>
          </div>

          {/* Card 4: Alfa */}
          <button
            onClick={() => setQuickFilter('attention')}
            title="Klik untuk filter santri perlu perhatian"
            className="group relative rounded-2xl border border-border/70 bg-card p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-md sm:p-4"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Alfa
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <XCircle className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="tnum text-2xl font-black tracking-tight text-rose-600 dark:text-rose-400 sm:text-3xl">
                {summaryStats.persenAlfa}%
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] font-medium text-muted-foreground">
              <span className="truncate">{summaryStats.lowAttendance} santri perlu perhatian</span>
            </div>
          </button>
        </section>

        {/* Banner Peringatan Kehadiran Rendah */}
        {summaryStats.lowAttendance > 0 && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/40 border-l-4 border-l-amber-500 bg-gradient-to-r from-amber-50/90 via-amber-50/60 to-transparent p-3.5 shadow-sm backdrop-blur-sm dark:border-amber-500/30 dark:border-l-amber-500 dark:from-amber-950/20 dark:via-amber-950/10 dark:to-transparent sm:p-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Perlu Perhatian Khusus
                </p>
                <p className="truncate text-xs font-medium text-amber-900/80 dark:text-amber-200/90">
                  Terdapat{' '}
                  <span className="font-bold underline decoration-amber-500">
                    {summaryStats.lowAttendance} santri
                  </span>{' '}
                  dengan tingkat kehadiran di bawah 75% pada periode ini.
                </p>
              </div>
            </div>

            <button
              onClick={() => setQuickFilter('attention')}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-amber-600/10 px-3 py-1.5 text-xs font-bold text-amber-700 transition-all hover:bg-amber-600/20 dark:text-amber-300"
            >
              <span>Lihat Santri</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Grafik Insight Analitik (Recharts) */}
        {statusDistribution && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            {/* Donut Chart */}
            <section
              aria-label="Distribusi status presensi"
              className="flex flex-col justify-between rounded-2xl border border-border/70 bg-card p-4 shadow-sm md:p-5 lg:col-span-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-3">
                  <h2 className="flex items-center gap-2 text-sm font-black tracking-tight">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <PieIcon className="h-4 w-4" />
                    </span>
                    Distribusi Status Presensi
                  </h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {summaryStats.totalRec.toLocaleString('id-ID')} Catatan
                  </span>
                </div>

                <div className="relative mt-2 h-[190px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDistribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="60%"
                        outerRadius="88%"
                        paddingAngle={4}
                        strokeWidth={0}
                      >
                        {statusDistribution.map((entry) => (
                          <Cell key={entry.name} fill={STATUS_COLORS[entry.name]} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        formatter={(v) => [`${Number(v).toLocaleString('id-ID')} catatan`, '']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Total
                    </span>
                    <span className="tnum text-xl font-black text-foreground">
                      {summaryStats.totalRec}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/50 pt-3">
                {statusDistribution.map((d) => {
                  const meta = STATUS_META[d.name as keyof typeof STATUS_META];
                  const pct =
                    summaryStats.totalRec > 0
                      ? Math.round((d.value / summaryStats.totalRec) * 100)
                      : 0;
                  return (
                    <div
                      key={d.name}
                      className="flex items-center justify-between rounded-xl bg-muted/40 px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', meta?.dot ?? 'bg-primary')} />
                        <span className="truncate text-muted-foreground">{d.name}</span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="tnum font-extrabold text-foreground">{d.value}</span>
                        <span className="text-[10px] font-medium text-muted-foreground">({pct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Bar Chart Kehadiran per Kelas */}
            <section
              aria-label="Rata-rata kehadiran per kelas"
              className="flex flex-col justify-between rounded-2xl border border-border/70 bg-card p-4 shadow-sm md:p-5 lg:col-span-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-3">
                  <h2 className="flex items-center gap-2 text-sm font-black tracking-tight">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                      <BarChart3 className="h-4 w-4" />
                    </span>
                    Rata-rata Kehadiran per Kelas
                  </h2>
                  <span className="hidden text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 sm:inline">
                    Klik batang kelas untuk filter
                  </span>
                </div>

                <div className="mt-2 h-[225px]">
                  {perKelas.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                      Tidak ada data kelas untuk ditampilkan
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={perKelas}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                        barCategoryGap={6}
                      >
                        <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.55 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="kelas"
                          width={52}
                          tick={{ fontSize: 11, fontWeight: 700, fill: 'currentColor', opacity: 0.8 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <RechartsTooltip
                          formatter={(v, _name, item) => [
                            `${v}% (${item?.payload?.santri ?? 0} santri)`,
                            'Rata-rata Kehadiran',
                          ]}
                        />
                        <Bar
                          dataKey="rata"
                          radius={[0, 8, 8, 0]}
                          barSize={16}
                          onClick={(d: { kelas?: string }) => {
                            if (d?.kelas) {
                              setClassFilter(d.kelas);
                              toast({
                                title: `Filter Kelas: ${d.kelas}`,
                                description: 'Menampilkan data santri khusus untuk kelas terpilih.',
                              });
                            }
                          }}
                        >
                          {perKelas.map((d) => (
                            <Cell
                              key={d.kelas}
                              fill={d.rata >= 80 ? '#10b981' : d.rata >= 60 ? '#f59e0b' : '#f43f5e'}
                              className="cursor-pointer transition-opacity hover:opacity-85"
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] font-medium text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> ≥ 80% (Baik)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" /> 60-79% (Cukup)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" /> &lt; 60% (Kurang)
                  </span>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ── COMMAND BAR / FILTER TOOLBAR ── */}
        <section
          aria-label="Filter laporan"
          className="rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm transition-all sm:p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Periode */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Periode Laporan</span>
              </label>
              <div className="flex gap-1.5">
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="h-10 flex-1 rounded-xl border-border/80 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }).map((_, i) => (
                      <SelectItem key={i} value={i.toString()} className="text-xs font-semibold">
                        {format(new Date(2026, i, 1), 'MMMM', { locale: id })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="h-10 w-[96px] rounded-xl border-border/80 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026, 2027].map((y) => (
                      <SelectItem key={y} value={y.toString()} className="text-xs font-semibold">
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Lembaga */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                <Landmark className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Jenjang / Lembaga</span>
              </label>
              <Select
                value={institutionFilter}
                onValueChange={(v) => {
                  setInstitutionFilter(v);
                  setClassFilter('all');
                  setHalaqahFilter('all');
                }}
                disabled={!isAdmin}
              >
                <SelectTrigger className="h-10 w-full rounded-xl border-border/80 text-xs font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs font-semibold">
                    Semua Lembaga
                  </SelectItem>
                  {institutions.map((l) => (
                    <SelectItem key={l} value={l} className="text-xs font-semibold">
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Filter Kontekstual: Kelas / Guru Halaqah / Asrama */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                {activityFilter === 'Pagi' || activityFilter === 'KBM' ? (
                  <>
                    <School className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Kelas</span>
                  </>
                ) : activityFilter === 'Kembali Pondok' ? (
                  <>
                    <DoorOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Kamar / Asrama</span>
                  </>
                ) : (
                  <>
                    <UserRound className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Guru Halaqah</span>
                  </>
                )}
              </label>

              {activityFilter === 'Pagi' || activityFilter === 'KBM' ? (
                <Select value={classFilter} onValueChange={setClassFilter}>
                  <SelectTrigger className="h-10 w-full rounded-xl border-border/80 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    <SelectItem value="all" className="text-xs font-semibold">
                      Semua Kelas
                    </SelectItem>
                    {availableClasses.map((cls) => (
                      <SelectItem key={cls} value={cls} className="text-xs font-semibold">
                        Kelas {cls}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : activityFilter === 'Kembali Pondok' ? (
                <Select value={dormitoryFilter} onValueChange={setDormitoryFilter}>
                  <SelectTrigger className="h-10 w-full rounded-xl border-border/80 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    <SelectItem value="all" className="text-xs font-semibold">
                      Semua Asrama
                    </SelectItem>
                    {dormitoryOptions.map((d) => (
                      <SelectItem key={d} value={d} className="text-xs font-semibold">
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Select value={halaqahFilter} onValueChange={setHalaqahFilter}>
                  <SelectTrigger className="h-10 w-full rounded-xl border-border/80 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    <SelectItem value="all" className="text-xs font-semibold">
                      Semua Guru Halaqah
                    </SelectItem>
                    {availableHalaqah.map((hal) => (
                      <SelectItem key={hal} value={hal} className="text-xs font-semibold">
                        {hal}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Pencarian */}
            <div className="space-y-1.5">
              <label
                htmlFor="cari-santri"
                className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground"
              >
                <Search className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Pencarian Santri</span>
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="cari-santri"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ketik nama atau NIS santri..."
                  className="h-10 rounded-xl border-border/80 pl-9 pr-8 text-xs font-semibold placeholder:text-muted-foreground/60 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Baris Bawah: Quick Filter, Mode View, Tombol Hapus Periode */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter cepat">
              <span className="mr-1 hidden items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground sm:flex">
                <SlidersHorizontal className="h-3 w-3" /> Filter:
              </span>
              {[
                { key: 'all', label: 'Semua Santri' },
                { key: 'perfect', label: 'Hadir Sempurna (100%)' },
                { key: 'attention', label: 'Perlu Perhatian (<80%)' },
                { key: 'alfa3', label: 'Alfa > 3 Kali' },
              ].map((q) => (
                <button
                  key={q.key}
                  onClick={() => setQuickFilter(q.key as QuickFilter)}
                  aria-pressed={quickFilter === q.key}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all duration-150 active:scale-95',
                    quickFilter === q.key
                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-700/25 ring-2 ring-emerald-500/20'
                      : 'border-border/80 bg-background text-muted-foreground hover:border-emerald-500/40 hover:text-emerald-700 dark:hover:text-emerald-300'
                  )}
                >
                  {q.label}
                </button>
              ))}

              {isFiltered && (
                <button
                  onClick={resetFilters}
                  title="Reset semua filter"
                  className="flex items-center gap-1 rounded-full border border-dashed border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="tnum rounded-lg bg-muted/60 px-2.5 py-1 text-xs font-bold text-muted-foreground">
                {reportData.length} Santri
              </span>

              {/* Toggle Table vs Card View */}
              <TooltipProvider delayDuration={150}>
                <div
                  className="flex items-center rounded-xl border border-border/80 bg-muted/50 p-0.5"
                  role="group"
                  aria-label="Mode tampilan"
                >
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => setViewMode('table')}
                        aria-pressed={viewMode === 'table'}
                        aria-label="Tampilan Tabel"
                        className={cn(
                          'flex h-8 w-8.5 items-center justify-center rounded-lg transition-all',
                          viewMode === 'table'
                            ? 'bg-card text-emerald-600 shadow-sm dark:text-emerald-400'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <LayoutList className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Tampilan Tabel Presensi</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => setViewMode('card')}
                        aria-pressed={viewMode === 'card'}
                        aria-label="Tampilan Kartu"
                        className={cn(
                          'flex h-8 w-8.5 items-center justify-center rounded-lg transition-all',
                          viewMode === 'card'
                            ? 'bg-card text-emerald-600 shadow-sm dark:text-emerald-400'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <LayoutGrid className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Tampilan Kartu Santri</TooltipContent>
                  </Tooltip>
                </div>
              </TooltipProvider>

              {isAdmin && (
                <TooltipProvider delayDuration={150}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowDeleteModal(true)}
                        className="h-9 rounded-xl border-rose-300 bg-rose-50 px-2.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 hover:text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500 sm:mr-1.5" />
                        <span className="hidden sm:inline">Hapus Periode</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Hapus riwayat absensi untuk periode terpilih</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
          </div>
        </section>

        {/* ── KONTEN TABEL PRESENSI ── */}
        {viewMode === 'table' && (
          <TooltipProvider delayDuration={100}>
            <div className="relative rounded-2xl border border-border/70 bg-card shadow-sm">
              <div className="nice-scroll overflow-x-auto rounded-2xl">
                <table className="w-max border-collapse text-sm">
                  <thead>
                    {/* Baris 1: Grup Header */}
                    <tr className="border-b border-border/80 bg-muted/70 text-muted-foreground">
                      <th
                        rowSpan={2}
                        className="sticky left-0 top-0 z-40 border-r border-border/80 bg-muted/95 px-2 py-2.5 text-center text-[10px] font-extrabold uppercase tracking-wider"
                        style={{ left: 0, minWidth: COL_NO, width: COL_NO }}
                      >
                        No
                      </th>
                      <th
                        rowSpan={2}
                        className="sticky top-0 z-40 border-r border-border/80 bg-muted/95 px-3 py-2.5 text-left text-[10px] font-extrabold uppercase tracking-wider"
                        style={{ left: COL_NO, minWidth: COL_NAMA, width: COL_NAMA }}
                      >
                        Nama Santri
                      </th>
                      <th
                        rowSpan={2}
                        className="sticky top-0 z-40 border-r-2 border-border/90 bg-muted/95 px-3 py-2.5 text-left text-[10px] font-extrabold uppercase tracking-wider shadow-[4px_0_6px_-2px_rgba(0,0,0,0.05)]"
                        style={{ left: STICKY_GURU, minWidth: COL_GURU, width: COL_GURU }}
                      >
                        Guru Halaqah
                      </th>
                      <th
                        rowSpan={2}
                        className="border-r border-border/80 px-2.5 py-2.5 text-center text-[10px] font-extrabold uppercase tracking-wider"
                      >
                        Kelas
                      </th>
                      <th
                        colSpan={daysInMonth.length}
                        className="border-r border-border/80 px-2 py-1.5 text-center text-[10px] font-black uppercase tracking-widest text-emerald-700 dark:text-emerald-400"
                      >
                        Kalender Harian
                      </th>
                      <th
                        colSpan={5}
                        className="px-2 py-1.5 text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground"
                      >
                        Rekapitulasi Kehadiran
                      </th>
                    </tr>

                    {/* Baris 2: Detail Tanggal & Kode Rekap */}
                    <tr className="border-b border-border/80 bg-muted/50 text-muted-foreground">
                      {daysInMonth.map((d) => {
                        const dStr = format(d, 'yyyy-MM-dd');
                        const isSunday = d.getDay() === 0;
                        const isToday = dStr === todayStr;
                        return (
                          <th
                            key={dStr}
                            aria-label={`${format(d, 'd MMM', { locale: id })}`}
                            className={cn(
                              'w-9 min-w-9 px-0 py-1.5 text-center font-normal transition-colors',
                              isSunday && 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
                              isToday && 'bg-emerald-500/15'
                            )}
                          >
                            <div
                              className={cn(
                                'mx-auto flex flex-col items-center justify-center leading-none',
                                isToday
                                  ? 'h-8 w-7 rounded-lg bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/30'
                                  : ''
                              )}
                            >
                              <span className="text-[8px] font-bold uppercase opacity-75">
                                {format(d, 'EEE', { locale: id }).charAt(0)}
                              </span>
                              <span className="tnum mt-0.5 text-[11px] font-black">
                                {format(d, 'd')}
                              </span>
                            </div>
                          </th>
                        );
                      })}

                      {[
                        { label: 'H', title: 'Hadir', cls: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/5' },
                        { label: 'S', title: 'Sakit', cls: 'text-amber-600 dark:text-amber-400 bg-amber-500/5' },
                        { label: 'I', title: 'Izin', cls: 'text-sky-600 dark:text-sky-400 bg-sky-500/5' },
                        { label: 'A', title: 'Alfa', cls: 'text-rose-600 dark:text-rose-400 bg-rose-500/5' },
                      ].map((s) => (
                        <th
                          key={s.label}
                          title={s.title}
                          className={cn(
                            'w-11 min-w-11 border-l border-border/80 px-0 py-1.5 text-center text-xs font-black',
                            s.cls
                          )}
                        >
                          {s.label}
                        </th>
                      ))}
                      <th className="w-[110px] min-w-[110px] border-l border-border/80 px-2 py-1.5 text-center text-[10px] font-extrabold uppercase tracking-wider">
                        % Hadir
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {loading || loadingStudents ? (
                      <tr>
                        <td colSpan={daysInMonth.length + 9} className="h-44 text-center">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
                            <span className="text-xs font-bold text-muted-foreground">
                              Memproses data absensi...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : reportData.length === 0 ? (
                      <tr>
                        <td colSpan={daysInMonth.length + 9} className="h-44 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                            <LayoutGrid className="h-8 w-8 opacity-40" />
                            <span className="text-xs font-bold">Data santri tidak ditemukan</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      reportData.map((row, idx) => {
                        const zebra = idx % 2 === 1;
                        return (
                          <tr
                            key={row.id}
                            onClick={() => setSelectedStudentForDetail(row)}
                            className="group cursor-pointer border-b border-border/50 transition-colors last:border-0 hover:bg-emerald-500/5"
                          >
                            {/* No */}
                            <td
                              className={cn(
                                'sticky left-0 z-30 border-r border-border/80 px-1 text-center text-[11px] font-extrabold text-muted-foreground transition-colors group-hover:bg-emerald-50/70 dark:group-hover:bg-emerald-950/20',
                                zebra ? 'bg-muted/40' : 'bg-card'
                              )}
                              style={{ left: 0, width: COL_NO, minWidth: COL_NO }}
                            >
                              {idx + 1}
                            </td>

                            {/* Nama Santri */}
                            <td
                              className={cn(
                                'sticky z-30 border-r border-border/80 px-3 py-2 transition-colors group-hover:bg-emerald-50/70 dark:group-hover:bg-emerald-950/20',
                                zebra ? 'bg-muted/40' : 'bg-card'
                              )}
                              style={{ left: COL_NO, minWidth: COL_NAMA, width: COL_NAMA }}
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-black',
                                    getAvatarColor(row.id)
                                  )}
                                >
                                  {getInitials(row.nama)}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-extrabold leading-tight text-foreground group-hover:text-emerald-700 dark:group-hover:text-emerald-300">
                                    {row.nama}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] font-medium text-muted-foreground">
                                    NIS: {row.nis || '-'} ·{' '}
                                    <span className="font-semibold text-foreground/75">
                                      {row.lembaga}
                                    </span>
                                  </p>
                                </div>
                              </div>
                            </td>

                            {/* Guru Halaqah */}
                            <td
                              className={cn(
                                'sticky z-30 border-r-2 border-border/90 px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors shadow-[4px_0_6px_-2px_rgba(0,0,0,0.05)] group-hover:bg-emerald-50/70 dark:group-hover:bg-emerald-950/20',
                                zebra ? 'bg-muted/40' : 'bg-card'
                              )}
                              style={{ left: STICKY_GURU, minWidth: COL_GURU, width: COL_GURU }}
                            >
                              <span className="block truncate text-[11px] font-medium text-foreground/80">
                                {row.guruHalaqah || '—'}
                              </span>
                            </td>

                            {/* Kelas */}
                            <td className="border-r border-border/80 px-2 py-2 text-center">
                              <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground/85">
                                {row.kelas || '-'}
                              </span>
                            </td>

                            {/* Hari-hari dalam bulan */}
                            {daysInMonth.map((d) => {
                              const dStr = format(d, 'yyyy-MM-dd');
                              const status = row.attendance[dStr];
                              const isSunday = d.getDay() === 0;
                              const isToday = dStr === todayStr;
                              const meta = status
                                ? STATUS_META[status as keyof typeof STATUS_META]
                                : null;

                              return (
                                <td
                                  key={dStr}
                                  className={cn(
                                    'p-0 text-center transition-colors',
                                    isSunday && !status && 'bg-rose-500/5',
                                    isToday && !status && 'bg-emerald-500/5'
                                  )}
                                >
                                  {meta ? (
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <div
                                          className={cn(
                                            'mx-auto my-1 flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-black transition-all hover:scale-110',
                                            meta.cell,
                                            isToday && 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-card'
                                          )}
                                        >
                                          {meta.symbol}
                                        </div>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" className="text-xs">
                                        <p className="font-extrabold">
                                          {format(d, 'd MMMM', { locale: id })} · {meta.label}
                                        </p>
                                        {row.waktu[dStr] && (
                                          <p className="mt-0.5 text-[10px] text-muted-foreground">
                                            Pukul {row.waktu[dStr]} WIB
                                          </p>
                                        )}
                                      </TooltipContent>
                                    </Tooltip>
                                  ) : (
                                    <div
                                      className={cn(
                                        'mx-auto my-1 h-7 w-7 rounded-lg transition-colors',
                                        isSunday
                                          ? 'bg-rose-500/10 text-rose-400'
                                          : 'bg-muted/50',
                                        isToday && 'ring-2 ring-inset ring-emerald-500/60'
                                      )}
                                    />
                                  )}
                                </td>
                              );
                            })}

                            {/* Recap Cells: H, S, I, A, % */}
                            <td className="tnum border-l border-border/80 bg-emerald-500/5 px-0 py-2 text-center text-xs font-black text-emerald-700 dark:text-emerald-400">
                              {row.stats.Hadir}
                            </td>
                            <td className="tnum border-l border-border/80 bg-amber-500/5 px-0 py-2 text-center text-xs font-black text-amber-700 dark:text-amber-400">
                              {row.stats.Sakit}
                            </td>
                            <td className="tnum border-l border-border/80 bg-sky-500/5 px-0 py-2 text-center text-xs font-black text-sky-700 dark:text-sky-400">
                              {row.stats.Izin}
                            </td>
                            <td className="tnum border-l border-border/80 bg-rose-500/5 px-0 py-2 text-center text-xs font-black text-rose-700 dark:text-rose-400">
                              {row.stats.Alfa}
                            </td>

                            {/* Progress Bar & Persentase */}
                            <td className="border-l border-border/80 px-3 py-2">
                              <div className="flex items-center gap-2">
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                      width: `${row.progress}%`,
                                      background:
                                        row.progress >= 80
                                          ? 'linear-gradient(90deg, #10b981, #0d9488)'
                                          : row.progress >= 60
                                          ? '#f59e0b'
                                          : '#f43f5e',
                                    }}
                                  />
                                </div>
                                <span
                                  className={cn(
                                    'tnum w-9 text-right text-xs font-black',
                                    row.progress >= 80
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : row.progress >= 60
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  )}
                                >
                                  {row.progress}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-muted-foreground">
              <p className="flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Klik baris nama santri untuk melihat profil & detail kehadiran</span>
              </p>
              <span className="hidden sm:inline">
                Geser tabel horizontal untuk melihat keseluruhan tanggal
              </span>
            </div>
          </TooltipProvider>
        )}

        {/* ── KONTEN KARTU PRESENSI (MOBILE & GRID) ── */}
        {viewMode === 'card' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {loading || loadingStudents ? (
              Array(6)
                .fill(0)
                .map((_, i) => <div key={i} className="h-72 rounded-2xl bg-muted animate-pulse" />)
            ) : reportData.length === 0 ? (
              <div className="col-span-full py-16 text-center text-muted-foreground">
                <LayoutGrid className="mx-auto mb-3 h-10 w-10 opacity-40" />
                <p className="text-sm font-bold">Data santri tidak ditemukan</p>
              </div>
            ) : (
              reportData.map((row) => (
                <article
                  key={row.id}
                  onClick={() => setSelectedStudentForDetail(row)}
                  className="group cursor-pointer rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/50 hover:shadow-lg"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black shadow-inner',
                          getAvatarColor(row.id)
                        )}
                      >
                        {getInitials(row.nama)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black leading-tight text-foreground group-hover:text-emerald-700 dark:group-hover:text-emerald-300">
                          {row.nama}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">
                          NIS: {row.nis || '-'} ·{' '}
                          <span className="font-semibold text-foreground/80">{row.lembaga}</span>
                        </p>
                      </div>
                    </div>

                    <span className="rounded-lg bg-emerald-500/10 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      {row.kelas || '-'}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                    <span className="truncate">Guru: {row.guruHalaqah || '—'}</span>
                    <span
                      className={cn(
                        "truncate text-[10px] font-bold px-2 py-0.5 rounded-md",
                        !row.asrama || row.asrama.toLowerCase().includes('non') || row.asrama === '-'
                          ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          : "bg-sky-50 text-sky-700 border border-sky-200/60 dark:bg-sky-950/40 dark:text-sky-300"
                      )}
                    >
                      {row.asrama}
                    </span>
                  </div>

                  {/* Kalender Mingguan */}
                  <div className="mt-3 space-y-2.5 rounded-xl bg-muted/30 p-2.5">
                    {weekGroups.map((w, wi) => (
                      <div key={wi}>
                        <p className="mb-1 text-[9px] font-black uppercase tracking-widest text-muted-foreground/80">
                          {w.label}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {w.days.map((d) => {
                            const dStr = format(d, 'yyyy-MM-dd');
                            const status = row.attendance[dStr];
                            const isToday = dStr === todayStr;
                            const meta = status
                              ? STATUS_META[status as keyof typeof STATUS_META]
                              : null;
                            return (
                              <div key={dStr} className="flex flex-col items-center gap-0.5">
                                <span className="text-[8px] font-bold uppercase text-muted-foreground/70">
                                  {format(d, 'EEE', { locale: id }).charAt(0)}
                                </span>
                                <div
                                  title={`${format(d, 'd MMM', { locale: id })} · ${
                                    meta ? meta.label : 'Tidak ada catatan'
                                  }`}
                                  className={cn(
                                    'flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-black transition-transform hover:scale-110',
                                    meta
                                      ? meta.cell
                                      : d.getDay() === 0
                                      ? 'bg-rose-500/10 text-rose-400/50'
                                      : 'bg-muted text-muted-foreground/40',
                                    isToday && 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-card'
                                  )}
                                >
                                  {meta ? meta.symbol : format(d, 'd')}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Footer Kartu */}
                  <div className="mt-3.5 border-t border-border/60 pt-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">Tingkat Kehadiran</span>
                      <span
                        className={cn(
                          'tnum text-sm font-black',
                          row.progress >= 80
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : row.progress >= 60
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                        )}
                      >
                        {row.progress}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${row.progress}%`,
                          background:
                            row.progress >= 80
                              ? 'linear-gradient(90deg, #10b981, #0d9488)'
                              : row.progress >= 60
                              ? '#f59e0b'
                              : '#f43f5e',
                        }}
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="flex gap-2 text-[11px] font-extrabold">
                        <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                          H: {row.stats.Hadir}
                        </span>
                        <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-amber-700 dark:text-amber-300">
                          S: {row.stats.Sakit}
                        </span>
                        <span className="rounded-md bg-sky-500/10 px-1.5 py-0.5 text-sky-700 dark:text-sky-300">
                          I: {row.stats.Izin}
                        </span>
                        <span className="rounded-md bg-rose-500/10 px-1.5 py-0.5 text-rose-700 dark:text-rose-300">
                          A: {row.stats.Alfa}
                        </span>
                      </div>
                      <span className="text-[11px] font-bold text-emerald-600 hover:underline dark:text-emerald-400">
                        Detail Santri →
                      </span>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* ── FOOTER LEGENDA ── */}
        <footer
          aria-label="Legenda status kehadiran"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-xs"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              <BadgeCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Status Presensi:</span>
            </span>

            {Object.values(STATUS_META).map((m) => (
              <span key={m.label} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <span
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-lg border text-[10px] font-black shadow-2xs',
                    m.chip
                  )}
                >
                  {m.symbol}
                </span>
                <span className="text-foreground/80">{m.label}</span>
              </span>
            ))}

            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <span className="h-3 w-3 rounded-md bg-rose-500/20 ring-1 ring-inset ring-rose-400/50" />
              <span>Hari Libur (Ahad)</span>
            </span>

            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <span className="h-3 w-3 rounded-md bg-emerald-500/25 ring-2 ring-inset ring-emerald-500" />
              <span>Hari Ini</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground">
            <span>Zona Waktu: WIB (GMT+7)</span>
            <span>•</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              iCentre Smart · PONPES IC At-Tauhid Bangka Belitung
            </span>
          </div>
        </footer>
      </main>

      {/* ── DIALOG DETAIL SANTRI ── */}
      <Dialog
        open={!!selectedStudentForDetail}
        onOpenChange={(open) => !open && setSelectedStudentForDetail(null)}
      >
        <DialogContent className="max-h-[90vh] w-[95%] max-w-lg overflow-y-auto rounded-3xl p-5 sm:p-6">
          {selectedStudentForDetail && (
            <>
              <DialogHeader className="border-b border-border/60 pb-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-sm font-black text-white shadow-md shadow-emerald-700/20">
                    {getInitials(selectedStudentForDetail.nama)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="truncate text-base font-black tracking-tight sm:text-lg">
                      {selectedStudentForDetail.nama}
                    </DialogTitle>
                    <DialogDescription className="mt-0.5 text-xs font-semibold text-muted-foreground">
                      NIS: {selectedStudentForDetail.nis || '-'} · Jenjang{' '}
                      {selectedStudentForDetail.lembaga}
                    </DialogDescription>
                    <p className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      Laporan Kehadiran: <span className="font-bold">{activityFilter}</span> (
                      {periodeLabel})
                    </p>
                  </div>
                </div>
              </DialogHeader>

              {/* Atribut Santri */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border/70 bg-muted/40 p-3 text-xs sm:grid-cols-4">
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-muted-foreground">
                    <Landmark className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Lembaga
                  </span>
                  <p className="font-bold text-foreground">{selectedStudentForDetail.lembaga}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-muted-foreground">
                    <School className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Kelas
                  </span>
                  <p className="font-bold text-foreground">
                    {selectedStudentForDetail.kelas || '-'}
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-muted-foreground">
                    <GraduationCap className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />{' '}
                    Halaqah
                  </span>
                  <p className="truncate font-bold text-foreground" title={selectedStudentForDetail.guruHalaqah}>
                    {selectedStudentForDetail.guruHalaqah || '-'}
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-muted-foreground">
                    <DoorOpen className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Asrama
                  </span>
                  <p className="truncate font-bold text-foreground" title={selectedStudentForDetail.asrama}>
                    {selectedStudentForDetail.asrama}
                  </p>
                </div>
              </div>

              {/* 4 Kartu Statistik */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Hadir', value: selectedStudentForDetail.stats.Hadir, meta: STATUS_META.Hadir },
                  { label: 'Sakit', value: selectedStudentForDetail.stats.Sakit, meta: STATUS_META.Sakit },
                  { label: 'Izin', value: selectedStudentForDetail.stats.Izin, meta: STATUS_META.Izin },
                  { label: 'Alfa', value: selectedStudentForDetail.stats.Alfa, meta: STATUS_META.Alfa },
                ].map((s) => (
                  <div
                    key={s.label}
                    className={cn(
                      'rounded-2xl border p-2.5 text-center shadow-xs transition-transform',
                      s.meta.chip
                    )}
                  >
                    <span className="tnum text-xl font-black leading-none">{s.value}</span>
                    <p className="mt-1 text-[11px] font-extrabold">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Progress Bar & Persentase */}
              <div className="rounded-2xl border border-border/70 bg-card p-3.5 shadow-xs">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-extrabold text-foreground">Tingkat Kehadiran: </span>
                    <span className="font-semibold text-muted-foreground">
                      {selectedStudentForDetail.progress >= 80 ? 'Baik' : 'Perlu Perhatian'}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'tnum text-sm font-black',
                      selectedStudentForDetail.progress >= 80
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    )}
                  >
                    {selectedStudentForDetail.progress}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${selectedStudentForDetail.progress}%`,
                      background:
                        selectedStudentForDetail.progress >= 80
                          ? 'linear-gradient(90deg, #10b981, #0d9488)'
                          : '#f59e0b',
                    }}
                  />
                </div>
              </div>

              {/* Matriks Kehadiran Bulanan */}
              <div className="space-y-2.5 rounded-2xl border border-border/70 bg-card p-3.5 shadow-xs">
                <div className="flex items-center gap-1.5 border-b border-border/50 pb-2">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    Matriks Presensi Harian
                  </span>
                </div>

                <div className="space-y-2">
                  {weekGroups.map((w, wi) => (
                    <div key={wi}>
                      <p className="mb-1 text-[9px] font-black uppercase tracking-widest text-muted-foreground/75">
                        {w.label}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {w.days.map((d) => {
                          const dStr = format(d, 'yyyy-MM-dd');
                          const status = selectedStudentForDetail.attendance[dStr];
                          const meta = status
                            ? STATUS_META[status as keyof typeof STATUS_META]
                            : null;
                          return (
                            <div key={dStr} className="flex flex-col items-center gap-0.5">
                              <span className="text-[8px] font-bold uppercase text-muted-foreground/70">
                                {format(d, 'EEE', { locale: id }).charAt(0)}
                              </span>
                              <div
                                title={`${format(d, 'd MMM', { locale: id })} · ${
                                  meta ? meta.label : 'Tidak ada catatan'
                                }`}
                                className={cn(
                                  'flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-black shadow-xs',
                                  meta
                                    ? meta.cell
                                    : d.getDay() === 0
                                    ? 'bg-rose-500/10 text-rose-400/60'
                                    : 'bg-muted text-muted-foreground/50',
                                  dStr === todayStr &&
                                    'ring-2 ring-emerald-500 ring-offset-1 ring-offset-card'
                                )}
                              >
                                {meta ? meta.symbol : format(d, 'd')}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedStudentForDetail.progress === 100 &&
                selectedStudentForDetail.stats.Hadir > 0 && (
                  <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50/90 p-3 text-xs font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <BadgeCheck className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      Masya Allah! Santri memiliki rekor kehadiran sempurna 100% pada periode ini.
                    </span>
                  </div>
                )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── DIALOG EKSPOR LAPORAN ── */}
      <Dialog open={showExportModal} onOpenChange={setShowExportModal}>
        <DialogContent className="w-[94%] max-w-md rounded-3xl p-5 sm:p-6">
          <DialogHeader className="border-b border-border/60 pb-3">
            <DialogTitle className="flex items-center gap-2.5 text-base font-black tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Printer className="h-4.5 w-4.5" />
              </span>
              <span>Ekspor Laporan Presensi</span>
            </DialogTitle>
            <DialogDescription className="text-left text-xs text-muted-foreground">
              Unduh rekapitulasi presensi santri sesuai dengan filter yang aktif saat ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5 rounded-2xl border border-border/70 bg-muted/40 p-3 text-xs font-semibold">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Periode:</span>
              <span className="font-bold text-foreground">{periodeLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Aktivitas:</span>
              <span className="font-bold text-foreground">{activityFilter}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Lembaga:</span>
              <span className="font-bold text-foreground">
                {institutionFilter === 'all' ? 'Semua Lembaga' : institutionFilter}
              </span>
            </div>
            <div className="flex justify-between border-t border-border/50 pt-1.5">
              <span className="text-muted-foreground">Total Santri:</span>
              <span className="tnum font-extrabold text-emerald-600 dark:text-emerald-400">
                {reportData.length} Santri
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Pilih Format Berkas
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                {
                  key: 'pdf' as ExportFormat,
                  label: 'Dokumen PDF',
                  desc: 'Siap cetak format A4 landscape lengkap dengan kop resmi dan kolom tanda tangan.',
                  icon: FileDown,
                  bgCls: 'bg-rose-500/10 text-rose-600',
                },
                {
                  key: 'csv' as ExportFormat,
                  label: 'Tabel Excel (CSV)',
                  desc: 'Format spreadsheet (.csv) dengan encoding UTF-8 BOM untuk analisis data mandiri.',
                  icon: FileSpreadsheet,
                  bgCls: 'bg-emerald-500/10 text-emerald-600',
                },
              ].map((f) => {
                const Icon = f.icon;
                const active = exportFormat === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setExportFormat(f.key)}
                    aria-pressed={active}
                    className={cn(
                      'relative flex flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5',
                      active
                        ? 'border-emerald-600 bg-emerald-500/10 shadow-sm'
                        : 'border-border/70 bg-card hover:border-emerald-500/40'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl', f.bgCls)}>
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      {active && <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                    </div>
                    <div className="mt-2.5">
                      <p className="text-xs font-black text-foreground">{f.label}</p>
                      <p className="mt-0.5 text-[10px] font-medium leading-normal text-muted-foreground">
                        {f.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            onClick={handleDownload}
            disabled={isExporting || reportData.length === 0}
            className="h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-xs font-black text-white shadow-md shadow-emerald-700/20 transition-all hover:scale-[1.01] active:scale-95"
          >
            {isExporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sedang Menyiapkan Berkas...
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" /> Unduh Laporan ({exportFormat.toUpperCase()})
              </>
            )}
          </Button>
        </DialogContent>
      </Dialog>

      {/* ── DIALOG HAPUS PERIODE (ADMIN) ── */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="w-[94%] max-w-md rounded-3xl p-5 sm:p-6">
          <DialogHeader className="border-b border-border/60 pb-3">
            <DialogTitle className="flex items-center gap-2.5 text-base font-black tracking-tight text-rose-600 dark:text-rose-400">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-4.5 w-4.5" />
              </span>
              <span>Hapus Rentang Absensi</span>
            </DialogTitle>
            <DialogDescription className="text-left text-xs leading-relaxed text-muted-foreground">
              Semua catatan presensi santri pada rentang bulan terpilih akan{' '}
              <strong className="text-rose-600 dark:text-rose-400">dihapus permanen</strong> dari
              database. Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Bulan Mulai
                </label>
                <Select value={deleteStartMonth} onValueChange={setDeleteStartMonth}>
                  <SelectTrigger className="h-10 rounded-xl border-border/80 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <SelectItem key={i} value={i.toString()} className="text-xs font-semibold">
                        {format(new Date(2026, i, 1), 'MMMM', { locale: id })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Bulan Selesai
                </label>
                <Select value={deleteEndMonth} onValueChange={setDeleteEndMonth}>
                  <SelectTrigger className="h-10 rounded-xl border-border/80 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <SelectItem key={i} value={i.toString()} className="text-xs font-semibold">
                        {format(new Date(2026, i, 1), 'MMMM', { locale: id })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-muted/50 p-2.5 text-xs text-muted-foreground">
              <CalendarRange className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                Rentang yang dipilih:{' '}
                <strong className="text-foreground">
                  {format(
                    new Date(parseInt(deleteStartYear, 10), parseInt(deleteStartMonth, 10)),
                    'MMMM yyyy',
                    { locale: id }
                  )}{' '}
                  s.d.{' '}
                  {format(
                    new Date(parseInt(deleteEndYear, 10), parseInt(deleteEndMonth, 10)),
                    'MMMM yyyy',
                    { locale: id }
                  )}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-border/60 pt-3">
            <Button
              variant="outline"
              onClick={() => setShowDeleteModal(false)}
              className="rounded-xl text-xs font-bold"
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDeletePeriodAttendance}
              className="rounded-xl text-xs font-black shadow-sm"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sedang Menghapus...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" /> Ya, Hapus Data
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
