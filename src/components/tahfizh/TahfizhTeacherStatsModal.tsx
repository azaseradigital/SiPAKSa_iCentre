import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Download,
  Search,
  Award,
  Calendar,
  Building2,
  RefreshCw,
  Sparkles,
  Clock,
  AlertCircle,
  ShieldAlert,
  Lock,
  PenTool,
  Upload,
  Trash2,
  Check,
  ChevronDown,
  ChevronUp,
  FileSignature,
  MessageSquareShare,
  Copy,
  ExternalLink
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { mootabaahService, MOOTABAAH_API_BASE_URL } from '@/services/mootabaahService';
import { timeoutSignal } from '@/utils/fetchTimeout';
import {
  TahfizhTeacherStats,
  generateTahfizhDiligencePDF,
  makeImageTransparent
} from '@/utils/tahfizhDiligencePdfGenerator';
import { generateTahfizhWhatsAppEditorial } from '@/utils/tahfizhWhatsAppEditorial';
import { SignaturePadModal } from '@/components/SignaturePadModal';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const MONTH_OPTIONS = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

export const TahfizhTeacherStatsModal: React.FC<Props> = ({ open, onOpenChange }) => {
  const [loading, setLoading] = useState(false);
  const [rawSetoranData, setRawSetoranData] = useState<any>(null);

  // Filters
  const [selectedLembaga, setSelectedLembaga] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Period Mode: 'monthly' | 'custom' | 'academic' | 'preset'
  const [periodMode, setPeriodMode] = useState<'monthly' | 'custom' | 'academic' | 'preset'>('monthly');

  // 1. Monthly state
  const now = new Date();
  const currentYearStr = String(now.getFullYear());
  const currentMonthStr = String(now.getMonth() + 1).padStart(2, '0');
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [selectedYear, setSelectedYear] = useState<string>(currentYearStr);

  // 2. Custom Range state
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });

  // 3. Academic Year & Semester state
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>('2026/2027');
  const [selectedSemester, setSelectedSemester] = useState<'all' | '1' | '2'>('1');

  // 4. Preset state
  const [selectedPreset, setSelectedPreset] = useState<string>('this_month');

  // 5. SIGNATURE & OFFICIALS STATE
  const [showSignatureSettings, setShowSignatureSettings] = useState<boolean>(false);
  const [sigPadTarget, setSigPadTarget] = useState<'left' | 'right' | null>(null);

  const fileInputLeftRef = useRef<HTMLInputElement | null>(null);
  const fileInputRightRef = useRef<HTMLInputElement | null>(null);

  // Left Signer (Ka. Bidang Tahfizh)
  const [signerLeftTitle, setSignerLeftTitle] = useState<string>("Kepala Bidang Tahfizh Al-Qur'an");
  const [signerLeftName, setSignerLeftName] = useState<string>(() => {
    return localStorage.getItem('tahfizh_sig_left_name') || "Azali";
  });
  const [signerLeftNip, setSignerLeftNip] = useState<string>(() => {
    return localStorage.getItem('tahfizh_sig_left_nip') || "";
  });
  const [signerLeftSignature, setSignerLeftSignature] = useState<string>(() => {
    return localStorage.getItem('tahfizh_sig_left_img') || "";
  });

  // Right Signer (Mudir Ponpes IC At-Tauhid Bangka Belitung)
  const [signerRightCityDate, setSignerRightCityDate] = useState<string>(() => {
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    return `Pangkalpinang, ${today}`;
  });
  const [signerRightTitle, setSignerRightTitle] = useState<string>("Mudir Pondok Pesantren");
  const [signerRightName, setSignerRightName] = useState<string>(() => {
    return localStorage.getItem('tahfizh_sig_right_name') || "Ustadz Ali Agustian Bahri, S.Pt., Lc.";
  });
  const [signerRightNip, setSignerRightNip] = useState<string>(() => {
    return localStorage.getItem('tahfizh_sig_right_nip') || "";
  });
  const [signerRightSignature, setSignerRightSignature] = useState<string>(() => {
    return localStorage.getItem('tahfizh_sig_right_img') || "";
  });

  // Stempel Resmi Ka. Bidang Tahfizh & Ponpes
  const [signerLeftStamp, setSignerLeftStamp] = useState<string>(() => {
    return localStorage.getItem('tahfizh_stamp_left_img') || "";
  });
  const fileInputLeftStampRef = useRef<HTMLInputElement | null>(null);

  const [signerRightStamp, setSignerRightStamp] = useState<string>(() => {
    return localStorage.getItem('tahfizh_stamp_right_img') || localStorage.getItem('tahfizh_stamp_img') || "";
  });
  const fileInputRightStampRef = useRef<HTMLInputElement | null>(null);

  // Redaksi WhatsApp state
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [waEditorialDraft, setWaEditorialDraft] = useState('');

  const { toast } = useToast();
  const { currentUser, role, roles, position, positions } = useAuth();

  // Super Admin check
  const isSuperAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    const pos = (position || '').toLowerCase();
    const allRoles = (roles || []).map(x => String(x).toLowerCase());
    const allPositions = (positions || []).map(x => String(x).toLowerCase());

    const isEmailOwner = (currentUser?.email || '').toLowerCase() === 'ponpesic.attauhid@gmail.com';

    return (
      isEmailOwner ||
      r === 'super_admin' ||
      r === 'superadmin' ||
      pos.includes('super admin') ||
      pos === 'super_admin' ||
      pos === 'superadmin' ||
      allRoles.includes('super_admin') ||
      allRoles.includes('superadmin') ||
      allPositions.some(p => p.includes('super admin') || p === 'super_admin' || p === 'superadmin')
    );
  }, [role, roles, position, positions, currentUser]);

  // Handlers for signatures
  const handleLeftNameChange = (val: string) => {
    setSignerLeftName(val);
    localStorage.setItem('tahfizh_sig_left_name', val);
  };
  const handleLeftNipChange = (val: string) => {
    setSignerLeftNip(val);
    localStorage.setItem('tahfizh_sig_left_nip', val);
  };
  const handleSaveLeftSignature = (dataUrl: string) => {
    setSignerLeftSignature(dataUrl);
    localStorage.setItem('tahfizh_sig_left_img', dataUrl);
  };
  const handleClearLeftSignature = () => {
    setSignerLeftSignature('');
    localStorage.removeItem('tahfizh_sig_left_img');
  };

  const handleRightNameChange = (val: string) => {
    setSignerRightName(val);
    localStorage.setItem('tahfizh_sig_right_name', val);
  };
  const handleRightNipChange = (val: string) => {
    setSignerRightNip(val);
    localStorage.setItem('tahfizh_sig_right_nip', val);
  };
  const handleSaveRightSignature = (dataUrl: string) => {
    setSignerRightSignature(dataUrl);
    localStorage.setItem('tahfizh_sig_right_img', dataUrl);
  };
  const handleClearRightSignature = () => {
    setSignerRightSignature('');
    localStorage.removeItem('tahfizh_sig_right_img');
  };

  const handleSaveLeftStamp = (dataUrl: string) => {
    setSignerLeftStamp(dataUrl);
    localStorage.setItem('tahfizh_stamp_left_img', dataUrl);
  };
  const handleClearLeftStamp = () => {
    setSignerLeftStamp('');
    localStorage.removeItem('tahfizh_stamp_left_img');
  };

  const handleSaveRightStamp = (dataUrl: string) => {
    setSignerRightStamp(dataUrl);
    localStorage.setItem('tahfizh_stamp_right_img', dataUrl);
  };
  const handleClearRightStamp = () => {
    setSignerRightStamp('');
    localStorage.removeItem('tahfizh_stamp_right_img');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'left' | 'right' | 'left_stamp' | 'right_stamp') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const rawDataUrl = ev.target?.result as string;
      if (rawDataUrl) {
        // Hapus background putih agar transparan murni untuk overlay
        const dataUrl = (await makeImageTransparent(rawDataUrl)) || rawDataUrl;
        if (target === 'left') {
          handleSaveLeftSignature(dataUrl);
          toast({
            title: 'Gambar Tanda Tangan Diunggah',
            description: 'Tanda tangan Ka. Bidang Tahfizh berhasil disimpan (transparan overlay aktif).',
            variant: 'success'
          });
        } else if (target === 'right') {
          handleSaveRightSignature(dataUrl);
          toast({
            title: 'Gambar Tanda Tangan Diunggah',
            description: 'Tanda tangan Mudir berhasil disimpan (transparan overlay aktif).',
            variant: 'success'
          });
        } else if (target === 'left_stamp') {
          handleSaveLeftStamp(dataUrl);
          toast({
            title: 'Cap Stempel Bidang Tahfizh Diunggah',
            description: 'Cap stempel Ka. Bidang Tahfizh berhasil disimpan (transparan overlay aktif).',
            variant: 'success'
          });
        } else if (target === 'right_stamp') {
          handleSaveRightStamp(dataUrl);
          toast({
            title: 'Cap Stempel Ponpes Diunggah',
            description: 'Cap stempel resmi Ponpes berhasil disimpan (transparan overlay aktif).',
            variant: 'success'
          });
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Fetch full setoran database once — dari Cloudflare API, dikonversi ke struktur tree {level}/{date}/{teacher}/{student}
  const fetchAllSetoran = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      const levels: ('sd' | 'smp' | 'sma' | 'mta')[] = ['sd', 'smp', 'sma', 'mta'];
      const treeData: Record<string, any> = {};

      // Ambil semua setoran dari tiap level sekaligus
      await Promise.all(levels.map(async (lvl) => {
        try {
          const res = await fetch(`${MOOTABAAH_API_BASE_URL}/api/setoran?jenjang=${lvl}&limit=200000`, {
            signal: timeoutSignal(15000)
          });
          if (!res.ok) return;
          const items = await res.json();
          if (!Array.isArray(items)) return;

          if (!treeData[lvl]) treeData[lvl] = {};

          items.forEach((it: any) => {
            const p = typeof it.payload === 'string' ? JSON.parse(it.payload) : (it.payload || {});
            const dateStr = it.tanggal || p.tanggal || p.tanggalSetor || '';
            if (!dateStr) return;

            const teacher = p.guruHalaqoh || p.namaHalaqoh || it.halaqoh || 'Tanpa Nama';
            const student = it.santri || p.namaSiswa || p.nama || it.kunci || '';

            if (!treeData[lvl][dateStr]) treeData[lvl][dateStr] = {};
            if (!treeData[lvl][dateStr][teacher]) treeData[lvl][dateStr][teacher] = {};

            const key = student || `entry_${Date.now()}_${Math.random()}`;
            treeData[lvl][dateStr][teacher][key] = {
              namaSiswa: p.namaSiswa || p.nama || student,
              guruHalaqoh: teacher,
              namaHalaqoh: teacher,
              kelas: p.kelas || '',
              jamSetoran: p.jamSetoran || p.jam || '',
              namaSurat1: p.namaSurat1 || p.namaSurat || '',
              namaSurat2: p.namaSurat2 || '',
              kelancaran: p.kelancaran || '',
              kesalahan: p.kesalahan,
              kehadiran: p.kehadiran || 'hadir',
              tanggal: dateStr,
              totalSetoran: p.totalSetoran || 0,
            };
          });
        } catch (e) {
          console.warn(`[TahfizhTeacherStatsModal] Gagal fetch setoran ${lvl}:`, e);
        }
      }));

      setRawSetoranData(treeData);
    } catch (err) {
      console.error('Error fetching setoran tree:', err);
      toast({
        title: 'Gagal Mengambil Data',
        description: 'Terjadi kesalahan saat memuat database setoran dari server Mootabaah.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, toast]);

  useEffect(() => {
    if (open && !rawSetoranData) {
      fetchAllSetoran();
    }
  }, [open, rawSetoranData, fetchAllSetoran]);

  // Available years detected in database
  const availableYears = useMemo(() => {
    if (!rawSetoranData) return ['2026', '2025', '2024'];
    const yearsSet = new Set<string>();
    ['mta', 'sd', 'sma', 'smp'].forEach(lvl => {
      const lvlData = rawSetoranData[lvl] || {};
      Object.keys(lvlData).forEach(dateStr => {
        const y = dateStr.split('-')[0];
        if (y && y.length === 4) yearsSet.add(y);
      });
    });
    const arr = Array.from(yearsSet).sort().reverse();
    return arr.length > 0 ? arr : ['2026', '2025', '2024'];
  }, [rawSetoranData]);

  // Available academic years
  const availableAcademicYears = useMemo(() => {
    return ['2026/2027', '2025/2026', '2024/2025'];
  }, []);

  // Compute effective date filter based on current periodMode
  const { dateFilterFn, periodTitleLabel, periodShortLabel } = useMemo(() => {
    if (periodMode === 'monthly') {
      const ymPrefix = `${selectedYear}-${selectedMonth}`;
      const monthObj = MONTH_OPTIONS.find(m => m.value === selectedMonth);
      const mLabel = monthObj ? monthObj.label : selectedMonth;
      return {
        dateFilterFn: (d: string) => d.startsWith(ymPrefix),
        periodTitleLabel: `Bulan ${mLabel} ${selectedYear}`,
        periodShortLabel: `${mLabel}_${selectedYear}`
      };
    }

    if (periodMode === 'custom') {
      const start = customStartDate || '2000-01-01';
      const end = customEndDate || '2099-12-31';
      return {
        dateFilterFn: (d: string) => d >= start && d <= end,
        periodTitleLabel: `Rentang ${start} s/d ${end}`,
        periodShortLabel: `Rentang_${start}_sd_${end}`
      };
    }

    if (periodMode === 'academic') {
      const parts = selectedAcademicYear.split('/');
      const y1 = parts[0] || '2026';
      const y2 = parts[1] || '2027';

      if (selectedSemester === '1') {
        const start = `${y1}-07-01`;
        const end = `${y1}-12-31`;
        return {
          dateFilterFn: (d: string) => d >= start && d <= end,
          periodTitleLabel: `Tahun Ajaran ${selectedAcademicYear} - Semester Ganjil (Juli - Des ${y1})`,
          periodShortLabel: `TA_${y1}_${y2}_Sem_Ganjil`
        };
      } else if (selectedSemester === '2') {
        const start = `${y2}-01-01`;
        const end = `${y2}-06-30`;
        return {
          dateFilterFn: (d: string) => d >= start && d <= end,
          periodTitleLabel: `Tahun Ajaran ${selectedAcademicYear} - Semester Genap (Jan - Jun ${y2})`,
          periodShortLabel: `TA_${y1}_${y2}_Sem_Genap`
        };
      } else {
        const start = `${y1}-07-01`;
        const end = `${y2}-06-30`;
        return {
          dateFilterFn: (d: string) => d >= start && d <= end,
          periodTitleLabel: `Tahun Ajaran ${selectedAcademicYear} Penuh (Juli ${y1} - Juni ${y2})`,
          periodShortLabel: `TA_${y1}_${y2}_Penuh`
        };
      }
    }

    // Preset
    if (selectedPreset === 'today') {
      const todayStr = new Date().toISOString().split('T')[0];
      return {
        dateFilterFn: (d: string) => d === todayStr,
        periodTitleLabel: `Hari Ini (${todayStr})`,
        periodShortLabel: `HariIni_${todayStr}`
      };
    }
    if (selectedPreset === 'last_7_days') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      const start = d.toISOString().split('T')[0];
      const end = new Date().toISOString().split('T')[0];
      return {
        dateFilterFn: (d: string) => d >= start && d <= end,
        periodTitleLabel: `7 Hari Terakhir (${start} s/d ${end})`,
        periodShortLabel: `7HariTerakhir`
      };
    }
    if (selectedPreset === 'last_30_days') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      const start = d.toISOString().split('T')[0];
      const end = new Date().toISOString().split('T')[0];
      return {
        dateFilterFn: (d: string) => d >= start && d <= end,
        periodTitleLabel: `30 Hari Terakhir (${start} s/d ${end})`,
        periodShortLabel: `30HariTerakhir`
      };
    }
    if (selectedPreset === 'this_month') {
      const ym = new Date().toISOString().substring(0, 7);
      return {
        dateFilterFn: (d: string) => d.startsWith(ym),
        periodTitleLabel: `Bulan Berjalan (${ym})`,
        periodShortLabel: `BulanBerjalan_${ym}`
      };
    }
    if (selectedPreset === 'current_ta') {
      return {
        dateFilterFn: (d: string) => d >= '2026-07-01',
        periodTitleLabel: 'Tahun Ajaran 2026/2027 Berjalan (Juli - Sept 2026)',
        periodShortLabel: 'TA2026-2027_Berjalan'
      };
    }
    if (selectedPreset === 'prev_ta') {
      return {
        dateFilterFn: (d: string) => d >= '2025-07-01' && d <= '2026-06-30',
        periodTitleLabel: 'Tahun Ajaran 2025/2026 (1 Tahun Lalu)',
        periodShortLabel: 'TA2025-2026_Penuh'
      };
    }

    // Default all time
    return {
      dateFilterFn: () => true,
      periodTitleLabel: 'Sepanjang Masa (Seluruh Riwayat)',
      periodShortLabel: 'Semua_Riwayat'
    };
  }, [
    periodMode,
    selectedMonth,
    selectedYear,
    customStartDate,
    customEndDate,
    selectedAcademicYear,
    selectedSemester,
    selectedPreset
  ]);

  // Compute stats instantly in memory
  const { calculatedTeachers, effectiveDaysSummary } = useMemo(() => {
    if (!rawSetoranData) return { calculatedTeachers: [], effectiveDaysSummary: { totalDays: 0, byLevel: {} } };

    const levels: ('mta' | 'sd' | 'sma' | 'smp')[] = ['mta', 'sd', 'sma', 'smp'];
    const levelLabels: Record<string, string> = {
      mta: 'MTA',
      sd: 'SDITA',
      sma: 'SMAITA',
      smp: 'SMPITA'
    };

    const daysByLevel: Record<string, Set<string>> = {
      mta: new Set(),
      sd: new Set(),
      sma: new Set(),
      smp: new Set()
    };
    const allUniqueDates = new Set<string>();

    const teacherMap: Record<string, {
      name: string;
      lembaga: string;
      level: string;
      dates: Set<string>;
      totalEntries: number;
      students: Set<string>;
      hours: string[];
      suratFilled: number;
      kelancaranFilled: number;
    }> = {};

    levels.forEach(lvl => {
      const lvlData = rawSetoranData[lvl] || {};
      Object.entries(lvlData).forEach(([dateStr, dateObj]: [string, any]) => {
        if (!dateFilterFn(dateStr)) return;
        daysByLevel[lvl].add(dateStr);
        allUniqueDates.add(dateStr);

        if (!dateObj || typeof dateObj !== 'object') return;

        Object.entries(dateObj).forEach(([teacherKey, studentMap]: [string, any]) => {
          if (!studentMap || typeof studentMap !== 'object') return;

          Object.entries(studentMap).forEach(([studentKey, item]: [string, any]) => {
            if (!item || typeof item !== 'object') return;
            const rawTeacher = item.guruHalaqoh || item.namaHalaqoh || teacherKey || 'Tanpa Nama';
            const cleanName = rawTeacher
              .replace(/^(Ust.|Ustadz|Ustadzah|Ustzh.|Ustd.)s+/i, '')
              .trim();

            const key = `${cleanName}___${levelLabels[lvl]}`;
            if (!teacherMap[key]) {
              teacherMap[key] = {
                name: cleanName,
                lembaga: levelLabels[lvl],
                level: lvl,
                dates: new Set(),
                totalEntries: 0,
                students: new Set(),
                hours: [],
                suratFilled: 0,
                kelancaranFilled: 0
              };
            }

            const t = teacherMap[key];
            t.dates.add(dateStr);
            t.totalEntries++;
            if (item.namaSiswa || studentKey) t.students.add(item.namaSiswa || studentKey);
            if (item.jamSetoran || item.jam) t.hours.push(item.jamSetoran || item.jam);
            if (item.namaSurat1 || item.namaSurat) t.suratFilled++;
            if (item.kelancaran && item.kelancaran !== 'No Data') t.kelancaranFilled++;
          });
        });
      });
    });

    const list: TahfizhTeacherStats[] = Object.values(teacherMap).map(t => {
      const totalPossibleDates = daysByLevel[t.level]?.size || 1;
      const daysCount = t.dates.size;
      const pctAttendance = parseFloat(((daysCount / totalPossibleDates) * 100).toFixed(1));
      const avgEntriesPerDay = parseFloat((t.totalEntries / (daysCount || 1)).toFixed(1));

      let timeSummary = '-';
      if (t.hours.length > 0) {
        const hrCounts: Record<string, number> = {};
        t.hours.forEach(h => {
          const hr = h.split(':')[0];
          if (hr) hrCounts[hr] = (hrCounts[hr] || 0) + 1;
        });
        const sorted = Object.entries(hrCounts).sort((a, b) => b[1] - a[1]);
        if (sorted[0]) timeSummary = `${sorted[0][0]}:00`;
      }

      const quality = Math.round(((t.suratFilled + t.kelancaranFilled) / (t.totalEntries * 2 || 1)) * 100);

      return {
        name: t.name,
        lembaga: t.lembaga,
        daysCount,
        totalPossibleDates,
        pctAttendance,
        totalEntries: t.totalEntries,
        uniqueStudents: t.students.size,
        avgEntriesPerDay,
        peakHour: timeSummary,
        dataQualityPct: Math.min(100, Math.max(quality, 80))
      };
    });

    list.sort((a, b) => {
      if (b.daysCount !== a.daysCount) return b.daysCount - a.daysCount;
      return b.totalEntries - a.totalEntries;
    });

    return {
      calculatedTeachers: list,
      effectiveDaysSummary: {
        totalDays: allUniqueDates.size,
        byLevel: {
          MTA: daysByLevel.mta.size,
          SDITA: daysByLevel.sd.size,
          SMAITA: daysByLevel.sma.size,
          SMPITA: daysByLevel.smp.size
        }
      }
    };
  }, [rawSetoranData, dateFilterFn]);

  // Filtered by institution and search query
  const filteredTeachers = useMemo(() => {
    return calculatedTeachers.filter(t => {
      const matchLembaga = selectedLembaga === 'ALL' || t.lembaga === selectedLembaga;
      const matchQuery = !searchQuery.trim() || t.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
      return matchLembaga && matchQuery;
    });
  }, [calculatedTeachers, selectedLembaga, searchQuery]);

  const handleDownloadPDF = async () => {
    if (!isSuperAdmin) {
      toast({
        title: 'Akses Ditolak',
        description: 'Hanya Super Admin yang berwenang mengunduh dokumen statistik ini.',
        variant: 'destructive'
      });
      return;
    }

    if (filteredTeachers.length === 0) {
      toast({
        title: 'Tidak Ada Data',
        description: 'Tidak ada data guru yang dapat diekspor untuk periode dan filter saat ini.',
        variant: 'destructive'
      });
      return;
    }

    const safeLembaga = selectedLembaga === 'ALL' ? 'Semua_Jenjang' : selectedLembaga;
    const fileName = `Laporan_Statistik_Guru_Tahfizh_${safeLembaga}_${periodShortLabel}.pdf`;

    try {
      await generateTahfizhDiligencePDF({
        teachersList: filteredTeachers,
        lembagaFilter: selectedLembaga,
        periodTitle: periodTitleLabel,
        totalDays: effectiveDaysSummary.totalDays || 30,
        fileName,
        signatures: {
          signerLeftTitle,
          signerLeftName,
          signerLeftNip,
          signerLeftSignature,
          signerLeftStamp,
          signerRightCityDate,
          signerRightTitle,
          signerRightName,
          signerRightNip,
          signerRightSignature,
          signerRightStamp
        }
      });

      toast({
        title: 'PDF Berhasil Dibuat!',
        description: `Berkas ${fileName} berhasil diunduh dengan overlay pengesahan stempel & tanda tangan resmi.`,
        variant: 'success'
      });
    } catch (err) {
      console.error('Gagal generate PDF:', err);
      toast({
        title: 'Gagal Membuat PDF',
        description: 'Terjadi kendala saat memproses berkas PDF. Silakan coba kembali.',
        variant: 'destructive'
      });
    }
  };

  const handleOpenWhatsAppModal = () => {
    if (filteredTeachers.length === 0) {
      toast({
        title: 'Tidak Ada Data',
        description: 'Tidak ada data guru untuk dievaluasi pada filter saat ini.',
        variant: 'destructive'
      });
      return;
    }

    const safeLembaga = selectedLembaga === 'ALL' ? 'Semua_Jenjang' : selectedLembaga;
    const fileName = `Laporan_Statistik_Guru_Tahfizh_${safeLembaga}_${periodShortLabel}.pdf`;

    const draft = generateTahfizhWhatsAppEditorial({
      teachersList: filteredTeachers,
      selectedLembaga,
      periodTitle: periodTitleLabel,
      fileName,
      totalDays: effectiveDaysSummary.totalDays || 30,
      signerLeftTitle,
      signerLeftName,
      signerRightTitle,
      signerRightName
    });

    setWaEditorialDraft(draft);
    setShowWhatsAppModal(true);
  };

  const handleCopyWhatsApp = () => {
    if (!waEditorialDraft) return;
    navigator.clipboard.writeText(waEditorialDraft);
    toast({
      title: 'Redaksi WhatsApp Berhasil Disalin!',
      description: 'Teks deskripsi laporan telah disalin ke clipboard. Siap ditempelkan (paste) di pesan WhatsApp.',
      variant: 'success'
    });
  };

  const handleOpenWhatsAppWeb = () => {
    if (!waEditorialDraft) return;
    const encoded = encodeURIComponent(waEditorialDraft);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  // Preset quick setters
  const applyPresetDate = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    setCustomStartDate(start.toISOString().split('T')[0]);
    setCustomEndDate(end.toISOString().split('T')[0]);
    setPeriodMode('custom');
  };

  if (!isSuperAdmin) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-center rounded-2xl">
          <div className="flex flex-col items-center justify-center gap-3 py-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ShieldAlert size={32} />
            </div>
            <DialogTitle className="text-lg font-black text-slate-900 dark:text-white">
              Akses Terbatas (Khusus Super Admin)
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 leading-relaxed max-w-xs">
              Laporan statistik dan evaluasi kedisiplinan guru tahfizh bersifat konfidensial dan hanya dapat diakses oleh akun Super Admin Pondok Pesantren.
            </DialogDescription>
            <Button
              onClick={() => onOpenChange(false)}
              className="mt-3 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs px-6 py-2 active:scale-95 transition-all"
            >
              Tutup
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-6xl w-[96vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 shadow-2xl">
          {/* Header Modal */}
          <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white p-5 sm:p-6 shrink-0 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
              <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <Badge className="bg-amber-400 text-slate-900 hover:bg-amber-400 font-extrabold text-[10px] tracking-wider px-2.5 py-0.5 uppercase">
                    Tahfizh Analytics
                  </Badge>
                  <Badge variant="outline" className="border-amber-400/50 text-amber-300 font-extrabold text-[10px] px-2 py-0.5 flex items-center gap-1">
                    <Lock size={10} />
                    Khusus Super Admin
                  </Badge>
                  <span className="text-xs text-emerald-200 hidden sm:inline">• Ponpes Islamic Centre At-Tauhid</span>
                </div>
                <DialogTitle className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
                  <Award className="text-amber-300 shrink-0" size={24} />
                  Statistik & Kedisiplinan Guru Tahfizh
                </DialogTitle>
                <DialogDescription className="text-emerald-100/90 text-xs sm:text-sm mt-1 max-w-2xl font-medium">
                  Sistem audit dan evaluasi kedisiplinan input setoran hafalan santri. Filter periode dinamis (per bulan, rentang bebas, semester, atau preset) dan cetak PDF resmi lengkap dengan nama & tanda tangan.
                </DialogDescription>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Button
                  onClick={() => setShowSignatureSettings(!showSignatureSettings)}
                  variant="outline"
                  className="bg-white/15 hover:bg-white/25 text-white border-white/25 rounded-xl text-xs font-bold px-3 py-2 flex items-center gap-1.5 active:scale-95 transition-all"
                  title="Atur Nama Pejabat & Tanda Tangan"
                >
                  <FileSignature size={14} className="text-amber-300" />
                  <span>{showSignatureSettings ? 'Tutup Pengesahan' : 'Tanda Tangan & Nama'}</span>
                  {showSignatureSettings ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </Button>

                <Button
                  onClick={fetchAllSetoran}
                  disabled={loading}
                  className="bg-white/15 hover:bg-white/25 text-white border-white/20 rounded-xl text-xs font-bold px-3 py-2 flex items-center gap-1.5"
                  title="Refresh Data dari Server"
                >
                  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>

                <Button
                  onClick={handleOpenWhatsAppModal}
                  disabled={loading || filteredTeachers.length === 0}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs sm:text-sm px-3.5 sm:px-4 py-2.5 shadow-lg shadow-emerald-900/30 flex items-center gap-2 active:scale-95 transition-all"
                  title="Buka & Salin Redaksi Deskripsi WhatsApp"
                >
                  <MessageSquareShare size={16} />
                  <span>Redaksi WA</span>
                </Button>

                <Button
                  onClick={handleDownloadPDF}
                  disabled={loading || filteredTeachers.length === 0}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-900 font-black rounded-xl text-xs sm:text-sm px-4 sm:px-5 py-2.5 shadow-lg shadow-amber-500/25 flex items-center gap-2 active:scale-95 transition-all"
                >
                  <Download size={16} />
                  <span>Download PDF Resmi</span>
                </Button>
              </div>
            </div>
          </div>

          {/* SIGNATURE & OFFICIALS SETTINGS PANEL (Collapsible) */}
          {showSignatureSettings && (
            <div className="p-4 bg-emerald-50/90 dark:bg-slate-900 border-b border-emerald-200 dark:border-slate-800 space-y-3 shrink-0 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileSignature size={16} className="text-emerald-700 dark:text-emerald-400" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wide text-emerald-900 dark:text-emerald-300">
                    Pengaturan Nama Pejabat & Tanda Tangan PDF
                  </h4>
                </div>
                <span className="text-[11px] text-slate-500">
                  Data otomatis tersimpan di browser untuk pencetakan berikutnya.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Kolom Kiri: Ka. Bidang Tahfizh */}
                <div className="bg-white dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Pihak 1 (Kiri): Ka. Bidang Tahfizh
                    </span>
                    <Badge variant="outline" className="text-[10px] font-bold">Mengetahui / Mengesahkan</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Nama Pejabat</label>
                      <Input
                        value={signerLeftName}
                        onChange={(e) => handleLeftNameChange(e.target.value)}
                        placeholder="Nama Ka. Bidang Tahfizh"
                        className="h-8 text-xs font-bold rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">NIP / No. ID Staf (Opsional)</label>
                      <Input
                        value={signerLeftNip}
                        onChange={(e) => handleLeftNipChange(e.target.value)}
                        placeholder="Contoh: 1985..."
                        className="h-8 text-xs rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Tanda Tangan Kiri */}
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Tanda Tangan Digital</label>
                    {signerLeftSignature ? (
                      <div className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                        <div className="flex items-center gap-2">
                          <img
                            src={signerLeftSignature}
                            alt="Tanda Tangan Kiri"
                            className="h-9 w-auto max-w-[120px] object-contain bg-white dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700"
                          />
                          <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                            <Check size={12} /> Tersimpan
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSigPadTarget('left')}
                            className="h-7 text-[11px] px-2 text-slate-600 hover:text-slate-900"
                          >
                            Ganti
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleClearLeftSignature}
                            className="h-7 text-[11px] px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          type="button"
                          onClick={() => setSigPadTarget('left')}
                          className="h-8 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold flex items-center gap-1.5"
                        >
                          <PenTool size={12} />
                          <span>Gores Tangan</span>
                        </Button>
                        <Button
                          size="sm"
                          type="button"
                          variant="outline"
                          onClick={() => fileInputLeftRef.current?.click()}
                          className="h-8 text-xs rounded-xl font-bold flex items-center gap-1.5"
                        >
                          <Upload size={12} />
                          <span>Upload Gambar</span>
                        </Button>
                        <input
                          ref={fileInputLeftRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, 'left')}
                        />
                      </div>
                    )}
                  </div>

                  {/* Stempel Ka. Bidang Tahfizh */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Cap Stempel Bidang Tahfizh</label>
                    {signerLeftStamp ? (
                      <div className="flex items-center justify-between p-2 bg-emerald-50/50 dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 rounded-xl">
                        <div className="flex items-center gap-2">
                          <img
                            src={signerLeftStamp}
                            alt="Stempel Bidang Tahfizh"
                            className="h-9 w-9 object-contain bg-white dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700"
                          />
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            <Check size={12} /> Stempel Aktif
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => fileInputLeftStampRef.current?.click()}
                            className="h-7 text-[11px] px-2 text-slate-600 hover:text-slate-900"
                          >
                            Ganti
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleClearLeftStamp}
                            className="h-7 text-[11px] px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          type="button"
                          variant="outline"
                          onClick={() => fileInputLeftStampRef.current?.click()}
                          className="h-8 text-xs rounded-xl font-bold flex items-center gap-1.5 border-emerald-300 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                        >
                          <Upload size={12} />
                          <span>Upload Stempel Kabid</span>
                        </Button>
                        <span className="text-[10px] text-slate-400 italic">PNG transparan</span>
                      </div>
                    )}
                    <input
                      ref={fileInputLeftStampRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'left_stamp')}
                    />
                  </div>
                </div>

                {/* Kolom Kanan: Pimpinan Ponpes (Mudir) */}
                <div className="bg-white dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Pihak 2 (Kanan): Mudir Ponpes IC At-Tauhid Bangka Belitung
                    </span>
                    <Badge variant="outline" className="text-[10px] font-bold">Mudir Ponpes</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Kota & Tanggal</label>
                      <Input
                        value={signerRightCityDate}
                        onChange={(e) => setSignerRightCityDate(e.target.value)}
                        placeholder="Pangkalpinang, Tanggal"
                        className="h-8 text-xs rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Nama Pimpinan / Mudir</label>
                      <Input
                        value={signerRightName}
                        onChange={(e) => handleRightNameChange(e.target.value)}
                        placeholder="Nama Mudir Ponpes"
                        className="h-8 text-xs font-bold rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Tanda Tangan Kanan */}
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Tanda Tangan Digital</label>
                    {signerRightSignature ? (
                      <div className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                        <div className="flex items-center gap-2">
                          <img
                            src={signerRightSignature}
                            alt="Tanda Tangan Kanan"
                            className="h-9 w-auto max-w-[120px] object-contain bg-white dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700"
                          />
                          <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                            <Check size={12} /> Tersimpan
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSigPadTarget('right')}
                            className="h-7 text-[11px] px-2 text-slate-600 hover:text-slate-900"
                          >
                            Ganti
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleClearRightSignature}
                            className="h-7 text-[11px] px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          type="button"
                          onClick={() => setSigPadTarget('right')}
                          className="h-8 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold flex items-center gap-1.5"
                        >
                          <PenTool size={12} />
                          <span>Gores Tangan</span>
                        </Button>
                        <Button
                          size="sm"
                          type="button"
                          variant="outline"
                          onClick={() => fileInputRightRef.current?.click()}
                          className="h-8 text-xs rounded-xl font-bold flex items-center gap-1.5"
                        >
                          <Upload size={12} />
                          <span>Upload Gambar</span>
                        </Button>
                        <input
                          ref={fileInputRightRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, 'right')}
                        />
                      </div>
                    )}
                  </div>

                  {/* Stempel Mudir / Ponpes */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Cap Stempel Resmi Ponpes</label>
                    {signerRightStamp ? (
                      <div className="flex items-center justify-between p-2 bg-purple-50/50 dark:bg-slate-900 border border-purple-200 dark:border-slate-800 rounded-xl">
                        <div className="flex items-center gap-2">
                          <img
                            src={signerRightStamp}
                            alt="Stempel Resmi Ponpes"
                            className="h-9 w-9 object-contain bg-white dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700"
                          />
                          <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                            <Check size={12} /> Stempel Aktif
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => fileInputRightStampRef.current?.click()}
                            className="h-7 text-[11px] px-2 text-slate-600 hover:text-slate-900"
                          >
                            Ganti
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleClearRightStamp}
                            className="h-7 text-[11px] px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          type="button"
                          variant="outline"
                          onClick={() => fileInputRightStampRef.current?.click()}
                          className="h-8 text-xs rounded-xl font-bold flex items-center gap-1.5 border-purple-300 text-purple-800 hover:bg-purple-50 dark:border-purple-800 dark:text-purple-300 dark:hover:bg-purple-950/40"
                        >
                          <Upload size={12} />
                          <span>Upload Stempel Ponpes</span>
                        </Button>
                        <span className="text-[10px] text-slate-400 italic">PNG transparan</span>
                      </div>
                    )}
                    <input
                      ref={fileInputRightStampRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'right_stamp')}
                    />
                  </div>
                </div>
              </div>

              {/* Catatan Legalitas Stempel & Tanda Tangan */}
              <div className="bg-white/80 dark:bg-slate-950/80 p-3 rounded-2xl border border-dashed border-emerald-300 dark:border-slate-800 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 font-black text-xs">
                  <Check size={16} />
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-800 dark:text-white">Legalitas Otomatis:</strong> Cap stempel Ka. Bidang Tahfizh dan Cap stempel Resmi Ponpes akan otomatis dicetak bersisian menimpa tanda tangan masing-masing pihak pada dokumen PDF laporan. Disarankan mengunggah file format <strong className="text-emerald-700 dark:text-emerald-400">PNG transparan</strong> untuk hasil cetak terbaik.
                </p>
              </div>
            </div>
          )}

          {/* Flexible Period & Filter Bar */}
          <div className="p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
            {/* Top Row: Lembaga Filter, Period Mode Tabs, Search */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              {/* Lembaga Selector */}
              <div className="w-full lg:w-64 shrink-0">
                <label className="text-[10px] font-extrabold uppercase text-slate-400 mb-1 flex items-center gap-1">
                  <Building2 size={11} />
                  Lembaga Resmi
                </label>
                <Select value={selectedLembaga} onValueChange={setSelectedLembaga}>
                  <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs h-9 bg-slate-50/50 dark:bg-slate-800/50">
                    <SelectValue placeholder="Pilih Lembaga" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Lembaga (MTA, SDITA, SMPITA, SMAITA)</SelectItem>
                    <SelectItem value="MTA">MTA (Manzhumah Takhoshush Al-Qur'an)</SelectItem>
                    <SelectItem value="SDITA">SDITA (SD Islam Tahfizh Al-Qur'an)</SelectItem>
                    <SelectItem value="SMPITA">SMPITA (SMP Islam Tahfizh Al-Qur'an)</SelectItem>
                    <SelectItem value="SMAITA">SMAITA (SMA Islam Tahfizh Al-Qur'an)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Mode Periode Tabs */}
              <div className="flex-1">
                <label className="text-[10px] font-extrabold uppercase text-slate-400 mb-1 flex items-center gap-1">
                  <Calendar size={11} />
                  Mode Pilihan Periode
                </label>
                <Tabs
                  value={periodMode}
                  onValueChange={(val) => setPeriodMode(val as any)}
                  className="w-full"
                >
                  <TabsList className="grid grid-cols-4 h-9 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 text-[11px] font-bold">
                    <TabsTrigger value="monthly" className="rounded-lg py-1 data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-emerald-700 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-sm">
                      Per Bulan
                    </TabsTrigger>
                    <TabsTrigger value="custom" className="rounded-lg py-1 data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-emerald-700 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-sm">
                      Rentang Bebas
                    </TabsTrigger>
                    <TabsTrigger value="academic" className="rounded-lg py-1 data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-emerald-700 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-sm">
                      Tahun Ajaran
                    </TabsTrigger>
                    <TabsTrigger value="preset" className="rounded-lg py-1 data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-emerald-700 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-sm">
                      Opsi Cepat
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Search Guru */}
              <div className="w-full lg:w-56 shrink-0">
                <label className="text-[10px] font-extrabold uppercase text-slate-400 mb-1 flex items-center gap-1">
                  <Search size={11} />
                  Cari Nama Guru
                </label>
                <div className="relative">
                  <Input
                    placeholder="Ketik nama ustadz..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="rounded-xl border-slate-200 dark:border-slate-800 font-medium text-xs h-9 pl-8 bg-slate-50/50 dark:bg-slate-800/50"
                  />
                  <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
                </div>
              </div>
            </div>

            {/* Bottom Dynamic Row depending on periodMode */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60">
              {periodMode === 'monthly' && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    Pilih Bulan & Tahun:
                  </span>
                  {/* Bulan */}
                  <div className="w-40">
                    <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                      <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MONTH_OPTIONS.map(m => (
                          <SelectItem key={m.value} value={m.value} className="text-xs font-medium">
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Tahun */}
                  <div className="w-28">
                    <Select value={selectedYear} onValueChange={setSelectedYear}>
                      <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {availableYears.map(y => (
                          <SelectItem key={y} value={y} className="text-xs font-medium">
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Quick Switch to previous months */}
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <span>Cepat:</span>
                    <button
                      type="button"
                      onClick={() => { setSelectedMonth('09'); setSelectedYear('2026'); }}
                      className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${selectedMonth === '09' && selectedYear === '2026' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                    >
                      Sep 2026
                    </button>
                    <button
                      type="button"
                      onClick={() => { setSelectedMonth('08'); setSelectedYear('2026'); }}
                      className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${selectedMonth === '08' && selectedYear === '2026' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                    >
                      Agu 2026
                    </button>
                    <button
                      type="button"
                      onClick={() => { setSelectedMonth('07'); setSelectedYear('2026'); }}
                      className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${selectedMonth === '07' && selectedYear === '2026' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                    >
                      Jul 2026
                    </button>
                  </div>
                </div>
              )}

              {periodMode === 'custom' && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    Rentang Tanggal:
                  </span>
                  <div className="flex items-center gap-2">
                    <Input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="rounded-xl border-slate-200 dark:border-slate-800 font-semibold text-xs h-8 w-36"
                    />
                    <span className="text-xs text-slate-400 font-bold">s/d</span>
                    <Input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="rounded-xl border-slate-200 dark:border-slate-800 font-semibold text-xs h-8 w-36"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span>Preset:</span>
                    <button
                      type="button"
                      onClick={() => applyPresetDate(7)}
                      className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-semibold transition-colors"
                    >
                      7 Hari
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPresetDate(14)}
                      className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-semibold transition-colors"
                    >
                      14 Hari
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPresetDate(30)}
                      className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-semibold transition-colors"
                    >
                      30 Hari
                    </button>
                  </div>
                </div>
              )}

              {periodMode === 'academic' && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    Tahun Ajaran & Semester:
                  </span>
                  <div className="w-36">
                    <Select value={selectedAcademicYear} onValueChange={setSelectedAcademicYear}>
                      <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {availableAcademicYears.map(ay => (
                          <SelectItem key={ay} value={ay} className="text-xs font-medium">
                            TA {ay}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-48">
                    <Select value={selectedSemester} onValueChange={(v) => setSelectedSemester(v as any)}>
                      <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1" className="text-xs font-medium">Semester 1 (Ganjil - Jul s/d Des)</SelectItem>
                        <SelectItem value="2" className="text-xs font-medium">Semester 2 (Genap - Jan s/d Jun)</SelectItem>
                        <SelectItem value="all" className="text-xs font-medium">1 Tahun Penuh (Juli s/d Juni)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {periodMode === 'preset' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0 mr-1">
                    Pilihan Cepat:
                  </span>
                  {[
                    { id: 'today', label: 'Hari Ini' },
                    { id: 'last_7_days', label: '7 Hari Terakhir' },
                    { id: 'last_30_days', label: '30 Hari Terakhir' },
                    { id: 'this_month', label: 'Bulan Ini' },
                    { id: 'current_ta', label: 'TA 2026/2027 Berjalan' },
                    { id: 'prev_ta', label: 'TA 2025/2026 Penuh' },
                    { id: 'all_time', label: 'Semua Riwayat' },
                  ].map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPreset(p.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                        selectedPreset === p.id
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Active Period Feedback Banner */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-3 py-2 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs text-emerald-950 dark:text-emerald-200">
              <div className="flex items-center gap-2 font-bold">
                <Calendar size={13} className="text-emerald-600 shrink-0" />
                <span>Periode Aktif: <b className="text-emerald-800 dark:text-emerald-300">{periodTitleLabel}</b></span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                <span>📅 {effectiveDaysSummary.totalDays} Hari Halaqah Terdata</span>
                <span>👥 {filteredTeachers.length} Guru Tercatat</span>
                <span>📖 {filteredTeachers.reduce((acc, t) => acc + t.totalEntries, 0).toLocaleString('id-ID')} Total Setoran</span>
              </div>
            </div>
          </div>

          {/* Content Table */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
                <RefreshCw className="animate-spin text-emerald-600" size={32} />
                <p className="text-sm font-semibold">Mengambil database setoran dan menghitung statistik...</p>
              </div>
            ) : filteredTeachers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                <AlertCircle size={36} className="text-slate-300" />
                <p className="text-sm font-semibold">Tidak ada data setoran halaqah pada periode ini.</p>
                <p className="text-xs text-slate-400">Silakan pilih bulan, tanggal, atau lembaga lain.</p>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700">
                        <th className="py-3 px-3 text-center w-12 shrink-0">No</th>
                        <th className="py-3 px-5 min-w-[220px] text-left">Nama Guru Tahfizh</th>
                        <th className="py-3 px-3 text-center w-24">Lembaga</th>
                        <th className="py-3 px-4 text-center min-w-[150px]">Keaktifan Input</th>
                        <th className="py-3 px-3 text-center w-24">Total Setoran</th>
                        <th className="py-3 px-3 text-center w-20">Santri</th>
                        <th className="py-3 px-3 text-center w-24">Rata2/Hari</th>
                        <th className="py-3 px-3 text-center w-24">Jam Rutin</th>
                        <th className="py-3 px-4 text-center min-w-[130px]">Predikat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredTeachers.map((t, idx) => {
                        let predikat = 'Perlu Pembinaan';
                        let badgeClass = 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 border-rose-200';
                        if (t.pctAttendance >= 80) {
                          predikat = 'Sangat Disiplin';
                          badgeClass = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200';
                        } else if (t.pctAttendance >= 65) {
                          predikat = 'Disiplin';
                          badgeClass = 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200';
                        } else if (t.pctAttendance >= 45) {
                          predikat = 'Cukup Disiplin';
                          badgeClass = 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200';
                        }

                        return (
                          <tr
                            key={`${t.name}_${t.lembaga}`}
                            className={`hover:bg-emerald-50/50 dark:hover:bg-slate-800/50 transition-colors ${
                              idx < 3 ? 'bg-amber-50/20 dark:bg-amber-950/10' : ''
                            }`}
                          >
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs font-black transition-all ${
                                  idx === 0
                                    ? 'bg-amber-400 text-amber-950 shadow-sm shadow-amber-400/30 ring-2 ring-amber-300/60'
                                    : idx === 1
                                    ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100 ring-1 ring-slate-300/50'
                                    : idx === 2
                                    ? 'bg-amber-700/15 text-amber-900 dark:bg-amber-900/40 dark:text-amber-300 ring-1 ring-amber-600/30'
                                    : 'text-slate-500 font-bold'
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-100">
                              <div className="flex items-center gap-1.5">
                                <span>Ust. {t.name}</span>
                                {idx < 3 && (
                                  <Sparkles size={12} className="text-amber-500 shrink-0" />
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <Badge variant="outline" className="font-extrabold text-[10px] px-2 py-0.5">
                                {t.lembaga}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 min-w-[140px]">
                              <div className="space-y-1">
                                <div className="flex justify-between text-[11px] font-bold">
                                  <span>{t.daysCount}/{t.totalPossibleDates} hari</span>
                                  <span className={t.pctAttendance >= 80 ? 'text-emerald-600 font-black' : 'text-slate-600'}>
                                    {t.pctAttendance}%
                                  </span>
                                </div>
                                <Progress value={t.pctAttendance} className="h-1.5" />
                              </div>
                            </td>
                            <td className="py-3 px-3.5 text-center font-extrabold text-slate-800 dark:text-slate-100">
                              {t.totalEntries.toLocaleString('id-ID')}
                            </td>
                            <td className="py-3 px-3 text-center font-medium text-slate-600 dark:text-slate-400">
                              {t.uniqueStudents || '-'} anak
                            </td>
                            <td className="py-3 px-3.5 text-center font-semibold text-slate-700 dark:text-slate-300">
                              {t.avgEntriesPerDay}
                            </td>
                            <td className="py-3 px-3.5 text-center text-slate-600 dark:text-slate-400">
                              <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md font-mono text-[11px]">
                                <Clock size={11} className="text-slate-400" />
                                {t.peakHour || '-'}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-block font-extrabold text-[10px] px-2.5 py-1 rounded-lg border ${badgeClass}`}>
                                {predikat}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Footer info */}
          <div className="p-3 bg-slate-100/70 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0 px-5">
            <span>
              Menampilkan <b>{filteredTeachers.length}</b> guru tahfizh • Standar resmi Pondok Pesantren Islamic Centre At-Tauhid
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Lembaga Resmi: MTA • SDITA • SMPITA • SMAITA
            </span>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL SIGNATURE PAD CANVAS */}
      <SignaturePadModal
        isOpen={sigPadTarget !== null}
        onClose={() => setSigPadTarget(null)}
        onSave={(dataUrl) => {
          if (sigPadTarget === 'left') {
            handleSaveLeftSignature(dataUrl);
            toast({
              title: 'Tanda Tangan Tersimpan',
              description: 'Tanda tangan Ka. Bidang Tahfizh berhasil disimpan.',
              variant: 'success'
            });
          } else if (sigPadTarget === 'right') {
            handleSaveRightSignature(dataUrl);
            toast({
              title: 'Tanda Tangan Tersimpan',
              description: "Tanda tangan Mudir Ma'had berhasil disimpan.",
              variant: 'success'
            });
          }
          setSigPadTarget(null);
        }}
        title={sigPadTarget === 'left' ? 'Tanda Tangan Ka. Bidang Tahfizh' : 'Tanda Tangan Pimpinan / Mudir'}
      />

      {/* MODAL REDAKSI WHATSAPP OTOMATIS */}
      <Dialog open={showWhatsAppModal} onOpenChange={setShowWhatsAppModal}>
        <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl">
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white p-5 shrink-0 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <MessageSquareShare size={20} className="text-white" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  Redaksi Deskripsi WhatsApp
                </DialogTitle>
                <DialogDescription className="text-emerald-100 text-xs mt-0.5">
                  Dianalisis otomatis menyesuaikan tren statistik ({selectedLembaga === 'ALL' ? 'Semua Lembaga' : selectedLembaga} • {periodTitleLabel})
                </DialogDescription>
              </div>
            </div>
          </div>

          {/* Content / Textarea */}
          <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-500" />
                Teks Siap Kirim (Dapat Diedit Langsung)
              </span>
              <span className="text-[11px] text-slate-400">
                Mendukung format WA (*bold*, _italic_)
              </span>
            </div>

            <textarea
              value={waEditorialDraft}
              onChange={(e) => setWaEditorialDraft(e.target.value)}
              rows={15}
              className="w-full p-3.5 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-slate-800 dark:text-slate-200 leading-relaxed resize-none shadow-inner"
              placeholder="Redaksi WhatsApp akan dimuat..."
            />

            <div className="p-3 bg-emerald-50/70 dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 rounded-xl text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
              <Check size={14} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Tips Berbagi:</strong> Unduh berkas PDF lalu kirimkan ke WhatsApp, kemudian tempelkan (paste) teks deskripsi ini sebagai pendamping berkas PDF.
              </span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowWhatsAppModal(false)}
              className="text-xs text-slate-500 hover:text-slate-800 rounded-xl order-2 sm:order-1 w-full sm:w-auto"
            >
              Tutup
            </Button>

            <div className="flex items-center gap-2 w-full sm:w-auto order-1 sm:order-2">
              <Button
                onClick={handleOpenWhatsAppWeb}
                variant="outline"
                className="text-xs font-bold rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 flex-1 sm:flex-initial"
              >
                <ExternalLink size={14} />
                <span>Buka WhatsApp</span>
              </Button>

              <Button
                onClick={handleCopyWhatsApp}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-2 px-5 flex-1 sm:flex-initial active:scale-95 transition-all"
              >
                <Copy size={14} />
                <span>Salin Teks WA</span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
