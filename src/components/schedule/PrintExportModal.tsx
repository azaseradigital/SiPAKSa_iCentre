import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { FileSpreadsheet, FileText, Printer, Download, X, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import type { SlotJadwal, JadwalGuru, JadwalMapel, JadwalKelas, PengaturanJadwal, Institusi, Semester } from '@/lib/scheduler/types';
import { HARI_LIST } from '@/lib/scheduler/types';
import { useToast } from '@/components/ui/use-toast';

// Extend jsPDF type for autotable
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
    lastAutoTable: { finalY: number };
  }
}

interface PrintExportModalProps {
  open: boolean;
  onClose: () => void;
  slots: SlotJadwal[];
  guru: JadwalGuru[];
  mapel: JadwalMapel[];
  kelas: JadwalKelas[];
  pengaturan: PengaturanJadwal;
  institusi: Institusi;
  tahunAjaran: string;
  semester: Semester;
}

type ExportTarget = 'master-grid' | 'per-kelas' | 'per-guru' | 'beban-guru';

const PrintExportModal: React.FC<PrintExportModalProps> = ({
  open, onClose, slots, guru, mapel, kelas, pengaturan,
  institusi, tahunAjaran, semester
}) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<ExportTarget>('master-grid');
  const [selectedKelas, setSelectedKelas] = useState(kelas[0]?.id || '');
  const [selectedGuru, setSelectedGuru] = useState(guru[0]?.id || '');

  const belajarSlots = pengaturan.slotWaktu.filter(s => s.tipe === 'belajar').sort((a, b) => a.jpKe - b.jpKe);
  const hariAktif = HARI_LIST.filter(h => pengaturan.hariAktif.includes(h));

  // ── Lookup helpers ────────────────────────────────────────────────
  const getMapelNama = (id: string) => mapel.find(m => m.id === id)?.namaMapel || '–';
  const getMapelKode = (id: string) => mapel.find(m => m.id === id)?.kode || '?';
  const getGuruNama = (id: string) => guru.find(g => g.id === id)?.nama || '–';
  const getKelasNama = (id: string) => kelas.find(k => k.id === id)?.namaKelas || '–';
  const getSlot = (hari: string, jpKe: number, kelasId: string) =>
    slots.find(s => s.hari === hari && s.jpKe === jpKe && s.kelasId === kelasId);

  // ── EXCEL: Master Grid (Hari × JP × Kelas) ───────────────────────
  const exportMasterExcel = () => {
    const sortedKelas = [...kelas].sort((a, b) => a.namaKelas.localeCompare(b.namaKelas));
    const headerRow = ['Hari', 'JP', 'Waktu', ...sortedKelas.map(k => k.namaKelas)];
    const rows: (string | number)[][] = [headerRow];

    hariAktif.forEach(hari => {
      belajarSlots.forEach(sw => {
        const row: (string | number)[] = [
          hari,
          `JP ${sw.jpKe}`,
          `${sw.mulai}–${sw.selesai}`,
          ...sortedKelas.map(k => {
            const s = getSlot(hari, sw.jpKe, k.id);
            if (!s) return '–';
            return `${getMapelKode(s.mapelId)} (${getGuruNama(s.guruId).split(' ')[0]})`;
          }),
        ];
        rows.push(row);
      });
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 10 }, { wch: 6 }, { wch: 13 }, ...sortedKelas.map(() => ({ wch: 20 }))];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Jadwal ${institusi}`);
    XLSX.writeFile(wb, `Jadwal_Master_${institusi}_${tahunAjaran.replace('/', '-')}_${semester}.xlsx`);
  };

  // ── EXCEL: Beban Guru ────────────────────────────────────────────
  const exportBebanGuruExcel = () => {
    const sortedKelas = [...kelas].sort((a, b) => a.namaKelas.localeCompare(b.namaKelas));
    const headers = ['No', 'Nama Guru', 'Mata Pelajaran', ...sortedKelas.map(k => k.kodeKelas || k.namaKelas), 'Total JP'];
    const rows: (string | number)[][] = [headers];

    let no = 1;
    guru.filter(g => g.status === 'aktif').forEach(g => {
      const guruSlots = slots.filter(s => s.guruId === g.id);
      if (guruSlots.length === 0) return;

      // Group by mapel
      const mapelGroups = new Map<string, number>();
      const mapelKelasGroups = new Map<string, Map<string, number>>();

      guruSlots.forEach(s => {
        mapelGroups.set(s.mapelId, (mapelGroups.get(s.mapelId) || 0) + 1);
        if (!mapelKelasGroups.has(s.mapelId)) mapelKelasGroups.set(s.mapelId, new Map());
        const km = mapelKelasGroups.get(s.mapelId)!;
        km.set(s.kelasId, (km.get(s.kelasId) || 0) + 1);
      });

      let isFirst = true;
      mapelGroups.forEach((total, mapelId) => {
        const kelasMap = mapelKelasGroups.get(mapelId) || new Map();
        const row: (string | number)[] = [
          isFirst ? no : '',
          isFirst ? g.nama : '',
          getMapelNama(mapelId),
          ...sortedKelas.map(k => kelasMap.get(k.id) || ''),
          total,
        ];
        rows.push(row);
        isFirst = false;
      });

      // Total row
      const totalByKelas = sortedKelas.map(k =>
        slots.filter(s => s.guruId === g.id && s.kelasId === k.id).length || ''
      );
      rows.push(['', '', 'TOTAL', ...totalByKelas, guruSlots.length]);
      no++;
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 22 }, ...sortedKelas.map(() => ({ wch: 8 })), { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Beban Mengajar');
    XLSX.writeFile(wb, `Beban_Guru_${institusi}_${tahunAjaran.replace('/', '-')}_${semester}.xlsx`);
  };

  // ── PDF: Jadwal Per Kelas ────────────────────────────────────────
  const exportPerKelasPDF = (kelasId: string) => {
    const kelasData = kelas.find(k => k.id === kelasId);
    if (!kelasData) return;

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    // Header
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`JADWAL PELAJARAN — ${kelasData.namaKelas.toUpperCase()}`, 148, 15, { align: 'center' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`${institusi} | Tahun Ajaran ${tahunAjaran} | Semester ${semester}`, 148, 21, { align: 'center' });

    // Table: Hari × JP → Mapel + Guru
    const body: any[] = [];
    hariAktif.forEach(hari => {
      belajarSlots.forEach((sw, si) => {
        const s = getSlot(hari, sw.jpKe, kelasId);
        body.push([
          si === 0 ? hari : '',
          `JP ${sw.jpKe}`,
          `${sw.mulai}–${sw.selesai}`,
          s ? getMapelNama(s.mapelId) : '–',
          s ? getGuruNama(s.guruId) : '–',
        ]);
      });
    });

    (doc as any).autoTable({
      startY: 26,
      head: [['Hari', 'JP', 'Waktu', 'Mata Pelajaran', 'Guru']],
      body,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [30, 64, 175], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 20, fontStyle: 'bold' },
        1: { cellWidth: 12 },
        2: { cellWidth: 22 },
        3: { cellWidth: 60 },
        4: { cellWidth: 60 },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    // Footer
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    doc.setFontSize(8);
    doc.text('Kepala Sekolah,', 30, finalY);
    doc.text('Waka Kurikulum,', 148, finalY);
    doc.text(`(________________________)`, 30, finalY + 15);
    doc.text(`(________________________)`, 148, finalY + 15);

    doc.save(`Jadwal_${kelasData.kodeKelas || kelasData.namaKelas}_${semester}.pdf`);
  };

  // ── PDF: Jadwal Per Guru ─────────────────────────────────────────
  const exportPerGuruPDF = (guruId: string) => {
    const guruData = guru.find(g => g.id === guruId);
    if (!guruData) return;

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`JADWAL MENGAJAR`, 105, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(guruData.nama, 105, 22, { align: 'center' });
    doc.setFontSize(8);
    doc.text(`${institusi} | TA ${tahunAjaran} | Semester ${semester}`, 105, 28, { align: 'center' });

    const guruSlots = slots.filter(s => s.guruId === guruId);
    const body: any[] = [];
    hariAktif.forEach(hari => {
      const hariSlots = guruSlots.filter(s => s.hari === hari).sort((a, b) => a.jpKe - b.jpKe);
      hariSlots.forEach((s, si) => {
        const sw = belajarSlots.find(w => w.jpKe === s.jpKe);
        body.push([
          si === 0 ? hari : '',
          `JP ${s.jpKe}`,
          sw ? `${sw.mulai}–${sw.selesai}` : '–',
          getMapelNama(s.mapelId),
          getKelasNama(s.kelasId),
        ]);
      });
    });

    (doc as any).autoTable({
      startY: 34,
      head: [['Hari', 'JP', 'Waktu', 'Mata Pelajaran', 'Kelas']],
      body: body.length > 0 ? body : [['', '', '', 'Belum ada jadwal', '']],
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 25, fontStyle: 'bold' },
        1: { cellWidth: 12 },
        2: { cellWidth: 28 },
        3: { cellWidth: 70 },
        4: { cellWidth: 35 },
      },
    });

    // Total JP
    const finalY = (doc as any).lastAutoTable.finalY + 5;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total JP per Pekan: ${guruSlots.length} JP`, 14, finalY);

    doc.save(`Jadwal_Guru_${guruData.nama.replace(/ /g, '_')}_${semester}.pdf`);
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    setLoading(true);
    try {
      if (format === 'excel') {
        if (selectedTarget === 'master-grid' || selectedTarget === 'per-kelas') {
          exportMasterExcel();
        } else {
          exportBebanGuruExcel();
        }
        toast({ title: 'Excel Diunduh', description: 'File berhasil diunduh' });
      } else {
        if (selectedTarget === 'per-kelas') {
          exportPerKelasPDF(selectedKelas);
        } else if (selectedTarget === 'per-guru') {
          exportPerGuruPDF(selectedGuru);
        } else {
          exportMasterExcel(); // fallback to excel for grid
          toast({ title: 'Info', description: 'Master grid diunduh sebagai Excel' });
        }
        toast({ title: 'PDF Diunduh', description: 'File berhasil diunduh' });
      }
    } catch (err) {
      toast({ title: 'Gagal', description: 'Gagal mengunduh file', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-md max-h-[85vh] sm:max-h-[90vh] flex flex-col p-4 sm:p-6 overflow-hidden gap-3 sm:gap-4">
        <DialogHeader className="space-y-1">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Printer className="w-5 h-5 text-blue-500 shrink-0" />
            Cetak & Export Jadwal
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto max-h-[calc(85vh-160px)] pr-1 sm:pr-2 py-1">
          {/* Target selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Jenis Laporan</label>
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'master-grid', label: '📊 Master Grid', desc: 'Semua kelas × hari' },
                { value: 'per-kelas', label: '🏫 Per Kelas', desc: 'Satu kelas lengkap' },
                { value: 'per-guru', label: '👤 Per Guru', desc: 'Jadwal mengajar guru' },
                { value: 'beban-guru', label: '📈 Beban Guru', desc: 'Rekap JP semua guru' },
              ] as { value: ExportTarget; label: string; desc: string }[]).map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setSelectedTarget(opt.value)}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-colors ${
                    selectedTarget === opt.value
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20'
                      : 'border-border hover:bg-muted'
                  }`}
                >
                  <span className="font-medium block">{opt.label}</span>
                  <span className="text-muted-foreground text-[11px]">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Conditional selects */}
          {selectedTarget === 'per-kelas' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pilih Kelas</label>
              <Select value={selectedKelas} onValueChange={setSelectedKelas}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {kelas.map(k => <SelectItem key={k.id} value={k.id}>{k.namaKelas}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {selectedTarget === 'per-guru' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pilih Guru</label>
              <Select value={selectedGuru} onValueChange={setSelectedGuru}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {guru.filter(g => g.status === 'aktif').map(g => <SelectItem key={g.id} value={g.id}>{g.nama}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Export buttons */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              className="flex-1 bg-green-600 hover:bg-green-700 h-9 text-xs"
              onClick={() => handleExport('excel')}
              disabled={loading}
            >
              {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileSpreadsheet className="w-4 h-4 mr-1" />}
              Excel (.xlsx)
            </Button>
            <Button
              className="flex-1 h-9 text-xs"
              variant="outline"
              onClick={() => handleExport('pdf')}
              disabled={loading || selectedTarget === 'master-grid' || selectedTarget === 'beban-guru'}
            >
              {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileText className="w-4 h-4 mr-1" />}
              PDF
            </Button>
          </div>

          {(selectedTarget === 'master-grid' || selectedTarget === 'beban-guru') && (
            <p className="text-[11px] text-muted-foreground italic text-center">
              ℹ️ Format PDF hanya tersedia untuk Per Kelas dan Per Guru. Master Grid dan Rekap Beban menggunakan Excel (.xlsx).
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PrintExportModal;
