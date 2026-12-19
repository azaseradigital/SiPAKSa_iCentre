import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Info, RefreshCw } from 'lucide-react';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { ErrorState, FilterBar, SectionCard } from '@/components/layout';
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
import { formatInstitution } from '@/lib/utils';
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type { RekapGuruData, RekapGuruItem } from '@/types/kedisiplinan';
import {
  KETELADANAN_NILAI_LABEL,
  LEMBAGA_SEMUA_LABEL,
  TINDAKAN_TINGKAT_LABEL,
  TINDAKAN_TINGKAT_ORDER,
  currentPeriodLocal,
  formatPeriodeLabel,
  formatTanggal,
  pesanErrorKedisiplinan,
} from './constants';

const URUTAN_LEMBAGA = ['TKTA', 'MTA', 'SDITA', 'SMPITA', 'SMAITA'];
const TANPA_DATA_TITLE = 'Belum ada data pada periode ini.';

function Kosong() {
  return (
    <span className="text-muted-foreground" title={TANPA_DATA_TITLE}>
      —
    </span>
  );
}

function ringkasPerStatus(perStatus: Record<string, number>): string {
  return Object.entries(perStatus || {})
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([status, n]) => `${status} ${n}`)
    .join(' · ');
}

function ringkasTingkat(perTingkat: Record<string, number>): string {
  const dikenal = TINDAKAN_TINGKAT_ORDER.filter(k => (perTingkat?.[k] || 0) > 0).map(
    k => `${TINDAKAN_TINGKAT_LABEL[k]} ${perTingkat[k]}`,
  );
  const lain = Object.entries(perTingkat || {})
    .filter(([k, n]) => n > 0 && !(TINDAKAN_TINGKAT_ORDER as readonly string[]).includes(k))
    .map(([k, n]) => `${k} ${n}`);
  return [...dikenal, ...lain].join(' · ');
}

function SupervisiSel({ item }: { item: RekapGuruItem['supervisi'] }) {
  const umum = item.umum;
  const tahfidz = item.tahfidz;
  if (!umum && !tahfidz) return <Kosong />;
  const label = (s: { jumlah: number; rataPersentase: number | null }) =>
    `${s.rataPersentase != null ? `${Math.round(s.rataPersentase)}%` : '—'} (${s.jumlah})`;
  return (
    <div className="space-y-0.5 text-xs">
      {umum && <p>Umum: {label(umum)}</p>}
      {tahfidz && <p>Tahfidz: {label(tahfidz)}</p>}
    </div>
  );
}

export function RekapGuruSection() {
  const { staffList } = useAuthorizedStaff();
  const canSeeTkta = useCanSeeTkta();

  const [periode, setPeriode] = useState(currentPeriodLocal());
  const [lembagaFilter, setLembagaFilter] = useState('');
  const [data, setData] = useState<RekapGuruData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter lembaga dicocokkan persis terhadap kolom institution di D1.
  const lembagaOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of staffList) {
      const raw = String(s.institution || '').trim();
      if (!raw) continue;
      if (!canSeeTkta && formatInstitution(raw) === 'TKTA') continue;
      set.add(raw);
    }
    return Array.from(set).sort((a, b) => {
      const ia = URUTAN_LEMBAGA.indexOf(formatInstitution(a));
      const ib = URUTAN_LEMBAGA.indexOf(formatInstitution(b));
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [staffList, canSeeTkta]);

  const muat = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await kedisiplinanApi.rekapGuru({
          periode,
          lembaga: lembagaFilter || undefined,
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

  const guru = data?.guru ?? [];

  return (
    <div className="space-y-6">
      <FilterBar>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="rekap-guru-periode" className="text-xs text-muted-foreground">
              Periode
            </Label>
            <Input
              id="rekap-guru-periode"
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
              <SelectTrigger className="h-9 w-[190px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{LEMBAGA_SEMUA_LABEL}</SelectItem>
                {lembagaOptions.map(item => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </FilterBar>

      <SectionCard
        title="Rekap Disiplin Guru"
        description={`Ringkasan disiplin dari data yang sudah tercatat pada periode ${formatPeriodeLabel(periode)}. Disusun alfabetis, bukan peringkat.`}
        icon={ClipboardList}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={muat}
            disabled={loading}
          >
            <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
            Muat ulang
          </Button>
        }
        contentClassName="p-0 md:p-0"
      >
        {error ? (
          <div className="p-5 md:p-6">
            <ErrorState
              title="Gagal memuat rekap disiplin guru"
              description={error}
              onRetry={muat}
            />
          </div>
        ) : (
          <>
            {data && (
              <div className="border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
                Rentang {formatTanggal(data.rentang.mulai)} – {formatTanggal(data.rentang.selesai)}
                {' · '}
                {guru.length} guru aktif
                {data.lembaga ? ` · ${data.lembaga}` : ''}
              </div>
            )}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[190px]">Guru</TableHead>
                    <TableHead className="min-w-[130px]">Presensi</TableHead>
                    <TableHead className="min-w-[130px]">Izin PTK</TableHead>
                    <TableHead className="min-w-[90px]">Piket</TableHead>
                    <TableHead className="min-w-[140px]">Absensi PTK</TableHead>
                    <TableHead className="min-w-[140px]">Keaktifan Tahfizh</TableHead>
                    <TableHead className="min-w-[160px]">Tindakan</TableHead>
                    <TableHead className="min-w-[140px]">Keteladanan</TableHead>
                    <TableHead className="min-w-[130px]">Supervisi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && !data ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                        Memuat rekap guru…
                      </TableCell>
                    </TableRow>
                  ) : guru.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                        Belum ada data guru aktif pada periode ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    guru.map(item => (
                      <TableRow key={item.staffId}>
                        <TableCell>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                            {item.nama}
                          </p>
                          {(item.jabatan || item.lembaga) && (
                            <p className="text-xs text-muted-foreground">
                              {[
                                item.jabatan,
                                item.lembaga
                                  ? formatInstitution(item.lembaga) || item.lembaga
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          {item.presensi ? (
                            <>
                              <p>
                                {item.presensi.hariCheckIn}/{item.presensi.hariTercatat} hari check-in
                              </p>
                              {item.presensi.checkInTerakhir && (
                                <p className="text-[11px] text-muted-foreground">
                                  Terakhir {formatTanggal(item.presensi.checkInTerakhir)}
                                </p>
                              )}
                            </>
                          ) : (
                            <Kosong />
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          {item.izin ? (
                            <>
                              <p>
                                {item.izin.hari} hari · {item.izin.jumlah} entri
                              </p>
                              {ringkasPerStatus(item.izin.perJenis) && (
                                <p
                                  className="line-clamp-2 text-[11px] text-muted-foreground"
                                  title={ringkasPerStatus(item.izin.perJenis)}
                                >
                                  {ringkasPerStatus(item.izin.perJenis)}
                                </p>
                              )}
                            </>
                          ) : (
                            <Kosong />
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          {item.piket ? <p>{item.piket.hari} hari</p> : <Kosong />}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          {item.ptkAbsensi ? (
                            <>
                              <p>{item.ptkAbsensi.total} entri</p>
                              {ringkasPerStatus(item.ptkAbsensi.perStatus) && (
                                <p
                                  className="line-clamp-2 text-[11px] text-muted-foreground"
                                  title={ringkasPerStatus(item.ptkAbsensi.perStatus)}
                                >
                                  {ringkasPerStatus(item.ptkAbsensi.perStatus)}
                                </p>
                              )}
                            </>
                          ) : (
                            <Kosong />
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          {item.tahfizh ? (
                            <>
                              <p>
                                {item.tahfizh.hariTerpenuhi}/{item.tahfizh.hariWajib} hari terpenuhi
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {item.tahfizh.hariBolong > 0
                                  ? `Bolong ${item.tahfizh.hariBolong} hari`
                                  : 'Tidak ada hari bolong'}
                              </p>
                            </>
                          ) : (
                            <Kosong />
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          {item.tindakan ? (
                            <>
                              <p>{item.tindakan.total} tindakan</p>
                              {ringkasTingkat(item.tindakan.perTingkat) && (
                                <p
                                  className="line-clamp-2 text-[11px] text-muted-foreground"
                                  title={ringkasTingkat(item.tindakan.perTingkat)}
                                >
                                  {ringkasTingkat(item.tindakan.perTingkat)}
                                </p>
                              )}
                            </>
                          ) : (
                            <Kosong />
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          {item.keteladanan ? (
                            <>
                              <p>{item.keteladanan.total} catatan</p>
                              <p className="line-clamp-2 text-[11px] text-muted-foreground">
                                {Object.entries(item.keteladanan.perNilai)
                                  .filter(([, n]) => n > 0)
                                  .map(
                                    ([nilai, n]) =>
                                      `${KETELADANAN_NILAI_LABEL[nilai as keyof typeof KETELADANAN_NILAI_LABEL] || nilai} ${n}`,
                                  )
                                  .join(' · ')}
                              </p>
                            </>
                          ) : (
                            <Kosong />
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700 dark:text-slate-200">
                          <SupervisiSel item={item.supervisi} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </SectionCard>

      <div className="flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50/60 p-4 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          {data?.catatanSumber ||
            'Sumber tanpa data ditampilkan — (bukan nol). Angka hanya merangkum catatan yang sudah ada di sistem.'}
        </p>
      </div>
    </div>
  );
}
