import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref, get } from '@/services/d1/rtdbShim';
import { sesiUjianApi } from '@/services/sipaksaApi';
import { useStudentData } from '@/hooks/useStudentData';
import { formatInstitution } from '@/lib/utils';
import {
  resolveHolidayWinnerRange,
  periodDaysInMonth,
  hariPeriodeTerhitung,
  tanggalHariIniWib,
} from '@/utils/holidayOverallMetrics';
import { Trophy, Medal, Star, Clock, ArrowLeft, Play, Pause, ChevronLeft, ChevronRight } from 'lucide-react';

interface SesiUjian {
  id: string;
  santri_id: string;
  santri_name: string;
  status: string;
  keterangan?: string;
  locked_at: string;
  juz: number;
}

const getJuzForDayCount = (dayData: any, field: 'tilawah' | 'murojaah' | 'ziyadah'): number => {
  let count = 0;
  if (dayData?.[field]?.juz) count++;
  const sesiField = `${field}Sesi`;
  if (dayData?.[sesiField]) {
    const sessions = dayData[sesiField];
    if (Array.isArray(sessions)) {
      count += sessions.filter(s => s?.juz).length;
    } else if (typeof sessions === 'object') {
      count += Object.values(sessions).filter((s: any) => s?.juz).length;
    }
  }
  return count;
};

export default function LeaderboardTvPage() {
  const navigate = useNavigate();
  const { students, loading: loadingStudents } = useStudentData();
  
  // Local states
  const [sessions, setSessions] = useState<SesiUjian[]>([]);
  const [holidayTasks, setHolidayTasks] = useState<Record<string, any>>({});
  const [holidaySettings, setHolidaySettings] = useState<{ startDate?: string; endDate?: string } | null>(null);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [time, setTime] = useState(new Date());

  // Date constants for Giat Santri
  const today = new Date();
  const currentYearMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const currentYear = today.getFullYear();
  const currentMonthIdx = today.getMonth();

  useEffect(() => {
    let isMounted = true;
    get(ref(null, 'settings/holiday_tasks'))
      .then(snap => {
        if (isMounted && snap.exists()) setHolidaySettings(snap.val());
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const monthName = useMemo(() => {
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    return months[currentMonthIdx];
  }, [currentMonthIdx]);

  // Clock effect
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Exams (one-time read via Cloudflare Worker / D1)
  useEffect(() => {
    let isMounted = true;

    const fetchExams = async () => {
      try {
        const rows = await sesiUjianApi.list({ limit: 10000, include_soal: false });
        if (!isMounted) return;

        const list: SesiUjian[] = (rows || [])
          .map((val: any) => ({ ...val }))
          .filter(s => s.status === 'selesai' && s.keterangan === 'lulus');
        setSessions(list);
      } catch (error) {
        console.error('Error fetching exams:', error);
        if (isMounted) setSessions([]);
      } finally {
        if (isMounted) setLoadingExams(false);
      }
    };

    fetchExams();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch Tasks (one-time read to reduce RTDB bandwidth)
  useEffect(() => {
    let isMounted = true;

    const fetchTasks = async () => {
      try {
        const snap = await get(ref('holiday_tasks'));
        if (!isMounted) return;

        setHolidayTasks(snap.exists() ? snap.val() : {});
      } catch (error) {
        console.error('Error fetching holiday tasks:', error);
        if (isMounted) setHolidayTasks({});
      } finally {
        if (isMounted) setLoadingTasks(false);
      }
    };

    fetchTasks();
    return () => {
      isMounted = false;
    };
  }, []);

  // Leaderboard Config
  const slides = useMemo(() => [
    { title: 'Total Hafalan SD (SDITA)', key: 'sdita_total' },
    { title: 'Ujian Semester 2 SD (SDITA)', key: 'sdita_sem2' },
    { title: 'Total Hafalan SMP (SMPITA)', key: 'smpita_total' },
    { title: 'Ujian Semester 2 SMP (SMPITA)', key: 'smpita_sem2' },
    { title: 'Total Hafalan SMA/MA (SMAITA)', key: 'sma_total' },
    { title: 'Ujian Semester 2 SMA/MA (SMAITA)', key: 'sma_sem2' },
    { title: 'Total Hafalan MTA', key: 'mta_total' },
    { title: 'Ujian Semester 2 MTA', key: 'mta_sem2' },
    { title: 'Giat Santri Teraktif Bulan Ini', key: 'giat' }
  ], []);

  // Auto-play progress effect
  const SLIDE_DURATION = 12000; // 12 seconds per slide
  const INTERVAL_STEP = 100; // Update progress bar every 100ms
  
  useEffect(() => {
    if (!isPlaying) {
      setProgress(0);
      return;
    }
    
    let elapsed = 0;
    const interval = setInterval(() => {
      elapsed += INTERVAL_STEP;
      const pct = (elapsed / SLIDE_DURATION) * 100;
      setProgress(Math.min(pct, 100));
      
      if (elapsed >= SLIDE_DURATION) {
        elapsed = 0;
        setCurrentSlide(prev => (prev + 1) % slides.length);
        setProgress(0);
      }
    }, INTERVAL_STEP);
    
    return () => clearInterval(interval);
  }, [isPlaying, slides.length]);

  // Calculators
  const totalHafalanLeaderboards = useMemo(() => {
    const sd: any[] = [];
    const smp: any[] = [];
    const sma: any[] = [];
    const mta: any[] = [];
    students.forEach(s => {
      if ((s.status || 'Aktif').toLowerCase().trim() !== 'aktif') return;
      const inst = formatInstitution(s.tingkat);
      const val = {
        id: s.id,
        nama: s.nama,
        kelas: s.kelas,
        tingkat: inst,
        guruHalaqah: s.guruHalaqah,
        totalHafalan: s.totalHafalan || 0
      };
      if (inst === 'SDITA') sd.push(val);
      else if (inst === 'SMPITA') smp.push(val);
      else if (inst === 'SMAITA') sma.push(val);
      else if (inst === 'MTA') mta.push(val);
    });
    const sortFn = (a: any, b: any) => b.totalHafalan - a.totalHafalan;
    return {
      SDITA: sd.sort(sortFn).slice(0, 10),
      SMPITA: smp.sort(sortFn).slice(0, 10),
      SMAITA: sma.sort(sortFn).slice(0, 10),
      MTA: mta.sort(sortFn).slice(0, 10)
    };
  }, [students]);

  const semester2Leaderboards = useMemo(() => {
    const startSem2 = new Date('2026-01-01T00:00:00Z').getTime();
    const endSem2 = new Date('2026-06-30T23:59:59Z').getTime();
    const studentExamCounts: Record<string, number> = {};
    
    sessions.forEach(s => {
      const examTime = new Date(s.locked_at).getTime();
      if (examTime >= startSem2 && examTime <= endSem2) {
        studentExamCounts[s.santri_id] = (studentExamCounts[s.santri_id] || 0) + 1;
      }
    });
    
    const sd: any[] = [];
    const smp: any[] = [];
    const sma: any[] = [];
    const mta: any[] = [];
    students.forEach(s => {
      if ((s.status || 'Aktif').toLowerCase().trim() !== 'aktif') return;
      const examCount = studentExamCounts[s.id] || 0;
      if (examCount === 0) return;
      const inst = formatInstitution(s.tingkat);
      const val = {
        id: s.id,
        nama: s.nama,
        kelas: s.kelas,
        tingkat: inst,
        guruHalaqah: s.guruHalaqah,
        examCount
      };
      if (inst === 'SDITA') sd.push(val);
      else if (inst === 'SMPITA') smp.push(val);
      else if (inst === 'SMAITA') sma.push(val);
      else if (inst === 'MTA') mta.push(val);
    });
    const sortFn = (a: any, b: any) => b.examCount - a.examCount;
    return {
      SDITA: sd.sort(sortFn).slice(0, 10),
      SMPITA: smp.sort(sortFn).slice(0, 10),
      SMAITA: sma.sort(sortFn).slice(0, 10),
      MTA: mta.sort(sortFn).slice(0, 10)
    };
  }, [students, sessions]);

  const giatSantriLeaderboard = useMemo(() => {
    const activeStudents = students.filter(s => (s.status || 'Aktif').toLowerCase().trim() === 'aktif');
    const range = resolveHolidayWinnerRange(holidaySettings, currentYearMonth);
    const daysInPeriode = periodDaysInMonth(range, currentYearMonth).length;
    const hariTerhitung = hariPeriodeTerhitung(range, currentYearMonth, tanggalHariIniWib());
    const list = activeStudents.map(student => {
      const studentTasks = holidayTasks[student.id]?.[currentYearMonth] || {};
      let sholatChecked = 0;
      let quranActiveDays = 0;
      let bantuOrtuDays = 0;
      let dzikirPagiDays = 0;
      let dzikirSoreDays = 0;
      let activeDaysCount = 0;
      
      for (const day of hariTerhitung) {
        const dayData = studentTasks[day.toString()];
        if (dayData) {
          activeDaysCount++;
          if (dayData.sholat) {
            const s = dayData.sholat;
            if (s.subuh) sholatChecked++;
            if (s.dhuhr) sholatChecked++;
            if (s.asr) sholatChecked++;
            if (s.maghrib) sholatChecked++;
            if (s.isya) sholatChecked++;
          }
          const hasTilawah = getJuzForDayCount(dayData, 'tilawah') > 0;
          const hasMurojaah = getJuzForDayCount(dayData, 'murojaah') > 0;
          
          const canAccumulateZiyadah = !!(dayData.ziyadah?.isMootabaah || dayData.verifiedByGuru);
          const hasZiyadah = canAccumulateZiyadah && getJuzForDayCount(dayData, 'ziyadah') > 0;
          
          if (hasTilawah || hasMurojaah || hasZiyadah) {
            quranActiveDays++;
          }
          if (dayData.membantOrangTua) {
            bantuOrtuDays++;
          }
          if (dayData.dzikirPagi) {
            dzikirPagiDays++;
          }
          if (dayData.dzikirSore) {
            dzikirSoreDays++;
          }
        }
      }
      
      if (activeDaysCount === 0) {
        return { ...student, score: 0, sholatPercent: 0, quranPercent: 0, bantuPercent: 0, dzikirPercent: 0 };
      }
      
      const totalPossiblePrayers = daysInPeriode * 5;
      const sholatPercent = totalPossiblePrayers > 0 ? (sholatChecked / totalPossiblePrayers) * 100 : 0;
      const quranPercent = (quranActiveDays / daysInPeriode) * 100;
      const bantuPercent = (bantuOrtuDays / daysInPeriode) * 100;
      const dzikirPercent = ((dzikirPagiDays + dzikirSoreDays) / (daysInPeriode * 2)) * 100;
      const score = Math.round((sholatPercent + quranPercent + bantuPercent + dzikirPercent) / 4);
      
      return {
        ...student,
        score,
        sholatPercent: Math.round(sholatPercent),
        quranPercent: Math.round(quranPercent),
        bantuPercent: Math.round(bantuPercent),
        dzikirPercent: Math.round(dzikirPercent)
      };
    });
    
    return list
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }, [students, holidayTasks, currentYearMonth, holidaySettings]);

  // Determine current active slide list
  const currentList = useMemo(() => {
    const key = slides[currentSlide].key;
    if (key === 'sdita_total') return totalHafalanLeaderboards.SDITA;
    if (key === 'sdita_sem2') return semester2Leaderboards.SDITA;
    if (key === 'smpita_total') return totalHafalanLeaderboards.SMPITA;
    if (key === 'smpita_sem2') return semester2Leaderboards.SMPITA;
    if (key === 'sma_total') return totalHafalanLeaderboards.SMAITA;
    if (key === 'sma_sem2') return semester2Leaderboards.SMAITA;
    if (key === 'mta_total') return totalHafalanLeaderboards.MTA;
    if (key === 'mta_sem2') return semester2Leaderboards.MTA;
    if (key === 'giat') return giatSantriLeaderboard;
    return [];
  }, [currentSlide, totalHafalanLeaderboards, semester2Leaderboards, giatSantriLeaderboard, slides]);

  const isGiatSlide = slides[currentSlide].key === 'giat';
  const getSlideValue = (item: any): number =>
    isGiatSlide
      ? item.score
      : item.totalHafalan !== undefined
        ? item.totalHafalan
        : item.examCount !== undefined
          ? item.examCount
          : item.score;

  const valueLabel = useMemo(() => {
    const key = slides[currentSlide].key;
    if (key.includes('total')) return 'Juz';
    if (key.includes('sem2')) return 'Lulus Ujian';
    return 'Skor Aktivitas';
  }, [currentSlide, slides]);

  const valueUnit = useMemo(() => {
    const key = slides[currentSlide].key;
    if (key.includes('total')) return ' Juz';
    if (key.includes('sem2')) return ' Ujian';
    return '%';
  }, [currentSlide, slides]);

  const isLoading = loadingStudents || loadingExams || loadingTasks;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between overflow-hidden relative font-sans select-none">
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-100%); }
        }
        .animate-marquee {
          display: inline-flex;
          animation: marquee 30s linear infinite;
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 2.5s infinite;
        }
      `}</style>
      {/* Background decorations */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-900/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-teal-900/10 blur-[120px] pointer-events-none" />

      {/* TOP HEADER */}
      <div className="z-10 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-8 py-4 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/home')} 
            className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all mr-2 flex items-center justify-center active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">🏆</span>
              <h1 className="text-lg font-black tracking-widest text-slate-200 uppercase">LEADERBOARD MONITOR TV</h1>
            </div>
            <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">Pondok Pesantren Islamic Centre At-Tauhid</p>
          </div>
        </div>

        {/* Dynamic Slide Title */}
        <div className="hidden lg:flex items-center bg-slate-950/60 border border-slate-800/80 rounded-2xl px-6 py-2">
          <div className="flex items-center gap-2 text-xs font-black text-emerald-400 tracking-widest uppercase">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>{slides[currentSlide].title}</span>
          </div>
        </div>

        {/* Digital Clock */}
        <div className="flex items-center gap-4 bg-slate-950/40 border border-slate-800 px-5 py-2 rounded-2xl">
          <Clock className="h-5 w-5 text-emerald-400" />
          <div className="text-right">
            <div className="text-base font-black tracking-wider text-slate-100 font-mono">
              {time.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="text-[9px] font-black text-slate-450 uppercase tracking-widest">
              {time.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }).replace('Minggu', 'Ahad')}
            </div>
          </div>
        </div>
      </div>

      {/* TOP AUTO-PLAY PROGRESS BAR */}
      {isPlaying && (
        <div className="w-full bg-slate-900 h-1.5 relative overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* MAIN CONTAINER */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-8 py-6 flex flex-col justify-center gap-6 z-10">
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-emerald-500 border-t-transparent shadow-lg" />
            <p className="text-xs font-black uppercase tracking-widest text-slate-400 animate-pulse">Menghubungkan & Memuat Data Santri...</p>
          </div>
        ) : currentList.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center py-12 bg-slate-900/30 border border-slate-800/60 rounded-3xl backdrop-blur-sm">
            <Trophy className="h-16 w-16 text-slate-700 animate-bounce" />
            <div className="space-y-1">
              <h3 className="text-base font-black uppercase tracking-wider text-slate-400">{slides[currentSlide].title}</h3>
              <p className="text-xs text-slate-500 font-medium">Belum ada data prestasi tercatat untuk kategori ini.</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            
            {/* LEFT PANEL: Top 3 Podiums (Visual WOW) */}
            <div className="lg:col-span-5 flex flex-col justify-center gap-6 bg-slate-900/20 border border-slate-850 p-6 rounded-3xl backdrop-blur-sm">
              <div className="text-center space-y-1">
                <span className="text-[10px] font-black tracking-widest text-emerald-400 uppercase">JUARA TERATAS</span>
                <h2 className="text-xl font-black uppercase tracking-wider text-slate-100">{slides[currentSlide].title}</h2>
                <div className="h-1 w-20 bg-emerald-500 mx-auto rounded-full mt-2" />
              </div>

              {/* Podium Visual Layout */}
              <div className="flex items-end justify-center gap-4 pt-10 pb-6 mt-4">
                
                {/* 2nd PLACE */}
                {currentList[1] && (
                  <div className="flex flex-col items-center group w-28">
                    <div className="relative mb-2">
                      <div className="w-14 h-14 rounded-full bg-slate-800 border-2 border-slate-400 flex items-center justify-center shadow-lg shadow-slate-900/50">
                        <Medal className="h-6 w-6 text-slate-350" />
                      </div>
                      <span className="absolute -top-2 -right-1 bg-slate-500 text-slate-950 font-black text-[9px] h-5 w-5 rounded-full flex items-center justify-center border border-slate-950">2</span>
                    </div>
                    <div className="text-center w-full">
                      <p className="font-black text-xs text-slate-200 truncate">{currentList[1].nama}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">Kelas {currentList[1].kelas}</p>
                    </div>
                    <div className="w-full bg-gradient-to-t from-slate-900 to-slate-800 border-t-2 border-slate-400/50 h-28 rounded-t-xl mt-3 flex flex-col items-center justify-center p-3">
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-wider">{valueLabel}</span>
                      <span className="text-base font-black text-slate-200 font-mono mt-1">
                        {getSlideValue(currentList[1])}
                        <span className="text-[10px] font-bold text-slate-400">{valueUnit}</span>
                      </span>
                    </div>
                  </div>
                )}

                {/* 1st PLACE (Center, Taller, Glowing) */}
                {currentList[0] && (
                  <div className="flex flex-col items-center group w-32 -translate-y-4">
                    <div className="relative mb-3">
                      <div className="w-18 h-18 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 border-2 border-yellow-400 flex items-center justify-center shadow-lg shadow-yellow-500/20 animate-pulse">
                        <Trophy className="h-8 w-8 text-amber-950" />
                      </div>
                      <span className="absolute -top-2.5 -right-1 bg-yellow-400 text-amber-950 font-black text-[10px] h-6 w-6 rounded-full flex items-center justify-center border-2 border-slate-950 animate-bounce">1</span>
                    </div>
                    <div className="text-center w-full">
                      <p className="font-black text-sm text-yellow-400 truncate">{currentList[0].nama}</p>
                      <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Kelas {currentList[0].kelas}</p>
                    </div>
                    <div className="w-full bg-gradient-to-t from-amber-950/40 to-amber-900/60 border-t-2 border-yellow-500 h-36 rounded-t-2xl mt-4 flex flex-col items-center justify-center p-3 shadow-lg shadow-yellow-500/5 relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-400/5 to-transparent -translate-x-full animate-shimmer" />
                      <span className="text-[10px] font-black text-yellow-350/80 uppercase tracking-wider">{valueLabel}</span>
                      <span className="text-xl font-black text-yellow-400 font-mono mt-1">
                        {getSlideValue(currentList[0])}
                        <span className="text-xs font-bold text-yellow-500">{valueUnit}</span>
                      </span>
                    </div>
                  </div>
                )}

                {/* 3rd PLACE */}
                {currentList[2] && (
                  <div className="flex flex-col items-center group w-28">
                    <div className="relative mb-2">
                      <div className="w-14 h-14 rounded-full bg-slate-800 border-2 border-amber-700 flex items-center justify-center shadow-lg shadow-slate-900/50">
                        <Medal className="h-6 w-6 text-amber-600" />
                      </div>
                      <span className="absolute -top-2 -right-1 bg-amber-600 text-slate-950 font-black text-[9px] h-5 w-5 rounded-full flex items-center justify-center border border-slate-950">3</span>
                    </div>
                    <div className="text-center w-full">
                      <p className="font-black text-xs text-slate-200 truncate">{currentList[2].nama}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">Kelas {currentList[2].kelas}</p>
                    </div>
                    <div className="w-full bg-gradient-to-t from-slate-900 to-slate-800 border-t-2 border-amber-700/50 h-24 rounded-t-xl mt-3 flex flex-col items-center justify-center p-3">
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-wider">{valueLabel}</span>
                      <span className="text-base font-black text-slate-200 font-mono mt-1">
                        {getSlideValue(currentList[2])}
                        <span className="text-[10px] font-bold text-slate-400">{valueUnit}</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT PANEL: Complete Top 10 List */}
            <div className="lg:col-span-7 flex flex-col bg-slate-900/40 border border-slate-850 p-6 rounded-3xl backdrop-blur-sm justify-between">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4 text-[10px] font-black text-slate-450 uppercase tracking-widest">
                  <span>Peringkat & Nama Santri</span>
                  <span>{valueLabel}</span>
                </div>
                
                {/* List items (Peringkat 4 - 10 atau semua list jika ingin scroll) */}
                <div className="space-y-2.5 max-h-[460px] overflow-hidden">
                  {currentList.map((item, index) => {
                    const isTop3 = index < 3;
                    const itemValue = getSlideValue(item);
                    
                    return (
                      <div 
                        key={item.id} 
                        className={`flex items-center justify-between p-3.5 rounded-2xl transition-all duration-300 border ${
                          index === 0 
                            ? 'bg-gradient-to-r from-amber-500/10 to-yellow-500/5 border-yellow-500/30' 
                            : index === 1 
                            ? 'bg-slate-850/50 border-slate-400/25'
                            : index === 2 
                            ? 'bg-slate-850/30 border-amber-700/20'
                            : 'bg-slate-900/30 hover:bg-slate-850/20 border-slate-850/80'
                        }`}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          {/* Rank badge */}
                          <div className={`h-8 w-8 rounded-xl font-mono font-black text-xs flex items-center justify-center ${
                            index === 0 
                              ? 'bg-yellow-400 text-amber-950 ring-2 ring-yellow-500/30' 
                              : index === 1 
                              ? 'bg-slate-350 text-slate-900 ring-2 ring-slate-400/30' 
                              : index === 2 
                              ? 'bg-amber-600 text-amber-950 ring-2 ring-amber-700/30' 
                              : 'bg-slate-800 text-slate-400'
                          }`}>
                            {index + 1}
                          </div>
                          
                          {/* Student Details */}
                          <div className="min-w-0">
                            <p className={`font-black text-sm truncate ${
                              index === 0 ? 'text-yellow-400' : 'text-slate-100'
                            }`}>
                              {item.nama}
                            </p>
                            <p className="text-[10px] font-bold text-slate-450 uppercase mt-0.5">
                              Kelas {item.kelas} • <span className="text-emerald-500">{item.tingkat}</span>
                            </p>
                          </div>
                        </div>

                        {/* Value Column */}
                        <div className="text-right">
                          <span className={`font-mono font-black text-base ${
                            index === 0 ? 'text-yellow-400' : index === 1 ? 'text-slate-200' : 'text-slate-100'
                          }`}>
                            {itemValue}
                            <span className="text-[10px] font-bold text-slate-400">{valueUnit}</span>
                          </span>
                          {item.guruHalaqah && (
                            <p className="text-[8px] font-bold text-slate-500 uppercase mt-0.5">Ustadz: {item.guruHalaqah}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Slider Controls */}
              <div className="flex items-center justify-between border-t border-slate-850 pt-5 mt-6">
                {/* Active Slide Indicators */}
                <div className="flex items-center gap-1.5">
                  {slides.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setCurrentSlide(i);
                        setProgress(0);
                      }}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        i === currentSlide 
                          ? 'w-6 bg-emerald-500 shadow-sm shadow-emerald-500/30' 
                          : 'w-1.5 bg-slate-800 hover:bg-slate-700'
                      }`}
                    />
                  ))}
                </div>

                {/* Media Playback Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setCurrentSlide(prev => (prev - 1 + slides.length) % slides.length);
                      setProgress(0);
                    }}
                    className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-450 hover:bg-slate-800 hover:text-slate-200 transition-all active:scale-90"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={`p-2.5 rounded-xl border transition-all active:scale-90 ${
                      isPlaying 
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-600/10' 
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                  </button>

                  <button
                    onClick={() => {
                      setCurrentSlide(prev => (prev + 1) % slides.length);
                      setProgress(0);
                    }}
                    className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-450 hover:bg-slate-800 hover:text-slate-200 transition-all active:scale-90"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>

      {/* FOOTER: RUNNING MARQUEE MOTIVATION */}
      <div className="bg-slate-900 border-t border-slate-800/60 py-3.5 z-10 relative overflow-hidden">
        <div className="flex items-center max-w-7xl mx-auto px-8">
          {/* Label Running Text */}
          <div className="bg-emerald-600 text-white font-black text-[9px] uppercase tracking-widest px-3 py-1 rounded-lg mr-6 whitespace-nowrap shadow-md shadow-emerald-600/10 flex items-center gap-1.5">
            <Star className="h-3 w-3 fill-white animate-spin" />
            <span>MOTIVASI HARI INI</span>
          </div>
          
          {/* Running Text Container */}
          <div className="flex-1 overflow-hidden relative">
            <div className="flex gap-16 animate-marquee whitespace-nowrap text-xs font-black text-slate-300 uppercase tracking-widest font-mono">
              <span>"Amalan yang paling dicintai Allah adalah yang dilakukan secara terus-menerus meski sedikit."</span>
              <span>"Sebaik-baik kalian adalah orang yang belajar Al-Qur'an dan mengajarkannya."</span>
              <span>"Tingkatkan target juz hafalanmu, kokohkan murojaahmu, dan taatilah kedua orang tuamu."</span>
              <span>"Barang siapa menempuh jalan untuk mencari ilmu, maka Allah akan memudahkan baginya jalan menuju surga."</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
