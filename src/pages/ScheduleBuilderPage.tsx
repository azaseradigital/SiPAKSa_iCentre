import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import {
  CalendarDays, Save, Plus, Trash2, Clock, CheckCircle2, AlertCircle,
  Settings2, Users, BookOpen, Pencil, X, Check, Copy, Info, SlidersHorizontal, FileSpreadsheet, ChevronDown
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

import {
  getSubjects,
  saveSubject,
  deleteSubject,
  getTeacherTargets,
  saveTeacherTarget,
  getScheduleConfig,
  saveScheduleConfig,
  getClassSchedule,
  saveClassSchedule,
  getAllClassSchedules,
  Subject,
  TeacherTarget,
  ScheduleConfig,
  ClassSchedule,
  ScheduleSlot,
} from '@/services/scheduleService';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/contexts/AuthContext';
import { akademikApi } from '@/services/sipaksaApi';
import * as XLSX from 'xlsx';

const INSTITUTIONS = ['MTA', 'SDITA', 'SMPITA', 'SMAITA'];
const DEFAULT_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

const SUBJECT_COLORS = [
  '#ef4444','#f97316','#eab308','#22c55e','#14b8a6',
  '#3b82f6','#8b5cf6','#ec4899','#06b6d4','#84cc16',
  '#f59e0b','#10b981','#6366f1','#f43f5e','#0ea5e9'
];

interface Classroom {
  id: string;
  institutionId: string;
  name: string;
  isDeleted?: boolean;
}

const ScheduleBuilderPage = () => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { authorizedStaffList } = useAuthorizedStaff();
  const { role: userRole, position: userPosition, roles: userRoles, positions: userPositions, assignedClass } = useAuth();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teacherTargets, setTeacherTargets] = useState<TeacherTarget[]>([]);
  const [allSchedules, setAllSchedules] = useState<ClassSchedule[]>([]);

  // Resolve roles & positions
  const isAdminOrStaff = useMemo(() => {
    const cleanRole = userRole || '';
    const cleanPos = userPosition || '';
    const allRoles = userRoles || [];
    const allPositions = userPositions || [];
    return (
      cleanRole === 'admin' ||
      cleanRole === 'super_admin' ||
      cleanRole === 'superadmin' ||
      allRoles.includes('admin') ||
      allRoles.includes('super_admin') ||
      allRoles.includes('superadmin') ||
      cleanPos === 'TU' ||
      cleanPos === 'Tata Usaha' ||
      cleanPos === 'Kepala Sekolah' ||
      cleanPos === 'Admin' ||
      cleanPos === 'Super Admin' ||
      allPositions.includes('TU') ||
      allPositions.includes('Tata Usaha') ||
      allPositions.includes('Kepala Sekolah') ||
      allPositions.includes('Admin') ||
      allPositions.includes('Super Admin')
    );
  }, [userRole, userPosition, userRoles, userPositions]);

  const isWaliKelas = useMemo(() => {
    const cleanRole = userRole || '';
    const cleanPos = userPosition || '';
    const allRoles = userRoles || [];
    const allPositions = userPositions || [];
    return (
      cleanRole === 'wali_kelas' ||
      cleanPos === 'Wali Kelas' ||
      allRoles.includes('wali_kelas') ||
      allPositions.includes('Wali Kelas')
    );
  }, [userRole, userPosition, userRoles, userPositions]);

  // Selection
  const [selectedInstitution, setSelectedInstitution] = useState<string>('SDITA');
  const [selectedClass, setSelectedClass] = useState<string>('');

  // Data
  const [scheduleConfig, setScheduleConfig] = useState<ScheduleConfig | null>(null);
  const [classSchedule, setClassSchedule] = useState<ClassSchedule | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);

  // Subjects management state
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLORS[0]);
  const [savingSubject, setSavingSubject] = useState(false);

  // Teacher targets state
  const [editingTarget, setEditingTarget] = useState<string | null>(null);
  const [editTargetHours, setEditTargetHours] = useState<string>('');

  // Laporan Excel modal state
  const [showLaporanModal, setShowLaporanModal] = useState(false);

  // OPTIMIZED: Classrooms - one-time fetch (jarang berubah), sumber data Cloudflare D1
  useEffect(() => {
    akademikApi.listKelas()
      .then(list => setClassrooms(list.map(c => ({ id: c.id, institutionId: c.institutionId, name: c.name }))))
      .catch(err => {
        console.error('Gagal memuat daftar kelas:', err);
        setClassrooms([]);
      });
  }, []);

  const availableClasses = useMemo(() => {
    return classrooms.filter(c => c.institutionId === selectedInstitution).sort((a, b) => a.name.localeCompare(b.name));
  }, [classrooms, selectedInstitution]);

  const assignedClassName = useMemo(() =>
    classrooms.find(c => c.id === assignedClass)?.name || null,
    [classrooms, assignedClass]
  );

  const canEdit = useMemo(() =>
    isAdminOrStaff || (isWaliKelas && selectedClass === assignedClass),
    [isAdminOrStaff, isWaliKelas, selectedClass, assignedClass]
  );

  // Load subjects & teacher targets
  const loadSubjects = useCallback(() => {
    getSubjects().then(setSubjects);
  }, []);

  useEffect(() => {
    Promise.all([loadSubjects(), getTeacherTargets()]).then(([, targets]) => {
      if (targets) setTeacherTargets(targets);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load schedule config & all schedules for institution
  useEffect(() => {
    if (selectedInstitution) {
      setLoadingConfig(true);
      Promise.all([
        getScheduleConfig(selectedInstitution),
        getAllClassSchedules(selectedInstitution)
      ]).then(([config, schedules]) => {
        if (!config) {
          const emptyConfig: ScheduleConfig = { lembaga: selectedInstitution, days: {} };
          DEFAULT_DAYS.forEach(d => { emptyConfig.days[d] = []; });
          setScheduleConfig(emptyConfig);
        } else {
          setScheduleConfig(config);
        }
        setAllSchedules(schedules);
        setLoadingConfig(false);
      });
    }
  }, [selectedInstitution]);

  // Handle selected class defaulting
  useEffect(() => {
    if (availableClasses.length > 0) {
      if (!availableClasses.find(c => c.id === selectedClass)) {
        setSelectedClass(availableClasses[0].id);
      }
    } else {
      setSelectedClass('');
    }
  }, [availableClasses]);

  // Load specific class schedule
  useEffect(() => {
    if (selectedInstitution && selectedClass) {
      getClassSchedule(selectedInstitution, selectedClass).then(sch => {
        setClassSchedule(sch || { id: '', lembaga: selectedInstitution, kelas: selectedClass, schedules: {} });
      });
    } else {
      setClassSchedule(null);
    }
  }, [selectedInstitution, selectedClass]);

  // ── Schedule Config Handlers ──────────────────────────────────────────
  const handleAddSlot = (day: string) => {
    if (!scheduleConfig) return;
    const newConfig = { ...scheduleConfig };
    if (!newConfig.days[day]) newConfig.days[day] = [];
    newConfig.days[day].push({
      id: Math.random().toString(36).substr(2, 9),
      startTime: '07:00',
      endTime: '07:45',
      type: 'subject',
      label: `Sesi ${newConfig.days[day].filter(s => s.type === 'subject').length + 1}`
    });
    setScheduleConfig({ ...newConfig });
  };

  const handleUpdateSlot = (day: string, slotId: string, field: keyof ScheduleSlot, value: any) => {
    if (!scheduleConfig) return;
    const newConfig = { ...scheduleConfig };
    const slot = newConfig.days[day].find(s => s.id === slotId);
    if (slot) { (slot as any)[field] = value; setScheduleConfig({ ...newConfig }); }
  };

  const handleDeleteSlot = (day: string, slotId: string) => {
    if (!scheduleConfig) return;
    const newConfig = { ...scheduleConfig };
    newConfig.days[day] = newConfig.days[day].filter(s => s.id !== slotId);
    setScheduleConfig({ ...newConfig });
  };

  const handleCopyDaySlots = (fromDay: string, toDay: string) => {
    if (!scheduleConfig) return;
    const newConfig = { ...scheduleConfig };
    const fromSlots = (newConfig.days[fromDay] || []).map(s => ({
      ...s, id: Math.random().toString(36).substr(2, 9)
    }));
    newConfig.days[toDay] = fromSlots;
    setScheduleConfig({ ...newConfig });
    toast({ title: 'Disalin', description: `Sesi ${fromDay} berhasil disalin ke ${toDay}.` });
  };

  const saveConfig = async () => {
    if (!scheduleConfig) return;
    setSavingConfig(true);
    try {
      await saveScheduleConfig(scheduleConfig);
      toast({ title: 'Berhasil', description: 'Pengaturan sesi waktu berhasil disimpan.' });
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan pengaturan sesi waktu.', variant: 'destructive' });
    } finally {
      setSavingConfig(false);
    }
  };

  // ── Class Schedule Handlers ───────────────────────────────────────────
  const handleUpdateClassSchedule = (day: string, slotId: string, subjectId: string, teacherEmail: string) => {
    if (!classSchedule || !canEdit) return;
    const newSch = { ...classSchedule };
    if (!newSch.schedules[day]) newSch.schedules[day] = [];
    const existingIndex = newSch.schedules[day].findIndex(s => s.slotId === slotId);
    if (existingIndex >= 0) {
      newSch.schedules[day][existingIndex] = { slotId, subjectId, teacherEmail };
    } else {
      newSch.schedules[day].push({ slotId, subjectId, teacherEmail });
    }
    setClassSchedule(newSch);
  };

  const saveCurrentClassSchedule = async () => {
    if (!classSchedule || !selectedClass || !canEdit) return;
    try {
      await saveClassSchedule(classSchedule);
      const updatedAll = [...allSchedules];
      const exIndex = updatedAll.findIndex(s => s.id === classSchedule.id);
      if (exIndex >= 0) { updatedAll[exIndex] = classSchedule; } else { updatedAll.push(classSchedule); }
      setAllSchedules(updatedAll);
      const className = availableClasses.find(c => c.id === selectedClass)?.name || selectedClass;
      toast({ title: 'Berhasil', description: `Jadwal kelas ${className} disimpan.` });
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan jadwal kelas.', variant: 'destructive' });
    }
  };

  // ── Clash Detection ───────────────────────────────────────────────────
  const getClashWarning = (day: string, slotId: string, teacherEmail: string) => {
    if (!teacherEmail || teacherEmail === 'none') return null;
    for (const sch of allSchedules) {
      if (sch.id === classSchedule?.id) continue;
      const clash = (sch.schedules[day] || []).find(e => e.slotId === slotId && e.teacherEmail === teacherEmail);
      if (clash) {
        const clashClassName = classrooms.find(c => c.id === sch.kelas)?.name || sch.kelas;
        return `Bentrok: Guru mengajar di kelas ${clashClassName} jam ini`;
      }
    }
    return null;
  };

  // ── Teacher Load Map ──────────────────────────────────────────────────
  const teacherLoadMap = useMemo(() => {
    const map = new Map<string, number>();
    allSchedules.forEach(sch => {
      Object.values(sch.schedules).forEach(dayEntries => {
        dayEntries.forEach(entry => {
          if (entry.teacherEmail && entry.teacherEmail !== 'none') {
            map.set(entry.teacherEmail, (map.get(entry.teacherEmail) || 0) + 1);
          }
        });
      });
    });
    return map;
  }, [allSchedules]);

  // ── Subjects Management ───────────────────────────────────────────────
  const handleSaveSubject = async () => {
    const name = editingSubject ? editingSubject.name : newSubjectName;
    const code = editingSubject ? editingSubject.code : newSubjectCode;
    const color = editingSubject ? editingSubject.color : newSubjectColor;
    if (!name.trim()) return;
    setSavingSubject(true);
    try {
      const subject: Subject = {
        id: editingSubject?.id || Math.random().toString(36).substr(2, 9),
        name: name.trim(),
        code: code.trim().toUpperCase(),
        color
      };
      await saveSubject(subject);
      loadSubjects();
      setEditingSubject(null);
      setNewSubjectName('');
      setNewSubjectCode('');
      setNewSubjectColor(SUBJECT_COLORS[0]);
      toast({ title: 'Berhasil', description: `Mata pelajaran "${name}" disimpan.` });
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan mata pelajaran.', variant: 'destructive' });
    } finally {
      setSavingSubject(false);
    }
  };

  const handleDeleteSubject = async (id: string, name: string) => {
    const lanjut = await confirm({
      title: `Hapus mata pelajaran "${name}"?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!lanjut) return;
    try {
      await deleteSubject(id);
      loadSubjects();
      toast({ title: 'Dihapus', description: `Mata pelajaran "${name}" dihapus.` });
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menghapus mata pelajaran.', variant: 'destructive' });
    }
  };

  // ── Teacher Target Management ─────────────────────────────────────────
  const handleSaveTarget = async (email: string, name: string) => {
    const hours = parseInt(editTargetHours, 10);
    if (isNaN(hours) || hours < 0) return;
    try {
      await saveTeacherTarget({ email, name, targetHours: hours });
      const updatedTargets = await getTeacherTargets();
      setTeacherTargets(updatedTargets);
      setEditingTarget(null);
      setEditTargetHours('');
      toast({ title: 'Berhasil', description: `Target jam mengajar ${name} diperbarui.` });
    } catch {
      toast({ title: 'Gagal', description: 'Gagal menyimpan target.', variant: 'destructive' });
    }
  };

  // ── Download Master Excel (Grid) ──────────────────────────────────────
  const downloadExcelSchedule = () => {
    if (!scheduleConfig || availableClasses.length === 0) {
      toast({ title: 'Gagal', description: 'Belum ada konfigurasi jadwal untuk diekspor.', variant: 'destructive' });
      return;
    }
    const headers = ['Hari', 'Waktu', 'Sesi', ...availableClasses.map(c => c.name)];
    const rows = [headers];
    DEFAULT_DAYS.forEach(day => {
      const slots = scheduleConfig.days[day] || [];
      slots.forEach(slot => {
        const timeRange = `${slot.startTime} - ${slot.endTime}`;
        if (slot.type !== 'subject') {
          rows.push([day, timeRange, slot.label, ...availableClasses.map(() => slot.label)]);
        } else {
          const row = [day, timeRange, slot.label, ...availableClasses.map(cls => {
            const classSch = allSchedules.find(s => s.kelas === cls.id);
            const entry = classSch?.schedules?.[day]?.find(e => e.slotId === slot.id);
            if (entry && entry.subjectId !== 'none') {
              const subject = subjects.find(sub => sub.id === entry.subjectId);
              const teacher = authorizedStaffList.find(t => t.email === entry.teacherEmail);
              return `${subject?.code || subject?.name || 'Mapel'} (${teacher?.name || '-'})`;
            }
            return 'KOSONG';
          })];
          rows.push(row);
        }
      });
    });
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Jadwal Master ${selectedInstitution}`);
    worksheet['!cols'] = Array(headers.length).fill({ wch: 18 });
    XLSX.writeFile(workbook, `Jadwal_Master_${selectedInstitution}_${new Date().getFullYear()}.xlsx`);
    toast({ title: 'Unduhan Dimulai', description: 'Jadwal master berhasil diekspor ke Excel.' });
  };

  // ── Helper: build teacher-subject-class load map from allSchedules ────
  const buildTeacherLoadDetail = () => {
    // Returns: Map<teacherEmail, Map<subjectId, Map<classId, count>>>
    const detail = new Map<string, Map<string, Map<string, number>>>();
    allSchedules.forEach(sch => {
      Object.values(sch.schedules).forEach(dayEntries => {
        dayEntries.forEach(entry => {
          if (!entry.teacherEmail || entry.teacherEmail === 'none') return;
          if (!entry.subjectId || entry.subjectId === 'none') return;
          if (!detail.has(entry.teacherEmail)) detail.set(entry.teacherEmail, new Map());
          const subMap = detail.get(entry.teacherEmail)!;
          if (!subMap.has(entry.subjectId)) subMap.set(entry.subjectId, new Map());
          const classMap = subMap.get(entry.subjectId)!;
          classMap.set(sch.kelas, (classMap.get(sch.kelas) || 0) + 1);
        });
      });
    });
    return detail;
  };

  // ── Helper: write styled header SK ───────────────────────────────────
  const writeSkHeader = (_ws: XLSX.WorkSheet, lampiran: string, tentang: string, numCols: number) => {
    const tahun = new Date().getFullYear();
    const extra = Math.max(0, numCols - 3);
    const headerRows = [
      [lampiran, '', ': Keputusan Kepala', ...Array(extra).fill('')],
      ['NOMOR', '', ': ___/Skep/__/_____/' + tahun, ...Array(extra).fill('')],
      ['TANGGAL', '', ': _______________ ' + tahun, ...Array(extra).fill('')],
      ['TENTANG', '', ': ' + tentang, ...Array(extra).fill('')],
      Array(Math.max(1, numCols)).fill(''),
    ];
    return headerRows;
  };

  // ── Generate Laporan Guru Mapel ────────────────────────────────────────
  const downloadGuruMapelExcel = () => {
    if (availableClasses.length === 0) {
      toast({ title: 'Tidak ada kelas', description: 'Pilih lembaga yang memiliki data kelas terlebih dahulu.', variant: 'destructive' });
      return;
    }
    const detail = buildTeacherLoadDetail();
    const sortedClasses = [...availableClasses].sort((a, b) => a.name.localeCompare(b.name));
    const classNames = sortedClasses.map(c => c.name);
    const numCols = 4 + classNames.length + 1;
    const extraKelas = Math.max(0, classNames.length - 1);

    const skRows = writeSkHeader(XLSX.utils.aoa_to_sheet([]), 'LAMPIRAN II', 'Pembagian Tugas Mata Pelajaran Semester I TA ' + new Date().getFullYear() + '-' + (new Date().getFullYear()+1), numCols);
    const headerRow1 = ['No', 'Nama /NIY', 'Jabatan', 'Mata Pelajaran', 'Kelas', ...Array(extraKelas).fill(''), 'Jumlah Jam Per Minggu'];
    const headerRow2 = ['', '', '', '', ...classNames, ''];

    const dataRows: (string | number)[][] = [];
    let no = 1;

    authorizedStaffList.forEach(staff => {
      const subMap = detail.get(staff.email);
      if (!subMap || subMap.size === 0) return;

      let totalStaff = 0;
      let firstRow = true;

      subMap.forEach((classMap, subjectId) => {
        const subject = subjects.find(s => s.id === subjectId);
        const subjectName = subject?.name || subjectId;
        const classCounts = sortedClasses.map(c => classMap.get(c.id) || '');
        const subTotal = sortedClasses.reduce((sum, c) => sum + (classMap.get(c.id) || 0), 0);
        totalStaff += subTotal;

        if (firstRow) {
          dataRows.push([no, staff.name, 'Guru Mapel', subjectName, ...classCounts, subTotal || '']);
          firstRow = false;
        } else {
          dataRows.push(['', '', '', subjectName, ...classCounts, subTotal || '']);
        }
      });

      // Add ekstrakulikuler placeholder row
      dataRows.push(['', '', '', 'Ekstrakulikuler', 2, ...Array(extraKelas).fill(''), '']);
      totalStaff += 2;

      // Update total in first row of this teacher
      const firstRowIdx = dataRows.length - (subMap.size + 1);
      dataRows[firstRowIdx][numCols - 1] = totalStaff;

      no++;
    });

    const allRows = [...skRows, headerRow1, headerRow2, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(allRows);

    // Column widths
    ws['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 18 }, { wch: 22 }, ...Array(classNames.length).fill({ wch: 8 }), { wch: 12 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'GURU MUPEL');
    XLSX.writeFile(wb, `Jadwal_Guru_Mapel_${selectedInstitution}_${new Date().getFullYear()}.xlsx`);
    toast({ title: 'Berhasil', description: 'Laporan Guru Mapel berhasil diunduh.' });
    setShowLaporanModal(false);
  };

  // ── Generate Laporan Guru Tahfizh ─────────────────────────────────────
  const downloadGuruTahfizhExcel = () => {
    if (availableClasses.length === 0) {
      toast({ title: 'Tidak ada kelas', description: 'Pilih lembaga yang memiliki data kelas terlebih dahulu.', variant: 'destructive' });
      return;
    }
    const detail = buildTeacherLoadDetail();
    const sortedClasses = [...availableClasses].sort((a, b) => a.name.localeCompare(b.name));
    const classNames = sortedClasses.map(c => c.name);
    const numCols = 4 + classNames.length + 1;
    const extraKelas = Math.max(0, classNames.length - 1);

    const skRows = writeSkHeader(XLSX.utils.aoa_to_sheet([]), 'LAMPIRAN III', 'Pembagian Tugas Guru Tahfidz Semester I TA ' + new Date().getFullYear() + '-' + (new Date().getFullYear()+1), numCols);
    const headerRow1 = ['No', 'Nama /NIY', 'Jabatan', 'Mata Pelajaran/Tugas', 'Kelas', ...Array(extraKelas).fill(''), 'Jumlah Jam Per Minggu'];
    const headerRow2 = ['', '', '', '', ...classNames, ''];

    const dataRows: (string | number)[][] = [];
    let no = 1;

    // Filter Guru Tahfidz: those who teach subjects with 'tahfidz' or 'tahfizh' in name
    const tahfizhSubjectIds = subjects
      .filter(s => s.name.toLowerCase().includes('tahfidz') || s.name.toLowerCase().includes('tahfizh') || s.name.toLowerCase().includes('tahfidh'))
      .map(s => s.id);

    authorizedStaffList.forEach(staff => {
      const subMap = detail.get(staff.email);
      if (!subMap) return;

      const hasTahfizh = Array.from(subMap.keys()).some(sid => tahfizhSubjectIds.includes(sid));
      if (!hasTahfizh) return;

      let totalStaff = 0;
      let firstRow = true;

      subMap.forEach((classMap, subjectId) => {
        const subject = subjects.find(s => s.id === subjectId);
        const subjectName = subject?.name || subjectId;
        const classCounts = sortedClasses.map(c => classMap.get(c.id) || '');
        const subTotal = sortedClasses.reduce((sum, c) => sum + (classMap.get(c.id) || 0), 0);
        totalStaff += subTotal;

        if (firstRow) {
          dataRows.push([no, staff.name, 'Guru Tahfidz', subjectName, ...classCounts, subTotal || '']);
          firstRow = false;
        } else {
          dataRows.push(['', '', '', subjectName, ...classCounts, subTotal || '']);
        }
      });

      dataRows.push(['', '', '', 'Ekstrakulikuler', 2, ...Array(extraKelas).fill(''), '']);
      totalStaff += 2;

      const firstRowIdx = dataRows.length - (subMap.size + 1);
      dataRows[firstRowIdx][numCols - 1] = totalStaff;

      no++;
    });

    if (dataRows.length === 0) {
      toast({ title: 'Data Kosong', description: 'Tidak ada data Guru Tahfidz yang ditemukan di jadwal.', variant: 'destructive' });
      return;
    }

    const allRows = [...skRows, headerRow1, headerRow2, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(allRows);
    ws['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 18 }, { wch: 22 }, ...Array(classNames.length).fill({ wch: 8 }), { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'GURU TAHFIDZ');
    XLSX.writeFile(wb, `Jadwal_Guru_Tahfidz_${selectedInstitution}_${new Date().getFullYear()}.xlsx`);
    toast({ title: 'Berhasil', description: 'Laporan Guru Tahfidz berhasil diunduh.' });
    setShowLaporanModal(false);
  };

  // ── Generate Laporan Wali Kelas ───────────────────────────────────────
  const downloadWaliKelasExcel = () => {
    if (availableClasses.length === 0) {
      toast({ title: 'Tidak ada kelas', description: 'Pilih lembaga yang memiliki data kelas terlebih dahulu.', variant: 'destructive' });
      return;
    }
    const detail = buildTeacherLoadDetail();
    const sortedClasses = [...availableClasses].sort((a, b) => a.name.localeCompare(b.name));
    const classNames = sortedClasses.map(c => c.name);
    const numCols = 4 + classNames.length + 1;
    const extraKelas = Math.max(0, classNames.length - 1);

    const skRows = writeSkHeader(XLSX.utils.aoa_to_sheet([]), 'LAMPIRAN I', 'Pembagian Tugas Wali Kelas Semester I TA ' + new Date().getFullYear() + '-' + (new Date().getFullYear()+1), numCols);
    const headerRow1 = ['No', 'Nama /NIY', 'Jabatan', 'Mata Pelajaran/Tugas', 'Kelas', ...Array(extraKelas).fill(''), 'Jumlah Jam Per Minggu'];
    const headerRow2 = ['', '', '', '', ...classNames, ''];

    const dataRows: (string | number)[][] = [];
    let no = 1;

    // Wali kelas: find assigned class per teacher from classrooms
    authorizedStaffList.forEach(staff => {
      // Find the classroom assigned to this staff as wali kelas
      const walKelasRoom = classrooms.find(c =>
        c.institutionId === selectedInstitution &&
        (c as unknown as Record<string, string>)['waliKelasEmail'] === staff.email
      );

      const subMap = detail.get(staff.email);
      const jabatan = walKelasRoom ? `WALI KELAS ${walKelasRoom.name}` : 'Wali Kelas';

      // Only include staff who are wali kelas (have assigned classroom) OR who have jadwal
      if (!walKelasRoom && (!subMap || subMap.size === 0)) return;

      let totalStaff = 0;
      let firstRow = true;

      if (subMap && subMap.size > 0) {
        subMap.forEach((classMap, subjectId) => {
          const subject = subjects.find(s => s.id === subjectId);
          const subjectName = subject?.name || subjectId;
          const classCounts = sortedClasses.map(c => classMap.get(c.id) || '');
          const subTotal = sortedClasses.reduce((sum, c) => sum + (classMap.get(c.id) || 0), 0);
          totalStaff += subTotal;

          if (firstRow) {
            dataRows.push([no, staff.name, jabatan, subjectName, ...classCounts, subTotal || '']);
            firstRow = false;
          } else {
            dataRows.push(['', '', '', subjectName, ...classCounts, subTotal || '']);
          }
        });
      } else {
        dataRows.push([no, staff.name, jabatan, '-', ...Array(classNames.length).fill(''), 0]);
        firstRow = false;
      }

      // Ekstrakulikuler row
      dataRows.push(['', '', '', 'Ekstrakulikuler', 2, ...Array(extraKelas).fill(''), '']);
      totalStaff += 2;

      // Total jam row
      dataRows.push(['', '', '', 'Total Jam Per Minggu', ...Array(classNames.length).fill(''), totalStaff]);

      if (!firstRow) {
        const firstRowIdx = dataRows.length - (subMap ? subMap.size : 0) - 2;
        if (firstRowIdx >= 0) dataRows[firstRowIdx][numCols - 1] = '';
      }

      no++;
    });

    if (dataRows.length === 0) {
      toast({ title: 'Data Kosong', description: 'Tidak ada data Wali Kelas yang ditemukan.', variant: 'destructive' });
      return;
    }

    const allRows = [...skRows, headerRow1, headerRow2, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(allRows);
    ws['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 22 }, { wch: 22 }, ...Array(classNames.length).fill({ wch: 8 }), { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'WALI KELAS');
    XLSX.writeFile(wb, `Jadwal_Wali_Kelas_${selectedInstitution}_${new Date().getFullYear()}.xlsx`);
    toast({ title: 'Berhasil', description: 'Laporan Wali Kelas berhasil diunduh.' });
    setShowLaporanModal(false);
  };

  const handlePrint = () => {
    window.print();
  };

  // ── Render ────────────────────────────────────────────────────────────
  const hasScheduleConfig = scheduleConfig && Object.values(scheduleConfig.days).some(slots => slots.length > 0);

  if (!isAdminOrStaff && !isWaliKelas) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-red-500" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Akses Ditolak</h2>
        <p className="text-gray-500 dark:text-gray-400 max-w-md">Anda tidak memiliki hak akses untuk membuka halaman penyusunan jadwal pelajaran ini.</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-emerald-600" />
            Smart Schedule Builder
          </h1>
          <p className="text-gray-500 mt-1">Atur jadwal pelajaran dan deteksi bentrok secara otomatis.</p>
        </div>
        <div className="flex items-center gap-4 bg-white dark:bg-[#1a1d27] p-2 rounded-xl border shadow-sm">
          <Label className="text-sm font-medium">Lembaga:</Label>
          <Select value={selectedInstitution} onValueChange={v => { setSelectedInstitution(v); setSelectedClass(''); }}>
            <SelectTrigger className="w-[120px] h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INSTITUTIONS.map(inst => <SelectItem key={inst} value={inst}>{inst}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="builder" className="w-full">
        <TabsList className="w-full mb-4 no-print">
          <TabsTrigger value="builder" >
            <CalendarDays className="w-4 h-4 mr-2" /> Jadwal Kelas
          </TabsTrigger>
          <TabsTrigger value="master" >
            <SlidersHorizontal className="w-4 h-4 mr-2" /> Jadwal Master (Grid)
          </TabsTrigger>
          {isAdminOrStaff && (
            <>
              <TabsTrigger value="config" >
                <Settings2 className="w-4 h-4 mr-2" /> Pengaturan Sesi Waktu
              </TabsTrigger>
              <TabsTrigger value="subjects" >
                <BookOpen className="w-4 h-4 mr-2" /> Kelola Mata Pelajaran
                {subjects.length > 0 && (
                  <Badge className="ml-1.5 bg-violet-100 text-violet-700 text-[10px]">{subjects.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="monitoring" >
                <Users className="w-4 h-4 mr-2" /> Monitoring Beban Guru
              </TabsTrigger>
            </>
          )}
        </TabsList>

        {/* ── TAB 1: Jadwal Kelas ── */}
        <TabsContent value="builder">
          <Card className="border-emerald-100 shadow-sm">
            <CardHeader className="bg-emerald-50/50 border-b border-emerald-100 flex flex-row items-center justify-between py-4 flex-wrap gap-3">
              <div>
                <CardTitle className="text-emerald-800">Susun Jadwal Kelas</CardTitle>
                <CardDescription>Isi mata pelajaran dan guru untuk tiap slot waktu.</CardDescription>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger className="w-[160px] bg-white">
                    <SelectValue placeholder="Pilih Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableClasses.length === 0 ? (
                      <div className="p-3 text-xs text-slate-400 italic">Tidak ada kelas untuk {selectedInstitution}</div>
                    ) : (
                      availableClasses.map(cls => <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>)
                    )}
                  </SelectContent>
                </Select>
                <Button
                  onClick={saveCurrentClassSchedule}
                  disabled={!selectedClass || !classSchedule || !canEdit}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  <Save className="w-4 h-4 mr-2" /> Simpan Jadwal
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {/* Read-Only Warning Banner */}
              {selectedClass && !canEdit && (
                <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex items-center gap-2 text-xs font-bold text-amber-800">
                  <Info className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>Mode Lihat-Saja: Anda hanya diperbolehkan mengedit jadwal untuk kelas yang Anda ampu ({assignedClassName || 'Belum diatur'}).</span>
                </div>
              )}
              {loadingConfig ? (
                <div className="p-8 text-center text-gray-500">Memuat konfigurasi...</div>
              ) : !hasScheduleConfig ? (
                <div className="p-10 text-center space-y-3">
                  <Info className="w-10 h-10 text-blue-300 mx-auto" />
                  <p className="text-gray-600 font-semibold">Sesi Waktu Belum Dikonfigurasi</p>
                  <p className="text-sm text-gray-400">
                    Buka tab <strong>Pengaturan Sesi Waktu</strong> untuk menambahkan jam pelajaran terlebih dahulu.
                  </p>
                </div>
              ) : !selectedClass ? (
                <div className="p-10 text-center space-y-3">
                  <CalendarDays className="w-10 h-10 text-emerald-300 mx-auto" />
                  <p className="text-gray-600 font-semibold">Pilih kelas untuk mulai menyusun jadwal</p>
                  <p className="text-sm text-gray-400">Gunakan dropdown "Pilih Kelas" di atas.</p>
                </div>
              ) : subjects.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <BookOpen className="w-10 h-10 text-violet-300 mx-auto" />
                  <p className="text-gray-600 font-semibold">Belum Ada Mata Pelajaran</p>
                  <p className="text-sm text-gray-400">
                    Buka tab <strong>Kelola Mata Pelajaran</strong> untuk menambahkan mapel terlebih dahulu.
                  </p>
                </div>
              ) : (
                <div className="min-w-[900px] p-6 grid gap-6">
                  {DEFAULT_DAYS.map(day => {
                    const slots = scheduleConfig?.days[day] || [];
                    if (slots.length === 0) return null;
                    return (
                      <div key={day} className="border rounded-xl overflow-hidden shadow-sm">
                        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2.5 font-bold text-slate-700 border-b flex items-center justify-between">
                          <span>{day}</span>
                          <span className="text-xs text-slate-400 font-normal">{slots.length} sesi</span>
                        </div>
                        <div className="divide-y">
                          {slots.map(slot => {
                            const entry = classSchedule?.schedules?.[day]?.find(e => e.slotId === slot.id);
                            if (slot.type !== 'subject') {
                              return (
                                <div key={slot.id} className="bg-slate-50 px-4 py-3 flex items-center gap-3 text-sm text-slate-500">
                                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="font-medium">{slot.startTime} – {slot.endTime}</span>
                                  <Badge variant="outline" className="text-[10px] font-bold">
                                    {slot.type === 'break' ? 'Istirahat' : slot.label}
                                  </Badge>
                                </div>
                              );
                            }
                            const clashWarn = getClashWarning(day, slot.id, entry?.teacherEmail || '');
                            return (
                              <div key={slot.id} className={`px-4 py-3 flex items-center gap-4 ${clashWarn ? 'bg-red-50' : 'hover:bg-slate-50/80'} transition-colors`}>
                                <div className="w-28 flex-shrink-0">
                                  <p className="text-sm font-bold text-slate-700">{slot.startTime} – {slot.endTime}</p>
                                  <p className="text-xs text-slate-400">{slot.label}</p>
                                </div>
                                <div className="flex-1 grid grid-cols-2 gap-3">
                                  {/* Subject selector */}
                                  <Select
                                    value={entry?.subjectId || 'none'}
                                    onValueChange={val => handleUpdateClassSchedule(day, slot.id, val, entry?.teacherEmail || 'none')}
                                    disabled={!canEdit}
                                  >
                                    <SelectTrigger className="bg-white">
                                      <SelectValue placeholder="Pilih Mapel" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="none" className="text-slate-400">– Kosong –</SelectItem>
                                      {subjects.map(s => (
                                        <SelectItem key={s.id} value={s.id}>
                                          <div className="flex items-center gap-2">
                                            <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                                            <span>{s.name}</span>
                                            {s.code && <span className="text-slate-400 text-xs">({s.code})</span>}
                                          </div>
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>

                                  {/* Teacher selector */}
                                  <div className="relative">
                                    <Select
                                      value={entry?.teacherEmail || 'none'}
                                      onValueChange={val => handleUpdateClassSchedule(day, slot.id, entry?.subjectId || 'none', val)}
                                      disabled={!canEdit}
                                    >
                                      <SelectTrigger className={`bg-white ${clashWarn ? 'border-red-400 text-red-600' : ''}`}>
                                        <SelectValue placeholder="Pilih Guru" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="none" className="text-slate-400">– Kosong –</SelectItem>
                                        {authorizedStaffList.map(t => (
                                          <SelectItem key={t.email} value={t.email}>{t.name}</SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    {clashWarn && (
                                      <div className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                                        <AlertCircle className="w-3 h-3 shrink-0" /> {clashWarn}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 2: Pengaturan Sesi Waktu ── */}
        <TabsContent value="config">
          <Card className="border-blue-100 shadow-sm">
            <CardHeader className="bg-blue-50/50 border-b border-blue-100 flex flex-row items-center justify-between py-4">
              <div>
                <CardTitle className="text-blue-800">Pengaturan Waktu (Sesi)</CardTitle>
                <CardDescription>Buat jam masuk, istirahat, dan sesi pelajaran untuk {selectedInstitution}.</CardDescription>
              </div>
              <Button onClick={saveConfig} disabled={savingConfig} className="bg-blue-600 hover:bg-blue-700">
                {savingConfig ? 'Menyimpan...' : <><Save className="w-4 h-4 mr-2" /> Simpan Sesi</>}
              </Button>
            </CardHeader>
            <CardContent className="p-6">
              {loadingConfig ? (
                <div className="text-center py-8 text-slate-500">Memuat...</div>
              ) : (
                <div className="grid gap-8">
                  {DEFAULT_DAYS.map(day => (
                    <div key={day} className="space-y-3">
                      <div className="flex items-center justify-between border-b pb-2">
                        <h3 className="font-bold text-lg">{day}</h3>
                        <div className="flex gap-2">
                          {/* Copy from previous day button */}
                          {DEFAULT_DAYS.indexOf(day) > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-slate-500 hover:text-blue-600"
                              onClick={() => handleCopyDaySlots(DEFAULT_DAYS[DEFAULT_DAYS.indexOf(day) - 1], day)}
                            >
                              <Copy className="w-3.5 h-3.5 mr-1" />
                              Salin dari {DEFAULT_DAYS[DEFAULT_DAYS.indexOf(day) - 1]}
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={() => handleAddSlot(day)}>
                            <Plus className="w-4 h-4 mr-1" /> Tambah Sesi
                          </Button>
                        </div>
                      </div>
                      {(!scheduleConfig?.days[day] || scheduleConfig.days[day].length === 0) ? (
                        <div className="text-sm text-gray-400 italic py-2">Belum ada sesi di hari ini. Klik "Tambah Sesi".</div>
                      ) : (
                        <div className="space-y-2">
                          {scheduleConfig.days[day].map((slot, idx) => (
                            <div key={slot.id} className="flex flex-wrap md:flex-nowrap items-center gap-3 bg-slate-50 dark:bg-slate-900 p-2.5 rounded-lg border">
                              <div className="text-xs font-bold text-slate-400 w-6 text-center shrink-0">{idx + 1}</div>
                              <Input
                                type="time"
                                value={slot.startTime}
                                onChange={e => handleUpdateSlot(day, slot.id, 'startTime', e.target.value)}
                                className="w-28"
                              />
                              <span className="text-slate-400">–</span>
                              <Input
                                type="time"
                                value={slot.endTime}
                                onChange={e => handleUpdateSlot(day, slot.id, 'endTime', e.target.value)}
                                className="w-28"
                              />
                              <Select value={slot.type} onValueChange={v => handleUpdateSlot(day, slot.id, 'type', v)}>
                                <SelectTrigger className="w-[160px] bg-white">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="subject">📚 Pelajaran</SelectItem>
                                  <SelectItem value="break">☕ Istirahat / Sholat</SelectItem>
                                  <SelectItem value="custom">🎯 Kustom (Upacara dll)</SelectItem>
                                </SelectContent>
                              </Select>
                              <Input
                                value={slot.label}
                                onChange={e => handleUpdateSlot(day, slot.id, 'label', e.target.value)}
                                placeholder="Label (Sesi 1 / Istirahat / Upacara)"
                                className="flex-1 min-w-[150px]"
                              />
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteSlot(day, slot.id)}
                                className="text-red-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 3: Kelola Mata Pelajaran ── */}
        <TabsContent value="subjects">
          <Card className="border-violet-100 shadow-sm">
            <CardHeader className="bg-violet-50/50 border-b border-violet-100 py-4">
              <CardTitle className="text-violet-800">Kelola Mata Pelajaran</CardTitle>
              <CardDescription>Tambah dan kelola daftar mata pelajaran yang tersedia di seluruh jadwal.</CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid md:grid-cols-2 gap-8">
                {/* Form tambah / edit */}
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-700 border-b pb-2">
                    {editingSubject ? '✏️ Edit Mata Pelajaran' : '➕ Tambah Mata Pelajaran Baru'}
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs font-bold text-slate-600 mb-1 block">Nama Mata Pelajaran *</Label>
                      <Input
                        value={editingSubject ? editingSubject.name : newSubjectName}
                        onChange={e => editingSubject
                          ? setEditingSubject({ ...editingSubject, name: e.target.value })
                          : setNewSubjectName(e.target.value)
                        }
                        placeholder="Contoh: Matematika, Bahasa Indonesia"
                        className="h-10"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-bold text-slate-600 mb-1 block">Kode Singkat</Label>
                      <Input
                        value={editingSubject ? editingSubject.code : newSubjectCode}
                        onChange={e => editingSubject
                          ? setEditingSubject({ ...editingSubject, code: e.target.value.toUpperCase() })
                          : setNewSubjectCode(e.target.value.toUpperCase())
                        }
                        placeholder="Contoh: MTK, B.IND, IPA"
                        maxLength={8}
                        className="h-10 w-32"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-bold text-slate-600 mb-1 block">Warna</Label>
                      <div className="flex flex-wrap gap-2">
                        {SUBJECT_COLORS.map(color => {
                          const current = editingSubject ? editingSubject.color : newSubjectColor;
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => editingSubject
                                ? setEditingSubject({ ...editingSubject, color })
                                : setNewSubjectColor(color)
                              }
                              className={`w-7 h-7 rounded-full border-2 transition-transform ${current === color ? 'border-slate-800 scale-125' : 'border-white'}`}
                              style={{ backgroundColor: color }}
                            />
                          );
                        })}
                      </div>
                    </div>
                    {/* Preview */}
                    {(editingSubject?.name || newSubjectName) && (
                      <div className="flex items-center gap-2 bg-slate-50 rounded-lg p-3 border">
                        <div
                          className="w-4 h-4 rounded-full shrink-0"
                          style={{ backgroundColor: editingSubject ? editingSubject.color : newSubjectColor }}
                        />
                        <span className="font-semibold text-slate-700">
                          {editingSubject ? editingSubject.name : newSubjectName}
                        </span>
                        {(editingSubject?.code || newSubjectCode) && (
                          <Badge variant="outline" className="text-[10px]">
                            {editingSubject ? editingSubject.code : newSubjectCode}
                          </Badge>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2 pt-1">
                      <Button
                        onClick={handleSaveSubject}
                        disabled={savingSubject || !(editingSubject ? editingSubject.name : newSubjectName).trim()}
                        className={editingSubject ? 'bg-violet-600 hover:bg-violet-700' : 'bg-violet-600 hover:bg-violet-700'}
                      >
                        {savingSubject ? 'Menyimpan...' : <><Check className="w-4 h-4 mr-1" /> {editingSubject ? 'Simpan Perubahan' : 'Tambahkan'}</>}
                      </Button>
                      {editingSubject && (
                        <Button variant="outline" onClick={() => setEditingSubject(null)}>
                          <X className="w-4 h-4 mr-1" /> Batal
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* List of subjects */}
                <div>
                  <h3 className="font-bold text-slate-700 border-b pb-2 mb-3">
                    Daftar Mata Pelajaran ({subjects.length})
                  </h3>
                  {subjects.length === 0 ? (
                    <div className="text-sm text-slate-400 italic py-4 text-center">
                      Belum ada mata pelajaran. Tambahkan di sebelah kiri.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                      {subjects.map(s => (
                        <div key={s.id} className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-100 group">
                          <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-slate-800 text-sm truncate">{s.name}</p>
                            {s.code && <p className="text-xs text-slate-400">{s.code}</p>}
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-blue-500 hover:bg-blue-50"
                              onClick={() => setEditingSubject(s)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-red-500 hover:bg-red-50"
                              onClick={() => handleDeleteSubject(s.id, s.name)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 4: Monitoring Beban Guru ── */}
        <TabsContent value="monitoring">
          <Card className="border-amber-100 shadow-sm">
            <CardHeader className="bg-amber-50/50 border-b border-amber-100 py-4">
              <CardTitle className="text-amber-800">Monitoring Beban Mengajar Guru</CardTitle>
              <CardDescription>Jumlah jam mengajar aktual vs target di {selectedInstitution}. Klik Target untuk mengubah.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Guru</TableHead>
                    <TableHead className="text-center">Target Jam / Minggu</TableHead>
                    <TableHead className="text-center">Jam Aktual ({selectedInstitution})</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {authorizedStaffList.map(teacher => {
                    const targetEntry = teacherTargets.find(t => t.email === teacher.email);
                    const target = targetEntry?.targetHours || 0;
                    const actual = teacherLoadMap.get(teacher.email) || 0;
                    const isEditing = editingTarget === teacher.email;

                    let statusComp = <span className="text-slate-400 text-sm">–</span>;
                    if (target > 0) {
                      if (actual > target) {
                        statusComp = <span className="text-red-600 font-medium flex items-center gap-1 text-sm"><AlertCircle className="w-3 h-3" /> Overload (+{actual - target})</span>;
                      } else if (actual < target) {
                        statusComp = <span className="text-amber-600 font-medium text-sm">Kurang {target - actual} jam</span>;
                      } else {
                        statusComp = <span className="text-emerald-600 font-medium flex items-center gap-1 text-sm"><CheckCircle2 className="w-3 h-3" /> Terpenuhi</span>;
                      }
                    }

                    return (
                      <TableRow key={teacher.email}>
                        <TableCell className="font-medium">{teacher.name}</TableCell>
                        <TableCell className="text-center">
                          {isEditing ? (
                            <div className="flex items-center justify-center gap-1">
                              <Input
                                type="number"
                                value={editTargetHours}
                                onChange={e => setEditTargetHours(e.target.value)}
                                className="w-16 h-7 text-center text-sm"
                                min={0}
                                max={50}
                              />
                              <Button size="icon" className="h-7 w-7 bg-emerald-600 hover:bg-emerald-700" onClick={() => handleSaveTarget(teacher.email, teacher.name)}>
                                <Check className="w-3 h-3" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingTarget(null)}>
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ) : (
                            <button
                              className="text-sm font-bold hover:text-blue-600 transition-colors group flex items-center gap-1 mx-auto"
                              onClick={() => { setEditingTarget(teacher.email); setEditTargetHours(String(target)); }}
                            >
                              {target > 0 ? target : <span className="text-slate-300 italic text-xs">atur target</span>}
                              <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-100 text-blue-400" />
                            </button>
                          )}
                        </TableCell>
                        <TableCell className="text-center font-bold text-slate-700">{actual}</TableCell>
                        <TableCell>{statusComp}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 5: Jadwal Master Grid (Format Excel) ── */}
        <TabsContent value="master">
          <Card className="border-sky-100 shadow-sm">
            <CardHeader className="bg-sky-50/50 border-b border-sky-100 flex flex-row items-center justify-between py-4 flex-wrap gap-3 no-print">
              <div>
                <CardTitle className="text-sky-850">Jadwal Master {selectedInstitution}</CardTitle>
                <CardDescription>Tabel rekapitulasi jadwal pelajaran dan pembagian ruang kelas.</CardDescription>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button variant="outline" className="border-sky-200 text-sky-700 hover:bg-sky-50" onClick={handlePrint}>
                  Cetak Jadwal (PDF)
                </Button>
                <Button variant="outline" className="border-sky-200 text-sky-700 hover:bg-sky-50" onClick={downloadExcelSchedule}>
                  Jadwal Grid (.xlsx)
                </Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700 flex items-center gap-2" onClick={() => setShowLaporanModal(true)}>
                  <FileSpreadsheet className="w-4 h-4" />
                  Generate Laporan Excel
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-6 overflow-x-auto">
              {!hasScheduleConfig ? (
                <div className="p-10 text-center space-y-3">
                  <Info className="w-10 h-10 text-blue-300 mx-auto" />
                  <p className="text-gray-650 font-bold">Belum Ada Sesi Waktu</p>
                  <p className="text-xs text-gray-400">Atur jam pelajaran di tab Pengaturan Sesi Waktu terlebih dahulu.</p>
                </div>
              ) : availableClasses.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <Info className="w-10 h-10 text-emerald-300 mx-auto" />
                  <p className="text-gray-650 font-bold">Tidak ada kelas aktif</p>
                  <p className="text-xs text-gray-400">Silakan daftarkan kelas baru terlebih dahulu.</p>
                </div>
              ) : (
                <div id="print-area" className="print:p-6 print:bg-white min-w-[1000px]">
                  {/* Style for print layout */}
                  <style>{`
                    @media print {
                      body * {
                        visibility: hidden !important;
                      }
                      #print-area, #print-area * {
                        visibility: visible !important;
                      }
                      #print-area {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100% !important;
                        background: white !important;
                      }
                      .no-print {
                        display: none !important;
                      }
                    }
                  `}</style>
                  
                  <div className="mb-4 text-center print:block hidden">
                    <h2 className="text-xl font-bold uppercase tracking-wider text-slate-800">Jadwal Master Pelajaran - Lembaga {selectedInstitution}</h2>
                    <p className="text-xs text-slate-400 mt-1">Dicetak otomatis dari iCentre Attauhid pada {new Date().toLocaleDateString('id-ID')}</p>
                  </div>

                  <table className="w-full border-collapse border-2 border-slate-350 text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b-2 border-slate-350">
                        <th className="border-2 border-slate-300 p-2 text-center font-black w-24">Hari</th>
                        <th className="border-2 border-slate-300 p-2 text-center font-black w-28">Waktu</th>
                        <th className="border-2 border-slate-300 p-2 text-center font-black w-20">Sesi</th>
                        {availableClasses.map(cls => (
                          <th key={cls.id} className="border-2 border-slate-300 p-2 text-center font-black bg-slate-50 min-w-[120px]">
                            {cls.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-slate-300">
                      {DEFAULT_DAYS.map(day => {
                        const slots = scheduleConfig?.days[day] || [];
                        if (slots.length === 0) return null;
                        
                        return slots.map((slot, idx) => {
                          const isBreak = slot.type !== 'subject';
                          const timeRange = `${slot.startTime} - ${slot.endTime}`;

                          return (
                            <tr key={slot.id} className={`${isBreak ? 'bg-slate-50/70 font-semibold' : 'hover:bg-slate-50/30'}`}>
                              {/* Render Day cell only once using rowSpan */}
                              {idx === 0 && (
                                <td 
                                  rowSpan={slots.length} 
                                  className="border-2 border-slate-300 p-3 text-center font-black align-middle bg-slate-100 text-slate-700 tracking-wider text-sm w-24"
                                >
                                  {day}
                                </td>
                              )}
                              
                              <td className="border-2 border-slate-300 p-2 text-center font-bold text-slate-650 w-28">
                                {timeRange}
                              </td>
                              
                              <td className="border-2 border-slate-300 p-2 text-center font-medium text-slate-500 w-20">
                                {slot.label}
                              </td>

                              {isBreak ? (
                                /* Merged cells spanning all class columns for breaks/holidays */
                                <td 
                                  colSpan={availableClasses.length} 
                                  className="border-2 border-slate-300 p-2.5 text-center font-bold text-slate-500 uppercase tracking-widest bg-slate-100/50"
                                >
                                  {slot.label}
                                </td>
                              ) : (
                                /* Regular subject cell for each classroom column */
                                availableClasses.map(cls => {
                                  const classSch = allSchedules.find(s => s.kelas === cls.id);
                                  const entry = classSch?.schedules?.[day]?.find(e => e.slotId === slot.id);
                                  
                                  if (entry && entry.subjectId !== 'none') {
                                    const subject = subjects.find(sub => sub.id === entry.subjectId);
                                    const teacher = authorizedStaffList.find(t => t.email === entry.teacherEmail);
                                    
                                    return (
                                      <td key={cls.id} className="border-2 border-slate-300 p-2 text-left" style={{ borderLeftColor: subject?.color, borderLeftWidth: '3px' }}>
                                        <div className="font-extrabold text-slate-800 text-[11px]">{subject?.name || 'Pelajaran'}</div>
                                        <div className="text-[10px] text-slate-450 mt-0.5 truncate font-semibold">{teacher?.name || '—'}</div>
                                      </td>
                                    );
                                  }

                                  return (
                                    <td key={cls.id} className="border-2 border-slate-300 p-2 text-center text-slate-350 italic">
                                      —
                                    </td>
                                  );
                                })
                              )}
                            </tr>
                          );
                        });
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Modal Pilih Jenis Laporan ── */}
      {showLaporanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowLaporanModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  Generate Laporan Excel
                </h3>
                <p className="text-xs text-slate-500 mt-1">Pilih jenis laporan yang ingin diunduh</p>
              </div>
              <button onClick={() => setShowLaporanModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Option 1: Jadwal Grid */}
              <button
                onClick={downloadExcelSchedule}
                className="w-full flex items-start gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-sky-400 hover:bg-sky-50 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0 group-hover:bg-sky-200">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Jadwal Master Grid</p>
                  <p className="text-xs text-slate-500 mt-0.5">Tabel jadwal harian per slot waktu × kelas</p>
                </div>
              </button>

              {/* Option 2: Guru Mapel */}
              <button
                onClick={downloadGuruMapelExcel}
                className="w-full flex items-start gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 group-hover:bg-emerald-200">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Laporan Guru Mapel</p>
                  <p className="text-xs text-slate-500 mt-0.5">Rekapitulasi beban mengajar guru mata pelajaran per kelas</p>
                  <p className="text-[10px] text-emerald-600 font-semibold mt-1">Format: LAMPIRAN II — sesuai SK Kepala Sekolah</p>
                </div>
              </button>

              {/* Option 3: Guru Tahfidz */}
              <button
                onClick={downloadGuruTahfizhExcel}
                className="w-full flex items-start gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-violet-400 hover:bg-violet-50 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0 group-hover:bg-violet-200">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Laporan Guru Tahfidz</p>
                  <p className="text-xs text-slate-500 mt-0.5">Rekapitulasi beban mengajar guru Tahfidz per kelas</p>
                  <p className="text-[10px] text-violet-600 font-semibold mt-1">Format: LAMPIRAN III — sesuai SK Kepala Sekolah</p>
                </div>
              </button>

              {/* Option 4: Wali Kelas */}
              <button
                onClick={downloadWaliKelasExcel}
                className="w-full flex items-start gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-amber-400 hover:bg-amber-50 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 group-hover:bg-amber-200">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Laporan Wali Kelas</p>
                  <p className="text-xs text-slate-500 mt-0.5">Rekapitulasi beban mengajar wali kelas + total jam per minggu</p>
                  <p className="text-[10px] text-amber-600 font-semibold mt-1">Format: LAMPIRAN I — sesuai SK Kepala Sekolah</p>
                </div>
              </button>
            </div>

            <p className="text-[10px] text-slate-400 mt-4 text-center">Data diambil dari jadwal kelas yang sudah diinput di sistem</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduleBuilderPage;
