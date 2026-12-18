import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLembaga, LEMBAGA_LIST } from '@/contexts/LembagaContext';
import {
  UserCheck,
  AlertCircle,
  BookOpen,
  User,
  Home,
  Bell,
  Zap,
  ClipboardList,
  Megaphone,
  ChevronRight,
  Clock,
  Trophy,
  Medal,
  Award,
  Activity,
  Sparkles,
  ChevronLeft,
  Pencil,
  Heart,
  Star,
  Info,
  Calendar,
  Bot,
  Smartphone,
  FileText
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useSidebar } from '@/components/ui/sidebar';
import { useToast } from '@/components/ui/use-toast';
import { usePrompt } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { appConfig, slideConfig, SlideItem } from '@/config/menuConfig';
import { getHijri } from '@/utils/monicaShared';
import { useDashboardData } from '@/hooks/useDashboardData';
import { AdminDataService } from '@/services/adminDataService';
import { useStudentData } from '@/hooks/useStudentData';
// Pengumuman & hitung mundur beranda disimpan sebagai dokumen D1:
// `settings/holidayCountdown`, `settings/customAnnouncements/{ts}`, dan `holiday_tasks`.
import { ref, get, update } from '@/services/d1/rtdbShim';
import { sesiUjianApi } from '@/services/sipaksaApi';
import { cacheService } from '@/services/cacheService';
import { formatInstitution } from '@/lib/utils';
import {
  resolveHolidayWinnerRange,
  periodDaysInMonth,
  hariPeriodeTerhitung,
  tanggalHariIniWib,
} from '@/utils/holidayOverallMetrics';
import { useCanSeeTkta, useIsTktaAssigned } from '@/lib/lembagaVisibility';
import { profileHasStaffEvidence } from '@/lib/authRole';
import { id } from 'date-fns/locale';

const DAILY_QUOTES = [
  { text: 'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ طَرِيقًا إِلَى الْجَنَّةِ', source: 'HR. Muslim' },
  { text: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ', source: 'HR. Bukhari' },
  { text: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى', source: 'HR. Bukhari & Muslim' },
  { text: 'الطَّهُورُ شَطْرُ الإِيمَانِ وَالحَمْدُ لِلَّهِ تَمْلأُ الْمِيزَانَ', source: 'HR. Muslim' },
  { text: 'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ', source: 'HR. Bukhari & Muslim' },
];

const DAILY_QUOTES_TRANS = [
  'Siapa yang menempuh jalan untuk mencari ilmu, Allah mudahkan baginya jalan menuju surga.',
  'Sebaik-baik kalian adalah yang mempelajari Al-Quran dan mengajarkannya.',
  'Sesungguhnya setiap amalan tergantung pada niatnya.',
  'Bersuci adalah separuh dari iman, Alhamdulillah memenuhi timbangan.',
  'Amalan yang paling dicintai Allah adalah yang dilakukan secara terus-menerus meski sedikit.',
];

const ANNOUNCEMENT_PRESETS = [
  {
    name: 'Pengingat Murajaah (Hafalan)',
    theme: 'emerald',
    announcementTitle: 'Murajaah Hafalan',
    announcementText: `Assalamu'alaikum, Ayah/Bunda yang dirahmati Allah.\n\nRasa **"sudah cukup"** membuat hafalan lama mudah hilang.\nIngatkan ananda bahwa ==murajaah adalah kunci== menjaga apa yang sudah dihafal.\n\nSetiap selesai murajaah, mohon catat di iCentre – SiPAKSa sebagai bentuk tanggung jawab menjaga amanah hafalan.\n\nSemoga Allah jadikan ananda penjaga Al-Qur'an yang istiqomah.\nBaarokallahu 'Alaikum.`,
    fontStyle: 'serif',
    fontSize: 'md',
    textAlign: 'left',
    iconType: 'quran',
    runningTextActive: true,
    runningText: 'Jangan lupa mendampingi ananda murajaah minimal 1 juz setiap hari di rumah.',
    btnActive: true,
    btnLabel: 'Buka Catatan Hafalan',
    btnLink: '/students',
    btnTheme: 'yellow-solid'
  },
  {
    name: 'Hadits Hari Ini (Menuntut Ilmu)',
    theme: 'indigo',
    announcementTitle: 'Hadits Hari Ini',
    announcementText: `مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ طَرِيقًا إِلَى الْجَنَّةِ\n\n==Siapa yang menempuh jalan untuk mencari ilmu==, Allah mudahkan baginya jalan menuju surga.\n\n(HR. Muslim)`,
    fontStyle: 'serif',
    fontSize: 'md',
    textAlign: 'center',
    iconType: 'megaphone',
    runningTextActive: false,
    runningText: '',
    btnActive: false,
    btnLabel: '',
    btnLink: '',
    btnTheme: 'white-solid'
  },
  {
    name: 'Pengumuman Libur Santri',
    theme: 'sunset',
    announcementTitle: 'Libur Pondok',
    announcementText: `Assalamu'alaikum wr. wb.\n\nDiberitahukan kepada seluruh Wali Santri bahwa **Liburan Akhir Semester** dimulai tanggal **12 Juli 2026**.\n\nBeberapa maklumat selama liburan:\n- Santri wajib menjaga shalat berjamaah 5 waktu.\n- Tetap murajaah rutin di rumah.\n- Kembali ke pondok tepat waktu sesuai jadwal.\n\nJazakumullah khairan.`,
    fontStyle: 'sans',
    fontSize: 'md',
    textAlign: 'left',
    iconType: 'calendar',
    runningTextActive: true,
    runningText: 'Liburan santri dimulai 12 Juli 2026 || Mohon dampingi aktivitas ibadah ananda di rumah',
    btnActive: true,
    btnLabel: 'Pedoman Liburan',
    btnLink: '/pedoman',
    btnTheme: 'white-solid'
  },
  {
    name: 'Pembayaran Iuran Bulanan',
    theme: 'ocean',
    announcementTitle: 'Informasi Keuangan',
    announcementText: `Assalamu'alaikum wr. wb.\n\nKami mengimbau kepada Ayah/Bunda untuk melakukan pembayaran **Iuran Bulanan Santri** sebelum tanggal 10 setiap bulannya.\n\nKemudahan transfer dapat dilakukan melalui rekening resmi pondok.\nKonfirmasi pembayaran dapat diunggah melalui link konfirmasi infaq.\n\nSyukran wa Jazakumullah khairan.`,
    fontStyle: 'sans',
    fontSize: 'md',
    textAlign: 'left',
    iconType: 'info',
    runningTextActive: true,
    runningText: 'Batas pembayaran iuran bulanan adalah tanggal 10 setiap bulan',
    btnActive: true,
    btnLabel: 'Konfirmasi Infaq',
    btnLink: 'https://basri-infaq.web.app/',
    btnTheme: 'yellow-solid'
  },
  {
    name: 'Nasehat Kebersihan & Adab',
    theme: 'crimson',
    announcementTitle: 'Adab & Akhlak',
    announcementText: `**Pentingnya Menjaga Adab & Kebersihan**\n\nRasulullah SAW bersabda:\n==“Kebersihan itu sebagian dari iman.”== (HR. Muslim)\n\nMari kita biasakan ananda untuk:\n- Selalu membuang sampah pada tempatnya.\n- Berbicara santun kepada orang tua dan guru.\n- Merapikan tempat tidur setelah bangun tidur.`,
    fontStyle: 'serif',
    fontSize: 'md',
    textAlign: 'left',
    iconType: 'heart',
    runningTextActive: false,
    runningText: '',
    btnActive: false,
    btnLabel: '',
    btnLink: '',
    btnTheme: 'white-solid'
  }
];

const renderIcon = (type?: string) => {
  switch (type) {
    case 'quran':
      return <BookOpen className="w-3 h-3 animate-pulse" />;
    case 'heart':
      return <Heart className="w-3 h-3 animate-pulse" />;
    case 'star':
      return <Star className="w-3 h-3 animate-pulse" />;
    case 'info':
      return <Info className="w-3 h-3 animate-pulse" />;
    case 'warning':
      return <AlertCircle className="w-3 h-3 animate-pulse" />;
    case 'calendar':
      return <Calendar className="w-3 h-3 animate-pulse" />;
    case 'megaphone':
    default:
      return <Megaphone className="w-3 h-3 animate-pulse" />;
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
          activeStyles = { ...activeStyles, color: 'text-destructive dark:text-red-300' };
        } else if (token === '</red>') {
          activeStyles = { ...activeStyles, color: null };
        } else if (token === '<yellow>') {
          activeStyles = { ...activeStyles, color: 'text-amber-700 dark:text-amber-400' };
        } else if (token === '</yellow>') {
          activeStyles = { ...activeStyles, color: null };
        } else if (token === '<green>') {
          activeStyles = { ...activeStyles, color: 'text-primary' };
        } else if (token === '</green>') {
          activeStyles = { ...activeStyles, color: null };
        } else if (token === '<cyan>') {
          activeStyles = { ...activeStyles, color: 'text-sky-700 dark:text-sky-400' };
        } else if (token === '</cyan>') {
          activeStyles = { ...activeStyles, color: null };
        } else {
          textPieces.push({ text: token, styles: { ...activeStyles } });
        }
      }
      return textPieces.map((piece, pieceIdx) => {
        let element: React.ReactNode = piece.text;
        if (piece.styles.bold) {
          element = <strong key={pieceIdx} className="font-extrabold text-foreground">{element}</strong>;
        }
        if (piece.styles.italic) {
          element = <em key={pieceIdx} className="italic text-foreground/80">{element}</em>;
        }
        if (piece.styles.highlight) {
          element = <mark key={pieceIdx} className="bg-primary/15 text-emerald-800 dark:text-primary font-extrabold px-1 rounded select-all mx-0.5">{element}</mark>;
        }
        if (piece.styles.color) {
          element = <span key={pieceIdx} className={`${piece.styles.color} font-black`}>{element}</span>;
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

const getInitials = (name: string): string => {
  if (!name) return '??';
  const cleanName = name.replace(/[^a-zA-Z\s]/g, '').trim();
  const parts = cleanName.split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '??';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const HomePage = () => {
  const { currentUser, role, displayName, position, roles, positions, institution, linkedSantriId, linkedSantriIds } = useAuth();
  const { activeLembaga, activeLembagaInfo, canSwitchLembaga, filterByActiveLembaga } = useLembaga();
  const canSeeTkta = useCanSeeTkta();
  const isTktaAssigned = useIsTktaAssigned();
  const { toast } = useToast();
  const prompt = usePrompt();
  const navigate = useNavigate();
  const hijriDate = getHijri();

  const canEditCountdown = (() => {
    const checkString = (str: string | null | undefined) => {
      if (!str) return false;
      const s = str.toLowerCase();
      return (
        s.includes('admin') ||
        s.includes('super') ||
        s.includes('kepala') ||
        s.includes('sekolah') ||
        s.includes('kesiswaan') ||
        s.includes('kepsek') ||
        s.includes('kabid')
      );
    };

    if (checkString(role)) return true;
    if (checkString(position)) return true;
    if (roles && roles.some(r => checkString(r))) return true;
    if (positions && positions.some(p => checkString(p))) return true;

    return false;
  })();

  React.useEffect(() => {
    if (role === 'ortu') {
      const isStaff = profileHasStaffEvidence({ role, roles, position, positions });
      if (!isStaff) {
        navigate('/ortu-dashboard', { replace: true });
      }
    }
  }, [role, roles, position, positions, navigate]);
  const { setOpenMobile, setOpen, isMobile } = useSidebar();
  const { prayerTimes, weather, loading: dashboardLoading } = useDashboardData();
  const [currentSlide, setCurrentSlide] = React.useState(0);
  const [slides, setSlides] = React.useState<SlideItem[]>(slideConfig);
  const [quoteIdx] = React.useState(() => new Date().getDay() % DAILY_QUOTES.length);

  const { students, loading: loadingStudents } = useStudentData({ ignoreIsolation: true });
  const [sessions, setSessions] = React.useState<SesiUjian[]>([]);
  const [holidayTasks, setHolidayTasks] = React.useState<any>({});
  const [holidaySettings, setHolidaySettings] = React.useState<{ startDate?: string; endDate?: string } | null>(null);
  const [loadingExams, setLoadingExams] = React.useState(true);
  const [loadingTasks, setLoadingTasks] = React.useState(true);
  const [leaderboardSlide, setLeaderboardSlide] = React.useState(0);
  const [leaderboardPlay, setLeaderboardPlay] = React.useState(true);
  const [leaderboardProgress, setLeaderboardProgress] = React.useState(0);

  // Holiday Countdown State
  const [countdownConfig, setCountdownConfig] = React.useState<{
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
  } | null>(null);

  const [timeLeft, setTimeLeft] = React.useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isOver: boolean;
  } | null>(null);

  // Edit Countdown Modal State
  const [isEditCountdownOpen, setIsEditCountdownOpen] = React.useState(false);
  const [customPresets, setCustomPresets] = React.useState<any[]>([]);
  const [editLabel, setEditLabel] = React.useState('');
  const [editTargetDate, setEditTargetDate] = React.useState('');
  const [editActive, setEditActive] = React.useState(true);
  const [editMode, setEditMode] = React.useState<'countdown' | 'announcement'>('countdown');
  const [editAnnouncementTitle, setEditAnnouncementTitle] = React.useState('');
  const [editAnnouncementText, setEditAnnouncementText] = React.useState('');
  const [editTheme, setEditTheme] = React.useState<'indigo' | 'emerald' | 'sunset' | 'ocean' | 'crimson'>('indigo');
  const [editRunningTextActive, setEditRunningTextActive] = React.useState(false);
  const [editRunningText, setEditRunningText] = React.useState('');
  const [editFontStyle, setEditFontStyle] = React.useState<'serif' | 'sans' | 'mono'>('serif');
  const [editFontSize, setEditFontSize] = React.useState<'sm' | 'md' | 'lg'>('md');
  const [editTextAlign, setEditTextAlign] = React.useState<'left' | 'center' | 'right' | 'justify'>('left');
  const [editIconType, setEditIconType] = React.useState<'megaphone' | 'quran' | 'heart' | 'star' | 'info' | 'warning' | 'calendar'>('megaphone');
  const [editBtnActive, setEditBtnActive] = React.useState(false);
  const [editBtnLabel, setEditBtnLabel] = React.useState('');
  const [editBtnLink, setEditBtnLink] = React.useState('');
  const [editBtnTheme, setEditBtnTheme] = React.useState<'white-solid' | 'white-outline' | 'yellow-solid'>('white-solid');
  const [isSavingCountdown, setIsSavingCountdown] = React.useState(false);

  // OPTIMIZED: Fetch Countdown settings with caching
  React.useEffect(() => {
    const fetchCountdown = async () => {
      try {
        const val = await cacheService.getOrFetch('homepage_countdown', async () => {
          const snap = await get(ref(null, 'settings/holidayCountdown'));
          return snap.exists() ? snap.val() : null;
        }, 10 * 60 * 1000);

        if (val) {
          setCountdownConfig(val);
          setEditLabel(val.label || '');
          setEditTargetDate(val.targetDate || '');
          setEditActive(val.active !== false);
          setEditMode(val.mode || 'countdown');
          setEditAnnouncementTitle(val.announcementTitle || '');
          setEditAnnouncementText(val.announcementText || '');
          setEditTheme(val.theme || 'indigo');
          setEditRunningTextActive(!!val.runningTextActive);
          setEditRunningText(val.runningText || '');
          setEditFontStyle(val.fontStyle || 'serif');
          setEditFontSize(val.fontSize || 'md');
          setEditTextAlign(val.textAlign || 'left');
          setEditIconType(val.iconType || 'megaphone');
          setEditBtnActive(!!val.btnActive);
          setEditBtnLabel(val.btnLabel || '');
          setEditBtnLink(val.btnLink || '');
          setEditBtnTheme(val.btnTheme || 'white-solid');
        } else {
          const defaultVal = {
            targetDate: '2026-07-12T08:00:00+07:00',
            label: 'Kembali Ke Pondok Pesantren',
            active: true,
            mode: 'countdown' as const,
            announcementTitle: 'Hadits Hari Ini',
            announcementText: 'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ طَرِيقًا إِلَى الْجَنَّةِ\n\nSiapa yang menempuh jalan untuk mencari ilmu, Allah mudahkan baginya jalan menuju surga. (HR. Muslim)',
            theme: 'indigo' as const,
            runningTextActive: false,
            runningText: '',
            fontStyle: 'serif' as const,
            fontSize: 'md' as const,
            textAlign: 'center' as const,
            iconType: 'megaphone' as const,
            btnActive: false,
            btnLabel: '',
            btnLink: '',
            btnTheme: 'white-solid' as const
          };
          setCountdownConfig(defaultVal);
          setEditLabel(defaultVal.label);
          setEditTargetDate(defaultVal.targetDate);
          setEditActive(defaultVal.active);
          setEditMode(defaultVal.mode);
          setEditAnnouncementTitle(defaultVal.announcementTitle);
          setEditAnnouncementText(defaultVal.announcementText);
          setEditTheme(defaultVal.theme);
          setEditRunningTextActive(defaultVal.runningTextActive);
          setEditRunningText(defaultVal.runningText);
          setEditFontStyle(defaultVal.fontStyle);
          setEditFontSize(defaultVal.fontSize);
          setEditTextAlign(defaultVal.textAlign);
          setEditIconType(defaultVal.iconType);
          setEditBtnActive(defaultVal.btnActive);
          setEditBtnLabel(defaultVal.btnLabel);
          setEditBtnLink(defaultVal.btnLink);
          setEditBtnTheme(defaultVal.btnTheme);
        }
      } catch (err) {
        console.error('Error fetching countdown:', err);
      }
    };
    fetchCountdown();
  }, []);

  // OPTIMIZED: Custom presets - one-time fetch (jarang berubah)
  React.useEffect(() => {
    get(ref(null, 'settings/customAnnouncements')).then(snap => {
      if (snap.exists()) {
        setCustomPresets(Object.values(snap.val()) as any[]);
      } else {
        setCustomPresets([]);
      }
    });
  }, []);

  // Countdown Ticking
  React.useEffect(() => {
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

  // Save Countdown Configuration
  const handleSaveCountdown = async () => {
    if (editMode === 'countdown') {
      if (!editLabel.trim() || !editTargetDate) {
        toast({ title: 'Gagal Menyimpan', description: 'Label dan tanggal target harus diisi.', variant: 'destructive' });
        return;
      }
    } else {
      if (!editAnnouncementTitle.trim() || !editAnnouncementText.trim()) {
        toast({ title: 'Gagal Menyimpan', description: 'Judul dan isi pengumuman harus diisi.', variant: 'destructive' });
        return;
      }
    }

    try {
      setIsSavingCountdown(true);
      await update(ref(null), {
        'settings/holidayCountdown': {
          targetDate: editTargetDate,
          label: editLabel.trim(),
          active: editActive,
          mode: editMode,
          announcementTitle: editAnnouncementTitle.trim(),
          announcementText: editAnnouncementText.trim(),
          theme: editTheme,
          runningTextActive: editRunningTextActive,
          runningText: editRunningText.trim(),
          fontStyle: editFontStyle,
          fontSize: editFontSize,
          textAlign: editTextAlign,
          iconType: editIconType,
          btnActive: editBtnActive,
          btnLabel: editBtnLabel.trim(),
          btnLink: editBtnLink.trim(),
          btnTheme: editBtnTheme
        }
      });
      cacheService.clear('homepage_countdown');
      toast({ title: 'Berhasil Diperbarui', description: 'Pengaturan papan informasi berhasil disimpan.', variant: 'default' });
      setIsEditCountdownOpen(false);
    } catch (err) {
      toast({ title: 'Gagal Menyimpan', description: 'Gagal menulis ke database.', variant: 'destructive' });
    } finally {
      setIsSavingCountdown(false);
    }
  };

  const currentYearMonth = React.useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  React.useEffect(() => {
    get(ref(null, 'settings/holiday_tasks'))
      .then(snap => {
        if (snap.exists()) setHolidaySettings(snap.val());
      })
      .catch(() => {});
  }, []);

  const leaderboardSlides = React.useMemo(() => [
    // TKTA hanya ditampilkan untuk staf TKTA & admin
    ...(canSeeTkta ? [
      { title: 'Total Hafalan TK (TKTA)', key: 'tkta_total' },
      { title: 'Ujian Semester 2 TK (TKTA)', key: 'tkta_sem2' },
    ] : []),
    { title: 'Total Hafalan SD (SDITA)', key: 'sdita_total' },
    { title: 'Ujian Semester 2 SD (SDITA)', key: 'sdita_sem2' },
    { title: 'Total Hafalan SMP (SMPITA)', key: 'smpita_total' },
    { title: 'Ujian Semester 2 SMP (SMPITA)', key: 'smpita_sem2' },
    { title: 'Total Hafalan SMA/MA (SMAITA)', key: 'sma_total' },
    { title: 'Ujian Semester 2 SMA/MA (SMAITA)', key: 'sma_sem2' },
    { title: 'Total Hafalan MTA', key: 'mta_total' },
    { title: 'Ujian Semester 2 MTA', key: 'mta_sem2' },
    { title: 'Pantau Giat Santri Teraktif', key: 'giat' }
  ], [canSeeTkta]);

  // Auto-set leaderboard slide to the user's active lembaga on mount and lembaga change
  React.useEffect(() => {
    const offset = canSeeTkta ? 2 : 0;
    const lembagaSlideMap: Record<string, number> = {
      TKTA: 0,
      SDITA: 0 + offset,
      SMPITA: 2 + offset,
      SMAITA: 4 + offset,
      MTA: 6 + offset,
      // Staf TKTA langsung mulai di slide TKTA; pengguna lain tetap di SDITA.
      ALL: isTktaAssigned ? 0 : offset,
    };
    const targetSlide = lembagaSlideMap[activeLembaga] ?? offset;
    setLeaderboardSlide(targetSlide);
  }, [activeLembaga, canSeeTkta, isTktaAssigned]);

  React.useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await cacheService.getOrFetch('homepage_exams', async () => {
          const rows = await sesiUjianApi.list({ limit: 10000, include_soal: false });
          return rows || [];
        }, 5 * 60 * 1000);

        if (data) {
          const list: SesiUjian[] = (data as any[])
            .map((val: any) => ({ ...val }))
            .filter(s => s.status === 'selesai' && s.keterangan === 'lulus');
          setSessions(list);
        } else {
          setSessions([]);
        }
      } catch (error) {
        console.error('Error fetching exams:', error);
      } finally {
        setLoadingExams(false);
      }
    };
    fetchExams();
  }, []);

  React.useEffect(() => {
    const fetchTasks = async () => {
      try {
        const data = await cacheService.getOrFetch('homepage_tasks', async () => {
          const snap = await get(ref(null, 'holiday_tasks'));
          return snap.exists() ? snap.val() : null;
        }, 5 * 60 * 1000);

        if (data) {
          setHolidayTasks(data);
        } else {
          setHolidayTasks({});
        }
      } catch (error) {
        console.error('Error fetching holiday tasks:', error);
      } finally {
        setLoadingTasks(false);
      }
    };
    fetchTasks();
  }, []);

  React.useEffect(() => {
    if (!leaderboardPlay) { setLeaderboardProgress(0); return; }
    const DURATION = 10000;
    const STEP = 100;
    let elapsed = 0;
    const interval = setInterval(() => {
      elapsed += STEP;
      setLeaderboardProgress(Math.min((elapsed / DURATION) * 100, 100));
      if (elapsed >= DURATION) {
        elapsed = 0;
        setLeaderboardProgress(0);
        setLeaderboardSlide(prev => (prev + 1) % leaderboardSlides.length);
      }
    }, STEP);
    return () => clearInterval(interval);
  }, [leaderboardPlay, leaderboardSlides.length]);

  const totalHafalanLeaderboards = React.useMemo(() => {
    const tk: any[] = [];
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
      if (inst === 'TKTA') tk.push(val);
      else if (inst === 'SDITA') sd.push(val);
      else if (inst === 'SMPITA') smp.push(val);
      else if (inst === 'SMAITA') sma.push(val);
      else if (inst === 'MTA') mta.push(val);
    });
    const sortFn = (a: any, b: any) => b.totalHafalan - a.totalHafalan;
    return {
      TKTA: tk.sort(sortFn).slice(0, 5),
      SDITA: sd.sort(sortFn).slice(0, 5),
      SMPITA: smp.sort(sortFn).slice(0, 5),
      SMAITA: sma.sort(sortFn).slice(0, 5),
      MTA: mta.sort(sortFn).slice(0, 5)
    };
  }, [students]);

  const semester2Leaderboards = React.useMemo(() => {
    const startSem2 = new Date('2026-01-01T00:00:00Z').getTime();
    const endSem2 = new Date('2026-06-30T23:59:59Z').getTime();
    const studentExamCounts: Record<string, number> = {};
    sessions.forEach(s => {
      const examTime = new Date(s.locked_at).getTime();
      if (examTime >= startSem2 && examTime <= endSem2) {
        studentExamCounts[s.santri_id] = (studentExamCounts[s.santri_id] || 0) + 1;
      }
    });
    const tk: any[] = [];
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
      if (inst === 'TKTA') tk.push(val);
      else if (inst === 'SDITA') sd.push(val);
      else if (inst === 'SMPITA') smp.push(val);
      else if (inst === 'SMAITA') sma.push(val);
      else if (inst === 'MTA') mta.push(val);
    });
    const sortFn = (a: any, b: any) => b.examCount - a.examCount;
    return {
      TKTA: tk.sort(sortFn).slice(0, 5),
      SDITA: sd.sort(sortFn).slice(0, 5),
      SMPITA: smp.sort(sortFn).slice(0, 5),
      SMAITA: sma.sort(sortFn).slice(0, 5),
      MTA: mta.sort(sortFn).slice(0, 5)
    };
  }, [students, sessions]);

  const giatSantriLeaderboard = React.useMemo(() => {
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
      .slice(0, 5);
  }, [students, holidayTasks, currentYearMonth, holidaySettings]);

  React.useEffect(() => {
    const unsubscribe = AdminDataService.subscribeToSlides((firebaseSlides) => {
      const activeSlides = firebaseSlides.filter(s => s.isActive && s.image && !s.image.includes('unsplash.com') && !s.image.includes('placeholder'));
      setSlides(activeSlides.map(s => ({
        image: s.image,
        title: s.title,
        desc: s.desc
      })));
    });
    return () => unsubscribe();
  }, []);

  React.useEffect(() => {
    if (slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [slides.length]);
  
  const prayerList = [
    { label: 'Subuh', time: prayerTimes?.Fajr || '--:--', emoji: '🌙' },
    { label: 'Dzuhur', time: prayerTimes?.Dhuhr || '--:--', emoji: '☀️' },
    { label: 'Ashar', time: prayerTimes?.Asr || '--:--', emoji: '🌤️' },
    { label: 'Maghrib', time: prayerTimes?.Maghrib || '--:--', emoji: '🌅' },
    { label: "Isya'", time: prayerTimes?.Isha || '--:--', emoji: '🌃' },
  ];

  // Detect next prayer
  const getNextPrayerIdx = () => {
    if (!prayerTimes) return -1;
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const toMins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const times = [prayerTimes.Fajr, prayerTimes.Dhuhr, prayerTimes.Asr, prayerTimes.Maghrib, prayerTimes.Isha];
    for (let i = 0; i < times.length; i++) {
      if (toMins(times[i]) > nowMins) return i;
    }
    return 0; // wrap to Subuh next day
  };
  const nextPrayerIdx = getNextPrayerIdx();

  const isSuperAdmin = role === 'super_admin';
  const isAdmin = role === 'admin' || isSuperAdmin;
  const isKepalaSekolah = role === 'kepala_sekolah' || isAdmin;
  const isKesiswaan = role === 'kesiswaan' || isAdmin;
  const isTU = (role || '').toLowerCase() === 'tu' || 
               (role || '').toLowerCase().includes('tata_usaha') || 
               (role || '').toLowerCase().includes('tata usaha') || 
               (position || '').toLowerCase().includes('tu') || 
               (position || '').toLowerCase().includes('tata usaha') || 
               (roles || []).some(r => (r || '').toLowerCase().includes('tu') || (r || '').toLowerCase().includes('tata_usaha') || (r || '').toLowerCase().includes('tata usaha')) || 
               (positions || []).some(p => (p || '').toLowerCase().includes('tu') || (p || '').toLowerCase().includes('tata usaha')) || 
               isKepalaSekolah;
  const isGuru = role === 'guru' || role === 'guru_tahfidz' || (position || '').toLowerCase().includes('guru') || (roles || []).some(r => (r || '').toLowerCase().includes('guru')) || isAdmin;
  // isTahfidz: deteksi eksplisit guru tahfizh — TIDAK menyertakan isGuru/isAdmin agar tidak terlalu lebar
  // (isGuru mencakup semua guru termasuk guru mapel biasa yang bukan tahfizh)
  const isTahfidz = role === 'guru_tahfidz' ||
    role === 'guru_tahfizh' ||
    (position || '').toLowerCase().includes('tahfizh') ||
    (position || '').toLowerCase().includes('tahfidz') ||
    (position || '').toLowerCase().includes('halaqah') ||
    (position || '').toLowerCase().includes('musyrif') ||
    (roles || []).some(r => (r || '').toLowerCase().includes('tahfidz') || (r || '').toLowerCase().includes('tahfizh')) ||
    (positions || []).some(p => (p || '').toLowerCase().includes('tahfidz') || (p || '').toLowerCase().includes('tahfizh') || (p || '').toLowerCase().includes('halaqah') || (p || '').toLowerCase().includes('musyrif'));

  // Bukti staf menentukan tampilnya elemen khusus guru. Akun Google tanpa tautan
  // santri maupun jabatan (role 'user') tidak boleh melihat badge lembaga atau
  // pintasan ujian/halaqah hanya karena role-nya bukan 'ortu'.
  const hasStaffEvidence = profileHasStaffEvidence({ role, roles, position, positions });

  // Guru Tahfizh SDITA — shortcut ujian disembunyikan (halaman tetap bisa diblokir via menu permissions)
  const isGuruTahfidzSDITA = isTahfidz && !isAdmin && (institution || '').toUpperCase() === 'SDITA';

  const isPenguji = role === 'penguji' || 
                    (position || '').toLowerCase().includes('penguji') || 
                    (roles || []).some(r => (r || '').toLowerCase().includes('penguji')) || 
                    (positions || []).some(p => (p || '').toLowerCase().includes('penguji'));

  return (
    <div className="space-y-6 pb-12">
      {/* Personalized Greeting Header */}
      <div className="bg-gradient-to-br from-emerald-600 to-teal-700 px-6 py-8 shadow-inner overflow-hidden relative">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-48 h-48 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-emerald-400/10 rounded-full blur-2xl" />
        
        <div className="relative z-10 flex flex-col gap-6">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <p className="text-emerald-100 font-medium text-xs mb-1 uppercase tracking-widest">{appConfig.greeting}</p>
              <h2 className="text-2xl font-black text-white tracking-tight leading-tight">
                {role === 'ortu' ? (displayName || 'Wali Santri') : (displayName || 'Pengguna')}
              </h2>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                <p className="text-white text-[11px] font-bold tracking-wide">
                  {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/minggu/i, 'Ahad')}
                </p>
                <span className="text-emerald-300/60 text-[10px]">|</span>
                <p className="text-emerald-100/90 text-[10px] font-semibold">
                  {hijriDate || '...'}
                </p>
              </div>
              {/* Lembaga Badge — hanya tampil untuk Guru/Staf, bukan Ortu */}
              {hasStaffEvidence && (
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur-md border border-white/20 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">
                    🏫 {activeLembagaInfo.shortName === 'Semua Lembaga' ? 'Semua Lembaga' : activeLembagaInfo.fullName}
                  </span>
                  {canSwitchLembaga && (
                    <span className="text-emerald-200/70 text-[9px] font-semibold">• dapat beralih lembaga</span>
                  )}
                </div>
              )}
            </div>

            {!dashboardLoading && weather && (
              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-2.5 flex flex-col items-center gap-0.5 min-w-[70px]">
                <img src="/assets/3d/3d-weather.png" alt="Weather" className="w-8 h-8 object-contain" />
                <span className="text-white text-sm font-black">{weather.temp}°C</span>
                <span className="text-emerald-100 text-[8px] font-bold uppercase tracking-tighter">{weather.condition}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="px-5 space-y-4 mt-[-28px] relative z-20">
        {/* Prayer Strip — with next prayer highlight */}
        <div className="grid grid-cols-5 gap-1.5 bg-card p-2.5 rounded-2xl shadow-sm border border-border/70">
          {prayerList.map((p, i) => (
            <div key={i} className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition-all ${
              i === nextPrayerIdx ? 'bg-primary/10 ring-1 ring-primary/30' : ''
            }`}>
              <span className="text-xs">{p.emoji}</span>
              <span className="text-[6px] font-black text-muted-foreground uppercase tracking-widest">{p.label}</span>
              <span className={`text-[9px] font-black tabular-nums ${
                i === nextPrayerIdx ? 'text-primary' : 'text-foreground'
              }`}>{p.time}</span>
              {i === nextPrayerIdx && (
                <span className="text-[5px] font-black text-primary uppercase tracking-widest mt-0.5">Berikutnya</span>
              )}
            </div>
          ))}
        </div>

        {/* Akses Menu Terpusat di Sidebar */}
        <div className="bg-card rounded-3xl p-4 sm:p-5 shadow-sm relative overflow-hidden border border-border/70 flex items-center justify-between gap-3">
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-black text-foreground tracking-wide truncate">
                Menu & Akses Fitur di Sidebar
              </h4>
              <p className="text-[10px] sm:text-[11px] text-muted-foreground font-medium line-clamp-1">
                Kini tersusun bersih dalam petak kartu 3 kolom di sidebar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isMobile) {
                setOpenMobile(true);
              } else {
                setOpen(true);
              }
            }}
            className="relative z-10 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black shadow-sm active:scale-95 transition-all shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <span>Buka Menu</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* PINTASAN UTAMA GURU TAHFIZH & PENGUJI (Akses Cepat Mobile) */}
        {hasStaffEvidence && !isGuruTahfidzSDITA && (
          <div className="bg-card rounded-3xl p-4 sm:p-5 shadow-sm relative overflow-hidden border border-border/70">
            {/* Ambient background glow */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10 space-y-3.5">
              {/* Card Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-foreground tracking-wide flex items-center gap-1.5">
                      Pintasan Khusus Guru Tahfizh & Penguji
                    </h3>
                    <p className="text-[10px] text-muted-foreground font-medium">
                      Akses cepat pelaksanaan & rekap ujian santri via HP
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 bg-muted border border-border px-2 py-0.5 rounded-full text-[9px] font-bold text-muted-foreground shrink-0">
                  <Smartphone className="w-3 h-3" /> Ramah HP
                </span>
              </div>

              {/* Main Primary Hero Button - Mulai Ujian Tahfizh */}
              <button
                onClick={() => navigate('/bank-soal')}
                className="w-full group bg-primary hover:bg-primary/90 text-primary-foreground rounded-2xl p-3.5 sm:p-4 shadow-sm flex items-center justify-between transition-all duration-300 active:scale-[0.98] cursor-pointer"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-11 h-11 rounded-xl bg-primary-foreground/15 flex items-center justify-center text-primary-foreground shrink-0 group-hover:scale-110 transition-transform">
                    <ClipboardList className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-base sm:text-lg font-black text-primary-foreground tracking-tight">Mulai Ujian Tahfizh</span>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-full bg-primary-foreground/15 flex items-center justify-center shrink-0 group-hover:translate-x-1 transition-transform ml-2">
                  <ChevronRight className="w-5 h-5 text-primary-foreground" />
                </div>
              </button>

              {/* 3 Secondary Action Buttons Grid */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => navigate('/hasil-ujian')}
                  className="bg-muted/60 hover:bg-muted active:scale-95 transition-all border border-border/60 rounded-2xl p-2.5 flex flex-col items-center text-center gap-1.5 group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <FileText className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] sm:text-xs font-black text-foreground leading-tight">Hasil Ujian</span>
                  <span className="text-[8px] text-muted-foreground font-medium">Rekap Nilai</span>
                </button>

                <button
                  onClick={() => navigate('/halaqah-saya')}
                  className="bg-muted/60 hover:bg-muted active:scale-95 transition-all border border-border/60 rounded-2xl p-2.5 flex flex-col items-center text-center gap-1.5 group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] sm:text-xs font-black text-foreground leading-tight">Halaqah Saya</span>
                  <span className="text-[8px] text-muted-foreground font-medium">Santri & Mutabaah</span>
                </button>

                <button
                  onClick={() => navigate('/bank-soal-guide/hp')}
                  className="bg-muted/60 hover:bg-muted active:scale-95 transition-all border border-border/60 rounded-2xl p-2.5 flex flex-col items-center text-center gap-1.5 group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] sm:text-xs font-black text-foreground leading-tight">Panduan HP</span>
                  <span className="text-[8px] text-muted-foreground font-medium">Tips Menguji</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Papan Informasi Dinamis (Dual-Mode: Countdown & Announcement) */}
        {countdownConfig && countdownConfig.active && (
          <div className="bg-card rounded-[2rem] p-4 sm:p-5 shadow-sm relative overflow-hidden border border-border/70">
            <div className={`absolute inset-x-0 top-0 h-1 ${
              (() => {
                switch (countdownConfig.theme) {
                  case 'emerald': return 'bg-emerald-500';
                  case 'sunset': return 'bg-amber-500';
                  case 'ocean': return 'bg-sky-500';
                  case 'crimson': return 'bg-rose-500';
                  case 'indigo':
                  default: return 'bg-primary';
                }
              })()
            }`} />
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />
            
            <div className="relative z-10">
              {/* Header: Badge & Atur Target */}
              <div className="flex items-center justify-between gap-2 mb-3 w-full">
                <span className="inline-flex items-center gap-1 bg-muted px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border border-border text-muted-foreground shrink-0">
                  {countdownConfig.mode === 'countdown' && timeLeft && !timeLeft.isOver ? (
                    <>
                      <Clock className="w-3 h-3 animate-pulse" /> Hitung Mundur
                    </>
                  ) : (
                    <>
                      {renderIcon(countdownConfig.iconType)} <span className="ml-1">{countdownConfig.announcementTitle || 'Hadits Hari Ini'}</span>
                    </>
                  )}
                </span>
                
                {canEditCountdown && (
                  <button
                    onClick={() => setIsEditCountdownOpen(true)}
                    className="inline-flex items-center gap-1 bg-primary/10 hover:bg-primary/15 text-emerald-800 dark:text-primary border border-primary/20 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider transition-all active:scale-95 cursor-pointer font-extrabold shrink-0"
                    title="Atur Papan Informasi"
                  >
                    <Pencil className="w-2.5 h-2.5" /> Atur Papan
                  </button>
                )}
              </div>

              {/* Main Content Area */}
              {countdownConfig.mode === 'countdown' && timeLeft && !timeLeft.isOver ? (
                /* ──────────────── MODE A: COUNTDOWN ──────────────── */
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-center sm:text-left flex-1">
                    <h3 className="text-sm md:text-base font-black tracking-tight leading-tight text-foreground">{countdownConfig.label}</h3>
                    <p className="text-[10px] text-muted-foreground font-bold mt-1 uppercase tracking-wide">
                      Target Kembali: {new Date(countdownConfig.targetDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB
                    </p>
                  </div>

                  {/* Countdown Grid */}
                  <div className="grid grid-cols-4 gap-2 text-center select-none shrink-0 w-full sm:w-auto mt-2 sm:mt-0">
                    {[
                      { val: timeLeft.days, label: 'Hari' },
                      { val: timeLeft.hours, label: 'Jam' },
                      { val: timeLeft.minutes, label: 'Menit' },
                      { val: timeLeft.seconds, label: 'Detik' },
                    ].map((unit, idx) => (
                      <div key={idx} className="bg-muted/60 border border-border rounded-2xl py-2 px-1 flex flex-col justify-center min-w-[50px] sm:min-w-[58px]">
                        <span className="text-base sm:text-lg font-black tracking-tight leading-none tabular-nums text-foreground">
                          {String(unit.val).padStart(2, '0')}
                        </span>
                        <span className="text-[6px] font-black uppercase tracking-widest text-muted-foreground mt-1">
                          {unit.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* ──────────────── MODE B: ANNOUNCEMENT / HADITH ──────────────── */
                <div className="py-2 text-center sm:text-left">
                  <div className="relative inline-block w-full">
                    {/* Large Quote Icon Watermark */}
                    <span aria-hidden="true" className="absolute -top-6 -left-3 text-foreground/5 text-7xl font-serif select-none pointer-events-none">“</span>
                    
                    <div 
                      className={`text-foreground leading-relaxed tracking-wide space-y-1.5 ${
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
                            case 'sm': return 'text-[11px] sm:text-xs';
                            case 'lg': return 'text-sm sm:text-base';
                            case 'md':
                            default: return 'text-xs sm:text-sm';
                          }
                        })()
                      } ${
                        (() => {
                          switch (countdownConfig.fontStyle) {
                            case 'sans': return 'font-sans font-bold';
                            case 'mono': return 'font-mono';
                            case 'serif':
                            default: return 'font-serif font-extrabold';
                          }
                        })()
                      }`}
                      style={{ 
                        fontFamily: countdownConfig.fontStyle === 'sans' ? 'inherit' : countdownConfig.fontStyle === 'mono' ? 'Courier New, Courier, monospace' : 'Georgia, serif'
                      }}
                    >
                      {parseAnnouncementText(countdownConfig.announcementText || '')}
                    </div>

                    {/* Preview CTA Button */}
                    {countdownConfig.btnActive && countdownConfig.btnLabel && (
                      <div className={`mt-4 flex ${
                        countdownConfig.textAlign === 'left' ? 'justify-start' : 
                        countdownConfig.textAlign === 'right' ? 'justify-end' : 'justify-center'
                      }`}>
                        <button
                          disabled
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm opacity-80 cursor-default ${
                            (() => {
                              switch (countdownConfig.btnTheme) {
                                case 'white-outline': return 'border border-border text-foreground bg-transparent';
                                case 'yellow-solid': return 'bg-primary text-primary-foreground';
                                case 'white-solid':
                                default: return 'bg-primary text-primary-foreground';
                              }
                            })()
                          }`}
                        >
                          {countdownConfig.btnLabel}
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Running Text Bar (Teks Berjalan) */}
              {countdownConfig.runningTextActive && countdownConfig.runningText && (() => {
                const infoItems = countdownConfig.runningText
                  .split(/\n|\/\/|\s*\|\s*/)
                  .map(t => t.trim())
                  .filter(Boolean);
                
                return (
                  <div className="w-full overflow-hidden bg-muted/60 py-1.5 px-3 rounded-2xl mt-4 flex items-center border border-border relative">
                    <span className="bg-primary/10 text-emerald-800 dark:text-primary text-[7px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-wider shrink-0 mr-3 z-10 flex items-center gap-1 font-extrabold border border-primary/20">
                      <span className="w-1.5 h-1.5 bg-primary rounded-full animate-ping" /> Info
                    </span>
                    <div className="overflow-hidden w-full relative">
                      <div className="animate-marquee-scroll text-[10px] font-bold text-foreground/80 shrink-0">
                        {[1, 2].map((loopIdx) => (
                          <React.Fragment key={loopIdx}>
                            {infoItems.map((item, idx) => (
                              <span key={idx} className="inline-flex items-center shrink-0 select-none pr-8">
                                <span>{item}</span>
                                <span aria-hidden="true" className="ml-8 text-muted-foreground/50 text-[11px] font-black select-none">✦</span>
                              </span>
                            ))}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Fallback Alert for Admin/Staff when Countdown is Hidden/Inactive */}
        {canEditCountdown && (!countdownConfig || !countdownConfig.active) && (
          <div className="bg-slate-50 border border-slate-200 dark:bg-slate-900 dark:border-slate-800 rounded-3xl p-4 flex items-center justify-between gap-4 shadow-inner">
            <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
              <span className="text-xl">🔕</span>
              <div className="text-left">
                <p className="text-xs font-bold leading-tight text-slate-800 dark:text-slate-100">Papan Informasi Dinonaktifkan</p>
                <p className="text-[10px] text-slate-600 dark:text-slate-300 font-semibold mt-0.5">Wali santri tidak dapat melihat pengumuman saat ini.</p>
              </div>
            </div>
            <button
              onClick={() => setIsEditCountdownOpen(true)}
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white dark:bg-slate-700 dark:hover:bg-slate-600 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm transition-colors active:scale-95 cursor-pointer shrink-0"
            >
              <Pencil className="w-3 h-3 text-slate-600 dark:text-slate-300" /> Aktifkan Papan
            </button>
          </div>
        )}

        {/* Dynamic Banner Slider */}
        {slides.length > 0 && (
          <div className="relative aspect-video rounded-3xl overflow-hidden shadow-lg border border-emerald-100 dark:border-emerald-800 group">
            {slides.map((slide, idx) => (
              <div
                key={idx}
                className={`absolute inset-0 transition-all duration-1000 ease-in-out ${idx === currentSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105'}`}
              >
                <img src={slide.image} alt={slide.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-transparent to-transparent z-20" />
                <div className="absolute bottom-0 left-0 right-0 p-4 z-30">
                  <span className="inline-block bg-emerald-500 text-[7px] text-white font-black px-2 py-0.5 rounded-full mb-1 tracking-widest uppercase">Update Terbaru</span>
                  <h3 className="text-white text-xs font-black mb-0.5">{slide.title}</h3>
                  <p className="text-emerald-100/70 text-[9px] line-clamp-1 leading-tight">{slide.desc}</p>
                </div>
              </div>
            ))}
            {slides.length > 1 && (
              <div className="absolute bottom-3 right-4 flex gap-1">
                {slides.map((_, i) => (
                  <div key={i} className={`h-1 rounded-full transition-all duration-300 ${i === currentSlide ? 'w-4 bg-emerald-400' : 'w-1 bg-white/30'}`} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Daily Hadith / Quote Widget has been merged into Papan Informasi Dinamis */}

        {/* Real-time Leaderboard TV Widget */}
        <div className="bg-card rounded-3xl overflow-hidden shadow-sm border border-border/70 relative">
          {/* Background glow */}
          <div className="absolute top-[-30%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[80px] pointer-events-none" />
          <div className="absolute bottom-[-30%] right-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[80px] pointer-events-none" />

          {/* Auto-play progress bar */}
          {leaderboardPlay && (
            <div className="w-full bg-muted h-1 relative overflow-hidden">
              <div
                className="h-full bg-primary transition-none"
                style={{ width: `${leaderboardProgress}%` }}
              />
            </div>
          )}

          {/* Header */}
          <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-border z-10 relative">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Trophy className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="text-[10px] font-black text-foreground tracking-widest uppercase flex items-center gap-2">
                  Leaderboard Real-Time
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                  </span>
                </h3>
                <span className="text-[9px] bg-primary/10 text-emerald-800 dark:text-primary font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider border border-primary/20">
                  {leaderboardSlides[leaderboardSlide].title}
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/leaderboard-tv')}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-[9px] uppercase tracking-wider px-3 py-1.5 rounded-xl shadow-sm transition-all flex items-center gap-1 active:scale-95"
            >
              <Medal size={10} className="stroke-[2.5]" />
              <span>Leaderboard</span>
            </button>
          </div>

          {/* Content area */}
          <div className="p-4 z-10 relative">
            {loadingStudents || loadingExams || loadingTasks ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent"></div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest animate-pulse">Memuat data...</span>
              </div>
            ) : (() => {
              const currentSlideKey = leaderboardSlides[leaderboardSlide].key;
              let listToRender: any[] = [];
              let isGiat = false;

              if (currentSlideKey === 'tkta_total') listToRender = totalHafalanLeaderboards.TKTA;
              else if (currentSlideKey === 'tkta_sem2') listToRender = semester2Leaderboards.TKTA;
              else if (currentSlideKey === 'sdita_total') listToRender = totalHafalanLeaderboards.SDITA;
              else if (currentSlideKey === 'sdita_sem2') listToRender = semester2Leaderboards.SDITA;
              else if (currentSlideKey === 'smpita_total') listToRender = totalHafalanLeaderboards.SMPITA;
              else if (currentSlideKey === 'smpita_sem2') listToRender = semester2Leaderboards.SMPITA;
              else if (currentSlideKey === 'sma_total') listToRender = totalHafalanLeaderboards.SMAITA;
              else if (currentSlideKey === 'sma_sem2') listToRender = semester2Leaderboards.SMAITA;
              else if (currentSlideKey === 'mta_total') listToRender = totalHafalanLeaderboards.MTA;
              else if (currentSlideKey === 'mta_sem2') listToRender = semester2Leaderboards.MTA;
              else { listToRender = giatSantriLeaderboard; isGiat = true; }

              const getValue = (item: any) => isGiat ? (item.score || 0) : (item.totalHafalan || item.examCount || 0);
              const valueUnit = isGiat ? '%' : currentSlideKey.includes('sem2') ? ' Ujian' : ' Juz';
              const valueLabel = isGiat ? 'Skor' : currentSlideKey.includes('sem2') ? 'Lulus Ujian' : 'Juz';

              if (listToRender.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                    <Trophy className="h-10 w-10 text-muted-foreground/40" />
                    <p className="text-xs text-muted-foreground font-medium">Belum ada data prestasi.</p>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  {/* Podium Top 3 */}
                  <div className="flex items-end justify-center gap-3 pt-4 pb-2">

                    {/* 2nd Place */}
                    {listToRender[1] && (
                      <div className="flex flex-col items-center w-24">
                        <div className="relative mb-1.5">
                          <div className="w-12 h-12 rounded-full bg-muted border-2 border-border flex items-center justify-center">
                            <span className="text-[11px] font-black text-foreground">{getInitials(listToRender[1].nama)}</span>
                          </div>
                          <span className="absolute -top-1.5 -right-1 bg-muted-foreground text-background font-black text-[8px] h-4 w-4 rounded-full flex items-center justify-center border border-card">2</span>
                        </div>
                        <p className="font-black text-[10px] text-foreground text-center truncate w-full">{listToRender[1].nama}</p>
                        <p className="text-[8px] font-bold text-muted-foreground uppercase text-center">Kl. {listToRender[1].kelas}</p>
                        <div className="w-full bg-muted border-t-2 border-border h-16 rounded-t-lg mt-2 flex flex-col items-center justify-center">
                          <span className="text-base font-black text-foreground font-mono">{getValue(listToRender[1])}</span>
                          <span className="text-[8px] font-bold text-muted-foreground">{valueLabel}</span>
                        </div>
                      </div>
                    )}

                    {/* 1st Place */}
                    {listToRender[0] && (
                      <div className="flex flex-col items-center w-28 -translate-y-3">
                        <div className="relative mb-2">
                          <div className="w-14 h-14 rounded-full bg-primary border-2 border-primary flex items-center justify-center shadow-sm">
                            <span className="text-xs font-black text-primary-foreground">{getInitials(listToRender[0].nama)}</span>
                          </div>
                          <span className="absolute -top-2 -right-1 bg-primary text-primary-foreground font-black text-[9px] h-5 w-5 rounded-full flex items-center justify-center border-2 border-card">1</span>
                        </div>
                        <p className="font-black text-[11px] text-primary text-center truncate w-full">{listToRender[0].nama}</p>
                        <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest text-center">Kl. {listToRender[0].kelas}</p>
                        <div className="w-full bg-primary/10 border-t-2 border-primary/40 h-24 rounded-t-xl mt-2 flex flex-col items-center justify-center relative overflow-hidden">
                          <div className="hidden" />
                          <span className="text-xl font-black text-primary font-mono">{getValue(listToRender[0])}</span>
                          <span className="text-[8px] font-bold text-emerald-800 dark:text-primary">{valueLabel}</span>
                        </div>
                      </div>
                    )}

                    {/* 3rd Place */}
                    {listToRender[2] && (
                      <div className="flex flex-col items-center w-24">
                        <div className="relative mb-1.5">
                          <div className="w-12 h-12 rounded-full bg-muted border-2 border-border flex items-center justify-center">
                            <span className="text-[11px] font-black text-foreground">{getInitials(listToRender[2].nama)}</span>
                          </div>
                          <span className="absolute -top-1.5 -right-1 bg-muted-foreground text-background font-black text-[8px] h-4 w-4 rounded-full flex items-center justify-center border border-card">3</span>
                        </div>
                        <p className="font-black text-[10px] text-foreground text-center truncate w-full">{listToRender[2].nama}</p>
                        <p className="text-[8px] font-bold text-muted-foreground uppercase text-center">Kl. {listToRender[2].kelas}</p>
                        <div className="w-full bg-muted border-t-2 border-border/60 h-12 rounded-t-lg mt-2 flex flex-col items-center justify-center">
                          <span className="text-base font-black text-foreground font-mono">{getValue(listToRender[2])}</span>
                          <span className="text-[8px] font-bold text-muted-foreground">{valueLabel}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Ranked List (rank 4+) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[8px] font-black text-muted-foreground uppercase tracking-widest pb-1 border-b border-border px-1">
                      <span>Peringkat & Nama Santri</span>
                      <span>{valueLabel}</span>
                    </div>
                    {listToRender.slice(3).map((item, i) => {
                      const rank = i + 4;
                      const val = getValue(item);
                      const nextItem = listToRender[rank];
                      const delta = nextItem ? val - getValue(nextItem) : 0;
                      return (
                        <div key={item.id} className="flex items-center gap-2.5 p-2.5 rounded-xl bg-muted/40 border border-border/60 hover:border-border transition-all">
                          <div className="w-6 h-6 rounded-lg bg-muted text-muted-foreground font-black text-[9px] flex items-center justify-center flex-shrink-0 font-mono">
                            {rank}
                          </div>
                          <div className="w-8 h-8 rounded-full bg-muted border border-border flex items-center justify-center flex-shrink-0">
                            <span className="text-[9px] font-black text-emerald-800 dark:text-primary">{getInitials(item.nama)}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-black text-[10px] text-foreground truncate">{item.nama}</p>
                            <p className="text-[8px] text-muted-foreground font-bold uppercase">Kl. {item.kelas}{item.guruHalaqah ? ` • Ust. ${item.guruHalaqah}` : ''}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <span className="font-mono font-black text-sm text-primary">{val}<span className="text-[8px] text-muted-foreground">{valueUnit}</span></span>
                            {delta > 0 && nextItem && (
                              <p className="text-[7px] font-black text-muted-foreground uppercase">+{delta} dari #{rank + 1}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-border z-10 relative">
            <button
              onClick={() => { setLeaderboardPlay(false); setLeaderboardSlide(prev => (prev - 1 + leaderboardSlides.length) % leaderboardSlides.length); }}
              className="p-2 rounded-xl bg-muted border border-border text-muted-foreground hover:text-foreground transition-all active:scale-90"
            >
              <ChevronLeft size={14} />
            </button>

            <div className="flex flex-col items-center gap-1.5">
              <span className="text-[7px] font-black text-muted-foreground uppercase tracking-widest">Geser Kategori &amp; Lembaga</span>
              <div className="flex gap-1.5">
                {leaderboardSlides.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => { setLeaderboardPlay(false); setLeaderboardSlide(i); }}
                    className={`h-1.5 rounded-full transition-all duration-300 ${i === leaderboardSlide ? 'w-6 bg-primary' : 'w-1.5 bg-border hover:bg-muted-foreground/50'}`}
                  />
                ))}
              </div>
            </div>

            <button
              onClick={() => { setLeaderboardPlay(false); setLeaderboardSlide(prev => (prev + 1) % leaderboardSlides.length); }}
              className="p-2 rounded-xl bg-muted border border-border text-muted-foreground hover:text-foreground transition-all active:scale-90"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Papan Informasi Dialog */}
      <Dialog open={isEditCountdownOpen} onOpenChange={setIsEditCountdownOpen}>
        <DialogContent className="rounded-[2.5rem] border-none shadow-2xl p-6 md:p-8 max-h-[85vh] overflow-y-auto scrollbar-none w-[95vw] sm:max-w-[450px] my-auto bg-white dark:bg-card">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-800 dark:text-slate-100">Atur Papan Informasi</DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-300 font-medium">
              Atur konten papan utama dan teks berjalan yang tampil di beranda pengguna.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4 text-xs">
            {/* Preset Template Selector */}
            <div className="space-y-1 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 rounded-2xl border border-emerald-100 dark:border-emerald-800">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-widest text-emerald-800 dark:text-emerald-200 ml-1">Template Pengumuman</label>
                <button
                  type="button"
                  onClick={async () => {
                    const templateName = await prompt({
                      title: 'Simpan template pengumuman',
                      description: 'Template menyimpan tema, teks, dan tombol yang sedang diatur.',
                      label: 'Nama template',
                      placeholder: 'mis. Maklumat Idul Adha',
                    });
                    if (templateName && templateName.trim()) {
                      const newTemplate = {
                        name: templateName.trim(),
                        theme: editTheme,
                        announcementTitle: editAnnouncementTitle,
                        announcementText: editAnnouncementText,
                        fontStyle: editFontStyle,
                        fontSize: editFontSize,
                        textAlign: editTextAlign,
                        iconType: editIconType,
                        runningTextActive: editRunningTextActive,
                        runningText: editRunningText,
                        btnActive: editBtnActive,
                        btnLabel: editBtnLabel,
                        btnLink: editBtnLink,
                        btnTheme: editBtnTheme
                      };
                      update(ref(null), {
                        ['settings/customAnnouncements/' + Date.now()]: newTemplate
                      }).then(() => toast({ title: 'Tersimpan', description: 'Template kustom berhasil disimpan.', variant: 'default' }));
                    }
                  }}
                  className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-200 hover:bg-emerald-300 px-2 py-1 rounded"
                >
                  + Simpan Teks Ini sbg Template
                </button>
              </div>
              <select
                onChange={(e) => {
                  const ALL_PRESETS = [...ANNOUNCEMENT_PRESETS, ...customPresets];
                  const idx = parseInt(e.target.value);
                  if (!isNaN(idx) && ALL_PRESETS[idx]) {
                    const p = ALL_PRESETS[idx];
                    setEditMode('announcement');
                    setEditTheme(p.theme as any);
                    setEditAnnouncementTitle(p.announcementTitle);
                    setEditAnnouncementText(p.announcementText);
                    setEditFontStyle(p.fontStyle as any);
                    setEditFontSize(p.fontSize as any);
                    setEditTextAlign(p.textAlign as any);
                    setEditIconType(p.iconType as any);
                    setEditRunningTextActive(p.runningTextActive);
                    setEditRunningText(p.runningText);
                    setEditBtnActive(p.btnActive);
                    setEditBtnLabel(p.btnLabel);
                    setEditBtnLink(p.btnLink);
                    setEditBtnTheme(p.btnTheme as any);
                    toast({ title: 'Template Dimuat', description: `Template "${p.name}" berhasil diisi ke form.`, variant: 'default' });
                  }
                }}
                className="w-full h-11 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-800 bg-white dark:bg-card px-3 font-black text-[11px] text-emerald-800 dark:text-emerald-200 focus:ring-emerald-500 focus:border-emerald-500 outline-none cursor-pointer"
              >
                <option value="">-- Gunakan Template Siap Pakai --</option>
                {[...ANNOUNCEMENT_PRESETS, ...customPresets].map((preset, idx) => (
                  <option key={idx} value={idx}>{preset.name} {idx >= ANNOUNCEMENT_PRESETS.length ? '(Kustom)' : ''}</option>
                ))}
              </select>
            </div>

            {/* Tampilkan Papan Switch */}
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-muted/50 rounded-2xl border border-slate-100 dark:border-border">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Tampilkan Papan Utama</span>
                <span className="text-[9px] font-semibold text-slate-600 dark:text-slate-300">Aktifkan kartu informasi ini di layar utama</span>
              </div>
              <input 
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
              />
            </div>

            {/* Pilihan Mode */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Tipe Konten Utama</label>
              <select
                value={editMode}
                onChange={(e) => setEditMode(e.target.value as any)}
                className="w-full h-12 rounded-xl border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 px-3 font-bold text-[11px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
              >
                <option value="countdown">Hitung Mundur Liburan</option>
                <option value="announcement">Nasehat / Pengumuman / Hadits</option>
              </select>
            </div>

            {/* Pilihan Tema Warna */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Warna Tema Papan</label>
              <select
                value={editTheme}
                onChange={(e) => setEditTheme(e.target.value as any)}
                className="w-full h-12 rounded-xl border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 px-3 font-bold text-[11px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
              >
                <option value="indigo">Indigo (Default Ungu-Pink)</option>
                <option value="emerald">Emerald (Hijau Islami)</option>
                <option value="sunset">Sunset (Jingga Senja)</option>
                <option value="ocean">Ocean (Biru Laut)</option>
                <option value="crimson">Crimson (Merah)</option>
              </select>
            </div>

            {/* Kondisional: Countdown Fields */}
            {editMode === 'countdown' ? (
              <>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Label Pengingat</label>
                  <Input 
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    placeholder="Contoh: Kembali Ke Pondok Pesantren"
                    className="h-12 rounded-xl border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 font-bold focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Tanggal & Waktu Target (WIB)</label>
                  <Input 
                    type="datetime-local"
                    value={editTargetDate ? editTargetDate.substring(0, 16) : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setEditTargetDate(e.target.value + ':00+07:00');
                      }
                    }}
                    className="h-12 rounded-xl border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 font-bold focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </>
            ) : (
              /* Kondisional: Announcement Fields */
              <>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Kategori / Judul</label>
                  <Input 
                    value={editAnnouncementTitle}
                    onChange={(e) => setEditAnnouncementTitle(e.target.value)}
                    placeholder="Contoh: Hadits Hari Ini, Pengumuman, dll."
                    className="h-12 rounded-xl border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 font-bold focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Isi Nasehat / Teks</label>
                  <textarea
                    value={editAnnouncementText}
                    onChange={(e) => setEditAnnouncementText(e.target.value)}
                    placeholder="Masukkan kutipan nasehat, hadits, ayat, atau info penting..."
                    rows={6}
                    className="w-full p-3 rounded-xl border border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 font-bold focus:ring-emerald-500 focus:border-emerald-500 outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400 font-medium"
                  />
                  <span className="text-[8px] text-slate-600 dark:text-slate-300 font-semibold block leading-tight mt-1">
                    * Panduan Format: **Tebal**, ==Stabilo==, *Miring*. Warna: &lt;red&gt;merah&lt;/red&gt;, &lt;yellow&gt;kuning&lt;/yellow&gt;, &lt;green&gt;hijau&lt;/green&gt;, &lt;cyan&gt;biru&lt;/cyan&gt;. Baris berawalan &quot;- &quot; atau &quot;* &quot; otomatis menjadi list bullet.
                  </span>
                </div>

                {/* Gaya Visual Section */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Gaya Huruf</label>
                    <select
                      value={editFontStyle}
                      onChange={(e) => setEditFontStyle(e.target.value as any)}
                      className="w-full h-11 rounded-xl border border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 px-2 font-bold text-[10px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
                    >
                      <option value="serif">Serif (Georgia - Klasik)</option>
                      <option value="sans">Sans-serif (Inter - Modern)</option>
                      <option value="mono">Monospace (Teknis)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Ukuran Huruf</label>
                    <select
                      value={editFontSize}
                      onChange={(e) => setEditFontSize(e.target.value as any)}
                      className="w-full h-11 rounded-xl border border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 px-2 font-bold text-[10px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
                    >
                      <option value="sm">Kecil</option>
                      <option value="md">Sedang</option>
                      <option value="lg">Besar</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Perataan Teks</label>
                    <select
                      value={editTextAlign}
                      onChange={(e) => setEditTextAlign(e.target.value as any)}
                      className="w-full h-11 rounded-xl border border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 px-2 font-bold text-[10px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
                    >
                      <option value="left">Rata Kiri</option>
                      <option value="center">Rata Tengah</option>
                      <option value="right">Rata Kanan</option>
                      <option value="justify">Rata Kiri-Kanan</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Ikon Judul</label>
                    <select
                      value={editIconType}
                      onChange={(e) => setEditIconType(e.target.value as any)}
                      className="w-full h-11 rounded-xl border border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 px-2 font-bold text-[10px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
                    >
                      <option value="megaphone">Megaphone 📢</option>
                      <option value="quran">Al-Quran 📖</option>
                      <option value="heart">Hati ❤️</option>
                      <option value="star">Bintang ⭐️</option>
                      <option value="info">Info ℹ️</option>
                      <option value="warning">Peringatan ⚠️</option>
                      <option value="calendar">Kalender 📅</option>
                    </select>
                  </div>
                </div>

                {/* Tombol Aksi (CTA) Section */}
                <div className="border-t border-slate-100 dark:border-border pt-3 space-y-3">
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-muted/50 rounded-2xl border border-slate-100 dark:border-border">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Aktifkan Tombol Aksi</span>
                      <span className="text-[9px] font-semibold text-slate-600 dark:text-slate-300">Tambahkan tombol link di bawah pesan</span>
                    </div>
                    <input 
                      type="checkbox"
                      checked={editBtnActive}
                      onChange={(e) => setEditBtnActive(e.target.checked)}
                      className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
                    />
                  </div>

                  {editBtnActive && (
                    <div className="space-y-3 bg-slate-50 dark:bg-muted/50 p-3 rounded-2xl border border-slate-100 dark:border-border">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Label Tombol</label>
                        <Input 
                          value={editBtnLabel}
                          onChange={(e) => setEditBtnLabel(e.target.value)}
                          placeholder="Contoh: Buka Catatan Hafalan"
                          className="h-10 rounded-xl border-slate-100 dark:border-border bg-white dark:bg-card font-bold focus:ring-emerald-500 focus:border-emerald-500 text-[11px]"
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Tautan / Halaman Tujuan</label>
                        <select
                          value={editBtnLink}
                          onChange={(e) => setEditBtnLink(e.target.value)}
                          className="w-full h-10 rounded-xl border border-slate-100 dark:border-border bg-white dark:bg-card px-2 font-bold text-[10px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
                        >
                          <option value="">-- Pilih Halaman Tujuan --</option>
                          <option value="/students">Laporan Hafalan Santri (SiPAKSa)</option>
                          <option value="/pedoman">Pedoman Liburan</option>
                          <option value="/curriculum">Kurikulum</option>
                          <option value="/alquran/alquran.html">Membaca Al-Qur'an</option>
                          <option value="/live-stream">Live Stream Kajian</option>
                          <option value="/kajian">Kumpulan Kajian</option>
                          <option value="/radio-dakwah">Radio Dakwah</option>
                          <option value="https://basri-infaq.web.app/">Konfirmasi Infaq (External)</option>
                          <option value="https://masjid-icattauhid.web.app/">Masjid Attauhid (External)</option>
                        </select>
                        <span className="text-[8px] text-slate-600 dark:text-slate-300 font-semibold block leading-tight mt-1">
                          * Atau ketik link/route manual di bawah ini:
                        </span>
                        <Input 
                          value={editBtnLink}
                          onChange={(e) => setEditBtnLink(e.target.value)}
                          placeholder="e.g. /students atau https://..."
                          className="h-10 rounded-xl border-slate-100 dark:border-border bg-white dark:bg-card font-bold focus:ring-emerald-500 focus:border-emerald-500 text-[11px]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Warna Tombol</label>
                        <select
                          value={editBtnTheme}
                          onChange={(e) => setEditBtnTheme(e.target.value as any)}
                          className="w-full h-10 rounded-xl border border-slate-100 dark:border-border bg-white dark:bg-card px-2.5 font-bold text-[10px] focus:ring-emerald-500 focus:border-emerald-500 text-slate-800 dark:text-slate-100 outline-none"
                        >
                          <option value="white-solid">Putih Polos (Solid)</option>
                          <option value="white-outline">Putih Transparan (Outline)</option>
                          <option value="yellow-solid">Kuning Kontras (Solid)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Running Text Section */}
            <div className="border-t border-slate-100 dark:border-border pt-3 space-y-3">
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-muted/50 rounded-2xl border border-slate-100 dark:border-border">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Aktifkan Running Text</span>
                  <span className="text-[9px] font-semibold text-slate-600 dark:text-slate-300">Tampilkan teks berjalan di bawah papan</span>
                </div>
                <input 
                  type="checkbox"
                  checked={editRunningTextActive}
                  onChange={(e) => setEditRunningTextActive(e.target.checked)}
                  className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
                />
              </div>

              {editRunningTextActive && (
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 ml-1">Isi Teks Berjalan</label>
                  <Input 
                    value={editRunningText}
                    onChange={(e) => setEditRunningText(e.target.value)}
                    placeholder="Contoh: Informasi Pendaftaran Santri Baru Telah Dibuka..."
                    className="h-12 rounded-xl border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 font-bold focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsEditCountdownOpen(false)}
              className="rounded-xl h-12 font-black flex-1 uppercase tracking-widest text-[10px]"
            >
              Batal
            </Button>
            <Button 
              onClick={handleSaveCountdown}
              disabled={isSavingCountdown}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-12 font-black flex-1 uppercase tracking-widest text-[10px] shadow-lg shadow-emerald-100"
            >
              {isSavingCountdown ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HomePage;