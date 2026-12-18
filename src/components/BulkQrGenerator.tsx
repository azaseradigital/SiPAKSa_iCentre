import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Printer, CheckSquare, Square, Trash2, Download, Eye, Search, X } from 'lucide-react';
import QRCode from 'qrcode';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatInstitution } from '@/lib/utils';
import { InstitutionFilterButtons } from '@/components/InstitutionFilterButtons';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Label } from '@/components/ui/label';
import { encodeCode128 } from '@/utils/code128';
import { resolveQrSelection, computeQrSelectAll } from '@/utils/qrSelection';
import { AddNisDialog } from './AddNisDialog';
import { studentsApi } from '@/services/sipaksaApi';
import { invalidateStudentCache } from '@/services/globalStudentCache';
import { printIdCardsHtml } from '@/utils/printIdCards';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StudentCardFront } from './StudentCardFront';
import { StudentCardBack } from './StudentCardBack';
import { DynamicCardFront, DynamicCardBack } from './DynamicCardRenderer';
import { CardTemplateConfig, CardTemplateService } from '@/services/cardTemplateService';
import { 
  CardColorTheme, 
  CardLayout,
  CardOrientation, 
  CARD_THEMES, 
  CARD_LAYOUTS 
} from '@/utils/studentCardThemes';

interface StudentRecord {
  id?: string;
  nama: string;
  id_santri?: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  kelas: string;
  tingkat: string;
  dormitory?: string;
  status?: string;
  institution?: string;
}

interface BulkQrGeneratorProps {
  allStudents: StudentRecord[];
  isKepsek?: boolean;
}

const BulkQrGenerator: React.FC<BulkQrGeneratorProps> = ({ allStudents, isKepsek = false }) => {
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [isSelectAll, setIsSelectAll] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedInstitution, setSelectedInstitution] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedDormitory, setSelectedDormitory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('aktif');
  const [cardSideOption, setCardSideOption] = useState<'front-only' | 'both' | 'back-only'>('front-only');
  const [layoutType, setLayoutType] = useState<'a4' | 'single' | 'barcode-only'>('single');
  const [cardTemplate, setCardTemplate] = useState<string>('vector');
  const [customTemplates, setCustomTemplates] = useState<CardTemplateConfig[]>([]);
  const [colorTheme, setColorTheme] = useState<CardColorTheme>('emerald-gold');
  const [cardLayout, setCardLayout] = useState<CardLayout>('modern-wave');
  const [cardOrientation, setCardOrientation] = useState<CardOrientation>('landscape');
  const [isAddNisDialogOpen, setIsAddNisDialogOpen] = useState(false);
  const [selectedStudentForNis, setSelectedStudentForNis] = useState<{name: string, id: string, tingkat: string} | null>(null);
  const [deletingStudents, setDeletingStudents] = useState<Set<string>>(new Set());
  const [downloadingSingle, setDownloadingSingle] = useState<Set<string>>(new Set());
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [sampleQrDataUrl, setSampleQrDataUrl] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { toast } = useToast();
  const confirm = useConfirm();

  // Subscribe to custom card templates from Firestore
  React.useEffect(() => {
    const unsub = CardTemplateService.subscribeToTemplates((data) => {
      setCustomTemplates(data);
    });
    return () => unsub();
  }, []);

  const selectedCustomConfig = useMemo(() => {
    return customTemplates.find(t => t.id === cardTemplate);
  }, [customTemplates, cardTemplate]);

  const handleOpenPreview = async () => {
    try {
      const url = await QRCode.toDataURL('2607123', { width: 300, margin: 1 });
      setSampleQrDataUrl(url);
    } catch {
      // fallback
    }
    setIsPreviewOpen(true);
  };
  
  const getActiveStudentCode = (student: StudentRecord) => student.id_santri || student.nis || student.nisn || student.nik || student.id || '';
  const buildStudentKey = (student: StudentRecord) => {
    if (student.id) return String(student.id);
    return `${student.nama}|${student.kelas}|${getActiveStudentCode(student)}`;
  };

  const getStudentInstitution = (student: StudentRecord) => {
    return formatInstitution(student.institution || student.tingkat || '');
  };

  const studentDetailsMap = useMemo(() => {
    const map = new Map<string, { nama: string; id_santri?: string; nis?: string; kelas: string; tingkat: string; id?: string; dormitory?: string; originalNis?: string; originalNisn?: string; originalNik?: string }>();
    allStudents.forEach(s => {
      const activeCode = getActiveStudentCode(s);
      const uniqueKey = buildStudentKey(s);
      map.set(uniqueKey, {
        nama: s.nama,
        id_santri: s.id_santri,
        nis: activeCode,
        kelas: s.kelas,
        tingkat: s.tingkat,
        dormitory: s.dormitory,
        id: s.id,
        originalNis: s.nis,
        originalNisn: s.nisn,
        originalNik: s.nik,
      });
    });
    return map;
  }, [allStudents]);

  const institutions = useMemo(() => {
    const instSet = new Set<string>();
    allStudents.forEach(student => {
      const inst = getStudentInstitution(student);
      if (inst) instSet.add(inst);
    });
    const customSortOrder = ['MTA', 'SDITA', 'SMPITA', 'SMAITA'];
    return Array.from(instSet).sort((a, b) => {
      const indexA = customSortOrder.indexOf(a);
      const indexB = customSortOrder.indexOf(b);
      if (indexA === -1 && indexB === -1) return a.localeCompare(b);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });
  }, [allStudents]);

  React.useEffect(() => {
    if (isKepsek && institutions.length === 1 && selectedInstitution === 'all') {
      setSelectedInstitution(institutions[0]);
    }
  }, [isKepsek, institutions, selectedInstitution]);

  const classes = useMemo(() => {
    const classSet = new Set<string>();
    if (selectedInstitution === 'all') return [];
    
    allStudents.forEach(student => {
      const statusMatch = selectedStatus === 'all' || (student.status || 'aktif').toLowerCase() === selectedStatus.toLowerCase();
      const instMatch = getStudentInstitution(student) === selectedInstitution;
      if (statusMatch && instMatch) {
        if (student.kelas && student.kelas.trim() !== '') {
          classSet.add(student.kelas.trim());
        }
      }
    });
    return Array.from(classSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  }, [allStudents, selectedInstitution, selectedStatus]);

  // Auto-reset selectedClass if it is not in the newly filtered classes list
  React.useEffect(() => {
    if (selectedClass !== 'all' && classes.length > 0 && !classes.includes(selectedClass)) {
      setSelectedClass('all');
    }
  }, [classes, selectedClass]);

  const dormitories = useMemo(() => {
    const dormSet = new Set<string>();
    allStudents.forEach(student => {
      if (student.dormitory && student.dormitory.trim() !== '') {
        dormSet.add(student.dormitory.trim());
      }
    });
    return Array.from(dormSet).sort();
  }, [allStudents]);
  
  const filteredStudents = useMemo(() => {
    let result = allStudents;
    
    if (selectedStatus === 'aktif') {
      result = result.filter(student => {
        const st = (student.status || 'aktif').toLowerCase().trim();
        return st === 'aktif';
      });
    } else if (selectedStatus === 'non-aktif') {
      result = result.filter(student => {
        const st = (student.status || 'aktif').toLowerCase().trim();
        return st !== 'aktif';
      });
    }

    if (selectedInstitution !== 'all') {
      result = result.filter(student => getStudentInstitution(student) === selectedInstitution);
    }
    
    if (selectedClass !== 'all') {
      result = result.filter(student => (student.kelas || '').trim().toLowerCase() === selectedClass.trim().toLowerCase());
    }

    if (selectedDormitory !== 'all') {
      result = result.filter(student => (student.dormitory || '').trim().toLowerCase() === selectedDormitory.trim().toLowerCase());
    }

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter(student => {
        const name = student.nama.toLowerCase();
        const code = getActiveStudentCode(student).toLowerCase();
        return name.includes(query) || code.includes(query);
      });
    }
    
    return result.map(s => buildStudentKey(s));
  }, [allStudents, selectedStatus, selectedInstitution, selectedClass, selectedDormitory, searchQuery]);

  const filterSignature = `${selectedStatus}|${selectedInstitution}|${selectedClass}|${selectedDormitory}|${searchQuery}`;
  const lastFilterSignatureRef = React.useRef<string | null>(null);
  const lastFilteredCountRef = React.useRef(0);

  // Reset centang hanya saat filter berubah atau data pertama kali masuk;
  // refresh daftar santri tidak boleh menghapus pilihan manual pengguna.
  React.useEffect(() => {
    const filterChanged = lastFilterSignatureRef.current !== filterSignature;
    const firstDataArrival = lastFilteredCountRef.current === 0 && filteredStudents.length > 0;
    const shouldReset = filterChanged || firstDataArrival;
    lastFilterSignatureRef.current = filterSignature;
    lastFilteredCountRef.current = filteredStudents.length;

    setSelectedStudents(prev => {
      const next = resolveQrSelection({ prevSelected: prev, filteredStudents, reset: shouldReset });
      const same = next.size === prev.size && Array.from(prev).every(key => next.has(key));
      return same ? prev : next;
    });
  }, [filteredStudents, filterSignature]);

  React.useEffect(() => {
    setIsSelectAll(computeQrSelectAll(filteredStudents, selectedStudents));
  }, [filteredStudents, selectedStudents]);

  const toggleStudentSelection = (studentName: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentName)) {
      newSelected.delete(studentName);
    } else {
      newSelected.add(studentName);
    }
    setSelectedStudents(newSelected);
    setIsSelectAll(newSelected.size === filteredStudents.length && filteredStudents.length > 0);
  };

  const toggleSelectAll = () => {
    if (isSelectAll) {
      setSelectedStudents(new Set());
    } else {
      const newSelected = new Set(filteredStudents);
      setSelectedStudents(newSelected);
    }
    setIsSelectAll(!isSelectAll);
  };

  const generatePdf = async () => {
    if (selectedStudents.size === 0) return;
    
    setIsGenerating(true);
    try {
      const studentsArray = Array.from(selectedStudents);
      
      // Filter out students without any code (NIS/NISN/ID)
      const studentsWithCode = studentsArray.filter(uniqueKey => {
        const details = studentDetailsMap.get(uniqueKey);
        return details && details.nis;
      });
      
      const skippedCount = studentsArray.length - studentsWithCode.length;
      if (skippedCount > 0) {
        toast({
          title: 'Sebagian santri tidak diproses',
          description: `${skippedCount} santri terpilih tidak memiliki NIS/NISN/NIK sehingga tidak termasuk dalam unduhan.`,
          variant: 'destructive',
        });
      }

      if (studentsWithCode.length === 0) {
        toast({
          title: 'Tidak ada data untuk QR Code',
          description: 'Santri yang dipilih tidak memiliki NIS, NISN, atau ID.',
          variant: 'destructive',
        });
        return;
      }
      await printIdCardsHtml(studentsWithCode, studentDetailsMap, cardSideOption, layoutType, cardTemplate, colorTheme, cardLayout, selectedCustomConfig, cardOrientation);
      
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast({
          title: 'Gagal Membuat Kartu',
          description: 'Terjadi kesalahan saat memproses pembuatan kartu.',
          variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadSingleImage = async (uniqueKey: string) => {
    const details = studentDetailsMap.get(uniqueKey);
    if (!details || !details.nis) {
      toast({
        title: 'Kode belum tersedia',
        description: 'Santri ini belum memiliki NIK/NIS/NISN untuk dibuatkan kartu.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setDownloadingSingle(prev => new Set(prev).add(uniqueKey));
      toast({
        title: "Memproses Kartu...",
        description: "Kartu santri sedang dibuat, mohon tunggu sebentar.",
      });

      const dataUrl = await printIdCardsHtml([uniqueKey], studentDetailsMap, cardSideOption, 'merged-jpg', cardTemplate, colorTheme, cardLayout, selectedCustomConfig, cardOrientation);
      
      if (dataUrl) {
        const studentName = (details?.nama || uniqueKey.split('|')[0]).replace(/\s+/g, '_');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `Kartu_${studentName}_${new Date().getTime()}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast({
          title: "Berhasil!",
          description: `Kartu berhasil diunduh.`,
        });
      }
    } catch (error) {
      console.error("Error downloading single card:", error);
      toast({
        title: "Gagal Mengunduh",
        description: "Terjadi kesalahan saat memproses pembuatan kartu.",
        variant: "destructive"
      });
    } finally {
      setDownloadingSingle(prev => {
        const newSet = new Set(prev);
        newSet.delete(uniqueKey);
        return newSet;
      });
    }
  };

  const handleInstitutionChange = (value: string) => {
    setSelectedInstitution(value);
    setSelectedClass('all');
  };

  const handleAddNis = (studentName: string) => {
    const student = allStudents.find(s => s.nama === studentName);
    if (student) {
      setSelectedStudentForNis({ name: studentName, id: student.id || '', tingkat: student.tingkat });
      setIsAddNisDialogOpen(true);
    }
  };

  const handleNisSuccess = () => {
    // Refresh the student data
    window.location.reload();
  };

  const handleDeleteStudent = async (uniqueKey: string) => {
    const studentDetails = studentDetailsMap.get(uniqueKey);
    const studentName = studentDetails?.nama || (uniqueKey.includes('|') ? uniqueKey.split('|')[0] : uniqueKey);
    
    if (!studentDetails?.id) {
      toast({
        title: 'Gagal Menghapus',
        description: 'ID santri tidak ditemukan.',
        variant: 'destructive'
      });
      return;
    }

    const okHapus = await confirm({
      title: `Hapus santri "${studentName}"?`,
      description: 'Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!okHapus) return;

    try {
      setDeletingStudents(prev => new Set(prev).add(uniqueKey));
      
      await studentsApi.delete(studentDetails.id);
      invalidateStudentCache();
      
      toast({
        title: 'Berhasil Dihapus',
        description: `Santri "${studentName}" berhasil dihapus.`,
        variant: 'default'
      });

      // Remove from selected if it was selected
      if (selectedStudents.has(uniqueKey)) {
        const newSelected = new Set(selectedStudents);
        newSelected.delete(uniqueKey);
        setSelectedStudents(newSelected);
      }

      // Refresh the page to update the student list
      setTimeout(() => {
        window.location.reload();
      }, 1000);

    } catch (error) {
      console.error('Error deleting student:', error);
      toast({
        title: 'Gagal Menghapus',
        description: 'Terjadi kesalahan saat menghapus santri.',
        variant: 'destructive'
      });
    } finally {
      setDeletingStudents(prev => {
        const newSet = new Set(prev);
        newSet.delete(uniqueKey);
        return newSet;
      });
    }
  };

  const handleBulkDelete = async () => {
    if (selectedStudents.size === 0) return;

    const studentsToDelete = Array.from(selectedStudents);
    const studentNames = studentsToDelete.map(key => key.split('|')[0]);
    
    const okHapusMassal = await confirm({
      title: `Hapus ${selectedStudents.size} santri terpilih?`,
      description: `Tindakan ini tidak dapat dibatalkan. Santri: ${studentNames.join(', ')}`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!okHapusMassal) return;

    try {
      // Mark all as deleting
      setDeletingStudents(prev => new Set([...prev, ...studentsToDelete]));
      
      // Delete all selected students (Cloudflare D1)
      const idsToDelete = studentsToDelete
        .map(uniqueKey => studentDetailsMap.get(uniqueKey)?.id)
        .filter((id): id is string => Boolean(id));

      if (idsToDelete.length > 0) {
        await studentsApi.bulkDelete(idsToDelete);
        invalidateStudentCache();
      }
      
      toast({
        title: 'Berhasil Dihapus',
        description: `${idsToDelete.length} santri berhasil dihapus.`,
        variant: 'default'
      });

      // Clear selections
      setSelectedStudents(new Set());
      setIsSelectAll(false);

      // Refresh the page to update the student list
      setTimeout(() => {
        window.location.reload();
      }, 1000);

    } catch (error) {
      console.error('Error bulk deleting students:', error);
      toast({
        title: 'Gagal Menghapus',
        description: 'Terjadi kesalahan saat menghapus beberapa santri.',
        variant: 'destructive'
      });
    } finally {
      setDeletingStudents(new Set());
    }
  };

  return (
    <Card className="border-slate-200 dark:border-border shadow-sm">
      <CardContent className="space-y-5 pt-6">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-600 dark:text-slate-300" />
          <input
            type="text"
            placeholder="Cari nama santri atau NIS/NISN/NIK..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-600 dark:text-slate-300 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
          {!isKepsek && (
            <div className="col-span-1 md:col-span-2 lg:col-span-6">
              <Label className="text-sm font-medium mb-2 block">Lembaga</Label>
              <InstitutionFilterButtons
                selectedInstitution={selectedInstitution}
                onSelectInstitution={handleInstitutionChange}
                institutions={institutions}
              />
            </div>
          )}
          
          <div className="col-span-1">
            <Label className="text-sm font-medium mb-2 block">Kelas</Label>
            <Select 
              value={selectedClass} 
              onValueChange={setSelectedClass}
              disabled={selectedInstitution === 'all'}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder={selectedInstitution === 'all' ? 'Pilih lembaga dulu' : 'Semua Kelas'} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelas</SelectItem>
                {classes.map(cls => (
                  <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="col-span-1">
            <Label className="text-sm font-medium mb-2 block">Status</Label>
            <Select 
              value={selectedStatus} 
              onValueChange={setSelectedStatus}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Pilih Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="aktif">🟢 Aktif</SelectItem>
                <SelectItem value="non-aktif">🔴 Non-Aktif</SelectItem>
                <SelectItem value="all">🌐 Semua</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="col-span-1">
            <Label className="text-sm font-medium mb-2 block">Pilih Desain</Label>
            <Select value={cardTemplate} onValueChange={(val: string) => setCardTemplate(val)}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="vector">🎨 Vektor Islami (10 Warna)</SelectItem>
                <SelectItem value="classic3">🍃 Template Gelombang Hijau</SelectItem>
                <SelectItem value="classic4">💙 Template Biru Modern</SelectItem>
                {customTemplates.map(tpl => (
                  <SelectItem key={tpl.id} value={tpl.id!}>
                    ✨ {tpl.name} (Custom)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {cardTemplate === 'vector' ? (
            <>
              <div className="col-span-1">
                <Label className="text-sm font-medium mb-2 block">Tema Warna</Label>
                <Select value={colorTheme} onValueChange={(val: CardColorTheme) => setColorTheme(val)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(CARD_THEMES).map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.badge}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-1">
                <Label className="text-sm font-medium mb-2 block">Tata Letak (Layout)</Label>
                <Select value={cardLayout} onValueChange={(val: CardLayout) => setCardLayout(val)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CARD_LAYOUTS.map(l => (
                      <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <div className="col-span-1 md:col-span-2">
              <Label className="text-sm font-medium mb-2 block">Asrama</Label>
              <Select 
                value={selectedDormitory} 
                onValueChange={setSelectedDormitory}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Semua Asrama" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Asrama</SelectItem>
                  {dormitories.map(dorm => (
                    <SelectItem key={dorm} value={dorm}>{dorm}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          
          <div className="col-span-1">
            <Label className="text-sm font-medium mb-2 block">Sisi Kartu</Label>
            <Select 
              value={cardSideOption} 
              onValueChange={(value: 'front-only' | 'both' | 'back-only') => setCardSideOption(value)}
            >
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="front-only">🎴 Depan Saja (1 Sisi)</SelectItem>
                <SelectItem value="both">📑 Depan &amp; Belakang (2 Sisi)</SelectItem>
                <SelectItem value="back-only">📄 Belakang Saja</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="col-span-1">
            <Label className="text-sm font-medium mb-2 block">Orientasi</Label>
            <Select 
              value={cardOrientation} 
              onValueChange={(val: CardOrientation) => setCardOrientation(val)}
            >
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="landscape">↔️ Landscape</SelectItem>
                <SelectItem value="portrait">↕️ Portrait</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="col-span-1">
            <Label className="text-sm font-medium mb-2 block">Format Cetak</Label>
            <Select value={layoutType} onValueChange={(value: 'a4' | 'single' | 'barcode-only') => setLayoutType(value)}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="single">📦 ZIP (Satuan)</SelectItem>
                <SelectItem value="a4">📄 PDF (A4)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        
        {/* Info & Actions Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-gradient-to-r from-emerald-50 to-blue-50 rounded-lg border border-emerald-200 dark:border-emerald-800">
          <div className="flex items-center gap-3 flex-wrap">
            <Button variant="outline" size="sm" onClick={toggleSelectAll} className="bg-white dark:bg-card">
              {isSelectAll ? <CheckSquare className="mr-2 h-4 w-4" /> : <Square className="mr-2 h-4 w-4" />}
              {isSelectAll ? 'Batal Semua' : 'Pilih Semua'}
            </Button>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-emerald-600 text-white text-xs font-semibold rounded-full">
                {selectedStudents.size} dipilih
              </span>
              <span className="px-3 py-1 bg-white dark:bg-card text-slate-700 dark:text-slate-200 text-xs font-medium rounded-full border">
                {filteredStudents.length} total
              </span>
            </div>
          </div>
            
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenPreview}
              className="text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 bg-white dark:bg-card"
            >
              <Eye className="mr-2 h-4 w-4" />
              Pratinjau
            </Button>
            {selectedStudents.size > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleBulkDelete}
                disabled={deletingStudents.size > 0}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Hapus ({selectedStudents.size})
              </Button>
            )}
            <Button onClick={generatePdf} disabled={selectedStudents.size === 0 || isGenerating} size="sm" className="bg-emerald-600 hover:bg-emerald-700">
              <Printer className="mr-2 h-4 w-4" />
              {isGenerating ? 'Memproses...' : `Cetak ${layoutType === 'single' ? 'ZIP' : 'PDF'}`}
            </Button>
          </div>
        </div>
        
        <ScrollArea className="h-96 border rounded-md p-2 bg-white dark:bg-card">
          <div className="space-y-2">
            {filteredStudents.length > 0 ? (
              filteredStudents.map((uniqueKey) => {
                const studentDetails = studentDetailsMap.get(uniqueKey);
                const studentName = studentDetails?.nama || uniqueKey.split('|')[0]; // Extract name safely
                const hasNIS = studentDetails?.nis;
                const isMta = formatInstitution(studentDetails?.tingkat || '') === 'MTA';
                const codeLabel = 'NIK / NISN / NIS';
                return (
                  <div key={uniqueKey} className="flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-muted/50 rounded-md border-b border-slate-100 dark:border-border last:border-0">
                    <div className="flex items-center space-x-3 flex-1 min-w-0">
                      <Checkbox
                        id={uniqueKey}
                        checked={selectedStudents.has(uniqueKey)}
                        onCheckedChange={() => toggleStudentSelection(uniqueKey)}
                      />
                      <label htmlFor={uniqueKey} className="text-sm font-medium leading-tight flex-1 cursor-pointer truncate">
                        <div className="flex flex-col">
                          <span className="text-slate-900 dark:text-slate-50">{studentName}</span>
                          <span className="text-xs text-slate-600 dark:text-slate-300">
                            {studentDetails.kelas} • {formatInstitution(studentDetails.tingkat)}
                            {studentDetails.id_santri && ` • ID: ${studentDetails.id_santri}`}
                            {(studentDetails.originalNisn || studentDetails.originalNis) && ` • NISN/NIS: ${studentDetails.originalNisn || studentDetails.originalNis}`}
                          </span>
                        </div>
                        {!hasNIS && (
                          <span className="inline-block mt-1 px-2 py-0.5 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs font-medium rounded">
                            Belum ada ID
                          </span>
                        )}
                      </label>
                    </div>
                    <div className="flex items-center space-x-1.5 flex-shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadSingleImage(uniqueKey)}
                        disabled={!hasNIS || downloadingSingle.has(uniqueKey)}
                        className="text-xs px-2.5 py-1 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteStudent(uniqueKey)}
                        disabled={deletingStudents.has(uniqueKey)}
                        className="text-xs px-2.5 py-1 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center text-slate-600 dark:text-slate-300 py-12">
                {selectedInstitution === 'all' ? (
                  <div className="space-y-2">
                    <div className="text-4xl">🏫</div>
                    <p className="font-medium">Pilih lembaga terlebih dahulu</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">Gunakan tombol filter lembaga di atas</p>
                  </div>
                ) : searchQuery ? (
                  <div className="space-y-2">
                    <div className="text-4xl">🔍</div>
                    <p className="font-medium">Tidak ada hasil untuk "{searchQuery}"</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">Coba kata kunci lain atau hapus filter</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-4xl">📝</div>
                    <p className="font-medium">Tidak ada santri ditemukan</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Filter aktif: {selectedClass !== 'all' ? `Kelas ${selectedClass}` : 'Semua kelas'} • 
                      {selectedStatus !== 'all' ? ` ${selectedStatus}` : ' Semua status'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
      
      {/* Add NIS Dialog */}
      {selectedStudentForNis && (
        <AddNisDialog
          isOpen={isAddNisDialogOpen}
          onClose={() => {
            setIsAddNisDialogOpen(false);
            setSelectedStudentForNis(null);
          }}
          studentName={selectedStudentForNis.name}
          studentId={selectedStudentForNis.id}
          tingkat={selectedStudentForNis.tingkat}
          onSuccess={handleNisSuccess}
        />
      )}

      {/* Card Design Preview Dialog */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-emerald-900 dark:text-emerald-100 flex items-center gap-2">
              <Eye className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              Pratinjau Desain Kartu Santri (Depan & Belakang)
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Template & Theme Controls */}
            <div className="p-4 bg-slate-50 dark:bg-muted/50 border border-slate-200 dark:border-border rounded-xl space-y-3">
              {/* Template Style Toggle */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-border">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">Jenis Template:</span>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    type="button"
                    size="sm"
                    variant={cardTemplate === 'vector' ? 'default' : 'outline'}
                    onClick={() => setCardTemplate('vector')}
                    className={cardTemplate === 'vector' ? 'bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs' : 'text-xs bg-white dark:bg-card'}
                  >
                    🎨 Vektor Islami (10 Warna & Tata Letak)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={cardTemplate === 'classic3' ? 'default' : 'outline'}
                    onClick={() => setCardTemplate('classic3')}
                    className={cardTemplate === 'classic3' ? 'bg-green-700 hover:bg-green-800 text-white font-bold text-xs' : 'text-xs bg-white dark:bg-card'}
                  >
                    🍃 Gelombang Hijau
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={cardTemplate === 'classic4' ? 'default' : 'outline'}
                    onClick={() => setCardTemplate('classic4')}
                    className={cardTemplate === 'classic4' ? 'bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs' : 'text-xs bg-white dark:bg-card'}
                  >
                    💙 Biru Modern
                  </Button>
                  {customTemplates.map(tpl => (
                    <Button
                      key={tpl.id}
                      type="button"
                      size="sm"
                      variant={cardTemplate === tpl.id ? 'default' : 'outline'}
                      onClick={() => setCardTemplate(tpl.id!)}
                      className={cardTemplate === tpl.id ? 'bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs' : 'text-xs bg-white dark:bg-card border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-200'}
                    >
                      ✨ {tpl.name}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Orientation Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-border">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">Orientasi Kartu:</span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={cardOrientation === 'landscape' ? 'default' : 'outline'}
                    onClick={() => setCardOrientation('landscape')}
                    className={cardOrientation === 'landscape' ? 'bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs' : 'text-xs bg-white dark:bg-card'}
                  >
                    ↔️ Landscape (Mendatar)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={cardOrientation === 'portrait' ? 'default' : 'outline'}
                    onClick={() => setCardOrientation('portrait')}
                    className={cardOrientation === 'portrait' ? 'bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs' : 'text-xs bg-white dark:bg-card'}
                  >
                    ↕️ Portrait (Tegak)
                  </Button>
                </div>
              </div>

              {/* Layout Switcher (when vector is active) */}
              {cardTemplate === 'vector' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-border">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">Tata Letak (Layout):</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {CARD_LAYOUTS.map(layout => (
                      <Button
                        key={layout.id}
                        type="button"
                        size="sm"
                        variant={cardLayout === layout.id ? 'default' : 'outline'}
                        onClick={() => setCardLayout(layout.id)}
                        className={cardLayout === layout.id ? 'bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs' : 'text-xs bg-white dark:bg-card'}
                      >
                        {layout.name}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {/* 10 Theme Palette Selector (when vector is active) */}
              {cardTemplate === 'vector' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">10 Variasi Warna Tema:</span>
                    <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">{CARD_THEMES[colorTheme].description}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {Object.values(CARD_THEMES).map(t => {
                      const isSelected = colorTheme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setColorTheme(t.id)}
                          className={`flex items-center gap-2 p-1.5 rounded-lg border text-left transition-all ${
                            isSelected 
                              ? 'bg-white dark:bg-card border-slate-900 shadow-sm ring-1 ring-slate-900' 
                              : 'bg-white/80 dark:bg-card/80 border-slate-200 dark:border-border hover:border-slate-300 hover:bg-white dark:hover:bg-muted'
                          }`}
                        >
                          <div 
                            className="w-4 h-4 rounded-full border border-black/10 flex-shrink-0 shadow-inner" 
                            style={{ background: `linear-gradient(135deg, ${t.primary} 60%, ${t.accent} 100%)` }}
                          />
                          <span className={`text-[11px] truncate ${isSelected ? 'font-bold text-slate-900 dark:text-slate-50' : 'font-medium text-slate-700 dark:text-slate-200'}`}>
                            {t.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Front and Back Preview Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 justify-items-center pt-2">
              {/* FRONT CARD PREVIEW */}
              {cardSideOption !== 'back-only' && (
                <div className={`space-y-2 text-center w-full ${cardOrientation === 'portrait' ? 'max-w-[240px]' : 'max-w-[340px]'} flex flex-col items-center`}>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 py-1 px-3 rounded border border-emerald-200 dark:border-emerald-800 w-full flex items-center justify-center gap-1.5">
                    <span>Tampak Depan (Front)</span>
                    <span className="text-slate-600 dark:text-slate-300 font-normal">•</span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold truncate max-w-[180px]">
                      {selectedCustomConfig 
                        ? selectedCustomConfig.name 
                        : cardTemplate === 'classic' 
                        ? 'Ornamen Hijau' 
                        : cardTemplate === 'classic2' 
                        ? 'Gelombang Biru' 
                        : cardTemplate === 'classic3' 
                        ? 'Gelombang Hijau' 
                        : cardTemplate === 'classic4' 
                        ? 'Biru Modern' 
                        : CARD_THEMES[colorTheme].name}
                    </span>
                  </div>
                  {selectedCustomConfig ? (
                    <DynamicCardFront 
                      config={selectedCustomConfig}
                      studentName="Alby Hamizan Al Ahmad"
                      nisOrCode="0081234567"
                      nisLabel="NISN"
                      classNameLabel="VII-B"
                      tingkat="SMP"
                      qrDataUrl={sampleQrDataUrl}
                      academicYear="2026/2027"
                      idSantri="25.02.0001"
                      orientation={cardOrientation}
                    />
                  ) : (
                    <StudentCardFront
                      studentName="Alby Hamizan Al Ahmad"
                      nisOrCode="0081234567"
                      nisLabel="NISN"
                      classNameLabel="VII-B"
                      tingkat="SMP"
                      qrDataUrl={sampleQrDataUrl}
                      academicYear="2026/2027"
                      cardTemplate={cardTemplate as any}
                      colorTheme={colorTheme}
                      cardLayout={cardLayout}
                      idSantri="25.02.0001"
                      orientation={cardOrientation}
                    />
                  )}
                </div>
              )}

              {/* BACK CARD PREVIEW */}
              {cardSideOption !== 'front-only' && (
                <div className={`space-y-2 text-center w-full ${cardOrientation === 'portrait' ? 'max-w-[240px]' : 'max-w-[340px]'} flex flex-col items-center`}>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 py-1 px-3 rounded border border-emerald-200 dark:border-emerald-800 w-full flex items-center justify-center gap-1.5">
                    <span>Tampak Belakang (Back)</span>
                    <span className="text-slate-600 dark:text-slate-300 font-normal">•</span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold truncate max-w-[180px]">
                      {selectedCustomConfig 
                        ? selectedCustomConfig.name 
                        : cardTemplate === 'classic' 
                        ? 'Ornamen Hijau' 
                        : cardTemplate === 'classic2' 
                        ? 'Gelombang Biru' 
                        : cardTemplate === 'classic3' 
                        ? 'Gelombang Hijau' 
                        : cardTemplate === 'classic4' 
                        ? 'Biru Modern' 
                        : CARD_THEMES[colorTheme].name}
                    </span>
                  </div>
                  {selectedCustomConfig ? (
                    <DynamicCardBack 
                      config={selectedCustomConfig}
                      cardIdCode="IC-SMP-2026-0001"
                      websiteUrl="https://ic-attauhid.ponpes.id/"
                      whatsappNumber="085268680049"
                    />
                  ) : (
                    <StudentCardBack
                      cardIdCode="IC-SMP-2026-0001"
                      websiteUrl="https://ic-attauhid.ponpes.id/"
                      whatsappNumber="085268680049"
                      cardTemplate={cardTemplate as any}
                      colorTheme={colorTheme}
                      cardLayout={cardLayout}
                      orientation={cardOrientation}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default BulkQrGenerator;