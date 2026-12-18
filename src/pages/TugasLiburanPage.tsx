import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData, isSameTeacher } from '@/hooks/useStudentData';
import { getStudents } from '@/services/globalStudentCache';
import { HolidayTaskOverallReport } from '@/components/HolidayTaskOverallReport';
// Tugas liburan disimpan di dokumen D1: koleksi `settings` (id `holiday_tasks`)
// untuk rentang tanggal dan koleksi `holiday_tasks` (id `{santriId}/{yyyy-MM}`)
// untuk isian harian. Profil santri aktif orang tua dibaca dari tabel `users`.
import { ref, get, update, remove } from '@/services/d1/rtdbShim';
import { getUserProfile, upsertUserProfile } from '@/services/userProfileService';
import { cocokKunciSantri, siswaTertaut, susunKunciTertaut } from '@/utils/santriLink';
import { holidayDayHasData, visibleCardDays, cardWeekCount, type CardDayFilter } from '@/utils/holidayCardView';
import {
  resolveHolidayRange,
  isHolidayDayDisabled,
  getHolidayTodayState,
  getLocalDateStr,
  validateHolidayRangeInput,
  parseHolidayDateParam,
  type HolidayRangeSettings,
} from '@/utils/holidayRange';
import {
  resolveHolidayWinnerRange,
  periodDaysInMonth,
  hariPeriodeTerhitung,
  tanggalHariIniWib,
} from '@/utils/holidayOverallMetrics';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Printer,
  Edit2,
  Plus,
  User,
  Search,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Info,
  Clock,
  Sparkles,
  Lock,
  Settings,
  RefreshCw
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QURAN_SURAH_LIST, getSurahsInJuz, getVerseRangeInJuz } from '@/utils/quranData';
import { formatInstitution } from '@/lib/utils';
import { mootabaahService } from '@/services/mootabaahService';

/**
 * Padanan `update(ref(null), updates)` ala RTDB untuk dokumen D1:
 * kunci path absolut (mis. 'holiday_tasks/{santri}/{yyyy-MM}/{hari}') ditulis
 * pada dokumen tersebut, dan nilai `null` berarti hapus dokumen (beserta turunannya).
 */
const applyHolidayUpdates = async (updates: Record<string, any>) => {
  const writes: Record<string, any> = {};
  const deletions: string[] = [];
  for (const [path, value] of Object.entries(updates || {})) {
    if (value === null || value === undefined) deletions.push(path);
    else writes[path] = value;
  }
  if (Object.keys(writes).length > 0) await update(ref(null), writes);
  for (const path of deletions) await remove(ref(null, path));
};

interface SholatData {
  subuh: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isya: boolean;
}

interface TilawahData {
  waktu: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  awalHalaman?: string;
  akhirHalaman?: string;
}

interface MurojaahData {
  waktu?: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  keterangan: string;
  awalHalaman?: string;
  akhirHalaman?: string;
}

interface ZiyadahData {
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  keterangan: string;
  isMootabaah?: boolean;
}

interface DailyTask {
  sholat: SholatData;
  tilawah: TilawahData;
  murojaah: MurojaahData;
  ziyadah: ZiyadahData;
  membantOrangTua: boolean;
  dzikirPagi: boolean;
  dzikirSore: boolean;
  verifiedByParent: boolean;
  verifiedByGuru: boolean;
  catatan: string;
  tilawahSesi?: TilawahSesiItem[];
  murojaahSesi?: MurojaahSesiItem[];
}

interface TilawahSesiItem {
  waktu: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  awalHalaman?: string;
  akhirHalaman?: string;
}

interface MurojaahSesiItem {
  waktu: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  keterangan: string;
  awalHalaman?: string;
  akhirHalaman?: string;
}

interface ZiyadahData {
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  keterangan: string;
  awalHalaman?: string;
  akhirHalaman?: string;
  isMootabaah?: boolean;
}

interface HolidayTasks {
  [dayIndex: string]: DailyTask;
}

const DEFAULT_DAILY_TASK = (): DailyTask => ({
  sholat: { subuh: false, dhuhr: false, asr: false, maghrib: false, isya: false },
  tilawah: { waktu: '', juz: '', surat: '', awalAyat: '', akhirAyat: '' },
  murojaah: { juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' },
  ziyadah: { juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' },
  membantOrangTua: false,
  dzikirPagi: false,
  dzikirSore: false,
  verifiedByParent: false,
  verifiedByGuru: false,
  catatan: ''
});

const formatQuranTask = (data?: { juz?: string; surat?: string; awalAyat?: string; akhirAyat?: string; awalHalaman?: string; akhirHalaman?: string }): string => {
  if (!data) return '—';
  const { juz, surat, awalAyat, akhirAyat, awalHalaman, akhirHalaman } = data;
  if (!juz && !surat && !awalAyat && !akhirAyat) return '—';

  const parts: string[] = [];
  if (juz) parts.push(`Juz ${juz}`);
  if (surat) parts.push(`Surat ${surat}`);
  if (awalAyat) parts.push(`ayat ${awalAyat}`);
  if (akhirAyat) parts.push(`s.d ${akhirAyat}`);
  if (awalHalaman && akhirHalaman) {
    const totalPages = calculateQuranPages(juz || '', surat || '', awalAyat || '', akhirAyat || '', awalHalaman, akhirHalaman);
    parts.push(`(Hal. ${awalHalaman}-${akhirHalaman}, ${totalPages} hal)`);
  } else if (awalHalaman) {
    parts.push(`(Hal. ${awalHalaman})`);
  }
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

const generateEmptyTasks = (yearMonthStr?: string): HolidayTasks => {
  const ym = yearMonthStr || new Date().toISOString().substring(0, 7);
  const days = getDaysInMonth(ym);
  const tasks: HolidayTasks = {};
  for (let i = 1; i <= days; i++) {
    tasks[i.toString()] = DEFAULT_DAILY_TASK();
  }
  return tasks;
};

const getFullDateStr = (yearMonthStr: string, dayStr: string): string => {
  const parts = yearMonthStr.split('-');
  const year = parts[0];
  const month = parts[1].padStart(2, '0');
  const day = dayStr.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getFormattedDate = (yearMonthStr: string, dayStr: string): string => {
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(dayStr);
  const date = new Date(year, month - 1, day);
  const str = date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return str.replace('Minggu', 'Ahad');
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

const SESI_KEYS = ['subuh', 'dhuha', 'zhuhur', 'ashar', 'maghrib', 'isya_malam'] as const;
type SesiKey = typeof SESI_KEYS[number];

const SESI_LABELS: Record<SesiKey, string> = {
  subuh: 'Subuh',
  dhuha: 'Dhuha',
  zhuhur: 'Zhuhur',
  ashar: 'Ashar',
  maghrib: 'Maghrib',
  isya_malam: 'Isya & Malam'
};

const SESI_ICONS: Record<SesiKey, string> = {
  subuh: '🌙',
  dhuha: '🌤️',
  zhuhur: '☀️',
  ashar: '🌇',
  maghrib: '🌅',
  isya_malam: '🌃'
};

const SESI_SUB_WAKTU: Record<SesiKey, string[]> = {
  subuh: ["Qobla Shubuh", "Ba'da Shubuh"],
  dhuha: ["Waktu Dhuha"],
  zhuhur: ["Qobla Zhuhur", "Ba'da Zhuhur"],
  ashar: ["Qobla Ashar", "Ba'da Ashar"],
  maghrib: ["Qobla Maghrib", "Ba'da Maghrib"],
  isya_malam: ["Qobla Isya'", "Ba'da Isya'", "Sebelum Tidur", "Malam Hari"]
};

const getSesiList = (sesiData: any, fallback: any, type: 'tilawah' | 'murojaah'): any[] => {
  const list: any[] = [];
  
  // Check if we have the new keyed format
  const hasKeyedData = sesiData && SESI_KEYS.some(k => sesiData[k] && (sesiData[k].juz || sesiData[k].surat));

  if (hasKeyedData) {
    SESI_KEYS.forEach(key => {
      const item = sesiData[key];
      if (item && (item.juz || item.surat)) {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: item.waktu || SESI_SUB_WAKTU[key][0],
          juz: item.juz || '',
          surat: item.surat || '',
          awalAyat: item.awalAyat || '',
          akhirAyat: item.akhirAyat || '',
          keterangan: item.keterangan || '',
          isFilled: true
        });
      } else {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: SESI_SUB_WAKTU[key][0],
          juz: '',
          surat: '',
          awalAyat: '',
          akhirAyat: '',
          keterangan: '',
          isFilled: false
        });
      }
    });
    return list;
  }

  // Check if we have the old array format (transition data)
  const isArrayData = sesiData && Array.isArray(sesiData) && sesiData.length > 0;
  const isObjectArray = sesiData && !Array.isArray(sesiData) && Object.keys(sesiData).length > 0 && !SESI_KEYS.some(k => Object.keys(sesiData).includes(k));
  
  if (isArrayData || isObjectArray) {
    const rawItems = Array.isArray(sesiData) ? sesiData : Object.values(sesiData);
    SESI_KEYS.forEach(key => {
      const item = rawItems.find((r: any) => {
        const w = String(r.waktu || '').toLowerCase();
        if (key === 'subuh' && (w.includes('subuh') || w.includes('shubuh'))) return true;
        if (key === 'dhuha' && w.includes('dhuha')) return true;
        if (key === 'zhuhur' && (w.includes('zhuhur') || w.includes('dhuhr'))) return true;
        if (key === 'ashar' && w.includes('ashar')) return true;
        if (key === 'maghrib' && w.includes('maghrib')) return true;
        if (key === 'isya_malam' && (w.includes('isya') || w.includes('tidur') || w.includes('malam'))) return true;
        return false;
      });

      if (item && (item.juz || item.surat)) {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: item.waktu || SESI_SUB_WAKTU[key][0],
          juz: item.juz || '',
          surat: item.surat || '',
          awalAyat: item.awalAyat || '',
          akhirAyat: item.akhirAyat || '',
          keterangan: item.keterangan || '',
          isFilled: true
        });
      } else {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: SESI_SUB_WAKTU[key][0],
          juz: '',
          surat: '',
          awalAyat: '',
          akhirAyat: '',
          keterangan: '',
          isFilled: false
        });
      }
    });
    return list;
  }

  // Fallback to old single entry
  if (fallback?.juz || fallback?.surat) {
    const oldWaktu = fallback.waktu || '';
    let targetKey: SesiKey = 'subuh';
    if (oldWaktu.toLowerCase().includes('dhuha')) targetKey = 'dhuha';
    else if (oldWaktu.toLowerCase().includes('zhuhur') || oldWaktu.toLowerCase().includes('dhuhr')) targetKey = 'zhuhur';
    else if (oldWaktu.toLowerCase().includes('ashar')) targetKey = 'ashar';
    else if (oldWaktu.toLowerCase().includes('maghrib')) targetKey = 'maghrib';
    else if (oldWaktu.toLowerCase().includes('isya') || oldWaktu.toLowerCase().includes('tidur') || oldWaktu.toLowerCase().includes('malam')) targetKey = 'isya_malam';

    SESI_KEYS.forEach(key => {
      if (key === targetKey) {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: oldWaktu || SESI_SUB_WAKTU[key][0],
          juz: fallback.juz || '',
          surat: fallback.surat || '',
          awalAyat: fallback.awalAyat || '',
          akhirAyat: fallback.akhirAyat || '',
          keterangan: fallback.keterangan || '',
          isFilled: true
        });
      } else {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: SESI_SUB_WAKTU[key][0],
          juz: '',
          surat: '',
          awalAyat: '',
          akhirAyat: '',
          keterangan: '',
          isFilled: false
        });
      }
    });
    return list;
  }

  // Default empty list of 6 sessions
  SESI_KEYS.forEach(key => {
    list.push({
      key,
      label: SESI_LABELS[key],
      waktu: SESI_SUB_WAKTU[key][0],
      juz: '',
      surat: '',
      awalAyat: '',
      akhirAyat: '',
      keterangan: '',
      isFilled: false
    });
  });
  return list;
};

const QURAN_PAGE_OPTIONS = Array.from({ length: 604 }, (_, i) => (i + 1).toString());

const SURAHS_START_PAGES = [
  1, 2, 50, 77, 106, 128, 151, 177, 187, 208, // 1 - 10
  221, 235, 249, 255, 262, 267, 282, 293, 305, 312, // 11 - 20
  322, 332, 342, 350, 359, 367, 377, 385, 396, 404, // 21 - 30
  411, 415, 418, 428, 434, 440, 446, 453, 458, 467, // 31 - 40
  477, 483, 489, 496, 499, 502, 507, 511, 515, 518, // 41 - 50
  520, 523, 526, 528, 531, 534, 537, 542, 545, 549, // 51 - 60
  551, 553, 554, 556, 558, 560, 562, 564, 566, 568, // 61 - 70
  570, 572, 574, 575, 577, 578, 580, 582, 583, 585, // 71 - 80
  586, 587, 587, 589, 590, 591, 591, 592, 593, 594, // 81 - 90
  595, 595, 596, 596, 597, 597, 598, 598, 599, 599, // 91 - 100
  600, 600, 601, 601, 601, 602, 602, 602, 603, 603, // 101 - 110
  603, 604, 604, 604                                 // 111 - 114
];

const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
  202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582
];

interface PageMapEntry {
  page: number;
  surah: string;
  startVerse: number;
}

const QURAN_PAGE_MAP: PageMapEntry[] = [
  // Juz 1
  { page: 1, surah: 'Al-Fatihah', startVerse: 1 },
  { page: 2, surah: 'Al-Baqarah', startVerse: 1 },
  { page: 3, surah: 'Al-Baqarah', startVerse: 6 },
  { page: 4, surah: 'Al-Baqarah', startVerse: 17 },
  { page: 5, surah: 'Al-Baqarah', startVerse: 25 },
  { page: 6, surah: 'Al-Baqarah', startVerse: 30 },
  { page: 7, surah: 'Al-Baqarah', startVerse: 38 },
  { page: 8, surah: 'Al-Baqarah', startVerse: 49 },
  { page: 9, surah: 'Al-Baqarah', startVerse: 58 },
  { page: 10, surah: 'Al-Baqarah', startVerse: 62 },
  { page: 11, surah: 'Al-Baqarah', startVerse: 70 },
  { page: 12, surah: 'Al-Baqarah', startVerse: 77 },
  { page: 13, surah: 'Al-Baqarah', startVerse: 84 },
  { page: 14, surah: 'Al-Baqarah', startVerse: 89 },
  { page: 15, surah: 'Al-Baqarah', startVerse: 94 },
  { page: 16, surah: 'Al-Baqarah', startVerse: 102 },
  { page: 17, surah: 'Al-Baqarah', startVerse: 106 },
  { page: 18, surah: 'Al-Baqarah', startVerse: 113 },
  { page: 19, surah: 'Al-Baqarah', startVerse: 120 },
  { page: 20, surah: 'Al-Baqarah', startVerse: 127 },
  { page: 21, surah: 'Al-Baqarah', startVerse: 135 },
  // Juz 2
  { page: 22, surah: 'Al-Baqarah', startVerse: 142 },
  { page: 23, surah: 'Al-Baqarah', startVerse: 146 },
  { page: 24, surah: 'Al-Baqarah', startVerse: 154 },
  { page: 25, surah: 'Al-Baqarah', startVerse: 164 },
  { page: 26, surah: 'Al-Baqarah', startVerse: 170 },
  { page: 27, surah: 'Al-Baqarah', startVerse: 177 },
  { page: 28, surah: 'Al-Baqarah', startVerse: 182 },
  { page: 29, surah: 'Al-Baqarah', startVerse: 187 },
  { page: 30, surah: 'Al-Baqarah', startVerse: 191 },
  { page: 31, surah: 'Al-Baqarah', startVerse: 197 },
  { page: 32, surah: 'Al-Baqarah', startVerse: 203 },
  { page: 33, surah: 'Al-Baqarah', startVerse: 211 },
  { page: 34, surah: 'Al-Baqarah', startVerse: 216 },
  { page: 35, surah: 'Al-Baqarah', startVerse: 220 },
  { page: 36, surah: 'Al-Baqarah', startVerse: 225 },
  { page: 37, surah: 'Al-Baqarah', startVerse: 231 },
  { page: 38, surah: 'Al-Baqarah', startVerse: 234 },
  { page: 39, surah: 'Al-Baqarah', startVerse: 238 },
  { page: 40, surah: 'Al-Baqarah', startVerse: 246 },
  { page: 41, surah: 'Al-Baqarah', startVerse: 249 },
  // Juz 3
  { page: 42, surah: 'Al-Baqarah', startVerse: 253 },
  { page: 43, surah: 'Al-Baqarah', startVerse: 257 },
  { page: 44, surah: 'Al-Baqarah', startVerse: 260 },
  { page: 45, surah: 'Al-Baqarah', startVerse: 265 },
  { page: 46, surah: 'Al-Baqarah', startVerse: 270 },
  { page: 47, surah: 'Al-Baqarah', startVerse: 275 },
  { page: 48, surah: 'Al-Baqarah', startVerse: 282 },
  { page: 49, surah: 'Al-Baqarah', startVerse: 283 },
  { page: 50, surah: "Ali 'Imran", startVerse: 1 },
  { page: 51, surah: "Ali 'Imran", startVerse: 10 },
  { page: 52, surah: "Ali 'Imran", startVerse: 16 },
  { page: 53, surah: "Ali 'Imran", startVerse: 23 },
  { page: 54, surah: "Ali 'Imran", startVerse: 30 },
  { page: 55, surah: "Ali 'Imran", startVerse: 38 },
  { page: 56, surah: "Ali 'Imran", startVerse: 46 },
  { page: 57, surah: "Ali 'Imran", startVerse: 53 },
  { page: 58, surah: "Ali 'Imran", startVerse: 62 },
  { page: 59, surah: "Ali 'Imran", startVerse: 71 },
  { page: 60, surah: "Ali 'Imran", startVerse: 78 },
  { page: 61, surah: "Ali 'Imran", startVerse: 84 },
  // Juz 30
  { page: 582, surah: 'An-Naba\'', startVerse: 1 },
  { page: 583, surah: 'An-Naba\'', startVerse: 31 },
  { page: 584, surah: 'An-Nazi\'at', startVerse: 1 },
  { page: 585, surah: 'An-Nazi\'at', startVerse: 16 },
  { page: 586, surah: 'Abasa', startVerse: 1 },
  { page: 587, surah: 'At-Takwir', startVerse: 1 },
  { page: 588, surah: 'Al-Infitar', startVerse: 1 },
  { page: 589, surah: 'Al-Mutaffifin', startVerse: 1 },
  { page: 590, surah: 'Al-Insyiqaq', startVerse: 1 },
  { page: 591, surah: 'Al-Buruj', startVerse: 1 },
  { page: 592, surah: 'At-Tariq', startVerse: 1 },
  { page: 593, surah: 'Al-A\'la', startVerse: 1 },
  { page: 594, surah: 'Al-Ghasyiyah', startVerse: 1 },
  { page: 595, surah: 'Al-Fajr', startVerse: 1 },
  { page: 596, surah: 'Al-Balad', startVerse: 1 },
  { page: 597, surah: 'Asy-Syams', startVerse: 1 },
  { page: 598, surah: 'Ad-Duha', startVerse: 1 },
  { page: 599, surah: 'At-Tin', startVerse: 1 },
  { page: 600, surah: 'Al-\'Alaq', startVerse: 1 },
  { page: 601, surah: 'Al-Bayyinah', startVerse: 1 },
  { page: 602, surah: 'Al-\'Adiyat', startVerse: 1 },
  { page: 603, surah: 'At-Takatsur', startVerse: 1 },
  { page: 604, surah: 'Al-Fil', startVerse: 1 }
];

const getQuranDetailsFromPage = (page: number): { juz: string; surah: string; ayat: string } => {
  const entry = QURAN_PAGE_MAP.find(e => e.page === page);
  if (entry) {
    const juzNum = JUZ_START_PAGES.filter(p => p <= page).length;
    return {
      juz: juzNum.toString(),
      surah: entry.surah,
      ayat: entry.startVerse.toString()
    };
  }

  // Fallback umum jika di luar lookup table (Juz 4 s.d 29)
  const juzNum = JUZ_START_PAGES.filter(p => p <= page).length;
  let matchedSurahIndex = 0;
  for (let i = 0; i < SURAHS_START_PAGES.length; i++) {
    if (SURAHS_START_PAGES[i] <= page) {
      matchedSurahIndex = i;
    } else {
      break;
    }
  }
  const surahName = QURAN_SURAH_LIST[matchedSurahIndex]?.name || '';
  const surahsInJuz = getSurahsInJuz(juzNum);
  const surahInJuz = surahsInJuz.find(s => s.name === surahName);
  const startVerse = surahInJuz ? surahInJuz.startVerse : 1;

  return {
    juz: juzNum.toString(),
    surah: surahName,
    ayat: startVerse.toString()
  };
};

const estimateQuranPage = (juzStr: string, surahName: string, ayatStr: string): string => {
  const juz = Number(juzStr);
  const ayatNum = Number(ayatStr);
  if (!juz || !surahName || !ayatNum) return '';

  // 1. Cari letak halaman menggunakan pemetaan statis akurat jika tersedia
  const surahEntries = QURAN_PAGE_MAP.filter(entry => entry.surah === surahName);
  if (surahEntries.length > 0) {
    const matchedEntry = surahEntries
      .filter(entry => entry.startVerse <= ayatNum)
      .sort((a, b) => b.startVerse - a.startVerse)[0];
    if (matchedEntry) {
      return matchedEntry.page.toString();
    }
  }

  // 2. Fallback jika di luar cakupan pemetaan (Juz 4 s.d 29)
  const surahIndex = QURAN_SURAH_LIST.findIndex(s => s.name === surahName);
  if (surahIndex === -1) return '';

  const surahStartPage = SURAHS_START_PAGES[surahIndex];
  const nextSurahStartPage = surahIndex < 113 ? SURAHS_START_PAGES[surahIndex + 1] : 604;

  const juzStartPage = JUZ_START_PAGES[juz - 1];
  const juzEndPage = juz < 30 ? JUZ_START_PAGES[juz] - 1 : 604;

  // Tentukan rentang halaman khusus surah ini di dalam Juz ini
  const startPage = Math.max(juzStartPage, surahStartPage);
  const endPage = Math.min(juzEndPage, nextSurahStartPage - 1);
  const numPages = endPage - startPage + 1;

  // Ambil rentang ayat khusus surah ini di dalam Juz ini
  const surahsInJuz = getSurahsInJuz(juz);
  const surahInJuz = surahsInJuz.find(s => s.name === surahName);
  if (!surahInJuz) return startPage.toString();

  const totalVersesInJuzSegment = surahInJuz.endVerse - surahInJuz.startVerse + 1;
  const ayatIndexInJuzSegment = ayatNum - surahInJuz.startVerse;

  // Estimasi letak halaman secara linear di dalam segment surah
  const pageOffset = Math.min(numPages - 1, Math.floor(((ayatIndexInJuzSegment + 2.0) / totalVersesInJuzSegment) * numPages));
  let estPage = startPage + pageOffset;

  // Kasus khusus Juz 1: Al-Baqarah ayat 1 harus berada di halaman 2 (Al-Fatihah di halaman 1)
  if (juz === 1 && surahName === 'Al-Baqarah' && estPage === 1) {
    estPage = 2;
  }

  // Batasi (clamp) hasil akhir agar tidak melintasi batas segmen halaman surah
  const finalPage = Math.max(startPage, Math.min(endPage, estPage));
  return finalPage.toString();
};

const getQuranPageDecimal = (juz: number, surahName: string, ayatNum: number, isEnd: boolean): number => {
  const surahsInJuz = getSurahsInJuz(juz);
  if (surahsInJuz.length === 0) return juz === 1 ? 1.0 : (juz - 1) * 20 + 2.0;

  const totalVersesInJuz = surahsInJuz.reduce((sum, s) => sum + (s.endVerse - s.startVerse + 1), 0);
  if (totalVersesInJuz <= 0) return juz === 1 ? 1.0 : (juz - 1) * 20 + 2.0;

  let ayatIndexInJuz = 0;
  let found = false;
  for (const s of surahsInJuz) {
    if (s.name === surahName) {
      ayatIndexInJuz += (ayatNum - s.startVerse);
      found = true;
      break;
    } else {
      ayatIndexInJuz += (s.endVerse - s.startVerse + 1);
    }
  }

  const juzStartPage = JUZ_START_PAGES[juz - 1];
  const juzEndPage = juz < 30 ? JUZ_START_PAGES[juz] - 1 : 604;
  const numPagesInJuz = juzEndPage - juzStartPage + 1;

  // Proporsi linear posisi ayat di dalam Juz
  // Jika isEnd = true, kita tambahkan 1.0 agar kontribusi ayat tersebut terhitung penuh pada akhir pembacaan
  const offset = isEnd ? 1.0 : 0.0;
  const prop = (ayatIndexInJuz + offset) / totalVersesInJuz;
  
  let decimalPage = (juzStartPage - 0.5) + prop * numPagesInJuz;

  // Kasus khusus Juz 1: Al-Baqarah mulai di halaman 1.5 (yaitu halaman 2)
  if (juz === 1 && surahName === 'Al-Baqarah' && decimalPage < 1.5) {
    decimalPage = 1.5;
  }

  return Math.max(juzStartPage - 0.5, Math.min(juzEndPage + 0.5, decimalPage));
};

const getAyatRangeInPage = (juz: number, surahName: string, page: number): { first: number; last: number } => {
  const surahsInJuz = getSurahsInJuz(juz);
  let first = -1;
  let last = -1;

  for (const s of surahsInJuz) {
    if (s.name === surahName) {
      for (let a = s.startVerse; a <= s.endVerse; a++) {
        const est = Number(estimateQuranPage(juz.toString(), surahName, a.toString()));
        if (est === page) {
          if (first === -1) first = a;
          last = a;
        }
      }
    }
  }

  // Fallback jika tidak ditemukan
  if (first === -1) return { first: 1, last: 1 };
  return { first, last };
};

const calculateQuranPages = (juzStr: string, surahName: string, awalAyatStr: string, akhirAyatStr: string, awalHalamanStr: string, akhirHalamanStr: string): string => {
  const pageA = Number(awalHalamanStr);
  const pageB = Number(akhirHalamanStr);
  if (!pageA || !pageB) return '0.0';

  const juz = Number(juzStr);
  const awalAyat = Number(awalAyatStr);
  const akhirAyat = Number(akhirAyatStr);

  // Jika rentang ayat diisi lengkap, hitung berbasis batas ayat riil di halaman yang terpilih
  if (juz && surahName && awalAyat && akhirAyat) {
    if (awalAyat > akhirAyat) {
      return '0.0 (Rentang ayat terbalik)';
    }
    if (pageA === pageB) {
      const range = getAyatRangeInPage(juz, surahName, pageA);
      const totalAyatDiHalaman = range.last - range.first + 1;
      if (totalAyatDiHalaman <= 0) return '1.0';

      const readStart = Math.max(range.first, awalAyat);
      const readEnd = Math.min(range.last, akhirAyat);
      const totalAyatDibaca = Math.max(0, readEnd - readStart + 1);

      const prop = totalAyatDibaca / totalAyatDiHalaman;
      const finalVal = Math.max(0.1, prop);
      return finalVal.toFixed(1);
    } else {
      let total = Math.max(0, pageB - pageA - 1);

      // Tambahkan kontribusi halaman awal
      const rangeA = getAyatRangeInPage(juz, surahName, pageA);
      const totalAyatDiPageA = rangeA.last - rangeA.first + 1;
      if (totalAyatDiPageA > 0) {
        const readStart = Math.max(rangeA.first, awalAyat);
        const readEnd = Math.min(rangeA.last, rangeA.last);
        const propA = Math.max(0, readEnd - readStart + 1) / totalAyatDiPageA;
        total += propA;
      } else {
        total += 1.0;
      }

      // Tambahkan kontribusi halaman akhir
      const rangeB = getAyatRangeInPage(juz, surahName, pageB);
      const totalAyatDiPageB = rangeB.last - rangeB.first + 1;
      if (totalAyatDiPageB > 0) {
        const readStart = Math.max(rangeB.first, rangeB.first);
        const readEnd = Math.min(rangeB.last, akhirAyat);
        const propB = Math.max(0, readEnd - readStart + 1) / totalAyatDiPageB;
        total += propB;
      } else {
        total += 1.0;
      }

      const finalVal = Math.max(0.1, total);
      return finalVal.toFixed(1);
    }
  }

  // Fallback ke hitungan manual selisih halaman
  return (pageB - pageA + 1).toFixed(1);
};

const makeTilawahSesiRecord = (): Record<SesiKey, TilawahSesiItem> => {
  return Object.fromEntries(SESI_KEYS.map(k => [k, { waktu: SESI_SUB_WAKTU[k][0], juz: '', surat: '', awalAyat: '', akhirAyat: '', awalHalaman: '', akhirHalaman: '' }])) as Record<SesiKey, TilawahSesiItem>;
};

const makeMurojaahSesiRecord = (): Record<SesiKey, MurojaahSesiItem> => {
  return Object.fromEntries(SESI_KEYS.map(k => [k, { waktu: SESI_SUB_WAKTU[k][0], juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '', awalHalaman: '', akhirHalaman: '' }])) as Record<SesiKey, MurojaahSesiItem>;
};

const getDayStatus = (dayData?: DailyTask): 'full' | 'partial' | 'empty' => {
  if (!dayData) return 'empty';
  const hasSholat = Object.values(dayData.sholat).some(Boolean);
  const hasTilawahSesi = dayData.tilawahSesi && Object.values(dayData.tilawahSesi).some((s: any) => s.juz || s.surat);
  const hasTilawah = !!(dayData.tilawah?.juz || dayData.tilawah?.surat) || !!hasTilawahSesi;
  const hasMurojaahSesi = dayData.murojaahSesi && Object.values(dayData.murojaahSesi).some((s: any) => s.juz || s.surat);
  const hasMurojaah = !!(dayData.murojaah?.juz || dayData.murojaah?.surat) || !!hasMurojaahSesi;
  const hasZiyadah = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat);
  const hasQuran = hasTilawah || hasMurojaah || hasZiyadah;
  const hasBantu = !!dayData.membantOrangTua;
  const hasDzikir = !!(dayData.dzikirPagi || dayData.dzikirSore);

  const hasData = hasSholat || hasQuran || hasBantu || hasDzikir || !!dayData.catatan;
  if (!hasData) return 'empty';

  // Check if complete: 5 sholat, Quran filled, Bantu Ortu, and Dzikir Pagi+Sore checked
  const sholatComplete = Object.values(dayData.sholat).filter(Boolean).length === 5;
  const dzikirComplete = !!(dayData.dzikirPagi && dayData.dzikirSore);
  if (sholatComplete && hasQuran && hasBantu && dzikirComplete) {
    return 'full';
  }
  return 'partial';
};

const RequiredBadge = () => (
  <span className="px-1.5 py-0.5 rounded-full text-[8px] font-black tracking-normal align-middle bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
    Wajib
  </span>
);

const TugasLiburanPage = () => {
  const { currentUser, role, position, roles, positions } = useAuth();
  const { students, loading: loadingStudents, error: studentError, refetchStudents, dormitoryOptions, institutions, guruHalaqahOptions } = useStudentData();

  const userRoles = roles || [];
  const userPositions = positions || [];
  const isAdmin = role === 'admin' ||
    role === 'super_admin' ||
    role === 'superadmin' ||
    userRoles.includes('admin') ||
    userRoles.includes('super_admin') ||
    userRoles.includes('superadmin') ||
    position === 'TU' ||
    position === 'Tata Usaha' ||
    position === 'Kepala Sekolah' ||
    position === 'Admin' ||
    position === 'Super Admin' ||
    userPositions.includes('TU') ||
    userPositions.includes('Tata Usaha') ||
    userPositions.includes('Kepala Sekolah') ||
    userPositions.includes('Admin') ||
    userPositions.includes('Super Admin');
  const { toast } = useToast();
  const confirm = useConfirm();

  const [activeMainTab, setActiveMainTab] = useState<'individual' | 'overall'>('individual');
  const [allStudentsTasks, setAllStudentsTasks] = useState<any>({});
  const [loadingAllTasks, setLoadingAllTasks] = useState<boolean>(false);

  const [parentSantriId, setParentSantriId] = useState<string | null>(null);
  const [parentChildrenIds, setParentChildrenIds] = useState<string[]>([]);
  const [graduatedStudentData, setGraduatedStudentData] = useState<any>(null);
  const [loadingGraduatedCheck, setLoadingGraduatedCheck] = useState<boolean>(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedInst, setSelectedInst] = useState<string>('all');
  const [selectedKelas, setSelectedKelas] = useState<string>('all');
  const [selectedGuru, setSelectedGuru] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [tasks, setTasks] = useState<HolidayTasks>(generateEmptyTasks());
  const [loadingTasks, setLoadingTasks] = useState<boolean>(false);
  const [tasksLoadedKey, setTasksLoadedKey] = useState<string>('');
  const [syncingMootabaah, setSyncingMootabaah] = useState<boolean>(false);
  
  // Dialog states
  const [isEditDialogOpen, setIsEditDialogOpen] = useState<boolean>(false);
  const [activeEditDay, setActiveEditDay] = useState<string | null>(null);
  const [editSholat, setEditSholat] = useState<SholatData>({ subuh: false, dhuhr: false, asr: false, maghrib: false, isya: false });
  const [editTilawah, setEditTilawah] = useState<TilawahData>({ waktu: '', juz: '', surat: '', awalAyat: '', akhirAyat: '' });
  const [editWaktuSelected, setEditWaktuSelected] = useState<string[]>([]);
  // Fixed 6-session states (keyed by SESI_KEY)
  const [editTilawahSesi, setEditTilawahSesi] = useState<Record<SesiKey, TilawahSesiItem>>(makeTilawahSesiRecord());
  const [editMurojaahSesi, setEditMurojaahSesi] = useState<Record<SesiKey, MurojaahSesiItem>>(makeMurojaahSesiRecord());
  const [expandedTilawahSesi, setExpandedTilawahSesi] = useState<Record<SesiKey, boolean>>(Object.fromEntries(SESI_KEYS.map(k => [k, false])) as Record<SesiKey, boolean>);
  const [expandedMurojaahSesi, setExpandedMurojaahSesi] = useState<Record<SesiKey, boolean>>(Object.fromEntries(SESI_KEYS.map(k => [k, false])) as Record<SesiKey, boolean>);
  const [lockedTilawahSesi, setLockedTilawahSesi] = useState<Record<SesiKey, boolean>>(Object.fromEntries(SESI_KEYS.map(k => [k, true])) as Record<SesiKey, boolean>);
  const [lockedMurojaahSesi, setLockedMurojaahSesi] = useState<Record<SesiKey, boolean>>(Object.fromEntries(SESI_KEYS.map(k => [k, true])) as Record<SesiKey, boolean>);
  const [editMurojaah, setEditMurojaah] = useState<MurojaahData>({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' });
  const [editZiyadah, setEditZiyadah] = useState<ZiyadahData>({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' });
  const [editMembantOrangTua, setEditMembantOrangTua] = useState<boolean>(false);
  const [editDzikirPagi, setEditDzikirPagi] = useState<boolean>(false);
  const [editDzikirSore, setEditDzikirSore] = useState<boolean>(false);
  const [editVerifiedByParent, setEditVerifiedByParent] = useState<boolean>(false);
  const [editVerifiedByGuru, setEditVerifiedByGuru] = useState<boolean>(false);
  const [editCatatan, setEditCatatan] = useState<string>('');
  const [showEditDetails, setShowEditDetails] = useState<boolean>(false);

  // Memoized children list for parents
  const parentChildren = React.useMemo(() => {
    if (role !== 'ortu' || !students || parentChildrenIds.length === 0) return [];
    return students.filter(s => parentChildrenIds.includes(s.id));
  }, [students, role, parentChildrenIds]);

  // Holiday settings
  const [holidaySettings, setHolidaySettings] = useState<HolidayRangeSettings | null>(null);
  const [holidaySettingsLoaded, setHolidaySettingsLoaded] = useState<boolean>(false);
  const [isSettingsDialogOpen, setIsSettingsDialogOpen] = useState<boolean>(false);
  const [editStartDate, setEditStartDate] = useState<string>('');
  const [editEndDate, setEditEndDate] = useState<string>('');
  const [editAllowOutsideRange, setEditAllowOutsideRange] = useState<boolean>(false);
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [isDeletingOutsideRange, setIsDeletingOutsideRange] = useState<boolean>(false);

  // Helper to check if a date string (day number string e.g. "5") is outside the allowed range for wali_santri
  const isDateDisabled = (dayStr: string) => {
    const fullDateStr = getFullDateStr(selectedYearMonth, dayStr);
    return isHolidayDayDisabled(role, holidaySettings, fullDateStr);
  };

  // ?isi=YYYY-MM-DD dari tombol "Isi Tugas Liburan Hari Ini" di dashboard ortu
  const [isiDateParam] = useState<string | null>(() =>
    parseHolidayDateParam(new URLSearchParams(window.location.search).get('isi'))
  );
  const [pendingOpenDay, setPendingOpenDay] = useState<string | null>(() =>
    isiDateParam ? String(Number(isiDateParam.slice(8, 10))) : null
  );

  const [viewMode, setViewMode] = useState<'calendar' | 'card' | 'table'>(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    if (mode === 'card' || mode === 'table' || mode === 'calendar') return mode;
    return typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'calendar';
  });
  const [selectedYearMonth, setSelectedYearMonth] = useState<string>(() => {
    if (isiDateParam) return isiDateParam.slice(0, 7);
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [cardDayFilter, setCardDayFilter] = useState<CardDayFilter>('all');
  const [cardWeek, setCardWeek] = useState<number>(() => {
    const day = isiDateParam ? Number(isiDateParam.slice(8, 10)) : new Date().getDate();
    return Math.ceil(day / 7);
  });
  const [otherMonthsWithData, setOtherMonthsWithData] = useState<string[]>([]);

  // Helper variables for dynamic filtering of Quran fields
  const tilawahJuzNum = Number(editTilawah.juz) || null;
  const validTilawahSurahs = tilawahJuzNum ? getSurahsInJuz(tilawahJuzNum) : QURAN_SURAH_LIST;
  const selectedTilawahSurahInfo = QURAN_SURAH_LIST.find(s => s.name === editTilawah.surat);
  const tilawahVerseRange = (tilawahJuzNum && selectedTilawahSurahInfo) 
    ? getVerseRangeInJuz(tilawahJuzNum, selectedTilawahSurahInfo.number) 
    : null;
  const tilawahStartVerse = tilawahVerseRange ? tilawahVerseRange.startVerse : 1;
  const tilawahEndVerse = tilawahVerseRange 
    ? tilawahVerseRange.endVerse 
    : (selectedTilawahSurahInfo ? selectedTilawahSurahInfo.totalVerses : 1);
  const tilawahVerseOptions = Array.from(
    { length: tilawahEndVerse - tilawahStartVerse + 1 }, 
    (_, i) => tilawahStartVerse + i
  );

  const murojaahJuzNum = Number(editMurojaah.juz) || null;
  const validMurojaahSurahs = murojaahJuzNum ? getSurahsInJuz(murojaahJuzNum) : QURAN_SURAH_LIST;
  const selectedMurojaahSurahInfo = QURAN_SURAH_LIST.find(s => s.name === editMurojaah.surat);
  const murojaahVerseRange = (murojaahJuzNum && selectedMurojaahSurahInfo) 
    ? getVerseRangeInJuz(murojaahJuzNum, selectedMurojaahSurahInfo.number) 
    : null;
  const murojaahStartVerse = murojaahVerseRange ? murojaahVerseRange.startVerse : 1;
  const murojaahEndVerse = murojaahVerseRange 
    ? murojaahVerseRange.endVerse 
    : (selectedMurojaahSurahInfo ? selectedMurojaahSurahInfo.totalVerses : 1);
  const murojaahVerseOptions = Array.from(
    { length: murojaahEndVerse - murojaahStartVerse + 1 }, 
    (_, i) => murojaahStartVerse + i
  );

  const ziyadahJuzNum = Number(editZiyadah.juz) || null;
  const validZiyadahSurahs = ziyadahJuzNum ? getSurahsInJuz(ziyadahJuzNum) : QURAN_SURAH_LIST;
  const selectedZiyadahSurahInfo = QURAN_SURAH_LIST.find(s => s.name === editZiyadah.surat);
  const ziyadahVerseRange = (ziyadahJuzNum && selectedZiyadahSurahInfo) 
    ? getVerseRangeInJuz(ziyadahJuzNum, selectedZiyadahSurahInfo.number) 
    : null;
  const ziyadahStartVerse = ziyadahVerseRange ? ziyadahVerseRange.startVerse : 1;
  const ziyadahEndVerse = ziyadahVerseRange 
    ? ziyadahVerseRange.endVerse 
    : (selectedZiyadahSurahInfo ? selectedZiyadahSurahInfo.totalVerses : 1);
  const ziyadahVerseOptions = Array.from(
    { length: ziyadahEndVerse - ziyadahStartVerse + 1 }, 
    (_, i) => ziyadahStartVerse + i
  );

  // Handlers for automatic cascading resets on selection change
  const handleTilawahJuzChange = (val: string) => {
    const juz = val === '__none__' ? '' : val;
    setEditTilawah(prev => {
      let nextSurat = prev.surat;
      if (juz) {
        const validSurahs = getSurahsInJuz(Number(juz));
        const isValid = validSurahs.some(s => s.name === prev.surat);
        if (!isValid) nextSurat = '';
      }
      return {
        ...prev,
        juz,
        surat: nextSurat,
        awalAyat: '',
        akhirAyat: ''
      };
    });
  };

  const handleTilawahSuratChange = (val: string) => {
    const surat = val === '__none__' ? '' : val;
    setEditTilawah(prev => ({
      ...prev,
      surat,
      awalAyat: '',
      akhirAyat: ''
    }));
  };

  const handleMurojaahJuzChange = (val: string) => {
    const juz = val === '__none__' ? '' : val;
    setEditMurojaah(prev => {
      let nextSurat = prev.surat;
      if (juz) {
        const validSurahs = getSurahsInJuz(Number(juz));
        const isValid = validSurahs.some(s => s.name === prev.surat);
        if (!isValid) nextSurat = '';
      }
      return {
        ...prev,
        juz,
        surat: nextSurat,
        awalAyat: '',
        akhirAyat: ''
      };
    });
  };

  const handleMurojaahSuratChange = (val: string) => {
    const surat = val === '__none__' ? '' : val;
    setEditMurojaah(prev => ({
      ...prev,
      surat,
      awalAyat: '',
      akhirAyat: ''
    }));
  };

  const handleZiyadahJuzChange = (val: string) => {
    const juz = val === '__none__' ? '' : val;
    setEditZiyadah(prev => {
      let nextSurat = prev.surat;
      if (juz) {
        const validSurahs = getSurahsInJuz(Number(juz));
        const isValid = validSurahs.some(s => s.name === prev.surat);
        if (!isValid) nextSurat = '';
      }
      return {
        ...prev,
        juz,
        surat: nextSurat,
        awalAyat: '',
        akhirAyat: ''
      };
    });
  };

  const handleZiyadahSuratChange = (val: string) => {
    const surat = val === '__none__' ? '' : val;
    setEditZiyadah(prev => ({
      ...prev,
      surat,
      awalAyat: '',
      akhirAyat: ''
    }));
  };

  // 1. Resolve student if parent (ortu)
  useEffect(() => {
    if (!currentUser || role !== 'ortu') return;

    const fetchParentSantri = async () => {
      setLoadingGraduatedCheck(true);
      try {
        // Profil orang tua dibaca dari tabel D1 `users` lewat /api/users
        const val = await getUserProfile(currentUser.uid);
        if (val) {
          // Kunci tautan bisa berbentuk NIK/HP/`nis_*` warisan lama, bukan
          // `students.id`. Selalu resolusi ke id kanonik sebelum dipakai.
          const allStuds = await getStudents({ includeInactive: true });
          let rawIds = (Array.isArray(val.santriIds) && val.santriIds.length > 0)
            ? val.santriIds.map(String)
            : (val.santriId ? [String(val.santriId)] : []);
          let tertaut = siswaTertaut(rawIds, allStuds);
          // Hanya hasil resolusi/auto-link yang boleh ditulis balik ke profil.
          let tautanTerverifikasi = tertaut.length > 0;

          // AUTO-LINK MECHANISM FOR ORTU WITHOUT LINKED CHILDREN
          if (tertaut.length === 0 && currentUser.email) {
            try {
              const emailUser = currentUser.email.split('@')[0];
              const matchedStudentIds: string[] = [];

              const cleanPhoneNumber = (phone: any): string => {
                if (!phone) return '';
                let str = String(phone).trim();
                str = str.replace(/[\s\-\(\)\+]/g, '');
                if (str.startsWith('62')) {
                  str = '0' + str.slice(2);
                }
                return str;
              };

              allStuds.forEach((sVal: any) => {
                const sId = sVal.id;
                // Cocokkan berdasarkan NIK (jika email user adalah 16 digit NIK)
                if (emailUser.length === 16 && /^\d+$/.test(emailUser)) {
                  const sNik = sVal.nik || sVal.NIK || '';
                  if (sNik === emailUser) {
                    matchedStudentIds.push(sId);
                  }
                }

                const parentPhone = val.phoneNumber || val.phone || val.no_hp || '';
                const cleanParentPhone = cleanPhoneNumber(parentPhone);
                const cleanEmailPhone = cleanPhoneNumber(emailUser);

                if (sVal.hpOrtu) {
                  const sPhones = String(sVal.hpOrtu)
                    .split(/[\/,\;]/)
                    .map(num => cleanPhoneNumber(num))
                    .filter(Boolean);

                  if (
                    (cleanParentPhone && sPhones.includes(cleanParentPhone)) ||
                    (cleanEmailPhone && cleanEmailPhone.startsWith('08') && sPhones.includes(cleanEmailPhone))
                  ) {
                    if (!matchedStudentIds.includes(sId)) {
                      matchedStudentIds.push(sId);
                    }
                  }
                }
              });

              if (matchedStudentIds.length > 0) {
                console.log(`Auto-linked parent ${currentUser.uid} on tasks page to students:`, matchedStudentIds);
                rawIds = Array.from(new Set([...matchedStudentIds, ...rawIds]));
                tertaut = siswaTertaut(rawIds, allStuds);
                tautanTerverifikasi = tertaut.length > 0;
              }
            } catch (autoLinkErr) {
              console.warn("Gagal melakukan auto-link santri di halaman tugas:", autoLinkErr);
            }
          }

          // Akun wali menerima GET /api/students yang sudah DIBATASI Worker ke
          // anak tertaut (dan tanpa NIK), jadi daftar itu sendiri adalah bukti
          // tautan saat kunci profil masih berbentuk NIK/HP.
          if (tertaut.length === 0 && rawIds.length > 0 && allStuds.length > 0) {
            tertaut = allStuds.slice();
          }

          const kunciTersimpan = susunKunciTertaut(rawIds, tertaut);
          setParentChildrenIds(kunciTersimpan);

          if (tertaut.length > 0) {
            const kunciAktif = val.santriId || rawIds[0] || '';
            const kunciEmail = currentUser.email?.toLowerCase().endsWith('@ortu.icentre.id')
              ? currentUser.email.split('@')[0]
              : '';
            const aktif = tertaut.find((s) => cocokKunciSantri(kunciAktif, s))
              || (kunciEmail ? tertaut.find((s) => cocokKunciSantri(kunciEmail, s)) : undefined)
              || tertaut[0];
            const activeId = String(aktif.id);
            setParentSantriId(activeId);
            setSelectedStudentId(activeId);

            // Rapikan tautan profil sekali agar halaman lain ikut memakai id kanonik.
            // Jangan menulis hasil fallback daftar server: hanya resolusi kunci dan
            // auto-link yang terbukti merujuk anak tertentu.
            const sudahRapi = kunciTersimpan.length === rawIds.length
              && kunciTersimpan.every((id, i) => id === rawIds[i]);
            if (tautanTerverifikasi && (!sudahRapi || String(val.santriId || '') !== activeId)) {
              upsertUserProfile(currentUser.uid, {
                santriId: activeId,
                santriIds: kunciTersimpan,
              }).catch((syncErr) => console.warn('Gagal merapikan tautan profil wali:', syncErr));
            }

            if (aktif.status === 'Lulus' || aktif.status === 'Non-Aktif') {
              setGraduatedStudentData(aktif);
            } else {
              setGraduatedStudentData(null);
            }
          } else if (kunciTersimpan.length > 0) {
            // Belum ada yang cocok: biarkan UI memakai kunci tersimpan apa adanya.
            setParentSantriId(kunciTersimpan[0]);
            setSelectedStudentId(kunciTersimpan[0]);
            setGraduatedStudentData(null);
          }
        }
      } catch (err) {
        console.error('Error fetching parent student mapping:', err);
      } finally {
        setLoadingGraduatedCheck(false);
      }
    };

    fetchParentSantri();
  }, [currentUser, role]);

  // 2. Default selection for admin/guru (select first student when list loaded)
  useEffect(() => {
    if (role !== 'ortu' && students && students.length > 0 && !selectedStudentId) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, role, selectedStudentId]);

  // 2b. OPTIMIZED: All tasks overview - one-time fetch (guru lihat snapshot, bukan real-time)
  useEffect(() => {
    if (role === 'ortu') return;
    setLoadingAllTasks(true);
    get(ref(null, 'holiday_tasks')).then(snapshot => {
      setAllStudentsTasks(snapshot.exists() ? snapshot.val() : {});
      setLoadingAllTasks(false);
    }).catch(error => {
      console.error('Error fetching all students tasks:', error);
      setLoadingAllTasks(false);
    });
  }, [role]);

  // 2.5 Auto-detect other months with data
  useEffect(() => {
    if (!selectedStudentId) {
      setOtherMonthsWithData([]);
      return;
    }
    const parentRef = ref(null, `holiday_tasks/${selectedStudentId}`);
    get(parentRef).then((snap) => {
      if (snap.exists()) {
        const val = snap.val();
        const months = Object.keys(val).filter(m => {
          const monthData = val[m];
          return monthData && typeof monthData === 'object' && Object.keys(monthData).length > 0;
        });
        setOtherMonthsWithData(months);
      } else {
        setOtherMonthsWithData([]);
      }
    }).catch(err => {
      console.error(err);
      setOtherMonthsWithData([]);
    });
  }, [selectedStudentId, tasks]);

  // 3. Fetch student's holiday task records once for the selected month to reduce RTDB subscriptions
  useEffect(() => {
    if (!selectedStudentId) return;

    let isMounted = true;
    setLoadingTasks(true);
    setTasksLoadedKey('');

    const fetchStudentTasks = async () => {
      try {
        const snapshot = await get(ref(null, `holiday_tasks/${selectedStudentId}/${selectedYearMonth}`));
        if (!isMounted) return;

        if (snapshot.exists()) {
          const dbTasks = snapshot.val();
          const fullTasks = generateEmptyTasks(selectedYearMonth);
          Object.keys(dbTasks).forEach((day) => {
            if (fullTasks[day]) {
              fullTasks[day] = {
                sholat: { ...fullTasks[day].sholat, ...(dbTasks[day].sholat || {}) },
                tilawah: { ...fullTasks[day].tilawah, ...(dbTasks[day].tilawah || {}) },
                murojaah: { ...fullTasks[day].murojaah, ...(dbTasks[day].murojaah || {}) },
                ziyadah: { ...fullTasks[day].ziyadah, ...(dbTasks[day].ziyadah || {}) },
                membantOrangTua: !!dbTasks[day].membantOrangTua,
                dzikirPagi: !!dbTasks[day].dzikirPagi,
                dzikirSore: !!dbTasks[day].dzikirSore,
                verifiedByParent: !!dbTasks[day].verifiedByParent,
                verifiedByGuru: !!dbTasks[day].verifiedByGuru,
                catatan: dbTasks[day].catatan || '',
                tilawahSesi: dbTasks[day].tilawahSesi || undefined,
                murojaahSesi: dbTasks[day].murojaahSesi || undefined
              };
            }
          });
          setTasks(fullTasks);
        } else {
          setTasks(generateEmptyTasks(selectedYearMonth));
        }
        setTasksLoadedKey(`${selectedStudentId}/${selectedYearMonth}`);
      } catch (error) {
        console.error('Error fetching tasks:', error);
        if (isMounted) {
          setTasks(generateEmptyTasks(selectedYearMonth));
          setTasksLoadedKey(`${selectedStudentId}/${selectedYearMonth}`);
        }
      } finally {
        if (isMounted) setLoadingTasks(false);
      }
    };

    fetchStudentTasks();
    return () => {
      isMounted = false;
    };
  }, [selectedStudentId, selectedYearMonth]);

  // 4. OPTIMIZED: Holiday settings - one-time fetch (config jarang berubah)
  useEffect(() => {
    get(ref(null, 'settings/holiday_tasks')).then(snapshot => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setHolidaySettings(val);
        setEditStartDate(val.startDate || '');
        setEditEndDate(val.endDate || '');
        setEditAllowOutsideRange(!!val.allowOutsideRange);
      } else {
        setHolidaySettings(null);
        setEditStartDate('');
        setEditEndDate('');
        setEditAllowOutsideRange(false);
      }
    }).catch(error => {
      console.error('Error fetching holiday settings:', error);
    }).finally(() => {
      setHolidaySettingsLoaded(true);
    });
  }, []);

  // Get available classes based on selected institution
  const availableKelas = React.useMemo(() => {
    const classSet = new Set<string>();
    students.forEach((s) => {
      let instMatch = false;
      if (selectedInst === 'all') {
        instMatch = true;
      } else {
        const cleanInst = formatInstitution(s.tingkat);
        if (selectedInst === 'SMPITA') {
          instMatch = cleanInst === 'SMP' || cleanInst === 'SMPITA';
        } else if (selectedInst === 'SMAITA') {
          instMatch = cleanInst === 'SMA' || cleanInst === 'SMAITA';
        } else {
          instMatch = cleanInst === selectedInst;
        }
      }
      if (instMatch && s.kelas) {
        const c = String(s.kelas).trim();
        if (c) {
          classSet.add(c);
        }
      }
    });
    return Array.from(classSet).sort();
  }, [students, selectedInst]);

  // Filter student list based on search term, institution, class, and guru halaqah
  const filteredStudents = React.useMemo(() => {
    let filtered = [...students];

    // Filter by institution
    if (selectedInst !== 'all') {
      filtered = filtered.filter(s => {
        const cleanInst = formatInstitution(s.tingkat);
        if (selectedInst === 'SMPITA') return cleanInst === 'SMP' || cleanInst === 'SMPITA';
        if (selectedInst === 'SMAITA') return cleanInst === 'SMA' || cleanInst === 'SMAITA';
        return cleanInst === selectedInst;
      });
    }

    // Filter by class
    if (selectedKelas !== 'all') {
      filtered = filtered.filter(s => s.kelas === selectedKelas);
    }

    // Filter by guru halaqah
    if (selectedGuru !== 'all') {
      filtered = filtered.filter(s => s.guruHalaqah && isSameTeacher(s.guruHalaqah, selectedGuru));
    }

    // Filter by search query
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(s => 
        (s.nama && s.nama.toLowerCase().includes(q)) || 
        (s.nis && s.nis.toLowerCase().includes(q)) ||
        (s.nisn && s.nisn.toLowerCase().includes(q))
      );
    }

    return filtered.sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
  }, [students, selectedInst, selectedKelas, selectedGuru, searchTerm]);

  // Auto-select first student in filtered list if current selected is not in it
  useEffect(() => {
    if (role === 'ortu' || loadingStudents) return;
    if (filteredStudents.length > 0) {
      const isCurrentInFiltered = filteredStudents.some(s => s.id === selectedStudentId);
      if (!isCurrentInFiltered) {
        setSelectedStudentId(filteredStudents[0].id);
      }
    } else {
      setSelectedStudentId('');
    }
  }, [filteredStudents, selectedStudentId, role, loadingStudents]);

  // Get current selected student details
  const selectedStudent = React.useMemo(() => {
    return students.find(s => s.id === selectedStudentId);
  }, [students, selectedStudentId]);

  const isAkhwatStudent = React.useMemo(() => {
    if (!selectedStudent) return false;
    const sAny = selectedStudent as any;
    const jk = String(sAny.jenisKelamin || sAny.JK || sAny.Gender || '').trim().toLowerCase();
    return jk === 'p' || jk === 'perempuan' || jk === 'akhwat' || jk === 'female';
  }, [selectedStudent]);

  const isMTA = React.useMemo(() => {
    if (!selectedStudent) return false;
    return formatInstitution(selectedStudent.tingkat) === 'MTA';
  }, [selectedStudent]);

  // Handle open edit dialog for a specific day
  const handleOpenEdit = (dayIndex: string) => {
    const dayData = tasks[dayIndex] || DEFAULT_DAILY_TASK();
    setActiveEditDay(dayIndex);
    setEditSholat({ ...dayData.sholat });
    setEditTilawah({ ...dayData.tilawah });
    const waktuArr = dayData.tilawah.waktu
      ? dayData.tilawah.waktu.split(',').map(w => w.trim()).filter(Boolean)
      : [];
    setEditWaktuSelected(waktuArr);
    // Load fixed 6-session data (keyed format), with migration from old formats
    const tilawahRec = makeTilawahSesiRecord();
    const murojaahRec = makeMurojaahSesiRecord();
    const expandT: Record<SesiKey, boolean> = Object.fromEntries(SESI_KEYS.map(k => [k, false])) as Record<SesiKey, boolean>;
    const expandM: Record<SesiKey, boolean> = Object.fromEntries(SESI_KEYS.map(k => [k, false])) as Record<SesiKey, boolean>;

    if (dayData.tilawahSesi && typeof dayData.tilawahSesi === 'object' && !Array.isArray(dayData.tilawahSesi)) {
      // New keyed format
      SESI_KEYS.forEach(k => {
        const item = (dayData.tilawahSesi as any)[k];
        if (item) { tilawahRec[k] = { waktu: item.waktu || SESI_SUB_WAKTU[k][0], juz: item.juz || '', surat: item.surat || '', awalAyat: item.awalAyat || '', akhirAyat: item.akhirAyat || '', awalHalaman: item.awalHalaman || '', akhirHalaman: item.akhirHalaman || '' }; if (item.juz || item.surat) expandT[k] = true; }
      });
    } else if (dayData.tilawahSesi && Array.isArray(dayData.tilawahSesi) && dayData.tilawahSesi.length > 0) {
      // Old array format migration: map by waktu keyword
      (dayData.tilawahSesi as TilawahSesiItem[]).forEach((item: TilawahSesiItem) => {
        const w = String(item.waktu || '').toLowerCase();
        let targetKey: SesiKey = 'subuh';
        if (w.includes('dhuha')) targetKey = 'dhuha';
        else if (w.includes('zhuhur') || w.includes('dhuhr') || w.includes('zuhur')) targetKey = 'zhuhur';
        else if (w.includes('ashar')) targetKey = 'ashar';
        else if (w.includes('maghrib')) targetKey = 'maghrib';
        else if (w.includes('isya') || w.includes('tidur') || w.includes('malam')) targetKey = 'isya_malam';
        tilawahRec[targetKey] = { waktu: item.waktu || SESI_SUB_WAKTU[targetKey][0], juz: item.juz || '', surat: item.surat || '', awalAyat: item.awalAyat || '', akhirAyat: item.akhirAyat || '', awalHalaman: item.awalHalaman || '', akhirHalaman: item.akhirHalaman || '' };
        if (item.juz || item.surat) expandT[targetKey] = true;
      });
    } else if (dayData.tilawah?.juz || dayData.tilawah?.surat) {
      // Backward compat: old single-field format
      tilawahRec['subuh'] = { waktu: dayData.tilawah.waktu || SESI_SUB_WAKTU['subuh'][0], juz: dayData.tilawah.juz || '', surat: dayData.tilawah.surat || '', awalAyat: dayData.tilawah.awalAyat || '', akhirAyat: dayData.tilawah.akhirAyat || '', awalHalaman: dayData.tilawah.awalHalaman || '', akhirHalaman: dayData.tilawah.akhirHalaman || '' };
      expandT['subuh'] = true;
    }

    if (dayData.murojaahSesi && typeof dayData.murojaahSesi === 'object' && !Array.isArray(dayData.murojaahSesi)) {
      SESI_KEYS.forEach(k => {
        const item = (dayData.murojaahSesi as any)[k];
        if (item) { murojaahRec[k] = { waktu: item.waktu || SESI_SUB_WAKTU[k][0], juz: item.juz || '', surat: item.surat || '', awalAyat: item.awalAyat || '', akhirAyat: item.akhirAyat || '', keterangan: item.keterangan || '', awalHalaman: item.awalHalaman || '', akhirHalaman: item.akhirHalaman || '' }; if (item.juz || item.surat) expandM[k] = true; }
      });
    } else if (dayData.murojaahSesi && Array.isArray(dayData.murojaahSesi) && dayData.murojaahSesi.length > 0) {
      (dayData.murojaahSesi as MurojaahSesiItem[]).forEach((item: MurojaahSesiItem) => {
        const w = String(item.waktu || '').toLowerCase();
        let targetKey: SesiKey = 'subuh';
        if (w.includes('dhuha')) targetKey = 'dhuha';
        else if (w.includes('zhuhur') || w.includes('dhuhr') || w.includes('zuhur')) targetKey = 'zhuhur';
        else if (w.includes('ashar')) targetKey = 'ashar';
        else if (w.includes('maghrib')) targetKey = 'maghrib';
        else if (w.includes('isya') || w.includes('tidur') || w.includes('malam')) targetKey = 'isya_malam';
        murojaahRec[targetKey] = { waktu: item.waktu || SESI_SUB_WAKTU[targetKey][0], juz: item.juz || '', surat: item.surat || '', awalAyat: item.awalAyat || '', akhirAyat: item.akhirAyat || '', keterangan: item.keterangan || '', awalHalaman: item.awalHalaman || '', akhirHalaman: item.akhirHalaman || '' };
        if (item.juz || item.surat) expandM[targetKey] = true;
      });
    } else if (dayData.murojaah?.juz || dayData.murojaah?.surat) {
      murojaahRec['subuh'] = { waktu: dayData.murojaah.waktu || SESI_SUB_WAKTU['subuh'][0], juz: dayData.murojaah.juz || '', surat: dayData.murojaah.surat || '', awalAyat: dayData.murojaah.awalAyat || '', akhirAyat: dayData.murojaah.akhirAyat || '', keterangan: dayData.murojaah.keterangan || '', awalHalaman: dayData.murojaah.awalHalaman || '', akhirHalaman: dayData.murojaah.akhirHalaman || '' };
      expandM['subuh'] = true;
    }

    setEditTilawahSesi(tilawahRec);
    setEditMurojaahSesi(murojaahRec);

    // Initialize lock states: default to unlocked so options are immediately clickable
    const lockT = Object.fromEntries(SESI_KEYS.map(k => [k, false])) as Record<SesiKey, boolean>;
    const lockM = Object.fromEntries(SESI_KEYS.map(k => [k, false])) as Record<SesiKey, boolean>;
    setLockedTilawahSesi(lockT);
    setLockedMurojaahSesi(lockM);

    setExpandedTilawahSesi(expandT);
    setExpandedMurojaahSesi(expandM);
    setEditMurojaah({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '', ...dayData.murojaah });
    setEditZiyadah({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '', ...dayData.ziyadah });
    setEditMembantOrangTua(dayData.membantOrangTua ?? false);
    setEditDzikirPagi(dayData.dzikirPagi ?? false);
    setEditDzikirSore(dayData.dzikirSore ?? false);
    // Ortu as primary user: auto-verify when they open the form
    setEditVerifiedByParent(role === 'ortu' ? true : dayData.verifiedByParent);
    setEditVerifiedByGuru(dayData.verifiedByGuru);
    setEditCatatan(dayData.catatan || '');
    setShowEditDetails(false);
    setIsEditDialogOpen(true);
  };

  const holidayRangeInfo = React.useMemo(
    () => resolveHolidayRange(role, holidaySettings),
    [role, holidaySettings]
  );
  const todayDateStr = getLocalDateStr();
  const todayHolidayState = React.useMemo(
    () => getHolidayTodayState(holidayRangeInfo, todayDateStr),
    [holidayRangeInfo, todayDateStr]
  );
  const formatHolidayDate = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const rangeJumpDate = holidayRangeInfo.mode === 'range' && todayHolidayState.state === 'before-start'
    ? todayHolidayState.startDate
    : holidayRangeInfo.mode === 'range' && todayHolidayState.state === 'after-end'
      ? todayHolidayState.endDate
      : null;

  // Auto-open dialog tanggal hari ini saat datang dari tombol "Isi Tugas Liburan Hari Ini"
  useEffect(() => {
    if (!pendingOpenDay) return;
    if (loadingStudents || loadingTasks || loadingGraduatedCheck || !holidaySettingsLoaded) return;
    if (!selectedStudent) return;
    if (tasksLoadedKey !== `${selectedStudentId}/${selectedYearMonth}`) return;

    const params = new URLSearchParams(window.location.search);
    if (params.has('isi')) {
      params.delete('isi');
      const qs = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    }

    const day = pendingOpenDay;
    setPendingOpenDay(null);
    if (isDateDisabled(day)) return;
    handleOpenEdit(day);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOpenDay, loadingStudents, loadingTasks, loadingGraduatedCheck, holidaySettingsLoaded, selectedStudent, selectedStudentId, selectedYearMonth, tasksLoadedKey, holidaySettings, role]);

  // Handle save settings to RTDB
  const handleSaveSettings = async () => {
    if (!isAdmin) return;
    const rangeError = validateHolidayRangeInput(editStartDate, editEndDate);
    if (rangeError) {
      toast({
        title: 'Pengaturan belum valid',
        description: rangeError,
        variant: 'destructive'
      });
      return;
    }
    setIsSavingSettings(true);
    try {
      const nextSettings = {
        startDate: editStartDate,
        endDate: editEndDate,
        allowOutsideRange: editAllowOutsideRange,
      };
      const settingsRef = ref(null, 'settings/holiday_tasks');
      await update(settingsRef, nextSettings);
      setHolidaySettings(nextSettings);
      toast({
        title: 'Pengaturan disimpan',
        description: editAllowOutsideRange
          ? 'Pengisian tugas liburan dibuka kapan saja untuk Wali Santri.'
          : 'Rentang tanggal liburan berhasil diperbarui.',
        variant: 'success'
      });
      setIsSettingsDialogOpen(false);
    } catch (error) {
      console.error('Error saving settings:', error);
      toast({
        title: 'Gagal menyimpan pengaturan',
        description: 'Terjadi kesalahan saat menyimpan ke database.',
        variant: 'destructive'
      });
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Handle batch delete data outside of active range
  const handleDeleteOutsideRange = async () => {
    if (!editStartDate || !editEndDate) {
      toast({
        title: 'Rentang tanggal belum diisi',
        description: 'Tentukan rentang tanggal mulai dan selesai terlebih dahulu.',
        variant: 'destructive'
      });
      return;
    }

    if (editStartDate > editEndDate) {
      toast({
        title: 'Tanggal tidak valid',
        description: 'Tanggal mulai tidak boleh melebihi tanggal selesai.',
        variant: 'destructive'
      });
      return;
    }

    const confirmed = await confirm({
      title: 'Hapus data di luar rentang tanggal?',
      description: `Semua data pengisian tugas liburan di luar rentang ${editStartDate} s/d ${editEndDate} akan dihapus permanen untuk semua santri.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }

    setIsDeletingOutsideRange(true);
    try {
      const tasksRef = ref(null, 'holiday_tasks');
      const snapshot = await get(tasksRef);
      
      if (!snapshot.exists()) {
        toast({
          title: 'Tidak ada data',
          description: 'Tidak ada data pengisian tugas liburan yang ditemukan.',
          variant: 'default'
        });
        return;
      }

      const allTasks = snapshot.val();
      const updates: any = {};
      let deleteCount = 0;

      // Iterate structure: holiday_tasks -> studentId -> yearMonth -> day
      for (const studentId in allTasks) {
        const studentMonths = allTasks[studentId];
        if (!studentMonths || typeof studentMonths !== 'object') continue;
        for (const yearMonth in studentMonths) {
          if (!/^\d{4}-\d{2}$/.test(yearMonth)) continue;
          const days = studentMonths[yearMonth];
          if (!days || typeof days !== 'object') continue;
          for (const day in days) {
            if (!/^\d{1,2}$/.test(day)) continue;
            const dateStr = getFullDateStr(yearMonth, day);
            if (dateStr < editStartDate || dateStr > editEndDate) {
              updates[`holiday_tasks/${studentId}/${yearMonth}/${day}`] = null;
              deleteCount++;
            }
          }
        }
      }

      if (deleteCount === 0) {
        toast({
          title: 'Bersih!',
          description: 'Tidak ada data pengisian di luar rentang tanggal yang perlu dihapus.',
          variant: 'success'
        });
        return;
      }

      // Perform updates
      await applyHolidayUpdates(updates);

      toast({
        title: 'Penghapusan Sukses',
        description: `Berhasil menghapus permanen ${deleteCount} data pengisian di luar rentang tanggal.`,
        variant: 'success'
      });
    } catch (error) {
      console.error('Error deleting outside range data:', error);
      toast({
        title: 'Gagal menghapus data',
        description: 'Terjadi kesalahan saat menghubungi database.',
        variant: 'destructive'
      });
    } finally {
      setIsDeletingOutsideRange(false);
    }
  };

  // Handle save daily task to RTDB
  const handleSaveDay = async () => {
    if (!selectedStudentId || !activeEditDay) return;

    try {
      const updates: any = {};
      // Build tilawahSesi keyed object (only store filled sessions)
      const tilawahSesiToSave: Record<string, any> = {};
      SESI_KEYS.forEach(k => {
        const s = editTilawahSesi[k];
        if (s.juz || s.surat) tilawahSesiToSave[k] = { waktu: s.waktu || SESI_SUB_WAKTU[k][0], juz: s.juz, surat: s.surat, awalAyat: s.awalAyat, akhirAyat: s.akhirAyat, awalHalaman: s.awalHalaman || '', akhirHalaman: s.akhirHalaman || '' };
      });
      // Build murojaahSesi keyed object
      const murojaahSesiToSave: Record<string, any> = {};
      SESI_KEYS.forEach(k => {
        const s = editMurojaahSesi[k];
        if (s.juz || s.surat) murojaahSesiToSave[k] = { waktu: s.waktu || SESI_SUB_WAKTU[k][0], juz: s.juz, surat: s.surat, awalAyat: s.awalAyat, akhirAyat: s.akhirAyat, keterangan: s.keterangan || '', awalHalaman: s.awalHalaman || '', akhirHalaman: s.akhirHalaman || '' };
      });

      updates[`holiday_tasks/${selectedStudentId}/${selectedYearMonth}/${activeEditDay}`] = {
        sholat: editSholat,
        tilawah: { ...editTilawah, waktu: editWaktuSelected.join(', ') },
        tilawahSesi: tilawahSesiToSave,
        murojaah: editMurojaah,
        murojaahSesi: murojaahSesiToSave,
        ziyadah: editZiyadah,
        membantOrangTua: editMembantOrangTua,
        dzikirPagi: editDzikirPagi,
        dzikirSore: editDzikirSore,
        // If saved by ortu, always mark as verified by parent
        verifiedByParent: role === 'ortu' ? true : editVerifiedByParent,
        verifiedByGuru: editVerifiedByGuru,
        catatan: editCatatan,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser?.email || 'Anonymous'
      };

      await applyHolidayUpdates(updates);
      setIsEditDialogOpen(false);
      toast({
        title: 'Sukses',
        description: `Berhasil memperbarui data tanggal ${activeEditDay} ${getFormattedMonthYear(selectedYearMonth)}.`,
        variant: 'default'
      });
    } catch (err) {
      console.error('Error updating holiday task:', err);
      toast({
        title: 'Gagal Menyimpan',
        description: 'Terjadi kesalahan saat menyimpan data.',
        variant: 'destructive'
      });
    }
  };

  // Sync daily Ziyadah tasks from Mootabaah
  const handleSyncMootabaah = async () => {
    if (!selectedStudent || !selectedStudentId) return;
    setSyncingMootabaah(true);
    try {
      const student = selectedStudent;
      const lembaga = student.lembaga || student.tingkat || '';
      const guruHalaqah = student.guruHalaqah || '';
      const nama = student.nama;
      const nik = student.nik || '';
      const nisn = student.nisn || '';

      if (!lembaga || !nama) {
        toast({
          title: 'Gagal Sinkronisasi',
          description: 'Lembaga atau nama santri tidak lengkap.',
          variant: 'destructive'
        });
        setSyncingMootabaah(false);
        return;
      }

      // Fetch live setoran history from Mootabaah API
      const liveHistory = await mootabaahService.fetchSetoranHistoryFromMootabaah(
        lembaga,
        guruHalaqah,
        nama,
        nik,
        nisn
      );

      if (!liveHistory || liveHistory.length === 0) {
        toast({
          title: 'Tidak Ada Data',
          description: 'Tidak ada riwayat setoran baru ditemukan dari Mootabaah.',
          variant: 'default'
        });
        setSyncingMootabaah(false);
        return;
      }

      // Filter setoran that matches the selectedYearMonth (YYYY-MM)
      const matchedSetoran = liveHistory.filter((item: any) => {
        const itemDate = item.tanggal || ''; // YYYY-MM-DD
        return itemDate.startsWith(selectedYearMonth);
      });

      if (matchedSetoran.length === 0) {
        toast({
          title: 'Tidak Ada Data Bulan Ini',
          description: `Tidak ada data setoran Mootabaah untuk bulan ${selectedYearMonth}.`,
          variant: 'default'
        });
        setSyncingMootabaah(false);
        return;
      }

      // Update RTDB nodes for each day
      const updates: Record<string, any> = {};
      let updatedCount = 0;

      matchedSetoran.forEach((item: any) => {
        const itemDate = item.tanggal || ''; // YYYY-MM-DD
        const dayStr = String(new Date(itemDate).getDate()); // e.g. "5"
        
        const juz = item.juz || '';
        const surat = item.surat || item.namaSurat || '';
        const awalAyat = item.awalAyat || '';
        const akhirAyat = item.akhirAyat || '';
        
        let awalHalaman = '';
        let akhirHalaman = '';
        if (juz && surat) {
          awalHalaman = estimateQuranPage(juz, surat, awalAyat || '1');
          akhirHalaman = estimateQuranPage(juz, surat, akhirAyat || awalAyat || '1');
        }

        const ziyadahData = {
          juz: String(juz),
          surat: String(surat),
          awalAyat: String(awalAyat),
          akhirAyat: String(akhirAyat),
          awalHalaman: String(awalHalaman),
          akhirHalaman: String(akhirHalaman),
          keterangan: item.keterangan || '',
          isMootabaah: true // Mark as synced from Mootabaah
        };

        // We only write Ziyadah task, other fields (sholat, tilawah, etc.) are kept
        const existingDay = tasks[dayStr] || DEFAULT_DAILY_TASK();
        
        updates[`holiday_tasks/${selectedStudentId}/${selectedYearMonth}/${dayStr}`] = {
          ...existingDay,
          ziyadah: ziyadahData
        };
        updatedCount++;
      });

      await applyHolidayUpdates(updates);

      toast({
        title: 'Sinkronisasi Sukses',
        description: `Berhasil menyinkronkan ${updatedCount} data Ziyadah dari Mootabaah.`,
        variant: 'default'
      });

    } catch (err: any) {
      console.error('Error syncing Mootabaah:', err);
      toast({
        title: 'Gagal Sinkronisasi',
        description: err.message || 'Terjadi kesalahan saat menghubungkan ke Mootabaah.',
        variant: 'destructive'
      });
    } finally {
      setSyncingMootabaah(false);
    }
  };

  // Calculate statistics
  const stats = React.useMemo(() => {
    const range = resolveHolidayWinnerRange(holidaySettings, selectedYearMonth);
    const daysInPeriode = periodDaysInMonth(range, selectedYearMonth).length;
    const hariTerhitung = new Set(hariPeriodeTerhitung(range, selectedYearMonth, tanggalHariIniWib()));
    let totalSholatExpected = daysInPeriode * 5;
    let totalSholatDone = 0;
    let totalDaysWithTilawah = 0;
    let totalDaysWithMurojaah = 0;
    let totalDaysWithZiyadah = 0;
    let totalPagesTilawah = 0;
    let totalPagesMurojaah = 0;
    let totalPagesZiyadah = 0;
    let subuhCount = 0, dhuhrCount = 0, asrCount = 0, maghribCount = 0, isyaCount = 0;
    let verifiedParentCount = 0, verifiedGuruCount = 0;
    let dzikirPagiDays = 0, dzikirSoreDays = 0;

    const addPages = (field: any, target: 'tilawah' | 'murojaah' | 'ziyadah') => {
      if (field?.awalHalaman && field?.akhirHalaman) {
        const pages = parseFloat(calculateQuranPages(
          field.juz || '', field.surat || '',
          field.awalAyat || '', field.akhirAyat || '',
          field.awalHalaman, field.akhirHalaman
        ));
        if (target === 'tilawah') totalPagesTilawah += pages;
        else if (target === 'murojaah') totalPagesMurojaah += pages;
        else totalPagesZiyadah += pages;
      }
    };

    Object.keys(tasks).forEach((day) => {
      if (!hariTerhitung.has(Number(day))) return;
      const dayData = tasks[day];
      if (dayData.sholat.subuh)   { totalSholatDone++; subuhCount++; }
      if (dayData.sholat.dhuhr)   { totalSholatDone++; dhuhrCount++; }
      if (dayData.sholat.asr)     { totalSholatDone++; asrCount++; }
      if (dayData.sholat.maghrib) { totalSholatDone++; maghribCount++; }
      if (dayData.sholat.isya)    { totalSholatDone++; isyaCount++; }

      const hasTilawahSesi = dayData.tilawahSesi && (Array.isArray(dayData.tilawahSesi) ? dayData.tilawahSesi.length > 0 : Object.keys(dayData.tilawahSesi).length > 0) && Object.values(dayData.tilawahSesi).some((s: any) => s.juz || s.surat);
      if (dayData.tilawah?.juz || dayData.tilawah?.surat || dayData.tilawah?.awalAyat || dayData.tilawah?.akhirAyat || hasTilawahSesi) totalDaysWithTilawah++;
      const hasMurojaahSesi = dayData.murojaahSesi && (Array.isArray(dayData.murojaahSesi) ? dayData.murojaahSesi.length > 0 : Object.keys(dayData.murojaahSesi).length > 0) && Object.values(dayData.murojaahSesi).some((s: any) => s.juz || s.surat);
      if (dayData.murojaah?.juz || dayData.murojaah?.surat || dayData.murojaah?.awalAyat || dayData.murojaah?.akhirAyat || hasMurojaahSesi) totalDaysWithMurojaah++;
      
      // Ziyadah accumulation rule: only allowed if synced from Mootabaah or verified by Guru
      const canAccumulateZiyadah = !!(dayData.ziyadah?.isMootabaah || dayData.verifiedByGuru);
      if (canAccumulateZiyadah && (dayData.ziyadah?.juz || dayData.ziyadah?.surat || dayData.ziyadah?.awalAyat || dayData.ziyadah?.akhirAyat)) totalDaysWithZiyadah++;

      // Akumulasi halaman tilawah (data lama + sesi baru)
      addPages(dayData.tilawah, 'tilawah');
      if (dayData.tilawahSesi && typeof dayData.tilawahSesi === 'object') {
        const sessions = Array.isArray(dayData.tilawahSesi) ? dayData.tilawahSesi : Object.values(dayData.tilawahSesi);
        sessions.forEach((s: any) => addPages(s, 'tilawah'));
      }
      // Akumulasi halaman murojaah
      addPages(dayData.murojaah, 'murojaah');
      if (dayData.murojaahSesi && typeof dayData.murojaahSesi === 'object') {
        const sessions = Array.isArray(dayData.murojaahSesi) ? dayData.murojaahSesi : Object.values(dayData.murojaahSesi);
        sessions.forEach((s: any) => addPages(s, 'murojaah'));
      }
      // Akumulasi halaman ziyadah (hanya jika memenuhi syarat)
      if (canAccumulateZiyadah) {
        addPages(dayData.ziyadah, 'ziyadah');
      }

      if (dayData.verifiedByParent) verifiedParentCount++;
      if (dayData.verifiedByGuru) verifiedGuruCount++;
      if (dayData.dzikirPagi) dzikirPagiDays++;
      if (dayData.dzikirSore) dzikirSoreDays++;
    });

    return {
      daysInPeriode,
      sholatPercentage: Math.round((totalSholatDone / (totalSholatExpected || 1)) * 100) || 0,
      sholatDone: totalSholatDone,
      tilawahPercentage: Math.round((totalDaysWithTilawah / (daysInPeriode || 1)) * 100) || 0,
      daysWithTilawah: totalDaysWithTilawah,
      murojaahPercentage: Math.round((totalDaysWithMurojaah / (daysInPeriode || 1)) * 100) || 0,
      daysWithMurojaah: totalDaysWithMurojaah,
      ziyadahPercentage: Math.round((totalDaysWithZiyadah / (daysInPeriode || 1)) * 100) || 0,
      daysWithZiyadah: totalDaysWithZiyadah,
      totalPagesTilawah: Math.round(totalPagesTilawah * 10) / 10,
      totalPagesMurojaah: Math.round(totalPagesMurojaah * 10) / 10,
      totalPagesZiyadah: Math.round(totalPagesZiyadah * 10) / 10,
      subuhCount, dhuhrCount, asrCount, maghribCount, isyaCount,
      verifiedParentCount, verifiedGuruCount,
      dzikirPagiDays,
      dzikirSoreDays,
      dzikirPercentage: Math.round(((dzikirPagiDays + dzikirSoreDays) / ((daysInPeriode * 2) || 1)) * 100) || 0
    };
  }, [tasks, selectedYearMonth, holidaySettings]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    const parts = selectedYearMonth.split('-');
    let year = Number(parts[0]);
    let month = Number(parts[1]);
    month--;
    if (month < 1) {
      month = 12;
      year--;
    }
    setSelectedYearMonth(`${year}-${String(month).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const parts = selectedYearMonth.split('-');
    let year = Number(parts[0]);
    let month = Number(parts[1]);
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
    setSelectedYearMonth(`${year}-${String(month).padStart(2, '0')}`);
  };

  const handleJumpToToday = () => {
    const today = new Date();
    setSelectedYearMonth(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`);
  };

  // Generate calendar grid array
  const calendarGrid = React.useMemo(() => {
    const daysInMonth = getDaysInMonth(selectedYearMonth);
    const firstDayIndex = getFirstDayOfMonth(selectedYearMonth);
    
    const parts = selectedYearMonth.split('-');
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    
    const prevMonthYear = month === 1 ? year - 1 : year;
    const prevMonthVal = month === 1 ? 12 : month - 1;
    const prevMonthStr = `${prevMonthYear}-${String(prevMonthVal).padStart(2, '0')}`;
    const daysInPrevMonth = getDaysInMonth(prevMonthStr);
    
    const grid: { day: number; monthOffset: number; dateStr: string; key: string }[] = [];
    
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      grid.push({
        day: d,
        monthOffset: -1,
        dateStr: `${prevMonthYear}-${String(prevMonthVal).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        key: `prev-${d}`
      });
    }
    
    for (let d = 1; d <= daysInMonth; d++) {
      grid.push({
        day: d,
        monthOffset: 0,
        dateStr: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        key: `curr-${d}`
      });
    }
    
    const nextMonthYear = month === 12 ? year + 1 : year;
    const nextMonthVal = month === 12 ? 1 : month + 1;
    const totalCells = Math.ceil(grid.length / 7) * 7;
    const nextDaysNeeded = totalCells - grid.length;
    for (let d = 1; d <= nextDaysNeeded; d++) {
      grid.push({
        day: d,
        monthOffset: 1,
        dateStr: `${nextMonthYear}-${String(nextMonthVal).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        key: `next-${d}`
      });
    }
    
    return grid;
  }, [selectedYearMonth]);

  const handlePrint = () => {
    window.print();
  };

  // Kartu ringkas: default hanya hari terisi; mode semua hari dipotong per pekan.
  const cardDayKeys = React.useMemo(() => Object.keys(tasks), [tasks]);
  const cardFilledCount = React.useMemo(
    () => cardDayKeys.filter(day => holidayDayHasData(tasks[day])).length,
    [cardDayKeys, tasks]
  );
  const cardWeekTotal = React.useMemo(() => cardWeekCount(cardDayKeys), [cardDayKeys]);
  const cardWeekShown = Math.min(Math.max(1, cardWeek), cardWeekTotal);
  const cardVisibleDays = React.useMemo(
    () => visibleCardDays(cardDayKeys, tasks, cardDayFilter, cardWeekShown),
    [cardDayKeys, tasks, cardDayFilter, cardWeekShown]
  );

  const tilawahFilledCount = SESI_KEYS.filter(k => editTilawahSesi[k].juz || editTilawahSesi[k].surat).length;
  const murojaahFilledCount = SESI_KEYS.filter(k => editMurojaahSesi[k].juz || editMurojaahSesi[k].surat).length;
  const ziyadahFilled = !!(editZiyadah.juz || editZiyadah.surat);
  const detailFilledCount = tilawahFilledCount + murojaahFilledCount + (ziyadahFilled ? 1 : 0);

  return (
    <div className="space-y-4 pb-12 print:p-0 print:bg-white print:text-black">
      
      {/* ─── HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.history.back()}
            className="rounded-xl bg-white shadow-sm border border-slate-200 dark:bg-slate-900 dark:border-slate-800 flex-shrink-0"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2 truncate">
              <BookOpen className="h-5 w-5 sm:h-6 sm:w-6 text-emerald-600 animate-pulse flex-shrink-0" />
              Pantau Giat Santri
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="italic text-emerald-600 font-semibold">"Dari pagi, untuk masa depan"</span>
              {selectedStudent && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="font-extrabold text-slate-700 dark:text-slate-350 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded-md border border-emerald-100/30 dark:border-emerald-900/30">
                    🎓 {selectedStudent.nama} ({isMTA ? 'NIS' : 'NISN'}: {isMTA ? (selectedStudent.nis || '-') : (selectedStudent.nisn || '-')})
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {role !== 'ortu' && (
            <>
              <Button
                variant="outline"
                className="rounded-xl border-emerald-200 text-emerald-700 bg-white hover:bg-emerald-50 dark:border-emerald-800/30 dark:text-emerald-400 dark:bg-[#121b18] font-bold"
                asChild
              >
                <a href="/TUGAS LIBURAN ICT.pdf" target="_blank" download="TUGAS_LIBURAN_ICT.pdf" className="flex items-center gap-2">
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Unduh PDF</span>
                </a>
              </Button>

              <Button
                onClick={handlePrint}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20"
              >
                <Printer className="h-4 w-4" />
                <span className="hidden sm:inline">Cetak Rekap</span>
              </Button>
            </>
          )}

          {isAdmin && (
            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsSettingsDialogOpen(true)}
              className="rounded-xl bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-800 flex-shrink-0"
              title="Pengaturan Batasan Tanggal"
            >
              <Settings className="h-4 w-4 text-slate-600 dark:text-slate-400" />
            </Button>
          )}
        </div>
      </div>

      {/* ─── BANNER STATUS RENTANG UNTUK WALI SANTRI ─── */}
      {role === 'ortu' && holidaySettingsLoaded && (
        holidayRangeInfo.mode === 'always' ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 dark:border-emerald-900/40 dark:bg-emerald-950/20 px-4 py-3 text-emerald-800 dark:text-emerald-300 print:hidden">
            <Info className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <p className="font-extrabold">Pengisian tugas liburan dibuka kapan saja.</p>
              <p className="mt-0.5 text-emerald-700/90 dark:text-emerald-400/90">Ayah/Bunda dapat mengisi kegiatan pada tanggal mana pun.</p>
            </div>
          </div>
        ) : todayHolidayState.state === 'open' ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 dark:border-emerald-900/40 dark:bg-emerald-950/20 px-4 py-3 text-emerald-800 dark:text-emerald-300 print:hidden">
            <Info className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <p className="font-extrabold">
                Pengisian tugas liburan dibuka {formatHolidayDate(holidayRangeInfo.startDate)} s/d {formatHolidayDate(holidayRangeInfo.endDate)}.
              </p>
              <p className="mt-0.5 text-emerald-700/90 dark:text-emerald-400/90">Ketuk tanggal pada kalender atau kartu untuk mengisi kegiatan harian ananda.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 dark:border-amber-900/40 dark:bg-amber-950/20 px-4 py-3 text-amber-800 dark:text-amber-300 print:hidden">
            <div className="flex items-start gap-2.5 flex-1 min-w-0">
              <Lock className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-extrabold">
                  {todayHolidayState.state === 'before-start'
                    ? `Pengisian tugas liburan dibuka mulai ${formatHolidayDate(todayHolidayState.startDate)} s/d ${formatHolidayDate(holidayRangeInfo.endDate)}.`
                    : `Rentang pengisian tugas liburan ${formatHolidayDate(todayHolidayState.startDate)} s/d ${formatHolidayDate(todayHolidayState.endDate)} sudah berakhir.`}
                </p>
                <p className="mt-0.5 text-amber-700/90 dark:text-amber-400/90">Tanggal di luar rentang terkunci untuk Wali Santri. Silakan buka bulan berikut untuk mengisi.</p>
              </div>
            </div>
            {rangeJumpDate && (
              <button
                type="button"
                onClick={() => setSelectedYearMonth(rangeJumpDate.slice(0, 7))}
                className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-sm shrink-0 transition-colors"
              >
                Buka {getFormattedMonthYear(rangeJumpDate.slice(0, 7))}
              </button>
            )}
          </div>
        )
      )}

      {role !== 'ortu' && (
        <div className="flex justify-start border-b border-slate-200 dark:border-slate-800 pb-3 print:hidden">
          <div className="flex gap-2 p-1 bg-slate-200/50 dark:bg-slate-900 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveMainTab('individual')}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${activeMainTab === 'individual' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-650 dark:text-slate-400 hover:text-slate-900'}`}
            >
              Pemantauan Individu
            </button>
            <button
              type="button"
              onClick={() => setActiveMainTab('overall')}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${activeMainTab === 'overall' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-650 dark:text-slate-400 hover:text-slate-900'}`}
            >
              Rekap Keseluruhan
            </button>
          </div>
        </div>
      )}

      {activeMainTab === 'overall' && role !== 'ortu' ? (
        <HolidayTaskOverallReport
          students={students}
          allStudentsTasks={allStudentsTasks}
          selectedYearMonth={selectedYearMonth}
          holidaySettings={holidaySettings}
          dormitoryOptions={dormitoryOptions}
          institutions={institutions}
          onSelectStudent={(id) => {
            setSelectedStudentId(id);
            setActiveMainTab('individual');
          }}
          onChangeMonth={setSelectedYearMonth}
        />
      ) : (
        <>
          {/* ─── PRINT LAYOUT HEADER (Only visible during print) ─── */}
          <div className="hidden print:block text-center border-b-2 border-black pb-4 mb-6">
        <h2 className="text-2xl font-extrabold tracking-tight">LAPORAN REKAPITULASI TUGAS LIBURAN / RAMADHAN</h2>
        <h3 className="text-lg font-bold mt-1 text-slate-700">PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID BABEL</h3>
        {selectedStudent && (
          <div className="mt-4 grid grid-cols-2 text-left max-w-2xl mx-auto border p-3 rounded-lg text-sm bg-slate-50/50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-800">
            <div><strong>Nama Santri:</strong> {selectedStudent.nama}</div>
            <div><strong>Kelas / Tingkat:</strong> {selectedStudent.kelas} ({selectedStudent.tingkat})</div>
            <div><strong>{isMTA ? 'NIS' : 'NISN'}:</strong> {isMTA ? (selectedStudent.nis || '-') : (selectedStudent.nisn || '-')}</div>
            <div><strong>Guru Halaqah:</strong> {selectedStudent.guruHalaqah || '-'}</div>
          </div>
        )}
      </div>

      {/* ─── SELECT STUDENT TOOLBAR (Hidden during print) ─── */}
      {role !== 'ortu' && (
        <div className="flex flex-col md:flex-row flex-wrap gap-3 items-end bg-slate-50/50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm print:hidden">
          {/* Lembaga */}
          <div className="w-full md:w-40 space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Lembaga</label>
            <Select value={selectedInst} onValueChange={(val) => { setSelectedInst(val); setSelectedKelas('all'); }}>
              <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 h-10 bg-white dark:bg-slate-950">
                <SelectValue placeholder="Semua Lembaga" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Lembaga</SelectItem>
                {institutions.map(inst => (
                  <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Kelas */}
          <div className="w-full md:w-32 space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Kelas</label>
            <Select value={selectedKelas} onValueChange={setSelectedKelas}>
              <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 h-10 bg-white dark:bg-slate-950">
                <SelectValue placeholder="Semua Kelas" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Kelas</SelectItem>
                {availableKelas.map(cls => (
                  <SelectItem key={cls} value={cls}>Kelas {cls}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Guru Halaqah */}
          <div className="w-full md:w-48 space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Guru Halaqah</label>
            <Select value={selectedGuru} onValueChange={setSelectedGuru}>
              <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 h-10 bg-white dark:bg-slate-950">
                <SelectValue placeholder="Semua Guru" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Guru</SelectItem>
                {guruHalaqahOptions.map(guru => (
                  <SelectItem key={guru} value={guru}>{guru}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Cari Nama */}
          <div className="w-full md:w-56 space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Cari Nama / NIS / NISN</label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Kata kunci..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 rounded-xl border-slate-200 dark:border-slate-800 h-10 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {/* Divider on desktop */}
          <div className="hidden lg:block h-8 w-[1px] bg-slate-200 dark:bg-slate-800 self-center mx-1" />

          {/* Pemilih Santri */}
          <div className="flex-1 min-w-[200px] w-full space-y-1.5">
            <label className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
              Santri Terfilter ({filteredStudents.length})
            </label>
            <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
              <SelectTrigger className="rounded-xl border-emerald-100 dark:border-emerald-950/50 h-10 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 font-normal shadow-sm">
                <SelectValue placeholder="Pilih santri..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl max-h-[300px]">
                {filteredStudents.length > 0 ? (
                  filteredStudents.filter(student => student.id && student.id.trim() !== '').map((student) => (
                    <SelectItem key={student.id} value={student.id} className="font-normal text-sm py-1.5">
                      {student.nama}
                    </SelectItem>
                  ))
                ) : (
                  <div className="py-2 text-center text-xs text-slate-400">
                    {loadingStudents ? 'Memuat...' : 'Tidak ada santri'}
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* ─── SELECT CHILD TOOLBAR FOR PARENTS (Hidden during print) ─── */}
      {role === 'ortu' && parentChildren.length > 1 && (
        <div className="flex flex-col md:flex-row flex-wrap gap-3 items-end bg-slate-50/50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm print:hidden">
          <div className="flex-1 min-w-[200px] w-full space-y-1.5">
            <label className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
              <User className="w-3.5 h-3.5 text-emerald-500" />
              Pilih Anak Anda
            </label>
            <Select value={selectedStudentId} onValueChange={(val) => {
              setSelectedStudentId(val);
              // Profil D1 (`users`) menyimpan anak yang sedang dipilih
              upsertUserProfile(currentUser.uid, { santriId: val });
            }}>
              <SelectTrigger className="rounded-xl border-emerald-100 dark:border-emerald-950/50 h-10 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 font-normal shadow-sm">
                <SelectValue placeholder="Pilih anak..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl max-h-[300px]">
                {parentChildren.filter(child => child.id && child.id.trim() !== '').map((child) => (
                  <SelectItem key={child.id} value={child.id} className="font-normal text-sm py-1.5">
                    {child.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}



      {/* ─── MAIN CONTENT ─── */}
      {loadingStudents || loadingTasks || loadingGraduatedCheck ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-600"></div>
          <span className="text-sm text-slate-500 font-medium animate-pulse">Menghubungkan ke database...</span>
        </div>
      ) : selectedStudent ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
          
          {/* LEFT: STUDENT PROFILE & STATS — shown BELOW calendar on mobile, beside on desktop */}
          <div className="space-y-4 xl:col-span-1 order-2 xl:order-1 print:hidden">
            {/* Student Profile Card */}
            <Card className="shadow-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-600" />
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950/30 flex items-center justify-center text-emerald-600 flex-shrink-0">
                    <User className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base font-extrabold leading-tight text-slate-900 dark:text-white break-words">
                      {selectedStudent.nama}
                    </CardTitle>
                    <CardDescription className="text-xs font-semibold mt-0.5 break-all">
                      {isMTA ? 'NIS' : 'NISN'}: {isMTA ? (selectedStudent.nis || '-') : (selectedStudent.nisn || '-')}<br />
                      Kelas {selectedStudent.kelas} ({selectedStudent.tingkat})
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-0 text-sm">
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Guru Halaqah</span>
                    <span className="block font-bold text-slate-700 dark:text-slate-200 mt-0.5 break-words">
                      {selectedStudent.guruHalaqah || 'Belum diatur'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Asrama</span>
                    <span className="block font-bold text-slate-700 dark:text-slate-200 mt-0.5 break-words">
                      {selectedStudent.dormitory || '-'}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800 flex flex-col gap-2">
                  <Button
                    onClick={handleSyncMootabaah}
                    disabled={syncingMootabaah}
                    variant="outline"
                    className="w-full rounded-xl border-emerald-100 dark:border-emerald-950 bg-emerald-50/30 hover:bg-emerald-50 dark:bg-emerald-950/10 dark:hover:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 text-xs font-bold py-2 h-9 flex items-center justify-center gap-2"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncingMootabaah ? 'animate-spin' : ''}`} />
                    {syncingMootabaah ? 'Sinkronisasi...' : 'Sinkronkan Ziyadah Mootabaah'}
                  </Button>
                  <p className="text-[10px] text-slate-450 dark:text-slate-500 leading-normal italic text-center">
                    Tarik data setoran Ziyadah bulan {getFormattedMonthYear(selectedYearMonth)} langsung dari mootabaah.pages.dev.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Ibadah Stats & Metrics */}
            <Card className="shadow-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-emerald-500" />
                  Statistik Pantau Giat Santri
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Sholat Progress */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>{isAkhwatStudent ? "Sholat Fardhu Tepat Waktu" : "Sholat Berjama'ah di Masjid"}</span>
                    <span className="text-emerald-600 dark:text-emerald-400">{stats.sholatPercentage}% ({stats.sholatDone}/{stats.daysInPeriode * 5} kali)</span>
                  </div>
                  <Progress value={stats.sholatPercentage} className="h-2 bg-slate-100 dark:bg-slate-800" />
                </div>

                {/* Tilawah Progress */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Keaktifan Tilawah</span>
                    <span className="text-teal-600 dark:text-teal-400">{stats.tilawahPercentage}% ({stats.daysWithTilawah}/{stats.daysInPeriode} hari)</span>
                  </div>
                  <Progress value={stats.tilawahPercentage} className="h-2 bg-slate-100 dark:bg-slate-800" />
                </div>

                {/* Muroja'ah Progress */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Keaktifan Muroja'ah</span>
                    <span className="text-violet-600 dark:text-violet-400">{stats.murojaahPercentage}% ({stats.daysWithMurojaah}/{stats.daysInPeriode} hari)</span>
                  </div>
                  <Progress value={stats.murojaahPercentage} className="h-2 bg-slate-100 dark:bg-slate-800" />
                </div>

                {/* Ziyadah Progress */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Keaktifan Ziyadah (Hafalan Baru)</span>
                    <span className="text-blue-600 dark:text-blue-400">{stats.ziyadahPercentage}% ({stats.daysWithZiyadah}/{stats.daysInPeriode} hari)</span>
                  </div>
                  <Progress value={stats.ziyadahPercentage} className="h-2 bg-slate-100 dark:bg-slate-800" />
                </div>

                {/* Dzikir Progress */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Keaktifan Dzikir Pagi & Sore</span>
                    <span className="text-amber-600 dark:text-amber-400">{stats.dzikirPercentage}% ({stats.dzikirPagiDays + stats.dzikirSoreDays}/{stats.daysInPeriode * 2} kali)</span>
                  </div>
                  <Progress value={stats.dzikirPercentage} className="h-2 bg-slate-100 dark:bg-slate-800" />
                </div>

                {/* Total Halaman Quran */}
                {(stats.totalPagesTilawah > 0 || stats.totalPagesMurojaah > 0 || stats.totalPagesZiyadah > 0) && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <span className="font-extrabold text-[10px] text-slate-400 uppercase tracking-widest block">
                      📖 Total Halaman Quran Bulan Ini
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-teal-50/70 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/30 rounded-xl p-2.5 text-center">
                        <span className="block text-lg font-black text-teal-600 dark:text-teal-400 leading-tight">
                          {stats.totalPagesTilawah.toFixed(1)}
                        </span>
                        <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mt-0.5">Tilawah</span>
                        <span className="text-[9px] text-slate-400">halaman</span>
                      </div>
                      <div className="bg-violet-50/70 dark:bg-violet-950/20 border border-violet-100 dark:border-violet-900/30 rounded-xl p-2.5 text-center">
                        <span className="block text-lg font-black text-violet-600 dark:text-violet-400 leading-tight">
                          {stats.totalPagesMurojaah.toFixed(1)}
                        </span>
                        <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mt-0.5">Muroja'ah</span>
                        <span className="text-[9px] text-slate-400">halaman</span>
                      </div>
                      <div className="bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 rounded-xl p-2.5 text-center">
                        <span className="block text-lg font-black text-blue-600 dark:text-blue-400 leading-tight">
                          {stats.totalPagesZiyadah.toFixed(1)}
                        </span>
                        <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mt-0.5">Ziyadah</span>
                        <span className="text-[9px] text-slate-400">halaman</span>
                      </div>
                    </div>
                    <div className="text-[9px] text-slate-400 text-center">
                      Total keseluruhan: <span className="font-bold text-slate-600 dark:text-slate-300">{(stats.totalPagesTilawah + stats.totalPagesMurojaah + stats.totalPagesZiyadah).toFixed(1)} halaman</span>
                    </div>
                  </div>
                )}

                {/* Verification counters */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="bg-emerald-50/50 dark:bg-emerald-950/10 p-3 rounded-xl border border-emerald-100/30 text-center">
                    <span className="block text-xl font-black text-emerald-600 dark:text-emerald-400">{stats.verifiedParentCount}</span>
                    <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400">Verifikasi Wali</span>
                  </div>
                  <div className="bg-blue-50/50 dark:bg-blue-950/10 p-3 rounded-xl border border-blue-100/30 text-center">
                    <span className="block text-xl font-black text-blue-600 dark:text-blue-400">{stats.verifiedGuruCount}</span>
                    <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400">Verifikasi Guru</span>
                  </div>
                </div>

                {/* Breakdown per Shalat */}
                <div className="space-y-2 pt-2 text-xs">
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase tracking-widest block mb-2">
                    {isAkhwatStudent ? "Breakdown Sholat Fardhu" : "Breakdown Sholat di Masjid"}
                  </span>
                  <div className="grid grid-cols-5 gap-1 text-center">
                    <div className="bg-slate-50 dark:bg-slate-800/50 py-2 rounded-lg">
                      <span className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">{stats.subuhCount}</span>
                      <span className="text-[8px] text-slate-400">Subuh</span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-800/50 py-2 rounded-lg">
                      <span className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">{stats.dhuhrCount}</span>
                      <span className="text-[8px] text-slate-400">Dzuhur</span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-800/50 py-2 rounded-lg">
                      <span className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">{stats.asrCount}</span>
                      <span className="text-[8px] text-slate-400">Ashar</span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-800/50 py-2 rounded-lg">
                      <span className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">{stats.maghribCount}</span>
                      <span className="text-[8px] text-slate-400">Maghrib</span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-800/50 py-2 rounded-lg">
                      <span className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">{stats.isyaCount}</span>
                      <span className="text-[8px] text-slate-400">Isya</span>
                    </div>
                  </div>
                </div>

                <div className="bg-amber-50/70 border border-amber-200/50 rounded-2xl p-3 flex gap-2 text-[11px] text-amber-700 dark:bg-[#251f14] dark:border-amber-900/30 dark:text-amber-300">
                  <Info className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="leading-normal font-medium">
                    {isAkhwatStudent 
                      ? "Target sholat untuk Akhwat adalah sholat fardhu tepat waktu. Wali santri dihimbau memantau dan memverifikasi secara jujur."
                      : <>Target sholat berjama'ah adalah di <strong>Masjid</strong>. Wali santri dihimbau memantau dan memverifikasi jujur setiap hari.</>
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT: INTERACTIVE 30 DAYS GRID — shown FIRST on mobile */}
          <div className="xl:col-span-2 space-y-4 sm:space-y-6 order-1 xl:order-2 print:col-span-3">
            <Card className="shadow-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <CardHeader className="py-4 px-6 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden bg-slate-50/50 dark:bg-slate-900/50">
                <div className="space-y-1">
                  <CardTitle className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <span>📅</span> Kegiatan Harian ({getFormattedMonthYear(selectedYearMonth)})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {viewMode === 'calendar'
                      ? 'Klik kotak tanggal pada kalender untuk mengisi atau mengedit kegiatan harian.'
                      : viewMode === 'card'
                        ? 'Ketuk kartu tanggal di bawah untuk mengisi atau mengedit kegiatan harian.'
                        : 'Klik baris tanggal untuk mengisi atau mengedit kegiatan harian.'
                    }
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-end md:self-auto">
                  {/* Month Navigation Toolbar */}
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handlePrevMonth}
                      className="h-7 w-7 rounded-lg text-slate-650 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                      title="Bulan Sebelumnya"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <button
                      type="button"
                      onClick={handleJumpToToday}
                      className="text-[10px] font-black uppercase px-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md py-1 text-slate-600 dark:text-slate-300"
                    >
                      Hari Ini
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleNextMonth}
                      className="h-7 w-7 rounded-lg text-slate-650 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                      title="Bulan Berikutnya"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {/* Switcher Mode */}
                  <div className="flex items-center gap-1.5 bg-slate-200/60 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setViewMode('calendar')}
                      className={`h-7 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        viewMode === 'calendar'
                          ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      📅 Kalender
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('card')}
                      className={`h-7 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        viewMode === 'card'
                          ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      🗂️ Kartu
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      className={`h-7 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        viewMode === 'table'
                          ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      📊 Tabel
                    </button>
                  </div>
                </div>
              </CardHeader>
              
              {/* Info banner for empty month with data in other months */}
              {!otherMonthsWithData.includes(selectedYearMonth) && otherMonthsWithData.length > 0 && (
                <div className="bg-blue-50/70 border border-blue-200/50 rounded-2xl p-4 flex gap-3 text-xs text-blue-800 dark:bg-[#1a2333] dark:border-blue-900/30 dark:text-blue-300 mx-4 sm:mx-6 mt-4 shadow-sm animate-fadeIn">
                  <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold text-blue-900 dark:text-blue-400 mb-0.5">Jurnal Bulan Ini Belum Diisi</p>
                    <p className="text-slate-650 dark:text-slate-400 leading-relaxed">
                      Anda belum mengisi kegiatan untuk bulan {getFormattedMonthYear(selectedYearMonth)}. 
                      Namun, Anda memiliki data jurnal di bulan sebelumnya:
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2.5">
                      {otherMonthsWithData.map(m => (
                        <Button
                          key={m}
                          type="button"
                          variant="outline"
                          onClick={() => setSelectedYearMonth(m)}
                          className="bg-blue-600 hover:bg-blue-700 text-white border-none font-bold px-3 py-1 rounded-xl transition-all active:scale-95 text-[10px] h-7"
                        >
                          Lihat {getFormattedMonthYear(m)} ➔
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {viewMode === 'calendar' && (
                <div className="p-4 sm:p-6 space-y-4 animate-fadeIn">
                  {/* Legend */}
                  <div className="flex flex-wrap gap-3.5 px-3 py-2 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-[11px] font-semibold text-slate-500 dark:text-slate-400 w-fit">
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 inline-block" />
                      Lengkap
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600 inline-block" />
                      Sebagian
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 inline-block animate-pulse" />
                      Belum diisi
                    </div>
                  </div>

                  {/* Day of Week Headers */}
                  <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400 dark:text-slate-500">
                    {DAYS_OF_WEEK.map((d, i) => (
                      <div key={i} className={`py-1 ${i === 5 || i === 6 ? 'text-emerald-600 dark:text-emerald-500 font-extrabold' : ''}`}>
                        <span className="hidden sm:inline">{d}</span>
                        <span className="sm:hidden">{DAYS_OF_WEEK_SHORT[i]}</span>
                      </div>
                    ))}
                  </div>

                  {/* Calendar Grid Cells */}
                  <div className="grid grid-cols-7 gap-1">
                    {calendarGrid.map((cell) => {
                      const dayData = tasks[cell.day.toString()];
                      const status = cell.monthOffset === 0 ? getDayStatus(dayData) : undefined;
                      const isTodayCell = isToday(cell.day, selectedYearMonth) && cell.monthOffset === 0;

                      // Determine day of week for this cell date
                      const cellDate = new Date(cell.dateStr);
                      const weekday = cellDate.getDay();
                      const isWeekend = weekday === 5 || weekday === 6; // Jumat & Sabtu

                      const disabledByRange = cell.monthOffset === 0 && isDateDisabled(cell.day.toString());
                      const isDisabled = cell.monthOffset !== 0 || disabledByRange;

                      return (
                        <button
                          key={cell.key}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => !isDisabled && handleOpenEdit(cell.day.toString())}
                          className={`
                            aspect-square border rounded-xl flex flex-col items-start justify-start p-1.5 sm:p-2.5 relative transition-all duration-250 select-none
                            ${cell.monthOffset !== 0
                              ? 'bg-slate-100/30 dark:bg-slate-900/10 border-slate-100 dark:border-slate-900/50 opacity-30 cursor-default'
                              : disabledByRange
                              ? 'bg-slate-100/40 dark:bg-slate-950/20 border-slate-200/50 dark:border-slate-900 opacity-40 cursor-not-allowed'
                              : 'cursor-pointer border-slate-205 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-md'
                            }
                            ${isWeekend && cell.monthOffset === 0 && !disabledByRange ? 'bg-emerald-50/20 dark:bg-emerald-950/5' : 'bg-white dark:bg-slate-900'}
                          `}
                        >
                          {/* Symmetrical Day label */}
                          <span
                            className={`w-6 h-6 sm:w-7 sm:h-7 text-xs sm:text-sm font-extrabold rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                              isTodayCell
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                                : cell.monthOffset !== 0
                                ? 'text-slate-350 dark:text-slate-700'
                                : disabledByRange
                                ? 'text-slate-400 dark:text-slate-505'
                                : 'text-slate-700 dark:text-slate-350'
                            }`}
                          >
                            {cell.day}
                          </span>

                          {/* Absolute Top-Right corner: Parent/Guru Verif Badges or Lock */}
                          {cell.monthOffset === 0 && (
                            <div className="absolute top-1.5 right-1.5 flex gap-0.5 z-10">
                              {disabledByRange ? (
                                <Lock className="h-3 w-3 text-slate-400 dark:text-slate-500" />
                              ) : dayData ? (
                                <>
                                  {dayData.verifiedByParent && (
                                    <span className="h-3.5 w-3.5 sm:h-4 sm:w-4 rounded-full bg-emerald-500 text-white text-[8px] font-black flex items-center justify-center shadow-sm flex-shrink-0" title="Terverifikasi Wali">
                                      ✓
                                    </span>
                                  )}
                                  {dayData.verifiedByGuru && (
                                    <span className="h-3.5 w-3.5 sm:h-4 sm:w-4 rounded-full bg-blue-500 text-white text-[8px] font-black flex items-center justify-center shadow-sm flex-shrink-0" title="Terverifikasi Guru">
                                      ✓
                                    </span>
                                  )}
                                </>
                              ) : null}
                            </div>
                          )}

                          {/* Status Dot at Bottom-Left */}
                          {status && !disabledByRange && (
                            <span
                              className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full absolute bottom-1.5 left-2 sm:bottom-2 sm:left-2.5 transition-all duration-200 ${
                                status === 'full' 
                                  ? 'bg-emerald-600' 
                                  : status === 'partial' 
                                  ? 'bg-amber-600' 
                                  : 'bg-slate-300 dark:bg-slate-700'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              
              {/* ─── CARD VIEW (Optimized for Mobile/Wali Santri) ─── */}
              <div className={`print:hidden ${viewMode === 'card' ? 'block' : 'hidden'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
                  <div className="flex gap-1 p-1 bg-slate-200/50 dark:bg-slate-900 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setCardDayFilter('filled')}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all ${cardDayFilter === 'filled' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'}`}
                    >
                      Hari Terisi ({cardFilledCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardDayFilter('all')}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all ${cardDayFilter === 'all' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'}`}
                    >
                      Semua Hari
                    </button>
                  </div>

                  {cardDayFilter === 'all' && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-lg border-slate-200 dark:border-slate-800"
                        onClick={() => setCardWeek(week => Math.max(1, week - 1))}
                        disabled={cardWeekShown <= 1}
                        title="Pekan sebelumnya"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </Button>
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Pekan {cardWeekShown} / {cardWeekTotal}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-lg border-slate-200 dark:border-slate-800"
                        onClick={() => setCardWeek(week => Math.min(cardWeekTotal, week + 1))}
                        disabled={cardWeekShown >= cardWeekTotal}
                        title="Pekan berikutnya"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 sm:p-6 bg-slate-50/20 dark:bg-slate-900/10">
                  {cardVisibleDays.length === 0 && (
                    <div className="col-span-full rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 px-4 py-8 text-center">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Belum ada hari yang terisi pada bulan ini.
                      </p>
                      <button
                        type="button"
                        onClick={() => setCardDayFilter('all')}
                        className="mt-2 text-[11px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                      >
                        Lihat semua hari
                      </button>
                    </div>
                  )}
                  {cardVisibleDays.map((day) => {
                    const dayData = tasks[day];
                    const sholatList = [
                      { label: 'Sb', active: dayData.sholat.subuh, name: 'Subuh' },
                      { label: 'Zh', active: dayData.sholat.dhuhr, name: 'Dzuhur' },
                      { label: 'As', active: dayData.sholat.asr, name: 'Ashar' },
                      { label: 'Mg', active: dayData.sholat.maghrib, name: 'Maghrib' },
                      { label: 'Is', active: dayData.sholat.isya, name: 'Isya' }
                    ];

                    const hasData = holidayDayHasData(dayData);

                    const disabledByRange = isDateDisabled(day);

                    const tilawahList = getSesiList(dayData.tilawahSesi, dayData.tilawah, 'tilawah');
                    const murojaahList = getSesiList(dayData.murojaahSesi, dayData.murojaah, 'murojaah');
                    const quranEntries = SESI_KEYS.map((key) => {
                      const tSesi = tilawahList.find(s => s.key === key);
                      const mSesi = murojaahList.find(s => s.key === key);
                      return { key, tSesi, mSesi, hasT: !!tSesi?.isFilled, hasM: !!mSesi?.isFilled };
                    }).filter(entry => entry.hasT || entry.hasM);
                    const ziyadahFilled = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat);

                    return (
                      <div
                        key={day}
                        onClick={() => !disabledByRange && handleOpenEdit(day)}
                        className={`group relative rounded-2xl border p-4 transition-all duration-200 flex flex-col justify-between gap-3.5 select-none ${
                          disabledByRange
                            ? 'bg-slate-100/40 dark:bg-slate-950/20 border-slate-200/50 dark:border-slate-900 opacity-40 cursor-not-allowed'
                            : 'cursor-pointer ' + (hasData
                              ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/5'
                              : 'bg-slate-50/40 dark:bg-slate-900/20 border-slate-200/60 dark:border-slate-800/60 hover:bg-white dark:hover:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-500 hover:shadow-lg')
                        }`}
                      >
                        {/* Header kartu */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className={`h-8 w-8 rounded-xl font-black flex items-center justify-center text-xs transition-colors ${
                              disabledByRange
                                ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-550'
                                : hasData 
                                ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/10' 
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}>
                              {day}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            {disabledByRange ? (
                              <span className="inline-flex items-center gap-1 text-[8px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-full">
                                <Lock className="h-2 w-2" /> Terkunci
                              </span>
                            ) : (
                              <>
                                {dayData.verifiedByParent && (
                                  <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 px-1.5 py-0.5 rounded-full">
                                    Ayah/Bunda ✓
                                  </span>
                                )}
                                {dayData.verifiedByGuru && (
                                  <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 px-1.5 py-0.5 rounded-full">
                                    Guru
                                  </span>
                                )}
                              </>
                            )}
                            {dayData.membantOrangTua && (
                              <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/20 border border-orange-100 dark:border-orange-900/30 px-1.5 py-0.5 rounded-full">
                                🤝 Bantu Ortu
                              </span>
                            )}
                            {dayData.dzikirPagi && (
                              <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 px-1.5 py-0.5 rounded-full">
                                🌅 Dzikir Pagi
                              </span>
                            )}
                            {dayData.dzikirSore && (
                              <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 px-1.5 py-0.5 rounded-full">
                                🌇 Dzikir Sore
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Checklist Sholat */}
                        <div className="space-y-1.5">
                          <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                            🕌 {isAkhwatStudent ? "Sholat Fardhu" : "Sholat Berjama'ah"}
                          </span>
                          <div className="flex gap-1">
                            {sholatList.map((item, idx) => (
                              <div
                                key={idx}
                                className={`flex-1 text-center py-1.5 rounded-lg text-[9px] font-extrabold border transition-colors ${
                                  item.active
                                    ? 'bg-emerald-500 text-white border-emerald-500 dark:bg-emerald-600 dark:border-emerald-600'
                                    : 'bg-slate-50 text-slate-400 border-slate-100 dark:bg-slate-800/40 dark:text-slate-500 dark:border-slate-800'
                                }`}
                              >
                                {item.label}
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Rangkuman Aktivitas Al-Qur'an — hanya sesi terisi */}
                        <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                          {quranEntries.length === 0 && !ziyadahFilled ? (
                            <div className="flex items-center gap-1.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 px-2.5 py-2 text-[9px] italic text-slate-400 dark:text-slate-500">
                              <BookOpen className="h-3 w-3 shrink-0" />
                              Belum ada catatan tilawah, muroja'ah, atau ziyadah
                            </div>
                          ) : (
                            <>
                              {quranEntries.map(({ key, tSesi, mSesi, hasT, hasM }) => {
                                const label = SESI_LABELS[key];
                                const icon = SESI_ICONS[key];

                                return (
                                  <div key={key} className="rounded-xl border border-slate-100 dark:border-slate-800/60 overflow-hidden">
                                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50/80 dark:bg-emerald-950/20 border-b border-emerald-100 dark:border-emerald-900/30">
                                      <span className="text-[10px]">{icon}</span>
                                      <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{label}</span>
                                      <span className="ml-auto text-[8px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded-full">
                                        ✓ Terisi
                                      </span>
                                    </div>
                                    <div className="px-2.5 py-2 space-y-1 bg-white dark:bg-slate-900/30">
                                      {hasT && (
                                        <div className="flex items-start gap-1.5">
                                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-100 dark:border-blue-800 shrink-0 mt-0.5">
                                            📚 Tilawah
                                          </span>
                                          <span className="text-[9px] text-slate-700 dark:text-slate-300 font-semibold leading-normal">
                                            {formatQuranTask(tSesi)}
                                            {tSesi.waktu && <span className="ml-1 text-[8px] text-slate-400 italic">({tSesi.waktu})</span>}
                                          </span>
                                        </div>
                                      )}

                                      {hasM && (
                                        <div className="flex items-start gap-1.5">
                                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 border border-violet-100 dark:border-violet-800 shrink-0 mt-0.5">
                                            🔁 Muroja'ah
                                          </span>
                                          <span className="text-[9px] text-slate-700 dark:text-slate-300 font-semibold leading-normal">
                                            {formatQuranTask(mSesi)}
                                            {mSesi.keterangan && <span className="ml-1 text-[8px] text-slate-400 italic">({mSesi.keterangan})</span>}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}

                              {ziyadahFilled && (
                                <div className="rounded-xl border overflow-hidden border-slate-100 dark:border-slate-800/60">
                                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30">
                                    <span className="text-[10px]">🌱</span>
                                    <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Ziyadah</span>
                                    <span className={`ml-auto text-[8px] font-bold px-1.5 py-0.5 rounded-full ${
                                      (dayData.ziyadah?.isMootabaah || dayData.verifiedByGuru)
                                        ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/40'
                                        : 'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/40'
                                    }`}>
                                      {dayData.ziyadah?.isMootabaah ? '🔄 Synced' : dayData.verifiedByGuru ? '✓ Verified' : '⚠️ Belum Terakumulasi'}
                                    </span>
                                  </div>
                                  <div className="px-2.5 py-2 bg-white dark:bg-slate-900/30">
                                    <div className="flex items-start gap-1.5">
                                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800 shrink-0 mt-0.5">Hafalan Baru</span>
                                      <span className="text-[9px] text-slate-700 dark:text-slate-300 font-semibold">
                                        {formatQuranTask(dayData.ziyadah)}
                                        {dayData.ziyadah.keterangan && <span className="ml-1 text-[8px] text-slate-400 italic">({dayData.ziyadah.keterangan})</span>}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {/* Catatan/Udzhur */}
                        {dayData.catatan && (
                          <div className="text-[9px] bg-slate-50 dark:bg-slate-800/40 p-2 rounded-xl border border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 italic line-clamp-1">
                            📝 {dayData.catatan}
                          </div>
                        )}

                        {/* Hover Overlay info */}
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-[8px] font-extrabold text-emerald-600 bg-emerald-50 dark:bg-[#11231f] px-2 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-900/30">
                          {hasData ? 'Edit Data 📝' : 'Isi Data ➕'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ─── TABLE VIEW (Classic / Desktop / Print) ─── */}
              <div className={`overflow-x-auto ${viewMode === 'table' ? 'block' : 'hidden print:block'}`}>
                <Table className="w-full text-xs">
                  <TableHeader className="bg-slate-50 dark:bg-slate-800/20">
                    <TableRow>
                      <TableHead className="w-10 text-center font-bold">Hari</TableHead>
                      <TableHead className="font-bold text-center">Sholat</TableHead>
                      <TableHead className="font-bold min-w-[110px]">Tilawah</TableHead>
                      <TableHead className="hidden lg:table-cell font-bold min-w-[100px]">Muroja'ah</TableHead>
                      <TableHead className="hidden lg:table-cell font-bold min-w-[100px]">Ziyadah</TableHead>
                      <TableHead className="hidden md:table-cell w-20 text-center font-bold">Bantu Ortu</TableHead>
                      <TableHead className="hidden md:table-cell w-28 text-center font-bold">Dzikir P/S</TableHead>
                      <TableHead className="hidden md:table-cell w-20 text-center font-bold">Wali ✓</TableHead>
                      <TableHead className="hidden md:table-cell w-20 text-center font-bold">Guru ✓</TableHead>
                      <TableHead className="w-10 text-center font-bold print:hidden">Edit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.keys(tasks).map((day) => {
                      const dayData = tasks[day];
                      const sholatList = [
                        { label: 'Sb', active: dayData.sholat.subuh },
                        { label: 'Zh', active: dayData.sholat.dhuhr },
                        { label: 'As', active: dayData.sholat.asr },
                        { label: 'Mg', active: dayData.sholat.maghrib },
                        { label: 'Is', active: dayData.sholat.isya }
                      ];

                      const disabledByRange = isDateDisabled(day);

                      return (
                        <TableRow 
                          key={day} 
                          onClick={() => !disabledByRange && handleOpenEdit(day)}
                          className={disabledByRange
                            ? "opacity-40 cursor-not-allowed bg-slate-150/20 dark:bg-slate-950/10"
                            : "hover:bg-slate-50/70 dark:hover:bg-slate-800/20 cursor-pointer transition-colors"
                          }
                        >
                          {/* Day */}
                          <TableCell className="font-extrabold text-center text-slate-600 dark:text-slate-400 py-2">
                            <div className="leading-tight">
                              <span className="block text-[11px] font-black">{day}</span>
                              <span className="block text-[8px] text-slate-400 font-medium">
                                {getDayNameOnly(selectedYearMonth, day).substring(0, 3)}
                              </span>
                            </div>
                          </TableCell>

                          {/* Sholat Checklist Icons */}
                          <TableCell className="py-2">
                            <div className="flex justify-center gap-1.5">
                              {sholatList.map((item, idx) => (
                                <span 
                                  key={idx} 
                                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-tighter ${
                                    item.active 
                                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-[#11231f] dark:text-emerald-400 dark:border-emerald-800/50' 
                                      : 'bg-slate-100 text-slate-400 border border-slate-200 dark:bg-[#1a1c24] dark:text-slate-600 dark:border-slate-800'
                                  }`}
                                  title={`${item.label} Berjamaah`}
                                >
                                  {item.label}
                                </span>
                              ))}
                            </div>
                          </TableCell>

                          {/* Tilawah details */}
                          <TableCell className="py-1.5">
                            {(() => {
                              const tList = getSesiList(dayData.tilawahSesi, dayData.tilawah, 'tilawah').filter((s: any) => s.isFilled);
                              if (tList.length === 0) return <span className="text-slate-350 dark:text-slate-600 italic text-[10px]">—</span>;
                              return (
                                <div className="space-y-1">
                                  {tList.map((s, idx) => (
                                    <div key={idx} className="space-y-0.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0 pb-1 last:pb-0">
                                      <div className="font-bold text-slate-800 dark:text-slate-200 text-[10px]">
                                        {formatQuranTask(s)}
                                      </div>
                                      {s.waktu && (
                                        <div className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                                          <Clock className="h-2.5 w-2.5" /> {s.waktu}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                          </TableCell>

                          {/* Muroja'ah - hidden on mobile */}
                          <TableCell className="hidden lg:table-cell py-1.5">
                            {(() => {
                              const mList = getSesiList(dayData.murojaahSesi, dayData.murojaah, 'murojaah').filter((s: any) => s.isFilled);
                              if (mList.length === 0) return <span className="text-slate-350 dark:text-slate-600 italic text-[10px]">—</span>;
                              return (
                                <div className="space-y-1">
                                  {mList.map((s, idx) => (
                                    <div key={idx} className="space-y-0.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0 pb-1 last:pb-0">
                                      <div className="text-[10px] font-bold text-violet-700 dark:text-violet-400">
                                        {formatQuranTask(s)}
                                      </div>
                                      {s.waktu && (
                                        <div className="text-[9px] text-violet-600 dark:text-violet-400 font-semibold flex items-center gap-1">
                                          <Clock className="h-2.5 w-2.5" /> {s.waktu}
                                        </div>
                                      )}
                                      {s.keterangan && (
                                        <div className="text-[9px] text-slate-450 italic">Ket: {s.keterangan}</div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                          </TableCell>

                          {/* Ziyadah - hidden on mobile */}
                          <TableCell className="hidden lg:table-cell py-1.5">
                            {dayData.ziyadah?.juz || dayData.ziyadah?.surat || dayData.ziyadah?.awalAyat || dayData.ziyadah?.akhirAyat ? (
                              <div className="space-y-0.5">
                                <div className="text-[10px] font-bold text-blue-700 dark:text-blue-400">
                                  {formatQuranTask(dayData.ziyadah)}
                                </div>
                                {dayData.ziyadah.keterangan && (
                                  <div className="text-[9px] text-slate-400">Ket: {dayData.ziyadah.keterangan}</div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700 italic text-[10px]">—</span>
                            )}
                          </TableCell>

                          {/* Membantu Orang Tua - hidden on mobile */}
                          <TableCell className="hidden md:table-cell text-center py-1.5">
                            {dayData.membantOrangTua ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-black text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 px-2.5 py-0.5 rounded-full border border-orange-200 dark:border-orange-800/40">
                                👍 Ya
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700 text-[10px]">—</span>
                            )}
                          </TableCell>

                          {/* Dzikir Pagi/Sore - hidden on mobile */}
                          <TableCell className="hidden md:table-cell text-center py-1.5">
                            <div className="flex flex-col items-center gap-1">
                              {dayData.dzikirPagi && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800/40">
                                  🌅 Pagi
                                </span>
                              )}
                              {dayData.dzikirSore && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800/40">
                                  🌇 Sore
                                </span>
                              )}
                              {!dayData.dzikirPagi && !dayData.dzikirSore && (
                                <span className="text-slate-300 dark:text-slate-700 text-[10px]">—</span>
                              )}
                            </div>
                          </TableCell>

                          {/* Verified Ortu - hidden on mobile */}
                          <TableCell className="hidden md:table-cell text-center">
                            {dayData.verifiedByParent ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-[#11231f] px-2 py-0.5 rounded-full">
                                <Check className="h-3 w-3" /> ✓
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700">—</span>
                            )}
                          </TableCell>

                          {/* Verified Guru - hidden on mobile */}
                          <TableCell className="hidden md:table-cell text-center">
                            {dayData.verifiedByGuru ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-[#111f23] px-2 py-0.5 rounded-full">
                                <Check className="h-3 w-3" /> ✓
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700">—</span>
                            )}
                          </TableCell>

                          {/* Action button */}
                          <TableCell className="text-center print:hidden py-1.5">
                            {(() => {
                              if (disabledByRange) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-450 dark:bg-slate-805 dark:text-slate-550">
                                    <Lock className="h-3 w-3" /> Locked
                                  </span>
                                );
                              }

                              const hasSholat = Object.values(dayData.sholat).some(Boolean);
                              const hasTilawahSesi = dayData.tilawahSesi && (Array.isArray(dayData.tilawahSesi) ? dayData.tilawahSesi.length > 0 : Object.keys(dayData.tilawahSesi).length > 0) && Object.values(dayData.tilawahSesi).some((s: any) => s.juz || s.surat);
                              const hasTilawah = !!(dayData.tilawah.juz || dayData.tilawah.surat || dayData.tilawah.awalAyat || dayData.tilawah.akhirAyat) || !!hasTilawahSesi;
                              const hasMurojaahSesi = dayData.murojaahSesi && (Array.isArray(dayData.murojaahSesi) ? dayData.murojaahSesi.length > 0 : Object.keys(dayData.murojaahSesi).length > 0) && Object.values(dayData.murojaahSesi).some((s: any) => s.juz || s.surat);
                              const hasMurojaah = !!(dayData.murojaah?.juz || dayData.murojaah?.surat || dayData.murojaah?.awalAyat || dayData.murojaah?.akhirAyat) || !!hasMurojaahSesi;
                              const hasZiyadah = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat || dayData.ziyadah?.awalAyat || dayData.ziyadah?.akhirAyat);
                              const hasData = hasSholat || hasTilawah || hasMurojaah || hasZiyadah || !!dayData.catatan;
                              return (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEdit(day);
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all duration-150 active:scale-[0.95] select-none ${
                                    hasData
                                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-500 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-400'
                                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-sm shadow-emerald-400/30'
                                  }`}
                                >
                                  {hasData ? (
                                    <><Edit2 className="h-3 w-3" /> Edit</>
                                  ) : (
                                    <><Plus className="h-3 w-3" /> Isi</>
                                  )}
                                </button>
                              );
                            })()}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Print Only Signature Areas */}
              <div className="hidden print:block mt-8 pt-6 border-t">
                <div className="flex justify-between text-center text-sm">
                  <div>
                    <p>Mengetahui,</p>
                    <p className="font-bold mt-16">Orang Tua / Wali Santri</p>
                    <p className="text-xs text-slate-400">(...........................................)</p>
                  </div>
                  <div>
                    <p>Diperiksa Oleh,</p>
                    <p className="font-bold mt-16">Musyrif / Guru Tahfidz</p>
                    <p className="text-xs text-slate-400">(...........................................)</p>
                  </div>
                  <div>
                    <p>Mengetahui,</p>
                    <p className="font-bold mt-16">Kepala Sekolah</p>
                    <p className="text-xs text-slate-400">(...........................................)</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>

        </div>
      ) : (
        <Card className="text-center p-12 shadow-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-3xl">
          <CardContent className="space-y-4">
            {graduatedStudentData ? (
              <>
                <div className="h-16 w-16 rounded-full bg-indigo-50 dark:bg-indigo-950/30 flex items-center justify-center text-3xl mx-auto shadow-inner">
                  🎓
                </div>
                <h3 className="text-lg font-extrabold text-slate-800 dark:text-white">Status Santri: Alumni / Lulus</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Santri atas nama <strong className="text-indigo-600 dark:text-indigo-400">{graduatedStudentData.nama}</strong> telah dinyatakan <strong>Lulus / Alumni</strong> dari Pondok Pesantren Islamic Centre At-Tauhid.
                </p>
                <p className="text-[11px] text-slate-400 max-w-md mx-auto leading-relaxed">
                  Jazakumullahu khairan katsiran atas dedikasi, kerjasama, dan kepercayaan Ayah / Bunda selama ini dalam membimbing dan memantau tumbuh kembang ananda tercinta. Semoga menjadi amal shalih bagi keluarga besar.
                </p>
              </>
            ) : studentError ? (
              <>
                <Info className="h-12 w-12 text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">Gagal Memuat Data Santri</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Data santri belum berhasil diambil dari server. Periksa koneksi internet, lalu coba lagi.
                </p>
                <Button
                  onClick={() => refetchStudents()}
                  variant="outline"
                  className="rounded-xl"
                >
                  <RefreshCw className="h-4 w-4 mr-1.5" />
                  Coba Lagi
                </Button>
              </>
            ) : (
              <>
                <Info className="h-12 w-12 text-amber-500 mx-auto" />
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">Santri Belum Terhubung</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Akun Anda sebagai Wali Santri belum dikaitkan dengan data anak. Harap hubungi Admin iCentre At-Tauhid untuk menautkan akun dengan data santri.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      )}
        </>
      )}

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:max-w-[500px] rounded-2xl sm:rounded-3xl border-0 shadow-2xl p-0 overflow-hidden">
          {/* ── GRADIENT HEADER ── */}
          <div className="bg-gradient-to-br from-emerald-500 via-teal-500 to-emerald-600 px-5 pt-5 pb-4 flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-inner flex-shrink-0">
                  <span className="text-xl">📖</span>
                </div>
                <div>
                  <DialogTitle className="text-white font-extrabold text-base leading-tight">
                    Kegiatan Harian
                  </DialogTitle>
                  <DialogDescription className="text-emerald-100 text-xs font-semibold mt-0.5">
                    {activeEditDay && getFormattedDate(selectedYearMonth, activeEditDay)} • {selectedStudent?.nama || 'Santri'}
                  </DialogDescription>
                </div>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-black text-lg">{activeEditDay}</span>
              </div>
            </div>
          </div>

          {/* ── SCROLLABLE BODY ── */}
          <div className="px-5 pt-4 pb-2 flex-1 min-h-0 overflow-y-auto space-y-5 text-sm">

            {/* Banner khusus ortu */}
            {role === 'ortu' && (
              <div className="flex items-start gap-3 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl px-4 py-3">
                <span className="text-xl flex-shrink-0 mt-0.5">🤲</span>
                <div>
                  <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 leading-tight">
                    Bismillah, Ayah / Bunda!
                  </p>
                  <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5 leading-relaxed">
                    Isilah dengan jujur & lengkap. Semoga ibadah putra/putri tercatat sebagai amal shalih 🌟
                  </p>
                </div>
              </div>
            )}

            {/* Sholat Berjamaah */}
            <div className="space-y-2.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                {isAkhwatStudent ? "🕌 Sholat Fardhu Tepat Waktu" : "🕌 Sholat Berjama'ah di Masjid"}
                <RequiredBadge />
              </label>
              <div className="grid grid-cols-5 gap-2 text-center">
                {(() => {
                  const SHOLAT_DETAILS = {
                    subuh:   { label: 'Subuh',   icon: '🌙' },
                    dhuhr:   { label: 'Dzuhur',  icon: '☀️' },
                    asr:     { label: 'Ashar',   icon: '🌤️' },
                    maghrib: { label: 'Maghrib', icon: '🌅' },
                    isya:    { label: 'Isya',    icon: '🌃' },
                  };
                  return Object.keys(editSholat).map((sholatKey) => {
                    const key = sholatKey as keyof SholatData;
                    const detail = SHOLAT_DETAILS[key] || { label: key, icon: '🕌' };
                    const isSelected = editSholat[key];
                    return (
                      <div
                        key={key}
                        onClick={() => setEditSholat(prev => ({ ...prev, [key]: !prev[key] }))}
                        className={`cursor-pointer border py-2.5 rounded-2xl transition-all duration-200 flex flex-col items-center gap-1 min-h-[72px] select-none active:scale-95 ${
                          isSelected
                            ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md border-transparent font-extrabold scale-[1.03]'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:border-slate-700'
                        }`}
                      >
                        <span className="text-base leading-none">{detail.icon}</span>
                        <span className="text-[9px] uppercase font-bold tracking-tighter leading-none">{detail.label}</span>
                        <div className={`h-3.5 w-3.5 rounded-full flex items-center justify-center ${
                          isSelected ? 'bg-white text-emerald-600' : 'bg-slate-200 dark:bg-slate-700'
                        }`}>
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Ringkasan hafalan: inti tetap ringkas, rincian dilipat */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                Ringkasan Hafalan
              </label>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 px-2 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Tilawah</p>
                  <p className={`text-xs font-black mt-0.5 ${tilawahFilledCount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                    {tilawahFilledCount > 0 ? `${tilawahFilledCount} sesi` : 'Belum diisi'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 px-2 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Muroja'ah</p>
                  <p className={`text-xs font-black mt-0.5 ${murojaahFilledCount > 0 ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400'}`}>
                    {murojaahFilledCount > 0 ? `${murojaahFilledCount} sesi` : 'Belum diisi'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 px-2 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Ziyadah</p>
                  <p className={`text-xs font-black mt-0.5 ${ziyadahFilled ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
                    {ziyadahFilled ? 'Terisi' : 'Belum diisi'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEditDetails(prev => !prev)}
                aria-expanded={showEditDetails}
                className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-3 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Edit2 className="h-3.5 w-3.5" />
                  {showEditDetails ? 'Tutup isian rinci' : 'Isi rinci'}
                  {detailFilledCount > 0 && !showEditDetails && (
                    <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 px-1.5 py-0.5 rounded-full text-[9px] font-black">
                      {detailFilledCount} terisi
                    </span>
                  )}
                </span>
                <ChevronDown className={`h-4 w-4 transition-transform ${showEditDetails ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {showEditDetails && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/60 dark:bg-emerald-950/20 px-4 py-3">
                  <p className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                    Cara mengisi rinci
                  </p>
                  <ol className="mt-1.5 space-y-1 text-[10px] text-emerald-700/80 dark:text-emerald-300/80 leading-relaxed list-decimal pl-4">
                    <li>Ketuk sesi (Subuh, Dhuha, dst.) untuk membuka isian dan pilih waktunya.</li>
                    <li>Pilih Juz dan Surat, lalu Awal &amp; Akhir Ayat — halaman terisi otomatis.</li>
                    <li>Isi hanya sesi yang dikerjakan; biarkan kosong bila tidak ada, lalu Simpan.</li>
                  </ol>
                </div>

            {/* Tilawah Al-Qur'an - 6 SESI TETAP */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2 shadow-sm">
              <div className="flex items-center gap-1.5 mb-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <span>📚</span> Tilawah Al-Qur'an
                </label>
                {tilawahFilledCount > 0 && (
                  <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 px-1.5 py-0.5 rounded-full text-[9px] font-black">
                    {tilawahFilledCount} sesi terisi
                  </span>
                )}
              </div>

              {SESI_KEYS.map((sesiKey) => {
                const sesi = editTilawahSesi[sesiKey];
                const isExpanded = expandedTilawahSesi[sesiKey];
                const isFilled = !!(sesi.juz || sesi.surat);
                const sesiJuzNum = Number(sesi.juz) || null;
                const sesiSurahs = sesiJuzNum ? getSurahsInJuz(sesiJuzNum) : QURAN_SURAH_LIST;
                const sesiSurahInfo = sesiSurahs.find(s => s.name === sesi.surat);
                const sesiVerseRange = (sesiJuzNum && sesiSurahInfo) ? getVerseRangeInJuz(sesiJuzNum, sesiSurahInfo.number) : null;
                const sesiStart = sesiVerseRange ? sesiVerseRange.startVerse : 1;
                const sesiEnd = sesiVerseRange ? sesiVerseRange.endVerse : (sesiSurahInfo ? (sesiSurahInfo as any).totalVerses || (sesiSurahInfo as any).verses || 286 : 286);
                const sesiAyats = Array.from({ length: sesiEnd - sesiStart + 1 }, (_, i) => sesiStart + i);

                return (
                  <div key={sesiKey} className={`border rounded-xl overflow-hidden transition-all duration-200 ${
                    isFilled
                      ? 'border-emerald-300 dark:border-emerald-700/50'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}>
                    {/* Session Header (always visible, tap to expand/collapse) */}
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedTilawahSesi(prev => ({ ...prev, [sesiKey]: !prev[sesiKey] }));
                        setLockedTilawahSesi(prev => ({ ...prev, [sesiKey]: false }));
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-left transition-colors ${
                        isFilled
                          ? 'bg-emerald-50 dark:bg-emerald-950/20 hover:bg-emerald-100 dark:hover:bg-emerald-950/30'
                          : 'bg-slate-50 dark:bg-slate-800/30 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-base">{SESI_ICONS[sesiKey]}</span>
                        <span className={`text-[11px] font-black ${
                          isFilled ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                        }`}>
                          Sesi {SESI_LABELS[sesiKey]}
                        </span>
                        {isFilled && (
                          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-100 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded">
                            {sesi.juz ? `Juz ${sesi.juz}` : ''}{sesi.surat ? ` · ${sesi.surat}` : ''}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-2">
                        {isFilled && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setLockedTilawahSesi(prev => ({ ...prev, [sesiKey]: !prev[sesiKey] }));
                              }}
                              className="text-[9px] font-bold px-1.5 py-0.5 rounded border transition-colors flex items-center gap-0.5 bg-amber-50/50 text-amber-600 border-amber-200 hover:bg-amber-100 hover:text-amber-700 dark:bg-amber-950/20 dark:border-amber-900/30"
                            >
                              {lockedTilawahSesi[sesiKey] ? "🔒 Ubah" : "🔓 Kunci"}
                            </button>
                            <button
                              type="button"
                              onClick={async (e) => { 
                                e.stopPropagation(); 
                                const confirmed = await confirm({
                                  title: `Hapus data Tilawah Sesi ${SESI_LABELS[sesiKey]}?`,
                                  confirmLabel: 'Hapus',
                                  tone: 'danger',
                                });
                                if (confirmed) {
                                  setEditTilawahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], juz: '', surat: '', awalAyat: '', akhirAyat: '' } })); 
                                  setExpandedTilawahSesi(prev => ({ ...prev, [sesiKey]: false })); 
                                }
                              }}
                              className="text-[9px] text-red-400 hover:text-red-600 font-bold px-1.5 py-0.5 rounded border border-red-100 hover:border-red-300 transition-colors"
                            >
                              Hapus
                            </button>
                          </>
                        )}
                        <span className={`text-xs transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''} text-slate-400`}>▼</span>
                      </span>
                    </button>

                    {/* Expanded form fields */}
                    {isExpanded && (
                      <div className="px-3 py-3 space-y-2 bg-white dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800">
                        <div className="space-y-1 mb-2">
                          <span className="text-[10px] font-bold text-slate-505 dark:text-slate-400 block">Pilih Waktu Sesi</span>
                          <Select 
                            value={sesi.waktu || SESI_SUB_WAKTU[sesiKey][0]} 
                            disabled={lockedTilawahSesi[sesiKey]}
                            onValueChange={val => setEditTilawahSesi(prev => ({ 
                              ...prev, 
                              [sesiKey]: { ...prev[sesiKey], waktu: val } 
                            }))}
                          >
                            <SelectTrigger className="rounded-xl h-8 text-xs border-slate-205 dark:border-slate-700 bg-white dark:bg-slate-900">
                              <SelectValue placeholder="Pilih waktu..." />
                            </SelectTrigger>
                            <SelectContent>
                              {SESI_SUB_WAKTU[sesiKey].map(opt => (
                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={sesi.juz || ''}
                            disabled={lockedTilawahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              setEditTilawahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], juz: val, surat: '', awalAyat: '', akhirAyat: '' } }));
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none disabled:opacity-50"
                          >
                            <option value="">— Juz —</option>
                            {Array.from({ length: 30 }, (_, i) => i + 1).map(j => <option key={j} value={j.toString()}>Juz {j}</option>)}
                          </select>
                          <select
                            value={sesi.surat || ''}
                            disabled={lockedTilawahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              setEditTilawahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], surat: val, awalAyat: '', akhirAyat: '' } }));
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none disabled:opacity-50"
                          >
                            <option value="">— Surat —</option>
                            {sesiSurahs.map(s => <option key={s.number} value={s.name}>{s.number}. {s.name}</option>)}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={sesi.awalAyat || ''}
                            disabled={lockedTilawahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              const estPage = estimateQuranPage(sesi.juz, sesi.surat, val);
                              const needsUpdateAkhir = !sesi.akhirAyat || Number(sesi.akhirAyat) < Number(val);
                              setEditTilawahSesi(prev => {
                                const currentItem = prev[sesiKey];
                                const updatedAkhirAyat = needsUpdateAkhir ? val : currentItem.akhirAyat;
                                const updatedAkhirHalaman = needsUpdateAkhir ? estPage : currentItem.akhirHalaman;
                                return {
                                  ...prev,
                                  [sesiKey]: {
                                    ...currentItem,
                                    awalAyat: val,
                                    awalHalaman: estPage || currentItem.awalHalaman,
                                    akhirAyat: updatedAkhirAyat,
                                    akhirHalaman: updatedAkhirHalaman || currentItem.akhirHalaman
                                  }
                                };
                              });
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none disabled:opacity-50 cursor-pointer"
                          >
                            <option value="">{sesi.surat ? "— Awal Ayat —" : "— Pilih Surat Dulu —"}</option>
                            {sesiAyats.map(v => <option key={v} value={v.toString()}>Ayat {v}</option>)}
                          </select>
                          <select
                            value={sesi.akhirAyat || ''}
                            disabled={lockedTilawahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              const estPage = estimateQuranPage(sesi.juz, sesi.surat, val);
                              const needsUpdateAwal = !sesi.awalAyat || Number(sesi.awalAyat) > Number(val);
                              setEditTilawahSesi(prev => {
                                const currentItem = prev[sesiKey];
                                const updatedAwalAyat = needsUpdateAwal ? val : currentItem.awalAyat;
                                const updatedAwalHalaman = needsUpdateAwal ? estPage : currentItem.awalHalaman;
                                return {
                                  ...prev,
                                  [sesiKey]: {
                                    ...currentItem,
                                    akhirAyat: val,
                                    akhirHalaman: estPage || currentItem.akhirHalaman,
                                    awalAyat: updatedAwalAyat,
                                    awalHalaman: updatedAwalHalaman || currentItem.awalHalaman
                                  }
                                };
                              });
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none disabled:opacity-50 cursor-pointer"
                          >
                            <option value="">{sesi.surat ? "— Akhir Ayat —" : "— Pilih Surat Dulu —"}</option>
                            {sesiAyats.map(v => <option key={v} value={v.toString()}>Ayat {v}</option>)}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <div>
                            <span className="text-[9px] font-bold text-slate-400 block mb-0.5 pl-1">Halaman Awal</span>
                            <select
                              value={sesi.awalHalaman || ''}
                              disabled={lockedTilawahSesi[sesiKey]}
                              onChange={e => {
                                const val = e.target.value;
                                if (!val) {
                                  setEditTilawahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], awalHalaman: '' } }));
                                  return;
                                }
                                const pageNum = Number(val);
                                const details = getQuranDetailsFromPage(pageNum);
                                setEditTilawahSesi(prev => {
                                  const currentItem = prev[sesiKey];
                                  const currentAkhirHalaman = currentItem.akhirHalaman ? Number(currentItem.akhirHalaman) : 0;
                                  const needsUpdateAkhir = currentAkhirHalaman < pageNum;
                                  return {
                                    ...prev,
                                    [sesiKey]: {
                                      ...currentItem,
                                      juz: details.juz,
                                      surat: details.surah,
                                      awalAyat: details.ayat,
                                      awalHalaman: val,
                                      ...(needsUpdateAkhir ? {
                                        akhirHalaman: val,
                                        akhirAyat: details.ayat
                                      } : {})
                                    }
                                  };
                                });
                              }}
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none disabled:opacity-50"
                            >
                              <option value="">— Halaman —</option>
                              {QURAN_PAGE_OPTIONS.map(p => <option key={p} value={p}>Hal. {p}</option>)}
                            </select>
                          </div>
                          <div>
                            <span className="text-[9px] font-bold text-slate-400 block mb-0.5 pl-1">Halaman Akhir</span>
                            <select
                              value={sesi.akhirHalaman || ''}
                              disabled={lockedTilawahSesi[sesiKey]}
                              onChange={e => {
                                const val = e.target.value;
                                if (!val) {
                                  setEditTilawahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], akhirHalaman: '' } }));
                                  return;
                                }
                                const pageNum = Number(val);
                                const details = getQuranDetailsFromPage(pageNum);
                                setEditTilawahSesi(prev => {
                                  const currentItem = prev[sesiKey];
                                  const currentAwalHalaman = currentItem.awalHalaman ? Number(currentItem.awalHalaman) : 0;
                                  const needsUpdateAwal = currentAwalHalaman > pageNum || currentAwalHalaman === 0;
                                  return {
                                    ...prev,
                                    [sesiKey]: {
                                      ...currentItem,
                                      akhirAyat: details.ayat,
                                      akhirHalaman: val,
                                      ...(needsUpdateAwal ? {
                                        juz: details.juz,
                                        surat: details.surah,
                                        awalAyat: details.ayat,
                                        awalHalaman: val
                                      } : {})
                                    }
                                  };
                                });
                              }}
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none disabled:opacity-50"
                            >
                              <option value="">— Halaman —</option>
                              {QURAN_PAGE_OPTIONS.map(p => <option key={p} value={p}>Hal. {p}</option>)}
                            </select>
                          </div>
                        </div>
                        {sesi.awalHalaman && sesi.akhirHalaman && (
                          <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 pl-1">
                            📖 Terhitung: {calculateQuranPages(sesi.juz, sesi.surat, sesi.awalAyat, sesi.akhirAyat, sesi.awalHalaman, sesi.akhirHalaman)} Halaman
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ── MUROJA'AH - 6 SESI TETAP ── */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2 shadow-sm">
              <div className="flex items-center gap-1.5 mb-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-400 flex items-center gap-1.5">
                  <span>🔁</span> Muroja'ah (Mengulang Hafalan)
                </label>
                {murojaahFilledCount > 0 && (
                  <span className="bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300 px-1.5 py-0.5 rounded-full text-[9px] font-black">
                    {murojaahFilledCount} sesi terisi
                  </span>
                )}
              </div>

              {SESI_KEYS.map((sesiKey) => {
                const sesi = editMurojaahSesi[sesiKey];
                const isExpanded = expandedMurojaahSesi[sesiKey];
                const isFilled = !!(sesi.juz || sesi.surat);
                const sesiJuzNum = Number(sesi.juz) || null;
                const sesiSurahs = sesiJuzNum ? getSurahsInJuz(sesiJuzNum) : QURAN_SURAH_LIST;
                const sesiSurahInfo = sesiSurahs.find(s => s.name === sesi.surat);
                const sesiVerseRange = (sesiJuzNum && sesiSurahInfo) ? getVerseRangeInJuz(sesiJuzNum, sesiSurahInfo.number) : null;
                const sesiStart = sesiVerseRange ? sesiVerseRange.startVerse : 1;
                const sesiEnd = sesiVerseRange ? sesiVerseRange.endVerse : (sesiSurahInfo ? (sesiSurahInfo as any).totalVerses || (sesiSurahInfo as any).verses || 286 : 286);
                const sesiAyats = Array.from({ length: sesiEnd - sesiStart + 1 }, (_, i) => sesiStart + i);

                return (
                  <div key={sesiKey} className={`border rounded-xl overflow-hidden transition-all duration-200 ${
                    isFilled
                      ? 'border-violet-300 dark:border-violet-700/50'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}>
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedMurojaahSesi(prev => ({ ...prev, [sesiKey]: !prev[sesiKey] }));
                        setLockedMurojaahSesi(prev => ({ ...prev, [sesiKey]: false }));
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-left transition-colors ${
                        isFilled
                          ? 'bg-violet-50 dark:bg-violet-950/20 hover:bg-violet-100 dark:hover:bg-violet-950/30'
                          : 'bg-slate-50 dark:bg-slate-800/30 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-base">{SESI_ICONS[sesiKey]}</span>
                        <span className={`text-[11px] font-black ${
                          isFilled ? 'text-violet-700 dark:text-violet-400' : 'text-slate-500 dark:text-slate-400'
                        }`}>
                          Sesi {SESI_LABELS[sesiKey]}
                        </span>
                        {isFilled && (
                          <span className="text-[9px] text-violet-600 dark:text-violet-400 font-medium bg-violet-100 dark:bg-violet-900/30 px-1.5 py-0.5 rounded">
                            {sesi.juz ? `Juz ${sesi.juz}` : ''}{sesi.surat ? ` · ${sesi.surat}` : ''}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-2">
                        {isFilled && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setLockedMurojaahSesi(prev => ({ ...prev, [sesiKey]: !prev[sesiKey] }));
                              }}
                              className="text-[9px] font-bold px-1.5 py-0.5 rounded border transition-colors flex items-center gap-0.5 bg-amber-50/50 text-amber-600 border-amber-200 hover:bg-amber-100 hover:text-amber-700 dark:bg-amber-950/20 dark:border-amber-900/30"
                            >
                              {lockedMurojaahSesi[sesiKey] ? "🔒 Ubah" : "🔓 Kunci"}
                            </button>
                            <button
                              type="button"
                              onClick={async (e) => { 
                                e.stopPropagation(); 
                                const confirmed = await confirm({
                                  title: `Hapus data Muroja'ah Sesi ${SESI_LABELS[sesiKey]}?`,
                                  confirmLabel: 'Hapus',
                                  tone: 'danger',
                                });
                                if (confirmed) {
                                  setEditMurojaahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' } })); 
                                  setExpandedMurojaahSesi(prev => ({ ...prev, [sesiKey]: false })); 
                                }
                              }}
                              className="text-[9px] text-red-400 hover:text-red-600 font-bold px-1.5 py-0.5 rounded border border-red-100 hover:border-red-300 transition-colors"
                            >
                              Hapus
                            </button>
                          </>
                        )}
                        <span className={`text-xs transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''} text-slate-400`}>▼</span>
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="px-3 py-3 space-y-2 bg-white dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800">
                        <div className="space-y-1 mb-2">
                          <span className="text-[10px] font-bold text-slate-505 dark:text-slate-400 block">Pilih Waktu Sesi</span>
                          <Select 
                            value={sesi.waktu || SESI_SUB_WAKTU[sesiKey][0]} 
                            disabled={lockedMurojaahSesi[sesiKey]}
                            onValueChange={val => setEditMurojaahSesi(prev => ({ 
                              ...prev, 
                              [sesiKey]: { ...prev[sesiKey], waktu: val } 
                            }))}
                          >
                            <SelectTrigger className="rounded-xl h-8 text-xs border-slate-205 dark:border-slate-700 bg-white dark:bg-slate-900">
                              <SelectValue placeholder="Pilih waktu..." />
                            </SelectTrigger>
                            <SelectContent>
                              {SESI_SUB_WAKTU[sesiKey].map(opt => (
                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={sesi.juz || ''}
                            disabled={lockedMurojaahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              setEditMurojaahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], juz: val, surat: '', awalAyat: '', akhirAyat: '' } }));
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-violet-500 focus:outline-none disabled:opacity-50"
                          >
                            <option value="">— Juz —</option>
                            {Array.from({ length: 30 }, (_, i) => i + 1).map(j => <option key={j} value={j.toString()}>Juz {j}</option>)}
                          </select>
                          <select
                            value={sesi.surat || ''}
                            disabled={lockedMurojaahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              setEditMurojaahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], surat: val, awalAyat: '', akhirAyat: '' } }));
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-violet-500 focus:outline-none disabled:opacity-50"
                          >
                            <option value="">— Surat —</option>
                            {sesiSurahs.map(s => <option key={s.number} value={s.name}>{s.number}. {s.name}</option>)}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={sesi.awalAyat || ''}
                            disabled={lockedMurojaahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              const estPage = estimateQuranPage(sesi.juz, sesi.surat, val);
                              const needsUpdateAkhir = !sesi.akhirAyat || Number(sesi.akhirAyat) < Number(val);
                              setEditMurojaahSesi(prev => {
                                const currentItem = prev[sesiKey];
                                const updatedAkhirAyat = needsUpdateAkhir ? val : currentItem.akhirAyat;
                                const updatedAkhirHalaman = needsUpdateAkhir ? estPage : currentItem.akhirHalaman;
                                return {
                                  ...prev,
                                  [sesiKey]: {
                                    ...currentItem,
                                    awalAyat: val,
                                    awalHalaman: estPage || currentItem.awalHalaman,
                                    akhirAyat: updatedAkhirAyat,
                                    akhirHalaman: updatedAkhirHalaman || currentItem.akhirHalaman
                                  }
                                };
                              });
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-violet-500 focus:outline-none disabled:opacity-50 cursor-pointer"
                          >
                            <option value="">{sesi.surat ? "— Awal Ayat —" : "— Pilih Surat Dulu —"}</option>
                            {sesiAyats.map(v => <option key={v} value={v.toString()}>Ayat {v}</option>)}
                          </select>
                          <select
                            value={sesi.akhirAyat || ''}
                            disabled={lockedMurojaahSesi[sesiKey]}
                            onChange={e => {
                              const val = e.target.value;
                              const estPage = estimateQuranPage(sesi.juz, sesi.surat, val);
                              const needsUpdateAwal = !sesi.awalAyat || Number(sesi.awalAyat) > Number(val);
                              setEditMurojaahSesi(prev => {
                                const currentItem = prev[sesiKey];
                                const updatedAwalAyat = needsUpdateAwal ? val : currentItem.awalAyat;
                                const updatedAwalHalaman = needsUpdateAwal ? estPage : currentItem.awalHalaman;
                                return {
                                  ...prev,
                                  [sesiKey]: {
                                    ...currentItem,
                                    akhirAyat: val,
                                    akhirHalaman: estPage || currentItem.akhirHalaman,
                                    awalAyat: updatedAwalAyat,
                                    awalHalaman: updatedAwalHalaman || currentItem.awalHalaman
                                  }
                                };
                              });
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-violet-500 focus:outline-none disabled:opacity-50 cursor-pointer"
                          >
                            <option value="">{sesi.surat ? "— Akhir Ayat —" : "— Pilih Surat Dulu —"}</option>
                            {sesiAyats.map(v => <option key={v} value={v.toString()}>Ayat {v}</option>)}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <div>
                            <span className="text-[9px] font-bold text-slate-400 block mb-0.5 pl-1">Halaman Awal</span>
                            <select
                              value={sesi.awalHalaman || ''}
                              disabled={lockedMurojaahSesi[sesiKey]}
                              onChange={e => {
                                const val = e.target.value;
                                if (!val) {
                                  setEditMurojaahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], awalHalaman: '' } }));
                                  return;
                                }
                                const pageNum = Number(val);
                                const details = getQuranDetailsFromPage(pageNum);
                                setEditMurojaahSesi(prev => {
                                  const currentItem = prev[sesiKey];
                                  const currentAkhirHalaman = currentItem.akhirHalaman ? Number(currentItem.akhirHalaman) : 0;
                                  const needsUpdateAkhir = currentAkhirHalaman < pageNum;
                                  return {
                                    ...prev,
                                    [sesiKey]: {
                                      ...currentItem,
                                      juz: details.juz,
                                      surat: details.surah,
                                      awalAyat: details.ayat,
                                      awalHalaman: val,
                                      ...(needsUpdateAkhir ? {
                                        akhirHalaman: val,
                                        akhirAyat: details.ayat
                                      } : {})
                                    }
                                  };
                                });
                              }}
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-violet-500 focus:outline-none disabled:opacity-50"
                            >
                              <option value="">— Halaman —</option>
                              {QURAN_PAGE_OPTIONS.map(p => <option key={p} value={p}>Hal. {p}</option>)}
                            </select>
                          </div>
                          <div>
                            <span className="text-[9px] font-bold text-slate-400 block mb-0.5 pl-1">Halaman Akhir</span>
                            <select
                              value={sesi.akhirHalaman || ''}
                              disabled={lockedMurojaahSesi[sesiKey]}
                              onChange={e => {
                                const val = e.target.value;
                                if (!val) {
                                  setEditMurojaahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], akhirHalaman: '' } }));
                                  return;
                                }
                                const pageNum = Number(val);
                                const details = getQuranDetailsFromPage(pageNum);
                                setEditMurojaahSesi(prev => {
                                  const currentItem = prev[sesiKey];
                                  const currentAwalHalaman = currentItem.awalHalaman ? Number(currentItem.awalHalaman) : 0;
                                  const needsUpdateAwal = currentAwalHalaman > pageNum || currentAwalHalaman === 0;
                                  return {
                                    ...prev,
                                    [sesiKey]: {
                                      ...currentItem,
                                      akhirAyat: details.ayat,
                                      akhirHalaman: val,
                                      ...(needsUpdateAwal ? {
                                        juz: details.juz,
                                        surat: details.surah,
                                        awalAyat: details.ayat,
                                        awalHalaman: val
                                      } : {})
                                    }
                                  };
                                });
                              }}
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-8 font-medium focus:ring-1 focus:ring-violet-500 focus:outline-none disabled:opacity-50"
                            >
                              <option value="">— Halaman —</option>
                              {QURAN_PAGE_OPTIONS.map(p => <option key={p} value={p}>Hal. {p}</option>)}
                            </select>
                          </div>
                        </div>
                        {sesi.awalHalaman && sesi.akhirHalaman && (
                          <div className="text-[10px] font-bold text-violet-600 dark:text-violet-400 mt-1 pl-1">
                            📖 Terhitung: {calculateQuranPages(sesi.juz, sesi.surat, sesi.awalAyat, sesi.akhirAyat, sesi.awalHalaman, sesi.akhirHalaman)} Halaman
                          </div>
                        )}
                        <Input
                          placeholder="Keterangan (misal: Lancar, Perlu diulang...)"
                          value={sesi.keterangan || ''}
                          disabled={lockedMurojaahSesi[sesiKey]}
                          onChange={e => setEditMurojaahSesi(prev => ({ ...prev, [sesiKey]: { ...prev[sesiKey], keterangan: e.target.value } }))}
                          className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ── ZIYADAH ── */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <label className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <span>🌱</span> Ziyadah (Tambah Hafalan Baru)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Juz ke-</span>
                  <select
                    value={editZiyadah.juz || ''}
                    onChange={e => handleZiyadahJuzChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-9 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="">— Pilih Juz —</option>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                      <option key={j} value={j.toString()}>Juz {j}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Surat Baru</span>
                  <select
                    value={editZiyadah.surat || ''}
                    onChange={e => handleZiyadahSuratChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-9 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="">— Pilih Surat —</option>
                    {validZiyadahSurahs.map((surah) => (
                      <option key={surah.number} value={surah.name}>
                        {surah.number}. {surah.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Awal Ayat</span>
                  <select
                    value={editZiyadah.awalAyat || ''}
                    onChange={e => {
                      const val = e.target.value;
                      const estPage = estimateQuranPage(editZiyadah.juz, editZiyadah.surat, val);
                      const needsUpdateAkhir = !editZiyadah.akhirAyat || Number(editZiyadah.akhirAyat) < Number(val);
                      setEditZiyadah(prev => {
                        const updatedAkhirAyat = needsUpdateAkhir ? val : prev.akhirAyat;
                        const updatedAkhirHalaman = needsUpdateAkhir ? estPage : prev.akhirHalaman;
                        return {
                          ...prev,
                          awalAyat: val,
                          awalHalaman: estPage || prev.awalHalaman,
                          akhirAyat: updatedAkhirAyat,
                          akhirHalaman: updatedAkhirHalaman || prev.akhirHalaman
                        };
                      });
                    }}
                    disabled={!editZiyadah.surat}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-9 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">{editZiyadah.surat ? "— Pilih Ayat —" : "Pilih Surat Dulu"}</option>
                    {ziyadahVerseOptions.map((v) => (
                      <option key={v} value={v.toString()}>Ayat {v}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Akhir Ayat</span>
                  <select
                    value={editZiyadah.akhirAyat || ''}
                    onChange={e => {
                      const val = e.target.value;
                      const estPage = estimateQuranPage(editZiyadah.juz, editZiyadah.surat, val);
                      const needsUpdateAwal = !editZiyadah.awalAyat || Number(editZiyadah.awalAyat) > Number(val);
                      setEditZiyadah(prev => {
                        const updatedAwalAyat = needsUpdateAwal ? val : prev.awalAyat;
                        const updatedAwalHalaman = needsUpdateAwal ? estPage : prev.awalHalaman;
                        return {
                          ...prev,
                          akhirAyat: val,
                          akhirHalaman: estPage || prev.akhirHalaman,
                          awalAyat: updatedAwalAyat,
                          awalHalaman: updatedAwalHalaman || prev.awalHalaman
                        };
                      });
                    }}
                    disabled={!editZiyadah.surat}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-9 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">{editZiyadah.surat ? "— Pilih Ayat —" : "Pilih Surat Dulu"}</option>
                    {ziyadahVerseOptions.map((v) => (
                      <option key={v} value={v.toString()}>Ayat {v}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-1">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Halaman Awal</span>
                  <select
                    value={editZiyadah.awalHalaman || ''}
                    onChange={e => {
                      const val = e.target.value;
                      if (!val) {
                        setEditZiyadah(prev => ({ ...prev, awalHalaman: '' }));
                        return;
                      }
                      const pageNum = Number(val);
                      const details = getQuranDetailsFromPage(pageNum);
                      setEditZiyadah(prev => {
                        const currentAkhirHalaman = prev.akhirHalaman ? Number(prev.akhirHalaman) : 0;
                        const needsUpdateAkhir = currentAkhirHalaman < pageNum;
                        return {
                          ...prev,
                          juz: details.juz,
                          surat: details.surah,
                          awalAyat: details.ayat,
                          awalHalaman: val,
                          ...(needsUpdateAkhir ? {
                            akhirHalaman: val,
                            akhirAyat: details.ayat
                          } : {})
                        };
                      });
                    }}
                    disabled={!editZiyadah.surat}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-9 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">— Halaman —</option>
                    {QURAN_PAGE_OPTIONS.map(p => <option key={p} value={p}>Hal. {p}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Halaman Akhir</span>
                  <select
                    value={editZiyadah.akhirHalaman || ''}
                    onChange={e => {
                      const val = e.target.value;
                      if (!val) {
                        setEditZiyadah(prev => ({ ...prev, akhirHalaman: '' }));
                        return;
                      }
                      const pageNum = Number(val);
                      const details = getQuranDetailsFromPage(pageNum);
                      setEditZiyadah(prev => {
                        const currentAwalHalaman = prev.awalHalaman ? Number(prev.awalHalaman) : 0;
                        const needsUpdateAwal = currentAwalHalaman > pageNum || currentAwalHalaman === 0;
                        return {
                          ...prev,
                          akhirAyat: details.ayat,
                          akhirHalaman: val,
                          ...(needsUpdateAwal ? {
                            juz: details.juz,
                            surat: details.surah,
                            awalAyat: details.ayat,
                            awalHalaman: val
                          } : {})
                        };
                      });
                    }}
                    disabled={!editZiyadah.surat}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 h-9 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">— Halaman —</option>
                    {QURAN_PAGE_OPTIONS.map(p => <option key={p} value={p}>Hal. {p}</option>)}
                  </select>
                </div>
              </div>
              {editZiyadah.awalHalaman && editZiyadah.akhirHalaman && (
                <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mt-1 pl-1">
                  📖 Terhitung: {calculateQuranPages(editZiyadah.juz, editZiyadah.surat, editZiyadah.awalAyat, editZiyadah.akhirAyat, editZiyadah.awalHalaman, editZiyadah.akhirHalaman)} Halaman
                </div>
              )}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Keterangan</span>
                <Input
                  placeholder="Keterangan tambahan..."
                  value={editZiyadah.keterangan || ''}
                  onChange={(e) => setEditZiyadah(prev => ({ ...prev, keterangan: e.target.value }))}
                  className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
              </div>
            )}

            {/* ── MEMBANTU ORANG TUA ── */}
            <div className="bg-orange-50/70 dark:bg-orange-950/10 border border-orange-100 dark:border-orange-900/20 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-wider text-orange-700 dark:text-orange-400 flex items-center gap-1.5">
                  <span>🤝</span> Membantu Ayah / Bunda (Tugas Harian)
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditMembantOrangTua(true)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      editMembantOrangTua
                        ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    👍 Ya
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMembantOrangTua(false)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      !editMembantOrangTua
                        ? 'bg-slate-500 text-white shadow-sm shadow-slate-500/20'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Tidak
                  </button>
                </div>
              </div>
            </div>

            {/* ── DZIKIR PAGI & SORE ── */}
            <div className="bg-amber-50/70 dark:bg-amber-950/10 border border-amber-100 dark:border-amber-900/20 rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <span>🌅</span> Dzikir Pagi
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditDzikirPagi(true)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      editDzikirPagi
                        ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    👍 Ya
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditDzikirPagi(false)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      !editDzikirPagi
                        ? 'bg-slate-500 text-white shadow-sm shadow-slate-500/20'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Tidak
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-amber-100/50 dark:border-amber-900/20 pt-3">
                <label className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <span>🌇</span> Dzikir Sore
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditDzikirSore(true)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      editDzikirSore
                        ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    👍 Ya
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditDzikirSore(false)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      !editDzikirSore
                        ? 'bg-slate-500 text-white shadow-sm shadow-slate-500/20'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Tidak
                  </button>
                </div>
              </div>
            </div>

            {/* Catatan */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                <span>📝</span> Catatan / Udzhur
              </label>
              <Textarea
                placeholder="Tulis keterangan, alasan berhalangan, atau pesan untuk guru..."
                value={editCatatan}
                onChange={(e) => setEditCatatan(e.target.value)}
                className="rounded-xl min-h-[64px] text-sm border-slate-200 dark:border-slate-700 focus-visible:ring-emerald-500 resize-none"
              />
            </div>

            {/* Verifikasi — role-aware */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                ✅ Status Verifikasi
              </p>

              {role === 'ortu' ? (
                /* ORTU VIEW: Simple confirmation */
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-50 border border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-700">
                    <div className="h-7 w-7 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
                      <Check className="h-4 w-4 text-white stroke-[3]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 leading-tight">🏠 Diverifikasi Ayah / Bunda</p>
                      <p className="text-[9px] text-emerald-600/70 dark:text-emerald-400/70 mt-0.5">Data yang Anda simpan otomatis terverifikasi</p>
                    </div>
                  </div>
                  <div className={`flex items-center gap-2.5 p-3 rounded-2xl border ${
                    editVerifiedByGuru
                      ? 'bg-blue-50 border-blue-300 dark:bg-blue-950/30 dark:border-blue-700'
                      : 'bg-slate-50 border-slate-200 dark:bg-slate-800/30 dark:border-slate-700'
                  }`}>
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                      editVerifiedByGuru ? 'bg-blue-500' : 'bg-slate-200 dark:bg-slate-700'
                    }`}>
                      {editVerifiedByGuru
                        ? <Check className="h-4 w-4 text-white stroke-[3]" />
                        : <span className="text-xs">⏳</span>
                      }
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-bold leading-tight ${
                        editVerifiedByGuru ? 'text-blue-700 dark:text-blue-300' : 'text-slate-400 dark:text-slate-500'
                      }`}>🎓 Guru / Musyrif</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">
                        {editVerifiedByGuru ? 'Sudah diverifikasi guru' : 'Menunggu verifikasi guru'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* GURU / ADMIN VIEW: Interactive checkboxes */
                <div className="grid grid-cols-2 gap-2">
                  <div
                    onClick={() => {
                      if (role === 'admin' || role === 'super_admin') {
                        setEditVerifiedByParent(prev => !prev);
                      }
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all select-none ${
                      role !== 'admin' && role !== 'super_admin'
                        ? 'opacity-60 cursor-default'
                        : 'cursor-pointer'
                    } ${
                      editVerifiedByParent
                        ? 'bg-emerald-50 border-emerald-400 dark:bg-emerald-950/30 dark:border-emerald-700'
                        : 'bg-slate-50 border-slate-200 dark:bg-slate-800/30 dark:border-slate-700'
                    }`}
                  >
                    <Checkbox
                      id="verify-parent"
                      checked={editVerifiedByParent}
                      disabled={role !== 'admin' && role !== 'super_admin'}
                      className="data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600 pointer-events-none flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-tight">🏠 Ayah / Bunda</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">
                        {editVerifiedByParent ? 'Sudah diisi Ayah/Bunda' : 'Belum diisi Ayah/Bunda'}
                      </p>
                    </div>
                  </div>

                  <div
                    onClick={() => {
                      if (role === 'guru' || role === 'guru_tahfidz' || role === 'admin' || role === 'super_admin') {
                        setEditVerifiedByGuru(prev => !prev);
                      }
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all select-none ${
                      role !== 'guru' && role !== 'guru_tahfidz' && role !== 'admin' && role !== 'super_admin'
                        ? 'opacity-60 cursor-default'
                        : 'cursor-pointer'
                    } ${
                      editVerifiedByGuru
                        ? 'bg-blue-50 border-blue-400 dark:bg-blue-950/30 dark:border-blue-700'
                        : 'bg-slate-50 border-slate-200 dark:bg-slate-800/30 dark:border-slate-700 hover:border-blue-300'
                    }`}
                  >
                    <Checkbox
                      id="verify-guru"
                      checked={editVerifiedByGuru}
                      onCheckedChange={(checked) => setEditVerifiedByGuru(!!checked)}
                      disabled={role !== 'guru' && role !== 'guru_tahfidz' && role !== 'admin' && role !== 'super_admin'}
                      className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 pointer-events-none flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-tight">🎓 Guru / Musyrif</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">Verifikasi pengajar</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── FOOTER BUTTONS ── */}
          <div className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex-shrink-0">
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setIsEditDialogOpen(false)}
                className="flex-1 rounded-xl border-slate-200 dark:border-slate-700 text-sm"
              >
                Batal
              </Button>
              <Button
                onClick={handleSaveDay}
                className="flex-[2] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 transition-all active:scale-[0.98]"
              >
                💾 Simpan Kegiatan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── SETTINGS DIALOG (Only for admin / super_admin) ─── */}
      <Dialog open={isSettingsDialogOpen} onOpenChange={setIsSettingsDialogOpen}>
        <DialogContent className="max-w-[420px] max-h-[85vh] flex flex-col rounded-3xl p-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-3 bg-gradient-to-br from-emerald-50 to-teal-50/30 dark:from-slate-900/50 dark:to-slate-900/10 border-b border-slate-100 dark:border-slate-800 flex-shrink-0">
            <DialogTitle className="text-base font-black text-emerald-800 dark:text-emerald-400 flex items-center gap-2">
              <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Pengaturan Giat Santri
            </DialogTitle>
            <DialogDescription className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Atur batasan rentang tanggal pengisian tugas liburan untuk Wali Santri.
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 space-y-4 overflow-y-auto flex-1">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Tanggal Mulai (Start Date)
              </label>
              <Input
                type="date"
                value={editStartDate}
                onChange={(e) => setEditStartDate(e.target.value)}
                className="rounded-xl border-slate-200 dark:border-slate-800 text-xs focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Tanggal Selesai (End Date)
              </label>
              <Input
                type="date"
                value={editEndDate}
                onChange={(e) => setEditEndDate(e.target.value)}
                className="rounded-xl border-slate-200 dark:border-slate-800 text-xs focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 cursor-pointer select-none">
              <Checkbox
                checked={editAllowOutsideRange}
                onCheckedChange={(checked) => setEditAllowOutsideRange(!!checked)}
                className="mt-0.5 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600 flex-shrink-0"
              />
              <span className="min-w-0">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 leading-snug">
                  Buka pengisian kapan saja (di luar rentang liburan)
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Wali santri dapat mengisi atau mengedit kegiatan pada tanggal mana pun. Rentang tanggal di atas tetap tersimpan.
                </span>
              </span>
            </label>

            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 p-2.5 rounded-xl flex items-start gap-1.5 leading-normal">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>
                {editAllowOutsideRange
                  ? 'Saat ini Wali Santri bebas mengisi semua tanggal. Guru dan Admin juga bebas dari batasan.'
                  : 'Wali santri hanya dapat mengisi atau mengedit kegiatan harian pada tanggal di dalam rentang ini. Guru dan Admin dibebaskan dari batasan ini.'}
              </span>
            </div>

            {/* DANGER ZONE: Batch delete data outside the range */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label className="text-[10px] font-black uppercase tracking-wider text-red-500 dark:text-red-450 flex items-center gap-1">
                ⚠️ Zona Bahaya (Danger Zone)
              </label>
              <div className="flex flex-col gap-1.5">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleDeleteOutsideRange}
                  disabled={isDeletingOutsideRange || !editStartDate || !editEndDate}
                  className="w-full rounded-xl text-xs font-bold bg-red-50 text-red-650 hover:bg-red-100 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900/30 py-2 h-auto"
                >
                  {isDeletingOutsideRange ? '⏳ Sedang Menghapus...' : '🧹 Hapus Data di Luar Rentang'}
                </Button>
                <p className="text-[9px] text-slate-450 dark:text-slate-500 leading-normal">
                  Menghapus permanen seluruh data tugas harian santri yang berada di luar rentang tanggal {editStartDate || '...'} s/d {editEndDate || '...'}.
                </p>
              </div>
            </div>
          </div>

          <div className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex-shrink-0">
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setIsSettingsDialogOpen(false)}
                className="flex-1 rounded-xl border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </Button>
              <Button
                onClick={handleSaveSettings}
                disabled={isSavingSettings}
                className="flex-[2] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-xs shadow-lg shadow-emerald-500/25 transition-all active:scale-[0.98]"
              >
                {isSavingSettings ? 'Menyimpan...' : '💾 Simpan Pengaturan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TugasLiburanPage;
