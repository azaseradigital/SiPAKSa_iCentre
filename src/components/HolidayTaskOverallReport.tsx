import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  Search, 
  Download, 
  Printer, 
  ArrowRight, 
  Award, 
  Filter,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  TrendingUp
} from 'lucide-react';
import { 
  generateHolidayTasksOverallExcel, 
  generateHolidayTasksOverallPDF,
  generateHolidayWinnersExcel,
  generateHolidayWinnersPDF,
  generateHolidayCertificatesPDF,
  generateStudentRankingPDF,
  generateTeacherRankingPDF
} from '@/utils/holidayTasksOverallReportGenerator';
import { calculateHolidayWinners } from '@/utils/holidayWinnersCalculator';
import {
  computeInstitutionActivity,
  computeOverallMetrics,
  computeParticipation,
  shiftYearMonth,
  resolveHolidayWinnerRange,
  formatHolidayRangeLabel,
  matchesHolidaySearch,
  matchesFillFilter,
  statusPersen,
  periodDaysInMonth,
  hariPeriodeTerhitung,
  tanggalHariIniWib,
  hitungSkorLiburan,
  rataRataHariPerSantri,
  susunPeringkatSantri,
  susunPeringkatGuruAktif,
  type FillFilter,
  type ToneStatus,
} from '@/utils/holidayOverallMetrics';
import { formatInstitution } from '@/lib/utils';
import { HolidayInstitutionActivityChart } from '@/components/HolidayInstitutionActivityChart';
import { useToast } from '@/components/ui/use-toast';

const GAYA_STATUS: Record<ToneStatus, { badge: string; nilai: string; kartu: string; bar: string }> = {
  kritis: {
    badge: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
    nilai: 'text-red-600 dark:text-red-400',
    kartu: 'border-red-200 dark:border-red-900/50',
    bar: 'bg-red-500',
  },
  rendah: {
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
    nilai: 'text-amber-600 dark:text-amber-400',
    kartu: 'border-amber-200 dark:border-amber-900/50',
    bar: 'bg-amber-500',
  },
  cukup: {
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
    nilai: 'text-sky-600 dark:text-sky-400',
    kartu: 'border-sky-200 dark:border-sky-900/50',
    bar: 'bg-sky-500',
  },
  baik: {
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    nilai: 'text-emerald-600 dark:text-emerald-400',
    kartu: 'border-emerald-200 dark:border-emerald-900/50',
    bar: 'bg-emerald-500',
  },
};

interface Student {
  id: string;
  nama: string;
  kelas: string;
  tingkat: string;
  institution?: string;
  dormitory: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  guruHalaqah?: string;
  namaHalaqah?: string;
}

interface Props {
  students: Student[];
  allStudentsTasks: any;
  selectedYearMonth: string;
  holidaySettings: { startDate?: string; endDate?: string } | null;
  dormitoryOptions: string[];
  institutions: string[];
  onSelectStudent: (id: string) => void;
  onChangeMonth: (yearMonth: string) => void;
}

// Estimasi sederhana jumlah halaman berdasarkan awal-akhir halaman
const estimatePagesSimple = (awalHalaman: string, akhirHalaman: string): number => {
  const a = Number(awalHalaman);
  const b = Number(akhirHalaman);
  if (!a || !b || b < a) return 0;
  return b - a + 1;
};

const accumulatePages = (dayData: any, field: 'tilawah' | 'murojaah' | 'ziyadah'): number => {
  let total = 0;
  const mainField = dayData?.[field];
  if (mainField?.awalHalaman && mainField?.akhirHalaman) {
    total += estimatePagesSimple(mainField.awalHalaman, mainField.akhirHalaman);
  }
  const sesiField = `${field}Sesi`;
  if (dayData?.[sesiField] && typeof dayData[sesiField] === 'object') {
    const sessions = Array.isArray(dayData[sesiField])
      ? dayData[sesiField]
      : Object.values(dayData[sesiField]);
    sessions.forEach((s: any) => {
      if (s?.awalHalaman && s?.akhirHalaman) {
        total += estimatePagesSimple(s.awalHalaman, s.akhirHalaman);
      }
    });
  }
  return total;
};

const getJuzForDay = (dayData: any, field: 'tilawah' | 'murojaah' | 'ziyadah'): Set<number> => {
  const juzs = new Set<number>();
  if (dayData?.[field]?.juz) {
    const j = Number(dayData[field].juz);
    if (j > 0 && j <= 30) juzs.add(j);
  }
  const sesiField = `${field}Sesi`;
  if (dayData?.[sesiField]) {
    const sessions = dayData[sesiField];
    if (Array.isArray(sessions)) {
      sessions.forEach((s: any) => {
        if (s?.juz) {
          const j = Number(s.juz);
          if (j > 0 && j <= 30) juzs.add(j);
        }
      });
    } else if (typeof sessions === 'object') {
      Object.values(sessions).forEach((s: any) => {
        if (s?.juz) {
          const j = Number(s.juz);
          if (j > 0 && j <= 30) juzs.add(j);
        }
      });
    }
  }
  return juzs;
};

const formatJuzRange = (juzSet: Set<number>): string => {
  if (juzSet.size === 0) return '—';
  const arr = Array.from(juzSet).sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = arr[0];
  let prev = arr[0];
  for (let i = 1; i <= arr.length; i++) {
    if (i < arr.length && arr[i] === prev + 1) {
      prev = arr[i];
    } else {
      if (start === prev) {
        ranges.push(`${start}`);
      } else {
        ranges.push(`${start}-${prev}`);
      }
      if (i < arr.length) {
        start = arr[i];
        prev = arr[i];
      }
    }
  }
  return `Juz ${ranges.join(', ')}`;
};

export const HolidayTaskOverallReport: React.FC<Props> = ({
  students,
  allStudentsTasks,
  selectedYearMonth,
  holidaySettings,
  dormitoryOptions,
  institutions,
  onSelectStudent,
  onChangeMonth
}) => {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInst, setSelectedInst] = useState('all');
  const [selectedKelas, setSelectedKelas] = useState('all');
  const [selectedAsrama, setSelectedAsrama] = useState('all');
  const [selectedFill, setSelectedFill] = useState<FillFilter>('all');
  const [showTeacherRanking, setShowTeacherRanking] = useState(false);
  const [rankingDialogOpen, setRankingDialogOpen] = useState(false);
  const [rankingGuru, setRankingGuru] = useState('all');
  const [rankingLimit, setRankingLimit] = useState<'all' | '20'>('all');

  const winnerRange = useMemo(
    () => resolveHolidayWinnerRange(holidaySettings, selectedYearMonth),
    [holidaySettings, selectedYearMonth]
  );
  const periodDays = useMemo(
    () => periodDaysInMonth(winnerRange, selectedYearMonth),
    [winnerRange, selectedYearMonth]
  );

  // Available classes based on selected institution
  const availableKelas = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => {
      if (selectedInst !== 'all') {
        let match = false;
        if (selectedInst === 'SMPITA' && (s.tingkat === 'SMP' || s.tingkat === 'SMPITA')) match = true;
        else if (selectedInst === 'SMAITA' && (s.tingkat === 'SMA' || s.tingkat === 'SMAITA')) match = true;
        else if (s.tingkat === selectedInst) match = true;
        
        if (match && s.kelas) set.add(s.kelas);
      } else {
        if (s.kelas) set.add(s.kelas);
      }
    });
    return Array.from(set).sort();
  }, [students, selectedInst]);

  // Compute stats for all students
  const calculatedData = useMemo(() => {
    const hariTerhitung = hariPeriodeTerhitung(winnerRange, selectedYearMonth, tanggalHariIniWib());
    const daysInPeriode = periodDays.length;
    return students.map(student => {
      const studentTasks = allStudentsTasks[student.id]?.[selectedYearMonth] || {};
      
      let sholatChecked = 0;
      let quranActiveDays = 0;
      let dzikirPagiDays = 0;
      let dzikirSoreDays = 0;
      const tilawahJuzs = new Set<number>();
      const murojaahJuzs = new Set<number>();
      const ziyadahJuzs = new Set<number>();
      let totalPagesTilawah = 0;
      let totalPagesMurojaah = 0;
      let totalPagesZiyadah = 0;
      let bantuOrtuDays = 0;
      let verifParentDays = 0;
      let verifGuruDays = 0;
      let activeDaysCount = 0;

      for (const day of hariTerhitung) {
        const dayData = studentTasks[day.toString()];
        if (dayData) {
          activeDaysCount++;
          // Sholat (5 times daily)
          if (dayData.sholat) {
            const s = dayData.sholat;
            if (s.subuh) sholatChecked++;
            if (s.dhuhr) sholatChecked++;
            if (s.asr) sholatChecked++;
            if (s.maghrib) sholatChecked++;
            if (s.isya) sholatChecked++;
          }
          // Quran
          const dayTilawah = getJuzForDay(dayData, 'tilawah');
          const dayMurojaah = getJuzForDay(dayData, 'murojaah');
          const dayZiyadah = getJuzForDay(dayData, 'ziyadah');

          dayTilawah.forEach(j => tilawahJuzs.add(j));
          dayMurojaah.forEach(j => murojaahJuzs.add(j));
          
          // Ziyadah accumulation rule: only allowed if synced from Mootabaah or verified by Guru
          const canAccumulateZiyadah = !!(dayData.ziyadah?.isMootabaah || dayData.verifiedByGuru);
          if (canAccumulateZiyadah) {
            dayZiyadah.forEach(j => ziyadahJuzs.add(j));
          }

          if (dayTilawah.size > 0 || dayMurojaah.size > 0 || (canAccumulateZiyadah && dayZiyadah.size > 0)) {
            quranActiveDays++;
          }

          // Akumulasi total halaman
          totalPagesTilawah += accumulatePages(dayData, 'tilawah');
          totalPagesMurojaah += accumulatePages(dayData, 'murojaah');
          if (canAccumulateZiyadah) {
            totalPagesZiyadah += accumulatePages(dayData, 'ziyadah');
          }

          if (dayData.dzikirPagi) dzikirPagiDays++;
          if (dayData.dzikirSore) dzikirSoreDays++;

          if (dayData.membantOrangTua) bantuOrtuDays++;
          if (dayData.verifiedByParent) verifParentDays++;
          if (dayData.verifiedByGuru) verifGuruDays++;
        }
      }

      const { sholatPercent, score } = hitungSkorLiburan({
        sholatChecked,
        quranActiveDays,
        bantuOrtuDays,
        dzikirPagiDays,
        dzikirSoreDays,
        activeDaysCount,
      }, daysInPeriode);

      return {
        ...student,
        sholatCount: sholatChecked,
        sholatPercent,
        tilawahJuzs,
        murojaahJuzs,
        ziyadahJuzs,
        totalPagesTilawah: Math.round(totalPagesTilawah * 10) / 10,
        totalPagesMurojaah: Math.round(totalPagesMurojaah * 10) / 10,
        totalPagesZiyadah: Math.round(totalPagesZiyadah * 10) / 10,
        bantuOrtuDays,
        verifParentDays,
        verifGuruDays,
        activeDaysCount,
        score
      };
    });
  }, [students, allStudentsTasks, selectedYearMonth, winnerRange, periodDays]);

  // Filter students based on filter inputs
  const filteredData = useMemo(() => {
    return calculatedData.filter(s => {
      // 1. Search Query (nama / NIS / NISN)
      if (!matchesHolidaySearch(s, searchQuery)) return false;
      // 2. Institution
      if (selectedInst !== 'all') {
        let instMatch = false;
        if (selectedInst === 'SMPITA') instMatch = s.tingkat === 'SMP' || s.tingkat === 'SMPITA';
        else if (selectedInst === 'SMAITA') instMatch = s.tingkat === 'SMA' || s.tingkat === 'SMAITA';
        else instMatch = s.tingkat === selectedInst;
        if (!instMatch) return false;
      }
      // 3. Kelas
      if (selectedKelas !== 'all' && s.kelas !== selectedKelas) return false;
      // 4. Asrama
      if (selectedAsrama !== 'all' && s.dormitory !== selectedAsrama) return false;
      // 5. Status pengisian
      if (!matchesFillFilter(s, selectedFill)) return false;

      return true;
    }).sort((a, b) => {
      const scoreDiff = (b.score || 0) - (a.score || 0);
      if (scoreDiff !== 0) return scoreDiff;
      return (a.nama || '').localeCompare(b.nama || '');
    });
  }, [calculatedData, searchQuery, selectedInst, selectedKelas, selectedAsrama, selectedFill]);

  // Peringkat Keaktifan Guru Halaqah secara dinamis berdasarkan filteredData
  const teacherStats = useMemo(() => {
    const map: Record<string, { verifications: number; studentsCount: Set<string> }> = {};
    filteredData.forEach(s => {
      const teacher = s.guruHalaqah || 'Belum Ditentukan';
      if (!map[teacher]) {
        map[teacher] = { verifications: 0, studentsCount: new Set() };
      }
      map[teacher].verifications += s.verifGuruDays || 0;
      if (s.verifGuruDays > 0) {
        map[teacher].studentsCount.add(s.id);
      }
    });

    return Object.keys(map)
      .map(name => {
        const verifications = map[name].verifications;
        const studentsCount = map[name].studentsCount.size;
        return {
          name,
          verifications,
          studentsCount,
          avgDaysPerStudent: rataRataHariPerSantri(verifications, studentsCount),
        };
      })
      // Tampilkan guru yang memiliki verifikasi > 0 atau namanya valid
      .filter(t => t.verifications > 0 || (t.name !== 'Belum Ditentukan' && t.name !== ''))
      .sort((a, b) => b.verifications - a.verifications);
  }, [filteredData]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const dasar = computeOverallMetrics(filteredData);
    const partisipasi = computeParticipation(
      filteredData,
      (s) => formatInstitution(s.tingkat || s.institution || '') !== 'TKTA',
    );
    return {
      ...dasar,
      total: partisipasi.total,
      filled: partisipasi.filled,
      filledPercent: partisipasi.filledPercent,
    };
  }, [filteredData]);

  const sorotan = useMemo(() => {
    const verifGuruRaw = metrics.entryDays > 0 ? (metrics.verifGuruDays / metrics.entryDays) * 100 : 0;
    return {
      partisipasi: statusPersen(metrics.filledPercent),
      verifGuru: statusPersen(verifGuruRaw),
      verifGuruRaw,
      verifGuruTampil: metrics.verifGuruDays > 0 && metrics.verifGuruPercent === 0 ? '<1%' : `${metrics.verifGuruPercent}%`,
      verifWali: statusPersen(metrics.verifParentPercent),
    };
  }, [metrics]);

  const institutionActivity = useMemo(
    () => computeInstitutionActivity(filteredData, (s) => formatInstitution(s.tingkat || s.institution || '')),
    [filteredData],
  );

  const winnerRangeLabel = useMemo(() => formatHolidayRangeLabel(winnerRange), [winnerRange]);

  const currentYearMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };

  const monthLabel = useMemo(() => {
    const parts = selectedYearMonth.split('-');
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [selectedYearMonth]);

  const handleExportExcel = () => {
    const exportRecords = filteredData.map((s, index) => ({
      No: index + 1,
      'Nama Santri': s.nama,
      'NIS / NISN': ((s.tingkat || '').toUpperCase().includes('MTA')) ? (s.nis || '—') : (s.nisn || s.nis || '—'),
      Kelas: s.kelas,
      Lembaga: formatInstitution(s.tingkat),
      Asrama: s.dormitory || 'Non Asrama',
      'Keaktifan (%)': `${s.score || 0}%`,
      'Sholat (%)': `${s.sholatPercent}% (${s.sholatCount}/${periodDays.length * 5})`,
      'Tilawah (Juz)': Array.from(s.tilawahJuzs).sort((a,b)=>a-b).join(', ') || '—',
      'Murojaah (Juz)': Array.from(s.murojaahJuzs).sort((a,b)=>a-b).join(', ') || '—',
      'Ziyadah (Juz)': Array.from(s.ziyadahJuzs).sort((a,b)=>a-b).join(', ') || '—',
      'Bantu Ortu (Hari)': `${s.bantuOrtuDays} Hari`,
      'Verif Ortu (Hari)': `${s.verifParentDays} Hari`,
      'Guru Halaqah': s.guruHalaqah || '—'
    }));

    generateHolidayTasksOverallExcel(exportRecords, monthLabel);
  };

  const handleExportPDF = () => {
    const headers = [[
      'No', 'Nama Santri', 'Kelas', 'Lembaga', 'Asrama', 
      'Keaktifan (%)', 'Sholat (%)', 'Tilawah', 'Murojaah', 'Ziyadah', 
      'Bantu Ortu', 'Verif Wali', 'Guru Halaqah'
    ]];
    const body = filteredData.map((s, index) => {
      const isMTA = (s.tingkat || '').toUpperCase().includes('MTA');
      const idLabel = isMTA ? 'NIS' : 'NISN';
      const idVal = isMTA ? (s.nis || '—') : (s.nisn || '—');
      const nameWithId = `${s.nama}\n(${idLabel}: ${idVal})`;
      return [
        index + 1,
        nameWithId,
        s.kelas,
        formatInstitution(s.tingkat),
        s.dormitory || 'Non Asrama',
        `${s.score || 0}%`,
        `${s.sholatPercent}%`,
        formatJuzRange(s.tilawahJuzs),
        formatJuzRange(s.murojaahJuzs),
        formatJuzRange(s.ziyadahJuzs),
        `${s.bantuOrtuDays} Hari`,
        `${s.verifParentDays} Hari`,
        s.guruHalaqah || '—'
      ];
    });

    const title = 'LAPORAN REKAPITULASI TUGAS LIBURAN SANTRI (PANTAU GIAT SANTRI)';
    generateHolidayTasksOverallPDF(title, headers, body, monthLabel);
  };

  // Pilihan cakupan halaqah untuk unduhan peringkat, mengikuti data terfilter aktif
  const halaqahOptions = useMemo(() => {
    const set = new Set<string>();
    filteredData.forEach(s => { if (s.guruHalaqah) set.add(s.guruHalaqah); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [filteredData]);

  const resolveRankingScope = () => {
    const effectiveGuru = rankingGuru !== 'all' && halaqahOptions.includes(rankingGuru) ? rankingGuru : 'all';
    const scopeLabel = effectiveGuru === 'all' ? 'Semua Halaqah' : `Halaqah ${effectiveGuru}`;
    return { effectiveGuru, scopeLabel };
  };

  const handleExportStudentRankingPDF = () => {
    const { effectiveGuru, scopeLabel } = resolveRankingScope();
    const rowsSantri = effectiveGuru === 'all'
      ? filteredData
      : filteredData.filter(s => (s.guruHalaqah || '') === effectiveGuru);
    const limit = rankingLimit === '20' ? 20 : null;
    let santriPeringkat = susunPeringkatSantri(rowsSantri);
    if (limit) santriPeringkat = santriPeringkat.slice(0, limit);
    if (santriPeringkat.length === 0) {
      toast({ title: 'Gagal Download', description: 'Belum ada santri yang mengisi jurnal pada filter terpilih.', variant: 'destructive' });
      return false;
    }
    generateStudentRankingPDF(
      santriPeringkat.map(s => ({
        nama: s.nama,
        kelas: s.kelas,
        lembaga: formatInstitution(s.tingkat || s.institution || ''),
        keaktifan: `${s.score || 0}%`,
        sholat: `${s.sholatPercent}%`,
        guruHalaqah: s.guruHalaqah || '',
      })),
      monthLabel,
      { scopeLabel, limit },
    );
    return true;
  };

  const handleExportTeacherRankingPDF = () => {
    const { effectiveGuru, scopeLabel } = resolveRankingScope();
    const guruPeringkat = susunPeringkatGuruAktif(
      effectiveGuru === 'all' ? teacherStats : teacherStats.filter(t => t.name === effectiveGuru),
    );
    if (guruPeringkat.length === 0) {
      toast({ title: 'Gagal Download', description: 'Belum ada guru yang memverifikasi jurnal pada filter terpilih.', variant: 'destructive' });
      return false;
    }
    generateTeacherRankingPDF(
      guruPeringkat.map(t => ({
        nama: t.name,
        verifikasi: t.verifications,
        rataRata: t.avgDaysPerStudent,
        santri: t.studentsCount,
      })),
      monthLabel,
      { scopeLabel },
    );
    return true;
  };

  const handleExportWinnersExcel = () => {
    const winners = calculateHolidayWinners(students, allStudentsTasks, winnerRange.startDate, winnerRange.endDate);
    generateHolidayWinnersExcel(winners, winnerRangeLabel);
  };

  const handleExportWinnersPDF = () => {
    const winners = calculateHolidayWinners(students, allStudentsTasks, winnerRange.startDate, winnerRange.endDate);
    if (Object.keys(winners).length === 0) {
      toast({ title: 'Gagal Download', description: 'Data juara kosong atau belum termuat sepenuhnya. Pastikan data sudah tampil di tabel sebelum mendownload.', variant: 'destructive' });
      return;
    }
    generateHolidayWinnersPDF(winners, winnerRangeLabel);
  };

  const handleExportCertificatesPDF = async () => {
    const winners = calculateHolidayWinners(students, allStudentsTasks, winnerRange.startDate, winnerRange.endDate);
    if (Object.keys(winners).length === 0) {
      toast({ title: 'Gagal Download', description: 'Data juara kosong atau belum termuat sepenuhnya. Pastikan data sudah tampil di tabel sebelum mendownload.', variant: 'destructive' });
      return;
    }
    await generateHolidayCertificatesPDF(winners, winnerRangeLabel);
  };

  return (
    <div className="space-y-6">

      {/* ─── MONTH NAVIGATOR ─── */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onChangeMonth(shiftYearMonth(selectedYearMonth, -1))}
            className="h-9 w-9 rounded-xl border-slate-200 dark:border-slate-800"
            title="Bulan sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-[150px] text-center">
            <div className="text-sm font-black text-slate-800 dark:text-white">{monthLabel}</div>
            <div className="text-[10px] text-slate-400">Rekap seluruh santri</div>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onChangeMonth(shiftYearMonth(selectedYearMonth, 1))}
            className="h-9 w-9 rounded-xl border-slate-200 dark:border-slate-800"
            title="Bulan berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChangeMonth(currentYearMonth())}
            className="h-9 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
          >
            Bulan Ini
          </Button>
        </div>
        <div className="text-[10px] md:text-xs text-slate-400 dark:text-slate-500">
          Periode juara: <span className="font-semibold text-slate-500 dark:text-slate-400">{winnerRangeLabel}</span>
        </div>
      </div>

      {/* ─── KARTU SOROTAN ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 print:hidden">
        <Card className={`rounded-2xl shadow-sm bg-white dark:bg-slate-900/60 p-4 border ${GAYA_STATUS[sorotan.partisipasi.tone].kartu}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-400">Partisipasi Santri</div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${GAYA_STATUS[sorotan.partisipasi.tone].badge}`}>
              {sorotan.partisipasi.label}
            </span>
          </div>
          <div className={`mt-2 text-3xl md:text-4xl font-black ${GAYA_STATUS[sorotan.partisipasi.tone].nilai}`}>
            {metrics.filledPercent}%
          </div>
          <div className="mt-1 text-[11px] md:text-xs text-slate-500 dark:text-slate-400">
            {metrics.filled} dari {metrics.total} mengisi ·{' '}
            <b className="text-slate-700 dark:text-slate-200">{Math.max(0, metrics.total - metrics.filled)} belum</b>
          </div>
          <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${GAYA_STATUS[sorotan.partisipasi.tone].bar}`}
              style={{ width: `${Math.min(100, Math.max(0, metrics.filledPercent))}%` }}
            />
          </div>
        </Card>

        <Card className={`rounded-2xl shadow-sm bg-white dark:bg-slate-900/60 p-4 border ${GAYA_STATUS[sorotan.verifGuru.tone].kartu}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-400">Verifikasi Guru</div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${GAYA_STATUS[sorotan.verifGuru.tone].badge}`}>
              {sorotan.verifGuru.label}
            </span>
          </div>
          <div className={`mt-2 text-3xl md:text-4xl font-black ${GAYA_STATUS[sorotan.verifGuru.tone].nilai}`}>
            {sorotan.verifGuruTampil}
          </div>
          <div className="mt-1 text-[11px] md:text-xs text-slate-500 dark:text-slate-400">
            {metrics.verifGuruDays} dari {metrics.entryDays} hari ·{' '}
            <b className="text-slate-700 dark:text-slate-200">
              {Math.max(0, metrics.entryDays - metrics.verifGuruDays)} belum diverifikasi
            </b>
          </div>
          <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${GAYA_STATUS[sorotan.verifGuru.tone].bar}`}
              style={{ width: `${Math.min(100, Math.max(0, sorotan.verifGuruRaw))}%` }}
            />
          </div>
        </Card>
      </div>

      {/* ─── RINGKASAN PENDUKUNG ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 print:hidden">
        <Card className="rounded-2xl border-none shadow-sm bg-white dark:bg-slate-900/60 px-4 py-3">
          <div className="text-xs font-semibold text-slate-400">Rerata Sholat</div>
          <div className="mt-1 text-xl md:text-2xl font-black text-slate-800 dark:text-white">{metrics.avgSholat}%</div>
          <div className="text-[10px] text-slate-400">dari santri yang mengisi</div>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-white dark:bg-slate-900/60 px-4 py-3">
          <div className="text-xs font-semibold text-slate-400">Rerata Bantu Ortu</div>
          <div className="mt-1 text-xl md:text-2xl font-black text-slate-800 dark:text-white">{metrics.avgBantu} Hari</div>
          <div className="text-[10px] text-slate-400">dari santri yang mengisi</div>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-white dark:bg-slate-900/60 px-4 py-3 col-span-2 lg:col-span-1">
          <div className="text-xs font-semibold text-slate-400">Verifikasi Wali</div>
          <div className="mt-1 text-xl md:text-2xl font-black text-slate-800 dark:text-white">{metrics.verifParentPercent}%</div>
          <div className="text-[10px] text-slate-400">
            {metrics.verifParentDays}/{metrics.entryDays} hari terisi ·{' '}
            <span className={GAYA_STATUS[sorotan.verifWali.tone].nilai}>{sorotan.verifWali.label}</span>
          </div>
        </Card>
      </div>

      {/* ─── PER LEMBAGA ─── */}
      <HolidayInstitutionActivityChart data={institutionActivity} />

      {/* ─── PERINGKAT KEAKTIFAN GURU HALAQAH ─── */}
      <Card className="rounded-2xl border-none shadow-sm bg-white dark:bg-slate-900/60 p-4 print:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-650 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-sm md:text-base font-bold">Peringkat Keaktifan Guru Halaqah</CardTitle>
              <CardDescription className="text-[11px] text-slate-400">Peringkat verifikasi jurnal tugas liburan oleh asatidzah</CardDescription>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowTeacherRanking(!showTeacherRanking)}
            className="rounded-xl h-8 w-8 p-0"
          >
            {showTeacherRanking ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>

        {showTeacherRanking && (
          <div className="mt-4 border-t border-slate-100 dark:border-slate-800/60 pt-4">
            {teacherStats.length === 0 ? (
              <div className="text-center py-6 text-slate-450 dark:text-slate-500 text-xs">
                Belum ada data verifikasi yang dicatat oleh guru halaqah pada filter terpilih.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {teacherStats.map((item, index) => {
                  const medalColors = [
                    'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
                    'bg-slate-150 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
                    'bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400'
                  ];
                  const rankBadge = index < 3 
                    ? medalColors[index] 
                    : 'bg-slate-50 text-slate-500 dark:bg-slate-900/60 dark:text-slate-400';

                  return (
                    <div 
                      key={item.name}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold ${rankBadge}`}>
                          {index + 1}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">{item.name}</div>
                          <div className="text-[10px] text-slate-400">Memantau: {item.studentsCount} Santri</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-650 dark:bg-indigo-950/30">
                          {item.verifications} verifikasi
                        </span>
                        <div className="text-[10px] text-slate-400 mt-1">
                          rata-rata {item.avgDaysPerStudent} hari/santri
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ─── FILTERS & SEARCH ROW ─── */}
      <Card className="rounded-2xl border-none shadow-sm bg-white dark:bg-slate-900/40 p-4 print:hidden">
        <div className="flex flex-col xl:flex-row gap-3 items-center">
          <div className="relative w-full xl:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Cari nama / NIS / NISN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 w-full"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 w-full xl:flex-1">
            <Select value={selectedInst} onValueChange={(val) => { setSelectedInst(val); setSelectedKelas('all'); }}>
              <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <SelectValue placeholder="Semua Lembaga" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Lembaga</SelectItem>
                {institutions.map(inst => <SelectItem key={inst} value={inst}>{inst}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={selectedKelas} onValueChange={setSelectedKelas}>
              <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <SelectValue placeholder="Semua Kelas" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Kelas</SelectItem>
                {availableKelas.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={selectedAsrama} onValueChange={setSelectedAsrama}>
              <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <SelectValue placeholder="Semua Asrama" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Asrama</SelectItem>
                {dormitoryOptions.map(dorm => <SelectItem key={dorm} value={dorm}>{dorm}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={selectedFill} onValueChange={(val) => setSelectedFill(val as FillFilter)}>
              <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <SelectValue placeholder="Semua Status" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="filled">Sudah mengisi</SelectItem>
                <SelectItem value="empty">Belum mengisi</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap gap-2 w-full xl:w-auto shrink-0 justify-end">
            <Button 
              variant="outline" 
              onClick={handleExportExcel}
              className="h-10 rounded-xl border-slate-200 dark:border-slate-800 font-semibold flex items-center gap-2 text-slate-700 dark:text-slate-200"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>Rekap Excel</span>
            </Button>
            <Button 
              onClick={handleExportPDF}
              className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Rekap PDF</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => setRankingDialogOpen(true)}
              className="h-10 rounded-xl border-indigo-200 bg-indigo-50/50 hover:bg-indigo-100 dark:border-indigo-900/50 dark:bg-indigo-950/20 dark:hover:bg-indigo-900/40 font-semibold flex items-center gap-2 text-indigo-700 dark:text-indigo-400"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Peringkat (PDF)</span>
            </Button>
            <div className="w-full h-px bg-slate-100 dark:bg-slate-800/60 my-1 xl:hidden"></div>
            <Button 
              variant="outline" 
              onClick={handleExportWinnersExcel}
              className="h-10 rounded-xl border-amber-200 bg-amber-50/50 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/20 dark:hover:bg-amber-900/40 font-semibold flex items-center gap-2 text-amber-700 dark:text-amber-500"
            >
              <Award className="w-4 h-4" />
              <span>Juara (Excel)</span>
            </Button>
            <Button 
              variant="outline" 
              onClick={handleExportWinnersPDF}
              className="h-10 rounded-xl border-amber-200 bg-amber-50/50 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/20 dark:hover:bg-amber-900/40 font-semibold flex items-center gap-2 text-amber-700 dark:text-amber-500"
            >
              <Award className="w-4 h-4" />
              <span>Juara (PDF)</span>
            </Button>
            <Button 
              onClick={handleExportCertificatesPDF}
              className="h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center gap-2 shadow-sm"
            >
              <Award className="w-4 h-4 text-amber-100" />
              <span>Sertifikat Juara</span>
            </Button>
          </div>
        </div>

      </Card>

      {/* ─── OVERALL LIST TABLE ─── */}
      <Card className="rounded-2xl border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm bg-white dark:bg-slate-900/40">
        <ScrollArea className="w-full h-[calc(100vh-320px)] min-h-[400px]">
          <div className="min-w-max pb-4">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900/95 shadow-sm">
                <TableRow className="border-b border-slate-200 dark:border-slate-800">
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 w-12 text-center text-xs uppercase tracking-wider">No</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider min-w-[180px]">Nama Santri</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center">Kelas</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center">Lembaga</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center">Asrama</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center w-28">Keaktifan (%)</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center w-28">Sholat (%)</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center min-w-[120px]">Tilawah</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center min-w-[120px]">Murojaah</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center min-w-[120px]">Ziyadah</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center">Bantu Ortu</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center">Verif Wali</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center">Verif Guru</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center">Guru Halaqah</TableHead>
                  <TableHead className="font-extrabold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider text-center print:hidden w-16">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.length > 0 ? (
                  filteredData.map((row, index) => (
                    <TableRow 
                      key={row.id} 
                      className="border-b border-slate-150 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-900/20"
                    >
                      <TableCell className="font-bold text-slate-500 text-center text-xs">{index + 1}</TableCell>
                      <TableCell className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                        <div>{row.nama}</div>
                        <div className="text-[10px] text-slate-400 font-medium">
                          {((row.tingkat || '').toUpperCase().includes('MTA')) ? 'NIS' : 'NISN'}: {((row.tingkat || '').toUpperCase().includes('MTA')) ? (row.nis || '—') : (row.nisn || '—')}
                        </div>
                      </TableCell>
                      <TableCell className="text-center font-medium text-slate-700 dark:text-slate-300 text-xs">{row.kelas || '—'}</TableCell>
                      <TableCell className="text-center font-medium text-slate-700 dark:text-slate-300 text-xs">{formatInstitution(row.tingkat)}</TableCell>
                      <TableCell className="text-center font-medium text-slate-700 dark:text-slate-300 text-xs">{row.dormitory || 'Non Asrama'}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex flex-col items-center gap-1 justify-center">
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">{row.score || 0}%</span>
                          <Progress value={row.score || 0} className="w-16 h-1.5 bg-emerald-100/50 dark:bg-emerald-950/20" />
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex flex-col items-center gap-1 justify-center">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{row.sholatPercent}%</span>
                          <Progress value={row.sholatPercent} className="w-16 h-1.5 bg-slate-100 dark:bg-slate-800" />
                          <span className="text-[9px] text-slate-400">{row.sholatCount}/{periodDays.length * 5} kali</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{formatJuzRange(row.tilawahJuzs)}</div>
                        {row.totalPagesTilawah > 0 && (
                          <div className="text-[10px] font-bold text-teal-600 dark:text-teal-400 mt-0.5">{row.totalPagesTilawah.toFixed(1)} hal</div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="text-xs font-semibold text-blue-700 dark:text-blue-400">{formatJuzRange(row.murojaahJuzs)}</div>
                        {row.totalPagesMurojaah > 0 && (
                          <div className="text-[10px] font-bold text-violet-600 dark:text-violet-400 mt-0.5">{row.totalPagesMurojaah.toFixed(1)} hal</div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">{formatJuzRange(row.ziyadahJuzs)}</div>
                        {row.totalPagesZiyadah > 0 && (
                          <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mt-0.5">{row.totalPagesZiyadah.toFixed(1)} hal</div>
                        )}
                      </TableCell>
                      <TableCell className="text-center font-bold text-slate-800 dark:text-slate-200 text-xs">
                        {row.bantuOrtuDays} Hari
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${row.verifParentDays > 0 ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/20' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
                          {row.verifParentDays} Hari
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${row.verifGuruDays > 0 ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/20' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
                          {row.verifGuruDays} Hari
                        </span>
                      </TableCell>
                      <TableCell className="text-center font-semibold text-indigo-700 dark:text-indigo-400 text-xs">
                        {row.guruHalaqah || '—'}
                      </TableCell>
                      <TableCell className="text-center print:hidden">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => onSelectStudent(row.id)}
                          className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 hover:text-emerald-700"
                          title="Buka Kalender Individu"
                        >
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={15} className="text-center py-10 text-slate-400 dark:text-slate-600 font-medium">
                      Tidak ada data santri yang cocok dengan filter.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </Card>

      <Dialog open={rankingDialogOpen} onOpenChange={setRankingDialogOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Unduh Peringkat (PDF)</DialogTitle>
            <DialogDescription>
              Peringkat keaktifan santri dan guru halaqah aktif bulan {monthLabel} diunduh sebagai dua berkas PDF terpisah.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cakupan Halaqah</label>
              <Select value={rankingGuru} onValueChange={setRankingGuru}>
                <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  <SelectValue placeholder="Semua Halaqah" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Semua Halaqah</SelectItem>
                  {halaqahOptions.map(guru => (
                    <SelectItem key={guru} value={guru}>{guru}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Batas Peringkat Santri</label>
              <Select value={rankingLimit} onValueChange={(val) => setRankingLimit(val as 'all' | '20')}>
                <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Semua peringkat</SelectItem>
                  <SelectItem value="20">20 teratas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-[11px] text-slate-400">
              Mengikuti filter tabel dan bulan aktif. Berkas peringkat guru hanya memuat guru yang sudah memverifikasi jurnal. Batas peringkat santri hanya berlaku untuk berkas peringkat santri.
            </p>
          </div>
          <DialogFooter className="gap-2 sm:flex-wrap">
            <Button variant="outline" onClick={() => setRankingDialogOpen(false)} className="h-10 rounded-xl">
              Batal
            </Button>
            <Button
              variant="outline"
              onClick={() => { if (handleExportStudentRankingPDF()) setRankingDialogOpen(false); }}
              className="h-10 rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/40 font-semibold"
            >
              Unduh PDF Santri
            </Button>
            <Button
              onClick={() => { if (handleExportTeacherRankingPDF()) setRankingDialogOpen(false); }}
              className="h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              Unduh PDF Guru
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
