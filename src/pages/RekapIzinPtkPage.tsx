/**
 * RekapIzinPtkPage.tsx — /izin-ptk-yayasan
 *
 * Rekap BACA-SAJA seluruh izin PTK antarlembaga untuk Pengurus Yayasan,
 * Kepala Sekolah, Admin, dan TU. Pengajuan izin tetap dilakukan PTK di
 * /izin-ptk. Sumber kebenaran hak akses: src/lib/izinPtkAccess.ts, dan
 * Worker menegakkan aturan yang sama.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { differenceInCalendarDays, format, parseISO, startOfMonth } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import {
  CalendarDays,
  CalendarOff,
  CalendarRange,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { PageHeader, PageShell, SectionCard } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { cn } from '@/lib/utils';
import {
  izinPtkService,
  JENIS_IZIN_LABEL,
  type IzinPtkRecord,
  type JenisIzin,
} from '@/services/izinPtkService';
import {
  getIzinPtkMonitorAccess,
  IZIN_PTK_MONITOR_LABEL,
} from '@/lib/izinPtkAccess';

const JENIS_ORDER: JenisIzin[] = ['izin', 'sakit', 'cuti', 'dinas'];

const JENIS_BADGE: Record<JenisIzin, string> = {
  sakit: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
  izin: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
  cuti: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300',
  dinas: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
};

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

function jumlahHari(row: IzinPtkRecord): number {
  const selisih = differenceInCalendarDays(
    parseISO(row.tanggalSelesai),
    parseISO(row.tanggalMulai),
  );
  return Number.isFinite(selisih) ? Math.max(1, selisih + 1) : 1;
}

function formatDicatat(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function pesanError(err: unknown): string | undefined {
  return err instanceof Error ? err.message : undefined;
}

const RekapIzinPtkPage: React.FC = () => {
  const { role, position, roles, positions, loading: authLoading } = useAuth();

  const access = useMemo(
    () => getIzinPtkMonitorAccess({ role, position, roles, positions }),
    [role, position, roles, positions],
  );

  const [tanggalMulai, setTanggalMulai] = useState(
    format(startOfMonth(new Date()), 'yyyy-MM-dd'),
  );
  const [tanggalSelesai, setTanggalSelesai] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [jenisFilter, setJenisFilter] = useState<'all' | JenisIzin>('all');
  const [lembagaFilter, setLembagaFilter] = useState('all');
  const [cari, setCari] = useState('');

  const [rows, setRows] = useState<IzinPtkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const muatData = useCallback(async () => {
    if (!access.allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await izinPtkService.list({
        startDate: tanggalMulai || undefined,
        endDate: tanggalSelesai || undefined,
        limit: 2000,
      });
      setRows(data);
    } catch (err) {
      setLoadError(pesanError(err) || 'Tidak dapat memuat data izin PTK.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [access.allowed, tanggalMulai, tanggalSelesai]);

  useEffect(() => {
    muatData();
  }, [muatData]);

  const opsiLembaga = useMemo(() => {
    const unik = new Set<string>();
    rows.forEach((row) => {
      const lembaga = (row.institution || '').trim();
      if (lembaga) unik.add(lembaga);
    });
    return Array.from(unik).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rows]);

  const terfilter = useMemo(() => {
    const kataKunci = cari.trim().toLowerCase();
    return rows.filter((row) => {
      if (jenisFilter !== 'all' && row.jenis !== jenisFilter) return false;
      if (lembagaFilter !== 'all' && (row.institution || '') !== lembagaFilter) return false;
      if (kataKunci && !(row.userName || '').toLowerCase().includes(kataKunci)) return false;
      return true;
    });
  }, [rows, jenisFilter, lembagaFilter, cari]);

  const ringkasan = useMemo(() => {
    const totalHari = terfilter.reduce((jumlah, row) => jumlah + jumlahHari(row), 0);
    const ptkUnik = new Set(terfilter.map((row) => row.uid)).size;
    const perJenis = JENIS_ORDER.reduce<Record<JenisIzin, number>>(
      (hasil, jenis) => {
        hasil[jenis] = terfilter.filter((row) => row.jenis === jenis).length;
        return hasil;
      },
      { izin: 0, sakit: 0, cuti: 0, dinas: 0 },
    );
    return { totalHari, ptkUnik, perJenis };
  }, [terfilter]);

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm font-semibold">Memverifikasi hak akses…</span>
      </div>
    );
  }

  if (!access.allowed) {
    return (
      <div className="mx-auto my-12 max-w-lg px-4 text-center">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-6 dark:border-rose-900/60 dark:bg-rose-950/30">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mb-2 text-xl font-bold text-slate-800 dark:text-slate-100">
            Akses Terbatas
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">{access.roleHint}</p>
        </div>
      </div>
    );
  }

  return (
    <PageShell width="wide">
      <PageHeader
        icon={CalendarOff}
        eyebrow="Kepegawaian"
        title={IZIN_PTK_MONITOR_LABEL}
        description="Pantau sakit, izin, cuti, dan dinas seluruh PTK antarlembaga. Halaman ini hanya-baca; pengajuan tetap dilakukan PTK di menu Izin PTK."
      />

      <SectionCard title="Filter Data" icon={Search}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-2">
            <Label htmlFor="rekap-mulai">Dari Tanggal</Label>
            <Input
              id="rekap-mulai"
              type="date"
              value={tanggalMulai}
              onChange={(e) => setTanggalMulai(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rekap-selesai">Sampai Tanggal</Label>
            <Input
              id="rekap-selesai"
              type="date"
              value={tanggalSelesai}
              min={tanggalMulai || undefined}
              onChange={(e) => setTanggalSelesai(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rekap-jenis">Jenis Izin</Label>
            <Select
              value={jenisFilter}
              onValueChange={(value) => setJenisFilter(value as 'all' | JenisIzin)}
            >
              <SelectTrigger id="rekap-jenis">
                <SelectValue placeholder="Semua jenis" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua jenis</SelectItem>
                {JENIS_ORDER.map((jenis) => (
                  <SelectItem key={jenis} value={jenis}>
                    {JENIS_IZIN_LABEL[jenis]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rekap-lembaga">Lembaga</Label>
            <Select value={lembagaFilter} onValueChange={setLembagaFilter}>
              <SelectTrigger id="rekap-lembaga">
                <SelectValue placeholder="Semua lembaga" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua lembaga</SelectItem>
                {opsiLembaga.map((lembaga) => (
                  <SelectItem key={lembaga} value={lembaga}>
                    {lembaga}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rekap-cari">Cari PTK</Label>
            <Input
              id="rekap-cari"
              placeholder="Nama PTK…"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
            />
          </div>
        </div>
      </SectionCard>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <CalendarRange className="h-4 w-4" aria-hidden="true" />
            Entri Izin
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
            {terfilter.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Total Hari
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
            {ringkasan.totalHari} <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">hari</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Users className="h-4 w-4" aria-hidden="true" />
            PTK
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
            {ringkasan.ptkUnik}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Per Jenis</p>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            {JENIS_ORDER.map((jenis) => (
              <span key={jenis} className="flex items-center justify-between gap-2">
                <span>{JENIS_IZIN_LABEL[jenis]}</span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {ringkasan.perJenis[jenis]}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <SectionCard
        title="Catatan Izin PTK"
        description="Diurutkan dari tanggal mulai terbaru. Tautan bukti membuka berkas yang diunggah PTK."
        icon={CalendarDays}
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{terfilter.length} catatan</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1 px-2"
              onClick={muatData}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              Muat Ulang
            </Button>
          </div>
        }
        contentClassName="p-0 md:p-0"
      >
        {loadError && (
          <div className="border-b border-rose-100 bg-rose-50/60 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
            {loadError}
          </div>
        )}
        <div className="overflow-x-auto">
          <Table className="min-w-[960px]">
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[190px]">PTK</TableHead>
                <TableHead className="w-[110px]">Lembaga</TableHead>
                <TableHead className="w-[90px]">Jenis</TableHead>
                <TableHead className="min-w-[190px]">Tanggal</TableHead>
                <TableHead className="min-w-[260px]">Alasan</TableHead>
                <TableHead className="w-[110px]">Bukti</TableHead>
                <TableHead className="w-[130px]">Dicatat</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    Memuat data izin PTK…
                  </TableCell>
                </TableRow>
              ) : terfilter.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    Tidak ada izin pada rentang dan filter ini.
                  </TableCell>
                </TableRow>
              ) : (
                terfilter.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {row.userName || 'Tanpa nama'}
                      </p>
                      {row.userPosition && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {row.userPosition}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600 dark:text-slate-300">
                      {row.institution || '—'}
                    </TableCell>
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
                      <p>{labelRentang(row)}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {jumlahHari(row)} hari
                      </p>
                    </TableCell>
                    <TableCell className="max-w-[320px] text-sm text-slate-600 dark:text-slate-300">
                      <span className="line-clamp-2" title={row.alasan}>
                        {row.alasan || '—'}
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
                        <span className="text-xs text-muted-foreground">Tanpa bukti</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDicatat(row.createdAt)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </PageShell>
  );
};

export default RekapIzinPtkPage;
