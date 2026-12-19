import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useStudentData, stripTeacherPrefix, isSameTeacher, invalidateStudentCache, resolveOfficialTeacherName } from '@/hooks/useStudentData';
import { isKandidatGuruHalaqah, punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useNfcScanner } from '@/hooks/useNfcScanner';
import { normalizeUid, matchNfcUids } from '@/services/nfcService';
import { QrScannerCard } from '@/components/QrScannerCard';
import { format } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/contexts/AuthContext';
import { useLembaga } from '@/contexts/LembagaContext';
import { 
  Users, 
  UserCircle, 
  Upload, 
  FileSpreadsheet, 
  Search, 
  Plus, 
  Download,
  ChevronRight, 
  ArrowLeftRight,
  Filter,
  LayoutGrid,
  List as ListIcon,
  CheckCircle2,
  AlertCircle,
  Shuffle,
  Sparkles,
  History,
  ClipboardPaste,
  Check,
  Undo2,
  Trash2,
  User,
  Hash,
  CreditCard,
  Home,
  X,
  Settings,
  BookOpen,
  Library,
  Star,
  UserCheck,
  UserX,
  GraduationCap,
  Nfc,
  Wifi,
  WifiOff,
  Volume2,
  Award,
  BookMarked,
  CheckCircle,
  Clock,
  Smartphone,
  Usb,
  QrCode,
  RotateCcw
} from 'lucide-react';
import StudentPasteSelector from '@/components/StudentPasteSelector';
import { hitungStatistikSantri, kunciHalaqahSantri, normalisasiNamaHalaqah, punyaHalaqah } from '@/utils/santriTerhalaqah';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
// Arsip tahun ajaran (archives/{tahun}/students) hanya dibaca dari Cloudflare D1 untuk salin-halaqah.
import { ref, get } from '@/services/d1/rtdbShim';
import * as XLSX from 'xlsx';
import { halaqahApi, studentsApi } from '@/services/sipaksaApi';
import { syncStudentUpdate } from '@/services/studentSyncService';
import { calculateZiyadahLines, ZiyadahLineResult } from '@/utils/quranLineCounter';
import { cn, formatInstitution } from '@/lib/utils';
import { getStudentAngkatan, sortAngkatanList } from '@/utils/studentUtils';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter
} from '@/components/ui/dialog';

export { getStudentAngkatan } from '@/utils/studentUtils';

interface HalaqahPageProps {
  isEmbedded?: boolean;
}

export default function HalaqahPage({ isEmbedded = false }: HalaqahPageProps = {}) {
  const { currentUser, role, roles, position, positions, institution, assignedLembaga, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds } = useAuth();
  const { activeLembaga, userAssignedLembaga } = useLembaga();
  
  const isAdmin = useMemo(() => {
    const r = (role || '').toLowerCase().trim();
    const rls = (roles || []).map(x => (typeof x === 'string' ? x.toLowerCase().trim() : ''));
    return r === 'admin' || r === 'super_admin' || rls.includes('admin') || rls.includes('super_admin');
  }, [role, roles]);

  const isKepsek = useMemo(() => {
    if (isAdmin) return false;
    const r = (role || '').toLowerCase().trim();
    const p = (position || '').toLowerCase().trim();
    const rls = (roles || []).map(x => (typeof x === 'string' ? x.toLowerCase().trim() : ''));
    const pos = (positions || []).map(x => (typeof x === 'string' ? x.toLowerCase().trim() : ''));
    return r === 'kepala_sekolah' || rls.includes('kepala_sekolah') || p.includes('kepala sekolah') || pos.some(x => x.includes('kepala sekolah'));
  }, [role, position, roles, positions, isAdmin]);

  const isHalaqahTeacher = useMemo(() => {
    if (isAdmin || isKepsek) return false;
    const r = (role || '').toLowerCase().trim();
    const p = (position || '').toLowerCase().trim();
    const rls = (roles || []).map(x => (typeof x === 'string' ? x.toLowerCase().trim() : ''));
    const pos = (positions || []).map(x => (typeof x === 'string' ? x.toLowerCase().trim() : ''));

    if (
      r === 'tu' || rls.includes('tu') ||
      r === 'tata_usaha' || rls.includes('tata_usaha') ||
      p.includes('tu') || pos.some(px => px.includes('tu')) ||
      p.includes('tata usaha') || pos.some(px => px.includes('tata usaha'))
    ) {
      return false;
    }

    return (
      r === 'guru_tahfidz' ||
      r === 'guru_tahfizh' ||
      r === 'tahfidz' ||
      r === 'guru_halaqah' ||
      r === 'guru' ||
      r === 'staff' ||
      r === 'user' ||
      rls.some(ur => ['guru_tahfidz', 'guru_tahfizh', 'tahfidz', 'guru_halaqah', 'guru', 'staff', 'user'].includes(ur)) ||
      p.includes('halaqah') ||
      p.includes('tahfizh') ||
      p.includes('tahfidz') ||
      p.includes('guru') ||
      pos.some(up => up.includes('halaqah') || up.includes('tahfizh') || up.includes('tahfidz') || up.includes('guru')) ||
      punyaPenugasanHalaqah({ assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds })
    );
  }, [role, position, roles, positions, isAdmin, isKepsek, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds]);

  // Target institution for users with restricted view (Kepsek or Guru Tahfizh / non-admin with assigned lembaga)
  const lockedInstitution = useMemo(() => {
    if (isAdmin) return null;
    const raw = userAssignedLembaga || institution || assignedLembaga || '';
    const formatted = formatInstitution(raw);
    if (['MTA', 'SDITA', 'SMPITA', 'SMAITA'].includes(formatted)) {
      return formatted;
    }
    return null;
  }, [isAdmin, userAssignedLembaga, institution, assignedLembaga]);

  const [selectedAcademicYear, setSelectedAcademicYear] = useState('active');

  // Can manage halaqah (add group, import, delete, smart builder, batch assign)
  const isReadOnly = useMemo(() => {
    return !isAdmin || isHalaqahTeacher || isKepsek || role === 'ortu' || role === 'viewer';
  }, [isAdmin, isHalaqahTeacher, isKepsek, role]);

  const canManageHalaqah = !isReadOnly && selectedAcademicYear === 'active';

  const { students, loading, institutions, refetchStudents, nfcUidMap } = useStudentData({ 
    ignoreIsolation: !lockedInstitution,
    academicYear: selectedAcademicYear
  });
  const { authorizedStaffList } = useAuthorizedStaff();
  const { toast } = useToast();
  const confirm = useConfirm();

  // Simpan perubahan field santri ke Cloudflare D1 (satu-satunya sumber data santri).
  const simpanPatchSantri = useCallback(async (
    patches: Array<{ id: string; patch: Record<string, unknown> }>
  ) => {
    // 1. Resolusi ID santri: jika patch id adalah nama atau bukan ID asli, cocokkan dengan data students
    const resolvedPatches = patches.map(p => {
      if (!p.id || Object.keys(p.patch).length === 0) return null;
      let targetId = p.id;
      const targetStudent = students.find(s => 
        s.id === p.id ||
        (s.nama && s.nama.trim().toLowerCase() === p.id.trim().toLowerCase()) ||
        (s.nisn && s.nisn === p.id) ||
        (s.nik && s.nik === p.id) ||
        (s.id_santri && s.id_santri === p.id)
      );
      if (targetStudent && targetStudent.id) {
        targetId = targetStudent.id;
      }
      return { id: targetId, patch: p.patch };
    }).filter(Boolean) as Array<{ id: string; patch: Record<string, unknown> }>;

    if (resolvedPatches.length === 0) return;

    // 2. Jika semua patch memiliki perubahan yang sama (misal batch unplot / assign), gunakan bulkPatch yang cepat & andal
    const firstPatchStr = JSON.stringify(resolvedPatches[0].patch);
    const isUniform = resolvedPatches.every(p => JSON.stringify(p.patch) === firstPatchStr);
    
    if (isUniform && resolvedPatches.length > 1) {
      const allIds = resolvedPatches.map(p => p.id);
      await studentsApi.bulkPatch(allIds, resolvedPatches[0].patch as any);
      invalidateStudentCache();
      return;
    }

    // 3. Simpan per patch dengan retry fallback
    for (const p of resolvedPatches) {
      try {
        await studentsApi.patch(p.id, p.patch as any);
      } catch (err: any) {
        console.warn(`[simpanPatchSantri] Patch ${p.id} gagal, mencoba bulkPatch:`, err);
        await studentsApi.bulkPatch([p.id], p.patch as any);
      }
    }
    invalidateStudentCache();
  }, [students]);

  // ─── NFC Tap Setoran & Presensi States ─────────────────────────────
  const [isNfcScanActive, setIsNfcScanActive] = useState(false);
  const [showQrFallback, setShowQrFallback] = useState(false);
  const [isSetoranDialogOpen, setIsSetoranDialogOpen] = useState(false);
  const [activeScannedStudent, setActiveScannedStudent] = useState<any | null>(null);

  // Form states setoran & presensi
  const [setoranKehadiran, setSetoranKehadiran] = useState<'Hadir' | 'Izin' | 'Sakit' | 'Alpa'>('Hadir');
  const [setoranJenis, setSetoranJenis] = useState<'Ziyadah' | "Muroja'ah">('Ziyadah');
  const [setoranSurah, setSetoranSurah] = useState('');
  const [setoranAyatMulai, setSetoranAyatMulai] = useState('1');
  const [setoranAyatSelesai, setSetoranAyatSelesai] = useState('');
  const [setoranJuz, setSetoranJuz] = useState('30');
  const [setoranHalaman, setSetoranHalaman] = useState('');
  const [setoranKelancaran, setSetoranKelancaran] = useState<'Mumtaz' | 'Jayyid Jiddan' | 'Jayyid' | 'Maqbul'>('Mumtaz');
  const [setoranCatatan, setSetoranCatatan] = useState('');
  const [ziyadahPreview, setZiyadahPreview] = useState<ZiyadahLineResult | null>(null);
  const [isCalculatingLines, setIsCalculatingLines] = useState(false);
  const [isSavingSetoran, setIsSavingSetoran] = useState(false);

  // Handler NFC Tap Card
  const handleNfcTap = useCallback((rawUid: string) => {
    const normUid = normalizeUid(rawUid);
    console.log("NFC Tap Detected in Halaqah:", normUid);
    
    let foundStudent = nfcUidMap?.get(normUid);
    if (!foundStudent) {
      foundStudent = students.find((s: any) => {
        const u = s.nfcUid || s.nfc_uid || s.cardUid;
        return u && matchNfcUids(u, normUid);
      });
    }

    if (foundStudent) {
      // Audio Bip
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g);
        g.connect(ctx.destination);
        osc.frequency.value = 987.77;
        g.gain.setValueAtTime(0.12, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.18);
      } catch {}

      setActiveScannedStudent(foundStudent);
      setIsSetoranDialogOpen(true);
      toast({
        title: "Kartu Santri Terdeteksi! 🎯",
        description: `Santri: ${foundStudent.nama} (${foundStudent.kelas || 'Halaqah'})`,
      });
    } else {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g);
        g.connect(ctx.destination);
        osc.frequency.value = 300;
        g.gain.setValueAtTime(0.15, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } catch {}

      toast({
        title: "Kartu Tidak Dikenal ⚠️",
        description: `UID ${normUid} belum terdaftar pada santri manapun. Silakan registrasikan di menu Registrasi NFC.`,
        variant: "destructive",
      });
    }
  }, [nfcUidMap, students, toast]);

  const {
    isScanning: isNfcScanning,
    mode: nfcMode,
    error: nfcError,
    startScan: startNfcScan,
    stopScan: stopNfcScan,
    requestUsbDevice
  } = useNfcScanner({
    onUidRead: handleNfcTap,
    onError: (err) => {
      toast({
        title: "NFC Error",
        description: err.message,
        variant: "destructive",
      });
    }
  });

  // Live calculation of lines & juz increment when Ziyadah input changes
  useEffect(() => {
    if (setoranJenis !== 'Ziyadah' || !setoranSurah.trim()) {
      setZiyadahPreview(null);
      return;
    }
    let isCancelled = false;
    setIsCalculatingLines(true);
    calculateZiyadahLines(setoranSurah.trim(), setoranAyatMulai, setoranAyatSelesai)
      .then((res) => {
        if (!isCancelled) {
          setZiyadahPreview(res);
          setIsCalculatingLines(false);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setZiyadahPreview(null);
          setIsCalculatingLines(false);
        }
      });
    return () => { isCancelled = true; };
  }, [setoranJenis, setoranSurah, setoranAyatMulai, setoranAyatSelesai]);

  // Handler Simpan Setoran
  // Presensi halaqah tidak lagi dicatat di sini — satu pintu kini di Halaqah Saya
  // (yang otomatis memmirror ke tabel absensi; lihat lib/halaqahPresensi.ts).
  const handleSaveSetoranAndPresensi = async () => {
    if (!activeScannedStudent) return;
    setIsSavingSetoran(true);
    const now = new Date();
    const dateStr = format(now, 'yyyy-MM-dd');

    try {
      let extraDesc = "";
      // Catat ringkasan setoran terakhir di profil santri (riwayat setoran berasal dari Mootabaah)
      if (setoranKehadiran === 'Hadir' && setoranSurah.trim()) {
        const studentPayload: any = {
          lastSetoran: {
            surah: setoranSurah.trim(),
            juz: setoranJuz,
            kelancaran: setoranKelancaran,
            tanggal: dateStr,
            jenis: setoranJenis,
            ayatMulai: setoranAyatMulai,
            ayatSelesai: setoranAyatSelesai
          },
          updatedAt: new Date().toISOString(),
        };

        // JIKA ZIYADAH: Hitung baris dan otomatis tambahkan ke totalHafalan
        if (setoranJenis === 'Ziyadah') {
          try {
            const lineCalc = ziyadahPreview || await calculateZiyadahLines(setoranSurah.trim(), setoranAyatMulai, setoranAyatSelesai);
            if (lineCalc && lineCalc.totalLines > 0) {
              const currentTotal = Number(activeScannedStudent.totalHafalan || 0);
              const inc = lineCalc.juzIncrement > 0 ? lineCalc.juzIncrement : Number((lineCalc.totalLines / 300).toFixed(2));
              const newTotal = Number((currentTotal + inc).toFixed(2));
              studentPayload.totalHafalan = newTotal;
              extraDesc = ` • +${lineCalc.totalLines} Baris (+${inc} Juz) ➜ Total: ${newTotal} Juz`;
            }
          } catch (calcErr) {
            console.warn('[HalaqahPage] Gagal hitung baris ziyadah:', calcErr);
          }
        }

        await syncStudentUpdate(activeScannedStudent.id, studentPayload);
        refetchStudents();
      }

      toast({
        title: "Setoran Berhasil Disimpan! 🎉",
        description: `${activeScannedStudent.nama} • Status: ${setoranKehadiran} • Setoran: ${setoranJenis} (${setoranSurah || '-'})${extraDesc}`,
      });

      setIsSetoranDialogOpen(false);
      setActiveScannedStudent(null);
      setSetoranSurah('');
      setSetoranAyatMulai('1');
      setSetoranAyatSelesai('');
      setSetoranCatatan('');
    } catch (err: any) {
      console.error("Gagal menyimpan setoran:", err);
      toast({
        title: "Gagal Menyimpan",
        description: err?.message || "Terjadi kesalahan saat menyimpan data setoran.",
        variant: "destructive",
      });
    } finally {
      setIsSavingSetoran(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInst, setSelectedInst] = useState(() => (lockedInstitution || (activeLembaga && activeLembaga !== 'ALL' ? activeLembaga : 'all')));

  // Sync selectedInst when lockedInstitution or activeLembaga changes
  useEffect(() => {
    if (lockedInstitution) {
      setSelectedInst(lockedInstitution);
    } else if (activeLembaga && activeLembaga !== 'ALL') {
      setSelectedInst(activeLembaga);
    } else {
      setSelectedInst('all');
    }
  }, [lockedInstitution, activeLembaga]);
  const [selectedKelas, setSelectedKelas] = useState('all');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<any>(null);
  const [activeGroupTab, setActiveGroupTab] = useState<string>('Semua');
  const [searchStudentInput, setSearchStudentInput] = useState<string>('');
  const [isEditNameOpen, setIsEditNameOpen] = useState(false);
  const [newRenameGroupInput, setNewRenameGroupInput] = useState('');
  const [detailModalSelectedIds, setDetailModalSelectedIds] = useState<string[]>([]);
  const [isBatchRenameSubgroupOpen, setIsBatchRenameSubgroupOpen] = useState(false);
  const [batchRenameInput, setBatchRenameInput] = useState('');
  const [isBatchRenamingSubgroup, setIsBatchRenamingSubgroup] = useState(false);
  const [subgroupSearchQuery, setSubgroupSearchQuery] = useState('');

  const [modalSelectedKelas, setModalSelectedKelas] = useState<string>('all');

  // State for Transfer / Alihkan Kelompok ke Guru Baru
  const [isTransferGroupOpen, setIsTransferGroupOpen] = useState(false);
  const [transferTargetMode, setTransferTargetMode] = useState<'subgroup' | 'all'>('subgroup');
  const [transferTargetTeacher, setTransferTargetTeacher] = useState('');
  const [transferTeacherSelectMode, setTransferTeacherSelectMode] = useState<'select' | 'manual'>('select');
  const [transferTeacherSearch, setTransferTeacherSearch] = useState('');
  const [transferHalaqahName, setTransferHalaqahName] = useState('');
  const [isTransferringGroup, setIsTransferringGroup] = useState(false);

  // State for Transfer Santri Terpilih di dalam Detail Modal
  const [isTransferSelectedStudentsOpen, setIsTransferSelectedStudentsOpen] = useState(false);
  const [transferSelectedTargetTeacher, setTransferSelectedTargetTeacher] = useState('');
  const [transferSelectedTeacherSelectMode, setTransferSelectedTeacherSelectMode] = useState<'select' | 'manual'>('select');
  const [transferSelectedTeacherSearch, setTransferSelectedTeacherSearch] = useState('');
  const [transferSelectedHalaqahName, setTransferSelectedHalaqahName] = useState('');
  const [transferSelectedHalaqahSelectMode, setTransferSelectedHalaqahSelectMode] = useState<'select' | 'manual'>('select');
  const [transferSelectedHalaqahSearch, setTransferSelectedHalaqahSearch] = useState('');
  const [isTransferringSelectedStudents, setIsTransferringSelectedStudents] = useState(false);

  const openGroupModal = (group: any, initialTab?: string) => {
    const tabs = Array.from(group.nameCandidates || []) as string[];
    const targetTab = initialTab || (tabs.length === 1 ? tabs[0] : 'Semua');
    setActiveGroupTab(targetTab);
    setSearchStudentInput('');
    setDetailModalSelectedIds([]);
    setModalSelectedKelas('all');
    setSelectedGroup(group);
  };

  useEffect(() => {
    if (selectedGroup) {
      setSearchStudentInput('');
      setDetailModalSelectedIds([]);
      setModalSelectedKelas('all');
    }
  }, [selectedGroup]);
  
  // State for Bulk Delete Groups
  const [isBulkDeleteMode, setIsBulkDeleteMode] = useState(false);
  const [selectedGroupIdsForDelete, setSelectedGroupIdsForDelete] = useState<string[]>([]);
  const [isDeletingBulkGroups, setIsDeletingBulkGroups] = useState(false);
  const [isRenamingGroup, setIsRenamingGroup] = useState(false);
  
  const [isManageMembersOpen, setIsManageMembersOpen] = useState(false);
  const [localStudentSearch, setLocalStudentSearch] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [isProcessingMember, setIsProcessingMember] = useState(false);
  const [localMemberSearch, setLocalMemberSearch] = useState('');
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [modalSelectedIds, setModalSelectedIds] = useState<string[]>([]);
  
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [activeTab, setActiveTab] = useState<'halaqah' | 'database' | 'smart-builder'>('halaqah');
  const [localDatabaseSearch, setLocalDatabaseSearch] = useState('');
  const [databaseSearchQuery, setDatabaseSearchQuery] = useState('');
  const [displayLimitDb, setDisplayLimitDb] = useState(50);
  const [selectedLembaga, setSelectedLembaga] = useState(() => (lockedInstitution || (activeLembaga && activeLembaga !== 'ALL' ? activeLembaga : 'all')));
  const [selectedKelasDb, setSelectedKelasDb] = useState('all');
  const [selectedHalaqahFilter, setSelectedHalaqahFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [selectedAngkatanDb, setSelectedAngkatanDb] = useState('all');
  const [showPasteSelector, setShowPasteSelector] = useState(false);
  const [pasteFilterIds, setPasteFilterIds] = useState<string[] | null>(null);

  // Sync selectedLembaga when lockedInstitution or activeLembaga changes
  useEffect(() => {
    if (lockedInstitution) {
      setSelectedLembaga(lockedInstitution);
    } else if (activeLembaga && activeLembaga !== 'ALL') {
      setSelectedLembaga(activeLembaga);
    } else {
      setSelectedLembaga('all');
    }
  }, [lockedInstitution, activeLembaga]);

  // Reset activeTab if user cannot manage halaqah and tab is smart-builder
  useEffect(() => {
    if (!canManageHalaqah && activeTab === 'smart-builder') {
      setActiveTab('halaqah');
    }
  }, [canManageHalaqah, activeTab]);

  // Debounce for databaseSearchQuery
  useEffect(() => {
    const handler = setTimeout(() => {
      setDatabaseSearchQuery(localDatabaseSearch);
    }, 300);
    return () => clearTimeout(handler);
  }, [localDatabaseSearch]);

  // Debounce for studentSearchQuery
  useEffect(() => {
    const handler = setTimeout(() => {
      setStudentSearchQuery(localStudentSearch);
    }, 300);
    return () => clearTimeout(handler);
  }, [localStudentSearch]);

  // Debounce for memberSearchQuery
  useEffect(() => {
    const handler = setTimeout(() => {
      setMemberSearchQuery(localMemberSearch);
    }, 200);
    return () => clearTimeout(handler);
  }, [localMemberSearch]);

  // Reset modal search when opened/closed/changed
  useEffect(() => {
    setLocalMemberSearch('');
    setMemberSearchQuery('');
    setModalSelectedIds([]);
  }, [isManageMembersOpen, selectedGroup]);


  // Reset displayLimitDb when database filters change
  useEffect(() => {
    setDisplayLimitDb(50);
  }, [databaseSearchQuery, selectedLembaga, selectedKelasDb, selectedAngkatanDb, selectedHalaqahFilter]);
  
  // Bulk assign states
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Clear selected checkboxes when academic year changes
  useEffect(() => {
    setSelectedStudentIds([]);
  }, [selectedAcademicYear]);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkHalaqahName, setBulkHalaqahName] = useState('');
  const [bulkGuruName, setBulkGuruName] = useState('');
  const [bulkGuruSelectMode, setBulkGuruSelectMode] = useState<'select' | 'manual'>('select');
  const [bulkHalaqahSelectMode, setBulkHalaqahSelectMode] = useState<'select' | 'manual'>('select');
  const [bulkHalaqahSearch, setBulkHalaqahSearch] = useState('');
  const [bulkGuruSearch, setBulkGuruSearch] = useState('');

  // Create Group Dialog States
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupLembaga, setNewGroupLembaga] = useState('');
  const [newGroupTeacher, setNewGroupTeacher] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [isDeletingGroup, setIsDeletingGroup] = useState(false);

  const teacherOptions = useMemo(() => {
    // Gunakan Map dengan clean key untuk deduplikasi konsisten
    const map = new Map<string, string>(); // cleanKey -> displayName

    const addTeacher = (rawName: string) => {
      const display = stripTeacherPrefix(rawName).trim();
      if (!display) return;
      const key = display.toLowerCase();
      // Jika belum ada, tambahkan. Jika sudah ada, gunakan isSameTeacher untuk cek duplikat
      const existingKey = Array.from(map.keys()).find(k => isSameTeacher(map.get(k)!, display));
      if (!existingKey) {
        map.set(key, display);
      }
    };

    // Guru Tahfizh / Musyrif atau staf yang memegang penugasan halaqah (rangkap Wali Kelas)
    (authorizedStaffList || []).forEach(staff => {
      if (!staff.name || !staff.name.trim()) return;
      if (isKandidatGuruHalaqah(staff)) {
        addTeacher(staff.name.trim());
      }
    });

    return Array.from(map.values()).filter(Boolean).sort();
  }, [authorizedStaffList]);

  const modalAvailableKelas = useMemo(() => {
    if (!selectedGroup || !selectedGroup.students) return [];
    const set = new Set<string>();
    selectedGroup.students.forEach((s: any) => {
      if (s.kelas && s.kelas !== '-') {
        set.add(s.kelas);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }, [selectedGroup]);



  const availableAngkatanDb = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => {
      if (selectedLembaga !== 'all') {
        const inst = formatInstitution(s.tingkat || s.institution || '');
        if (inst !== selectedLembaga) return;
      }
      const angkatan = getStudentAngkatan(s);
      if (angkatan && angkatan !== 'Tidak Diketahui') {
        set.add(angkatan);
      }
    });
    return sortAngkatanList(Array.from(set));
  }, [students, selectedLembaga]);

  // Reset selectedAngkatanDb jika pilihan saat ini tidak ada di lembaga yang dipilih
  useEffect(() => {
    if (selectedAngkatanDb !== 'all' && !availableAngkatanDb.includes(selectedAngkatanDb)) {
      setSelectedAngkatanDb('all');
    }
  }, [availableAngkatanDb, selectedAngkatanDb]);

  const handleExportExcel = () => {
    const studentsToExport = activeTab === 'database' ? filteredDatabaseStudents : filteredStudents;
    const activeStudents = studentsToExport.filter(s => {
      if (selectedAcademicYear !== 'active') return true;
      const st = (s.status || 'Aktif').toLowerCase().trim();
      return st === 'aktif';
    });
    
    if (activeStudents.length === 0) {
      toast({ title: 'Tidak ada data santri aktif yang cocok dengan filter', variant: 'destructive' });
      return;
    }

    const dataToExport = activeStudents.map(s => ({
      'NISN': s.nisn || '',
      'Nama Santri': s.nama || '',
      'Kelas': s.kelas || '',
      'Lembaga': formatInstitution(s.tingkat || ''),
      'Nama Halaqah': s.namaHalaqah || '',
      'Guru Halaqah': s.guruHalaqah || ''
    }));

    try {
      const ws = XLSX.utils.json_to_sheet(dataToExport);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data Halaqah');
      
      ws['!cols'] = [
        { wch: 16 }, // NISN
        { wch: 32 }, // Nama Santri
        { wch: 10 }, // Kelas
        { wch: 12 }, // Lembaga
        { wch: 20 }, // Nama Halaqah
        { wch: 28 }  // Guru Halaqah
      ];

      XLSX.writeFile(wb, `Data_Halaqah_Santri_${new Date().getFullYear()}.xlsx`);
      toast({ title: 'Ekspor Berhasil', description: `Berhasil mengekspor ${activeStudents.length} data santri.`, variant: 'default' });
    } catch (error) {
      console.error(error);
      toast({ title: 'Ekspor Gagal', description: 'Terjadi kesalahan saat mengekspor data.', variant: 'destructive' });
    }
  };

  const availableKelas = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => { 
      const sInst = formatInstitution(s.tingkat || '').toLowerCase().trim();
      const targetInst = formatInstitution(selectedInst || '').toLowerCase().trim();
      if (s.kelas && (selectedInst === 'all' || s.tingkat === selectedInst || sInst === targetInst)) {
        set.add(s.kelas); 
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }, [students, selectedInst]);

  useEffect(() => {
    if (selectedKelas !== 'all' && !availableKelas.includes(selectedKelas)) {
      setSelectedKelas('all');
    }
  }, [availableKelas, selectedKelas]);


  useEffect(() => {
    if (isBulkAssignOpen) {
      setBulkGuruSelectMode('select');
      setBulkGuruName('');
    }
  }, [isBulkAssignOpen]);

  const availableHalaqah = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => { 
      const h = s.namaHalaqah || s.guruHalaqah;
      if (h) {
        const clean = stripTeacherPrefix(h).trim();
        if (clean && clean.toLowerCase() !== 'alif') set.add(clean);
      } 
    });
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const hName = s.namaHalaqah || s.guruHalaqah || 'Belum Terplot';
      const tName = s.guruHalaqah || '';
      
      const matchKelas = selectedKelas === 'all' || (s.kelas || '').trim().toLowerCase() === selectedKelas.trim().toLowerCase();
      const sInst = formatInstitution(s.tingkat || '').toLowerCase().trim();
      const targetInst = formatInstitution(selectedInst || '').toLowerCase().trim();
      const matchInst = selectedInst === 'all' || s.tingkat === selectedInst || sInst === targetInst;
      
      const qLower = searchQuery.toLowerCase();
      const matchSearch = searchQuery === '' || 
                          hName.toLowerCase().includes(qLower) || 
                          tName.toLowerCase().includes(qLower) || 
                          String(s.nama || '').toLowerCase().includes(qLower) ||
                          (s.nis && String(s.nis).toLowerCase().includes(qLower)) ||
                          (s.nisn && String(s.nisn).toLowerCase().includes(qLower));
                          
      return matchKelas && matchInst && matchSearch;
    });
  }, [students, selectedKelas, selectedInst, searchQuery]);

  const halaqahGroups = useMemo(() => {
    const groups: any = {};

    // Helper untuk mencari nama resmi bergelar dari daftar staf resmi
    const findOfficialTeacherName = (name: string): string => {
      const stripped = stripTeacherPrefix(name).trim();
      if (!stripped) return name;
      const strippedLower = stripped.toLowerCase();

      // 0. Prioritaskan exact match (case-insensitive) sebelum fuzzy matching
      const exactOption = teacherOptions.find(t => t.toLowerCase() === strippedLower);
      if (exactOption) return exactOption;

      const exactStaff = (authorizedStaffList || []).find(
        s => s.name && stripTeacherPrefix(s.name).trim().toLowerCase() === strippedLower
      );
      if (exactStaff?.name) return stripTeacherPrefix(exactStaff.name).trim();

      // 1. Cek dari teacherOptions (sudah terfilter guru tahfizh/musyrif dengan gelar)
      const fromOptions = teacherOptions.find(t => isSameTeacher(t, stripped));
      if (fromOptions) return fromOptions;

      // 2. Cek dari authorizedStaffList secara keseluruhan
      const fromAllStaff = (authorizedStaffList || []).find(s => s.name && isSameTeacher(s.name, stripped));
      if (fromAllStaff?.name) return stripTeacherPrefix(fromAllStaff.name).trim();

      return stripped;
    };

    students.forEach(s => {
      const lembaga = (s.tingkat || 'MTA').trim();
      
      // Group by guruHalaqah first, fallback to namaHalaqah if no guru is set.
      if (!punyaHalaqah(s)) return;
      const rawGKeyBase = kunciHalaqahSantri(s);
      
      // Gunakan nama kanonikal resmi jika cocok dengan staf bergelar
      const canonicalTeacher = findOfficialTeacherName(rawGKeyBase);
      const groupKey = canonicalTeacher.toLowerCase();
      
      if (!groups[groupKey]) {
        groups[groupKey] = {
          nameCandidates: new Set<string>(),
          teacherCandidates: {},
          teacher: canonicalTeacher,
          students: [],
          lembagaSet: new Set<string>(),
          lembaga: lembaga,
          id: groupKey.replace(/\s+/g, '-').toLowerCase()
        };
      }
      
      groups[groupKey].lembagaSet.add(lembaga);
      
      if (s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot') {
        groups[groupKey].nameCandidates.add(s.namaHalaqah);
      }
      
      const rawTName = s.guruHalaqah?.trim() || 'Belum Ditentukan';
      const tName = rawTName === 'Belum Ditentukan' 
        ? rawTName 
        : findOfficialTeacherName(rawTName);
        
      groups[groupKey].teacherCandidates[tName] = (groups[groupKey].teacherCandidates[tName] || 0) + 1;
      
      groups[groupKey].students.push(s);
    });

    const finalizedGroups = Object.values(groups).map((g: any) => {
      const official = findOfficialTeacherName(g.teacher);
      if (official) {
        g.teacher = official;
      } else {
        const candidates = Object.entries(g.teacherCandidates);
        if (candidates.length > 0) {
          candidates.sort((a: any, b: any) => b[1] - a[1]);
          g.teacher = candidates[0][0];
        }
      }

      g.lembaga = Array.from(g.lembagaSet).sort().join(', ');
      
      const names = Array.from(g.nameCandidates) as string[];
      if (names.length > 0) {
        g.name = names.join(', ');
      } else {
        g.name = g.teacher;
      }
      
      return g;
    });

    return finalizedGroups.sort((a, b) => {
      if (a.teacher === 'Belum Ditentukan' && b.teacher !== 'Belum Ditentukan') return 1;
      if (b.teacher === 'Belum Ditentukan' && a.teacher !== 'Belum Ditentukan') return -1;
      const teacherCompare = (a.teacher || '').localeCompare(b.teacher || '');
      if (teacherCompare !== 0) return teacherCompare;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [students, teacherOptions, authorizedStaffList]);

  const filteredGroups = useMemo(() => {
    return halaqahGroups.filter(g => {
      const matchesSearch = searchQuery === '' || 
                            g.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            g.teacher.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            g.students.some((s: any) => s.nama.toLowerCase().includes(searchQuery.toLowerCase()));
      const normalizedSelectedInst = (selectedInst || '').trim().toLowerCase();
      const groupLembagaList = (g.lembaga || '').split(',').map((v: string) => v.trim().toLowerCase()).filter(Boolean);
      const matchesInst = selectedInst === 'all' || groupLembagaList.includes(normalizedSelectedInst) || g.students.some((s: any) => (s.tingkat || '').trim().toLowerCase() === normalizedSelectedInst);
      const matchesKelas = selectedKelas === 'all' || g.students.some((s: any) => (s.kelas || '').trim().toLowerCase() === (selectedKelas || '').trim().toLowerCase());
      
      return matchesSearch && matchesInst && matchesKelas;
    });
  }, [halaqahGroups, searchQuery, selectedInst, selectedKelas]);

  const subgroupGroupOptions = useMemo(() => {
    const map = new Map<string, { name: string; teacher: string; lembaga: string; studentCount: number }>();
    
    halaqahGroups.forEach((g: any) => {
      if (g.nameCandidates) {
        g.nameCandidates.forEach((candidateName: string) => {
          if (candidateName && candidateName !== '-' && candidateName !== 'Belum Terplot') {
            const count = students.filter((s: any) => s.namaHalaqah === candidateName).length;
            map.set(candidateName, {
              name: candidateName,
              teacher: g.teacher || 'Belum Ditentukan',
              lembaga: g.lembaga || '',
              studentCount: count
            });
          }
        });
      }
    });

    students.forEach((s: any) => {
      const h = s.namaHalaqah;
      if (h && h !== '-' && h !== 'Belum Terplot' && !map.has(h)) {
        const count = students.filter((st: any) => st.namaHalaqah === h).length;
        map.set(h, {
          name: h,
          teacher: s.guruHalaqah || 'Belum Ditentukan',
          lembaga: s.tingkat || '',
          studentCount: count
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (selectedGroup) {
        const isTeacherA = a.teacher === selectedGroup.teacher ? 0 : 1;
        const isTeacherB = b.teacher === selectedGroup.teacher ? 0 : 1;
        if (isTeacherA !== isTeacherB) return isTeacherA - isTeacherB;
      }
      return a.name.localeCompare(b.name);
    });
  }, [halaqahGroups, students, selectedGroup]);

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    toast({ title: 'Memproses file...', description: 'Sedang membaca data Excel, mohon tunggu.', variant: 'default' });
    const reader = new FileReader();
    
    reader.onload = async (evt) => {
      try {
        const dataBuffer = evt.target?.result;
        const wb = XLSX.read(dataBuffer, { type: 'array' });
        let allData: any[] = [];
        wb.SheetNames.forEach(sheetName => {
           const ws = wb.Sheets[sheetName];
           const sheetData = XLSX.utils.sheet_to_json(ws) as any[];
           allData = [...allData, ...sheetData];
        });

        const patchList: Array<{ id: string; patch: Record<string, unknown> }> = [];
        const upsertList: any[] = [];
        let updatedCount = 0;
        let createdCount = 0;
        const studentMapByNisn = new Map();
        const studentMapByNik = new Map();
        const studentMapByNis = new Map();
        const studentMapByName = new Map();
        students.forEach(s => {
          if (s.nisn) studentMapByNisn.set(String(s.nisn).trim().toLowerCase(), s);
          if (s.nik) studentMapByNik.set(String(s.nik).trim().toLowerCase(), s);
          if (s.nis) studentMapByNis.set(String(s.nis).trim().toLowerCase(), s);
          if (s.nama) studentMapByName.set(String(s.nama).trim().toLowerCase(), s);
        });

        allData.forEach((row) => {
          const normalizedRow: any = {};
          Object.keys(row).forEach(k => { normalizedRow[k.trim().toLowerCase()] = row[k]; });

          // Read all columns from Excel
          const rowNis = String(row.NIS || row.nis || normalizedRow['nis'] || '').trim();
          const rowNisn = String(row.NISN || row.nisn || normalizedRow['nisn'] || '').trim();
          const rowNik = String(row.NIK || row.nik || normalizedRow['nik'] || '').trim();
          const rowNamaHalaqah = normalisasiNamaHalaqah(String(row['Nama Halaqah'] || row.namaHalaqah || normalizedRow['nama halaqah'] || '').trim());
          const rowGuruHalaqah = String(row['Guru Halaqah'] || row.guruHalaqah || normalizedRow['guru halaqah'] || '').trim();
          const rowKelasRaw = String(row.Kelas || row.kelas || '').trim();
          let rowKelas = rowKelasRaw.toUpperCase().replace(/KELAS\s*/g, '').trim();
          const rowNamaSantri = String(row['Nama Santri'] || row.namaSantri || normalizedRow['nama santri'] || normalizedRow['nama'] || '').trim();
          const rowLembaga = String(row.Lembaga || row.lembaga || normalizedRow['tingkat'] || '').trim();

          if (!rowNamaSantri) return;

          let targetStudent = null;
          if (rowNisn && studentMapByNisn.has(rowNisn.toLowerCase())) {
            targetStudent = studentMapByNisn.get(rowNisn.toLowerCase());
          } else if (rowNik && studentMapByNik.has(rowNik.toLowerCase())) {
            targetStudent = studentMapByNik.get(rowNik.toLowerCase());
          } else if (rowNis && studentMapByNis.has(rowNis.toLowerCase())) {
            targetStudent = studentMapByNis.get(rowNis.toLowerCase());
          } else if (rowNamaSantri && studentMapByName.has(rowNamaSantri.toLowerCase())) {
            targetStudent = studentMapByName.get(rowNamaSantri.toLowerCase());
          }

          if (targetStudent) {
            const patch: Record<string, unknown> = {
              namaHalaqah: rowNamaHalaqah,
              guruHalaqah: rowGuruHalaqah,
            };
            if (rowKelas) patch.kelas = rowKelas;
            if (rowLembaga) patch.tingkat = rowLembaga;
            if (rowNisn) patch.nisn = rowNisn;
            if (rowNik) patch.nik = rowNik;

            patchList.push({ id: targetStudent.id, patch });
            updatedCount++;
          } else {
            // Santri baru: ID dibuat di browser, disimpan via bulk upsert D1
            upsertList.push({
              id: crypto.randomUUID(),
              nama: rowNamaSantri,
              nis: rowNis || null,
              nisn: rowNisn || null,
              nik: rowNik || null,
              namaHalaqah: rowNamaHalaqah,
              guruHalaqah: rowGuruHalaqah,
              kelas: rowKelas,
              tingkat: rowLembaga,
              points: 0,
              status: 'Aktif',
              dormitory: 'Non Asrama'
            });
            createdCount++;
          }
        });

        if (patchList.length > 0 || upsertList.length > 0) {
          if (upsertList.length > 0) await studentsApi.bulkUpsert(upsertList as any);
          if (patchList.length > 0) await simpanPatchSantri(patchList);
          await refetchStudents();
          toast({ title: 'Berhasil Import', description: `${updatedCount} diperbarui, ${createdCount} ditambah.`, variant: 'default' });
          setIsImportOpen(false);
        }
      } catch (err) {
        toast({ title: 'Gagal Import', description: 'File tidak terbaca.', variant: 'destructive' });
      } finally {
        setImporting(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };


  const handleRenameGroup = async () => {
    if (!selectedGroup || !newRenameGroupInput.trim()) return;
    const newName = normalisasiNamaHalaqah(newRenameGroupInput.trim());

    const v = validateHalaqahName(newName, selectedGroup.lembaga);
    if (!v.isValid && selectedGroup.lembaga !== 'MTA') {
      toast({ title: "Format Tidak Valid", description: v.expectedFormat, variant: "destructive" });
      return;
    }

    try {
      setIsRenamingGroup(true);
      // Tulis ke Cloudflare D1 (SSOT — wajib agar refetchStudents menampilkan data terbaru)
      await simpanPatchSantri(selectedGroup.students.map((s: any) => ({
        id: s.id,
        patch: { namaHalaqah: newName }
      })));

      setSelectedGroup((prev: any) => ({
        ...prev,
        name: newName,
        students: prev.students.map((s: any) => ({ ...s, namaHalaqah: newName }))
      }));

      await refetchStudents();
      toast({ title: "Nama Kelompok Berhasil Diperbarui", variant: "default" });
      setIsEditNameOpen(false);
    } catch (error) {
      toast({ title: "Gagal Memperbarui", variant: "destructive" });
    } finally {
      setIsRenamingGroup(false);
    }
  };

  const handleBatchRenameSelectedStudents = async () => {
    if (!selectedGroup || detailModalSelectedIds.length === 0 || !batchRenameInput.trim()) return;
    const newName = normalisasiNamaHalaqah(batchRenameInput.trim());
    // Validate using auto-detected lembaga from target name, not source group's lembaga
    const v = validateHalaqahName(newName);
    if (!v.isValid) {
      toast({ title: "Format Tidak Valid", description: v.expectedFormat, variant: "destructive" });
      return;
    }

    try {
      setIsBatchRenamingSubgroup(true);
      await simpanPatchSantri(detailModalSelectedIds.map((id: string) => ({
        id,
        patch: { namaHalaqah: newName }
      })));

      const updatedStudents = selectedGroup.students.map((s: any) => 
        detailModalSelectedIds.includes(s.id) ? { ...s, namaHalaqah: newName } : s
      );

      const updatedNameCandidates = new Set<string>();
      updatedStudents.forEach((s: any) => {
        if (s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot') {
          updatedNameCandidates.add(s.namaHalaqah);
        }
      });

      setSelectedGroup((prev: any) => ({
        ...prev,
        students: updatedStudents,
        nameCandidates: updatedNameCandidates,
        name: Array.from(updatedNameCandidates).join(', ') || prev.teacher
      }));

      await refetchStudents();
      toast({ 
        title: "Berhasil Dipisahkan!", 
        description: `${detailModalSelectedIds.length} santri berhasil diubah kelompoknya menjadi "${newName}".`,
        variant: "default" 
      });
      setDetailModalSelectedIds([]);
      setIsBatchRenameSubgroupOpen(false);
      setBatchRenameInput('');
    } catch (error) {
      toast({ title: "Gagal Memperbarui", variant: "destructive" });
    } finally {
      setIsBatchRenamingSubgroup(false);
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    try {
      setIsProcessingMember(true);
      await simpanPatchSantri([{ id: studentId, patch: { namaHalaqah: "", guruHalaqah: "" } }]);
      if (selectedGroup) {
        setSelectedGroup({ 
          ...selectedGroup, 
          students: selectedGroup.students.filter((s: any) => 
            s.id !== studentId && 
            String(s.nama || '').trim().toLowerCase() !== String(studentId).trim().toLowerCase()
          ) 
        });
      }
      await refetchStudents();
      toast({ title: "Berhasil Dikeluarkan", variant: "default" });
    } catch (error) {
      toast({ title: "Gagal Mengeluarkan", variant: "destructive" });
    } finally {
      setIsProcessingMember(false);
    }
  };

  const handleBatchUnplotStudents = async () => {
    if (detailModalSelectedIds.length === 0) return;
    const ok = await confirm({
      title: `Keluarkan ${detailModalSelectedIds.length} santri terpilih?`,
      description: 'Santri terpilih akan dilepas dari halaqah ini.',
      confirmLabel: 'Keluarkan',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      setIsProcessingMember(true);
      const targetIds = [...detailModalSelectedIds];
      // Simpan batch unplot ke Cloudflare D1
      await simpanPatchSantri(targetIds.map((id: string) => ({
        id,
        patch: { namaHalaqah: "", guruHalaqah: "" }
      })));

      const targetIdSet = new Set(targetIds.map(id => String(id).toLowerCase().trim()));
      const updatedStudents = selectedGroup.students.filter((s: any) => 
        !targetIds.includes(s.id) && !targetIdSet.has(String(s.nama || '').toLowerCase().trim())
      );
      const updatedNameCandidates = new Set<string>();
      updatedStudents.forEach((s: any) => {
        if (s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot') {
          updatedNameCandidates.add(s.namaHalaqah);
        }
      });

      setSelectedGroup({
        ...selectedGroup,
        students: updatedStudents,
        nameCandidates: updatedNameCandidates,
        name: Array.from(updatedNameCandidates).join(', ') || selectedGroup.teacher
      });

      await refetchStudents();
      toast({ 
        title: "Santri Dikeluarkan", 
        description: `${targetIds.length} santri terpilih berhasil dikeluarkan dari halaqah.`,
        variant: "default" 
      });
      setDetailModalSelectedIds([]);
    } catch (error) {
      console.error(error);
      toast({ title: "Gagal Mengeluarkan Santri", variant: "destructive" });
    } finally {
      setIsProcessingMember(false);
    }
  };

  const handleAddStudent = async (student: any) => {
    if (!selectedGroup) return;
    try {
      setIsProcessingMember(true);
      await simpanPatchSantri([{ id: student.id, patch: { namaHalaqah: selectedGroup.name, guruHalaqah: selectedGroup.teacher } }]);
      setSelectedGroup({ ...selectedGroup, students: [...selectedGroup.students, { ...student, namaHalaqah: selectedGroup.name, guruHalaqah: selectedGroup.teacher }] });
      await refetchStudents();
      toast({ title: "Berhasil Ditambahkan", variant: "default" });
    } catch (error) {
      toast({ title: "Gagal Menambahkan", variant: "destructive" });
    } finally {
      setIsProcessingMember(false);
    }
  };

  const unassignedStudents = useMemo(() => {
    return students.filter(s => {
      const hName = s.namaHalaqah || s.guruHalaqah;
      const matchesSearch = s.nama.toLowerCase().includes(studentSearchQuery.toLowerCase());
      return !hName && matchesSearch;
    }).slice(0, 50);
  }, [students, studentSearchQuery]);

  // Filtered database students
  const filteredDatabaseStudents = useMemo(() => {
    return students.filter(s => {
      // Jika filter tempel teks aktif, prioritaskan santri yang cocok dari hasil tempel
      if (pasteFilterIds !== null && !pasteFilterIds.includes(s.id)) {
        return false;
      }

      const dbQLower = databaseSearchQuery.toLowerCase();
      const matchesSearch = databaseSearchQuery === '' || 
        String(s.nama || '').toLowerCase().includes(dbQLower) ||
        (s.nis && String(s.nis).toLowerCase().includes(dbQLower)) ||
        (s.nisn && String(s.nisn).toLowerCase().includes(dbQLower)) ||
        (s.nik && String(s.nik).toLowerCase().includes(dbQLower));
      
      const sInst = formatInstitution(s.tingkat || '').toLowerCase().trim();
      const targetInst = formatInstitution(selectedLembaga || '').toLowerCase().trim();
      const matchesLembaga = pasteFilterIds !== null || selectedLembaga === 'all' || s.tingkat === selectedLembaga || sInst === targetInst;
      const matchesKelas = pasteFilterIds !== null || selectedKelasDb === 'all' || s.kelas === selectedKelasDb;
      
      const studentAngkatan = getStudentAngkatan(s);
      const matchesAngkatan = pasteFilterIds !== null || selectedAngkatanDb === 'all' || 
        studentAngkatan === selectedAngkatanDb || 
        (s.angkatan && String(s.angkatan).trim().startsWith(selectedAngkatanDb));
      
      const hasHalaqah = punyaHalaqah(s);
      const matchesHalaqahFilter = pasteFilterIds !== null || selectedHalaqahFilter === 'all' || 
        (selectedHalaqahFilter === 'assigned' && hasHalaqah) ||
        (selectedHalaqahFilter === 'unassigned' && !hasHalaqah);
      
      return matchesSearch && matchesLembaga && matchesKelas && matchesAngkatan && matchesHalaqahFilter;
    });
  }, [students, databaseSearchQuery, selectedLembaga, selectedKelasDb, selectedAngkatanDb, selectedHalaqahFilter, pasteFilterIds]);

  // Available kelas for database tab
  const availableKelasDb = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => { 
      const sInst = formatInstitution(s.tingkat || '').toLowerCase().trim();
      const targetInst = formatInstitution(selectedLembaga || '').toLowerCase().trim();
      if (s.kelas && (selectedLembaga === 'all' || s.tingkat === selectedLembaga || sInst === targetInst)) {
        set.add(s.kelas); 
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }, [students, selectedLembaga]);

  // Bulk assign students to halaqah
  const handleBulkAssignToHalaqah = async (studentIds: string[], halaqahName: string, guruName: string) => {
    const namaBaku = normalisasiNamaHalaqah(halaqahName);
    try {
      setIsProcessingMember(true);
      await simpanPatchSantri(studentIds.map(id => ({
        id,
        patch: { namaHalaqah: namaBaku, guruHalaqah: guruName }
      })));
      await refetchStudents();
      toast({
        title: "Berhasil!",
        description: `${studentIds.length} santri berhasil ditambahkan ke ${namaBaku}`,
        variant: "default"
      });
    } catch (error) {
      toast({ title: "Gagal Menambahkan", variant: "destructive" });
    } finally {
      setIsProcessingMember(false);
    }
  };

  const handleBulkDeleteGroups = async () => {
    if (selectedGroupIdsForDelete.length === 0) return;
    try {
      setIsDeletingBulkGroups(true);
      let totalStudentsAffected = 0;

      const groupsToDelete = halaqahGroups.filter(g => selectedGroupIdsForDelete.includes(g.id));

      const patches: Array<{ id: string; patch: Record<string, unknown> }> = [];
      groupsToDelete.forEach(g => {
        g.students.forEach((s: any) => {
          patches.push({ id: s.id, patch: { namaHalaqah: "", guruHalaqah: "" } });
          totalStudentsAffected++;
        });
      });

      await simpanPatchSantri(patches);
      await refetchStudents();
      toast({
        title: "Berhasil Menghapus!",
        description: `${groupsToDelete.length} kelompok halaqah (${totalStudentsAffected} santri) berhasil dihapus.`,
        variant: "default"
      });

      setSelectedGroupIdsForDelete([]);
      setIsBulkDeleteMode(false);
    } catch (error) {
      toast({ title: "Gagal Menghapus Kelompok", variant: "destructive" });
    } finally {
      setIsDeletingBulkGroups(false);
    }
  };

  // Handle student selection
  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const selectAllFilteredStudents = () => {
    const allIds = filteredDatabaseStudents.map(s => s.id);
    setSelectedStudentIds(allIds);
  };

  const clearSelection = () => {
    setSelectedStudentIds([]);
  };

  const handleSingleUnassign = async (student: any) => {
    const ok = await confirm({
      title: `Lepas plotting halaqah ${student.nama}?`,
      description: 'Santri ini akan kembali berstatus belum memiliki halaqah.',
      confirmLabel: 'Lepas',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      setIsProcessingMember(true);
      await simpanPatchSantri([{ id: student.id, patch: { namaHalaqah: "", guruHalaqah: "" } }]);
      await refetchStudents();
      toast({ title: "Plotting Dilepas", description: `${student.nama} kini belum memiliki halaqah.` });
    } catch (error) {
      toast({ title: "Gagal Melepas Plotting", variant: "destructive" });
    } finally {
      setIsProcessingMember(false);
    }
  };

  const handleBatchUnassignSelected = async () => {
    if (selectedStudentIds.length === 0) return;
    const ok = await confirm({
      title: `Lepas plotting ${selectedStudentIds.length} santri terpilih?`,
      description: 'Santri terpilih akan dilepas dari halaqah masing-masing.',
      confirmLabel: 'Lepas',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      setIsProcessingMember(true);
      await simpanPatchSantri(selectedStudentIds.map(id => ({
        id,
        patch: { namaHalaqah: "", guruHalaqah: "" }
      })));
      await refetchStudents();
      toast({
        title: "Plotting Dilepas",
        description: `${selectedStudentIds.length} santri berhasil dilepas dari halaqah.`,
        variant: "default"
      });
      setSelectedStudentIds([]);
    } catch (error) {
      toast({ title: "Gagal Melepas Plotting", variant: "destructive" });
    } finally {
      setIsProcessingMember(false);
    }
  };

  // Handle bulk assign
  const handleBulkAssign = async () => {
    if (selectedStudentIds.length === 0) {
      toast({ title: "Pilih Santri", description: "Silakan pilih santri yang akan ditambahkan", variant: "destructive" });
      return;
    }
    if (!bulkHalaqahName.trim() || !bulkGuruName.trim()) {
      toast({ title: "Lengkapi Data", description: "Nama halaqah dan guru harus diisi", variant: "destructive" });
      return;
    }

    await handleBulkAssignToHalaqah(selectedStudentIds, bulkHalaqahName.trim(), bulkGuruName.trim());
    setSelectedStudentIds([]);
    setBulkHalaqahName('');
    setBulkGuruName('');
    setIsBulkAssignOpen(false);
  };

  // Validate Halaqah Name format
  const validateHalaqahName = (name: string, _lembaga?: string): { isValid: boolean; expectedFormat: string } => {
    const n = name.trim();

    // Auto-detect lembaga from the name prefix
    const upperN = n.toUpperCase();
    let detectedLembaga = _lembaga || '';
    if (/^MT HQ[\s-]/i.test(n))        detectedLembaga = 'MTA';
    else if (/^SA HQ[AI][\s-]/i.test(n)) detectedLembaga = 'SMAITA';
    else if (/^SM HQ[AI][\s-]/i.test(n)) detectedLembaga = 'SMPITA';
    else if (/^SD HQ[AI][\s-]/i.test(n)) detectedLembaga = 'SDITA';

    if (detectedLembaga === 'MTA') {
      // Accept both "MT HQ 001" (space) and "MT HQ-001" (dash)
      const regex = /^MT HQ[\s-]\d+$/i;
      return {
        isValid: regex.test(n),
        expectedFormat: 'Format untuk MTA: "MT HQ-001"'
      };
    }

    if (['SMPITA', 'SMAITA', 'SDITA'].includes(detectedLembaga)) {
      const prefix = detectedLembaga === 'SMPITA' ? 'SM' : detectedLembaga === 'SMAITA' ? 'SA' : 'SD';
      // Accept both dash and space as separator: "SA HQI-002" or "SA HQI 002"
      const regex = new RegExp(`^${prefix} (HQA|HQI)[\\s-]\\d+$`, 'i');
      return {
        isValid: regex.test(n),
        expectedFormat: `Format untuk ${detectedLembaga}: "${prefix} HQA-[Angka]" atau "${prefix} HQI-[Angka]" (contoh: ${prefix} HQA-001)`
      };
    }

    // Unknown prefix — allow any non-empty name
    return { isValid: true, expectedFormat: '' };
  };

  // Handle manual group creation
  const handleCreateGroup = async () => {
    if (!newGroupName.trim() || !newGroupLembaga) {
      toast({ title: "Lengkapi Data", description: "Nama kelompok dan Lembaga wajib diisi.", variant: "destructive" });
      return;
    }

    const validation = validateHalaqahName(newGroupName, newGroupLembaga);
    if (!validation.isValid) {
      toast({ title: "Format Salah", description: validation.expectedFormat, variant: "destructive" });
      return;
    }

    // Periksa apakah kelompok ini sudah terdaftar
    const cleanName = normalisasiNamaHalaqah(newGroupName);
    const isDuplicate = halaqahGroups.some(g => {
      const gNameClean = (g.name || '').replace(/[\s-]+/g, '').toUpperCase();
      const newNameClean = cleanName.replace(/[\s-]+/g, '').toUpperCase();
      const gLembagaList = (g.lembaga || '').split(',').map((v: string) => v.trim().toUpperCase());
      const matchesLembaga = gLembagaList.includes(newGroupLembaga.trim().toUpperCase());
      return gNameClean === newNameClean && matchesLembaga;
    });

    if (isDuplicate) {
      toast({ title: "Kelompok Sudah Ada", description: `Kelompok ${cleanName} di lembaga ${newGroupLembaga} sudah terdaftar.`, variant: "destructive" });
      return;
    }

    try {
      setIsCreatingGroup(true);
      const guruBaru = newGroupTeacher.trim() || '-';
      const disimpan = await halaqahApi.simpan({
        code: cleanName,
        name: cleanName,
        teacher: guruBaru,
        guruHalaqah: guruBaru,
        lembaga: newGroupLembaga,
      });
      await refetchStudents();
      
      toast({ 
        title: "Berhasil!", 
        description: disimpan?.tautan
          ? `Kelompok ${cleanName}: ${disimpan.tautan.catatan}`
          : `Kelompok halaqah ${cleanName} berhasil ditambahkan.`,
        variant: "default" 
      });

      setIsCreateGroupOpen(false);
      setNewGroupName('');
      setNewGroupLembaga('');
      setNewGroupTeacher('');
    } catch (err: any) {
      console.error("Gagal membuat kelompok:", err);
      toast({ title: "Gagal Membuat Kelompok", description: err?.message || "Terjadi kesalahan pada database.", variant: "destructive" });
    } finally {
      setIsCreatingGroup(false);
    }
  };

  const handleDeleteGroup = async (group: any, specificHalaqahTab?: string) => {
    if (!group) return;
    
    // Tentukan apakah sedang menghapus sub-kelompok spesifik atau seluruh kelompok guru
    const targetSubgroup = specificHalaqahTab && specificHalaqahTab !== 'Semua' ? specificHalaqahTab : null;
    
    let targetStudents = group.students || [];
    let halaqahDisplayName = group.name;

    if (targetSubgroup) {
      if (targetSubgroup === 'Tanpa Kelompok') {
        targetStudents = (group.students || []).filter((s: any) => !s.namaHalaqah || s.namaHalaqah === '-' || s.namaHalaqah === 'Belum Terplot');
        halaqahDisplayName = 'Tanpa Kelompok';
      } else {
        targetStudents = (group.students || []).filter((s: any) => s.namaHalaqah === targetSubgroup);
        halaqahDisplayName = targetSubgroup;
      }
    }

    const studentCount = targetStudents.length;

    // Buat pesan konfirmasi yang jelas dan akurat
    let confirmTitle = '';
    let confirmDesc = '';
    if (targetSubgroup) {
      confirmTitle = `Hapus kelompok "${halaqahDisplayName}"?`;
      confirmDesc = `Kelompok ${group.teacher} memiliki ${studentCount} santri aktif. Seluruh santri di "${halaqahDisplayName}" akan dikeluarkan dari kelompok halaqah (di-unplot).\n\nKelompok lain milik ${group.teacher} TIDAK akan terhapus.`;
    } else {
      const hasMultipleSubgroups = Array.from(group.nameCandidates || []).length > 1;
      if (hasMultipleSubgroups) {
        confirmTitle = `Hapus SELURUH kelompok (${group.name})?`;
        confirmDesc = `Seluruh ${studentCount} santri di SEMUA kelompok guru ini akan dikeluarkan dari halaqah (di-unplot).\n\nTips: jika hanya ingin menghapus salah satu kelompok, buka tab kelompok tersebut lalu klik Hapus.`;
      } else {
        confirmTitle = `Hapus kelompok "${group.name}"?`;
        confirmDesc = `Kelompok ini memiliki ${studentCount} santri aktif. Seluruh santri tersebut akan dikeluarkan dari kelompok halaqah (di-unplot).`;
      }
    }

    const okHapusKelompok = await confirm({
      title: confirmTitle,
      description: <span className="whitespace-pre-line">{confirmDesc}</span>,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!okHapusKelompok) return;
    
    try {
      setIsDeletingGroup(true);

      // 1. Unplot santri sasaran — D1 adalah sumber data santri
      const patches = targetStudents.map((s: any) => ({
        id: s.id,
        patch: { namaHalaqah: '', guruHalaqah: '' }
      }));
      if (patches.length > 0) await simpanPatchSantri(patches);

      // 2. Hapus entri registry kelompok bila nama yang sama pernah disimpan
      const registry = await halaqahApi.list();
      if (targetSubgroup && targetSubgroup !== 'Tanpa Kelompok') {
        const target = registry.find(g => (g.name || '') === targetSubgroup);
        if (target) await halaqahApi.hapus(target.id);
      } else if (!targetSubgroup) {
        const namesToDelete = Array.from(group.nameCandidates || []) as string[];
        for (const name of namesToDelete) {
          const target = registry.find(g => (g.name || '') === name);
          if (target) await halaqahApi.hapus(target.id);
        }
      }

      await refetchStudents();
      
      toast({ 
        title: "Kelompok Dihapus", 
        description: `Kelompok halaqah ${halaqahDisplayName} (${studentCount} santri) berhasil dihapus dan di-unplot.`,
        variant: "default" 
      });
      
      if (targetSubgroup) {
        const targetIdSet = new Set(targetStudents.map((s: any) => s.id));
        const remainingStudents = (group.students || []).filter((s: any) => !targetIdSet.has(s.id));
        if (remainingStudents.length > 0) {
          const remainingNames = new Set<string>();
          remainingStudents.forEach((s: any) => {
            if (s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot') {
              remainingNames.add(s.namaHalaqah);
            }
          });
          setSelectedGroup((prev: any) => ({
            ...prev,
            students: remainingStudents,
            nameCandidates: remainingNames,
            name: Array.from(remainingNames).join(', ') || prev.teacher
          }));
          setActiveGroupTab('Semua');
        } else {
          setSelectedGroup(null);
        }
      } else {
        setSelectedGroup(null);
      }
    } catch (err) {
      console.error(err);
      toast({ title: "Gagal Menghapus", description: "Terjadi kesalahan database.", variant: "destructive" });
    } finally {
      setIsDeletingGroup(false);
    }
  };

  const handleTransferGroup = async () => {
    if (!selectedGroup || !transferTargetTeacher.trim()) {
      toast({ title: "Pilih Guru Baru", description: "Silakan pilih guru pembimbing tujuan.", variant: "destructive" });
      return;
    }

    const newTeacher = transferTargetTeacher.trim();
    const isSubgroup = transferTargetMode === 'subgroup' && activeGroupTab && activeGroupTab !== 'Semua';
    let targetStudents: any[] = [];
    let halaqahNameToSet = transferHalaqahName.trim();

    if (isSubgroup) {
      if (activeGroupTab === 'Tanpa Kelompok') {
        targetStudents = (selectedGroup.students || []).filter((s: any) => !s.namaHalaqah || s.namaHalaqah === '-' || s.namaHalaqah === 'Belum Terplot');
      } else {
        targetStudents = (selectedGroup.students || []).filter((s: any) => s.namaHalaqah === activeGroupTab);
        if (!halaqahNameToSet) halaqahNameToSet = activeGroupTab;
      }
    } else {
      targetStudents = selectedGroup.students || [];
    }

    if (targetStudents.length === 0) {
      toast({ title: "Tidak Ada Santri", description: "Tidak ada santri pada pilihan yang dialihkan.", variant: "destructive" });
      return;
    }

    try {
      setIsTransferringGroup(true);

      const patches = targetStudents.map((s: any) => ({
        id: s.id,
        patch: {
          guruHalaqah: newTeacher,
          namaHalaqah: normalisasiNamaHalaqah(isSubgroup 
            ? (halaqahNameToSet || s.namaHalaqah || '') 
            : (halaqahNameToSet ? halaqahNameToSet : (s.namaHalaqah || '')))
        }
      }));

      await simpanPatchSantri(patches);

      // Sinkronkan juga registry halaqah di D1 bila ada entri yang cocok
      try {
        const registry = await halaqahApi.list();
        const oldTeacher = String(selectedGroup.teacher || '').trim();
        for (const g of registry) {
          const gTeacher = String(g.teacher || '').trim();
          const gName = String(g.name || '').trim();
          if (isSubgroup) {
            if (activeGroupTab !== 'Tanpa Kelompok' && gName === activeGroupTab && (!gTeacher || isSameTeacher(gTeacher, oldTeacher))) {
              await halaqahApi.ubah(g.id, { teacher: newTeacher });
            }
          } else if (gTeacher && oldTeacher && isSameTeacher(gTeacher, oldTeacher)) {
            await halaqahApi.ubah(g.id, { teacher: newTeacher });
          }
        }
      } catch (regErr) {
        console.warn('[handleTransferGroup] Gagal sinkronisasi registry halaqah:', regErr);
      }

      await refetchStudents();

      toast({
        title: "Berhasil Dialihkan!",
        description: `${targetStudents.length} santri ${isSubgroup ? `kelompok ${activeGroupTab}` : 'seluruh kelompok'} berhasil dialihkan ke ${newTeacher}.`,
        variant: "default"
      });

      setIsTransferGroupOpen(false);

      if (isSubgroup) {
        const targetIdSet = new Set(targetStudents.map((s: any) => s.id));
        const remainingStudents = (selectedGroup.students || []).filter((s: any) => !targetIdSet.has(s.id));
        if (remainingStudents.length > 0) {
          const remainingNames = new Set<string>();
          remainingStudents.forEach((s: any) => {
            if (s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot') {
              remainingNames.add(s.namaHalaqah);
            }
          });
          setSelectedGroup((prev: any) => ({
            ...prev,
            students: remainingStudents,
            nameCandidates: remainingNames,
            name: Array.from(remainingNames).join(', ') || prev.teacher
          }));
          setActiveGroupTab('Semua');
        } else {
          setSelectedGroup(null);
        }
      } else {
        setSelectedGroup(null);
      }
    } catch (error) {
      console.error(error);
      toast({ title: "Gagal Mengalihkan Kelompok", variant: "destructive" });
    } finally {
      setIsTransferringGroup(false);
    }
  };

  const handleTransferSelectedStudents = async () => {
    if (!selectedGroup || detailModalSelectedIds.length === 0 || !transferSelectedTargetTeacher.trim()) {
      toast({ title: "Lengkapi Data", description: "Pilih guru pembimbing tujuan.", variant: "destructive" });
      return;
    }

    const newTeacher = transferSelectedTargetTeacher.trim();
    const newHalaqah = normalisasiNamaHalaqah(transferSelectedHalaqahName.trim());

    try {
      setIsTransferringSelectedStudents(true);
      await simpanPatchSantri(detailModalSelectedIds.map((id: string) => ({
        id,
        patch: {
          guruHalaqah: newTeacher,
          namaHalaqah: newHalaqah || ''
        }
      })));

      await refetchStudents();

      toast({
        title: "Santri Berhasil Dipindahkan!",
        description: `${detailModalSelectedIds.length} santri berhasil dipindahkan ke ${newTeacher}${newHalaqah ? ` (${newHalaqah})` : ''}.`,
        variant: "default"
      });

      // Update local state
      const targetIdSet = new Set(detailModalSelectedIds);
      const remainingStudents = (selectedGroup.students || []).filter((s: any) => !targetIdSet.has(s.id));
      if (remainingStudents.length > 0) {
        const remainingNames = new Set<string>();
        remainingStudents.forEach((s: any) => {
          if (s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot') {
            remainingNames.add(s.namaHalaqah);
          }
        });
        setSelectedGroup((prev: any) => ({
          ...prev,
          students: remainingStudents,
          nameCandidates: remainingNames,
          name: Array.from(remainingNames).join(', ') || prev.teacher
        }));
      } else {
        setSelectedGroup(null);
      }

      setDetailModalSelectedIds([]);
      setIsTransferSelectedStudentsOpen(false);
    } catch (error) {
      console.error(error);
      toast({ title: "Gagal Memindahkan Santri", variant: "destructive" });
    } finally {
      setIsTransferringSelectedStudents(false);
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // STATE & LOGIC: PENYUSUN HALAQAH PINTAR (SMART HALAQAH BUILDER)
  // ──────────────────────────────────────────────────────────────────────────
  const [activeBuilderSubTab, setActiveBuilderSubTab] = useState<'archive-copy' | 'auto-distribute' | 'paste-mapper'>('archive-copy');

  // Helpers untuk Kenaikan Kelas
  const incrementClass = (className: string): string => {
    if (!className) return className;
    let replaced = false;
    return className.replace(/(\d+)/, (match) => {
      if (!replaced) {
        replaced = true;
        return String(parseInt(match, 10) + 1);
      }
      return match;
    });
  };

  const isKelasAkhir = (kelas: string, tingkat: string): boolean => {
    if (!kelas) return false;
    const angkaMatch = kelas.match(/(\d+)/);
    if (!angkaMatch) return false;
    const angka = parseInt(angkaMatch[1], 10);
    const tingkatUpper = (tingkat || '').toUpperCase();
    if (tingkatUpper.includes('SMA') || tingkatUpper.includes('MA')) return angka >= 12;
    if (tingkatUpper.includes('SMP') || tingkatUpper.includes('MTS')) return angka >= 9;
    if (tingkatUpper.includes('SD') || tingkatUpper.includes('MI')) return angka >= 6;
    return angka >= 9;
  };

  // Helpers untuk Pencocokan Nama Fuzzy
  const normalizeName = (name: string): string => {
    if (!name) return '';
    return name.toLowerCase()
      .replace(/^(ustadz|ustadzah|ust|usth|kh|kyai|nyai|dr|drs|prof)\.?\s+/i, '')
      .replace(/,\s*(lc|ma|spd|mpd|s\.pd|m\.pd|s\.ag|m\.ag).*$/i, '')
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const isNameMatch = (name1: string, name2: string): boolean => {
    const norm1 = normalizeName(name1);
    const norm2 = normalizeName(name2);
    
    if (norm1 === norm2) return true;
    
    if (norm1.length > 6 && norm2.length > 6) {
      if (norm1.includes(norm2) || norm2.includes(norm1)) return true;
    }
    
    const words1 = norm1.split(' ').filter(w => w.length > 2);
    const words2 = norm2.split(' ').filter(w => w.length > 2);
    
    let sharedWords = 0;
    for (const w1 of words1) {
      if (words2.includes(w1)) sharedWords++;
    }
    
    if (sharedWords >= 2) return true;
    if (words1.length === 1 && words2.length === 1 && sharedWords === 1) return true;
    
    return false;
  };

  // State Sub-Fitur 1: Salin Halaqah Tahun Lalu & Naik Kelas
  const [selectedSourceYear, setSelectedSourceYear] = useState('2025_2026');
  const [isCopyPromotingClass, setIsCopyPromotingClass] = useState(true);
  const [archiveCopyPreview, setArchiveCopyPreview] = useState<any[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(false);
  const [isSavingArchiveCopy, setIsSavingArchiveCopy] = useState(false);

  // State Sub-Fitur 2: Bagi Rata Otomatis
  const [autoFilterType, setAutoFilterType] = useState<'unassigned' | 'all'>('unassigned');
  const [autoLembaga, setAutoLembaga] = useState('all');
  const [autoKelas, setAutoKelas] = useState('all');
  const [selectedTeachers, setSelectedTeachers] = useState<string[]>([]);
  const [halaqahNamingMode, setHalaqahNamingMode] = useState<'teacher' | 'custom'>('teacher');
  const [customHalaqahPrefix, setCustomHalaqahPrefix] = useState('Halaqah');
  const [distributionMethod, setDistributionMethod] = useState<'abjad' | 'balanced' | 'acak'>('balanced');
  const [autoDistributePreview, setAutoDistributePreview] = useState<any[]>([]);
  const [isSavingAutoDistribute, setIsSavingAutoDistribute] = useState(false);
  const [newTeacherInput, setNewTeacherInput] = useState('');

  // State Sub-Fitur 3: Paste Data Excel
  const [pasteDataText, setPasteDataText] = useState('');
  const [pasteMapperPreview, setPasteMapperPreview] = useState<any[]>([]);
  const [isProcessingPaste, setIsProcessingPaste] = useState(false);
  const [isSavingPaste, setIsSavingPaste] = useState(false);

  // Memoized lists
  const unassignedAndUnmatchedList = useMemo(() => {
    return [...students].sort((a, b) => a.nama.localeCompare(b.nama));
  }, [students]);

  // Logika Sub-Fitur 1: Salin Halaqah & Naik Kelas
  const handleProcessArchiveCopy = async () => {
    if (!selectedSourceYear) return;
    setLoadingArchive(true);
    setArchiveCopyPreview([]);
    try {
      const archiveRef = ref(null, `archives/${selectedSourceYear}/students`);
      const snapshot = await get(archiveRef);
      if (!snapshot.exists()) {
        toast({ 
          title: 'Data Arsip Kosong', 
          description: `Tidak ada data santri untuk tahun ajaran ${selectedSourceYear.replace('_', '/')}`, 
          variant: 'destructive' 
        });
        setLoadingArchive(false);
        return;
      }
      const archiveData = snapshot.val();
      
      const archiveStudents = Object.keys(archiveData).map(key => {
        const raw = archiveData[key];
        return {
          id: key,
          nama: raw.nama || raw.Nama || '',
          nisn: raw.nisn || raw.NISN || '',
          nik: raw.nik || raw.NIK || '',
          kelas: raw.kelas || raw.Kelas || '',
          tingkat: raw.tingkat || raw.Lembaga || raw.Tingkat || '',
          namaHalaqah: raw.namaHalaqah || raw['Nama Halaqah'] || '',
          guruHalaqah: raw.guruHalaqah || raw['Guru Halaqah'] || ''
        };
      });

      const previewList = students.map(active => {
        let matchedArchive = archiveStudents.find(a => 
          (active.nik && a.nik && String(active.nik).trim().toLowerCase() === String(a.nik).trim().toLowerCase()) ||
          (active.nisn && a.nisn && String(active.nisn).trim().toLowerCase() === String(a.nisn).trim().toLowerCase())
        );

        if (!matchedArchive) {
          matchedArchive = archiveStudents.find(a => isNameMatch(active.nama, a.nama));
        }

        let newKelas = active.kelas;
        let isAkhir = false;
        if (matchedArchive) {
          isAkhir = isKelasAkhir(matchedArchive.kelas, matchedArchive.tingkat);
          if (isCopyPromotingClass) {
            if (isAkhir) {
              newKelas = matchedArchive.kelas; // Tetap kelas akhir (kelas 9 / 12)
            } else {
              newKelas = incrementClass(matchedArchive.kelas);
            }
          } else {
            newKelas = matchedArchive.kelas;
          }
        }

        return {
          studentId: active.id,
          nama: active.nama,
          currentKelas: active.kelas,
          tingkat: active.tingkat,
          matched: !!matchedArchive,
          archiveName: matchedArchive ? matchedArchive.nama : null,
          oldHalaqah: matchedArchive ? matchedArchive.namaHalaqah : null,
          oldGuru: matchedArchive ? matchedArchive.guruHalaqah : null,
          oldKelas: matchedArchive ? matchedArchive.kelas : null,
          newKelas,
          isKelasAkhir: isAkhir,
          selected: !!matchedArchive
        };
      });

      setArchiveCopyPreview(previewList);
      toast({ 
        title: 'Data Berhasil Diproses', 
        description: `Ditemukan ${previewList.filter(p => p.matched).length} dari ${students.length} santri aktif di arsip.`, 
        variant: 'default' 
      });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal Memuat Arsip', description: 'Terjadi kesalahan saat memproses data arsip.', variant: 'destructive' });
    } finally {
      setLoadingArchive(false);
    }
  };

  const handleApplyArchiveCopy = async () => {
    const selectedUpdates = archiveCopyPreview.filter(item => item.selected && item.matched);
    if (selectedUpdates.length === 0) {
      toast({ title: 'Tidak Ada Data Terpilih', description: 'Pilih minimal 1 santri yang cocok untuk diterapkan.', variant: 'destructive' });
      return;
    }

    setIsSavingArchiveCopy(true);
    try {
      const patchList: Array<{ id: string; patch: Record<string, unknown> }> = [];
      let promotedCount = 0;
      let assignedHalaqahCount = 0;

      selectedUpdates.forEach(item => {
        const patch: Record<string, unknown> = {};

        if (item.isKelasAkhir) {
          patch.status = 'Lulus';
          patch.namaHalaqah = '';
          patch.guruHalaqah = '';
          patch.kelas = item.newKelas;
        } else {
          if (item.oldHalaqah) {
            patch.namaHalaqah = item.oldHalaqah;
            assignedHalaqahCount++;
          }
          if (item.oldGuru) {
            patch.guruHalaqah = item.oldGuru;
          }
          if (item.newKelas && item.newKelas !== item.currentKelas) {
            patch.kelas = item.newKelas;
            promotedCount++;
          }
        }
        if (Object.keys(patch).length > 0) patchList.push({ id: item.studentId, patch });
      });

      if (patchList.length > 0) {
        await simpanPatchSantri(patchList);
        await refetchStudents();
        let desc = `${assignedHalaqahCount} santri disalin halaqahnya, ${promotedCount} santri naik kelas.`;
        const lulusCount = selectedUpdates.filter(u => u.isKelasAkhir).length;
        if (lulusCount > 0) {
          desc += ` ${lulusCount} santri kelas akhir diluluskan.`;
        }
        toast({ 
          title: 'Plotting Berhasil Diterapkan!', 
          description: desc, 
          variant: 'default' 
        });
        setArchiveCopyPreview([]);
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal Menyimpan Data', description: 'Terjadi kesalahan saat menyimpan ke database.', variant: 'destructive' });
    } finally {
      setIsSavingArchiveCopy(false);
    }
  };

  // Logika Sub-Fitur 2: Bagi Rata Otomatis
  const generateAutoDistribution = () => {
    if (selectedTeachers.length === 0) {
      toast({ title: 'Pilih Guru', description: 'Silakan pilih minimal 1 guru pembimbing.', variant: 'destructive' });
      return;
    }

    let targetStudents = students.filter(s => {
      const hasHalaqah = punyaHalaqah(s);
      const matchesFilterType = autoFilterType === 'all' || !hasHalaqah;
      const matchesLembaga = autoLembaga === 'all' || s.tingkat === autoLembaga;
      const matchesKelas = autoKelas === 'all' || s.kelas === autoKelas;
      return matchesFilterType && matchesLembaga && matchesKelas;
    });

    if (targetStudents.length === 0) {
      toast({ title: 'Santri Tidak Ditemukan', description: 'Tidak ada santri yang sesuai kriteria filter.', variant: 'destructive' });
      return;
    }

    if (distributionMethod === 'acak') {
      targetStudents = [...targetStudents].sort(() => Math.random() - 0.5);
    } else if (distributionMethod === 'abjad') {
      targetStudents = [...targetStudents].sort((a, b) => a.nama.localeCompare(b.nama));
    } else if (distributionMethod === 'balanced') {
      const byClass: { [key: string]: typeof targetStudents } = {};
      targetStudents.forEach(s => {
        const k = s.kelas || 'Unknown';
        if (!byClass[k]) byClass[k] = [];
        byClass[k].push(s);
      });
      
      const balancedList: typeof targetStudents = [];
      const classKeys = Object.keys(byClass);
      let maxLen = Math.max(...classKeys.map(k => byClass[k].length));
      
      for (let i = 0; i < maxLen; i++) {
        classKeys.forEach(k => {
          if (byClass[k][i]) {
            balancedList.push(byClass[k][i]);
          }
        });
      }
      targetStudents = balancedList;
    }

    const numGroups = selectedTeachers.length;
    const groups = selectedTeachers.map((teacher, idx) => {
      const groupName = halaqahNamingMode === 'teacher' 
        ? teacher 
        : `${customHalaqahPrefix} ${idx + 1}`;
      
      return {
        id: `auto_${idx}`,
        name: groupName,
        teacher,
        students: [] as typeof targetStudents
      };
    });

    targetStudents.forEach((student, index) => {
      const groupIdx = index % numGroups;
      groups[groupIdx].students.push(student);
    });

    setAutoDistributePreview(groups);
  };

  const applyAutoDistribution = async () => {
    if (autoDistributePreview.length === 0) return;
    setIsSavingAutoDistribute(true);
    try {
      const patchList: Array<{ id: string; patch: Record<string, unknown> }> = [];

      autoDistributePreview.forEach(group => {
        group.students.forEach((s: any) => {
          patchList.push({
            id: s.id,
            patch: { namaHalaqah: group.name, guruHalaqah: group.teacher }
          });
        });
      });

      const totalAssigned = patchList.length;
      await simpanPatchSantri(patchList);
      await refetchStudents();
      toast({ title: 'Plotting Berhasil Disimpan', description: `${totalAssigned} santri berhasil diplot ke ${autoDistributePreview.length} halaqah.`, variant: 'default' });
      setAutoDistributePreview([]);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal Menyimpan', description: 'Terjadi kesalahan database.', variant: 'destructive' });
    } finally {
      setIsSavingAutoDistribute(false);
    }
  };

  // Logika Sub-Fitur 3: Paste Data Excel
  const handleProcessPasteData = () => {
    if (!pasteDataText.trim()) return;
    setIsProcessingPaste(true);
    
    const lines = pasteDataText.split(/\r?\n/);
    const parsedRows: any[] = [];

    lines.forEach((line, lineIdx) => {
      if (!line.trim()) return;
      const cols = line.split('\t');
      
      const inputName = cols[0]?.trim() || '';
      let inputHalaqah = '';
      let inputGuru = '';

      if (cols.length === 2) {
        // Jika hanya 2 kolom, anggap kolom ke-2 adalah Nama Halaqah
        inputHalaqah = cols[1]?.trim() || '';
      } else if (cols.length >= 3) {
        inputHalaqah = cols[1]?.trim() || '';
        inputGuru = cols[2]?.trim() || '';
      }

      if (!inputName) return;

      let matchedStudent = students.find(s => 
        isNameMatch(s.nama, inputName)
      );

      parsedRows.push({
        id: `paste_${lineIdx}_${Date.now()}`,
        inputName,
        inputHalaqah,
        inputGuru,
        matchedStudentId: matchedStudent ? matchedStudent.id : '',
        matchedStudentName: matchedStudent ? matchedStudent.nama : '',
        matchedStudentKelas: matchedStudent ? matchedStudent.kelas : '',
        matchedStudentTingkat: matchedStudent ? matchedStudent.tingkat : '',
        status: matchedStudent ? 'matched' : 'unmatched'
      });
    });

    setPasteMapperPreview(parsedRows);
    setIsProcessingPaste(false);
    toast({ 
      title: 'Data Paste Selesai Diproses', 
      description: `Ditemukan ${parsedRows.filter(r => r.status === 'matched').length} baris cocok, ${parsedRows.filter(r => r.status === 'unmatched').length} tidak cocok.`, 
      variant: 'default' 
    });
  };

  const handleApplyPasteMapping = async () => {
    // Validasi: Harus memiliki matchedStudentId dan (inputHalaqah atau inputGuru)
    const validRows = pasteMapperPreview.filter(r => r.matchedStudentId && (r.inputHalaqah || r.inputGuru));
    if (validRows.length === 0) {
      toast({ title: 'Tidak Ada Data Valid', description: 'Pastikan minimal ada satu baris terpetakan ke santri di DB dengan Nama Halaqah atau Guru Halaqah terisi.', variant: 'destructive' });
      return;
    }

    setIsSavingPaste(true);
    try {
      const patchList = validRows.map(row => ({
        id: row.matchedStudentId,
        patch: {
          // Jika Nama Halaqah kosong, default-kan ke nama Guru Halaqah (jika ada) agar ter-grouping dengan benar
          namaHalaqah: normalisasiNamaHalaqah(row.inputHalaqah ? row.inputHalaqah.trim() : (row.inputGuru ? row.inputGuru.trim() : '')),
          guruHalaqah: row.inputGuru ? row.inputGuru.trim() : ''
        }
      }));
      const count = patchList.length;

      await simpanPatchSantri(patchList);
      await refetchStudents();
      toast({ title: 'Plotting Berhasil Diterapkan!', description: `${count} santri berhasil di-update halaqahnya.`, variant: 'default' });
      setPasteMapperPreview([]);
      setPasteDataText('');
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal Menyimpan Data', description: 'Kesalahan saat meng-update database.', variant: 'destructive' });
    } finally {
      setIsSavingPaste(false);
    }
  };

  // Filtered members for current group in modal
  const filteredGroupMembers = useMemo(() => {
    if (!selectedGroup) return [];
    return selectedGroup.students.filter((s: any) => 
      s.nama.toLowerCase().includes(memberSearchQuery.toLowerCase()) ||
      (s.kelas && s.kelas.toLowerCase().includes(memberSearchQuery.toLowerCase()))
    );
  }, [selectedGroup, memberSearchQuery]);

  // Bulk add students from within the modal
  const handleBulkAddModalStudents = async () => {
    if (!selectedGroup || modalSelectedIds.length === 0) return;
    try {
      setIsProcessingMember(true);
      await simpanPatchSantri(modalSelectedIds.map(id => ({
        id,
        patch: { namaHalaqah: selectedGroup.name, guruHalaqah: selectedGroup.teacher }
      })));
      await refetchStudents();
      
      const addedStudents = students.filter(s => modalSelectedIds.includes(s.id));
      setSelectedGroup({
        ...selectedGroup,
        students: [...selectedGroup.students, ...addedStudents]
      });
      
      setModalSelectedIds([]);
      toast({ title: `Berhasil menambahkan ${addedStudents.length} santri`, variant: "default" });
    } catch (error) {
      console.error(error);
      toast({ title: "Gagal Menambahkan", variant: "destructive" });
    } finally {
      setIsProcessingMember(false);
    }
  };

  const halaqahStats = useMemo(
    () => hitungStatistikSantri(
      students.filter(s => formatInstitution(s.tingkat || s.institution || '') !== 'TKTA')
    ),
    [students]
  );
  const unassignedCount = halaqahStats.belumTerhalaqah;

  return (
    <div className={cn("flex flex-col", isEmbedded && "min-h-0 bg-transparent")}>
      {/* Header Banner - Only shown in standalone /halaqah mode */}
      {!isEmbedded && (
        <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 px-6 py-5 md:px-10 md:py-5 text-white shadow-md">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-sm shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl font-black tracking-tight">Manajemen Halaqah</h1>
                  {/* Ultra Minimalist Inline Badges */}
                  <div className="flex items-center gap-2 bg-white/15 backdrop-blur-md px-3 py-1 rounded-full border border-white/20 text-xs font-semibold text-white/90 shadow-xs">
                    <span>Kelompok <strong className="text-white font-black">{halaqahGroups.length}</strong></span>
                    <span className="opacity-40">•</span>
                    <span>Terplot <strong className="text-white font-black">{halaqahStats.terhalaqah}</strong></span>
                    <span className="opacity-40">•</span>
                    <span>Belum <strong className="text-white font-black">{halaqahStats.belumTerhalaqah}</strong></span>
                    <span className="opacity-40">•</span>
                    <span>Total <strong className="text-white font-black">{halaqahStats.aktif}</strong></span>
                  </div>
                </div>
                <p className="text-blue-100/80 font-medium text-xs mt-0.5">Master data plotting & monitoring kelompok halaqah</p>
              </div>
            </div>

            {/* Header Action Toolbar */}
            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-start md:justify-end">
              <Button
                variant={isNfcScanActive ? "default" : "outline"}
                className={isNfcScanActive 
                  ? "bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-8.5 px-3.5 rounded-xl text-xs shadow-lg animate-pulse"
                  : "bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl font-bold h-8.5 px-3 text-xs transition-all shadow-xs"
                }
                onClick={() => {
                  if (isNfcScanActive) {
                    stopNfcScan();
                    setIsNfcScanActive(false);
                    setShowQrFallback(false);
                    toast({ title: "Scanner NFC Dinonaktifkan" });
                  } else {
                    setIsNfcScanActive(true);
                    startNfcScan();
                    toast({ title: "Scanner NFC Aktif! 📡", description: "Dekatkan kartu NFC santri ke HP Guru atau USB Reader." });
                  }
                }}
              >
                <Nfc className="w-4 h-4 mr-1.5" />
                {isNfcScanActive ? "NFC Standby (Aktif)" : "Mode Tap NFC Setoran"}
              </Button>

              <Button 
                variant="outline"
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 h-8.5 px-3 rounded-xl font-semibold text-xs transition-all shadow-xs"
                onClick={() => window.open('/tata-tertib-halaqah', '_blank')}
              >
                <BookOpen className="w-3.5 h-3.5 mr-1.5" /> Tata Tertib
              </Button>

              <Select value={selectedAcademicYear} onValueChange={setSelectedAcademicYear}>
                <SelectTrigger className="h-8.5 w-[185px] bg-white/15 hover:bg-white/20 text-white border-white/20 rounded-xl font-bold text-xs flex items-center gap-2 focus:ring-0 transition-all shadow-xs">
                  <span className="flex items-center gap-1.5 truncate">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${selectedAcademicYear === 'active' ? 'bg-primary/20 animate-pulse' : 'bg-slate-300'}`}></span>
                    <SelectValue placeholder="Pilih Tahun Ajaran" />
                  </span>
                </SelectTrigger>
                <SelectContent className="rounded-xl font-semibold border-none shadow-2xl">
                  <SelectItem value="active" className="text-xs">TA 2026/2027 (Aktif)</SelectItem>
                  <SelectItem value="2025_2026" className="text-xs">TA 2025/2026 (Arsip)</SelectItem>
                </SelectContent>
              </Select>

              <Button 
                variant="outline" 
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl font-bold h-8.5 px-3 text-xs transition-all shadow-xs"
                onClick={() => setViewMode(viewMode === 'cards' ? 'table' : 'cards')}
              >
                {viewMode === 'cards' ? <ListIcon className="w-3.5 h-3.5 mr-1.5" /> : <LayoutGrid className="w-3.5 h-3.5 mr-1.5" />}
                {viewMode === 'cards' ? 'Mode Tabel' : 'Mode Kartu'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <main className={cn("flex-1 max-w-7xl w-full mx-auto space-y-5", isEmbedded ? "p-3 sm:p-5" : "p-4 md:p-6")}>
        {/* Embedded Compact Toolbar */}
        {isEmbedded && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-card p-2.5 px-3.5 rounded-2xl border border-border/90 dark:border-border shadow-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-muted-foreground dark:text-muted-foreground">Tahun Ajaran:</span>
              <Select value={selectedAcademicYear} onValueChange={setSelectedAcademicYear}>
                <SelectTrigger className="h-8.5 w-[185px] bg-muted/50 dark:bg-muted border-border dark:border-border rounded-xl font-bold text-xs flex items-center gap-2 focus:ring-0">
                  <span className="flex items-center gap-1.5 truncate">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${selectedAcademicYear === 'active' ? 'bg-primary animate-pulse' : 'bg-slate-400'}`}></span>
                    <SelectValue placeholder="Pilih Tahun Ajaran" />
                  </span>
                </SelectTrigger>
                <SelectContent className="rounded-xl font-semibold shadow-xl">
                  <SelectItem value="active" className="text-xs">TA 2026/2027 (Aktif)</SelectItem>
                  <SelectItem value="2025_2026" className="text-xs">TA 2025/2026 (Arsip)</SelectItem>
                </SelectContent>
              </Select>

              <Button 
                variant="outline" 
                size="sm"
                className="bg-muted/50 dark:bg-muted border-border dark:border-border rounded-xl font-bold h-8.5 px-3 text-xs text-foreground dark:text-foreground hover:bg-muted"
                onClick={() => setViewMode(viewMode === 'cards' ? 'table' : 'cards')}
              >
                {viewMode === 'cards' ? <ListIcon className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" /> : <LayoutGrid className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />}
                {viewMode === 'cards' ? 'Mode Tabel' : 'Mode Kartu'}
              </Button>
            </div>

            {/* Slim Alert Pill if unassigned students exist */}
            {unassignedCount > 0 && (
              <div className="flex items-center gap-2 bg-warning/10 dark:bg-warning/10 border border-warning/30 dark:border-warning/50 px-3 py-1 rounded-xl">
                <AlertCircle className="w-3.5 h-3.5 text-amber-800 dark:text-warning shrink-0" />
                <span className="text-xs font-medium text-amber-800 dark:text-warning dark:text-amber-200">
                  <strong className="text-red-600 dark:text-red-300 font-black">{unassignedCount} Santri</strong> belum terplot
                </span>
                <Button
                  size="sm"
                  onClick={() => {
                    setActiveTab('database');
                    setSelectedHalaqahFilter('unassigned');
                  }}
                  className="bg-warning hover:bg-warning/90 text-warning-foreground font-bold text-[11px] h-6 px-2.5 rounded-lg shadow-xs ml-1"
                >
                  Plot Sekarang
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Actionable Unassigned Students Alert - Only if not embedded */}
        {!isEmbedded && unassignedCount > 0 && (
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/20 border border-warning/30 dark:border-warning/50 rounded-2xl p-3 px-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-in fade-in duration-200">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-warning/10 text-amber-800 dark:text-warning flex items-center justify-center shrink-0 border border-warning/20">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-amber-800 dark:text-warning dark:text-amber-200">
                  Ada <span className="text-red-600 dark:text-red-300 font-black">{unassignedCount} Santri</span> belum memiliki kelompok halaqah.
                </p>
                <p className="text-[11px] text-amber-800/80 dark:text-warning/70 font-medium">
                  Plotting santri diperlukan agar nama mereka tercatat di presensi dan setoran harian ustadz.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                onClick={() => {
                  setActiveTab('database');
                  setSelectedHalaqahFilter('unassigned');
                }}
                className="bg-warning hover:bg-warning/90 text-warning-foreground font-bold text-xs h-8 px-3 rounded-xl shadow-xs"
              >
                <Users className="w-3.5 h-3.5 mr-1.5" /> Plot Santri Sekarang
              </Button>
            </div>
          </div>
        )}

        {/* Active NFC Scanner Banner (Only if not embedded and active) */}
        {!isEmbedded && isNfcScanActive && (
          <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white p-4 sm:p-5 rounded-3xl shadow-xl border border-primary/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 animate-pulse">
                <Nfc className="w-7 h-7 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-base tracking-tight">Scanner Tap NFC Setoran Aktif</h3>
                  <Badge className="bg-primary/20 text-white border-white/20 text-[10px] font-black uppercase tracking-wider">
                    {nfcMode === 'web-nfc' ? '📱 HP Android Chrome' : nfcMode === 'web-hid' ? '💻 USB NFC Reader' : 'NFC Ready'}
                  </Badge>
                </div>
                <p className="text-emerald-100 text-xs font-medium mt-0.5">
                  Santri dapat menempelkan (*tap*) kartunya ke HP Guru atau USB Reader untuk langsung membuka form setoran & presensi.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
              {nfcMode === 'web-hid' && (
                <Button
                  size="sm"
                  onClick={requestUsbDevice}
                  className="bg-white text-primary dark:bg-primary dark:text-primary-foreground hover:bg-primary/10 dark:hover:bg-primary/90 font-bold text-xs h-8 px-3 rounded-xl shadow-sm"
                >
                  <Usb className="w-3.5 h-3.5 mr-1.5" /> Pilih USB Reader
                </Button>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowQrFallback(!showQrFallback)}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 font-bold text-xs h-8 px-3 rounded-xl"
              >
                <QrCode className="w-3.5 h-3.5 mr-1.5" /> {showQrFallback ? 'Tutup Scanner QR' : 'Opsi QR Code'}
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  stopNfcScan();
                  setIsNfcScanActive(false);
                  setShowQrFallback(false);
                }}
                className="bg-destructive hover:bg-destructive/90 text-white font-bold text-xs h-8 px-3 rounded-xl shadow-sm"
              >
                Matikan Scanner
              </Button>
            </div>
          </div>
        )}

        {showQrFallback && isNfcScanActive && (
          <div className="bg-white dark:bg-card p-4 rounded-3xl shadow-md border border-border space-y-3">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-info" />
                <h4 className="font-bold text-sm text-foreground">Scanner Kamera QR Code (Fallback)</h4>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowQrFallback(false)} className="h-7 text-xs">
                Tutup
              </Button>
            </div>
            <div className="max-w-sm mx-auto">
              <QrScannerCard
                isProcessing={false}
                isScannerPaused={false}
                onScanSuccess={(decodedText) => handleNfcTap(decodedText)}
                onScanFailure={(err) => console.log("QR Scan err:", err)}
              />
            </div>
          </div>
        )}
        {selectedAcademicYear !== 'active' && (
          <div className="bg-warning/10 border border-warning/30 text-amber-800 dark:text-warning px-4 py-3 rounded-2xl text-xs sm:text-sm flex items-start gap-2.5 shadow-sm">
            <AlertCircle className="w-5 h-5 text-amber-800 dark:text-warning shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Mode Arsip:</span> Anda sedang melihat kelompok halaqah historis untuk <strong>Tahun Ajaran {selectedAcademicYear.replace('_', '/') || 'Arsip'}</strong>. Halaman ini bersifat <strong>Read-Only (Hanya Lihat)</strong> untuk menjaga keaslian data tahun lalu.
            </div>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={(value: any) => setActiveTab(value)} className="w-full">
          <TabsList className="w-full mb-6">
            <TabsTrigger value="halaqah" className="font-bold">Kelompok Halaqah</TabsTrigger>
            <TabsTrigger value="database" className="font-bold">Database Santri</TabsTrigger>
            {canManageHalaqah && (
              <TabsTrigger value="smart-builder" className="font-bold text-info">⚡ Penyusun Pintar</TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="halaqah" className="space-y-4">

            <Card className="rounded-2xl border border-border/90 dark:border-border shadow-xs bg-white dark:bg-card">
              <div className="p-3.5 sm:p-4 space-y-3">
                {/* Filter & Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
                    {/* Search */}
                    <div className="relative flex-1 min-w-[180px] sm:min-w-[220px]">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
                      <Input 
                        placeholder="Cari nama kelompok / guru..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 h-9 bg-muted/50 dark:bg-muted border-border dark:border-border text-xs font-medium rounded-xl w-full focus-visible:ring-primary"
                      />
                    </div>

                    {/* Filters */}
                    <Select value={selectedInst} onValueChange={setSelectedInst} disabled={Boolean(lockedInstitution)}>
                      <SelectTrigger className="h-9 w-[130px] bg-muted/50 dark:bg-muted border-border dark:border-border text-xs font-semibold rounded-xl shrink-0">
                        <SelectValue placeholder="Lembaga" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {lockedInstitution ? (
                          <SelectItem value={lockedInstitution}>{lockedInstitution}</SelectItem>
                        ) : (
                          <>
                            <SelectItem value="all">Semua Lembaga</SelectItem>
                            {institutions.map(inst => (
                              <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                            ))}
                          </>
                        )}
                      </SelectContent>
                    </Select>

                    <Select value={selectedKelas} onValueChange={setSelectedKelas}>
                      <SelectTrigger className="h-9 w-[115px] bg-muted/50 dark:bg-muted border-border dark:border-border text-xs font-semibold rounded-xl shrink-0">
                        <SelectValue placeholder="Kelas" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="all">Semua Kelas</SelectItem>
                        {availableKelas.map(k => (
                          <SelectItem key={k} value={k}>{k}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap w-full lg:w-auto">
                    {canManageHalaqah && (
                      <Button
                        size="sm"
                        className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-xl shadow-xs px-3.5"
                        onClick={() => {
                          const lembaga = selectedInst !== 'all' && ['SMPITA','SMAITA','SDITA','MTA'].includes(selectedInst) ? selectedInst : '';
                          setNewGroupLembaga(lembaga);
                          setNewGroupName('');
                          setNewGroupTeacher('');
                          setIsCreateGroupOpen(true);
                        }}
                      >
                        <Plus className="w-4 h-4 mr-1" /> Kelompok
                      </Button>
                    )}
                    {canManageHalaqah && (
                      <Button size="sm" variant="outline" className="h-9 font-bold text-xs rounded-xl border-border text-foreground hover:bg-muted/50" onClick={() => setIsImportOpen(true)}>
                        <Upload className="w-3.5 h-3.5 mr-1 text-muted-foreground" /> Import
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="h-9 font-bold text-xs rounded-xl border-border text-foreground hover:bg-muted/50" onClick={handleExportExcel}>
                      <Download className="w-3.5 h-3.5 mr-1 text-muted-foreground" /> Ekspor
                    </Button>
                    {canManageHalaqah && (
                      <Button
                        size="sm"
                        variant="outline"
                        className={`h-9 font-bold text-xs rounded-xl ${isBulkDeleteMode ? 'text-destructive dark:text-red-300 border-destructive/30 bg-destructive/10' : 'text-destructive dark:text-red-300 border-border hover:bg-destructive/10'}`}
                        onClick={() => {
                          setIsBulkDeleteMode(!isBulkDeleteMode);
                          if (isBulkDeleteMode) setSelectedGroupIdsForDelete([]);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" /> {isBulkDeleteMode ? 'Batal' : 'Hapus'}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Bulk Delete Actions Banner */}
                {isBulkDeleteMode && canManageHalaqah && (
                  <div className="mt-3 p-3.5 bg-destructive/10 border border-destructive/30 rounded-2xl flex flex-wrap items-center justify-between gap-3 animate-in slide-in-from-top-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-destructive/10 flex items-center justify-center text-destructive dark:text-red-300">
                        <Trash2 size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-destructive dark:text-red-300">Mode Hapus Kelompok</h4>
                        <p className="text-[11px] font-semibold text-destructive/80 dark:text-red-300/80">
                          {selectedGroupIdsForDelete.length} kelompok terpilih untuk dihapus
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (selectedGroupIdsForDelete.length === filteredGroups.length) {
                            setSelectedGroupIdsForDelete([]);
                          } else {
                            setSelectedGroupIdsForDelete(filteredGroups.map(g => g.id));
                          }
                        }}
                        className="h-8.5 rounded-xl text-xs font-bold border-destructive/30 text-destructive dark:text-red-300 hover:bg-destructive/10"
                      >
                        {selectedGroupIdsForDelete.length === filteredGroups.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
                      </Button>
                      <Button
                        onClick={handleBulkDeleteGroups}
                        disabled={selectedGroupIdsForDelete.length === 0 || isDeletingBulkGroups}
                        className="h-8.5 rounded-xl bg-destructive hover:bg-destructive/90 text-white text-xs font-black shadow-md shadow-destructive/10"
                      >
                        {isDeletingBulkGroups ? 'Menghapus...' : `Hapus ${selectedGroupIdsForDelete.length} Kelompok`}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {viewMode === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {loading ? (
                  Array(6).fill(0).map((_, i) => (
                    <div key={i} className="h-44 bg-white dark:bg-card rounded-2xl border border-border dark:border-border shadow-xs animate-pulse" />
                  ))
                ) : filteredGroups.map((group) => (
                   <Card 
                      key={group.id} 
                      onClick={() => {
                        if (isBulkDeleteMode) {
                          setSelectedGroupIdsForDelete(prev => 
                            prev.includes(group.id) 
                              ? prev.filter(id => id !== group.id)
                              : [...prev, group.id]
                          );
                        } else {
                          openGroupModal(group);
                        }
                      }}
                      className={`rounded-2xl border bg-white dark:bg-card shadow-xs hover:shadow-md hover:border-primary/30 dark:hover:border-primary transition-all duration-200 cursor-pointer flex flex-col min-h-[260px] relative overflow-hidden group ${
                        isBulkDeleteMode && selectedGroupIdsForDelete.includes(group.id)
                          ? 'ring-4 ring-destructive border-destructive/30 shadow-destructive/10'
                          : isBulkDeleteMode
                          ? 'opacity-60 hover:opacity-100 border-dashed border-border'
                          : 'border-border/90 dark:border-border'
                      }`}
                   >
                     {/* Modern Clean Header */}
                     <div className="p-4 pb-3.5 border-b border-border dark:border-border bg-gradient-to-b from-slate-50/80 to-white dark:from-slate-800/40 dark:to-slate-900">
                       <div className="flex items-start justify-between gap-3">
                         <div className="flex items-center gap-3 min-w-0">
                           {/* Avatar */}
                           <div className="w-10 h-10 rounded-xl bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/60 flex items-center justify-center text-primary dark:text-primary shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                             <UserCircle className="w-5 h-5" strokeWidth={2.2} />
                           </div>
                           
                           <div className="min-w-0 flex-1">
                             {/* Teacher Name */}
                             <h3 className="text-sm font-bold text-foreground dark:text-foreground leading-snug line-clamp-2 group-hover:text-primary/80 dark:group-hover:text-primary transition-colors">
                               {group.teacher}
                             </h3>
                             
                             {/* Stats Badges */}
                             <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                               <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary text-[10px] font-bold border border-primary/30 dark:border-primary/40">
                                 <UserCircle className="w-2.5 h-2.5" />
                                 {group.students.length} Santri
                               </span>
                               <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted dark:bg-muted text-muted-foreground dark:text-foreground text-[10px] font-bold">
                                 <Users className="w-2.5 h-2.5" />
                                 {Array.from(group.nameCandidates || []).length} Kelompok
                               </span>
                               {group.lembaga && (
                                 <span className="px-1.5 py-0.5 rounded-md bg-info/10 dark:bg-info/10 text-info dark:text-info text-[9px] font-black uppercase tracking-wider">
                                   {group.lembaga}
                                 </span>
                               )}
                             </div>
                           </div>
                         </div>

                         {isBulkDeleteMode ? (
                           <div className={`w-5 h-5 rounded-md flex items-center justify-center border-2 transition-colors shrink-0 mt-1 ${
                             selectedGroupIdsForDelete.includes(group.id)
                               ? 'bg-destructive border-destructive text-white'
                               : 'border-border bg-white dark:bg-muted'
                           }`}>
                             {selectedGroupIdsForDelete.includes(group.id) && <Check size={14} strokeWidth={3} />}
                           </div>
                         ) : (
                           <div className="w-7 h-7 rounded-lg bg-muted/50 dark:bg-muted flex items-center justify-center text-muted-foreground group-hover:text-primary/80 group-hover:bg-primary/10 dark:group-hover:bg-primary/10 transition-colors shrink-0">
                             <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                           </div>
                         )}
                       </div>
                     </div>
                     
                     {/* Subgroups List */}
                     <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                       <div className="space-y-2">
                         {Array.from(group.nameCandidates || []).length > 0 ? (
                           (Array.from(group.nameCandidates) as string[])
                             .sort((a, b) => a.localeCompare(b, undefined, {numeric: true, sensitivity: 'base'}))
                             .map((name: string, i: number) => {
                             const studentsInHalaqah = group.students.filter((s:any) => s.namaHalaqah === name);
                             const studentCount = studentsInHalaqah.length;
                             const classNames = Array.from(new Set(studentsInHalaqah.map((s:any) => s.kelas).filter(Boolean)));
                             const classText = classNames.length > 0 ? `Kelas ${classNames.join(', ')}` : `Halaqah ${String.fromCharCode(65 + i)}`;
                             
                             return (
                               <div 
                                 key={i} 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   if (isBulkDeleteMode) {
                                     setSelectedGroupIdsForDelete(prev => 
                                       prev.includes(group.id) 
                                         ? prev.filter(id => id !== group.id)
                                         : [...prev, group.id]
                                     );
                                   } else {
                                     openGroupModal(group, name);
                                   }
                                 }}
                                 className="flex items-center justify-between p-2.5 rounded-xl bg-muted/50 dark:bg-muted/50 border border-border dark:border-border hover:border-primary/30 dark:hover:border-primary hover:bg-primary/10 dark:hover:bg-primary/10 hover:shadow-xs transition-all cursor-pointer group/row"
                                 title={`Klik untuk membuka santri ${name} saja`}
                               >
                                 <div className="flex items-center gap-2.5 min-w-0">
                                   <div className="w-6 h-6 rounded-lg bg-white dark:bg-muted border border-border dark:border-border flex items-center justify-center text-primary shrink-0 group-hover/row:border-primary/30">
                                     <BookOpen className="w-3.5 h-3.5" />
                                   </div>
                                   <div className="min-w-0">
                                     <div className="text-xs font-bold text-foreground dark:text-foreground truncate group-hover/row:text-primary dark:group-hover/row:text-primary transition-colors">{name}</div>
                                     <div className="text-[10px] text-muted-foreground truncate">{classText}</div>
                                   </div>
                                 </div>
                                 <div className="flex items-center gap-1.5 shrink-0 pl-2">
                                   <span className="text-[11px] font-black px-2 py-0.5 rounded-md bg-white dark:bg-muted border border-border dark:border-border text-foreground dark:text-foreground shadow-2xs min-w-[28px] text-center group-hover/row:border-primary/30 group-hover/row:text-primary">
                                     {studentCount}
                                   </span>
                                   <ChevronRight className="w-3 h-3 text-muted-foreground group-hover/row:text-primary group-hover/row:translate-x-0.5 transition-all" />
                                 </div>
                               </div>
                             );
                           })
                         ) : (
                           <div className="flex items-center justify-between p-2.5 rounded-xl bg-muted/50 border border-border text-muted-foreground">
                             <div className="flex items-center gap-2 text-xs font-medium italic">
                               <Users className="w-3.5 h-3.5" />
                               Tanpa Nama Kelompok
                             </div>
                             <span className="text-xs font-bold">{group.students.length}</span>
                           </div>
                         )}
                       </div>
                       
                       {/* Clean Footer Link */}
                       <div className="pt-2 border-t border-border dark:border-border/80 flex items-center justify-between text-[11px] text-muted-foreground group-hover:text-primary/80 transition-colors">
                         <span className="font-medium text-[10px] uppercase tracking-wider">Buka Kelola Halaqah</span>
                         <span className="font-bold flex items-center gap-0.5 text-primary dark:text-primary">
                           Detail <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                         </span>
                       </div>
                     </div>
                   </Card>
                ))}
              </div>
            ) : (
          <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">No</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Nama Santri</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Kelas / Lembaga</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Nama Halaqah</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Guru Pembimbing</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.length > 0 ? (
                    filteredStudents.map((s, i) => (
                      <tr key={s.id} className="hover:bg-muted/50 transition-colors">
                        <td className="px-6 py-4 text-xs font-bold text-muted-foreground">{i + 1}</td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-black text-foreground">{s.nama}</p>
                          <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">NISN: {s.nisn || '-'} | NIK: {s.nik || '-'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant="outline" className="text-[9px] font-black border-border text-muted-foreground rounded-lg">
                            {s.kelas || '-'} / {s.tingkat || '-'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-xs font-bold ${s.namaHalaqah ? 'text-foreground' : 'text-destructive dark:text-red-300 italic'}`}>
                            {s.namaHalaqah || 'Belum Terplot'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-xs font-bold text-foreground">{s.guruHalaqah || '-'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <Button 
                             variant="ghost" 
                             size="sm" 
                             className="rounded-xl h-9 px-3 text-info font-black text-[10px] uppercase tracking-widest hover:bg-info/10"
                             onClick={() => {
                               const group = halaqahGroups.find((g: any) => g.students?.some((st: any) => st.id === s.id));
                               if (group) {
                                 setActiveGroupTab('Semua');
                                 setSearchStudentInput('');
                                 setSelectedGroup(group);
                               } else {
                                 setSelectedGroup({
                                   name: s.namaHalaqah || s.guruHalaqah || 'Belum Terplot',
                                   teacher: s.guruHalaqah || 'Belum Ditentukan',
                                   students: [s],
                                   lembaga: s.tingkat || 'MTA',
                                   id: 'dummy'
                                 });
                                 if (canManageHalaqah) {
                                   setIsManageMembersOpen(true);
                                 }
                               }
                             }}
                          >
                            {canManageHalaqah ? 'Atur' : 'Detail'}
                          </Button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-6 py-20 text-center text-muted-foreground font-bold uppercase tracking-widest">Data tidak ditemukan</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        </TabsContent>

          <TabsContent value="database" className="space-y-4">
            {/* 4 Interactive Quick Filter Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {/* Total Santri */}
              <div 
                onClick={() => setSelectedHalaqahFilter('all')}
                className={cn(
                  "p-4 rounded-2xl border transition-all cursor-pointer bg-white dark:bg-card shadow-xs select-none",
                  selectedHalaqahFilter === 'all'
                    ? "border-info ring-2 ring-info/20 bg-info/10"
                    : "border-border/80 hover:border-info/30 hover:shadow-sm"
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Total Santri</p>
                  <Users className="w-4 h-4 text-info" />
                </div>
                <p className="text-2xl font-black text-info mt-1">{halaqahStats.aktif}</p>
                <p className="text-[10px] text-muted-foreground font-medium mt-0.5">Semua santri terdaftar</p>
              </div>

              {/* Sudah Terplot */}
              <div 
                onClick={() => setSelectedHalaqahFilter('assigned')}
                className={cn(
                  "p-4 rounded-2xl border transition-all cursor-pointer bg-white dark:bg-card shadow-xs select-none",
                  selectedHalaqahFilter === 'assigned'
                    ? "border-primary ring-2 ring-primary/20 bg-primary/10"
                    : "border-border/80 hover:border-primary/30 hover:shadow-sm"
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Sudah Terplot</p>
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                </div>
                <p className="text-2xl font-black text-primary mt-1">{halaqahStats.terhalaqah}</p>
                <p className="text-[10px] text-primary font-medium mt-0.5">Memiliki kelompok halaqah</p>
              </div>

              {/* Belum Terplot */}
              <div 
                onClick={() => setSelectedHalaqahFilter('unassigned')}
                className={cn(
                  "p-4 rounded-2xl border transition-all cursor-pointer bg-white dark:bg-card shadow-xs select-none",
                  selectedHalaqahFilter === 'unassigned'
                    ? "border-destructive ring-2 ring-destructive/20 bg-destructive/10"
                    : "border-border/80 hover:border-destructive/30 hover:shadow-sm"
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Belum Terplot</p>
                  <AlertCircle className="w-4 h-4 text-destructive dark:text-red-300" />
                </div>
                <p className="text-2xl font-black text-destructive dark:text-red-300 mt-1">{halaqahStats.belumTerhalaqah}</p>
                <p className="text-[10px] text-destructive dark:text-red-300 font-medium mt-0.5">Perlu plotting ke ustadz</p>
              </div>

              {/* Dipilih */}
              <div 
                className={cn(
                  "p-4 rounded-2xl border transition-all bg-white dark:bg-card shadow-xs select-none",
                  selectedStudentIds.length > 0 
                    ? "border-info ring-2 ring-info/20 bg-info/10" 
                    : "border-border/80"
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Dipilih</p>
                  {selectedStudentIds.length > 0 && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); clearSelection(); }}
                      className="text-[10px] font-bold text-destructive dark:text-red-300 hover:underline cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                </div>
                <p className="text-2xl font-black text-info mt-1">{selectedStudentIds.length}</p>
                <p className="text-[10px] text-info font-medium mt-0.5">
                  {selectedStudentIds.length > 0 ? 'Siap di-assign massal' : 'Centang santri di tabel'}
                </p>
              </div>
            </div>

            {/* Compact Control Bar */}
            <Card className="rounded-2xl border border-border shadow-sm bg-white dark:bg-card overflow-hidden p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative flex-1 min-w-[190px] sm:min-w-[220px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
                  <Input 
                    placeholder="Cari nama, NISN, NIK..." 
                    value={localDatabaseSearch}
                    onChange={(e) => setLocalDatabaseSearch(e.target.value)}
                    className="pl-9 pr-8 h-9 bg-muted/50 border-border rounded-xl text-xs font-medium w-full"
                  />
                  {localDatabaseSearch && (
                    <button 
                      onClick={() => setLocalDatabaseSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Lembaga */}
                <Select value={selectedLembaga} onValueChange={setSelectedLembaga} disabled={Boolean(lockedInstitution)}>
                  <SelectTrigger className="h-9 w-[130px] bg-muted/50 border-border rounded-xl text-xs font-semibold shrink-0">
                    <SelectValue placeholder="Semua Lembaga" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {lockedInstitution ? (
                      <SelectItem value={lockedInstitution}>{lockedInstitution}</SelectItem>
                    ) : (
                      <>
                        <SelectItem value="all">Semua Lembaga</SelectItem>
                        {institutions.map(inst => (
                          <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                        ))}
                      </>
                    )}
                  </SelectContent>
                </Select>

                {/* Kelas */}
                <Select value={selectedKelasDb} onValueChange={setSelectedKelasDb}>
                  <SelectTrigger className="h-9 w-[115px] bg-muted/50 border-border rounded-xl text-xs font-semibold shrink-0">
                    <SelectValue placeholder="Semua Kelas" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Kelas</SelectItem>
                    {availableKelasDb.map(k => (
                      <SelectItem key={k} value={k}>{k}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Angkatan */}
                <Select value={selectedAngkatanDb} onValueChange={setSelectedAngkatanDb}>
                  <SelectTrigger className="h-9 w-[125px] bg-muted/50 border-border rounded-xl text-xs font-semibold shrink-0">
                    <SelectValue placeholder="Semua Angkatan" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Angkatan</SelectItem>
                    {availableAngkatanDb.map(ang => {
                      const isYear = parseInt(ang, 10) >= 1000;
                      const label = !isYear && selectedLembaga === 'all'
                        ? `MTA - Angk. ${ang}`
                        : `Angkatan ${ang}`;
                      return (
                        <SelectItem key={ang} value={ang}>{label}</SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>

                {/* Status Halaqah Filter */}
                <Select value={selectedHalaqahFilter} onValueChange={(v: any) => setSelectedHalaqahFilter(v)}>
                  <SelectTrigger className="h-9 w-[135px] bg-muted/50 border-border rounded-xl text-xs font-semibold shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="assigned">Sudah Terplot</SelectItem>
                    <SelectItem value="unassigned">Belum Terplot</SelectItem>
                  </SelectContent>
                </Select>

                {/* Reset Filter Button */}
                {(localDatabaseSearch || (selectedLembaga !== 'all' && !lockedInstitution) || selectedKelasDb !== 'all' || selectedAngkatanDb !== 'all' || selectedHalaqahFilter !== 'all' || pasteFilterIds !== null) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setLocalDatabaseSearch('');
                      if (!lockedInstitution) setSelectedLembaga('all');
                      setSelectedKelasDb('all');
                      setSelectedAngkatanDb('all');
                      setSelectedHalaqahFilter('all');
                      setPasteFilterIds(null);
                    }}
                    className="h-9 px-2.5 text-xs text-destructive dark:text-red-300 hover:bg-destructive/10 font-bold rounded-xl shrink-0"
                    title="Reset semua filter pencarian"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reset
                  </Button>
                )}
              </div>

              {/* Sub-row: Summary & Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-border">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span>
                    Menampilkan <strong className="text-foreground">{Math.min(filteredDatabaseStudents.length, displayLimitDb)}</strong> dari <strong className="text-foreground">{filteredDatabaseStudents.length}</strong> santri
                  </span>
                  {selectedStudentIds.length > 0 && (
                    <Badge className="bg-info/10 text-info font-bold border-none text-[10px]">
                      {selectedStudentIds.length} dipilih
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {canManageHalaqah && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowPasteSelector(!showPasteSelector)}
                      className={cn(
                        "h-8 rounded-xl text-xs font-bold transition-all",
                        showPasteSelector 
                          ? "bg-info/10 text-info border-info/30" 
                          : "text-muted-foreground border-border hover:bg-muted/50"
                      )}
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 mr-1 text-info" />
                      {showPasteSelector ? "Tutup Tempel Massal" : "Tempel Nama Massal"}
                    </Button>
                  )}

                  {canManageHalaqah && (
                    <Button 
                      size="sm"
                      className="h-8 rounded-xl bg-info hover:bg-info/90 text-info-foreground font-bold text-xs shadow-xs"
                      onClick={() => setIsBulkAssignOpen(true)}
                      disabled={selectedStudentIds.length === 0}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> 
                      Assign ({selectedStudentIds.length}) ke Halaqah
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {/* Collapsible Paste Selector */}
            {canManageHalaqah && showPasteSelector && (
              <Card className="rounded-2xl border border-info/30 shadow-md bg-info/10 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold text-info flex items-center gap-2">
                      <ClipboardPaste className="w-4 h-4 text-info" />
                      Tempel Daftar Nama Santri (dari Excel / WhatsApp)
                    </h4>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setShowPasteSelector(false)}
                      className="h-7 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Tutup
                    </Button>
                  </div>
                  <StudentPasteSelector
                    students={students}
                    selectedIds={selectedStudentIds}
                    onSelect={setSelectedStudentIds}
                    onFilterMatched={setPasteFilterIds}
                  />
                </div>
              </Card>
            )}

            {/* Active Paste Filter Banner */}
            {pasteFilterIds !== null && (
              <div className="bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary text-primary dark:text-emerald-200 px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs animate-in fade-in">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold">
                      Menampilkan <span className="text-primary font-black">{filteredDatabaseStudents.length} Santri</span> hasil pencarian tempel nama.
                    </p>
                    <p className="text-[11px] text-primary/80 font-medium">
                      Santri yang ditemukan otomatis dipilih dan siap di-assign ke halaqah.
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPasteFilterIds(null)}
                  className="h-8 text-xs bg-white text-primary dark:bg-primary dark:text-primary-foreground border-primary/30 hover:bg-primary/10 dark:hover:bg-primary/90 font-bold rounded-xl shadow-xs shrink-0"
                >
                  <X className="w-3.5 h-3.5 mr-1" /> Tampilkan Semua Santri
                </Button>
              </div>
            )}

            {/* Students Table */}
            <Card className="rounded-2xl border border-border shadow-sm bg-white dark:bg-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      {canManageHalaqah && (
                        <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest w-10">
                          <Checkbox
                            checked={filteredDatabaseStudents.length > 0 && filteredDatabaseStudents.every(s => selectedStudentIds.includes(s.id))}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                selectAllFilteredStudents();
                              } else {
                                clearSelection();
                              }
                            }}
                            className="border-white"
                          />
                        </th>
                      )}
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest">Nama Santri</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest">NISN/NIK</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest">Kelas/Lembaga</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest">Status Halaqah</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest">Halaqah Saat Ini</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest">Guru Pembimbing</th>
                      {canManageHalaqah && (
                        <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-right">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredDatabaseStudents.length > 0 ? (
                      filteredDatabaseStudents.slice(0, displayLimitDb).map((student) => {
                        const isSelected = selectedStudentIds.includes(student.id);
                        const hasHalaqah = punyaHalaqah(student);
                        
                        return (
                          <tr 
                            key={student.id} 
                            className={`hover:bg-muted/50 transition-colors ${canManageHalaqah ? 'cursor-pointer' : ''} ${
                              isSelected ? 'bg-info/10 border-l-4 border-info' : ''
                            }`}
                            onClick={() => canManageHalaqah && toggleStudentSelection(student.id)}
                          >
                            {canManageHalaqah && (
                              <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={() => toggleStudentSelection(student.id)}
                                />
                              </td>
                            )}
                            <td className="px-4 py-3">
                              <p className="text-xs sm:text-sm font-black text-foreground">{student.nama}</p>
                              <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                                {student.dormitory || 'Non Asrama'}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-xs font-bold text-foreground">{student.nisn || '-'}</p>
                              <p className="text-[9px] font-medium text-muted-foreground">{student.nik || '-'}</p>
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className="text-[9px] font-black border-border text-muted-foreground rounded-lg">
                                {student.kelas || '-'} / {student.tingkat || '-'}
                              </Badge>
                            </td>
                            <td className="px-4 py-3">
                              {hasHalaqah ? (
                                <Badge className="bg-primary/10 text-primary border-none text-[9px] font-black">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  Sudah Terplot
                                </Badge>
                              ) : (
                                <Badge className="bg-destructive/10 text-destructive dark:text-red-300 border-none text-[9px] font-black">
                                  <AlertCircle className="w-3 h-3 mr-1" />
                                  Belum Terplot
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`text-xs font-bold ${hasHalaqah ? 'text-foreground' : 'text-destructive dark:text-red-300 italic'}`}>
                                {student.namaHalaqah || 'Belum ada'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {/* Nama guru lengkap bergelar utuh sesuai aturan proyek */}
                              <span className="text-xs font-bold text-foreground">
                                {student.guruHalaqah ? (resolveOfficialTeacherName(student.guruHalaqah, authorizedStaffList) || student.guruHalaqah) : '-'}
                              </span>
                            </td>
                            {canManageHalaqah && (
                              <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                                {!hasHalaqah ? (
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setSelectedStudentIds([student.id]);
                                      setIsBulkAssignOpen(true);
                                    }}
                                    className="bg-warning hover:bg-warning/90 text-warning-foreground font-bold text-[11px] h-7 px-2.5 rounded-lg shadow-xs"
                                  >
                                    <Plus className="w-3 h-3 mr-1" /> Plot
                                  </Button>
                                ) : (
                                  <div className="flex items-center justify-end gap-1.5">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setSelectedStudentIds([student.id]);
                                        setIsBulkAssignOpen(true);
                                      }}
                                      className="text-info hover:text-info/80 hover:bg-info/10 font-bold text-[11px] h-7 px-2 rounded-lg border-info/30"
                                      title="Pindahkan ke halaqah lain"
                                    >
                                      <ArrowLeftRight className="w-3 h-3 mr-1" /> Pindah
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleSingleUnassign(student)}
                                      className="text-destructive dark:text-red-300 hover:text-destructive/80 hover:bg-destructive/10 font-bold text-[11px] h-7 px-1.5 rounded-lg"
                                      title="Lepas santri dari halaqah saat ini"
                                    >
                                      <UserX className="w-3.5 h-3.5" />
                                    </Button>
                                  </div>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={canManageHalaqah ? 8 : 7} className="px-6 py-16 text-center text-muted-foreground font-bold uppercase tracking-widest text-xs">
                          {loading ? 'Memuat data santri...' : 'Tidak ada santri yang sesuai filter'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {filteredDatabaseStudents.length > displayLimitDb && (
                <div className="flex justify-center py-3 bg-muted/50 border-t border-border">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setDisplayLimitDb(prev => prev + 50)}
                    className="h-8 rounded-xl font-bold text-xs text-info border-info/30 hover:bg-info/10"
                  >
                    Tampilkan Lebih Banyak ({filteredDatabaseStudents.length - displayLimitDb} santri lagi)
                  </Button>
                </div>
              )}
            </Card>

            {/* Floating Quick Action Bar when students are selected */}
            {canManageHalaqah && selectedStudentIds.length > 0 && (
              <div className="fixed bottom-6 left-1/2 -translate-y-0 -translate-x-1/2 z-50 bg-card/95 backdrop-blur-md text-foreground px-4 sm:px-5 py-2.5 rounded-2xl shadow-2xl border border-border flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-info shrink-0" />
                  <span className="text-xs sm:text-sm font-bold">
                    <strong className="text-info font-black">{selectedStudentIds.length}</strong> santri dipilih
                  </span>
                </div>
                <div className="h-4 w-px bg-border mx-1" />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={selectAllFilteredStudents}
                  className="text-xs text-muted-foreground hover:text-foreground hover:bg-muted h-7.5 px-2.5 rounded-lg"
                >
                  Pilih Semua ({filteredDatabaseStudents.length})
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={clearSelection}
                  className="text-xs text-muted-foreground hover:text-destructive/80 hover:bg-muted h-7.5 px-2.5 rounded-lg"
                >
                  Batal
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleBatchUnassignSelected}
                  disabled={isProcessingMember}
                  className="bg-muted border-destructive/40 text-destructive dark:text-red-300 hover:bg-rose-500/20 font-bold text-xs h-7.5 px-3 rounded-xl"
                  title="Lepas santri terpilih dari halaqah saat ini"
                >
                  <UserX className="w-3.5 h-3.5 mr-1" /> Lepas Halaqah
                </Button>
                <Button
                  size="sm"
                  onClick={() => setIsBulkAssignOpen(true)}
                  className="bg-info hover:bg-info/90 text-info-foreground font-black text-xs h-7.5 px-3.5 rounded-xl shadow-md"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Assign Sekarang
                </Button>
              </div>
            )}
          </TabsContent>

          {canManageHalaqah && (
            <TabsContent value="smart-builder" className="space-y-6">
            <Tabs value={activeBuilderSubTab} onValueChange={(val: any) => setActiveBuilderSubTab(val)} className="w-full">
              <TabsList className="w-full mb-6 bg-info/10">
                <TabsTrigger value="archive-copy" className="data-[state=active]:bg-info data-[state=active]:text-info-foreground">
                  <History className="w-4 h-4 mr-2" /> Salin Halaqah Tahun Lalu
                </TabsTrigger>
                <TabsTrigger value="auto-distribute" className="data-[state=active]:bg-info data-[state=active]:text-info-foreground">
                  <Shuffle className="w-4 h-4 mr-2" /> Bagi Rata Otomatis
                </TabsTrigger>
                <TabsTrigger value="paste-mapper" className="data-[state=active]:bg-info data-[state=active]:text-info-foreground">
                  <ClipboardPaste className="w-4 h-4 mr-2" /> Paste Data Excel
                </TabsTrigger>
              </TabsList>

              {/* Sub-Tab 1: Salin Halaqah & Naik Kelas */}
              <TabsContent value="archive-copy" className="space-y-6">
                <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card p-6 md:p-8 space-y-6">
                  <div>
                    <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                      <History className="text-info" /> Salin Kelompok Halaqah & Guru dari Tahun Lalu
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium mt-1">
                      Otomatis mencocokkan santri dengan tahun ajaran sebelumnya, menyalin kelompok halaqah beserta guru pembimbingnya, sekaligus menaikkan kelas santri (+1).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end bg-muted/50 p-6 rounded-3xl border border-border">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Pilih Tahun Ajaran Sumber (Arsip)</label>
                      <Select value={selectedSourceYear} onValueChange={setSelectedSourceYear}>
                        <SelectTrigger className="h-12 bg-white dark:bg-card border-border rounded-xl font-bold text-foreground">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="2025_2026">TA 2025/2026 (Arsip)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center gap-2 h-12">
                      <Checkbox 
                        id="copy-promote" 
                        checked={isCopyPromotingClass} 
                        onCheckedChange={(checked) => setIsCopyPromotingClass(!!checked)} 
                      />
                      <label htmlFor="copy-promote" className="text-xs font-bold text-foreground cursor-pointer select-none">
                        Naikkan Kelas Santri secara Otomatis (+1 Kelas)
                      </label>
                    </div>

                    <Button 
                      className="h-12 bg-info hover:bg-info/90 text-info-foreground rounded-xl font-black uppercase tracking-wider text-xs shadow-lg shadow-info/10"
                      onClick={handleProcessArchiveCopy}
                      disabled={loadingArchive}
                    >
                      {loadingArchive ? 'Memproses...' : 'Proses & Cocokkan Data'}
                    </Button>
                  </div>

                  {archiveCopyPreview.length > 0 && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                          Ditemukan {archiveCopyPreview.filter(p => p.matched).length} kecocokan dari {archiveCopyPreview.length} santri aktif.
                        </span>
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setArchiveCopyPreview(prev => prev.map(p => ({ ...p, selected: true })))}
                            className="rounded-xl font-bold text-xs"
                          >
                            Pilih Semua
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setArchiveCopyPreview(prev => prev.map(p => ({ ...p, selected: false })))}
                            className="rounded-xl font-bold text-xs"
                          >
                            Batal Pilih
                          </Button>
                        </div>
                      </div>

                      <div className="overflow-x-auto border border-border rounded-3xl max-h-[350px]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-muted text-muted-foreground sticky top-0">
                            <tr>
                              <th className="px-4 py-3 w-12 text-center">Pilih</th>
                              <th className="px-4 py-3">Nama Santri</th>
                              <th className="px-4 py-3">Kelas & Lembaga Lama</th>
                              <th className="px-4 py-3">Kelas Baru (+1)</th>
                              <th className="px-4 py-3">Halaqah Lama</th>
                              <th className="px-4 py-3">Pembimbing Lama</th>
                              <th className="px-4 py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {archiveCopyPreview.map((item, idx) => (
                              <tr key={idx} className={`hover:bg-muted/50 ${item.selected ? 'bg-info/10' : ''}`}>
                                <td className="px-4 py-3 text-center">
                                  <Checkbox 
                                    checked={item.selected} 
                                    disabled={!item.matched}
                                    onCheckedChange={(checked) => {
                                      setArchiveCopyPreview(prev => prev.map((p, i) => i === idx ? { ...p, selected: !!checked } : p));
                                    }}
                                  />
                                </td>
                                <td className="px-4 py-3 font-bold text-foreground">{item.nama}</td>
                                <td className="px-4 py-3 font-semibold text-muted-foreground">{item.oldKelas || '-'} ({item.tingkat})</td>
                                <td className="px-4 py-3 font-bold text-info">
                                  {item.isKelasAkhir ? (
                                    <Badge className="bg-destructive/10 text-destructive dark:text-red-300 hover:bg-destructive/10 text-[10px] font-bold">Lulus / Kelas Akhir</Badge>
                                  ) : (
                                    item.newKelas || '-'
                                  )}
                                </td>
                                <td className="px-4 py-3 font-bold text-foreground">{item.oldHalaqah || '-'}</td>
                                <td className="px-4 py-3 text-muted-foreground">{item.oldGuru || '-'}</td>
                                <td className="px-4 py-3">
                                  {item.matched ? (
                                    <Badge className="bg-primary/10 text-primary hover:bg-primary/10 text-[9px] font-bold">Cocok</Badge>
                                  ) : (
                                    <Badge className="bg-destructive/10 text-destructive dark:text-red-300 hover:bg-destructive/10 text-[9px] font-bold">Tidak Ada di Arsip</Badge>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex justify-end pt-4">
                        <Button 
                          className="h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase tracking-widest text-xs px-8 rounded-xl shadow-lg shadow-primary/10"
                          onClick={handleApplyArchiveCopy}
                          disabled={isSavingArchiveCopy || archiveCopyPreview.filter(p => p.selected && p.matched).length === 0}
                        >
                          {isSavingArchiveCopy ? 'Menyimpan...' : `Terapkan Salin & Kenaikan (${archiveCopyPreview.filter(p => p.selected && p.matched).length})`}
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              </TabsContent>

              {/* Sub-Tab 2: Bagi Rata Otomatis */}
              <TabsContent value="auto-distribute" className="space-y-6">
                <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card p-6 md:p-8 space-y-6">
                  <div>
                    <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                      <Shuffle className="text-info" /> Bagi Rata Otomatis
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium mt-1">
                      Membagi kelompok halaqah baru dengan membagi rata santri yang memenuhi kriteria filter ke guru pembimbing terpilih.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-muted/50 p-6 rounded-3xl border border-border">
                    {/* Kiri: Filter & Konfigurasi */}
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Sumber Santri</label>
                          <Select value={autoFilterType} onValueChange={(val: any) => setAutoFilterType(val)}>
                            <SelectTrigger className="h-12 bg-white dark:bg-card border-border rounded-xl font-bold text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="unassigned">Belum Punya Halaqah</SelectItem>
                              <SelectItem value="all">Semua Santri Aktif</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Lembaga</label>
                          <Select value={autoLembaga} onValueChange={setAutoLembaga}>
                            <SelectTrigger className="h-12 bg-white dark:bg-card border-border rounded-xl font-bold text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="all">Semua Lembaga</SelectItem>
                              {institutions.map(inst => (
                                <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Urutan Pembagian</label>
                          <Select value={distributionMethod} onValueChange={(val: any) => setDistributionMethod(val)}>
                            <SelectTrigger className="h-12 bg-white dark:bg-card border-border rounded-xl font-bold text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="balanced">Kelas Seimbang (Proporsional)</SelectItem>
                              <SelectItem value="abjad">Abjad (Nama A-Z)</SelectItem>
                              <SelectItem value="acak">Acak (Random)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Penamaan Kelompok</label>
                          <Select value={halaqahNamingMode} onValueChange={(val: any) => setHalaqahNamingMode(val)}>
                            <SelectTrigger className="h-12 bg-white dark:bg-card border-border rounded-xl font-bold text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="teacher">Sesuai Nama Guru Pembimbing</SelectItem>
                              <SelectItem value="custom">Penomoran Otomatis</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {halaqahNamingMode === 'custom' && (
                        <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                          <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Awalan Nama Kelompok</label>
                          <Input 
                            value={customHalaqahPrefix} 
                            onChange={(e) => setCustomHalaqahPrefix(e.target.value)}
                            placeholder="Contoh: Halaqah Abu Bakar, Kelompok"
                            className="h-12 bg-white dark:bg-card border-border rounded-xl font-bold"
                          />
                        </div>
                      )}
                    </div>

                    {/* Kanan: Pilih Guru Pembimbing */}
                    <div className="space-y-4 flex flex-col">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1 flex justify-between">
                          <span>Pilih Guru Pembimbing ({selectedTeachers.length})</span>
                          <span className="text-info font-bold cursor-pointer" onClick={() => setSelectedTeachers([])}>Clear</span>
                        </label>
                        <Select 
                          value="" 
                          onValueChange={(val) => {
                            if (val && !selectedTeachers.includes(val)) {
                              setSelectedTeachers(prev => [...prev, val]);
                            }
                          }}
                        >
                          <SelectTrigger className="h-12 bg-white dark:bg-card border-border rounded-xl font-bold text-foreground">
                            <SelectValue placeholder="Pilih Guru dari Daftar" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl">
                            {teacherOptions.map(t => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Add Custom Teacher */}
                      <div className="flex gap-2">
                        <Input 
                          value={newTeacherInput} 
                          onChange={(e) => setNewTeacherInput(e.target.value)}
                          placeholder="Nama guru baru..."
                          className="h-10 bg-white dark:bg-card border-border rounded-xl font-bold text-xs"
                        />
                        <Button 
                          type="button" 
                          variant="outline"
                          onClick={() => {
                            if (newTeacherInput.trim() && !selectedTeachers.includes(newTeacherInput.trim())) {
                              setSelectedTeachers(prev => [...prev, newTeacherInput.trim()]);
                              setNewTeacherInput('');
                            }
                          }}
                          className="h-10 rounded-xl font-bold text-xs"
                        >
                          Tambah
                        </Button>
                      </div>

                      {/* Teacher Badges */}
                      <div className="flex-1 border border-border bg-white dark:bg-card rounded-2xl p-3 overflow-y-auto max-h-36 flex flex-wrap gap-2 content-start">
                        {selectedTeachers.map(t => (
                          <Badge key={t} className="bg-info/10 text-info hover:bg-info/10 border-none rounded-lg px-2.5 py-1 font-bold text-[10px] flex items-center gap-1.5">
                            {t}
                            <X className="w-3.5 h-3.5 cursor-pointer" onClick={() => setSelectedTeachers(prev => prev.filter(x => x !== t))} />
                          </Badge>
                        ))}
                        {selectedTeachers.length === 0 && (
                          <span className="text-[11px] text-muted-foreground font-bold m-auto">Pilih guru untuk memulai pembagian</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <Button 
                      className="h-14 w-full md:w-auto md:px-12 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg shadow-info/10"
                      onClick={generateAutoDistribution}
                      disabled={selectedTeachers.length === 0}
                    >
                      <Shuffle className="w-4 h-4 mr-2" /> Buat Pratinjau Pembagian
                    </Button>
                  </div>

                  {autoDistributePreview.length > 0 && (
                    <div className="space-y-6 pt-4 border-t border-border">
                      <div className="flex justify-between items-center">
                        <h4 className="text-sm font-black text-foreground uppercase tracking-wider">Pratinjau Kelompok Halaqah ({autoDistributePreview.length} Kelompok)</h4>
                        <span className="text-xs font-bold text-info bg-info/10 px-3 py-1 rounded-full">
                          Rata-rata: {Math.round(autoDistributePreview.reduce((sum, g) => sum + g.students.length, 0) / autoDistributePreview.length)} santri/kelompok
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {autoDistributePreview.map((group, idx) => (
                          <Card key={idx} className="rounded-2xl border border-border shadow-sm p-4 bg-muted/50">
                            <div className="flex justify-between items-start mb-3 border-b border-border pb-2">
                              <div>
                                <h5 className="font-black text-sm text-foreground leading-tight">{group.name}</h5>
                                <p className="text-[10px] text-muted-foreground font-bold mt-0.5">Guru: {group.teacher}</p>
                              </div>
                              <Badge className="bg-info/10 text-info font-black text-[9px] border-none">
                                {group.students.length} Santri
                              </Badge>
                            </div>
                            <div className="max-h-40 overflow-y-auto space-y-1">
                              {group.students.map((s, sidx) => (
                                <div key={s.id} className="flex justify-between items-center text-xs p-1.5 bg-white dark:bg-card rounded-lg border border-border/50">
                                  <span className="font-semibold text-foreground truncate max-w-[120px]">{sidx + 1}. {s.nama}</span>
                                  <Badge variant="outline" className="text-[8px] font-black border-border text-muted-foreground px-1 py-0">{s.kelas || '-'}</Badge>
                                </div>
                              ))}
                            </div>
                          </Card>
                        ))}
                      </div>

                      <div className="flex justify-end pt-4">
                        <Button 
                          className="h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase tracking-widest text-xs px-8 rounded-xl shadow-lg shadow-primary/10"
                          onClick={applyAutoDistribution}
                          disabled={isSavingAutoDistribute}
                        >
                          {isSavingAutoDistribute ? 'Menyimpan...' : 'Simpan Pembagian & Plotting'}
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              </TabsContent>

              {/* Sub-Tab 3: Paste Data Excel */}
              <TabsContent value="paste-mapper" className="space-y-6">
                <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card p-6 md:p-8 space-y-6">
                  <div>
                    <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                      <ClipboardPaste className="text-info" /> Excel Quick-Paste Plotter
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium mt-1">
                      Salin kolom data dari Excel/Google Sheets Anda dan tempel di bawah. Format kolom harus berupa: <code className="bg-muted text-destructive dark:text-red-300 px-1 rounded font-mono">Nama Santri [Tab] Nama Halaqah [Tab] Guru Halaqah</code>. <br/>Jika hanya 2 kolom, akan dianggap sebagai <strong>Nama Santri</strong> dan <strong>Nama Halaqah</strong>.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <Textarea 
                      value={pasteDataText}
                      onChange={(e) => setPasteDataText(e.target.value)}
                      placeholder="Contoh tempelan:&#10;Ahmad Fauzi	SD HQA-001 (2 kolom: Nama, Halaqah)&#10;Budi Santoso	SD HQA-001	Ustadz Ali (3 kolom: Nama, Halaqah, Guru)&#10;Candra Wijaya	SD HQA-002	(3 kolom, guru dikosongkan)"
                      className="h-40 font-mono text-xs border-border rounded-2xl p-4 bg-muted/50 dark:bg-muted focus:bg-white dark:focus:bg-muted"
                    />

                    <div className="flex gap-2">
                      <Button 
                        onClick={handleProcessPasteData}
                        disabled={isProcessingPaste || !pasteDataText.trim()}
                        className="flex-1 h-12 rounded-xl bg-info hover:bg-info/90 font-bold text-xs"
                      >
                        {isProcessingPaste ? 'Sedang Memproses...' : 'Proses Data Tempel'}
                      </Button>
                      <Button 
                        onClick={() => { setPasteDataText(''); setPasteMapperPreview([]); }} 
                        variant="outline" 
                        className="h-12 rounded-xl text-xs font-bold"
                      >
                        Batal
                      </Button>
                    </div>
                  </div>

                  {pasteMapperPreview.length > 0 && (
                    <div className="space-y-4 pt-4 border-t border-border">
                      <div className="flex justify-between items-center">
                        <h4 className="text-sm font-black text-foreground uppercase tracking-wider">Hasil Pemetaan Clipboard ({pasteMapperPreview.length} Baris)</h4>
                        <div className="text-xs font-bold">
                          <span className="text-primary mr-3">✓ {pasteMapperPreview.filter(r => r.status === 'matched').length} Cocok</span>
                          <span className="text-destructive dark:text-red-300">⚠ {pasteMapperPreview.filter(r => r.status === 'unmatched').length} Tidak Cocok</span>
                        </div>
                      </div>

                      <div className="overflow-x-auto border border-border rounded-3xl max-h-[350px]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-muted text-muted-foreground sticky top-0">
                            <tr>
                              <th className="px-4 py-3">Nama (Pasted)</th>
                              <th className="px-4 py-3">Target Halaqah</th>
                              <th className="px-4 py-3">Target Guru</th>
                              <th className="px-4 py-3">Kecocokan Database</th>
                              <th className="px-4 py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {pasteMapperPreview.map((row, idx) => (
                              <tr key={row.id} className="hover:bg-muted/50">
                                <td className="px-4 py-3 font-semibold text-foreground">{row.inputName}</td>
                                <td className="px-4 py-3 font-bold text-foreground">{row.inputHalaqah || <span className="text-muted-foreground font-normal italic">(Opsional)</span>}</td>
                                <td className="px-4 py-3 text-muted-foreground">
                                  {row.inputGuru ? (
                                    row.inputGuru
                                  ) : (
                                    <span className="text-destructive dark:text-red-300 font-bold italic">⚠ Wajib Diisi</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 min-w-[240px]">
                                  {row.status === 'matched' ? (
                                    <div className="flex flex-col">
                                      <span className="font-bold text-foreground">{row.matchedStudentName}</span>
                                      <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Kelas {row.matchedStudentKelas} · {row.matchedStudentTingkat}</span>
                                    </div>
                                  ) : (
                                    <Select 
                                      value={row.matchedStudentId || "none"} 
                                      onValueChange={(val) => {
                                        const realVal = val === "none" ? "" : val;
                                        const studentObj = students.find(s => s.id === realVal);
                                        setPasteMapperPreview(prev => prev.map(p => 
                                          p.id === row.id 
                                            ? { 
                                                ...p, 
                                                matchedStudentId: realVal, 
                                                matchedStudentName: studentObj ? studentObj.nama : '', 
                                                matchedStudentKelas: studentObj ? studentObj.kelas : '',
                                                matchedStudentTingkat: studentObj ? studentObj.tingkat : '',
                                                status: realVal ? 'matched' : 'unmatched'
                                              } 
                                            : p
                                        ));
                                      }}
                                    >
                                      <SelectTrigger className="h-9 text-xs border-destructive/30 rounded-xl font-bold bg-white dark:bg-card text-foreground">
                                        <SelectValue placeholder="Pilih Santri secara Manual..." />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl max-h-60">
                                        <SelectItem value="none">-- Kosongkan / Lewati --</SelectItem>
                                        {unassignedAndUnmatchedList.map(s => (
                                          <SelectItem key={s.id} value={s.id} className="text-xs font-semibold">
                                            {s.nama} ({s.kelas} - {s.tingkat})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  {row.status === 'matched' ? (
                                    <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none font-bold text-[9px]">✓ Cocok</Badge>
                                  ) : (
                                    <Badge className="bg-destructive/10 text-destructive dark:text-red-300 hover:bg-destructive/10 border-none font-bold text-[9px]">⚠ Tidak Cocok</Badge>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex justify-end pt-4">
                        <Button 
                          className="h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase tracking-widest text-xs px-8 rounded-xl shadow-lg shadow-primary/10"
                          onClick={handleApplyPasteMapping}
                          disabled={isSavingPaste || pasteMapperPreview.filter(r => r.matchedStudentId && r.inputGuru).length === 0}
                        >
                          {isSavingPaste ? 'Menyimpan...' : `Terapkan Plotting (${pasteMapperPreview.filter(r => r.matchedStudentId && r.inputGuru).length})`}
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              </TabsContent>
            </Tabs>
          </TabsContent>
          )}
        </Tabs>
      </main>

      {/* Bulk Assign Dialog */}
      <Dialog open={isBulkAssignOpen} onOpenChange={setIsBulkAssignOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[450px] max-h-[85vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="text-2xl font-black">Assign ke Halaqah</DialogTitle>
            <DialogDescription className="font-bold text-muted-foreground">
              Tambahkan {selectedStudentIds.length} santri ke halaqah
            </DialogDescription>
          </DialogHeader>
          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-black text-foreground">Nama Halaqah</label>
              <Select 
                value={bulkHalaqahSelectMode === 'select' ? bulkHalaqahName : 'manual'} 
                onValueChange={(val) => {
                  if (val === 'manual') {
                    setBulkHalaqahSelectMode('manual');
                    setBulkHalaqahName('');
                  } else {
                    setBulkHalaqahSelectMode('select');
                    setBulkHalaqahName(val);
                  }
                }}
              >
                <SelectTrigger className="h-12 rounded-xl border-border font-bold text-foreground">
                  <SelectValue placeholder="Pilih Nama Halaqah" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl max-h-60">
                  <div className="p-2 sticky top-0 bg-white dark:bg-popover z-10 border-b border-border">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Cari Kelompok..."
                        value={bulkHalaqahSearch}
                        onChange={(e) => setBulkHalaqahSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="h-8 pl-8 text-xs font-bold bg-muted/50 border-none rounded-lg focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-48">
                    {availableHalaqah.filter(h => h.toLowerCase().includes(bulkHalaqahSearch.toLowerCase())).map(h => (
                      <SelectItem key={h} value={h}>{h}</SelectItem>
                    ))}
                    {availableHalaqah.filter(h => h.toLowerCase().includes(bulkHalaqahSearch.toLowerCase())).length === 0 && (
                      <div className="text-center py-4 text-[10px] font-bold text-muted-foreground">Tidak ditemukan</div>
                    )}
                  </div>
                  <div className="p-1 border-t border-border sticky bottom-0 bg-white dark:bg-popover z-10">
                    <SelectItem value="manual" className="text-info font-bold">➕ Kelompok Baru (Ketik Manual)...</SelectItem>
                  </div>
                </SelectContent>
              </Select>
            </div>
            
            {bulkHalaqahSelectMode === 'manual' && (
              <div className="space-y-2">
                <label className="text-sm font-black text-foreground">Nama Halaqah Baru (Ketik Manual)</label>
                <Input
                  value={bulkHalaqahName}
                  onChange={(e) => setBulkHalaqahName(e.target.value)}
                  placeholder="Contoh: Kelompok 1, Halaqah A"
                  className="h-12 rounded-xl border-border font-bold"
                />
              </div>
            )}
            
            <div className="space-y-2">
              <label className="text-sm font-black text-foreground">Guru Pembimbing</label>
              <Select 
                value={bulkGuruSelectMode === 'select' ? bulkGuruName : 'manual'} 
                onValueChange={(val) => {
                  if (val === 'manual') {
                    setBulkGuruSelectMode('manual');
                    setBulkGuruName('');
                  } else {
                    setBulkGuruSelectMode('select');
                    setBulkGuruName(val);
                    // Auto-fill halaqah name if exists
                    const existingGroup = halaqahGroups.find((g: any) => g.teacher === val);
                    if (existingGroup && existingGroup.name) {
                      // If the group has multiple name candidates, it's comma separated, just pick the first or use as is
                      const firstHalaqahName = existingGroup.name.split(',')[0].trim();
                      setBulkHalaqahSelectMode('select');
                      setBulkHalaqahName(firstHalaqahName);
                    }
                  }
                }}
              >
                <SelectTrigger className="h-12 rounded-xl border-border font-bold text-foreground">
                  <SelectValue placeholder="Pilih Guru Pembimbing" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl max-h-60">
                  <div className="p-2 sticky top-0 bg-white dark:bg-popover z-10 border-b border-border">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Cari Guru..."
                        value={bulkGuruSearch}
                        onChange={(e) => setBulkGuruSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="h-8 pl-8 text-xs font-bold bg-muted/50 border-none rounded-lg focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-48">
                    {teacherOptions.filter(t => t.toLowerCase().includes(bulkGuruSearch.toLowerCase())).map(t => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                    {teacherOptions.filter(t => t.toLowerCase().includes(bulkGuruSearch.toLowerCase())).length === 0 && (
                      <div className="text-center py-4 text-[10px] font-bold text-muted-foreground">Tidak ditemukan</div>
                    )}
                  </div>
                  <div className="p-1 border-t border-border sticky bottom-0 bg-white dark:bg-popover z-10">
                    <SelectItem value="manual" className="text-info font-bold">➕ Guru Baru (Ketik Manual)...</SelectItem>
                  </div>
                </SelectContent>
              </Select>
            </div>

            {bulkGuruSelectMode === 'manual' && (
              <div className="space-y-2">
                <label className="text-sm font-black text-foreground">Nama Guru Pembimbing (Ketik Manual)</label>
                <Input
                  value={bulkGuruName}
                  onChange={(e) => setBulkGuruName(e.target.value)}
                  placeholder="Ketik nama lengkap ustadz..."
                  className="h-12 rounded-xl border-border font-bold"
                />
              </div>
            )}
            <div className="bg-info/10 p-4 rounded-2xl border border-info/30 flex gap-3">
              <Users className="text-info flex-shrink-0" size={20} />
              <div>
                <p className="text-sm font-bold text-info mb-2">
                  {selectedStudentIds.length} santri akan ditambahkan
                </p>
                <div className="text-xs font-medium text-info space-y-1 max-h-32 overflow-y-auto">
                  {selectedStudentIds.slice(0, 5).map(id => {
                    const student = students.find(s => s.id === id);
                    return student ? (
                      <p key={id}>• {student.nama} ({student.kelas || '-'})</p>
                    ) : null;
                  })}
                  {selectedStudentIds.length > 5 && (
                    <p>• dan {selectedStudentIds.length - 5} santri lainnya</p>
                  )}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="p-4 border-t border-border shrink-0 gap-2">
            <Button variant="ghost" onClick={() => setIsBulkAssignOpen(false)} className="rounded-xl font-bold">
              Batal
            </Button>
            <Button 
              onClick={handleBulkAssign} 
              disabled={isProcessingMember}
              className="bg-info hover:bg-info/90 rounded-xl font-black"
            >
              {isProcessingMember ? 'Memproses...' : 'Assign Sekarang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Group Dialog */}
      <Dialog open={isCreateGroupOpen} onOpenChange={setIsCreateGroupOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[450px] max-h-[85vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="text-xl font-black text-foreground">Tambah Kelompok Halaqah</DialogTitle>
            <DialogDescription className="font-semibold text-muted-foreground text-xs">
              Buat kelompok halaqah baru secara manual ke database.
            </DialogDescription>
          </DialogHeader>
          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            {/* Step 1: Lembaga */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-info/10 text-info text-[9px] font-black flex items-center justify-center shrink-0">1</span>
                Pilih Lembaga
              </label>
              <Select value={newGroupLembaga} onValueChange={(val) => {
                setNewGroupLembaga(val);
                setNewGroupName(''); // Reset group name suggestion when institution changes
              }}>
                <SelectTrigger className="h-12 rounded-xl border-border font-bold text-foreground">
                  <SelectValue placeholder="Pilih Lembaga Utama" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  {['MTA', 'SMPITA', 'SMAITA', 'SDITA'].map(l => (
                    <SelectItem key={l} value={l}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Step 2: Nama Kelompok */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-info/10 text-info text-[9px] font-black flex items-center justify-center shrink-0">2</span>
                Nama Kelompok
              </label>
              
              {/* Quick suggestions based on selected Lembaga */}
              {newGroupLembaga && (
                <div className="flex flex-wrap gap-1.5 pb-1">
                  {(() => {
                    if (newGroupLembaga === 'MTA') {
                      const existing = halaqahGroups.filter(g => g.lembaga === 'MTA' && /^MT HQ[\s-]/i.test(g.name));
                      const nums = existing.map(g => parseInt(g.name.split(/[\s-]/)[2] || '0')).filter(n => !isNaN(n));
                      const nextNum = nums.length > 0 ? Math.max(...nums) + 1 : 1;
                      return [`MT HQ-${nextNum.toString().padStart(3, '0')}`];
                    } else {
                      const prefix = newGroupLembaga === 'SMPITA' ? 'SM' : newGroupLembaga === 'SMAITA' ? 'SA' : 'SD';
                      const existingA = halaqahGroups.filter(g => g.lembaga === newGroupLembaga && g.name.startsWith(`${prefix} HQA-`));
                      const numsA = existingA.map(g => parseInt(g.name.split('-')[1] || '0')).filter(n => !isNaN(n));
                      const nextNumA = numsA.length > 0 ? Math.max(...numsA) + 1 : 1;
                      
                      const existingI = halaqahGroups.filter(g => g.lembaga === newGroupLembaga && g.name.startsWith(`${prefix} HQI-`));
                      const numsI = existingI.map(g => parseInt(g.name.split('-')[1] || '0')).filter(n => !isNaN(n));
                      const nextNumI = numsI.length > 0 ? Math.max(...numsI) + 1 : 1;
                      
                      return [
                        `${prefix} HQA-${nextNumA.toString().padStart(3, '0')}`,
                        `${prefix} HQI-${nextNumI.toString().padStart(3, '0')}`
                      ];
                    }
                  })().map(sug => {
                    const isDup = halaqahGroups.some(g => g.name === sug && g.lembaga === newGroupLembaga);
                    return (
                      <button
                        key={sug}
                        type="button"
                        disabled={isDup}
                        onClick={() => setNewGroupName(sug)}
                        className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all ${
                          isDup
                            ? 'opacity-40 bg-muted border-border text-muted-foreground cursor-not-allowed'
                            : newGroupName === sug
                            ? 'bg-info border-info text-info-foreground'
                            : 'bg-info/10 border-info/30 text-info hover:bg-info/90 hover:text-white hover:border-info'
                        }`}
                      >
                        {sug} {isDup && '✓'}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="relative">
                <Input
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder={
                    !newGroupLembaga ? 'Pilih lembaga dulu' :
                    newGroupLembaga === 'MTA' ? 'Contoh: MT HQ-001' :
                    newGroupLembaga === 'SMPITA' ? 'Contoh: SM HQA-001 / SM HQI-001' :
                    newGroupLembaga === 'SMAITA' ? 'Contoh: SA HQA-001 / SA HQI-001' :
                                                  'Contoh: SD HQA-001 / SD HQI-001'
                  }
                  className={`h-12 rounded-xl font-bold text-foreground pr-10 transition-all ${
                    !newGroupName
                      ? 'border-border'
                      : (newGroupLembaga && validateHalaqahName(newGroupName, newGroupLembaga).isValid)
                      ? 'border-primary bg-primary/10'
                      : 'border-warning bg-warning/10'
                  }`}
                />
                {newGroupName && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm pointer-events-none">
                    {(() => {
                      const isDup = halaqahGroups.some(g => g.name === newGroupName.trim() && g.lembaga === newGroupLembaga);
                      if (isDup) return '🚫';
                      return (newGroupLembaga && validateHalaqahName(newGroupName, newGroupLembaga).isValid) ? '✅' : '⚠️';
                    })()}
                  </span>
                )}
              </div>

              {/* Validation message */}
              {newGroupName && newGroupLembaga && (() => {
                const v = validateHalaqahName(newGroupName, newGroupLembaga);
                const isDup = halaqahGroups.some(g => g.name === newGroupName.trim() && g.lembaga === newGroupLembaga);
                if (isDup) return (
                  <p className="text-[10px] text-destructive dark:text-red-300 font-bold bg-destructive/10 px-2.5 py-1.5 rounded-lg border border-destructive/30">
                    Kelompok ini sudah terdaftar di {newGroupLembaga}
                  </p>
                );
                return !v.isValid ? (
                  <p className="text-[10px] text-amber-800 dark:text-warning font-bold bg-warning/10 px-2.5 py-1.5 rounded-lg border border-warning/30">
                    {v.expectedFormat}
                  </p>
                ) : (
                  <p className="text-[10px] text-primary font-bold ml-1">✓ Format penamaan valid</p>
                );
              })()}
            </div>

            {/* Step 3: Guru Pembimbing */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-info/10 text-info text-[9px] font-black flex items-center justify-center shrink-0">3</span>
                Pilih Guru Pembimbing
                <span className="text-muted-foreground font-normal normal-case">(opsional)</span>
              </label>
              <Select value={newGroupTeacher} onValueChange={setNewGroupTeacher}>
                <SelectTrigger className="h-12 rounded-xl border-border font-bold text-foreground">
                  <SelectValue placeholder="Pilih Guru Pembimbing" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl max-h-56">
                  <SelectItem value="-">Belum Terplot</SelectItem>
                  {teacherOptions.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Realtime Preview Card */}
            {newGroupLembaga && (
              <div className={`rounded-2xl p-4 border transition-all duration-300 ${
                newGroupName && validateHalaqahName(newGroupName, newGroupLembaga).isValid &&
                !halaqahGroups.some(g => g.name === newGroupName.trim() && g.lembaga === newGroupLembaga)
                  ? 'bg-primary/10 border-primary/30'
                  : 'bg-muted/50 border-border'
              }`}>
                <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1.5">Preview Kelompok Baru</p>
                <p className={`font-black text-sm leading-tight ${newGroupName ? 'text-foreground' : 'text-muted-foreground italic font-normal text-xs'}`}>
                  {newGroupName || 'Nama kelompok belum ditentukan'}
                </p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-info/10 text-info">{newGroupLembaga}</span>
                  {newGroupTeacher && newGroupTeacher !== '-' ? (
                    <span className="text-[9px] font-bold text-muted-foreground">• Guru: {newGroupTeacher}</span>
                  ) : (
                    <span className="text-[9px] text-muted-foreground italic">• Tanpa Pembimbing</span>
                  )}
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="p-4 border-t border-border shrink-0 gap-2">
            <Button variant="ghost" onClick={() => setIsCreateGroupOpen(false)} className="rounded-xl font-bold">
              Batal
            </Button>
            <Button 
              onClick={handleCreateGroup} 
              disabled={isCreatingGroup || !newGroupName.trim() || !newGroupLembaga ||
                !validateHalaqahName(newGroupName, newGroupLembaga).isValid ||
                halaqahGroups.some(g => g.name === newGroupName.trim() && g.lembaga === newGroupLembaga)
              }
              className="bg-info hover:bg-info/90 rounded-xl font-black"
            >
              {isCreatingGroup ? 'Membuat...' : 'Buat Kelompok'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Group Detail Dialog */}
      <Dialog open={!!selectedGroup} onOpenChange={(open) => {
          if (!open) {
            setSelectedGroup(null);
          }
        }}>
        <DialogContent className="w-[95vw] sm:max-w-[700px] p-0 border-none bg-card rounded-xl shadow-2xl overflow-hidden" style={{maxHeight:'90vh'}}>

          {/* ── HEADER ── */}
          <div className="px-5 py-3 bg-muted border-b border-border relative shrink-0">
            <div className="absolute top-0 right-0 w-48 h-48 bg-foreground/5 rounded-full -mr-12 -mt-12 pointer-events-none" />

            {/* Row 1: badges + close */}
            <div className="flex justify-between items-center mb-2 relative z-10">
              <div className="flex gap-1.5">
                <span className="bg-foreground/10 text-foreground text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded">
                  {selectedGroup?.lembaga}
                </span>
                <span className="bg-foreground/10 text-foreground text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded">
                  HALAQAH
                </span>
              </div>
              <button onClick={() => setSelectedGroup(null)}
                className="w-7 h-7 rounded-full bg-background hover:bg-muted-foreground/10 flex items-center justify-center text-foreground transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Row 2: name + kelompok badge */}
            <div className="flex items-center gap-2 relative z-10 mb-3">
              <UserCircle className="w-5 h-5 text-muted-foreground shrink-0" />
              <DialogTitle className="text-xl font-black text-foreground tracking-tight leading-none">
                {selectedGroup?.teacher}
              </DialogTitle>
              <span className="bg-foreground/10 text-foreground/80 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ml-1">
                {Array.from(selectedGroup?.nameCandidates || []).length} kelompok · {selectedGroup?.students?.length} santri
              </span>
            </div>

            {/* Row 3: stats + actions */}
            <div className="flex justify-between items-center relative z-10">
              <div className="flex gap-1.5">
                {[
                  { val: selectedGroup?.students?.length, label: 'Santri' },
                  { val: new Set(selectedGroup?.students?.map((s:any)=>s.kelas)).size, label: 'Kelas' },
                  { val: new Set(selectedGroup?.students?.map((s:any)=>s.dormitory).filter((v:any)=>v && v !== '-' && v !== 'Non Asrama')).size, label: 'Asrama' },
                ].map(({val, label}) => (
                  <div key={label} className="bg-background border border-border text-foreground px-2.5 py-1 rounded flex items-baseline gap-1">
                    <span className="text-sm font-black">{val}</span>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
                  </div>
                ))}
              </div>
              {canManageHalaqah && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button variant="outline" size="sm"
                    className="bg-info/10 border-info/40 text-info hover:bg-info hover:text-info-foreground rounded text-[9px] font-black uppercase tracking-wider h-7 px-2.5 transition-all shadow-sm"
                    title="Alihkan kelompok ini ke guru lain"
                    onClick={() => {
                      setTransferTargetMode(activeGroupTab !== 'Semua' ? 'subgroup' : 'all');
                      setTransferHalaqahName(activeGroupTab !== 'Semua' && activeGroupTab !== 'Tanpa Kelompok' ? activeGroupTab : (Array.from(selectedGroup?.nameCandidates || [])[0] as string || ''));
                      setTransferTargetTeacher('');
                      setTransferTeacherSearch('');
                      setTransferTeacherSelectMode('select');
                      setIsTransferGroupOpen(true);
                    }}
                  >
                    <ArrowLeftRight className="w-3 h-3 mr-1" /> Alihkan Guru
                  </Button>
                  <Button variant="outline" size="sm"
                    className="bg-background border-border text-foreground hover:bg-muted rounded text-[9px] font-bold uppercase tracking-widest h-7 px-2.5"
                    onClick={() => { setNewRenameGroupInput(selectedGroup?.name || ''); setIsEditNameOpen(true); }}
                  >
                    <Hash className="w-3 h-3 mr-1" /> Edit Nama
                  </Button>
                  <Button variant="outline" size="sm"
                    className="bg-background border-border text-foreground hover:bg-muted rounded text-[9px] font-bold uppercase tracking-widest h-7 px-2.5"
                    onClick={() => setIsManageMembersOpen(true)}
                  >
                    <Users className="w-3 h-3 mr-1" /> Anggota
                  </Button>
                  <Button variant="outline" size="icon" disabled={isDeletingGroup}
                    title={activeGroupTab !== 'Semua' ? `Hapus Kelompok "${activeGroupTab}"` : "Hapus Seluruh Kelompok Guru Ini"}
                    className="bg-background border-border text-foreground hover:bg-destructive hover:border-destructive hover:text-destructive-foreground rounded h-7 w-7 transition-colors"
                    onClick={() => handleDeleteGroup(selectedGroup, activeGroupTab)}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* ── SEARCH & TABS ── */}
          <div className="px-4 pt-3 pb-0 flex flex-col gap-2 shrink-0">
            <div className="flex gap-2 items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchStudentInput}
                  onChange={(e) => setSearchStudentInput(e.target.value)}
                  placeholder="Cari nama..."
                  className="pl-9 h-9 bg-muted/50 border-border rounded-lg text-sm font-medium focus:ring-info"
                />
              </div>
              <Select value={modalSelectedKelas} onValueChange={setModalSelectedKelas}>
                <SelectTrigger className="w-[140px] h-9 text-xs border-border bg-muted/50 font-bold rounded-lg shrink-0">
                  <SelectValue placeholder="Semua Kelas" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all" className="text-xs font-semibold">Semua Kelas</SelectItem>
                  {modalAvailableKelas.map((k: string) => (
                    <SelectItem key={k} value={k} className="text-xs font-semibold">Kelas {k}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {(() => {
              const safeTabs = Array.from(selectedGroup?.nameCandidates || []) as string[];
              if (safeTabs.length === 0) safeTabs.push(selectedGroup?.name || 'Tanpa Nama');
              const currentTab = activeGroupTab || 'Semua';
              // Hitung santri yang tidak punya namaHalaqah
              const noGroupCount = (selectedGroup?.students || []).filter((s: any) => !s.namaHalaqah || s.namaHalaqah === '-' || s.namaHalaqah === 'Belum Terplot').length;
              return (
                <div className="flex items-center justify-between overflow-x-auto gap-2 pb-1 border-b border-border flex-wrap sm:flex-nowrap">
                  <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto">
                    {[{ value: 'Semua', label: `Semua`, count: selectedGroup?.students?.length, special: false }, ...safeTabs.map(tab => ({
                      value: tab,
                      label: tab,
                      count: selectedGroup?.students?.filter((s:any)=>(s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot' ? s.namaHalaqah : 'Tanpa Kelompok')===tab).length,
                      special: false
                    })), ...(noGroupCount > 0 ? [{ value: 'Tanpa Kelompok', label: 'Tanpa Kelompok', count: noGroupCount, special: true }] : [])].map(({value, label, count, special}) => (
                      <button key={value} onClick={() => setActiveGroupTab(value)}
                        className={`shrink-0 px-3 py-1.5 rounded text-[11px] font-bold tracking-wide transition-colors ${
                          currentTab === value
                            ? (special ? 'bg-destructive text-white' : 'bg-info text-white')
                            : (special ? 'bg-destructive/10 text-destructive dark:text-red-300 hover:bg-destructive/10' : 'bg-muted/60 text-muted-foreground hover:bg-muted')
                        }`}
                      >
                        {label} <span className={currentTab === value ? 'opacity-80' : 'opacity-60'}>{count}</span>
                      </button>
                    ))}
                  </div>

                  {canManageHalaqah && currentTab !== 'Semua' && (
                    <div className="flex items-center gap-1.5 shrink-0 ml-auto pl-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setTransferTargetMode('subgroup');
                          setTransferHalaqahName(currentTab !== 'Tanpa Kelompok' ? currentTab : '');
                          setTransferTargetTeacher('');
                          setTransferTeacherSearch('');
                          setTransferTeacherSelectMode('select');
                          setIsTransferGroupOpen(true);
                        }}
                        className="text-info hover:bg-info/10 bg-info/10 text-[10px] font-black h-6.5 px-2 rounded-md transition-colors"
                        title={`Alihkan ${currentTab} ke Guru Lain`}
                      >
                        <ArrowLeftRight className="w-3 h-3 mr-1" /> Alihkan {currentTab}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteGroup(selectedGroup, currentTab)}
                        className="text-destructive dark:text-red-300 hover:bg-destructive/10 bg-destructive/10 text-[10px] font-black h-6.5 px-2 rounded-md transition-colors"
                        title={`Hapus Kelompok ${currentTab}`}
                      >
                        <Trash2 className="w-3 h-3 mr-1" /> Hapus {currentTab}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* ── STUDENT LIST (scrollable) ── */}
          {(() => {
            const currentTab = activeGroupTab || 'Semua';
            const filtered = (selectedGroup?.students || []).filter((s:any) => {
              if (searchStudentInput) {
                const lower = searchStudentInput.toLowerCase();
                const nameStr = String(s.nama || '').toLowerCase();
                const nisnStr = String(s.nisn || '').toLowerCase();
                const nikStr = String(s.nik || '').toLowerCase();
                if (!nameStr.includes(lower) && !nisnStr.includes(lower) && !nikStr.includes(lower)) return false;
              }
              if (modalSelectedKelas !== 'all') {
                if ((s.kelas || '').trim().toUpperCase() !== modalSelectedKelas.trim().toUpperCase()) return false;
              }
              if (currentTab !== 'Semua') {
                const hName = s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot' ? s.namaHalaqah : 'Tanpa Kelompok';
                return hName === currentTab;
              }
              return true;
            });

            if (filtered.length === 0) {
              return (
                <div style={{flex:1, overflowY:'auto', overflowX:'hidden', height:'calc(90vh - 300px)', minHeight:'200px'}} className="bg-card flex items-center justify-center -mt-[10px]">
                  <p className="text-muted-foreground text-sm">Tidak ada santri yang sesuai pencarian</p>
                </div>
              );
            }

            const allFilteredSelected = filtered.length > 0 && filtered.every((s: any) => detailModalSelectedIds.includes(s.id));

            return (
              <div style={{overflowY:'auto', overflowX:'hidden', height:'calc(90vh - 300px)', minHeight:'200px'}} className="bg-card -mt-[10px]">
                {/* Peringatan jika tab Tanpa Kelompok aktif */}
                {canManageHalaqah && currentTab === 'Tanpa Kelompok' && (
                  <div className="mx-4 mt-3 mb-1 flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2">
                    <AlertCircle className="w-3.5 h-3.5 text-destructive dark:text-red-300 shrink-0" />
                    <p className="text-[10px] font-bold text-destructive dark:text-red-300">Santri berikut belum memiliki nama kelompok halaqah. Centang santri lalu klik <span className="bg-destructive/10 px-1 py-0.5 rounded font-black">Set Nama Kelompok Terpilih</span> untuk memisahkan ke kelompok baru.</p>
                  </div>
                )}

                {/* Floating action bar for batch selection */}
                {canManageHalaqah && detailModalSelectedIds.length > 0 && (
                  <div className="sticky top-0 z-30 mx-4 mt-2 mb-2 p-2.5 bg-info/10 backdrop-blur-sm border border-info/30 rounded-xl flex items-center justify-between shadow-sm flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="bg-info text-info-foreground text-[10px] px-2.5 py-0.5 rounded-full font-black">
                        {detailModalSelectedIds.length} Terpilih
                      </span>
                      <span className="text-xs font-bold text-info">Opsi untuk santri yang dipilih:</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button 
                        size="sm" 
                        onClick={() => {
                          setTransferSelectedTargetTeacher('');
                          setTransferSelectedTeacherSearch('');
                          setTransferSelectedTeacherSelectMode('select');
                          setTransferSelectedHalaqahName(activeGroupTab !== 'Semua' && activeGroupTab !== 'Tanpa Kelompok' ? activeGroupTab : '');
                          setTransferSelectedHalaqahSelectMode('select');
                          setTransferSelectedHalaqahSearch('');
                          setIsTransferSelectedStudentsOpen(true);
                        }}
                        className="bg-info hover:bg-info/90 text-info-foreground font-black text-[11px] h-7 px-3 rounded-lg shadow-sm"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 mr-1" /> Pindahkan Santri ({detailModalSelectedIds.length})
                      </Button>
                      <Button 
                        size="sm" 
                        onClick={() => { setBatchRenameInput(''); setIsBatchRenameSubgroupOpen(true); }}
                        className="bg-info hover:bg-info/90 text-info-foreground font-black text-[11px] h-7 px-3 rounded-lg shadow-sm"
                      >
                        <Hash className="w-3.5 h-3.5 mr-1" /> Set Nama Kelompok Terpilih
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={handleBatchUnplotStudents}
                        disabled={isProcessingMember}
                        className="bg-background border-destructive/30 text-destructive dark:text-red-300 hover:bg-destructive/10 font-bold text-[11px] h-7 px-3 rounded-lg shadow-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Keluarkan Santri Terpilih
                      </Button>
                      <Button 
                        size="sm" 
                        variant="ghost" 
                        onClick={() => setDetailModalSelectedIds([])}
                        className="text-muted-foreground hover:text-foreground font-bold text-[11px] h-7 px-2"
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                )}

                {/* Column headers */}
                <div className={`grid ${canManageHalaqah ? 'grid-cols-[2.5rem_2.5rem_1fr_7rem_11rem]' : 'grid-cols-[2.5rem_1fr_7rem_11rem]'} border-b border-border bg-card sticky top-0 z-20 shadow-sm px-6 py-3 items-center`}>
                  {canManageHalaqah && (
                    <Checkbox 
                      checked={allFilteredSelected} 
                      onCheckedChange={(checked) => {
                        if (checked) {
                          const filteredIds = filtered.map((s: any) => s.id).filter(Boolean);
                          setDetailModalSelectedIds(prev => Array.from(new Set([...prev, ...filteredIds])));
                        } else {
                          const filteredIds = new Set(filtered.map((s: any) => s.id));
                          setDetailModalSelectedIds(prev => prev.filter(id => !filteredIds.has(id)));
                        }
                      }}
                      className="rounded border-border w-4 h-4"
                    />
                  )}
                  <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">#</span>
                  <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">NAMA SANTRI</span>
                  <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">KELAS</span>
                  <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">NIK / NISN</span>
                </div>
                {/* Rows */}
                {filtered.map((s: any, idx: number) => {
                  const hasNoGroup = !s.namaHalaqah || s.namaHalaqah === '-' || s.namaHalaqah === 'Belum Terplot';
                  const isChecked = detailModalSelectedIds.includes(s.id);
                  return (
                    <div key={s.id || s.nik || s.nisn || idx}
                      onClick={() => {
                        if (canManageHalaqah) {
                          setDetailModalSelectedIds(prev => 
                            prev.includes(s.id) ? prev.filter(id => id !== s.id) : [...prev, s.id]
                          );
                        }
                      }}
                      className={`grid ${canManageHalaqah ? 'grid-cols-[2.5rem_2.5rem_1fr_7rem_11rem]' : 'grid-cols-[2.5rem_1fr_7rem_11rem]'} px-6 py-3 border-b border-border hover:bg-muted/50 transition-colors items-center ${canManageHalaqah ? 'cursor-pointer' : ''} ${
                        isChecked ? 'bg-info/10' : (hasNoGroup ? 'bg-destructive/10' : '')
                      }`}
                    >
                      {canManageHalaqah && (
                        <Checkbox 
                          checked={isChecked} 
                          onCheckedChange={() => {}}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded border-border w-4 h-4"
                        />
                      )}
                      <span className="text-xs font-bold text-muted-foreground">{idx + 1}</span>
                      <div className="flex flex-col gap-1 min-w-0 py-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-foreground text-sm leading-normal truncate">{s.nama}</span>
                          {s.dormitory && s.dormitory !== '-' && s.dormitory !== 'Non Asrama' && (
                            <Badge className="bg-primary/10 text-primary text-[9px] font-black uppercase tracking-widest border-none px-2 py-0.5 rounded-full shrink-0">
                              ASRAMA
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {hasNoGroup ? (
                            <Badge className="bg-destructive/10 text-destructive dark:text-red-300 text-[9px] font-black uppercase tracking-widest border-none px-2 py-0.5 rounded shrink-0">
                              Tanpa Kelompok
                            </Badge>
                          ) : (
                            <span className="bg-muted text-muted-foreground text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0">
                              {s.namaHalaqah}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        {s.kelas && s.kelas !== '-' ? (
                          <span className="bg-muted text-muted-foreground px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase whitespace-nowrap">
                            {s.kelas}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </div>
                      <span className="text-muted-foreground text-[11px] font-medium font-mono">{s.nik || s.nisn || '-'}</span>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* ── FOOTER ── */}
          <div className="p-4 bg-card border-t border-border shrink-0 flex justify-between items-center">
            {(() => {
              const currentTab = activeGroupTab || 'Semua';
              const filtered = (selectedGroup?.students || []).filter((s:any) => {
                if (searchStudentInput) {
                  const lower = searchStudentInput.toLowerCase();
                  const nameStr = String(s.nama || '').toLowerCase();
                  const nisnStr = String(s.nisn || '').toLowerCase();
                  const nikStr = String(s.nik || '').toLowerCase();
                  if (!nameStr.includes(lower) && !nisnStr.includes(lower) && !nikStr.includes(lower)) return false;
                }
                if (currentTab !== 'Semua') {
                  const hName = s.namaHalaqah && s.namaHalaqah !== '-' && s.namaHalaqah !== 'Belum Terplot' ? s.namaHalaqah : 'Tanpa Nama';
                  return hName === currentTab;
                }
                return true;
              });
              return (
                <span className="text-xs text-muted-foreground font-medium px-2">
                  {filtered.length} dari {selectedGroup?.students?.length} anggota
                </span>
              );
            })()}
            <Button variant="outline" onClick={() => setSelectedGroup(null)}
              className="rounded-xl px-6 h-10 text-xs font-black tracking-widest uppercase border-border bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors shadow-sm"
            >
              TUTUP
            </Button>
          </div>

        </DialogContent>
      </Dialog>


      {/* Edit Name Dialog */}
      <Dialog open={isEditNameOpen} onOpenChange={setIsEditNameOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[450px] max-h-[85vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="text-2xl font-black text-foreground">Ganti Nama Kelompok</DialogTitle>
            <DialogDescription className="text-muted-foreground font-medium">
              Ubah nama kelompok halaqah untuk seluruh anggota di <strong>{selectedGroup?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Nama Kelompok Baru</label>
              <Input 
                value={newRenameGroupInput}
                onChange={(e) => setNewRenameGroupInput(e.target.value)}
                placeholder="Contoh: SD HQA-001"
                className="h-14 rounded-2xl border-border bg-muted/50 font-bold focus:ring-warning focus:border-warning"
              />
              {newRenameGroupInput && selectedGroup?.lembaga && (
                <div className="mt-2">
                  {(() => {
                    const v = validateHalaqahName(newRenameGroupInput, selectedGroup.lembaga);
                    const isDup = halaqahGroups.some(g => g.name === newRenameGroupInput.trim() && g.lembaga === selectedGroup.lembaga && g.id !== selectedGroup.id);
                    if (isDup) return <p className="text-[10px] text-destructive dark:text-red-300 font-bold ml-1">Nama ini sudah dipakai.</p>;
                    if (!v.isValid && selectedGroup.lembaga !== 'MTA') return <p className="text-[10px] text-amber-800 dark:text-warning font-bold ml-1">{v.expectedFormat}</p>;
                    return <p className="text-[10px] text-primary font-bold ml-1">✓ Format penamaan valid</p>;
                  })()}
                </div>
              )}
            </div>
            <div className="bg-warning/10 p-4 rounded-2xl border border-warning/30 flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-800 dark:text-warning shrink-0" />
              <p className="text-[11px] font-bold text-amber-800 dark:text-warning leading-relaxed uppercase tracking-tight">
                Tindakan ini akan mengubah nama kelompok pada seluruh santri ({selectedGroup?.students.length} orang) yang ada di kelompok ini.
              </p>
            </div>
          </div>
          <DialogFooter className="p-4 border-t border-border shrink-0 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsEditNameOpen(false)}
              className="rounded-2xl h-14 font-black flex-1 uppercase tracking-widest text-[11px]"
            >
              Batal
            </Button>
            <Button 
              onClick={handleRenameGroup}
              disabled={isRenamingGroup || !newRenameGroupInput.trim() || 
                (halaqahGroups.some(g => g.name === newRenameGroupInput.trim() && g.lembaga === selectedGroup?.lembaga && g.id !== selectedGroup?.id))
              }
              className="bg-warning hover:bg-warning/90 rounded-2xl h-14 font-black flex-1 uppercase tracking-widest text-[11px] text-warning-foreground shadow-lg shadow-warning/10"
            >
              {isRenamingGroup ? 'Memproses...' : 'Simpan Perubahan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Group Dialog */}
      <Dialog open={isTransferGroupOpen} onOpenChange={setIsTransferGroupOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[480px] max-h-[85vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="text-xl font-black text-foreground flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-info" /> Alihkan ke Guru Lain
            </DialogTitle>
            <DialogDescription className="text-muted-foreground font-medium pt-1 text-xs">
              Pindahkan tanggung jawab kelompok dari <strong>{selectedGroup?.teacher}</strong> ke ustadz/ustadzah lain tanpa perlu membuat halaqah baru.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            {/* Scope selection jika ada subkelompok spesifik */}
            {activeGroupTab && activeGroupTab !== 'Semua' && (
              <div className="p-3 bg-info/10 rounded-2xl border border-info/30 space-y-2">
                <label className="text-[11px] font-black uppercase tracking-wider text-info block">
                  Cakupan Santri yang Dialihkan:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTransferTargetMode('subgroup')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border text-left ${
                      transferTargetMode === 'subgroup'
                        ? 'bg-info text-info-foreground border-info shadow-sm'
                        : 'bg-background text-foreground border-border hover:bg-info/10'
                    }`}
                  >
                    <div>Hanya Kelompok Ini</div>
                    <div className="text-[10px] font-normal opacity-90 truncate font-mono">
                      {activeGroupTab} ({selectedGroup?.students?.filter((s:any)=>(s.namaHalaqah || 'Tanpa Kelompok')===activeGroupTab).length} santri)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferTargetMode('all')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border text-left ${
                      transferTargetMode === 'all'
                        ? 'bg-info text-info-foreground border-info shadow-sm'
                        : 'bg-background text-foreground border-border hover:bg-info/10'
                    }`}
                  >
                    <div>Semua Kelompok Guru</div>
                    <div className="text-[10px] font-normal opacity-90">
                      Seluruh {selectedGroup?.students?.length} santri
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Pilih Guru Baru */}
            <div className="space-y-2">
              <label className="text-xs font-black text-foreground block">
                Ustadz / Ustadzah Baru (Pengampu Baru) <span className="text-destructive dark:text-red-300">*</span>
              </label>
              <Select 
                value={transferTeacherSelectMode === 'select' ? transferTargetTeacher : 'manual'} 
                onValueChange={(val) => {
                  if (val === 'manual') {
                    setTransferTeacherSelectMode('manual');
                    setTransferTargetTeacher('');
                  } else {
                    setTransferTeacherSelectMode('select');
                    setTransferTargetTeacher(val);
                  }
                }}
              >
                <SelectTrigger className="h-11 rounded-xl border-border font-bold text-foreground text-xs">
                  <SelectValue placeholder="Pilih Guru Pembimbing Baru" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl max-h-60">
                  <div className="p-2 sticky top-0 bg-white dark:bg-popover z-10 border-b border-border">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Cari Guru..."
                        value={transferTeacherSearch}
                        onChange={(e) => setTransferTeacherSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="h-8 pl-8 text-xs font-bold bg-muted/50 border-none rounded-lg focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-48">
                    {teacherOptions
                      .filter(t => !isSameTeacher(t, selectedGroup?.teacher || ''))
                      .filter(t => t.toLowerCase().includes(transferTeacherSearch.toLowerCase()))
                      .map(t => (
                        <SelectItem key={t} value={t} className="text-xs font-medium">{t}</SelectItem>
                      ))}
                    {teacherOptions.filter(t => !isSameTeacher(t, selectedGroup?.teacher || '') && t.toLowerCase().includes(transferTeacherSearch.toLowerCase())).length === 0 && (
                      <div className="text-center py-4 text-[10px] font-bold text-muted-foreground">Tidak ditemukan</div>
                    )}
                  </div>
                  <div className="p-1 border-t border-border sticky bottom-0 bg-white dark:bg-popover z-10">
                    <SelectItem value="manual" className="text-info font-bold text-xs">➕ Guru Baru (Ketik Manual)...</SelectItem>
                  </div>
                </SelectContent>
              </Select>
            </div>

            {transferTeacherSelectMode === 'manual' && (
              <div className="space-y-1.5">
                <label className="text-xs font-black text-foreground">Nama Guru Baru (Ketik Manual)</label>
                <Input
                  value={transferTargetTeacher}
                  onChange={(e) => setTransferTargetTeacher(e.target.value)}
                  placeholder="Ketik nama lengkap beserta gelar..."
                  className="h-10 rounded-xl border-border font-bold text-xs"
                />
              </div>
            )}

            {/* Nama Kelompok Baru (Default: Tetap Sama) */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-foreground flex items-center justify-between">
                <span>Nama Kelompok Halaqah</span>
                <span className="text-[10px] text-muted-foreground font-normal">Biarkan untuk pertahankan nama lama</span>
              </label>
              <Input
                value={transferHalaqahName}
                onChange={(e) => setTransferHalaqahName(e.target.value)}
                placeholder="Nama kelompok tetap dipertahankan jika tidak diubah"
                className="h-10 rounded-xl border-border font-bold text-xs"
              />
              <p className="text-[10px] text-muted-foreground">
                Nama kelompok yang aktif: <strong className="text-muted-foreground">{transferHalaqahName || (activeGroupTab !== 'Semua' ? activeGroupTab : selectedGroup?.name) || 'Otomatis'}</strong>. Tidak perlu buat halaqah baru.
              </p>
            </div>

            <div className="bg-info/10 p-3.5 rounded-2xl border border-info/30 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-info shrink-0 mt-0.5" />
              <p className="text-[11px] font-medium text-info leading-relaxed">
                Seluruh santri terpilih akan langsung dialihkan ke guru baru tersebut. Data plotting akan langsung disinkronkan ke database.
              </p>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-border shrink-0 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsTransferGroupOpen(false)}
              className="rounded-xl h-11 font-bold flex-1 text-xs"
            >
              Batal
            </Button>
            <Button 
              onClick={handleTransferGroup}
              disabled={isTransferringGroup || !transferTargetTeacher.trim()}
              className="bg-info hover:bg-info/90 rounded-xl h-11 font-bold flex-1 text-xs text-info-foreground shadow-md shadow-info/10"
            >
              {isTransferringGroup ? 'Mengalihkan...' : 'Alihkan Sekarang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Batch Rename Subgroup Dialog */}
      <Dialog open={isBatchRenameSubgroupOpen} onOpenChange={(open) => {
        setIsBatchRenameSubgroupOpen(open);
        if (open) setSubgroupSearchQuery('');
      }}>
        <DialogContent className="w-[95vw] sm:max-w-[520px] max-h-[90vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="text-xl font-black text-foreground flex items-center gap-2">
              <Hash className="w-5 h-5 text-info" /> Pisahkan / Ubah Kelompok
            </DialogTitle>
            <DialogDescription className="text-muted-foreground font-medium pt-1 text-xs">
              Tetapkan nama kelompok baru/yang sudah ada untuk <strong>{detailModalSelectedIds.length} santri</strong> terpilih.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            {/* Search Input for Group */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                Cari & Pilih Kelompok Yang Sudah Ada:
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input 
                  value={subgroupSearchQuery}
                  onChange={(e) => setSubgroupSearchQuery(e.target.value)}
                  placeholder="Cari nama kelompok, guru, atau lembaga..."
                  className="pl-10 h-11 bg-muted/50 border-border rounded-2xl text-xs font-bold focus:ring-info"
                />
              </div>
            </div>

            {/* List Cards for Existing Groups */}
            {(() => {
              const filteredOptions = subgroupGroupOptions.filter((opt) => {
                if (!subgroupSearchQuery.trim()) return true;
                const q = subgroupSearchQuery.toLowerCase().trim();
                return (
                  opt.name.toLowerCase().includes(q) ||
                  opt.teacher.toLowerCase().includes(q) ||
                  opt.lembaga.toLowerCase().includes(q)
                );
              });

              if (filteredOptions.length === 0) {
                return (
                  <div className="p-4 text-center bg-muted/50 rounded-2xl border border-border text-xs font-bold text-muted-foreground">
                    Tidak ada kelompok yang sesuai dengan "{subgroupSearchQuery}"
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1 pr-2">
                  {filteredOptions.map((opt) => {
                    const isSelected = batchRenameInput === opt.name;
                    return (
                      <div
                        key={opt.name}
                        onClick={() => setBatchRenameInput(opt.name)}
                        className={`p-3 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'bg-info/10 border-info shadow-md ring-2 ring-info/20'
                            : 'bg-background border-border hover:border-info/30 hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1 mb-1">
                          <span className="font-black text-foreground text-xs truncate leading-snug">{opt.name}</span>
                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-info text-info-foreground flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground font-medium">
                          <span className="truncate">Guru: {opt.teacher}</span>
                          <span className="bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-bold shrink-0 ml-1">
                            {opt.studentCount} santri
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {/* Selected Group Preview Card */}
            {batchRenameInput && (
              <div className="bg-info/10 border border-info/30 p-3.5 rounded-2xl flex items-center justify-between shadow-sm">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-info block">Kelompok Tujuan Terpilih</span>
                  <span className="text-sm font-black text-info">{batchRenameInput}</span>
                  {(() => {
                    const info = subgroupGroupOptions.find(o => o.name === batchRenameInput);
                    if (info) {
                      return (
                        <span className="text-[10px] font-bold text-info block mt-0.5">
                          Pembimbing: {info.teacher} · {info.studentCount} santri saat ini
                        </span>
                      );
                    }
                    return <span className="text-[10px] font-bold text-info block mt-0.5">Kelompok Baru (Ketik Manual)</span>;
                  })()}
                </div>
                <div className="w-7 h-7 rounded-full bg-info text-info-foreground flex items-center justify-center shrink-0 shadow-sm">
                  <Check className="w-4 h-4" />
                </div>
              </div>
            )}

            {/* Manual input for custom name */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                Atau Ketik Nama Kelompok Baru:
              </label>
              <Input 
                value={batchRenameInput}
                onChange={(e) => setBatchRenameInput(e.target.value)}
                placeholder="Klik kelompok di atas atau ketik nama baru (contoh: SM HQI-005)..."
                className="h-11 rounded-2xl border-border bg-muted/50 text-xs font-bold focus:ring-info"
              />
              {batchRenameInput && (
                <div className="mt-1">
                  {(() => {
                    // Validate using auto-detected lembaga from the typed name
                    const v = validateHalaqahName(batchRenameInput);
                    if (!v.isValid) return <p className="text-[10px] text-amber-800 dark:text-warning font-bold ml-1">{v.expectedFormat}</p>;
                    return <p className="text-[10px] text-primary font-bold ml-1">✓ Format penamaan valid</p>;
                  })()}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-border shrink-0 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsBatchRenameSubgroupOpen(false)}
              className="rounded-2xl h-12 font-black flex-1 uppercase tracking-widest text-[11px]"
            >
              Batal
            </Button>
            <Button 
              onClick={handleBatchRenameSelectedStudents}
              disabled={isBatchRenamingSubgroup || !batchRenameInput.trim()}
              className="bg-info hover:bg-info/90 rounded-2xl h-12 font-black flex-1 uppercase tracking-widest text-[11px] text-info-foreground shadow-lg shadow-info/10"
            >
              {isBatchRenamingSubgroup ? 'Memproses...' : `Pindahkan ${detailModalSelectedIds.length} Santri`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Selected Students Dialog (Inside Modal) */}
      <Dialog open={isTransferSelectedStudentsOpen} onOpenChange={setIsTransferSelectedStudentsOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[480px] max-h-[85vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="text-xl font-black text-foreground flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-info" /> Pindahkan {detailModalSelectedIds.length} Santri
            </DialogTitle>
            <DialogDescription className="text-muted-foreground font-medium pt-1 text-xs">
              Pindahkan santri-santri yang dicentang ke guru pembimbing atau halaqah lain.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            {/* Guru Tujuan */}
            <div className="space-y-2">
              <label className="text-xs font-black text-foreground block">
                Guru Pembimbing Tujuan <span className="text-destructive dark:text-red-300">*</span>
              </label>
              <Select 
                value={transferSelectedTeacherSelectMode === 'select' ? transferSelectedTargetTeacher : 'manual'} 
                onValueChange={(val) => {
                  if (val === 'manual') {
                    setTransferSelectedTeacherSelectMode('manual');
                    setTransferSelectedTargetTeacher('');
                  } else {
                    setTransferSelectedTeacherSelectMode('select');
                    setTransferSelectedTargetTeacher(val);
                    // Jika guru ini sudah punya halaqah, auto-fill halaqah name
                    const existingGroup = halaqahGroups.find((g: any) => g.teacher === val);
                    if (existingGroup && existingGroup.name) {
                      const firstHalaqah = existingGroup.name.split(',')[0].trim();
                      if (firstHalaqah && !transferSelectedHalaqahName) {
                        setTransferSelectedHalaqahName(firstHalaqah);
                      }
                    }
                  }
                }}
              >
                <SelectTrigger className="h-11 rounded-xl border-border font-bold text-foreground text-xs">
                  <SelectValue placeholder="Pilih Guru Pembimbing Tujuan" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl max-h-60">
                  <div className="p-2 sticky top-0 bg-white dark:bg-popover z-10 border-b border-border">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Cari Guru..."
                        value={transferSelectedTeacherSearch}
                        onChange={(e) => setTransferSelectedTeacherSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="h-8 pl-8 text-xs font-bold bg-muted/50 border-none rounded-lg focus-visible:ring-1 focus-visible:ring-ring"
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-48">
                    {teacherOptions
                      .filter(t => t.toLowerCase().includes(transferSelectedTeacherSearch.toLowerCase()))
                      .map(t => (
                        <SelectItem key={t} value={t} className="text-xs font-medium">{t}</SelectItem>
                      ))}
                    {teacherOptions.filter(t => t.toLowerCase().includes(transferSelectedTeacherSearch.toLowerCase())).length === 0 && (
                      <div className="text-center py-4 text-[10px] font-bold text-muted-foreground">Tidak ditemukan</div>
                    )}
                  </div>
                  <div className="p-1 border-t border-border sticky bottom-0 bg-white dark:bg-popover z-10">
                    <SelectItem value="manual" className="text-info font-bold text-xs">➕ Guru Baru (Ketik Manual)...</SelectItem>
                  </div>
                </SelectContent>
              </Select>
            </div>

            {transferSelectedTeacherSelectMode === 'manual' && (
              <div className="space-y-1.5">
                <label className="text-xs font-black text-foreground">Nama Guru Tujuan (Ketik Manual)</label>
                <Input
                  value={transferSelectedTargetTeacher}
                  onChange={(e) => setTransferSelectedTargetTeacher(e.target.value)}
                  placeholder="Ketik nama lengkap ustadz..."
                  className="h-10 rounded-xl border-border font-bold text-xs"
                />
              </div>
            )}

            {/* Nama Halaqah Tujuan */}
            <div className="space-y-2">
              <label className="text-xs font-black text-foreground block">
                Nama Kelompok Halaqah Tujuan
              </label>
              <Select 
                value={transferSelectedHalaqahSelectMode === 'select' ? transferSelectedHalaqahName : 'manual'} 
                onValueChange={(val) => {
                  if (val === 'manual') {
                    setTransferSelectedHalaqahSelectMode('manual');
                    setTransferSelectedHalaqahName('');
                  } else {
                    setTransferSelectedHalaqahSelectMode('select');
                    setTransferSelectedHalaqahName(val);
                    // Auto-fill Guru Pembimbing Tujuan jika kelompok ini sudah punya guru
                    const valLower = val.trim().toLowerCase();
                    const matchedGroup = halaqahGroups.find((g: any) =>
                      (g.nameCandidates && Array.from(g.nameCandidates).some((n: any) => String(n).trim().toLowerCase() === valLower)) ||
                      (g.name && String(g.name).split(',').some((n: string) => n.trim().toLowerCase() === valLower))
                    );
                    const studentInGroup = students.find((s: any) =>
                      s.namaHalaqah && String(s.namaHalaqah).trim().toLowerCase() === valLower && s.guruHalaqah && String(s.guruHalaqah).trim() !== '-'
                    );
                    const rawTeacher = matchedGroup?.teacher || studentInGroup?.guruHalaqah || '';
                    if (rawTeacher && rawTeacher !== 'Belum Ditentukan') {
                      const resolved = resolveOfficialTeacherName(rawTeacher, authorizedStaffList) || stripTeacherPrefix(rawTeacher).trim();
                      const optionMatch = teacherOptions.find(t => isSameTeacher(t, resolved) || t.toLowerCase() === resolved.toLowerCase());
                      if (optionMatch) {
                        setTransferSelectedTeacherSelectMode('select');
                        setTransferSelectedTargetTeacher(optionMatch);
                      } else if (resolved) {
                        setTransferSelectedTeacherSelectMode('manual');
                        setTransferSelectedTargetTeacher(resolved);
                      }
                    }
                  }
                }}
              >
                <SelectTrigger className="h-11 rounded-xl border-border font-bold text-foreground text-xs">
                  <SelectValue placeholder="Pilih atau Ketik Kelompok" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl max-h-60">
                  <div className="p-2 sticky top-0 bg-white dark:bg-popover z-10 border-b border-border">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Cari Kelompok..."
                        value={transferSelectedHalaqahSearch}
                        onChange={(e) => setTransferSelectedHalaqahSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="h-8 pl-8 text-xs font-bold bg-muted/50 border-none rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-48">
                    {availableHalaqah
                      .filter(h => h.toLowerCase().includes(transferSelectedHalaqahSearch.toLowerCase()))
                      .map(h => (
                        <SelectItem key={h} value={h} className="text-xs">{h}</SelectItem>
                      ))}
                  </div>
                  <div className="p-1 border-t border-border sticky bottom-0 bg-white dark:bg-popover z-10">
                    <SelectItem value="manual" className="text-info font-bold text-xs">➕ Nama Kelompok Baru (Ketik Manual)...</SelectItem>
                  </div>
                </SelectContent>
              </Select>
            </div>

            {transferSelectedHalaqahSelectMode === 'manual' && (
              <div className="space-y-1.5">
                <label className="text-xs font-black text-foreground">Nama Kelompok Baru (Ketik Manual)</label>
                <Input
                  value={transferSelectedHalaqahName}
                  onChange={(e) => setTransferSelectedHalaqahName(e.target.value)}
                  placeholder="Contoh: SD HQA-058"
                  className="h-10 rounded-xl border-border font-bold text-xs"
                />
              </div>
            )}

            <div className="bg-muted/50 p-3 rounded-xl border border-border text-xs text-muted-foreground">
              <strong>{detailModalSelectedIds.length} santri</strong> akan dipindahkan ke guru baru ini.
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-border shrink-0 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsTransferSelectedStudentsOpen(false)}
              className="rounded-xl h-11 font-bold flex-1 text-xs"
            >
              Batal
            </Button>
            <Button 
              onClick={handleTransferSelectedStudents}
              disabled={isTransferringSelectedStudents || !transferSelectedTargetTeacher.trim()}
              className="bg-info hover:bg-info/90 rounded-xl h-11 font-bold flex-1 text-xs text-info-foreground shadow-md shadow-info/10"
            >
              {isTransferringSelectedStudents ? 'Memindahkan...' : `Pindahkan Sekarang`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Members Dialog */}
      <Dialog open={isManageMembersOpen} onOpenChange={setIsManageMembersOpen}>
        <DialogContent 
          className="w-[95vw] sm:max-w-[540px] p-0 border-none bg-white dark:bg-card rounded-3xl shadow-2xl overflow-hidden flex flex-col gap-0" 
          style={{ height: '72vh', minHeight: '460px', maxHeight: '580px', display: 'flex', flexDirection: 'column' }}
        >

          {/* Header */}
          <div className="px-6 pt-4 pb-2 shrink-0 bg-muted/50 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                  <Users className="w-5 h-5 text-info" /> Atur Anggota Halaqah
                </DialogTitle>
                <DialogDescription className="text-xs font-medium text-muted-foreground mt-0.5">
                  Kelola anggota kelompok <strong className="text-foreground font-bold">{selectedGroup?.name}</strong>
                </DialogDescription>
              </div>
              {selectedGroup?.students?.length > 0 && (
                <span className="bg-info/10 text-info text-xs font-black px-2.5 py-1 rounded-full shrink-0">
                  {selectedGroup.students.length} Santri
                </span>
              )}
            </div>
          </div>

          {/* Body Content */}
          <div className="px-6 pt-1 pb-4 flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <Tabs defaultValue="current" className="flex-1 flex flex-col min-h-0 -mt-[6px]" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <TabsList className="w-full shrink-0 mb-0">
                <TabsTrigger value="current" className="flex-1 data-[state=active]:bg-info data-[state=active]:text-info-foreground">
                  Anggota ({selectedGroup?.students?.length || 0})
                </TabsTrigger>
                <TabsTrigger value="add" className="flex-1 data-[state=active]:bg-info data-[state=active]:text-info-foreground">
                  Tambah Santri
                </TabsTrigger>
              </TabsList>

              {/* Tab: current members */}
              <TabsContent value="current" className="flex-1 flex flex-col min-h-0 mt-0 data-[state=inactive]:!hidden data-[state=active]:!flex" style={{ flex: 1, minHeight: 0 }}>
                <div className="relative shrink-0 mb-2 -mt-[6px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={13} />
                  <Input
                    placeholder="Cari nama anggota..."
                    value={localMemberSearch}
                    onChange={(e) => setLocalMemberSearch(e.target.value)}
                    className="pl-8 pr-8 h-8 rounded-lg border-border bg-muted/50 font-medium text-xs focus:ring-info focus:bg-white dark:focus:bg-muted transition-all"
                  />
                  {localMemberSearch && (
                    <button 
                      onClick={() => setLocalMemberSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-1.5" style={{ flex: 1, minHeight: 0 }}>
                  {filteredGroupMembers.map((s: any) => (
                    <div 
                      key={s.id} 
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white dark:bg-card hover:bg-muted/50 rounded-2xl border border-border/80 hover:border-info/30 transition-all shadow-sm group"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-sm">
                          {s.nama ? s.nama.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase() : '?'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold text-foreground block truncate group-hover:text-info/80 transition-colors">
                            {s.nama}
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[10px] font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                              Kelas {s.kelas || '-'}
                            </span>
                            {s.tingkat && (
                              <span className="text-[10px] font-medium text-muted-foreground">
                                {s.tingkat}
                              </span>
                            )}
                            {s.namaHalaqah && s.namaHalaqah !== '-' && (
                              <span className="text-[10px] font-semibold text-info bg-info/10 px-1.5 py-0.5 rounded border border-info/30">
                                {s.namaHalaqah}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <Button 
                        variant="ghost" 
                        size="icon" 
                        disabled={isProcessingMember}
                        onClick={() => handleRemoveStudent(s.id)}
                        title="Keluarkan santri dari kelompok ini"
                        className="text-muted-foreground hover:text-destructive/80 hover:bg-destructive/10 rounded-xl h-8 w-8 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}

                  {filteredGroupMembers.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                      <Users className="w-8 h-8 mb-2 stroke-[1.5] text-muted-foreground" />
                      <p className="text-xs font-bold text-muted-foreground">
                        {selectedGroup?.students?.length === 0 ? 'Belum ada anggota kelompok' : 'Tidak ditemukan santri yang sesuai'}
                      </p>
                      {localMemberSearch && (
                        <p className="text-[11px] text-muted-foreground mt-1">Coba gunakan kata kunci pencarian lain</p>
                      )}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab: add members */}
              <TabsContent value="add" className="flex-1 flex flex-col min-h-0 mt-0 data-[state=inactive]:!hidden data-[state=active]:!flex" style={{ flex: 1, minHeight: 0 }}>
                <div className="flex gap-2 shrink-0 mb-2 -mt-[6px]">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={13} />
                    <Input
                      placeholder="Cari santri belum terplot..."
                      value={localStudentSearch}
                      onChange={(e) => setLocalStudentSearch(e.target.value)}
                      className="pl-8 pr-8 h-8 rounded-lg border-border bg-muted/50 font-medium text-xs focus:ring-info focus:bg-white dark:focus:bg-muted transition-all"
                    />
                    {localStudentSearch && (
                      <button 
                        onClick={() => setLocalStudentSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground text-xs font-bold"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {modalSelectedIds.length > 0 && (
                    <Button 
                      onClick={handleBulkAddModalStudents} 
                      disabled={isProcessingMember}
                      className="h-10 rounded-xl bg-info hover:bg-info/90 text-info-foreground font-bold text-xs px-3.5 flex items-center gap-1.5 shrink-0 shadow-sm"
                    >
                      <Plus className="w-4 h-4" /> Tambah ({modalSelectedIds.length})
                    </Button>
                  )}
                </div>

                {modalSelectedIds.length > 0 && (
                  <div className="flex items-center justify-between text-[11px] font-bold text-info bg-info/10 px-3.5 py-1.5 rounded-xl border border-info/30 shrink-0 mb-2">
                    <span>{modalSelectedIds.length} santri terpilih untuk ditambahkan</span>
                    <button className="text-info hover:text-info/80 underline font-bold" onClick={() => setModalSelectedIds([])}>
                      Bersihkan
                    </button>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto pr-1 space-y-1.5" style={{ flex: 1, minHeight: 0 }}>
                  {unassignedStudents.map((s: any) => {
                    const isSelected = modalSelectedIds.includes(s.id);
                    return (
                      <div 
                        key={s.id}
                        onClick={() => setModalSelectedIds(prev => prev.includes(s.id) ? prev.filter(id => id !== s.id) : [...prev, s.id])}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border cursor-pointer transition-all ${
                          isSelected ? 'border-info bg-info/10 shadow-sm' : 'border-border/80 bg-white dark:bg-card hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <Checkbox checked={isSelected} onCheckedChange={() => {}} className="rounded-md border-border shrink-0 w-4 h-4" />
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-bold text-foreground block truncate">{s.nama}</span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                Kelas {s.kelas || '-'}
                              </span>
                              {s.tingkat && (
                                <span className="text-[10px] font-medium text-muted-foreground">
                                  {s.tingkat}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <Button 
                          variant="outline" 
                          size="sm" 
                          disabled={isProcessingMember}
                          onClick={(e) => { e.stopPropagation(); handleAddStudent(s); }}
                          className="text-info border-info/30 hover:bg-info/90 hover:text-white rounded-xl h-8 px-3 text-xs font-bold shrink-0 transition-colors"
                        >
                          + Tambah
                        </Button>
                      </div>
                    );
                  })}

                  {unassignedStudents.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
                      <Users className="w-8 h-8 mb-2 stroke-[1.5] text-muted-foreground" />
                      <p className="text-xs font-bold text-muted-foreground">Tidak ada santri yang belum terplot</p>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Footer */}
          <div className="px-6 py-2.5 bg-muted/50 border-t border-border shrink-0 flex justify-end">
            <Button 
              variant="default"
              className="w-full sm:w-auto min-w-[110px] rounded-xl font-bold text-xs h-9 bg-info hover:bg-info/90 text-info-foreground shadow-sm"
              onClick={() => setIsManageMembersOpen(false)}
            >
              Selesai
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Import Excel Dialog */}
      <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[450px] max-h-[85vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="text-2xl font-black text-foreground">Import Data Halaqah</DialogTitle>
            <DialogDescription className="text-muted-foreground font-medium pt-2">
              Gunakan file Excel sesuai template untuk update masal kelompok halaqah santri.
            </DialogDescription>
          </DialogHeader>
          
          <div className="p-6 overflow-y-auto flex-1 space-y-4 relative">
            {/* Loading Overlay */}
            {importing && (
              <div className="absolute inset-0 z-50 bg-white/80 dark:bg-card/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 rounded-3xl animate-in fade-in duration-300">
                <div className="w-16 h-16 border-4 border-primary/30 border-t-emerald-600 rounded-full animate-spin" />
                <div className="text-center">
                  <p className="text-sm font-black text-primary uppercase tracking-widest animate-pulse">Sedang Memproses</p>
                  <p className="text-[10px] text-primary font-bold mt-1">Harap tunggu sebentar...</p>
                </div>
              </div>
            )}

            <div className="p-6 border-2 border-dashed border-primary/30 rounded-3xl bg-primary/10 flex flex-col items-center justify-center gap-4 group transition-all hover:border-primary bg-primary/10">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform duration-500">
                <Upload className="w-8 h-8" />
              </div>
              <div className="text-center">
                <p className="text-sm font-black text-primary uppercase tracking-widest leading-tight">Pilih File Excel</p>
                <p className="text-[11px] text-primary/60 font-medium mt-1">.xlsx, .xls, atau .csv</p>
              </div>
              <input 
                type="file" 
                accept=".xlsx,.xls,.csv" 
                className="hidden" 
                id="excel-upload"
                onChange={handleImportExcel}
                disabled={importing}
              />
              <Button 
                asChild 
                className="rounded-xl font-black uppercase text-[10px] px-6 h-10 shadow-lg shadow-primary/10"
                disabled={importing}
              >
                <label htmlFor="excel-upload" className="cursor-pointer">
                  {importing ? 'Memproses...' : 'Cari File'}
                </label>
              </Button>
            </div>
            
            <div className="bg-warning/10 p-4 rounded-2xl flex gap-3 border border-warning/30">
              <AlertCircle className="w-5 h-5 text-amber-800 dark:text-warning flex-shrink-0" />
              <div className="text-[11px] font-medium text-muted-foreground leading-relaxed">
                <span className="font-black text-foreground uppercase tracking-tighter block mb-1">Tips Import</span>
                Pastikan kolom Header sesuai: <span className="font-bold">NISN, NIK, Nama Santri, Nama Halaqah, Guru Halaqah, Kelas, Lembaga</span>.
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Setoran & Presensi Santri NFC */}
      <Dialog open={isSetoranDialogOpen} onOpenChange={setIsSetoranDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[550px] max-h-[90vh] p-0 overflow-hidden bg-card rounded-3xl border-none shadow-2xl flex flex-col">
          {/* Dialog Header */}
          <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-5 text-white relative shrink-0">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white font-black text-xl border border-white/20 shadow-md uppercase shrink-0">
                  {activeScannedStudent?.nama ? activeScannedStudent.nama.substring(0, 2) : 'ST'}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="bg-white/20 text-white font-black text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full">
                      KARTU TERDETEKSI 🎯
                    </span>
                    <span className="bg-white/20 text-white font-bold text-[10px] px-2 py-0.5 rounded-full">
                      {activeScannedStudent?.kelas || 'Halaqah'}
                    </span>
                  </div>
                  <DialogTitle className="text-xl font-black text-white mt-1 leading-tight">
                    {activeScannedStudent?.nama || 'Nama Santri'}
                  </DialogTitle>
                  <p className="text-blue-100 text-xs font-medium mt-0.5">
                    Guru Halaqah: <strong className="text-white">{activeScannedStudent?.guruHalaqah || 'Belum Terplot'}</strong>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Form Body */}
          <ScrollArea className="flex-1 p-5 space-y-5">
            <div className="space-y-4">
              {/* Kehadiran Section (gerbang setoran; presensi resmi kini di Halaqah Saya) */}
              <div className="p-3.5 bg-muted/50 border border-border/80 rounded-2xl space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-info" /> Status Kehadiran Santri
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'Hadir', label: 'Hadir 🟢', color: 'bg-primary text-primary-foreground border-primary' },
                    { id: 'Izin', label: 'Izin 🔵', color: 'bg-info text-info-foreground border-info' },
                    { id: 'Sakit', label: 'Sakit 🟡', color: 'bg-warning text-warning-foreground border-warning' },
                    { id: 'Alpa', label: 'Alpa 🔴', color: 'bg-destructive text-white border-destructive' },
                  ].map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSetoranKehadiran(item.id as any)}
                      className={`py-2 px-1 text-center rounded-xl font-extrabold text-xs transition-all border ${
                        setoranKehadiran === item.id 
                          ? item.color + ' shadow-md scale-[1.02]' 
                          : 'bg-white dark:bg-card text-foreground border-border hover:bg-muted'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Section Input Setoran Hafalan */}
              {setoranKehadiran === 'Hadir' && (
                <div className="space-y-3 p-4 bg-info/10 border border-info/30 rounded-2xl">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-info flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-info" /> Input Setoran Hafalan Santri
                    </label>
                    <div className="flex bg-info/10 p-0.5 rounded-lg text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setSetoranJenis('Ziyadah')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-all ${
                          setoranJenis === 'Ziyadah' ? 'bg-info text-info-foreground shadow-xs' : 'text-info hover:text-info/80'
                        }`}
                      >
                        Ziyadah (Baru)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSetoranJenis("Muroja'ah")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-all ${
                          setoranJenis === "Muroja'ah" ? 'bg-info text-info-foreground shadow-xs' : 'text-info hover:text-info/80'
                        }`}
                      >
                        Muroja'ah
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-foreground block mb-1">Nama Surah / Materi</label>
                      <Input
                        placeholder="Contoh: Al-Baqarah, An-Naba"
                        value={setoranSurah}
                        onChange={(e) => setSetoranSurah(e.target.value)}
                        className="bg-white dark:bg-card h-9 text-xs font-medium rounded-xl border-border"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-foreground block mb-1">Juz</label>
                      <Select value={setoranJuz} onValueChange={setSetoranJuz}>
                        <SelectTrigger className="bg-white dark:bg-card h-9 text-xs font-medium rounded-xl border-border">
                          <SelectValue placeholder="Pilih Juz" />
                        </SelectTrigger>
                        <SelectContent className="max-h-48">
                          {Array.from({ length: 30 }, (_, i) => String(i + 1)).map(j => (
                            <SelectItem key={j} value={j} className="text-xs">Juz {j}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-foreground block mb-1">Ayat Mulai</label>
                      <Input
                        placeholder="1"
                        value={setoranAyatMulai}
                        onChange={(e) => setSetoranAyatMulai(e.target.value)}
                        className="bg-white dark:bg-card h-9 text-xs font-medium rounded-xl border-border"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-foreground block mb-1">Ayat Selesai</label>
                      <Input
                        placeholder="20"
                        value={setoranAyatSelesai}
                        onChange={(e) => setSetoranAyatSelesai(e.target.value)}
                        className="bg-white dark:bg-card h-9 text-xs font-medium rounded-xl border-border"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-foreground block mb-1">Halaman (Opsional)</label>
                      <Input
                        placeholder="Misal: 5"
                        value={setoranHalaman}
                        onChange={(e) => setSetoranHalaman(e.target.value)}
                        className="bg-white dark:bg-card h-9 text-xs font-medium rounded-xl border-border"
                      />
                    </div>
                  </div>

                  {/* Preview Penghitung Baris Mushaf Madinah */}
                  {setoranJenis === 'Ziyadah' && (
                    <div className="p-3 bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold text-primary dark:text-primary">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />
                          Kalkulator Baris Mushaf Madinah:
                        </span>
                        {isCalculatingLines ? (
                          <span className="text-[10px] text-muted-foreground font-normal animate-pulse">Menghitung baris...</span>
                        ) : ziyadahPreview ? (
                          <span className="text-primary font-extrabold">+{ziyadahPreview.totalLines} Baris (+{ziyadahPreview.juzIncrement} Juz)</span>
                        ) : (
                          <span className="text-[10px] text-muted-foreground font-normal">Pilih surah & ayat</span>
                        )}
                      </div>
                      {ziyadahPreview && (
                        <p className="text-[11px] text-primary dark:text-primary">
                          {ziyadahPreview.surahName} ayat {ziyadahPreview.startAyah}–{ziyadahPreview.endAyah} mencakup <strong>{ziyadahPreview.totalLines} baris</strong> ({ziyadahPreview.totalPages} hal. Mushaf) ➜ Otomatis menambah <strong>+{ziyadahPreview.juzIncrement} Juz</strong> ke total hafalan santri saat disimpan.
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-bold text-foreground block mb-1">Predikat Kelancaran & Tajwid</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {[
                        { id: 'Mumtaz', label: 'Mumtaz 🌟', desc: 'Sangat Baik' },
                        { id: 'Jayyid Jiddan', label: 'Jayyid Jiddan 🟢', desc: 'Baik Sekali' },
                        { id: 'Jayyid', label: 'Jayyid 🔵', desc: 'Baik' },
                        { id: 'Maqbul', label: 'Maqbul 🟡', desc: 'Cukup' },
                      ].map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSetoranKelancaran(p.id as any)}
                          className={`p-1.5 text-center rounded-xl font-bold text-[11px] transition-all border ${
                            setoranKelancaran === p.id 
                              ? 'bg-info text-info-foreground border-info shadow-sm' 
                              : 'bg-white dark:bg-card text-foreground border-border hover:bg-muted'
                          }`}
                        >
                          <div>{p.label}</div>
                          <div className="text-[9px] opacity-80">{p.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground block mb-1">Catatan Evaluasi Guru</label>
                    <Textarea
                      placeholder="Catatan perbaikan makhraj, tajwid, atau kelancaran santri..."
                      value={setoranCatatan}
                      onChange={(e) => setSetoranCatatan(e.target.value)}
                      className="bg-white dark:bg-card text-xs font-medium rounded-xl border-border h-16 resize-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Dialog Footer */}
          <DialogFooter className="p-4 border-t border-border shrink-0 flex items-center justify-between gap-2 bg-muted/50">
            <Button
              variant="ghost"
              onClick={() => setIsSetoranDialogOpen(false)}
              className="font-bold text-xs h-9 text-muted-foreground rounded-xl"
            >
              Batal
            </Button>
            <Button
              onClick={handleSaveSetoranAndPresensi}
              disabled={isSavingSetoran}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-black text-xs h-9 px-5 rounded-xl shadow-md"
            >
              {isSavingSetoran ? 'Memproses...' : 'Simpan Presensi & Setoran 🚀'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
