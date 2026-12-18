import React, { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import {
  ExamCardConfig,
  ExamStudentData,
  getOfficialInstitutionName
} from '@/components/ExamCardItem';
import {
  SeatingLayoutConfig,
  DeskPosition,
  generateSingleSeatingPlanPdfDoc,
  downloadSingleSeatingPlanPdf
} from '@/utils/printSeatingPlanPdf';
import { downloadDeskLabelsPdf } from '@/utils/printDeskLabels';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import {
  FileDown,
  Layers,
  ArrowLeftRight,
  RotateCcw,
  LayoutGrid,
  Loader2,
  Users,
  DoorOpen,
  Tag
} from 'lucide-react';

interface ExamSeatingPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: ExamStudentData[];
  config: ExamCardConfig;
}

// Color palette for class badges in seating chart
const CLASS_BADGE_COLORS: Record<number, { bg: string; text: string; border: string }> = {
  0: { bg: 'bg-blue-50 dark:bg-blue-950/30', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-800' },
  1: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-800' },
  2: { bg: 'bg-purple-50 dark:bg-purple-950/30', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-200 dark:border-purple-800' },
  3: { bg: 'bg-amber-50 dark:bg-amber-950/30', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-800' },
  4: { bg: 'bg-rose-50 dark:bg-rose-950/30', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-200 dark:border-rose-800' },
  5: { bg: 'bg-teal-50 dark:bg-teal-950/30', text: 'text-teal-700 dark:text-teal-300', border: 'border-teal-200 dark:border-teal-800' }
};

export const ExamSeatingPlanModal: React.FC<ExamSeatingPlanModalProps> = ({
  isOpen,
  onClose,
  students,
  config
}) => {
  const { toast } = useToast();

  // Group all students by room
  const roomMap = useMemo(() => {
    const map = new Map<string, ExamStudentData[]>();
    students.forEach(s => {
      const room = s.room || config.roomNumber || 'Ruang 01';
      if (!map.has(room)) map.set(room, []);
      map.get(room)!.push(s);
    });
    return map;
  }, [students, config.roomNumber]);

  const availableRooms = useMemo(() => {
    return Array.from(roomMap.keys()).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [roomMap]);

  // Active Selected Room
  const [activeRoom, setActiveRoom] = useState<string>('');

  useEffect(() => {
    if (availableRooms.length > 0 && (!activeRoom || !availableRooms.includes(activeRoom))) {
      setActiveRoom(availableRooms[0]);
    }
  }, [availableRooms, activeRoom]);

  // Layout Configuration
  const [columns, setColumns] = useState<number>(4);
  const [rows, setRows] = useState<number>(5);
  const [ordering, setOrdering] = useState<'column-first' | 'row-first' | 'snaking' | 'zigzag-class'>('column-first');
  const [doorPosition, setDoorPosition] = useState<'left' | 'right'>('right');

  // Custom seat overrides: map deskNumber (1-based) to ExamStudentData
  const [customSeatMap, setCustomSeatMap] = useState<Record<string, Record<number, ExamStudentData | null>>>({});

  // Selected seat for swapping
  const [selectedSeatForSwap, setSelectedSeatForSwap] = useState<number | null>(null);

  // Loading States
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);
  const [isDownloadingAllZip, setIsDownloadingAllZip] = useState<boolean>(false);
  const [allZipProgress, setAllZipProgress] = useState<{ current: number; total: number; room: string } | null>(null);
  const [isDownloadingDeskLabels, setIsDownloadingDeskLabels] = useState<boolean>(false);

  // Active room students
  const activeRoomStudents = useMemo(() => {
    return roomMap.get(activeRoom) || [];
  }, [roomMap, activeRoom]);

  // Compute unique classes in active room for color badges
  const activeClasses = useMemo(() => {
    return Array.from(new Set(activeRoomStudents.map(s => s.kelas).filter(Boolean))).sort();
  }, [activeRoomStudents]);

  const classColorMap = useMemo(() => {
    const map = new Map<string, { bg: string; text: string; border: string }>();
    activeClasses.forEach((cls, idx) => {
      map.set(cls, CLASS_BADGE_COLORS[idx % Object.keys(CLASS_BADGE_COLORS).length]);
    });
    return map;
  }, [activeClasses]);

  // Adjust default rows based on active room student count
  useEffect(() => {
    if (activeRoomStudents.length > 0) {
      const calculatedRows = Math.max(3, Math.ceil(activeRoomStudents.length / columns));
      setRows(calculatedRows);
    }
  }, [activeRoomStudents.length, columns]);

  // Build the initial sorted students array according to the selected ordering pattern
  const orderedStudents = useMemo(() => {
    const list = [...activeRoomStudents];

    if (ordering === 'zigzag-class' && activeClasses.length >= 2) {
      const classBuckets: ExamStudentData[][] = activeClasses.map(cls =>
        list.filter(s => s.kelas === cls)
      );
      const interleaved: ExamStudentData[] = [];
      let maxLen = Math.max(...classBuckets.map(b => b.length));
      for (let i = 0; i < maxLen; i++) {
        for (let b = 0; b < classBuckets.length; b++) {
          if (classBuckets[b][i]) {
            interleaved.push(classBuckets[b][i]);
          }
        }
      }
      return interleaved;
    }

    return list;
  }, [activeRoomStudents, ordering, activeClasses]);

  // Helper to build Desks Grid for any room with true 2D Anti-Cheating checkerboard logic
  const buildDesksForRoom = (
    rStudents: ExamStudentData[],
    rCols: number,
    rRows: number,
    rOrdering: 'row-first' | 'column-first' | 'snaking' | 'zigzag-class',
    overrides?: Record<number, ExamStudentData | null>
  ): DeskPosition[] => {
    const totalSlots = rCols * rRows;
    const roomOverrides = overrides || {};
    const desks: DeskPosition[] = [];
    const slots: (ExamStudentData | null)[] = new Array(totalSlots).fill(null);

    const rClasses = Array.from(new Set(rStudents.map(s => s.kelas).filter(Boolean))).sort();

    if (rOrdering === 'zigzag-class' && rClasses.length >= 2) {
      // 1. True 2D Anti-Cheating Checkerboard Placement Algorithm
      const poolMap = new Map<string, ExamStudentData[]>();
      rClasses.forEach(cls => {
        poolMap.set(
          cls,
          rStudents.filter(s => s.kelas === cls)
        );
      });

      const grid: (ExamStudentData | null)[][] = Array.from({ length: rRows }, () =>
        new Array(rCols).fill(null)
      );

      for (let r = 0; r < rRows; r++) {
        for (let c = 0; c < rCols; c++) {
          const topClass = r > 0 ? grid[r - 1][c]?.kelas : undefined;
          const leftClass = c > 0 ? grid[r][c - 1]?.kelas : undefined;

          // Find candidate classes with available students
          const availableCandidateClasses = rClasses.filter(
            cls => (poolMap.get(cls) || []).length > 0
          );

          if (availableCandidateClasses.length === 0) break;

          // Score candidate classes: lower score = lower conflict with neighbors
          const scored = availableCandidateClasses.map(cls => {
            let conflictScore = 0;
            if (cls === topClass) conflictScore += 3;
            if (cls === leftClass) conflictScore += 3;
            // Favor alternating checkerboard pattern for 2 classes
            if (rClasses.length === 2) {
              const expectedIdx = (r + c) % 2;
              if (rClasses[expectedIdx] === cls) {
                conflictScore -= 1;
              }
            }
            return { cls, conflictScore };
          });

          scored.sort((a, b) => a.conflictScore - b.conflictScore);
          const chosenClass = scored[0].cls;
          const student = poolMap.get(chosenClass)!.shift()!;
          grid[r][c] = student;
        }
      }

      for (let r = 0; r < rRows; r++) {
        for (let c = 0; c < rCols; c++) {
          const slotIdx = r * rCols + c;
          slots[slotIdx] = grid[r][c];
        }
      }
    } else {
      // Standard Column-first / Row-first / Snaking distribution
      const getSlotIndex = (deskNum: number): number => {
        const zeroIdx = deskNum - 1;
        if (rOrdering === 'column-first') {
          const col = Math.floor(zeroIdx / rRows);
          const row = zeroIdx % rRows;
          return row * rCols + col;
        }
        if (rOrdering === 'snaking') {
          const row = Math.floor(zeroIdx / rCols);
          const colInRow = zeroIdx % rCols;
          const col = row % 2 === 0 ? colInRow : (rCols - 1 - colInRow);
          return row * rCols + col;
        }
        return zeroIdx;
      };

      rStudents.forEach((st, idx) => {
        if (idx < totalSlots) {
          const targetSlot = getSlotIndex(idx + 1);
          if (targetSlot >= 0 && targetSlot < totalSlots) {
            slots[targetSlot] = st;
          }
        }
      });
    }

    let deskCounter = 1;
    for (let r = 0; r < rRows; r++) {
      for (let c = 0; c < rCols; c++) {
        const slotIdx = r * rCols + c;
        const defaultStudent = slots[slotIdx] || null;
        const finalStudent = roomOverrides[deskCounter] !== undefined ? roomOverrides[deskCounter] : defaultStudent;

        desks.push({
          deskNumber: deskCounter,
          row: r + 1,
          col: c + 1,
          student: finalStudent
        });

        deskCounter++;
      }
    }

    return desks;
  };

  // Build current Desks Grid for active room
  const currentDesks: DeskPosition[] = useMemo(() => {
    return buildDesksForRoom(
      activeRoomStudents,
      columns,
      rows,
      ordering,
      customSeatMap[activeRoom]
    );
  }, [columns, rows, ordering, activeRoomStudents, customSeatMap, activeRoom]);

  // Handle Seat Click (for swapping)
  const handleSeatClick = (deskNumber: number) => {
    if (selectedSeatForSwap === null) {
      setSelectedSeatForSwap(deskNumber);
    } else if (selectedSeatForSwap === deskNumber) {
      setSelectedSeatForSwap(null);
    } else {
      const deskA = currentDesks.find(d => d.deskNumber === selectedSeatForSwap);
      const deskB = currentDesks.find(d => d.deskNumber === deskNumber);

      if (deskA && deskB) {
        const studentA = deskA.student;
        const studentB = deskB.student;

        setCustomSeatMap(prev => ({
          ...prev,
          [activeRoom]: {
            ...(prev[activeRoom] || {}),
            [deskA.deskNumber]: studentB,
            [deskB.deskNumber]: studentA
          }
        }));

        toast({
          title: 'Posisi Meja Ditukar',
          description: `Meja ${deskA.deskNumber} (${studentA?.nama || 'Kosong'}) ⇄ Meja ${deskB.deskNumber} (${studentB?.nama || 'Kosong'}).`
        });
      }

      setSelectedSeatForSwap(null);
    }
  };

  // Reset Overrides for active room
  const handleResetSeats = () => {
    setCustomSeatMap(prev => {
      const next = { ...prev };
      delete next[activeRoom];
      return next;
    });
    setSelectedSeatForSwap(null);
    toast({
      title: 'Posisi Meja Direset',
      description: `Tata letak tempat duduk ${activeRoom} dikembalikan ke urutan otomatis.`
    });
  };

  // Download PDF for Active Room
  const handleDownloadActiveRoomPdf = async () => {
    if (!activeRoom || currentDesks.length === 0) return;
    setIsDownloadingPdf(true);
    try {
      const layoutCfg: SeatingLayoutConfig = {
        roomName: activeRoom,
        columns,
        rows,
        ordering: ordering === 'zigzag-class' ? 'custom' : ordering,
        doorPosition
      };
      await downloadSingleSeatingPlanPdf(activeRoom, currentDesks, config, layoutCfg);
      toast({
        title: 'PDF Denah Berhasil Diunduh',
        description: `Denah tempat duduk ${activeRoom} telah disimpan.`
      });
    } catch (err: any) {
      toast({
        title: 'Gagal Mengunduh PDF',
        description: err.message || 'Terjadi kesalahan saat memproses denah ruang.',
        variant: 'destructive'
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Download All Rooms Seating Plans in a Single ZIP
  const handleDownloadAllRoomsZip = async () => {
    if (availableRooms.length === 0) return;
    setIsDownloadingAllZip(true);
    const zip = new JSZip();
    const examTitleClean = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');

    try {
      for (let i = 0; i < availableRooms.length; i++) {
        const roomName = availableRooms[i];
        setAllZipProgress({ current: i + 1, total: availableRooms.length, room: roomName });

        const rStudents = roomMap.get(roomName) || [];
        const rCols = columns;
        const rRows = Math.max(3, Math.ceil(rStudents.length / rCols));

        // Use the exact same layout & anti-cheating pattern selected by user (zigzag, etc.) + custom swaps
        const rDesks = buildDesksForRoom(
          rStudents,
          rCols,
          rRows,
          ordering,
          customSeatMap[roomName]
        );

        const layoutCfg: SeatingLayoutConfig = {
          roomName,
          columns: rCols,
          rows: rRows,
          ordering: ordering === 'zigzag-class' ? 'custom' : ordering,
          doorPosition
        };

        const pdf = await generateSingleSeatingPlanPdfDoc(roomName, rDesks, config, layoutCfg);
        const pdfBlob = pdf.output('blob');
        const safeRoom = roomName.replace(/[^a-zA-Z0-9]/g, '_');
        zip.file(`Denah_Duduk_${examTitleClean}_${safeRoom}.pdf`, pdfBlob);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      saveAs(zipBlob, `Denah_Semua_Ruang_Ujian_${examTitleClean}.zip`);

      toast({
        title: 'Download ZIP Selesai',
        description: `Berhasil mengunduh denah untuk seluruh ${availableRooms.length} ruang ujian dengan pola ${ordering === 'zigzag-class' ? 'Selang-seling Kelas (Zig-zag)' : ordering}.`
      });
    } catch (err: any) {
      toast({
        title: 'Gagal Membuat ZIP',
        description: err.message || 'Terjadi kesalahan saat membuat file arsip.',
        variant: 'destructive'
      });
    } finally {
      setIsDownloadingAllZip(false);
      setAllZipProgress(null);
    }
  };

  // Download Desk Labels for Active Room (sorted in desk order)
  const handleDownloadDeskLabelsForRoom = async () => {
    if (!activeRoomStudents || activeRoomStudents.length === 0) return;
    setIsDownloadingDeskLabels(true);
    try {
      const safeRoom = activeRoom.replace(/[^a-zA-Z0-9]/g, '_');
      const examTitleClean = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');
      
      // Order students according to their desk numbers so label stickers match desk order!
      const orderedByDesk = currentDesks
        .filter(d => d.student !== null)
        .map(d => d.student as ExamStudentData);

      await downloadDeskLabelsPdf(
        orderedByDesk.length > 0 ? orderedByDesk : activeRoomStudents,
        config,
        `Label_Meja_${examTitleClean}_${safeRoom}.pdf`
      );
      toast({
        title: 'Label Meja Diunduh',
        description: `Nomor tempel meja untuk ${activeRoom} berhasil diunduh.`
      });
    } catch (err: any) {
      toast({
        title: 'Gagal Mengunduh Label Meja',
        description: err.message || 'Terjadi kesalahan.',
        variant: 'destructive'
      });
    } finally {
      setIsDownloadingDeskLabels(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[96vw] w-[1380px] h-[92vh] max-h-[92vh] flex flex-col p-5 bg-slate-50/95 dark:bg-muted/50 backdrop-blur-md overflow-hidden border border-slate-200/90 dark:border-border shadow-2xl rounded-2xl">
        {/* 1. Header with Room Selector Pills */}
        <DialogHeader className="pb-3 border-b border-slate-200/80 dark:border-border flex-shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-900 to-indigo-900 flex items-center justify-center text-white shadow-md shadow-blue-950/20 flex-shrink-0">
                <LayoutGrid className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-black text-slate-900 dark:text-slate-50 uppercase tracking-tight">
                  Denah Posisi Duduk & Meja Ujian Santri
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  {config.examTitle || 'Ujian'} • TP {config.academicYear || '2024/2025'}
                </DialogDescription>
              </div>
            </div>

            {/* Room Tabs / Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {availableRooms.map(room => (
                <button
                  key={room}
                  type="button"
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                    activeRoom === room
                      ? 'bg-primary text-primary-foreground shadow-sm scale-[1.02]'
                      : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-100/80 dark:hover:bg-muted border border-slate-200/90 dark:border-border shadow-2xs'
                  }`}
                  onClick={() => {
                    setActiveRoom(room);
                    setSelectedSeatForSwap(null);
                  }}
                >
                  <span>{room}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                    activeRoom === room ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
                  }`}>
                    {roomMap.get(room)?.length || 0}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </DialogHeader>

        {/* 2. Sleek Compact Control Toolbar */}
        <div className="bg-white/90 dark:bg-card/90 p-2.5 rounded-xl border border-slate-200/80 dark:border-border shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs flex-shrink-0">
          {/* Left: Grid Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Kolom */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">Kolom:</span>
              <Select
                value={String(columns)}
                onValueChange={v => setColumns(parseInt(v))}
              >
                <SelectTrigger className="h-7 w-[95px] bg-slate-50/80 dark:bg-muted/50 text-xs font-bold border-slate-200 dark:border-border rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3 Kolom</SelectItem>
                  <SelectItem value="4">4 Kolom</SelectItem>
                  <SelectItem value="5">5 Kolom</SelectItem>
                  <SelectItem value="6">6 Kolom</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Baris */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">Baris:</span>
              <Select
                value={String(rows)}
                onValueChange={v => setRows(parseInt(v))}
              >
                <SelectTrigger className="h-7 w-[85px] bg-slate-50/80 dark:bg-muted/50 text-xs font-bold border-slate-200 dark:border-border rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3 Baris</SelectItem>
                  <SelectItem value="4">4 Baris</SelectItem>
                  <SelectItem value="5">5 Baris</SelectItem>
                  <SelectItem value="6">6 Baris</SelectItem>
                  <SelectItem value="7">7 Baris</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Pola Duduk */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">Pola:</span>
              <Select
                value={ordering}
                onValueChange={(v: any) => setOrdering(v)}
              >
                <SelectTrigger className="h-7 w-[190px] bg-slate-50/80 dark:bg-muted/50 text-xs font-semibold border-slate-200 dark:border-border rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="column-first">Per Lajur (Depan-Belakang)</SelectItem>
                  <SelectItem value="row-first">Horizontal (Baris Meja)</SelectItem>
                  <SelectItem value="snaking">Ular (Snaking S-Curve)</SelectItem>
                  <SelectItem value="zigzag-class">Selang-seling Kelas (Zig-zag)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Posisi Pintu */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">Pintu:</span>
              <Select
                value={doorPosition}
                onValueChange={(v: any) => setDoorPosition(v)}
              >
                <SelectTrigger className="h-7 w-[110px] bg-slate-50/80 dark:bg-muted/50 text-xs font-semibold border-slate-200 dark:border-border rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Kiri Depan</SelectItem>
                  <SelectItem value="right">Kanan Depan</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Reset */}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 gap-1 hover:bg-slate-100 dark:hover:bg-muted rounded-lg"
              onClick={handleResetSeats}
              title="Reset ke urutan otomatis"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Posisi
            </Button>
          </div>

          {/* Right: Class Badges & Swap Prompt */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              {activeClasses.map(cls => {
                const colors = classColorMap.get(cls) || CLASS_BADGE_COLORS[0];
                return (
                  <span
                    key={cls}
                    className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold border ${colors.bg} ${colors.text} ${colors.border}`}
                  >
                    Kelas {cls} ({activeRoomStudents.filter(s => s.kelas === cls).length})
                  </span>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 border-l border-slate-200 dark:border-border pl-3">
              <ArrowLeftRight className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>Klik 2 meja untuk tukar santri</span>
              {selectedSeatForSwap && (
                <Badge className="bg-amber-500 text-white text-[10px] animate-pulse rounded-md">
                  Meja {selectedSeatForSwap} dipilih
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* 3. Massive, Expansive Preview Canvas */}
        <div className="flex-1 min-h-0 bg-white dark:bg-card rounded-xl border border-slate-200/80 dark:border-border p-4 shadow-xs flex flex-col overflow-hidden">
          <ScrollArea className="flex-1 w-full h-full pr-2">
            <div className="w-full max-w-6xl mx-auto space-y-3 pb-2">
              {/* Front Stage: Whiteboard & Door (Clean single active door) */}
              <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-slate-50/80 dark:bg-muted/50 border border-slate-200/60 dark:border-border">
                {doorPosition === 'left' && (
                  <div className="px-3.5 py-1.5 rounded-lg text-[10.5px] font-extrabold border uppercase tracking-wider bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 shadow-2xs flex items-center gap-1.5 flex-shrink-0">
                    <DoorOpen className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                    Pintu Masuk
                  </div>
                )}

                <div className="flex-1 py-1.5 px-4 rounded-lg bg-slate-900 text-white text-center font-black text-[11px] tracking-widest uppercase shadow-xs">
                  [ PAPAN TULIS & MEJA PENGAWAS ]
                </div>

                {doorPosition === 'right' && (
                  <div className="px-3.5 py-1.5 rounded-lg text-[10.5px] font-extrabold border uppercase tracking-wider bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 shadow-2xs flex items-center gap-1.5 flex-shrink-0">
                    <DoorOpen className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                    Pintu Masuk
                  </div>
                )}
              </div>

              {/* Grid of Desks */}
              <div
                className="grid gap-2.5"
                style={{
                  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`
                }}
              >
                {currentDesks.map(desk => {
                  const isSelectedForSwap = selectedSeatForSwap === desk.deskNumber;
                  const hasStudent = !!desk.student;
                  const studentClass = desk.student?.kelas || '';
                  const classColors = classColorMap.get(studentClass) || CLASS_BADGE_COLORS[0];

                  return (
                    <div
                      key={desk.deskNumber}
                      onClick={() => handleSeatClick(desk.deskNumber)}
                      className={`relative rounded-xl p-3 flex flex-col justify-between transition-all duration-150 cursor-pointer select-none min-h-[94px] ${
                        isSelectedForSwap
                          ? 'ring-4 ring-amber-400 bg-amber-50/90 dark:bg-amber-950/30 border-amber-500 scale-[1.02] shadow-md z-10'
                          : hasStudent
                          ? 'bg-white dark:bg-card border border-slate-200/90 dark:border-border hover:border-blue-500 hover:shadow-md hover:scale-[1.01]'
                          : 'bg-slate-50/60 dark:bg-muted/50 border border-dashed border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted'
                      }`}
                    >
                      {/* Card Top: Desk Number & Class Badge */}
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-border">
                        <span className="font-extrabold text-[10px] text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                          MEJA {String(desk.deskNumber).padStart(2, '0')}
                        </span>
                        {hasStudent && (
                          <span
                            className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${classColors.bg} ${classColors.text} ${classColors.border}`}
                          >
                            {studentClass}
                          </span>
                        )}
                      </div>

                      {/* Card Center: Exam Number & Student Name */}
                      {hasStudent ? (
                        <div className="py-1.5 text-center flex flex-col items-center justify-center">
                          <div className="font-mono font-black text-[13.5px] text-blue-950 tracking-tight leading-normal">
                            {desk.student?.examNumber || '001'}
                          </div>
                          <div
                            className="font-bold text-[10.5px] text-slate-800 dark:text-slate-100 uppercase max-w-full truncate leading-normal pt-0.5"
                            title={desk.student?.nama}
                          >
                            {desk.student?.nama}
                          </div>
                        </div>
                      ) : (
                        <div className="py-3 text-center text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                          (Meja Kosong)
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </ScrollArea>
        </div>

        {/* 4. Modern Polish Footer Actions */}
        <DialogFooter className="pt-3 border-t border-slate-200/80 dark:border-border flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          {/* Left: Total Badge */}
          <div className="flex items-center gap-2 bg-slate-100/90 dark:bg-muted px-3 py-1.5 rounded-xl border border-slate-200/70 dark:border-border">
            <Users className="w-4 h-4 text-blue-800 dark:text-blue-200" />
            <span className="text-xs text-slate-700 dark:text-slate-200 font-medium">
              Total: <strong className="text-slate-900 dark:text-slate-50 font-black">{activeRoomStudents.length} Santri</strong> di <span className="font-bold text-blue-900 dark:text-blue-100">{activeRoom}</span>
            </span>
          </div>

          {/* Right: Modern Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* 1. Label Meja (Ruang Aktif) */}
            <Button
              variant="outline"
              size="sm"
              className="bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted/50 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-border hover:border-slate-300 text-xs font-bold h-9 px-3.5 gap-2 rounded-xl shadow-2xs hover:shadow-xs transition-all"
              onClick={handleDownloadDeskLabelsForRoom}
              disabled={isDownloadingDeskLabels || activeRoomStudents.length === 0}
              title="Download nomor tempel meja khusus ruang ini"
            >
              {isDownloadingDeskLabels ? (
                <Loader2 className="w-4 h-4 animate-spin text-sky-700 dark:text-sky-400" />
              ) : (
                <span className="w-5 h-5 rounded-lg bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 flex items-center justify-center flex-shrink-0">
                  <Tag className="w-3 h-3" />
                </span>
              )}
              <span>Label Meja ({activeRoom})</span>
            </Button>

            {/* 2. Download Denah (Ruang Aktif) */}
            <Button
              variant="outline"
              size="sm"
              className="bg-white dark:bg-card hover:bg-blue-50/50 dark:hover:bg-blue-950/40 text-blue-900 dark:text-blue-100 border-blue-200 dark:border-blue-800 hover:border-blue-300 dark:hover:border-blue-700 text-xs font-bold h-9 px-3.5 gap-2 rounded-xl shadow-2xs hover:shadow-xs transition-all"
              onClick={handleDownloadActiveRoomPdf}
              disabled={isDownloadingPdf || activeRoomStudents.length === 0}
            >
              {isDownloadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" />
              ) : (
                <span className="w-5 h-5 rounded-lg bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 flex items-center justify-center flex-shrink-0">
                  <FileDown className="w-3 h-3" />
                </span>
              )}
              <span>Download Denah ({activeRoom})</span>
            </Button>

            {/* 3. Download Semua Denah (ZIP) */}
            <Button
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold h-9 px-4 gap-2 rounded-xl shadow-sm hover:shadow-md transition-all"
              onClick={handleDownloadAllRoomsZip}
              disabled={isDownloadingAllZip || availableRooms.length === 0}
            >
              {isDownloadingAllZip ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-primary-foreground" />
                  <span>
                    ZIP ({allZipProgress ? `${allZipProgress.current}/${allZipProgress.total}` : '...'})
                  </span>
                </>
              ) : (
                <>
                  <Layers className="w-4 h-4 text-primary-foreground/80" />
                  <span>Download Semua Denah (ZIP)</span>
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExamSeatingPlanModal;
