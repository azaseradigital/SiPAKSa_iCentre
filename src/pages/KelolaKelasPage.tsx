import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData } from '@/hooks/useStudentData';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Users,
  Search,
  Plus,
  Edit2,
  Trash2,
  FileSpreadsheet,
  Printer,
  ChevronRight,
  ArrowRightLeft,
  GraduationCap,
  Calendar,
  AlertTriangle,
  Building,
  UserCheck,
  User,
  X,
  Save,
  CheckCircle2,
  ArrowUpCircle,
  Sparkles,
  Wand2,
  RefreshCw,
  ShieldAlert
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { cn } from '@/lib/utils';
import { StudentSearchCombobox, StudentOption } from '@/components/StudentSearchCombobox';
import { akademikApi, studentsApi, type AkademikOp, type AkademikTahunAjaran } from '@/services/sipaksaApi';

// Interface Definitions
interface AcademicYear {
  id: string;
  name: string;
  isActive: boolean;
}

interface Classroom {
  id: string;
  institutionId: string; // "SDITA" | "SMPITA" | "SMAITA" | "MTA"
  academicYearId: string;
  name: string;
  level: string;
  capacity: number;
  teacherId: string;
  teacherName: string;
  isDeleted?: boolean;
}

interface ClassroomMember {
  id: string;
  studentId: string;
  studentName: string;
  classroomId: string;
  academicYearId: string;
  mutationStatus: 'Aktif' | 'Pindah' | 'Lulus' | 'Drop Out';
  joinedAt: string;
  exitedAt?: string | null;
}

const TAHUN_AJARAN_BAWAAN: AcademicYear[] = [
  { id: 'ta_2025_2026', name: '2025/2026', isActive: true },
  { id: 'ta_2026_2027', name: '2026/2027', isActive: false }
];

/** Kunci id rombel/anggota dibuat di browser supaya UI bisa optimis. */
const idBaru = () => crypto.randomUUID();

/** Pesan server Worker diterjemahkan agar dimengerti guru/admin. */
function pesanAkademik(err: unknown): string {
  const msg = (err as Error)?.message || '';
  if (/Unauthorized|Login/i.test(msg)) return 'Login diperlukan. Masuk dulu dengan akun Google, lalu simpan lagi.';
  if (/403|Hanya guru/i.test(msg)) return msg || 'Akun Anda tidak memiliki hak mengubah data kelas.';
  return msg || 'Terjadi kesalahan pada Cloudflare D1.';
}

export default function KelolaKelasPage() {
  const { currentUser, role, position, roles, positions, institution } = useAuth();
  const { students: allActiveStudents, refetchStudents } = useStudentData();
  const { authorizedStaffList } = useAuthorizedStaff();
  const { toast } = useToast();
  const confirm = useConfirm();

  const userRoles = useMemo(() => (roles || []).map(r => (r || '').toLowerCase()), [roles]);
  const userPositions = useMemo(() => (positions || []).map(p => (p || '').toLowerCase()), [positions]);

  const teacherStaffList = useMemo(() => {
    return (authorizedStaffList || []).filter(staff => {
      if (!staff.name) return false;
      const pos = (staff.position || '').toLowerCase().trim();
      return (
        pos.includes('wali kelas') ||
        pos.includes('guru') ||
        pos.includes('kesiswaan') ||
        pos.includes('kurikulum') ||
        pos.includes('kepala sekolah') ||
        pos.includes('kepsek')
      );
    });
  }, [authorizedStaffList]);

  // Role & Access Checks (Admin, Kepsek, Kesiswaan - Checks Primary & Additional Roles/Positions)
  const isSuperAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    return r === 'super_admin' || r === 'superadmin' || p === 'super admin' || p === 'super_admin' ||
           userRoles.includes('super_admin') || userRoles.includes('superadmin') ||
           userPositions.includes('super admin') || userPositions.includes('super_admin');
  }, [role, position, userRoles, userPositions]);

  const isAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    return isSuperAdmin || r === 'admin' || p === 'admin' || r === 'tu' || p === 'tu' || p === 'tata usaha' ||
           userRoles.includes('admin') || userRoles.includes('tu') || userRoles.includes('tata_usaha') ||
           userPositions.includes('admin') || userPositions.includes('tu') || userPositions.includes('tata usaha');
  }, [isSuperAdmin, role, position, userRoles, userPositions]);

  const isKepsek = useMemo(() => {
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    return r.includes('kepala_sekolah') || r.includes('kepsek') || p.includes('kepala sekolah') || p.includes('kepsek') ||
           userRoles.some(r => r.includes('kepala_sekolah') || r.includes('kepsek')) ||
           userPositions.some(p => p.includes('kepala sekolah') || p.includes('kepsek'));
  }, [role, position, userRoles, userPositions]);

  const isKesiswaan = useMemo(() => {
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    return r.includes('kesiswaan') || p.includes('kesiswaan') ||
           userRoles.some(r => r.includes('kesiswaan')) ||
           userPositions.some(p => p.includes('kesiswaan'));
  }, [role, position, userRoles, userPositions]);

  const hasAccess = useMemo(() => {
    return isSuperAdmin || isAdmin || isKepsek || isKesiswaan;
  }, [isSuperAdmin, isAdmin, isKepsek, isKesiswaan]);

  const canManageClass = useMemo(() => {
    return isSuperAdmin || isAdmin || isKepsek || isKesiswaan;
  }, [isSuperAdmin, isAdmin, isKepsek, isKesiswaan]);

  const allowedInstitution = useMemo(() => {
    if (isSuperAdmin || isAdmin || isKepsek || isKesiswaan || (institution && institution.includes('Yayasan'))) return 'all';
    return institution || 'all';
  }, [isSuperAdmin, isAdmin, isKepsek, isKesiswaan, institution]);

  // States
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [classroomMembers, setClassroomMembers] = useState<ClassroomMember[]>([]);
  const [selectedInst, setSelectedInst] = useState<string>('all');
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>('');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [classSearchQuery, setClassSearchQuery] = useState<string>('');
  const [bulkSelectedIds, setBulkSelectedIds] = useState<Set<string>>(new Set());
  const [bulkSearchQuery, setBulkSearchQuery] = useState('');

  // Loading States
  const [loadingDb, setLoadingDb] = useState(true);

  // Modals & Dialogs
  const [isAddClassOpen, setIsAddClassOpen] = useState(false);
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [isManageYearsOpen, setIsManageYearsOpen] = useState(false);
  const [isAssignStudentOpen, setIsAssignStudentOpen] = useState(false);
  const [isMutationOpen, setIsMutationOpen] = useState(false);
  const [isKenaikanOpen, setIsKenaikanOpen] = useState(false);

  // Form Fields State
  const [classForm, setClassForm] = useState({
    id: '',
    name: '',
    level: '',
    capacity: 30,
    teacherId: '',
    institutionId: 'SDITA'
  });

  const [newYearName, setNewYearName] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const handleSelectClass = (classId: string) => {
    setSelectedClassId(classId);
    setTimeout(() => {
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };
  const [assignStudentName, setAssignStudentName] = useState('');
  const [capacityOverrideWarning, setCapacityOverrideWarning] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Bulk Roster Selection State
  const [rosterSelectedIds, setRosterSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkMutationOpen, setIsBulkMutationOpen] = useState(false);
  const [bulkTargetClassId, setBulkTargetClassId] = useState('none');

  // Reset roster selection when class changes
  useEffect(() => {
    setRosterSelectedIds(new Set());
  }, [selectedClassId]);

  // Mutasi State
  const [selectedMember, setSelectedMember] = useState<ClassroomMember | null>(null);
  const [mutationForm, setMutationForm] = useState({
    status: 'Aktif' as 'Aktif' | 'Pindah' | 'Lulus' | 'Drop Out',
    targetClassId: 'none'
  });

  // Kenaikan Kelas State
  const [kenaikanForm, setKenaikanForm] = useState({
    sourceClassId: '',
    targetClassId: '',
    targetAcademicYearId: '',
    selectedStudentIds: new Set<string>()
  });

  // Autocomplete data mapping
  const studentOptionsList: StudentOption[] = useMemo(() => {
    return allActiveStudents.map(s => ({
      id: s.id,
      nama: s.nama,
      kelas: s.kelas,
      tingkat: s.tingkat
    }));
  }, [allActiveStudents]);

  const studentsWithoutClass = useMemo(() => {
    const activeStudentIds = new Set<string>();
    classroomMembers.forEach(m => {
      if (m.academicYearId === selectedAcademicYearId && m.mutationStatus === 'Aktif') {
        activeStudentIds.add(m.studentId);
      }
    });

    return allActiveStudents.filter(s => {
      if (selectedInst !== 'all' && s.tingkat !== selectedInst) return false;
      return !activeStudentIds.has(s.id);
    });
  }, [allActiveStudents, classroomMembers, selectedAcademicYearId, selectedInst]);

  const filteredBulkStudents = useMemo(() => {
    const q = bulkSearchQuery.toLowerCase().trim();
    if (!q) return studentsWithoutClass;
    return studentsWithoutClass.filter(s => s.nama.toLowerCase().includes(q));
  }, [studentsWithoutClass, bulkSearchQuery]);

  // Set default selected institution based on role
  useEffect(() => {
    if (allowedInstitution !== 'all') {
      const firstInst = allowedInstitution.split(',')[0].trim();
      setSelectedInst(firstInst);
    } else {
      setSelectedInst('SDITA');
    }
  }, [allowedInstitution]);

  // Muat tahun ajaran, rombel, dan keanggotaan kelas dari Cloudflare D1
  const muatDataAkademik = useCallback(async () => {
    setLoadingDb(true);
    try {
      let years: AkademikTahunAjaran[] = await akademikApi.listTahunAjaran();
      if (years.length === 0) {
        // Tahun ajaran pertama kali dibuat di D1, sama seperti dulu di RTDB.
        await akademikApi.ops(TAHUN_AJARAN_BAWAAN.map(year => ({ type: 'year', year }) as AkademikOp));
        years = await akademikApi.listTahunAjaran();
      }
      const listYears: AcademicYear[] = (years.length ? years : TAHUN_AJARAN_BAWAAN)
        .map(y => ({ id: y.id, name: y.name, isActive: !!y.isActive }));
      setAcademicYears(listYears);
      if (!selectedAcademicYearId) {
        const active = listYears.find(y => y.isActive);
        setSelectedAcademicYearId(active ? active.id : listYears[0].id);
      }

      const [listKelas, listAnggota] = await Promise.all([
        akademikApi.listKelas(),
        akademikApi.listAnggota()
      ]);
      setClassrooms(listKelas.map(c => ({
        id: c.id,
        name: c.name,
        level: c.level,
        institutionId: c.institutionId,
        academicYearId: c.academicYearId,
        capacity: Number(c.capacity) || 30,
        teacherId: c.teacherId || '',
        teacherName: c.teacherName || '-'
      })));
      setClassroomMembers(listAnggota.map(m => ({
        id: m.id,
        studentId: m.studentId,
        studentName: m.studentName,
        classroomId: m.classroomId,
        academicYearId: m.academicYearId,
        mutationStatus: (m.mutationStatus || 'Aktif') as ClassroomMember['mutationStatus'],
        joinedAt: m.joinedAt || '',
        exitedAt: m.exitedAt ?? null
      })));
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memuat data kelas dari Cloudflare', description: pesanAkademik(err), variant: 'destructive' });
    } finally {
      setLoadingDb(false);
    }
  }, []);

  useEffect(() => { muatDataAkademik(); }, [muatDataAkademik]);

  /** Tulis perubahan rombel ke D1, lalu denormalisasi kelas di data induk santri. */
  const simpanRombel = useCallback(async (ops: AkademikOp[], santriPatch: Record<string, Record<string, unknown>> = {}) => {
    if (ops.length > 0) await akademikApi.ops(ops);
    for (const [studentId, patch] of Object.entries(santriPatch)) {
      await studentsApi.patch(studentId, patch);
    }
  }, []);

  // Sorted & Filtered Classrooms (Sequential order from lowest to highest level)
  const filteredClassrooms = useMemo(() => {
    const list = classrooms.filter(c =>
      (selectedInst === 'all' || c.institutionId === selectedInst) &&
      c.academicYearId === selectedAcademicYearId &&
      (selectedLevel === 'all' || c.level === selectedLevel) &&
      (!classSearchQuery || c.name.toLowerCase().includes(classSearchQuery.toLowerCase().trim()))
    );

    return list.sort((a, b) => {
      const numA = parseInt((a.level || a.name).replace(/[^0-9]/g, ''), 10) || 0;
      const numB = parseInt((b.level || b.name).replace(/[^0-9]/g, ''), 10) || 0;

      if (numA !== numB) {
        return numA - numB;
      }
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [classrooms, selectedInst, selectedAcademicYearId, selectedLevel, classSearchQuery]);

  // Auto sync selectedClassId when filter (institution/year/level/search) changes
  useEffect(() => {
    if (selectedClassId) {
      const stillExists = filteredClassrooms.some(c => c.id === selectedClassId);
      if (!stillExists) {
        setSelectedClassId(filteredClassrooms[0]?.id || null);
      }
    } else if (filteredClassrooms.length > 0) {
      setSelectedClassId(filteredClassrooms[0].id);
    }
  }, [selectedInst, selectedAcademicYearId, selectedLevel, classSearchQuery, filteredClassrooms]);

  // Roster Filter State
  const [showAllRosterStatus, setShowAllRosterStatus] = useState(false);

  // Mapping member counts per classroom
  const memberCountsMap = useMemo(() => {
    const counts = new Map<string, number>();
    classroomMembers.forEach(m => {
      const st = m.mutationStatus || 'Aktif';
      if (st === 'Aktif') {
        counts.set(m.classroomId, (counts.get(m.classroomId) || 0) + 1);
      }
    });
    return counts;
  }, [classroomMembers]);

  // Selected Classroom details & members
  const selectedClassroom = useMemo(() => {
    return classrooms.find(c => c.id === selectedClassId) || null;
  }, [classrooms, selectedClassId]);

  const selectedClassroomMembers = useMemo(() => {
    if (!selectedClassId) return [];
    return classroomMembers.filter(m => {
      if (m.classroomId !== selectedClassId) return false;
      const st = m.mutationStatus || 'Aktif';
      if (!showAllRosterStatus && st !== 'Aktif') return false;
      return true;
    });
  }, [classroomMembers, selectedClassId, showAllRosterStatus]);

  // Helper to get Levels based on selected institution
  const getLevelsForInstitution = (inst: string) => {
    if (inst === 'SDITA') return ['1', '2', '3', '4', '5', '6'];
    if (inst === 'SMPITA') return ['7', '8', '9'];
    if (inst === 'SMAITA') return ['10', '11', '12'];
    if (inst === 'MTA') return ['1', '2', '3'];
    return [];
  };

  // Helper to get Class Names based on level & institution
  const getClassNamesForLevel = (inst: string, level: string) => {
    if (!level) return [];
    if (inst === 'MTA') {
      return [`MTA ${level}`, `MTA ${level}A`, `MTA ${level}B`];
    }
    return [`${level}A`, `${level}B`, `${level}C`, `${level}D`];
  };

  // Helper to infer institution from class name or level automatically
  const inferInstitutionFromClass = (className: string, level?: string, currentInst?: string): string => {
    const cleanName = (className || '').trim();
    if (cleanName.toUpperCase().includes('MTA')) return 'MTA';

    const num = parseInt((level || cleanName).replace(/[^0-9]/g, ''), 10);
    if (!isNaN(num)) {
      if (num >= 1 && num <= 6) return 'SDITA';
      if (num >= 7 && num <= 9) return 'SMPITA';
      if (num >= 10 && num <= 12) return 'SMAITA';
    }

    if (currentInst && currentInst !== 'all') return currentInst;
    return 'SDITA';
  };

  // Handle Add Classroom
  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.name || !classForm.level || !selectedAcademicYearId) {
      toast({ title: 'Mohon lengkapi data kelas', variant: 'destructive' });
      return;
    }

    try {
      const newId = idBaru();
      const teacher = authorizedStaffList.find(s => s.id === classForm.teacherId);
      const inferredInst = inferInstitutionFromClass(classForm.name, classForm.level, classForm.institutionId);

      const payload: Classroom = {
        id: newId,
        institutionId: inferredInst,
        academicYearId: selectedAcademicYearId,
        name: classForm.name,
        level: classForm.level,
        capacity: Number(classForm.capacity) || 30,
        teacherId: classForm.teacherId,
        teacherName: teacher ? teacher.name : '-'
      };

      await akademikApi.ops([{ type: 'classroom', classroom: payload }]);
      setClassrooms(prev => [...prev, payload]);
      toast({ title: 'Kelas berhasil dibuat', variant: 'success' });
      setIsAddClassOpen(false);
      setClassForm({ id: '', name: '', level: '', capacity: 30, teacherId: '', institutionId: 'SDITA' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal membuat kelas', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Handle Edit Classroom
  const handleEditClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.id || !classForm.name || !classForm.level) return;

    try {
      const teacher = authorizedStaffList.find(s => s.id === classForm.teacherId);
      const inferredInst = inferInstitutionFromClass(classForm.name, classForm.level, classForm.institutionId);

      const patch = {
        name: classForm.name,
        level: classForm.level,
        capacity: Number(classForm.capacity) || 30,
        teacherId: classForm.teacherId,
        teacherName: teacher ? teacher.name : '-',
        institutionId: inferredInst
      };

      await akademikApi.ops([{ type: 'classroomPatch', id: classForm.id, patch }]);
      setClassrooms(prev => prev.map(c => (c.id === classForm.id ? { ...c, ...patch } : c)));
      toast({ title: 'Kelas berhasil diperbarui', variant: 'success' });
      setIsEditClassOpen(false);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memperbarui kelas', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Handle Delete Classroom (Soft Delete)
  const handleDeleteClass = async (id: string) => {
    const confirmed = await confirm({
      title: 'Hapus kelas ini?',
      description: 'Santri di dalam rombel ini akan dinonaktifkan dari kelas.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      // 1. Tandai rombel diarsipkan, 2. tutup anggota aktifnya di tahun ini
      const ops: AkademikOp[] = [{ type: 'classroomDelete', id }];
      const anggota = classroomMembers.filter(m => m.classroomId === id && m.mutationStatus === 'Aktif');
      const now = new Date().toISOString();
      const santriPatch: Record<string, Record<string, unknown>> = {};

      const activeYear = academicYears.find(y => y.isActive);
      const tahunAktif = activeYear && activeYear.id === selectedAcademicYearId;

      anggota.forEach(m => {
        ops.push({ type: 'memberPatch', id: m.id, patch: { mutationStatus: 'Pindah', exitedAt: now } });
        if (tahunAktif) santriPatch[m.studentId] = { kelas: '' };
      });

      await simpanRombel(ops, santriPatch);
      setClassroomMembers(prev => prev.map(m =>
        m.classroomId === id && m.mutationStatus === 'Aktif'
          ? { ...m, mutationStatus: 'Pindah', exitedAt: now }
          : m
      ));
      setClassrooms(prev => prev.filter(c => c.id !== id));

      toast({ title: 'Kelas berhasil dihapus', variant: 'success' });
      if (selectedClassId === id) setSelectedClassId(null);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal menghapus kelas', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Manage Academic Years
  const handleCreateYear = async () => {
    if (!newYearName.trim()) return;
    try {
      const id = `ta_${newYearName.trim().replace(/\//g, '_')}`;
      const payload: AcademicYear = {
        id,
        name: newYearName.trim(),
        isActive: false
      };
      await akademikApi.ops([{ type: 'year', year: payload }]);
      setAcademicYears(prev => [...prev, payload]);
      setNewYearName('');
      toast({ title: 'Tahun Ajaran berhasil ditambahkan', variant: 'success' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal menambah tahun ajaran', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  const handleSetActiveYear = async (id: string) => {
    try {
      await akademikApi.ops(
        academicYears.map(y => ({ type: 'yearPatch', id: y.id, patch: { isActive: y.id === id } }) as AkademikOp)
      );
      setAcademicYears(prev => prev.map(y => ({ ...y, isActive: y.id === id })));
      setSelectedAcademicYearId(id);
      toast({ title: 'Tahun Ajaran aktif diperbarui', variant: 'success' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memperbarui status tahun ajaran', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  const handleDeleteYear = async (id: string) => {
    const year = academicYears.find(y => y.id === id);
    if (year?.isActive) {
      toast({ title: 'Tahun ajaran aktif tidak dapat dihapus', variant: 'warning' });
      return;
    }
    const confirmed = await confirm({
      title: 'Hapus tahun ajaran ini?',
      description: 'Data kelas terkait di tahun ini tidak akan tampil.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      await akademikApi.ops([{ type: 'yearDelete', id }]);
      setAcademicYears(prev => prev.filter(y => y.id !== id));
      toast({ title: 'Tahun ajaran dihapus', variant: 'success' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal menghapus tahun ajaran', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Handle Student Auto-Complete Select on Assign
  const handleStudentSearchSelect = (name: string) => {
    setAssignStudentName(name);
    setCapacityOverrideWarning(false);
    setDuplicateWarning(null);

    if (!selectedClassId || !selectedAcademicYearId) return;

    // Find student ID
    const student = allActiveStudents.find(s => s.nama === name);
    if (!student) return;

    // 1. Check Capacity Limit
    const currentCount = memberCountsMap.get(selectedClassId) || 0;
    const limit = selectedClassroom?.capacity || 30;
    if (currentCount >= limit) {
      setCapacityOverrideWarning(true);
    }

    // 2. Check Duplication in active Academic Year
    const duplicate = classroomMembers.find(m =>
      m.studentId === student.id &&
      m.academicYearId === selectedAcademicYearId &&
      m.mutationStatus === 'Aktif'
    );

    if (duplicate) {
      const currentClass = classrooms.find(c => c.id === duplicate.classroomId);
      setDuplicateWarning(currentClass?.name || 'kelas lain');
    }
  };

  // Handle Assign Student to Classroom
  const handleAssignStudent = async () => {
    if (!selectedClassId || !assignStudentName || !selectedAcademicYearId) return;

    const student = allActiveStudents.find(s => s.nama === assignStudentName);
    if (!student) {
      toast({ title: 'Santri tidak ditemukan', variant: 'destructive' });
      return;
    }

    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [];
      const santriPatch: Record<string, Record<string, unknown>> = {};

      // 1. Jika santri sudah di rombel lain, tutup mapping lamanya
      const oldActiveMapping = classroomMembers.find(m =>
        m.studentId === student.id &&
        m.academicYearId === selectedAcademicYearId &&
        m.mutationStatus === 'Aktif'
      );

      if (oldActiveMapping) {
        ops.push({ type: 'memberPatch', id: oldActiveMapping.id, patch: { mutationStatus: 'Pindah', exitedAt: now } });
      }

      // 2. Mapping baru di kelas tujuan
      const memberId = idBaru();
      const payload: ClassroomMember = {
        id: memberId,
        studentId: student.id,
        studentName: student.nama,
        classroomId: selectedClassId,
        academicYearId: selectedAcademicYearId,
        mutationStatus: 'Aktif',
        joinedAt: now
      };
      ops.push({ type: 'member', member: payload });

      // 3. Denormalisasi ke data induk bila ini tahun ajaran aktif
      const activeYear = academicYears.find(y => y.isActive);
      if (activeYear && activeYear.id === selectedAcademicYearId) {
        santriPatch[student.id] = {
          kelas: selectedClassroom?.name || '',
          tingkat: selectedClassroom?.level || ''
        };
      }

      await simpanRombel(ops, santriPatch);
      setClassroomMembers(prev => [
        ...prev.map(m => (oldActiveMapping && m.id === oldActiveMapping.id
          ? { ...m, mutationStatus: 'Pindah' as const, exitedAt: now }
          : m)),
        payload
      ]);
      toast({ title: `${student.nama} berhasil dimasukkan ke kelas`, variant: 'success' });

      // Reset
      setIsAssignStudentOpen(false);
      setAssignStudentName('');
      setCapacityOverrideWarning(false);
      setDuplicateWarning(null);
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memasukkan santri', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  /** Denormalisasi ke data induk hanya perlu untuk tahun ajaran aktif. */
  const tahunAktifTerpilih = useCallback(() => {
    const active = academicYears.find(y => y.isActive);
    return !!active && active.id === selectedAcademicYearId;
  }, [academicYears, selectedAcademicYearId]);

  const handleAssignStudentsBulk = async (studentIds: string[]) => {
    if (!selectedClassId || studentIds.length === 0 || !selectedAcademicYearId) return;

    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [];
      const santriPatch: Record<string, Record<string, unknown>> = {};
      const tahunAktif = tahunAktifTerpilih();

      studentIds.forEach(id => {
        const student = allActiveStudents.find(s => s.id === id);
        if (!student) return;

        // 1. Keluarkan dari rombel lama bila ada
        const oldActiveMapping = classroomMembers.find(m =>
          m.studentId === student.id &&
          m.academicYearId === selectedAcademicYearId &&
          m.mutationStatus === 'Aktif'
        );
        if (oldActiveMapping) {
          ops.push({ type: 'memberPatch', id: oldActiveMapping.id, patch: { mutationStatus: 'Pindah', exitedAt: now } });
        }

        // 2. Mapping baru
        ops.push({
          type: 'member',
          member: {
            id: idBaru(),
            studentId: student.id,
            studentName: student.nama,
            classroomId: selectedClassId,
            academicYearId: selectedAcademicYearId,
            mutationStatus: 'Aktif',
            joinedAt: now
          }
        });

        // 3. Denormalisasi
        if (tahunAktif) {
          santriPatch[student.id] = {
            kelas: selectedClassroom?.name || '',
            tingkat: selectedClassroom?.level || ''
          };
        }
      });

      await simpanRombel(ops, santriPatch);
      await muatDataAkademik();
      toast({ title: `Berhasil memasukkan ${studentIds.length} santri`, variant: 'success' });
      setIsAssignStudentOpen(false);
      setBulkSelectedIds(new Set());
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memasukkan santri', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Remove Student from Classroom
  const handleRemoveStudent = async (memberId: string, studentId: string, studentName: string) => {
    const confirmed = await confirm({
      title: `Keluarkan ${studentName} dari kelas ini?`,
      description: 'Data history rombel akan ditandai keluar.',
      confirmLabel: 'Keluarkan',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [
        { type: 'memberPatch', id: memberId, patch: { mutationStatus: 'Pindah', exitedAt: now } }
      ];
      const santriPatch: Record<string, Record<string, unknown>> = {};

      if (tahunAktifTerpilih()) santriPatch[studentId] = { kelas: '' };

      await simpanRombel(ops, santriPatch);
      await muatDataAkademik();
      toast({ title: 'Santri dikeluarkan dari kelas', variant: 'success' });
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal mengeluarkan santri', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Remove Multiple Students Bulk
  const handleRemoveStudentsBulk = async (memberIds: string[]) => {
    if (memberIds.length === 0) return;
    const confirmed = await confirm({
      title: `Keluarkan ${memberIds.length} santri terpilih dari kelas ini?`,
      confirmLabel: 'Keluarkan',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [];
      const santriPatch: Record<string, Record<string, unknown>> = {};
      const tahunAktif = tahunAktifTerpilih();

      memberIds.forEach(mId => {
        const member = classroomMembers.find(m => m.id === mId);
        if (!member) return;
        ops.push({ type: 'memberPatch', id: mId, patch: { mutationStatus: 'Pindah', exitedAt: now } });
        if (tahunAktif) santriPatch[member.studentId] = { kelas: '' };
      });

      await simpanRombel(ops, santriPatch);
      await muatDataAkademik();
      toast({ title: `Berhasil mengeluarkan ${memberIds.length} santri dari kelas`, variant: 'success' });
      setRosterSelectedIds(new Set());
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal mengeluarkan santri', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Bulk Mutate Students to Target Class
  const handleMutateStudentsBulk = async () => {
    if (rosterSelectedIds.size === 0 || !bulkTargetClassId || bulkTargetClassId === 'none') {
      toast({ title: 'Pilih kelas tujuan terlebih dahulu', variant: 'warning' });
      return;
    }

    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [];
      const santriPatch: Record<string, Record<string, unknown>> = {};
      const targetClass = classrooms.find(c => c.id === bulkTargetClassId);
      const tahunAktif = tahunAktifTerpilih();

      Array.from(rosterSelectedIds).forEach(mId => {
        const member = classroomMembers.find(m => m.id === mId);
        if (!member) return;

        // 1. Nonaktifkan di kelas lama
        ops.push({ type: 'memberPatch', id: member.id, patch: { mutationStatus: 'Pindah', exitedAt: now } });

        // 2. Mapping baru di kelas tujuan
        ops.push({
          type: 'member',
          member: {
            id: idBaru(),
            studentId: member.studentId,
            studentName: member.studentName,
            classroomId: bulkTargetClassId,
            academicYearId: selectedAcademicYearId,
            mutationStatus: 'Aktif',
            joinedAt: now
          }
        });

        // Denormalisasi
        if (tahunAktif) {
          santriPatch[member.studentId] = {
            kelas: targetClass?.name || '',
            tingkat: targetClass?.level || ''
          };
        }
      });

      await simpanRombel(ops, santriPatch);
      await muatDataAkademik();
      toast({ title: `Berhasil memindahkan ${rosterSelectedIds.size} santri ke Kelas ${targetClass?.name}`, variant: 'success' });
      setIsBulkMutationOpen(false);
      setRosterSelectedIds(new Set());
      setBulkTargetClassId('none');
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memindahkan santri', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // 1-Click Auto Generate Classrooms & Auto-Map Students from Master Data
  const handleAutoGenerateAndSyncClassrooms = async () => {
    if (!selectedAcademicYearId) {
      toast({ title: 'Pilih Tahun Ajaran terlebih dahulu', variant: 'warning' });
      return;
    }

    const confirmed = await confirm({
      title: 'Buat Rombel otomatis dan petakan santri?',
      description: 'Sistem akan otomatis membuat Rombel, memperbarui Lembaga, dan memetakan santri berdasarkan data tingkat/kelas di Data Induk.',
      confirmLabel: 'Lanjutkan',
    });
    if (!confirmed) return;

    try {
      const ops: AkademikOp[] = [];
      const now = new Date().toISOString();

      // 0. Auto-correct institutionId of all existing classrooms based on level/name
      let fixedClassroomInstCount = 0;
      classrooms.forEach(c => {
        const correctInst = inferInstitutionFromClass(c.name, c.level, c.institutionId);
        if (c.institutionId !== correctInst) {
          ops.push({ type: 'classroomPatch', id: c.id, patch: { institutionId: correctInst } });
          fixedClassroomInstCount++;
        }
      });

      // 1. Group active students by institution & class name from master data
      const studentClassMap = new Map<string, Array<{ id: string; nama: string; kelas: string; tingkat: string; institutionId: string }>>();

      allActiveStudents.forEach(s => {
        if (!s.kelas) return;
        const cleanName = s.kelas.trim().replace(/^Kelas\s+/i, '');
        const level = s.tingkat || cleanName.replace(/[^0-9]/g, '');
        const inst = inferInstitutionFromClass(cleanName, level, (s as any).institutionId);

        if (selectedInst !== 'all' && inst !== selectedInst) return;

        const key = `${inst}___${cleanName}`;
        if (!studentClassMap.has(key)) {
          studentClassMap.set(key, []);
        }
        studentClassMap.get(key)!.push({
          id: s.id,
          nama: s.nama,
          kelas: cleanName,
          tingkat: level,
          institutionId: inst
        });
      });

      let createdClassCount = 0;
      let mappedStudentCount = 0;

      // 2. Process each classroom group
      for (const [key, studentsInClass] of studentClassMap.entries()) {
        const [instId, className] = key.split('___');
        const cleanName = className.replace(/^Kelas\s+/i, '');
        const level = cleanName.replace(/[^0-9]/g, '') || '1';

        // Find existing classroom or create new
        let targetClass = classrooms.find(c =>
          c.academicYearId === selectedAcademicYearId &&
          (c.institutionId === instId || inferInstitutionFromClass(c.name, c.level) === instId) &&
          c.name.toLowerCase().trim() === cleanName.toLowerCase().trim()
        );

        let targetClassId = targetClass?.id;

        if (!targetClassId) {
          targetClassId = idBaru();
          const newClassPayload: Classroom = {
            id: targetClassId,
            name: cleanName,
            level: level,
            capacity: Math.max(35, studentsInClass.length + 5),
            teacherId: '',
            teacherName: 'Belum Ditentukan',
            academicYearId: selectedAcademicYearId,
            institutionId: instId
          };
          ops.push({ type: 'classroom', classroom: newClassPayload });
          createdClassCount++;
        }

        // Map students who are not yet in this class
        studentsInClass.forEach(st => {
          const alreadyMapped = classroomMembers.some(m =>
            m.classroomId === targetClassId &&
            m.studentId === st.id &&
            m.mutationStatus === 'Aktif'
          );

          if (!alreadyMapped) {
            ops.push({
              type: 'member',
              member: {
                id: idBaru(),
                studentId: st.id,
                studentName: st.nama,
                classroomId: targetClassId!,
                academicYearId: selectedAcademicYearId,
                mutationStatus: 'Aktif',
                joinedAt: now
              }
            });
            mappedStudentCount++;
          }
        });
      }

      if (ops.length > 0) {
        await akademikApi.ops(ops);
        await muatDataAkademik();
        toast({
          title: `Otomatisasi & Koreksi Lembaga Berhasil!`,
          description: `${createdClassCount} kelas baru dibuat, ${fixedClassroomInstCount} lembaga kelas diperbaiki, ${mappedStudentCount} santri terpetakan.`,
          variant: 'success'
        });
        refetchStudents();
      } else {
        toast({ title: 'Semua rombel dan santri sudah terpetakan dengan rapi!', variant: 'default' });
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal melakukan otomatisasi rombel', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Inline Quick Move Student Directly from Table Row
  const handleInlineQuickMoveStudent = async (member: ClassroomMember, targetClassId: string) => {
    if (!targetClassId || targetClassId === 'none' || targetClassId === member.classroomId) return;
    const targetClass = classrooms.find(c => c.id === targetClassId);
    if (!targetClass) return;

    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [
        { type: 'memberPatch', id: member.id, patch: { mutationStatus: 'Pindah', exitedAt: now } },
        {
          type: 'member',
          member: {
            id: idBaru(),
            studentId: member.studentId,
            studentName: member.studentName,
            classroomId: targetClassId,
            academicYearId: selectedAcademicYearId,
            mutationStatus: 'Aktif',
            joinedAt: now
          }
        }
      ];
      const santriPatch: Record<string, Record<string, unknown>> = {};

      if (tahunAktifTerpilih()) {
        santriPatch[member.studentId] = { kelas: targetClass.name, tingkat: targetClass.level };
      }

      await simpanRombel(ops, santriPatch);
      await muatDataAkademik();
      toast({
        title: 'Berhasil Dipindahkan!',
        description: `${member.studentName} langsung dipindahkan ke Kelas ${targetClass.name}`,
        variant: 'success'
      });
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memindahkan santri', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Open Mutation Modal
  const openMutationModal = (member: ClassroomMember) => {
    setSelectedMember(member);
    setMutationForm({
      status: member.mutationStatus,
      targetClassId: 'none'
    });
    setIsMutationOpen(true);
  };

  // Submit Mutation
  const handleMutateStudent = async () => {
    if (!selectedMember) return;
    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [];
      const santriPatch: Record<string, Record<string, unknown>> = {};
      const tahunAktif = tahunAktifTerpilih();

      if (mutationForm.targetClassId !== 'none') {
        // Pindah Kelas: tutup catatan lama, buka catatan di kelas tujuan
        ops.push({ type: 'memberPatch', id: selectedMember.id, patch: { mutationStatus: 'Pindah', exitedAt: now } });
        const targetClass = classrooms.find(c => c.id === mutationForm.targetClassId);

        ops.push({
          type: 'member',
          member: {
            id: idBaru(),
            studentId: selectedMember.studentId,
            studentName: selectedMember.studentName,
            classroomId: mutationForm.targetClassId,
            academicYearId: selectedAcademicYearId,
            mutationStatus: 'Aktif',
            joinedAt: now
          }
        });

        if (tahunAktif) {
          santriPatch[selectedMember.studentId] = {
            kelas: targetClass?.name || '',
            tingkat: targetClass?.level || ''
          };
        }
      } else {
        // Ubah Status (Lulus / Drop Out / Pindah dll)
        const patchMember: Record<string, unknown> = { mutationStatus: mutationForm.status };
        if (mutationForm.status !== 'Aktif') patchMember.exitedAt = now;
        ops.push({ type: 'memberPatch', id: selectedMember.id, patch: patchMember });

        if (tahunAktif) {
          const patchSantri: Record<string, unknown> = {};
          if (mutationForm.status !== 'Aktif') patchSantri.kelas = '';
          if (mutationForm.status === 'Lulus') patchSantri.status = 'Lulus';
          else if (mutationForm.status === 'Drop Out') patchSantri.status = 'Non Aktif';
          if (Object.keys(patchSantri).length > 0) santriPatch[selectedMember.studentId] = patchSantri;
        }
      }

      await simpanRombel(ops, santriPatch);
      await muatDataAkademik();
      toast({ title: 'Status mutasi berhasil disimpan', variant: 'success' });
      setIsMutationOpen(false);
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal melakukan mutasi', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Open Wizard Kenaikan Kelas
  const openKenaikanWizard = () => {
    setKenaikanForm({
      sourceClassId: '',
      targetClassId: '',
      targetAcademicYearId: '',
      selectedStudentIds: new Set<string>()
    });
    setIsKenaikanOpen(true);
  };

  // Handle Kenaikan Source Classroom Change
  const handleKenaikanSourceChange = (classId: string) => {
    const activeMembers = classroomMembers.filter(m => m.classroomId === classId && m.mutationStatus === 'Aktif');
    const ids = new Set(activeMembers.map(m => m.studentId));
    setKenaikanForm(prev => ({
      ...prev,
      sourceClassId: classId,
      selectedStudentIds: ids
    }));
  };

  // Process Kenaikan Kelas Massal
  const handleProcessKenaikan = async () => {
    const { sourceClassId, targetClassId, targetAcademicYearId, selectedStudentIds } = kenaikanForm;
    if (!sourceClassId || !targetClassId || !targetAcademicYearId || selectedStudentIds.size === 0) {
      toast({ title: 'Mohon lengkapi seluruh konfigurasi kenaikan', variant: 'warning' });
      return;
    }

    try {
      const now = new Date().toISOString();
      const ops: AkademikOp[] = [];
      const santriPatch: Record<string, Record<string, unknown>> = {};
      const targetClass = classrooms.find(c => c.id === targetClassId);

      // Fetch source classroom members currently checked
      const checkedMembers = classroomMembers.filter(m =>
        m.classroomId === sourceClassId &&
        m.mutationStatus === 'Aktif' &&
        selectedStudentIds.has(m.studentId)
      );

      const targetYearObj = academicYears.find(y => y.id === targetAcademicYearId);

      checkedMembers.forEach(m => {
        // 1. Mapping baru di tahun ajaran tujuan
        ops.push({
          type: 'member',
          member: {
            id: idBaru(),
            studentId: m.studentId,
            studentName: m.studentName,
            classroomId: targetClassId,
            academicYearId: targetAcademicYearId,
            mutationStatus: 'Aktif',
            joinedAt: now
          }
        });

        // 2. Denormalisasi ke data induk bila tahun tujuan adalah tahun aktif
        if (targetYearObj?.isActive) {
          santriPatch[m.studentId] = {
            kelas: targetClass?.name || '',
            tingkat: targetClass?.level || ''
          };
        }
      });

      await simpanRombel(ops, santriPatch);
      await muatDataAkademik();
      toast({ title: `Berhasil memproses kenaikan ${checkedMembers.length} santri`, variant: 'success' });
      setIsKenaikanOpen(false);
      refetchStudents();
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal memproses kenaikan kelas', description: pesanAkademik(err), variant: 'destructive' });
    }
  };

  // Export Roster to Excel
  const handleExportExcel = () => {
    if (!selectedClassroom || selectedClassroomMembers.length === 0) return;

    const data = selectedClassroomMembers.map((m, index) => {
      const student = allActiveStudents.find(s =>
        s.id === m.studentId || (s.nama && m.studentName && s.nama.toLowerCase().trim() === m.studentName.toLowerCase().trim())
      );

      const formatGender = (g?: string) => {
        if (!g) return '-';
        const str = g.toLowerCase().trim();
        if (str === 'l' || str === 'laki-laki' || str === 'ikhwan' || str === 'pria') return 'Laki-laki';
        if (str === 'p' || str === 'perempuan' || str === 'akhwat' || str === 'wanita') return 'Perempuan';
        return g;
      };

      const nisVal = [student?.nis, student?.nisn].filter(Boolean).join(' / ') || '-';

      return {
        'No': index + 1,
        'NIS / NISN': nisVal,
        'Nama Santri': m.studentName,
        'Jenis Kelamin': formatGender(student?.jenisKelamin),
        'Status Rombel': m.mutationStatus || 'Aktif',
        'Tanggal Masuk': m.joinedAt ? new Date(m.joinedAt).toLocaleDateString('id-ID') : '-'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Roster Santri');
    XLSX.writeFile(workbook, `Roster_Kelas_${selectedClassroom.name}_${selectedAcademicYearId}.xlsx`);

    toast({ title: 'Excel berhasil diunduh', variant: 'success' });
  };

  // Print Classroom Roster
  const handlePrintRoster = () => {
    window.print();
  };

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-white dark:bg-[#0f111a] rounded-[24px] border border-black/[0.04] dark:border-white/[0.04] shadow-sm my-8">
        <ShieldAlert className="h-16 w-16 text-rose-500 mb-4" />
        <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100">Akses Terbatas</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mt-2 leading-relaxed">
          Halaman Kelola Kelas hanya dapat diakses oleh akun berkewenangan <strong>Admin</strong>, <strong>Kepala Sekolah</strong>, dan <strong>Kesiswaan</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-1 sm:p-2">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#0f111a] p-6 rounded-[24px] border border-black/[0.04] dark:border-white/[0.04] shadow-sm">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Building className="h-6 w-6 text-emerald-500" />
            Kelola Kelas & Daftar Santri
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Petakan, mutasikan, dan atur kenaikan kelas santri antar lembaga.
          </p>
        </div>

        {/* Global Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          {isSuperAdmin && (
            <Button variant="outline" size="sm" onClick={() => setIsManageYearsOpen(true)} className="rounded-xl">
              <Calendar className="mr-2 h-4 w-4 text-violet-500" />
              Tahun Ajaran
            </Button>
          )}

          {(isAdmin || isKepsek || isKesiswaan) && (
            <>
              <Button size="sm" onClick={handleAutoGenerateAndSyncClassrooms} className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold shadow-sm">
                <Wand2 className="mr-2 h-4 w-4" />
                Otomatis Rombel & Santri (1-Klik)
              </Button>
              <Button size="sm" onClick={openKenaikanWizard} className="bg-violet-650 hover:bg-violet-700 text-white rounded-xl">
                <ArrowUpCircle className="mr-2 h-4 w-4" />
                Kenaikan Kelas Massal
              </Button>
              <Button size="sm" onClick={() => {
                const defaultInst = allowedInstitution === 'all' ? 'SDITA' : allowedInstitution.split(',')[0].trim();
                setClassForm({ id: '', name: '', level: '', capacity: 30, teacherId: '', institutionId: defaultInst });
                setIsAddClassOpen(true);
              }} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl">
                <Plus className="mr-2 h-4 w-4" />
                Tambah Kelas
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filter and Dashboard Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Filters */}
        <div className="lg:col-span-1 bg-white dark:bg-[#0f111a] p-6 rounded-[24px] border border-black/[0.04] dark:border-white/[0.04] shadow-sm space-y-5 h-fit">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Search className="h-4 w-4 text-emerald-500" />
            Filter Tampilan
          </h3>

          {/* Lembaga Selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              Lembaga / Unit
            </label>
            <Select
              value={selectedInst}
              onValueChange={setSelectedInst}
              disabled={allowedInstitution !== 'all' && !allowedInstitution.includes(',')}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 dark:border-slate-850">
                <SelectValue placeholder="Pilih Lembaga" />
              </SelectTrigger>
              <SelectContent>
                {allowedInstitution === 'all' && <SelectItem value="all">Semua Lembaga</SelectItem>}
                {(allowedInstitution === 'all' || allowedInstitution.includes('SDITA')) && <SelectItem value="SDITA">SDITA</SelectItem>}
                {(allowedInstitution === 'all' || allowedInstitution.includes('SMPITA')) && <SelectItem value="SMPITA">SMPITA</SelectItem>}
                {(allowedInstitution === 'all' || allowedInstitution.includes('SMAITA')) && <SelectItem value="SMAITA">SMAITA</SelectItem>}
                {(allowedInstitution === 'all' || allowedInstitution.includes('MTA')) && <SelectItem value="MTA">MTA</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* Tahun Ajaran Selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              Tahun Ajaran
            </label>
            <Select
              value={selectedAcademicYearId}
              onValueChange={setSelectedAcademicYearId}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 dark:border-slate-850">
                <SelectValue placeholder="Pilih Tahun Ajaran" />
              </SelectTrigger>
              <SelectContent>
                {academicYears.map(year => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} {year.isActive && '(Aktif)'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Filter Tingkat Kelas */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              Filter Tingkat Kelas
            </label>
            <Select
              value={selectedLevel}
              onValueChange={setSelectedLevel}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 dark:border-slate-850">
                <SelectValue placeholder="Semua Tingkat" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tingkat</SelectItem>
                {getLevelsForInstitution(selectedInst).map(lvl => (
                  <SelectItem key={lvl} value={lvl}>Tingkat {lvl}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Cari Nama Kelas */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              Cari Nama Kelas
            </label>
            <Input
              placeholder="Contoh: 8B, 1A..."
              value={classSearchQuery}
              onChange={e => setClassSearchQuery(e.target.value)}
              className="rounded-xl border-slate-200 dark:border-slate-850 text-xs"
            />
          </div>
        </div>

        {/* Classroom Grid Content */}
        <div className="lg:col-span-3 space-y-6">
          {loadingDb ? (
            <div className="flex flex-col items-center justify-center h-48 bg-white dark:bg-[#0f111a] rounded-[24px] border border-black/[0.04] dark:border-white/[0.04]">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mb-2"></div>
              <p className="text-sm text-slate-500">Memuat basis data rombel...</p>
            </div>
          ) : filteredClassrooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center bg-white dark:bg-[#0f111a] rounded-[24px] border border-black/[0.04] dark:border-white/[0.04] shadow-sm">
              <Users className="h-12 w-12 text-slate-300 dark:text-slate-700 mb-3" />
              <h3 className="text-lg font-bold text-slate-700 dark:text-slate-350">Tidak Ada Rombel / Kelas</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Belum ada data kelas yang didaftarkan untuk lembaga & tahun ajaran terpilih.
              </p>
              {canManageClass && (
                <Button size="sm" onClick={() => setIsAddClassOpen(true)} className="mt-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl">
                  Buat Rombel Pertama
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredClassrooms.map(classroom => {
                const count = memberCountsMap.get(classroom.id) || 0;
                const isFull = count >= classroom.capacity;
                const percent = Math.min(100, (count / classroom.capacity) * 100);

                return (
                  <Card
                    key={classroom.id}
                    className={cn(
                      "border border-black/[0.04] dark:border-white/[0.04] rounded-2xl overflow-hidden hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between",
                      selectedClassId === classroom.id ? "ring-2 ring-emerald-500 dark:ring-emerald-400 bg-emerald-50/10 dark:bg-emerald-950/10" : "bg-white dark:bg-[#0f111a]"
                    )}
                    onClick={() => handleSelectClass(classroom.id)}
                  >
                    <CardHeader className="p-5 pb-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                            Tingkat {classroom.level}
                          </span>
                          <CardTitle className="text-xl font-extrabold text-slate-800 dark:text-slate-100 leading-none">
                            Kelas {classroom.name}
                          </CardTitle>
                        </div>
                        <Badge variant="secondary" className="rounded-lg text-[10px] font-bold">
                          {classroom.institutionId}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="p-5 pt-0 space-y-4">
                      {/* Wali Kelas */}
                      <div className="flex items-center gap-2 text-xs">
                        <User className="h-4 w-4 text-slate-400 flex-shrink-0" />
                        <span className="text-slate-500 dark:text-slate-450 font-medium truncate">
                          Wali: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{classroom.teacherName}</strong>
                        </span>
                      </div>

                      {/* Capacity Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500">Santri terdaftar:</span>
                          <span className={cn(isFull ? "text-rose-500" : "text-slate-700 dark:text-slate-350")}>
                            {count} / {classroom.capacity}
                          </span>
                        </div>
                        <Progress value={percent} className={cn("h-1.5", isFull ? "bg-rose-100 [&>div]:bg-rose-500" : "bg-slate-100 dark:bg-slate-850 [&>div]:bg-emerald-500")} />
                      </div>
                    </CardContent>

                    <CardFooter className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-t border-slate-100 dark:border-slate-850 flex items-center justify-between gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectClass(classroom.id);
                        }}
                        className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 p-0"
                      >
                        Lihat Daftar Santri
                        <ChevronRight className="ml-1 h-3.5 w-3.5" />
                      </Button>

                      {canManageClass && (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setClassForm({
                                id: classroom.id,
                                name: classroom.name,
                                level: classroom.level,
                                capacity: classroom.capacity,
                                teacherId: classroom.teacherId,
                                institutionId: classroom.institutionId
                              });
                              setIsEditClassOpen(true);
                            }}
                            className="h-7 w-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteClass(classroom.id)}
                            className="h-7 w-7 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Roster & Rombel Members View (Active Classroom Detail) */}
      {selectedClassroom && (
        <div ref={detailRef} id="print-area" className="scroll-mt-6 bg-white dark:bg-[#0f111a] p-6 rounded-[24px] border border-black/[0.04] dark:border-white/[0.04] shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 dark:border-slate-850 pb-5 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
                  Daftar Santri: Kelas {selectedClassroom.name}
                </h2>
                <Badge variant="outline" className="rounded-lg border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold">
                  {selectedClassroom.institutionId}
                </Badge>
                <Badge variant="secondary" className="rounded-lg font-bold text-xs">
                  Tahun {academicYears.find(y => y.id === selectedClassroom.academicYearId)?.name}
                </Badge>
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Wali Kelas: <strong className="text-slate-700 dark:text-slate-350">{selectedClassroom.teacherName}</strong> | 
                Kapasitas: <strong className="text-slate-700 dark:text-slate-350">{memberCountsMap.get(selectedClassroom.id) || 0} / {selectedClassroom.capacity}</strong>
              </p>
            </div>

            {/* Actions for Roster */}
            <div className="flex flex-wrap items-center gap-2 no-print">
              <Button
                variant={showAllRosterStatus ? "secondary" : "outline"}
                size="sm"
                onClick={() => setShowAllRosterStatus(!showAllRosterStatus)}
                className="rounded-xl text-xs font-bold"
              >
                {showAllRosterStatus ? 'Tampilkan Santri Aktif Saja' : 'Tampilkan Semua Riwayat Santri'}
              </Button>
              <Button variant="outline" size="sm" onClick={handlePrintRoster} className="rounded-xl text-xs font-bold">
                <Printer className="mr-1.5 h-3.5 w-3.5" />
                Cetak Daftar Santri
              </Button>
              <Button variant="outline" size="sm" onClick={handleExportExcel} className="rounded-xl text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-950">
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                Ekspor Excel
              </Button>
              {canManageClass && (
                <Button size="sm" onClick={() => {
                  setAssignStudentName('');
                  setCapacityOverrideWarning(false);
                  setDuplicateWarning(null);
                  setIsAssignStudentOpen(true);
                }} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold">
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Tambah Santri
                </Button>
              )}
            </div>
          </div>

          {/* Bulk Action Bar for Roster */}
          {canManageClass && selectedClassroomMembers.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900 rounded-2xl no-print">
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={selectedClassroomMembers.length > 0 && selectedClassroomMembers.every(m => rosterSelectedIds.has(m.id))}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setRosterSelectedIds(new Set(selectedClassroomMembers.map(m => m.id)));
                    } else {
                      setRosterSelectedIds(new Set());
                    }
                  }}
                  className="rounded"
                />
                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  {rosterSelectedIds.size > 0 ? `${rosterSelectedIds.size} Santri Terpilih` : 'Pilih Semua Santri'}
                </span>
              </div>

              {rosterSelectedIds.size > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      setBulkTargetClassId('none');
                      setIsBulkMutationOpen(true);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold"
                  >
                    <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5" />
                    Pindahkan Terpilih ({rosterSelectedIds.size})
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRemoveStudentsBulk(Array.from(rosterSelectedIds))}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl text-xs font-bold"
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Keluarkan Terpilih ({rosterSelectedIds.size})
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Members Table */}
          {selectedClassroomMembers.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <Users className="h-8 w-8 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                {showAllRosterStatus ? 'Belum ada riwayat santri di rombel ini.' : 'Belum ada santri aktif terdaftar di rombel ini.'}
              </p>
              {canManageClass && (
                <Button variant="link" size="sm" onClick={() => setIsAssignStudentOpen(true)} className="text-emerald-600 hover:text-emerald-700 font-bold mt-1">
                  Masukkan santri ke kelas
                </Button>
              )}
            </div>
          ) : (
            <div className="border border-slate-100 dark:border-slate-850 rounded-2xl overflow-hidden">
              <Table>
                <TableHeader className="bg-slate-50/50 dark:bg-slate-900/30">
                  <TableRow>
                    {canManageClass && (
                      <TableHead className="w-10 text-center font-bold no-print">
                        <Checkbox
                          checked={selectedClassroomMembers.length > 0 && selectedClassroomMembers.every(m => rosterSelectedIds.has(m.id))}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setRosterSelectedIds(new Set(selectedClassroomMembers.map(m => m.id)));
                            } else {
                              setRosterSelectedIds(new Set());
                            }
                          }}
                          className="rounded"
                        />
                      </TableHead>
                    )}
                    <TableHead className="w-12 text-center font-bold">No</TableHead>
                    <TableHead className="font-bold">NIS/NISN</TableHead>
                    <TableHead className="font-bold">Nama Lengkap</TableHead>
                    <TableHead className="font-bold">L/P</TableHead>
                    <TableHead className="font-bold">Status Kelas</TableHead>
                    {canManageClass && <TableHead className="w-24 text-right font-bold no-print">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedClassroomMembers.map((member, index) => {
                    const student = allActiveStudents.find(s =>
                      s.id === member.studentId || (s.nama && member.studentName && s.nama.toLowerCase().trim() === member.studentName.toLowerCase().trim())
                    );

                    const formatGender = (g?: string) => {
                      if (!g) return '-';
                      const str = g.toLowerCase().trim();
                      if (str === 'l' || str === 'laki-laki' || str === 'ikhwan' || str === 'pria') return 'Laki-laki';
                      if (str === 'p' || str === 'perempuan' || str === 'akhwat' || str === 'wanita') return 'Perempuan';
                      return g;
                    };

                    const nisVal = [student?.nis, student?.nisn].filter(Boolean).join(' / ') || '-';
                    const statusVal = member.mutationStatus || 'Aktif';
                    const isChecked = rosterSelectedIds.has(member.id);

                    return (
                      <TableRow key={member.id} className={cn("hover:bg-slate-50/30 dark:hover:bg-slate-900/20", isChecked && "bg-emerald-50/20 dark:bg-emerald-950/10")}>
                        {canManageClass && (
                          <TableCell className="text-center no-print">
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={(c) => {
                                const newSet = new Set(rosterSelectedIds);
                                if (c) newSet.add(member.id);
                                else newSet.delete(member.id);
                                setRosterSelectedIds(newSet);
                              }}
                              className="rounded"
                            />
                          </TableCell>
                        )}
                        <TableCell className="text-center font-semibold text-slate-500">{index + 1}</TableCell>
                        <TableCell className="font-semibold text-slate-650 dark:text-slate-350">
                          {nisVal}
                        </TableCell>
                        <TableCell className="font-bold text-slate-800 dark:text-slate-200">
                          {member.studentName}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-650 dark:text-slate-350">
                          {formatGender(student?.jenisKelamin)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              "rounded-lg font-bold text-[10px]",
                              statusVal === 'Aktif' && "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
                              statusVal === 'Pindah' && "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
                              statusVal === 'Lulus' && "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
                              statusVal === 'Drop Out' && "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
                            )}
                          >
                            {statusVal}
                          </Badge>
                        </TableCell>
                        {canManageClass && (
                          <TableCell className="text-right no-print">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Quick Move Dropdown */}
                              <Select
                                value={member.classroomId}
                                onValueChange={(newClassId) => handleInlineQuickMoveStudent(member, newClassId)}
                              >
                                <SelectTrigger className="h-7 w-[120px] rounded-xl text-[11px] font-bold bg-slate-50 border-slate-200 dark:bg-slate-900 dark:border-slate-800">
                                  <SelectValue placeholder="Pindah Ke..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {classrooms
                                    .filter(c => c.academicYearId === selectedAcademicYearId && (selectedInst === 'all' || c.institutionId === selectedInst))
                                    .map(c => (
                                      <SelectItem key={c.id} value={c.id} className="text-xs font-semibold">
                                        Pindah ke Kelas {c.name}
                                      </SelectItem>
                                    ))
                                  }
                                </SelectContent>
                              </Select>

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openMutationModal(member)}
                                className="h-7 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 hover:text-slate-800 text-xs font-bold"
                              >
                                <ArrowRightLeft className="mr-1 h-3.5 w-3.5" />
                                Mutasi
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRemoveStudent(member.id, member.studentId, member.studentName)}
                                className="h-7 w-7 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 hover:text-rose-700"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {/* DIALOGS & MODALS */}

      {/* 1. Modal Tambah Kelas */}
      <Dialog open={isAddClassOpen} onOpenChange={setIsAddClassOpen}>
        <DialogContent className="max-w-md rounded-3xl max-h-[85vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Buat Kelas Baru</DialogTitle>
            <DialogDescription>Daftarkan rombongan belajar baru untuk tahun ajaran terpilih.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateClass} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="space-y-4 overflow-y-auto min-h-0 flex-1 py-2 pr-1">
              {(allowedInstitution === 'all' || allowedInstitution.includes(',')) && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">Lembaga</label>
                  <Select
                    value={classForm.institutionId}
                    onValueChange={(val) => setClassForm(prev => ({ ...prev, institutionId: val }))}
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue placeholder="Pilih Lembaga" />
                    </SelectTrigger>
                    <SelectContent>
                      {(allowedInstitution === 'all' || allowedInstitution.includes('SDITA')) && <SelectItem value="SDITA">SDITA</SelectItem>}
                      {(allowedInstitution === 'all' || allowedInstitution.includes('SMPITA')) && <SelectItem value="SMPITA">SMPITA</SelectItem>}
                      {(allowedInstitution === 'all' || allowedInstitution.includes('SMAITA')) && <SelectItem value="SMAITA">SMAITA</SelectItem>}
                      {(allowedInstitution === 'all' || allowedInstitution.includes('MTA')) && <SelectItem value="MTA">MTA</SelectItem>}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Tingkat Kelas</label>
                <Select
                  value={classForm.level}
                  onValueChange={(val) => {
                    setClassForm(prev => {
                      const availableNames = getClassNamesForLevel(prev.institutionId || selectedInst, val);
                      return { 
                        ...prev, 
                        level: val,
                        name: availableNames[0] || ''
                      };
                    });
                  }}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Tingkat Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {getLevelsForInstitution(classForm.institutionId || selectedInst).map(lvl => (
                      <SelectItem key={lvl} value={lvl}>Tingkat {lvl}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Nama Rombel / Kelas</label>
                <Select
                  value={classForm.name}
                  onValueChange={(val) => setClassForm(prev => ({ ...prev, name: val }))}
                  disabled={!classForm.level}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={classForm.level ? "Pilih Nama Kelas" : "Pilih tingkat kelas terlebih dahulu"} />
                  </SelectTrigger>
                  <SelectContent>
                    {getClassNamesForLevel(classForm.institutionId || selectedInst, classForm.level).map(clsName => (
                      <SelectItem key={clsName} value={clsName}>{clsName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Kapasitas Maksimal Santri</label>
                <Input
                  type="number"
                  value={classForm.capacity}
                  onChange={e => setClassForm(prev => ({ ...prev, capacity: Number(e.target.value) }))}
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Wali Kelas</label>
                <Select
                  value={classForm.teacherId}
                  onValueChange={(val) => setClassForm(prev => ({ ...prev, teacherId: val }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Wali Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {teacherStaffList.map(staff => (
                      <SelectItem key={staff.id} value={staff.id}>
                        {staff.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-3 mt-2 border-t shrink-0">
              <Button type="button" variant="outline" onClick={() => setIsAddClassOpen(false)} className="rounded-xl font-semibold">
                Batal
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold">
                Buat Kelas
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2. Modal Edit Kelas */}
      <Dialog open={isEditClassOpen} onOpenChange={setIsEditClassOpen}>
        <DialogContent className="max-w-md rounded-3xl max-h-[85vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Edit Kelas: {classForm.name}</DialogTitle>
            <DialogDescription>Perbarui data rombongan belajar terpilih.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditClass} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="space-y-4 overflow-y-auto min-h-0 flex-1 py-2 pr-1">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Tingkat Kelas</label>
                <Select
                  value={classForm.level}
                  onValueChange={(val) => {
                    setClassForm(prev => {
                      const availableNames = getClassNamesForLevel(prev.institutionId || selectedInst, val);
                      return { 
                        ...prev, 
                        level: val,
                        name: availableNames[0] || ''
                      };
                    });
                  }}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Tingkat Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {getLevelsForInstitution(classForm.institutionId || selectedInst).map(lvl => (
                      <SelectItem key={lvl} value={lvl}>Tingkat {lvl}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Nama Rombel / Kelas</label>
                <Select
                  value={classForm.name}
                  onValueChange={(val) => setClassForm(prev => ({ ...prev, name: val }))}
                  disabled={!classForm.level}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={classForm.level ? "Pilih Nama Kelas" : "Pilih tingkat kelas terlebih dahulu"} />
                  </SelectTrigger>
                  <SelectContent>
                    {getClassNamesForLevel(classForm.institutionId || selectedInst, classForm.level).map(clsName => (
                      <SelectItem key={clsName} value={clsName}>{clsName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Kapasitas Maksimal Santri</label>
                <Input
                  type="number"
                  value={classForm.capacity}
                  onChange={e => setClassForm(prev => ({ ...prev, capacity: Number(e.target.value) }))}
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Wali Kelas</label>
                <Select
                  value={classForm.teacherId}
                  onValueChange={(val) => setClassForm(prev => ({ ...prev, teacherId: val }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Wali Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {teacherStaffList.map(staff => (
                      <SelectItem key={staff.id} value={staff.id}>
                        {staff.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-3 mt-2 border-t shrink-0">
              <Button type="button" variant="outline" onClick={() => setIsEditClassOpen(false)} className="rounded-xl font-semibold">
                Batal
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold">
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3. Modal Kelola Tahun Ajaran */}
      <Dialog open={isManageYearsOpen} onOpenChange={setIsManageYearsOpen}>
        <DialogContent className="max-w-md rounded-3xl max-h-[85vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Kelola Tahun Ajaran</DialogTitle>
            <DialogDescription>Kelola master Tahun Ajaran dan tandai yang sedang aktif.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 flex-1 min-h-0 overflow-y-auto py-2 pr-1">
            {/* Input Add New Year */}
            <div className="flex items-center gap-2">
              <Input
                placeholder="Contoh: 2026/2027"
                value={newYearName}
                onChange={e => setNewYearName(e.target.value)}
                className="rounded-xl"
              />
              <Button size="sm" onClick={handleCreateYear} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex-shrink-0">
                Tambah
              </Button>
            </div>

            {/* Years List */}
            <div className="border border-slate-100 dark:border-slate-850 rounded-2xl p-2 max-h-60 overflow-y-auto space-y-1.5">
              {academicYears.map(year => (
                <div key={year.id} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-50 dark:border-slate-850">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{year.name}</span>
                    {year.isActive && (
                      <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[9px] rounded-md font-extrabold px-1.5 py-0.5">
                        AKTIF
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!year.isActive && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleSetActiveYear(year.id)}
                        className="h-8 text-xs text-emerald-600 font-bold hover:text-emerald-700"
                      >
                        Aktifkan
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDeleteYear(year.id)}
                      className="h-6 w-6 text-rose-500 hover:text-rose-750"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter className="pt-3 border-t shrink-0">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl w-full">Tutup</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 4. Modal Tambah Santri ke Kelas */}
      <Dialog open={isAssignStudentOpen} onOpenChange={(open) => {
        setIsAssignStudentOpen(open);
        if (!open) {
          setBulkSelectedIds(new Set());
          setBulkSearchQuery('');
          setAssignStudentName('');
        }
      }}>
        <DialogContent className="max-w-md rounded-3xl max-h-[90vh] flex flex-col justify-between">
          <DialogHeader className="shrink-0">
            <DialogTitle>Tambah Santri ke Kelas {selectedClassroom?.name}</DialogTitle>
            <DialogDescription>Masukkan santri baru ke dalam rombongan belajar aktif.</DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="single" className="w-full flex-1 overflow-hidden flex flex-col py-2">
            <TabsList className="w-full mb-4 shrink-0">
              <TabsTrigger value="single" className="rounded-lg text-xs font-bold py-1.5">Satu per Satu</TabsTrigger>
              <TabsTrigger value="multiple" className="rounded-lg text-xs font-bold py-1.5">Pilih Banyak ({filteredBulkStudents.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="single" className="space-y-4 flex-1 overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500">Nama Santri</label>
                <StudentSearchCombobox
                  students={studentOptionsList}
                  value={assignStudentName}
                  onChange={handleStudentSearchSelect}
                  placeholder="Pilih nama santri..."
                />
              </div>

              {/* Warnings display */}
              {duplicateWarning && (
                <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-xl p-3.5 flex items-start gap-2 text-amber-800 dark:text-amber-350 text-xs">
                  <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold leading-none">Peringatan: Santri Sudah Terdaftar</p>
                    <p className="leading-normal">
                      Santri ini sedang aktif di <strong>Kelas {duplicateWarning}</strong>. 
                      Jika dilanjutkan, statusnya di kelas tersebut akan diubah menjadi <strong>Pindah</strong> dan dipetakan ke kelas ini.
                    </p>
                  </div>
                </div>
              )}

              {capacityOverrideWarning && (
                <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 rounded-xl p-3.5 flex items-start gap-2 text-rose-800 dark:text-rose-350 text-xs">
                  <AlertTriangle className="h-5 w-5 text-rose-500 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold leading-none">Peringatan: Kapasitas Penuh</p>
                    <p className="leading-normal">
                      Kelas ini sudah penuh ({memberCountsMap.get(selectedClassId || '')} / {selectedClassroom?.capacity}).
                      Apakah Anda tetap ingin memasukkan santri ini?
                    </p>
                  </div>
                </div>
              )}

              <DialogFooter className="pt-4 shrink-0">
                <Button variant="outline" onClick={() => setIsAssignStudentOpen(false)} className="rounded-xl">
                  Batal
                </Button>
                <Button
                  onClick={handleAssignStudent}
                  disabled={!assignStudentName}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold"
                >
                  Masukkan Santri
                </Button>
              </DialogFooter>
            </TabsContent>

            <TabsContent value="multiple" className="space-y-4 flex-1 flex flex-col overflow-hidden">
              <div className="flex items-center gap-2 shrink-0">
                <Input
                  placeholder="Cari nama santri tanpa kelas..."
                  value={bulkSearchQuery}
                  onChange={(e) => setBulkSearchQuery(e.target.value)}
                  className="rounded-xl h-9 text-xs"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const allIds = filteredBulkStudents.map(s => s.id);
                    const hasAll = allIds.every(id => bulkSelectedIds.has(id));
                    const newSet = new Set(bulkSelectedIds);
                    if (hasAll) {
                      allIds.forEach(id => newSet.delete(id));
                    } else {
                      allIds.forEach(id => newSet.add(id));
                    }
                    setBulkSelectedIds(newSet);
                  }}
                  className="rounded-xl h-9 text-xs whitespace-nowrap"
                >
                  {filteredBulkStudents.map(s => s.id).every(id => bulkSelectedIds.has(id)) ? 'Deselect All' : 'Select All'}
                </Button>
              </div>

              <div className="flex-1 min-h-[150px] max-h-[300px] overflow-y-auto border border-slate-100 dark:border-slate-800 rounded-2xl p-2.5 space-y-1.5 bg-slate-50/50 dark:bg-slate-900/10">
                {filteredBulkStudents.length > 0 ? (
                  filteredBulkStudents.map(student => {
                    const isChecked = bulkSelectedIds.has(student.id);
                    return (
                      <label
                        key={student.id}
                        className={cn(
                          "flex items-center justify-between p-2 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs font-semibold text-slate-700 dark:text-slate-350",
                          isChecked && "bg-emerald-50/30 dark:bg-emerald-950/10 border border-emerald-100/30"
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              const newSet = new Set(bulkSelectedIds);
                              if (checked) {
                                newSet.add(student.id);
                              } else {
                                newSet.delete(student.id);
                              }
                              setBulkSelectedIds(newSet);
                            }}
                            className="rounded"
                          />
                          <span className="font-extrabold">{student.nama}</span>
                        </div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                          {student.tingkat}
                        </span>
                      </label>
                    );
                  })
                ) : (
                  <p className="text-center text-xs text-slate-400 py-10 font-medium">Tidak ada santri yang cocok.</p>
                )}
              </div>

              <DialogFooter className="pt-4 shrink-0">
                <Button variant="outline" onClick={() => setIsAssignStudentOpen(false)} className="rounded-xl">
                  Batal
                </Button>
                <Button
                  onClick={() => handleAssignStudentsBulk(Array.from(bulkSelectedIds))}
                  disabled={bulkSelectedIds.size === 0}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold"
                >
                  Masukkan Terpilih ({bulkSelectedIds.size})
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* 5. Modal Mutasi/Edit Status Santri */}
      <Dialog open={isMutationOpen} onOpenChange={setIsMutationOpen}>
        <DialogContent className="max-w-md rounded-3xl max-h-[85vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Mutasi / Edit Roster: {selectedMember?.studentName}</DialogTitle>
            <DialogDescription>Kelola data kepindahan atau kelulusan santri dari kelas.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 flex-1 min-h-0 overflow-y-auto pr-1">
            {/* Status Mutasi */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500">Status Santri di Rombel ini</label>
              <Select
                value={mutationForm.status}
                onValueChange={(val: any) => setMutationForm(prev => ({ ...prev, status: val }))}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Pilih Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Aktif">Aktif (Terdaftar di Roster)</SelectItem>
                  <SelectItem value="Pindah">Pindah Kelas / Keluar</SelectItem>
                  <SelectItem value="Lulus">Lulus (Pendidikan Selesai)</SelectItem>
                  <SelectItem value="Drop Out">Drop Out / Berhenti</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Target Class Selection (if status is Pindah) */}
            {mutationForm.status === 'Pindah' && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">Pindahkan Langsung Ke Kelas Lain (Opsional)</label>
                <Select
                  value={mutationForm.targetClassId}
                  onValueChange={(val) => setMutationForm(prev => ({ ...prev, targetClassId: val }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Kelas Tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Hanya Non-aktifkan dari Kelas</SelectItem>
                    {classrooms
                      .filter(c => c.id !== selectedClassId && c.academicYearId === selectedAcademicYearId && (selectedInst === 'all' || c.institutionId === selectedInst))
                      .map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          Kelas {c.name} ({c.institutionId})
                        </SelectItem>
                      ))
                    }
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <DialogFooter className="pt-3 border-t shrink-0">
            <Button variant="outline" onClick={() => setIsMutationOpen(false)} className="rounded-xl">
              Batal
            </Button>
            <Button onClick={handleMutateStudent} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold">
              Simpan Mutasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 6. Wizard Kenaikan Kelas Massal */}
      <Dialog open={isKenaikanOpen} onOpenChange={setIsKenaikanOpen}>
        <DialogContent className="max-w-2xl rounded-3xl max-h-[85vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <ArrowUpCircle className="h-6 w-6 text-violet-500" />
              Wizard Kenaikan Kelas Massal
            </DialogTitle>
            <DialogDescription>Memindahkan seluruh santri aktif dalam rombel ke kelas baru untuk Tahun Ajaran berikutnya.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-3 border-y border-slate-100 dark:border-slate-850 flex-1 min-h-0 overflow-y-auto pr-1">
            {/* Setup Form */}
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">1. Kelas Asal (Tahun Lama)</label>
                <Select
                  value={kenaikanForm.sourceClassId}
                  onValueChange={handleKenaikanSourceChange}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Kelas Asal" />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms
                      .filter(c => c.academicYearId === selectedAcademicYearId && (selectedInst === 'all' || c.institutionId === selectedInst))
                      .map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          Kelas {c.name} ({c.institutionId})
                        </SelectItem>
                      ))
                    }
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">2. Tahun Ajaran Tujuan (Tahun Baru)</label>
                <Select
                  value={kenaikanForm.targetAcademicYearId}
                  onValueChange={(val) => setKenaikanForm(prev => ({ ...prev, targetAcademicYearId: val }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Tahun Ajaran Tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears
                      .filter(y => y.id !== selectedAcademicYearId)
                      .map(y => (
                        <SelectItem key={y.id} value={y.id}>
                          {y.name} {y.isActive && '(Aktif)'}
                        </SelectItem>
                      ))
                    }
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">3. Kelas Tujuan (Tahun Baru)</label>
                <Select
                  value={kenaikanForm.targetClassId}
                  onValueChange={(val) => setKenaikanForm(prev => ({ ...prev, targetClassId: val }))}
                  disabled={!kenaikanForm.targetAcademicYearId}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Pilih Kelas Tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms
                      .filter(c => c.academicYearId === kenaikanForm.targetAcademicYearId && (selectedInst === 'all' || c.institutionId === selectedInst))
                      .map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          Kelas {c.name} ({c.institutionId})
                        </SelectItem>
                      ))
                    }
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Checklist Students */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500">
                4. Checklist Santri yang Naik Kelas ({kenaikanForm.selectedStudentIds.size})
              </label>
              <div className="border border-slate-100 dark:border-slate-850 rounded-xl p-3 max-h-52 overflow-y-auto space-y-2">
                {kenaikanForm.sourceClassId ? (
                  classroomMembers
                    .filter(m => m.classroomId === kenaikanForm.sourceClassId && m.mutationStatus === 'Aktif')
                    .map(m => {
                      const isChecked = kenaikanForm.selectedStudentIds.has(m.studentId);
                      return (
                        <div key={m.id} className="flex items-center gap-2 text-xs">
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              const newSet = new Set(kenaikanForm.selectedStudentIds);
                              if (checked) {
                                newSet.add(m.studentId);
                              } else {
                                newSet.delete(m.studentId);
                              }
                              setKenaikanForm(prev => ({ ...prev, selectedStudentIds: newSet }));
                            }}
                          />
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{m.studentName}</span>
                        </div>
                      );
                    })
                ) : (
                  <p className="text-xs text-slate-400 italic text-center py-6">Pilih kelas asal terlebih dahulu.</p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="pt-3 shrink-0">
            <Button variant="outline" onClick={() => setIsKenaikanOpen(false)} className="rounded-xl">
              Batal
            </Button>
            <Button
              onClick={handleProcessKenaikan}
              disabled={!kenaikanForm.sourceClassId || !kenaikanForm.targetClassId || kenaikanForm.selectedStudentIds.size === 0}
              className="bg-violet-650 hover:bg-violet-700 text-white rounded-xl font-bold"
            >
              Proses Kenaikan Kelas
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 7. Modal Pindah Kelas Banyak (Bulk Mutation) */}
      <Dialog open={isBulkMutationOpen} onOpenChange={setIsBulkMutationOpen}>
        <DialogContent className="max-w-md rounded-3xl max-h-[85vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Pindahkan {rosterSelectedIds.size} Santri Terpilih</DialogTitle>
            <DialogDescription>Memindahkan santri terpilih sekaligus ke kelas lain dalam 1 langkah.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 flex-1 min-h-0 overflow-y-auto pr-1">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500">Pilih Kelas Tujuan</label>
              <Select
                value={bulkTargetClassId}
                onValueChange={setBulkTargetClassId}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Pilih Kelas Tujuan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Pilih Kelas Tujuan...</SelectItem>
                  {classrooms
                    .filter(c => c.id !== selectedClassId && c.academicYearId === selectedAcademicYearId && (selectedInst === 'all' || c.institutionId === selectedInst))
                    .map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        Kelas {c.name} ({c.institutionId})
                      </SelectItem>
                    ))
                  }
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="pt-3 border-t shrink-0">
            <Button variant="outline" onClick={() => setIsBulkMutationOpen(false)} className="rounded-xl font-semibold">
              Batal
            </Button>
            <Button
              onClick={handleMutateStudentsBulk}
              disabled={bulkTargetClassId === 'none'}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold"
            >
              Pindahkan ({rosterSelectedIds.size} Santri)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
