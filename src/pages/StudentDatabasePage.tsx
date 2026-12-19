import React, { useState, useMemo } from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Search, ChevronLeft, UserPlus, Database, BookOpen, ShieldAlert, Users, LayoutGrid, List, MessageCircle, CreditCard, User, TrendingUp, Building2, Pencil, Trash2, Check, Info, GraduationCap, School, Star, Filter, Trophy, SlidersHorizontal, X, Columns3, Type, Eye, Sparkles, RefreshCw, FileSpreadsheet } from 'lucide-react';
import { useStudentData, isSameTeacher, stripTeacherPrefix, invalidateStudentCache } from '@/hooks/useStudentData';
import { Skeleton } from '@/components/ui/skeleton';
import { formatInstitution } from '@/lib/utils';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { isStudentActive, getStudentAngkatan, sortAngkatanList, normalizeAsramaKey, isStudentBoarding } from '@/utils/studentUtils';
import { hitungStatistikSantri } from '@/utils/santriTerhalaqah';
import { resolveEffectiveCurriculumClass } from '@/config/curriculumData';
import { generateNextIdSantri } from '@/utils/idSantriGenerator';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { EditStudentDialog } from '@/components/EditStudentDialog';
import { getUserProfile } from '@/services/userProfileService';
import { syncStudentUpdate, syncStudentDelete, updateStudentD1, bulkUpsertStudentsD1 } from '@/services/studentSyncService';
import { Checkbox } from '@/components/ui/checkbox';
import { useNavigate } from 'react-router-dom';
import PromosiJenjangPage from './PromosiJenjangPage';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useLembaga } from '@/contexts/LembagaContext';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { useEffect } from 'react';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { FileText, Printer } from 'lucide-react';
import { generateBiodataSantriPDF } from '@/utils/biodataPdfGenerator';
import { generateKeteranganDiriPDF } from '@/utils/keteranganDiriPdfGenerator';
import { pilihNamaKepalaSekolah } from '@/utils/keteranganDiriData';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import SyncHijrahModal from '@/components/SyncHijrahModal';
import { sessionFetch } from '@/services/sipaksaApi';

const BookMoonIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5Z" />
    <path d="M6 2H20" />
    <path d="M4 19.5H20" />
    <path d="M11 7.5a3 3 0 0 0 4.5 4.5 4.5 4.5 0 1 1-4.5-4.5Z" fill="currentColor" stroke="none" />
  </svg>
);

type DatabaseTab = 'identity' | 'tahfidz' | 'discipline' | 'promotion';

export { getStudentAngkatan } from '@/utils/studentUtils';

// Helper to get color scheme by institution
const getInstColor = (tingkat: string) => {
  const t = (tingkat || '').toUpperCase();
  if (t.includes('TK')) return { bg: 'bg-pink-500', light: 'bg-pink-500/10', text: 'text-pink-600 dark:text-pink-400', border: 'border-pink-500/30', badge: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' };
  if (t.includes('MTA')) return { bg: 'bg-info', light: 'bg-info/10', text: 'text-info', border: 'border-info/30', badge: 'bg-info/10 text-info' };
  if (t.includes('SMA')) return { bg: 'bg-destructive', light: 'bg-destructive/10', text: 'text-destructive dark:text-red-300', border: 'border-destructive/30', badge: 'bg-destructive/10 text-destructive dark:text-red-300' };
  if (t.includes('SMP')) return { bg: 'bg-info', light: 'bg-info/10', text: 'text-info', border: 'border-info/30', badge: 'bg-info/10 text-info' };
  if (t.includes('SD') || t.includes('SDITA')) return { bg: 'bg-warning', light: 'bg-warning/10', text: 'text-amber-800 dark:text-warning', border: 'border-warning/30', badge: 'bg-warning/10 text-amber-800 dark:text-warning' };
  return { bg: 'bg-primary', light: 'bg-primary/10', text: 'text-primary', border: 'border-primary/30', badge: 'bg-primary/10 text-primary' };
};

// Helper to get target juz by class and institution — selalu ikut kurikulum per kelas & periode (mendukung santri pindahan)
const getStudentTargetJuz = (student: any, curriculumRecords: any[], period: string, targetType: string): number => {
  const t = String(student.tingkat || '').trim().toUpperCase();
  const { kelasEfektif } = resolveEffectiveCurriculumClass(student, undefined, t);
  const k = String(kelasEfektif || student.kelas || '').trim().toUpperCase();
  const matchNum = k.match(/(\d+)/);
  const classNum = matchNum ? parseInt(matchNum[1]) : 0;

  // 1. Prioritas utama: cari di kurikulum database sesuai kelas, lembaga, dan periode
  const matchingRec = curriculumRecords.find(r => {
    if (String(r.lembaga || '').trim().toUpperCase() !== t) return false;
    if (r.periode !== period) return false;
    if (r.tipe_target !== targetType) return false;
    const rk = String(r.kelas || '').trim().toUpperCase();
    const rMatch = rk.match(/(\d+)/);
    const rClassNum = rMatch ? parseInt(rMatch[1]) : 0;
    return classNum === rClassNum;
  });

  if (matchingRec && matchingRec.kurikulum_detail && matchingRec.kurikulum_detail.target !== undefined) {
    return Number(matchingRec.kurikulum_detail.target);
  }

  // 2. Fallback bawaan per kelas jika kurikulum belum diisi di database
  if (t === 'MTA') {
    if (classNum === 1) return 3;
    if (classNum === 2) return 10;
    if (classNum === 3) return 15;
    if (classNum === 4) return 20;
    if (classNum === 5) return 25;
    if (classNum === 6) return 30;
    return 30;
  }

  if (classNum === 1) return 0.55;
  if (classNum === 2) return 1.30;
  if (classNum === 3) return 2.15;
  if (classNum === 4) return 3.30;
  if (classNum === 5) return 4.45;
  if (classNum === 6) return 5.00;

  if (classNum === 7) return 1.50;
  if (classNum === 8) return 3.50;
  if (classNum === 9) return 5.00;

  if (classNum === 10) return 1.50;
  if (classNum === 11) return 3.50;
  if (classNum === 12) return 5.00;

  return 5;
};

// Helper to get previous cumulative target for a student
const getStudentPreviousCumulativeTarget = (student: any, curriculumRecords: any[], period: string): number => {
  const t = String(student.tingkat || '').trim().toUpperCase();
  const { kelasEfektif } = resolveEffectiveCurriculumClass(student, undefined, t);
  const k = String(kelasEfektif || student.kelas || '').trim().toUpperCase();
  const matchNum = k.match(/(\d+)/);
  const classNum = matchNum ? parseInt(matchNum[1]) : 0;

  let prevPeriod = '';
  let prevClassNum = classNum;

  if (period === 'PTS 1') {
    if (classNum > 1) {
      prevClassNum = classNum - 1;
      prevPeriod = 'PAS 2';
    } else {
      return 0;
    }
  } else if (period === 'PAS 1') {
    prevPeriod = 'PTS 1';
  } else if (period === 'PTS 2') {
    prevPeriod = 'PAS 1';
  } else if (period === 'PAS 2') {
    prevPeriod = 'PTS 2';
  }

  // Find matching curriculum record for the previous period's cumulative (Sekolah) target
  const matchingRec = curriculumRecords.find(r => {
    if (String(r.lembaga || '').trim().toUpperCase() !== t) return false;
    if (r.periode !== prevPeriod) return false;
    if (r.tipe_target !== 'Sekolah') return false;
    
    const rk = String(r.kelas || '').trim().toUpperCase();
    const rMatch = rk.match(/(\d+)/);
    const rClassNum = rMatch ? parseInt(rMatch[1]) : 0;
    
    return prevClassNum === rClassNum;
  });

  if (matchingRec && matchingRec.kurikulum_detail && matchingRec.kurikulum_detail.target !== undefined) {
    return Number(matchingRec.kurikulum_detail.target);
  }

  // Fallbacks if no curriculum match is found in DB
  if (t === 'MTA') {
    if (prevClassNum === 1) return 3;
    if (prevClassNum === 2) return 10;
    if (prevClassNum === 3) return 15;
    if (prevClassNum === 4) return 20;
    if (prevClassNum === 5) return 25;
    if (prevClassNum === 6) return 30;
    return 0;
  }
  return 0;
};

// Helper to calculate student target achievement percentage
const getStudentAchievementPct = (student: any, curriculumRecords: any[], period: string, targetType: string): number => {
  const target = getStudentTargetJuz(student, curriculumRecords, period, targetType);
  if (target <= 0) return 0;
  
  const currentHafalan = Number(student.totalHafalan || 0);
  if (targetType === 'Kelas') {
    const prevTarget = getStudentPreviousCumulativeTarget(student, curriculumRecords, period);
    const periodProgress = Math.max(0, currentHafalan - prevTarget);
    return Math.round((periodProgress / target) * 100);
  } else {
    return Math.round((currentHafalan / target) * 100);
  }
};

const getInitialColor = (nama: string) => {
  const colors = [
    'bg-primary/10 text-primary',
    'bg-info/10 text-info',
    'bg-info/10 text-info',
    'bg-destructive/10 text-destructive dark:text-red-300',
    'bg-warning/10 text-amber-800 dark:text-warning',
    'bg-primary/10 text-primary',
  ];
  const idx = (nama || '').charCodeAt(0) % colors.length;
  return colors[idx];
};

export default function StudentDatabasePage() {
  const [selectedAcademicYear, setSelectedAcademicYear] = useState('active');
  const { students, loading, institutions, dormitoryOptions, refetchStudents, guruHalaqahOptions } = useStudentData({ 
    includeInactive: true,
    academicYear: selectedAcademicYear
  });
  const { role, roles, currentUser, position, positions, displayName, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds } = useAuth();
  const { authorizedStaffList } = useAuthorizedStaff();
  const { activeLembaga } = useLembaga();
  const canSeeTkta = useCanSeeTkta();
  const [ortuSantriIds, setOrtuSantriIds] = useState<string[]>([]);

  const isHalaqahTeacher = useMemo(() => {
    const r = (role || '').toLowerCase().trim();
    const p = (position || '').toLowerCase().trim();
    const rls = (roles || []).map(x => (typeof x === 'string' ? x.toLowerCase().trim() : ''));
    const pos = (positions || []).map(x => (typeof x === 'string' ? x.toLowerCase().trim() : ''));
    
    // Jangan batasi jika dia adalah admin, super admin, kepala sekolah, atau tata usaha (TU)
    if (
      r === 'admin' || rls.includes('admin') ||
      r === 'super_admin' || rls.includes('super_admin') ||
      r === 'superadmin' || rls.includes('superadmin') ||
      r === 'kepala_sekolah' || rls.includes('kepala_sekolah') ||
      r === 'kepala sekolah' || rls.includes('kepala sekolah') ||
      r === 'tu' || rls.includes('tu') ||
      r === 'tata_usaha' || rls.includes('tata_usaha') ||
      r === 'tata usaha' || rls.includes('tata usaha') ||
      p.includes('admin') || pos.some(px => px.includes('admin')) ||
      p.includes('tu') || pos.some(px => px.includes('tu')) ||
      p.includes('tata usaha') || pos.some(px => px.includes('tata usaha')) ||
      p.includes('kepala sekolah') || pos.some(px => px.includes('kepala sekolah'))
    ) {
      return false;
    }
    
    return (
      r === 'tu' ||        // tu adalah pengganti 'staff' (alias lama)
      r === 'user' || 
      r === 'tahfidz' || 
      r === 'guru_tahfidz' || 
      r === 'guru_halaqah' || 
      r === 'guru' ||
      p.includes('halaqah') || 
      p.includes('tahfizh') || 
      p.includes('tahfidz') ||
      punyaPenugasanHalaqah({ assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds })
    );
  }, [role, position, roles, positions, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds]);

  const isAdmin = role === 'admin' || role === 'super_admin' || (roles || []).includes('admin') || (roles || []).includes('super_admin');
  const isOrtu = role === 'ortu';
  const canAddOrDelete = !isHalaqahTeacher && (isAdmin || (role !== 'wali_kelas' && role !== 'guru_tahfidz' && role !== 'guru' && position !== 'Wali Kelas' && position !== 'Guru Tahfizh' && position !== 'Guru'));
  const canEdit = isHalaqahTeacher || isAdmin || (role !== 'wali_kelas' && role !== 'guru_tahfidz' && role !== 'guru' && position !== 'Wali Kelas' && position !== 'Guru Tahfizh' && position !== 'Guru');

  useEffect(() => {
    if (!isOrtu || !currentUser) return;
    getUserProfile(currentUser.uid).then(userData => {
      if (userData) {
        const ids: string[] = userData.santriIds || (userData.santriId ? [userData.santriId] : []);
        setOrtuSantriIds(ids);
      }
    }).catch(error => {
      console.error('Gagal membaca profil wali santri:', error);
    });
  }, [isOrtu, currentUser]);

  const [activeTab, setActiveTab] = useState<DatabaseTab>('identity');
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [displayLimit, setDisplayLimit] = useState(50);
  const [selectedInst, setSelectedInst] = useState(() => (activeLembaga && activeLembaga !== 'ALL' ? activeLembaga : 'all'));
  const [selectedKelas, setSelectedKelas] = useState<string[]>([]);
  const [selectedAsrama, setSelectedAsrama] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('Aktif');
  const [selectedAngkatan, setSelectedAngkatan] = useState('all');
  const [selectedGuruHalaqah, setSelectedGuruHalaqah] = useState('all');
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);
  const [incompleteFilter, setIncompleteFilter] = useState<'all' | 'nis' | 'nisn' | 'nik' | 'none'>('none');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedGender, setSelectedGender] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [isSyncHijrahOpen, setIsSyncHijrahOpen] = useState(false);
  const [syncHijrahType, setSyncHijrahType] = useState<'all' | 'spmb' | 'students' | 'nis_only'>('nis_only');

  // Sync selectedInst when activeLembaga changes
  useEffect(() => {
    if (activeLembaga && activeLembaga !== 'ALL') {
      setSelectedInst(activeLembaga);
    } else {
      setSelectedInst('all');
    }
  }, [activeLembaga]);

  // Curriculum States
  const [curriculumRecords, setCurriculumRecords] = useState<any[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2'>('PAS 2');
  const [selectedTargetType, setSelectedTargetType] = useState<'Sekolah' | 'Kelas'>('Sekolah');

  // OPTIMIZED: Kurikulum - one-time fetch (config jarang berubah)
  useEffect(() => {
    const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
    fetch(`${API_BASE}/api/raport/kurikulum`)
      .then(r => r.json())
      .then((res: any) => {
        const data: any[] = [];
        if (res?.ok && Array.isArray(res.data)) {
          res.data.forEach((row: any) => {
            data.push({ id: row.id, ...row });
          });
        }
        setCurriculumRecords(data);
      })
      .catch(err => console.warn('[StudentDatabasePage] kurikulum fetch error:', err));
  }, []);

  // Clear selected checkboxes when academic year changes
  useEffect(() => {
    setSelectedIds(new Set());
  }, [selectedAcademicYear]);

  // Debounce search query to prevent typing lag
  useEffect(() => {
    const handler = setTimeout(() => {
      setSearchQuery(localSearchQuery);
    }, 300);
    return () => { clearTimeout(handler); };
  }, [localSearchQuery]);

  useEffect(() => {
    setDisplayLimit(50);
  }, [searchQuery, selectedInst, selectedKelas, selectedAsrama, selectedStatus, selectedAngkatan, selectedGuruHalaqah, selectedGender, showDuplicatesOnly, incompleteFilter]);

  const availableAngkatan = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => {
      // Filter kontekstual sesuai lembaga yang dipilih
      if (selectedInst !== 'all') {
        const inst = formatInstitution(s.tingkat || s.institution || '');
        if (inst !== selectedInst) return;
      }
      const angkatan = getStudentAngkatan(s);
      if (angkatan && angkatan !== 'Tidak Diketahui') {
        set.add(angkatan);
      }
    });
    return sortAngkatanList(Array.from(set));
  }, [students, selectedInst]);

  // Reset selectedAngkatan jika pilihan saat ini tidak tersedia di lembaga yang dipilih
  useEffect(() => {
    if (selectedAngkatan !== 'all' && !availableAngkatan.includes(selectedAngkatan)) {
      setSelectedAngkatan('all');
    }
  }, [availableAngkatan, selectedAngkatan]);

  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const { toast } = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  // Edit Dialog State
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Kenaikan Kelas Reguler State
  const [isPromotionDialogOpen, setIsPromotionDialogOpen] = useState(false);
  const [promotionData, setPromotionData] = useState<{ toPromote: any[] }>({ toPromote: [] });
  const [bulkTargetKelas, setBulkTargetKelas] = useState('');
  const [isPromotionSaving, setIsPromotionSaving] = useState(false);

  // Atur Pembagian Kelas State
  const [isKelasArrangeOpen, setIsKelasArrangeOpen] = useState(false);
  const [arrangeBaseKelas, setArrangeBaseKelas] = useState('1'); // angka kelas misal '1','2','7'
  const [arrangeTingkat, setArrangeTingkat] = useState('SDITA');
  const [arrangeStudents, setArrangeStudents] = useState<{ id: string; nama: string; kelas: string; targetKelas: string }[]>([]);
  const [arrangeSearchQuery, setArrangeSearchQuery] = useState('');
  const [arrangeSaving, setArrangeSaving] = useState(false);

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

  const handleOpenPromotionDialog = () => {
    if (selectedIds.size === 0) return;
    const toPromote: any[] = [];
    let containsFinalClass = false;

    Array.from(selectedIds).forEach(id => {
      const student = students.find(s => s.id === id);
      if (!student) return;
      const currentKelas = student.kelas || '';
      if (isKelasAkhir(currentKelas, student.tingkat || '')) {
        containsFinalClass = true;
      } else {
        let newKelas = '';
        if (currentKelas.toLowerCase().includes('calon')) {
          const t = (student.tingkat || '').toUpperCase();
          if (t === 'SDITA') newKelas = '1A';
          else if (t === 'SMPITA') newKelas = '7A';
          else if (t === 'SMAITA') newKelas = '10A';
          else if (t === 'MTA') newKelas = 'MTA 1';
          else newKelas = '1A';
        } else {
          newKelas = incrementClass(currentKelas);
        }
        toPromote.push({
          studentId: student.id,
          nama: student.nama,
          currentKelas,
          newKelas,
          currentTingkat: student.tingkat
        });
      }
    });

    if (toPromote.length === 0 && containsFinalClass) {
      toast({
        title: 'Info',
        description: 'Santri kelas akhir tidak bisa naik kelas biasa. Silakan gunakan tombol "Promosi Jenjang".',
        variant: 'destructive'
      });
      return;
    }

    setPromotionData({ toPromote });
    setIsPromotionDialogOpen(true);

    if (containsFinalClass) {
      toast({
        title: 'Info',
        description: 'Santri kelas akhir disembunyikan. Gunakan tombol "Promosi Jenjang" untuk memproses mereka.',
      });
    }
  };

  const handleConfirmPromotion = async () => {
    setIsPromotionSaving(true);
    try {
      const now = new Date().toISOString();
      const promisesNaik = promotionData.toPromote.map(item =>
        updateStudentD1(item.studentId, { kelas: item.newKelas, updatedAt: now })
      );
      await Promise.all(promisesNaik);
      toast({ title: `Berhasil menaikkan ${promotionData.toPromote.length} santri`, variant: 'success' });
      setIsPromotionDialogOpen(false);
      setSelectedIds(new Set());
      refetchStudents();
    } catch (error) {
      console.error("Error promoting students:", error);
      toast({ title: 'Gagal memproses kenaikan kelas', variant: 'destructive' });
    } finally {
      setIsPromotionSaving(false);
    }
  };

  // Handler buka dialog Atur Pembagian Kelas
  const handleOpenKelasArrange = () => {
    // Ambil semua santri tingkat & kelas yang dipilih di filter, atau tanya dulu
    setArrangeStudents([]);
    setArrangeSearchQuery('');
    setIsKelasArrangeOpen(true);
  };

  // Load santri untuk Atur Kelas berdasarkan tingkat + nomor kelas
  const loadArrangeStudents = (tingkat: string, baseKelas: string) => {
    const matched = students.filter(s => {
      const t = (s.tingkat || '').toUpperCase();
      const k = (s.kelas || '').toLowerCase();
      
      const isMatchingTingkat = t === tingkat.toUpperCase() || (tingkat === 'CALON SD' && t === 'SDITA');
      
      if (baseKelas === 'calon') {
        return isMatchingTingkat && k.includes('calon') && (s.status || 'Aktif').toLowerCase() === 'aktif';
      } else {
        const classNum = (s.kelas || '').replace(/[^\d]/g, ''); // ambil angka saja
        return isMatchingTingkat && !k.includes('calon') && classNum === baseKelas && (s.status || 'Aktif').toLowerCase() === 'aktif';
      }
    }).map(s => ({
      id: s.id,
      nama: s.nama || '',
      kelas: s.kelas || '',
      targetKelas: s.kelas || '' // default tetap di kelas lama
    })).sort((a, b) => a.nama.localeCompare(b.nama));
    setArrangeStudents(matched);
    setArrangeSearchQuery('');
  };

  // Handler simpan perubahan kelas
  const handleSaveKelasArrange = async () => {
    const changed = arrangeStudents.filter(s => s.kelas !== s.targetKelas);
    if (changed.length === 0) {
      toast({ title: 'Tidak ada perubahan kelas', variant: 'destructive' });
      return;
    }
    setArrangeSaving(true);
    try {
      const now = new Date().toISOString();
      await Promise.all(
        changed.map(s =>
          updateStudentD1(s.id, { kelas: s.targetKelas, updatedAt: now })
        )
      );
      toast({ title: `${changed.length} santri berhasil dipindah kelas`, variant: 'success' });
      setIsKelasArrangeOpen(false);
      refetchStudents();
    } catch (e) {
      toast({ title: 'Gagal menyimpan perubahan', variant: 'destructive' });
    } finally {
      setArrangeSaving(false);
    }
  };

  const handleEditClick = (student: any) => {
    setEditingStudent(student);
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = async (updatedData: any) => {
    if (!editingStudent) return;
    setIsSaving(true);
    try {
      const cleanedData = { ...updatedData };
      if (cleanedData.guruHalaqah) {
        cleanedData.guruHalaqah = stripTeacherPrefix(cleanedData.guruHalaqah);
      }

      // 1. Update in Cloudflare D1 (SSOT)
      await updateStudentD1(editingStudent.id, { ...cleanedData, updatedAt: new Date().toISOString() });

      toast({ title: 'Data berhasil diperbarui', variant: 'success' });
      setIsEditDialogOpen(false);
      refetchStudents();
    } catch (error) {
      console.error("Error updating student:", error);
      toast({ title: 'Gagal memperbarui data', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    try {
      // 1. Delete from Cloudflare D1
      const res = await sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/students/${encodeURIComponent(studentId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err: any = await res.json().catch(() => null);
        throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
      }

      invalidateStudentCache();
      toast({ title: 'Data santri berhasil dihapus', variant: 'success' });
      setIsEditDialogOpen(false);
      refetchStudents();
    } catch (error) {
      console.error("Error deleting student:", error);
      toast({ title: 'Gagal menghapus data', variant: 'destructive' });
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const ok = await confirm({
      title: `Hapus ${selectedIds.size} santri terpilih?`,
      description: 'Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    setIsBulkDeleting(true);
    try {
      const idList = Array.from(selectedIds);
      // 1. Delete directly from Cloudflare D1
      const res = await sessionFetch('https://sipaksa.azaseradigital.workers.dev/api/students/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: idList }),
      });
      const json: any = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || json?.message || `HTTP ${res.status}`);
      }
      const deletedCount = Number(json?.data?.deletedCount ?? 0);

      invalidateStudentCache();
      if (deletedCount < idList.length) {
        toast({
          title: `${deletedCount} dari ${idList.length} data santri terhapus`,
          description: `${idList.length - deletedCount} santri tidak ditemukan.`,
          variant: 'destructive',
        });
      } else {
        toast({ title: `${deletedCount} data santri berhasil dihapus`, variant: 'success' });
      }
      setSelectedIds(new Set());
      refetchStudents();
    } catch (error) {
      console.error("Error deleting multiple students:", error);
      toast({ title: 'Gagal menghapus beberapa data', variant: 'destructive' });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkStatusChange = async (newStatus: string) => {
    if (selectedIds.size === 0) return;
    const actionLabel = newStatus === 'Lulus' ? 'meluluskan' : newStatus === 'Non-Aktif' ? 'menonaktifkan' : 'mengaktifkan kembali';
    const ok = await confirm({
      title: `Yakin ingin ${actionLabel} ${selectedIds.size} santri terpilih?`,
      confirmLabel: 'Lanjutkan',
      tone: 'danger',
    });
    if (!ok) return;
    setIsBulkUpdating(true);
    try {
      const idList = Array.from(selectedIds);

      // Update to Cloudflare D1 (SSOT) — satu permintaan agar jumlah sukses terukur
      const res = await sessionFetch('https://sipaksa.azaseradigital.workers.dev/api/students/bulk-patch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: idList, patch: { status: newStatus } }),
      });
      const json: any = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || json?.message || `HTTP ${res.status}`);
      }

      const updatedCount = Number(json?.data?.updatedCount ?? 0);
      const failedCount = Math.max(0, idList.length - updatedCount);

      invalidateStudentCache();
      if (failedCount > 0) {
        toast({
          title: `Status ${updatedCount} dari ${idList.length} santri diperbarui`,
          description: `${failedCount} santri gagal atau tidak ditemukan.`,
          variant: 'destructive',
        });
      } else {
        toast({ title: `${updatedCount} santri berhasil diubah status menjadi ${newStatus}`, variant: 'success' });
      }
      setSelectedIds(new Set());
      refetchStudents();
    } catch (error) {
      console.error("Error updating multiple students' status:", error);
      toast({ title: 'Gagal mengubah status beberapa data', variant: 'destructive' });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleBulkProperCase = async () => {
    if (selectedIds.size === 0) return;
    
    const toProperCase = (str: string): string => {
      if (!str) return '';
      return str
        .toLowerCase()
        .split(' ')
        .map(word => {
          if (word.length === 0) return '';
          
          if (word.includes('-')) {
            return word
              .split('-')
              .map(part => {
                if (part.startsWith('(')) {
                  return '(' + part.charAt(1).toUpperCase() + part.slice(2);
                }
                return part.charAt(0).toUpperCase() + part.slice(1);
              })
              .join('-');
          }
          
          if (word.startsWith('(')) {
            return '(' + word.charAt(1).toUpperCase() + word.slice(2);
          }
          return word.charAt(0).toUpperCase() + word.slice(1);
        })
        .join(' ');
    };

    const ok = await confirm({
      title: `Rapikan nama ${selectedIds.size} santri terpilih?`,
      description: 'Penulisan nama akan diubah ke format Proper Case (huruf awal kapital).',
      confirmLabel: 'Rapikan',
    });
    if (!ok) return;
    setIsBulkUpdating(true);
    try {
      let updatedCount = 0;
      const promises = Array.from(selectedIds).map(async (id) => {
        const studentObj = students.find(s => s.id === id);
        if (!studentObj) return;
        
        const currentName = studentObj.nama || '';
        const properName = toProperCase(currentName);
        
        if (properName && properName !== currentName) {
          updatedCount++;
          const updatedAt = new Date().toISOString();
          await updateStudentD1(id, { nama: properName, updatedAt });
        }
      });
      
      await Promise.all(promises);
      toast({ title: `Berhasil mengubah ${updatedCount} nama santri menjadi Proper Case`, variant: 'success' });
      setSelectedIds(new Set());
      refetchStudents();
    } catch (error) {
      console.error("Error formatting student names to Proper Case:", error);
      toast({ title: 'Gagal merapikan penulisan nama', variant: 'destructive' });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const [isGeneratingId, setIsGeneratingId] = useState(false);

  const handleBulkGenerateIdSantri = async () => {
    const missingStudents = students.filter(s => (s.status || 'Aktif').toLowerCase() === 'aktif' && !s.id_santri);
    if (missingStudents.length === 0) {
      toast({ 
        title: 'Semua Santri Sudah Memiliki ID', 
        description: 'Seluruh santri aktif telah memiliki ID Santri berformat unik resmi (contoh: 24.01.001).',
        variant: 'default' 
      });
      return;
    }

    const ok = await confirm({
      title: `Generate ID untuk ${missingStudents.length} santri?`,
      description: 'ID Santri dibuat otomatis dengan format [TahunMasuk].[KodeLembaga].[NoUrut].',
      confirmLabel: 'Generate',
    });
    if (!ok) return;

    setIsGeneratingId(true);
    try {
      const d1Updates: any[] = [];
      const now = new Date().toISOString();
      const generationSource = [...students];

      missingStudents.forEach(s => {
        const nextId = generateNextIdSantri(s, generationSource);
        d1Updates.push({
          id: s.id,
          nama: s.nama,
          id_santri: nextId,
          updatedAt: now,
        });
        generationSource.push({ ...s, id_santri: nextId });
      });

      if (d1Updates.length > 0) {
        await bulkUpsertStudentsD1(d1Updates);
      }

      toast({ title: `Berhasil generate ${missingStudents.length} ID Santri unik`, variant: 'success' });
      refetchStudents();
    } catch (error) {
      console.error('Error generating ID santri:', error);
      toast({ title: 'Gagal generate ID Santri', variant: 'destructive' });
    } finally {
      setIsGeneratingId(false);
    }
  };

  const availableKelas = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => {
      if (selectedInst !== 'all') {
         if (formatInstitution(s.tingkat || s.institution || '') === selectedInst && s.kelas) {
           set.add(s.kelas);
         }
      } else {
         if (s.kelas) set.add(s.kelas);
      }
    });
    return Array.from(set).sort();
  }, [students, selectedInst]);

  const filteredStudents = useMemo(() => {
    let filtered = [...students];
    
    if (isOrtu) {
      if (ortuSantriIds.length === 0) return [];
      filtered = filtered.filter(s => ortuSantriIds.includes(s.id));
    }

    if (incompleteFilter !== 'none') {
      filtered = filtered.filter(s => {
        if (incompleteFilter === 'all') return !s.nis || !s.nisn || !s.nik;
        if (incompleteFilter === 'nis') return !s.nis;
        if (incompleteFilter === 'nisn') return !s.nisn;
        if (incompleteFilter === 'nik') return !s.nik;
        return true;
      });
    }

    if (selectedInst !== 'all') {
      filtered = filtered.filter(s => {
         return formatInstitution(s.tingkat || s.institution || '') === selectedInst;
      });
    }
    if (selectedAsrama !== 'all') {
      filtered = filtered.filter(s => {
        const dorm = String(s.dormitory || '').trim();
        const dormLower = dorm.toLowerCase();

        // 1. Filter: Semua Santri Asrama (mukim)
        if (selectedAsrama === 'asrama_all') {
          return dorm !== '' && dormLower !== 'non asrama' && dorm !== '-' && dormLower !== 'non-asrama';
        }

        // 2. Filter: Non Asrama (pulang-pergi)
        if (selectedAsrama === 'Non Asrama') {
          return !dorm || dormLower === 'non asrama' || dorm === '-' || dormLower === 'non-asrama';
        }

        // 3. Filter: Asrama belum ditentukan kamar (misal: "Asrama" saja)
        if (selectedAsrama === 'asrama_unassigned') {
          return dormLower === 'asrama';
        }

        // 4. Filter spesifik nama gedung asrama (menggunakan normalisasi tahan variasi)
        const targetKey = normalizeAsramaKey(selectedAsrama);
        const studentKey = normalizeAsramaKey(dorm);
        return studentKey === targetKey;
      });
    }
    if (selectedKelas.length > 0) {
      filtered = filtered.filter(s => s.kelas && selectedKelas.some(k => k.trim().toLowerCase() === String(s.kelas || '').trim().toLowerCase()));
    }
    if (selectedStatus !== 'all') {
      filtered = filtered.filter(s => {
        const sStatus = String(s.status || 'Aktif').toLowerCase().trim();
        const selStatus = selectedStatus.toLowerCase().trim();
        if (selStatus === 'keluar') {
          return sStatus === 'keluar' || sStatus === 'mutasi';
        }
        if (selStatus === 'non-aktif') {
          return sStatus === 'non-aktif' || sStatus === 'tidak aktif';
        }
        if (selStatus === 'lulus') {
          return sStatus === 'lulus' || sStatus === 'alumni';
        }
        if (selStatus === 'aktif') {
          return isStudentActive(s);
        }
        if (selStatus === 'calon') {
          return !isStudentActive(s) && (
            sStatus.includes('calon') || 
            String(s.kelas || '').toLowerCase().includes('calon') ||
            (s.angkatan && String(s.angkatan).includes('2027')) ||
            (s.angkatan && parseInt(String(s.angkatan), 10) > 2026)
          );
        }
        return sStatus === selStatus;
      });
    }
    if (selectedAngkatan !== 'all') {
      filtered = filtered.filter(s => {
        const studentAngkatan = getStudentAngkatan(s);
        if (studentAngkatan === selectedAngkatan) return true;
        if (s.angkatan && String(s.angkatan).trim().startsWith(selectedAngkatan)) return true;
        return false;
      });
    }
    if (selectedGuruHalaqah !== 'all') {
      filtered = filtered.filter(s => s.guruHalaqah && isSameTeacher(s.guruHalaqah, selectedGuruHalaqah));
    }
    if (isHalaqahTeacher) {
      filtered = filtered.filter(s => s.guruHalaqah && isSameTeacher(s.guruHalaqah, displayName || ''));
    }
    if (selectedGender !== 'all') {
      filtered = filtered.filter(s => {
        const jk = String(s.jenisKelamin || s.JK || s.jk || '').trim().toUpperCase();
        return jk === selectedGender.toUpperCase();
      });
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(s => 
        (s.nama && String(s.nama).toLowerCase().includes(q)) || 
        (s.id_santri && String(s.id_santri).toLowerCase().includes(q)) ||
        (s.nis && String(s.nis).toLowerCase().includes(q)) ||
        (s.noTes && String(s.noTes).toLowerCase().includes(q)) ||
        (s.nisn && String(s.nisn).toLowerCase().includes(q)) ||
        (s.nik && String(s.nik).toLowerCase().includes(q)) ||
        (s.namaAyah && String(s.namaAyah).toLowerCase().includes(q)) ||
        (s.namaIbu && String(s.namaIbu).toLowerCase().includes(q)) ||
        (s.hpOrtu && String(s.hpOrtu).toLowerCase().includes(q)) ||
        (s.guruHalaqah && String(s.guruHalaqah).toLowerCase().includes(q)) ||
        (s.namaHalaqah && String(s.namaHalaqah).toLowerCase().includes(q))
      );
    }

    if (showDuplicatesOnly) {
      const duplicateIds = new Set<string>();
      const candidatePool = selectedStatus !== 'all'
        ? students.filter(s => {
            const sStatus = String(s.status || 'Aktif').toLowerCase().trim();
            const selStatus = selectedStatus.toLowerCase().trim();
            if (selStatus === 'keluar') return sStatus === 'keluar' || sStatus === 'mutasi';
            if (selStatus === 'non-aktif') return sStatus === 'non-aktif' || sStatus === 'tidak aktif';
            if (selStatus === 'lulus') return sStatus === 'lulus' || sStatus === 'alumni';
            if (selStatus === 'aktif') return isStudentActive(s);
            if (selStatus === 'calon') {
              return !isStudentActive(s) && (
                sStatus.includes('calon') || 
                String(s.kelas || '').toLowerCase().includes('calon') ||
                (s.angkatan && String(s.angkatan).includes('2027')) ||
                (s.angkatan && parseInt(String(s.angkatan), 10) > 2026)
              );
            }
            return sStatus === selStatus;
          })
        : students;

      for (let i = 0; i < candidatePool.length; i++) {
        for (let j = i + 1; j < candidatePool.length; j++) {
          const s1 = candidatePool[i];
          const s2 = candidatePool[j];
          
          const name1 = String(s1.nama || '').trim().toLowerCase();
          const name2 = String(s2.nama || '').trim().toLowerCase();
          
          if (name1 === name2 && name1 !== '') {
            const nik1 = String(s1.nik || '').trim();
            const nik2 = String(s2.nik || '').trim();
            const nisn1 = String(s1.nisn || '').trim();
            const nisn2 = String(s2.nisn || '').trim();
            
            let isDuplicate = false;
            
            if (nik1 && nik2 && nik1 === nik2) {
              isDuplicate = true;
            } else if (nisn1 && nisn2 && nisn1 === nisn2) {
              isDuplicate = true;
            } else if ((!nik1 || !nik2) && (!nisn1 || !nisn2)) {
              const kelas1 = String(s1.kelas || '').trim().toLowerCase();
              const kelas2 = String(s2.kelas || '').trim().toLowerCase();
              if (!kelas1 || !kelas2 || kelas1 === kelas2) {
                isDuplicate = true;
              }
            }
            
            if (isDuplicate) {
              duplicateIds.add(s1.id);
              duplicateIds.add(s2.id);
            }
          }
        }
      }

      filtered = filtered.filter(s => duplicateIds.has(s.id));
      filtered.sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
      return filtered;
    }

    if (activeTab === 'tahfidz') {
      const sortKelasStr = (aStr: string, bStr: string) => {
        const a = String(aStr || '').trim().toUpperCase();
        const b = String(bStr || '').trim().toUpperCase();
        const matchA = a.match(/(\d+)/);
        const matchB = b.match(/(\d+)/);
        const numA = matchA ? parseInt(matchA[1]) : 999;
        const numB = matchB ? parseInt(matchB[1]) : 999;
        if (numA !== numB) return numA - numB;
        return a.localeCompare(b);
      };

      return filtered.sort((a, b) => {
        // 1. Sort by Kelas (e.g. 1A, 1B, 2A, 3A...)
        const classComp = sortKelasStr(a.kelas, b.kelas);
        if (classComp !== 0) return classComp;

        // 2. Sort by Guru Halaqah
        const guruA = String(a.guruHalaqah || '').trim();
        const guruB = String(b.guruHalaqah || '').trim();
        if (guruA !== guruB) return guruA.localeCompare(guruB);

        // 3. Sort by Ranking / Achievement % (descending: highest achievement first)
        const pctA = getStudentAchievementPct(a, curriculumRecords, selectedPeriod, selectedTargetType);
        const pctB = getStudentAchievementPct(b, curriculumRecords, selectedPeriod, selectedTargetType);
        if (pctA !== pctB) return pctB - pctA;

        return (a.nama || '').localeCompare(b.nama || '');
      });
    }

    return filtered.sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
  }, [students, selectedInst, selectedAsrama, selectedKelas, selectedStatus, selectedAngkatan, selectedGuruHalaqah, selectedGender, searchQuery, showDuplicatesOnly, isOrtu, ortuSantriIds, incompleteFilter, activeTab, curriculumRecords, selectedPeriod, selectedTargetType]);

  // Rank Map for Tahfidz (Rank within same Kelas & Lembaga)
  const studentRankMap = useMemo(() => {
    const map = new Map<string, number>();
    if (activeTab !== 'tahfidz') return map;

    const groups = new Map<string, any[]>();
    filteredStudents.forEach(s => {
      const key = `${s.tingkat || ''}|${s.kelas || ''}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(s);
    });

    groups.forEach((groupStudents) => {
      const sorted = [...groupStudents].sort((a, b) => {
        const pctA = getStudentAchievementPct(a, curriculumRecords, selectedPeriod, selectedTargetType);
        const pctB = getStudentAchievementPct(b, curriculumRecords, selectedPeriod, selectedTargetType);
        if (pctA !== pctB) return pctB - pctA;
        return (b.totalHafalan || 0) - (a.totalHafalan || 0);
      });

      sorted.forEach((st, idx) => {
        map.set(st.id, idx + 1);
      });
    });

    return map;
  }, [filteredStudents, activeTab, curriculumRecords, selectedPeriod, selectedTargetType]);

  // Institution stats — angka kartu = santri aktif yang sudah punya halaqah.
  // TKTA tidak memakai halaqah, jadi kartunya tetap menghitung santri aktif.
  const instStats = useMemo(() => {
    const activeStudents = students.filter(s => isStudentActive(s));
    const statsFor = (key: string) =>
      hitungStatistikSantri(activeStudents.filter(s => formatInstitution(s.tingkat || s.institution || '') === key));
    const tkta = statsFor('TKTA');
    const sdita = statsFor('SDITA');
    const smpita = statsFor('SMPITA');
    const smaita = statsFor('SMAITA');
    const mta = statsFor('MTA');
    const berhalaqah = [sdita, smpita, smaita, mta];
    return {
      total: berhalaqah.reduce((sum, s) => sum + s.terhalaqah, 0),
      totalBelum: berhalaqah.reduce((sum, s) => sum + s.belumTerhalaqah, 0),
      tkta: tkta.aktif,
      sdita: sdita.terhalaqah,
      sditaBelum: sdita.belumTerhalaqah,
      smpita: smpita.terhalaqah,
      smpitaBelum: smpita.belumTerhalaqah,
      smaita: smaita.terhalaqah,
      smaitaBelum: smaita.belumTerhalaqah,
      mta: mta.terhalaqah,
      mtaBelum: mta.belumTerhalaqah,
    };
  }, [students]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedKelas.length > 0) count++;
    if (selectedAsrama !== 'all') count++;
    if (selectedStatus !== 'Aktif') count++;
    if (selectedAngkatan !== 'all') count++;
    if (selectedGuruHalaqah !== 'all') count++;
    if (selectedGender !== 'all') count++;
    if (incompleteFilter !== 'none') count++;
    if (showDuplicatesOnly) count++;
    return count;
  }, [selectedKelas, selectedAsrama, selectedStatus, selectedAngkatan, selectedGuruHalaqah, selectedGender, incompleteFilter, showDuplicatesOnly]);

  const generateDynamicFileName = (extension: 'pdf' | 'csv' | 'xlsx', format?: 'lengkap' | 'ringkas') => {
    const parts: string[] = [];

    // 1. Base Name berdasarkan tab aktif
    if (activeTab === 'identity') {
      parts.push('Data_Identitas_Santri');
    } else if (activeTab === 'tahfidz') {
      parts.push('Rekap_Tahfizh_Santri');
    } else {
      parts.push('Kedisiplinan_Poin_Santri');
    }

    // 2. Format tag (jika ringkas)
    if (format === 'ringkas') {
      parts.push('Ringkas');
    }

    // 3. Filter Lembaga
    if (selectedInst && selectedInst !== 'all') {
      parts.push(selectedInst.replace(/\s+/g, '_'));
    }

    // 4. Filter Kelas
    if (selectedKelas && selectedKelas.length > 0) {
      if (selectedKelas.length === 1) {
        parts.push(`Kelas_${selectedKelas[0].replace(/\s+/g, '')}`);
      } else {
        parts.push(`Kelas_${selectedKelas.length}_Pilihan`);
      }
    }

    // 5. Filter Asrama
    if (selectedAsrama && selectedAsrama !== 'all') {
      const dormLabel = selectedAsrama === 'asrama_all' 
        ? 'Semua_Santri_Asrama' 
        : selectedAsrama === 'asrama_unassigned' 
          ? 'Asrama_Belum_Plot' 
          : selectedAsrama.replace(/\s+/g, '_');
      parts.push(dormLabel);
    }

    // 6. Filter Guru Halaqah (khususnya tab Tahfizh)
    if (selectedGuruHalaqah && selectedGuruHalaqah !== 'all') {
      parts.push(`Halaqah_${selectedGuruHalaqah.replace(/\s+/g, '_')}`);
    }

    // 7. Filter Status Santri
    if (selectedStatus && selectedStatus !== 'all' && selectedStatus !== 'Aktif') {
      parts.push(`Status_${selectedStatus}`);
    }

    // 8. Tahun Ajaran
    if (selectedAcademicYear === 'active') {
      parts.push('Aktif_2026-2027');
    } else {
      parts.push(`Arsip_${selectedAcademicYear.replace('_', '-')}`);
    }

    // 9. Timestamp Tanggal
    const dateStr = new Date().toISOString().split('T')[0];
    parts.push(dateStr);

    const cleanName = parts.join('_').replace(/[^a-zA-Z0-9_\-]/g, '');
    return `${cleanName}.${extension}`;
  };

  // Ekspor Excel (Ringkas atau Lengkap)
  const handleExportExcel = (format: 'lengkap' | 'ringkas' = 'ringkas') => {
    if (filteredStudents.length === 0) {
      toast({ title: 'Tidak ada data untuk diekspor', variant: 'destructive' });
      return;
    }

    try {
      const LEMBAGA_ORDER: Record<string, number> = { TKTA: 0, SDITA: 1, SMPITA: 2, SMAITA: 3, MTA: 4 };
      const kelasParts = (k: string) => {
        const m = (k || '').match(/(\d+)\s*([A-Za-z]*)/);
        return { num: m ? parseInt(m[1], 10) : 999, huruf: m ? m[2].toUpperCase() : '' };
      };
      const compareForReport = (a: any, b: any) => {
        const la = LEMBAGA_ORDER[(a.tingkat || '').toUpperCase()] ?? 9;
        const lb = LEMBAGA_ORDER[(b.tingkat || '').toUpperCase()] ?? 9;
        if (la !== lb) return la - lb;
        const ka = kelasParts(a.kelas);
        const kb = kelasParts(b.kelas);
        if (ka.num !== kb.num) return ka.num - kb.num;
        if (ka.huruf !== kb.huruf) return ka.huruf < kb.huruf ? -1 : 1;
        return (a.nama || '').localeCompare(b.nama || '', 'id');
      };
      const sortedStudents = [...filteredStudents].sort(compareForReport);

      // Selalu format data angka pengenal (NISN, NIK, NIS, No HP) sebagai text cell type ('s') dan format '@'
      // agar Excel tidak mengubahnya menjadi notasi ilmiah (tanda '+') atau menghilangkan angka 0 di depan
      const textCell = (val: any) => ({
        t: 's' as const,
        v: val !== undefined && val !== null ? String(val) : '',
        z: '@'
      });

      const isRingkas = format === 'ringkas';
      let headers: string[] = [];
      let rows: any[][] = [];
      let sheetName = 'Data Santri';

      if (activeTab === 'identity') {
        if (isRingkas) {
          sheetName = 'Identitas Ringkas';
          headers = ['No', 'ID Santri', 'NIS', 'NISN', 'Nama Santri', 'Kelas', 'Lembaga'];
          rows = sortedStudents.map((s, i) => [
            i + 1,
            textCell(s.id_santri || s.nis || ''),
            textCell(s.nis || ''),
            textCell(s.nisn || ''),
            textCell(s.nama || ''),
            textCell(s.kelas || ''),
            textCell(s.tingkat || '')
          ]);
        } else {
          sheetName = 'Identitas Lengkap';
          headers = ['No', 'ID Santri', 'NIS', 'NISN', 'NIK', 'Nama Santri', 'Kelas', 'Lembaga', 'JK', 'Tempat Lahir', 'Tanggal Lahir', 'Alamat', 'Nama Ayah', 'Nama Ibu', 'HP Ortu', 'Status'];
          rows = sortedStudents.map((s, i) => [
            i + 1,
            textCell(s.id_santri || ''),
            textCell(s.nis || ''),
            textCell(s.nisn || ''),
            textCell(s.nik || ''),
            textCell(s.nama || ''),
            textCell(s.kelas || ''),
            textCell(s.tingkat || ''),
            textCell(s.jenisKelamin === 'L' ? 'Laki-laki' : s.jenisKelamin === 'P' ? 'Perempuan' : s.jenisKelamin || ''),
            textCell(s.tempatLahir || ''),
            textCell(s.tanggalLahir || ''),
            textCell(s.alamat || ''),
            textCell(s.namaAyah || ''),
            textCell(s.namaIbu || ''),
            textCell(s.hpOrtu || ''),
            textCell(s.status || 'Aktif')
          ]);
        }
      } else if (activeTab === 'tahfidz') {
        if (isRingkas) {
          sheetName = 'Tahfizh Ringkas';
          headers = ['No', 'ID Santri', 'NIS', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Hafalan Aktual (Juz)'];
          rows = filteredStudents.map((s, i) => [
            i + 1,
            textCell(s.id_santri || s.nis || ''),
            textCell(s.nis || ''),
            textCell(s.nama || ''),
            textCell(s.kelas || ''),
            textCell(s.tingkat || ''),
            textCell(s.guruHalaqah || ''),
            Number(Number(s.totalHafalan || 0).toFixed(2))
          ]);
        } else {
          sheetName = 'Rekap Tahfizh';
          headers = ['No', 'ID Santri', 'NIS', 'NISN', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Hafalan Aktual (Juz)', 'Target Kurikulum (Juz)', 'Ketercapaian (%)', 'Peringkat', 'Status'];
          rows = filteredStudents.map((s, i) => {
            const target = getStudentTargetJuz(s, curriculumRecords, selectedPeriod, selectedTargetType);
            const pct = getStudentAchievementPct(s, curriculumRecords, selectedPeriod, selectedTargetType);
            let capaian = s.totalHafalan || 0;
            if (selectedTargetType === 'Kelas') {
              const prevTarget = getStudentPreviousCumulativeTarget(s, curriculumRecords, selectedPeriod);
              capaian = Math.max(0, (s.totalHafalan || 0) - prevTarget);
            }
            const isTerlampaui = pct >= 100;
            const status = isTerlampaui ? 'Terlampaui' : 'Tidak Tercapai';
            const rank = studentRankMap.get(s.id) || '-';
            return [
              i + 1,
              textCell(s.id_santri || ''),
              textCell(s.nis || ''),
              textCell(s.nisn || ''),
              textCell(s.nama || ''),
              textCell(s.kelas || ''),
              textCell(s.tingkat || ''),
              textCell(s.guruHalaqah || ''),
              Number(Number(capaian).toFixed(2)),
              Number(target) || target,
              Number(pct) || pct,
              textCell(rank !== '-' ? 'Rank #' + rank : '-'),
              textCell(status)
            ];
          });
        }
      } else {
        if (isRingkas) {
          sheetName = 'Kedisiplinan Ringkas';
          headers = ['No', 'ID Santri', 'NIS', 'Nama Santri', 'Kelas', 'Lembaga', 'Poin Pelanggaran'];
          rows = filteredStudents.map((s, i) => [
            i + 1,
            textCell(s.id_santri || s.nis || ''),
            textCell(s.nis || ''),
            textCell(s.nama || ''),
            textCell(s.kelas || ''),
            textCell(s.tingkat || ''),
            Number(s.points || 0)
          ]);
        } else {
          sheetName = 'Kedisiplinan Santri';
          headers = ['No', 'ID Santri', 'NIS', 'NISN', 'Nama Santri', 'Kelas', 'Lembaga', 'Poin Pelanggaran', 'Status'];
          rows = filteredStudents.map((s, i) => [
            i + 1,
            textCell(s.id_santri || ''),
            textCell(s.nis || ''),
            textCell(s.nisn || ''),
            textCell(s.nama || ''),
            textCell(s.kelas || ''),
            textCell(s.tingkat || ''),
            Number(s.points || 0),
            textCell(s.status || 'Aktif')
          ]);
        }
      }

      const aoa = [headers, ...rows];
      const worksheet = XLSX.utils.aoa_to_sheet(aoa);

      // Auto fit lebar kolom
      const colWidths = headers.map((h, colIdx) => {
        let maxLen = h.length;
        rows.forEach(row => {
          const cell = row[colIdx];
          const val = typeof cell === 'object' && cell !== null && 'v' in cell ? String(cell.v) : String(cell ?? '');
          if (val.length > maxLen) maxLen = val.length;
        });
        return { wch: Math.min(Math.max(maxLen + 3, 10), 45) };
      });
      worksheet['!cols'] = colWidths;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

      const fileName = generateDynamicFileName('xlsx', format);
      XLSX.writeFile(workbook, fileName);
      toast({ title: 'Berhasil mengekspor Excel (' + fileName + ')', variant: 'success' });
    } catch (error) {
      console.error(error);
      toast({ title: 'Gagal mengekspor file Excel', variant: 'destructive' });
    }
  };

  const handleExportCSV = () => {
    if (filteredStudents.length === 0) {
      toast({ title: 'Tidak ada data', variant: 'destructive' });
      return;
    }

    const clean = (val: any) => '"' + String(val || '').replace(/"/g, '""') + '"';
    // Format cell angka pengenal sebagai formula string ="..." agar Excel tidak mengubahnya jadi notasi ilmiah tanda '+'
    const cleanNum = (val: any) => {
      const s = String(val || '').trim();
      if (!s) return '""';
      return '="' + s.replace(/"/g, '""') + '"';
    };

    let headers = "";
    if (activeTab === 'identity') {
      headers = "No,ID Santri,NIS,NISN,NIK,Nama Santri,Kelas,Lembaga,JK,Tempat Lahir,Tanggal Lahir,Alamat,Nama Ayah,Nama Ibu,HP Ortu,Status\n";
    } else if (activeTab === 'tahfidz') {
      headers = "No,ID Santri,NIS,Nama Santri,Kelas,Lembaga,Guru Halaqah,Total Hafalan,Target Juz\n";
    } else {
      headers = "No,ID Santri,NIS,Nama Santri,Kelas,Lembaga,Poin Pelanggaran,Status\n";
    }

    let csvContent = headers;
    filteredStudents.forEach((s, i) => {
      if (activeTab === 'identity') {
        csvContent += (i + 1) + ',' + cleanNum(s.id_santri) + ',' + cleanNum(s.nis) + ',' + cleanNum(s.nisn) + ',' + cleanNum(s.nik) + ',' + clean(s.nama) + ',' + clean(s.kelas) + ',' + clean(s.tingkat) + ',' + clean(s.jenisKelamin) + ',' + clean(s.tempatLahir) + ',' + clean(s.tanggalLahir) + ',' + clean(s.alamat) + ',' + clean(s.namaAyah) + ',' + clean(s.namaIbu) + ',' + cleanNum(s.hpOrtu) + ',' + clean(s.status || 'Aktif') + '\n';
      } else if (activeTab === 'tahfidz') {
        csvContent += (i + 1) + ',' + cleanNum(s.id_santri) + ',' + cleanNum(s.nis) + ',' + clean(s.nama) + ',' + clean(s.kelas) + ',' + clean(s.tingkat) + ',' + clean(s.guruHalaqah) + ',' + clean(Number(s.totalHafalan || 0).toFixed(2)) + ',' + getStudentTargetJuz(s, curriculumRecords, selectedPeriod, selectedTargetType) + '\n';
      } else {
        csvContent += (i + 1) + ',' + cleanNum(s.id_santri) + ',' + cleanNum(s.nis) + ',' + clean(s.nama) + ',' + clean(s.kelas) + ',' + clean(s.tingkat) + ',' + clean(s.points) + ',' + clean(s.status || 'Aktif') + '\n';
      }
    });
    
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const blob = new Blob([bom, csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", generateDynamicFileName('csv'));
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download template lengkap — semua field database, cocok untuk re-import/sinkronisasi (.xlsx)
  const handleDownloadTemplate = (mode: 'template' | 'data' = 'data') => {
    try {
      // Header sesuai persis field di database RTDB
      const HEADERS = [
        'id_santri', 'nis', 'nisn', 'nik',
        'nama', 'nama_arab',
        'jenisKelamin',
        'tempatLahir', 'tempat_lahir_arab', 'tanggalLahir',
        'kelas', 'tingkat', 'institution',
        'namaHalaqah', 'guruHalaqah',
        'dormitory', 'angkatan', 'sekolahAsal',
        'namaAyah', 'nama_ayah_arab', 'namaIbu', 'hpOrtu',
        'alamat',
        'status', 'totalHafalan', 'targetJuz', 'points',
      ];

      const stringFields = new Set(['id_santri', 'nis', 'nisn', 'nik', 'hpOrtu', 'angkatan']);

      const rows: any[][] = [];
      if (mode === 'data') {
        const sourceList = filteredStudents.length > 0 ? filteredStudents : students;
        sourceList.forEach((s: any) => {
          const row = HEADERS.map(h => {
            const val = s[h] ?? '';
            if (stringFields.has(h)) {
              return { t: 's' as const, v: String(val), z: '@' };
            }
            if (typeof val === 'number') return val;
            return { t: 's' as const, v: String(val), z: '@' };
          });
          rows.push(row);
        });
      }

      const aoa = [HEADERS, ...rows];
      const ws = XLSX.utils.aoa_to_sheet(aoa);

      const colWidths = HEADERS.map(h => ({ wch: Math.max(h.length + 3, 14) }));
      ws['!cols'] = colWidths;

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, mode === 'template' ? 'Template' : 'DataSantri');

      const now = new Date();
      const dateStr = now.getFullYear() + String(now.getMonth()+1).padStart(2,'0') + String(now.getDate()).padStart(2,'0');
      const fileName = mode === 'template'
        ? 'template_data_santri_' + dateStr + '.xlsx'
        : 'data_santri_lengkap_' + dateStr + '.xlsx';
      XLSX.writeFile(wb, fileName);
      toast({ title: 'Berhasil mengunduh ' + fileName, variant: 'success' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal mengunduh file', variant: 'destructive' });
    }
  };


  const handleExportPDF = (format: 'lengkap' | 'ringkas' = 'lengkap') => {
    if (filteredStudents.length === 0) {
      toast({ title: 'Tidak ada data untuk dicetak', variant: 'destructive' });
      return;
    }

    try {
      const isRingkas = format === 'ringkas';
      const doc = new jsPDF({ orientation: isRingkas ? 'portrait' : 'landscape' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const totalPagesExp = '{total_pages_count_string}';

      const addHeaderFooter = (d: any) => {
        const currentPage = (doc.internal as any).getNumberOfPages();
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text('Pondok Pesantren IC At-Tauhid Babel • Master Database Santri', 14, 10);
        doc.setDrawColor(241, 245, 249);
        doc.line(14, 12, pageWidth - 14, 12);
        let footerText = `Halaman ${currentPage}`;
        if (typeof (doc as any).putTotalPages === 'function') {
          footerText += ` dari ${totalPagesExp}`;
        }
        doc.text(footerText, pageWidth - 14 - doc.getTextWidth(footerText), pageHeight - 10);
        doc.text(`Dicetak pada: ${new Date().toLocaleDateString('id-ID')}`, 14, pageHeight - 10);
      };

      let title = '';
      let headers: string[][] = [];
      let rows: any[][] = [];
      let themeColor = [16, 185, 129];
      let boldColumnIndex = 3;

      if (activeTab === 'identity') {
        const LEMBAGA_ORDER: Record<string, number> = { TKTA: 0, SDITA: 1, SMPITA: 2, SMAITA: 3, MTA: 4 };
        const kelasParts = (k: string) => {
          const m = (k || '').match(/(\d+)\s*([A-Za-z]*)/);
          return { num: m ? parseInt(m[1], 10) : 999, huruf: m ? m[2].toUpperCase() : '' };
        };
        const compareForReport = (a: any, b: any) => {
          const la = LEMBAGA_ORDER[(a.tingkat || '').toUpperCase()] ?? 9;
          const lb = LEMBAGA_ORDER[(b.tingkat || '').toUpperCase()] ?? 9;
          if (la !== lb) return la - lb;
          const ka = kelasParts(a.kelas);
          const kb = kelasParts(b.kelas);
          if (ka.num !== kb.num) return ka.num - kb.num;
          if (ka.huruf !== kb.huruf) return ka.huruf < kb.huruf ? -1 : 1;
          return (a.nama || '').localeCompare(b.nama || '', 'id');
        };
        const sortedStudents = [...filteredStudents].sort(compareForReport);
        if (isRingkas) {
          title = 'LAPORAN IDENTITAS SANTRI (RINGKAS)';
          headers = [['No', 'ID Santri', 'NISN', 'Nama Santri', 'Kelas', 'Lembaga']];
          rows = sortedStudents.map((s, i) => {
            const isMTA = (s.tingkat || '').toUpperCase().includes('MTA');
            const idVal = isMTA ? (s.nis || '-') : (s.nisn || s.nis || '-');
            return [String(i + 1), s.id_santri || s.nis || '-', idVal, s.nama || '-', s.kelas || '-', s.tingkat || '-'];
          });
          boldColumnIndex = 3;
        } else {
          title = 'LAPORAN DATA IDENTITAS MASTER SANTRI';
          headers = [['No', 'ID Santri', 'NIS', 'NISN', 'Nama Santri', 'Kelas', 'Lembaga', 'JK', 'Wali / Orang Tua', 'HP Wali', 'Status']];
          rows = sortedStudents.map((s, i) => [
            String(i + 1), s.id_santri || '-', s.nis || '-', s.nisn || '-', s.nama || '-', s.kelas || '-', s.tingkat || '-',
            s.jenisKelamin === 'L' ? 'Laki-laki' : s.jenisKelamin === 'P' ? 'Perempuan' : s.jenisKelamin || '-',
            s.namaAyah || s.namaIbu || '-', s.hpOrtu || '-', s.status || 'Aktif'
          ]);
        }
        themeColor = [6, 95, 70];
      } else if (activeTab === 'tahfidz') {
        if (isRingkas) {
          title = 'LAPORAN RINGKASAN HAFALAN SANTRI';
          headers = [['No', 'Nama Santri', 'Kelas', 'Guru Halaqah', 'Hafalan Aktual']];
          rows = filteredStudents.map((s, i) => [String(i + 1), s.nama || '-', s.kelas || '-', s.guruHalaqah || '-', `${Number(s.totalHafalan || 0).toFixed(2)} Juz`]);
          boldColumnIndex = 1;
        } else {
          title = 'LAPORAN REKAPITULASI TAHFIDZ SANTRI';
          headers = [['No', 'NIS / NISN', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Hafalan Aktual', 'Target Kurikulum', 'Ketercapaian', 'Peringkat', 'Status']];
          rows = filteredStudents.map((s, i) => {
            const target = getStudentTargetJuz(s, curriculumRecords, selectedPeriod, selectedTargetType);
            const pct = getStudentAchievementPct(s, curriculumRecords, selectedPeriod, selectedTargetType);
            
            // Show either period-specific progress or cumulative total progress in reports
            let capaian = s.totalHafalan || 0;
            if (selectedTargetType === 'Kelas') {
              const prevTarget = getStudentPreviousCumulativeTarget(s, curriculumRecords, selectedPeriod);
              capaian = Math.max(0, (s.totalHafalan || 0) - prevTarget);
            }
            const isTerlampaui = pct >= 100;
            const status = isTerlampaui ? 'Terlampaui' : 'Tidak Tercapai';
            const rank = studentRankMap.get(s.id) || '-';
            const isMTA = (s.tingkat || '').toUpperCase().includes('MTA');
            const idVal = isMTA ? (s.nis || '-') : (s.nisn || s.nis || '-');
            return [
              String(i + 1), idVal, s.nama || '-', s.kelas || '-', s.tingkat || '-',
              s.guruHalaqah || '-', `${Number(capaian).toFixed(2)} Juz`, `${target} Juz`, `${pct}%`, `Rank #${rank}`, status
            ];
          });
        }
        themeColor = [79, 70, 229];
      } else {
        if (isRingkas) {
          title = 'LAPORAN RINGKASAN KEDISIPLINAN SANTRI';
          headers = [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Poin Pelanggaran']];
          rows = filteredStudents.map((s, i) => [String(i + 1), s.nama || '-', s.kelas || '-', s.tingkat || '-', `${s.points || 0} Poin`]);
          boldColumnIndex = 1;
        } else {
          title = 'LAPORAN KEDISIPLINAN & POIN PELANGGARAN SANTRI';
          headers = [['No', 'NIS / NISN', 'Nama Santri', 'Kelas', 'Lembaga', 'Poin Pelanggaran', 'Status']];
          rows = filteredStudents.map((s, i) => {
            const isMTA = (s.tingkat || '').toUpperCase().includes('MTA');
            const idVal = isMTA ? (s.nis || '-') : (s.nisn || s.nis || '-');
            return [
              String(i + 1), idVal, s.nama || '-', s.kelas || '-', s.tingkat || '-',
              `${s.points || 0} Poin`, s.status || 'Aktif'
            ];
          });
        }
        themeColor = [225, 29, 72];
      }

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(isRingkas ? 14 : 16);
      doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
      doc.text(title, 14, 22);

      const asramaFilterLabel = selectedAsrama === 'all' ? 'Semua' : selectedAsrama === 'asrama_all' ? 'Semua Santri Asrama' : selectedAsrama === 'asrama_unassigned' ? 'Belum Ditentukan Kamar' : selectedAsrama;
      let filterText = `Tahun Ajaran: ${selectedAcademicYear === 'active' ? '2026/2027 (Aktif)' : selectedAcademicYear.replace('_', '/')}  •  Lembaga: ${selectedInst === 'all' ? 'Semua' : selectedInst}  •  Kelas: ${selectedKelas.length === 0 ? 'Semua' : selectedKelas.join(', ')}  •  Asrama: ${asramaFilterLabel}  •  Status: ${selectedStatus === 'all' ? 'Semua' : selectedStatus}  •  Guru Halaqah: ${selectedGuruHalaqah === 'all' ? 'Semua' : selectedGuruHalaqah}`;
      if (activeTab === 'tahfidz') {
        filterText += `  •  Periode: ${selectedPeriod}  •  Target: ${selectedTargetType}`;
      }
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(filterText, 14, 27);
      doc.setDrawColor(220, 225, 230);
      doc.line(14, 30, pageWidth - 14, 30);

      (doc as any).autoTable({
        startY: 34,
        head: headers,
        body: rows,
        theme: 'striped',
        headStyles: { fillColor: themeColor, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: 50 },
        columnStyles: { [boldColumnIndex]: { fontStyle: 'bold' } },
        margin: { top: 15, bottom: 15 }
      });

      const pagesCount = (doc.internal as any).getNumberOfPages();
      for (let i = 1; i <= pagesCount; i++) {
        doc.setPage(i);
        addHeaderFooter({});
      }
      if (typeof (doc as any).putTotalPages === 'function') {
        doc.putTotalPages(totalPagesExp);
      }
      const pdfFileName = generateDynamicFileName('pdf', format);
      doc.save(pdfFileName);
      toast({ title: `Berhasil mencetak PDF (${pdfFileName})`, variant: 'success' });
    } catch (error) {
      console.error(error);
      toast({ title: 'Gagal mengekspor PDF', variant: 'destructive' });
    }
  };

  if (loading) return (
    <div className="p-6 space-y-4">
      <Skeleton className="h-32 w-full rounded-3xl" />
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-96 w-full rounded-3xl" />
    </div>
  );

  return (
    <div className="w-full px-3 md:px-6 py-4 md:py-6 space-y-4 max-w-[1800px] mx-auto">

      {/* ===== HEADER ===== */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.history.back()}
            className="w-9 h-9 rounded-full bg-card border border-border text-muted-foreground flex items-center justify-center hover:bg-muted/50 shadow-sm transition-all shrink-0"
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-foreground leading-tight tracking-tight">
              {isOrtu ? 'Data Santri' : 'Master Hub Santri'}
            </h1>
            <p className="text-muted-foreground text-xs mt-0.5 hidden sm:block">
              {isOrtu ? 'Informasi anak Anda. Hubungi admin jika ada yang perlu diperbaiki.' : 'Pusat data identitas, tahfidz, dan kedisiplinan seluruh santri.'}
            </p>
          </div>
        </div>

        {!isOrtu && (
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={selectedAcademicYear} onValueChange={setSelectedAcademicYear}>
              <SelectTrigger className="h-9 w-[180px] bg-card border-border rounded-xl font-bold text-xs shadow-sm">
                <span className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${selectedAcademicYear === 'active' ? 'bg-primary animate-pulse' : 'bg-slate-400'}`}></span>
                  <SelectValue placeholder="Pilih Tahun Ajaran" />
                </span>
              </SelectTrigger>
              <SelectContent className="rounded-xl font-semibold">
                <SelectItem value="active" className="text-xs">TA 2026/2027 (Aktif)</SelectItem>
                <SelectItem value="2025_2026" className="text-xs">TA 2025/2026 (Arsip)</SelectItem>
              </SelectContent>
            </Select>

            {selectedAcademicYear === 'active' && canAddOrDelete && (
              <Button
                onClick={() => navigate('/add-student')}
                className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-xs shadow-sm px-3 gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" /> Tambah
              </Button>
            )}

            {selectedAcademicYear === 'active' && canAddOrDelete && (
              <Button
                onClick={() => {
                  setSyncHijrahType('nis_only');
                  setIsSyncHijrahOpen(true);
                }}
                variant="outline"
                className="h-9 rounded-xl font-bold text-xs border-info/30 text-info bg-info/10 hover:bg-info/10 px-3 gap-1.5 shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5 text-info" /> Sinkron NIS Hijrah
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-9 rounded-xl font-semibold text-xs border-border bg-card px-3 gap-1.5 hover:bg-muted/50">
                  <Download className="w-3.5 h-3.5 text-primary" /> Ekspor
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl shadow-xl">
                <DropdownMenuItem onClick={() => handleExportExcel('ringkas')} className="text-xs font-semibold cursor-pointer gap-2">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-primary" /> Ekspor Excel (Ringkas)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportExcel('lengkap')} className="text-xs font-semibold cursor-pointer gap-2">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-primary" /> Ekspor Excel (Lengkap)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportPDF('ringkas')} className="text-xs font-semibold cursor-pointer gap-2">
                  <FileText className="h-3.5 w-3.5 text-primary" /> Cetak PDF (Ringkas)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportPDF('lengkap')} className="text-xs font-semibold cursor-pointer gap-2">
                  <FileText className="h-3.5 w-3.5 text-info" /> Cetak PDF (Lengkap)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportCSV} className="text-xs font-semibold cursor-pointer gap-2 text-muted-foreground">
                  <Download className="h-3.5 w-3.5 text-muted-foreground" /> Ekspor File CSV
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleBulkGenerateIdSantri} disabled={isGeneratingId} className="text-xs font-bold cursor-pointer gap-2 text-primary hover:text-primary/80 hover:bg-primary/10">
                  <Sparkles className="h-3.5 w-3.5 text-primary" /> Sinkronisasi / Generate ID Santri
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleDownloadTemplate('data')} className="text-xs font-semibold cursor-pointer gap-2">
                  <Download className="h-3.5 w-3.5 text-info" /> Download Data Lengkap (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownloadTemplate('template')} className="text-xs font-semibold cursor-pointer gap-2">
                  <FileText className="h-3.5 w-3.5 text-amber-800 dark:text-warning" /> Download Template Kosong (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => generateBiodataSantriPDF(undefined, true)} className="text-xs font-semibold cursor-pointer gap-2">
                  <Printer className="h-3.5 w-3.5 text-info" /> Cetak Format Biodata (Blangko Titik-titik)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* ===== ARCHIVE BANNER ===== */}
      {selectedAcademicYear !== 'active' && (
        <div className="bg-warning/10 border border-warning/30 text-amber-800 dark:text-warning px-4 py-3 rounded-2xl text-xs flex items-start gap-2.5 shadow-sm">
          <Info className="w-4 h-4 text-amber-800 dark:text-warning shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Mode Arsip:</span> Anda melihat data historis <strong>TA {selectedAcademicYear.replace('_', '/')}</strong> — bersifat <strong>Read-Only</strong>.
          </div>
        </div>
      )}

      {/* ===== STATS CARDS (non-ortu) ===== */}
      {!isOrtu && (
        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-2.5 ${canSeeTkta ? 'lg:grid-cols-6' : 'lg:grid-cols-5'}`}>
          {/* Total */}
          <div
            onClick={() => setSelectedInst('all')}
            className={`relative overflow-hidden rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group ${
              selectedInst === 'all'
                ? 'border-primary bg-primary/10 dark:bg-primary/10 ring-2 ring-primary/20 shadow-xs'
                : 'border-border/80 bg-card hover:border-primary/30 hover:shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-tight text-primary dark:text-primary uppercase">Semua Santri</span>
              <span className={`w-2 h-2 rounded-full ${selectedInst === 'all' ? 'bg-primary' : 'bg-transparent'}`} />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight">{instStats.total}</span>
              <span className="text-[10px] font-semibold text-muted-foreground">santri terhalaqah</span>
            </div>
            {instStats.totalBelum > 0 && (
              <p className="mt-0.5 text-[9px] font-semibold text-amber-700 dark:text-warning">{instStats.totalBelum} belum terplot</p>
            )}
            <Users className={`absolute right-2.5 bottom-2.5 w-7 h-7 transition-opacity ${selectedInst === 'all' ? 'text-primary opacity-20' : 'text-slate-300 opacity-15'}`} />
          </div>

          {/* TKTA — hanya untuk staf TKTA & admin */}
          {canSeeTkta && (
            <div
              onClick={() => setSelectedInst(selectedInst === 'TKTA' ? 'all' : 'TKTA')}
              className={`relative overflow-hidden rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group ${
                selectedInst === 'TKTA'
                  ? 'border-pink-500 bg-pink-500/10 dark:bg-pink-500/10 ring-2 ring-pink-500/20 shadow-xs'
                  : 'border-border/80 bg-card hover:border-pink-500/30 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-tight text-pink-600 dark:text-pink-400 uppercase">TKTA</span>
                <span className={`w-2 h-2 rounded-full ${selectedInst === 'TKTA' ? 'bg-pink-500' : 'bg-transparent'}`} />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-foreground tracking-tight">{instStats.tkta}</span>
                <span className="text-[10px] font-semibold text-muted-foreground">santri aktif</span>
              </div>
              <School className={`absolute right-2.5 bottom-2.5 w-7 h-7 transition-opacity ${selectedInst === 'TKTA' ? 'text-pink-500 opacity-20' : 'text-slate-300 opacity-15'}`} />
            </div>
          )}

          {/* SDITA */}
          <div
            onClick={() => setSelectedInst(selectedInst === 'SDITA' ? 'all' : 'SDITA')}
            className={`relative overflow-hidden rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group ${
              selectedInst === 'SDITA'
                ? 'border-warning bg-warning/10 dark:bg-warning/10 ring-2 ring-warning/20 shadow-xs'
                : 'border-border/80 bg-card hover:border-warning/30 hover:shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-tight text-amber-800 dark:text-warning uppercase">SDITA</span>
              <span className={`w-2 h-2 rounded-full ${selectedInst === 'SDITA' ? 'bg-warning' : 'bg-transparent'}`} />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight">{instStats.sdita}</span>
              <span className="text-[10px] font-semibold text-muted-foreground">santri terhalaqah</span>
            </div>
            {instStats.sditaBelum > 0 && (
              <p className="mt-0.5 text-[9px] font-semibold text-amber-700 dark:text-warning">{instStats.sditaBelum} belum terplot</p>
            )}
            <GraduationCap className={`absolute right-2.5 bottom-2.5 w-7 h-7 transition-opacity ${selectedInst === 'SDITA' ? 'text-amber-800 dark:text-warning opacity-20' : 'text-slate-300 opacity-15'}`} />
          </div>

          {/* SMPITA */}
          <div
            onClick={() => setSelectedInst(selectedInst === 'SMPITA' ? 'all' : 'SMPITA')}
            className={`relative overflow-hidden rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group ${
              selectedInst === 'SMPITA'
                ? 'border-info bg-info/10 dark:bg-info/10 ring-2 ring-info/20 shadow-xs'
                : 'border-border/80 bg-card hover:border-info/30 hover:shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-tight text-info dark:text-info uppercase">SMPITA</span>
              <span className={`w-2 h-2 rounded-full ${selectedInst === 'SMPITA' ? 'bg-info' : 'bg-transparent'}`} />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight">{instStats.smpita}</span>
              <span className="text-[10px] font-semibold text-muted-foreground">santri terhalaqah</span>
            </div>
            {instStats.smpitaBelum > 0 && (
              <p className="mt-0.5 text-[9px] font-semibold text-amber-700 dark:text-warning">{instStats.smpitaBelum} belum terplot</p>
            )}
            <BookOpen className={`absolute right-2.5 bottom-2.5 w-7 h-7 transition-opacity ${selectedInst === 'SMPITA' ? 'text-info opacity-20' : 'text-slate-300 opacity-15'}`} />
          </div>

          {/* SMAITA */}
          <div
            onClick={() => setSelectedInst(selectedInst === 'SMAITA' ? 'all' : 'SMAITA')}
            className={`relative overflow-hidden rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group ${
              selectedInst === 'SMAITA'
                ? 'border-destructive bg-destructive/10 dark:bg-destructive/10 ring-2 ring-destructive/20 shadow-xs'
                : 'border-border/80 bg-card hover:border-destructive/30 hover:shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-tight text-destructive dark:text-red-300 uppercase">SMAITA</span>
              <span className={`w-2 h-2 rounded-full ${selectedInst === 'SMAITA' ? 'bg-destructive' : 'bg-transparent'}`} />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight">{instStats.smaita}</span>
              <span className="text-[10px] font-semibold text-muted-foreground">santri terhalaqah</span>
            </div>
            {instStats.smaitaBelum > 0 && (
              <p className="mt-0.5 text-[9px] font-semibold text-amber-700 dark:text-warning">{instStats.smaitaBelum} belum terplot</p>
            )}
            <Star className={`absolute right-2.5 bottom-2.5 w-7 h-7 transition-opacity ${selectedInst === 'SMAITA' ? 'text-destructive dark:text-red-300 opacity-20' : 'text-slate-300 opacity-15'}`} />
          </div>

          {/* MTA */}
          <div
            onClick={() => setSelectedInst(selectedInst === 'MTA' ? 'all' : 'MTA')}
            className={`relative overflow-hidden rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group ${
              selectedInst === 'MTA'
                ? 'border-info bg-info/10 dark:bg-info/10 ring-2 ring-info/20 shadow-xs'
                : 'border-border/80 bg-card hover:border-info/30 hover:shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-tight text-info dark:text-info uppercase">MTA</span>
              <span className={`w-2 h-2 rounded-full ${selectedInst === 'MTA' ? 'bg-info' : 'bg-transparent'}`} />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight">{instStats.mta}</span>
              <span className="text-[10px] font-semibold text-muted-foreground">santri terhalaqah</span>
            </div>
            {instStats.mtaBelum > 0 && (
              <p className="mt-0.5 text-[9px] font-semibold text-amber-700 dark:text-warning">{instStats.mtaBelum} belum terplot</p>
            )}
            <BookMoonIcon className={`absolute right-2.5 bottom-2.5 w-7 h-7 transition-opacity ${selectedInst === 'MTA' ? 'text-info opacity-20' : 'text-slate-300 opacity-15'}`} />
          </div>
        </div>
      )}

      {/* ===== MAIN CARD ===== */}
      <Tabs defaultValue="identity" onValueChange={(val) => setActiveTab(val as DatabaseTab)} className="space-y-0">
        <div className="bg-card rounded-2xl md:rounded-3xl border border-border shadow-sm overflow-hidden">

          {/* Toolbar */}
          {!isOrtu && (
            <div className="p-3.5 md:p-4 border-b border-border space-y-3 bg-muted/50">
              {/* Tab Switcher + View + Search */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                {/* Data Tabs */}
                <TabsList className="w-full sm:w-auto shrink-0">
                  <TabsTrigger value="identity">
                    <Database className="w-3.5 h-3.5" /> Induk
                  </TabsTrigger>
                  <TabsTrigger value="tahfidz" className="data-[state=active]:bg-info data-[state=active]:text-info-foreground">
                    <BookOpen className="w-3.5 h-3.5" /> Tahfidz
                  </TabsTrigger>
                  <TabsTrigger value="discipline" className="data-[state=active]:bg-destructive data-[state=active]:text-destructive-foreground">
                    <ShieldAlert className="w-3.5 h-3.5" /> Disiplin
                  </TabsTrigger>
                  <TabsTrigger value="promotion" className="data-[state=active]:bg-info data-[state=active]:text-info-foreground">
                    <GraduationCap className="w-3.5 h-3.5" /> Promosi
                  </TabsTrigger>
                </TabsList>

                {activeTab !== 'promotion' && (
                  <div className="flex flex-wrap items-center gap-2 flex-1 max-w-full justify-end">
                    {/* Period & Target Type Selects (Only for Tahfidz tab) */}
                    {activeTab === 'tahfidz' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Select value={selectedPeriod} onValueChange={(val: any) => setSelectedPeriod(val)}>
                          <SelectTrigger className="h-9 w-24 bg-card rounded-xl text-xs font-bold border-border shadow-xs focus:ring-0">
                            <SelectValue placeholder="Periode" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl">
                            <SelectItem value="PTS 1">PTS 1</SelectItem>
                            <SelectItem value="PAS 1">PAS 1</SelectItem>
                            <SelectItem value="PTS 2">PTS 2</SelectItem>
                            <SelectItem value="PAS 2">PAS 2</SelectItem>
                          </SelectContent>
                        </Select>

                        <Select value={selectedTargetType} onValueChange={(val: any) => setSelectedTargetType(val)}>
                          <SelectTrigger className="h-9 w-32 bg-card rounded-xl text-xs font-bold border-border shadow-xs focus:ring-0">
                            <SelectValue placeholder="Tipe Target" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl">
                            <SelectItem value="Sekolah">Target Sekolah</SelectItem>
                            <SelectItem value="Kelas">Target Kelas</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {/* Search — hidden on tahfidz (shown on its own row below) */}
                    {activeTab !== 'tahfidz' && (
                      <div className="relative flex-1 min-w-[200px] w-full sm:w-auto max-w-lg">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <Input
                          placeholder="Cari nama, NIS, NISN, wali, halaqah..."
                          value={localSearchQuery}
                          onChange={(e) => setLocalSearchQuery(e.target.value)}
                          className="pl-9 h-9 bg-card border-border rounded-xl text-xs shadow-xs focus:ring-2 focus:ring-primary/20 focus:border-primary w-full"
                          autoComplete="off"
                        />
                        {localSearchQuery && (
                          <button
                            onClick={() => setLocalSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground text-xs font-bold bg-muted/60 hover:bg-muted rounded-full w-4 h-4 flex items-center justify-center transition-colors"
                          >✕</button>
                        )}
                      </div>
                    )}

                    {/* View Toggle */}
                    <div className="bg-card border border-border/90 p-0.5 rounded-xl flex items-center h-9 shrink-0 shadow-xs">
                      <button
                        onClick={() => setViewMode('table')}
                        className={`h-8 px-2.5 rounded-lg flex items-center gap-1 text-xs font-bold transition-all ${viewMode === 'table' ? 'bg-foreground text-background shadow-xs' : 'text-muted-foreground hover:text-muted-foreground'}`}
                        title="Tampilan Tabel"
                      >
                        <List className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Tabel</span>
                      </button>
                      <button
                        onClick={() => setViewMode('card')}
                        className={`h-8 px-2.5 rounded-lg flex items-center gap-1 text-xs font-bold transition-all ${viewMode === 'card' ? 'bg-foreground text-background shadow-xs' : 'text-muted-foreground hover:text-muted-foreground'}`}
                        title="Tampilan Kartu"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Kartu</span>
                      </button>
                    </div>

                    {/* Filter Toggle Button */}
                    <Button
                      variant="outline"
                      onClick={() => setShowFilters(!showFilters)}
                      className={`h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-bold transition-all shadow-xs ${showFilters ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground' : 'bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Filter</span>
                      {activeFiltersCount > 0 && (
                        <span className={`rounded-full w-4 h-4 flex items-center justify-center text-[9px] font-black ml-0.5 ${showFilters ? 'bg-card text-primary' : 'bg-primary text-primary-foreground'}`}>
                          {activeFiltersCount}
                        </span>
                      )}
                    </Button>
                  </div>
                )}
              </div>

              {/* Dedicated search row for Tahfidz tab — full width, clearly visible */}
              {activeTab === 'tahfidz' && (
                <div className="relative w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-info pointer-events-none" />
                  <Input
                    placeholder="Cari nama santri, NIS, NISN, guru halaqah..."
                    value={localSearchQuery}
                    onChange={(e) => setLocalSearchQuery(e.target.value)}
                    className="pl-9 h-9 bg-card border-info/30 rounded-xl text-xs shadow-xs focus:ring-2 focus:ring-info/20 focus:border-info w-full"
                    autoComplete="off"
                  />
                  {localSearchQuery && (
                    <button
                      onClick={() => setLocalSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground text-xs font-bold bg-muted/60 hover:bg-muted rounded-full w-4 h-4 flex items-center justify-center transition-colors"
                    >✕</button>
                  )}
                </div>
              )}

              {activeTab !== 'promotion' && (
                <div className="space-y-2.5">
                  {/* Advanced Filters Panel */}
                  {showFilters && (
                    <div className="border border-border bg-card shadow-sm rounded-2xl p-4 transition-all duration-200 space-y-3.5">
                      <div className="flex items-center justify-between pb-2.5 border-b border-border">
                        <div className="flex items-center gap-2">
                          <SlidersHorizontal className="w-4 h-4 text-primary" />
                          <span className="text-xs font-bold text-foreground">Filter Data Santri</span>
                        </div>
                        {activeFiltersCount > 0 && (
                          <button
                            onClick={() => {
                              setSelectedKelas([]);
                              setSelectedStatus('Aktif');
                              setSelectedAngkatan('all');
                              setSelectedAsrama('all');
                              setSelectedGuruHalaqah('all');
                              setSelectedGender('all');
                              setIncompleteFilter('none');
                              setShowDuplicatesOnly(false);
                            }}
                            className="text-[11px] font-bold text-destructive dark:text-red-300 hover:text-destructive/80 transition-colors"
                          >
                            Reset Semua Filter
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        
                        {/* Kelas filter */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Kelas</label>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" className={`h-9 w-full bg-muted/50 hover:bg-card rounded-xl text-xs justify-between font-semibold border-border shadow-none ${selectedKelas.length > 0 ? 'border-primary/30 bg-primary/10 text-primary font-bold' : ''}`}>
                                <span className="truncate">
                                  {selectedKelas.length === 0 ? 'Semua Kelas' : selectedKelas.length === 1 ? `Kelas ${selectedKelas[0]}` : `${selectedKelas.length} Kelas`}
                                </span>
                                <span className="ml-1 opacity-50 text-[10px]">▼</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="rounded-xl max-h-60 overflow-y-auto w-48 shadow-xl">
                              <DropdownMenuItem
                                onClick={(e) => { e.preventDefault(); setSelectedKelas([]); }}
                                className="text-xs font-bold text-muted-foreground pl-8 relative flex items-center cursor-pointer"
                              >
                                <div className={`absolute left-2.5 w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${selectedKelas.length === 0 ? 'bg-primary border-primary text-primary-foreground' : 'border-border bg-card'}`}>
                                  {selectedKelas.length === 0 && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </div>
                                Semua Kelas
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {availableKelas.map(k => {
                                const isChecked = selectedKelas.includes(k);
                                return (
                                  <DropdownMenuItem
                                    key={k}
                                    onClick={(e) => {
                                       e.preventDefault();
                                      if (isChecked) setSelectedKelas(prev => prev.filter(item => item !== k));
                                      else setSelectedKelas(prev => [...prev, k]);
                                    }}
                                    className="text-xs pl-8 relative flex items-center cursor-pointer"
                                  >
                                    <div className={`absolute left-2.5 w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${isChecked ? 'bg-primary border-primary text-primary-foreground' : 'border-border bg-card'}`}>
                                      {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                    </div>
                                    {k}
                                  </DropdownMenuItem>
                                );
                              })}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>

                        {/* Jenis Kelamin */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Jenis Kelamin</label>
                          <Select value={selectedGender} onValueChange={setSelectedGender}>
                            <SelectTrigger className={`h-9 w-full bg-muted/50 hover:bg-card rounded-xl text-xs font-semibold border-border shadow-none focus:ring-0 ${selectedGender !== 'all' ? 'border-info/30 bg-info/10 text-info font-bold' : ''}`}>
                              <SelectValue placeholder="Jenis Kelamin" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="all">Semua Gender</SelectItem>
                              <SelectItem value="L">Laki-laki (L)</SelectItem>
                              <SelectItem value="P">Perempuan (P)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Asrama */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Asrama</label>
                          <Select value={selectedAsrama} onValueChange={setSelectedAsrama}>
                            <SelectTrigger className={`h-9 w-full bg-muted/50 hover:bg-card rounded-xl text-xs font-semibold border-border shadow-none focus:ring-0 ${selectedAsrama !== 'all' ? 'border-info/30 bg-info/10 text-info font-bold' : ''}`}>
                              <SelectValue placeholder="Asrama" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="all">Semua (Asrama & Non-Asrama)</SelectItem>
                              <SelectItem value="asrama_all">🏢 Semua Santri Asrama</SelectItem>
                              <SelectItem value="Non Asrama">🏠 Non Asrama (Pulang-Pergi)</SelectItem>
                              <SelectItem value="asrama_unassigned">⏳ Asrama (Belum Ditentukan Kamar)</SelectItem>
                              <div className="my-1 border-t border-border dark:border-border" />
                              <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Gedung / Kamar Asrama</div>
                              {dormitoryOptions.filter(d => d !== 'Non Asrama').map(dorm => (
                                <SelectItem key={dorm} value={dorm}>{dorm}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Status */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Status</label>
                          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                            <SelectTrigger className={`h-9 w-full bg-muted/50 hover:bg-card rounded-xl text-xs font-semibold border-border shadow-none focus:ring-0 ${selectedStatus !== 'all' && selectedStatus !== 'Aktif' ? 'border-info/30 bg-info/10 text-info font-bold' : ''}`}>
                              <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="all">Semua Status</SelectItem>
                              <SelectItem value="Aktif">🟢 Aktif</SelectItem>
                              <SelectItem value="Calon">🟡 Calon Santri Baru</SelectItem>
                              <SelectItem value="Keluar">🔴 Keluar / Pindah</SelectItem>
                              <SelectItem value="Lulus">🎓 Lulus / Alumni</SelectItem>
                              <SelectItem value="Non-Aktif">⚪ Non-Aktif Lainnya</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Angkatan */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Angkatan</label>
                          <Select value={selectedAngkatan} onValueChange={setSelectedAngkatan}>
                            <SelectTrigger className={`h-9 w-full bg-muted/50 hover:bg-card rounded-xl text-xs font-semibold border-border shadow-none focus:ring-0 ${selectedAngkatan !== 'all' ? 'border-info/30 bg-info/10 text-info font-bold' : ''}`}>
                              <SelectValue placeholder="Angkatan" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="all">Semua Angkatan</SelectItem>
                              {availableAngkatan.map(ang => {
                                const isYear = parseInt(ang, 10) >= 1000;
                                const label = !isYear && selectedInst === 'all'
                                  ? `MTA - Angkatan ${ang}`
                                  : `Angkatan ${ang}`;
                                return (
                                  <SelectItem key={ang} value={ang}>{label}</SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Guru Halaqah */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Guru Halaqah</label>
                          <Select 
                            value={isHalaqahTeacher ? (displayName || 'all') : selectedGuruHalaqah} 
                            onValueChange={setSelectedGuruHalaqah}
                            disabled={isHalaqahTeacher}
                          >
                            <SelectTrigger className={`h-9 w-full bg-muted/50 hover:bg-card rounded-xl text-xs font-semibold border-border shadow-none focus:ring-0 ${(isHalaqahTeacher || selectedGuruHalaqah !== 'all') ? 'border-warning/30 bg-warning/10 text-amber-800 dark:text-warning font-bold' : ''}`}>
                              <SelectValue placeholder="Guru Halaqah" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="all">Semua Guru Halaqah</SelectItem>
                              {guruHalaqahOptions && guruHalaqahOptions.map(guru => (
                                <SelectItem key={guru} value={guru}>{guru}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Kelengkapan Data */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Kelengkapan Data</label>
                          <Select value={incompleteFilter} onValueChange={(val: any) => setIncompleteFilter(val)}>
                            <SelectTrigger className={`h-9 w-full rounded-xl font-semibold text-xs shadow-none focus:ring-0 ${incompleteFilter !== 'none' ? 'bg-destructive/10 border-destructive/30 text-destructive dark:text-red-300 font-bold' : 'bg-muted/50 hover:bg-card border-border'}`}>
                              <div className="flex items-center gap-1.5">
                                <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0 text-muted-foreground" />
                                <SelectValue placeholder="Kelengkapan Data" />
                              </div>
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-none shadow-2xl">
                              <SelectItem value="none" className="font-semibold text-muted-foreground text-xs">Semua Data</SelectItem>
                              <SelectItem value="all" className="font-bold text-destructive dark:text-red-300 text-xs">⚠️ Semua Bolong</SelectItem>
                              <SelectItem value="nis" className="font-bold text-amber-800 dark:text-warning text-xs">🆕 NIS Kosong</SelectItem>
                              <SelectItem value="nisn" className="font-bold text-amber-800 dark:text-warning text-xs">🎓 NISN Kosong</SelectItem>
                              <SelectItem value="nik" className="font-bold text-amber-800 dark:text-warning text-xs">📋 NIK Kosong</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Duplikat */}
                        {!isHalaqahTeacher && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Pendeteksi Duplikat</label>
                            <Button
                              variant={showDuplicatesOnly ? "destructive" : "outline"}
                              size="sm"
                              onClick={() => setShowDuplicatesOnly(!showDuplicatesOnly)}
                              className={`rounded-xl font-bold text-xs gap-1.5 h-9 w-full shadow-none ${showDuplicatesOnly ? 'shadow-xs font-extrabold' : 'bg-muted/50 hover:bg-card border-border'}`}
                            >
                              <Users className="w-3.5 h-3.5" /> {showDuplicatesOnly ? 'Tampilkan Semua' : 'Cek Duplikat'}
                            </Button>
                          </div>
                        )}

                      </div>
                    </div>
                  )}

                  {/* Active Filter Tags */}
                  {activeFiltersCount > 0 && (
                    <div className="flex flex-wrap gap-1.5 items-center py-1">
                      <span className="text-[11px] text-muted-foreground font-semibold mr-0.5">Filter aktif:</span>
                      
                      {selectedKelas.length > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/30">
                          Kelas: {selectedKelas.length === 1 ? selectedKelas[0] : `${selectedKelas.length} Kelas`}
                          <button onClick={() => setSelectedKelas([])} className="hover:text-primary/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}

                      {selectedGender !== 'all' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info/10 text-info border border-info/30">
                          Gender: {selectedGender === 'L' ? 'Laki-laki' : 'Perempuan'}
                          <button onClick={() => setSelectedGender('all')} className="hover:text-info/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}

                      {selectedAsrama !== 'all' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info/10 text-info border border-info/30">
                          Asrama: {selectedAsrama === 'asrama_all' ? 'Semua Santri Asrama' : selectedAsrama === 'asrama_unassigned' ? 'Belum Ditentukan Kamar' : selectedAsrama}
                          <button onClick={() => setSelectedAsrama('all')} className="hover:text-info/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}

                      {selectedStatus !== 'Aktif' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info/10 text-info border border-info/30">
                          Status: {selectedStatus}
                          <button onClick={() => setSelectedStatus('Aktif')} className="hover:text-info/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}

                      {selectedAngkatan !== 'all' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info/10 text-info border border-info/30">
                          Angkatan: {parseInt(selectedAngkatan, 10) < 1000 && selectedInst === 'all' ? `MTA ${selectedAngkatan}` : selectedAngkatan}
                          <button onClick={() => setSelectedAngkatan('all')} className="hover:text-info/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}

                      {selectedGuruHalaqah !== 'all' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-warning/10 text-amber-800 dark:text-warning border border-warning/30">
                          Halaqah: {selectedGuruHalaqah}
                          <button onClick={() => setSelectedGuruHalaqah('all')} className="hover:text-amber-800 dark:text-warning/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}

                      {incompleteFilter !== 'none' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-destructive/10 text-destructive dark:text-red-300 border border-destructive/30">
                          Data: {incompleteFilter === 'all' ? 'Semua Bolong' : `${incompleteFilter.toUpperCase()} Kosong`}
                          <button onClick={() => setIncompleteFilter('none')} className="hover:text-destructive/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}

                      {showDuplicatesOnly && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-destructive/10 text-destructive dark:text-red-300 border border-destructive/30">
                          Hanya Duplikat
                          <button onClick={() => setShowDuplicatesOnly(false)} className="hover:text-destructive/80 font-bold ml-0.5 text-[10px]">✕</button>
                        </span>
                      )}
                      
                      <button
                        onClick={() => {
                          setSelectedKelas([]);
                          setSelectedStatus('Aktif');
                          setSelectedAngkatan('all');
                          setSelectedAsrama('all');
                          setSelectedGuruHalaqah('all');
                          setSelectedGender('all');
                          setIncompleteFilter('none');
                          setShowDuplicatesOnly(false);
                          setLocalSearchQuery('');
                        }}
                        className="text-[11px] font-bold text-destructive dark:text-red-300 hover:text-destructive/80 underline underline-offset-2 ml-1 transition-colors"
                      >
                        Reset Filter
                      </button>
                    </div>
                  )}

                  {/* Result count */}
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] text-muted-foreground font-medium">
                      Menampilkan <span className="font-bold text-muted-foreground">{Math.min(filteredStudents.length, displayLimit)}</span> dari <span className="font-bold text-foreground">{filteredStudents.length}</span> santri
                      {searchQuery && <span className="text-primary"> untuk "{searchQuery}"</span>}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}


          {/* Table / Card content */}
          {activeTab !== 'promotion' ? (
            <div className="relative">
            {viewMode === 'table' ? (
              <ScrollArea className="w-full h-[calc(100vh-300px)] min-h-[350px]">
                <div className="min-w-max">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50 border-b border-border">
                        {!isOrtu && selectedAcademicYear === 'active' && canAddOrDelete && (
                          <TableHead className="w-9 px-2 text-center sticky top-0 bg-muted/95 z-10">
                            <Checkbox
                              checked={filteredStudents.length > 0 && selectedIds.size === filteredStudents.length}
                              onCheckedChange={(c) => {
                                if (c) setSelectedIds(new Set(filteredStudents.map(s => s.id)));
                                else setSelectedIds(new Set());
                              }}
                            />
                          </TableHead>
                        )}
                        <TableHead className="font-extrabold w-10 text-muted-foreground text-[10px] uppercase tracking-tight sticky top-0 bg-muted/95 z-10 px-2 text-center">No</TableHead>
                        <TableHead className="font-extrabold min-w-[180px] text-muted-foreground text-[10px] uppercase tracking-tight sticky top-0 bg-muted/95 z-10 px-3">Nama Santri</TableHead>
                        <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">
                          NIS / ID / NISN
                        </TableHead>

                        {activeTab === 'identity' && (
                          <>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2 text-center">JK</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2 text-center">Kelas</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Lembaga</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Status Asrama</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Kontak Ortu (WA)</TableHead>
                          </>
                        )}
                        {activeTab === 'tahfidz' && (
                          <>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Kelas</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Lembaga</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 min-w-[150px] px-2">Guru Halaqah</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2 text-center">Hafalan</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2 text-center">Target</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2 text-center">Peringkat</TableHead>
                          </>
                        )}
                        {activeTab === 'discipline' && (
                          <>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Kelas</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Lembaga</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2 text-center">Poin</TableHead>
                            <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky top-0 bg-muted/95 z-10 px-2">Keterangan</TableHead>
                          </>
                        )}
                        <TableHead className="font-extrabold text-muted-foreground text-[10px] uppercase sticky right-0 top-0 bg-muted/90 z-20 shadow-[-4px_0_8px_rgba(0,0,0,0.04)] px-3 text-right">Aksi & Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.length > 0 ? (
                        filteredStudents.slice(0, displayLimit).map((s, i) => {
                          const instColor = getInstColor(s.tingkat || '');
                          return (
                            <TableRow key={s.id} className="hover:bg-muted/50 transition-colors border-border/60 group">
                              {!isOrtu && selectedAcademicYear === 'active' && canAddOrDelete && (
                                <TableCell className="px-2 text-center">
                                  <Checkbox
                                    checked={selectedIds.has(s.id)}
                                    onCheckedChange={(c) => {
                                      const next = new Set(selectedIds);
                                      if (c) next.add(s.id); else next.delete(s.id);
                                      setSelectedIds(next);
                                    }}
                                  />
                                </TableCell>
                              )}
                              <TableCell className="text-muted-foreground font-mono text-[10px] px-2 text-center">{i + 1}</TableCell>
                              <TableCell className="px-3">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    onClick={() => navigate(`/students/${s.id}`)}
                                    className="font-bold text-foreground hover:text-primary/80 hover:underline text-left transition-all text-xs"
                                    title="Klik untuk Lihat Profil Santri"
                                  >
                                    {s.nama}
                                  </button>
                                  {s.status && s.status.toLowerCase().trim() !== 'aktif' && (
                                    <span className="px-1.5 py-0.2 bg-warning/10 text-amber-800 dark:text-warning text-[9px] font-black rounded uppercase tracking-wider">
                                      {s.status}
                                    </span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="font-mono text-[10px] text-muted-foreground dark:text-foreground px-2">
                                <div className="flex flex-col gap-0.5">
                                  {s.nis ? (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-info/10 text-info dark:bg-info/10 dark:text-info font-bold border border-info/30 w-fit text-[10px] shadow-2xs" title="Nomor Induk Santri (NIS Resmi)">
                                      NIS: {s.nis}
                                    </span>
                                  ) : (
                                    <span className="text-[9px] text-amber-800 dark:text-warning italic">Belum ada NIS</span>
                                  )}
                                  {s.id_santri && (
                                    <span className="text-[9px] text-primary dark:text-primary font-semibold" title="ID Santri SiPAKSa (Internal)">ID: {s.id_santri}</span>
                                  )}
                                  {s.nisn && (
                                    <span className="text-[9px] text-muted-foreground font-medium">NISN: {s.nisn}</span>
                                  )}
                                </div>
                              </TableCell>

                              {activeTab === 'identity' && (
                                <>
                                  <TableCell className="text-center px-1">
                                    <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${s.jenisKelamin === 'P' ? 'bg-info/10 text-info dark:bg-info/10 dark:text-info' : 'bg-info/10 text-info dark:bg-info/10 dark:text-info'}`}>
                                      {s.jenisKelamin || '-'}
                                    </span>
                                  </TableCell>
                                  <TableCell className="font-semibold text-foreground dark:text-foreground text-center text-xs px-2">{s.kelas || '-'}</TableCell>
                                  <TableCell className="px-2">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${instColor.badge}`}>{s.tingkat || '-'}</span>
                                  </TableCell>
                                  <TableCell className="px-2">
                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-medium ${s.dormitory?.toLowerCase().includes('non') ? 'bg-muted text-muted-foreground dark:bg-muted dark:text-muted-foreground' : 'bg-info/10 text-info border border-info/30 dark:bg-info/10 dark:text-info'}`}>
                                      {s.dormitory || 'Non Asrama'}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-[11px] text-primary font-bold px-2">
                                    {s.hpOrtu ? (
                                      <div className="flex flex-col gap-1">
                                        {s.hpOrtu.split(/[\/,\;]/).map((num, idx) => {
                                          const cleanNum = num.trim().replace(/[\s\-\(\)\+]/g, '').replace(/^0/, '62').replace(/^62/, '62');
                                          if (!cleanNum || cleanNum.length < 9) return null;
                                          return (
                                            <a key={idx} href={`https://wa.me/${cleanNum}`} target="_blank" rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 text-primary hover:text-primary/80 hover:underline"
                                              title={`Chat WA: ${num.trim()}`}
                                            >
                                              <svg viewBox="0 0 24 24" className="w-3 h-3 fill-primary shrink-0" xmlns="http://www.w3.org/2000/svg"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
                                              {num.trim()}
                                            </a>
                                          );
                                        })}
                                      </div>
                                    ) : '-'}
                                  </TableCell>
                                </>
                              )}

                              {activeTab === 'tahfidz' && (
                                <>
                                  <TableCell className="text-xs font-semibold text-foreground px-2">{s.kelas || '-'}</TableCell>
                                  <TableCell className="px-2"><span className={`px-2 py-0.5 rounded text-[10px] font-bold ${instColor.badge}`}>{s.tingkat || '-'}</span></TableCell>
                                  <TableCell className="text-xs italic text-muted-foreground px-2">{s.guruHalaqah || '-'}</TableCell>
                                  <TableCell className="text-center font-bold text-info text-sm px-2">{(Number(s.totalHafalan || 0)).toFixed(2)} Juz</TableCell>
                                  <TableCell className="text-center font-bold text-muted-foreground text-sm px-2">
                                    {getStudentTargetJuz(s, curriculumRecords, selectedPeriod, selectedTargetType)} Juz
                                  </TableCell>
                                  <TableCell className="text-center px-2">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-warning/10 text-amber-800 dark:text-warning border border-warning/30 shadow-xs">
                                      Rank #{studentRankMap.get(s.id) || '-'}
                                    </span>
                                  </TableCell>
                                </>
                              )}

                              {activeTab === 'discipline' && (
                                <>
                                  <TableCell className="text-xs font-semibold text-foreground px-2">{s.kelas || '-'}</TableCell>
                                  <TableCell className="px-2"><span className={`px-2 py-0.5 rounded text-[10px] font-bold ${instColor.badge}`}>{s.tingkat || '-'}</span></TableCell>
                                  <TableCell className="text-center px-2">
                                    <span className={`px-2 py-1 rounded-full text-xs font-black ${Number(s.points || 0) > 20 ? 'bg-destructive/10 text-destructive dark:text-red-300' : 'bg-primary/10 text-primary'}`}>
                                      {s.points || 0}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-xs text-muted-foreground px-2">Normal</TableCell>
                                </>
                              )}

                              <TableCell className="sticky right-0 bg-card/95 backdrop-blur-sm z-10 shadow-[-4px_0_8px_rgba(0,0,0,0.04)] px-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap mr-1 ${
                                    s.status?.toLowerCase() === 'keluar' ? 'bg-destructive/10 text-destructive dark:text-red-300 border border-destructive/30' :
                                    s.status?.toLowerCase() === 'non-aktif' ? 'bg-muted/50 text-foreground border border-border' :
                                    s.status?.toLowerCase() === 'lulus' ? 'bg-info/10 text-info border border-info/30' :
                                    s.status?.toLowerCase() === 'calon' ? 'bg-warning/10 text-amber-800 dark:text-warning border border-warning/30 font-extrabold' :
                                    'bg-primary/10 text-primary border border-primary/30'
                                  }`}>
                                    {s.status || 'Aktif'}
                                  </span>
                                  {canEdit && (
                                    <button
                                      onClick={() => handleEditClick(s)}
                                      className="p-1.5 text-muted-foreground hover:text-info/80 hover:bg-info/10 rounded-lg transition-all"
                                      title="Edit Data Santri (Modal Edit)"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    onClick={() => navigate(`/students/${s.id}`)}
                                    className="p-1.5 text-muted-foreground hover:text-primary/80 hover:bg-primary/10 rounded-lg transition-all"
                                    title="Lihat Detail Profil Santri"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => generateKeteranganDiriPDF(s, {
                                      kepalaSekolah: pilihNamaKepalaSekolah(authorizedStaffList, s.tingkat),
                                    })}
                                    className="p-1.5 text-muted-foreground hover:text-info/80 hover:bg-info/10 rounded-lg transition-all"
                                    title="Cetak Keterangan Tentang Diri"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </button>
                                  {selectedAcademicYear === 'active' && canAddOrDelete && (
                                    <button
                                      onClick={async () => {
                                        const ok = await confirm({
                                          title: `Hapus data santri ${s.nama}?`,
                                          description: 'Data santri yang dihapus tidak dapat dikembalikan.',
                                          confirmLabel: 'Hapus',
                                          tone: 'danger',
                                        });
                                        if (ok) handleDeleteStudent(s.id);
                                      }}
                                      className="p-1.5 text-muted-foreground hover:text-destructive/80 hover:bg-destructive/10 rounded-lg transition-all"
                                      title="Hapus Santri"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={20} className="text-center py-20 text-muted-foreground font-medium">
                            <div className="flex flex-col items-center gap-2">
                              <Search className="w-8 h-8 text-slate-300" />
                              <p>Tidak ada data santri ditemukan.</p>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
                {filteredStudents.length > displayLimit && (
                  <div className="flex justify-center py-4 bg-muted/50 border-t border-border sticky left-0">
                    <Button
                      variant="outline"
                      onClick={() => setDisplayLimit(prev => prev + 50)}
                      className="h-8 rounded-xl font-bold text-xs text-primary border-primary/30 hover:bg-primary/10"
                    >
                      Tampilkan Lebih Banyak ({filteredStudents.length - displayLimit} santri tersembunyi)
                    </Button>
                  </div>
                )}
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
            ) : (
              // === CARD VIEW ===
              <ScrollArea className="w-full h-[calc(100vh-300px)] min-h-[350px]">
                {!isOrtu && selectedAcademicYear === 'active' && canAddOrDelete && filteredStudents.length > 0 && (
                  <div className="flex items-center gap-2.5 px-4 py-2.5 bg-muted/50 border-b border-border sticky top-0 z-20 backdrop-blur-md">
                    <Checkbox
                      checked={selectedIds.size === filteredStudents.length}
                      onCheckedChange={(c) => {
                        if (c) setSelectedIds(new Set(filteredStudents.map(s => s.id)));
                        else setSelectedIds(new Set());
                      }}
                      id="select-all-cards"
                      className="rounded border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary w-4 h-4 shrink-0"
                    />
                    <label htmlFor="select-all-cards" className="text-xs font-bold text-muted-foreground cursor-pointer select-none">
                      Pilih Semua ({filteredStudents.length} Santri)
                    </label>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-3">
                  {filteredStudents.length > 0 ? (
                    filteredStudents.slice(0, displayLimit).map((s) => {
                      const initials = (s.nama || '').split(' ').slice(0, 2).map((word: string) => word[0] || '').join('').toUpperCase();
                      const initialColor = getInitialColor(s.nama || '');
                      const instColor = getInstColor(s.tingkat || '');
                      const isNonAktif = (s.status || '').toLowerCase() === 'non-aktif';
                      const isLulus = (s.status || '').toLowerCase() === 'lulus';
                      
                      return (
                        <div
                          key={s.id}
                          className="bg-card rounded-2xl border border-border shadow-sm hover:shadow-md transition-all overflow-hidden group relative flex flex-col h-full p-4"
                        >
                          {/* Selection checkbox */}
                          {!isOrtu && selectedAcademicYear === 'active' && canAddOrDelete && (
                            <div className="absolute top-4 left-4 z-10">
                              <Checkbox
                                checked={selectedIds.has(s.id)}
                                onCheckedChange={(c) => {
                                  const next = new Set(selectedIds);
                                  if (c) next.add(s.id); else next.delete(s.id);
                                  setSelectedIds(next);
                                }}
                                className="rounded border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary shrink-0 w-3.5 h-3.5 shadow-sm"
                              />
                            </div>
                          )}

                          {/* Card Top: Name + Class Badge */}
                          <div className={`pt-0.5 pb-2 ${!isOrtu && selectedAcademicYear === 'active' && canAddOrDelete ? 'pl-7' : ''} flex items-start justify-between gap-3`}>
                            <button
                              onClick={() => navigate(`/students/${s.id}`)}
                              className="font-bold text-foreground hover:text-primary/80 hover:underline text-sm md:text-[15px] text-left leading-snug block transition-all"
                              title="Lihat Detail Profil Santri"
                            >
                              {s.nama}
                            </button>
                            <span className="bg-destructive text-white font-black text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 shadow-sm leading-none mt-0.5">
                              {s.kelas || '-'}
                            </span>
                          </div>

                          {/* Card Body */}
                          <div className="pb-2 space-y-1.5 text-[11px] flex-1 flex flex-col">
                            <div className="h-px bg-muted my-1" />
                            
                            {activeTab === 'identity' && (
                              <>
                                <div className="flex flex-col gap-0.5 text-muted-foreground">
                                  <div className="flex items-center gap-2 font-mono">
                                    <CreditCard className="w-3.5 h-3.5 text-info shrink-0" />
                                    <span className="font-bold text-info text-xs">NIS: {s.nis || <span className="text-amber-800 dark:text-warning font-normal italic">-</span>}</span>
                                    {s.id_santri && <span className="text-[10px] text-primary font-mono font-semibold">(ID: {s.id_santri})</span>}
                                  </div>
                                  {s.nisn && <span className="text-[9px] text-muted-foreground font-mono pl-5">NISN: {s.nisn}</span>}
                                </div>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <span>Wali: {s.namaAyah || s.namaIbu || '-'}</span>
                                </div>
                                {s.hpOrtu && (
                                  <div className="flex items-center gap-2 text-muted-foreground">
                                    <MessageCircle className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                    {s.hpOrtu.split(/[\/,\;]/).slice(0, 1).map((num, idx) => {
                                      const cleanNum = num.trim().replace(/[\s\-\(\)\+]/g, '').replace(/^0/, '62');
                                      if (!cleanNum || cleanNum.length < 9) return <span key={idx} className="text-muted-foreground">-</span>;
                                      return (
                                        <a key={idx} href={`https://wa.me/${cleanNum}`} target="_blank" rel="noopener noreferrer"
                                          className="font-bold text-primary hover:underline truncate"
                                        >{num.trim()}</a>
                                      );
                                    })}
                                  </div>
                                )}
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Info className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  {s.jenisKelamin && s.jenisKelamin !== '-' ? (
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${s.jenisKelamin === 'P' ? 'bg-info/10 text-info' : 'bg-info/10 text-info'}`}>
                                      {s.jenisKelamin === 'L' ? 'Laki-laki' : s.jenisKelamin === 'P' ? 'Perempuan' : s.jenisKelamin}
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-muted/50 text-muted-foreground border border-border/50">
                                      -
                                    </span>
                                  )}
                                </div>
                              </>
                            )}

                            {activeTab === 'tahfidz' && (
                              <>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <span>{s.guruHalaqah || '-'}</span>
                                </div>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <BookOpen className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <span>{(Number(s.totalHafalan || 0)).toFixed(2)} Juz</span>
                                </div>
                                {(() => {
                                  const target = getStudentTargetJuz(s, curriculumRecords, selectedPeriod, selectedTargetType);
                                  const pct = getStudentAchievementPct(s, curriculumRecords, selectedPeriod, selectedTargetType);
                                  const isTerlampaui = pct >= 100;
                                  return (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                      <TrendingUp className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                      <span className={`font-bold ${isTerlampaui ? 'text-primary' : 'text-muted-foreground'}`}>
                                        {pct}% · {isTerlampaui ? 'Terlampaui' : 'Tidak Tercapai'}
                                      </span>
                                    </div>
                                  );
                                })()}
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Trophy className="w-3.5 h-3.5 text-amber-800 dark:text-warning shrink-0" />
                                  <span className="font-bold text-amber-800 dark:text-warning">Rank #{studentRankMap.get(s.id) || '-'} di Kelas {s.kelas}</span>
                                </div>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Building2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <span>{s.tingkat || '-'}</span>
                                </div>
                              </>
                            )}

                            {activeTab === 'discipline' && (
                              <>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Building2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <span>{s.tingkat || '-'}</span>
                                </div>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <ShieldAlert className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${Number(s.points || 0) > 20 ? 'bg-destructive/10 text-destructive dark:text-red-300 border-destructive/30' : 'bg-primary/10 text-primary border-primary/30'}`}>
                                    {s.points || 0} Poin
                                  </span>
                                </div>
                              </>
                            )}

                            <div className="h-px bg-muted mt-auto pt-1" />

                            {/* Card Footer */}
                            <div className="flex items-center justify-between gap-2 pt-2">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                s.status?.toLowerCase() === 'keluar' ? 'bg-destructive/10 text-destructive dark:text-red-300 border-destructive/30' :
                                s.status?.toLowerCase() === 'non-aktif' ? 'bg-muted/50 text-foreground border-border' :
                                s.status?.toLowerCase() === 'lulus' ? 'bg-info/10 text-info border-info/30' :
                                s.status?.toLowerCase() === 'calon' ? 'bg-warning/10 text-amber-800 dark:text-warning border-warning/30 font-extrabold' :
                                'bg-primary/10 text-primary border-primary/30'
                              }`}>
                                {s.status || 'Aktif'}
                              </span>
                              <div className="flex items-center gap-2">
                                {canEdit && (
                                  <button
                                    onClick={() => handleEditClick(s)}
                                    className="bg-info/10 hover:bg-info/10 text-info font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 h-8 transition-all active:scale-95"
                                    title={selectedAcademicYear === 'active' ? 'Edit' : 'Lihat Detail'}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {selectedAcademicYear === 'active' && canAddOrDelete && (
                                  <button
                                    onClick={async () => {
                                      const ok = await confirm({
                                        title: `Hapus data santri ${s.nama}?`,
                                        description: 'Data santri yang dihapus tidak dapat dikembalikan.',
                                        confirmLabel: 'Hapus',
                                        tone: 'danger',
                                      });
                                      if (ok) handleDeleteStudent(s.id);
                                    }}
                                    className="bg-destructive/10 hover:bg-destructive/10 text-destructive dark:text-red-300 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 h-8 transition-all active:scale-95"
                                    title="Hapus"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Hapus</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="col-span-full text-center py-16 text-muted-foreground font-medium">
                      <Search className="w-10 h-10 mx-auto mb-2 text-slate-200" />
                      Tidak ada data santri ditemukan.
                    </div>
                  )}
                </div>
                {filteredStudents.length > displayLimit && (
                  <div className="flex justify-center pb-16 pt-4 border-t border-border">
                    <Button
                      variant="outline"
                      onClick={() => setDisplayLimit(prev => prev + 50)}
                      className="h-9 rounded-xl font-bold text-xs text-primary border-primary/30 hover:bg-primary/10"
                    >
                      Tampilkan Lebih Banyak ({filteredStudents.length - displayLimit} santri tersembunyi)
                    </Button>
                  </div>
                )}
              </ScrollArea>
            )}
            </div>
          ) : (
            <PromosiJenjangPage />
          )}
        </div>
      </Tabs>

      {/* ===== Dialogs ===== */}
      <EditStudentDialog
        isOpen={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        student={editingStudent}
        onSave={handleSaveEdit}
        onDelete={canAddOrDelete ? handleDeleteStudent : undefined}
        isSaving={isSaving}
        readOnly={selectedAcademicYear !== 'active'}
      />
      <Dialog open={isPromotionDialogOpen} onOpenChange={setIsPromotionDialogOpen}>
        <DialogContent className="sm:max-w-[560px] w-[95vw] flex flex-col rounded-3xl p-5 sm:p-6 bg-card border border-border shadow-2xl overflow-hidden" style={{maxHeight: '90vh'}}>
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-xl font-bold text-info flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-info" />
              Konfirmasi Kenaikan Kelas Massal
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              Menaikkan tingkat kelas untuk santri terpilih secara massal.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 flex flex-col gap-4 my-2 overflow-hidden">
            <div className="bg-info/10 border border-info/30 text-info p-3 rounded-2xl text-xs flex items-start gap-2.5">
              <Info className="w-4 h-4 text-info shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Informasi:</span> Santri kelas akhir (lulusan) disembunyikan secara otomatis dari daftar ini. Gunakan fitur "Promosi Jenjang" untuk memproses mereka.
              </div>
            </div>

            {promotionData.toPromote.length > 0 && (
              <div className="flex items-center gap-2.5 bg-card shadow-sm p-2.5 rounded-xl border border-info/30">
                <span className="text-[11px] font-bold text-info uppercase tracking-wider ml-1">Set Massal:</span>
                <input
                  type="text"
                  placeholder="mis. 1A"
                  value={bulkTargetKelas}
                  onChange={e => setBulkTargetKelas(e.target.value)}
                  className="bg-info/10 border border-info/30 text-info font-bold text-xs px-3 py-1.5 rounded-lg w-24 focus:outline-none focus:ring-2 focus:ring-info"
                />
                <Button
                  size="sm"
                  onClick={() => {
                    if(!bulkTargetKelas.trim()) return;
                    setPromotionData(prev => ({
                      toPromote: prev.toPromote.map(p => ({ ...p, newKelas: bulkTargetKelas.trim() }))
                    }));
                  }}
                  className="h-7 text-[11px] bg-info hover:bg-info/90 text-info-foreground font-bold rounded-lg px-4 shadow-sm border-0 transition-all active:scale-95 ml-auto"
                >
                  Terapkan ke Semua
                </Button>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto pr-3 rounded-xl">
              <div className="space-y-3">
                {promotionData.toPromote.length > 0 ? (
                  <div>
                    <p className="text-xs font-bold text-info mb-1.5 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5" /> Naik Kelas ({promotionData.toPromote.length} santri)
                    </p>
                    <div className="space-y-1.5 border border-info/30 rounded-2xl bg-info/10 p-2">
                      {promotionData.toPromote.map((item, idx) => (
                        <div key={item.studentId} className="flex items-center justify-between p-2 rounded-xl bg-card border border-info/30 shadow-sm text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-muted-foreground font-mono w-4 text-right">{idx + 1}</span>
                            <div className="min-w-0">
                              <span className="font-bold text-foreground block truncate">{item.nama}</span>
                              <span className="text-[9px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-semibold uppercase">{item.currentTingkat}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono font-bold text-sm">
                            <span className="bg-muted/50 text-muted-foreground px-2 py-0.5 rounded border border-border">{item.currentKelas || '-'}</span>
                            <span className="text-info">➔</span>
                            <input
                              type="text"
                              value={item.newKelas}
                              onChange={e => {
                                const val = e.target.value;
                                setPromotionData(prev => ({
                                  toPromote: prev.toPromote.map((p, i) =>
                                    i === idx ? { ...p, newKelas: val } : p
                                  )
                                }));
                              }}
                              className="bg-info/10 border border-info/30 text-info font-bold text-xs px-2 py-0.5 rounded w-16 text-center focus:outline-none focus:ring-2 focus:ring-info"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground text-xs py-8">Tidak ada santri yang dapat dinaikkan kelas.</p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="flex flex-row justify-end gap-2 pt-3 mt-1 border-t border-border">
            <Button variant="ghost" onClick={() => setIsPromotionDialogOpen(false)} className="rounded-xl font-semibold text-muted-foreground hover:bg-muted">
              Batal
            </Button>
            <Button
              onClick={handleConfirmPromotion}
              disabled={isPromotionSaving || promotionData.toPromote.length === 0}
              className="rounded-xl bg-info hover:bg-info/90 text-info-foreground font-semibold flex items-center gap-1 shadow-md shadow-info/10"
            >
              {isPromotionSaving ? 'Memproses...' : 'Ya, Proses Sekarang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== Dialog Atur Pembagian Kelas ===== */}
      <Dialog open={isKelasArrangeOpen} onOpenChange={setIsKelasArrangeOpen}>
        <DialogContent
          className="flex flex-col rounded-3xl p-5 sm:p-6 bg-card border border-border shadow-2xl overflow-hidden"
          style={{ maxWidth: '720px', width: '95vw', maxHeight: '92vh' }}
        >
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-xl font-bold text-info flex items-center gap-2">
              <Columns3 className="w-5 h-5 text-info" />
              Atur Pembagian Kelas
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              Pilih tingkat &amp; nomor kelas, lalu atur santri ke kelas A / B / C / D.
            </DialogDescription>
          </DialogHeader>

          {/* Filter: Tingkat + Angka Kelas */}
          <div className="shrink-0 flex flex-wrap gap-3 items-end bg-info/10 border border-info/30 rounded-2xl p-3">
            <div className="flex flex-col gap-1 min-w-[140px]">
              <label className="text-[10px] font-bold text-info uppercase tracking-wider">Tingkat</label>
              <Select value={arrangeTingkat} onValueChange={v => {
                setArrangeTingkat(v);
                let defaultBase = '1';
                if (v === 'SMPITA') defaultBase = '7';
                else if (v === 'SMAITA') defaultBase = '10';
                else defaultBase = '1';
                setArrangeBaseKelas(defaultBase);
                loadArrangeStudents(v, defaultBase);
              }}>
                <SelectTrigger className="h-9 rounded-xl text-xs font-bold border-info/30 bg-card focus:ring-info">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="SDITA">SDITA</SelectItem>
                  <SelectItem value="SMPITA">SMPITA</SelectItem>
                  <SelectItem value="SMAITA">SMAITA</SelectItem>
                  <SelectItem value="MTA">MTA</SelectItem>
                  <SelectItem value="CALON SD">CALON SD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1 min-w-[100px]">
              <label className="text-[10px] font-bold text-info uppercase tracking-wider">Nomor Kelas</label>
              <Select value={arrangeBaseKelas} onValueChange={v => { setArrangeBaseKelas(v); loadArrangeStudents(arrangeTingkat, v); }}>
                <SelectTrigger className="h-9 rounded-xl text-xs font-bold border-info/30 bg-card focus:ring-info">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {(() => {
                    let numbers = ['1','2','3','4','5','6','7','8','9','10','11','12'];
                    if (arrangeTingkat === 'SDITA') {
                      numbers = ['1','2','3','4','5','6'];
                    } else if (arrangeTingkat === 'SMPITA') {
                      numbers = ['7','8','9'];
                    } else if (arrangeTingkat === 'SMAITA') {
                      numbers = ['10','11','12'];
                    } else if (arrangeTingkat === 'MTA') {
                      numbers = ['1','2','3','4','5','6'];
                    }
                    
                    return (
                      <>
                        {numbers.map(n => {
                          const label = arrangeTingkat === 'MTA' ? `MTA ${n}` : `Kelas ${n}`;
                          return <SelectItem key={n} value={n}>{label}</SelectItem>;
                        })}
                        <SelectItem value="calon">Calon Santri</SelectItem>
                      </>
                    );
                  })()}
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              onClick={() => loadArrangeStudents(arrangeTingkat, arrangeBaseKelas)}
              className="h-9 px-4 rounded-xl bg-info hover:bg-info/90 text-info-foreground font-bold text-xs gap-1.5 shadow-sm border-0"
            >
              <Search className="w-3.5 h-3.5" /> Muat Santri
            </Button>
            {arrangeStudents.length > 0 && (
              <span className="text-xs text-info font-semibold ml-auto">
                {arrangeStudents.length} santri dimuat
              </span>
            )}
          </div>

          {/* Legend & Search */}
          {arrangeStudents.length > 0 && (() => {
            const subKelas = [...new Set(arrangeStudents.map(s => s.targetKelas))].sort();
            return (
              <div className="shrink-0 flex flex-col gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {subKelas.map(k => (
                    <span key={k} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-info/10 text-info border border-info/30">
                      {k}: {arrangeStudents.filter(s => s.targetKelas === k).length} santri
                    </span>
                  ))}
                  {arrangeStudents.filter(s => s.kelas !== s.targetKelas).length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-warning/10 text-amber-800 dark:text-warning border border-warning/30 ml-auto">
                      {arrangeStudents.filter(s => s.kelas !== s.targetKelas).length} perubahan
                    </span>
                  )}
                </div>
                
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Cari nama santri..."
                    value={arrangeSearchQuery}
                    onChange={e => setArrangeSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs rounded-xl border-border focus-visible:ring-info bg-card"
                  />
                </div>
              </div>
            );
          })()}

          {/* Student list */}
          <div className="flex-1 min-h-0 overflow-y-auto rounded-xl">
            {arrangeStudents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-slate-300">
                <Columns3 className="w-10 h-10 mb-2" />
                <p className="text-sm font-medium">Pilih tingkat &amp; kelas lalu klik "Muat Santri"</p>
              </div>
            ) : (() => {
              const filteredList = arrangeStudents.filter(s =>
                s.nama.toLowerCase().includes(arrangeSearchQuery.toLowerCase())
              );
              
              if (filteredList.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center h-40 text-slate-300">
                    <Search className="w-10 h-10 mb-2" />
                    <p className="text-sm font-medium">Tidak ada santri yang sesuai</p>
                  </div>
                );
              }

              return (
                <div className="space-y-1.5 p-1">
                  {filteredList.map((s, idx) => {
                    const changed = s.kelas !== s.targetKelas;
                    
                    // Determine button options based on level
                    const options: { label: string; value: string }[] = [];
                    if (arrangeTingkat === 'MTA') {
                      ['1','2','3','4','5','6'].forEach(n => {
                        options.push({ label: `MTA ${n}`, value: `MTA ${n}` });
                      });
                    } else {
                      const letters = ['A','B','C','D','E'];
                      let baseNum = arrangeBaseKelas;
                      if (baseNum === 'calon') {
                        if (arrangeTingkat === 'SDITA') baseNum = '1';
                        else if (arrangeTingkat === 'SMPITA') baseNum = '7';
                        else if (arrangeTingkat === 'SMAITA') baseNum = '10';
                        else baseNum = '1';
                      }
                      letters.forEach(l => {
                        options.push({ label: l, value: `${baseNum}${l}` });
                      });
                    }
                    
                    return (
                      <div
                        key={s.id}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border text-xs transition-all ${
                          changed
                            ? 'bg-warning/10 border-warning/30 shadow-sm'
                            : 'bg-card border-border hover:border-border'
                        }`}
                      >
                        <span className="text-slate-300 font-mono w-5 text-right shrink-0">{idx + 1}</span>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-foreground truncate">{s.nama}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            Kelas asal: <span className="font-bold text-muted-foreground">{s.kelas || '-'}</span>
                            {changed && <span className="text-amber-800 dark:text-warning font-bold ml-2">→ {s.targetKelas}</span>}
                          </div>
                        </div>
                        {/* Kelas selector buttons */}
                        <div className="flex gap-1 shrink-0 flex-wrap max-w-[220px] justify-end">
                          {options.map(opt => {
                            const isActive = s.targetKelas === opt.value;
                            return (
                              <button
                                key={opt.value}
                                onClick={() => setArrangeStudents(prev =>
                                  prev.map(st => st.id === s.id ? { ...st, targetKelas: opt.value } : st)
                                )}
                                className={`px-2 h-8 rounded-lg font-black text-xs transition-all active:scale-95 border ${
                                  isActive
                                    ? 'bg-info text-info-foreground border-info shadow-sm'
                                    : 'bg-card text-muted-foreground border-border hover:border-info/30 hover:text-info/80'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          <DialogFooter className="shrink-0 flex flex-row justify-end gap-2 pt-3 border-t border-border">
            <Button variant="ghost" onClick={() => setIsKelasArrangeOpen(false)} className="rounded-xl font-semibold text-muted-foreground hover:bg-muted">
              Batal
            </Button>
            <Button
              onClick={handleSaveKelasArrange}
              disabled={arrangeSaving || arrangeStudents.filter(s => s.kelas !== s.targetKelas).length === 0}
              className="rounded-xl bg-info hover:bg-info/90 text-info-foreground font-semibold gap-1.5 shadow-md shadow-info/10"
            >
              {arrangeSaving ? 'Menyimpan...' : `Simpan ${arrangeStudents.filter(s => s.kelas !== s.targetKelas).length > 0 ? `(${arrangeStudents.filter(s => s.kelas !== s.targetKelas).length} perubahan)` : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== Modal Sinkronisasi Hijrah API ===== */}
      <SyncHijrahModal
        isOpen={isSyncHijrahOpen}
        onClose={() => setIsSyncHijrahOpen(false)}
        defaultType={syncHijrahType}
        onSuccess={() => {
          refetchStudents();
        }}
      />

      {/* ===== Bulk Action Floating Bar ===== */}
      {!isOrtu && canAddOrDelete && selectedAcademicYear === 'active' && activeTab === 'identity' && selectedIds.size > 0 && !isPromotionDialogOpen && !isEditDialogOpen && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-card/95 backdrop-blur-sm px-4 py-3 rounded-2xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.25)] border border-border flex flex-col md:flex-row items-center justify-between gap-3 z-[40] max-w-4xl w-[92vw] animate-in slide-in-from-bottom-8 duration-200">
          {/* Counter section */}
          <div className="flex items-center gap-3 shrink-0 w-full md:w-auto justify-between md:justify-start">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <span className="bg-primary text-primary-foreground px-2.5 py-0.5 rounded-lg font-black text-xs shadow-sm shadow-primary/20 min-w-[24px] text-center">
                {selectedIds.size}
              </span>
              <span>santri terpilih</span>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setSelectedIds(new Set())} 
              className="rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted font-bold h-8 text-xs px-2.5"
            >
              Batal
            </Button>
          </div>

          {/* Divider on desktop */}
          <div className="hidden md:block h-6 w-px bg-border shrink-0" />

          {/* Actions section */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 w-full md:w-auto">
            {/* Academic Group */}
            <div className="flex items-center gap-1.5">
              <Button
                onClick={handleOpenPromotionDialog}
                disabled={isBulkUpdating || isBulkDeleting}
                size="sm"
                className="rounded-xl border-violet-500/40 text-violet-700 dark:text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 font-bold h-8 text-xs gap-1 px-3"
              >
                <TrendingUp className="w-3.5 h-3.5" /> Naik Kelas
              </Button>
              <Button
                onClick={handleOpenKelasArrange}
                disabled={isBulkUpdating || isBulkDeleting}
                size="sm"
                className="rounded-xl border-violet-500/40 text-violet-700 dark:text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 font-bold h-8 text-xs gap-1 px-3"
              >
                <Columns3 className="w-3.5 h-3.5" /> Atur Kelas
              </Button>
              <Button
                onClick={() => setActiveTab('promotion')}
                disabled={isBulkUpdating || isBulkDeleting}
                size="sm"
                className="rounded-xl border-indigo-500/40 text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 font-bold h-8 text-xs gap-1 px-3"
              >
                <GraduationCap className="w-3.5 h-3.5" /> Promosi
              </Button>
            </div>

            {/* Separator */}
            <div className="h-5 w-px bg-border shrink-0 mx-0.5" />

            {/* Status Group */}
            <div className="flex items-center gap-1.5">
              <Button 
                onClick={() => handleBulkStatusChange('Lulus')} 
                disabled={isBulkUpdating || isBulkDeleting} 
                size="sm"
                className="rounded-xl border-sky-500/40 text-sky-700 dark:text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 font-bold h-8 text-xs px-2.5"
              >
                Luluskan
              </Button>
              <Button 
                onClick={() => handleBulkStatusChange('Keluar')} 
                disabled={isBulkUpdating || isBulkDeleting} 
                size="sm"
                className="rounded-xl border-destructive/40 text-destructive dark:text-red-300 bg-rose-500/10 hover:bg-rose-500/20 font-bold h-8 text-xs px-2.5"
              >
                Tandai Keluar
              </Button>
              <Button 
                onClick={() => handleBulkStatusChange('Non-Aktif')} 
                disabled={isBulkUpdating || isBulkDeleting} 
                size="sm"
                className="rounded-xl border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 font-bold h-8 text-xs px-2.5"
              >
                Non-Aktifkan
              </Button>
              <Button 
                onClick={() => handleBulkStatusChange('Aktif')} 
                disabled={isBulkUpdating || isBulkDeleting} 
                size="sm"
                className="rounded-xl border-primary/40 text-primary bg-emerald-500/10 hover:bg-emerald-500/20 font-bold h-8 text-xs px-2.5"
              >
                Aktifkan
              </Button>
            </div>

            {/* Separator */}
            <div className="h-5 w-px bg-border shrink-0 mx-0.5" />

            {/* Formatting Group */}
            <Button
              onClick={handleBulkProperCase}
              disabled={isBulkUpdating || isBulkDeleting}
              size="sm"
              className="rounded-xl border-blue-500/40 text-blue-700 dark:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 font-bold h-8 text-xs px-3 gap-1"
            >
              <Type className="w-3.5 h-3.5" /> Proper Case
            </Button>

            {/* Separator */}
            <div className="h-5 w-px bg-border shrink-0 mx-0.5" />

            {/* Danger Action */}
            <Button 
              onClick={handleBulkDelete} 
              disabled={isBulkDeleting || isBulkUpdating} 
              variant="destructive" 
              size="sm" 
              className="rounded-xl font-bold h-8 text-xs px-4 active:scale-95 transition-all shadow-md shadow-destructive/20"
            >
              {isBulkDeleting ? 'Menghapus...' : 'Hapus'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
