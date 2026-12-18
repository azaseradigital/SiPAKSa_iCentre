import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { useAuth } from '@/contexts/AuthContext';
// Data dashboard wali santri dibaca dari dokumen D1 lewat rtdbShim:
// `holiday_tasks`, `settings/attendance`, riwayat tahfidz (koleksi `tahfidz_riwayat`),
// `ijazah_records`, `kas_santri`, dan `kas_transactions`.
import { ref, get, update } from '@/services/d1/rtdbShim';
import { useFirebaseGet } from '@/hooks/useFirebaseOptimized';
import { auth } from '@/firebase-config';
import { User, BookOpen, Clock, Shield, Award, AlertCircle, X, ChevronDown, ChevronUp, TrendingUp, FileCheck, GraduationCap, Info, LogOut, MessageSquare, MessageCircle, ChevronRight, Megaphone, Heart, Star, Calendar, Home, Download, Wallet, CreditCard, ArrowDownRight, ArrowUpRight, Send, FileText, CheckCircle2, RefreshCw, UserPlus, Plus, ArrowLeft, Tv, Sunrise, Repeat, Sparkles, Quote, Flame, Check, BookMarked } from 'lucide-react';
import { sesiUjianApi, studentsApi, attendanceApi, sessionFetch } from '@/services/sipaksaApi';
import { siswaTertaut, susunKunciTertaut } from '@/utils/santriLink';
import { getLocalDateStr, resolveHolidayRange, getHolidayTodayState, type HolidayRangeSettings } from '@/utils/holidayRange';
import {
  resolveHolidayWinnerRange,
  periodDaysInMonth,
  hariPeriodeTerhitung,
  tanggalHariIniWib,
} from '@/utils/holidayOverallMetrics';
import HolidayTaskHistory from '../components/HolidayTaskHistory';
import ParentAttendanceReport from '../components/parent/ParentAttendanceReport';
import styles from './TahfidzDashboard.module.css';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { hardRefresh } from '@/utils/refreshHelper';
import { formatInstitution, cn } from '@/lib/utils';
import { emailAkunUntukWali } from '@/lib/waliEmailTampilan';
import { resolveEffectiveCurriculumClass, DEFAULT_CURRICULUM_DATA } from '@/config/curriculumData';
import { isSameTeacher, formatTeacherNameForParent } from '@/hooks/useStudentData';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { AdminDataService } from '@/services/adminDataService';
import { mootabaahService } from '@/services/mootabaahService';
import { printIdCardsHtml } from '@/utils/printIdCards';
import { GoogleAuthService } from '@/services/googleAuthService';
import { getUserProfile, upsertUserProfile } from '@/services/userProfileService';
import { getTahfizhPredikat, TAHFIZH_PREDIKAT_THRESHOLDS } from '@/utils/tahfizhPredikat';
import { normalizeIdSantriFormat, isValidIdSantri } from '@/utils/idSantriGenerator';

const formatDisplayIdSantri = (value?: string | null): string => {
  const normalized = normalizeIdSantriFormat(value || '');
  return normalized && isValidIdSantri(normalized) ? normalized : '-';
};

const cleanKelas = (kelasStr?: any): string => {
  if (!kelasStr) return '-';
  return `Kelas ${String(kelasStr).replace(/^(kelas\s*)+/i, '').trim()}`;
};

const formatQuranTask = (data?: { juz?: string; surat?: string; awalAyat?: string; akhirAyat?: string }): string => {
  if (!data) return '—';
  const { juz, surat, awalAyat, akhirAyat } = data;
  if (!juz && !surat && !awalAyat && !akhirAyat) return '—';

  const parts: string[] = [];
  if (juz) parts.push(`Juz ${juz}`);
  if (surat) parts.push(`Surat ${surat}`);
  if (awalAyat) parts.push(`awal ayat ${awalAyat}`);
  if (akhirAyat) parts.push(`akhir ayat ${akhirAyat}`);
  return parts.join(' - ');
};

const getDaysInMonth = (yearMonthStr: string): number => {
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  return new Date(year, month, 0).getDate();
};

const getFirstDayOfMonth = (yearMonthStr: string): number => {
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  return new Date(year, month - 1, 1).getDay(); // 0 = Ahad, 1 = Senin, ...
};

const isToday = (dayNum: number, yearMonthStr: string): boolean => {
  const today = new Date();
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  return today.getDate() === dayNum && 
         (today.getMonth() + 1) === month && 
         today.getFullYear() === year;
};

const DAYS_OF_WEEK = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAYS_OF_WEEK_SHORT = ['Ahd', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const resolveSantriIds = (uData: any): string[] => {
  let raw: unknown[] = [];
  if (Array.isArray(uData?.santriIds)) {
    raw = uData.santriIds;
  } else if (uData?.santriIds && typeof uData.santriIds === 'object') {
    raw = Object.values(uData.santriIds);
  } else if (uData?.santriId) {
    raw = [uData.santriId];
  }
  return raw
    .map((id) => (typeof id === 'string' ? id.trim() : String(id ?? '').trim()))
    .filter((id) => id.length > 0);
};

const formatJuzValue = (value: number): string => {
  if (!Number.isFinite(value)) return '-';
  return String(parseFloat(value.toFixed(2)));
};

const findDefaultKurikulumTarget = (
  lembaga: string,
  classNum: number,
  periode: string,
  tipeTarget: 'Sekolah' | 'Kelas',
): { target: number; range: string | null } | null => {
  const rows = DEFAULT_CURRICULUM_DATA[lembaga as keyof typeof DEFAULT_CURRICULUM_DATA];
  if (!rows) return null;
  const row = rows.find((r) => {
    const rMatch = r.kelas.match(/(\d+)/);
    return (rMatch ? parseInt(rMatch[1]) : 0) === classNum && r.periode === periode;
  });
  if (!row) return null;
  const target = tipeTarget === 'Sekolah' ? row.tsJuz : row.tkJuz;
  if (!Number.isFinite(target) || target <= 0) return null;
  return { target, range: row.materi || null };
};

const findKurikulumTarget = (
  records: any[],
  lembaga: string,
  classNum: number,
  periode: string,
  tipeTarget: 'Sekolah' | 'Kelas',
): { target: number; range: string | null } | null => {
  const record = records.find((r: any) => {
    if (String(r.lembaga || '').trim().toUpperCase() !== lembaga) return false;
    if (r.periode !== periode) return false;
    if (r.tipe_target !== tipeTarget) return false;
    const rk = String(r.kelas || '').trim().toUpperCase();
    const rMatch = rk.match(/(\d+)/);
    return (rMatch ? parseInt(rMatch[1]) : 0) === classNum;
  });
  const rawTarget = record?.kurikulum_detail?.target;
  if (rawTarget === undefined || rawTarget === null) return null;
  const target = Number(rawTarget);
  if (!Number.isFinite(target)) return null;
  const range = record?.kurikulum_detail?.range ?? record?.range ?? null;
  return { target, range };
};

const getPreviousCumulativeTarget = (
  records: any[],
  lembaga: string,
  classNum: number,
  periode: string,
): number => {
  let prevPeriode = '';
  let prevClassNum = classNum;

  if (periode === 'PTS 1') {
    if (classNum <= 1) return 0;
    prevClassNum = classNum - 1;
    prevPeriode = 'PAS 2';
  } else if (periode === 'PAS 1') {
    prevPeriode = 'PTS 1';
  } else if (periode === 'PTS 2') {
    prevPeriode = 'PAS 1';
  } else if (periode === 'PAS 2') {
    prevPeriode = 'PTS 2';
  } else {
    return 0;
  }

  const record = findKurikulumTarget(records, lembaga, prevClassNum, prevPeriode, 'Sekolah')
    ?? findDefaultKurikulumTarget(lembaga, prevClassNum, prevPeriode, 'Sekolah');
  return record ? record.target : 0;
};


const getDayNameOnly = (yearMonthStr: string, dayStr: string): string => {
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(dayStr);
  const date = new Date(year, month - 1, day);
  const dayName = date.toLocaleDateString('id-ID', { weekday: 'long' });
  return dayName === 'Minggu' ? 'Ahad' : dayName;
};

const getFormattedMonthYear = (yearMonthStr: string): string => {
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
};

const getSessionHafalanScore = (s?: any): number => {
  if (!s) return 0;
  if (s.nilai_hafalan !== undefined && s.nilai_hafalan !== null) return Number(s.nilai_hafalan);
  if (s.soal && Array.isArray(s.soal) && s.soal.length > 0) {
    const totalSkor = s.soal.reduce((sum: number, q: any) => sum + (q.skor || 0), 0);
    const maxSkor = s.soal.reduce((sum: number, q: any) => sum + (q.maxScore || 20), 0);
    if (maxSkor > 0) {
      if (maxSkor === 96) return Math.min(96, Math.max(60, totalSkor));
      return Math.round((totalSkor / maxSkor) * 100);
    }
  }
  return s.total_skor !== undefined ? s.total_skor : (s.rata_rata || 0);
};

const getSessionTajwidScore = (s?: any): number | null => {
  if (!s) return null;
  if (s.tajwid?.total !== undefined && s.tajwid.total !== null) return s.tajwid.total;
  if (s.nilai_tajwid !== undefined && s.nilai_tajwid !== null) return s.nilai_tajwid;
  return null;
};

const getSessionRataRata = (s?: any): number => {
  if (!s) return 0;
  const hafalan = getSessionHafalanScore(s);
  const tajwid = getSessionTajwidScore(s);
  if (tajwid !== null && tajwid !== undefined) {
    return parseFloat(((hafalan + tajwid) / 2).toFixed(2));
  }
  return parseFloat((s.rata_rata !== undefined ? s.rata_rata : hafalan).toFixed(2));
};

const formatScore = (val: number): string => {
  if (isNaN(val)) return '0';
  if (Number.isInteger(val)) return val.toString();
  return parseFloat(val.toFixed(2)).toString();
};

const isPtsPasType = (tipeUjian?: string): boolean => {
  if (!tipeUjian) return false;
  const clean = tipeUjian.trim().toUpperCase();
  return ['PTS 1', 'PTS 2', 'PAS 1', 'PAS 2', 'PTS', 'PAS'].includes(clean);
};

const getPredikatLabel = (score: number, tipeUjian?: string): string => {
  const isPtsPas = isPtsPasType(tipeUjian);
  if (score < TAHFIZH_PREDIKAT_THRESHOLDS.cukup) {
    return isPtsPas ? 'KURANG' : 'TIDAK LULUS';
  }
  const label = (getTahfizhPredikat(score) as string).toUpperCase();
  return isPtsPas ? label : `${label} (LULUS)`;
};

const renderIcon = (type?: string) => {
  switch (type) {
    case 'quran':
      return <BookOpen className="w-3.5 h-3.5" />;
    case 'heart':
      return <Heart className="w-3.5 h-3.5" />;
    case 'star':
      return <Star className="w-3.5 h-3.5" />;
    case 'info':
      return <Info className="w-3.5 h-3.5" />;
    case 'warning':
      return <AlertCircle className="w-3.5 h-3.5" />;
    case 'calendar':
      return <Calendar className="w-3.5 h-3.5" />;
    case 'megaphone':
    default:
      return <Megaphone className="w-3.5 h-3.5" />;
  }
};

const parseAnnouncementText = (text: string) => {
  if (!text) return null;
  const lines = text.split(/\r?\n|\\n/);
  return lines.map((line, lineIdx) => {
    const listMatch = line.match(/^(\s*)[-*•]\s+(.+)$/);
    const parseFormatting = (content: string): React.ReactNode[] => {
      const regex = /(\*\*|==|\*|__|_|<b>|<\/b>|<mark>|<\/mark>|<i>|<\/i>|<red>|<\/red>|<yellow>|<\/yellow>|<green>|<\/green>|<cyan>|<\/cyan>)/g;
      const tokens = content.split(regex);
      let activeStyles = {
        bold: false,
        italic: false,
        highlight: false,
        color: null as string | null,
      };
      const textPieces: { text: string; styles: typeof activeStyles }[] = [];
      for (const token of tokens) {
        if (!token) continue;
        if (token === '**' || token === '<b>' || token === '</b>') {
          activeStyles = { ...activeStyles, bold: token !== '</b>' && (token === '<b>' || !activeStyles.bold) };
        } else if (token === '==' || token === '<mark>' || token === '</mark>') {
          activeStyles = { ...activeStyles, highlight: token !== '</mark>' && (token === '<mark>' || !activeStyles.highlight) };
        } else if (token === '*' || token === '_' || token === '<i>' || token === '</i>') {
          activeStyles = { ...activeStyles, italic: token !== '</i>' && (token === '<i>' || !activeStyles.italic) };
        } else if (token === '<red>') {
          activeStyles = { ...activeStyles, color: 'text-red-700 dark:text-red-300' };
        } else if (token === '</red>') {
          activeStyles = { ...activeStyles, color: null };
        } else if (token === '<yellow>') {
          activeStyles = { ...activeStyles, color: 'text-amber-800 dark:text-amber-300' };
        } else if (token === '</yellow>') {
          activeStyles = { ...activeStyles, color: null };
        } else if (token === '<green>') {
          activeStyles = { ...activeStyles, color: 'text-emerald-800 dark:text-emerald-300' };
        } else if (token === '</green>') {
          activeStyles = { ...activeStyles, color: null };
        } else if (token === '<cyan>') {
          activeStyles = { ...activeStyles, color: 'text-cyan-800 dark:text-cyan-300' };
        } else if (token === '</cyan>') {
          activeStyles = { ...activeStyles, color: null };
        } else {
          textPieces.push({ text: token, styles: { ...activeStyles } });
        }
      }
      return textPieces.map((piece, pieceIdx) => {
        let element: React.ReactNode = piece.text;
        if (piece.styles.bold) {
          element = <strong key={pieceIdx} className="font-semibold text-foreground">{element}</strong>;
        }
        if (piece.styles.italic) {
          element = <em key={pieceIdx} className="italic text-muted-foreground">{element}</em>;
        }
        if (piece.styles.highlight) {
          element = <mark key={pieceIdx} className="bg-warning/20 text-foreground font-semibold px-1 rounded select-all mx-0.5">{element}</mark>;
        }
        if (piece.styles.color) {
          element = <span key={pieceIdx} className={`${piece.styles.color} font-semibold`}>{element}</span>;
        }
        return <React.Fragment key={pieceIdx}>{element}</React.Fragment>;
      });
    };
    if (listMatch) {
      return (
        <li key={lineIdx} className="ml-4 pl-1 list-disc text-left mt-1">
          {parseFormatting(listMatch[2])}
        </li>
      );
    }
    return (
      <div key={lineIdx} className="min-h-[1.2em]">
        {parseFormatting(line)}
      </div>
    );
  });
};


type CountdownConfig = {
  targetDate: string;
  label: string;
  active: boolean;
  mode?: 'countdown' | 'announcement';
  announcementTitle?: string;
  announcementText?: string;
  theme?: 'indigo' | 'emerald' | 'sunset' | 'ocean' | 'crimson';
  runningTextActive?: boolean;
  runningText?: string;
  fontStyle?: 'serif' | 'sans' | 'mono';
  fontSize?: 'sm' | 'md' | 'lg';
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  iconType?: 'megaphone' | 'quran' | 'heart' | 'star' | 'info' | 'warning' | 'calendar';
  btnActive?: boolean;
  btnLabel?: string;
  btnLink?: string;
  btnTheme?: 'white-solid' | 'white-outline' | 'yellow-solid';
};

const OrtuDashboardPage = () => {
  const { currentUser, role, linkedSantriId, linkedSantriIds, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const location = useLocation();
  const [parentActiveTab, setParentActiveTab] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    return tab && ['info', 'presensi', 'history'].includes(tab) ? tab : 'info';
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab');
    if (tab && ['info', 'presensi', 'history'].includes(tab)) {
      setParentActiveTab(tab);
    }
  }, [location.search]);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const { authorizedStaffList } = useAuthorizedStaff();

  useEffect(() => {
    if (authLoading) return;
    const isStaffRole = !!role && role !== 'ortu' && role !== 'user' && role !== 'guest';
    const hasLinkedSantri = Boolean(linkedSantriId) || (Array.isArray(linkedSantriIds) && linkedSantriIds.length > 0);
    if (isStaffRole && !hasLinkedSantri) {
      navigate('/home', { replace: true });
    }
  }, [authLoading, role, linkedSantriId, linkedSantriIds, navigate]);

  const getFormattedTeacherName = useCallback((teacherName: any): string => {
    if (!teacherName || typeof teacherName !== 'string' || teacherName === '-') return '-';
    const staff = (authorizedStaffList || []).find(s => s.name && isSameTeacher(s.name, teacherName));
    return formatTeacherNameForParent(teacherName, staff?.gender);
  }, [authorizedStaffList]);

  // Holiday Countdown State
  const [countdownConfig, setCountdownConfig] = useState<CountdownConfig | null>(null);

  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isOver: boolean;
  } | null>(null);

  // OPTIMIZED: Config jarang berubah, pakai cached get
  const { data: countdownData } = useFirebaseGet('settings/holidayCountdown', {
    cache: true,
    cacheTTL: 30 * 60 * 1000 // 30 menit - config jarang berubah
  });

  useEffect(() => {
    if (countdownData) {
      setCountdownConfig(countdownData as CountdownConfig);
    } else {
      setCountdownConfig({
        targetDate: '2026-07-12T08:00:00+07:00',
        label: 'Kembali Ke Pondok Pesantren',
        active: true
      });
    }
  }, [countdownData]);

  // Countdown Ticking
  useEffect(() => {
    if (!countdownConfig || !countdownConfig.active || !countdownConfig.targetDate) {
      setTimeLeft(null);
      return;
    }

    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const target = new Date(countdownConfig.targetDate).getTime();
      const diff = target - now;

      if (isNaN(target) || diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isOver: true });
      } else {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft({ days, hours, minutes, seconds, isOver: false });
      }
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [countdownConfig]);
  const [loading, setLoading] = useState(true);
  const [studentData, setStudentData] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);
  const [holidayStats, setHolidayStats] = useState<any>(null);
  const [holidaySettings, setHolidaySettings] = useState<HolidayRangeSettings | null>(null);
  const [holidaySettingsLoaded, setHolidaySettingsLoaded] = useState(false);
  const [recentTasks, setRecentTasks] = useState<any[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [generatedCardUrl, setGeneratedCardUrl] = useState<string | null>(null);
  const [childrenList, setChildrenList] = useState<{
    id: string;
    nama: string;
    gender?: string;
    tingkat?: string;
    kelas?: string;
    dormitory?: string;
    points?: number;
    guruHalaqah?: string;
    emailOrtu?: string;
  }[]>([]);

  // Riwayat poin (pelanggaran)
  const [violationHistory, setViolationHistory] = useState<any[]>([]);
  // Riwayat ujian tahfizh
  const [ujianHistory, setUjianHistory] = useState<any[]>([]);
  // Detail Juz Modal state
  const [selectedJuzDetail, setSelectedJuzDetail] = useState<{ juzNum: number; exams: any[] } | null>(null);
  // Riwayat setoran hafalan
  const [setoranHistory, setSetoranHistory] = useState<any[]>([]);

  // Wallet & transaction states for child
  const [childWallet, setChildWallet] = useState<any>(null);
  const [childTransactions, setChildTransactions] = useState<any[]>([]);
  const [loadingWallet, setLoadingWallet] = useState(false);
  // Form states for parent top-up confirmation
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topUpTarget, setTopUpTarget] = useState('Uang Saku (Saldo Utama)');
  const [topUpNote, setTopUpNote] = useState('');
  const [topUpRecipient, setTopUpRecipient] = useState<'Wali Kelas' | 'Musyrif'>('Wali Kelas');

  // State untuk Modal Tautkan Anak Lain (Multi-Santri)
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [addLembaga, setAddLembaga] = useState<'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'>('SMPITA');
  const [addNis, setAddNis] = useState('');
  const [addDob, setAddDob] = useState('');
  const [addingChildLoading, setAddingChildLoading] = useState(false);
  const [addChildError, setAddChildError] = useState('');

  // Status Setoran Hari Ini
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const todaySetoran = useMemo(() => {
    if (!setoranHistory || setoranHistory.length === 0) return null;
    return setoranHistory.find((s: any) => {
      const tgl = s.tanggal || s.date || s.createdAt || '';
      return String(tgl).startsWith(todayStr);
    });
  }, [setoranHistory, todayStr]);

  // Streak Istiqomah
  const streakDays = useMemo(() => {
    if (!setoranHistory || setoranHistory.length === 0) return 0;
    const dates = Array.from(new Set(setoranHistory.map((s: any) => (s.tanggal || s.date || '').slice(0, 10)).filter(Boolean))).sort().reverse();
    if (dates.length === 0) return 0;
    let streak = 0;
    const curr = new Date();
    for (let i = 0; i < 30; i++) {
      const dStr = curr.toISOString().split('T')[0];
      if (dates.includes(dStr)) {
        streak++;
      } else if (i > 0) {
        break;
      }
      curr.setDate(curr.getDate() - 1);
    }
    return streak;
  }, [setoranHistory]);
  // Riwayat absensi harian
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  // Data target kurikulum
  const [curriculumRecords, setCurriculumRecords] = useState<any[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('PAS 2');

  // Data asrama & kelas (untuk Musyrif & Wali Kelas)
  const [asramaList, setAsramaList] = useState<any[]>([]);
  const [classroomList, setClassroomList] = useState<any[]>([]);
  const [rtdbUsersList, setRtdbUsersList] = useState<any[]>([]);

  // Data ijazah tahfizh
  const [ijazahRecord, setIjazahRecord] = useState<any>(null);
  const [loadingIjazah, setLoadingIjazah] = useState(false);


  
  // UI toggle states
  const [showViolations, setShowViolations] = useState(false);
  const [showUjian, setShowUjian] = useState(false);
  
  // --- SLIDES STATES ---
  const [slides, setSlides] = useState<any[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);

  // Subscribe to slides
  useEffect(() => {
    const unsubscribe = AdminDataService.subscribeToSlides((firebaseSlides) => {
      const activeSlides = firebaseSlides.filter(s => s.isActive);
      if (activeSlides.length > 0) {
        setSlides(activeSlides.map(s => ({
          image: s.image,
          title: s.title,
          desc: s.desc
        })));
      }
    });
    return () => unsubscribe();
  }, []);

  // Slide auto-play interval
  useEffect(() => {
    if (slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [slides.length]);

  // OPTIMIZED: Load asrama list with cache (untuk mencari Musyrif santri dari data asrama)
  useEffect(() => {
    AdminDataService.getAsrama().then(setAsramaList);
  }, []);

  // OPTIMIZED: Classrooms - one-time fetch, cached (jarang berubah). Sumber: Cloudflare D1
  useEffect(() => {
    import('@/services/sipaksaApi')
      .then(({ akademikApi }) => akademikApi.listKelas())
      .then(list => setClassroomList(list))
      .catch(err => {
        console.error('Gagal memuat daftar kelas:', err);
        setClassroomList([]);
      });
  }, []);

  // OPTIMIZED: Users list — pakai globalStaffCache (tidak download ulang jika sudah di cache)
  useEffect(() => {
    import('@/services/globalStaffCache').then(({ getStaff }) => {
      getStaff().then(staffList => {
        // Konversi CachedStaffMember ke format yang diharapkan rtdbUsersList
        const list = staffList
          .filter(s => s.source === 'rtdb' || s.authUid)
          .map(s => ({
            uid: s.authUid || s.id,
            email: s.email,
            displayName: s.name,
            nama: s.name,
            role: 'staff',
            position: s.position,
            institution: s.institution,
            ...s,
          }));
        setRtdbUsersList(list);
      }).catch(() => setRtdbUsersList([]));
    });
  }, []);

  const [showSetoran, setShowSetoran] = useState(false);
  const [showAttendance, setShowAttendance] = useState(false);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [showBiodata, setShowBiodata] = useState(false);

  const [scannerSettings, setScannerSettings] = useState<any>(null);

  // --- KEMBALI PONDOK COUNTDOWN & CHECK-IN STATES ---
  const [checkInStatusMap, setCheckInStatusMap] = useState<Record<string, { checkedIn: boolean; jamMasuk?: string }>>({});
  const [kembaliPondokTimeLeft, setKembaliPondokTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isPast: boolean;
  } | null>(null);

  const boardingChildren = useMemo(() => {
    return childrenList.filter(c => {
      const isBoarding = c.dormitory && c.dormitory.trim() !== '' && c.dormitory.toLowerCase() !== 'non asrama';
      const tingkatUp = (c.tingkat || '').toUpperCase().trim();
      const isTargetTingkat = tingkatUp.includes('SMP') || tingkatUp.includes('SMA') || tingkatUp === 'MTA' || ['SMPITA', 'SMAITA', 'MTA'].includes(tingkatUp);
      return isBoarding && isTargetTingkat;
    });
  }, [childrenList]);

  const getStudentSchedule = useCallback((student: any) => {
    if (!scannerSettings) return null;
    if (scannerSettings.kembaliPondok_active === false) return null;

    const studentKelas = (student.kelas || '').trim().toUpperCase();
    
    // Find the schedule in dynamic schedules
    let matched = (scannerSettings.kembaliPondokSchedules || []).find((s: any) =>
      s.isActive !== false && (s.targetClasses || []).some((tc: string) => tc.trim().toUpperCase() === studentKelas)
    );

    // Substring/Prefix fallback (e.g. if target is "7" and student's class is "7A")
    if (!matched) {
      matched = (scannerSettings.kembaliPondokSchedules || []).find((s: any) =>
        s.isActive !== false && (s.targetClasses || []).some((tc: string) => studentKelas.startsWith(tc.trim().toUpperCase()))
      );
    }

    // Fallback to the first schedule in the list
    if (!matched && scannerSettings.kembaliPondokSchedules && scannerSettings.kembaliPondokSchedules.length > 0) {
      matched = scannerSettings.kembaliPondokSchedules.find((s: any) => s.isActive !== false);
    }

    if (matched) {
      const [sYear, sMonth, sDay] = matched.startDate.split('-').map(Number);
      const [sHour, sMin] = matched.startTime.split(':').map(Number);
      const startDate = new Date(sYear, sMonth - 1, sDay, sHour, sMin, 0);

      const [eYear, eMonth, eDay] = matched.endDate.split('-').map(Number);
      const [eHour, eMin] = matched.endTime.split(':').map(Number);
      const endDate = new Date(eYear, eMonth - 1, eDay, eHour, eMin, 0);

      return {
        startDate,
        endDate,
        points: matched.violationPoints ?? 5,
        sanction: matched.violationSanction || '',
        name: matched.name
      };
    }

    // If dynamic schedules are used, do not fall back to the legacy one.
    if (scannerSettings.kembaliPondokSchedules && scannerSettings.kembaliPondokSchedules.length > 0) {
      return null;
    }

    // Legacy Fallback (backward compatibility if no schedules exist at all)
    if (!scannerSettings.kembaliPondok_date) return null;
    const baseDateStr = scannerSettings.kembaliPondok_date;
    const baseHour = scannerSettings.kembaliPondok_deadlineHour ?? 17;
    const baseMinute = scannerSettings.kembaliPondok_deadlineMinute ?? 0;
    const basePoints = scannerSettings.kembaliPondok_violationPoints ?? 5;
    const baseSanction = scannerSettings.kembaliPondok_violationSanction || '';

    const [year, month, day] = baseDateStr.split('-').map(Number);
    const startYearMonthDay = scannerSettings.kembaliPondok_startDate || baseDateStr;
    const startTimeStr = scannerSettings.kembaliPondok_startTime || '00:00';
    const [sYear, sMonth, sDay] = startYearMonthDay.split('-').map(Number);
    const [sHour, sMin] = startTimeStr.split(':').map(Number);
    const startDate = new Date(sYear, sMonth - 1, sDay, sHour, sMin, 0);

    const endDate = new Date(year, month - 1, day, baseHour, baseMinute, 0);

    return {
      startDate,
      endDate,
      points: basePoints,
      sanction: baseSanction,
      name: 'Default'
    };
  }, [scannerSettings]);

  const activeStudentForSchedule = useMemo(() => {
    const selectedChild = childrenList.find(c => c.id === selectedChildId);
    if (selectedChild && boardingChildren.some(c => c.id === selectedChild.id)) {
      return selectedChild;
    }
    return boardingChildren[0] || null;
  }, [selectedChildId, childrenList, boardingChildren]);

  const activeSchedule = useMemo(() => {
    if (!activeStudentForSchedule) return null;
    return getStudentSchedule(activeStudentForSchedule);
  }, [activeStudentForSchedule, getStudentSchedule]);

  const targetDate = useMemo(() => {
    return activeSchedule?.endDate || null;
  }, [activeSchedule]);

  const formattedStartDate = useMemo(() => {
    if (!activeSchedule?.startDate) return '';
    const str = activeSchedule.startDate.toLocaleDateString('id-ID', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    const timeStr = `${String(activeSchedule.startDate.getHours()).padStart(2, '0')}:${String(activeSchedule.startDate.getMinutes()).padStart(2, '0')}`;
    return `${str.replace('Minggu', 'Ahad')}, ${timeStr} WIB`;
  }, [activeSchedule]);

  const formattedDeadlineDate = useMemo(() => {
    if (!activeSchedule?.endDate) return '';
    const str = activeSchedule.endDate.toLocaleDateString('id-ID', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    const timeStr = `${String(activeSchedule.endDate.getHours()).padStart(2, '0')}:${String(activeSchedule.endDate.getMinutes()).padStart(2, '0')}`;
    return `${str.replace('Minggu', 'Ahad')}, ${timeStr} WIB`;
  }, [activeSchedule]);

  // Check-in attendance - satu kali baca dari Cloudflare D1 lewat Worker.
  // Node RTDB `absensi` yang dipakai sebelumnya sudah kosong, jadi status
  // "sudah check-in" tidak pernah muncul untuk catatan yang ditulis ke D1.
  useEffect(() => {
    if (childrenList.length === 0) {
      setCheckInStatusMap({});
      return;
    }

    const newStatusMap: Record<string, { checkedIn: boolean; jamMasuk?: string }> = {};
    childrenList.forEach(child => {
      newStatusMap[child.id] = { checkedIn: false };
    });

    let isMounted = true;

    (async () => {
      for (const child of childrenList) {
        try {
          const records = await attendanceApi.list({
            student_id: child.id,
            aktivitas: 'Kembali Pondok', // Worker juga mengembalikan label 'Kembali Asrama'
            limit: 50,
          });
          const schedule = getStudentSchedule(child);
          if (!schedule) continue;

          for (const record of records as any[]) {
            const isCheckInActivity = record.aktivitas === 'Kembali Pondok' || record.aktivitas === 'Kembali Asrama';
            if (!isCheckInActivity) continue;

            let recordTime: Date;
            const recordDateStr = String(record.tanggal || String(record.id || '').split('_')[0] || '');
            if (record.tanggal) {
              recordTime = new Date(record.tanggal);
            } else {
              const [rYear, rMonth, rDay] = recordDateStr.split('-').map(Number);
              recordTime = new Date(rYear, (rMonth || 1) - 1, rDay || 1, 12, 0, 0);
            }
            if (Number.isNaN(recordTime.getTime())) continue;

            if (recordTime >= schedule.startDate && recordTime <= schedule.endDate) {
              newStatusMap[child.id] = { checkedIn: true, jamMasuk: record.jamMasuk || '-' };
            }
          }
        } catch (err) {
          console.warn('Gagal membaca riwayat check-in dari D1:', err);
        }
      }

      if (isMounted) setCheckInStatusMap({ ...newStatusMap });
    })();

    return () => { isMounted = false; };
  }, [childrenList, getStudentSchedule]);

  useEffect(() => {
    if (!targetDate) {
      setKembaliPondokTimeLeft(null);
      return;
    }

    const calculateTimeLeft = () => {
      const now = new Date();
      const difference = targetDate.getTime() - now.getTime();
      
      if (difference <= 0) {
        setKembaliPondokTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true });
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setKembaliPondokTimeLeft({ days, hours, minutes, seconds, isPast: false });
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(timer);
  }, [targetDate]);
  // Ref untuk track selectedChildId terkini agar bisa diakses di dalam closure listener
  const selectedChildIdRef = useRef<string>('');

  // 1.2 Listen to parent user data real-time
  useEffect(() => {
    if (!currentUser) return;

    let isMounted = true;

    const loadParentProfile = async () => {
      try {
        setLoading(true);
        if (!isMounted) return;
        let firestoreUser = await getUserProfile(currentUser.uid);

        const cleanPhone = (p: any): string => {
          if (!p) return '';
          let str = String(p).trim().replace(/[\s\-\(\)\+]/g, '');
          if (str.startsWith('62')) str = '0' + str.slice(2);
          return str;
        };

        if (!firestoreUser) {
          if (currentUser.email?.endsWith('@ortu.icentre.id')) {
            const emailPrefix = currentUser.email.split('@')[0];
            const cleanPrefix = cleanPhone(emailPrefix);
            let autoIds: string[] = [];
            let studentName = '';
            let institution = 'MTA';
            try {
              const { getStudents: getCachedStudents } = await import('@/services/globalStudentCache');
              const allStudents = await getCachedStudents({ includeInactive: false });
              for (const s of allStudents) {
                const sNis = String(s.nis || '').trim();
                const sHp = cleanPhone(s.hpOrtu || '');
                // NIK tidak ikut dicocokkan: datanya tidak lagi dikirim ke perangkat wali.
                if (
                  (sNis && sNis === emailPrefix) ||
                  (cleanPrefix.startsWith('08') && sHp.includes(cleanPrefix))
                ) {
                  autoIds.push(s.id);
                  if (!studentName) studentName = s.nama;
                  if (s.lembaga) institution = s.lembaga;
                }
              }
            } catch (_) {}

            firestoreUser = {
              uid: currentUser.uid,
              email: currentUser.email,
              displayName: studentName ? `Wali Santri ${studentName}` : (currentUser.displayName || 'Wali Santri'),
              nama: studentName || 'Wali Santri',
              role: 'ortu',
              roles: ['ortu'],
              position: 'Wali Santri',
              positions: ['Wali Santri'],
              santriIds: autoIds,
              santriId: autoIds[0] || null,
              institution
            };
            await upsertUserProfile(currentUser.uid, firestoreUser);
          } else {
            setLoading(false);
            setUserData(null);
            setChildrenList([]);
            setSelectedChildId('');
            selectedChildIdRef.current = '';
            return;
          }
        }

        const uData = firestoreUser;
        let ids = resolveSantriIds(uData);

        const parentPhone = cleanPhone(
          uData.phoneNumber || uData.phone || uData.no_hp ||
          (currentUser.email?.endsWith('@ortu.icentre.id') ? currentUser.email.split('@')[0] : '')
        );

        if (parentPhone && parentPhone.startsWith('08') && parentPhone.length >= 10) {
          try {
            const { getStudents: getCachedStudents } = await import('@/services/globalStudentCache');
            const allStudents = await getCachedStudents({ includeInactive: false });
            for (const s of allStudents) {
              if (s.hpOrtu) {
                const sNumbers = String(s.hpOrtu).split(/[\/ ,;]/).map(cleanPhone).filter((n: string) => n.startsWith('08'));
                if (sNumbers.includes(parentPhone) && !ids.includes(s.id)) {
                  ids.push(s.id);
                }
              }
            }
          } catch (errPhone) {
            console.warn("Phone matching in OrtuDashboard skipped:", errPhone);
          }
        }

        // Tautan wali diselesaikan server (profil D1 users.santri_id / santri_ids_json).
        // Pencocokan NIK di browser sengaja tidak ada lagi: Worker menjawab null
        // untuk kolom nik pada bacaan wali, dan NIK tidak boleh turun ke perangkat.

        // Kunci tautan lama bisa berupa NIK/HP/`nis_*`; resolusi ke `students.id`
        // kanonik agar daftar anak tidak kosong. Untuk akun wali, GET /api/students
        // sudah dibatasi Worker ke anak tertaut dan tanpa NIK, jadi daftar itu
        // dipakai saat kunci mentah tidak bisa dicocokkan ke kolom identitas.
        const rtdbIds = resolveSantriIds(uData);
        let tautanTerverifikasi = false;
        if (ids.length > 0) {
          try {
            const { getStudents: getCachedStudents } = await import('@/services/globalStudentCache');
            const allCached = await getCachedStudents({ includeInactive: true });
            let tertaut = siswaTertaut(ids, allCached);
            tautanTerverifikasi = tertaut.length > 0;
            // Kunci warisan (mis. NIK yang diredaksi dari bacaan wali) tidak bisa
            // dicocokkan di klien; pakai daftar dari API yang sudah dibatasi Worker
            // dan cache-nya dikunci per uid oleh globalStudentCache.
            if (tertaut.length === 0 && allCached.length > 0) tertaut = allCached;
            if (tertaut.length > 0) {
              const kanonik = susunKunciTertaut(ids, tertaut);
              ids.splice(0, ids.length, ...kanonik);
            }
          } catch (errLink) {
            console.warn("Resolusi tautan santri di OrtuDashboard dilewati:", errLink);
          }
        }

        if (tautanTerverifikasi
          && (ids.length !== rtdbIds.length || ids.some((id, idx) => id !== rtdbIds[idx]))) {
          try {
            await upsertUserProfile(currentUser.uid, { santriIds: ids, santriId: ids[0] || null });
          } catch (syncErr) {
            console.warn("Sync santriIds in OrtuDashboard skipped:", syncErr);
          }
        }

        if (isMounted) setUserData({ ...uData, santriIds: ids });

        if (ids.length > 0) {
          try {
            // Sumber data santri: Cloudflare D1 (cache global)
            let d1StudentMap: Record<string, any> = {};
            try {
              const { getStudents: getCachedStudents } = await import('@/services/globalStudentCache');
              const allCached = await getCachedStudents({ includeInactive: true });
              allCached.forEach(s => { d1StudentMap[s.id] = s; });
            } catch (err) {
              console.warn('[OrtuDashboard] Gagal memuat data santri dari D1:', err);
            }

            const fetchedChildren = ids.map((id: string) => {
              const d1 = d1StudentMap[id];
              if (d1 && d1.nama) {
                return {
                  id,
                  nama: d1.nama,
                  gender: d1.jenisKelamin || 'L',
                  tingkat: d1.tingkat || '',
                  kelas: d1.kelas || '',
                  dormitory: d1.dormitory || '',
                  points: d1.points || 0,
                  guruHalaqah: d1.guruHalaqah || '',
                  emailOrtu: d1.emailOrtu || '',
                  status: d1.status || 'Aktif'
                };
              }
              return { id, nama: 'Santri', gender: 'L', tingkat: '', kelas: '', dormitory: '', points: 0, guruHalaqah: '', emailOrtu: '', status: 'Aktif' };
            });

            const activeChildren = fetchedChildren.filter(child => {
              if (!child.id || child.nama === 'Santri') return false;
              const s = child.status.toLowerCase();
              return s !== 'lulus' && s !== 'non-aktif' && s !== 'alumni';
            });

            const displayChildren = activeChildren.length > 0
              ? activeChildren
              : fetchedChildren.filter(c => c.id && c.nama !== 'Santri');

            if (isMounted) setChildrenList(displayChildren);

            const validIds = displayChildren.map((child) => child.id);
            if (isMounted) {
              setSelectedChildId((prevId) => {
                if (prevId && validIds.includes(prevId)) {
                  return prevId;
                }
                const preferredId =
                  uData.santriId && validIds.includes(String(uData.santriId).trim())
                    ? String(uData.santriId).trim()
                    : (validIds[0] || '');
                selectedChildIdRef.current = preferredId;
                return preferredId;
              });
            }
          } catch (err) {
            console.warn("Gagal mengambil data nama anak:", err);
          }
        } else if (isMounted) {
          setChildrenList([]);
          setSelectedChildId('');
          selectedChildIdRef.current = '';
        }
      } catch (error) {
        console.error("Parent profile fetch error:", error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadParentProfile();
    return () => {
      isMounted = false;
    };
  }, [currentUser]);

  // 1.3 OPTIMIZED: Attendance settings - one-time fetch (jarang berubah)
  useEffect(() => {
    get(ref(null, 'settings/attendance')).then(snapshot => {
      if (snapshot.exists()) {
        setScannerSettings(snapshot.val());
      }
    });
  }, []);

  // 1.3b Pengaturan rentang tugas liburan - sekali ambil, dipakai kartu ringkas
  useEffect(() => {
    let isMounted = true;
    get(ref(null, 'settings/holiday_tasks'))
      .then(snapshot => {
        if (!isMounted) return;
        setHolidaySettings(snapshot.exists() ? snapshot.val() : null);
      })
      .catch(() => {
        if (isMounted) setHolidaySettings(null);
      })
      .finally(() => {
        if (isMounted) setHolidaySettingsLoaded(true);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const holidayRangeInfo = useMemo(
    () => resolveHolidayRange('ortu', holidaySettings),
    [holidaySettings]
  );
  const todayHolidayState = useMemo(
    () => getHolidayTodayState(holidayRangeInfo, getLocalDateStr()),
    [holidayRangeInfo]
  );
  const inHolidayRange = holidayRangeInfo.mode === 'range' && todayHolidayState.state === 'open';
  const formatHolidayDate = (dateStr: string) => {
    const [year, month, day] = (dateStr || '').split('-').map(Number);
    if (!year || !month || !day) return dateStr;
    return new Date(year, month - 1, day).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // 1.4 & 2. Fetch child data + holiday tasks once per selected child to reduce RTDB listener load
  useEffect(() => {
    if (!currentUser || !selectedChildId) return;

    let isMounted = true;

    const fetchChildDataAndTasks = async () => {
      try {
        let childInfo: any = null;

        // 1. Coba dari Global Cache / D1
        if (!childInfo) {
          try {
            const { getStudents: getCachedStudents } = await import('@/services/globalStudentCache');
            const allCached = await getCachedStudents({ includeInactive: true });
            const found = allCached.find(s => s.id === selectedChildId);
            if (found) {
              childInfo = {
                id: found.id,
                nama: found.nama,
                gender: found.jenisKelamin || 'L',
                tingkat: found.tingkat || found.lembaga || '',
                lembaga: found.lembaga || found.tingkat || '',
                kelas: found.kelas || '',
                dormitory: found.dormitory || '',
                points: found.points || 0,
                totalHafalan: found.totalHafalan || 0,
                guruHalaqah: found.guruHalaqah || '',
                status: found.status || 'Aktif',
                nik: found.nik || '',
                nis: found.nis || '',
                nisn: found.nisn || '',
                id_santri: found.id_santri || '',
                hpOrtu: found.hpOrtu || '',
                emailOrtu: found.emailOrtu || '',
                namaAyah: found.namaAyah || '',
                namaIbu: found.namaIbu || '',
                alamat: found.alamat || '',
                tempatLahir: found.tempatLahir || '',
                tanggalLahir: found.tanggalLahir || ''
              };
            }
          } catch (_) {}
        }

        // 2. Fetch langsung dari Cloudflare D1 API
        if (!childInfo) {
          try {
            const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
            const res = await sessionFetch(`${BASE_URL}/api/students/${encodeURIComponent(selectedChildId)}`);
            if (res.ok) {
              const json: any = await res.json();
              const s = json.ok ? json.data : null;
              if (s && s.nama) {
                childInfo = {
                  id: s.id,
                  nama: s.nama,
                  gender: s.jenisKelamin || 'L',
                  tingkat: s.tingkat || s.lembaga || '',
                  lembaga: s.lembaga || s.tingkat || '',
                  kelas: s.kelas || '',
                  dormitory: s.dormitory || '',
                  points: s.points || 0,
                  totalHafalan: s.totalHafalan || 0,
                  guruHalaqah: s.guruHalaqah || '',
                  status: s.status || 'Aktif',
                  nik: s.nik || '',
                  nis: s.nis || '',
                  nisn: s.nisn || '',
                  id_santri: s.id_santri || '',
                  hpOrtu: s.hpOrtu || '',
                  emailOrtu: s.emailOrtu || '',
                  namaAyah: s.namaAyah || '',
                  namaIbu: s.namaIbu || '',
                  alamat: s.alamat || '',
                  tempatLahir: s.tempatLahir || '',
                  tanggalLahir: s.tanggalLahir || '',
                  angkatan: s.angkatan || '',
                  sekolahAsal: s.sekolahAsal || '',
                  nama_arab: s.nama_arab || '',
                };
                console.log(`[OrtuDashboard] D1 direct fetch OK untuk ${selectedChildId}`);
              }
            }
          } catch (d1Err) {
            console.warn('[OrtuDashboard] D1 direct fetch error:', d1Err);
          }
        }

        // 4. Fallback dari childrenList jika sudah ada
        if (!childInfo) {
          const fromList = childrenList.find(c => c.id === selectedChildId);
          if (fromList && fromList.nama && fromList.nama !== 'Santri') {
            childInfo = { ...fromList };
          }
        }

        if (!isMounted) return;
        setStudentData(childInfo);

        const d = new Date();
        const yearMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const holidayRange = resolveHolidayWinnerRange(holidaySettings, yearMonth);
        const totalDaysPeriode = periodDaysInMonth(holidayRange, yearMonth).length;
        const hariTerhitung = new Set(hariPeriodeTerhitung(holidayRange, yearMonth, tanggalHariIniWib()));
        const holidaySnap = await get(ref(null, `holiday_tasks/${selectedChildId}/${yearMonth}`));

        if (!isMounted) return;

        if (holidaySnap.exists()) {
          const tasks = holidaySnap.val();
          let sholatDone = 0;
          let tilawahDays = 0;
          let murojaahDays = 0;
          let ziyadahDays = 0;
          let dzikirCount = 0;
          let bantuOrtuDays = 0;
          Object.keys(tasks).forEach(day => {
            if (!hariTerhitung.has(Number(day))) return;
            const t = tasks[day];
            if (t.sholat) {
              if (t.sholat.subuh) sholatDone++;
              if (t.sholat.dhuhr) sholatDone++;
              if (t.sholat.asr) sholatDone++;
              if (t.sholat.maghrib) sholatDone++;
              if (t.sholat.isya) sholatDone++;
            }
            const hasTilawahSesi = t.tilawahSesi && (Array.isArray(t.tilawahSesi) ? t.tilawahSesi.length > 0 : Object.keys(t.tilawahSesi).length > 0) && Object.values(t.tilawahSesi).some((s: any) => s.juz || s.surat);
            if (t.tilawah?.juz || t.tilawah?.surat || hasTilawahSesi) tilawahDays++;

            const hasMurojaahSesi = t.murojaahSesi && (Array.isArray(t.murojaahSesi) ? t.murojaahSesi.length > 0 : Object.keys(t.murojaahSesi).length > 0) && Object.values(t.murojaahSesi).some((s: any) => s.juz || s.surat);
            if (t.murojaah?.juz || t.murojaah?.surat || hasMurojaahSesi) murojaahDays++;

            const canAccumulateZiyadah = !!(t.ziyadah?.isMootabaah || t.verifiedByGuru);
            if (canAccumulateZiyadah && (t.ziyadah?.juz || t.ziyadah?.surat)) ziyadahDays++;

            if (t.dzikirPagi) dzikirCount++;
            if (t.dzikirSore) dzikirCount++;

            if (t.membantOrangTua) bantuOrtuDays++;
          });
          setHolidayStats({
            sholatDone,
            tilawahDays,
            murojaahDays,
            ziyadahDays,
            dzikirCount,
            bantuOrtuDays,
            totalDays: totalDaysPeriode
          });

          const taskEntries = Object.entries(tasks).map(([day, data]: [string, any]) => ({ day, ...data }));
          taskEntries.sort((a, b) => Number(b.day) - Number(a.day));
          setRecentTasks(taskEntries);
        } else {
          setHolidayStats({
            sholatDone: 0,
            tilawahDays: 0,
            murojaahDays: 0,
            ziyadahDays: 0,
            dzikirCount: 0,
            bantuOrtuDays: 0,
            totalDays: totalDaysPeriode
          });
          setRecentTasks([]);
        }
      } catch (error) {
        console.error('Child data fetch error:', error);
        if (isMounted) {
          setStudentData(null);
          setHolidayStats({
            sholatDone: 0,
            tilawahDays: 0,
            murojaahDays: 0,
            ziyadahDays: 0,
            dzikirCount: 0,
            bantuOrtuDays: 0,
            totalDays: 0
          });
          setRecentTasks([]);
        }
      }
    };

    fetchChildDataAndTasks();
    return () => {
      isMounted = false;
    };
  }, [currentUser, selectedChildId, holidaySettings]);

  // 3. OPTIMIZED: Riwayat Poin (pelanggaran) - fetch dari Cloudflare API
  useEffect(() => {
    if (!selectedChildId || !studentData?.nama) return;
    const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
    const qs = new URLSearchParams({ student_id: selectedChildId, limit: '30' });
    fetch(`${BASE_URL}/api/pelanggaran?${qs}`)
      .then(r => r.json())
      .then((res: any) => {
        if (res.ok && Array.isArray(res.data)) {
          setViolationHistory(res.data);
        } else {
          setViolationHistory([]);
        }
      })
      .catch(err => {
        console.error('Error fetching violation history:', err);
        setViolationHistory([]);
      });
  }, [selectedChildId, studentData?.nama]);

  // 4. OPTIMIZED: Riwayat Ujian Tahfizh - fetch dari Cloudflare Worker (D1) per santri
  useEffect(() => {
    if (!selectedChildId) return;
    let isMounted = true;
    sesiUjianApi.list({ santri_id: selectedChildId, status: 'selesai', limit: 100 })
      .then(rows => {
        if (!isMounted) return;
        const filtered = (rows || [])
          .map((val: any) => ({ ...val }))
          .filter((v: any) => v.status === 'selesai' && !v.deleted && v.santri_id === selectedChildId)
          .sort((a: any, b: any) => new Date(b.locked_at || b.generated_at).getTime() - new Date(a.locked_at || a.generated_at).getTime())
          .slice(0, 20);
        setUjianHistory(filtered);
      })
      .catch(err => {
        console.error('Error fetching ujian history:', err);
        if (isMounted) setUjianHistory([]);
      });
    return () => { isMounted = false; };
  }, [selectedChildId]);

  // 5. Riwayat Setoran Hafalan untuk anak aktif (one-time fetch, bukan live listener)
  useEffect(() => {
    if (!selectedChildId) return;

    let isMounted = true;

    const loadSetoranHistory = async () => {
      try {
        const setoranSnap = await get(ref(null, `students/${selectedChildId}/tahfidz/riwayat`));
        if (!isMounted) return;

        if (setoranSnap.exists()) {
          const data = setoranSnap.val();
          const list = Array.isArray(data)
            ? data
            : Object.entries(data).map(([id, v]: [string, any]) => ({ id, ...v }));

          if (list.length > 0) {
            const sorted = [...list]
              .sort((a: any, b: any) => {
                const dateA = a.tanggal || a.date || a.createdAt || '';
                const dateB = b.tanggal || b.date || b.createdAt || '';
                return dateB.localeCompare(dateA);
              })
              .slice(0, 30);
            setSetoranHistory(sorted);
            return;
          }
        }

        if (studentData?.nama) {
          try {
            const liveHistory = await mootabaahService.fetchSetoranHistoryFromMootabaah(
              studentData.institution || studentData.lembaga || studentData.tingkat || '',
              studentData.guruHalaqah || '',
              studentData.nama,
              studentData.nik || '',
              studentData.nisn || ''
            );

            if (isMounted) {
              if (liveHistory && liveHistory.length > 0) {
                setSetoranHistory(liveHistory);
                const updates: any = {};
                updates[`students/${selectedChildId}/tahfidz/riwayat`] = liveHistory;
                await update(ref(null), updates);
              } else {
                setSetoranHistory([]);
              }
            }
          } catch (err) {
            console.error('Gagal mengambil setoran Mootabaah live:', err);
            if (isMounted) setSetoranHistory([]);
          }
        } else if (isMounted) {
          setSetoranHistory([]);
        }
      } catch (error) {
        console.error('Gagal mengambil riwayat setoran:', error);
        if (isMounted) setSetoranHistory([]);
      }
    };

    loadSetoranHistory();
    return () => {
      isMounted = false;
    };
  }, [selectedChildId, studentData]);

  // 6. OPTIMIZED: Target Kurikulum - one-time fetch, cached (jarang berubah)
  useEffect(() => {
    const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
    fetch(`${API_BASE}/api/raport/kurikulum`)
      .then(r => r.json())
      .then((res: any) => {
        if (res?.ok && Array.isArray(res.data)) {
          setCurriculumRecords(res.data.map((row: any) => ({ id: row.id, ...row })));
        } else {
          setCurriculumRecords([]);
        }
      })
      .catch(() => setCurriculumRecords([]));
  }, []);

  // 7. OPTIMIZED: Riwayat Absensi - fetch dari Cloudflare API
  useEffect(() => {
    if (!selectedChildId || !studentData?.nama) return;
    setLoadingAttendance(true);
    const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
    const qs = new URLSearchParams({ student_id: selectedChildId, limit: '30' });
    fetch(`${BASE_URL}/api/attendance/santri?${qs}`)
      .then(r => r.json())
      .then((res: any) => {
        if (res.ok && Array.isArray(res.data)) {
          const mapped = res.data.map((v: any) => ({ ...v, tanggal: new Date(v.tanggal) }));
          setAttendanceHistory(mapped);
        } else {
          setAttendanceHistory([]);
        }
        setLoadingAttendance(false);
      })
      .catch(err => {
        console.error('Error fetching attendance history:', err);
        setAttendanceHistory([]);
        setLoadingAttendance(false);
      });
  }, [selectedChildId, studentData?.nama]);

  // 8. OPTIMIZED: Riwayat Ijazah - one-time fetch per child
  useEffect(() => {
    if (!selectedChildId) return;
    setLoadingIjazah(true);
    get(ref(null, `ijazah_records/${selectedChildId}`)).then(snap => {
      setIjazahRecord(snap.exists() ? snap.val() : null);
      setLoadingIjazah(false);
    });
  }, [selectedChildId]);

  // 8b. OPTIMIZED: Wallet & transactions - one-time fetch per child
  useEffect(() => {
    if (!selectedChildId) {
      setChildWallet(null);
      setChildTransactions([]);
      return;
    }
    setLoadingWallet(true);
    // Fetch wallet and transactions in parallel
    Promise.all([
      get(ref(null, `kas_santri/${selectedChildId}`)),
      get(ref(null, 'kas_transactions'))
    ]).then(([walletSnap, txSnap]) => {
      setChildWallet(walletSnap.exists() ? walletSnap.val() : null);
      if (txSnap.exists()) {
        const allTx = Object.values(txSnap.val()) as any[];
        const childTx = allTx
          .filter((t: any) => t.studentId === selectedChildId)
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setChildTransactions(childTx);
      } else {
        setChildTransactions([]);
      }
      setLoadingWallet(false);
    }).catch(err => {
      console.error("Error fetching wallet/transactions:", err);
      setChildWallet(null);
      setChildTransactions([]);
      setLoadingWallet(false);
    });
  }, [selectedChildId]);

  // 9. Laporan target hafalan: Target Sekolah (kumulatif) & Target Kelas (per periode)
  const targetReport = useMemo(() => {
    if (!studentData) return null;
    const lembaga = String(studentData.tingkat || studentData.lembaga || '').trim().toUpperCase();
    const { kelasEfektif } = resolveEffectiveCurriculumClass(
      {
        kelas: studentData.kelas || '',
        lembaga,
        tingkat: lembaga,
        angkatan: studentData.angkatan || null,
        tahun_masuk: studentData.tahun_masuk || null,
      },
      undefined,
      lembaga,
    );
    const kelasLabel = String(kelasEfektif || studentData.kelas || '').trim().toUpperCase();
    const classMatch = kelasLabel.match(/(\d+)/);
    const classNum = classMatch ? parseInt(classMatch[1]) : 0;
    const hafalan = Number(studentData.totalHafalan ?? studentData.tahfidz?.totalHafalan ?? 0);
    const currentHafalan = Number.isFinite(hafalan) ? hafalan : 0;

    if (!lembaga || classNum === 0) {
      return {
        ready: false as const,
        note: 'Target kurikulum belum bisa dihitung karena data kelas/lembaga santri belum lengkap.',
      };
    }

    const sekolahDb = findKurikulumTarget(curriculumRecords, lembaga, classNum, selectedPeriod, 'Sekolah');
    const sekolah = sekolahDb ?? findDefaultKurikulumTarget(lembaga, classNum, selectedPeriod, 'Sekolah');
    if (!sekolah) {
      return {
        ready: false as const,
        note: `Target kurikulum ${lembaga} kelas ${classNum} untuk ${selectedPeriod} belum tersedia.`,
      };
    }

    const prevCumulative = getPreviousCumulativeTarget(curriculumRecords, lembaga, classNum, selectedPeriod);
    const kelasDb = findKurikulumTarget(curriculumRecords, lembaga, classNum, selectedPeriod, 'Kelas');
    const kelas = kelasDb ?? findDefaultKurikulumTarget(lembaga, classNum, selectedPeriod, 'Kelas');

    return {
      ready: true as const,
      currentHafalan,
      sekolah: {
        target: sekolah.target,
        achieved: currentHafalan,
        pct: sekolah.target > 0 ? Math.round((currentHafalan / sekolah.target) * 100) : 0,
        range: sekolah.range,
        isDefault: !sekolahDb,
      },
      kelas: kelas
        ? {
            target: kelas.target,
            achieved: Math.max(0, currentHafalan - prevCumulative),
            pct: kelas.target > 0
              ? Math.round((Math.max(0, currentHafalan - prevCumulative) / kelas.target) * 100)
              : 0,
            range: kelas.range,
            hasBaseline: prevCumulative > 0,
          }
        : null,
    };
  }, [studentData, curriculumRecords, selectedPeriod]);

  // Combined list of registered users and authorized staff to get penugasan info
  const combinedStaffList = useMemo(() => {
    const getRoleFromPos = (pos?: string): string => {
      if (!pos) return 'viewer';
      const p = pos.toLowerCase();
      if (p.includes('wali kelas')) return 'wali_kelas';
      if (p.includes('tahfizh') || p.includes('tahfiz')) return 'guru_tahfidz';
      if (p.includes('musyrif')) return 'musyrif';
      if (p.includes('tu') || p.includes('tata usaha')) return 'tu';
      if (p.includes('kepala sekolah') || p.includes('kepsek')) return 'kepala_sekolah';
      if (p.includes('kesiswaan')) return 'kesiswaan';
      if (p.includes('guru')) return 'guru';
      return 'viewer';
    };

    const registeredEmails = new Set(
      rtdbUsersList.map(u => (u.email || '').toLowerCase().trim()).filter(Boolean)
    );
    const combined = [...rtdbUsersList];

    (authorizedStaffList || []).forEach(staff => {
      const email = (staff.email || '').toLowerCase().trim();
      if (email && !registeredEmails.has(email)) {
        combined.push({
          uid: staff.id,
          email: staff.email,
          displayName: staff.name,
          nama: staff.name,
          role: getRoleFromPos(staff.position),
          position: staff.position,
          assignedClass: staff.assignedClass || null,
          assignedLembaga: staff.assignedLembaga || null,
          assignedHalaqahId: staff.assignedHalaqahId || null,
          assignedHalaqahName: staff.assignedHalaqahName || null,
          assignedDormitory: staff.assignedDormitory || null,
          phoneNumber: staff.phoneNumber || null,
        });
      }
    });

    return combined;
  }, [rtdbUsersList, authorizedStaffList]);

  // Helper to get staff phone number by name
  const getStaffPhoneByName = useCallback((name: any) => {
    if (!name || typeof name !== 'string' || name === '-') return null;
    const cleanName = name.toLowerCase().trim();
    // Use isSameTeacher from services/mootabaahService for robust matching
    const staff = combinedStaffList.find(s => {
      const sName = (s.nama || s.displayName || '').toLowerCase().trim();
      return sName && (sName === cleanName || isSameTeacher(sName, cleanName));
    });
    
    if (staff && staff.phoneNumber) {
      let phone = String(staff.phoneNumber).replace(/\D/g, '');
      if (phone.startsWith('0')) phone = '62' + phone.substring(1);
      return phone;
    }
    return null;
  }, [combinedStaffList]);

  // Cari Wali Kelas dari penugasan staff (users/authorizedStaff) atau classroom database
  const waliKelasName = useMemo(() => {
    if (!studentData?.kelas) return '-';
    // Clean student class (e.g. " Kelas 7A" -> "7A", "7 A" -> "7a")
    const cleanStdClass = studentData.kelas.replace(/^(kelas\s*)+/i, '').replace(/\s+/g, '').toLowerCase().trim();
    
    const found = combinedStaffList.find(staff => {
      if (!staff.assignedClass) return false;
      const cleanStaffClass = staff.assignedClass.replace(/^(kelas\s*)+/i, '').replace(/\s+/g, '').toLowerCase().trim();
      if (cleanStdClass !== cleanStaffClass) return false;
      
      const roleStr = (staff.role || '').toLowerCase();
      const posStr = (staff.position || '').toLowerCase();
      return roleStr === 'wali_kelas' || posStr.includes('wali kelas') || roleStr === 'guru' || posStr.includes('guru');
    });
    
    if (found) {
      const name = found.nama || found.displayName || '';
      return formatTeacherNameForParent(name, found.gender);
    }
    
    // Fallback: Check classroomList (if classrooms node has teacherName)
    const classroom = classroomList.find(c => {
      const cleanClassName = c.name.replace(/^(kelas\s*)+/i, '').replace(/\s+/g, '').toLowerCase().trim();
      return cleanStdClass === cleanClassName;
    });
    if (classroom && classroom.teacherName && classroom.teacherName !== '-') {
      const staff = (authorizedStaffList || []).find(s => s.name && isSameTeacher(s.name, classroom.teacherName));
      // Pakai nama resmi dari Data Kepegawaian bila ketemu, supaya gelar di
      // dashboard wali sama persis dengan yang tampil di staff-management.
      return formatTeacherNameForParent(staff?.name || classroom.teacherName, staff?.gender);
    }

    return '-';
  }, [studentData?.kelas, combinedStaffList, classroomList, authorizedStaffList]);

  // Cari Musyrif dari penugasan staff atau database asrama
  const musyrifName = useMemo(() => {
    if (!studentData?.dormitory) return null;
    // Khusus Kelas 7B yang sedang diuji coba sebagai Non-Asrama
    if (studentData.kelas === '7B' || studentData.kelas === '7b') return null;
    const cleanStdDorm = studentData.dormitory.trim().toLowerCase();
    if (cleanStdDorm === 'non asrama' || cleanStdDorm === 'non-asrama' || cleanStdDorm === '-' || cleanStdDorm === '') return null;
    
    // 1. Cari dari penugasan staff
    const found = combinedStaffList.find(staff => {
      if (!staff.assignedDormitory) return false;
      const cleanStaffDorm = staff.assignedDormitory.trim().toLowerCase();
      return cleanStdDorm === cleanStaffDorm;
    });
    
    if (found) {
      const name = found.nama || found.displayName || '';
      return formatTeacherNameForParent(name, found.gender);
    }
    
    // 2. Fallback: Cari dari database asrama (asramaList)
    const asrama = asramaList.find(a => a.name && a.name.trim().toLowerCase() === cleanStdDorm);
    if (asrama && asrama.musyrif && asrama.musyrif !== 'Belum diatur') {
      const staff = (authorizedStaffList || []).find(s => s.name && isSameTeacher(s.name, asrama.musyrif));
      return formatTeacherNameForParent(staff?.name || asrama.musyrif, staff?.gender);
    }
    
    return '-';
  }, [studentData?.dormitory, combinedStaffList, asramaList, authorizedStaffList]);


  const handleSwitchChild = async (childId: string) => {
    // Update ref langsung agar listener onValue tahu ID ini sudah dipilih user
    selectedChildIdRef.current = childId;
    // Update state untuk re-render
    setSelectedChildId(childId);
    
    // Tulis ke database agar sinkron lintas halaman & perangkat
    if (currentUser) {
      try {
        await upsertUserProfile(currentUser.uid, {
          santriId: childId
        });
      } catch (err) {
        console.warn("Gagal menyimpan santriId aktif ke database:", err);
      }
    }
  };

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setAddingChildLoading(true);
    setAddChildError('');

    try {
      const result = await GoogleAuthService.verifyAndLinkStudent(currentUser, {
        lembaga: addLembaga,
        nis: addNis,
        tanggalLahir: addDob,
      });

      if (result.success) {
        toast({
          title: "Berhasil Menautkan Santri!",
          description: result.message,
          variant: "success",
        });
        setShowAddChildModal(false);
        setAddNis('');
        setAddDob('');
        // Beralih langsung ke profil anak yang baru saja ditautkan
        if (result.student?.id) {
          handleSwitchChild(result.student.id);
        }
      } else {
        setAddChildError(result.message);
      }
    } catch (err: any) {
      setAddChildError(err.message || 'Gagal menautkan data santri.');
    } finally {
      setAddingChildLoading(false);
    }
  };

  const handleDownloadIdCard = async (data: any) => {
    if (!data) return;
    try {
      toast({
        title: "Memproses Kartu...",
        description: "Kartu santri sedang dibuat, mohon tunggu sebentar.",
      });

      const uniqueKey = `${data.nama}|${data.id}`;
      const studentsWithCode = [uniqueKey];
      const detailsMap = new Map();
      detailsMap.set(uniqueKey, {
        id: data.id,
        kelas: data.kelas || '',
        tingkat: data.tingkat || '',
        dormitory: data.dormitory || '',
        originalNisn: data.nisn || '',
        originalNis: data.nis || '',
        nis: data.nis || data.nisn || data.id
      });

      const dataUrl = await printIdCardsHtml(studentsWithCode, detailsMap, true, 'merged-jpg');

      if (dataUrl) {
         const isMobileDevice = window.innerWidth < 768 || ('ontouchstart' in window);
         
         if (isMobileDevice) {
           // Mobile: tampilkan modal agar user bisa tekan-tahan untuk simpan ke galeri
           setGeneratedCardUrl(dataUrl);
           toast({
             title: "Kartu Siap!",
             description: "Tekan & tahan gambar untuk simpan ke Galeri.",
           });
         } else {
           // Desktop/Laptop: langsung download file ke folder Downloads
           const studentName = data.nama?.replace(/\s+/g, '_') || 'Santri';
           const link = document.createElement('a');
           link.href = dataUrl;
           link.download = `Kartu_${studentName}_${new Date().getTime()}.jpg`;
           document.body.appendChild(link);
           link.click();
           document.body.removeChild(link);
           toast({
             title: "Berhasil!",
             description: `Kartu ${data.nama} sedang diunduh ke komputer Anda.`,
           });
         }
      } else {
         toast({
           title: "Gagal Memuat",
           description: "Sistem tidak dapat menghasilkan gambar kartu.",
           variant: "destructive"
         });
      }
    } catch (error: any) {
      console.error(error);
      toast({
        title: "Gagal",
        description: `Error: ${error?.message || "Terjadi kesalahan saat membuat kartu."}`,
        variant: "destructive"
      });
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    toast({
      title: "Memperbarui data...",
      description: "Mengambil versi terbaru aplikasi dan membersihkan cache.",
      duration: 3000,
    });
    setTimeout(async () => {
      await hardRefresh();
    }, 800);
  };

  const emailTampilan = emailAkunUntukWali({
    emailAkun: currentUser?.email || '',
    emailOrtu: [...childrenList.map(c => c.emailOrtu), studentData?.emailOrtu],
  });
  const kontakTampil = emailTampilan || userData?.noHp || userData?.telepon || '';

  return (
    <div className={`${styles.screen} ${styles.ortuEmbedded}`}>
      <div className={styles.body}>
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent"></div>
            <p className="text-xs font-medium">Memuat data santri...</p>
          </div>
        ) : (
          <>
            {/* Page Heading */}
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => window.history.back()}
                  aria-label="Kembali"
                  className="mt-0.5 w-9 h-9 rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground leading-tight">
                    Pantau Giat Santri
                  </h1>
                  <p className="text-[13px] text-muted-foreground mt-1">
                    Ringkasan perkembangan ibadah, hafalan, dan kehadiran ananda
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                title="Segarkan data"
                aria-label="Segarkan data"
                className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-border bg-card text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-60 shrink-0"
              >
                <RefreshCw className={cn("w-3.5 h-3.5 text-muted-foreground", isRefreshing && "animate-spin")} />
                <span className="hidden sm:inline">Segarkan</span>
              </button>
            </div>

            {/* Greeting */}
            <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-sm mb-5">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">Assalamu'alaikum,</p>
                  <h2 className="text-base sm:text-lg font-semibold text-foreground tracking-tight truncate mt-0.5">
                    {userData?.nama || userData?.displayName || currentUser?.displayName || 'Ayah / Bunda'}
                  </h2>
                  {kontakTampil && (
                    <p className="text-xs text-muted-foreground font-mono truncate mt-0.5">
                      {kontakTampil}
                    </p>
                  )}
                </div>
                <span className="hidden sm:inline-flex items-center text-[11px] font-medium text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-full shrink-0">
                  Portal Wali Santri
                </span>
              </div>
            </div>

            {/* ─── TUGAS LIBURAN SUMMARY CARD (KEAKTIFAN QURAN) ─── */}
            {studentData && (
              <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden mb-5">
                <div className="p-5 border-b border-border flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                      <Sunrise className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-sm text-foreground">{inHolidayRange ? 'Tugas Liburan' : 'Pagi Santri'}</h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {studentData.nama ? `${studentData.nama} · ` : ''}
                        {inHolidayRange ? 'Keaktifan ibadah dan tilawah mandiri' : 'Keaktifan ibadah harian'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {!holidaySettingsLoaded ? (
                    <div className="w-full h-10 rounded-xl bg-muted animate-pulse" />
                  ) : todayHolidayState.state === 'open' ? (
                    <button
                      onClick={() => navigate(`/tugas-liburan?isi=${getLocalDateStr()}`)}
                      className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs shadow-sm flex items-center justify-center gap-1.5 transition-colors active:scale-[0.99]"
                    >
                      Isi Tugas Liburan Hari Ini
                      <ChevronRight size={14} />
                    </button>
                  ) : (
                    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                      <Clock size={14} className="text-primary shrink-0" />
                      <span>
                        {todayHolidayState.state === 'before-start'
                          ? `Pengisian liburan dibuka ${formatHolidayDate(todayHolidayState.startDate)}`
                          : `Pengisian liburan telah ditutup ${formatHolidayDate(todayHolidayState.endDate)}`}
                      </span>
                    </div>
                  )}

                  {holidayStats ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {/* Ziyadah Card */}
                        <div className="bg-muted/30 p-4 rounded-xl border border-border">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                            <BookOpen className="w-3.5 h-3.5 text-primary" /> Hafalan (Ziyadah)
                          </span>
                          <p className="text-2xl font-semibold text-foreground leading-none mt-2 tabular-nums">
                            {holidayStats.ziyadahDays} <span className="text-[11px] font-medium text-muted-foreground">hari</span>
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-1">Hafalan baru terisi aktif</p>
                          <div className="mt-3">
                            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-primary h-1.5 rounded-full transition-all duration-500"
                                style={{ width: `${Math.min(100, Math.round((holidayStats.ziyadahDays / (holidayStats.totalDays || 30)) * 100))}%` }}
                              />
                            </div>
                            <div className="flex justify-between items-center mt-1.5 text-[11px] text-muted-foreground font-medium">
                              <span>Kemajuan</span>
                              <span className="tabular-nums">{Math.round((holidayStats.ziyadahDays / (holidayStats.totalDays || 30)) * 100)}%</span>
                            </div>
                          </div>
                        </div>

                        {/* Muroja'ah Card */}
                        <div className="bg-muted/30 p-4 rounded-xl border border-border">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                            <Repeat className="w-3.5 h-3.5 text-info" /> Muroja'ah (Ulang)
                          </span>
                          <p className="text-2xl font-semibold text-foreground leading-none mt-2 tabular-nums">
                            {holidayStats.murojaahDays || 0} <span className="text-[11px] font-medium text-muted-foreground">hari</span>
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-1">Pengulangan hafalan aktif</p>
                          <div className="mt-3">
                            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-info h-1.5 rounded-full transition-all duration-500"
                                style={{ width: `${Math.min(100, Math.round(((holidayStats.murojaahDays || 0) / (holidayStats.totalDays || 30)) * 100))}%` }}
                              />
                            </div>
                            <div className="flex justify-between items-center mt-1.5 text-[11px] text-muted-foreground font-medium">
                              <span>Kemajuan</span>
                              <span className="tabular-nums">{Math.round(((holidayStats.murojaahDays || 0) / (holidayStats.totalDays || 30)) * 100)}%</span>
                            </div>
                          </div>
                        </div>

                        {/* Tilawah Card */}
                        <div className="bg-muted/30 p-4 rounded-xl border border-border">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                            <BookMarked className="w-3.5 h-3.5 text-info" /> Tilawah (Bacaan)
                          </span>
                          <p className="text-2xl font-semibold text-foreground leading-none mt-2 tabular-nums">
                            {holidayStats.tilawahDays} <span className="text-[11px] font-medium text-muted-foreground">hari</span>
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-1">Membaca Al-Qur'an aktif</p>
                          <div className="mt-3">
                            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-info h-1.5 rounded-full transition-all duration-500"
                                style={{ width: `${Math.min(100, Math.round((holidayStats.tilawahDays / (holidayStats.totalDays || 30)) * 100))}%` }}
                              />
                            </div>
                            <div className="flex justify-between items-center mt-1.5 text-[11px] text-muted-foreground font-medium">
                              <span>Kemajuan</span>
                              <span className="tabular-nums">{Math.round((holidayStats.tilawahDays / (holidayStats.totalDays || 30)) * 100)}%</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Secondary Metrics (Sholat, Dzikir, Bantu Ortu) */}
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="bg-muted/30 p-3 rounded-xl border border-border text-center">
                          <Sparkles className="w-4 h-4 mx-auto text-primary" />
                          <p className="text-[13px] font-semibold text-foreground mt-1 tabular-nums">{holidayStats.sholatDone}x</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                            {studentData?.gender === 'P' ? 'Sholat Fardhu' : 'Sholat Masjid'}
                          </p>
                        </div>
                        <div className="bg-muted/30 p-3 rounded-xl border border-border text-center">
                          <Star className="w-4 h-4 mx-auto text-amber-800 dark:text-warning" />
                          <p className="text-[13px] font-semibold text-foreground mt-1 tabular-nums">{holidayStats.dzikirCount || 0}x</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">Dzikir P/S</p>
                        </div>
                        <div className="bg-muted/30 p-3 rounded-xl border border-border text-center">
                          <Heart className="w-4 h-4 mx-auto text-primary" />
                          <p className="text-[13px] font-semibold text-foreground mt-1 tabular-nums">{holidayStats.bantuOrtuDays} hari</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">Bantu Ortu</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground text-center py-2">Menghubungkan data kalender...</div>
                  )}
                </div>
              </div>
            )}

            {/* Papan Informasi Dinamis (Dual-Mode: Countdown & Announcement) */}
            {countdownConfig && countdownConfig.active && (() => {
              const boardTone = (() => {
                switch (countdownConfig.theme) {
                  case 'emerald':
                    return 'bg-primary/10 text-primary border-primary/20';
                  case 'sunset':
                    return 'bg-warning/10 text-amber-800 dark:text-warning border-warning/25';
                  case 'crimson':
                    return 'bg-destructive/10 text-destructive dark:text-red-300 border-destructive/20';
                  case 'ocean':
                  case 'indigo':
                  default:
                    return 'bg-info/10 text-info border-info/20';
                }
              })();

              return (
                <div className="bg-card border border-border rounded-2xl shadow-sm mb-5 overflow-hidden">
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${boardTone}`}>
                        {countdownConfig.mode === 'countdown' && timeLeft && !timeLeft.isOver ? (
                          <>
                            <Clock className="w-3.5 h-3.5" /> Hitung Mundur
                          </>
                        ) : (
                          <>
                            {renderIcon(countdownConfig.iconType)}
                            <span>{countdownConfig.announcementTitle || 'Hadits Hari Ini'}</span>
                          </>
                        )}
                      </span>
                    </div>

                    {countdownConfig.mode === 'countdown' && timeLeft && !timeLeft.isOver ? (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="text-center sm:text-left flex-1">
                          <h3 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">{countdownConfig.label}</h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            Target kembali: {new Date(countdownConfig.targetDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB
                          </p>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-center select-none shrink-0 w-full sm:w-auto">
                          {[
                            { val: timeLeft.days, label: 'Hari' },
                            { val: timeLeft.hours, label: 'Jam' },
                            { val: timeLeft.minutes, label: 'Menit' },
                            { val: timeLeft.seconds, label: 'Detik' },
                          ].map((unit, idx) => (
                            <div key={idx} className="bg-muted/50 border border-border rounded-xl py-2 px-1 min-w-[54px] flex flex-col justify-center">
                              <span className="text-base sm:text-lg font-semibold tracking-tight leading-none tabular-nums text-foreground">
                                {String(unit.val).padStart(2, '0')}
                              </span>
                              <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground mt-1">
                                {unit.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <Quote className="w-5 h-5 text-muted-foreground/40 mb-2" aria-hidden="true" />
                        <div
                          className={`leading-relaxed tracking-wide space-y-1.5 ${
                            (() => {
                              switch (countdownConfig.textAlign) {
                                case 'left': return 'text-left';
                                case 'right': return 'text-right';
                                case 'justify': return 'text-justify';
                                case 'center':
                                default: return 'text-center';
                              }
                            })()
                          } ${
                            (() => {
                              switch (countdownConfig.fontSize) {
                                case 'sm': return 'text-xs sm:text-[13px]';
                                case 'lg': return 'text-sm sm:text-base';
                                case 'md':
                                default: return 'text-sm';
                              }
                            })()
                          } ${
                            (() => {
                              switch (countdownConfig.fontStyle) {
                                case 'sans': return 'font-sans font-medium text-foreground';
                                case 'mono': return 'font-mono text-foreground';
                                case 'serif':
                                default: return 'font-serif font-semibold text-foreground';
                              }
                            })()
                          }`}
                          style={{
                            fontFamily: countdownConfig.fontStyle === 'sans' ? 'inherit' : countdownConfig.fontStyle === 'mono' ? 'Courier New, Courier, monospace' : 'Georgia, serif'
                          }}
                        >
                          {parseAnnouncementText(countdownConfig.announcementText || '')}
                        </div>

                        {countdownConfig.btnActive && countdownConfig.btnLabel && (
                          <div className={`mt-4 flex ${
                            countdownConfig.textAlign === 'left' ? 'justify-start' :
                            countdownConfig.textAlign === 'right' ? 'justify-end' : 'justify-center'
                          }`}>
                            <button
                              onClick={() => {
                                const link = countdownConfig.btnLink;
                                if (link) {
                                  if (link.startsWith('http://') || link.startsWith('https://')) {
                                    window.open(link, '_blank');
                                  } else {
                                    navigate(link);
                                  }
                                }
                              }}
                              className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-medium transition-colors active:scale-[0.98] cursor-pointer ${
                                countdownConfig.btnTheme === 'white-outline'
                                  ? 'border border-border bg-card text-foreground hover:bg-muted'
                                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
                              }`}
                            >
                              {countdownConfig.btnLabel}
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {countdownConfig.runningTextActive && countdownConfig.runningText && (
                      <div className="w-full overflow-hidden bg-muted/50 py-2 px-3 rounded-xl mt-4 flex items-center border border-border">
                        <span className="bg-primary/10 text-primary border border-primary/20 text-[10px] font-medium px-2 py-0.5 rounded-md uppercase tracking-wide shrink-0 mr-3 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 bg-primary rounded-full" /> Info
                        </span>
                        <div className="overflow-hidden w-full relative flex items-center">
                          <div className="animate-marquee-scroll text-xs font-medium text-foreground">
                            <span className="pr-12">{countdownConfig.runningText}</span>
                            <span className="pr-12">{countdownConfig.runningText}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Dynamic Banner Slider */}
            {slides.length > 0 && (
              <div className="relative h-44 sm:h-60 w-full rounded-2xl overflow-hidden shadow-sm border border-border mb-5">
                {slides.map((slide, idx) => (
                  <div
                    key={idx}
                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${idx === currentSlide ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                  >
                    <img src={slide.image} alt={slide.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5">
                      <span className="inline-flex items-center bg-white/15 text-white border border-white/20 backdrop-blur-sm text-[10px] font-medium px-2 py-0.5 rounded-full mb-1.5 tracking-wide">Info Terbaru</span>
                      <h3 className="text-white text-sm sm:text-base font-semibold mb-0.5 leading-snug">{slide.title}</h3>
                      <p className="text-white/90 text-xs line-clamp-1 leading-tight">{slide.desc}</p>
                    </div>
                  </div>
                ))}
                {slides.length > 1 && (
                  <div className="absolute bottom-3 right-4 flex gap-1.5 z-30">
                    {slides.map((_, i) => (
                      <span
                        key={i}
                        className={`h-1 rounded-full transition-all duration-300 ${i === currentSlide ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quick Links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              <button
                type="button"
                onClick={() => navigate('/pedoman-ortu')}
                className="group text-left w-full bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-primary/40 transition-all flex items-center gap-4"
              >
                <span className="w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground">Buku Pedoman Wali Santri</span>
                  <span className="block text-xs text-muted-foreground mt-0.5 leading-snug">Tata tertib, SOP halaqah, dan informasi penting.</span>
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/live-stream')}
                className="group text-left w-full bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-destructive/40 transition-all flex items-center gap-4"
              >
                <span className="w-11 h-11 rounded-xl bg-destructive/10 text-destructive dark:text-red-300 border border-destructive/15 flex items-center justify-center shrink-0">
                  <Tv className="w-5 h-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    Live Pondok
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-destructive dark:text-red-300 bg-destructive/10 px-1.5 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-destructive" /> Live
                    </span>
                  </span>
                  <span className="block text-xs text-muted-foreground mt-0.5 leading-snug">Siaran langsung kajian dan kegiatan santri.</span>
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
              </button>
            </div>

            {/* Jadwal Kembali ke Pondok */}
            {activeSchedule && boardingChildren.length > 0 && (
              <div className="bg-card text-foreground rounded-2xl p-5 sm:p-6 shadow-sm mb-5 border border-border">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  <div className="space-y-4 flex-1 min-w-0">
                    <div className="flex items-start gap-3">
                      <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                        <Clock size={18} />
                      </span>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-base tracking-tight text-foreground">
                          Jadwal Kembali ke Pondok
                        </h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {activeStudentForSchedule?.nama || 'Santri'}
                          {activeStudentForSchedule?.kelas ? ` · ${cleanKelas(activeStudentForSchedule.kelas)}` : ''}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Jadwal kedatangan khusus santri asrama (SMPITA, SMAITA, MTA) kembali ke pondok:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="bg-muted/40 border border-border rounded-xl p-3">
                        <p className="text-[11px] font-medium text-muted-foreground">Mulai Absen</p>
                        <p className="text-[13px] font-semibold text-foreground mt-0.5">{formattedStartDate || '-'}</p>
                      </div>
                      <div className="bg-muted/40 border border-border rounded-xl p-3">
                        <p className="text-[11px] font-medium text-muted-foreground">Batas Absen</p>
                        <p className="text-[13px] font-semibold text-foreground mt-0.5">{formattedDeadlineDate || '-'}</p>
                      </div>
                    </div>

                    {((activeSchedule?.points !== undefined && activeSchedule.points > 0) || activeSchedule?.sanction) && (
                      <div className="space-y-2">
                        {activeSchedule?.points !== undefined && activeSchedule.points > 0 && (
                          <div className="flex items-start gap-2.5 bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-xs">
                            <AlertCircle className="w-4 h-4 text-amber-800 dark:text-warning shrink-0 mt-0.5" />
                            <p className="text-muted-foreground leading-snug">
                              Poin keterlambatan <strong className="font-semibold text-foreground">{activeSchedule.points} Poin</strong>
                              <span className="text-[11px]"> · sesuai Buku Pedoman</span>
                            </p>
                          </div>
                        )}
                        {activeSchedule?.sanction && (
                          <div className="flex items-start gap-2.5 bg-destructive/5 border border-destructive/20 rounded-xl px-3 py-2.5 text-xs">
                            <AlertCircle className="w-4 h-4 text-destructive dark:text-red-300 shrink-0 mt-0.5" />
                            <p className="text-destructive dark:text-red-300 leading-snug">
                              Sanksi keterlambatan: <strong className="font-semibold">{activeSchedule.sanction}</strong>
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-muted-foreground">Status kehadiran santri</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {boardingChildren.map(c => {
                          const status = checkInStatusMap[c.id];
                          const checkedIn = status?.checkedIn;
                          const jamMasuk = status?.jamMasuk;

                          return (
                            <div key={c.id} className="flex items-center justify-between gap-2 bg-muted/40 border border-border rounded-xl px-3 py-2 text-xs">
                              <span className="font-medium text-foreground truncate">{c.nama}</span>
                              {checkedIn ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-800 dark:text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full text-[11px] shrink-0">
                                  <CheckCircle2 className="w-3 h-3" /> Hadir{jamMasuk ? ` · ${jamMasuk}` : ''}
                                </span>
                              ) : kembaliPondokTimeLeft?.isPast ? (
                                <span className="inline-flex items-center gap-1 font-medium text-destructive dark:text-red-300 bg-destructive/10 border border-destructive/20 px-2 py-0.5 rounded-full text-[11px] shrink-0">
                                  <AlertCircle className="w-3 h-3" /> Belum hadir
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-warning bg-warning/10 border border-warning/20 px-2 py-0.5 rounded-full text-[11px] shrink-0">
                                  <Clock className="w-3 h-3" /> Menunggu
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-stretch justify-center bg-muted/40 border border-border rounded-2xl p-4 sm:p-5 w-full lg:w-64 shrink-0">
                    {kembaliPondokTimeLeft ? (
                      kembaliPondokTimeLeft.isPast ? (
                        <div className="text-center space-y-1.5 py-2">
                          <AlertCircle className="w-5 h-5 mx-auto text-destructive dark:text-red-300" />
                          <p className="text-destructive dark:text-red-300 font-semibold text-sm">Waktu terlewati</p>
                          <p className="text-[11px] text-muted-foreground">Batas waktu presensi telah berlalu</p>
                        </div>
                      ) : (
                        <div className="text-center">
                          <p className="text-[11px] font-medium text-muted-foreground mb-2">Hitung mundur</p>
                          <div className="grid grid-cols-4 gap-1.5">
                            {[
                              { val: String(kembaliPondokTimeLeft.days).padStart(2, '0'), label: 'Hari' },
                              { val: String(kembaliPondokTimeLeft.hours).padStart(2, '0'), label: 'Jam' },
                              { val: String(kembaliPondokTimeLeft.minutes).padStart(2, '0'), label: 'Menit' },
                              { val: String(kembaliPondokTimeLeft.seconds).padStart(2, '0'), label: 'Detik' },
                            ].map((unit, idx) => (
                              <div key={idx} className="bg-card border border-border rounded-xl py-2 px-1 text-center">
                                <span className="text-base font-semibold text-foreground block leading-none tabular-nums">{unit.val}</span>
                                <span className="text-[10px] text-muted-foreground block mt-1">{unit.label}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    ) : (
                      <p className="text-xs text-muted-foreground font-medium text-center py-2">Menghitung...</p>
                    )}

                    <p className="mt-4 text-[11px] text-muted-foreground text-center leading-relaxed">
                      Presensi kedatangan santri dicatat oleh petugas di gerbang pondok.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ─── TAB PROFILE SWITCHER & TAUTKAN ANAK LAIN ─── */}
            <div className="mb-5">
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {childrenList.length > 1 ? 'Pilih Profil Santri' : 'Profil Santri'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAddChildError('');
                    setShowAddChildModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium text-foreground bg-card border border-border hover:bg-muted transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Tautkan Anak</span>
                </button>
              </div>

              {childrenList.length > 1 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {childrenList.map((c) => {
                    const isActive = c.id === selectedChildId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSwitchChild(c.id)}
                        aria-pressed={isActive}
                        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-left text-xs transition-all border ${
                          isActive
                            ? 'bg-primary/5 border-primary/50 ring-1 ring-primary/20 shadow-sm'
                            : 'bg-card border-border hover:bg-muted/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                            isActive
                              ? 'bg-primary/10 text-primary border-primary/20'
                              : 'bg-muted text-muted-foreground border-border'
                          }`}>
                            <GraduationCap className="w-4 h-4" />
                          </span>
                          <span className={`truncate font-semibold text-[13px] ${isActive ? 'text-foreground' : 'text-foreground/90'}`}>{c.nama}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isActive && <Check className="w-3.5 h-3.5 text-primary" />}
                          {c.kelas && (
                            <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium ${
                              isActive
                                ? 'bg-primary/10 text-primary'
                                : 'bg-muted text-muted-foreground'
                            }`}>
                              {cleanKelas(c.kelas).replace('Kelas ', '')}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : childrenList.length === 1 ? (
                <div className="bg-card border border-border rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground leading-tight truncate">
                        {childrenList[0].nama}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {childrenList[0].tingkat ? formatInstitution(childrenList[0].tingkat) : ''}
                        {childrenList[0].kelas ? ` · ${cleanKelas(childrenList[0].kelas)}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-full shrink-0">
                    <Check className="w-3 h-3" /> Santri Terpilih
                  </span>
                </div>
              ) : null}
            </div>

            {/* ─── STATUS SETORAN HAFALAN HARI INI (Ortu Card) ─── */}
            {studentData && (
              <div className="bg-card border border-border rounded-2xl p-4 mb-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    todaySetoran
                      ? 'bg-primary/10 text-primary border-primary/20'
                      : 'bg-warning/10 text-amber-800 dark:text-warning border-warning/25'
                  }`}>
                    {todaySetoran ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Setoran Hari Ini</span>
                      <span className={`inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                        todaySetoran
                          ? 'bg-primary/10 text-emerald-800 dark:text-primary border-primary/20'
                          : 'bg-warning/10 text-amber-800 dark:text-warning border-warning/25'
                      }`}>
                        {todaySetoran ? 'Sudah setor' : 'Belum ada setoran'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-warning bg-warning/10 border border-warning/25 px-2 py-0.5 rounded-full">
                        <Flame className="w-3 h-3" /> {streakDays > 0 ? `${streakDays} hari istiqomah` : 'Semangat istiqomah'}
                      </span>
                    </div>
                    {todaySetoran ? (
                      <p className="text-[13px] text-foreground mt-1.5 leading-relaxed">
                        Alhamdulillah, <strong className="font-semibold">Ananda</strong> telah menyetorkan hafalan hari ini: <strong className="font-semibold">{todaySetoran.keterangan || todaySetoran.surat || 'Setoran Tahfidz'}</strong>.
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                        Belum ada catatan setoran hafalan dari ustadz/ustadzah hari ini.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <h3 className="text-base font-semibold text-foreground mb-3">Informasi Santri</h3>

            {studentData ? (
              <Tabs value={parentActiveTab} onValueChange={setParentActiveTab} className="w-full">
                <TabsList className="w-full mb-5 h-auto min-h-11 grid grid-cols-3 sm:flex sm:justify-start gap-1 rounded-xl border border-border bg-muted/50 p-1">
                  <TabsTrigger
                    value="info"
                    className="h-9 px-3 text-xs sm:text-[13px] font-medium text-muted-foreground hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border rounded-lg gap-1.5 transition-colors"
                  >
                    Info Santri
                  </TabsTrigger>
                  <TabsTrigger
                    value="presensi"
                    className="h-9 px-3 text-xs sm:text-[13px] font-medium text-muted-foreground hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border rounded-lg gap-1.5 transition-colors"
                  >
                    <Calendar className="w-4 h-4" />
                    <span className="sm:hidden">Presensi</span>
                    <span className="hidden sm:inline">Laporan Presensi</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="history"
                    className="h-9 px-3 text-xs sm:text-[13px] font-medium text-muted-foreground hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border rounded-lg gap-1.5 transition-colors"
                  >
                    Riwayat Lengkap
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="space-y-4 focus-visible:outline-none focus-visible:ring-0 mt-0">
                  <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
                    <div className="p-5 border-b border-border flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                          <GraduationCap className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-semibold text-foreground text-base sm:text-lg break-words leading-tight">{studentData.nama}</h4>
                          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                            {[
                              studentData.tingkat ? formatInstitution(studentData.tingkat) : '',
                              studentData.kelas ? cleanKelas(studentData.kelas) : '',
                              studentData.dormitory ? studentData.dormitory : '',
                            ].filter(Boolean).join(' · ') || '-'}
                          </p>
                          <button
                            onClick={() => handleDownloadIdCard(studentData)}
                            className="mt-3 inline-flex items-center gap-1.5 h-8 text-[11px] sm:text-xs bg-card hover:bg-muted text-foreground px-3 rounded-lg font-medium transition-colors border border-border"
                          >
                            <Download className="w-3.5 h-3.5 text-muted-foreground" /> Unduh Kartu Santri
                          </button>
                        </div>
                      </div>
                      {(() => {
                        const pts = studentData.points || 0;
                        const ptStyle = pts === 0
                          ? 'bg-primary/10 text-emerald-800 dark:text-primary border-primary/20'
                          : pts <= 15
                          ? 'bg-warning/10 text-amber-800 dark:text-warning border-warning/30'
                          : 'bg-destructive/10 text-destructive dark:text-red-300 border-destructive/30';
                        return (
                          <div className={`${ptStyle} border px-3 py-2 rounded-xl text-center shrink-0 min-w-[66px]`}>
                            <span className="block text-lg font-semibold leading-none tabular-nums">{pts}</span>
                            <span className="text-[10px] uppercase font-medium tracking-wide mt-1 block">Poin</span>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="p-5 space-y-4">
                      {/* Progres Hafalan Santri */}
                      <div className="p-4 sm:p-5 bg-muted/30 border border-border rounded-xl">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                              <BookOpen size={18} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Progres Hafalan Santri</p>
                              <p className="font-semibold text-2xl text-foreground tracking-tight mt-0.5 tabular-nums">
                                {formatJuzValue(targetReport && targetReport.ready ? targetReport.currentHafalan : Number(studentData.totalHafalan || studentData.tahfidz?.totalHafalan || 0))}{' '}
                                <span className="text-xs font-medium text-muted-foreground">Juz / Surat</span>
                              </p>
                            </div>
                          </div>
                          <select
                            value={selectedPeriod}
                            onChange={(e) => setSelectedPeriod(e.target.value)}
                            aria-label="Pilih periode"
                            className="bg-card border border-border rounded-lg px-2.5 h-8 text-xs text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer shrink-0"
                          >
                            <option value="PTS 1">PTS 1</option>
                            <option value="PAS 1">PAS 1</option>
                            <option value="PTS 2">PTS 2</option>
                            <option value="PAS 2">PAS 2</option>
                          </select>
                        </div>

                        {!targetReport || !targetReport.ready ? (
                          <div className="mt-4 rounded-xl bg-card border border-dashed border-border p-3.5">
                            <p className="text-xs font-semibold text-foreground">Target kurikulum belum tersedia</p>
                            <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                              {targetReport && !targetReport.ready
                                ? targetReport.note
                                : 'Data kelas dan lembaga santri belum lengkap.'}
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3 pt-4">
                            {/* Target Sekolah = capaian kumulatif */}
                            <div className="rounded-xl bg-card border border-border p-3.5">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-xs font-semibold text-foreground">Target Sekolah</p>
                                  <p className="text-[11px] text-muted-foreground mt-0.5">Kumulatif sampai {selectedPeriod}</p>
                                </div>
                                <p className="font-semibold text-foreground text-sm whitespace-nowrap tabular-nums">{formatJuzValue(targetReport.sekolah.target)} Juz</p>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2 overflow-hidden mt-3">
                                <div
                                  className={`h-2 rounded-full transition-all duration-500 ${targetReport.sekolah.pct >= 100 ? 'bg-primary' : 'bg-info'}`}
                                  style={{ width: `${Math.min(100, Math.max(0, targetReport.sekolah.pct))}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between mt-1.5 text-[11px] font-medium">
                                <span className={targetReport.sekolah.pct >= 100 ? 'text-emerald-800 dark:text-primary' : 'text-amber-800 dark:text-warning'}>{targetReport.sekolah.pct}% tercapai</span>
                                <span className="text-muted-foreground tabular-nums">{formatJuzValue(targetReport.sekolah.achieved)} / {formatJuzValue(targetReport.sekolah.target)} Juz</span>
                              </div>
                              {targetReport.sekolah.range && (
                                <div className="text-xs pt-2 mt-2 border-t border-border">
                                  <p className="text-[11px] font-medium text-muted-foreground">Target materi</p>
                                  <p className="font-medium text-foreground mt-0.5 leading-relaxed">{targetReport.sekolah.range}</p>
                                </div>
                              )}
                            </div>

                            {/* Target Kelas = capaian periode ini */}
                            {targetReport.kelas ? (
                              <div className="rounded-xl bg-card border border-border p-3.5">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="text-xs font-semibold text-foreground">Target Kelas</p>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">Capaian periode {selectedPeriod}</p>
                                  </div>
                                  <p className="font-semibold text-foreground text-sm whitespace-nowrap tabular-nums">{formatJuzValue(targetReport.kelas.target)} Juz</p>
                                </div>
                                <div className="w-full bg-muted rounded-full h-2 overflow-hidden mt-3">
                                  <div
                                    className={`h-2 rounded-full transition-all duration-500 ${targetReport.kelas.pct >= 100 ? 'bg-primary' : 'bg-info'}`}
                                    style={{ width: `${Math.min(100, Math.max(0, targetReport.kelas.pct))}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between mt-1.5 text-[11px] font-medium">
                                  <span className={targetReport.kelas.pct >= 100 ? 'text-emerald-800 dark:text-primary' : 'text-amber-800 dark:text-warning'}>{targetReport.kelas.pct}% tercapai</span>
                                  <span className="text-muted-foreground tabular-nums">{formatJuzValue(targetReport.kelas.achieved)} / {formatJuzValue(targetReport.kelas.target)} Juz</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-relaxed mt-1.5">
                                  {targetReport.kelas.hasBaseline
                                    ? 'Capaian periode ini dihitung dari selisih dengan target kumulatif periode sebelumnya.'
                                    : 'Capaian periode ini dihitung dari total hafalan karena belum ada target periode sebelumnya.'}
                                </p>
                                {targetReport.kelas.range && (
                                  <div className="text-xs pt-2 mt-2 border-t border-border">
                                    <p className="text-[11px] font-medium text-muted-foreground">Target materi</p>
                                    <p className="font-medium text-foreground mt-0.5 leading-relaxed">{targetReport.kelas.range}</p>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="rounded-xl bg-card border border-dashed border-border p-3.5">
                                <p className="text-xs font-semibold text-foreground">Target Kelas</p>
                                <p className="text-xs font-medium text-muted-foreground mt-1">Belum diatur untuk kelas ini</p>
                                <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                                  Target khusus periode {selectedPeriod} belum diisi di kurikulum. Target Sekolah (kumulatif) dipakai sebagai acuan sementara.
                                </p>
                              </div>
                            )}

                            {targetReport.sekolah.isDefault && (
                              <p className="text-[11px] text-muted-foreground italic leading-relaxed">
                                Target mengikuti kurikulum standar per periode; penyesuaian khusus lembaga ini belum diisi di database.
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Guru Halaqah */}
                      {(() => {
                        const guruName = getFormattedTeacherName(studentData.guruHalaqah || studentData.tahfidz?.guruHalaqoh || '');
                        const isAvailable = guruName && guruName !== '-';
                        const waPhone = isAvailable ? getStaffPhoneByName(guruName) : null;

                        return (
                          <div className={`p-4 bg-muted/30 rounded-xl border border-border ${!isAvailable ? 'opacity-80' : ''}`}>
                            <div className="flex items-center gap-2.5">
                              <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${isAvailable ? 'bg-warning/10 text-amber-800 dark:text-warning border-warning/20' : 'bg-muted text-muted-foreground border-border'}`}>
                                <User size={15} />
                              </span>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Pembina Halaqah</p>
                            </div>
                            <p className="mt-2.5 text-[13px] font-semibold text-foreground break-words leading-snug">
                              {guruName || '-'}
                            </p>
                            {isAvailable && (
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button
                                  onClick={() => navigate(`/staff-dialog?chatWith=${encodeURIComponent(guruName)}`)}
                                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 text-[11px] font-medium hover:bg-primary/15 transition-colors"
                                  title="Chat Internal"
                                >
                                  <MessageSquare size={12} />
                                  <span>Chat</span>
                                </button>
                                {waPhone && (
                                  <a
                                    href={`https://wa.me/${waPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-card text-foreground border border-border text-[11px] font-medium hover:bg-muted transition-colors"
                                    title="WhatsApp"
                                  >
                                    <MessageCircle size={12} className="text-primary" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Wali Kelas */}
                      {(() => {
                        const isAvailable = waliKelasName && waliKelasName !== '-';
                        const waPhone = isAvailable ? getStaffPhoneByName(waliKelasName) : null;

                        return (
                          <div className={`p-4 bg-muted/30 rounded-xl border border-border ${!isAvailable ? 'opacity-80' : ''}`}>
                            <div className="flex items-center gap-2.5">
                              <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${isAvailable ? 'bg-primary/10 text-primary border-primary/20' : 'bg-muted text-muted-foreground border-border'}`}>
                                <GraduationCap size={15} />
                              </span>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Wali Kelas</p>
                            </div>
                            <p className="mt-2.5 text-[13px] font-semibold text-foreground break-words leading-snug">
                              {waliKelasName || '-'}
                            </p>
                            {isAvailable && (
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button
                                  onClick={() => navigate(`/staff-dialog?chatWith=${encodeURIComponent(waliKelasName)}`)}
                                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 text-[11px] font-medium hover:bg-primary/15 transition-colors"
                                  title="Chat Internal"
                                >
                                  <MessageSquare size={12} />
                                  <span>Chat</span>
                                </button>
                                {waPhone && (
                                  <a
                                    href={`https://wa.me/${waPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-card text-foreground border border-border text-[11px] font-medium hover:bg-muted transition-colors"
                                    title="WhatsApp"
                                  >
                                    <MessageCircle size={12} className="text-primary" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Musyrif (Only show if boarding) */}
                      {musyrifName !== null && (() => {
                        const isAvailable = musyrifName && musyrifName !== '-';
                        const waPhone = isAvailable ? getStaffPhoneByName(musyrifName) : null;

                        return (
                          <div className={`p-4 bg-muted/30 rounded-xl border border-border ${!isAvailable ? 'opacity-80' : ''}`}>
                            <div className="flex items-center gap-2.5">
                              <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${isAvailable ? 'bg-info/10 text-info border-info/20' : 'bg-muted text-muted-foreground border-border'}`}>
                                <Home size={15} />
                              </span>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Musyrif Asrama</p>
                            </div>
                            <p className="mt-2.5 text-[13px] font-semibold text-foreground break-words leading-snug">
                              {musyrifName || '-'}
                            </p>
                            {isAvailable && (
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button
                                  onClick={() => navigate(`/staff-dialog?chatWith=${encodeURIComponent(musyrifName)}`)}
                                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 text-[11px] font-medium hover:bg-primary/15 transition-colors"
                                  title="Chat Internal"
                                >
                                  <MessageSquare size={12} />
                                  <span>Chat</span>
                                </button>
                                {waPhone && (
                                  <a
                                    href={`https://wa.me/${waPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-card text-foreground border border-border text-[11px] font-medium hover:bg-muted transition-colors"
                                    title="WhatsApp"
                                  >
                                    <MessageCircle size={12} className="text-primary" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Update Terakhir */}
                      <div className="flex items-center gap-3 p-4 bg-muted/30 rounded-xl border border-border">
                        <span className="w-8 h-8 rounded-lg bg-info/10 text-info border border-info/20 flex items-center justify-center shrink-0">
                          <Clock size={15} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Update Terakhir</p>
                          <p className="text-[13px] font-semibold text-foreground mt-0.5 truncate">
                            {studentData.tahfidz?.lastSync ? new Date(studentData.tahfidz.lastSync).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Accordion Detail Biodata */}
                  <div className="px-5 py-4 border-t border-border bg-muted/20">
                    <button
                      onClick={() => setShowBiodata(v => !v)}
                      aria-expanded={showBiodata}
                      className="w-full flex items-center justify-between py-1 text-xs font-semibold text-foreground hover:text-primary transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Info size={14} className="text-muted-foreground" /> Detail Biodata Santri
                      </span>
                      {showBiodata ? <ChevronUp size={15} className="text-muted-foreground" /> : <ChevronDown size={15} className="text-muted-foreground" />}
                    </button>

                    {showBiodata && (
                      <div className="mt-3 bg-card rounded-xl p-4 border border-border grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">NIS</p>
                          <p className="text-[13px] font-medium text-foreground mt-0.5">{studentData.nis || '-'}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">NISN</p>
                          <p className="text-[13px] font-medium text-foreground mt-0.5">{studentData.nisn || '-'}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">ID Santri</p>
                          <p className="text-[13px] font-medium text-foreground mt-0.5">{formatDisplayIdSantri(studentData.id_santri)}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">Jenis Kelamin</p>
                          <p className="text-[13px] font-medium text-foreground mt-0.5">{studentData.jenisKelamin === 'L' ? 'Laki-laki' : studentData.jenisKelamin === 'P' ? 'Perempuan' : '-'}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">Tanggal Lahir</p>
                          <p className="text-[13px] font-medium text-foreground mt-0.5">{studentData.tanggalLahir ? new Date(studentData.tanggalLahir).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '-'}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">Sekolah Asal</p>
                          <p className="text-[13px] font-medium text-foreground mt-0.5 truncate">{studentData.sekolahAsal || '-'}</p>
                        </div>
                        {studentData.nama_arab && (
                          <div className="sm:col-span-2 bg-muted/40 p-3 rounded-lg border border-border flex items-center justify-between gap-3">
                            <p className="text-[11px] font-medium text-muted-foreground">Nama Arab</p>
                            <p className="font-semibold text-foreground text-sm font-serif" dir="rtl">{studentData.nama_arab}</p>
                          </div>
                        )}
                        {studentData.tempatLahir && (
                          <div>
                            <p className="text-[11px] font-medium text-muted-foreground">Tempat Lahir</p>
                            <p className="text-[13px] font-medium text-foreground mt-0.5">{studentData.tempatLahir}</p>
                          </div>
                        )}
                        {studentData.angkatan && (
                          <div>
                            <p className="text-[11px] font-medium text-muted-foreground">Angkatan</p>
                            <p className="text-[13px] font-medium text-foreground mt-0.5">{studentData.angkatan}</p>
                          </div>
                        )}
                        {studentData.alamat && (
                          <div className="sm:col-span-2">
                            <p className="text-[11px] font-medium text-muted-foreground">Alamat Asal</p>
                            <p className="text-[13px] font-medium text-foreground mt-0.5 whitespace-pre-line leading-relaxed">{studentData.alamat}</p>
                          </div>
                        )}
                        <div className="sm:col-span-2 border-t border-border pt-3.5 mt-1">
                          <p className="text-[11px] font-medium text-muted-foreground">Orang Tua / Wali</p>
                          <p className="text-[13px] font-medium text-foreground mt-0.5">
                            {studentData.namaAyah && `Ayah: ${studentData.namaAyah}`}
                            {studentData.namaAyah && studentData.namaIbu && ' | '}
                            {studentData.namaIbu && `Ibu: ${studentData.namaIbu}`}
                            {!studentData.namaAyah && !studentData.namaIbu && '-'}
                          </p>
                        </div>
                        {studentData.hpOrtu && (
                          <div className="sm:col-span-2">
                            <p className="text-[11px] font-medium text-muted-foreground">No. HP Orang Tua</p>
                            <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
                              <p className="text-[13px] font-medium text-foreground">{studentData.hpOrtu}</p>
                              <div className="flex gap-1.5 flex-wrap justify-end">
                                {String(studentData.hpOrtu).split(/[\/,\;]/).map((num: string, idx: number, arr: any[]) => {
                                  const cleanNum = num.trim().replace(/[\s\-\(\)\+]/g, '').replace(/^0/, '62');
                                  if (!cleanNum || cleanNum.length < 9) return null;
                                  return (
                                    <a
                                      key={idx}
                                      href={`https://wa.me/${cleanNum}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 text-[11px] font-medium hover:bg-primary/15 transition-colors"
                                    >
                                      <MessageCircle size={12} />
                                      <span>WhatsApp {arr.length > 1 ? `#${idx + 1}` : ''}</span>
                                    </a>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="px-5 py-3 bg-muted/30 border-t border-border flex items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground">Data terintegrasi SIPELTA &amp; Mootabaah</span>
                    <Award size={14} className="text-muted-foreground" />
                  </div>
                </div>

                {/* ─── KARTU IJAZAH TAHFIZH (JIKA TERSEDIA) ─── */}
                {ijazahRecord && (
                  <div className="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-5 shadow-sm mb-4 animate-in fade-in duration-300">
                    <div className="flex items-start gap-4">
                      <span className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center shrink-0">
                        <Award size={20} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-[15px] text-amber-900 dark:text-amber-100">
                          Ijazah Tahfizh Resmi Diterbitkan
                        </h4>
                        <p className="text-xs text-amber-900 dark:text-amber-200 mt-1 leading-relaxed">
                          Alhamdulillah, ijazah kelulusan program Tahfizh Al-Qur'an untuk ananda telah resmi diterbitkan oleh pihak pondok pesantren.
                        </p>
                        <div className="mt-3 bg-card border border-amber-200/70 dark:border-amber-900/50 rounded-xl p-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">No. Ijazah</span>
                            <code className="bg-muted px-2 py-0.5 rounded-md font-mono text-[11px] font-medium text-foreground">{ijazahRecord.nomor_ijazah}</code>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Tanggal Terbit</span>
                            <span className="font-medium text-foreground text-right">
                              {ijazahRecord.tanggal_terbit ? new Date(ijazahRecord.tanggal_terbit).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '-'}
                            </span>
                          </div>
                          {ijazahRecord.tanggal_terbit_hijriyah && (
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-muted-foreground">Hijriyah</span>
                              <span className="font-medium text-foreground text-right">{ijazahRecord.tanggal_terbit_hijriyah}</span>
                            </div>
                          )}
                        </div>
                        <p className="text-[11px] text-amber-900 dark:text-amber-200 mt-2.5 leading-relaxed">
                          Hubungi admin/koordinator untuk pengambilan fisik dokumen.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <HolidayTaskHistory 
                  recentTasks={recentTasks}
                  isAkhwatStudent={studentData?.gender === 'P'}
                  selectedYearMonth={`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`}
                />

                </TabsContent>

                {/* ─── TAB LAPORAN PRESENSI (AKUN ORTU) ─── */}
                <TabsContent value="presensi" className="space-y-4 focus-visible:outline-none focus-visible:ring-0 mt-0">
                  <ParentAttendanceReport
                    childrenList={childrenList}
                    selectedChildId={selectedChildId}
                    onSelectChild={(childId) => setSelectedChildId(childId)}
                  />
                </TabsContent>

                <TabsContent value="history" className="space-y-4 focus-visible:outline-none focus-visible:ring-0 mt-0">
                {/* ─── RIWAYAT KEHADIRAN & ABSENSI ─── */}
                <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden mb-4">
                  <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-b border-border">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                        <Calendar size={16} />
                      </div>
                      <div className="text-left">
                        <h4 className="font-semibold text-foreground text-sm tracking-tight">Laporan Kehadiran & Presensi</h4>
                        <p className="text-[11px] text-muted-foreground">Rekap kehadiran bulanan & kalender ananda</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setParentActiveTab('presensi')}
                      className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors flex items-center gap-1.5 shadow-sm"
                    >
                      <span>Buka Laporan</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                  <button
                    onClick={() => setShowAttendance(v => !v)}
                    aria-expanded={showAttendance}
                    className="w-full px-4 sm:px-5 py-2.5 flex items-center justify-between hover:bg-muted/50 transition-colors text-xs font-medium text-muted-foreground"
                  >
                    <span>Tampilkan Daftar Log Singkat</span>
                    {showAttendance ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                  </button>
                  {showAttendance && (
                    <div className="border-t border-border">
                      {loadingAttendance ? (
                        <div className="flex justify-center items-center py-6">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                        </div>
                      ) : attendanceHistory.length === 0 ? (
                        <div className="p-6 text-center text-muted-foreground text-xs">Tidak ada catatan kehadiran harian</div>
                      ) : (
                        <div className="divide-y divide-border">
                          {attendanceHistory.map((a, idx) => {
                            const tgl = a.tanggal ? new Date(a.tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
                            const isHadir = a.status === 'Hadir';
                            const isAlpa = a.status === 'Alpa';
                            const tone = isHadir
                              ? 'bg-primary/10 border-primary/20 text-primary'
                              : isAlpa
                                ? 'bg-destructive/10 border-destructive/20 text-destructive dark:text-red-300'
                                : 'bg-warning/10 border-warning/25 text-amber-800 dark:text-warning';
                            return (
                              <div key={a.id || idx} className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${tone}`}>
                                    {isHadir ? <Check size={14} /> : isAlpa ? <X size={14} /> : <Info size={14} />}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-foreground truncate">
                                      {a.aktivitas} {a.subAktivitas ? `· ${a.subAktivitas}` : ''}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground">{tgl}{a.jamMasuk ? ` · Jam ${a.jamMasuk}` : ''}</p>
                                  </div>
                                </div>
                                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${tone}`}>
                                  {a.status}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* ─── RIWAYAT POIN (PELANGGARAN) ─── */}
                <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden mb-4">
                  <button
                    onClick={() => setShowViolations(v => !v)}
                    aria-expanded={showViolations}
                    className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-destructive/10 text-destructive dark:text-red-300 border border-destructive/15 flex items-center justify-center shrink-0">
                        <AlertCircle size={16} />
                      </div>
                      <div className="text-left">
                        <h4 className="font-semibold text-foreground text-sm tracking-tight">Riwayat Poin & Pelanggaran</h4>
                        <p className="text-[11px] text-muted-foreground">{violationHistory.length} catatan terakhir</p>
                      </div>
                    </div>
                    {showViolations ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                  </button>
                  {showViolations && (
                    <div className="border-t border-border">
                      {violationHistory.length === 0 ? (
                        <div className="p-6 text-center text-muted-foreground text-xs">Tidak ada catatan pelanggaran</div>
                      ) : (
                        <div className="divide-y divide-border">
                          {violationHistory.map((v) => {
                            const tgl = v.tanggal ? new Date(v.tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
                            return (
                              <div key={v.id} className="flex items-center gap-3 px-4 sm:px-5 py-3">
                                <div className="w-8 h-8 rounded-lg bg-destructive/10 border border-destructive/20 flex items-center justify-center shrink-0">
                                  <span className="text-destructive dark:text-red-300 font-semibold text-[11px] tabular-nums">+{v.pointsAdded || 0}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-foreground truncate">{v.jenisPelanggaran || v.jenis || 'Pelanggaran'}</p>
                                  <p className="text-[11px] text-muted-foreground">{tgl}</p>
                                  {v.keterangan && <p className="text-[11px] text-muted-foreground truncate">{v.keterangan}</p>}
                                </div>
                                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${
                                  v.status === 'applied'
                                    ? 'bg-destructive/10 border-destructive/20 text-destructive dark:text-red-300'
                                    : 'bg-warning/10 border-warning/25 text-amber-800 dark:text-warning'
                                }`}>
                                  {v.status === 'applied' ? 'Aktif' : 'Pending'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* ─── BANNER PERINGATAN REMIDI ─── */}
                {(() => {
                  const remidiExams = ujianHistory.filter((u: any) => getSessionRataRata(u) < 75);
                  if (remidiExams.length === 0) return null;
                  return (
                    <div className="bg-destructive/5 dark:bg-destructive/10 border border-destructive/20 rounded-2xl p-4 sm:p-5 mb-4 flex items-start gap-3 shadow-sm">
                      <div className="w-9 h-9 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center justify-center shrink-0 text-destructive dark:text-red-300">
                        <AlertCircle size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-[13px] font-semibold text-destructive dark:text-red-300">Perhatian Wali Santri — Remidi Juz</h4>
                        <p className="text-xs text-foreground mt-1 leading-relaxed">
                          Ananda {studentData?.nama ? <strong className="font-semibold">{studentData.nama}</strong> : ''} perlu mengulang (Remidi) ujian pada: <strong className="font-semibold text-destructive dark:text-red-300">{remidiExams.map((u: any) => `Juz ${u.juz} (${formatScore(getSessionRataRata(u))})`).join(', ')}</strong>. Mohon berikan semangat & dorongan hafalan.
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* ─── PETA CAPAIAN 30 JUZ TAHFIZH ─── */}
                <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden mb-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                        <BookOpen size={16} />
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground text-sm tracking-tight">Peta Capaian 30 Juz Al-Qur'an</h4>
                        <p className="text-[11px] text-muted-foreground">Klik kotak juz untuk melihat rincian nilai hafalan & tajwid</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="flex items-center gap-1.5 font-medium text-emerald-800 dark:text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary"></span> Lulus (≥75)
                      </span>
                      <span className="flex items-center gap-1.5 font-medium text-destructive dark:text-red-300 bg-destructive/10 px-2 py-0.5 rounded-full border border-destructive/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-destructive"></span> Remidi (&lt;75)
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 pt-1">
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((juzNum) => {
                      const juzExams = ujianHistory
                        .filter((u: any) => Number(u.juz) === juzNum)
                        .sort((a: any, b: any) => new Date(b.locked_at || b.generated_at).getTime() - new Date(a.locked_at || a.generated_at).getTime());
                      
                      const examCount = juzExams.length;
                      const latestExam = juzExams[0];
                      const avgScore = latestExam ? getSessionRataRata(latestExam) : null;
                      const isPass = avgScore !== null && avgScore >= 75;
                      const isRemidi = avgScore !== null && avgScore < 75;

                      let bgClass = 'bg-muted/50 border-border text-muted-foreground';
                      let scoreBadge = null;

                      if (isPass) {
                        bgClass = 'bg-primary/10 border-primary/25 text-emerald-800 dark:text-primary hover:bg-primary/15';
                        scoreBadge = <span className="text-[11px] font-semibold tabular-nums">{formatScore(avgScore!)}</span>;
                      } else if (isRemidi) {
                        bgClass = 'bg-destructive/10 border-destructive/25 text-destructive dark:text-red-300 hover:bg-destructive/15';
                        scoreBadge = <span className="text-[11px] font-semibold tabular-nums">{formatScore(avgScore!)} ✕</span>;
                      }

                      return (
                        <button
                          key={juzNum}
                          onClick={() => {
                            if (juzExams.length > 0) {
                              setSelectedJuzDetail({ juzNum, exams: juzExams });
                            }
                          }}
                          className={`relative flex flex-col items-center justify-center p-2 rounded-lg border text-center transition-colors ${bgClass} ${latestExam ? 'cursor-pointer hover:border-primary/50 shadow-sm' : 'cursor-default opacity-70'}`}
                          title={latestExam ? `Juz ${juzNum}: Rata-rata ${formatScore(avgScore!)} (${examCount}x ujian)` : `Juz ${juzNum}: Belum diujikan`}
                        >
                          {examCount > 1 && (
                            <span className="absolute -top-1 -right-1 bg-warning text-warning-foreground text-[10px] font-semibold px-1 rounded-full border border-card">
                              {examCount}x
                            </span>
                          )}
                          <span className="text-[11px] font-medium leading-tight">Juz {juzNum}</span>
                          {scoreBadge}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* ─── RIWAYAT UJIAN TAHFIZH ─── */}
                <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden mb-4">
                  <button
                    onClick={() => setShowUjian(v => !v)}
                    aria-expanded={showUjian}
                    className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-info/10 text-info border border-info/15 flex items-center justify-center shrink-0">
                        <FileCheck size={16} />
                      </div>
                      <div className="text-left">
                        <h4 className="font-semibold text-foreground text-sm tracking-tight">Riwayat Penilaian Ujian Tahfizh</h4>
                        <p className="text-[11px] text-muted-foreground">{ujianHistory.length} ujian selesai</p>
                      </div>
                    </div>
                    {showUjian ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                  </button>
                  {showUjian && (
                    <div className="border-t border-border">
                      {ujianHistory.length === 0 ? (
                        <div className="p-6 text-center text-muted-foreground text-xs">Belum ada riwayat ujian</div>
                      ) : (
                        <div className="divide-y divide-border">
                          {ujianHistory.map((u) => {
                            const tgl = u.locked_at ? new Date(u.locked_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
                            const scoreVal = getSessionRataRata(u);
                            const isPass = scoreVal >= 75;
                            const hafalanVal = getSessionHafalanScore(u);
                            const tajwidVal = getSessionTajwidScore(u);
                            const predikatText = getPredikatLabel(scoreVal, u.tipe_ujian);
                            const pengujiName = getFormattedTeacherName(u.penguji || u.examiner_name);

                            return (
                              <div
                                key={u.id}
                                onClick={() => {
                                  const juzExams = ujianHistory.filter((ex: any) => Number(ex.juz) === Number(u.juz));
                                  setSelectedJuzDetail({ juzNum: Number(u.juz), exams: juzExams });
                                }}
                                className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-muted/50 transition-colors cursor-pointer"
                              >
                                <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                                  isPass ? 'bg-primary/10 border-primary/20' : 'bg-destructive/10 border-destructive/20'
                                }`}>
                                  <FileCheck size={16} className={isPass ? 'text-primary' : 'text-destructive dark:text-red-300'} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-foreground">
                                    Juz {u.juz}{u.tipe_ujian ? ` · ${u.tipe_ujian}` : ''}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                                    {tgl} {pengujiName !== '-' ? `· Penguji: ${pengujiName}` : ''}
                                  </p>
                                  <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground">
                                    <span>Hafalan: <strong className="font-semibold text-foreground">{hafalanVal}</strong></span>
                                    <span>•</span>
                                    <span>Tajwid: <strong className="font-semibold text-foreground">{tajwidVal !== null ? tajwidVal : '-'}</strong></span>
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className={`text-sm font-semibold tabular-nums ${isPass ? 'text-emerald-800 dark:text-primary' : 'text-destructive dark:text-red-300'}`}>
                                    {formatScore(scoreVal)}
                                  </p>
                                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border inline-block mt-0.5 ${
                                    isPass
                                      ? 'bg-primary/10 border-primary/20 text-emerald-800 dark:text-primary'
                                      : 'bg-destructive/10 border-destructive/20 text-destructive dark:text-red-300'
                                  }`}>
                                    {predikatText}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Modal Detail Ujian Juz untuk Ortu */}
                {selectedJuzDetail && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-card rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-border animate-in fade-in zoom-in duration-150 max-h-[85vh] flex flex-col">
                      <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5 mb-4 shrink-0">
                        <div>
                          <h3 className="font-semibold text-foreground text-base tracking-tight">Detail Penilaian Tahfizh</h3>
                          <p className="text-xs text-emerald-800 dark:text-primary font-medium mt-0.5">
                            Juz {selectedJuzDetail.juzNum} · {selectedJuzDetail.exams.length} Ujian Terdaftar
                          </p>
                        </div>
                        <button
                          onClick={() => setSelectedJuzDetail(null)}
                          aria-label="Tutup detail penilaian"
                          className="w-8 h-8 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground flex items-center justify-center transition-colors shrink-0"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      <div className="space-y-3 overflow-y-auto pr-1 flex-1">
                        {selectedJuzDetail.exams.map((exam: any, idx: number) => {
                          const scoreVal = getSessionRataRata(exam);
                          const isPass = scoreVal >= 75;
                          const hafalanVal = getSessionHafalanScore(exam);
                          const tajwidVal = getSessionTajwidScore(exam);
                          const predikatText = getPredikatLabel(scoreVal, exam.tipe_ujian);
                          const pengujiName = getFormattedTeacherName(exam.penguji || exam.examiner_name);
                          const tglFmt = exam.locked_at ? new Date(exam.locked_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '-';

                          return (
                            <div key={exam.id || idx} className="bg-muted/40 rounded-xl p-4 border border-border space-y-3">
                              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                                <span className="inline-block px-2 py-0.5 rounded-md bg-info/10 border border-info/20 text-info text-[11px] font-medium">
                                  {exam.tipe_ujian || 'Pekanan'}
                                </span>
                                <span className="text-[11px] text-muted-foreground font-medium">{tglFmt}</span>
                              </div>

                              <div className="text-xs">
                                <div className="flex justify-between gap-3">
                                  <span className="text-muted-foreground">Penguji</span>
                                  <span className="font-medium text-foreground text-right">{pengujiName}</span>
                                </div>
                              </div>

                              <div className="grid grid-cols-3 gap-2 text-center pt-0.5">
                                <div className="bg-warning/10 border border-warning/25 rounded-lg p-2">
                                  <span className="text-[11px] font-medium text-amber-800 dark:text-warning block">Hafalan</span>
                                  <span className="text-base font-semibold tabular-nums text-amber-800 dark:text-warning">{hafalanVal}</span>
                                </div>
                                <div className="bg-info/10 border border-info/25 rounded-lg p-2">
                                  <span className="text-[11px] font-medium text-info block">Tajwid</span>
                                  <span className="text-base font-semibold tabular-nums text-info">{tajwidVal !== null ? tajwidVal : '-'}</span>
                                </div>
                                <div className={`border rounded-lg p-2 ${isPass ? 'bg-primary/10 border-primary/25' : 'bg-destructive/10 border-destructive/25'}`}>
                                  <span className="text-[11px] font-medium block text-muted-foreground">Rata-rata</span>
                                  <span className={`text-base font-semibold tabular-nums ${isPass ? 'text-emerald-800 dark:text-primary' : 'text-destructive dark:text-red-300'}`}>
                                    {formatScore(scoreVal)}
                                  </span>
                                </div>
                              </div>

                              <div className="text-center">
                                <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${
                                  isPass
                                    ? 'bg-primary/10 border-primary/20 text-emerald-800 dark:text-primary'
                                    : 'bg-destructive/10 border-destructive/20 text-destructive dark:text-red-300'
                                }`}>
                                  {predikatText}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── RIWAYAT SETORAN HAFALAN ─── */}
                <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden mb-4">
                  <button
                    onClick={() => setShowSetoran(v => !v)}
                    aria-expanded={showSetoran}
                    className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-info/10 text-info border border-info/15 flex items-center justify-center shrink-0">
                        <BookOpen size={16} />
                      </div>
                      <div className="text-left">
                        <h4 className="font-semibold text-foreground text-sm tracking-tight">Riwayat Setoran Hafalan</h4>
                        <p className="text-[11px] text-muted-foreground">{setoranHistory.length > 0 ? `${setoranHistory.length} catatan` : 'Data dari mootabaah.pages.dev'}</p>
                      </div>
                    </div>
                    {showSetoran ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                  </button>
                  {showSetoran && (
                    <div className="border-t border-border">
                      {setoranHistory.length === 0 ? (
                        <div className="p-6 text-center space-y-3">
                          <TrendingUp size={24} className="mx-auto text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">Data setoran hafalan tersimpan di aplikasi Mootabaah.</p>
                          <a
                            href="https://mootabaah.pages.dev/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 h-8 text-xs font-medium text-emerald-800 dark:text-primary bg-primary/10 px-3 rounded-lg border border-primary/20 hover:bg-primary/15 transition-colors"
                          >
                            <BookOpen size={13} /> Buka Mootabaah
                          </a>
                        </div>
                      ) : (
                        <div className="divide-y divide-border">
                          {setoranHistory.map((s: any, idx: number) => {
                            const tgl = s.tanggal || s.date || s.createdAt || '';
                            const tglFmt = tgl ? new Date(tgl).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
                            return (
                              <div key={s.id || idx} className="flex items-center gap-3 px-4 sm:px-5 py-3">
                                <div className="w-8 h-8 rounded-lg bg-info/10 border border-info/20 flex items-center justify-center shrink-0">
                                  <BookOpen size={14} className="text-info" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-foreground truncate">
                                    {s.jenis || s.type || 'Setoran'}
                                    {s.juz ? ` · Juz ${s.juz}` : ''}
                                    {s.surat ? ` · ${s.surat}` : ''}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">{tglFmt}</p>
                                  {s.keterangan && <p className="text-[11px] text-muted-foreground truncate">{s.keterangan}</p>}
                                </div>
                                {s.nilai !== undefined && (
                                  <span className="text-sm font-semibold tabular-nums text-info shrink-0">{s.nilai}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                </TabsContent>
              </Tabs>
            ) : (
              <div className="bg-card border border-border p-8 rounded-2xl text-center shadow-sm">
                <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-warning/10 border border-warning/20 text-amber-800 dark:text-warning flex items-center justify-center">
                  <AlertCircle size={22} />
                </div>
                <h4 className="font-semibold text-foreground text-sm tracking-tight mb-1">Data Santri Tidak Ditemukan</h4>
                <p className="text-xs text-muted-foreground leading-relaxed max-w-md mx-auto">Akun Anda belum terhubung dengan data santri manapun. Silakan hubungi admin sekolah.</p>
              </div>
            )}

            {/* Clear Logout Button for parents */}
            <div className="mt-8 pt-4 border-t border-border pb-6">
              <button
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Keluar dari aplikasi?',
                    description: 'Anda akan keluar dari akun dan kembali ke halaman masuk.',
                    confirmLabel: 'Keluar',
                    tone: 'danger',
                  });
                  if (!ok) return;
                  try {
                    await signOut(auth);
                    toast({ title: 'Logout berhasil', description: 'Sampai jumpa kembali!', variant: 'success' });
                    navigate('/login');
                  } catch {
                    toast({ title: 'Logout gagal', variant: 'destructive' });
                  }
                }}
                className="w-full h-11 rounded-xl bg-card hover:bg-destructive/5 text-destructive dark:text-red-300 font-medium text-xs border border-border hover:border-destructive/30 shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <LogOut size={15} />
                <span>Keluar dari Akun</span>
              </button>
            </div>

            {/* Removed static history placeholder */}
          </>
        )}
      </div>

      {/* FULL SCREEN MODAL UNTUK PREVIEW DAN SAVE KARTU */}
      {generatedCardUrl && createPortal(
        <div className="fixed inset-0 z-[99999] bg-slate-900/90 backdrop-blur-sm flex flex-col items-center justify-center p-4">
          <button
            onClick={() => setGeneratedCardUrl(null)}
            aria-label="Tutup pratinjau kartu"
            className="absolute top-4 right-4 bg-card/90 border border-border hover:bg-card p-2 rounded-lg text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full shadow-2xl flex flex-col items-center gap-4 animate-in zoom-in-95 duration-200">
            <div className="text-center space-y-1">
              <h3 className="font-semibold text-foreground text-lg tracking-tight">Kartu Siap</h3>
              <p className="text-xs font-normal text-muted-foreground leading-relaxed">
                Tekan tombol <strong className="font-medium text-foreground">Simpan Kartu</strong> di bawah untuk mengunduh gambar kartu santri.
              </p>
            </div>

            <div className="w-full bg-muted rounded-xl overflow-hidden border border-border">
              <img src={generatedCardUrl} alt="Kartu Santri" className="w-full h-auto object-contain max-h-[50vh]" />
            </div>

            {/* Tombol Simpan Kartu - langsung download */}
            <a
              href={generatedCardUrl}
              download={`Kartu_Santri_${Date.now()}.jpg`}
              className="w-full h-11 bg-primary text-primary-foreground font-medium text-sm rounded-xl shadow-sm hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
              onClick={() => setTimeout(() => setGeneratedCardUrl(null), 500)}
            >
              <Download className="w-4 h-4" />
              Simpan Kartu
            </a>

            <button
              onClick={() => setGeneratedCardUrl(null)}
              className="w-full h-10 bg-card border border-border text-foreground font-medium text-sm rounded-xl hover:bg-muted transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* ─── MODAL TAUTKAN ANAK LAIN (MULTI-SANTRI) ─── */}
      {showAddChildModal && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-2xl max-w-md w-full relative text-foreground">
            {/* Close button */}
            <button
              type="button"
              onClick={() => setShowAddChildModal(false)}
              aria-label="Tutup form tautkan anak"
              className="absolute top-4 right-4 w-8 h-8 rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-start gap-3 pr-10 mb-5">
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-foreground tracking-tight">
                  Tautkan Profil Anak Lain
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  Tambahkan ananda ke akun ini tanpa perlu membuat akun Google baru
                </p>
              </div>
            </div>

            {/* Error Message */}
            {addChildError && (
              <div className="mb-4 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive dark:text-red-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-destructive dark:text-red-300" />
                <span className="leading-snug">{addChildError}</span>
              </div>
            )}

            <form onSubmit={handleAddChild} className="space-y-4">
              {/* Lembaga */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Lembaga pondok santri
                </label>
                <select
                  value={addLembaga}
                  onChange={(e) => setAddLembaga(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-card text-foreground text-xs font-normal focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none transition-colors cursor-pointer"
                  required
                >
                  <option value="MTA">MTA — Manzhumah Takhoshush Al-Qur'an At-Tauhid</option>
                  <option value="SDITA">SDITA — SD Islam Tahfizh Al-Qur'an At-Tauhid</option>
                  <option value="SMPITA">SMPITA — SMP Islam Tahfizh Al-Qur'an At-Tauhid</option>
                  <option value="SMAITA">SMAITA — SMA Islam Tahfizh Al-Qur'an At-Tauhid</option>
                </select>
              </div>

              {/* NIS Santri */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Nomor induk santri (NIS) / ID santri
                </label>
                <input
                  type="text"
                  value={addNis}
                  onChange={(e) => setAddNis(e.target.value)}
                  placeholder="Contoh: 2627.03.0002 atau ID Santri / NIS"
                  required
                  className="w-full h-10 px-3 rounded-xl border border-border bg-card text-foreground text-xs font-normal placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none transition-colors"
                />
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Dapat dilihat pada kartu pelajar santri, rapor, atau slip iuran pondok.
                </p>
              </div>

              {/* Tanggal Lahir */}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Tanggal lahir santri
                </label>
                <input
                  type="date"
                  value={addDob}
                  onChange={(e) => setAddDob(e.target.value)}
                  required
                  className="w-full h-10 px-3 rounded-xl border border-border bg-card text-foreground text-xs font-normal focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none transition-colors cursor-pointer"
                />
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Kunci verifikasi rahasia demi keamanan dan privasi ananda.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddChildModal(false)}
                  disabled={addingChildLoading}
                  className="flex-1 h-10 px-4 rounded-xl border border-border bg-card text-foreground font-medium text-xs hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addingChildLoading}
                  className="flex-[2] h-10 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {addingChildLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                      <span>Memvalidasi...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Tautkan Santri Sekarang</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default OrtuDashboardPage;

