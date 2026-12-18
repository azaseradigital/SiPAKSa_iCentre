import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/use-toast';
import {
  Zap,
  Calendar,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  Users,
  Award,
  Search,
  RefreshCw,
  Clock,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  executeBulkAutoAttendance,
  BulkAutoAttendanceResult,
  BulkAttendanceProgress
} from '@/services/bulkHalaqahAttendanceService';

interface BulkAutoAbsenModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: any[];
  defaultDate?: string;
  defaultSesi?: 'pagi' | 'sore' | 'both';
  onSuccess?: (result: BulkAutoAttendanceResult) => void;
}

export function BulkAutoAbsenModal({
  open,
  onOpenChange,
  students,
  defaultDate,
  defaultSesi = 'pagi',
  onSuccess,
}: BulkAutoAbsenModalProps) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate || todayStr);
  const [selectedSesi, setSelectedSesi] = useState<'pagi' | 'sore' | 'both'>(defaultSesi);
  const [processing, setProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<BulkAttendanceProgress>({
    message: '',
    percent: 0,
  });
  const [result, setResult] = useState<BulkAutoAttendanceResult | null>(null);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const { toast } = useToast();

  const handleStart = async () => {
    if (!students || students.length === 0) {
      toast({
        title: 'Data santri belum siap',
        description: 'Tunggu hingga data santri selesai dimuat.',
        variant: 'destructive',
      });
      return;
    }

    setProcessing(true);
    setResult(null);
    setProgress({ message: 'Menyiapkan proses...', percent: 5 });

    try {
      const res = await executeBulkAutoAttendance(
        selectedDate,
        selectedSesi,
        students,
        p => setProgress(p)
      );

      setResult(res);
      toast({
        title: '⚡ Auto-Absen Massal Berhasil!',
        description: `${res.hadirCount} Hadir (ada setoran), ${res.alfaCount} Alfa di ${res.totalHalaqah} kelompok halaqah.`,
        variant: 'success',
      });
      onSuccess?.(res);
    } catch (err: unknown) {
      console.error('Error saat auto-absen massal:', err);
      toast({
        title: 'Gagal menjalankan auto-absen massal',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan sistem.',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleClose = () => {
    if (processing) return;
    setResult(null);
    onOpenChange(false);
  };

  const filteredDetails = (result?.halaqahDetails || []).filter(h =>
    h.guru.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-3xl border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Header Dialog */}
        <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white p-5 sm:p-6 shrink-0 relative overflow-hidden">
          <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20 shadow-inner">
              <Zap className="w-6 h-6 text-amber-300 fill-amber-300" />
            </div>
            <div>
              <DialogTitle className="text-lg sm:text-xl font-black text-white flex items-center gap-2 tracking-tight">
                Auto-Absen Massal Seluruh Halaqah
                <Badge className="bg-amber-400 text-purple-950 font-black text-[10px] px-2 py-0.5 rounded-lg border-0 shadow-xs">
                  Kabid / Admin
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm text-purple-100/90 mt-0.5 font-medium">
                Mencocokkan setoran Mootaba'ah ke presensi untuk seluruh guru tahfizh sekaligus dalam 1 klik.
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Body Dialog */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 text-slate-800 dark:text-slate-100">
          {!result ? (
            /* Formulir Pilihan Tanggal & Sesi */
            <div className="space-y-5">
              {/* Info Card Alur */}
              <div className="bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/80 rounded-2xl p-4 text-xs leading-relaxed text-purple-950 dark:text-purple-200 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold block text-sm">Bagaimana cara kerjanya?</span>
                  <p>
                    Sistem akan mengambil data setoran hari itu dari database <strong>Mootaba'ah</strong> untuk seluruh jenjang (SD, SMP, SMA, MTA).
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 pt-1 text-[11px] text-purple-900/80 dark:text-purple-300">
                    <li>Santri yang <strong>ada setoran</strong> otomatis ditandai <strong>🟢 Hadir</strong> dengan waktu setorannya.</li>
                    <li>Santri yang <strong>belum setor</strong> otomatis ditandai <strong>🔴 Alfa</strong>.</li>
                    <li>Status <strong>🟡 Sakit</strong> atau <strong>🔵 Izin</strong> yang sudah dicatat sebelumnya <strong>tidak akan ditimpa</strong>.</li>
                    <li>Presensi akan langsung disimpan ke database halaqah guru masing-masing dan dimirror ke Rekap Absensi Santri.</li>
                  </ul>
                </div>
              </div>

              {/* Pilihan Tanggal & Sesi */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Tanggal */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-purple-600" />
                    Tanggal Presensi
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="date"
                      value={selectedDate}
                      onChange={e => setSelectedDate(e.target.value)}
                      disabled={processing}
                      className="text-xs font-bold h-10 rounded-xl"
                    />
                    {selectedDate === todayStr ? (
                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-bold px-2 py-1 shrink-0 rounded-lg">
                        Hari Ini
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedDate(todayStr)}
                        disabled={processing}
                        className="h-10 text-xs text-purple-700 font-bold px-2.5 rounded-xl border-purple-200 hover:bg-purple-50 shrink-0"
                      >
                        Hari Ini
                      </Button>
                    )}
                  </div>
                </div>

                {/* Sesi Halaqah */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-purple-600" />
                    Sesi Halaqah
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSelectedSesi('pagi')}
                      disabled={processing}
                      className={cn(
                        "py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1",
                        selectedSesi === 'pagi'
                          ? "bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs"
                          : "text-slate-500 hover:text-slate-900"
                      )}
                    >
                      <Sun className="w-3 h-3 text-amber-500" />
                      <span>Pagi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSesi('sore')}
                      disabled={processing}
                      className={cn(
                        "py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1",
                        selectedSesi === 'sore'
                          ? "bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs"
                          : "text-slate-500 hover:text-slate-900"
                      )}
                    >
                      <Moon className="w-3 h-3 text-indigo-500" />
                      <span>Sore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSesi('both')}
                      disabled={processing}
                      className={cn(
                        "py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1",
                        selectedSesi === 'both'
                          ? "bg-purple-600 text-white shadow-2xs"
                          : "text-slate-500 hover:text-slate-900"
                      )}
                    >
                      <span>Semua</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Progress State saat sedang berjalan */}
              {processing && (
                <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3 animate-pulse">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      {progress.message || 'Sedang memproses...'}
                    </span>
                    <span className="font-mono font-bold text-slate-500">{progress.percent}%</span>
                  </div>
                  <Progress value={progress.percent} className="h-2.5 rounded-full" />
                  <p className="text-[11px] text-slate-400 text-center">
                    Mohon tunggu beberapa detik. Jangan menutup jendela ini selama proses berlangsung.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Tampilan Hasil Auto-Absen Massal */
            <div className="space-y-5">
              {/* Banner Sukses */}
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-4 rounded-2xl flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <h4 className="font-black text-emerald-900 dark:text-emerald-200 text-sm">
                    Auto-Absen Massal Selesai Diproses!
                  </h4>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                    Data presensi untuk {result.totalHalaqah} kelompok halaqah pada tanggal {result.tanggal} telah diperbarui dan disinkronkan ke rekap resmi.
                  </p>
                </div>
              </div>

              {/* Statistik Ringkasan KPI Card Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Santri</span>
                  <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                    {result.totalSantri}
                  </div>
                  <span className="text-[10px] text-slate-400">{result.totalHalaqah} Kelompok Halaqah</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800">
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">🟢 Hadir (Setor)</span>
                  <div className="text-xl sm:text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {result.hadirCount}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-bold">
                    {result.totalSantri > 0 ? Math.round((result.hadirCount / result.totalSantri) * 100) : 0}% Kehadiran
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">🟡 Sakit / Izin</span>
                  <div className="text-xl sm:text-2xl font-black text-amber-700 dark:text-amber-300 mt-0.5">
                    {result.sakitCount + result.izinCount}
                  </div>
                  <span className="text-[10px] text-amber-600">S: {result.sakitCount} · I: {result.izinCount}</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800">
                  <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider block">🔴 Alfa (Belum)</span>
                  <div className="text-xl sm:text-2xl font-black text-rose-700 dark:text-rose-300 mt-0.5">
                    {result.alfaCount}
                  </div>
                  <span className="text-[10px] text-rose-600">Belum ada setoran</span>
                </div>
              </div>

              {/* Rincian Per Guru Halaqah */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h5 className="font-bold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Rincian Per Guru ({result.halaqahDetails.length} Halaqah)
                  </h5>
                  <div className="relative w-48">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      placeholder="Cari nama guru..."
                      value={searchFilter}
                      onChange={e => setSearchFilter(e.target.value)}
                      className="pl-8 h-8 text-xs rounded-xl"
                    />
                  </div>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredDetails.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      Tidak ada nama guru yang cocok.
                    </div>
                  ) : (
                    filteredDetails.map((h, idx) => {
                      const pct = h.total > 0 ? Math.round((h.hadir / h.total) * 100) : 0;
                      return (
                        <div key={`${h.guru}_${h.sesi}_${idx}`} className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 truncate">
                              <span>{h.guru}</span>
                              <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 font-mono">
                                {h.sesi === 'pagi' ? 'Pagi' : 'Sore'}
                              </Badge>
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <span className="text-emerald-600 font-bold">🟢 {h.hadir} Hadir</span>
                              <span>·</span>
                              <span className="text-rose-600 font-bold">🔴 {h.alfa} Alfa</span>
                              {(h.sakit > 0 || h.izin > 0) && (
                                <>
                                  <span>·</span>
                                  <span className="text-amber-600 font-bold">S:{h.sakit} I:{h.izin}</span>
                                </>
                              )}
                              <span>(Total: {h.total})</span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <Badge
                              className={cn(
                                "text-[10px] font-bold px-2 py-0.5 rounded-lg",
                                pct === 100
                                  ? "bg-emerald-600 text-white"
                                  : pct >= 50
                                  ? "bg-purple-600 text-white"
                                  : "bg-amber-500 text-white"
                              )}
                            >
                              {pct}% Setor
                            </Badge>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Dialog */}
        <DialogFooter className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 flex sm:items-center sm:justify-between gap-2">
          {!result ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={processing}
                className="h-10 text-xs font-bold rounded-xl"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleStart}
                disabled={processing}
                className="h-10 text-xs font-bold px-5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-600/20 gap-2"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Memproses Seluruh Halaqah...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                    Mulai Auto-Absen Massal ⚡
                  </>
                )}
              </Button>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setResult(null)}
                className="h-10 text-xs font-bold rounded-xl"
              >
                Auto-Absen Tanggal / Sesi Lain
              </Button>
              <Button
                type="button"
                onClick={handleClose}
                className="h-10 text-xs font-bold px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20"
              >
                Selesai & Tutup
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
