import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Sparkles, AlertCircle, CheckCircle2, Loader2,
  ChevronRight, ChevronLeft, Settings2, ListChecks, Zap
} from 'lucide-react';
import type {
  SchedulerInput, SchedulerOutput, Institusi, Semester
} from '@/lib/scheduler/types';
import { SchedulerEngine } from '@/lib/scheduler/engine';

interface GenerateWizardProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (output: SchedulerOutput) => void;
  schedulerInput: Omit<SchedulerInput, 'tahunAjaran' | 'semester' | 'institusi'> & {
    institusi: Institusi;
    tahunAjaran: string;
    semester: Semester;
  };
}

type WizardStep = 'setup' | 'checking' | 'running' | 'result';

const TAHUN_AJARAN_OPTIONS = [
  '2025/2026', '2026/2027', '2027/2028',
];

const GenerateWizard: React.FC<GenerateWizardProps> = ({
  open, onClose, onSuccess, schedulerInput,
}) => {
  const [step, setStep] = useState<WizardStep>('setup');
  const [tahunAjaran, setTahunAjaran] = useState(schedulerInput.tahunAjaran || '2025/2026');
  const [semester, setSemester] = useState<Semester>(schedulerInput.semester || 'Ganjil');
  const [result, setResult] = useState<SchedulerOutput | null>(null);
  const [progress, setProgress] = useState(0);
  const [log, setLog] = useState<string[]>([]);

  const addLog = (msg: string) => setLog(prev => [...prev, msg]);

  const handleGenerate = async () => {
    setStep('checking');
    setProgress(0);
    setLog([]);

    // Pre-flight checks
    addLog('🔍 Memeriksa data master...');
    await delay(300);
    setProgress(15);

    if (schedulerInput.kelas.length === 0) {
      addLog('❌ Tidak ada data kelas. Tambah kelas terlebih dahulu.');
      setStep('result');
      setResult({ success: false, slots: [], conflicts: [], stats: { totalSlots: 0, filledSlots: 0, emptySlots: 0, conflictCount: 1, teacherLoad: {}, completionRate: 0 }, durationMs: 0, message: '❌ Data kelas kosong' });
      return;
    }
    if (schedulerInput.guru.length === 0) {
      addLog('❌ Tidak ada data guru. Tambah guru terlebih dahulu.');
      setStep('result');
      setResult({ success: false, slots: [], conflicts: [], stats: { totalSlots: 0, filledSlots: 0, emptySlots: 0, conflictCount: 1, teacherLoad: {}, completionRate: 0 }, durationMs: 0, message: '❌ Data guru kosong' });
      return;
    }
    if (schedulerInput.alokasi.length === 0) {
      addLog('❌ Tidak ada alokasi mapel. Atur alokasi JP terlebih dahulu.');
      setStep('result');
      setResult({ success: false, slots: [], conflicts: [], stats: { totalSlots: 0, filledSlots: 0, emptySlots: 0, conflictCount: 1, teacherLoad: {}, completionRate: 0 }, durationMs: 0, message: '❌ Alokasi mapel kosong' });
      return;
    }

    addLog(`✅ ${schedulerInput.kelas.length} kelas, ${schedulerInput.guru.length} guru, ${schedulerInput.alokasi.length} alokasi`);
    setProgress(30);
    addLog('⚙️ Menginisialisasi CSP Engine...');
    await delay(400);
    setProgress(50);
    setStep('running');

    addLog('🚀 Menjalankan algoritma backtracking...');
    await delay(200);

    // Run engine (in a timeout to allow UI update)
    const output = await new Promise<SchedulerOutput>(resolve => {
      setTimeout(() => {
        const engine = new SchedulerEngine({
          ...schedulerInput,
          tahunAjaran,
          semester,
        });
        resolve(engine.generate());
      }, 100);
    });

    setProgress(85);
    addLog(`📊 Selesai! ${output.stats.filledSlots} slot terisi dari ${output.stats.totalSlots}`);
    if (output.conflicts.length > 0) {
      addLog(`⚠️ ${output.conflicts.length} konflik ditemukan`);
    }
    await delay(300);
    setProgress(100);
    setResult(output);
    setStep('result');
  };

  const handleApply = () => {
    if (result) {
      onSuccess(result);
      onClose();
      resetWizard();
    }
  };

  const resetWizard = () => {
    setStep('setup');
    setProgress(0);
    setLog([]);
    setResult(null);
  };

  const handleClose = () => {
    onClose();
    setTimeout(resetWizard, 300);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-[95vw] sm:max-w-lg md:max-w-xl max-h-[85vh] sm:max-h-[90vh] flex flex-col p-4 sm:p-6 overflow-hidden gap-3 sm:gap-4">
        <DialogHeader className="space-y-1">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Sparkles className="w-5 h-5 text-violet-500 shrink-0" />
            Generate Jadwal Otomatis
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-left">
            Engine akan mengisi jadwal secara otomatis tanpa bentrok guru
          </DialogDescription>
        </DialogHeader>

        {/* ── STEP INDICATOR ─────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-1 py-1">
          {(['setup', 'running', 'result'] as const).map((s, i) => (
            <React.Fragment key={s}>
              <div className={`flex items-center gap-1.5 ${step === s || (step === 'checking' && s === 'running') ? 'text-violet-600 font-semibold' : 'text-muted-foreground'}`}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0
                  ${step === s || (step === 'checking' && s === 'running') ? 'bg-violet-600 text-white' : 'bg-muted text-muted-foreground'}`}>
                  {i + 1}
                </div>
                <span className="text-xs">
                  {s === 'setup' ? 'Pengaturan' : s === 'running' ? 'Proses' : 'Hasil'}
                </span>
              </div>
              {i < 2 && <ChevronRight className="w-4 h-4 text-muted-foreground/50 shrink-0" />}
            </React.Fragment>
          ))}
        </div>

        <div className="space-y-4 overflow-y-auto max-h-[calc(85vh-180px)] pr-1 sm:pr-2 py-1">
          {/* ── SETUP STEP ─────────────────────────────────────────────── */}
          {step === 'setup' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tahun Ajaran</label>
                  <Select value={tahunAjaran} onValueChange={setTahunAjaran}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TAHUN_AJARAN_OPTIONS.map(t => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Semester</label>
                  <Select value={semester} onValueChange={v => setSemester(v as Semester)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Ganjil">Ganjil</SelectItem>
                      <SelectItem value="Genap">Genap</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Summary */}
              <div className="bg-muted/50 rounded-lg p-3 space-y-1.5">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Ringkasan Data</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Kelas', val: schedulerInput.kelas.length, ok: schedulerInput.kelas.length > 0 },
                    { label: 'Guru Aktif', val: schedulerInput.guru.length, ok: schedulerInput.guru.length > 0 },
                    { label: 'Total Alokasi', val: schedulerInput.alokasi.length, ok: schedulerInput.alokasi.length > 0 },
                  ].map((item, idx) => (
                    <div key={idx} className="bg-background rounded p-2 text-center border">
                      <p className={`text-base sm:text-xl font-bold ${item.ok ? 'text-green-600' : 'text-red-500'}`}>{item.val}</p>
                      <p className="text-[10px] text-muted-foreground">{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              <Alert className="border-violet-200 bg-violet-50 dark:bg-violet-950/20">
                <Zap className="w-4 h-4 text-violet-600 shrink-0" />
                <AlertDescription className="text-xs text-violet-700 dark:text-violet-300">
                  Engine akan mengisi slot menggunakan algoritma CSP (Constraint Satisfaction). Slot yang sudah di-lock tidak akan diubah.
                </AlertDescription>
              </Alert>
            </div>
          )}

          {/* ── RUNNING STEP ───────────────────────────────────────────── */}
          {(step === 'checking' || step === 'running') && (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-semibold">{progress}%</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
              <div className="bg-slate-900 dark:bg-slate-950 rounded-lg p-3 h-32 overflow-y-auto font-mono">
                {log.map((l, i) => (
                  <p key={i} className="text-xs text-green-400 leading-relaxed">{l}</p>
                ))}
                {(step === 'checking' || step === 'running') && (
                  <div className="flex items-center gap-2 mt-1">
                    <Loader2 className="w-3 h-3 text-green-400 animate-spin" />
                    <span className="text-xs text-green-400 animate-pulse">Memproses...</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── RESULT STEP ────────────────────────────────────────────── */}
          {step === 'result' && result && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-3 space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase">Hasil Generasi</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="bg-background p-2 rounded border">
                    <p className="text-base sm:text-lg font-bold text-green-600">{result.stats.filledSlots}</p>
                    <p className="text-[10px] text-muted-foreground">Slot Terisi</p>
                  </div>
                  <div className="bg-background p-2 rounded border">
                    <p className="text-base sm:text-lg font-bold text-amber-600">{result.stats.emptySlots}</p>
                    <p className="text-[10px] text-muted-foreground">Kosong</p>
                  </div>
                  <div className="bg-background p-2 rounded border">
                    <p className="text-base sm:text-lg font-bold text-blue-600">{result.stats.completionRate}%</p>
                    <p className="text-[10px] text-muted-foreground">Terisi %</p>
                  </div>
                  <div className="bg-background p-2 rounded border">
                    <p className={`text-base sm:text-lg font-bold ${result.stats.conflictCount === 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {result.stats.conflictCount}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Konflik</p>
                  </div>
                </div>
              </div>

              {result.conflicts.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-red-500">Konflik Ditemukan ({result.conflicts.length}):</p>
                  <div className="max-h-28 overflow-y-auto space-y-1 border rounded p-2">
                    {result.conflicts.map((c, i) => (
                      <p key={i} className="text-[11px] text-red-600 bg-red-50 dark:bg-red-950/20 p-1 rounded">
                        ⚠️ {c.message}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t">
          {step === 'setup' && (
            <>
              <Button variant="outline" onClick={handleClose} className="w-full sm:w-auto h-9 text-xs">Batal</Button>
              <Button onClick={handleGenerate} className="w-full sm:w-auto h-9 text-xs bg-violet-600 hover:bg-violet-700">
                <Sparkles className="w-4 h-4 mr-1" />
                Generate Sekarang
              </Button>
            </>
          )}
          {(step === 'checking' || step === 'running') && (
            <Button variant="outline" disabled className="w-full sm:w-auto h-9 text-xs">
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              Memproses...
            </Button>
          )}
          {step === 'result' && (
            <>
              <Button variant="outline" onClick={() => { resetWizard(); }} className="w-full sm:w-auto h-9 text-xs">
                <ChevronLeft className="w-4 h-4 mr-1" />
                Ulangi
              </Button>
              {result?.slots && result.slots.length > 0 && (
                <Button onClick={handleApply} className="w-full sm:w-auto h-9 text-xs bg-green-600 hover:bg-green-700">
                  <CheckCircle2 className="w-4 h-4 mr-1" />
                  Terapkan Jadwal
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

export default GenerateWizard;
