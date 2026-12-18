import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/use-toast';
import { 
  BookOpen, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Calendar, 
  Search, 
  RefreshCw, 
  Users, 
  Copy, 
  FileSpreadsheet, 
  Filter, 
  Sparkles,
  ChevronDown,
  ChevronUp,
  UserCheck,
  UserX,
  MessageCircle,
  Share2,
  Award,
  Zap
} from 'lucide-react';
import { getStudents } from '@/services/globalStudentCache';
import { mootabaahService } from '@/services/mootabaahService';
import { isSameTeacher, stripTeacherPrefix } from '@/hooks/useStudentData';
import { isStudentActive } from '@/utils/studentUtils';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { TahfizhTeacherStatsModal } from '@/components/tahfizh/TahfizhTeacherStatsModal';
import { BulkAutoAbsenModal } from '@/components/tahfizh/BulkAutoAbsenModal';
import { useAuth } from '@/contexts/AuthContext';
import * as XLSX from 'xlsx';

interface StudentRecord {
  id: string;
  nama: string;
  kelas?: string;
  tingkat?: string;
  institution?: string;
  lembaga?: string;
  guruHalaqah?: string;
  nik?: string;
  nisn?: string;
  status?: string;
}

interface SetoranItem {
  level: string;
  teacher: string;
  studentKey: string;
  studentName: string;
  kelas: string;
  nik?: string;
  nisn?: string;
  tanggal: string;
  jamSetoran?: string;
  namaSurat1?: string;
  surat1Dari?: string;
  surat1Ke?: string;
  kelancaran?: string;
  kesalahan?: number | null;
  totalSetoran?: number;
  keterangan?: string;
}

export default function MonitoringTahfidzPage() {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [setoranList, setSetoranList] = useState<SetoranItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedTeacher, setSelectedTeacher] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedTeacher, setExpandedTeacher] = useState<Record<string, boolean>>({});
  const [teacherTab, setTeacherTab] = useState<Record<string, 'sudah' | 'belum'>>({});
  const [selectedUnsubmitted, setSelectedUnsubmitted] = useState<Record<string, boolean>>({});
  const [statsModalOpen, setStatsModalOpen] = useState<boolean>(false);
  const [bulkModalOpen, setBulkModalOpen] = useState<boolean>(false);
  const { toast } = useToast();
  const { authorizedStaffList } = useAuthorizedStaff();
  const { currentUser, role, roles, position, positions } = useAuth();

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

  const toggleSelectUnsubmitted = (studentId: string) => {
    setSelectedUnsubmitted(prev => {
      const current = prev[studentId] !== false;
      return { ...prev, [studentId]: !current };
    });
  };

  const selectAllUnsubmittedTeacher = (belumList: StudentRecord[]) => {
    const next = { ...selectedUnsubmitted };
    belumList.forEach(s => { next[s.id] = true; });
    setSelectedUnsubmitted(next);
  };

  const deselectAllUnsubmittedTeacher = (belumList: StudentRecord[]) => {
    const next = { ...selectedUnsubmitted };
    belumList.forEach(s => { next[s.id] = false; });
    setSelectedUnsubmitted(next);
  };

  const handleCopyWABatchUnsubmitted = (group: { teacher: string; total: number; belum: StudentRecord[] }) => {
    const targetStudents = group.belum.filter(s => selectedUnsubmitted[s.id] !== false);
    if (targetStudents.length === 0) {
      toast({
        title: 'Tidak Ada Santri Terpilih',
        description: 'Silakan pilih minimal 1 santri yang belum setor.',
        variant: 'destructive'
      });
      return;
    }

    const formattedDate = new Date(selectedDate).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    let msg = `*PENGINGAT SETORAN TAHFIDZ HARIAN*\n`;
    msg += `Halaqah: *${group.teacher}*\n`;
    msg += `Tanggal: ${formattedDate}\n`;
    msg += `----------------------------------------\n\n`;
    msg += `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n\n`;
    msg += `Bapak/Ibu Wali Santri yang dirahmati Allah, berikut daftar ananda yang *belum menyetorkan hafalan* hari ini di halaqah ${group.teacher}:\n\n`;

    targetStudents.forEach((s, idx) => {
      msg += `${idx + 1}. *${s.nama}* (${s.kelas ? 'Kelas ' + s.kelas : '-'})\n`;
    });

    msg += `\nMohon bantuan dan bimbingan Bapak/Ibu di rumah untuk mengingatkan ananda agar esok hari antusias menyetorkan hafalannya ke Ustadz/Ustadzah. Terima kasih atas sinergi dan perhatiannya. 🙏✨\n\n`;
    msg += `_iCentre At-Tauhid & Mootabaah_`;

    navigator.clipboard.writeText(msg);
    toast({
      title: 'Teks Pengingat WA Disalin!',
      description: `Rekap WA pengingat untuk ${targetStudents.length} santri belum setor berhasil disalin.`,
      variant: 'success'
    });
  };

  const handleCopyWAForTeacher = (group: { teacher: string; total: number; sudah: any[]; belum: StudentRecord[] }) => {
    const formattedDate = new Date(selectedDate).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const targetStudents = group.belum.filter(s => selectedUnsubmitted[s.id] !== false);
    const percent = group.total > 0 ? Math.round((group.sudah.length / group.total) * 100) : 0;

    let msg = `*LAPORAN & PENGINGAT SETORAN TAHFIZH*\n`;
    msg += `Kepada Yth. Ustadz/Ustadzah: *${group.teacher}*\n`;
    msg += `Tanggal: ${formattedDate}\n`;
    msg += `----------------------------------------\n\n`;
    msg += `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n\n`;
    msg += `Semoga Ustadz/Ustadzah senantiasa dalam keadaan sehat wal 'afiat dan berada dalam lindungan Allah SWT.\n\n`;
    msg += `Melalui pesan ini, kami dari *Bidang Tahfizh* menyampaikan rekapitulasi ketercapaian setoran hafalan santri di halaqah Ustadz/Ustadzah hari ini:\n\n`;
    msg += `📊 *Ringkasan Setoran:* ${group.sudah.length} dari ${group.total} Santri Sudah Setor (${percent}%)\n\n`;

    if (targetStudents.length > 0) {
      msg += `⚠️ *Daftar Santri Belum Menyetorkan Hafalan (${targetStudents.length} Santri):*\n`;
      targetStudents.forEach((s, idx) => {
        msg += `${idx + 1}. *${s.nama}* (${s.kelas ? 'Kelas ' + s.kelas : '-'})\n`;
      });
      msg += `\nMohon bantuan dan perhatian Ustadz/Ustadzah untuk senantiasa memotivasi ananda serta mengawal ketercapaian target hafalan santri binaannya.\n\n`;
    } else {
      msg += `🎉 *MasyaAllah Tabarakallah!* Seluruh santri di halaqah Ustadz/Ustadzah sudah menyetorkan hafalannya hari ini. Terima kasih banyak atas bimbingan Ustadz/Ustadzah.\n\n`;
    }

    msg += `Jazakumullah khairan katsiran atas dedikasi, kesabaran, dan keikhlasan Ustadz/Ustadzah dalam mendidik para generasi penghafal Al-Qur'an. 🙏✨\n\n`;
    msg += `Wassalamu'alaikum Warahmatullahi Wabarakatuh,\n`;
    msg += `_Bidang Tahfizh iCentre At-Tauhid_`;

    navigator.clipboard.writeText(msg);
    toast({
      title: 'Teks WA Pengingat Guru Disalin!',
      description: `Pesan pengingat santun dari Kabid Tahfizh untuk Ustadz/Ustadzah ${group.teacher} berhasil disalin ke clipboard.`,
      variant: 'success'
    });
  };

  // Load students from RTDB SIPELTA & setoran entries from Mootabaah
  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Load Students dari Cloudflare D1 (cache global)
      const studentVal = await getStudents();
      const studentArray: StudentRecord[] = (studentVal as any[])
        .filter((v: any) => v && typeof v === 'object' && isStudentActive(v))
        .map((v: any) => ({
          id: v.id,
          nama: v.nama || '',
          kelas: v.kelas || '',
          tingkat: v.tingkat || v.lembaga || v.institution || '',
          institution: v.institution || v.lembaga || v.tingkat || '',
          guruHalaqah: v.guruHalaqah || v.tahfidz?.guruHalaqoh || '',
          nik: v.nik || '',
          nisn: v.nisn || ''
        })).filter(s => s.nama.trim().length > 0);

      setStudents(studentArray);

      // 2. Load Mootabaah Setoran for target date
      const mootabaahSetoran = await mootabaahService.fetchDailySetoranByDate(selectedDate);
      setSetoranList(mootabaahSetoran);

    } catch (err) {
      console.error('Error loading monitoring data:', err);
      toast({
        title: 'Gagal Memuat Data',
        description: 'Terjadi kesalahan saat mengambil data dari Mootabaah.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDate]);

  // List of unique Guru Halaqah (Filtered STRICTLY for Guru Tahfizh / Musyrif from authorizedStaffList)
  const teacherList = useMemo(() => {
    if (!authorizedStaffList || authorizedStaffList.length === 0) return [];

    const set = new Set<string>();
    authorizedStaffList.forEach(staff => {
      if (staff.name && staff.name.trim()) {
        const pos = (staff.position || '').toLowerCase().trim();
        // Filter khusus posisi Guru Tahfizh / Tahfidz / Musyrif
        if (pos.includes('tahfizh') || pos.includes('tahfidz') || pos.includes('tahfiz') || pos.includes('musyrif')) {
          set.add(stripTeacherPrefix(staff.name.trim()));
        }
      }
    });

    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [authorizedStaffList]);

  // List of unique Classes (Dynamic filter based on selected Level and selected Teacher!)
  const classList = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => {
      const statusMatch = (s.status || 'aktif').toLowerCase().trim();
      if (statusMatch === 'non-aktif' || statusMatch === 'tidak aktif' || statusMatch === 'keluar' || statusMatch === 'alumni') return;

      const levelMatch = selectedLevel === 'all' || 
        (s.tingkat || '').toLowerCase().includes(selectedLevel.toLowerCase()) ||
        (s.institution || '').toLowerCase().includes(selectedLevel.toLowerCase());
      
      const teacherMatch = selectedTeacher === 'all' ||
        isSameTeacher(s.guruHalaqah || '', selectedTeacher);

      if (levelMatch && teacherMatch && s.kelas && s.kelas.trim().length > 0) {
        set.add(s.kelas.trim());
      }
    });

    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }, [students, selectedLevel, selectedTeacher]);

  // Auto-reset selectedClass if it is not in the newly filtered classList
  useEffect(() => {
    if (selectedClass !== 'all' && !classList.includes(selectedClass)) {
      setSelectedClass('all');
    }
  }, [classList, selectedClass]);

  // Auto-reset selectedTeacher if it is not in the newly filtered teacherList
  useEffect(() => {
    if (selectedTeacher !== 'all' && !teacherList.includes(selectedTeacher)) {
      setSelectedTeacher('all');
    }
  }, [teacherList, selectedTeacher]);

  // Helper matching student against setoran list
  const isStudentSetor = (student: StudentRecord, setoranItems: SetoranItem[]) => {
    const sNameNorm = student.nama.toLowerCase().replace(/[^a-z0-9]/g, '');
    const sNik = student.nik ? String(student.nik).trim() : '';
    const sNisn = student.nisn ? String(student.nisn).trim() : '';

    return setoranItems.find(st => {
      const stNameNorm = st.studentName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const stKeyNorm = st.studentKey.toLowerCase().replace(/[^a-z0-9]/g, '');
      const stNik = st.nik ? String(st.nik).trim() : '';
      const stNisn = st.nisn ? String(st.nisn).trim() : '';

      if (sNameNorm === stNameNorm || sNameNorm === stKeyNorm) return true;
      if (sNik && stNik && sNik === stNik) return true;
      if (sNisn && stNisn && sNisn === stNisn) return true;
      if (sNameNorm.length >= 5 && stNameNorm.length >= 5) {
        if (sNameNorm.includes(stNameNorm) || stNameNorm.includes(sNameNorm)) return true;
      }
      return false;
    });
  };

  // Group data per Guru Halaqah
  const groupedByTeacher = useMemo(() => {
    const map = new Map<string, {
      teacher: string;
      level?: string;
      total: number;
      sudah: { student: StudentRecord; setoranInfo?: SetoranItem }[];
      belum: StudentRecord[];
    }>();

    // Initialize map for all current teachers
    teacherList.forEach(t => {
      map.set(t, { teacher: t, total: 0, sudah: [], belum: [] });
    });

    students.forEach(s => {
      const statusMatch = (s.status || 'aktif').toLowerCase().trim();
      if (statusMatch === 'non-aktif' || statusMatch === 'tidak aktif' || statusMatch === 'keluar' || statusMatch === 'alumni') return;

      const levelMatch = selectedLevel === 'all' || 
        (s.tingkat || '').toLowerCase().includes(selectedLevel.toLowerCase()) ||
        (s.institution || '').toLowerCase().includes(selectedLevel.toLowerCase());
      
      const classMatch = selectedClass === 'all' ||
        (s.kelas || '').toLowerCase().trim() === selectedClass.toLowerCase().trim();

      if (!levelMatch || !classMatch) return;

      const sTeacher = s.guruHalaqah?.trim() || 'Tanpa Guru Halaqah';
      const targetKey = teacherList.find(t => isSameTeacher(t, sTeacher)) || sTeacher;

      if (!map.has(targetKey)) {
        map.set(targetKey, { teacher: targetKey, total: 0, sudah: [], belum: [] });
      }

      const teacherGroup = map.get(targetKey)!;
      const setoranMatch = isStudentSetor(s, setoranList);

      teacherGroup.total += 1;
      if (setoranMatch) {
        teacherGroup.sudah.push({ student: s, setoranInfo: setoranMatch });
      } else {
        teacherGroup.belum.push(s);
      }
    });

    let result = Array.from(map.values()).filter(g => g.total > 0);

    // Apply teacher filter
    if (selectedTeacher !== 'all') {
      result = result.filter(g => isSameTeacher(g.teacher, selectedTeacher));
    }

    // Apply search query
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(g => {
        const teacherMatch = g.teacher.toLowerCase().includes(q);
        const studentMatch = g.sudah.some(s => s.student.nama.toLowerCase().includes(q)) ||
                             g.belum.some(s => s.nama.toLowerCase().includes(q));
        return teacherMatch || studentMatch;
      });
    }

    return result.sort((a, b) => a.teacher.localeCompare(b.teacher));
  }, [students, setoranList, teacherList, selectedLevel, selectedClass, selectedTeacher, searchQuery]);

  // Overall Statistics
  const stats = useMemo(() => {
    let totalAll = 0;
    let totalSudah = 0;
    let totalBelum = 0;

    groupedByTeacher.forEach(g => {
      totalAll += g.total;
      totalSudah += g.sudah.length;
      totalBelum += g.belum.length;
    });

    const percent = totalAll > 0 ? Math.round((totalSudah / totalAll) * 100) : 0;

    return { totalAll, totalSudah, totalBelum, percent };
  }, [groupedByTeacher]);

  const toggleExpand = (teacher: string) => {
    setExpandedTeacher(prev => ({ ...prev, [teacher]: !prev[teacher] }));
  };

  const setTab = (teacher: string, tab: 'sudah' | 'belum') => {
    setTeacherTab(prev => ({ ...prev, [teacher]: tab }));
  };

  // Copy WhatsApp text for a specific teacher's halaqah
  const handleCopyWA = (group: { teacher: string; total: number; sudah: any[]; belum: StudentRecord[] }) => {
    const formattedDate = new Date(selectedDate).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    let msg = `*REKAP SETORAN TAHFIDZ HALAQAH*\n`;
    msg += `Guru Halaqah: *${group.teacher}*\n`;
    msg += `Tanggal: ${formattedDate}\n`;
    msg += `----------------------------------------\n`;
    msg += `📊 Total Santri: ${group.total} | 🟢 Sudah: ${group.sudah.length} | 🔴 Belum: ${group.belum.length}\n\n`;

    if (group.sudah.length > 0) {
      msg += `🟢 *SANTRI SUDAH SETOR (${group.sudah.length}):*\n`;
      group.sudah.forEach((item, idx) => {
        const s = item.student;
        const info = item.setoranInfo;
        const surat = info?.namaSurat1 || 'Setoran';
        const ayat = info?.surat1Dari ? ` (Ayat ${info.surat1Dari}${info.surat1Ke ? '-' + info.surat1Ke : ''})` : '';
        const jam = info?.jamSetoran ? ` [${info.jamSetoran}]` : '';
        msg += `${idx + 1}. ${s.nama} (${s.kelas || '-'}) -> ${surat}${ayat}${jam}\n`;
      });
      msg += `\n`;
    }

    if (group.belum.length > 0) {
      msg += `🔴 *SANTRI BELUM SETOR (${group.belum.length}):*\n`;
      group.belum.forEach((s, idx) => {
        msg += `${idx + 1}. ${s.nama} (${s.kelas || '-'})\n`;
      });
      msg += `\n`;
    }

    msg += `_Data tersinkronisasi otomatis via iCentre At-Tauhid & Mootabaah_`;

    navigator.clipboard.writeText(msg);
    toast({
      title: 'Teks Terbalas!',
      description: `Rekap WA untuk ${group.teacher} berhasil disalin ke clipboard.`,
      variant: 'success'
    });
  };

  // Export Excel
  const handleExportExcel = () => {
    const rows: any[] = [];
    groupedByTeacher.forEach(g => {
      g.sudah.forEach(item => {
        rows.push({
          'Guru Halaqah': g.teacher,
          'Nama Santri': item.student.nama,
          'Kelas': item.student.kelas || '-',
          'Status Setoran': 'SUDAH SETOR',
          'Surah / Ayat': item.setoranInfo?.namaSurat1 ? `${item.setoranInfo.namaSurat1} (Ayat ${item.setoranInfo.surat1Dari || ''}-${item.setoranInfo.surat1Ke || ''})` : '-',
          'Jam Setor': item.setoranInfo?.jamSetoran || '-',
          'Kelancaran': item.setoranInfo?.kelancaran || '-',
          'Kesalahan': item.setoranInfo?.kesalahan ?? '-'
        });
      });
      g.belum.forEach(s => {
        rows.push({
          'Guru Halaqah': g.teacher,
          'Nama Santri': s.nama,
          'Kelas': s.kelas || '-',
          'Status Setoran': 'BELUM SETOR',
          'Surah / Ayat': '-',
          'Jam Setor': '-',
          'Kelancaran': '-',
          'Kesalahan': '-'
        });
      });
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Monitoring Tahfidz');
    XLSX.writeFile(wb, `Monitoring_Setoran_Tahfidz_${selectedDate}.xlsx`);

    toast({
      title: 'Export Berhasil',
      description: 'Laporan Excel monitoring setoran berhasil diunduh.',
      variant: 'success'
    });
  };

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6 font-sans">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-indigo-800 text-white rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-emerald-200 text-xs font-bold uppercase tracking-wider mb-2">
              <Sparkles size={16} className="text-amber-300 animate-pulse" />
              <span>Real-Time Tahfizh Analytics</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white mb-2">
              Monitoring Setoran Tahfizh
            </h1>
            <p className="text-emerald-100 text-xs md:text-sm max-w-xl leading-relaxed">
              Pantau ketercapaian setoran hafalan harian santri per Guru Halaqah secara terintegrasi dengan database Mootabaah.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button
              type="button"
              onClick={() => setBulkModalOpen(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white font-extrabold rounded-2xl text-xs px-4 py-2.5 shadow-lg shadow-purple-600/30 flex items-center gap-2 active:scale-95 transition-all"
              title="Jalankan auto-absen setoran Mootabaah untuk seluruh kelompok halaqah sekaligus"
            >
              <Zap size={14} className="text-amber-300 fill-amber-300 animate-bounce" />
              <span>Auto-Absen Massal ⚡</span>
            </Button>
            <Button
              onClick={loadData}
              disabled={loading}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-md rounded-2xl text-xs font-bold px-4 py-2.5 flex items-center gap-2 active:scale-95 transition-all"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh Data</span>
            </Button>
            <Button
              onClick={handleExportExcel}
              disabled={loading || groupedByTeacher.length === 0}
              className="bg-amber-500 hover:bg-amber-600 text-slate-900 font-extrabold rounded-2xl text-xs px-4 py-2.5 shadow-lg shadow-amber-500/20 flex items-center gap-2 active:scale-95 transition-all"
            >
              <FileSpreadsheet size={14} />
              <span>Export Excel</span>
            </Button>
            {isSuperAdmin && (
              <Button
                onClick={() => setStatsModalOpen(true)}
                className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black rounded-2xl text-xs px-4 py-2.5 shadow-lg shadow-emerald-500/20 flex items-center gap-2 active:scale-95 transition-all"
              >
                <Award size={14} />
                <span>Statistik & PDF Guru</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Control Bar & Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 md:p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Date Picker */}
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">
              Tanggal Setoran
            </label>
            <div className="relative">
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border-slate-200 dark:border-slate-800 font-extrabold text-xs text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          {/* Filter Level */}
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">
              Tingkat / Lembaga
            </label>
            <Select value={selectedLevel} onValueChange={setSelectedLevel}>
              <SelectTrigger className="rounded-xl border-slate-200 font-bold text-xs">
                <SelectValue placeholder="Pilih Tingkat" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tingkat</SelectItem>
                <SelectItem value="sd">SDITA (SD)</SelectItem>
                <SelectItem value="smp">SMPITA (SMP)</SelectItem>
                <SelectItem value="sma">SMAITA (SMA)</SelectItem>
                <SelectItem value="mta">MTA / Tahfizh</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Filter Kelas */}
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">
              Kelas
            </label>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="rounded-xl border-slate-200 font-bold text-xs">
                <SelectValue placeholder="Pilih Kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelas ({classList.length})</SelectItem>
                {classList.map(c => (
                  <SelectItem key={c} value={c}>Kelas {c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Filter Teacher */}
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">
              Guru Halaqah
            </label>
            <Select value={selectedTeacher} onValueChange={setSelectedTeacher}>
              <SelectTrigger className="rounded-xl border-slate-200 font-bold text-xs">
                <SelectValue placeholder="Pilih Guru Halaqah" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Guru ({teacherList.length})</SelectItem>
                {teacherList.map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Search Query */}
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">
              Cari Santri / Guru
            </label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Ketik nama..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 rounded-xl border-slate-200 text-xs font-medium"
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Santri */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-400">Total Santri</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
              <Users size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-800 dark:text-slate-100">{stats.totalAll}</p>
          <p className="text-[10px] text-slate-400 mt-1">Terdaftar dalam filter</p>
        </div>

        {/* Sudah Setor */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-950/50 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-emerald-600">Sudah Setor</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <UserCheck size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{stats.totalSudah}</p>
          <p className="text-[10px] text-emerald-600 font-medium mt-1">{stats.percent}% Ketercapaian</p>
        </div>

        {/* Belum Setor */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-rose-100 dark:border-rose-950/50 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-rose-600">Belum Setor</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center">
              <UserX size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{stats.totalBelum}</p>
          <p className="text-[10px] text-rose-500 font-medium mt-1">Belum ada catatan</p>
        </div>

        {/* Progress Bar overall */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-950/50 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-indigo-600">Persentase</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
              <BookOpen size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-indigo-700 dark:text-indigo-400">{stats.percent}%</p>
          <div className="mt-2 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Content: Grouped Cards per Teacher */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-100 dark:border-slate-800">
          <RefreshCw size={32} className="mx-auto text-emerald-600 animate-spin mb-3" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Menghubungkan & Memuat Data Setoran Mootabaah...</p>
          <p className="text-xs text-slate-400 mt-1">Mohon tunggu sebentar</p>
        </div>
      ) : groupedByTeacher.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-100 dark:border-slate-800 space-y-3">
          <BookOpen size={36} className="mx-auto text-slate-300" />
          <h3 className="font-bold text-slate-700 text-base">Tidak Ada Data Ditemukan</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Tidak ditemukan data santri atau halaqah sesuai dengan tanggal dan kriteria filter yang Anda pilih.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByTeacher.map((group) => {
            const isExpanded = expandedTeacher[group.teacher] ?? true;
            const currentTab = teacherTab[group.teacher] || 'sudah';
            const teacherPercent = group.total > 0 ? Math.round((group.sudah.length / group.total) * 100) : 0;
            const selectedCountInGroup = group.belum.filter(s => selectedUnsubmitted[s.id] !== false).length;

            return (
              <div
                key={group.teacher}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden transition-all"
              >
                {/* Teacher Card Header */}
                <div className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-50/50 via-white to-slate-50/30 dark:from-slate-900 dark:to-slate-900 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-black text-sm flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
                      {group.teacher.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-black text-slate-800 dark:text-slate-100 text-base md:text-lg flex items-center gap-2">
                        {group.teacher}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {group.total} Santri
                        </span>
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          teacherPercent >= 80 ? 'bg-emerald-100 text-emerald-700' :
                          teacherPercent >= 50 ? 'bg-amber-100 text-amber-750' :
                          'bg-rose-100 text-rose-700'
                        }`}>
                          {teacherPercent}% Setor
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions & Stats Pill */}
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      onClick={() => handleCopyWA(group)}
                      size="sm"
                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/60 rounded-xl text-xs font-bold px-3 py-1.5 flex items-center gap-1.5 transition-all"
                    >
                      <Share2 size={13} />
                      <span>Salin WA</span>
                    </Button>
                    <button
                      onClick={() => toggleExpand(group.teacher)}
                      className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 transition-colors"
                    >
                      {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                  </div>
                </div>

                {/* Progress Bar per Teacher */}
                <div className="px-5 py-2 bg-slate-50/40 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        teacherPercent >= 80 ? 'bg-emerald-500' :
                        teacherPercent >= 50 ? 'bg-amber-500' :
                        'bg-rose-500'
                      }`}
                      style={{ width: `${teacherPercent}%` }}
                    />
                  </div>
                </div>

                {/* Card Body - Collapsible */}
                {isExpanded && (
                  <div className="p-4 md:p-5">
                    {/* Toggle Sub-Tabs */}
                    <div className="flex items-center gap-2 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <button
                        onClick={() => setTab(group.teacher, 'sudah')}
                        className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                          currentTab === 'sudah'
                            ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <CheckCircle2 size={14} />
                        <span>Sudah Setor ({group.sudah.length})</span>
                      </button>
                      <button
                        onClick={() => setTab(group.teacher, 'belum')}
                        className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                          currentTab === 'belum'
                            ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <XCircle size={14} />
                        <span>Belum Setor ({group.belum.length})</span>
                      </button>
                    </div>

                    {/* Content View */}
                    {currentTab === 'sudah' ? (
                      group.sudah.length === 0 ? (
                        <div className="p-6 text-center text-slate-400 text-xs italic">
                          Belum ada santri di halaqah ini yang menyetorkan hafalan pada tanggal {selectedDate}.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {group.sudah.map((item, idx) => {
                            const s = item.student;
                            const info = item.setoranInfo;
                            const surat = info?.namaSurat1 || 'Setoran Hafalan';
                            const ayat = (info?.surat1Dari || info?.surat1Ke) ? `Ayat ${info?.surat1Dari || ''} - ${info?.surat1Ke || info?.surat1Dari || ''}` : '';

                            return (
                              <div
                                key={s.id || idx}
                                className="p-3.5 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 flex items-start gap-3"
                              >
                                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                                  ✓
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs truncate">
                                      {s.nama}
                                    </h4>
                                    {s.kelas && (
                                      <span className="text-[9px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md shrink-0">
                                        {s.kelas}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 truncate">
                                    {surat} {ayat && `· ${ayat}`}
                                  </p>
                                  <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1.5">
                                    {info?.jamSetoran && (
                                      <span className="flex items-center gap-1">
                                        <Clock size={11} /> Jam {info.jamSetoran}
                                      </span>
                                    )}
                                    {info?.kelancaran && (
                                      <span className="font-semibold text-slate-600">
                                        Lancar: {info.kelancaran}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      group.belum.length === 0 ? (
                        <div className="p-6 text-center text-emerald-600 text-xs font-bold italic">
                          🎉 MasyaAllah! Seluruh santri di halaqah ini sudah menyetorkan hafalan pada tanggal {selectedDate}.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {/* Batch Action Toolbar */}
                          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-rose-50/60 dark:bg-rose-950/20 rounded-xl border border-rose-100 dark:border-rose-900/30">
                            <div className="flex items-center gap-2">
                              <Button
                                onClick={() => selectAllUnsubmittedTeacher(group.belum)}
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] font-bold bg-white text-rose-700 border-rose-200 hover:bg-rose-100 rounded-lg shadow-sm"
                              >
                                ✓ Pilih Semua ({group.belum.length})
                              </Button>
                              <Button
                                onClick={() => deselectAllUnsubmittedTeacher(group.belum)}
                                size="sm"
                                className={`h-7 text-[11px] font-bold rounded-lg transition-all ${
                                  selectedCountInGroup > 0
                                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300/60 shadow-sm'
                                    : 'bg-slate-100 text-slate-400 opacity-60'
                                }`}
                              >
                                ✗ Batal Pilih ({selectedCountInGroup})
                              </Button>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                onClick={() => handleCopyWABatchUnsubmitted(group)}
                                size="sm"
                                className="h-7 text-[11px] font-extrabold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1.5 shadow-sm shadow-rose-600/20 active:scale-95 transition-all"
                              >
                                <MessageCircle size={12} />
                                <span>📲 WA Ortu ({selectedCountInGroup})</span>
                              </Button>
                              <Button
                                onClick={() => handleCopyWAForTeacher(group)}
                                size="sm"
                                className="h-7 text-[11px] font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 active:scale-95 transition-all"
                              >
                                <Share2 size={12} />
                                <span>👨‍🏫 WA Guru (Kabid Tahfizh)</span>
                              </Button>
                            </div>
                          </div>

                          {/* Student Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                            {group.belum.map((s, idx) => {
                              const isChecked = selectedUnsubmitted[s.id] !== false;
                              return (
                                <div
                                  key={s.id || idx}
                                  onClick={() => toggleSelectUnsubmitted(s.id)}
                                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                                    isChecked
                                      ? 'bg-rose-50/90 border-rose-300 dark:bg-rose-950/30 dark:border-rose-800 shadow-sm'
                                      : 'bg-slate-50/50 border-slate-200 dark:bg-slate-900 dark:border-slate-800 opacity-60'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => {}}
                                      className="w-4 h-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                        {s.nama}
                                      </p>
                                      <p className="text-[10px] text-slate-400">{s.kelas ? `Kelas ${s.kelas}` : 'Tanpa Kelas'}</p>
                                    </div>
                                  </div>
                                  <span className="text-[9px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md shrink-0">
                                    Belum Setor
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Statistik & Cetak PDF Guru Tahfizh */}
      <TahfizhTeacherStatsModal
        open={statsModalOpen}
        onOpenChange={setStatsModalOpen}
      />

      {/* Modal Auto-Absen Massal Seluruh Halaqah */}
      <BulkAutoAbsenModal
        open={bulkModalOpen}
        onOpenChange={setBulkModalOpen}
        students={students}
        defaultDate={selectedDate}
        onSuccess={() => {
          loadData();
        }}
      />
    </div>
  );
}
