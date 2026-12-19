import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  HeartHandshake,
  Info,
  RefreshCw,
  Target,
  Users,
} from 'lucide-react';
import { useStudentData } from '@/hooks/useStudentData';
import { ErrorState, FilterBar, SectionCard, StatCard } from '@/components/layout';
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
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type {
  RekapIndikatorItem,
  RekapSantriData,
  RekapSantriItem,
  StatusHitung,
} from '@/types/kedisiplinan';
import {
  EVALUASI_PENDAMPINGAN_ORDER,
  LEMBAGA_SEMUA_LABEL,
  OBS_STATUS_BADGE,
  OBS_STATUS_ORDER,
  currentPeriodLocal,
  formatPeriodeLabel,
  formatTanggal,
  periodeRange,
  pesanErrorKedisiplinan,
} from './constants';

const LABEL_PENDAMPINGAN_SINGKAT = {
  belum: 'Belum',
  membaik: 'Membaik',
  stabil: 'Stabil',
  memburuk: 'Memburuk',
} as const;

function Kosong() {
  return <span className="text-muted-foreground">—</span>;
}

function SebaranStatus({ hitung }: { hitung: StatusHitung }) {
  if (!hitung.total) return <Kosong />;
  const ada = OBS_STATUS_ORDER.filter(status => hitung[status] > 0);
  if (ada.length === 0) return <Kosong />;
  return (
    <div className="flex flex-wrap gap-1">
      {ada.map(status => (
        <span
          key={status}
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] font-semibold',
            OBS_STATUS_BADGE[status],
          )}
          title={`${status}: ${hitung[status]} observasi`}
        >
          {status}
          <span className="tabular-nums">{hitung[status]}</span>
        </span>
      ))}
    </div>
  );
}

function SebaranPendampingan({ item }: { item: RekapSantriItem['pendampingan'] }) {
  if (!item.total) return <Kosong />;
  const ada = EVALUASI_PENDAMPINGAN_ORDER.filter(status => item[status] > 0);
  if (ada.length === 0) return <Kosong />;
  return (
    <p className="text-xs text-slate-700 dark:text-slate-200">
      {ada
        .map(status => `${LABEL_PENDAMPINGAN_SINGKAT[status]} ${item[status]}`)
        .join(' · ')}
    </p>
  );
}

export function RingkasanSection() {
  const { institutions } = useStudentData();

  const [periode, setPeriode] = useState(currentPeriodLocal());
  const [lembagaFilter, setLembagaFilter] = useState('');
  const [data, setData] = useState<RekapSantriData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const muat = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { mulai, selesai } = periodeRange(periode);
      setData(
        await kedisiplinanApi.rekapSantri({
          lembaga: lembagaFilter || undefined,
          start_date: mulai,
          end_date: selesai,
        }),
      );
    } catch (err) {
      setError(pesanErrorKedisiplinan(err));
    } finally {
      setLoading(false);
    }
  }, [periode, lembagaFilter]);

  useEffect(() => {
    muat();
  }, [muat]);

  const santri = data?.santri ?? [];
  const indikator = data?.indikator ?? [];

  return (
    <div className="space-y-6">
      <FilterBar
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={muat}
            disabled={loading}
          >
            <RefreshCw
              className={cn('h-4 w-4', loading && 'animate-spin')}
              aria-hidden="true"
            />
            Muat ulang
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="rks-periode" className="text-xs text-muted-foreground">
              Periode
            </Label>
            <Input
              id="rks-periode"
              type="month"
              value={periode}
              onChange={e => {
                if (e.target.value) setPeriode(e.target.value);
              }}
              className="h-9 w-[150px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-xs text-muted-foreground">Lembaga</Label>
            <Select
              value={lembagaFilter || 'all'}
              onValueChange={value => setLembagaFilter(value === 'all' ? '' : value)}
            >
              <SelectTrigger className="h-9 w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{LEMBAGA_SEMUA_LABEL}</SelectItem>
                {institutions.map(item => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </FilterBar>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Observasi Adab"
          value={data?.totalObservasi ?? 0}
          icon={ClipboardCheck}
          tone="primary"
          hint={formatPeriodeLabel(periode)}
          loading={loading}
        />
        <StatCard
          label="Catatan Pendampingan"
          value={data?.totalPendampingan ?? 0}
          icon={HeartHandshake}
          tone="info"
          hint={formatPeriodeLabel(periode)}
          loading={loading}
        />
        <StatCard
          label="Santri Tercatat"
          value={santri.length}
          icon={Users}
          tone="success"
          hint="Dari observasi & pendampingan"
          loading={loading}
        />
        <StatCard
          label="Indikator Teramati"
          value={indikator.length}
          icon={Target}
          tone="warning"
          hint="Indikator adab dengan observasi"
          loading={loading}
        />
      </div>

      {error ? (
        <SectionCard>
          <ErrorState
            title="Gagal memuat ringkasan"
            description={error}
            onRetry={muat}
          />
        </SectionCard>
      ) : (
        <>
          <SectionCard
            title="Ringkasan per Santri"
            description={`Urutan nama A–Z tanpa peringkat · periode ${formatPeriodeLabel(periode)}${
              lembagaFilter ? ` · ${lembagaFilter}` : ''
            }.`}
            icon={Users}
            contentClassName="p-0 md:p-0"
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[200px]">Santri</TableHead>
                    <TableHead className="w-[100px]">Observasi</TableHead>
                    <TableHead className="min-w-[160px]">Sebaran Status</TableHead>
                    <TableHead className="w-[120px]">Pendampingan</TableHead>
                    <TableHead className="min-w-[180px]">Evaluasi Pendampingan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                        Memuat ringkasan santri…
                      </TableCell>
                    </TableRow>
                  ) : santri.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                        Belum ada observasi atau pendampingan pada periode ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    santri.map(row => (
                      <TableRow key={row.santriId || `nama:${row.santriNama.toLowerCase()}`}>
                        <TableCell>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                            {row.santriNama}
                          </p>
                          {(row.kelas || row.lembaga) && (
                            <p className="text-xs text-muted-foreground">
                              {[row.kelas, row.lembaga].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-sm tabular-nums text-slate-700 dark:text-slate-200">
                          {row.observasi.total > 0 ? row.observasi.total : <Kosong />}
                        </TableCell>
                        <TableCell>
                          <SebaranStatus hitung={row.observasi} />
                        </TableCell>
                        <TableCell className="text-sm tabular-nums text-slate-700 dark:text-slate-200">
                          {row.pendampingan.total > 0 ? row.pendampingan.total : <Kosong />}
                        </TableCell>
                        <TableCell>
                          <SebaranPendampingan item={row.pendampingan} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </SectionCard>

          <SectionCard
            title="Ringkasan per Indikator"
            description={`Indikator adab yang teramati pada periode ${formatPeriodeLabel(periode)}.`}
            icon={BarChart3}
            contentClassName="p-0 md:p-0"
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[240px]">Indikator</TableHead>
                    <TableHead className="w-[170px]">Rumpun</TableHead>
                    <TableHead className="w-[100px]">Santri</TableHead>
                    <TableHead className="w-[100px]">Observasi</TableHead>
                    <TableHead className="min-w-[160px]">Sebaran Status</TableHead>
                    <TableHead className="w-[120px]">Terakhir</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        Memuat ringkasan indikator…
                      </TableCell>
                    </TableRow>
                  ) : indikator.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        Belum ada observasi adab pada periode ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    indikator.map((row: RekapIndikatorItem) => (
                      <TableRow key={row.indikatorKode}>
                        <TableCell>
                          <p className="text-sm text-slate-800 dark:text-slate-100">
                            {row.indikator}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {row.indikatorKode} · {row.adabJudul}
                          </p>
                        </TableCell>
                        <TableCell className="text-sm text-slate-700 dark:text-slate-200">
                          {row.rumpunLabel || row.rumpun}
                        </TableCell>
                        <TableCell className="text-sm tabular-nums text-slate-700 dark:text-slate-200">
                          {row.jumlahSantri}
                        </TableCell>
                        <TableCell className="text-sm tabular-nums text-slate-700 dark:text-slate-200">
                          {row.total}
                        </TableCell>
                        <TableCell>
                          <SebaranStatus hitung={row} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.terakhirTanggal ? formatTanggal(row.terakhirTanggal) : <Kosong />}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </SectionCard>
        </>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50/60 p-4 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Ringkasan disusun dari observasi adab dan catatan pendampingan yang sudah tercatat,
          diurutkan menurut nama (A–Z) tanpa peringkat atau skor moral. B0 hanya untuk pembinaan
          internal dan tidak dipublikasikan ke santri atau wali; sumber tanpa data ditampilkan
          sebagai tanda strip, bukan nol palsu.
        </p>
      </div>
    </div>
  );
}
