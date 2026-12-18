import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData, isSameTeacher } from '@/hooks/useStudentData';
import { resolveAutoSelectedTeacher } from '@/utils/halaqahTeacherSelection';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { mootabaahService } from '@/services/mootabaahService';
import type { HalaqahPresensiMurid } from '@/lib/halaqahPresensi';
import { mootabaahSsoService, MOOTABAAH_WEB_URL } from '@/services/mootabaahSsoService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  BookOpen, 
  Users, 
  ExternalLink, 
  Search, 
  Award, 
  Smartphone, 
  UserCheck, 
  Sun, 
  Moon,
  Sparkles,
  Info,
  CheckCircle2,
  XCircle,
  Clock,
  Share2,
  Calendar,
  RefreshCw,
  BarChart3,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  LayoutList,
  UserCheck2,
  Zap
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { BulkAutoAbsenModal } from '@/components/tahfizh/BulkAutoAbsenModal';
// Presensi halaqah (absenHalaqah/{tanggal}/{sesi}/{guru}) kini disimpan di Cloudflare D1.
import { ref, get, set, update } from '@/services/d1/rtdbShim';
import { mirrorHalaqahPresensi } from '@/lib/halaqahPresensi';
import { useNavigate } from 'react-router-dom';
import { useMenuPermissions } from '@/hooks/useMenuPermissions';
import { profileHasStaffEvidence } from '@/lib/authRole';

/** Kunci baris presensi HARUS tanggal hari itu menurut jam setempat.
 *  `toISOString()` memakai UTC, jadi absen pukul 00:00–06:59 WIB terkunci
 *  satu hari lebih awal dan hilang dari daftar "hari ini". */
const tanggalLokal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

type StatusSesi = 'menyiapkan' | 'tersambung' | 'manual';

interface SetoranRecord {
  level?: string;
  teacher?: string;
  studentKey?: string;
  studentName?: string;
  kelas?: string;
  nik?: string;
  nisn?: string;
  tanggal?: string;
  jamSetoran?: string;
  namaSurat1?: string;
  surat1Dari?: string | number;
  surat1Ke?: string | number;
  totalSetoran?: number;
  kelancaran?: string;
  kesalahan?: number | null;
  kehadiran?: string;
  keterangan?: string;
}

function HalaqahSayaContent() {
  const { toast } = useToast();
  const { displayName, role, roles = [], currentUser, loading: authLoading } = useAuth();
  const { students = [], loading: loadingStudents } = useStudentData();

  // Role check: isAdmin can switch teacher view
  const isAdmin = role === 'admin' || role === 'super_admin' || roles.includes('admin') || roles.includes('super_admin');

  // Main Tab  // Primary view tabs: 'anggota' | 'monitoring' | 'mootabaah'
  const [activeMainTab, setActiveMainTab] = useState<'anggota' | 'monitoring' | 'mootabaah'>('anggota');

  // Sesi Halaqah: 'pagi' | 'sore'
  const [sesiHalaqah, setSesiHalaqah] = useState<'pagi' | 'sore'>('pagi');

  // Selected teacher name (defaults to logged-in user's display name)
  const [selectedTeacherName, setSelectedTeacherName] = useState<string>('');


  // Search query
  const [searchQuery, setSearchQuery] = useState('');

  // Date for Monitoring Setoran
  const [selectedDate, setSelectedDate] = useState<string>(() => tanggalLokal(new Date()));
  const [setoranList, setSetoranList] = useState<SetoranRecord[]>([]);
  const [loadingSetoran, setLoadingSetoran] = useState<boolean>(false);
  const [filterSetoranStatus, setFilterSetoranStatus] = useState<'all' | 'sudah' | 'belum'>('all');

  // Attendance state for today: Record<studentId, 'H' | 'S' | 'I' | 'A'>
  const todayStr = useMemo(() => tanggalLokal(new Date()), []);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [attendanceLoaded, setAttendanceLoaded] = useState(false);
  const [setoranLoaded, setSetoranLoaded] = useState(false);

  // Mootabaah SSO Embed state
  const [mootabaahEmbedUrl, setMootabaahEmbedUrl] = useState<string>(MOOTABAAH_WEB_URL);
  const [statusSesi, setStatusSesi] = useState<StatusSesi>('menyiapkan');
  const [alasanSesi, setAlasanSesi] = useState('');
  const [panelMuat, setPanelMuat] = useState(true);
  const [panelKey, setPanelKey] = useState(0);
  const tersambungRef = useRef(false);

  const ambilSesi = useCallback(async () => {
    setStatusSesi('menyiapkan');
    const { url, alasan } = await mootabaahSsoService.generateSsoUrl();
    const tersambung = url.includes('sso_token=');
    tersambungRef.current = tersambung;
    setStatusSesi(tersambung ? 'tersambung' : 'manual');
    setAlasanSesi(alasan);
    setPanelMuat(true);
    setPanelKey(k => k + 1);
    setMootabaahEmbedUrl(url);
    return tersambung;
  }, []);

  useEffect(() => {
    const cleanup = mootabaahSsoService.initPostMessageBridge();
    return cleanup;
  }, []);

  useEffect(() => {
    // Jangan minta tiket sebelum Firebase selesai memulihkan sesi. Kalau tidak,
    // iframe sempat membuka Mootabaah tanpa kredensial dan guru disuruh login
    // padahal sesinya sebenarnya tersedia.
    if (authLoading) return;
    void ambilSesi();
  }, [ambilSesi, authLoading, currentUser?.uid]);

  useEffect(() => {
    // Tab yang dibiarkan terbuka lama: saat kembali, coba lagi selama sesi
    // belum didapat. Bila sudah tersambung, iframe tidak dimuat ulang sia-sia.
    const handleVisible = () => {
      if (!tersambungRef.current && document.visibilityState === 'visible') void ambilSesi();
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, [ambilSesi]);

  /** Satu-satunya aksi "buka di tab lain". Alasan login manual disampaikan lewat
   *  toast, bukan spanduk tambahan di halaman. */
  const bukaTabMootabaah = () => {
    if (statusSesi === 'manual') {
      toast({
        title: 'Login sekali di Mootaba\u2019ah',
        description: 'Sesi otomatis dari server sedang tidak tersedia. Setoran yang dicatat tetap terekap di halaman ini.',
      });
    }
    void mootabaahSsoService.openMootabaahSso();
  };

  // List of all halaqah teachers for admin switcher
  const teacherList = useMemo(() => {
    const setTeachers = new Set<string>();
    (students || []).forEach(s => {
      const gPagi = (s.guruHalaqah || '').trim();
      const gSore = (s.guruHalaqahSore || '').trim();
      if (gPagi && !gPagi.toLowerCase().includes('tes')) setTeachers.add(gPagi);
      if (gSore && !gSore.toLowerCase().includes('tes')) setTeachers.add(gSore);
    });
    return Array.from(setTeachers).sort((a, b) => a.localeCompare(b));
  }, [students]);

  // Guru hasil pilihan otomatis terakhir; dipakai agar pilihan manual Admin
  // tidak ditimpa ketika daftar santri/guru di-refresh.
  const autoSelectedTeacherRef = useRef<string>('');

  // Set initial selected teacher
  useEffect(() => {
    const next = resolveAutoSelectedTeacher({
      selectedTeacherName,
      lastAutoSelectedTeacher: autoSelectedTeacherRef.current,
      displayName,
      teacherList,
      isSameTeacher,
    });
    if (next === null) return;
    autoSelectedTeacherRef.current = next;
    if (next !== selectedTeacherName) {
      setSelectedTeacherName(next);
    }
  }, [displayName, teacherList, selectedTeacherName]);

  // Filter status & view mode for Tab 1 (Anggota & Presensi)
  const [filterAttendanceStatus, setFilterAttendanceStatus] = useState<'all' | 'belum' | 'H' | 'S' | 'I' | 'A' | 'setor'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [bulkModalOpen, setBulkModalOpen] = useState<boolean>(false);

  const handlePrevDate = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(tanggalLokal(d));
  };

  const handleNextDate = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(tanggalLokal(d));
  };

  const formattedSelectedDate = useMemo(() => {
    const d = new Date(selectedDate);
    return d.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }, [selectedDate]);

  // Fetch attendance for this halaqah on selectedDate
  useEffect(() => {
    if (!selectedTeacherName) return;
    setAttendanceLoaded(false);
    const fetchAttendance = async () => {
      try {
        const cleanName = selectedTeacherName.replace(/[.#$/[\]]/g, '_');
        const snap = await get(ref(null, `absenHalaqah/${selectedDate}/${sesiHalaqah}/${cleanName}`));
        if (snap.exists()) {
          setAttendance(snap.val() || {});
        } else {
          setAttendance({});
        }
      } catch (err) {
        console.warn('Gagal memuat presensi halaqah:', err);
      } finally {
        setAttendanceLoaded(true);
      }
    };
    fetchAttendance();
  }, [selectedDate, sesiHalaqah, selectedTeacherName]);

  // Helper matching student against setoran list
  const isStudentSetor = useCallback((student: HalaqahPresensiMurid & Record<string, any>, setoranItems: SetoranRecord[]) => {
    const sNameNorm = (student.nama || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const sNik = student.nik ? String(student.nik).trim() : '';
    const sNisn = student.nisn ? String(student.nisn).trim() : '';

    return setoranItems.find(st => {
      const stNameNorm = (st.studentName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const stKeyNorm = (st.studentKey || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const stNik = st.nik ? String(st.nik).trim() : '';
      const stNisn = st.nisn ? String(st.nisn).trim() : '';

      if (sNameNorm && (sNameNorm === stNameNorm || sNameNorm === stKeyNorm)) return true;
      if (sNik && stNik && sNik === stNik) return true;
      if (sNisn && stNisn && sNisn === stNisn) return true;
      if (sNameNorm.length >= 5 && stNameNorm.length >= 5) {
        if (sNameNorm.includes(stNameNorm) || stNameNorm.includes(sNameNorm)) return true;
      }
      return false;
    });
  }, []);

  // Filter students in current teacher's halaqah
  const myStudents = useMemo(() => {
    if (!selectedTeacherName) return [];
    return (students || []).filter(s => {
      const assignedTeacher = sesiHalaqah === 'pagi' ? s.guruHalaqah : s.guruHalaqahSore;
      if (!assignedTeacher) return false;
      return isSameTeacher(assignedTeacher, selectedTeacherName);
    });
  }, [students, selectedTeacherName, sesiHalaqah]);

  // Filtered by search & attendance status
  const filteredStudents = useMemo(() => {
    let list = myStudents;
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(s => 
        (s.nama || '').toLowerCase().includes(q) ||
        (s.kelas || '').toLowerCase().includes(q) ||
        (s.nis && String(s.nis).toLowerCase().includes(q))
      );
    }
    if (filterAttendanceStatus === 'belum') {
      list = list.filter(s => !attendance[s.id]);
    } else if (filterAttendanceStatus === 'H' || filterAttendanceStatus === 'S' || filterAttendanceStatus === 'I' || filterAttendanceStatus === 'A') {
      list = list.filter(s => attendance[s.id] === filterAttendanceStatus);
    } else if (filterAttendanceStatus === 'setor') {
      list = list.filter(s => Boolean(isStudentSetor(s, setoranList)));
    }
    return list;
  }, [myStudents, searchQuery, filterAttendanceStatus, attendance, isStudentSetor, setoranList]);

  // Calculate stats
  const stats = useMemo(() => {
    const total = myStudents.length;
    let totalJuzSum = 0;
    let studentsWithJuz = 0;

    myStudents.forEach(s => {
      const rawHafalan = s.totalHafalan;
      if (typeof rawHafalan === 'number' && !isNaN(rawHafalan)) {
        totalJuzSum += rawHafalan;
        studentsWithJuz++;
      } else if (rawHafalan) {
        const str = String(rawHafalan).trim();
        const match = str.match(/([\d.,]+)\s*juz/i) || str.match(/^([\d.,]+)$/);
        if (match) {
          const val = parseFloat(match[1].replace(',', '.'));
          if (!isNaN(val)) {
            totalJuzSum += val;
            studentsWithJuz++;
          }
        }
      }
    });

    const avgJuz = studentsWithJuz > 0 ? (totalJuzSum / studentsWithJuz).toFixed(1) : '0';
    const hadirCount = myStudents.filter(s => attendance[s.id] === 'H').length;
    const sakitCount = myStudents.filter(s => attendance[s.id] === 'S').length;
    const izinCount = myStudents.filter(s => attendance[s.id] === 'I').length;
    const alfaCount = myStudents.filter(s => attendance[s.id] === 'A').length;
    const belumCount = myStudents.filter(s => !attendance[s.id]).length;
    const setorCount = myStudents.filter(s => Boolean(isStudentSetor(s, setoranList))).length;

    return { 
      total, 
      avgJuz, 
      presentCount: hadirCount,
      hadirCount,
      sakitCount,
      izinCount,
      alfaCount,
      belumCount,
      setorCount
    };
  }, [myStudents, attendance, isStudentSetor, setoranList]);

  // Fetch setoran from Mootabaah for selected date
  const loadSetoranData = async () => {
    setLoadingSetoran(true);
    setSetoranLoaded(false);
    try {
      const data = await mootabaahService.fetchDailySetoranByDate(selectedDate);
      setSetoranList(data || []);
    } catch (err) {
      console.error('Gagal mengambil data setoran Mootabaah:', err);
    } finally {
      setLoadingSetoran(false);
      setSetoranLoaded(true);
    }
  };

  useEffect(() => {
    loadSetoranData();
  }, [selectedDate]);

  // Grouped monitoring for current halaqah
  const monitoringData = useMemo(() => {
    const sudah: { student: any; setoranInfo: SetoranRecord }[] = [];
    const belum: any[] = [];

    myStudents.forEach(st => {
      const match = isStudentSetor(st, setoranList);
      if (match) {
        sudah.push({ student: st, setoranInfo: match });
      } else {
        belum.push(st);
      }
    });

    const percent = myStudents.length > 0 ? Math.round((sudah.length / myStudents.length) * 100) : 0;
    return { sudah, belum, percent };
  }, [myStudents, setoranList, isStudentSetor]);

  // Handle WhatsApp Recap Copy
  const handleShareWhatsApp = () => {
    const d = new Date(selectedDate);
    const dateFormatted = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    let msg = `*LAPORAN SETORAN TAHFIZH - HALAQAH ${selectedTeacherName.toUpperCase()}*\n`;
    msg += `📅 *Tanggal:* ${dateFormatted}\n`;
    msg += `☀️ *Sesi:* Halaqah ${sesiHalaqah === 'pagi' ? 'Pagi' : 'Sore'}\n`;
    msg += `👥 *Total Santri:* ${myStudents.length} Santri\n`;
    msg += `📈 *Progres Setoran:* ${monitoringData.sudah.length}/${myStudents.length} Santri (${monitoringData.percent}%)\n`;
    msg += `─────────────────────────\n\n`;

    if (monitoringData.sudah.length > 0) {
      msg += `*✅ SUDAH SETOR (${monitoringData.sudah.length}):*\n`;
      monitoringData.sudah.forEach((item, idx) => {
        const info = item.setoranInfo;
        const suratText = info?.namaSurat1 ? `${info.namaSurat1}${info.surat1Dari ? ` (Ayat ${info.surat1Dari}–${info.surat1Ke})` : ''}` : 'Setor Hafalan';
        const jam = info?.jamSetoran ? ` [${info.jamSetoran}]` : '';
        const kelancaran = info?.kelancaran ? ` • ${info.kelancaran}` : '';
        msg += `${idx + 1}. *${item.student.nama}* (${item.student.kelas || '-'})${jam}\n   ↳ ${suratText}${kelancaran}\n`;
      });
      msg += `\n`;
    }

    if (monitoringData.belum.length > 0) {
      msg += `*⏳ BELUM SETOR (${monitoringData.belum.length}):*\n`;
      monitoringData.belum.forEach((st, idx) => {
        msg += `${idx + 1}. ${st.nama} (${st.kelas || '-'})\n`;
      });
      msg += `\n`;
    }

    msg += `_Laporan otomatis iCentre At-Tauhid & Mootabaah_\n`;

    navigator.clipboard.writeText(msg);
    toast({
      title: '✅ Rekap Disalin ke WhatsApp',
      description: `Laporan setoran untuk ${myStudents.length} santri berhasil disalin ke clipboard.`,
    });
  };

  // Full Refresh Handler (User Friendly)
  const [isRefreshing, setIsRefreshing] = useState(false);
  const handleFullRefresh = async () => {
    setIsRefreshing(true);
    toast({
      title: '🔄 Memperbarui Data...',
      description: 'Menyinkronkan daftar santri dan setoran hafalan terbaru dari database.',
    });
    try {
      lastSyncedKeyRef.current = '';
      await loadSetoranData();
      if (selectedTeacherName) {
        const cleanName = selectedTeacherName.replace(/[.#$/[\]]/g, '_');
        const snap = await get(ref(null, `absenHalaqah/${selectedDate}/${sesiHalaqah}/${cleanName}`));
        if (snap.exists()) {
          setAttendance(snap.val() || {});
        }
      }
      toast({
        title: '✅ Data Berhasil Diperbarui',
        description: 'Daftar santri, capaian juz, dan setoran Mootabaah telah segar.',
      });
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Handler: Update Attendance
  const handleMarkAttendance = async (studentId: string, status: string) => {
    const updated = { ...attendance, [studentId]: status };
    setAttendance(updated);

    try {
      const cleanName = selectedTeacherName.replace(/[.#$/[\]]/g, '_');
      // Satu dokumen D1 per (tanggal/sesi/guru): perubahan tiap santri digabung lewat
      // PATCH agar tetap sepadan dengan penulisan node utuh di "tandai semua hadir".
      await update(ref(null, `absenHalaqah/${selectedDate}/${sesiHalaqah}/${cleanName}`), { [studentId]: status });
    } catch (err) {
      console.error('Gagal menyimpan presensi santri:', err);
    }

    const st = myStudents.find(s => s.id === studentId);
    if (st) {
      const gagal = await mirrorHalaqahPresensi([{ student: st, code: status }], {
        tanggal: selectedDate,
        sesi: sesiHalaqah,
        guru: selectedTeacherName,
        jam: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      });
      if (gagal > 0) {
        toast({
          title: 'Belum terkirim ke Laporan Absensi',
          description: 'Presensi tersimpan di Halaqah Saya, tapi gagal masuk rekap. Tekan Refresh lalu tandai ulang statusnya.',
          variant: 'warning',
        });
      }
    }
  };

  // Handler: Mark All Present
  const handleMarkAllPresent = async () => {
    setSavingAttendance(true);
    try {
      const newAttendance: Record<string, string> = {};
      myStudents.forEach(s => {
        newAttendance[s.id] = 'H';
      });
      setAttendance(newAttendance);

      const cleanName = selectedTeacherName.replace(/[.#$/[\]]/g, '_');
      await set(ref(null, `absenHalaqah/${selectedDate}/${sesiHalaqah}/${cleanName}`), newAttendance);

      const gagal = await mirrorHalaqahPresensi(
        myStudents.map(s => ({ student: s, code: 'H' })),
        {
          tanggal: selectedDate,
          sesi: sesiHalaqah,
          guru: selectedTeacherName,
          jam: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      );

      toast({
        title: '✅ Presensi Disimpan',
        description: gagal > 0
          ? `Semua (${myStudents.length}) santri ditandai Hadir, tapi ${gagal} baris gagal masuk rekap Laporan Absensi. Tekan Refresh lalu ulangi.`
          : `Semua (${myStudents.length}) santri ditandai Hadir (${formattedSelectedDate}).`,
        variant: gagal > 0 ? 'warning' : 'success',
      });
    } catch (err: any) {
      toast({
        title: 'Gagal menyimpan presensi',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setSavingAttendance(false);
    }
  };

  // Handler: Mark Remaining Unmarked Students Present
  const handleMarkRemainingPresent = async () => {
    setSavingAttendance(true);
    try {
      const newAttendance: Record<string, string> = { ...attendance };
      let markedCount = 0;
      myStudents.forEach(s => {
        if (!newAttendance[s.id]) {
          newAttendance[s.id] = 'H';
          markedCount++;
        }
      });
      if (markedCount === 0) {
        toast({ title: 'Semua Sudah Diabsen', description: 'Tidak ada santri yang belum diabsen.' });
        setSavingAttendance(false);
        return;
      }
      setAttendance(newAttendance);

      const cleanName = selectedTeacherName.replace(/[.#$/[\]]/g, '_');
      await set(ref(null, `absenHalaqah/${selectedDate}/${sesiHalaqah}/${cleanName}`), newAttendance);

      const gagal = await mirrorHalaqahPresensi(
        myStudents.map(s => ({ student: s, code: newAttendance[s.id] || 'H' })),
        {
          tanggal: selectedDate,
          sesi: sesiHalaqah,
          guru: selectedTeacherName,
          jam: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      );

      toast({
        title: '✅ Presensi Disimpan',
        description: `${markedCount} santri yang belum diabsen berhasil ditandai Hadir.`,
        variant: gagal > 0 ? 'warning' : 'success',
      });
    } catch (err: any) {
      toast({
        title: 'Gagal menyimpan presensi',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setSavingAttendance(false);
    }
  };

  // Handler: Copy Rekap WA
  const handleCopyRekapWa = () => {
    const hadir = myStudents.filter(s => attendance[s.id] === 'H');
    const sakit = myStudents.filter(s => attendance[s.id] === 'S');
    const izin = myStudents.filter(s => attendance[s.id] === 'I');
    const alfa = myStudents.filter(s => attendance[s.id] === 'A');
    const belum = myStudents.filter(s => !attendance[s.id]);

    let text = `*LAPORAN PRESENSI & SETORAN HALAQAH*\n`;
    text += `🗓️ Hari/Tanggal: ${formattedSelectedDate} (${sesiHalaqah === 'pagi' ? 'Sesi Pagi' : 'Sesi Sore'})\n`;
    text += `👳‍♂️ Pembina: ${selectedTeacherName || displayName || 'Ustadz Pembina'}\n`;
    text += `👥 Total Santri: ${myStudents.length}\n`;
    text += `📊 Ringkasan: Hadir (${hadir.length}), Sakit (${sakit.length}), Izin (${izin.length}), Alfa (${alfa.length})${belum.length > 0 ? `, Belum (${belum.length})` : ''}\n\n`;

    text += `*Detail Kehadiran & Setoran:*\n`;
    myStudents.forEach((s, idx) => {
      const code = attendance[s.id];
      const statusLabel = code === 'H' ? 'Hadir' : code === 'S' ? 'Sakit' : code === 'I' ? 'Izin' : code === 'A' ? 'Alfa' : 'Belum Diabsen';
      const setoran = isStudentSetor(s, setoranList);
      const setoranText = setoran ? ` - Setor ${setoran.namaSurat1 || 'Hafalan'}${setoran.surat1Dari ? ` (${setoran.surat1Dari}-${setoran.surat1Ke})` : ''}` : '';
      text += `${idx + 1}. ${s.nama} (${s.kelas || '-'}) [${statusLabel}${setoranText}]\n`;
    });

    navigator.clipboard.writeText(text);
    toast({
      title: '📋 Rekap Presensi Disalin',
      description: 'Format laporan WhatsApp telah disalin ke clipboard.',
      variant: 'default',
    });
  };

  const lastSyncedKeyRef = useRef<string>('');

  // Auto-Presensi: Sinkronkan presensi berdasarkan data setoran Mootabaah
  // Ada setoran -> Hadir (H)
  // Tidak setor -> Alfa (A) (kecuali jika sudah Sakit (S) atau Izin (I))
  const syncAttendanceFromMootabaah = useCallback(async (isManual: boolean = false) => {
    if (!selectedTeacherName || myStudents.length === 0) return;
    if (selectedDate !== todayStr && !isManual) return;

    // Cari santri yang memiliki setoran hari ini
    const studentsWithSetoran = myStudents
      .map(st => ({ student: st, match: isStudentSetor(st, setoranList) }))
      .filter(item => Boolean(item.match));

    // Jika berjalan otomatis (bukan klik tombol), hanya jalankan jika sudah ada data setoran yang masuk
    if (!isManual && studentsWithSetoran.length === 0) {
      return;
    }

    // Buat tanda pengenal unik untuk mencegah pemanggilan berulang tanpa perubahan
    const setoranIds = studentsWithSetoran.map(item => item.student.id).sort().join(',');
    const currentSignature = `${selectedDate}_${sesiHalaqah}_${selectedTeacherName}_${setoranList.length}_${setoranIds}`;
    if (!isManual && lastSyncedKeyRef.current === currentSignature) {
      return;
    }

    setSavingAttendance(true);
    try {
      const newAttendance: Record<string, string> = { ...attendance };
      let changedCount = 0;
      let hadirCount = 0;
      let alfaCount = 0;

      const entriesToMirror: { student: HalaqahPresensiMurid; code: string; jam?: string }[] = [];

      myStudents.forEach(st => {
        const match = isStudentSetor(st, setoranList);
        const prevStatus = attendance[st.id];

        let targetCode = 'A';
        if (match) {
          targetCode = 'H';
          hadirCount++;
        } else if (prevStatus === 'S' || prevStatus === 'I') {
          // Tetap pertahankan status Sakit (S) atau Izin (I) jika sudah dicatat
          targetCode = prevStatus;
        } else {
          targetCode = 'A';
          alfaCount++;
        }

        if (prevStatus !== targetCode) {
          changedCount++;
        }

        newAttendance[st.id] = targetCode;
        entriesToMirror.push({
          student: st,
          code: targetCode,
          jam: match?.jamSetoran || (targetCode === 'H' ? new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : undefined),
        });
      });

      lastSyncedKeyRef.current = currentSignature;

      if (changedCount > 0 || isManual) {
        setAttendance(newAttendance);

        const cleanName = selectedTeacherName.replace(/[.#$/[\]]/g, '_');
        await set(ref(null, `absenHalaqah/${selectedDate}/${sesiHalaqah}/${cleanName}`), newAttendance);

        const gagal = await mirrorHalaqahPresensi(
          entriesToMirror,
          {
            tanggal: selectedDate,
            sesi: sesiHalaqah,
            guru: selectedTeacherName,
            jam: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          },
        );

        toast({
          title: '⚡ Auto-Presensi Mootabaah Selesai',
          description: `${hadirCount} santri Hadir (ada setoran), ${alfaCount} santri Alfa (belum setor).` +
            (gagal > 0 ? ` (${gagal} baris rekap laporan tertunda).` : ''),
          variant: gagal > 0 ? 'warning' : 'success',
        });
      }
    } catch (err: unknown) {
      console.error('Gagal sinkronisasi presensi otomatis dari Mootabaah:', err);
      if (isManual) {
        toast({
          title: 'Gagal auto-presensi',
          description: err instanceof Error ? err.message : 'Terjadi kesalahan sistem.',
          variant: 'destructive',
        });
      }
    } finally {
      setSavingAttendance(false);
    }
  }, [selectedTeacherName, myStudents, selectedDate, todayStr, sesiHalaqah, setoranList, attendance, isStudentSetor, toast]);

  // Efek auto-sync ketika data setoran dan presensi sudah dimuat
  useEffect(() => {
    if (attendanceLoaded && setoranLoaded && selectedDate === todayStr && myStudents.length > 0) {
      void syncAttendanceFromMootabaah(false);
    }
  }, [attendanceLoaded, setoranLoaded, selectedDate, todayStr, myStudents.length, setoranList, syncAttendanceFromMootabaah]);

  // `tersambung` hanya membuktikan tiket SSO berhasil dicetak server. Halaman
  // Mootaba'ah-lah yang memutuskan tiket itu dipakai login, dan itu belum terjadi
  // di semua kondisi. Label "Terhubung Otomatis" dulu menjanjikan login yang
  // belum tentu ada, jadi kata yang dipakai sekarang hanya "Tiket Siap".
  const labelSesi =
    statusSesi === 'tersambung' ? 'Tiket Siap'
      : statusSesi === 'menyiapkan' ? 'Menyiapkan Sesi…'
        : 'Belum Terhubung';

  // Penyebab teknis disembunyikan dari teks layar (terlalu teknis untuk guru)
  // dan disediakan lewat tooltip.
  const judulTooltip = statusSesi === 'manual' ? alasanSesi : undefined;

  const kelasLabelSesi = cn(
    'text-[10px] font-bold h-5',
    statusSesi === 'tersambung'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
      : statusSesi === 'menyiapkan'
        ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
  );

  const judulSesi =
    statusSesi === 'tersambung' ? 'Tiket Sesi Mootaba\u2019ah Siap'
      : statusSesi === 'menyiapkan' ? 'Menyiapkan Sesi Mootaba\u2019ah'
        : 'Sesi Mootaba\u2019ah Belum Terhubung';

  const isiSesi =
    statusSesi === 'tersambung'
      ? 'Tiket sesi akun Anda sudah disiapkan server dan ikut dikirim saat Mootaba\u2019ah dibuka. Bila halaman itu masih meminta login, masukkan akun Google Anda seperti biasa; setoran tetap tersimpan dan terekap di halaman ini.'
      : statusSesi === 'menyiapkan'
        ? 'Meminta sesi Mootaba\u2019ah ke server. Tunggu sebentar.'
        : 'Sesi otomatis dari server sedang ditolak. Login dengan akun Google Anda di Mootaba\u2019ah; setoran tetap tersimpan dan terekap di halaman ini.';

  return (
    <div className="pb-24">
      {/* Top Banner Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl border border-emerald-500/20">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  Halaqah Saya
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 text-xs">
                    Tahfizh Quran
                  </Badge>
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Daftar santri bimbingan, capaian hafalan real-time, dan setoran Mootaba'ah.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
            {/* Top Control: Greeting Asatidzah, Refresh Button, & Sesi Pagi/Sore Toggle */}
            <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
              {/* Teacher Display / Selector */}
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-3xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white flex items-center justify-center font-black text-2xl shadow-lg shadow-emerald-500/25 shrink-0 ring-4 ring-emerald-500/10">
                  {selectedTeacherName ? selectedTeacherName.charAt(0).toUpperCase() : 'G'}
                </div>
                <div>
                  <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mb-0.5">
                    Assalamualaikum,
                  </div>
                  {isAdmin ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <Select value={selectedTeacherName} onValueChange={(value) => { autoSelectedTeacherRef.current = ''; setSelectedTeacherName(value); }}>
                        <SelectTrigger className="h-9 text-xs font-bold w-52 rounded-xl border-slate-200">
                          <SelectValue placeholder="Pilih Guru Halaqah" />
                        </SelectTrigger>
                        <SelectContent>
                          {teacherList.map(t => (
                            <SelectItem key={t} value={t} className="text-xs">
                              {t}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Badge variant="secondary" className="text-[10px] px-2 h-5 rounded-lg">
                        Admin
                      </Badge>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setBulkModalOpen(true)}
                        className="h-9 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all hover:scale-[1.02]"
                        title="Auto-absen seluruh guru halaqah sekaligus tanpa perlu ganti satu per satu"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                        <span className="hidden sm:inline">Auto-Absen Semua Halaqah ⚡</span>
                        <span className="sm:hidden">Semua Guru ⚡</span>
                      </Button>
                    </div>
                  ) : (
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">
                      {selectedTeacherName || displayName || 'Ustadz Pembina'}
                    </h2>
                  )}
                  <div className="flex items-center gap-2 mt-1.5">
                    <Badge className={cn(
                      'text-[11px] font-semibold px-2.5 h-6 rounded-xl',
                      sesiHalaqah === 'pagi'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                    )}>
                      {sesiHalaqah === 'pagi' ? (
                        <span className="flex items-center gap-1"><Sun className="w-3 h-3" /> Halaqah Pagi</span>
                      ) : (
                        <span className="flex items-center gap-1"><Moon className="w-3 h-3" /> Halaqah Sore</span>
                      )}
                    </Badge>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {myStudents.length} Santri Bimbingan
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Side: Refresh Pill Button & Sesi Switcher */}
              <div className="flex flex-wrap md:justify-end items-center gap-2.5 w-full md:w-auto">
                {/* Refresh Button */}
                <button
                  type="button"
                  onClick={handleFullRefresh}
                  disabled={isRefreshing || loadingSetoran}
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 dark:text-sky-300 font-bold text-xs sm:text-sm border border-sky-200 dark:border-sky-800 shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  title="Segarkan data santri dan setoran Mootabaah"
                >
                  <RefreshCw className={cn("w-4 h-4", (isRefreshing || loadingSetoran) && "animate-spin")} />
                  <span>Refresh Data</span>
                </button>

                {/* Sesi Halaqah Switcher: Pagi vs Sore */}
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setSesiHalaqah('pagi')}
                    className={cn(
                      'flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all',
                      sesiHalaqah === 'pagi'
                        ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-md ring-1 ring-amber-200/60 dark:ring-amber-800/40'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Halaqah </span>Pagi
                  </button>

                  <button
                    type="button"
                    onClick={() => setSesiHalaqah('sore')}
                    className={cn(
                      'flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all',
                      sesiHalaqah === 'sore'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-md ring-1 ring-indigo-200/60 dark:ring-indigo-800/40'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Halaqah </span>Sore
                  </button>
                </div>
              </div>
            </div>

            {/* Step Navigation Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Step 1: Anggota & Presensi */}
              <button
                type="button"
                onClick={() => setActiveMainTab('anggota')}
                className={cn(
                  'group flex items-center gap-3 p-4 rounded-2xl text-left transition-all border-2 select-none cursor-pointer',
                  activeMainTab === 'anggota'
                    ? 'bg-white dark:bg-slate-900 border-emerald-500 shadow-lg shadow-emerald-500/10'
                    : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 hover:shadow-sm'
                )}
              >
                <div className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all',
                  activeMainTab === 'anggota'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                    : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white'
                )}>
                  <Users className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'text-xs font-bold',
                      activeMainTab === 'anggota' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    )}>
                      Langkah 1
                    </span>
                  </div>
                  <div className={cn(
                    'text-sm font-bold mt-0.5 truncate',
                    activeMainTab === 'anggota' ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'
                  )}>
                    Anggota & Presensi
                  </div>
                  <Badge className={cn(
                    'mt-1.5 text-[10px] font-bold h-5',
                    activeMainTab === 'anggota'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  )}>
                    {myStudents.length} Santri
                  </Badge>
                </div>
              </button>

              {/* Step 2: Monitoring Setoran Santri */}
              <button
                type="button"
                onClick={() => setActiveMainTab('monitoring')}
                className={cn(
                  'group flex items-center gap-3 p-4 rounded-2xl text-left transition-all border-2 select-none cursor-pointer',
                  activeMainTab === 'monitoring'
                    ? 'bg-white dark:bg-slate-900 border-purple-500 shadow-lg shadow-purple-500/10'
                    : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-700 hover:shadow-sm'
                )}
              >
                <div className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all',
                  activeMainTab === 'monitoring'
                    ? 'bg-purple-500 text-white shadow-md shadow-purple-500/30'
                    : 'bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 group-hover:bg-purple-500 group-hover:text-white'
                )}>
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'text-xs font-bold',
                      activeMainTab === 'monitoring' ? 'text-purple-600 dark:text-purple-400' : 'text-slate-400'
                    )}>
                      Langkah 2
                    </span>
                  </div>
                  <div className={cn(
                    'text-sm font-bold mt-0.5 truncate',
                    activeMainTab === 'monitoring' ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'
                  )}>
                    Monitoring Setoran
                  </div>
                  <Badge className={cn(
                    'mt-1.5 text-[10px] font-bold h-5',
                    activeMainTab === 'monitoring'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  )}>
                    {monitoringData.sudah.length}/{myStudents.length} Setor
                  </Badge>
                </div>
              </button>

              {/* Step 3: Mootaba'ah */}
              <button
                type="button"
                onClick={() => setActiveMainTab('mootabaah')}
                className={cn(
                  'group flex items-center gap-3 p-4 rounded-2xl text-left transition-all border-2 select-none cursor-pointer',
                  activeMainTab === 'mootabaah'
                    ? 'bg-white dark:bg-slate-900 border-sky-500 shadow-lg shadow-sky-500/10'
                    : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-sm'
                )}
              >
                <div className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all',
                  activeMainTab === 'mootabaah'
                    ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30'
                    : 'bg-sky-100 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 group-hover:bg-sky-500 group-hover:text-white'
                )}>
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'text-xs font-bold',
                      activeMainTab === 'mootabaah' ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'
                    )}>
                      Langkah 3
                    </span>
                  </div>
                  <div className={cn(
                    'text-sm font-bold mt-0.5 truncate',
                    activeMainTab === 'mootabaah' ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'
                  )}>
                    Mootaba'ah
                  </div>
                  <Badge className={cn('mt-1.5', kelasLabelSesi)} title={judulTooltip}>{labelSesi}</Badge>
                </div>
              </button>
            </div>

            {/* TAB 1: ANGGOTA & PRESENSI */}
            {activeMainTab === 'anggota' && (
              <>
                {/* Quick Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-md bg-gradient-to-br from-emerald-50/70 to-white dark:from-emerald-950/20 dark:to-slate-900 overflow-hidden">
                    <CardContent className="p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 bg-gradient-to-br from-emerald-400 to-emerald-600 text-white rounded-2xl flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
                        <Users className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                          {stats.total}
                        </div>
                        <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">Santri Bimbingan</div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-md bg-gradient-to-br from-amber-50/70 to-white dark:from-amber-950/20 dark:to-slate-900 overflow-hidden">
                    <CardContent className="p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 bg-gradient-to-br from-amber-400 to-amber-600 text-white rounded-2xl flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
                        <Award className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                          {stats.avgJuz} <span className="text-sm font-semibold text-slate-500">Juz</span>
                        </div>
                        <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">Rata-Rata Capaian Hafalan</div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-md bg-gradient-to-br from-sky-50/70 to-white dark:from-sky-950/20 dark:to-slate-900 overflow-hidden">
                    <CardContent className="p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 bg-gradient-to-br from-sky-400 to-sky-600 text-white rounded-2xl flex items-center justify-center shadow-md shadow-sky-500/20 shrink-0">
                        <UserCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                          {stats.presentCount} <span className="text-lg font-bold text-slate-400">/ {stats.total}</span>
                        </div>
                        <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                          {selectedDate === todayStr ? 'Hadir Hari Ini' : `Hadir (${new Date(selectedDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })})`}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="text-emerald-600 font-bold">H: {stats.hadirCount}</span>
                          <span>·</span>
                          <span className="text-amber-600 font-bold">S: {stats.sakitCount}</span>
                          <span>·</span>
                          <span className="text-sky-600 font-bold">I: {stats.izinCount}</span>
                          <span>·</span>
                          <span className="text-rose-600 font-bold">A: {stats.alfaCount}</span>
                          {stats.belumCount > 0 && (
                            <span className="text-amber-600 font-black">({stats.belumCount} belum)</span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Student Table & Presensi Panel */}
                <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-md overflow-hidden">
                  <CardHeader className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
                    {/* Baris 1: Judul, Sesi, & Search */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <CardTitle className="text-base font-bold flex items-center gap-2">
                          <span>Daftar Anggota Halaqah {sesiHalaqah === 'pagi' ? 'Pagi' : 'Sore'}</span>
                          <Badge variant="secondary" className="font-mono text-xs">
                            {filteredStudents.length} Santri
                          </Badge>
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Capaian hafalan dan presensi disinkronkan otomatis dari database Mootabaah (Setor = Hadir, Belum Setor = Alfa).
                        </CardDescription>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="relative w-full sm:w-60">
                          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                          <Input
                            placeholder="Cari santri atau kelas..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="pl-9 text-xs h-9 rounded-xl"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Baris 2: Dedicated Kalender Presensi & Actions Bar */}
                    <div className="bg-slate-50/90 dark:bg-slate-800/60 p-3 sm:p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
                      {/* Kontrol Kalender */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 shadow-2xs">
                          <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 hidden md:inline">
                            Tanggal:
                          </span>
                          <button
                            type="button"
                            onClick={handlePrevDate}
                            className="w-6 h-6 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors"
                            title="Hari Sebelumnya"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="date"
                            value={selectedDate}
                            onChange={e => setSelectedDate(e.target.value)}
                            className="text-xs font-bold bg-transparent border-none focus:outline-hidden text-slate-800 dark:text-slate-100 cursor-pointer w-32"
                          />
                          <button
                            type="button"
                            onClick={handleNextDate}
                            className="w-6 h-6 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors"
                            title="Hari Berikutnya"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {selectedDate === todayStr ? (
                          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 text-xs font-bold px-2.5 py-1 rounded-xl">
                            Hari Ini
                          </Badge>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 text-xs font-bold px-2.5 py-1 rounded-xl">
                              Arsip: {new Date(selectedDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </Badge>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedDate(todayStr)}
                              className="h-7 text-xs font-bold px-2.5 rounded-lg border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            >
                              Hari Ini
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Tombol Aksi Cepat Presensi */}
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          onClick={() => syncAttendanceFromMootabaah(true)}
                          disabled={savingAttendance || myStudents.length === 0 || loadingSetoran}
                          size="sm"
                          variant="outline"
                          className="text-xs h-8 gap-1.5 font-bold border-purple-500/40 text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-xl"
                          title="Sinkronkan presensi otomatis dari setoran Mootabaah (Setor = Hadir, Belum Setor = Alfa)"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
                          <span className="hidden sm:inline">Auto-Absen </span>Setoran
                        </Button>

                        {stats.belumCount > 0 && (
                          <Button
                            onClick={handleMarkRemainingPresent}
                            disabled={savingAttendance || myStudents.length === 0}
                            size="sm"
                            variant="outline"
                            className="text-xs h-8 gap-1 font-bold border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 rounded-xl"
                            title="Tandai semua santri yang belum diabsen menjadi Hadir"
                          >
                            <UserCheck2 className="w-3.5 h-3.5" />
                            <span>Sisanya Hadir</span>
                          </Button>
                        )}

                        <Button
                          onClick={handleMarkAllPresent}
                          disabled={savingAttendance || myStudents.length === 0}
                          size="sm"
                          variant="outline"
                          className="text-xs h-8 gap-1 font-bold border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 rounded-xl"
                          title="Tandai semua santri menjadi Hadir"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Semua Hadir</span>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={handleCopyRekapWa}
                          className="text-xs h-8 gap-1.5 font-bold border-slate-200 text-slate-700 hover:bg-slate-100 rounded-xl"
                          title="Salin ringkasan presensi & setoran untuk dikirim ke WhatsApp"
                        >
                          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="hidden sm:inline">Rekap </span>WA
                        </Button>

                        {/* Toggle Tabel vs Kartu */}
                        <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 rounded-xl ml-1">
                          <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all",
                              viewMode === 'table' ? "bg-foreground text-background shadow-2xs" : "text-muted-foreground hover:text-foreground"
                            )}
                            title="Tampilan Tabel"
                          >
                            <LayoutList className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Tabel</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('card')}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all",
                              viewMode === 'card' ? "bg-foreground text-background shadow-2xs" : "text-muted-foreground hover:text-foreground"
                            )}
                            title="Tampilan Kartu Santri"
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Kartu</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Baris 3: Filter Status Presensi Pills */}
                    <div className="flex overflow-x-auto gap-1.5 pb-1 scrollbar-none items-center">
                      <button
                        type="button"
                        onClick={() => setFilterAttendanceStatus('all')}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                          filterAttendanceStatus === 'all'
                            ? "bg-foreground text-background border-foreground shadow-2xs"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50"
                        )}
                      >
                        Semua ({myStudents.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterAttendanceStatus('belum')}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border flex items-center gap-1.5",
                          filterAttendanceStatus === 'belum'
                            ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                            : (stats.belumCount > 0 
                                ? "bg-amber-50 text-amber-700 border-amber-300 font-black animate-pulse" 
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50")
                        )}
                      >
                        {stats.belumCount > 0 && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                        Belum Diabsen ({stats.belumCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterAttendanceStatus('H')}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                          filterAttendanceStatus === 'H'
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                            : "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50"
                        )}
                      >
                        🟢 Hadir ({stats.hadirCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterAttendanceStatus('S')}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                          filterAttendanceStatus === 'S'
                            ? "bg-amber-500 text-white border-amber-500 shadow-2xs"
                            : "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800 hover:bg-amber-50"
                        )}
                      >
                        🟡 Sakit ({stats.sakitCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterAttendanceStatus('I')}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                          filterAttendanceStatus === 'I'
                            ? "bg-sky-600 text-white border-sky-600 shadow-2xs"
                            : "bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800 hover:bg-sky-50"
                        )}
                      >
                        🔵 Izin ({stats.izinCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterAttendanceStatus('A')}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                          filterAttendanceStatus === 'A'
                            ? "bg-rose-600 text-white border-rose-600 shadow-2xs"
                            : "bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800 hover:bg-rose-50"
                        )}
                      >
                        🔴 Alfa ({stats.alfaCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterAttendanceStatus('setor')}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                          filterAttendanceStatus === 'setor'
                            ? "bg-purple-600 text-white border-purple-600 shadow-2xs"
                            : "bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800 hover:bg-purple-50"
                        )}
                      >
                        📖 Sudah Setor ({stats.setorCount})
                      </button>
                    </div>
                  </CardHeader>

                  <CardContent className="p-0">
                    {loadingStudents ? (
                      <div className="p-12 text-center">
                        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="text-xs text-slate-500">Memuat santri halaqah...</p>
                      </div>
                    ) : filteredStudents.length === 0 ? (
                      <div className="p-12 text-center text-slate-500">
                        <BookOpen className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                        <p className="font-bold text-sm">Tidak Ada Santri Terdaftar</p>
                        <p className="text-xs text-slate-400 mt-1">
                          Belum ada santri yang di-assign ke guru halaqah ini untuk sesi {sesiHalaqah}. Hubungi Admin untuk plotting santri.
                        </p>
                      </div>
                    ) : viewMode === 'card' ? (
                      /* Tampilan Kartu Santri (Touch/Mobile Friendly) */
                      <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {filteredStudents.map((st, idx) => {
                          const currentStatus = attendance[st.id] || '';
                          const setoranInfo = isStudentSetor(st, setoranList);
                          return (
                            <div
                              key={st.id}
                              className={cn(
                                "p-4 rounded-2xl border transition-all shadow-2xs relative flex flex-col justify-between gap-3",
                                currentStatus === 'H'
                                  ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800"
                                  : currentStatus === 'S'
                                  ? "bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800"
                                  : currentStatus === 'I'
                                  ? "bg-sky-50/40 dark:bg-sky-950/20 border-sky-200 dark:border-sky-800"
                                  : currentStatus === 'A'
                                  ? "bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800"
                                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                              )}
                            >
                              {/* Header Kartu: No, Nama, NIS, Badge Kelas */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center shrink-0">
                                    {idx + 1}
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate" title={st.nama}>
                                      {st.nama}
                                    </h4>
                                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                      {st.nis && (
                                        <span className="text-[10px] text-slate-400 font-mono">
                                          NIS: {st.nis}
                                        </span>
                                      )}
                                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-mono">
                                        {st.kelas || '-'}
                                      </Badge>
                                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                                        {st.lembaga || st.tingkat || '-'}
                                      </Badge>
                                    </div>
                                  </div>
                                </div>

                                {currentStatus && (
                                  <Badge
                                    className={cn(
                                      "text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0",
                                      currentStatus === 'H' ? "bg-emerald-600 text-white" :
                                      currentStatus === 'S' ? "bg-amber-500 text-white" :
                                      currentStatus === 'I' ? "bg-sky-600 text-white" : "bg-rose-600 text-white"
                                    )}
                                  >
                                    {currentStatus === 'H' ? 'Hadir' : currentStatus === 'S' ? 'Sakit' : currentStatus === 'I' ? 'Izin' : 'Alfa'}
                                  </Badge>
                                )}
                              </div>

                              {/* Info Capaian & Status Setoran */}
                              <div className="space-y-1.5 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl text-xs">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-slate-500 flex items-center gap-1">
                                    <Award className="w-3.5 h-3.5 text-amber-500" />
                                    Capaian:
                                  </span>
                                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                    {st.totalHafalan || 'Belum ada data'}
                                  </span>
                                </div>

                                {setoranInfo ? (
                                  <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                                    <span className="flex items-center gap-1 font-medium truncate">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                      {setoranInfo.namaSurat1 || 'Setor'}{setoranInfo.surat1Dari ? ` (${setoranInfo.surat1Dari}-${setoranInfo.surat1Ke})` : ''}
                                    </span>
                                    {setoranInfo.jamSetoran && (
                                      <span className="font-mono text-[10px] text-slate-400 shrink-0 ml-1">
                                        {setoranInfo.jamSetoran}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                                    Belum ada setoran di Mootabaah
                                  </div>
                                )}
                              </div>

                              {/* 4 Tombol Cepat Presensi */}
                              <div className="grid grid-cols-4 gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleMarkAttendance(st.id, 'H')}
                                  className={cn(
                                    "py-1.5 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5",
                                    currentStatus === 'H'
                                      ? "bg-emerald-600 text-white shadow-xs"
                                      : "bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 dark:bg-slate-800 dark:hover:bg-emerald-950/40 dark:text-slate-300"
                                  )}
                                >
                                  <span className="text-[10px]">🟢</span>
                                  <span>Hadir</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMarkAttendance(st.id, 'S')}
                                  className={cn(
                                    "py-1.5 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5",
                                    currentStatus === 'S'
                                      ? "bg-amber-500 text-white shadow-xs"
                                      : "bg-slate-100 hover:bg-amber-50 text-slate-600 hover:text-amber-700 dark:bg-slate-800 dark:hover:bg-amber-950/40 dark:text-slate-300"
                                  )}
                                >
                                  <span className="text-[10px]">🟡</span>
                                  <span>Sakit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMarkAttendance(st.id, 'I')}
                                  className={cn(
                                    "py-1.5 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5",
                                    currentStatus === 'I'
                                      ? "bg-sky-500 text-white shadow-xs"
                                      : "bg-slate-100 hover:bg-sky-50 text-slate-600 hover:text-sky-700 dark:bg-slate-800 dark:hover:bg-sky-950/40 dark:text-slate-300"
                                  )}
                                >
                                  <span className="text-[10px]">🔵</span>
                                  <span>Izin</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMarkAttendance(st.id, 'A')}
                                  className={cn(
                                    "py-1.5 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5",
                                    currentStatus === 'A'
                                      ? "bg-rose-500 text-white shadow-xs"
                                      : "bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 dark:bg-slate-800 dark:hover:bg-rose-950/40 dark:text-slate-300"
                                  )}
                                >
                                  <span className="text-[10px]">🔴</span>
                                  <span>Alfa</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      /* Tampilan Tabel Standar */
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                              <th className="p-3.5 w-12 text-center">No</th>
                              <th className="p-3.5 min-w-[200px]">NAMA SANTRI</th>
                              <th className="p-3.5 w-24 text-center">KELAS</th>
                              <th className="p-3.5 w-28 text-center">LEMBAGA</th>
                              <th className="p-3.5 min-w-[200px]">CAPAIAN HAFALAN</th>
                              <th className="p-3.5 min-w-[180px] text-center">
                                PRESENSI {selectedDate === todayStr ? 'HARI INI' : `(${new Date(selectedDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })})`}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredStudents.map((st, idx) => {
                              const currentStatus = attendance[st.id] || '';
                              const setoranInfo = isStudentSetor(st, setoranList);
                              return (
                                <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                  <td className="p-3.5 text-center font-bold text-slate-400">
                                    {idx + 1}
                                  </td>

                                  <td className="p-3.5">
                                    <div className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                                      {st.nama}
                                    </div>
                                    {st.nis && (
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        NIS: {st.nis}
                                      </div>
                                    )}
                                    {setoranInfo ? (
                                      <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                                        <span>Setor: {setoranInfo.namaSurat1 || 'Hafalan'}{setoranInfo.surat1Dari ? ` (${setoranInfo.surat1Dari}-${setoranInfo.surat1Ke})` : ''}</span>
                                        {setoranInfo.jamSetoran && <span className="text-[10px] text-slate-400 font-mono">[{setoranInfo.jamSetoran}]</span>}
                                      </div>
                                    ) : currentStatus === 'A' ? (
                                      <div className="mt-0.5 text-[10px] text-rose-500 font-medium flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                                        <span>Belum ada setoran (Alfa)</span>
                                      </div>
                                    ) : null}
                                  </td>

                                  <td className="p-3.5 text-center">
                                    <Badge variant="outline" className="font-mono text-xs">
                                      {st.kelas || '-'}
                                    </Badge>
                                  </td>

                                  <td className="p-3.5 text-center">
                                    <Badge variant="secondary" className="text-[11px]">
                                      {st.lembaga || st.tingkat || '-'}
                                    </Badge>
                                  </td>

                                  <td className="p-3.5">
                                    <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                                      <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                      <span>{st.totalHafalan || 'Belum ada data'}</span>
                                    </div>
                                  </td>

                                  <td className="p-3.5 text-center">
                                    <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                                      <button
                                        type="button"
                                        onClick={() => handleMarkAttendance(st.id, 'H')}
                                        title="Hadir"
                                        className={cn(
                                          'px-2.5 py-1 rounded-lg text-xs font-bold transition-all',
                                          currentStatus === 'H'
                                            ? 'bg-emerald-600 text-white shadow-sm'
                                            : 'text-slate-500 hover:text-slate-900'
                                        )}
                                      >
                                        Hadir
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMarkAttendance(st.id, 'S')}
                                        title="Sakit"
                                        className={cn(
                                          'px-2.5 py-1 rounded-lg text-xs font-bold transition-all',
                                          currentStatus === 'S'
                                            ? 'bg-amber-500 text-white shadow-sm'
                                            : 'text-slate-500 hover:text-slate-900'
                                        )}
                                      >
                                        Sakit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMarkAttendance(st.id, 'I')}
                                        title="Izin"
                                        className={cn(
                                          'px-2.5 py-1 rounded-lg text-xs font-bold transition-all',
                                          currentStatus === 'I'
                                            ? 'bg-sky-500 text-white shadow-sm'
                                            : 'text-slate-500 hover:text-slate-900'
                                        )}
                                      >
                                        Izin
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMarkAttendance(st.id, 'A')}
                                        title="Ghaib / Alfa"
                                        className={cn(
                                          'px-2.5 py-1 rounded-lg text-xs font-bold transition-all',
                                          currentStatus === 'A'
                                            ? 'bg-rose-500 text-white shadow-sm'
                                            : 'text-slate-500 hover:text-slate-900'
                                        )}
                                      >
                                        Alfa
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {/* TAB 2: MONITORING SETORAN SANTRI */}
            {activeMainTab === 'monitoring' && (
              <div className="space-y-4 sm:space-y-6">
                {/* Controls Bar: Date Picker, Refresh, & WhatsApp Share */}
                <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-md overflow-hidden">
                  <CardContent className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/50 flex items-center justify-center">
                          <Calendar className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        </div>
                        <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
                          Tanggal Setoran
                        </span>
                      </div>

                      <Input
                        type="date"
                        value={selectedDate}
                        onChange={e => setSelectedDate(e.target.value)}
                        className="w-40 text-xs h-9 font-semibold rounded-xl border-slate-200"
                      />

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedDate(todayStr)}
                        className="text-xs h-9 rounded-xl"
                      >
                        Hari Ini
                      </Button>

                      <button
                        type="button"
                        onClick={loadSetoranData}
                        disabled={loadingSetoran}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 dark:text-sky-300 font-bold text-xs border border-sky-200 dark:border-sky-800 shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                        title="Muat ulang data setoran"
                      >
                        <RefreshCw className={cn("w-4 h-4", loadingSetoran && "animate-spin")} />
                        <span>Refresh</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleShareWhatsApp}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 h-9 shadow-md rounded-xl"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Salin Rekap WhatsApp</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* KPI Progress Bar */}
                <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-md overflow-hidden bg-gradient-to-br from-purple-50/70 via-white to-emerald-50/60 dark:from-purple-950/20 dark:via-slate-900 dark:to-emerald-950/20">
                  <CardContent className="p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                          Progres Setoran Santri ({new Date(selectedDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })})
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2 mt-1 tracking-tight">
                          <span>{monitoringData.sudah.length} dari {myStudents.length} Santri Sudah Setor</span>
                          <Badge className="bg-purple-600 text-white font-bold text-xs rounded-lg px-2.5 h-6">
                            {monitoringData.percent}%
                          </Badge>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs sm:text-sm font-bold">
                        <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Sudah: {monitoringData.sudah.length}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 rounded-xl">
                          <XCircle className="w-4 h-4 text-rose-600" />
                          <span>Belum: {monitoringData.belum.length}</span>
                        </div>
                      </div>
                    </div>

                    <div className="h-3.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-purple-500 transition-all duration-500 shadow-sm"
                        style={{ width: `${monitoringData.percent}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Filter Status Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFilterSetoranStatus('all')}
                    className={cn(
                      'px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all border-2',
                      filterSetoranStatus === 'all'
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-md'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                    )}
                  >
                    Semua ({myStudents.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterSetoranStatus('sudah')}
                    className={cn(
                      'px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all border-2 flex items-center gap-1.5',
                      filterSetoranStatus === 'sudah'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-500/20'
                        : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50/70'
                    )}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sudah Setor ({monitoringData.sudah.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterSetoranStatus('belum')}
                    className={cn(
                      'px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all border-2 flex items-center gap-1.5',
                      filterSetoranStatus === 'belum'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-500/20'
                        : 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border-slate-200 dark:border-slate-700 hover:bg-rose-50/70'
                    )}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Belum Setor ({monitoringData.belum.length})
                  </button>
                </div>

                {/* Monitoring List / Table */}
                <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-md overflow-hidden">
                  <CardHeader className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <CardTitle className="text-sm font-bold flex items-center gap-2">
                        <span>Detail Setoran Santri Halaqah {selectedTeacherName}</span>
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Data setoran harian ditarik langsung dari sistem database Mootabaah.
                      </CardDescription>
                    </div>

                    <button
                      type="button"
                      onClick={bukaTabMootabaah}
                      className="text-xs font-bold text-purple-600 hover:text-purple-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Input Setoran di Mootaba'ah</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </CardHeader>

                  <CardContent className="p-0">
                    {loadingSetoran ? (
                      <div className="p-12 text-center">
                        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="text-xs text-slate-500">Mengambil data setoran dari Mootabaah...</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                              <th className="p-3.5 w-12 text-center">No</th>
                              <th className="p-3.5 min-w-[180px]">NAMA SANTRI</th>
                              <th className="p-3.5 w-24 text-center">KELAS</th>
                              <th className="p-3.5 w-28 text-center">STATUS</th>
                              <th className="p-3.5 min-w-[200px]">MATERI SETORAN</th>
                              <th className="p-3.5 w-28 text-center">JAM SETOR</th>
                              <th className="p-3.5 w-28 text-center">KELANCARAN</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {/* Render Sudah Setor */}
                            {(filterSetoranStatus === 'all' || filterSetoranStatus === 'sudah') &&
                              monitoringData.sudah.map((item, idx) => {
                                const info = item.setoranInfo;
                                return (
                                  <tr key={`sudah-${item.student.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                    <td className="p-3.5 text-center font-bold text-slate-400">
                                      {idx + 1}
                                    </td>
                                    <td className="p-3.5">
                                      <div className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                                        {item.student.nama}
                                      </div>
                                      {item.student.nis && (
                                        <div className="text-[10px] text-slate-400 font-mono">
                                          NIS: {item.student.nis}
                                        </div>
                                      )}
                                    </td>
                                    <td className="p-3.5 text-center">
                                      <Badge variant="outline" className="font-mono text-xs">
                                        {item.student.kelas || '-'}
                                      </Badge>
                                    </td>
                                    <td className="p-3.5 text-center">
                                      <Badge className="bg-emerald-600 text-white text-[11px] font-bold">
                                        Sudah Setor
                                      </Badge>
                                    </td>
                                    <td className="p-3.5">
                                      <div className="font-bold text-slate-800 dark:text-slate-200">
                                        {info?.namaSurat1 || 'Hafalan Al-Qur\'an'}
                                        {info?.surat1Dari && (
                                          <span className="text-slate-500 font-normal ml-1">
                                            (Ayat {info.surat1Dari}–{info.surat1Ke})
                                          </span>
                                        )}
                                      </div>
                                      {info?.keterangan && (
                                        <div className="text-[11px] text-slate-500 mt-0.5 italic">
                                          Catatan: {info.keterangan}
                                        </div>
                                      )}
                                    </td>
                                    <td className="p-3.5 text-center font-mono font-semibold text-slate-600 dark:text-slate-400">
                                      <div className="inline-flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-slate-400" />
                                        <span>{info?.jamSetoran || '-'}</span>
                                      </div>
                                    </td>
                                    <td className="p-3.5 text-center">
                                      <Badge variant="outline" className="text-[11px] border-emerald-300 text-emerald-700 dark:text-emerald-300">
                                        {info?.kelancaran || 'Lancar'}
                                      </Badge>
                                    </td>
                                  </tr>
                                );
                              })}

                            {/* Render Belum Setor */}
                            {(filterSetoranStatus === 'all' || filterSetoranStatus === 'belum') &&
                              monitoringData.belum.map((st, idx) => (
                                <tr key={`belum-${st.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors bg-rose-50/30 dark:bg-rose-950/10">
                                  <td className="p-3.5 text-center font-bold text-slate-400">
                                    {(filterSetoranStatus === 'all' ? monitoringData.sudah.length : 0) + idx + 1}
                                  </td>
                                  <td className="p-3.5">
                                    <div className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                                      {st.nama}
                                    </div>
                                    {st.nis && (
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        NIS: {st.nis}
                                      </div>
                                    )}
                                  </td>
                                  <td className="p-3.5 text-center">
                                    <Badge variant="outline" className="font-mono text-xs">
                                      {st.kelas || '-'}
                                    </Badge>
                                  </td>
                                  <td className="p-3.5 text-center">
                                    <Badge variant="outline" className="border-rose-300 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                                      Belum Setor
                                    </Badge>
                                  </td>
                                  <td className="p-3.5 text-slate-400 italic">
                                    Belum ada entri setoran pada tanggal ini
                                  </td>
                                  <td className="p-3.5 text-center text-slate-400">
                                    -
                                  </td>
                                  <td className="p-3.5 text-center text-slate-400">
                                    -
                                  </td>
                                </tr>
                              ))}

                            {/* Empty fallback */}
                            {myStudents.length === 0 && (
                              <tr>
                                <td colSpan={7} className="p-8 text-center text-slate-400">
                                  Tidak ada santri di halaqah ini.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* TAB 3: MOOTABA'AH (INLINE TERSEMAT) */}
            {activeMainTab === 'mootabaah' && (
              <Card className="rounded-3xl border-slate-200/70 dark:border-slate-800 shadow-xl overflow-hidden">
                <CardHeader className="p-4 sm:p-6 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow-inner">
                      <Smartphone className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-black text-white tracking-tight flex items-center gap-2">
                        <span>Aplikasi Mootaba'ah</span>
                        <span className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-lg border',
                          statusSesi === 'tersambung'
                            ? 'bg-white/20 border-white/30 text-white'
                            : statusSesi === 'menyiapkan'
                              ? 'bg-white/10 border-white/20 text-emerald-100'
                              : 'bg-amber-400/90 border-amber-200 text-amber-950'
                        )} title={judulTooltip}>
                          {labelSesi}
                        </span>
                      </CardTitle>
                      <p className="text-[11px] sm:text-xs text-emerald-100/90 font-medium">
                        Input setoran hafalan santri secara langsung
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void ambilSesi()}
                      className="inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-sm backdrop-blur-sm border border-white/20"
                      title="Ambil ulang sesi Mootaba'ah"
                    >
                      <RefreshCw className={cn("w-4 h-4", statusSesi === 'menyiapkan' && "animate-spin")} />
                      <span className="hidden sm:inline">Muat Ulang</span>
                    </button>
                    <button
                      type="button"
                      onClick={bukaTabMootabaah}
                      className="inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-sm backdrop-blur-sm border border-white/20"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Buka Tab Baru</span>
                    </button>
                  </div>
                </CardHeader>

                {statusSesi === 'manual' && (
                  <div className="px-4 sm:px-6 py-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-800/60 flex items-start gap-2 text-amber-800 dark:text-amber-200" title={judulTooltip}>
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm leading-relaxed">
                      Sesi otomatis belum tersambung, jadi login sekali di panel ini.
                      Setoran yang dicatat tetap masuk ke sistem dan tampil di tab Monitoring.
                      Tombol <strong>Muat Ulang</strong> di atas mencoba menyambung lagi.
                    </p>
                  </div>
                )}

                <CardContent className="p-0 relative min-h-[60vh]">
                  {panelMuat && (
                    <div className="absolute inset-0 z-10 bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center gap-3">
                      <div className="w-9 h-9 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Memuat Aplikasi Mootaba'ah...
                      </p>
                    </div>
                  )}
                  {/* Jangan pasang iframe dulu: kalau langsung dipasang, ia memuat
                      Mootabaah tanpa sesi lalu dimuat ulang saat tiket tiba. */}
                  {statusSesi !== 'menyiapkan' && (
                    <iframe
                      key={panelKey}
                      src={mootabaahEmbedUrl}
                      title="Mootabaah Web App"
                      onLoad={() => setPanelMuat(false)}
                      className="w-full h-[75vh] min-h-[600px] border-0 bg-white"
                      allow="camera; microphone; geolocation; clipboard-write"
                    />
                  )}
                </CardContent>
              </Card>
            )}

            {/* Mootabaah Information Box — hanya di tab 1 & 2; di tab Mootaba'ah
                penjelasannya sudah ada di strip kuning dalam panel. */}
            {activeMainTab !== 'mootabaah' && (
              <div className={cn(
                'p-4 sm:p-5 rounded-3xl border shadow-sm bg-gradient-to-br',
                statusSesi === 'tersambung'
                  ? 'from-emerald-50/90 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 border-emerald-200/80 dark:border-emerald-800/60'
                  : 'from-amber-50/90 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/30 border-amber-200/80 dark:border-amber-800/60'
              )}>
                <div className={cn(
                  'flex items-start gap-3',
                  statusSesi === 'tersambung' ? 'text-emerald-900 dark:text-emerald-100' : 'text-amber-900 dark:text-amber-100'
                )}>
                  <div className="w-9 h-9 rounded-2xl bg-white/70 dark:bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    {statusSesi === 'tersambung' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : statusSesi === 'menyiapkan' ? (
                      <Info className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    )}
                  </div>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    <strong className="font-bold">{judulSesi}</strong>
                    <p className="mt-0.5 opacity-80">{isiSesi}</p>
                  </div>
                </div>
              </div>
            )}
      </div>

      {/* Modal Auto-Absen Massal untuk Kabid / Admin */}
      <BulkAutoAbsenModal
        open={bulkModalOpen}
        onOpenChange={setBulkModalOpen}
        students={students}
        defaultDate={selectedDate}
        defaultSesi={sesiHalaqah}
        onSuccess={() => {
          handleFullRefresh();
        }}
      />
    </div>
  );
}

/**
 * Guard akses Halaqah Saya. Rule menu D1 untuk route ini membatasi role yang
 * boleh masuk, tetapi halaman bisa dibuka lewat URL langsung oleh akun mana pun
 * yang sudah login. Guard ini menegakkan rule yang sama dengan sidebar dan tetap
 * mewajibkan bukti staf (atau whitelist menu eksplisit), sehingga akun tanpa
 * tautan/peran tidak pernah menjalankan efek halaman (SSO Mootaba'ah, absensi).
 */
export default function HalaqahSayaPage() {
  const { role, roles = [], position, positions, institution, displayName, currentUser, loading: authLoading } = useAuth();
  const { canAccess, isExplicitlyAllowed, loading: permLoading } = useMenuPermissions();
  const navigate = useNavigate();

  const identitas = { email: currentUser?.email, displayName, uid: currentUser?.uid };
  const punyaBuktiStaf = profileHasStaffEvidence({ role, roles, position, positions });
  const ruleMengizinkan = canAccess('/halaqah-saya', [role || '', ...roles], institution || '', identitas);
  const whitelistMenu = isExplicitlyAllowed('/halaqah-saya', identitas);

  if (authLoading || permLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-sm text-slate-500 dark:text-slate-400">Memeriksa akses halaman…</p>
      </div>
    );
  }

  if (!(ruleMengizinkan && (punyaBuktiStaf || whitelistMenu))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
            <XCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-800 dark:text-white">Akses Ditutup</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Halaman Halaqah Saya hanya untuk guru tahfizh, penguji, dan pengelola halaqah.
            Hubungi Admin jika Anda merasa seharusnya punya akses.
          </p>
          <button
            onClick={() => navigate('/home')}
            className="mt-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return <HalaqahSayaContent />;
}
