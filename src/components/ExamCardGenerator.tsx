import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Printer, CheckSquare, Square, Eye, Search, Settings2, Download, 
  FileDown, Archive, Loader2, Palette, Hash, Upload, FileSpreadsheet, 
  Trash2, HelpCircle, CheckCircle2, LayoutGrid, Layers 
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatInstitution } from '@/lib/utils';
import { InstitutionFilterButtons } from '@/components/InstitutionFilterButtons';
import { useToast } from '@/components/ui/use-toast';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import { ExamCardItem, ExamCardConfig, ExamStudentData, ExamCardTemplateType } from './ExamCardItem';
import {
  printExamCardsHtml,
  downloadSingleExamCardJpg,
  downloadExamCardsZip,
  downloadExamCardsPdf,
  downloadExamCardsPdfByClassZip,
  ExamCardPrintLayout
} from '@/utils/printExamCards';
import { downloadDeskLabelsPdf, downloadDeskLabelsByRoomZip } from '@/utils/printDeskLabels';
import { ExamRoomDistributorModal } from './ExamRoomDistributorModal';
import { ExamSeatingPlanModal } from './ExamSeatingPlanModal';

interface StudentRecord {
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

interface ExamCardGeneratorProps {
  allStudents: StudentRecord[];
  isKepsek?: boolean;
}

const inferInstitutionFromClass = (kelasStr: string): string => {
  const k = (kelasStr || '').trim().toUpperCase();
  if (k.startsWith('7') || k.startsWith('8') || k.startsWith('9') || k.includes('SMP')) return "SMP Islam Tahfizh Al-Qur'an At-Tauhid";
  if (k.startsWith('10') || k.startsWith('11') || k.startsWith('12') || k.includes('SMA')) return "SMA Islam Tahfizh Al-Qur'an At-Tauhid";
  if (k.startsWith('1') || k.startsWith('2') || k.startsWith('3') || k.startsWith('4') || k.startsWith('5') || k.startsWith('6') || k.includes('SD')) return "SD Islam Tahfizh Al-Qur'an At-Tauhid";
  if (k.includes('MTA') || k.includes('TAKHO')) return "Manzhumah Takhoshush Al-Qur'an At-Tauhid";
  return 'Islamic Centre At-Tauhid';
};

export const ExamCardGenerator: React.FC<ExamCardGeneratorProps> = ({
  allStudents,
  isKepsek = false
}) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Excel Upload States
  const [uploadedStudents, setUploadedStudents] = useState<StudentRecord[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  // Distributor Modal State
  const [isDistributorOpen, setIsDistributorOpen] = useState<boolean>(false);

  // Seating Plan Modal State
  const [isSeatingPlanOpen, setIsSeatingPlanOpen] = useState<boolean>(false);

  // Filters
  const [selectedInstitution, setSelectedInstitution] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Template Selection (Oceanic Wave by default)
  const [cardTemplate, setCardTemplate] = useState<ExamCardTemplateType>('oceanic-wave');
  const [cardOrientation, setCardOrientation] = useState<'landscape' | 'portrait'>('landscape');

  // Selection
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [isSelectAll, setIsSelectAll] = useState<boolean>(false);

  // Exam Configuration
  const [examConfig, setExamConfig] = useState<ExamCardConfig>({
    examTitle: 'Akhir Semester Satu',
    subTitle: '',
    academicYear: '2025/2026',
    semester: 'Satu',
    issueDate: `Pangkalpinang, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    signatoryTitle: '',
    signatoryName: '',
    signatoryNip: '',
    customPrefix: '',
    numberFormat: 'xxx',
    themeColor: '#103258',
    accentColor: '#3b6ea5',
    roomNumber: 'Ruang 01',
    template: 'oceanic-wave',
    orientation: 'landscape'
  });

  // Keep examConfig synced with cardTemplate and cardOrientation state
  useEffect(() => {
    setExamConfig(prev => ({ ...prev, template: cardTemplate, orientation: cardOrientation, subTitle: '' }));
  }, [cardTemplate, cardOrientation]);



  const [numberMode, setNumberMode] = useState<'sequential' | 'nis' | 'nisn'>('sequential');
  const [customPrefix, setCustomPrefix] = useState<string>('');
  const [codePosition, setCodePosition] = useState<'prefix' | 'suffix'>('suffix');
  const [startNumber, setStartNumber] = useState<number | string>(1);
  const [numberDigits, setNumberDigits] = useState<number>(3); // default 3 for xxx
  const [isCustomExamTitle, setIsCustomExamTitle] = useState<boolean>(false);
  const [customStudentExamNumbers, setCustomStudentExamNumbers] = useState<Record<string, string>>({});

  // Sample Exam Number preview
  const sampleExamNumber = useMemo(() => {
    if (uploadedStudents && uploadedStudents.length > 0) {
      return `${uploadedStudents[0]?.examNumber || '001/STS-01'} (Khusus/Excel)`;
    }
    if (numberMode === 'nis') return '212201001 (NIS Santri)';
    if (numberMode === 'nisn') return '0081234567 (NISN Santri)';
    const startNum = Number(startNumber) >= 0 ? Number(startNumber) : 1;
    const padded = numberDigits > 1 ? String(startNum).padStart(numberDigits, '0') : String(startNum);
    return codePosition === 'suffix' ? `${padded}${customPrefix}` : `${customPrefix}${padded}`;
  }, [uploadedStudents, numberMode, customPrefix, codePosition, startNumber, numberDigits]);

  // Preview Dialog
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [previewStudent, setPreviewStudent] = useState<ExamStudentData | null>(null);

  // Loading States
  const [isDownloadingZip, setIsDownloadingZip] = useState<boolean>(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);
  const [isDownloadingPdfByClass, setIsDownloadingPdfByClass] = useState<boolean>(false);
  const [pdfClassProgress, setPdfClassProgress] = useState<{ current: number; total: number; currentClass: string } | null>(null);
  const [downloadingSingleSet, setDownloadingSingleSet] = useState<Set<string>>(new Set());
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(null);
  const [isDownloadingDeskLabels, setIsDownloadingDeskLabels] = useState<boolean>(false);
  const [isDownloadingDeskLabelsZip, setIsDownloadingDeskLabelsZip] = useState<boolean>(false);
  const [deskLabelsZipProgress, setDeskLabelsZipProgress] = useState<{ current: number; total: number; room: string } | null>(null);
  const [printLayout, setPrintLayout] = useState<'9-per-a4' | '8-per-a4' | '4-per-a4'>('9-per-a4');

  // QR cache
  const [qrCache, setQrCache] = useState<Map<string, string>>(new Map());

  // Base list of students (uploaded Excel / Distributed list takes precedence)
  const baseStudentsList = useMemo(() => {
    if (uploadedStudents && uploadedStudents.length > 0) {
      return uploadedStudents;
    }
    return allStudents;
  }, [uploadedStudents, allStudents]);

  // Filter student list
  const filteredStudents = useMemo(() => {
    return baseStudentsList.filter(student => {
      const studentInst = formatInstitution(student.institution || student.tingkat || '');
      if (selectedInstitution !== 'all' && studentInst !== selectedInstitution) return false;
      if (selectedClass !== 'all' && student.kelas !== selectedClass) return false;
      if (selectedRoom !== 'all' && (student.room || '') !== selectedRoom) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (student.nama || '').toLowerCase().includes(q);
        const matchNis = (student.nis || student.nisn || student.nik || '').toLowerCase().includes(q);
        const matchClass = (student.kelas || '').toLowerCase().includes(q);
        const matchRoom = (student.room || '').toLowerCase().includes(q);
        const matchExamNo = (student.examNumber || '').toLowerCase().includes(q);
        if (!matchName && !matchNis && !matchClass && !matchRoom && !matchExamNo) return false;
      }
      return true;
    });
  }, [baseStudentsList, selectedInstitution, selectedClass, selectedRoom, searchQuery]);

  // Available classes for selected institution
  const availableClasses = useMemo(() => {
    const list = selectedInstitution === 'all'
      ? baseStudentsList
      : baseStudentsList.filter(s => formatInstitution(s.institution || s.tingkat || '') === selectedInstitution);
    const classes = Array.from(new Set(list.map(s => s.kelas).filter(Boolean))).sort();
    return classes;
  }, [baseStudentsList, selectedInstitution]);

  // Available rooms
  const availableRooms = useMemo(() => {
    const rooms = Array.from(new Set(baseStudentsList.map(s => s.room).filter(Boolean))) as string[];
    return rooms.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [baseStudentsList]);

  const getStudentKey = (s: StudentRecord) => s.id || `${s.nama}_${s.kelas}_${s.nis || ''}_${s.examNumber || ''}`;

  // Handle Select All
  const handleToggleSelectAll = () => {
    if (isSelectAll) {
      setSelectedStudents(new Set());
      setIsSelectAll(false);
    } else {
      const allKeys = new Set(filteredStudents.map(getStudentKey));
      setSelectedStudents(allKeys);
      setIsSelectAll(true);
    }
  };

  const handleToggleStudent = (key: string) => {
    const next = new Set(selectedStudents);
    if (next.has(key)) {
      next.delete(key);
      setIsSelectAll(false);
    } else {
      next.add(key);
      if (next.size === filteredStudents.length && filteredStudents.length > 0) {
        setIsSelectAll(true);
      }
    }
    setSelectedStudents(next);
  };

  // Build exam student data with sequential numbering, NIS, or imported Excel data
  const studentExamDataList = useMemo(() => {
    return filteredStudents.map((s, index) => {
      const key = getStudentKey(s);
      const isSelected = selectedStudents.has(key);

      let examNumber = '';
      const studentRoom = s.room || examConfig.roomNumber;

      if (customStudentExamNumbers[key] !== undefined) {
        examNumber = customStudentExamNumbers[key];
      } else if (s.examNumber) {
        examNumber = s.examNumber;
      } else if (numberMode === 'nis') {
        examNumber = s.nis || '-';
      } else if (numberMode === 'nisn') {
        examNumber = s.nisn || s.nis || '-';
      } else {
        const startNum = Number(startNumber) >= 0 ? Number(startNumber) : 1;
        const currentNum = startNum + index;
        const paddedNum = numberDigits > 1 ? String(currentNum).padStart(numberDigits, '0') : String(currentNum);
        examNumber = codePosition === 'suffix' ? `${paddedNum}${customPrefix}` : `${customPrefix}${paddedNum}`;
      }

      const examStudent: ExamStudentData = {
        id: s.id,
        nama: s.nama,
        nis: s.nis,
        nisn: s.nisn,
        nik: s.nik,
        kelas: s.kelas,
        tingkat: s.tingkat,
        institution: s.institution,
        examNumber: examNumber,
        room: studentRoom,
        qrUrl: qrCache.get(key)
      };

      return {
        key,
        student: s,
        examData: examStudent,
        isSelected
      };
    });
  }, [filteredStudents, selectedStudents, numberMode, startNumber, numberDigits, customPrefix, codePosition, customStudentExamNumbers, examConfig.roomNumber, qrCache]);

  // Sample student for live preview so preview always displays (after studentExamDataList is initialized)
  const previewSampleStudent: ExamStudentData = useMemo(() => {
    if (studentExamDataList && studentExamDataList.length > 0) {
      return studentExamDataList[0].examData;
    }
    return {
      id: 'sample-preview',
      nama: 'AHMAD ZAKI AL-FARUQ',
      nis: '25.01.0001',
      nisn: '0081234567',
      kelas: 'VII-A',
      tingkat: 'SMP',
      institution: "SMP Islam Tahfizh Al-Qur'an At-Tauhid",
      examNumber: '001',
      room: examConfig.roomNumber || 'Ruang 01',
      qrUrl: ''
    };
  }, [studentExamDataList, examConfig.roomNumber]);

  // Excel template download handler
  const handleDownloadTemplate = () => {
    const templateData = [
      {
        'No Urut': 1,
        'No Peserta': '148/STS-01',
        'Peserta Ujian': 'AISHA ADZKIA ZALFAA',
        'Kelas': '7C',
        'Ruang Ujian': '07'
      },
      {
        'No Urut': 2,
        'No Peserta': '150/STS-01',
        'Peserta Ujian': 'AISYAH NAMILA FAUZI',
        'Kelas': '7C',
        'Ruang Ujian': '07'
      },
      {
        'No Urut': 3,
        'No Peserta': '152/STS-01',
        'Peserta Ujian': 'AISYAH SYIFA ANNAJIYAH',
        'Kelas': '7C',
        'Ruang Ujian': '07'
      },
      {
        'No Urut': 4,
        'No Peserta': '154/STS-01',
        'Peserta Ujian': 'AISYAH ZAHIRA',
        'Kelas': '7C',
        'Ruang Ujian': '07'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Peserta Ujian');
    XLSX.writeFile(wb, 'Template_Import_Peserta_Ujian.xlsx');
  };

  // Excel file upload handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result;
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // 1. Read sheet as 2D array of rows to reliably identify headers and handle any layout
        const rawSheetData: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

        if (!rawSheetData || rawSheetData.length === 0) {
          toast({
            title: 'Berkas Kosong',
            description: 'Tidak ada baris data yang ditemukan dalam file Excel ini.',
            variant: 'destructive'
          });
          return;
        }

        const normalize = (s: any) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

        // 2. Find the header row (search first 10 rows)
        let headerRowIndex = 0;
        for (let r = 0; r < Math.min(rawSheetData.length, 10); r++) {
          const rowValues = rawSheetData[r].map(normalize);
          const hasExamNo = rowValues.some(v => (v.includes('nopeserta') || v.includes('noujian') || v.includes('nomorpeserta')) && !v.includes('nourut'));
          const hasName = rowValues.some(v => (v.includes('peserta') || v.includes('nama') || v.includes('santri')) && !v.includes('nopeserta') && !v.includes('nourut'));
          const hasClass = rowValues.some(v => v.includes('kelas') || v.includes('kls') || v.includes('rombel'));
          if ((hasExamNo && hasName) || (hasName && hasClass) || (hasExamNo && hasClass)) {
            headerRowIndex = r;
            break;
          }
        }

        const headerRow = rawSheetData[headerRowIndex].map(v => String(v || '').trim());
        const normHeaders = headerRow.map(normalize);

        // 3. Find column indices with strict prioritization & exclusions:
        // A. No Peserta / Exam Number (Strict: must NOT be No Urut)
        let examNoColIdx = normHeaders.findIndex(h => 
          (h.includes('nopeserta') || h.includes('nomorpeserta') || h.includes('noujian') || h.includes('nomorujian') || h === 'nopes' || h === 'idpeserta') && 
          !h.includes('nourut') && !h.includes('nomorurut') && h !== 'no' && h !== 'nourut' && !h.includes('urut')
        );

        // B. Nama Peserta / Santri (Strict: must NOT be No Peserta or No Urut)
        let nameColIdx = normHeaders.findIndex(h => 
          (h.includes('pesertaujian') || h.includes('namapeserta') || h.includes('namasantri') || h.includes('namasiswa') || h.includes('namalengkap') || h === 'nama' || (h.includes('nama') && !h.includes('kelas') && !h.includes('ruang')) || h === 'peserta') &&
          !h.includes('nopeserta') && !h.includes('nomorpeserta') && !h.includes('noujian') && !h.includes('nomorujian') && !h.includes('nourut') && !h.includes('urut')
        );

        // Fallback for nameColIdx if not found: any header containing 'nama' or 'peserta' that is not examNoColIdx
        if (nameColIdx === -1) {
          nameColIdx = normHeaders.findIndex((h, idx) => 
            idx !== examNoColIdx && (h.includes('nama') || h.includes('peserta')) && !h.includes('nourut') && !h.includes('urut') && h !== 'no'
          );
        }

        // C. Kelas
        let classColIdx = normHeaders.findIndex(h => 
          h === 'kelas' || h === 'kls' || h === 'rombel' || (h.includes('kelas') && !h.includes('nama'))
        );

        // D. Ruang Ujian
        let roomColIdx = normHeaders.findIndex(h => 
          h.includes('ruangujian') || h.includes('ruangan') || h.includes('noruang') || h.includes('nomorruang') || h === 'ruang' || h.includes('ruang')
        );

        // E. NIS / NISN
        let nisColIdx = normHeaders.findIndex(h => 
          (h === 'nis' || h === 'nisn' || h === 'nik' || h.includes('noinduk') || h.includes('nomorinduk')) &&
          !h.includes('nopeserta') && !h.includes('nourut') && !h.includes('noujian')
        );

        // Fast lookup map by lowercase trimmed name from existing database
        const studentMapByName = new Map<string, StudentRecord>();
        allStudents.forEach(s => {
          const cleanName = (s.nama || '').trim().toLowerCase();
          if (cleanName) {
            studentMapByName.set(cleanName, s);
          }
        });

        const parsedList: StudentRecord[] = [];

        for (let r = headerRowIndex + 1; r < rawSheetData.length; r++) {
          const row = rawSheetData[r];
          if (!row || row.length === 0) continue;

          const rawNama = nameColIdx !== -1 ? String(row[nameColIdx] || '').trim() : '';
          const rawExamNumber = examNoColIdx !== -1 ? String(row[examNoColIdx] || '').trim() : '';
          const rawKelas = classColIdx !== -1 ? String(row[classColIdx] || '').trim() : '';
          const rawRoom = roomColIdx !== -1 ? String(row[roomColIdx] || '').trim() : '';
          const rawNis = nisColIdx !== -1 ? String(row[nisColIdx] || '').trim() : '';

          // Skip completely empty rows
          if (!rawNama && !rawExamNumber && !rawKelas) continue;

          const matchedDbStudent = rawNama ? studentMapByName.get(rawNama.toLowerCase()) : undefined;
          const finalKelas = rawKelas || matchedDbStudent?.kelas || '';
          const finalInstitution = matchedDbStudent?.institution || matchedDbStudent?.tingkat || inferInstitutionFromClass(finalKelas);
          const finalNis = rawNis || matchedDbStudent?.nis || matchedDbStudent?.nisn || matchedDbStudent?.nik || '';

          // Format room string nicely
          let formattedRoom = '';
          if (rawRoom) {
            formattedRoom = rawRoom.toLowerCase().startsWith('ruang')
              ? rawRoom
              : `Ruang ${rawRoom.padStart(2, '0')}`;
          }

          parsedList.push({
            id: matchedDbStudent?.id || `excel_${r}_${Date.now()}`,
            nama: rawNama || matchedDbStudent?.nama || `Peserta ${r}`,
            nis: finalNis,
            nisn: matchedDbStudent?.nisn || '',
            nik: matchedDbStudent?.nik || '',
            kelas: finalKelas,
            tingkat: matchedDbStudent?.tingkat || finalKelas,
            institution: finalInstitution,
            examNumber: rawExamNumber || String(r).padStart(3, '0'),
            room: formattedRoom
          });
        }

        if (parsedList.length === 0) {
          toast({
            title: 'Format Tidak Sesuai',
            description: 'Pastikan file Excel memiliki kolom No Peserta dan Peserta Ujian / Nama.',
            variant: 'destructive'
          });
          return;
        }

        setUploadedStudents(parsedList);
        setUploadedFileName(file.name);
        setSelectedInstitution('all');
        setSelectedClass('all');

        const allKeys = new Set(parsedList.map(getStudentKey));
        setSelectedStudents(allKeys);
        setIsSelectAll(true);

        toast({
          title: 'Berhasil Memuat Data Excel',
          description: `${parsedList.length} peserta ujian berhasil diimpor dari ${file.name}.`,
        });
      } catch (err) {
        console.error('Error reading excel file:', err);
        toast({
          title: 'Gagal Membaca File',
          description: 'Terjadi kesalahan saat memproses file Excel. Pastikan format file valid (.xlsx atau .csv).',
          variant: 'destructive'
        });
      }
    };

    reader.readAsArrayBuffer(file);
    if (e.target) e.target.value = '';
  };

  const handleResetUpload = () => {
    setUploadedStudents(null);
    setUploadedFileName(null);
    setSelectedStudents(new Set());
    setIsSelectAll(false);
    setCustomStudentExamNumbers({});
    toast({
      title: 'Kembali ke Database Santri',
      description: 'Daftar peserta ujian dikembalikan ke database santri sistem.',
    });
  };

  // Pre-generate QR codes for active students
  useEffect(() => {
    const generateQrs = async () => {
      const newCache = new Map(qrCache);
      let updated = false;

      for (const item of studentExamDataList.slice(0, 100)) {
        if (!newCache.has(item.key)) {
          const code = item.student.nis || item.student.nisn || item.student.nik || item.student.id || item.student.nama;
          try {
            const url = await QRCode.toDataURL(code, { width: 120, margin: 1 });
            newCache.set(item.key, url);
            updated = true;
          } catch {
            // ignore
          }
        }
      }

      if (updated) {
        setQrCache(newCache);
      }
    };

    generateQrs();
  }, [studentExamDataList]);

  // Preview click
  const handleOpenPreview = (item: ExamStudentData) => {
    setPreviewStudent(item);
    setIsPreviewOpen(true);
  };

  // 1. Single Download JPG
  const handleDownloadSingle = async (item: ExamStudentData, key: string) => {
    try {
      setDownloadingSingleSet(prev => new Set(prev).add(key));
      toast({
        title: 'Mengunduh Kartu Ujian...',
        description: `Sedang memproses kartu untuk ${item.nama}.`,
      });

      await downloadSingleExamCardJpg(item, { ...examConfig, orientation: cardOrientation });

      toast({
        title: 'Berhasil Mengunduh',
        description: `Kartu ujian ${item.nama} berhasil disimpan dalam format JPG.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Mengunduh',
        description: 'Terjadi kesalahan saat memproses gambar kartu ujian.',
        variant: 'destructive',
      });
    } finally {
      setDownloadingSingleSet(prev => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  // 2. Bulk Download ZIP (All Selected JPGs)
  const handleDownloadZip = async () => {
    const toDownload = studentExamDataList
      .filter(item => item.isSelected)
      .map(item => item.examData);

    if (toDownload.length === 0) {
      toast({
        title: 'Tidak ada santri dipilih',
        description: 'Pilih minimal 1 santri untuk mengunduh berkas ZIP.',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsDownloadingZip(true);
      setZipProgress({ current: 0, total: toDownload.length });
      toast({
        title: 'Membuat Berkas ZIP...',
        description: `Mengonversi ${toDownload.length} kartu ujian menjadi gambar JPG.`,
      });

      await downloadExamCardsZip(toDownload, { ...examConfig, orientation: cardOrientation }, (current, total) => {
        setZipProgress({ current, total });
      });

      toast({
        title: 'Unduhan Selesai!',
        description: `Berkas ZIP berisi ${toDownload.length} kartu ujian berhasil diunduh.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Mengunduh ZIP',
        description: 'Terjadi kesalahan saat membuat paket ZIP.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloadingZip(false);
      setZipProgress(null);
    }
  };

  // 3. Bulk Download PDF (Multi-page A4)
  const handleDownloadPdf = async () => {
    const toDownload = studentExamDataList
      .filter(item => item.isSelected)
      .map(item => item.examData);

    if (toDownload.length === 0) {
      toast({
        title: 'Tidak ada santri dipilih',
        description: 'Pilih minimal 1 santri untuk mengunduh dokumen PDF.',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsDownloadingPdf(true);
      toast({
        title: 'Membuat Dokumen PDF...',
        description: `Menyusun ${toDownload.length} kartu ujian dalam format A4 (${printLayout === '9-per-a4' ? '9 kartu (55x86mm)/lembar' : printLayout === '8-per-a4' ? '8 kartu/lembar penuh' : '4 kartu/lembar'}).`,
      });

      const cleanTitle = (examConfig.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');
      const layoutStr = printLayout === '9-per-a4' ? '9_per_A4' : printLayout === '8-per-a4' ? '8_per_A4' : '4_per_A4';
      let customFilename = undefined;
      if (selectedClass !== 'all') {
        customFilename = `Kartu_Ujian_${cleanTitle}_Kelas_${selectedClass.replace(/[^a-zA-Z0-9]/g, '_')}_${layoutStr}.pdf`;
      } else if (selectedRoom !== 'all') {
        customFilename = `Kartu_Ujian_${cleanTitle}_${selectedRoom.replace(/[^a-zA-Z0-9]/g, '_')}_${layoutStr}.pdf`;
      }

      await downloadExamCardsPdf(toDownload, { ...examConfig, orientation: cardOrientation }, printLayout, undefined, customFilename);

      toast({
        title: 'PDF Berhasil Dibuat!',
        description: `Dokumen PDF kartu ujian (${printLayout === '9-per-a4' ? '9 per A4 (55x86mm)' : printLayout === '8-per-a4' ? '8 per A4' : '4 per A4'}) berhasil diunduh.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Membuat PDF',
        description: 'Terjadi kesalahan saat mengekspor PDF.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // 4. Download PDF Per Kelas (Batch ZIP)
  const handleDownloadPdfByClassZip = async () => {
    const toDownload = studentExamDataList
      .filter(item => item.isSelected)
      .map(item => item.examData);

    if (toDownload.length === 0) {
      toast({
        title: 'Tidak ada santri dipilih',
        description: 'Pilih minimal 1 santri untuk mengunduh berkas PDF.',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsDownloadingPdfByClass(true);
      toast({
        title: 'Menyusun PDF Per Kelas...',
        description: 'Sedang mengekspor berkas PDF untuk tiap kelas ke dalam paket ZIP.',
      });

      await downloadExamCardsPdfByClassZip(toDownload, { ...examConfig, orientation: cardOrientation }, printLayout, (current, total, currentClass) => {
        setPdfClassProgress({ current, total, currentClass });
      });

      toast({
        title: 'Unduhan Selesai!',
        description: 'Berkas ZIP berisi dokumen PDF kartu ujian per kelas berhasil diunduh.',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Membuat PDF Per Kelas',
        description: 'Terjadi kesalahan saat memproses paket PDF per kelas.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloadingPdfByClass(false);
      setPdfClassProgress(null);
    }
  };

  // 5. Download Desk Labels (Nomor Tempel Meja)
  const handleDownloadDeskLabels = async () => {
    const toDownload = studentExamDataList
      .filter(item => item.isSelected)
      .map(item => item.examData);

    if (toDownload.length === 0) {
      toast({
        title: 'Tidak ada santri dipilih',
        description: 'Pilih minimal 1 santri untuk mengunduh label nomor meja.',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsDownloadingDeskLabels(true);
      toast({
        title: 'Membuat Label Nomor Meja...',
        description: `Menyusun ${toDownload.length} label nomor meja siap tempel (format A4).`,
      });

      const cleanTitle = (examConfig.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');
      let customFilename = undefined;
      if (selectedRoom !== 'all') {
        customFilename = `Label_Meja_${cleanTitle}_${selectedRoom.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      } else if (selectedClass !== 'all') {
        customFilename = `Label_Meja_${cleanTitle}_Kelas_${selectedClass.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      }

      await downloadDeskLabelsPdf(toDownload, examConfig, customFilename);

      toast({
        title: 'Label Meja Berhasil Diunduh!',
        description: `Dokumen PDF nomor tempel meja siap dicetak dan ditempel di meja santri.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Mengunduh Label Meja',
        description: 'Terjadi kesalahan saat memproses label nomor meja.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloadingDeskLabels(false);
    }
  };

  // 6. Download Desk Labels per Ruang (Batch ZIP)
  const handleDownloadDeskLabelsZip = async () => {
    const toDownload = studentExamDataList
      .filter(item => item.isSelected)
      .map(item => item.examData);

    if (toDownload.length === 0) {
      toast({
        title: 'Tidak ada santri dipilih',
        description: 'Pilih minimal 1 santri untuk mengunduh berkas ZIP label meja.',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsDownloadingDeskLabelsZip(true);
      toast({
        title: 'Memproses ZIP Label Meja...',
        description: 'Sedang mengekspor nomor tempel meja per ruangan ke dalam file ZIP.',
      });

      await downloadDeskLabelsByRoomZip(toDownload, examConfig, (current, total, room) => {
        setDeskLabelsZipProgress({ current, total, room });
      });

      toast({
        title: 'Unduhan ZIP Selesai!',
        description: 'Arsip ZIP berisi label nomor meja per ruang berhasil diunduh.',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Membuat ZIP Label Meja',
        description: 'Terjadi kesalahan saat memproses paket label meja.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloadingDeskLabelsZip(false);
      setDeskLabelsZipProgress(null);
    }
  };

  // 7. Apply distribution from modal
  const handleApplyDistribution = (distributed: StudentRecord[]) => {
    setUploadedStudents(distributed);
    setUploadedFileName('Hasil Distribusi Ruang Otomatis');
    setSelectedInstitution('all');
    setSelectedClass('all');
    setSelectedRoom('all');
    setCustomStudentExamNumbers({});
    const allKeys = new Set(distributed.map(getStudentKey));
    setSelectedStudents(allKeys);
    setIsSelectAll(true);
  };

  // 6. Print Handlers
  const handlePrintSelected = async () => {
    const toPrint = studentExamDataList
      .filter(item => item.isSelected)
      .map(item => item.examData);

    if (toPrint.length === 0) {
      toast({
        title: 'Tidak ada santri dipilih',
        description: 'Silakan pilih minimal 1 santri untuk dicetak kartu ujiannya.',
        variant: 'destructive'
      });
      return;
    }

    try {
      await printExamCardsHtml(toPrint, { ...examConfig, orientation: cardOrientation }, printLayout);
      toast({
        title: 'Membuka Jendela Cetak',
        description: `Mencetak ${toPrint.length} kartu peserta ujian.`,
      });
    } catch {
      toast({
        title: 'Gagal Mencetak',
        description: 'Terjadi kesalahan saat memproses cetak kartu ujian.',
        variant: 'destructive'
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Pengaturan Kartu Ujian (Config Panel) */}
      <Card className="border border-slate-200 dark:border-border shadow-sm overflow-hidden">
        <div className="bg-muted text-foreground border-b border-border px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings2 className="w-5 h-5 text-sky-700 dark:text-sky-400" />
            <div>
              <h2 className="font-bold text-base tracking-wide">Pengaturan Kartu Peserta Ujian</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Pilih template desain, nama ujian, tahun ajaran, nomor ruang, dan format nomor peserta.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="bg-background hover:bg-muted text-foreground border-border text-xs font-semibold gap-1.5"
            onClick={() => {
              handleOpenPreview(previewSampleStudent);
            }}
          >
            <Eye className="w-4 h-4 text-sky-700 dark:text-sky-400" />
            Pratinjau Kartu
          </Button>
        </div>

        <CardContent className="p-5 space-y-4 bg-slate-50/50 dark:bg-muted/50">
          {/* Pilihan Template Desain Kartu Ujian */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white dark:bg-card p-3.5 rounded-lg border border-slate-200 dark:border-border">
            <div className="col-span-1 sm:col-span-2 lg:col-span-4 flex items-center justify-between pb-1 border-b border-slate-100 dark:border-border">
              <Label className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                Pilihan Template Desain Kartu Ujian
              </Label>
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                Pilih gaya visual & tata letak kartu ujian
              </span>
            </div>

            {/* Template 1: Oceanic Blue Wave */}
            <button
              type="button"
              onClick={() => setCardTemplate('oceanic-wave')}
              className={`p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between gap-1.5 ${
                cardTemplate === 'oceanic-wave'
                  ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 shadow-xs ring-2 ring-blue-500/50'
                  : 'border-slate-200 dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted/50 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-50">🌊 Oceanic Wave</span>
                {cardTemplate === 'oceanic-wave' && <span className="text-[9px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-bold">Aktif</span>}
              </div>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-tight">
                Gelombang biru laut modern, foto santri besar, dan format form titik-titik rapi.
              </p>
            </button>

            {/* Template 2: Emerald Gold */}
            <button
              type="button"
              onClick={() => setCardTemplate('emerald-gold')}
              className={`p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between gap-1.5 ${
                cardTemplate === 'emerald-gold'
                  ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30 shadow-xs ring-2 ring-emerald-500/50'
                  : 'border-slate-200 dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted/50 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-50">🌿 Emerald Gold</span>
                {cardTemplate === 'emerald-gold' && <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.5 rounded font-bold">Aktif</span>}
              </div>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-tight">
                Hijau emas islami resmi, split ribbon banner dua warna, dan data ujian terstruktur.
              </p>
            </button>

            {/* Template 3: Navy Gold */}
            <button
              type="button"
              onClick={() => setCardTemplate('navy-gold')}
              className={`p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between gap-1.5 ${
                cardTemplate === 'navy-gold'
                  ? 'border-slate-800 bg-slate-100 dark:bg-muted shadow-xs ring-2 ring-slate-700/50'
                  : 'border-slate-200 dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted/50 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-50">⚓ Navy Gold</span>
                {cardTemplate === 'navy-gold' && <span className="text-[9px] bg-slate-900 text-white px-1.5 py-0.5 rounded font-bold">Aktif</span>}
              </div>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-tight">
                Biru dongker eksklusif, pita emas formal, dan tata letak elegan berwibawa.
              </p>
            </button>

            {/* Template 4: Maroon Gold */}
            <button
              type="button"
              onClick={() => setCardTemplate('maroon-gold')}
              className={`p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between gap-1.5 ${
                cardTemplate === 'maroon-gold'
                  ? 'border-rose-700 bg-rose-50/60 dark:bg-rose-950/30 shadow-xs ring-2 ring-rose-600/50'
                  : 'border-slate-200 dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted/50 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-50">🍷 Maroon Gold</span>
                {cardTemplate === 'maroon-gold' && <span className="text-[9px] bg-rose-800 text-white px-1.5 py-0.5 rounded font-bold">Aktif</span>}
              </div>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-tight">
                Merah marun mewah, ornamen klasik keemasan, dan bingkai ujian resmi.
              </p>
            </button>
          </div>

          {/* Pilihan Orientasi Kartu */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-border">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">Orientasi Kartu:</span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={cardOrientation === 'landscape' ? 'default' : 'outline'}
                  onClick={() => {
                    setCardOrientation('landscape');
                    setExamConfig(prev => ({ ...prev, orientation: 'landscape' }));
                  }}
                  className={cardOrientation === 'landscape' ? 'bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-8' : 'text-xs bg-white dark:bg-card h-8'}
                >
                  ↔️ Landscape (Mendatar)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={cardOrientation === 'portrait' ? 'default' : 'outline'}
                  onClick={() => {
                    setCardOrientation('portrait');
                    setExamConfig(prev => ({ ...prev, orientation: 'portrait' }));
                    setPrintLayout('9-per-a4');
                  }}
                  className={cardOrientation === 'portrait' ? 'bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-8' : 'text-xs bg-white dark:bg-card h-8'}
                >
                  ↕️ Portrait (Tegak)
                </Button>
              </div>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              Format: <span className="font-bold text-slate-800 dark:text-slate-100">{cardOrientation === 'portrait' ? 'Tegak ID Card 55×86mm (9 kartu/A4)' : 'Mendatar (560×350px - 8 kartu/A4)'}</span>
            </div>
          </div>

          {/* Live Interactive Preview Box */}
          <div className="pt-2 border-b border-slate-200 dark:border-border pb-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                  Pratinjau Desain Langsung ({cardOrientation === 'portrait' ? '↕️ Portrait / Tegak' : '↔️ Landscape / Mendatar'})
                </span>
              </div>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold bg-slate-100 dark:bg-muted px-2.5 py-0.5 rounded border border-slate-200 dark:border-border capitalize">
                Template: {cardTemplate.replace('-', ' ')}
              </span>
            </div>

            <div className="p-4 bg-slate-100/70 dark:bg-muted rounded-xl border border-slate-200 dark:border-border flex flex-col items-center justify-center overflow-x-auto min-h-[380px]">
              <div className="transition-all duration-200 drop-shadow-md">
                <ExamCardItem
                  student={previewSampleStudent}
                  config={examConfig}
                  template={cardTemplate}
                  orientation={cardOrientation}
                />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-3 font-medium text-center">
                * Pratinjau langsung ini otomatis menyesuaikan pilihan desain template dan orientasi kartu (Landscape / Portrait).
              </p>
            </div>
          </div>

          {/* Form Input Detail Ujian */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Nama Ujian */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Nama Ujian</Label>
              {!isCustomExamTitle ? (
                <Select
                  value={examConfig.examTitle}
                  onValueChange={(val) => {
                    if (val === 'CUSTOM') {
                      setIsCustomExamTitle(true);
                      setExamConfig(prev => ({ ...prev, examTitle: '' }));
                    } else {
                      setExamConfig(prev => ({ ...prev, examTitle: val }));
                    }
                  }}
                >
                  <SelectTrigger className="bg-white dark:bg-card text-xs h-9">
                    <SelectValue placeholder="Pilih Nama Ujian" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Akhir Semester Satu">Akhir Semester Satu</SelectItem>
                    <SelectItem value="Akhir Semester Dua">Akhir Semester Dua</SelectItem>
                    <SelectItem value="Penilaian Akhir Semester (PAS)">Penilaian Akhir Semester (PAS)</SelectItem>
                    <SelectItem value="Sumatif Akhir Tahun (SAT)">Sumatif Akhir Tahun (SAT)</SelectItem>
                    <SelectItem value="Ujian Diniyah & Tahfizh">Ujian Diniyah & Tahfizh</SelectItem>
                    <SelectItem value="Ujian Seleksi Masuk (SPMB)">Ujian Seleksi Masuk (SPMB)</SelectItem>
                    <SelectItem value="CUSTOM">+ Tulis Nama Ujian Kustom</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex gap-1.5">
                  <Input
                    className="bg-white dark:bg-card text-xs h-9 flex-1"
                    placeholder="Contoh: Akhir Semester Satu"
                    value={examConfig.examTitle}
                    onChange={(e) => setExamConfig(prev => ({ ...prev, examTitle: e.target.value }))}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-2 text-xs"
                    onClick={() => {
                      setIsCustomExamTitle(false);
                      setExamConfig(prev => ({ ...prev, examTitle: 'Akhir Semester Satu' }));
                    }}
                  >
                    Batal
                  </Button>
                </div>
              )}
            </div>

            {/* Tahun Ajaran */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Tahun Pelajaran</Label>
              <Input
                className="bg-white dark:bg-card text-xs h-9"
                placeholder="2025/2026"
                value={examConfig.academicYear}
                onChange={(e) => setExamConfig(prev => ({ ...prev, academicYear: e.target.value }))}
              />
            </div>

            {/* Semester */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Semester</Label>
              <Select
                value={examConfig.semester}
                onValueChange={(val) => setExamConfig(prev => ({ ...prev, semester: val }))}
              >
                <SelectTrigger className="bg-white dark:bg-card text-xs h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Satu">Semester Satu (Ganjil)</SelectItem>
                  <SelectItem value="Dua">Semester Dua (Genap)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Ruang Ujian */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Ruang Ujian</Label>
              <Input
                className="bg-white dark:bg-card text-xs h-9"
                placeholder="Ruang 01 / Meja ..."
                value={examConfig.roomNumber || ''}
                onChange={(e) => setExamConfig(prev => ({ ...prev, roomNumber: e.target.value }))}
              />
            </div>
          </div>

          {/* Pengaturan Nomor Ujian & Import Excel */}
          <div className="pt-4 border-t border-slate-100 dark:border-border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <Label className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                  Format & Pengaturan Nomor Ujian
                </Label>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Atur nomor ujian otomatis urut, sesuai NIS, atau upload dari file Excel.
                </p>
              </div>

              {/* Action Buttons: Import Excel, Template & Distributor */}
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  className="hidden"
                  onChange={handleFileUpload}
                />

                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsDistributorOpen(true)}
                  className="h-8 px-3 text-xs bg-indigo-900 hover:bg-indigo-950 text-white font-bold gap-1.5 shadow-2xs"
                  title="Atur pembagian santri per kelas ke setiap ruang ujian secara otomatis"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-amber-300" />
                  Distribusi Ruang & Porsi Kelas
                </Button>
                
                <Button
                  type="button"
                  size="sm"
                  onClick={handleDownloadTemplate}
                  variant="outline"
                  className="h-8 px-2.5 text-xs border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-bold gap-1.5"
                  title="Unduh contoh format file Excel"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                  Template Excel
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-1.5 shadow-2xs"
                  title="Unggah file Excel berisi nomor peserta ujian dan ruang"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Upload Excel Peserta (.xlsx)
                </Button>
              </div>
            </div>

            {/* Excel Active Banner */}
            {uploadedStudents && (
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-emerald-950 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-xs flex items-center gap-2">
                      <span>Mode Data Excel Aktif</span>
                      <span className="bg-emerald-200 text-emerald-900 dark:text-emerald-100 text-[10px] px-2 py-0.5 rounded-full font-bold">
                        {uploadedStudents.length} Peserta Dimuat
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                      Berkas: <strong>{uploadedFileName}</strong> (Nomor ujian & ruang otomatis mengikuti isi file Excel Anda).
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetUpload}
                  className="h-7 px-2.5 text-xs bg-white dark:bg-card text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-800 border-rose-300 dark:border-rose-800 font-bold gap-1 self-start sm:self-auto shrink-0 shadow-2xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Kembali ke Database Santri
                </Button>
              </div>
            )}

            {!uploadedStudents && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50/90 dark:bg-muted/50 p-3.5 rounded-lg border border-slate-200/80 dark:border-border">
                {/* Mode Penomoran */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Mode Penomoran</Label>
                  <Select
                    value={numberMode}
                    onValueChange={(val: 'sequential' | 'nis' | 'nisn') => setNumberMode(val)}
                  >
                    <SelectTrigger className="bg-white dark:bg-card text-xs h-9 font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sequential">Otomatis Urut (001, 002...)</SelectItem>
                      <SelectItem value="nis">Gunakan NIS Santri</SelectItem>
                      <SelectItem value="nisn">Gunakan NISN Santri</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {numberMode === 'sequential' ? (
                  <>
                    {/* Kode / Teks Nomor */}
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Kode / Teks Nomor</Label>
                      <Input
                        className="bg-white dark:bg-card text-xs h-9 font-mono"
                        placeholder="Contoh: /STS-01 atau UJN-"
                        value={customPrefix}
                        onChange={(e) => setCustomPrefix(e.target.value)}
                      />
                    </div>

                    {/* Posisi Kode */}
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Posisi Kode</Label>
                      <Select
                        value={codePosition}
                        onValueChange={(val: 'suffix' | 'prefix') => setCodePosition(val)}
                      >
                        <SelectTrigger className="bg-white dark:bg-card text-xs h-9 font-semibold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="suffix">Akhiran (e.g. 001/STS-01)</SelectItem>
                          <SelectItem value="prefix">Awalan (e.g. STS-001)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Nomor Mulai (Start Number) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Nomor Mulai</Label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setStartNumber(1)}
                            className={`text-[10px] px-1 rounded font-mono font-bold transition-colors ${Number(startNumber) === 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-muted text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-muted'}`}
                            title="Set nomor awal 001"
                          >
                            001
                          </button>
                          <button
                            type="button"
                            onClick={() => setStartNumber(101)}
                            className={`text-[10px] px-1 rounded font-mono font-bold transition-colors ${Number(startNumber) === 101 ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-muted text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-muted'}`}
                            title="Set nomor awal 101"
                          >
                            101
                          </button>
                        </div>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        className="bg-white dark:bg-card text-xs h-9 font-mono"
                        value={startNumber}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setStartNumber('');
                          } else {
                            const num = parseInt(val, 10);
                            if (!isNaN(num)) setStartNumber(Math.max(0, num));
                          }
                        }}
                        onBlur={() => {
                          if (startNumber === '' || isNaN(Number(startNumber))) {
                            setStartNumber(1);
                          }
                        }}
                      />
                    </div>

                    {/* Format Digit / Padding */}
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Format Digit Angka</Label>
                      <Select
                        value={String(numberDigits)}
                        onValueChange={(val) => setNumberDigits(parseInt(val))}
                      >
                        <SelectTrigger className="bg-white dark:bg-card text-xs h-9 font-mono">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="3">3 Digit (001, 002...)</SelectItem>
                          <SelectItem value="2">2 Digit (01, 02...)</SelectItem>
                          <SelectItem value="4">4 Digit (0001, 0002...)</SelectItem>
                          <SelectItem value="1">Tanpa Angka Nol (1, 2...)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                ) : (
                  <div className="col-span-1 sm:col-span-1 lg:col-span-4 flex items-center p-2.5 rounded bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100 text-xs">
                    <span className="leading-relaxed">
                      Nomor peserta ujian akan otomatis mengambil data <strong>{numberMode === 'nis' ? 'NIS (Nomor Induk Santri)' : 'NISN'}</strong> masing-masing santri.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Filter & Seleksi Santri */}
      <Card className="border border-slate-200 dark:border-border shadow-sm">
        <CardContent className="p-5 space-y-4">
          {/* Institution Filter Buttons */}
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
              Pilih Lembaga
            </Label>
            <InstitutionFilterButtons
              selectedInstitution={selectedInstitution}
              onSelect={(inst) => {
                setSelectedInstitution(inst);
                setSelectedClass('all');
                setSelectedStudents(new Set());
                setIsSelectAll(false);
              }}
              isKepsek={isKepsek}
            />
          </div>

          {/* Sub Filters: Kelas & Cari */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-border">
            <div className="flex items-center gap-3 flex-1 min-w-[280px]">
              {/* Kelas */}
              <div className="w-44">
                <Select
                  value={selectedClass}
                  onValueChange={(val) => {
                    setSelectedClass(val);
                    setSelectedStudents(new Set());
                    setIsSelectAll(false);
                  }}
                >
                  <SelectTrigger className="bg-white dark:bg-card text-xs h-9">
                    <SelectValue placeholder="Semua Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Kelas ({filteredStudents.length})</SelectItem>
                    {availableClasses.map(c => (
                      <SelectItem key={c} value={c}>Kelas {c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Ruang Ujian (jika ada data ruang) */}
              {availableRooms.length > 0 && (
                <div className="w-44">
                  <Select
                    value={selectedRoom}
                    onValueChange={(val) => {
                      setSelectedRoom(val);
                      setSelectedStudents(new Set());
                      setIsSelectAll(false);
                    }}
                  >
                    <SelectTrigger className="bg-white dark:bg-card text-xs h-9 font-semibold text-blue-900 dark:text-blue-100 border-blue-200 dark:border-blue-800">
                      <SelectValue placeholder="Semua Ruang" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Ruang ({availableRooms.length} Ruang)</SelectItem>
                      {availableRooms.map(r => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Pencarian */}
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-600 dark:text-slate-300" />
                <Input
                  className="pl-8 text-xs h-9 bg-white dark:bg-card"
                  placeholder="Cari nama, NIS, ruang..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Action Buttons: Download JPG, PDF, ZIP, & Print */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-xs font-bold h-9 gap-1.5 border-slate-300 dark:border-border"
                onClick={handleToggleSelectAll}
              >
                {isSelectAll ? <CheckSquare className="w-4 h-4 text-blue-700 dark:text-blue-400" /> : <Square className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
                {isSelectAll ? 'Batal Pilih' : 'Pilih Semua'}
              </Button>

              {/* Pilihan Orientasi Kartu: Landscape / Portrait */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-muted p-1 rounded-md border border-slate-200 dark:border-border">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 pl-1.5 hidden sm:inline">Orientasi:</span>
                <Select
                  value={cardOrientation}
                  onValueChange={(val: 'landscape' | 'portrait') => {
                    setCardOrientation(val);
                    setExamConfig(prev => ({ ...prev, orientation: val }));
                    if (val === 'portrait') {
                      setPrintLayout('9-per-a4');
                    } else {
                      setPrintLayout('8-per-a4');
                    }
                  }}
                >
                  <SelectTrigger className="bg-white dark:bg-card text-xs h-7 w-[140px] font-semibold border-slate-300 dark:border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="landscape">↔️ Landscape</SelectItem>
                    <SelectItem value="portrait">↕️ Portrait</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Pilihan Layout Lembar A4 */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-muted p-1 rounded-md border border-slate-200 dark:border-border">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 pl-1.5 hidden sm:inline">Layout A4:</span>
                <Select
                  value={printLayout}
                  onValueChange={(val: '9-per-a4' | '8-per-a4' | '4-per-a4') => setPrintLayout(val)}
                >
                  <SelectTrigger className="bg-white dark:bg-card text-xs h-7 w-[205px] font-semibold border-slate-300 dark:border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {cardOrientation === 'portrait' ? (
                      <>
                        <SelectItem value="9-per-a4">9 Kartu (55x86mm ID Card)</SelectItem>
                        <SelectItem value="4-per-a4">4 Kartu (Ukuran Besar)</SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="8-per-a4">8 Kartu (Lembar Penuh)</SelectItem>
                        <SelectItem value="4-per-a4">4 Kartu (Ukuran Besar)</SelectItem>
                      </>
                    )}

                  </SelectContent>
                </Select>
              </div>

              {/* Download ZIP (JPGs) */}
              <Button
                variant="outline"
                size="sm"
                className="bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-900 dark:text-amber-100 border-amber-300 dark:border-amber-800 text-xs font-bold h-9 gap-1.5 shadow-2xs"
                onClick={handleDownloadZip}
                disabled={selectedStudents.size === 0 || isDownloadingZip}
              >
                {isDownloadingZip ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-amber-700 dark:text-amber-300" />
                    <span>Mengunduh ZIP ({zipProgress ? `${zipProgress.current}/${zipProgress.total}` : '...'})</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4 text-amber-700 dark:text-amber-300" />
                    <span>Download ZIP (JPG) ({selectedStudents.size})</span>
                  </>
                )}
              </Button>

              {/* Download PDF (Filtered / Selected) */}
              <Button
                variant="outline"
                size="sm"
                className="bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-900 dark:text-blue-100 border-blue-300 dark:border-blue-800 text-xs font-bold h-9 gap-1.5 shadow-2xs"
                onClick={handleDownloadPdf}
                disabled={selectedStudents.size === 0 || isDownloadingPdf}
              >
                {isDownloadingPdf ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-300" />
                    <span>Memproses PDF...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                    <span>Download PDF ({selectedClass !== 'all' ? `Kelas ${selectedClass}` : selectedRoom !== 'all' ? selectedRoom : printLayout === '9-per-a4' ? '9/Lembar' : printLayout === '8-per-a4' ? '8/Lembar' : '4/Lembar'})</span>
                  </>
                )}
              </Button>

              {/* Download PDF Per Kelas (Batch ZIP) */}
              <Button
                variant="outline"
                size="sm"
                className="bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-950 border-indigo-300 dark:border-indigo-800 text-xs font-bold h-9 gap-1.5 shadow-2xs"
                onClick={handleDownloadPdfByClassZip}
                disabled={selectedStudents.size === 0 || isDownloadingPdfByClass}
                title="Unduh seluruh kartu ujian terpisah per kelas (format ZIP)"
              >
                {isDownloadingPdfByClass ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-700 dark:text-indigo-300" />
                    <span>PDF Per Kelas ({pdfClassProgress ? `${pdfClassProgress.current}/${pdfClassProgress.total}` : '...'})</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-4 h-4 text-indigo-700 dark:text-indigo-300" />
                    <span>PDF Per Kelas (ZIP)</span>
                  </>
                )}
              </Button>

              {/* Download Label Meja (Desk Cards) */}
              <Button
                variant="outline"
                size="sm"
                className="bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-950 border-emerald-300 dark:border-emerald-800 text-xs font-bold h-9 gap-1.5 shadow-2xs"
                onClick={handleDownloadDeskLabels}
                disabled={selectedStudents.size === 0 || isDownloadingDeskLabels}
                title="Download nomor tempel meja untuk ditempel di meja ujian santri"
              >
                {isDownloadingDeskLabels ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-700 dark:text-emerald-300" />
                    <span>Membuat Label Meja...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                    <span>Label Meja (PDF)</span>
                  </>
                )}
              </Button>

              {/* Buka Denah Meja & Ruang */}
              <Button
                variant="outline"
                size="sm"
                className="bg-teal-50 dark:bg-teal-950/30 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-teal-950 border-teal-300 dark:border-teal-800 text-xs font-bold h-9 gap-1.5 shadow-2xs"
                onClick={() => setIsSeatingPlanOpen(true)}
                disabled={studentExamDataList.length === 0}
                title="Buka denah tempat duduk santri dan tata letak meja per ruang ujian"
              >
                <LayoutGrid className="w-4 h-4 text-teal-700 dark:text-teal-300" />
                <span>Denah Ruang & Meja</span>
              </Button>

              {/* Direct Print */}
              <Button
                size="sm"
                className="bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold h-9 gap-1.5 shadow-sm"
                onClick={handlePrintSelected}
                disabled={selectedStudents.size === 0}
              >
                <Printer className="w-4 h-4" />
                Cetak ({selectedStudents.size})
              </Button>
            </div>
          </div>

          {/* Student Table */}
          <div className="border border-slate-200 dark:border-border rounded-lg overflow-hidden bg-white dark:bg-card">
            <div className="bg-slate-100 dark:bg-muted px-4 py-2.5 border-b border-slate-200 dark:border-border text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span>Daftar Santri ({filteredStudents.length} santri ditemukan, {selectedStudents.size} dipilih)</span>
                {Object.keys(customStudentExamNumbers).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomStudentExamNumbers({})}
                    className="text-[10px] bg-rose-100 dark:bg-rose-950/40 hover:bg-rose-200 text-rose-800 dark:text-rose-200 font-bold px-2 py-0.5 rounded transition-colors"
                  >
                    Reset Edit Manual ({Object.keys(customStudentExamNumbers).length})
                  </button>
                )}
              </div>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 font-normal">
                Template aktif: <span className="font-bold text-blue-900 dark:text-blue-100">{cardTemplate}</span>
              </span>
            </div>

            <ScrollArea className="h-[360px]">
              {studentExamDataList.length === 0 ? (
                <div className="p-8 text-center text-slate-600 dark:text-slate-300 text-xs">
                  Tidak ada santri yang sesuai dengan filter yang dipilih.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-muted/50 text-slate-600 dark:text-slate-300 sticky top-0 border-b border-slate-200 dark:border-border font-bold">
                    <tr>
                      <th className="p-3 w-10 text-center">
                        <Checkbox
                          checked={isSelectAll}
                          onCheckedChange={handleToggleSelectAll}
                        />
                      </th>
                      <th className="p-3 w-36 text-center font-mono">No. Ujian</th>
                      <th className="p-3">Nama Santri</th>
                      <th className="p-3 w-28">NIS / NISN</th>
                      <th className="p-3 w-20 text-center">Kelas</th>
                      <th className="p-3 w-24 text-center">Ruang</th>
                      <th className="p-3 w-32">Lembaga</th>
                      <th className="p-3 w-36 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-border text-slate-700 dark:text-slate-200">
                    {studentExamDataList.map((item) => (
                      <tr
                        key={item.key}
                        className={`hover:bg-slate-50/80 dark:hover:bg-muted/50 transition-colors ${item.isSelected ? 'bg-blue-50/40 dark:bg-blue-950/30' : ''}`}
                      >
                        <td className="p-3 text-center">
                          <Checkbox
                            checked={item.isSelected}
                            onCheckedChange={() => handleToggleStudent(item.key)}
                          />
                        </td>
                        <td className="p-2 text-center font-mono font-bold text-blue-900 dark:text-blue-100">
                          <input
                            type="text"
                            value={item.examData.examNumber || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomStudentExamNumbers(prev => ({
                                ...prev,
                                [item.key]: val
                              }));
                            }}
                            title="Nomor ujian santri (bisa diedit kustom langsung)"
                            className="w-32 h-7 px-2 text-center text-xs font-mono font-bold text-blue-900 dark:text-blue-100 bg-white dark:bg-card hover:bg-blue-50/50 dark:hover:bg-blue-950/40 focus:bg-white dark:focus:bg-card border border-slate-200 dark:border-border focus:border-blue-500 rounded shadow-2xs outline-none transition-all mx-auto block"
                          />
                        </td>
                        <td className="p-3 font-semibold text-slate-900 dark:text-slate-50">
                          {item.student.nama}
                        </td>
                        <td className="p-3 font-mono text-slate-600 dark:text-slate-300">
                          {item.student.nis || item.student.nisn || '-'}
                        </td>
                        <td className="p-3 text-center uppercase font-medium">
                          {item.student.kelas || '-'}
                        </td>
                        <td className="p-3 text-center font-medium text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-muted/50">
                          {item.examData.room || examConfig.roomNumber || '-'}
                        </td>
                        <td className="p-3 font-semibold text-slate-700 dark:text-slate-200">
                          {formatInstitution(item.student.institution || item.student.tingkat || '')}
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-[11px] text-blue-700 dark:text-blue-300 hover:text-blue-800 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 font-semibold gap-1"
                              onClick={() => handleOpenPreview(item.examData)}
                              title="Lihat Pratinjau"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Lihat
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-[11px] text-sky-700 dark:text-sky-300 hover:text-sky-800 hover:bg-sky-100/60 dark:hover:bg-sky-900/40 font-semibold gap-1"
                              onClick={() => handleDownloadSingle(item.examData, item.key)}
                              disabled={downloadingSingleSet.has(item.key)}
                              title="Download Gambar JPG"
                            >
                              {downloadingSingleSet.has(item.key) ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              JPG
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </ScrollArea>
          </div>
        </CardContent>
      </Card>

      {/* 3. Pratinjau Modal (Single Preview Dialog) */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto p-6 bg-slate-100 dark:bg-muted flex flex-col items-center">
          <DialogHeader className="w-full text-left mb-2">
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-slate-50 flex items-center justify-between">
              <span>Pratinjau Kartu Peserta Ujian</span>
              <span className="text-xs font-semibold text-blue-900 dark:text-blue-100 bg-blue-100 dark:bg-blue-950/40 px-2.5 py-0.5 rounded-full capitalize">
                {cardTemplate.replace('-', ' ')}
              </span>
            </DialogTitle>
          </DialogHeader>

          {previewStudent && (
            <div className="flex flex-col items-center gap-4 w-full">
              {/* Orientation Switcher Inside Modal */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-white dark:bg-card rounded-lg border border-slate-200 dark:border-border w-full shadow-2xs">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 pl-1">Orientasi Kartu:</span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={cardOrientation === 'landscape' ? 'default' : 'outline'}
                    onClick={() => {
                      setCardOrientation('landscape');
                      setExamConfig(prev => ({ ...prev, orientation: 'landscape' }));
                    }}
                    className={cardOrientation === 'landscape' ? 'bg-primary text-primary-foreground font-bold text-xs h-7' : 'text-xs bg-white dark:bg-card h-7'}
                  >
                    ↔️ Landscape (Mendatar)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={cardOrientation === 'portrait' ? 'default' : 'outline'}
                    onClick={() => {
                      setCardOrientation('portrait');
                      setExamConfig(prev => ({ ...prev, orientation: 'portrait' }));
                      setPrintLayout('9-per-a4');
                    }}
                    className={cardOrientation === 'portrait' ? 'bg-primary text-primary-foreground font-bold text-xs h-7' : 'text-xs bg-white dark:bg-card h-7'}
                  >
                    ↕️ Portrait (Tegak)
                  </Button>
                </div>
              </div>

              <div className="p-3 bg-white dark:bg-card rounded-xl shadow-xs border border-slate-200 dark:border-border flex justify-center w-full overflow-hidden">
                <ExamCardItem
                  student={previewStudent}
                  config={examConfig}
                  template={cardTemplate}
                  orientation={cardOrientation}
                />
              </div>

              <div className="flex items-center gap-2 w-full justify-end pt-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsPreviewOpen(false)}
                >
                  Tutup
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  className="bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/40 border-blue-300 dark:border-blue-800 font-bold gap-1.5"
                  onClick={() => {
                    handleDownloadSingle(previewStudent, previewStudent.id || previewStudent.nama);
                  }}
                >
                  <Download className="w-4 h-4" />
                  Download JPG
                </Button>

                <Button
                  size="sm"
                  className="bg-blue-900 hover:bg-blue-950 text-white font-bold gap-1.5"
                  onClick={() => {
                    printExamCardsHtml([previewStudent], { ...examConfig, orientation: cardOrientation }, 'single');
                  }}
                >
                  <Printer className="w-4 h-4" />
                  Cetak Kartu Ini
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 4. Modal Distribusi Ruang Ujian & Porsi Kelas */}
      <ExamRoomDistributorModal
        isOpen={isDistributorOpen}
        onClose={() => setIsDistributorOpen(false)}
        allStudents={allStudents}
        onApplyDistribution={handleApplyDistribution}
      />

      {/* 5. Modal Denah Meja & Posisi Duduk Santri per Ruang */}
      <ExamSeatingPlanModal
        isOpen={isSeatingPlanOpen}
        onClose={() => setIsSeatingPlanOpen(false)}
        students={studentExamDataList.map(item => item.examData)}
        config={examConfig}
      />
    </div>
  );
};
export default ExamCardGenerator;
