import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import {
  CalendarOff,
  CalendarRange,
  FileCheck2,
  FileText,
  History,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { PageHeader, PageShell, SectionCard, FormSection, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { uploadToCloudinarySigned } from '@/services/cloudinaryUpload';
import {
  izinPtkService,
  JENIS_IZIN_LABEL,
  type IzinPtkRecord,
  type JenisIzin,
} from '@/services/izinPtkService';
import {
  canWriteIzinPtk,
  getIzinPtkMonitorAccess,
  IZIN_PTK_MONITOR_ROUTE,
} from '@/lib/izinPtkAccess';

const JENIS_ORDER: JenisIzin[] = ['izin', 'sakit', 'cuti', 'dinas'];

const JENIS_BADGE: Record<JenisIzin, string> = {
  sakit: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
  izin: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
  cuti: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300',
  dinas: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
};

const MAX_BUKTI_BYTES = 5 * 1024 * 1024;

function formatTanggal(iso: string): string {
  try {
    return format(parseISO(iso), 'd MMM yyyy', { locale: localeId });
  } catch {
    return iso;
  }
}

function labelRentang(row: IzinPtkRecord): string {
  if (row.tanggalMulai === row.tanggalSelesai) return formatTanggal(row.tanggalMulai);
  return `${formatTanggal(row.tanggalMulai)} – ${formatTanggal(row.tanggalSelesai)}`;
}

function pesanError(err: unknown): string | undefined {
  return err instanceof Error ? err.message : undefined;
}

const IzinPtkPage = () => {
  const {
    currentUser,
    displayName,
    position,
    institution,
    role,
    roles,
    positions,
    loading: authLoading,
  } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();

  const canWrite = canWriteIzinPtk({ role, position, roles, positions });
  const monitorAccess = getIzinPtkMonitorAccess({ role, position, roles, positions });

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [jenis, setJenis] = useState<JenisIzin>('izin');
  const [tanggalMulai, setTanggalMulai] = useState(todayStr);
  const [tanggalSelesai, setTanggalSelesai] = useState(todayStr);
  const [alasan, setAlasan] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rows, setRows] = useState<IzinPtkRecord[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const muatRiwayat = useCallback(async () => {
    if (!currentUser?.uid || !canWrite) {
      setLoading(false);
      return;
    }
    try {
      // Selalu minta baris milik sendiri: Admin pun hanya melihat izinnya di sini.
      const data = await izinPtkService.list({ uid: currentUser.uid });
      setRows(data);
    } catch (err) {
      toast({
        title: 'Gagal memuat riwayat izin',
        description: pesanError(err) || 'Coba muat ulang halaman ini.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast, currentUser?.uid, canWrite]);

  useEffect(() => {
    muatRiwayat();
  }, [muatRiwayat]);

  const resetForm = () => {
    setJenis('izin');
    setTanggalMulai(todayStr);
    setTanggalSelesai(todayStr);
    setAlasan('');
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentUser) {
      toast({ title: 'Sesi tidak ditemukan', description: 'Silakan masuk ulang.', variant: 'destructive' });
      return;
    }
    if (!alasan.trim()) {
      toast({ title: 'Alasan izin wajib diisi', variant: 'destructive' });
      return;
    }
    if (tanggalSelesai < tanggalMulai) {
      toast({ title: 'Tanggal selesai tidak boleh sebelum tanggal mulai', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      let buktiUrl: string | undefined;
      if (file) {
        if (file.size > MAX_BUKTI_BYTES) {
          throw new Error('Ukuran bukti maksimal 5 MB');
        }
        buktiUrl = await uploadToCloudinarySigned(file, file.name, {
          resourceType: file.type === 'application/pdf' ? 'raw' : 'image',
          folder: 'sipaksa/izin-ptk',
        });
      }

      await izinPtkService.create({
        jenis,
        tanggalMulai,
        tanggalSelesai,
        alasan: alasan.trim(),
        buktiUrl,
        userName: displayName || currentUser.email || undefined,
        userPosition: position || undefined,
        institution: institution || undefined,
      });

      toast({
        title: 'Izin tercatat',
        description: 'Tanggal ini otomatis tampil sebagai izin pada Rekap Presensi Harian.',
        variant: 'success',
      });
      resetForm();
      await muatRiwayat();
    } catch (err) {
      toast({
        title: 'Gagal menyimpan izin',
        description: pesanError(err) || 'Coba lagi beberapa saat.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (row: IzinPtkRecord) => {
    const disetujui = await confirm({
      title: 'Hapus izin ini?',
      description: `${JENIS_IZIN_LABEL[row.jenis]} ${labelRentang(row)} akan dihapus dan tidak lagi tampil di rekap presensi.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!disetujui) return;

    setDeletingId(row.id);
    try {
      await izinPtkService.remove(row.id);
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast({ title: 'Izin dihapus', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus izin',
        description: pesanError(err) || 'Coba lagi beberapa saat.',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (!authLoading && currentUser && !canWrite && monitorAccess.allowed) {
    return <Navigate to={IZIN_PTK_MONITOR_ROUTE} replace />;
  }

  return (
    <PageShell width="default">
      <PageHeader
        icon={CalendarOff}
        eyebrow="Kepegawaian"
        title="Izin PTK"
        description="Catat sakit, izin, cuti, atau dinas. Izin langsung tercatat tanpa persetujuan dan otomatis tampil sebagai status izin pada Rekap Presensi Harian."
      />

      <FormSection
        title="Ajukan Izin"
        description="Isi rentang tanggal dan keperluannya. Unggah surat atau foto sebagai bukti bila ada."
        icon={CalendarRange}
        columns={3}
      >
        <div className="space-y-2">
          <Label htmlFor="jenis-izin">Jenis Izin</Label>
          <Select value={jenis} onValueChange={(value) => setJenis(value as JenisIzin)}>
            <SelectTrigger id="jenis-izin" disabled={submitting}>
              <SelectValue placeholder="Pilih jenis izin" />
            </SelectTrigger>
            <SelectContent>
              {JENIS_ORDER.map((value) => (
                <SelectItem key={value} value={value}>
                  {JENIS_IZIN_LABEL[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="tanggal-mulai">Tanggal Mulai</Label>
          <Input
            id="tanggal-mulai"
            type="date"
            value={tanggalMulai}
            onChange={(e) => setTanggalMulai(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tanggal-selesai">Tanggal Selesai</Label>
          <Input
            id="tanggal-selesai"
            type="date"
            value={tanggalSelesai}
            min={tanggalMulai || undefined}
            onChange={(e) => setTanggalSelesai(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="space-y-2 md:col-span-2 lg:col-span-3">
          <Label htmlFor="alasan-izin">Alasan</Label>
          <Textarea
            id="alasan-izin"
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder="Contoh: Sakit demam, sudah diperiksa di klinik."
            maxLength={1000}
            rows={3}
            disabled={submitting}
          />
          <p className="text-xs text-muted-foreground">{alasan.length}/1000 karakter</p>
        </div>

        <div className="space-y-2 md:col-span-2 lg:col-span-3">
          <Label htmlFor="bukti-izin">Bukti Pendukung</Label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              id="bukti-izin"
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null;
                if (picked && picked.size > MAX_BUKTI_BYTES) {
                  toast({ title: 'Ukuran bukti maksimal 5 MB', variant: 'destructive' });
                  e.target.value = '';
                  setFile(null);
                  return;
                }
                setFile(picked);
              }}
              disabled={submitting}
            />
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
              Foto surat/foto, maks 5 MB.
            </p>
          </div>
        </div>

        <div className="flex justify-end md:col-span-2 lg:col-span-3">
          <Button type="button" onClick={handleSubmit} disabled={submitting} className="w-full sm:w-auto">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan…
              </>
            ) : (
              'Simpan Izin'
            )}
          </Button>
        </div>
      </FormSection>

      <SectionCard
        title="Riwayat Izin Saya"
        description="Izin yang sudah tercatat. Hapus lalu ajukan ulang bila ada kekeliruan."
        icon={History}
        actions={
          <span className="text-xs text-muted-foreground">
            {rows.length} entri
          </span>
        }
        contentClassName="p-0 md:p-0"
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[110px]">Jenis</TableHead>
                <TableHead className="min-w-[190px]">Tanggal</TableHead>
                <TableHead className="min-w-[220px]">Alasan</TableHead>
                <TableHead className="w-[90px]">Bukti</TableHead>
                <TableHead className="w-[70px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                    Memuat riwayat izin…
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada izin tercatat.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                          JENIS_BADGE[row.jenis],
                        )}
                      >
                        {JENIS_IZIN_LABEL[row.jenis]}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-slate-700 dark:text-slate-200">
                      {labelRentang(row)}
                    </TableCell>
                    <TableCell className="max-w-[360px] text-sm text-slate-600 dark:text-slate-300">
                      <span className="line-clamp-2" title={row.alasan}>
                        {row.alasan}
                      </span>
                    </TableCell>
                    <TableCell>
                      {row.buktiUrl ? (
                        <Button asChild variant="ghost" size="sm" className="h-8 gap-1 px-2">
                          <a href={row.buktiUrl} target="_blank" rel="noopener noreferrer">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            Lihat
                          </a>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:text-red-700"
                        onClick={() => handleDelete(row)}
                        disabled={deletingId === row.id}
                        aria-label={`Hapus izin ${labelRentang(row)}`}
                      >
                        {deletingId === row.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      <div className="flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50/60 p-4 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
        <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Izin ini langsung tercatat tanpa menunggu persetujuan. Pada <strong>Rekap Presensi Harian</strong>,
          tanggal yang tercakup akan tampil sebagai <strong>Sakit</strong>, <strong>Izin</strong>,{' '}
          <strong>Cuti</strong>, atau <strong>Dinas</strong> — bukan sebagai alpa.
        </p>
      </div>
    </PageShell>
  );
};

export default IzinPtkPage;
