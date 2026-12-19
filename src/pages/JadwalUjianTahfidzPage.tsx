import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useStudentData, isSameTeacher, stripTeacherPrefix } from '@/hooks/useStudentData';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { useAuth } from '@/contexts/AuthContext';
import { useMenuPermissions } from '@/hooks/useMenuPermissions';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import {
  CalendarDays,
  Users,
  Building2,
  Sparkles,
  Printer,
  FileSpreadsheet,
  Share2,
  Save,
  Plus,
  Trash2,
  Edit,
  Copy,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  ChevronRight,
  ArrowUpDown,
  BookOpen,
  Shield,
  Layers,
  History,
  Check,
  X,
  Clock,
  ArrowRight,
  UserCheck,
  Wand2,
  Filter,
  UserCog,
  Upload,
  UserPlus,
  Power,
  FileDown
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  JadwalUjianTahfidz,
  JadwalRoomConfig,
  JadwalEntry,
  MasterExamStaffItem,
  DEFAULT_KURIKULUM_TARGET,
  getKurikulumTargetMap,
  saveJadwalUjian,
  getJadwalUjianList,
  getJadwalUjianById,
  deleteJadwalUjian,
  getMasterPengujiList,
  saveMasterPenguji,
  deleteMasterPenguji,
  getMasterPengawasList,
  saveMasterPengawas,
  deleteMasterPengawas,
  cleanDuplicatePengawas,
  cleanDuplicatePenguji,
  generateSmartSchedule,
  exportJadwalToExcel,
  exportJadwalToPdf,
  generateWhatsAppBroadcastText,
} from '@/services/jadwalUjianTahfidzService';
import { cn } from '@/lib/utils';

// Format tanggal bahasa Indonesia (contoh: Selasa, 1 September 2026)
const formatIndonesianDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day)) return dateStr;
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
};

function JadwalUjianTahfidzContent() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { displayName } = useAuth();
  const { students = [], loading: loadingStudents } = useStudentData();
  const { authorizedStaffList = [], loadingAuthorizedStaff } = useAuthorizedStaff();

  // Active Tab: 'pengaturan' | 'hasil' | 'cetak' | 'arsip'
  const [activeTab, setActiveTab] = useState<'pengaturan' | 'hasil' | 'cetak' | 'arsip'>('pengaturan');
  // Sub Tab dalam Pengaturan: 'atur-jadwal' | 'atur-petugas'
  const [pengaturanSubTab, setPengaturanSubTab] = useState<'atur-jadwal' | 'atur-petugas'>('atur-jadwal');

  // Generator Setup State
  const initialDate = new Date().toISOString().split('T')[0];
  const [selectedLembaga, setSelectedLembaga] = useState<string>('SMPITA');
  const [selectedKelasList, setSelectedKelasList] = useState<string[]>([]);
  const [semester, setSemester] = useState<string>('PAS 2');
  const [tanggal, setTanggal] = useState<string>(initialDate);
  const [sesiNumber, setSesiNumber] = useState<string>('SESI 1');
  const [title, setTitle] = useState<string>('Jadwal Ujian Tahfizh PAS 2');
  const [sesiName, setSesiName] = useState<string>(`${formatIndonesianDate(initialDate)} - SESI 1`);
  const [isCustomHeader, setIsCustomHeader] = useState<boolean>(false);
  const [academicYear, setAcademicYear] = useState<string>('2025/2026');
  const [slotsPerPenguji, setSlotsPerPenguji] = useState<number>(6);

  // Kurikulum Custom Map
  const [customKurikulum, setCustomKurikulum] = useState<Record<string, string>>({ ...DEFAULT_KURIKULUM_TARGET });

  // Ruangan & Pengawas & Penguji Setup
  const [rooms, setRooms] = useState<JadwalRoomConfig[]>([
    {
      id: 'room-1',
      roomName: '7B / 7A',
      pengawas: '',
      penguji: [],
    },
    {
      id: 'room-2',
      roomName: '8A / 9A',
      pengawas: '',
      penguji: [],
    },
  ]);

  // Active Schedule State (Working Draft)
  const [currentJadwal, setCurrentJadwal] = useState<JadwalUjianTahfidz | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // History State
  const [savedSchedules, setSavedSchedules] = useState<JadwalUjianTahfidz[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [searchHistoryQuery, setSearchHistoryQuery] = useState('');

  // Master Data State
  const [masterPengujiList, setMasterPengujiList] = useState<MasterExamStaffItem[]>([]);
  const [masterPengawasList, setMasterPengawasList] = useState<MasterExamStaffItem[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(false);
  const [masterSubTab, setMasterSubTab] = useState<'penguji' | 'pengawas'>('penguji');
  const [searchMasterQuery, setSearchMasterQuery] = useState('');
  const [filterMasterLembaga, setFilterMasterLembaga] = useState<string>('ALL');

  // Master Add/Edit Modal
  const [showMasterModal, setShowMasterModal] = useState(false);
  const [masterModalType, setMasterModalType] = useState<'penguji' | 'pengawas'>('penguji');
  const [editingMasterId, setEditingMasterId] = useState<string | null>(null);
  const [masterInputMode, setMasterInputMode] = useState<'dropdown' | 'manual'>('dropdown');
  const [masterForm, setMasterForm] = useState<{
    nama: string;
    lembaga: string;
    keterangan: string;
    isActive: boolean;
  }>({
    nama: '',
    lembaga: 'ALL',
    keterangan: '',
    isActive: true,
  });

  // Manual Add Student Modal State
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [newStudentEntry, setNewStudentEntry] = useState<{
    studentName: string;
    studentClass: string;
    halaqahTeacher: string;
    penguji: string;
    room: string;
    pengawas: string;
    kurikulumTarget: string;
  }>({
    studentName: '',
    studentClass: '',
    halaqahTeacher: '',
    penguji: '',
    room: '',
    pengawas: '',
    kurikulumTarget: '',
  });

  // Edit Single Entry Modal
  const [editingEntry, setEditingEntry] = useState<JadwalEntry | null>(null);

  // Search filters for popovers
  const [pengujiSearchQuery, setPengujiSearchQuery] = useState('');
  const [pengawasSearchQuery, setPengawasSearchQuery] = useState('');

  // Helper Pengawas parsing
  const getPengawasArray = useCallback((pengawasStr?: string): string[] => {
    if (!pengawasStr) return [];
    return pengawasStr.split(/\s*&\s*|\s*,\s*/).map(s => s.trim()).filter(Boolean);
  }, []);

  const handleTogglePengawasInRoom = useCallback((roomId: string, pengawasName: string) => {
    setRooms(prev => prev.map(r => {
      if (r.id !== roomId) return r;
      const curList = getPengawasArray(r.pengawas);
      const exists = curList.some(p => p.toLowerCase() === pengawasName.toLowerCase());
      const newList = exists 
        ? curList.filter(p => p.toLowerCase() !== pengawasName.toLowerCase())
        : [...curList, pengawasName];
      return {
        ...r,
        pengawas: newList.join(' & '),
      };
    }));
  }, [getPengawasArray]);

  const handleRemovePengawasFromRoom = useCallback((roomId: string, pengawasName: string) => {
    setRooms(prev => prev.map(r => {
      if (r.id !== roomId) return r;
      const curList = getPengawasArray(r.pengawas);
      const newList = curList.filter(p => p.toLowerCase() !== pengawasName.toLowerCase());
      return {
        ...r,
        pengawas: newList.join(' & '),
      };
    }));
  }, [getPengawasArray]);

  // Helper check: Is staff/guru belonging to SDITA
  const isSditaStaff = useCallback((s: any): boolean => {
    const inst = (s.institution || s.assignedLembaga || s.dutyLocation || '').toUpperCase();
    const pos = (s.position || '').toUpperCase();
    return inst === 'SDITA' || inst === 'SD' || pos.includes('SDITA') || pos.includes('SD ');
  }, []);

  const cleanExaminerName = useCallback((name: string): string => {
    if (!name) return '';
    return stripTeacherPrefix(name)
      .replace(/[,.]?\s*[a-z]{1,5}\.(pd|kom|md|pdi|ag|si|s|h|sos|t|hum|e|m)\.?/gi, '')
      .trim();
  }, []);

  // Fetch Master Data on Mount
  const fetchMasterData = useCallback(async () => {
    setLoadingMaster(true);
    try {
      const [penguji, pengawas] = await Promise.all([
        getMasterPengujiList(),
        getMasterPengawasList(),
      ]);
      setMasterPengujiList(penguji);
      setMasterPengawasList(pengawas);
    } catch (err: any) {
      console.error('Error fetching master exam data:', err);
    } finally {
      setLoadingMaster(false);
    }
  }, []);

  useEffect(() => {
    fetchMasterData();
  }, [fetchMasterData]);

  // Filter Guru Tahfizh (Penguji) - Use Master if available, fallback to staff
  const guruTahfizhList = useMemo(() => {
    const activeMaster = masterPengujiList.filter(p => p.isActive);
    if (activeMaster.length > 0) {
      const filtered = activeMaster.filter(p => {
        if (!p.lembaga || p.lembaga === 'ALL' || selectedLembaga === 'ALL') return true;
        return p.lembaga.toUpperCase() === selectedLembaga.toUpperCase();
      });
      return (filtered.length > 0 ? filtered : activeMaster)
        .map(p => p.nama)
        .sort((a, b) => a.localeCompare(b));
    }

    // Fallback: Dari data staf & santri
    const list: string[] = [];
    const seen = new Set<string>();

    (authorizedStaffList || []).forEach(s => {
      if (isSditaStaff(s)) return;
      const rawName = (s.name || '').trim();
      const pos = (s.position || '').toLowerCase();
      const role = (s.role || '').toLowerCase();
      if (!rawName) return;

      const lowerName = rawName.toLowerCase();
      if (lowerName.includes('tes') || lowerName.includes('test') || lowerName.includes('trial')) return;

      const isTahfizh =
        pos.includes('tahfizh') ||
        pos.includes('tahfidz') ||
        pos.includes('tahfiz') ||
        pos.includes('halaqah') ||
        pos.includes('musyrif') ||
        role === 'guru_tahfidz' ||
        role === 'guru_tahfizh' ||
        punyaPenugasanHalaqah(s);

      if (isTahfizh) {
        const clean = cleanExaminerName(rawName);
        if (clean && !seen.has(clean.toLowerCase())) {
          seen.add(clean.toLowerCase());
          list.push(clean);
        }
      }
    });

    (students || []).forEach(st => {
      const stLembaga = (st.lembaga || st.tingkat || '').toUpperCase();
      if (stLembaga === 'SDITA' || stLembaga === 'SD') return;

      const g = (st.guruHalaqah || '').trim();
      const clean = cleanExaminerName(g);
      const lower = clean.toLowerCase();
      if (clean && !lower.includes('tes') && !lower.includes('test') && !seen.has(lower)) {
        seen.add(lower);
        list.push(clean);
      }
    });

    return list.sort((a, b) => a.localeCompare(b));
  }, [masterPengujiList, selectedLembaga, authorizedStaffList, students, isSditaStaff, cleanExaminerName]);

  // Filter Guru / Wali Kelas (Pengawas) - Use Master if available, fallback to staff
  const waliKelasAndGuruList = useMemo(() => {
    const activeMaster = masterPengawasList.filter(p => p.isActive);
    if (activeMaster.length > 0) {
      const filtered = activeMaster.filter(p => {
        if (!p.lembaga || p.lembaga === 'ALL' || selectedLembaga === 'ALL') return true;
        return p.lembaga.toUpperCase() === selectedLembaga.toUpperCase();
      });
      return (filtered.length > 0 ? filtered : activeMaster)
        .map(p => p.nama)
        .sort((a, b) => a.localeCompare(b));
    }

    // Fallback
    const list: string[] = [];
    const seen = new Set<string>();

    (authorizedStaffList || []).forEach(s => {
      if (isSditaStaff(s)) return;
      const rawName = (s.name || '').trim();
      if (!rawName) return;
      const lower = rawName.toLowerCase();
      if (lower.includes('tes') || lower.includes('test') || lower.includes('trial')) return;

      const clean = stripTeacherPrefix(rawName);
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    });

    return list.sort((a, b) => a.localeCompare(b));
  }, [masterPengawasList, selectedLembaga, authorizedStaffList, isSditaStaff]);

  // Daftar Kelas yang Tersedia sesuai Lembaga Terpilih
  const availableClasses = useMemo(() => {
    const setClasses = new Set<string>();
    (students || []).forEach(s => {
      const stLembaga = (s.lembaga || s.tingkat || '').toUpperCase();
      if (selectedLembaga === 'ALL' || stLembaga === selectedLembaga.toUpperCase()) {
        if (s.kelas) setClasses.add(s.kelas.trim());
      }
    });
    return Array.from(setClasses).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [students, selectedLembaga]);

  // Inisialisasi pilihan kelas saat lembaga berubah
  useEffect(() => {
    setSelectedKelasList(availableClasses);
  }, [availableClasses]);

  // Santri yang Terpilih untuk Dijadwalkan
  const candidateStudents = useMemo(() => {
    return (students || []).filter(s => {
      const stLembaga = (s.lembaga || s.tingkat || '').toUpperCase();
      const matchLembaga = selectedLembaga === 'ALL' || stLembaga === selectedLembaga.toUpperCase();
      const matchKelas = selectedKelasList.length === 0 || selectedKelasList.includes((s.kelas || '').trim());
      return matchLembaga && matchKelas;
    });
  }, [students, selectedLembaga, selectedKelasList]);

  // Guru Halaqah dari Santri yang Sedang Terpilih
  const activeHalaqahTeachersInCandidate = useMemo(() => {
    const setTeachers = new Set<string>();
    candidateStudents.forEach(s => {
      const g = cleanExaminerName(s.guruHalaqah || '');
      if (g && g !== '-') setTeachers.add(g);
    });
    return Array.from(setTeachers).sort();
  }, [candidateStudents, cleanExaminerName]);

  // Load Saved Schedules from RTDB
  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const list = await getJadwalUjianList();
      setSavedSchedules(list);
    } catch (err: any) {
      toast({
        title: 'Gagal memuat riwayat',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setLoadingHistory(false);
    }
  }, [toast]);

  useEffect(() => {
    if (activeTab === 'arsip') {
      fetchHistory();
    }
  }, [activeTab, fetchHistory]);

  // Handler: Ganti Tanggal Pelaksanaan
  const handleDateChange = (newDate: string) => {
    setTanggal(newDate);
    if (!isCustomHeader) {
      setSesiName(`${formatIndonesianDate(newDate)} - ${sesiNumber}`);
    }
  };

  // Handler: Ganti Sesi
  const handleSesiChange = (newSesi: string) => {
    setSesiNumber(newSesi);
    if (!isCustomHeader) {
      setSesiName(`${formatIndonesianDate(tanggal)} - ${newSesi}`);
    }
  };

  // Handler: Ganti Semester & Sinkronkan Target Kurikulum
  const handleSemesterChange = (newSem: string) => {
    setSemester(newSem);
    const newMap = getKurikulumTargetMap(newSem);
    setCustomKurikulum(newMap);
    if (!isCustomHeader) {
      setTitle(`Jadwal Ujian Tahfizh ${newSem}`);
    }
    toast({
      title: `Target Kurikulum Diperbarui (${newSem})`,
      description: `Target kurikulum santri otomatis disesuaikan untuk ${newSem}.`,
    });
  };

  // Handler: Reset Semua Target Kurikulum Kelas ke Default
  const handleResetAllKurikulum = () => {
    const defaultMap = getKurikulumTargetMap(semester);
    setCustomKurikulum({ ...defaultMap });
    toast({
      title: 'Target Kurikulum Direset',
      description: `Target kurikulum untuk semua kelas dikembalikan ke default ${semester}.`,
    });
  };

  // Handler: Tambah Ruangan Baru
  const handleAddRoom = () => {
    const newRoomNumber = rooms.length + 1;
    setRooms([
      ...rooms,
      {
        id: `room-${Date.now()}`,
        roomName: `Ruang ${newRoomNumber}`,
        pengawas: '',
        penguji: [],
      },
    ]);
  };

  // Handler: Preset Format 4 Ruangan Standar
  const handleApplyPresetRooms = () => {
    setRooms([
      {
        id: 'room-1',
        roomName: '7B / 7A',
        pengawas: '',
        penguji: [],
      },
      {
        id: 'room-2',
        roomName: '8A / 9A',
        pengawas: '',
        penguji: [],
      },
      {
        id: 'room-3',
        roomName: '8B / Kantor Mudir',
        pengawas: '',
        penguji: [],
      },
      {
        id: 'room-4',
        roomName: '8A / Kantor Mudir',
        pengawas: '',
        penguji: [],
      },
    ]);
    toast({
      title: 'Template Ruangan Diterapkan',
      description: '4 Ruangan standar telah disiapkan. Silakan pilih pengawas dari daftar staf.',
    });
  };

  // Handler: Auto-Distribute Penguji dari Daftar Master Penguji Aktif
  const handleAutoDistributePenguji = () => {
    // 1. Selalu gunakan daftar Penguji yang Aktif (guruTahfizhList membaca status isActive = true dari Master)
    const teachersToDistribute = guruTahfizhList.length > 0 
      ? guruTahfizhList 
      : activeHalaqahTeachersInCandidate;

    if (teachersToDistribute.length === 0) {
      toast({
        title: 'Tidak ada penguji aktif',
        description: 'Pastikan ada penguji yang berstatus Aktif di tab Kelola Penguji & Pengawas.',
        variant: 'destructive',
      });
      return;
    }

    const roomCount = rooms.length || 1;
    const newRooms = rooms.map(r => ({ ...r, penguji: [] as string[] }));

    teachersToDistribute.forEach((teacher, idx) => {
      const targetRoomIdx = idx % roomCount;
      newRooms[targetRoomIdx].penguji.push(teacher);
    });

    setRooms(newRooms);
    toast({
      title: '⚡ Penguji Otomatis Terbagi!',
      description: `${teachersToDistribute.length} Penguji Aktif dari Master berhasil didistribusikan merata ke ${roomCount} ruangan.`,
    });
  };

  // Handler: Hapus Ruangan
  const handleRemoveRoom = (roomId: string) => {
    if (rooms.length <= 1) {
      toast({
        title: 'Peringatan',
        description: 'Minimal harus ada 1 ruangan ujian.',
        variant: 'destructive',
      });
      return;
    }
    setRooms(rooms.filter(r => r.id !== roomId));
  };

  // Handler: Update Ruangan
  const handleUpdateRoom = (roomId: string, field: keyof JadwalRoomConfig, value: any) => {
    setRooms(rooms.map(r => (r.id === roomId ? { ...r, [field]: value } : r)));
  };

  // Handler: Toggle Penguji di Ruangan
  const handleTogglePengujiInRoom = (roomId: string, pengujiName: string) => {
    setRooms(rooms.map(r => {
      if (r.id !== roomId) return r;
      const exists = r.penguji.includes(pengujiName);
      return {
        ...r,
        penguji: exists ? r.penguji.filter(p => p !== pengujiName) : [...r.penguji, pengujiName],
      };
    }));
  };

  // Handler: Remove Single Penguji Chip
  const handleRemovePengujiFromRoom = (roomId: string, pengujiName: string) => {
    setRooms(rooms.map(r => {
      if (r.id !== roomId) return r;
      return {
        ...r,
        penguji: r.penguji.filter(p => p !== pengujiName),
      };
    }));
  };

  // Handler: Generate Smart Schedule (Silang Penguji Guarantee)
  const handleGenerateSchedule = () => {
    try {
      if (candidateStudents.length === 0) {
        toast({
          title: 'Tidak ada santri terpilih',
          description: 'Pilih minimal satu kelas atau lembaga dengan santri aktif.',
          variant: 'destructive',
        });
        return;
      }

      const totalPengujiCount = rooms.reduce((acc, r) => acc + r.penguji.length, 0);
      if (totalPengujiCount === 0) {
        toast({
          title: 'Penguji belum dipilih',
          description: 'Tentukan minimal satu Asatidzah Penguji pada konfigurasi ruangan atau klik "Distribusi Otomatis".',
          variant: 'destructive',
        });
        return;
      }

      const entries = generateSmartSchedule({
        students: candidateStudents,
        rooms,
        kurikulumMap: customKurikulum,
        defaultKurikulum: 'Kurikulum Standar',
        targetSlotsPerPenguji: slotsPerPenguji,
      });

      const newJadwal: JadwalUjianTahfidz = {
        id: currentJadwal?.id || `jadwal_${Date.now()}`,
        title,
        tanggal,
        sesiName,
        lembaga: selectedLembaga,
        semester,
        academicYear,
        rooms,
        entries,
        createdAt: currentJadwal?.createdAt || Date.now(),
        updatedAt: Date.now(),
        createdBy: displayName || 'Admin',
      };

      setCurrentJadwal(newJadwal);
      setActiveTab('hasil');

      toast({
        title: '✨ Jadwal Berhasil Dibuat!',
        description: `Berhasil mendistribusikan ${entries.length} santri ke ${totalPengujiCount} penguji secara silang halaqah.`,
      });
    } catch (err: any) {
      toast({
        title: 'Gagal membuat jadwal',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  // Handler: Simpan Jadwal ke Database
  const handleSaveToDatabase = async () => {
    if (!currentJadwal) return;
    setIsSaving(true);
    try {
      const savedId = await saveJadwalUjian(currentJadwal);
      setCurrentJadwal({ ...currentJadwal, id: savedId });
      toast({
        title: '💾 Jadwal Tersimpan!',
        description: 'Jadwal ujian tahfizh berhasil disimpan ke cloud database.',
      });
    } catch (err: any) {
      toast({
        title: 'Gagal Menyimpan',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Handler: Update Entry in Editor
  const handleUpdateEntry = (entryId: string, updates: Partial<JadwalEntry>) => {
    if (!currentJadwal) return;
    const updatedEntries = currentJadwal.entries.map(e => (e.id === entryId ? { ...e, ...updates } : e));
    setCurrentJadwal({
      ...currentJadwal,
      entries: updatedEntries,
      updatedAt: Date.now(),
    });
  };

  // Handler: Delete Entry
  const handleDeleteEntry = (entryId: string) => {
    if (!currentJadwal) return;
    const updatedEntries = currentJadwal.entries.filter(e => e.id !== entryId);
    setCurrentJadwal({
      ...currentJadwal,
      entries: updatedEntries,
      updatedAt: Date.now(),
    });
  };

  // Handler: Re-index Entries
  const handleReindexNumbers = () => {
    if (!currentJadwal) return;
    const pengujiCounts: Record<string, number> = {};
    const reindexed = currentJadwal.entries.map(e => {
      pengujiCounts[e.penguji] = (pengujiCounts[e.penguji] || 0) + 1;
      return {
        ...e,
        no: pengujiCounts[e.penguji],
      };
    });
    setCurrentJadwal({ ...currentJadwal, entries: reindexed });
    toast({ title: 'Nomor Urut Dirapikan', description: 'Nomor urut santri per penguji telah di-reindex.' });
  };

  // Handler: Copy WhatsApp Broadcast Text
  const handleCopyWhatsApp = () => {
    if (!currentJadwal) return;
    const text = generateWhatsAppBroadcastText(currentJadwal);
    navigator.clipboard.writeText(text);
    toast({
      title: 'Teks WhatsApp Disalin!',
      description: 'Format jadwal siap ditempel ke grup WhatsApp Asatidzah / Santri.',
    });
  };

  // Handler: Buka Jadwal dari Riwayat
  const handleLoadSchedule = (item: JadwalUjianTahfidz) => {
    setCurrentJadwal(item);
    setTitle(item.title);
    setTanggal(item.tanggal);
    setSesiName(item.sesiName);
    setSelectedLembaga(item.lembaga);
    setSemester(item.semester);
    setAcademicYear(item.academicYear);
    setRooms(item.rooms || []);
    setActiveTab('hasil');
    toast({
      title: 'Jadwal Dibuka',
      description: `Menampilkan jadwal ${item.title} (${item.sesiName})`,
    });
  };

  // Handler: Duplikasi Jadwal (misal untuk Sesi 2)
  const handleDuplicateSchedule = (item: JadwalUjianTahfidz) => {
    const cloned: JadwalUjianTahfidz = {
      ...item,
      id: `jadwal_${Date.now()}`,
      sesiName: `${item.sesiName} (Salinan)`,
      title: `${item.title}`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setCurrentJadwal(cloned);
    setActiveTab('hasil');
    toast({
      title: 'Jadwal Diduplikasi',
      description: 'Silakan sesuaikan sesi dan daftar santri/penguji lalu simpan.',
    });
  };

  // Handler: Hapus Jadwal dari Riwayat
  const handleDeleteSchedule = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus jadwal ujian ini?',
      description: 'Riwayat jadwal ujian akan dihapus permanen.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteJadwalUjian(id);
      setSavedSchedules(savedSchedules.filter(s => s.id !== id));
      if (currentJadwal?.id === id) setCurrentJadwal(null);
      toast({ title: 'Jadwal Dihapus' });
    } catch (err: any) {
      toast({ title: 'Gagal Menghapus', description: err.message, variant: 'destructive' });
    }
  };

  // ==========================================
  // MASTER PENGUJI & PENGAWAS HANDLERS
  // ==========================================
  const handleOpenAddMaster = (type: 'penguji' | 'pengawas') => {
    setMasterModalType(type);
    setEditingMasterId(null);
    setMasterInputMode('dropdown');
    setMasterForm({
      nama: '',
      lembaga: selectedLembaga === 'ALL' ? 'SMPITA' : selectedLembaga,
      keterangan: type === 'penguji' ? 'Guru Tahfizh' : 'Guru / Wali Kelas',
      isActive: true,
    });
    setShowMasterModal(true);
  };

  const handleOpenEditMaster = (item: MasterExamStaffItem) => {
    setMasterModalType(item.roleType);
    setEditingMasterId(item.id);
    setMasterInputMode('manual');
    setMasterForm({
      nama: item.nama,
      lembaga: item.lembaga || 'ALL',
      keterangan: item.keterangan || '',
      isActive: item.isActive,
    });
    setShowMasterModal(true);
  };

  const handleSaveMasterItem = async () => {
    if (!masterForm.nama.trim()) {
      toast({ title: 'Nama wajib diisi', variant: 'destructive' });
      return;
    }
    try {
      const cleanName = cleanExaminerName(masterForm.nama);
      if (masterModalType === 'penguji') {
        await saveMasterPenguji({
          id: editingMasterId || undefined,
          nama: cleanName,
          lembaga: masterForm.lembaga,
          keterangan: masterForm.keterangan,
          isActive: masterForm.isActive,
        });
      } else {
        await saveMasterPengawas({
          id: editingMasterId || undefined,
          nama: cleanName,
          lembaga: masterForm.lembaga,
          keterangan: masterForm.keterangan,
          isActive: masterForm.isActive,
        });
      }
      await fetchMasterData();
      setShowMasterModal(false);
      toast({
        title: `${masterModalType === 'penguji' ? 'Penguji' : 'Pengawas'} Disimpan`,
        description: `${cleanName} berhasil disimpan ke daftar master.`,
      });
    } catch (err: any) {
      toast({ title: 'Gagal Menyimpan', description: err.message, variant: 'destructive' });
    }
  };

  const handleDeleteMasterItem = async (id: string, type: 'penguji' | 'pengawas') => {
    const ok = await confirm({
      title: `Hapus ${type === 'penguji' ? 'penguji' : 'pengawas'} ini?`,
      description: 'Data akan dihapus dari daftar master ujian.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      if (type === 'penguji') {
        await deleteMasterPenguji(id);
      } else {
        await deleteMasterPengawas(id);
      }
      await fetchMasterData();
      toast({ title: 'Data Dihapus' });
    } catch (err: any) {
      toast({ title: 'Gagal Menghapus', description: err.message, variant: 'destructive' });
    }
  };

  const handleToggleMasterActive = async (item: MasterExamStaffItem) => {
    try {
      if (item.roleType === 'penguji') {
        await saveMasterPenguji({ ...item, isActive: !item.isActive });
      } else {
        await saveMasterPengawas({ ...item, isActive: !item.isActive });
      }
      await fetchMasterData();
    } catch (err: any) {
      toast({ title: 'Gagal mengubah status', description: err.message, variant: 'destructive' });
    }
  };

  // Bulk Import Master Penguji from active non-SDITA teachers
  const handleBulkImportPenguji = async () => {
    const listToImport = guruTahfizhList;
    if (listToImport.length === 0) {
      toast({ title: 'Tidak ada data penguji ditemukan dari database staf', variant: 'destructive' });
      return;
    }
    
    let added = 0;
    let skipped = 0;
    
    try {
      for (const name of listToImport) {
        const existing = masterPengujiList.find(p => p.nama.toLowerCase() === name.toLowerCase());
        if (!existing) {
          try {
            await saveMasterPenguji({
              nama: name,
              lembaga: 'ALL',
              keterangan: 'Guru Tahfizh Aktif',
              isActive: true,
            });
            added++;
          } catch (err: any) {
            // Skip jika duplikat (dari validasi di service)
            if (err.message.includes('sudah ada')) {
              skipped++;
            } else {
              throw err;
            }
          }
        } else {
          skipped++;
        }
      }
      await fetchMasterData();
      toast({
        title: '⚡ Sinkronisasi Penguji Berhasil',
        description: `${added} penguji ditambahkan, ${skipped} dilewati (sudah ada).`,
      });
    } catch (err: any) {
      toast({ title: 'Gagal Sinkronisasi', description: err.message, variant: 'destructive' });
    }
  };

  // Handler: Clean Duplicate Penguji
  const handleCleanDuplicatePenguji = async () => {
    const ok = await confirm({
      title: 'Bersihkan duplikat penguji?',
      description: 'Hanya satu entri per nama yang dipertahankan.',
      confirmLabel: 'Bersihkan',
    });
    if (!ok) return;
    try {
      const result = await cleanDuplicatePenguji();
      await fetchMasterData();
      toast({
        title: '🧹 Pembersihan Berhasil',
        description: `${result.removed} duplikat dihapus, ${result.kept} penguji unik dipertahankan.`,
      });
    } catch (err: any) {
      toast({ title: 'Gagal Membersihkan', description: err.message, variant: 'destructive' });
    }
  };

  // Handler: Clean Duplicate Pengawas
  const handleCleanDuplicatePengawas = async () => {
    const ok = await confirm({
      title: 'Bersihkan duplikat pengawas?',
      description: 'Hanya satu entri per nama yang dipertahankan.',
      confirmLabel: 'Bersihkan',
    });
    if (!ok) return;
    try {
      const result = await cleanDuplicatePengawas();
      await fetchMasterData();
      toast({
        title: '🧹 Pembersihan Berhasil',
        description: `${result.removed} duplikat dihapus, ${result.kept} pengawas unik dipertahankan.`,
      });
    } catch (err: any) {
      toast({ title: 'Gagal Membersihkan', description: err.message, variant: 'destructive' });
    }
  };

  // Bulk Import Master Pengawas from active non-SDITA staff
  const handleBulkImportPengawas = async () => {
    const listToImport = waliKelasAndGuruList;
    if (listToImport.length === 0) {
      toast({ title: 'Tidak ada data pengawas ditemukan dari database staf', variant: 'destructive' });
      return;
    }
    
    let added = 0;
    let skipped = 0;
    
    try {
      for (const name of listToImport) {
        const existing = masterPengawasList.find(p => p.nama.toLowerCase() === name.toLowerCase());
        if (!existing) {
          try {
            await saveMasterPengawas({
              nama: name,
              lembaga: 'ALL',
              keterangan: 'Guru / Wali Kelas',
              isActive: true,
            });
            added++;
          } catch (err: any) {
            // Skip jika duplikat (dari validasi di service)
            if (err.message.includes('sudah ada')) {
              skipped++;
            } else {
              throw err;
            }
          }
        } else {
          skipped++;
        }
      }
      await fetchMasterData();
      toast({
        title: '⚡ Sinkronisasi Pengawas Berhasil',
        description: `${added} pengawas ditambahkan, ${skipped} dilewati (sudah ada).`,
      });
    } catch (err: any) {
      toast({ title: 'Gagal Sinkronisasi', description: err.message, variant: 'destructive' });
    }
  };

  // Perhitungan Validasi Silang Penguji
  const conflictCount = useMemo(() => {
    if (!currentJadwal) return 0;
    return currentJadwal.entries.filter(e => isSameTeacher(e.penguji, e.halaqahTeacher)).length;
  }, [currentJadwal]);

  // Filter penguji list for search in popover
  const filteredGuruTahfizhList = useMemo(() => {
    const q = pengujiSearchQuery.toLowerCase().trim();
    if (!q) return guruTahfizhList;
    return guruTahfizhList.filter(name => name.toLowerCase().includes(q));
  }, [guruTahfizhList, pengujiSearchQuery]);

  // Filter pengawas list for search in popover
  const filteredWaliKelasAndGuruList = useMemo(() => {
    const q = pengawasSearchQuery.toLowerCase().trim();
    if (!q) return waliKelasAndGuruList;
    return waliKelasAndGuruList.filter(name => name.toLowerCase().includes(q));
  }, [waliKelasAndGuruList, pengawasSearchQuery]);

  return (
    <div className="pb-24">
      {/* Top Banner Header */}
      <div className="bg-white dark:bg-card border-b border-border dark:border-border sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-primary/10 text-primary dark:text-primary rounded-2xl border border-primary/20">
                <CalendarDays className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-foreground dark:text-white tracking-tight flex items-center gap-2">
                  Pembuat Jadwal Ujian Tahfizh
                  <Badge variant="outline" className="bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary border-primary/30 text-xs">
                    Smart Silang Penguji
                  </Badge>
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground dark:text-muted-foreground">
                  Otomatisasi jadwal ujian tahfizh santri dengan pembagian silang halaqah, ruang & pengawas.
                </p>
              </div>
            </div>

            {/* Main Tabs Navigation - 4 Tabs Standard */}
            <div className="flex w-full items-center gap-1 overflow-x-auto overflow-y-hidden rounded-xl bg-muted/60 p-1">
              {/* Tab 1: Pengaturan */}
              <button
                onClick={() => setActiveTab('pengaturan')}
                className={cn(
                  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 h-8 text-xs font-bold text-muted-foreground transition-colors',
                  activeTab === 'pengaturan'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'hover:text-foreground'
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>1. Pengaturan</span>
              </button>

              {/* Tab 2: Hasil Jadwal */}
              <button
                onClick={() => {
                  if (!currentJadwal) {
                    toast({ title: 'Buat atau buka jadwal terlebih dahulu', variant: 'destructive' });
                    return;
                  }
                  setActiveTab('hasil');
                }}
                className={cn(
                  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 h-8 text-xs font-bold text-muted-foreground transition-colors',
                  activeTab === 'hasil'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'hover:text-foreground'
                )}
              >
                <Edit className="w-3.5 h-3.5" />
                <span>2. Hasil Jadwal</span>
                {currentJadwal && (
                  <span className={cn(
                    'ml-1 text-[10px] px-1.5 py-0.5 rounded-full font-bold',
                    activeTab === 'hasil' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'
                  )}>
                    {currentJadwal.entries.length}
                  </span>
                )}
              </button>

              {/* Tab 3: Cetak */}
              <button
                onClick={() => {
                  if (!currentJadwal) {
                    toast({ title: 'Buat atau buka jadwal terlebih dahulu', variant: 'destructive' });
                    return;
                  }
                  setActiveTab('cetak');
                }}
                className={cn(
                  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 h-8 text-xs font-bold text-muted-foreground transition-colors',
                  activeTab === 'cetak'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'hover:text-foreground'
                )}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>3. Cetak</span>
              </button>

              {/* Tab 4: Arsip Jadwal */}
              <button
                onClick={() => setActiveTab('arsip')}
                className={cn(
                  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 h-8 text-xs font-bold text-muted-foreground transition-colors',
                  activeTab === 'arsip'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'hover:text-foreground'
                )}
              >
                <History className="w-3.5 h-3.5" />
                <span>4. Arsip Jadwal</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* ========================================================================= */}
        {/* TAB 1: PENGATURAN (SUB-TABS: ATUR JADWAL & ATUR PETUGAS) */}
        {/* ========================================================================= */}
        {activeTab === 'pengaturan' && (
          <div className="space-y-6">
            {/* Sub-Tabs Selector - High Contrast & Prominent */}
            <div className="flex items-center gap-1 rounded-xl bg-muted/60 p-1 w-fit">
              <button
                onClick={() => setPengaturanSubTab('atur-jadwal')}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 h-8 text-xs font-bold text-muted-foreground transition-colors',
                  pengaturanSubTab === 'atur-jadwal'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'hover:text-foreground'
                )}
              >
                <CalendarDays className="w-4 h-4" />
                Atur Jadwal
              </button>

              <button
                onClick={() => setPengaturanSubTab('atur-petugas')}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 h-8 text-xs font-bold text-muted-foreground transition-colors',
                  pengaturanSubTab === 'atur-petugas'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'hover:text-foreground'
                )}
              >
                <UserCog className="w-4 h-4" />
                Atur Petugas
                <span className={cn(
                  'text-[10px] px-2 py-0.5 rounded-full font-bold ml-1',
                  pengaturanSubTab === 'atur-petugas'
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-foreground dark:text-foreground'
                )}>
                  {masterPengujiList.length + masterPengawasList.length}
                </span>
              </button>
            </div>

            {/* Sub-Tab Content: Atur Jadwal */}
            {pengaturanSubTab === 'atur-jadwal' && (
              <div className="space-y-6">
                {/* Step 1: Info Ujian & Filter Santri */}
            <Card className="border-border dark:border-border shadow-sm">
              <CardHeader className="bg-muted/50 dark:bg-card/50 border-b border-border dark:border-border pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">1</span>
                    <CardTitle className="text-base font-bold">Informasi Sesi & Target Santri</CardTitle>
                  </div>
                  <Badge variant="secondary" className="font-mono text-xs">
                    {candidateStudents.length} Santri Terpilih ({activeHalaqahTeachersInCandidate.length} Guru Halaqah)
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  Tentukan judul sesi, tanggal pelaksanaan, lembaga, dan kelas santri yang akan mengikuti ujian tahfizh.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {/* 1. Jenis / Semester */}
                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Jenis / Semester
                    </label>
                    <Select value={semester} onValueChange={handleSemesterChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih Semester" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PTS 1">PTS 1 (Tengah Semester Ganjil)</SelectItem>
                        <SelectItem value="PAS 1">PAS 1 (Akhir Semester Ganjil)</SelectItem>
                        <SelectItem value="PTS 2">PTS 2 (Tengah Semester Genap)</SelectItem>
                        <SelectItem value="PAS 2">PAS 2 (Akhir Semester Genap)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* 2. Tanggal Pelaksanaan */}
                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Tanggal Pelaksanaan
                    </label>
                    <Input
                      type="date"
                      value={tanggal}
                      onChange={e => handleDateChange(e.target.value)}
                    />
                  </div>

                  {/* 3. Pilihan Sesi */}
                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Pilihan Sesi
                    </label>
                    <Select value={sesiNumber} onValueChange={handleSesiChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih Sesi" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SESI 1">SESI 1 (Pagi)</SelectItem>
                        <SelectItem value="SESI 2">SESI 2 (Siang)</SelectItem>
                        <SelectItem value="SESI 3">SESI 3 (Sore)</SelectItem>
                        <SelectItem value="SESI 4">SESI 4 (Malam)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* 4. Lembaga */}
                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Lembaga
                    </label>
                    <Select value={selectedLembaga} onValueChange={setSelectedLembaga}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih Lembaga" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SMPITA">SMPITA At-Tauhid</SelectItem>
                        <SelectItem value="SMAITA">SMAITA At-Tauhid</SelectItem>
                        <SelectItem value="MTA">MTA At-Tauhid (30 Juz Mundur)</SelectItem>
                        <SelectItem value="ALL">Semua Lembaga (SMP / SMA / MTA)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Ringkasan Header Otomatis (Tanpa Perlu Ketik Ulang) */}
                <div className="p-3 rounded-2xl bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-bold text-primary dark:text-primary flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                      Judul & Header Dokumen (Otomatis Diformat):
                    </div>
                    <div className="font-bold text-foreground dark:text-foreground text-sm flex items-center gap-2 flex-wrap">
                      <span>{title}</span>
                      <span className="text-primary dark:text-primary">•</span>
                      <span className="font-mono text-primary dark:text-primary font-bold bg-primary/10 dark:bg-primary/10 px-2 py-0.5 rounded-lg text-xs">
                        {sesiName}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCustomHeader(!isCustomHeader)}
                    className="text-[11px] text-primary dark:text-primary hover:underline font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Edit className="w-3 h-3" />
                    {isCustomHeader ? 'Selesai Ubah Manual' : 'Sesuaikan Judul/Header Manual'}
                  </button>
                </div>

                {/* Input Penyesuaian Manual (Hanya jika user ingin override) */}
                {isCustomHeader && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-xl bg-muted dark:bg-muted/60 border border-border dark:border-border text-xs">
                    <div>
                      <label className="font-bold block mb-1">Judul Dokumen (Custom)</label>
                      <Input
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        className="h-8 text-xs bg-white dark:bg-card"
                        placeholder="Contoh: Jadwal Ujian Tahfizh PAS 2"
                      />
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Nama Sesi / Header Tanggal (Custom)</label>
                      <Input
                        value={sesiName}
                        onChange={e => setSesiName(e.target.value)}
                        className="h-8 text-xs bg-white dark:bg-card"
                        placeholder="Contoh: Kamis, 22 Mei 2025 - SESI 1"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-border dark:border-border grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Tahun Ajaran
                    </label>
                    <Input
                      value={academicYear}
                      onChange={e => setAcademicYear(e.target.value)}
                      placeholder="2025/2026"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Target Kuota Santri per Penguji
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={slotsPerPenguji}
                      onChange={e => setSlotsPerPenguji(parseInt(e.target.value, 10) || 6)}
                      placeholder="6"
                    />
                  </div>
                </div>

                {/* Filter Kelas Checkboxes */}
                <div className="pt-2">
                  <label className="text-xs font-bold text-foreground dark:text-foreground block mb-2">
                    Pilih Kelas Santri Peserta:
                  </label>
                  <div className="flex flex-wrap gap-2 items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedKelasList(availableClasses)}
                      className="text-xs h-7 text-primary hover:bg-primary/10"
                    >
                      Pilih Semua
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedKelasList([])}
                      className="text-xs h-7 text-muted-foreground"
                    >
                      Reset
                    </Button>
                    {availableClasses.map(cls => {
                      const isChecked = selectedKelasList.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => {
                            setSelectedKelasList(prev =>
                              isChecked ? prev.filter(c => c !== cls) : [...prev, cls]
                            );
                          }}
                          className={cn(
                            'px-3 py-1 rounded-xl text-xs font-bold border transition-all',
                            isChecked
                              ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                              : 'bg-white dark:bg-muted text-foreground dark:text-foreground border-border dark:border-border hover:border-primary'
                          )}
                        >
                          Kelas {cls}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pengaturan Target Kurikulum Per Kelas */}
                <div className="pt-4 border-t border-border dark:border-border space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-primary" />
                      <span className="text-xs font-bold text-foreground dark:text-foreground">
                        Atur Target Kurikulum Ujian Per Kelas ({semester}):
                      </span>
                    </div>
                    {selectedKelasList.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleResetAllKurikulum}
                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive/80 gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Reset Semua ke Default
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground dark:text-muted-foreground">
                    Target default terisi otomatis sesuai semester. Anda dapat langsung mengedit target per kelas di bawah ini (misal: materi Tahsin / Makharijul Huruf untuk kelas yang belum ikut kurikulum juz).
                  </p>

                  {selectedKelasList.length === 0 ? (
                    <div className="p-3 rounded-xl bg-muted/50 dark:bg-muted/40 border border-dashed border-border dark:border-border text-center text-xs text-muted-foreground">
                      Pilih satu atau beberapa kelas di atas untuk melihat dan mengatur target kurikulum masing-masing kelas.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {selectedKelasList.map(cls => {
                        const cleanClass = cls.replace(/^(kelas|kls)\s+/i, '').trim();
                        const semesterMap = getKurikulumTargetMap(semester);
                        const defaultTarget = semesterMap[cleanClass] || DEFAULT_KURIKULUM_TARGET[cleanClass] || 'Kurikulum Standar';
                        const currentTarget = customKurikulum[cleanClass] ?? customKurikulum[cls] ?? defaultTarget;

                        return (
                          <div key={cls} className="p-3 rounded-xl bg-muted/50 dark:bg-muted/60 border border-border dark:border-border shadow-sm space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <Badge className="bg-primary text-primary-foreground font-bold text-[11px]">
                                  Kelas {cleanClass}
                                </Badge>
                                <span className="text-[10px] text-muted-foreground font-medium">
                                  {currentTarget.toLowerCase().includes('tahsin') ? '🏷️ Materi Tahsin' : '📖 Tahfizh'}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setCustomKurikulum(prev => ({
                                    ...prev,
                                    [cleanClass]: defaultTarget,
                                    [cls]: defaultTarget,
                                  }));
                                }}
                                className="text-[10px] text-muted-foreground hover:text-primary/80 underline"
                                title="Kembalikan ke kurikulum default"
                              >
                                Default
                              </button>
                            </div>

                            <Input
                              value={currentTarget}
                              onChange={e => {
                                const val = e.target.value;
                                setCustomKurikulum(prev => ({
                                  ...prev,
                                  [cleanClass]: val,
                                  [cls]: val,
                                }));
                              }}
                              className="text-xs h-8 bg-white dark:bg-card border-border dark:border-border font-medium"
                              placeholder={`Target kelas ${cleanClass}...`}
                            />

                            {/* Preset Options */}
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const val = 'TAHSIN - MAKHARIJUL HURUF (AL-HALQ / TENGGOROKAN)';
                                  setCustomKurikulum(prev => ({ ...prev, [cleanClass]: val, [cls]: val }));
                                }}
                                className="px-2 py-0.5 rounded text-[10px] bg-warning/10 hover:bg-warning/10 text-warning dark:bg-warning/10 dark:text-warning font-semibold transition-colors"
                              >
                                + Tahsin Al-Halq
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const val = 'TAHSIN - ZADUT TILAWAH (DASAR)';
                                  setCustomKurikulum(prev => ({ ...prev, [cleanClass]: val, [cls]: val }));
                                }}
                                className="px-2 py-0.5 rounded text-[10px] bg-warning/10 hover:bg-warning/10 text-warning dark:bg-warning/10 dark:text-warning font-semibold transition-colors"
                              >
                                + Zadut Tilawah
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const val = '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)';
                                  setCustomKurikulum(prev => ({ ...prev, [cleanClass]: val, [cls]: val }));
                                }}
                                className="px-2 py-0.5 rounded text-[10px] bg-primary/10 hover:bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary font-semibold transition-colors"
                              >
                                + Juz 30
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Step 2: Konfigurasi Ruangan, Pengawas, & Penguji */}
            <Card className="border-border dark:border-border shadow-sm">
              <CardHeader className="bg-muted/50 dark:bg-card/50 border-b border-border dark:border-border pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">2</span>
                    <div>
                      <CardTitle className="text-base font-bold">Pengaturan Ruangan, Pengawas & Penguji</CardTitle>
                      <CardDescription className="text-xs">
                        Pengawas dari Guru/Wali Kelas, Penguji dari Guru Tahfizh (Halaqah).
                      </CardDescription>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      onClick={handleApplyPresetRooms}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 gap-1 border-border hover:bg-muted"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Preset 4 Ruangan
                    </Button>
                    <Button
                      onClick={handleAutoDistributePenguji}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 gap-1.5 border-primary/40 text-primary dark:text-primary hover:bg-primary/10 font-bold"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      ⚡ Distribusi Otomatis Penguji
                    </Button>
                    <Button
                      onClick={handleAddRoom}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 gap-1 border-primary/30 text-primary dark:text-primary hover:bg-primary/10"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Ruang
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                {rooms.map((room, rIdx) => {
                  return (
                    <div
                      key={room.id}
                      className="p-4 rounded-2xl bg-white dark:bg-card border border-border dark:border-border shadow-sm space-y-4 hover:border-border transition-all"
                    >
                      {/* Header Ruang */}
                      <div className="flex items-center justify-between border-b border-border dark:border-border pb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary flex items-center justify-center font-bold text-xs">
                            {rIdx + 1}
                          </div>
                          <span className="font-bold text-sm text-foreground dark:text-foreground">
                            {room.roomName || `Ruangan #${rIdx + 1}`}
                          </span>
                          <Badge variant="secondary" className="text-[11px] font-normal">
                            {room.penguji.length} Penguji Terpilih ({room.penguji.length * slotsPerPenguji} Kuota Santri)
                          </Badge>
                        </div>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveRoom(room.id)}
                          className="text-destructive dark:text-red-300 hover:bg-destructive/10 dark:hover:bg-destructive/10 h-7 px-2 text-xs"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" />
                          Hapus
                        </Button>
                      </div>

                      {/* Baris Input Ruang & Pengawas */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                            Nama Ruang Tunggu / Ruang Ujian (Format: Tunggu / Ujian)
                          </label>
                          <Input
                            value={room.roomName}
                            onChange={e => handleUpdateRoom(room.id, 'roomName', e.target.value)}
                            placeholder="Contoh: 7B / 7A atau 8A / 9A"
                            className="text-xs"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1.5">
                            Pengawas Ruangan (Guru / Wali Kelas):
                          </label>
                          <div className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-muted/50 dark:bg-muted/40 border border-border dark:border-border/60 min-h-[44px]">
                            {getPengawasArray(room.pengawas).length === 0 ? (
                              <span className="text-xs text-muted-foreground italic">
                                Belum ada pengawas.
                              </span>
                            ) : (
                              getPengawasArray(room.pengawas).map(pengawasName => (
                                <span
                                  key={pengawasName}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-info/10 text-info dark:bg-info/10 dark:text-info border border-info/30 dark:border-info shadow-sm"
                                >
                                  {pengawasName}
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePengawasFromRoom(room.id, pengawasName)}
                                    className="p-0.5 hover:bg-info/10 dark:hover:bg-info/15 rounded-full transition-colors text-info dark:text-info"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))
                            )}

                            {/* Searchable Picker Button for Pengawas */}
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2.5 text-xs font-semibold text-info dark:text-info border-dashed border-info hover:bg-info/10 ml-auto"
                                >
                                  <Plus className="w-3.5 h-3.5 mr-1" />
                                  + Tambah Pengawas
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent className="w-72 p-2 shadow-lg" align="end">
                                <div className="space-y-2">
                                  <div className="relative">
                                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                      placeholder="Cari guru / wali kelas..."
                                      value={pengawasSearchQuery}
                                      onChange={e => setPengawasSearchQuery(e.target.value)}
                                      className="pl-8 text-xs h-8"
                                    />
                                  </div>
                                  <ScrollArea className="h-52">
                                    <div className="space-y-1">
                                      {filteredWaliKelasAndGuruList.map(pName => {
                                        const curList = getPengawasArray(room.pengawas);
                                        const isSelectedInThisRoom = curList.some(p => p.toLowerCase() === pName.toLowerCase());
                                        const assignedOtherRoom = rooms.find(
                                          r => r.id !== room.id && getPengawasArray(r.pengawas).some(p => p.toLowerCase() === pName.toLowerCase())
                                        );
                                        const isAssignedElsewhere = Boolean(assignedOtherRoom);

                                        return (
                                          <button
                                            key={pName}
                                            type="button"
                                            disabled={isAssignedElsewhere}
                                            onClick={() => {
                                              if (isAssignedElsewhere) return;
                                              handleTogglePengawasInRoom(room.id, pName);
                                            }}
                                            className={cn(
                                              'w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors',
                                              isSelectedInThisRoom
                                                ? 'bg-info/10 text-info dark:bg-info/10 dark:text-info font-bold'
                                                : isAssignedElsewhere
                                                ? 'bg-muted/70 dark:bg-muted/30 text-muted-foreground dark:text-muted-foreground cursor-not-allowed opacity-60'
                                                : 'hover:bg-muted dark:hover:bg-muted text-foreground dark:text-foreground'
                                            )}
                                          >
                                            <span className="truncate">{pName}</span>
                                            {isSelectedInThisRoom && (
                                              <Check className="w-3.5 h-3.5 text-info shrink-0" />
                                            )}
                                            {isAssignedElsewhere && (
                                              <span className="text-[10px] bg-muted/80 dark:bg-muted px-1.5 py-0.5 rounded text-muted-foreground font-medium shrink-0 ml-1">
                                                Sudah di {assignedOtherRoom?.roomName || 'Ruang Lain'}
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </ScrollArea>
                                </div>
                              </PopoverContent>
                            </Popover>
                          </div>
                        </div>
                      </div>

                      {/* Asatidzah Penguji (Clean Chip Badges + Searchable Popover Picker) */}
                      <div>
                        <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1.5">
                          Asatidzah Penguji di Ruangan Ini (Guru Tahfizh):
                        </label>

                        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-muted/50 dark:bg-muted/40 border border-border dark:border-border/60 min-h-[44px]">
                          {room.penguji.length === 0 ? (
                            <span className="text-xs text-muted-foreground italic">
                              Belum ada penguji yang ditugaskan ke ruangan ini.
                            </span>
                          ) : (
                            room.penguji.map(pengujiName => (
                              <span
                                key={pengujiName}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary border border-primary/30 dark:border-primary shadow-sm"
                              >
                                {pengujiName}
                                <button
                                  type="button"
                                  onClick={() => handleRemovePengujiFromRoom(room.id, pengujiName)}
                                  className="p-0.5 hover:bg-primary/10 dark:hover:bg-primary/15 rounded-full transition-colors text-primary dark:text-primary"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))
                          )}

                          {/* Searchable Picker Button */}
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2.5 text-xs font-semibold text-primary dark:text-primary border-dashed border-primary hover:bg-primary/10 ml-auto"
                              >
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                + Tambah Penguji
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-72 p-2 shadow-lg" align="end">
                              <div className="space-y-2">
                                <div className="relative">
                                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                  <Input
                                    placeholder="Cari guru tahfizh..."
                                    value={pengujiSearchQuery}
                                    onChange={e => setPengujiSearchQuery(e.target.value)}
                                    className="pl-8 text-xs h-8"
                                  />
                                </div>
                                <ScrollArea className="h-52">
                                  <div className="space-y-1">
                                    {filteredGuruTahfizhList.map(gName => {
                                      const isSelectedInThisRoom = room.penguji.includes(gName);
                                      const assignedOtherRoom = rooms.find(r => r.id !== room.id && r.penguji.includes(gName));
                                      const isAssignedElsewhere = Boolean(assignedOtherRoom);

                                      return (
                                        <button
                                          key={gName}
                                          type="button"
                                          disabled={isAssignedElsewhere}
                                          onClick={() => {
                                            if (isAssignedElsewhere) return;
                                            handleTogglePengujiInRoom(room.id, gName);
                                          }}
                                          className={cn(
                                            'w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors',
                                            isSelectedInThisRoom
                                              ? 'bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary font-bold'
                                              : isAssignedElsewhere
                                              ? 'bg-muted/70 dark:bg-muted/30 text-muted-foreground dark:text-muted-foreground cursor-not-allowed opacity-60'
                                              : 'hover:bg-muted dark:hover:bg-muted text-foreground dark:text-foreground'
                                          )}
                                        >
                                          <span className="truncate">{gName}</span>
                                          {isSelectedInThisRoom && (
                                            <Check className="w-3.5 h-3.5 text-primary shrink-0" />
                                          )}
                                          {isAssignedElsewhere && (
                                            <span className="text-[10px] bg-muted/80 dark:bg-muted px-1.5 py-0.5 rounded text-muted-foreground font-medium shrink-0 ml-1">
                                              Sudah di {assignedOtherRoom?.roomName || 'Ruang Lain'}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </ScrollArea>
                              </div>
                            </PopoverContent>
                          </Popover>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
              <CardFooter className="bg-muted/50 dark:bg-card/50 border-t border-border dark:border-border p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-muted-foreground">
                  Total Santri Terpilih: <strong className="text-foreground dark:text-foreground">{candidateStudents.length}</strong> | 
                  Total Kuota Penguji: <strong className="text-foreground dark:text-foreground">{rooms.reduce((a, r) => a + r.penguji.length, 0) * slotsPerPenguji} Santri</strong>
                </div>
                <Button
                  onClick={handleGenerateSchedule}
                  size="lg"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold gap-2 shadow-md w-full sm:w-auto"
                >
                  <Sparkles className="w-4 h-4" />
                  ⚡ Eksekusi Pembuatan Jadwal (Silang Penguji)
                </Button>
              </CardFooter>
            </Card>
          </div>
        )}

        {/* Sub-Tab Content: Atur Petugas */}
        {pengaturanSubTab === 'atur-petugas' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-foreground dark:text-white flex items-center gap-2">
                  <UserCog className="w-5 h-5 text-primary" />
                  Kelola Master Daftar Penguji & Pengawas Ujian
                </h2>
                <p className="text-xs text-muted-foreground">
                  Daftar master Asatidzah Penguji (Guru Tahfizh) dan Pengawas Ruangan yang dapat digunakan di jadwal ujian.
                </p>
              </div>

              {/* Sub-tab Toggle */}
              <div className="flex items-center gap-2 bg-muted/80 dark:bg-muted p-1 rounded-2xl">
                <button
                  onClick={() => setMasterSubTab('penguji')}
                  className={cn(
                    'px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2',
                    masterSubTab === 'penguji'
                      ? 'bg-white dark:bg-card text-primary shadow-sm'
                      : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground'
                  )}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Master Penguji ({masterPengujiList.length})
                </button>
                <button
                  onClick={() => setMasterSubTab('pengawas')}
                  className={cn(
                    'px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2',
                    masterSubTab === 'pengawas'
                      ? 'bg-white dark:bg-card text-info shadow-sm'
                      : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Master Pengawas ({masterPengawasList.length})
                </button>
              </div>
            </div>

            {/* Sub-Panel Content */}
            <Card className="border-border dark:border-border shadow-sm">
              <CardHeader className="p-5 pb-3 border-b border-border dark:border-border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="relative w-64">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder={`Cari nama ${masterSubTab}...`}
                        value={searchMasterQuery}
                        onChange={e => setSearchMasterQuery(e.target.value)}
                        className="pl-9 text-xs h-9"
                      />
                    </div>

                    <Select value={filterMasterLembaga} onValueChange={setFilterMasterLembaga}>
                      <SelectTrigger className="w-36 text-xs h-9">
                        <SelectValue placeholder="Lembaga" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Semua Lembaga</SelectItem>
                        <SelectItem value="SMPITA">SMPITA</SelectItem>
                        <SelectItem value="SMAITA">SMAITA</SelectItem>
                        <SelectItem value="MTA">MTA</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-2">
                    {masterSubTab === 'penguji' ? (
                      <>
                        <Button
                          onClick={handleCleanDuplicatePenguji}
                          variant="outline"
                          size="sm"
                          className="text-xs h-9 gap-1.5 border-warning/40 text-warning dark:text-warning hover:bg-warning/10 font-semibold"
                          title="Hapus data duplikat penguji"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Bersihkan Duplikat
                        </Button>
                        <Button
                          onClick={handleBulkImportPenguji}
                          variant="outline"
                          size="sm"
                          className="text-xs h-9 gap-1.5 border-primary/40 text-primary dark:text-primary hover:bg-primary/10 font-bold"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Sinkron dari Guru Tahfizh
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          onClick={handleCleanDuplicatePengawas}
                          variant="outline"
                          size="sm"
                          className="text-xs h-9 gap-1.5 border-warning/40 text-warning dark:text-warning hover:bg-warning/10 font-semibold"
                          title="Hapus data duplikat pengawas"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Bersihkan Duplikat
                        </Button>
                        <Button
                          onClick={handleBulkImportPengawas}
                          variant="outline"
                          size="sm"
                          className="text-xs h-9 gap-1.5 border-info/40 text-info dark:text-info hover:bg-info/10 font-bold"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Sinkron dari Staf / Guru
                        </Button>
                      </>
                    )}

                    <Button
                      onClick={() => handleOpenAddMaster(masterSubTab)}
                      size="sm"
                      className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-9 gap-1.5 font-bold"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Tambah {masterSubTab === 'penguji' ? 'Penguji' : 'Pengawas'}
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                {loadingMaster ? (
                  <div className="p-12 text-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">Memuat data master...</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-muted/50 dark:bg-muted/60 text-muted-foreground dark:text-foreground font-bold border-b border-border dark:border-border">
                          <th className="p-3.5 w-12 text-center">No</th>
                          <th className="p-3.5 min-w-[200px]">NAMA ASATIDZAH / STAF</th>
                          <th className="p-3.5 w-28 text-center">LEMBAGA</th>
                          <th className="p-3.5 min-w-[200px]">KETERANGAN / POSISI</th>
                          <th className="p-3.5 w-28 text-center">STATUS</th>
                          <th className="p-3.5 w-28 text-center">AKSI</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border dark:divide-border">
                        {((masterSubTab === 'penguji' ? masterPengujiList : masterPengawasList) || [])
                          .filter(item => {
                            const q = searchMasterQuery.toLowerCase().trim();
                            const matchQuery = !q || item.nama.toLowerCase().includes(q) || (item.keterangan || '').toLowerCase().includes(q);
                            const matchLembaga = filterMasterLembaga === 'ALL' || item.lembaga === 'ALL' || item.lembaga === filterMasterLembaga;
                            return matchQuery && matchLembaga;
                          })
                          .map((item, idx) => (
                            <tr key={item.id} className="hover:bg-muted/50 dark:hover:bg-muted/40 transition-colors">
                              <td className="p-3.5 text-center font-bold text-muted-foreground">
                                {idx + 1}
                              </td>
                              <td className="p-3.5">
                                <span className="font-bold text-foreground dark:text-foreground text-sm">
                                  {item.nama}
                                </span>
                              </td>
                              <td className="p-3.5 text-center">
                                <Badge variant="outline" className="text-[11px] font-mono">
                                  {item.lembaga || 'ALL'}
                                </Badge>
                              </td>
                              <td className="p-3.5 text-muted-foreground dark:text-muted-foreground">
                                {item.keterangan || '-'}
                              </td>
                              <td className="p-3.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleToggleMasterActive(item)}
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all border',
                                    item.isActive
                                      ? 'bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary border-primary/30'
                                      : 'bg-muted text-muted-foreground border-border line-through opacity-75'
                                  )}
                                >
                                  <Power className="w-3 h-3" />
                                  {item.isActive ? 'Aktif' : 'Nonaktif'}
                                </button>
                              </td>
                              <td className="p-3.5 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditMaster(item)}
                                    className="p-1.5 hover:bg-muted dark:hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg"
                                    title="Edit"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMasterItem(item.id, item.roleType)}
                                    className="p-1.5 hover:bg-destructive/10 dark:hover:bg-destructive/10 text-destructive dark:text-red-300 rounded-lg"
                                    title="Hapus"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    )}

        {/* ========================================================================= */}
        {/* TAB 2: HASIL JADWAL (INTERACTIVE TABLE EDITOR) */}
        {/* ========================================================================= */}
        {activeTab === 'hasil' && currentJadwal && (
          <div className="space-y-4">
            {/* Action Bar */}
            <div className="bg-white dark:bg-card p-4 rounded-2xl border border-border dark:border-border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-foreground dark:text-white">
                    {currentJadwal.title}
                  </h2>
                  <Badge variant="outline" className="font-mono text-xs">
                    {currentJadwal.sesiName}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Total {currentJadwal.entries.length} Baris Santri</span>
                  <span>•</span>
                  {conflictCount > 0 ? (
                    <span className="text-destructive dark:text-red-300 font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {conflictCount} Bentrok Guru Halaqah
                    </span>
                  ) : (
                    <span className="text-primary font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      100% Silang Penguji Aman
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={handleReindexNumbers}
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  Re-Index No
                </Button>

                <Button
                  onClick={() => setShowAddStudentModal(true)}
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1 border-primary/30 text-primary"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Baris Santri
                </Button>

                <Button
                  onClick={handleSaveToDatabase}
                  disabled={isSaving}
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold gap-1.5 shadow-sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Menyimpan...' : 'Simpan ke Database'}
                </Button>
              </div>
            </div>

            {/* Table View */}
            <Card className="border-border dark:border-border shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-muted dark:bg-muted/80 text-foreground dark:text-foreground font-bold border-b border-border dark:border-border">
                      <th className="p-3 w-12 text-center">No</th>
                      <th className="p-3 min-w-[150px]">PENGUJI</th>
                      <th className="p-3 min-w-[140px]">HALAQAH</th>
                      <th className="p-3 min-w-[180px]">NAMA SANTRI</th>
                      <th className="p-3 w-16 text-center">KELAS</th>
                      <th className="p-3 min-w-[150px]">RUANG TUNGGU / UJIAN</th>
                      <th className="p-3 min-w-[160px]">PENGAWAS</th>
                      <th className="p-3 min-w-[220px]">KURIKULUM TARGET</th>
                      <th className="p-3 w-20 text-center">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border dark:divide-border bg-white dark:bg-card">
                    {currentJadwal.entries.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-muted-foreground">
                          Belum ada data jadwal. Silakan buat di tab 1 atau tambah baris secara manual.
                        </td>
                      </tr>
                    ) : (
                      currentJadwal.entries.map((entry, idx) => {
                        const isConflict = isSameTeacher(entry.penguji, entry.halaqahTeacher);
                        const isFirstInPenguji = idx === 0 || currentJadwal.entries[idx - 1].penguji !== entry.penguji;

                        return (
                          <tr
                            key={entry.id}
                            className={cn(
                              'hover:bg-muted/50 dark:hover:bg-muted/40 transition-colors',
                              isConflict && 'bg-destructive/10 dark:bg-destructive/10',
                              isFirstInPenguji && idx !== 0 && 'border-t-2 border-border dark:border-border'
                            )}
                          >
                            <td className="p-3 text-center font-bold text-muted-foreground">
                              {entry.no}
                            </td>

                            <td className="p-3">
                              <div className="font-bold text-foreground dark:text-foreground">
                                {entry.penguji}
                              </div>
                              {isConflict && (
                                <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4 mt-0.5">
                                  Bentrok Halaqah
                                </Badge>
                              )}
                            </td>

                            <td className="p-3 text-muted-foreground dark:text-muted-foreground">
                              {entry.halaqahTeacher || '-'}
                            </td>

                            <td className="p-3">
                              <span className="font-bold text-foreground dark:text-foreground">
                                {entry.studentName}
                              </span>
                            </td>

                            <td className="p-3 text-center">
                              <Badge variant="outline" className="font-mono text-xs">
                                {entry.studentClass}
                              </Badge>
                            </td>

                            <td className="p-3 text-muted-foreground dark:text-muted-foreground">
                              {entry.room}
                            </td>

                            <td className="p-3 text-muted-foreground dark:text-muted-foreground">
                              {entry.pengawas || '-'}
                            </td>

                            <td className="p-3 text-muted-foreground dark:text-muted-foreground font-medium">
                              {entry.kurikulumTarget}
                            </td>

                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingEntry(entry)}
                                  className="p-1 hover:bg-muted dark:hover:bg-muted text-muted-foreground hover:text-foreground rounded"
                                  title="Edit Baris"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntry(entry.id)}
                                  className="p-1 hover:bg-destructive/10 dark:hover:bg-destructive/10 text-muted-foreground hover:text-destructive/80 rounded"
                                  title="Hapus Baris"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: CETAK & EKSPOR (MATCHING GOOGLE SHEET TEMPLATE) */}
        {/* ========================================================================= */}
        {activeTab === 'cetak' && currentJadwal && (
          <div className="space-y-4">
            {/* Print & Export Bar */}
            <div className="bg-white dark:bg-card p-4 rounded-2xl border border-border dark:border-border shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 print:hidden">
              <div className="text-xs text-muted-foreground">
                Format tabel berikut sudah disesuaikan dengan template resmi Google Spreadsheet.
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={handleCopyWhatsApp}
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5 border-primary/30 text-primary dark:text-primary hover:bg-primary/10"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Salin WhatsApp
                </Button>

                <Button
                  onClick={() => exportJadwalToPdf(currentJadwal)}
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5 border-destructive text-destructive dark:text-red-300 hover:bg-destructive/10 font-bold"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Unduh PDF
                </Button>

                <Button
                  onClick={() => window.print()}
                  size="sm"
                  className="bg-foreground text-background hover:bg-foreground/90 text-xs font-bold gap-1.5 shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak Dokumen
                </Button>
              </div>
            </div>

            {/* Print Sheet Document */}
            <div className="bg-white text-black p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-md print:shadow-none print:border-none print:p-0 print:m-0 font-sans">
              {/* Document Header */}
              <div className="text-center mb-6 pb-4 border-b-2 border-slate-800">
                <h2 className="text-lg sm:text-xl font-black uppercase tracking-wider text-slate-900">
                  {currentJadwal.title}
                </h2>
                <div className="text-xs sm:text-sm font-bold text-slate-700 mt-1">
                  {currentJadwal.sesiName}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Lembaga: {currentJadwal.lembaga} | Semester: {currentJadwal.semester} | T.A: {currentJadwal.academicYear}
                </div>
              </div>

              {/* Exact Google Sheet Table Format */}
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] sm:text-xs border-collapse border border-slate-800">
                  <thead>
                    <tr className="bg-slate-200 text-black font-black uppercase text-center border-b border-slate-800">
                      <th className="border border-slate-800 p-2 w-12">{currentJadwal.sesiName} No</th>
                      <th className="border border-slate-800 p-2 min-w-[130px]">PENGUJI</th>
                      <th className="border border-slate-800 p-2 min-w-[120px]">HALAQAH</th>
                      <th className="border border-slate-800 p-2 min-w-[180px]">Nama</th>
                      <th className="border border-slate-800 p-2 w-14">Kelas</th>
                      <th className="border border-slate-800 p-2 min-w-[140px]">RUANG TUNGGU / UJIAN</th>
                      <th className="border border-slate-800 p-2 min-w-[150px]">PENGAWAS</th>
                      <th className="border border-slate-800 p-2 min-w-[200px]">KURIKULUM {currentJadwal.semester}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentJadwal.entries.map((row, idx) => {
                      const isFirstInPenguji = idx === 0 || currentJadwal.entries[idx - 1].penguji !== row.penguji;
                      const isFirstInRoom = idx === 0 || currentJadwal.entries[idx - 1].room !== row.room;

                      return (
                        <tr key={row.id} className="border-b border-slate-300 hover:bg-slate-50">
                          <td className="border border-slate-400 p-1.5 text-center font-bold">
                            {row.no}
                          </td>
                          <td className="border border-slate-400 p-1.5 font-bold">
                            {row.penguji}
                          </td>
                          <td className="border border-slate-400 p-1.5">
                            {row.halaqahTeacher || '-'}
                          </td>
                          <td className="border border-slate-400 p-1.5 font-medium">
                            {row.studentName}
                          </td>
                          <td className="border border-slate-400 p-1.5 text-center font-semibold">
                            {row.studentClass}
                          </td>
                          <td className="border border-slate-400 p-1.5 text-center">
                            {row.room}
                          </td>
                          <td className="border border-slate-400 p-1.5 font-bold text-center">
                            {isFirstInRoom ? row.pengawas : ''}
                          </td>
                          <td className="border border-slate-400 p-1.5 font-semibold text-slate-800">
                            {isFirstInPenguji ? row.kurikulumTarget : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Signatures Footer for Print */}
              <div className="mt-8 pt-4 grid grid-cols-2 text-center text-xs font-semibold print:block">
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-bold mt-1">Koordinator Tahfizh</p>
                  <div className="h-16"></div>
                  <p className="underline font-bold">( ........................................ )</p>
                </div>
                <div>
                  <p>Panitia Pelaksana,</p>
                  <p className="font-bold mt-1">Ketua Panitia Ujian</p>
                  <div className="h-16"></div>
                  <p className="underline font-bold">( ........................................ )</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: ARSIP JADWAL (HISTORY & CLOUD ARCHIVE) */}
        {/* ========================================================================= */}
        {activeTab === 'arsip' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-foreground dark:text-white">
                  Riwayat Arsip Jadwal Ujian Tahfizh
                </h2>
                <p className="text-xs text-muted-foreground">
                  Daftar seluruh sesi jadwal ujian tahfizh yang tersimpan di cloud database.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Cari judul / sesi..."
                    value={searchHistoryQuery}
                    onChange={e => setSearchHistoryQuery(e.target.value)}
                    className="pl-9 text-xs h-9"
                  />
                </div>
                <Button
                  onClick={fetchHistory}
                  variant="outline"
                  size="sm"
                  className="text-xs h-9 gap-1"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', loadingHistory && 'animate-spin')} />
                  Segarkan
                </Button>
              </div>
            </div>

            {loadingHistory ? (
              <div className="p-12 text-center">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">Memuat arsip jadwal...</p>
              </div>
            ) : savedSchedules.length === 0 ? (
              <Card className="border-border dark:border-border p-8 text-center">
                <CalendarDays className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm font-bold text-foreground dark:text-foreground">Belum ada arsip jadwal tersimpan</p>
                <p className="text-xs text-muted-foreground mt-1">Buat jadwal baru di tab 1 dan simpan ke database.</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedSchedules
                  .filter(item => {
                    const q = searchHistoryQuery.toLowerCase();
                    return (
                      item.title.toLowerCase().includes(q) ||
                      item.sesiName.toLowerCase().includes(q) ||
                      item.lembaga.toLowerCase().includes(q)
                    );
                  })
                  .map(item => {
                    return (
                      <Card
                        key={item.id}
                        className="border-border dark:border-border shadow-sm hover:border-primary/50 transition-all flex flex-col justify-between"
                      >
                        <CardHeader className="p-5 pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <Badge variant="outline" className="bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary border-primary/30 text-[10px] mb-1.5 font-bold">
                                {item.lembaga} • {item.semester}
                              </Badge>
                              <CardTitle className="text-base font-bold line-clamp-1">
                                {item.title}
                              </CardTitle>
                              <CardDescription className="text-xs mt-0.5">
                                {item.sesiName}
                              </CardDescription>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="px-5 py-2 text-xs text-muted-foreground dark:text-muted-foreground space-y-1">
                          <div className="flex items-center justify-between">
                            <span>Total Santri:</span>
                            <strong className="text-foreground dark:text-foreground">{item.entries?.length || 0} Santri</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Total Ruangan:</span>
                            <strong className="text-foreground dark:text-foreground">{item.rooms?.length || 0} Ruang</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Tanggal:</span>
                            <span>{item.tanggal}</span>
                          </div>
                        </CardContent>

                        <CardFooter className="p-5 pt-3 border-t border-border dark:border-border flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <Button
                              onClick={() => handleDuplicateSchedule(item)}
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                              title="Duplikasi Jadwal"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              onClick={() => handleDeleteSchedule(item.id)}
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-xs text-destructive dark:text-red-300 hover:bg-destructive/10"
                              title="Hapus Jadwal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              onClick={() => exportJadwalToPdf(item)}
                              variant="outline"
                              size="sm"
                              className="h-8 px-2.5 text-xs text-destructive dark:text-red-300 border-destructive/30 hover:bg-destructive/10"
                              title="Unduh PDF"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              onClick={() => handleLoadSchedule(item)}
                              size="sm"
                              className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-bold gap-1"
                            >
                              Buka
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </CardFooter>
                      </Card>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT MASTER ITEM */}
      {/* ========================================================================= */}
      <Dialog open={showMasterModal} onOpenChange={setShowMasterModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editingMasterId ? 'Edit Data Master' : 'Tambah Data Master'} {masterModalType === 'penguji' ? 'Penguji Tahfizh' : 'Pengawas Ruang'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Masukkan nama asatidzah/staf untuk didaftarkan ke master {masterModalType}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-bold block">
                  Nama Asatidzah / Staf <span className="text-destructive dark:text-red-300">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setMasterInputMode(prev => prev === 'dropdown' ? 'manual' : 'dropdown')}
                  className="text-[11px] text-primary dark:text-primary hover:underline font-semibold"
                >
                  {masterInputMode === 'dropdown' ? '✏️ Ketik Nama Manual' : '📋 Pilih dari Dropdown Database'}
                </button>
              </div>

              {masterInputMode === 'dropdown' ? (
                <Select
                  value={masterForm.nama}
                  onValueChange={(val) => {
                    setMasterForm(prev => ({
                      ...prev,
                      nama: val,
                    }));
                  }}
                >
                  <SelectTrigger className="w-full text-xs h-9">
                    <SelectValue placeholder="-- Pilih Asatidzah / Staf dari Database --" />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {(masterModalType === 'penguji' ? guruTahfizhList : waliKelasAndGuruList).map((name, idx) => {
                      const isAlreadyInMaster = (masterModalType === 'penguji' ? masterPengujiList : masterPengawasList).some(
                        m => isSameTeacher(m.nama, name)
                      );
                      return (
                        <SelectItem key={idx} value={name} className="text-xs">
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-medium">{name}</span>
                            {isAlreadyInMaster && (
                              <span className="text-[10px] text-muted-foreground italic">(Sudah di Master)</span>
                            )}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={masterForm.nama}
                  onChange={e => setMasterForm({ ...masterForm, nama: e.target.value })}
                  placeholder="Ketik nama lengkap asatidzah..."
                  className="text-xs h-9"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold block mb-1">Lembaga</label>
                <Select
                  value={masterForm.lembaga}
                  onValueChange={val => setMasterForm({ ...masterForm, lembaga: val })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Lembaga" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Lembaga</SelectItem>
                    <SelectItem value="SMPITA">SMPITA</SelectItem>
                    <SelectItem value="SMAITA">SMAITA</SelectItem>
                    <SelectItem value="MTA">MTA</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="font-bold block mb-1">Status Keaktifan</label>
                <Select
                  value={masterForm.isActive ? 'active' : 'inactive'}
                  onValueChange={val => setMasterForm({ ...masterForm, isActive: val === 'active' })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Aktif</SelectItem>
                    <SelectItem value="inactive">Nonaktif</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="font-bold block mb-1">Keterangan / Posisi</label>
              <Input
                value={masterForm.keterangan}
                onChange={e => setMasterForm({ ...masterForm, keterangan: e.target.value })}
                placeholder={masterModalType === 'penguji' ? 'Contoh: Guru Halaqah 7A' : 'Contoh: Wali Kelas 8A / Musyrif'}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowMasterModal(false)}>
              Batal
            </Button>
            <Button
              size="sm"
              className={cn(
                'text-white font-bold',
                masterModalType === 'penguji' ? 'bg-primary hover:bg-primary/90' : 'bg-info hover:bg-info/90'
              )}
              onClick={handleSaveMasterItem}
            >
              Simpan Data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: EDIT SINGLE ENTRY */}
      {/* ========================================================================= */}
      <Dialog open={Boolean(editingEntry)} onOpenChange={(open) => !open && setEditingEntry(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Edit Baris Santri Ujian</DialogTitle>
            <DialogDescription className="text-xs">
              Ubah penguji, guru halaqah, ruang, atau target kurikulum santri ini.
            </DialogDescription>
          </DialogHeader>

          {editingEntry && (
            <div className="space-y-3 py-2 text-xs">
              <div>
                <label className="font-bold block mb-1">Nama Santri</label>
                <Input
                  value={editingEntry.studentName}
                  onChange={e => setEditingEntry({ ...editingEntry, studentName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">Kelas</label>
                  <Input
                    value={editingEntry.studentClass}
                    onChange={e => setEditingEntry({ ...editingEntry, studentClass: e.target.value })}
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Guru Halaqah Asal</label>
                  <Input
                    value={editingEntry.halaqahTeacher}
                    onChange={e => setEditingEntry({ ...editingEntry, halaqahTeacher: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Asatidzah Penguji (Guru Tahfizh)</label>
                <Select
                  value={editingEntry.penguji}
                  onValueChange={val => setEditingEntry({ ...editingEntry, penguji: val })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Penguji" />
                  </SelectTrigger>
                  <SelectContent>
                    {guruTahfizhList.map((g, idx) => (
                      <SelectItem key={idx} value={g}>
                        {g} {isSameTeacher(g, editingEntry.halaqahTeacher) ? '(⚠️ Sama dgn Halaqah)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">Ruang Tunggu / Ujian</label>
                  <Input
                    value={editingEntry.room}
                    onChange={e => setEditingEntry({ ...editingEntry, room: e.target.value })}
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Pengawas Ruang</label>
                  <Input
                    value={editingEntry.pengawas}
                    onChange={e => setEditingEntry({ ...editingEntry, pengawas: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Target Kurikulum</label>
                <Input
                  value={editingEntry.kurikulumTarget}
                  onChange={e => setEditingEntry({ ...editingEntry, kurikulumTarget: e.target.value })}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditingEntry(null)}>
              Batal
            </Button>
            <Button
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
              onClick={() => {
                if (editingEntry) {
                  handleUpdateEntry(editingEntry.id, editingEntry);
                  setEditingEntry(null);
                  toast({ title: 'Baris Diperbarui' });
                }
              }}
            >
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: TAMBAH BARIS SANTRI MANUAL */}
      {/* ========================================================================= */}
      <Dialog open={showAddStudentModal} onOpenChange={setShowAddStudentModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Tambah Baris Santri ke Jadwal</DialogTitle>
            <DialogDescription className="text-xs">
              Masukkan data santri baru yang akan diikutsertakan ke dalam jadwal ujian ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="font-bold block mb-1">Nama Santri</label>
              <Input
                value={newStudentEntry.studentName}
                onChange={e => setNewStudentEntry({ ...newStudentEntry, studentName: e.target.value })}
                placeholder="Nama Lengkap Santri"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold block mb-1">Kelas</label>
                <Input
                  value={newStudentEntry.studentClass}
                  onChange={e => setNewStudentEntry({ ...newStudentEntry, studentClass: e.target.value })}
                  placeholder="Contoh: 7A"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Guru Halaqah Asal</label>
                <Input
                  value={newStudentEntry.halaqahTeacher}
                  onChange={e => setNewStudentEntry({ ...newStudentEntry, halaqahTeacher: e.target.value })}
                  placeholder="Nama Guru Halaqah"
                />
              </div>
            </div>

            <div>
              <label className="font-bold block mb-1">Asatidzah Penguji (Guru Tahfizh)</label>
              <Select
                value={newStudentEntry.penguji}
                onValueChange={val => setNewStudentEntry({ ...newStudentEntry, penguji: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Penguji" />
                </SelectTrigger>
                <SelectContent>
                  {guruTahfizhList.map((g, idx) => (
                    <SelectItem key={idx} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold block mb-1">Ruang Tunggu / Ujian</label>
                <Input
                  value={newStudentEntry.room}
                  onChange={e => setNewStudentEntry({ ...newStudentEntry, room: e.target.value })}
                  placeholder="Contoh: 7B / 7A"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Pengawas Ruang</label>
                <Input
                  value={newStudentEntry.pengawas}
                  onChange={e => setNewStudentEntry({ ...newStudentEntry, pengawas: e.target.value })}
                  placeholder="Nama Pengawas"
                />
              </div>
            </div>

            <div>
              <label className="font-bold block mb-1">Target Kurikulum</label>
              <Input
                value={newStudentEntry.kurikulumTarget}
                onChange={e => setNewStudentEntry({ ...newStudentEntry, kurikulumTarget: e.target.value })}
                placeholder="Contoh: 1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowAddStudentModal(false)}>
              Batal
            </Button>
            <Button
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
              onClick={() => {
                if (!newStudentEntry.studentName.trim() || !newStudentEntry.penguji.trim()) {
                  toast({
                    title: 'Data belum lengkap',
                    description: 'Nama santri dan penguji wajib diisi.',
                    variant: 'destructive',
                  });
                  return;
                }
                if (!currentJadwal) return;

                const existingForPenguji = currentJadwal.entries.filter(e => e.penguji === newStudentEntry.penguji);
                const nextNo = existingForPenguji.length + 1;

                const newEntryObj: JadwalEntry = {
                  id: `entry_${Date.now()}_${Math.random()}`,
                  no: nextNo,
                  penguji: newStudentEntry.penguji,
                  halaqahTeacher: newStudentEntry.halaqahTeacher || '-',
                  studentId: `manual_${Date.now()}`,
                  studentName: newStudentEntry.studentName,
                  studentClass: newStudentEntry.studentClass || '-',
                  room: newStudentEntry.room || 'Ruang 1',
                  pengawas: newStudentEntry.pengawas || '-',
                  kurikulumTarget: newStudentEntry.kurikulumTarget || 'Kurikulum Standar',
                };

                setCurrentJadwal({
                  ...currentJadwal,
                  entries: [...currentJadwal.entries, newEntryObj],
                });

                setShowAddStudentModal(false);
                setNewStudentEntry({
                  studentName: '',
                  studentClass: '',
                  halaqahTeacher: '',
                  penguji: '',
                  room: '',
                  pengawas: '',
                  kurikulumTarget: '',
                });
                toast({ title: 'Santri Ditambahkan ke Jadwal' });
              }}
            >
              Tambahkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── WRAPPER DENGAN GUARD AKSES ───────────────────────────────────────────────
export default function JadwalUjianTahfidzPage() {
  const { role, roles, institution } = useAuth();
  const { canAccess, loading: permLoading } = useMenuPermissions();
  const navigate = useNavigate();

  const isAllowed = permLoading
    ? true
    : canAccess('/jadwal-ujian-tahfidz', [role || '', ...(roles || [])], institution || '');

  if (!permLoading && !isAllowed) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-card rounded-3xl shadow-xl border border-border dark:border-border p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-destructive/10 dark:bg-destructive/10 flex items-center justify-center mx-auto text-3xl">
            🔒
          </div>
          <h2 className="text-xl font-black text-foreground dark:text-white">Akses Ditutup</h2>
          <p className="text-sm text-muted-foreground dark:text-muted-foreground">
            Halaman Jadwal Ujian Tahfizh belum dibuka untuk unit Anda saat ini.
            Hubungi Admin jika ada pertanyaan.
          </p>
          <button
            onClick={() => navigate('/')}
            className="mt-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold rounded-xl transition-colors"
          >
            ← Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return <JadwalUjianTahfidzContent />;
}
