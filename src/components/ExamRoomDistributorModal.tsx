import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Layers, Users, Hash, FileSpreadsheet, Sparkles, AlertCircle, 
  CheckCircle2, ArrowRight, Download, RefreshCw, LayoutGrid,
  Bookmark, Save, FileDown, FileUp, Trash2
} from 'lucide-react';
import { formatInstitution } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { docsApi } from '@/services/d1/docStore';
import * as XLSX from 'xlsx';

export interface ExamDistributionTemplate {
  id: string;
  name: string;
  institution: string;
  createdAt: string;
  roomConfig: {
    roomCount: number;
    roomPrefix: string;
    roomStartNum: number;
    roomNumberPad: number;
  };
  distribution: {
    distMode: 'uniform' | 'matrix';
    uniformQuotaPerClass: number;
    matrixQuota: Record<number, Record<string, number>>;
    selectedClasses?: string[];
  };
  numbering: {
    numberingPrefix: string;
    numberingPosition: 'suffix' | 'prefix';
    startExamNum: number;
    numStep: number;
    numPadDigits: number;
  };
}

export interface StudentRecord {
  id?: string;
  nama: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  kelas: string;
  tingkat: string;
  dormitory?: string;
  status?: string;
  institution?: string;
  examNumber?: string;
  room?: string;
}

interface ExamRoomDistributorModalProps {
  isOpen: boolean;
  onClose: () => void;
  allStudents: StudentRecord[];
  onApplyDistribution: (distributed: StudentRecord[]) => void;
}

export const ExamRoomDistributorModal: React.FC<ExamRoomDistributorModalProps> = ({
  isOpen,
  onClose,
  allStudents,
  onApplyDistribution
}) => {
  const { toast } = useToast();

  // Step state
  const [selectedInstitution, setSelectedInstitution] = useState<string>('all');
  const [selectedClasses, setSelectedClasses] = useState<Set<string>>(new Set());

  // Room config
  const [roomCount, setRoomCount] = useState<number | string>(4);
  const [roomPrefix, setRoomPrefix] = useState<string>('Ruang');
  const [roomStartNum, setRoomStartNum] = useState<number | string>(1);
  const [roomNumberPad, setRoomNumberPad] = useState<number>(2); // e.g. 01, 02

  // Distribution Mode: 'uniform' (rata/silang otomatis) | 'matrix' (tabel kustom per ruang)
  const [distMode, setDistMode] = useState<'uniform' | 'matrix'>('uniform');
  const [uniformQuotaPerClass, setUniformQuotaPerClass] = useState<number | string>(10);

  // Custom Matrix: { [roomIndex]: { [className]: quotaNumber } }
  const [matrixQuota, setMatrixQuota] = useState<Record<number, Record<string, number | string>>>({});

  // Numbering settings
  const [numberingPrefix, setNumberingPrefix] = useState<string>('/STS-01');
  const [numberingPosition, setNumberingPosition] = useState<'suffix' | 'prefix'>('suffix'); // e.g. 148/STS-01 (suffix) or UJN-148 (prefix)
  const [startExamNum, setStartExamNum] = useState<number | string>(1);
  const [numStep, setNumStep] = useState<number>(1); // 1 = 001,002; 2 = 002,004,006 (genap)
  const [numPadDigits, setNumPadDigits] = useState<number>(3); // 3 = 001 or 148

  // Template states
  const [templates, setTemplates] = useState<ExamDistributionTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [isSavingTemplate, setIsSavingTemplate] = useState<boolean>(false);
  const [newTemplateName, setNewTemplateName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load templates on modal open
  useEffect(() => {
    if (!isOpen) return;

    // 1. Load from localStorage
    try {
      const local = localStorage.getItem('sipaksa_exam_distribution_templates_v1');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) setTemplates(parsed);
      }
    } catch (e) {
      console.warn('Gagal membaca template lokal:', e);
    }

    // 2. Fetch from cloud D1 docsApi
    docsApi.get<{ templates: ExamDistributionTemplate[] }>('exam_templates', 'distribution_presets')
      .then(res => {
        if (res && Array.isArray(res.templates) && res.templates.length > 0) {
          setTemplates(prev => {
            const map = new Map<string, ExamDistributionTemplate>();
            prev.forEach(t => map.set(t.id, t));
            res.templates.forEach(t => map.set(t.id, t));
            const merged = Array.from(map.values());
            try {
              localStorage.setItem('sipaksa_exam_distribution_templates_v1', JSON.stringify(merged));
            } catch (e) {}
            return merged;
          });
        }
      })
      .catch(() => {});
  }, [isOpen]);

  // Available students based on institution filter
  const institutionStudents = useMemo(() => {
    return allStudents.filter(s => {
      const inst = formatInstitution(s.institution || s.tingkat || '');
      return selectedInstitution === 'all' || inst === selectedInstitution;
    });
  }, [allStudents, selectedInstitution]);

  // Available classes
  const availableClasses = useMemo(() => {
    const map = new Map<string, number>();
    institutionStudents.forEach(s => {
      const c = (s.kelas || '').trim();
      if (c) {
        map.set(c, (map.get(c) || 0) + 1);
      }
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [institutionStudents]);

  // Select all classes by default when institution changes
  useEffect(() => {
    if (availableClasses.length > 0) {
      setSelectedClasses(new Set(availableClasses.map(c => c.name)));
    } else {
      setSelectedClasses(new Set());
    }
  }, [selectedInstitution, availableClasses]);

  // Room names list
  const roomNames = useMemo(() => {
    const list: string[] = [];
    const count = Math.max(1, Math.min(50, Number(roomCount) || 1));
    const start = Number(roomStartNum) >= 0 ? Number(roomStartNum) : 1;
    for (let i = 0; i < count; i++) {
      const num = start + i;
      const padded = roomNumberPad > 1 ? String(num).padStart(roomNumberPad, '0') : String(num);
      list.push(roomPrefix ? `${roomPrefix} ${padded}` : padded);
    }
    return list;
  }, [roomCount, roomPrefix, roomStartNum, roomNumberPad]);

  // Initialize Matrix Quota (Default 0 per request)
  useEffect(() => {
    setMatrixQuota(prev => {
      const next: Record<number, Record<string, number | string>> = {};
      const selectedClassList = Array.from(selectedClasses);
      const count = Math.max(1, Math.min(50, Number(roomCount) || 1));

      for (let r = 0; r < count; r++) {
        next[r] = {};
        selectedClassList.forEach(cls => {
          if (prev[r] && prev[r][cls] !== undefined) {
            next[r][cls] = prev[r][cls];
          } else {
            next[r][cls] = 0; // Default matrik kuota adalah 0
          }
        });
      }
      return next;
    });
  }, [roomCount, selectedClasses]);

  const handleToggleClass = (className: string) => {
    const next = new Set(selectedClasses);
    if (next.has(className)) {
      next.delete(className);
    } else {
      next.add(className);
    }
    setSelectedClasses(next);
  };

  const handleToggleSelectAllClasses = () => {
    if (selectedClasses.size === availableClasses.length) {
      setSelectedClasses(new Set());
    } else {
      setSelectedClasses(new Set(availableClasses.map(c => c.name)));
    }
  };

  // Sample Exam Number Preview
  const sampleExamNumbers = useMemo(() => {
    const samples: string[] = [];
    const start = Number(startExamNum) >= 0 ? Number(startExamNum) : 0;
    for (let i = 0; i < 3; i++) {
      const num = start + (i * numStep);
      const padded = numPadDigits > 1 ? String(num).padStart(numPadDigits, '0') : String(num);
      const formatted = numberingPosition === 'suffix' 
        ? `${padded}${numberingPrefix}` 
        : `${numberingPrefix}${padded}`;
      samples.push(formatted);
    }
    return samples.join(', ');
  }, [startExamNum, numStep, numPadDigits, numberingPosition, numberingPrefix]);

  // Calculate Distribution
  const distributionResult = useMemo(() => {
    const selectedClassArray = Array.from(selectedClasses);
    if (selectedClassArray.length === 0 || roomNames.length === 0) {
      return {
        distributedStudents: [] as StudentRecord[],
        roomSummary: [] as { roomName: string; total: number; breakdown: Record<string, number> }[],
        classRemaining: {} as Record<string, { total: number; allocated: number; remaining: number }>
      };
    }

    // Group students by class
    const poolByClass = new Map<string, StudentRecord[]>();
    selectedClassArray.forEach(cls => {
      const studs = institutionStudents
        .filter(s => (s.kelas || '').trim() === cls)
        .sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
      poolByClass.set(cls, [...studs]);
    });

    const classPointers: Record<string, number> = {};
    selectedClassArray.forEach(cls => {
      classPointers[cls] = 0;
    });

    const distributedList: StudentRecord[] = [];
    const roomSummaryList: { roomName: string; total: number; breakdown: Record<string, number> }[] = [];

    let currentExamSeq = 0;
    const startNum = Number(startExamNum) >= 0 ? Number(startExamNum) : 0;
    const uniformQuota = Math.max(0, Number(uniformQuotaPerClass) || 0);

    // Process room by room
    roomNames.forEach((rName, rIdx) => {
      const roomBreakdown: Record<string, number> = {};
      let roomTotal = 0;

      selectedClassArray.forEach(cls => {
        const pool = poolByClass.get(cls) || [];
        const rawQuota = distMode === 'matrix' 
          ? (matrixQuota[rIdx]?.[cls] !== undefined ? matrixQuota[rIdx][cls] : 0)
          : uniformQuota;
        const quota = Math.max(0, Number(rawQuota) || 0);

        const startPtr = classPointers[cls];
        const endPtr = Math.min(startPtr + quota, pool.length);
        const allocatedForThisRoom = pool.slice(startPtr, endPtr);

        allocatedForThisRoom.forEach(student => {
          const numVal = startNum + (currentExamSeq * numStep);
          const padded = numPadDigits > 1 ? String(numVal).padStart(numPadDigits, '0') : String(numVal);
          const examNumFormatted = numberingPosition === 'suffix' 
            ? `${padded}${numberingPrefix}` 
            : `${numberingPrefix}${padded}`;

          distributedList.push({
            ...student,
            room: rName,
            examNumber: examNumFormatted
          });

          currentExamSeq++;
        });

        classPointers[cls] = endPtr;
        const count = allocatedForThisRoom.length;
        roomBreakdown[cls] = count;
        roomTotal += count;
      });

      roomSummaryList.push({
        roomName: rName,
        total: roomTotal,
        breakdown: roomBreakdown
      });
    });

    // Calculate remaining per class
    const classRemainingMap: Record<string, { total: number; allocated: number; remaining: number }> = {};
    selectedClassArray.forEach(cls => {
      const total = (poolByClass.get(cls) || []).length;
      const allocated = classPointers[cls];
      classRemainingMap[cls] = {
        total,
        allocated,
        remaining: Math.max(0, total - allocated)
      };
    });

    return {
      distributedStudents: distributedList,
      roomSummary: roomSummaryList,
      classRemaining: classRemainingMap
    };
  }, [
    institutionStudents, selectedClasses, roomNames, distMode, 
    matrixQuota, uniformQuotaPerClass, startExamNum, numStep, 
    numPadDigits, numberingPosition, numberingPrefix
  ]);

  // Handle Apply to Exam Cards
  const handleApply = () => {
    if (distributionResult.distributedStudents.length === 0) {
      toast({
        title: 'Tidak Ada Santri',
        description: 'Pilih minimal 1 kelas dan pastikan kuota ruang tidak 0.',
        variant: 'destructive'
      });
      return;
    }

    // Auto-save last configuration per institution
    try {
      const lastConfig = {
        institution: selectedInstitution,
        roomCount: Number(roomCount) || 1,
        roomPrefix,
        roomStartNum: Number(roomStartNum) || 1,
        roomNumberPad,
        distMode,
        uniformQuotaPerClass: Number(uniformQuotaPerClass) || 0,
        matrixQuota,
        numberingPrefix,
        numberingPosition,
        startExamNum: Number(startExamNum) || 1,
        numStep,
        numPadDigits,
        selectedClasses: Array.from(selectedClasses)
      };
      localStorage.setItem(`sipaksa_exam_dist_last_${selectedInstitution}`, JSON.stringify(lastConfig));
    } catch (e) {}

    onApplyDistribution(distributionResult.distributedStudents);
    toast({
      title: 'Distribusi Ruang Berhasil Diterapkan',
      description: `${distributionResult.distributedStudents.length} santri berhasil dibagikan ke ${roomNames.length} ruang ujian.`,
    });
    onClose();
  };

  // Template Handlers
  const handleSaveTemplate = (nameToSave?: string) => {
    const finalName = (nameToSave || newTemplateName).trim();
    if (!finalName) {
      toast({
        title: 'Nama Template Kosong',
        description: 'Masukkan nama template distribusi (misal: STS Ganjil SMPITA).',
        variant: 'destructive'
      });
      return;
    }

    const newTpl: ExamDistributionTemplate = {
      id: `tpl_${Date.now()}`,
      name: finalName,
      institution: selectedInstitution,
      createdAt: new Date().toISOString(),
      roomConfig: {
        roomCount: Math.max(1, Number(roomCount) || 1),
        roomPrefix: roomPrefix || '',
        roomStartNum: Number(roomStartNum) >= 0 ? Number(roomStartNum) : 1,
        roomNumberPad: Number(roomNumberPad) || 2
      },
      distribution: {
        distMode,
        uniformQuotaPerClass: Number(uniformQuotaPerClass) || 0,
        matrixQuota: Object.entries(matrixQuota).reduce((acc, [rIdx, classObj]) => {
          acc[Number(rIdx)] = Object.entries(classObj).reduce((cAcc, [cName, val]) => {
            cAcc[cName] = Number(val) || 0;
            return cAcc;
          }, {} as Record<string, number>);
          return acc;
        }, {} as Record<number, Record<string, number>>),
        selectedClasses: Array.from(selectedClasses)
      },
      numbering: {
        numberingPrefix: numberingPrefix || '',
        numberingPosition,
        startExamNum: Number(startExamNum) >= 0 ? Number(startExamNum) : 1,
        numStep: Number(numStep) || 1,
        numPadDigits: Number(numPadDigits) || 3
      }
    };

    const updated = [...templates.filter(t => t.name.toLowerCase() !== finalName.toLowerCase()), newTpl];
    setTemplates(updated);
    setSelectedTemplateId(newTpl.id);
    setIsSavingTemplate(false);
    setNewTemplateName('');

    try {
      localStorage.setItem('sipaksa_exam_distribution_templates_v1', JSON.stringify(updated));
      docsApi.set('exam_templates', 'distribution_presets', { templates: updated }).catch(() => {});
    } catch (e) {}

    toast({
      title: 'Template Berhasil Disimpan',
      description: `Pengaturan distribusi "${finalName}" tersimpan untuk tahun-tahun berikutnya.`,
    });
  };

  const handleApplyTemplate = (tpl: ExamDistributionTemplate) => {
    if (tpl.institution && tpl.institution !== selectedInstitution) {
      setSelectedInstitution(tpl.institution);
    }
    setRoomCount(tpl.roomConfig.roomCount);
    setRoomPrefix(tpl.roomConfig.roomPrefix);
    setRoomStartNum(tpl.roomConfig.roomStartNum);
    setRoomNumberPad(tpl.roomConfig.roomNumberPad);
    setDistMode(tpl.distribution.distMode);
    setUniformQuotaPerClass(tpl.distribution.uniformQuotaPerClass);
    setMatrixQuota(tpl.distribution.matrixQuota || {});
    setNumberingPrefix(tpl.numbering.numberingPrefix);
    setNumberingPosition(tpl.numbering.numberingPosition);
    setStartExamNum(tpl.numbering.startExamNum);
    setNumStep(tpl.numbering.numStep);
    setNumPadDigits(tpl.numbering.numPadDigits);

    if (tpl.distribution.selectedClasses && tpl.distribution.selectedClasses.length > 0) {
      setSelectedClasses(new Set(tpl.distribution.selectedClasses));
    }

    toast({
      title: 'Template Diterapkan',
      description: `Konfigurasi dari template "${tpl.name}" berhasil dimuat.`,
    });
  };

  const handleDeleteTemplate = (id: string) => {
    const tpl = templates.find(t => t.id === id);
    const updated = templates.filter(t => t.id !== id);
    setTemplates(updated);
    if (selectedTemplateId === id) setSelectedTemplateId('');
    try {
      localStorage.setItem('sipaksa_exam_distribution_templates_v1', JSON.stringify(updated));
      docsApi.set('exam_templates', 'distribution_presets', { templates: updated }).catch(() => {});
    } catch (e) {}
    toast({
      title: 'Template Dihapus',
      description: tpl ? `Template "${tpl.name}" telah dihapus.` : 'Template telah dihapus.',
    });
  };

  const handleExportJson = () => {
    const tpl: ExamDistributionTemplate = {
      id: `tpl_${Date.now()}`,
      name: `Distribusi_${selectedInstitution === 'all' ? 'Semua' : selectedInstitution}`,
      institution: selectedInstitution,
      createdAt: new Date().toISOString(),
      roomConfig: {
        roomCount: Math.max(1, Number(roomCount) || 1),
        roomPrefix: roomPrefix || '',
        roomStartNum: Number(roomStartNum) >= 0 ? Number(roomStartNum) : 1,
        roomNumberPad: Number(roomNumberPad) || 2
      },
      distribution: {
        distMode,
        uniformQuotaPerClass: Number(uniformQuotaPerClass) || 0,
        matrixQuota: Object.entries(matrixQuota).reduce((acc, [rIdx, classObj]) => {
          acc[Number(rIdx)] = Object.entries(classObj).reduce((cAcc, [cName, val]) => {
            cAcc[cName] = Number(val) || 0;
            return cAcc;
          }, {} as Record<string, number>);
          return acc;
        }, {} as Record<number, Record<string, number>>),
        selectedClasses: Array.from(selectedClasses)
      },
      numbering: {
        numberingPrefix: numberingPrefix || '',
        numberingPosition,
        startExamNum: Number(startExamNum) >= 0 ? Number(startExamNum) : 1,
        numStep: Number(numStep) || 1,
        numPadDigits: Number(numPadDigits) || 3
      }
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(tpl, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Template_Distribusi_${selectedInstitution}_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    toast({
      title: 'Ekspor JSON Berhasil',
      description: 'Berkas template konfigurasi berhasil diunduh.',
    });
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed || !parsed.roomConfig || !parsed.distribution) {
          throw new Error('Format berkas template JSON tidak sesuai.');
        }

        const importedTemplate: ExamDistributionTemplate = {
          id: parsed.id || `tpl_${Date.now()}`,
          name: parsed.name || file.name.replace(/\.json$/i, ''),
          institution: parsed.institution || selectedInstitution,
          createdAt: parsed.createdAt || new Date().toISOString(),
          roomConfig: {
            roomCount: Number(parsed.roomConfig?.roomCount) || 4,
            roomPrefix: parsed.roomConfig?.roomPrefix ?? 'Ruang',
            roomStartNum: Number(parsed.roomConfig?.roomStartNum) >= 0 ? Number(parsed.roomConfig?.roomStartNum) : 1,
            roomNumberPad: Number(parsed.roomConfig?.roomNumberPad) || 2
          },
          distribution: {
            distMode: parsed.distribution?.distMode === 'matrix' ? 'matrix' : 'uniform',
            uniformQuotaPerClass: Number(parsed.distribution?.uniformQuotaPerClass) || 0,
            matrixQuota: parsed.distribution?.matrixQuota || {},
            selectedClasses: Array.isArray(parsed.distribution?.selectedClasses) ? parsed.distribution.selectedClasses : undefined
          },
          numbering: {
            numberingPrefix: parsed.numbering?.numberingPrefix ?? '/STS-01',
            numberingPosition: parsed.numbering?.numberingPosition === 'prefix' ? 'prefix' : 'suffix',
            startExamNum: Number(parsed.numbering?.startExamNum) >= 0 ? Number(parsed.numbering?.startExamNum) : 1,
            numStep: Number(parsed.numbering?.numStep) || 1,
            numPadDigits: Number(parsed.numbering?.numPadDigits) || 3
          }
        };

        handleApplyTemplate(importedTemplate);

        // Also add to saved templates
        setTemplates(prev => {
          const updated = [...prev.filter(t => t.name !== importedTemplate.name), importedTemplate];
          try {
            localStorage.setItem('sipaksa_exam_distribution_templates_v1', JSON.stringify(updated));
            docsApi.set('exam_templates', 'distribution_presets', { templates: updated }).catch(() => {});
          } catch (err) {}
          return updated;
        });

        toast({
          title: 'Impor Berhasil',
          description: `Template "${importedTemplate.name}" berhasil diimpor dan diterapkan.`,
        });
      } catch (err: any) {
        toast({
          title: 'Gagal Impor Template',
          description: err.message || 'Format file JSON tidak valid.',
          variant: 'destructive'
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  // Handle Export to Excel
  const handleExportExcel = () => {
    if (distributionResult.distributedStudents.length === 0) {
      toast({
        title: 'Data Kosong',
        description: 'Tidak ada data peserta yang terdistribusi untuk diekspor.',
        variant: 'destructive'
      });
      return;
    }

    const excelRows = distributionResult.distributedStudents.map((s, idx) => ({
      'No Urut': idx + 1,
      'No Peserta': s.examNumber || '',
      'Peserta Ujian': s.nama,
      'NIS': s.nis || s.nisn || '',
      'Kelas': s.kelas,
      'Ruang Ujian': s.room || '',
      'Lembaga': formatInstitution(s.institution || s.tingkat || '')
    }));

    const ws = XLSX.utils.json_to_sheet(excelRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Distribusi Ruang Ujian');
    
    const cleanInst = selectedInstitution === 'all' ? 'Semua_Lembaga' : selectedInstitution.replace(/[^a-zA-Z0-9]/g, '_');
    XLSX.writeFile(wb, `Distribusi_Ruang_Ujian_${cleanInst}_${new Date().getTime()}.xlsx`);

    toast({
      title: 'Excel Berhasil Diunduh',
      description: 'Berkas pembagian ruang ujian berhasil disimpan.',
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] h-[88vh] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-50 rounded-2xl shadow-2xl">
        <DialogHeader className="p-5 pb-3 bg-white border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-900 text-white shadow-xs">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base md:text-lg font-extrabold text-slate-900">
                Distribusi Ruang Ujian & Nomor Peserta
              </DialogTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur porsi santri per kelas di setiap ruang ujian dan generate nomor peserta secara otomatis.
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
            {/* 0. Preset & Template Manager Bar */}
            <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-3 sm:p-4 rounded-xl border border-blue-900/40 shadow-xs space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-400/30">
                    <Bookmark className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span>Preset & Template Distribusi Ruang</span>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-1.5 py-0.2 rounded font-medium">
                        Tersimpan untuk Tahun Depan
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Simpan pembagian ruang, matriks kuota kelas, & penomoran ujian agar dapat digunakan kembali kapan saja.
                    </p>
                  </div>
                </div>

                {/* Actions: Simpan & Ekspor/Impor */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 text-xs bg-blue-600 hover:bg-blue-500 text-white font-semibold gap-1 px-2.5 shadow-xs border border-blue-400/40"
                    onClick={() => {
                      setIsSavingTemplate(true);
                      setNewTemplateName(selectedInstitution !== 'all' ? `Pola Ujian ${selectedInstitution}` : 'Pola Ujian Utama');
                    }}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Template Baru</span>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs bg-white/10 hover:bg-white/20 text-white border-white/20 font-medium gap-1 px-2"
                    onClick={handleExportJson}
                    title="Download berkas template JSON sebagai cadangan"
                  >
                    <FileDown className="w-3.5 h-3.5 text-blue-300" />
                    <span>Ekspor .json</span>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs bg-white/10 hover:bg-white/20 text-white border-white/20 font-medium gap-1 px-2"
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload berkas template JSON dari komputer/tahun lalu"
                  >
                    <FileUp className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Impor .json</span>
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={handleImportJson}
                  />
                </div>
              </div>

              {/* Select & Load Template Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-white/10">
                <div className="flex-1 flex items-center gap-2">
                  <span className="text-[11px] text-slate-300 font-medium shrink-0">Muat Template:</span>
                  <Select
                    value={selectedTemplateId}
                    onValueChange={(id) => {
                      setSelectedTemplateId(id);
                      const tpl = templates.find(t => t.id === id);
                      if (tpl) handleApplyTemplate(tpl);
                    }}
                  >
                    <SelectTrigger className="h-7 text-xs bg-white/10 border-white/20 text-white placeholder:text-slate-400 focus:ring-0">
                      <SelectValue placeholder={templates.length === 0 ? "Belum ada template tersimpan" : "Pilih template yang pernah disimpan..."} />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map((tpl) => (
                        <SelectItem key={tpl.id} value={tpl.id} className="text-xs">
                          <span className="font-semibold">{tpl.name}</span>
                          <span className="text-slate-400 ml-1.5 text-[11px]">
                            ({tpl.institution || 'Semua'} • {tpl.roomConfig.roomCount} Ruang • {tpl.distribution.distMode === 'matrix' ? 'Matriks' : 'Seragam'})
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {selectedTemplateId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-rose-300 hover:text-rose-100 hover:bg-rose-950/40"
                      onClick={() => handleDeleteTemplate(selectedTemplateId)}
                      title="Hapus template ini"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>

                {/* Inline input for saving new template */}
                {isSavingTemplate && (
                  <div className="flex items-center gap-1.5 bg-blue-950 p-1.5 rounded-lg border border-blue-400/40 animate-in fade-in zoom-in-95">
                    <Input
                      className="h-6 text-xs w-48 bg-white text-slate-900 px-2"
                      placeholder="Nama template (e.g. STS SMPITA)"
                      value={newTemplateName}
                      onChange={(e) => setNewTemplateName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTemplate();
                        if (e.key === 'Escape') setIsSavingTemplate(false);
                      }}
                      autoFocus
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="h-6 text-[11px] px-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                      onClick={() => handleSaveTemplate()}
                    >
                      Simpan
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 text-[11px] px-1.5 text-slate-300 hover:text-white"
                      onClick={() => setIsSavingTemplate(false)}
                    >
                      Batal
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* 1. Pilih Lembaga & Kelas */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                  <Users className="w-3.5 h-3.5 text-blue-700" />
                  1. Pilih Kelas yang Mengikuti Ujian
                </Label>
                <div className="flex items-center gap-2">
                  <Select value={selectedInstitution} onValueChange={setSelectedInstitution}>
                    <SelectTrigger className="h-7 text-xs w-48 bg-slate-50 border-slate-200">
                      <SelectValue placeholder="Pilih Lembaga" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Lembaga ({allStudents.length} Santri)</SelectItem>
                      <SelectItem value="MTA">MTA At-Tauhid</SelectItem>
                      <SelectItem value="SDITA">SDITA At-Tauhid</SelectItem>
                      <SelectItem value="SMPITA">SMPITA At-Tauhid</SelectItem>
                      <SelectItem value="SMAITA">SMAITA At-Tauhid</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[11px] text-blue-700 px-2 font-semibold"
                    onClick={handleToggleSelectAllClasses}
                  >
                    {selectedClasses.size === availableClasses.length ? 'Batal Semua' : 'Pilih Semua Kelas'}
                  </Button>
                </div>
              </div>

              {availableClasses.length === 0 ? (
                <div className="text-xs text-slate-400 py-3 text-center">
                  Tidak ada kelas yang ditemukan pada lembaga ini.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 pt-1">
                  {availableClasses.map((cls) => {
                    const isChecked = selectedClasses.has(cls.name);
                    return (
                      <button
                        key={cls.name}
                        type="button"
                        onClick={() => handleToggleClass(cls.name)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-2 transition-all ${
                          isChecked
                            ? 'bg-blue-900 text-white border-blue-900 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Checkbox checked={isChecked} className="border-white/50 data-[state=checked]:bg-white data-[state=checked]:text-blue-900" />
                        <span>Kelas {cls.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${isChecked ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                          {cls.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Pengaturan Ruang & Mode Distribusi Porsi */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-4">
              <div className="border-b border-slate-100 pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                  <Layers className="w-3.5 h-3.5 text-blue-700" />
                  2. Pengaturan Ruang Ujian & Porsi Kelas
                </Label>
                
                {/* Switch Mode */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setDistMode('uniform')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all ${
                      distMode === 'uniform'
                        ? 'bg-white text-blue-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Porsi Seragam / Silang
                  </button>
                  <button
                    type="button"
                    onClick={() => setDistMode('matrix')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all ${
                      distMode === 'matrix'
                        ? 'bg-white text-blue-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Matriks Kustom per Ruang
                  </button>
                </div>
              </div>

              {/* Form Ruang */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/70 p-3 rounded-lg border border-slate-200/70">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Jumlah Ruang</Label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    className="bg-white text-xs h-8 font-mono"
                    value={roomCount}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setRoomCount('');
                      } else {
                        const num = parseInt(val, 10);
                        if (!isNaN(num)) setRoomCount(num);
                      }
                    }}
                    onBlur={() => {
                      if (roomCount === '' || Number(roomCount) < 1) {
                        setRoomCount(1);
                      } else if (Number(roomCount) > 50) {
                        setRoomCount(50);
                      }
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Awalan Nama Ruang</Label>
                  <Input
                    className="bg-white text-xs h-8"
                    placeholder="Contoh: Ruang"
                    value={roomPrefix}
                    onChange={(e) => setRoomPrefix(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Nomor Ruang Mulai</Label>
                  <Input
                    type="number"
                    min={0}
                    className="bg-white text-xs h-8 font-mono"
                    value={roomStartNum}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setRoomStartNum('');
                      } else {
                        const num = parseInt(val, 10);
                        if (!isNaN(num)) setRoomStartNum(Math.max(0, num));
                      }
                    }}
                    onBlur={() => {
                      if (roomStartNum === '' || isNaN(Number(roomStartNum))) {
                        setRoomStartNum(1);
                      }
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Format Digit Ruang</Label>
                  <Select value={String(roomNumberPad)} onValueChange={(val) => setRoomNumberPad(parseInt(val))}>
                    <SelectTrigger className="bg-white text-xs h-8 font-mono">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2">2 Digit (01, 02, 03...)</SelectItem>
                      <SelectItem value="1">1 Digit (1, 2, 3...)</SelectItem>
                      <SelectItem value="3">3 Digit (001, 002...)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Mode A: Porsi Seragam */}
              {distMode === 'uniform' ? (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-blue-950">
                  <div>
                    <div className="font-bold text-xs flex items-center gap-1.5 text-blue-900">
                      <Sparkles className="w-4 h-4 text-blue-700" />
                      Porsi Santri per Kelas di Setiap Ruang
                    </div>
                    <p className="text-[11px] text-blue-800 mt-0.5">
                      Setiap ruang akan diisi sebanyak angka kuota ini untuk masing-masing kelas yang terpilih (silang).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-900">Jatah/Kelas:</span>
                    <Input
                      type="number"
                      min={0}
                      className="bg-white text-xs h-8 w-20 font-bold font-mono text-center border-blue-300"
                      value={uniformQuotaPerClass}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') {
                          setUniformQuotaPerClass('');
                        } else {
                          const num = parseInt(val, 10);
                          if (!isNaN(num)) {
                            setUniformQuotaPerClass(Math.max(0, num));
                          }
                        }
                      }}
                      onBlur={() => {
                        if (uniformQuotaPerClass === '' || isNaN(Number(uniformQuotaPerClass))) {
                          setUniformQuotaPerClass(0);
                        }
                      }}
                    />
                    <span className="text-xs text-blue-800">santri / ruang</span>
                  </div>
                </div>
              ) : (
                /* Mode B: Matriks Kustom */
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 border-b border-slate-200">
                    Tabel Matriks Kuota Santri (Baris: Ruang, Kolom: Kelas)
                  </div>
                  <div className="overflow-x-auto max-h-60">
                    <table className="w-full text-xs text-left border-collapse bg-white">
                      <thead className="bg-slate-50 text-slate-700 sticky top-0 border-b border-slate-200 font-bold">
                        <tr>
                          <th className="p-2.5 w-28 bg-slate-100 border-r border-slate-200">Ruang Ujian</th>
                          {Array.from(selectedClasses).map(cls => (
                            <th key={cls} className="p-2.5 text-center min-w-[80px]">
                              Kelas {cls}
                            </th>
                          ))}
                          <th className="p-2.5 text-center w-24 bg-blue-50 text-blue-900 font-extrabold border-l border-slate-200">
                            Total Ruang
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {roomNames.map((rName, rIdx) => {
                          let rowTotal = 0;
                          return (
                            <tr key={rName} className="hover:bg-slate-50">
                              <td className="p-2 font-bold text-slate-900 bg-slate-50/50 border-r border-slate-200">
                                {rName}
                              </td>
                              {Array.from(selectedClasses).map(cls => {
                                const cellVal = matrixQuota[rIdx]?.[cls] !== undefined ? matrixQuota[rIdx][cls] : 0;
                                const numVal = Number(cellVal) || 0;
                                rowTotal += numVal;
                                return (
                                  <td key={cls} className="p-1.5 text-center">
                                    <Input
                                      type="number"
                                      min={0}
                                      className="h-7 w-16 mx-auto text-center text-xs font-mono font-bold"
                                      value={cellVal}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        const newV = val === '' ? '' : Math.max(0, parseInt(val, 10) || 0);
                                        setMatrixQuota(prev => ({
                                          ...prev,
                                          [rIdx]: {
                                            ...(prev[rIdx] || {}),
                                            [cls]: newV
                                          }
                                        }));
                                      }}
                                      onBlur={() => {
                                        if (matrixQuota[rIdx]?.[cls] === '') {
                                          setMatrixQuota(prev => ({
                                            ...prev,
                                            [rIdx]: {
                                              ...(prev[rIdx] || {}),
                                              [cls]: 0
                                            }
                                          }));
                                        }
                                      }}
                                    />
                                  </td>
                                );
                              })}
                              <td className="p-2 text-center font-extrabold text-blue-900 bg-blue-50/30 border-l border-slate-200 font-mono">
                                {rowTotal}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Format Penomoran Peserta Ujian */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                  <Hash className="w-3.5 h-3.5 text-blue-700" />
                  3. Format Nomor Peserta Ujian
                </Label>
                <div className="bg-blue-50 border border-blue-200 px-2.5 py-1 rounded text-xs font-mono font-bold text-blue-900">
                  Contoh: <span className="underline">{sampleExamNumbers}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 bg-slate-50/70 p-3 rounded-lg border border-slate-200/70">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Kode / Teks Nomor</Label>
                  <Input
                    className="bg-white text-xs h-8 font-mono"
                    placeholder="Contoh: /STS-01 atau UJN-"
                    value={numberingPrefix}
                    onChange={(e) => setNumberingPrefix(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Posisi Kode</Label>
                  <Select value={numberingPosition} onValueChange={(val: 'suffix' | 'prefix') => setNumberingPosition(val)}>
                    <SelectTrigger className="bg-white text-xs h-8 font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="suffix">Akhiran (e.g. 001/STS-01)</SelectItem>
                      <SelectItem value="prefix">Awalan (e.g. STS-001)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] font-bold text-slate-600">Nomor Mulai</Label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setStartExamNum(1)}
                        className={`text-[10px] px-1 rounded font-mono font-bold transition-colors ${Number(startExamNum) === 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                        title="Set nomor awal 001"
                      >
                        001
                      </button>
                      <button
                        type="button"
                        onClick={() => setStartExamNum(101)}
                        className={`text-[10px] px-1 rounded font-mono font-bold transition-colors ${Number(startExamNum) === 101 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                        title="Set nomor awal 101"
                      >
                        101
                      </button>
                    </div>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    className="bg-white text-xs h-8 font-mono"
                    value={startExamNum}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setStartExamNum('');
                      } else {
                        const num = parseInt(val, 10);
                        if (!isNaN(num)) setStartExamNum(Math.max(0, num));
                      }
                    }}
                    onBlur={() => {
                      if (startExamNum === '' || isNaN(Number(startExamNum))) {
                        setStartExamNum(1);
                      }
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Format Digit</Label>
                  <Select value={String(numPadDigits)} onValueChange={(val) => setNumPadDigits(parseInt(val))}>
                    <SelectTrigger className="bg-white text-xs h-8 font-mono">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="3">3 Digit (001, 002...)</SelectItem>
                      <SelectItem value="2">2 Digit (01, 02...)</SelectItem>
                      <SelectItem value="4">4 Digit (0001, 0002...)</SelectItem>
                      <SelectItem value="1">Tanpa Nol (1, 2...)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Lompatan (Step)</Label>
                  <Select value={String(numStep)} onValueChange={(val) => setNumStep(parseInt(val))}>
                    <SelectTrigger className="bg-white text-xs h-8 font-mono">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Lompat 1 (001, 002...)</SelectItem>
                      <SelectItem value="2">Lompat 2 / Genap (002, 004...)</SelectItem>
                      <SelectItem value="3">Lompat 3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* 4. Ringkasan Hasil Distribusi */}
            <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Ringkasan Alokasi Peserta
                </span>
                <span className="text-xs font-extrabold text-blue-900 bg-white px-2.5 py-1 rounded-md border border-slate-200">
                  Total Terdistribusi: {distributionResult.distributedStudents.length} Santri
                </span>
              </div>

              {/* Status Sisa per Kelas */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(distributionResult.classRemaining).map(([cls, info]) => {
                  const isDone = info.remaining === 0;
                  return (
                    <div
                      key={cls}
                      className={`p-2 rounded-lg border text-xs flex items-center justify-between ${
                        isDone
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                          : 'bg-amber-50 border-amber-200 text-amber-950'
                      }`}
                    >
                      <div>
                        <div className="font-bold">Kelas {cls}</div>
                        <div className="text-[10.5px] opacity-80">
                          {info.allocated} / {info.total} terbagi
                        </div>
                      </div>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded font-bold">
                          Sisa {info.remaining}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

        <DialogFooter className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0 z-10 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-bold text-xs gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              Export Excel (.xlsx)
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportJson}
              className="border-blue-300 text-blue-900 hover:bg-blue-50 font-semibold text-xs gap-1.5"
              title="Cadangkan konfigurasi distribusi ini ke file JSON"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-700" />
              Backup Template (.json)
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs"
            >
              Batal
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handleApply}
              className="bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs gap-1.5 shadow-sm"
            >
              <span>Terapkan ke Kartu Ujian</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
export default ExamRoomDistributorModal;
