import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { FileSpreadsheet, UploadCloud, CheckCircle2, AlertCircle, Loader2, Sparkles, Download } from 'lucide-react';
import type { Institusi, Semester, JadwalGuru, JadwalMapel, JadwalKelas, AlokasiMapel, KategoriMapel } from '@/lib/scheduler/types';
import { saveJadwalGuru, saveJadwalMapel, saveJadwalKelas, saveAlokasiMapel, clearAllJadwalMasterData } from '@/services/jadwalService';
import { useToast } from '@/components/ui/use-toast';

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  selectedInstitusi: Institusi;
  tahunAjaran: string;
  semester: Semester;
  onSuccess: () => void;
}

const KELAS_COLS = ['VIIA', 'VIIB', 'VIIC', 'VIIIA', 'VIIIB', 'VIIIC', 'VIIID', 'IXA', 'IXB', 'IXC'];
const WARNA_LIST = [
  '#3b82f6', '#22c55e', '#a855f7', '#f59e0b', '#f97316', '#06b6d4',
  '#ef4444', '#ec4899', '#14b8a6', '#8b5cf6', '#84cc16', '#0ea5e9',
  '#6366f1', '#d97706', '#9333ea', '#10b981', '#f43f5e', '#64748b'
];

let warnaIdx = 0;
const nextWarna = () => WARNA_LIST[warnaIdx++ % WARNA_LIST.length];
const mkId = (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/__+/g, '_');

const CATEGORY_RULE: Record<string, KategoriMapel> = {
  tahfidz: 'Tahfizh', tahfizh: 'Tahfizh',
  aqidah: 'Diniyyah', fiqih: 'Diniyyah', adab: 'Diniyyah', nahwu: 'Diniyyah', shorof: 'Diniyyah', hadits: 'Diniyyah', pai: 'Diniyyah', qiroah: 'Diniyyah',
  bahasa: 'Bahasa', arab: 'Bahasa', inggris: 'Bahasa',
  matematika: 'Umum', ipa: 'Umum', ips: 'Umum', ppkn: 'Umum', informatika: 'Umum', pkn: 'Umum', seni: 'Umum',
  prakarya: 'Praktik',
  pjok: 'Olahraga', penjas: 'Olahraga', olahraga: 'Olahraga'
};

function getKategori(namaMapel: string): KategoriMapel {
  const lower = namaMapel.toLowerCase();
  for (const key of Object.keys(CATEGORY_RULE)) {
    if (lower.includes(key)) return CATEGORY_RULE[key];
  }
  return 'Umum';
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  open, onClose, selectedInstitusi, tahunAjaran, semester, onSuccess
}) => {
  const { toast } = useToast();
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resetDataFirst, setResetDataFirst] = useState(true);
  const [parsedData, setParsedData] = useState<{
    guru: JadwalGuru[];
    mapel: JadwalMapel[];
    kelas: JadwalKelas[];
    alokasi: AlokasiMapel[];
  } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);
    await parseFiles(selectedFiles);
  };

  const parseFiles = async (fileList: File[]) => {
    setLoading(true);
    const guruMap = new Map<string, JadwalGuru>();
    const mapelMap = new Map<string, JadwalMapel>();
    const kelasMap = new Map<string, JadwalKelas>();
    const alokasiList: AlokasiMapel[] = [];

    // Format kelas: 7A, 7B, 7C, 7D, 8A, 8B, 8C, 8D, 9A, 9B, 9C
    const KELAS_MAP_DISPLAY: Record<string, string> = {
      'VIIA': '7A', 'VIIB': '7B', 'VIIC': '7C', 'VIID': '7D',
      'VIIIA': '8A', 'VIIIB': '8B', 'VIIIC': '8C', 'VIIID': '8D',
      'IXA': '9A', 'IXB': '9B', 'IXC': '9C', 'IXD': '9D'
    };
    const tingkatMap: Record<string, string> = { 'VII': '7', 'VIII': '8', 'IX': '9' };
    KELAS_COLS.forEach(rawKode => {
      const kodeDisplay = KELAS_MAP_DISPLAY[rawKode] || rawKode;
      const tingkat = rawKode.replace(/[A-Z]$/, '');
      const rombel = rawKode.replace(/^(VII|VIII|IX)/, '');
      kelasMap.set(rawKode, {
        id: mkId(`kelas_${kodeDisplay}`),
        kodeKelas: kodeDisplay,
        namaKelas: `Kelas ${kodeDisplay}`,
        tingkat: tingkatMap[tingkat] || tingkat,
        rombel,
        institusi: selectedInstitusi,
        tahunAjaran,
        waliKelasId: ''
      });
    });

    try {
      for (const file of fileList) {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });

        // Dynamic Header Row Detection
        let headerRowIdx = -1;
        const detectedClassCols: { colIdx: number; rawKode: string; displayKode: string }[] = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (!row) continue;

          const rowText = row.map(c => String(c || '').toUpperCase()).join(' ');
          const isHeaderRow = (rowText.includes('NAMA') || rowText.includes('GURU')) && 
                              (rowText.includes('MAPEL') || rowText.includes('PELAJARAN') || rowText.includes('TUGAS'));

          if (isHeaderRow || row.some(c => typeof c === 'string' && /^(7[A-D]|8[A-D]|9[A-D]|10[A-D]|11[A-D]|12[A-D]|VII[A-D]?|VIII[A-D]?|IX[A-D]?|[1-6][A-D]?)$/i.test(c.trim()))) {
            headerRowIdx = i;

            for (let cIdx = 4; cIdx < row.length; cIdx++) {
              const cellVal = String(row[cIdx] || '').trim();
              if (!cellVal) continue;
              const upperCell = cellVal.toUpperCase().replace(/^KELAS\s*/i, '').replace(/\s+/g, '');

              if (['JUMLAH', 'TOTAL', 'JAM', 'NO', 'NAMA', 'JABATAN', 'MAPEL', 'MATA', 'PELAJARAN', 'TUGAS', 'SKEP', 'KET', 'SIGN'].some(k => upperCell.includes(k))) {
                continue;
              }

              const displayKode = KELAS_MAP_DISPLAY[upperCell] || upperCell;
              detectedClassCols.push({ colIdx: cIdx, rawKode: cellVal, displayKode });

              // Auto populate kelasMap if not existing
              if (!kelasMap.has(displayKode)) {
                const tingkat = displayKode.replace(/[A-Z]$/i, '');
                const rombel = displayKode.replace(/^[0-9]+/, '');
                kelasMap.set(displayKode, {
                  id: mkId(`kelas_${displayKode}`),
                  kodeKelas: displayKode,
                  namaKelas: `Kelas ${displayKode}`,
                  tingkat: tingkatMap[tingkat] || tingkat,
                  rombel,
                  institusi: selectedInstitusi,
                  tahunAjaran,
                  waliKelasId: ''
                });
              }
            }

            if (detectedClassCols.length > 0) break;
          }
        }

        if (headerRowIdx < 0) continue;

        // If no class columns detected in header, fallback to default KELAS_COLS starting at col 4
        if (detectedClassCols.length === 0) {
          KELAS_COLS.forEach((rawKode, idx) => {
            const displayKode = KELAS_MAP_DISPLAY[rawKode] || rawKode;
            detectedClassCols.push({ colIdx: 4 + idx, rawKode, displayKode });
          });
        }

        let currentNama: string | null = null;
        let currentJabatan: string | null = null;

        for (let i = headerRowIdx + 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.every(c => c === null || c === undefined || c === '')) continue;

          if (row[0] !== null && row[0] !== undefined && !isNaN(Number(row[0]))) {
            currentNama = row[1] ? String(row[1]).trim() : null;
            currentJabatan = row[2] ? String(row[2]).trim() : null;
          } else if (row[1] !== null && row[1] !== undefined && String(row[1]).trim() && !String(row[1]).toLowerCase().includes('total')) {
            currentNama = String(row[1]).trim();
            currentJabatan = row[2] ? String(row[2]).trim() : currentJabatan;
          }

          if (!currentNama) continue;
          const namaMapel = row[3] ? String(row[3]).trim().replace(/\r\n/g, ' ') : null;
          if (!namaMapel) continue;

          const lowerMapel = namaMapel.toLowerCase();

          // Ensure Guru exists
          let guru = guruMap.get(currentNama);
          if (!guru) {
            guru = {
              id: mkId(`guru_${currentNama}`),
              kodeGuru: currentNama.split(/\s+/).map(w => w[0]).join('').toUpperCase().substring(0, 4),
              nama: currentNama,
              email: `${mkId(currentNama.split(',')[0])}@attauhid.sch.id`,
              jabatan: currentJabatan || 'Guru Mapel',
              institusi: [selectedInstitusi],
              status: 'aktif',
              warna: nextWarna(),
              maksimalJamHari: 8,
              maksimalJamMinggu: 0,
              hariLibur: [],
              jamTidakBersedia: [],
              mapelDiampu: []
            };
            guruMap.set(currentNama, guru);
          }

          // Read Total Jam Per Pekan if this is a summary row
          if (lowerMapel.includes('total jam') || lowerMapel.includes('jumlah jam')) {
            const excelTotal = Number(row[14] || row[row.length - 1] || 0);
            if (excelTotal > 0) {
              guru.maksimalJamMinggu = excelTotal;
            }
            continue;
          }

          if (['mengetahui', 'kepala', 'pangkalpinang', 'niy', 'nip', 'keputusan', 'skep', 'lampiran'].some(k => lowerMapel.includes(k))) continue;

          // Check if row has at least one valid JP allocation in detected class columns
          let hasJP = false;
          for (const classCol of detectedClassCols) {
            const jp = row[classCol.colIdx];
            if (jp !== null && jp !== undefined && !isNaN(Number(jp)) && Number(jp) > 0) {
              hasJP = true;
              break;
            }
          }
          if (!hasJP) continue; // Skip non-JP / signature / footer rows

          // Mapel
          const mapelKey = lowerMapel;
          let mapel = mapelMap.get(mapelKey);
          if (!mapel) {
            const kategori = getKategori(namaMapel);
            mapel = {
              id: mkId(`mapel_${namaMapel}`),
              kode: namaMapel.split(/\s+/).map(w => w[0]).join('').toUpperCase().substring(0, 5),
              namaMapel,
              durasiPerJP: 45,
              kategori,
              prioritasPagi: kategori === 'Tahfizh',
              warna: nextWarna(),
              institusi: [selectedInstitusi]
            };
            mapelMap.set(mapelKey, mapel);
          }

          if (!guru.mapelDiampu.includes(mapel.id)) {
            guru.mapelDiampu.push(mapel.id);
          }

          // Read JP per detected class column
          for (const classCol of detectedClassCols) {
            const jp = row[classCol.colIdx];
            if (jp !== null && jp !== undefined && !isNaN(Number(jp)) && Number(jp) > 0) {
              const kelasKode = classCol.displayKode;
              const kelas = kelasMap.get(kelasKode);

              if (currentJabatan && currentJabatan.toLowerCase().includes('wali kelas')) {
                const wkKelas = currentJabatan.toUpperCase().replace('WALI KELAS ', '').trim();
                if (kelasMap.has(wkKelas)) {
                  kelasMap.get(wkKelas)!.waliKelasId = guru.id;
                  kelasMap.get(wkKelas)!.waliKelasNama = guru.nama;
                }
              }

              const alokasiId = `${kelas?.id || mkId(`kelas_${kelasKode}`)}_${mapel.id}_${guru.id}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
              const existingIndex = alokasiList.findIndex(a => a.id === alokasiId);
              if (existingIndex >= 0) {
                alokasiList[existingIndex].jpPerMinggu = Math.max(alokasiList[existingIndex].jpPerMinggu, Number(jp));
              } else {
                alokasiList.push({
                  id: alokasiId,
                  kelasId: kelas?.id || mkId(`kelas_${kelasKode}`),
                  mapelId: mapel.id,
                  guruId: guru.id,
                  jpPerMinggu: Number(jp),
                  tahunAjaran,
                  semester,
                  institusi: selectedInstitusi
                });
              }
            }
          }
        }
      }

      // Calculate total JP for teachers if not explicitly set by summary row
      guruMap.forEach(g => {
        if (!g.maksimalJamMinggu || g.maksimalJamMinggu === 0) {
          const sumAlokasi = alokasiList
            .filter(a => a.guruId === g.id)
            .reduce((acc, curr) => acc + curr.jpPerMinggu, 0);
          g.maksimalJamMinggu = sumAlokasi || 40;
        }
      });

      setParsedData({
        guru: Array.from(guruMap.values()),
        mapel: Array.from(mapelMap.values()),
        kelas: Array.from(kelasMap.values()),
        alokasi: alokasiList
      });
    } catch (err: any) {
      toast({ title: 'Gagal Membaca File', description: err?.message || 'Format file Excel tidak sesuai', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToFirestore = async () => {
    if (!parsedData) return;
    setLoading(true);
    setProgress(5);
    try {
      if (resetDataFirst) {
        toast({ title: 'Cleaning data...', description: 'Deleting old master data for clean update...' });
        await clearAllJadwalMasterData(selectedInstitusi);
        setProgress(15);
      }

      // 1. Guru
      for (let i = 0; i < parsedData.guru.length; i++) {
        await saveJadwalGuru(parsedData.guru[i]);
        setProgress(15 + Math.round(((i + 1) / parsedData.guru.length) * 20));
      }

      // 2. Mapel
      for (let i = 0; i < parsedData.mapel.length; i++) {
        await saveJadwalMapel(parsedData.mapel[i]);
        setProgress(35 + Math.round(((i + 1) / parsedData.mapel.length) * 20));
      }

      // 3. Kelas
      for (let i = 0; i < parsedData.kelas.length; i++) {
        await saveJadwalKelas(parsedData.kelas[i]);
        setProgress(55 + Math.round(((i + 1) / parsedData.kelas.length) * 20));
      }

      // 4. Alokasi
      for (let i = 0; i < parsedData.alokasi.length; i++) {
        await saveAlokasiMapel(parsedData.alokasi[i]);
        setProgress(75 + Math.round(((i + 1) / parsedData.alokasi.length) * 25));
      }

      setProgress(100);
      toast({
        title: '🎉 Import Berhasil!',
        description: `Tersimpan: ${parsedData.guru.length} Guru, ${parsedData.mapel.length} Mapel, ${parsedData.kelas.length} Kelas, ${parsedData.alokasi.length} Alokasi JP.`
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      toast({ title: 'Gagal Menyimpan ke Database', description: err?.message || 'Error saat menyimpan ke Firestore', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-lg md:max-w-xl max-h-[85vh] sm:max-h-[90vh] flex flex-col p-4 sm:p-6 overflow-hidden gap-3 sm:gap-4">
        <DialogHeader className="space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pr-6">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <FileSpreadsheet className="w-5 h-5 text-green-600 shrink-0" />
              Import Jadwal Pelajaran (Excel)
            </DialogTitle>
            <a
              href="/template_jadwal_pelajaran.xlsx"
              download="template_jadwal_pelajaran.xlsx"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 px-2.5 py-1.5 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/50 transition-colors shrink-0 self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" /> Download Template
            </a>
          </div>
          <DialogDescription className="text-xs sm:text-sm text-left">
            Pilih file Excel jadwal Anda atau gunakan template resmi di atas agar format 100% pas.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto max-h-[calc(85vh-160px)] pr-1 sm:pr-2">
          <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 sm:p-6 text-center hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
            <input
              type="file"
              accept=".xlsx, .xls"
              multiple
              id="excel-file-input"
              className="hidden"
              onChange={handleFileChange}
            />
            <label htmlFor="excel-file-input" className="cursor-pointer flex flex-col items-center justify-center space-y-2">
              <UploadCloud className="w-8 h-8 sm:w-10 sm:h-10 text-green-600 animate-bounce" />
              <span className="text-xs sm:text-sm font-semibold text-foreground">Klik untuk memilih file Excel</span>
              <span className="text-[11px] sm:text-xs text-muted-foreground">Bisa pilih multiple file sekaligus (.xlsx)</span>
            </label>
          </div>

          {files.length > 0 && (
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">File Terpilih:</span>
              <div className="flex flex-wrap gap-1">
                {files.map(f => (
                  <Badge key={f.name} variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 py-1">
                    <FileSpreadsheet className="w-3 h-3 mr-1" /> {f.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {parsedData && (
            <div className="bg-muted/50 rounded-lg p-3 space-y-2">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase">Hasil Pembacaan Data</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Guru', val: parsedData.guru.length, color: 'text-blue-600' },
                  { label: 'Mapel', val: parsedData.mapel.length, color: 'text-violet-600' },
                  { label: 'Kelas', val: parsedData.kelas.length, color: 'text-green-600' },
                  { label: 'Alokasi JP', val: parsedData.alokasi.length, color: 'text-amber-600' },
                ].map(item => (
                  <div key={item.label} className="bg-background rounded p-2 text-center border">
                    <p className={`text-base sm:text-lg font-bold ${item.color}`}>{item.val}</p>
                    <p className="text-[10px] text-muted-foreground">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {parsedData && (
            <div className="flex items-start sm:items-center gap-2.5 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg">
              <input
                type="checkbox"
                id="reset-data-checkbox"
                checked={resetDataFirst}
                onChange={e => setResetDataFirst(e.target.checked)}
                className="w-4 h-4 mt-0.5 sm:mt-0 text-green-600 rounded cursor-pointer accent-green-600 shrink-0"
              />
              <label htmlFor="reset-data-checkbox" className="text-xs font-medium text-amber-900 dark:text-amber-200 cursor-pointer select-none leading-tight">
                Bersihkan & hapus data lama sebelum import (agar nama mapel/guru seperti Tahfizh ter-update bersih)
              </label>
            </div>
          )}

          {loading && (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Memproses Data...</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t">
          <Button variant="outline" onClick={onClose} disabled={loading} className="w-full sm:w-auto h-9 text-xs">Batal</Button>
          <Button
            onClick={handleSaveToFirestore}
            disabled={!parsedData || loading}
            className="w-full sm:w-auto h-9 text-xs bg-green-600 hover:bg-green-700"
          >
            {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
            Simpan ke Database
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
