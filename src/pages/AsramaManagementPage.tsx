import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Home, 
  Users, 
  UserPlus, 
  Search, 
  ChevronRight, 
  ArrowLeftRight, 
  Shield, 
  Building,
  UserCheck,
  MoreVertical,
  Filter,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronDown,
  ChevronUp,
  Upload,
  Calendar as CalendarIcon,
  Plus,
  Edit,
  Trash2,
  Save,
  RotateCcw,
  Download
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { AdminDataService, AsramaData } from '@/services/adminDataService';
import { studentsApi, attendanceApi } from '@/services/sipaksaApi';
import { getStudents, invalidateStudentCache } from '@/services/globalStudentCache';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

import { format } from 'date-fns';
import StudentPasteSelector from '@/components/StudentPasteSelector';
import { Progress } from '@/components/ui/progress';

/**
 * Normalisasi nama asrama agar pencocokan tahan terhadap perbedaan format.
 * "Asrama Sa'ad" / "Sa'ad" / "sa'ad" / "ASRAMA SA'AD" dianggap sama.
 */
const normalizeAsramaKey = (val?: string | null): string =>
  (val || '').toLowerCase().trim().replace(/^asrama[\s-]+/, '');

/** True jika santri terdaftar pada sebuah asrama (bukan Non Asrama). */
const isAssignedToAsrama = (s: { dormitory?: string | null }): boolean => {
  const key = normalizeAsramaKey(s.dormitory);
  return !!key && key !== 'non asrama';
};

const AsramaManagementPage = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { role, roles, position, positions } = useAuth();
  
  const isSuperAdmin = useMemo(() => {
    return role === 'super_admin' || 
           roles?.includes('super_admin') || 
           position === 'super_admin' || 
           positions?.includes('super_admin');
  }, [role, roles, position, positions]);

  const { authorizedStaffList } = useAuthorizedStaff();

  const [loading, setLoading] = useState(true);
  const [asramaList, setAsramaList] = useState<AsramaData[]>([]);
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedAsrama, setExpandedAsrama] = useState<string | null>(null);

  const musyrifOptions = useMemo(() => {
    const map = new Map<string, string>();
    const getNormalizedComparisonKey = (nameStr: string): string => {
      return nameStr.toLowerCase()
        .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh|akh|ukht|akhwat|ikhwan)\.?[\s\u00A0]+/i, '')
        .trim();
    };

    asramaList.forEach(a => {
      if (a.musyrif) {
        const name = a.musyrif.trim();
        const key = getNormalizedComparisonKey(name);
        if (key) map.set(key, name);
      }
    });

    authorizedStaffList.forEach(staff => {
      if (staff.name) {
        const positionLower = (staff.position || '').toLowerCase();
        const genderLower = (staff.gender || '').toLowerCase();
        
        const isMaleGender = genderLower === 'ikhwan' || genderLower === 'laki-laki' || genderLower === 'l';
        const isFemaleGender = genderLower === 'akhwat' || genderLower === 'perempuan' || genderLower === 'p';
        
        const isMalePosition = positionLower.includes('musyrif') || positionLower.includes('ustadz') || positionLower.includes('ikhwan');
        const isFemalePosition = positionLower.includes('musyrihah') || positionLower.includes('ustadzah') || positionLower.includes('akhwat');

        const nameLower = (staff.name || '').toLowerCase();
        const isMaleName = nameLower.startsWith('ustadz ') || nameLower.startsWith('ust. ') || nameLower.startsWith('akh ');
        const isFemaleName = nameLower.startsWith('ustadzah ') || nameLower.startsWith('usth. ') || nameLower.startsWith('ukht ');

        const isMale = isMaleGender || (isMalePosition && !isFemaleGender) || (isMaleName && !isFemaleGender && !isFemaleName);

        if (isMale) {
          const name = staff.name.trim();
          let formattedName = name;
          if (!/^(ustadz|ustadzah|ust|usth|kh|kyai|nyai|akh|ukht)\.?\s+/i.test(name)) {
            formattedName = `Ustadz ${name}`;
          }
          const key = getNormalizedComparisonKey(formattedName);
          if (key) {
            const existing = map.get(key);
            const hasPrefix = /^(ustadz|ustadzah|ust|usth|kh|kyai|nyai)\.?\s+/i.test(formattedName);
            if (!existing || hasPrefix) {
              map.set(key, formattedName);
            }
          }
        }
      }
    });

    return Array.from(map.values()).filter(Boolean).sort();
  }, [asramaList, authorizedStaffList]);
  
  // Tab state
  const [activeTab, setActiveTab] = useState<'asrama' | 'database' | 'transfer'>(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab === 'transfer' || tab === 'database') return tab as 'asrama' | 'database' | 'transfer';
    return 'asrama';
  });

  // Transfer Santri states
  const [sourceAsrama, setSourceAsrama] = useState<string>('');
  const [targetAsrama, setTargetAsrama] = useState<string>('');
  const [transferStudents, setTransferStudents] = useState<any[]>([]);
  const [transferSearchQuery, setTransferSearchQuery] = useState('');
  const [isProcessingTransfer, setIsProcessingTransfer] = useState(false);
  const [transferProgress, setTransferProgress] = useState(0);
  const [isConfirmTransferOpen, setIsConfirmTransferOpen] = useState(false);
  const [transferBackup, setTransferBackup] = useState<any | null>(null);
  const [showUndoOption, setShowUndoOption] = useState(false);

  // Load students for transfer when source asrama changes
  useEffect(() => {
    if (sourceAsrama) {
      const asramaStudents = studentsList
        .filter(s => normalizeAsramaKey(s.dormitory) === normalizeAsramaKey(sourceAsrama))
        .map(s => ({
          id: s.id,
          nama: s.nama,
          nis: s.nis || '',
          kelas: s.kelas || '',
          tingkat: s.tingkat || '',
          currentAsrama: s.dormitory || 'Non Asrama',
          selected: false
        }));
      setTransferStudents(asramaStudents);
    } else {
      setTransferStudents([]);
    }
  }, [sourceAsrama, studentsList]);

  // Toggle transfer student selection
  const toggleTransferStudentSelection = (studentId: string) => {
    setTransferStudents(prev => 
      prev.map(s => 
        s.id === studentId ? { ...s, selected: !s.selected } : s
      )
    );
  };

  // Select all / Deselect all for transfer
  const toggleSelectAllTransfer = () => {
    const filteredIds = filteredTransferStudents.map(s => s.id);
    const allSelected = filteredIds.every(id => 
      transferStudents.find(s => s.id === id)?.selected
    );

    setTransferStudents(prev => 
      prev.map(s => 
        filteredIds.includes(s.id) 
          ? { ...s, selected: !allSelected }
          : s
      )
    );
  };

  // Filtered transfer students
  const filteredTransferStudents = useMemo(() => {
    return transferStudents.filter(s => {
      const q = transferSearchQuery.toLowerCase().trim();
      if (!q) return true;
      return s.nama.toLowerCase().includes(q) ||
             s.nis.toLowerCase().includes(q) ||
             s.kelas.toLowerCase().includes(q);
    });
  }, [transferStudents, transferSearchQuery]);

  // Selected transfer students
  const selectedTransferStudents = useMemo(() => {
    return transferStudents.filter(s => s.selected);
  }, [transferStudents]);

  // Handle transfer submit
  const handleTransferSubmit = () => {
    if (!targetAsrama) {
      toast({ 
        title: 'Pilih Asrama Tujuan', 
        description: 'Silakan pilih asrama tujuan terlebih dahulu',
        variant: 'destructive'
      });
      return;
    }

    if (selectedTransferStudents.length === 0) {
      toast({ 
        title: 'Pilih Santri', 
        description: 'Silakan pilih santri yang akan dipindahkan',
        variant: 'destructive'
      });
      return;
    }

    if (sourceAsrama === targetAsrama) {
      toast({ 
        title: 'Asrama Sama', 
        description: 'Asrama asal dan tujuan tidak boleh sama',
        variant: 'destructive'
      });
      return;
    }

    setIsConfirmTransferOpen(true);
  };

  // Confirm transfer execution
  const executeTransfer = async () => {
    setIsProcessingTransfer(true);
    setIsConfirmTransferOpen(false);
    setTransferProgress(0);

    try {
      const backup = {
        timestamp: new Date().toISOString(),
        sourceAsrama,
        targetAsrama,
        students: selectedTransferStudents.map(s => ({
          id: s.id,
          nama: s.nama,
          previousAsrama: s.currentAsrama
        }))
      };

      setTransferProgress(50);
      await assignDormitory(
        selectedTransferStudents.map(s => s.id),
        targetAsrama
      );
      setTransferProgress(100);
      
      toast({ 
        title: 'Transfer Berhasil!', 
        description: `${selectedTransferStudents.length} santri berhasil dipindahkan ke ${targetAsrama}`,
        variant: 'success'
      });

      setTransferBackup(backup);
      setShowUndoOption(true);

      setSourceAsrama('');
      setTargetAsrama('');
      setTransferStudents([]);
      setTransferProgress(0);

      // Hide undo after 30 seconds
      setTimeout(() => {
        setShowUndoOption(false);
      }, 30000);

    } catch (error) {
      console.error(error);
      toast({ 
        title: 'Transfer Gagal', 
        description: 'Terjadi kesalahan saat memindahkan santri',
        variant: 'destructive'
      });
    } finally {
      setIsProcessingTransfer(false);
    }
  };

  // Undo transfer
  const handleUndoTransfer = async () => {
    if (!transferBackup) return;

    setIsProcessingTransfer(true);
    toast({ 
      title: 'Membatalkan transfer...', 
      description: 'Sedang mengembalikan santri ke asrama asal'
    });

    try {
      const idsByAsrama = new Map<string, string[]>();
      transferBackup.students.forEach((student: any) => {
        const previous = student.previousAsrama || '';
        const bucket = idsByAsrama.get(previous) || [];
        bucket.push(student.id);
        idsByAsrama.set(previous, bucket);
      });

      for (const [previousAsrama, ids] of idsByAsrama) {
        await assignDormitory(ids, previousAsrama);
      }
      
      toast({ 
        title: 'Undo Berhasil!', 
        description: `${transferBackup.students.length} santri berhasil dikembalikan ke ${transferBackup.sourceAsrama}`,
        variant: 'success'
      });

      setTransferBackup(null);
      setShowUndoOption(false);
    } catch (error) {
      console.error(error);
      toast({ 
        title: 'Undo Gagal', 
        description: 'Terjadi kesalahan saat membatalkan transfer',
        variant: 'destructive'
      });
    } finally {
      setIsProcessingTransfer(false);
    }
  };

  // Target asrama options
  const targetAsramaOptions = useMemo(() => {
    return asramaList.filter(a => a.name !== sourceAsrama);
  }, [asramaList, sourceAsrama]);
  
  // Database Santri tab states
  const [databaseSearchQuery, setDatabaseSearchQuery] = useState('');
  const [selectedLembaga, setSelectedLembaga] = useState('all');
  const [selectedKelasDb, setSelectedKelasDb] = useState('all');
  const [selectedAsramaFilter, setSelectedAsramaFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkAsramaName, setBulkAsramaName] = useState('');
  const [bulkMusyrifName, setBulkMusyrifName] = useState('');
  const [isProcessingBulk, setIsProcessingBulk] = useState(false);
  
  // Modal States
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [targetDormitory, setTargetDormitory] = useState('');
  
  const [isMusyrifModalOpen, setIsMusyrifModalOpen] = useState(false);
  const [selectedAsrama, setSelectedAsrama] = useState<AsramaData | null>(null);
  const [newMusyrif, setNewMusyrif] = useState('');

  // Import States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importDate, setImportDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  
  // Add Member States
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [selectedAsramaForAdd, setSelectedAsramaForAdd] = useState<AsramaData | null>(null);
  const [addMemberSearch, setAddMemberSearch] = useState('');
  const [addMemberSelectedIds, setAddMemberSelectedIds] = useState<string[]>([]);

  // Asrama CRUD States
  const [isAsramaModalOpen, setIsAsramaModalOpen] = useState(false);
  const [editingAsrama, setEditingAsrama] = useState<AsramaData | null>(null);

  const applyBoardingStudents = useCallback((rawList: any[]) => {
    const boardingStudents = (rawList || [])
      .filter(s => {
        const t = (s.tingkat || '').toUpperCase().trim();
        return t !== 'SDITA' && t !== 'SD';
      })
      .map(s => {
        if (s.dormitory === 'Asrama') {
          return { ...s, dormitory: 'Non Asrama' };
        }
        return s;
      });
    setStudentsList(boardingStudents);
  }, []);

  // Tulis asrama santri ke Cloudflare D1 lalu muat ulang daftar
  const assignDormitory = useCallback(async (ids: string[], dormitory: string) => {
    if (ids.length === 0) return;
    await studentsApi.bulkPatch(ids, { dormitory });
    invalidateStudentCache();
    applyBoardingStudents(await getStudents({ includeInactive: true }) as any[]);
  }, [applyBoardingStudents]);

  useEffect(() => {
    setLoading(true);
    const unsubAsrama = AdminDataService.subscribeToAsrama(setAsramaList);
    AdminDataService.subscribeToStudents(applyBoardingStudents);

    const timer = setTimeout(() => setLoading(false), 800);
    return () => {
      unsubAsrama();
      clearTimeout(timer);
    };
  }, []);

  // Filtered Students
  const studentsByAsrama = useMemo(() => {
    const map: Record<string, any[]> = {};
    studentsList.forEach(s => {
      const key = normalizeAsramaKey(s.dormitory) || 'tanpa asrama';
      if (!map[key]) map[key] = [];
      map[key].push(s);
    });
    return map;
  }, [studentsList]);

  const filteredAsramaList = useMemo(() => {
    if (!searchQuery) return asramaList;
    const query = searchQuery.toLowerCase();
    return asramaList.filter(a => 
      a.name.toLowerCase().includes(query) || 
      a.musyrif.toLowerCase().includes(query) ||
      a.code.toLowerCase().includes(query)
    );
  }, [asramaList, searchQuery]);

  // Database Santri computed values
  const institutions = useMemo(() => {
    const set = new Set<string>();
    studentsList.forEach(s => { 
      if (s.tingkat) set.add(s.tingkat); 
    });
    return Array.from(set).sort();
  }, [studentsList]);

  const availableKelasDb = useMemo(() => {
    const set = new Set<string>();
    studentsList.forEach(s => { 
      if (s.kelas && (selectedLembaga === 'all' || s.tingkat === selectedLembaga)) {
        set.add(s.kelas); 
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }, [studentsList, selectedLembaga]);

  const filteredDatabaseStudents = useMemo(() => {
    return studentsList.filter(s => {
      const matchesSearch = databaseSearchQuery === '' || 
        s.nama.toLowerCase().includes(databaseSearchQuery.toLowerCase()) ||
        (s.nis && s.nis.toLowerCase().includes(databaseSearchQuery.toLowerCase())) ||
        (s.nisn && s.nisn.toLowerCase().includes(databaseSearchQuery.toLowerCase()));
      
      const matchesLembaga = selectedLembaga === 'all' || s.tingkat === selectedLembaga;
      const matchesKelas = selectedKelasDb === 'all' || s.kelas === selectedKelasDb;
      
      const hasAsrama = isAssignedToAsrama(s);
      const matchesAsramaFilter = selectedAsramaFilter === 'all' || 
        (selectedAsramaFilter === 'assigned' && hasAsrama) ||
        (selectedAsramaFilter === 'unassigned' && !hasAsrama);
      
      return matchesSearch && matchesLembaga && matchesKelas && matchesAsramaFilter;
    });
  }, [studentsList, databaseSearchQuery, selectedLembaga, selectedKelasDb, selectedAsramaFilter]);

  // Database Santri functions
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

  const handleBulkAssignToAsrama = async (studentIds: string[], asramaName: string, musyrifName: string) => {
    try {
      setIsProcessingBulk(true);
      await assignDormitory(studentIds, asramaName);
      toast({ 
        title: "Berhasil!", 
        description: `${studentIds.length} santri berhasil ditambahkan ke ${asramaName}`,
        variant: "default" 
      });
    } catch (error) {
      toast({ title: "Gagal Menambahkan", variant: "destructive" });
    } finally {
      setIsProcessingBulk(false);
    }
  };

  const handleBulkAssign = async () => {
    if (selectedStudentIds.length === 0) {
      toast({ title: "Pilih Santri", description: "Silakan pilih santri yang akan ditambahkan", variant: "destructive" });
      return;
    }
    if (!bulkAsramaName.trim()) {
      toast({ title: "Lengkapi Data", description: "Nama asrama harus diisi", variant: "destructive" });
      return;
    }

    await handleBulkAssignToAsrama(selectedStudentIds, bulkAsramaName.trim(), bulkMusyrifName.trim());
    setSelectedStudentIds([]);
    setBulkAsramaName('');
    setBulkMusyrifName('');
    setIsBulkAssignOpen(false);
  };

  const handleMoveStudent = async () => {
    if (!selectedStudent) return;
    
    try {
      await assignDormitory([selectedStudent.id], targetDormitory);
      
      const message = targetDormitory === 'Non Asrama' 
        ? `${selectedStudent.nama} berhasil dikeluarkan dari asrama`
        : `${selectedStudent.nama} sekarang berada di ${targetDormitory}`;
      
      toast({
        title: "Berhasil",
        description: message,
        variant: "success"
      });
      
      setIsMoveModalOpen(false);
      setSelectedStudent(null);
      setTargetDormitory('');
    } catch (error) {
      toast({
        title: "Gagal",
        description: "Terjadi kesalahan pada server.",
        variant: "destructive"
      });
    }
  };

  const handleRemoveFromAsrama = async (student: any) => {
    const ok = await confirm({
      title: 'Keluarkan dari asrama?',
      description: `${student.nama} akan dipindahkan ke status Non Asrama.`,
      confirmLabel: 'Keluarkan',
      tone: 'danger',
    });
    if (!ok) return;
    
    try {
      await assignDormitory([student.id], 'Non Asrama');
      
      toast({
        title: "Berhasil Dikeluarkan",
        description: `${student.nama} berhasil dikeluarkan dari asrama`,
        variant: "success"
      });
    } catch (error) {
      toast({
        title: "Gagal",
        description: "Terjadi kesalahan pada server.",
        variant: "destructive"
      });
    }
  };

  const handleChangeMusyrif = async () => {
    if (!selectedAsrama || !newMusyrif) return;
    
    try {
      await AdminDataService.updateAsrama(selectedAsrama.id, {
        musyrif: newMusyrif
      });
      
      toast({
        title: "Musyrif Diperbarui",
        description: `Musyrif ${selectedAsrama.name} sekarang adalah ${newMusyrif}`,
        variant: "success"
      });
      
      setIsMusyrifModalOpen(false);
      setSelectedAsrama(null);
      setNewMusyrif('');
    } catch (error) {
      toast({
        title: "Gagal Memperbarui",
        variant: "destructive"
      });
    }
  };

  const handleAddMembersToAsrama = async () => {
    if (!selectedAsramaForAdd || addMemberSelectedIds.length === 0) return;
    
    try {
      await assignDormitory(addMemberSelectedIds, selectedAsramaForAdd.name);

      toast({
        title: "Berhasil!",
        description: `${addMemberSelectedIds.length} santri berhasil ditambahkan ke ${selectedAsramaForAdd.name}`,
        variant: "success"
      });
      
      setIsAddMemberModalOpen(false);
      setSelectedAsramaForAdd(null);
      setAddMemberSelectedIds([]);
      setAddMemberSearch('');
    } catch (error) {
      toast({ title: "Gagal", variant: "destructive" });
    }
  };

  // Asrama CRUD Handlers
  const handleSaveAsrama = async (asrama: AsramaData) => {
    try {
      if (asrama.id && !asrama.id.startsWith('temp_')) {
        await AdminDataService.updateAsrama(asrama.id, asrama);
        toast({ title: 'Berhasil', description: 'Data asrama diperbarui!', variant: 'success' });
      } else {
        await AdminDataService.createAsrama(asrama);
        toast({ title: 'Berhasil', description: 'Asrama baru ditambahkan!', variant: 'success' });
      }
      setIsAsramaModalOpen(false);
      setEditingAsrama(null);
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal simpan asrama.', variant: 'destructive' });
    }
  };

  const handleDownloadAsramaPDF = (asrama: AsramaData, members: any[]) => {
    if (!asrama) return;
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      
      const margin = 20;
      let yPos = 25;

      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(1.5);
      doc.line(margin, yPos - 5, 210 - margin, yPos - 5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(30, 41, 59);
      doc.text(`DAFTAR ANGGOTA ASRAMA ${asrama.name.toUpperCase()}`, 105, yPos + 5, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text("PONDOK PESANTREN IC AT-TAUHID BANGKA BELITUNG", 105, yPos + 11, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(16, 185, 129);
      doc.text("Tahun Ajaran: Aktif (2025/2026)", 105, yPos + 17, { align: "center" });

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(margin, yPos + 22, 210 - margin, yPos + 22);

      yPos += 32;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text("Musyrif Pembina:", margin, yPos);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      doc.text(asrama.musyrif || "Belum diatur", margin + 35, yPos);

      yPos += 6;
      doc.setFont("helvetica", "bold");
      doc.setTextColor(71, 85, 105);
      doc.text("Jumlah Penghuni:", margin, yPos);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      doc.text(`${members.length} / ${asrama.capacity} Orang`, margin + 35, yPos);

      yPos += 12;
      doc.setFillColor(16, 185, 129);
      doc.rect(margin, yPos, 210 - (margin * 2), 9, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text("NO.", margin + 4, yPos + 6);
      doc.text("NAMA LENGKAP SANTRI", margin + 18, yPos + 6);
      doc.text("KELAS", 210 - margin - 20, yPos + 6, { align: "right" });

      yPos += 9;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);

      const rowHeight = 8.5;

      members.forEach((s: any, index: number) => {
        if (index % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, yPos, 210 - (margin * 2), rowHeight, "F");
        }

        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 116, 139);
        doc.text(String(index + 1), margin + 4, yPos + 5.5);

        doc.setFont("helvetica", "bold");
        doc.setTextColor(30, 41, 59);
        doc.text(s.nama || s.name || "-", margin + 18, yPos + 5.5);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(71, 85, 105);
        doc.text(s.kelas || "-", 210 - margin - 20, yPos + 5.5, { align: "right" });

        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.3);
        doc.line(margin, yPos + rowHeight, 210 - margin, yPos + rowHeight);

        yPos += rowHeight;

        if (yPos > 270) {
          doc.addPage();
          yPos = 25;
          doc.setFillColor(16, 185, 129);
          doc.rect(margin, yPos, 210 - (margin * 2), 9, "F");
          doc.setFont("helvetica", "bold");
          doc.setTextColor(255, 255, 255);
          doc.text("NO.", margin + 4, yPos + 6);
          doc.text("NAMA LENGKAP SANTRI", margin + 18, yPos + 6);
          doc.text("KELAS", 210 - margin - 20, yPos + 6, { align: "right" });
          yPos += 9;
        }
      });

      yPos += 15;
      if (yPos > 260) {
        doc.addPage();
        yPos = 25;
      }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      const formattedDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date());
      doc.text(`Dicetak pada: ${formattedDate}`, margin, yPos);

      const fileName = `Daftar_Asrama_${asrama.name.replace(/\s+/g, '_')}.pdf`;
      doc.save(fileName);
      
      toast({ title: "Sukses", description: "Berkas PDF Asrama berhasil diunduh", variant: "success" });
    } catch (err) {
      console.error(err);
      toast({ title: "Gagal", description: "Gagal membuat berkas PDF Asrama", variant: "destructive" });
    }
  };

  const handleDeleteAsrama = async (asrama: AsramaData) => {
    const ok = await confirm({
      title: `Hapus asrama "${asrama.name}"?`,
      description: 'Semua santri di asrama ini akan dipindahkan ke status "Non Asrama".',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      // First, move all students to Non Asrama
      const studentsInAsrama = studentsList.filter(s => {
        const dormKey = normalizeAsramaKey(s.dormitory);
        return dormKey === normalizeAsramaKey(asrama.name) || (asrama.code && dormKey === normalizeAsramaKey(asrama.code));
      });

      // Then delete the asrama
      await AdminDataService.deleteAsrama(asrama.id);

      // Apply student updates if any
      if (studentsInAsrama.length > 0) {
        await assignDormitory(studentsInAsrama.map(s => s.id), 'Non Asrama');
      }

      toast({ 
        title: 'Berhasil', 
        description: `Asrama ${asrama.name} dihapus. ${studentsInAsrama.length} santri dipindahkan ke Non Asrama.`,
        variant: 'success' 
      });
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal hapus asrama.', variant: 'destructive' });
    }
  };

  const openAddAsramaModal = () => {
    setEditingAsrama({ 
      id: '', 
      code: '', 
      name: '', 
      musyrif: '', 
      capacity: 30, 
      currentOccupancy: 0, 
      isActive: true 
    });
    setIsAsramaModalOpen(true);
  };

  const openEditAsramaModal = (asrama: AsramaData) => {
    setEditingAsrama({ ...asrama });
    setIsAsramaModalOpen(true);
  };

  const availableStudentsForAdd = useMemo(() => {
    return studentsList.filter(s => {
      const hasNoDorm = !isAssignedToAsrama(s);
      const matchesSearch = addMemberSearch === '' || 
        s.nama.toLowerCase().includes(addMemberSearch.toLowerCase()) ||
        (s.nis && s.nis.toLowerCase().includes(addMemberSearch.toLowerCase()));
      return hasNoDorm && matchesSearch;
    });
  }, [studentsList, addMemberSearch]);

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsProcessingImport(true);
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json<any>(worksheet);

      const normalizeName = (name: string) => {
        if (!name) return '';
        let clean = name.toLowerCase()
          .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)\.?[\s\u00A0]+/i, '')
          .replace(/,\s*(lc|ma|spd|mpd|s\.pd|m\.pd|s\.ag|m\.ag).*$/i, '');
        return clean.replace(/[^a-z0-9]/g, '').trim();
      };

      const isNameMatch = (excelName: string, dbName: string) => {
        if (!excelName || !dbName) return false;
        
        const norm1 = normalizeName(excelName);
        const norm2 = normalizeName(dbName);
        if (norm1 === norm2) return true; // Exact normalized match
        
        // Substring match for reasonably long names
        if (norm1.length > 6 && norm2.length > 6) {
          if (norm1.includes(norm2) || norm2.includes(norm1)) return true;
        }
        
        // Word intersection match (ignoring common titles/aliases)
        const words1 = excelName.toLowerCase().replace(/[^a-z\s]/g, '').replace(/\b(m|muh|muhammad)\b/g, '').trim().split(/\s+/).filter(w => w.length > 2);
        const words2 = dbName.toLowerCase().replace(/[^a-z\s]/g, '').replace(/\b(m|muh|muhammad)\b/g, '').trim().split(/\s+/).filter(w => w.length > 2);
        
        let sharedWords = 0;
        for (const w1 of words1) {
          if (words2.includes(w1)) sharedWords++;
        }
        
        if (sharedWords >= 2) return true;
        if (words1.length === 1 && words2.length === 1 && sharedWords === 1) return true;
        
        return false;
      };

      const dormitoryGroups = new Map<string, string[]>(); // asrama -> id santri
      const absensiBatch: any[] = []; // baris "Kembali Pondok" -> D1 sekali jalan
      let updatedCount = 0;
      let absenCount = 0;
      let newAsramaCount = 0;
      const newAsramaAdded = new Map<string, string>(); // lowercase name -> key

      for (const row of data) {
        const rawName = row['Nama'] || row['Nama Santri'] || row['nama'] || row['NAMA'];
        if (!rawName) continue;
        
        // Find student in current list using fuzzy matching
        const student = studentsList.find(s => isNameMatch(rawName, s.nama));

        if (student) {
          const asrama = row['Asrama'] || row['asrama'];
          const musyrif = row['Musyrif'] || row['musyrif'];
          const jamKedatangan = row['Jam Kedatangan'] || row['jam kedatangan'] || row['Jam Masuk'];

          // Auto-create missing Asrama master record (Cloudflare D1 `dormitories`)
          if (asrama && asrama !== 'Non Asrama') {
            const asramaLower = normalizeAsramaKey(asrama);
            const existingAsrama = asramaList.find(a => normalizeAsramaKey(a.name) === asramaLower);

            if (!existingAsrama && !newAsramaAdded.has(asramaLower)) {
              newAsramaAdded.set(asramaLower, asrama);
              try {
                await AdminDataService.createAsrama({
                  code: asrama.substring(0, 3).toUpperCase(),
                  name: asrama,
                  musyrif: musyrif || '',
                  capacity: 30, // Default capacity
                  currentOccupancy: 0,
                  isActive: true
                });
                newAsramaCount++;
              } catch (asramaErr) {
                console.warn('Gagal membuat asrama baru di D1:', asramaErr);
              }
            }
          }

              let changed = false;
          if (asrama && asrama !== student.dormitory) {
            const bucket = dormitoryGroups.get(asrama) || [];
            bucket.push(student.id);
            dormitoryGroups.set(asrama, bucket);
            changed = true;
          }
          if (changed) updatedCount++;

          // Record Attendance if Jam Kedatangan is present
          if (jamKedatangan && jamKedatangan.toString().trim() !== '') {
            let dateObj = new Date();
            if (importDate) {
              const strDate = String(importDate).trim();
              const ddmmyyyy = strDate.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
              if (ddmmyyyy) {
                dateObj = new Date(parseInt(ddmmyyyy[3], 10), parseInt(ddmmyyyy[2], 10) - 1, parseInt(ddmmyyyy[1], 10), 12, 0, 0);
              } else {
                const p = new Date(strDate);
                if (!isNaN(p.getTime())) dateObj = p;
              }
            }
            // Absensi kepulangan ditulis ke Cloudflare D1 (bukan Firestore/RTDB lagi),
            // dengan id kanonik {tanggal}_Kembali Pondok_{nama} agar impor ulang berkas
            // yang sama menimpa baris yang sama, bukan membuat duplikat.
            const attendanceId = `${format(dateObj, 'yyyy-MM-dd')}_Kembali Pondok_${student.nama}`;

            absensiBatch.push({
              id: attendanceId,
              studentId: student.id,
              namaSantri: student.nama,
              status: 'Hadir',
              tanggal: format(dateObj, 'yyyy-MM-dd'),
              aktivitas: 'Kembali Pondok',
              subAktivitas: null,
              kelas: student.kelas || '',
              lembaga: student.tingkat || student.lembaga || '',
              tingkat: student.tingkat || '',
              dormitory: asrama || student.dormitory || '',
              guruHalaqah: student.guruHalaqah || '',
              jamMasuk: jamKedatangan.toString(),
              method: 'IMPORT_EXCEL_ASRAMA',
            });

            absenCount++;
          }
        }
      }

      // Absensi kepulangan dikirim sekali jalan ke Cloudflare D1 (Worker membatasi
      // 1000 baris per request, jadi dipecah per 500).
      let absensiTersimpan = 0;
      const absensiGagal: string[] = [];
      for (let i = 0; i < absensiBatch.length; i += 500) {
        const chunk = absensiBatch.slice(i, i + 500);
        try {
          const res: any = await attendanceApi.bulkUpsert(chunk);
          absensiTersimpan += Number(res?.upserted ?? chunk.length);
          if (Array.isArray(res?.errors) && res.errors.length) absensiGagal.push(...res.errors);
        } catch (attErr: any) {
          absensiGagal.push(attErr?.message || String(attErr));
        }
      }
      if (absensiGagal.length) console.warn('Gagal simpan absensi impor ke D1:', absensiGagal);

      // Dormitori ditulis ke Cloudflare D1
      const totalDormitoryAssigned = Array.from(dormitoryGroups.values()).reduce((n, ids) => n + ids.length, 0);
      if (totalDormitoryAssigned > 0) {
        for (const [asramaName, ids] of dormitoryGroups) {
          await assignDormitory(ids, asramaName);
        }
      }

      if (absensiBatch.length > 0 || totalDormitoryAssigned > 0 || absenCount > 0) {
        toast({
          title: absensiGagal.length ? 'Import Selesai (absensi sebagian gagal)' : 'Import Selesai',
          description: `Update: ${updatedCount} santri, ${absensiTersimpan}/${absenCount} absensi, dan ${newAsramaCount} Asrama baru.`,
          variant: absensiGagal.length ? 'destructive' : 'success'
        });
      } else {
        toast({ title: 'Info', description: 'Tidak ada data valid yang bisa diupdate atau diabsen.' });
      }

      setIsImportModalOpen(false);
    } catch (error: any) {
      console.error("Import Error:", error);
      toast({ title: 'Gagal Import File', description: error.message, variant: 'destructive' });
    } finally {
      setIsProcessingImport(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (loading && asramaList.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground font-medium animate-pulse">Menyiapkan data asrama...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header Section */}
      <div className="bg-gradient-to-br from-emerald-600 to-teal-800 p-8 rounded-[2rem] text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md">
              <Home className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight">Manajemen Asrama</h1>
              <p className="text-emerald-100/80 font-medium">Pusat Kendali Musyrif & Anggota Asrama</p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
              <p className="text-xs font-bold text-emerald-200 uppercase tracking-wider mb-1">Total Asrama</p>
              <p className="text-2xl font-black">{asramaList.length}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
              <p className="text-xs font-bold text-emerald-200 uppercase tracking-wider mb-1">Total Santri</p>
              <p className="text-2xl font-black">{studentsList.length}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
              <p className="text-xs font-bold text-emerald-200 uppercase tracking-wider mb-1">Terhuni</p>
              <p className="text-2xl font-black">{studentsList.filter(isAssignedToAsrama).length}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
              <p className="text-xs font-bold text-emerald-200 uppercase tracking-wider mb-1">Musyrif Aktif</p>
              <p className="text-2xl font-black">{new Set(asramaList.map(a => a.musyrif)).size}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={(value: any) => setActiveTab(value)} className="w-full">
        <TabsList className="w-full mb-6">
          <TabsTrigger 
            value="asrama" 
            className="group"
          >
            <Home size={16} className="text-muted-foreground group-data-[state=active]:text-primary-foreground transition-colors" />
            <span>Kelola Asrama</span>
            <span className="ml-1 bg-muted/60 dark:bg-muted text-foreground dark:text-foreground font-extrabold text-[10px] px-2 py-0.5 rounded-full group-data-[state=active]:bg-white group-data-[state=active]:text-primary transition-colors">
              {asramaList.length}
            </span>
          </TabsTrigger>
          <TabsTrigger 
            value="database" 
            className="group"
          >
            <Users size={16} className="text-muted-foreground group-data-[state=active]:text-primary-foreground transition-colors" />
            <span>Database Santri</span>
            <span className="ml-1 bg-muted/60 dark:bg-muted text-foreground dark:text-foreground font-extrabold text-[10px] px-2 py-0.5 rounded-full group-data-[state=active]:bg-white group-data-[state=active]:text-primary transition-colors">
              {studentsList.length}
            </span>
          </TabsTrigger>
          <TabsTrigger 
            value="transfer" 
            className="group"
          >
            <ArrowLeftRight size={16} className="text-muted-foreground group-data-[state=active]:text-primary-foreground transition-colors" />
            <span>Transfer Santri</span>
            {selectedTransferStudents.length > 0 && (
              <span className="ml-1 bg-primary text-primary-foreground font-extrabold text-[10px] px-2 py-0.5 rounded-full animate-pulse group-data-[state=active]:bg-white group-data-[state=active]:text-primary transition-colors">
                {selectedTransferStudents.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="asrama" className="space-y-6">

      {/* Control Bar */}
      <div className="flex flex-col md:flex-row gap-4 px-1">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={20} />
          <Input 
            placeholder="Cari asrama atau musyrif..." 
            className="pl-12 h-14 bg-card border-border rounded-2xl shadow-sm focus:ring-primary focus:border-primary text-base"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button 
          className="h-14 px-6 rounded-2xl bg-primary hover:bg-primary/90 shadow-sm font-bold text-primary-foreground flex gap-2 transition-colors"
          onClick={openAddAsramaModal}
        >
          <Plus size={20} />
          Tambah Asrama
        </Button>
        {isSuperAdmin && (
          <Button 
            variant="outline" 
            className="h-14 px-6 rounded-2xl border-border bg-card shadow-sm font-bold text-foreground hover:bg-muted/50 flex gap-2"
            onClick={() => navigate('/admin-panel')}
          >
            <Building size={20} />
            Kelola Database
          </Button>
        )}
        <Button 
          variant="outline" 
          className="h-14 px-6 rounded-2xl border-primary/30 bg-primary/10 shadow-sm font-bold text-primary hover:bg-primary/10 flex gap-2 transition-colors"
          onClick={() => setIsImportModalOpen(true)}
        >
          <Upload size={20} />
          Import Absen & Asrama
        </Button>
      </div>

      {/* Asrama List */}
      <div className="grid grid-cols-1 gap-6">
        {filteredAsramaList.map((asrama) => {
          const members = studentsByAsrama[normalizeAsramaKey(asrama.name)] || studentsByAsrama[normalizeAsramaKey(asrama.code)] || [];
          const isExpanded = expandedAsrama === asrama.id;
          const occupancyRate = asrama.capacity > 0 ? Math.round((members.length / asrama.capacity) * 100) : 0;
          
          return (
            <div 
              key={asrama.id} 
              className={`bg-card rounded-[2rem] border transition-all duration-300 overflow-hidden ${isExpanded ? 'border-primary/30 shadow-xl' : 'border-border shadow-sm hover:shadow-md'}`}
            >
              {/* Card Header Content */}
              <div 
                className="p-6 md:p-8 cursor-pointer flex flex-col md:flex-row md:items-center gap-6"
                onClick={() => setExpandedAsrama(isExpanded ? null : asrama.id)}
              >
                <div className={`w-20 h-20 rounded-3xl flex items-center justify-center text-3xl shadow-inner transition-colors duration-300 ${isExpanded ? 'bg-primary/10 text-primary' : 'bg-muted/50 text-muted-foreground'}`}>
                  🏠
                </div>
                
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-xl font-black text-foreground">{asrama.name}</h2>
                    <Badge variant="outline" className="rounded-lg bg-muted/50 text-muted-foreground font-bold border-border">
                      {asrama.code}
                    </Badge>
                    <Badge 
                      variant={asrama.isActive ? 'default' : 'secondary'}
                      className={`rounded-lg font-bold ${asrama.isActive ? 'bg-primary/10 text-primary border-primary/30' : 'bg-muted text-muted-foreground border-border'}`}
                    >
                      {asrama.isActive ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-y-2 gap-x-6">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Shield size={16} className="text-primary" />
                      <span className="text-sm font-bold">Musyrif:</span>
                      <span className="text-sm font-black text-foreground">{asrama.musyrif || 'Belum diatur'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users size={16} className="text-info" />
                      <span className="text-sm font-bold">Penghuni:</span>
                      <span className="text-sm font-black text-foreground">{members.length} / {asrama.capacity}</span>
                    </div>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="w-full h-2 bg-muted rounded-full mt-4 overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 rounded-full ${occupancyRate > 90 ? 'bg-destructive' : occupancyRate > 70 ? 'bg-warning' : 'bg-primary'}`}
                      style={{ width: `${Math.min(100, occupancyRate)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                   <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="rounded-full hover:bg-muted" onClick={(e) => e.stopPropagation()}>
                          <MoreVertical size={20} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-xl border-border shadow-xl">
                        <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer text-primary border-b border-border" onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadAsramaPDF(asrama, members);
                        }}>
                          <Download size={16} /> Unduh PDF Anggota
                        </DropdownMenuItem>
                        <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer" onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAsrama(asrama);
                          setNewMusyrif(asrama.musyrif);
                          setIsMusyrifModalOpen(true);
                        }}>
                          <Shield size={16} /> Ganti Musyrif
                        </DropdownMenuItem>
                        <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer" onClick={(e) => {
                          e.stopPropagation();
                          navigate('/add-student');
                        }}>
                          <UserPlus size={16} /> Tambah Santri
                        </DropdownMenuItem>
                        <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer text-amber-800 dark:text-warning" onClick={(e) => {
                          e.stopPropagation();
                          openEditAsramaModal(asrama);
                        }}>
                          <Edit size={16} /> Edit Asrama
                        </DropdownMenuItem>
                        <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer text-destructive dark:text-red-300" onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteAsrama(asrama);
                        }}>
                          <Trash2 size={16} /> Hapus Asrama
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                   </DropdownMenu>
                   <div className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                      <ChevronDown size={24} className="text-muted-foreground" />
                   </div>
                </div>
              </div>

              {/* Expanded Section: Member List */}
              {isExpanded && (
                <div className="border-t border-border bg-muted/50 p-6 md:p-8 animate-in slide-in-from-top duration-300">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-sm font-black text-muted-foreground uppercase tracking-widest">Daftar Anggota ({members.length})</h3>
                    <div className="flex gap-2">
                       <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-3 py-1">Aktif</Badge>
                       <Button 
                         size="sm"
                         variant="outline"
                         className="h-9 rounded-xl border-primary/30 text-primary hover:bg-primary/10 hover:text-primary/80 font-bold text-xs gap-1.5 shadow-sm"
                         onClick={(e) => {
                           e.stopPropagation();
                           handleDownloadAsramaPDF(asrama, members);
                         }}
                       >
                         <Download size={14} />
                         Unduh PDF
                       </Button>
                       <Button 
                         size="sm"
                         className="h-9 rounded-xl bg-primary hover:bg-primary/90 font-bold text-xs"
                         onClick={(e) => {
                           e.stopPropagation();
                           setSelectedAsramaForAdd(asrama);
                           setIsAddMemberModalOpen(true);
                         }}
                       >
                         <UserPlus size={14} className="mr-1" />
                         Tambah Santri
                       </Button>
                    </div>
                  </div>

                  {members.length === 0 ? (
                    <div className="bg-card rounded-2xl p-10 border border-dashed border-border text-center space-y-3">
                      <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mx-auto text-2xl">
                        🏠
                      </div>
                      <p className="text-muted-foreground font-bold">Belum ada santri di asrama ini.</p>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <Button 
                          size="sm"
                          className="rounded-xl bg-primary hover:bg-primary/90 font-bold text-xs shadow-xs"
                          onClick={() => {
                            setSelectedAsramaForAdd(asrama);
                            setIsAddMemberModalOpen(true);
                          }}
                        >
                          <UserPlus size={14} className="mr-1.5" />
                          + Tambah Santri ke Asrama
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="rounded-xl border-border text-muted-foreground font-bold text-xs hover:bg-muted/50"
                          onClick={() => navigate('/add-student')}
                        >
                          Daftarkan Santri Baru
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {members.map((student) => (
                        <div key={student.id} className="bg-card p-4 rounded-2xl border border-border shadow-sm flex items-center justify-between group hover:border-primary/30 hover:shadow-md transition-all">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center font-black text-xs">
                              {student.nama?.charAt(0)}
                            </div>
                            <div>
                              <p className="text-sm font-black text-foreground line-clamp-1">{student.nama}</p>
                              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-tight">Kelas {student.kelas} · {student.tingkat}</p>
                            </div>
                          </div>
                          
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                                <MoreVertical size={16} />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl border-border shadow-xl">
                              <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer" onClick={() => navigate(`/students/${student.id}`)}>
                                <Users size={14} /> Lihat Profil
                              </DropdownMenuItem>
                              <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer" onClick={() => {
                                setSelectedStudent(student);
                                setTargetDormitory(student.dormitory);
                                setIsMoveModalOpen(true);
                              }}>
                                <ArrowLeftRight size={14} /> Pindahkan Asrama
                              </DropdownMenuItem>
                              <DropdownMenuItem className="p-3 gap-2 font-bold cursor-pointer text-destructive dark:text-red-300" onClick={() => handleRemoveFromAsrama(student)}>
                                <X size={14} /> Keluarkan dari Asrama
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Empty State for Search */}
        {filteredAsramaList.length === 0 && (
          <div className="text-center py-20 bg-card rounded-[2rem] border border-dashed border-border">
             <div className="text-4xl mb-4">🔍</div>
             <p className="text-muted-foreground font-bold">Tidak ditemukan asrama dengan kata kunci "{searchQuery}"</p>
             <Button variant="link" className="text-primary font-black mt-2" onClick={() => setSearchQuery('')}>
                Hapus Pencarian
             </Button>
          </div>
        )}
      </div>
      </TabsContent>

      <TabsContent value="database" className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="rounded-3xl border-none shadow-sm bg-card p-5">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Total Santri</p>
            <p className="text-2xl font-black text-info">{studentsList.length}</p>
          </Card>
          <Card className="rounded-3xl border-none shadow-sm bg-card p-5">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Sudah Berasrama</p>
            <p className="text-2xl font-black text-primary">{studentsList.filter(isAssignedToAsrama).length}</p>
          </Card>
          <Card className="rounded-3xl border-none shadow-sm bg-card p-5">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Belum Berasrama</p>
            <p className="text-2xl font-black text-destructive dark:text-red-300">{studentsList.filter(s => !isAssignedToAsrama(s)).length}</p>
          </Card>
          <Card className="rounded-3xl border-none shadow-sm bg-card p-5">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Dipilih</p>
            <p className="text-2xl font-black text-info">{selectedStudentIds.length}</p>
          </Card>
        </div>

        {/* Control Bar */}
        <Card className="rounded-[2rem] border-none shadow-xl bg-card overflow-hidden">
          <div className="p-6 md:p-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Cari Santri</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                  <Input 
                    placeholder="Nama, NIS, NISN..." 
                    value={databaseSearchQuery}
                    onChange={(e) => setDatabaseSearchQuery(e.target.value)}
                    className="pl-12 h-14 bg-muted/50 border-none rounded-2xl font-bold text-foreground"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Lembaga</label>
                <Select value={selectedLembaga} onValueChange={setSelectedLembaga}>
                  <SelectTrigger className="h-14 bg-muted/50 border-none rounded-2xl font-bold text-foreground">
                    <SelectValue placeholder="Semua Lembaga" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-none shadow-2xl">
                    <SelectItem value="all">Semua Lembaga</SelectItem>
                    {institutions.map(inst => (
                      <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Kelas</label>
                <Select value={selectedKelasDb} onValueChange={setSelectedKelasDb}>
                  <SelectTrigger className="h-14 bg-muted/50 border-none rounded-2xl font-bold text-foreground">
                    <SelectValue placeholder="Semua Kelas" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-none shadow-2xl">
                    <SelectItem value="all">Semua Kelas</SelectItem>
                    {availableKelasDb.map(k => (
                      <SelectItem key={k} value={k}>{k}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Status Asrama</label>
                <Select value={selectedAsramaFilter} onValueChange={(v: any) => setSelectedAsramaFilter(v)}>
                  <SelectTrigger className="h-14 bg-muted/50 border-none rounded-2xl font-bold text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-none shadow-2xl">
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="assigned">Sudah Berasrama</SelectItem>
                    <SelectItem value="unassigned">Belum Berasrama</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end gap-2">
                <Button 
                  className="h-14 flex-1 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 font-black uppercase tracking-widest text-[11px] shadow-lg"
                  onClick={() => setIsBulkAssignOpen(true)}
                  disabled={selectedStudentIds.length === 0}
                >
                  <Plus className="w-4 h-4 mr-2" /> 
                  Assign ({selectedStudentIds.length})
                </Button>
              </div>
            </div>

            {selectedStudentIds.length > 0 && (
                  <div className="flex items-center gap-4 p-4 bg-primary/10 rounded-2xl border border-primary/30">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-primary" />
                      <span className="text-sm font-bold text-primary">
                        {selectedStudentIds.length} santri dipilih
                      </span>
                    </div>
                    <div className="flex gap-2 ml-auto">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={selectAllFilteredStudents}
                        className="rounded-xl font-bold border-primary/30 text-primary hover:bg-primary/10"
                      >
                        Pilih Semua ({filteredDatabaseStudents.length})
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={clearSelection}
                        className="rounded-xl font-bold border-border text-muted-foreground hover:bg-muted/50"
                      >
                        Bersihkan
                      </Button>
                      <Button 
                        variant="destructive" 
                        size="sm" 
                        onClick={async () => {
                          const ok = await confirm({
                            title: `Keluarkan ${selectedStudentIds.length} santri?`,
                            description: 'Santri terpilih akan dipindahkan ke status Non Asrama.',
                            confirmLabel: 'Keluarkan',
                            tone: 'danger',
                          });
                          if (!ok) return;
                          try {
                            await assignDormitory(selectedStudentIds, 'Non Asrama');
                            toast({ 
                              title: "Berhasil!", 
                              description: `${selectedStudentIds.length} santri berhasil dikeluarkan dari asrama`,
                              variant: "success" 
                            });
                            clearSelection();
                          } catch (error) {
                            toast({ title: "Gagal", variant: "destructive" });
                          }
                        }}
                        className="rounded-xl font-bold bg-destructive hover:bg-destructive/90"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Keluarkan dari Asrama
                      </Button>
                    </div>
                  </div>
                )}
          </div>
        </Card>

        {/* Paste Selector */}
        <Card className="rounded-[2rem] border-none shadow-xl bg-card overflow-hidden">
          <div className="p-6 md:p-8">
            <StudentPasteSelector
              students={studentsList}
              selectedIds={selectedStudentIds}
              onSelect={setSelectedStudentIds}
            />
          </div>
        </Card>

        {/* Students Table */}
        <Card className="rounded-[2rem] border-none shadow-xl bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest w-12">
                    <Checkbox
                      checked={filteredDatabaseStudents.length > 0 && filteredDatabaseStudents.every(s => selectedStudentIds.includes(s.id))}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          selectAllFilteredStudents();
                        } else {
                          clearSelection();
                        }
                      }}
                      className="border-muted-foreground/40"
                    />
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Nama Santri</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">NIS/NISN</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Kelas/Lembaga</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Status Asrama</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Asrama Saat Ini</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Musyrif</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredDatabaseStudents.length > 0 ? (
                  filteredDatabaseStudents.map((student) => {
                    const isSelected = selectedStudentIds.includes(student.id);
                    const hasAsrama = isAssignedToAsrama(student);
                    const asramaData = asramaList.find(a =>
                      normalizeAsramaKey(a.name) === normalizeAsramaKey(student.dormitory) ||
                      (a.code && normalizeAsramaKey(a.code) === normalizeAsramaKey(student.dormitory))
                    );
                    
                    return (
                      <tr 
                        key={student.id} 
                        className={`hover:bg-muted/50 transition-colors cursor-pointer ${
                          isSelected ? 'bg-primary/10 border-l-4 border-primary' : ''
                        }`}
                        onClick={() => toggleStudentSelection(student.id)}
                      >
                        <td className="px-6 py-4">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleStudentSelection(student.id)}
                          />
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-black text-foreground">{student.nama}</p>
                          <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                            {student.guruHalaqah ? `Halaqah: ${student.guruHalaqah}` : 'Belum ada halaqah'}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs font-bold text-foreground">{student.nis || '-'}</p>
                          <p className="text-[9px] font-medium text-muted-foreground">{student.nisn || '-'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant="outline" className="text-[9px] font-black border-border text-muted-foreground rounded-lg">
                            {student.kelas || '-'} / {student.tingkat || '-'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          {hasAsrama ? (
                            <Badge className="bg-primary/10 text-primary border-none text-[9px] font-black">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Sudah Berasrama
                            </Badge>
                          ) : (
                            <Badge className="bg-destructive/10 text-destructive dark:text-red-300 border-none text-[9px] font-black">
                              <AlertCircle className="w-3 h-3 mr-1" />
                              Belum Berasrama
                            </Badge>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-xs font-bold ${hasAsrama ? 'text-foreground' : 'text-muted-foreground italic'}`}>
                            {hasAsrama ? student.dormitory : 'Belum ada'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-xs font-bold ${asramaData?.musyrif ? 'text-foreground' : 'text-muted-foreground italic'}`}>
                            {asramaData?.musyrif || 'Belum ada'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 rounded-xl text-info hover:bg-info/10"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedStudent(student);
                                setTargetDormitory(student.dormitory);
                                setIsMoveModalOpen(true);
                              }}
                            >
                              <ArrowLeftRight size={14} />
                            </Button>
                            {hasAsrama && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 rounded-xl text-destructive dark:text-red-300 hover:bg-destructive/10"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveFromAsrama(student);
                                }}
                              >
                                <X size={14} />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-6 py-20 text-center text-muted-foreground font-bold uppercase tracking-widest">
                      {loading ? 'Memuat data...' : 'Tidak ada santri yang sesuai filter'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </TabsContent>

      <TabsContent value="transfer" className="space-y-6">
        {/* Undo Option Banner */}
        {showUndoOption && transferBackup && (
          <Card className="rounded-2xl border-none shadow-md bg-warning/10 border-warning/30">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AlertCircle className="text-amber-800 dark:text-warning" size={24} />
                  <div>
                    <p className="text-sm font-black text-amber-800 dark:text-warning">
                      Transfer berhasil! {transferBackup.students.length} santri dipindahkan ke {transferBackup.targetAsrama}
                    </p>
                    <p className="text-xs font-medium text-amber-800 dark:text-warning">
                      Klik "Undo" dalam 30 detik untuk membatalkan transfer
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handleUndoTransfer}
                  disabled={isProcessingTransfer}
                  variant="outline"
                  className="border-warning/30 text-amber-800 dark:text-warning hover:bg-warning/10 font-bold"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Undo Transfer
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Selection Section Card */}
        <Card className="rounded-3xl border-none shadow-sm bg-card">
          <CardHeader className="p-6 pb-2">
            <CardTitle className="text-xl font-black">Pilih Asrama</CardTitle>
            <CardDescription className="text-xs font-medium text-muted-foreground">
              Pilih asrama asal dan tujuan untuk memindahkan santri
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block ml-1">Asrama Asal</label>
                <Select value={sourceAsrama} onValueChange={setSourceAsrama}>
                  <SelectTrigger className="h-12 rounded-xl border-border bg-muted/50 font-bold">
                    <SelectValue placeholder="Pilih asrama asal" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="Non Asrama">Non Asrama</SelectItem>
                    {asramaList.map(asrama => (
                      <SelectItem key={asrama.id} value={asrama.name}>
                        <div className="flex items-center gap-2">
                          <Home className="w-4 h-4" />
                          {asrama.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block ml-1">Asrama Tujuan</label>
                <Select value={targetAsrama} onValueChange={setTargetAsrama} disabled={!sourceAsrama}>
                  <SelectTrigger className="h-12 rounded-xl border-border bg-muted/50 font-bold">
                    <SelectValue placeholder="Pilih asrama tujuan" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="Non Asrama">Non Asrama</SelectItem>
                    {targetAsramaOptions.map(asrama => (
                      <SelectItem key={asrama.id} value={asrama.name}>
                        <div className="flex items-center gap-2">
                          <Home className="w-4 h-4" />
                          {asrama.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Transfer Table & Controls */}
        {transferStudents.length > 0 && (
          <div className="space-y-4">
            {/* Control Bar */}
            <Card className="rounded-3xl border-none shadow-sm bg-card">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                    <Input
                      placeholder="Cari nama, NIS, atau kelas..."
                      value={transferSearchQuery}
                      onChange={(e) => setTransferSearchQuery(e.target.value)}
                      className="pl-10 h-11 bg-muted/50 border-none rounded-xl font-bold text-xs"
                    />
                  </div>
                  <Button
                    onClick={toggleSelectAllTransfer}
                    variant="outline"
                    className="h-11 rounded-xl font-bold border-border text-xs"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    {filteredTransferStudents.every(s => transferStudents.find(ts => ts.id === s.id)?.selected) 
                      ? 'Batal Pilih Semua' 
                      : 'Pilih Semua'
                    }
                  </Button>
                  <Button
                    onClick={handleTransferSubmit}
                    disabled={isProcessingTransfer || selectedTransferStudents.length === 0 || !targetAsrama}
                    className="h-11 rounded-xl font-black bg-primary hover:bg-primary/90 text-primary-foreground text-xs"
                  >
                    <ArrowLeftRight className="w-4 h-4 mr-2" />
                    Transfer ({selectedTransferStudents.length})
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Progress Bar */}
            {isProcessingTransfer && transferProgress > 0 && (
              <Card className="rounded-2xl border-none shadow-sm bg-card">
                <CardContent className="p-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>Memindahkan santri...</span>
                      <span>{transferProgress}%</span>
                    </div>
                    <Progress value={transferProgress} className="h-1.5" />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Table */}
            <Card className="rounded-3xl border-none shadow-sm bg-card overflow-hidden border border-border">
              <div className="overflow-x-auto">
                <table className="w-full text-foreground text-xs">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3.5 text-left text-[10px] font-black uppercase tracking-widest w-12">
                        <Checkbox
                          checked={filteredTransferStudents.length > 0 && filteredTransferStudents.every(s => 
                            transferStudents.find(ts => ts.id === s.id)?.selected
                          )}
                          onCheckedChange={toggleSelectAllTransfer}
                          className="border-muted-foreground/40"
                        />
                      </th>
                      <th className="px-6 py-3.5 text-left text-[10px] font-black uppercase tracking-widest">Nama</th>
                      <th className="px-6 py-3.5 text-left text-[10px] font-black uppercase tracking-widest">NIS</th>
                      <th className="px-6 py-3.5 text-left text-[10px] font-black uppercase tracking-widest">Kelas</th>
                      <th className="px-6 py-3.5 text-left text-[10px] font-black uppercase tracking-widest">Lembaga</th>
                      <th className="px-6 py-3.5 text-left text-[10px] font-black uppercase tracking-widest">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredTransferStudents.map((student) => {
                      const isSelected = transferStudents.find(s => s.id === student.id)?.selected || false;
                      return (
                        <tr 
                          key={student.id} 
                          className={`hover:bg-muted/50 transition-colors cursor-pointer ${
                            isSelected ? 'bg-primary/10' : ''
                          }`}
                          onClick={() => toggleTransferStudentSelection(student.id)}
                        >
                          <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleTransferStudentSelection(student.id)}
                            />
                          </td>
                          <td className="px-6 py-4 font-bold text-foreground">{student.nama}</td>
                          <td className="px-6 py-4 font-mono">{student.nis || '-'}</td>
                          <td className="px-6 py-4 font-bold">{student.kelas || '-'}</td>
                          <td className="px-6 py-4 font-bold">{student.tingkat || '-'}</td>
                          <td className="px-6 py-4">
                            <Badge variant="outline" className="bg-muted/50 border-border text-muted-foreground font-bold uppercase tracking-wider text-[9px] px-2 py-0.5">
                              {student.currentAsrama}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* Transfer Confirmation Dialog */}
        <Dialog open={isConfirmTransferOpen} onOpenChange={setIsConfirmTransferOpen}>
          <DialogContent className="rounded-3xl border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-black">Konfirmasi Transfer</DialogTitle>
              <DialogDescription className="font-bold text-muted-foreground text-xs mt-1">
                Apakah Anda yakin ingin memindahkan {selectedTransferStudents.length} santri dari <span className="text-foreground font-black">{sourceAsrama}</span> ke <span className="text-primary font-black">{targetAsrama}</span>?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 mt-4">
              <Button variant="ghost" onClick={() => setIsConfirmTransferOpen(false)} className="rounded-xl font-bold h-12 text-xs">
                Batal
              </Button>
              <Button onClick={executeTransfer} className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl h-12 font-black px-6 text-xs">
                Ya, Pindahkan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </TabsContent>
      </Tabs>

      {/* Bulk Assign Dialog */}
      <Dialog open={isBulkAssignOpen} onOpenChange={setIsBulkAssignOpen}>
        <DialogContent className="rounded-3xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Assign ke Asrama</DialogTitle>
            <DialogDescription className="font-bold text-muted-foreground">
              Tambahkan {selectedStudentIds.length} santri ke asrama
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-black text-foreground">Nama Asrama</label>
              <Select value={bulkAsramaName} onValueChange={setBulkAsramaName}>
                <SelectTrigger className="h-12 rounded-xl border-border font-bold">
                  <SelectValue placeholder="Pilih Asrama" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  <SelectItem value="Non Asrama">Non Asrama</SelectItem>
                  {asramaList.map(a => (
                    <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="bg-primary/10 p-4 rounded-2xl border border-primary/30 flex gap-3">
              <Users className="text-primary flex-shrink-0" size={20} />
              <div>
                <p className="text-sm font-bold text-primary mb-2">
                  {selectedStudentIds.length} santri akan ditambahkan
                </p>
                <div className="text-xs font-medium text-primary space-y-1 max-h-32 overflow-y-auto">
                  {selectedStudentIds.slice(0, 5).map(id => {
                    const student = studentsList.find(s => s.id === id);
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
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsBulkAssignOpen(false)} className="rounded-xl font-bold">
              Batal
            </Button>
            <Button 
              onClick={handleBulkAssign} 
              disabled={isProcessingBulk}
              className="bg-primary hover:bg-primary/90 rounded-xl font-black"
            >
              {isProcessingBulk ? 'Memproses...' : 'Assign Sekarang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MOVE STUDENT DIALOG */}
      <Dialog open={isMoveModalOpen} onOpenChange={setIsMoveModalOpen}>
        <DialogContent className="rounded-3xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Pindahkan Santri</DialogTitle>
            <DialogDescription className="font-bold text-muted-foreground">
              Pindahkan <strong>{selectedStudent?.nama}</strong> ke asrama lain.
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Pilih Asrama Tujuan</Label>
              <Select value={targetDormitory} onValueChange={setTargetDormitory}>
                <SelectTrigger className="h-14 rounded-2xl border-border bg-muted/50 font-bold">
                  <SelectValue placeholder="Pilih Asrama" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-border shadow-xl">
                   <SelectItem value="Non Asrama" className="p-3 font-bold">Non Asrama</SelectItem>
                   {asramaList.map(a => (
                     <SelectItem key={a.id} value={a.name} className="p-3 font-bold">{a.name}</SelectItem>
                   ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="bg-warning/10 p-4 rounded-2xl border border-warning/30 flex gap-3">
               <AlertCircle className="text-amber-800 dark:text-warning flex-shrink-0" size={20} />
               <p className="text-xs font-bold text-amber-800 dark:text-warning leading-relaxed">
                 Pemindahan ini akan langsung memperbarui data di database pusat. Pastikan santri sudah membawa barang-barangnya ke asrama baru.
               </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsMoveModalOpen(false)} className="rounded-xl font-bold h-12">Batal</Button>
            <Button onClick={handleMoveStudent} className="bg-primary hover:bg-primary/90 rounded-xl h-12 font-black px-8">Pindahkan Sekarang</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CHANGE MUSYRIF DIALOG */}
      <Dialog open={isMusyrifModalOpen} onOpenChange={setIsMusyrifModalOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl max-w-[400px] w-[90vw] max-h-[90vh] overflow-y-auto scrollbar-none flex flex-col p-6 my-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Ganti Musyrif</DialogTitle>
            <DialogDescription className="font-bold text-muted-foreground">
              Ubah penanggung jawab untuk <strong>{selectedAsrama?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Pilih Musyrif Terdaftar</Label>
              <select 
                className="w-full h-14 bg-muted/50 border-none rounded-2xl font-bold text-foreground px-4 focus:ring-2 focus:ring-primary/20"
                value={musyrifOptions.includes(newMusyrif) ? newMusyrif : ""}
                onChange={(e) => {
                  if (e.target.value) {
                    setNewMusyrif(e.target.value);
                  }
                }}
              >
                <option value="">-- Pilih Musyrif Terdaftar --</option>
                {musyrifOptions.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Atau Ketik Nama Musyrif Baru</Label>
              <Input 
                value={newMusyrif} 
                onChange={(e) => setNewMusyrif(e.target.value)}
                placeholder="Masukkan nama lengkap ustadz..."
                className="h-14 rounded-2xl border-border bg-muted/50 font-bold"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsMusyrifModalOpen(false)} className="rounded-xl font-bold h-12">Batal</Button>
            <Button onClick={handleChangeMusyrif} className="bg-info hover:bg-info/90 rounded-xl h-12 font-black px-8">Simpan Perubahan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* IMPORT EXCEL DIALOG */}
      <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
        <DialogContent className="rounded-3xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Import Excel Asrama</DialogTitle>
            <DialogDescription className="font-bold text-muted-foreground">
              Upload file Excel absensi "Kembali Pondok" yang sudah diisi jam kedatangannya. 
              Sistem akan otomatis mengabsen kehadiran dan mengupdate data asrama/musyrif.
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-6">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Tanggal Kedatangan Pondok</Label>
              <div className="relative">
                <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={20} />
                <Input 
                  type="date"
                  value={importDate}
                  onChange={(e) => setImportDate(e.target.value)}
                  className="pl-12 h-14 rounded-2xl border-border bg-muted/50 font-bold"
                />
              </div>
            </div>
            
            <div className="bg-primary/10 p-4 rounded-2xl border border-primary/30 flex gap-3">
               <AlertCircle className="text-primary flex-shrink-0" size={20} />
               <p className="text-xs font-bold text-primary leading-relaxed">
                 Pastikan file Excel memiliki kolom <strong>Nama</strong>, dan <strong>Jam Kedatangan</strong> untuk mengabsen santri.
               </p>
            </div>

            <input 
              type="file" 
              accept=".xlsx,.xls" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={handleImportExcel}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsImportModalOpen(false)} className="rounded-xl font-bold h-12">Batal</Button>
            <Button 
              onClick={() => fileInputRef.current?.click()} 
              disabled={isProcessingImport}
              className="bg-primary hover:bg-primary/90 rounded-xl h-12 font-black px-8 flex items-center gap-2"
            >
              {isProcessingImport ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  <Upload size={18} />
                  Pilih File Excel & Import
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ADD/EDIT ASRAMA DIALOG */}
      <Dialog open={isAsramaModalOpen} onOpenChange={setIsAsramaModalOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl sm:max-w-[480px] max-h-[90vh] overflow-y-auto scrollbar-none flex flex-col p-6 md:p-8 my-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">
              {editingAsrama?.id ? 'Edit Asrama' : 'Tambah Asrama Baru'}
            </DialogTitle>
            <DialogDescription className="font-bold text-muted-foreground">
              {editingAsrama?.id ? 'Perbarui data asrama yang sudah ada.' : 'Tambahkan asrama baru ke sistem.'}
            </DialogDescription>
          </DialogHeader>
          
          {editingAsrama && (
            <div className="py-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Kode Asrama</Label>
                  <Input 
                    value={editingAsrama.code}
                    onChange={(e) => setEditingAsrama({ ...editingAsrama, code: e.target.value })}
                    placeholder="Contoh: UTS"
                    className="h-14 rounded-2xl border-border bg-muted/50 font-bold uppercase"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Kapasitas</Label>
                  <Input 
                    type="number"
                    value={editingAsrama.capacity}
                    onChange={(e) => setEditingAsrama({ ...editingAsrama, capacity: parseInt(e.target.value) || 0 })}
                    className="h-14 rounded-2xl border-border bg-muted/50 font-bold"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Nama Asrama</Label>
                <Input 
                  value={editingAsrama.name}
                  onChange={(e) => setEditingAsrama({ ...editingAsrama, name: e.target.value })}
                  placeholder="Contoh: Asrama Utsman"
                  className="h-14 rounded-2xl border-border bg-muted/50 font-bold"
                />
              </div>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Pilih Musyrif Terdaftar</Label>
                  <select 
                    className="w-full h-14 bg-muted/50 border-none rounded-2xl font-bold text-foreground px-4 focus:ring-2 focus:ring-primary/20"
                    value={musyrifOptions.includes(editingAsrama.musyrif || '') ? (editingAsrama.musyrif || '') : ""}
                    onChange={(e) => {
                      if (e.target.value) {
                        setEditingAsrama({ ...editingAsrama, musyrif: e.target.value });
                      }
                    }}
                  >
                    <option value="">-- Pilih Musyrif Terdaftar --</option>
                    {musyrifOptions.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Atau Ketik Nama Musyrif</Label>
                  <Input 
                    value={editingAsrama.musyrif || ''}
                    onChange={(e) => setEditingAsrama({ ...editingAsrama, musyrif: e.target.value })}
                    placeholder="Nama lengkap musyrif..."
                    className="h-14 rounded-2xl border-border bg-muted/50 font-bold"
                  />
                </div>
              </div>
              
              <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-2xl border border-border">
                <Checkbox 
                  id="asrama-active"
                  checked={editingAsrama.isActive}
                  onCheckedChange={(checked) => setEditingAsrama({ ...editingAsrama, isActive: checked as boolean })}
                />
                <Label htmlFor="asrama-active" className="font-bold text-foreground cursor-pointer">
                  Asrama Aktif
                </Label>
              </div>
            </div>
          )}
          
          <DialogFooter className="gap-2">
            <Button 
              variant="ghost" 
              onClick={() => {
                setIsAsramaModalOpen(false);
                setEditingAsrama(null);
              }} 
              className="rounded-xl font-bold h-12"
            >
              Batal
            </Button>
            <Button 
              onClick={() => editingAsrama && handleSaveAsrama(editingAsrama)}
              disabled={!editingAsrama?.name || !editingAsrama?.code}
              className="bg-primary hover:bg-primary/90 rounded-xl h-12 font-black px-8 flex items-center gap-2"
            >
              <Save size={18} />
              {editingAsrama?.id ? 'Simpan Perubahan' : 'Tambah Asrama'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ADD MEMBER DIALOG */}
      <Dialog open={isAddMemberModalOpen} onOpenChange={(open) => {
        setIsAddMemberModalOpen(open);
        if (!open) {
          setAddMemberSelectedIds([]);
          setAddMemberSearch('');
        }
      }}>
        <DialogContent className="rounded-3xl border-none shadow-2xl max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Tambah Santri ke {selectedAsramaForAdd?.name}</DialogTitle>
            <DialogDescription className="font-bold text-muted-foreground">
              Pilih santri yang belum memiliki asrama untuk ditambahkan.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Cari Santri</Label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                <Input 
                  placeholder="Nama atau NIS..."
                  value={addMemberSearch}
                  onChange={(e) => setAddMemberSearch(e.target.value)}
                  className="pl-12 h-12 rounded-xl border-border bg-muted/50 font-bold"
                />
              </div>
            </div>

            {addMemberSelectedIds.length > 0 && (
              <div className="flex items-center gap-3 p-3 bg-primary/10 rounded-xl border border-primary/30">
                <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-sm font-bold text-primary">
                  {addMemberSelectedIds.length} santri dipilih
                </span>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="ml-auto h-8 px-3 rounded-lg text-muted-foreground hover:bg-muted"
                  onClick={() => setAddMemberSelectedIds([])}
                >
                  Bersihkan
                </Button>
              </div>
            )}

            <div className="max-h-[40vh] overflow-y-auto border border-border rounded-xl">
              {availableStudentsForAdd.length > 0 ? (
                <div className="divide-y divide-border">
                  {availableStudentsForAdd.map((student) => {
                    const isSelected = addMemberSelectedIds.includes(student.id);
                    return (
                      <div 
                        key={student.id}
                        className={`p-4 flex items-center gap-3 cursor-pointer transition-colors ${
                          isSelected ? 'bg-primary/10' : 'hover:bg-muted/50'
                        }`}
                        onClick={() => {
                          if (isSelected) {
                            setAddMemberSelectedIds(prev => prev.filter(id => id !== student.id));
                          } else {
                            setAddMemberSelectedIds(prev => [...prev, student.id]);
                          }
                        }}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setAddMemberSelectedIds(prev => [...prev, student.id]);
                            } else {
                              setAddMemberSelectedIds(prev => prev.filter(id => id !== student.id));
                            }
                          }}
                        />
                        <div className="flex-1">
                          <p className="text-sm font-black text-foreground">{student.nama}</p>
                          <p className="text-[10px] font-bold text-muted-foreground">
                            {student.kelas} · {student.tingkat}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-bold border-border">
                          {student.nis || '-'}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-10 text-center">
                  <p className="text-muted-foreground font-bold">
                    {addMemberSearch ? 'Tidak ada santri yang sesuai' : 'Semua santri sudah memiliki asrama'}
                  </p>
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button 
              variant="ghost" 
              onClick={() => {
                setIsAddMemberModalOpen(false);
                setAddMemberSelectedIds([]);
                setAddMemberSearch('');
              }} 
              className="rounded-xl font-bold h-12"
            >
              Batal
            </Button>
            <Button 
              onClick={handleAddMembersToAsrama}
              disabled={addMemberSelectedIds.length === 0}
              className="bg-primary hover:bg-primary/90 rounded-xl h-12 font-black px-8"
            >
              Tambahkan {addMemberSelectedIds.length} Santri
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AsramaManagementPage;
