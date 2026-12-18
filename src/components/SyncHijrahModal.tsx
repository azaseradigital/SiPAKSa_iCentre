import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { invalidateStudentCache } from '@/services/globalStudentCache';
import { invalidateStaffCache } from '@/services/globalStaffCache';
import { syncHijrahApi, SyncHijrahResult } from '@/services/sipaksaApi';
// Sinkronisasi hijrah sudah sepenuhnya lewat Worker D1 (syncHijrahApi);
// sisa impor Firestore yang tidak dipakai dibersihkan.
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Cloud,
  Clock,
  Sparkles,
  Users,
  GraduationCap,
  ShieldCheck,
  Check,
  CreditCard,
  Briefcase,
} from 'lucide-react';

interface SyncHijrahModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultType?: 'all' | 'spmb' | 'students' | 'nis_only' | 'staff';
}

export default function SyncHijrahModal({
  isOpen,
  onClose,
  onSuccess,
  defaultType = 'all',
}: SyncHijrahModalProps) {
  const { toast } = useToast();
  const [syncType, setSyncType] = useState<'all' | 'spmb' | 'students' | 'nis_only' | 'staff'>(defaultType);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SyncHijrahResult | null>(null);

  React.useEffect(() => {
    if (isOpen && defaultType) {
      setSyncType(defaultType);
      setResult(null);
    }
  }, [isOpen, defaultType]);

  const handleSync = async () => {
    setIsLoading(true);
    setResult(null);

    try {
      const res = await syncHijrahApi.sync(syncType);
      setResult(res);

      // Invalidate student & staff caches so the app pulls fresh data from Cloudflare D1
      invalidateStudentCache();
      invalidateStaffCache();

      toast({
        title: 'Sinkronisasi Berhasil!',
        description: `Data dari Hijrah API berhasil diperbarui langsung ke Cloudflare D1 Database.`,
      });

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error('[SyncHijrahModal] Error:', err);
      toast({
        title: 'Gagal Sinkronisasi',
        description: err.message || 'Terjadi kesalahan saat menghubungi API Cloudflare.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    if (isLoading) return;
    setResult(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-xl p-6 rounded-2xl">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-sky-500/10 text-sky-600">
              <RefreshCw className="w-5 h-5" />
            </span>
            <div>
              <DialogTitle className="text-xl font-bold">
                Sinkronisasi Hijrah At-Tauhid
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Hijrah API v1 (SPMB & staf) + RustBase (santri aktif) &rarr; Cloudflare D1 Database (sipaksa)
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* ── Status Informasi ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>API Terhubung: <strong>rustbase.hijrah-attauhid.or.id</strong> &amp; <strong>app.hijrah-attauhid.or.id</strong></span>
          </div>
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 text-blue-800 border border-blue-200">
            <Cloud className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Target: <strong>Cloudflare D1 (sipaksa)</strong></span>
          </div>
          <div className="col-span-1 sm:col-span-2 flex items-center gap-2 p-2.5 rounded-xl bg-purple-50 text-purple-800 border border-purple-200">
            <Clock className="w-4 h-4 text-purple-600 shrink-0" />
            <span>Jadwal Otomatis: <strong>Setiap hari pk 03:00 WIB (Cloudflare Cron)</strong></span>
          </div>
        </div>

        {/* ── Pilihan Tipe Sinkronisasi ── */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700">Pilih Data yang Akan Disinkronkan:</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => setSyncType('nis_only')}
              className={`p-3 rounded-xl border text-left transition-all ${
                syncType === 'nis_only'
                  ? 'border-blue-500 bg-blue-50/50 shadow-sm ring-2 ring-blue-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <CreditCard className="w-4 h-4 text-blue-600" />
                {syncType === 'nis_only' && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </div>
              <div className="font-bold text-xs text-slate-900">NIS & Identitas</div>
              <p className="text-[11px] text-muted-foreground mt-0.5">NIS, NISN, NIK Dapodik</p>
            </button>

            <button
              type="button"
              onClick={() => setSyncType('spmb')}
              className={`p-3 rounded-xl border text-left transition-all ${
                syncType === 'spmb'
                  ? 'border-emerald-500 bg-emerald-50/50 shadow-sm ring-2 ring-emerald-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Users className="w-4 h-4 text-emerald-600" />
                {syncType === 'spmb' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
              </div>
              <div className="font-bold text-xs text-slate-900">Khusus SPMB</div>
              <p className="text-[11px] text-muted-foreground mt-0.5">Pendaftar baru 2027</p>
            </button>

            <button
              type="button"
              onClick={() => setSyncType('students')}
              className={`p-3 rounded-xl border text-left transition-all ${
                syncType === 'students'
                  ? 'border-indigo-500 bg-indigo-50/50 shadow-sm ring-2 ring-indigo-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <GraduationCap className="w-4 h-4 text-indigo-600" />
                {syncType === 'students' && <Check className="w-3.5 h-3.5 text-indigo-600" />}
              </div>
              <div className="font-bold text-xs text-slate-900">Santri Lengkap</div>
              <p className="text-[11px] text-muted-foreground mt-0.5">Identitas, Kelas & Rombel</p>
            </button>

            <button
              type="button"
              onClick={() => setSyncType('staff')}
              className={`p-3 rounded-xl border text-left transition-all ${
                syncType === 'staff'
                  ? 'border-amber-500 bg-amber-50/50 shadow-sm ring-2 ring-amber-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Briefcase className="w-4 h-4 text-amber-600" />
                {syncType === 'staff' && <Check className="w-3.5 h-3.5 text-amber-600" />}
              </div>
              <div className="font-bold text-xs text-slate-900">Pegawai & Staf</div>
              <p className="text-[11px] text-muted-foreground mt-0.5">Guru, TU & Status</p>
            </button>

            <button
              type="button"
              onClick={() => setSyncType('all')}
              className={`p-3 rounded-xl border text-left transition-all ${
                syncType === 'all'
                  ? 'border-sky-500 bg-sky-50/50 shadow-sm ring-2 ring-sky-500/20'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Sparkles className="w-4 h-4 text-sky-600" />
                {syncType === 'all' && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </div>
              <div className="font-bold text-xs text-slate-900">Semua Data</div>
              <p className="text-[11px] text-muted-foreground mt-0.5">Santri + Pegawai</p>
            </button>
          </div>
        </div>

        {/* ── Hasil Sinkronisasi ── */}
        {result && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2 animate-in fade-in">
            <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Sinkronisasi Selesai Sukses!
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-emerald-900">
              {result.nis && (
                <>
                  <div>
                    • NIS dari Hijrah: <strong>{result.nis.totalHijrahWithNis} santri</strong>
                  </div>
                  <div>
                    • Santri Terhubung: <strong>{result.nis.matched} santri</strong>
                  </div>
                  <div className="col-span-2 p-2 bg-blue-100/60 rounded-lg text-blue-900 font-medium">
                    ✓ Berhasil memperbarui NIS untuk <strong>{result.nis.updated} santri</strong> ({result.nis.alreadySame} santri NIS sudah sesuai).
                  </div>
                </>
              )}
              {result.spmb && (syncType === 'all' || syncType === 'spmb') && (
                <div>
                  • Calon Santri SPMB: <strong>{result.spmb.total} pendaftar</strong>
                </div>
              )}
              {result.students && (syncType === 'all' || syncType === 'students') && (
                <>
                  <div>
                    • Total Santri di D1: <strong>{result.students.total} santri</strong>
                  </div>
                  <div>
                    • Santri Ber-NIS: <strong>{result.students.withNis} santri</strong>
                  </div>
                  <div>
                    • Data Diperbarui: <strong>{result.students.updated} santri</strong>
                  </div>
                </>
              )}
              {result.staff && (syncType === 'all' || syncType === 'staff') && (
                <>
                  <div>
                    • Pegawai Hijrah: <strong>{result.staff.totalHijrah} orang</strong>
                  </div>
                  <div>
                    • Pegawai Diperbarui: <strong>{result.staff.updated} orang</strong>
                  </div>
                  <div>
                    • Pegawai Baru: <strong>{result.staff.added} orang</strong>
                  </div>
                  <div>
                    • Nonaktif Diperbarui: <strong>{result.staff.nonaktif} orang</strong>
                  </div>
                </>
              )}
            </div>
            <div className="text-[10px] text-emerald-700 pt-1 border-t border-emerald-200">
              Waktu: {new Date(result.timestamp).toLocaleString('id-ID')}
            </div>
          </div>
        )}

        <div className="text-center text-xs text-slate-500 py-1">
          Pengembang sistem pihak ketiga? Pelajari{' '}
          <a
            href="/docs/integration-api"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-600 hover:text-emerald-700 font-semibold underline underline-offset-2"
          >
            Dokumentasi Integration API
          </a>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {result ? 'Selesai' : 'Batal'}
          </Button>
          <Button
            onClick={handleSync}
            disabled={isLoading}
            className="bg-sky-600 hover:bg-sky-700 text-white gap-2 font-bold"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            {isLoading ? 'Sedang Menyinkronkan...' : 'Sinkronkan Sekarang'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
