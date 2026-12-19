import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Info,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { FilterBar, SectionCard, ErrorState, useConfirm } from '@/components/layout';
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
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type { CachedStudent } from '@/services/globalStudentCache';
import type { KedisiplinanAccess } from '@/lib/kedisiplinanAccess';
import { bolehKelolaCatatanKedisiplinan } from '@/lib/kedisiplinanAccess';
import type {
  AdabObservasi,
  AdabPrioritas,
  MasterAdabData,
  ObservasiStatus,
} from '@/types/kedisiplinan';
import { ObservasiAdabDialog } from './ObservasiAdabDialog';
import { PrioritasAdabDialog } from './PrioritasAdabDialog';
import {
  BANTUAN_LABEL,
  JENIS_BUKTI_LABEL,
  LEMBAGA_SEMUA,
  LEMBAGA_SEMUA_LABEL,
  OBS_STATUS_BADGE,
  OBS_STATUS_DESKRIPSI,
  OBS_STATUS_ORDER,
  currentPeriodLocal,
  flattenIndikator,
  formatPeriodeLabel,
  formatTanggal,
  petaIndikator,
  periodeRange,
  pesanErrorKedisiplinan,
} from './constants';

interface Props {
  access: KedisiplinanAccess;
  students: CachedStudent[];
  institutions: string[];
}

interface ObsDialogState {
  row: AdabObservasi | null;
  indikatorKode?: string;
  kesempatan?: string;
}

export function AsesmenAdabSection({ access, students, institutions }: Props) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();

  const [periode, setPeriode] = useState(currentPeriodLocal());
  const [lembagaFilter, setLembagaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [master, setMaster] = useState<MasterAdabData | null>(null);
  const [masterLoading, setMasterLoading] = useState(true);
  const [masterError, setMasterError] = useState<string | null>(null);

  const [prioritas, setPrioritas] = useState<AdabPrioritas[]>([]);
  const [prioritasLoading, setPrioritasLoading] = useState(true);
  const [prioritasError, setPrioritasError] = useState<string | null>(null);

  const [observasi, setObservasi] = useState<AdabObservasi[]>([]);
  const [obsLoading, setObsLoading] = useState(true);
  const [obsError, setObsError] = useState<string | null>(null);

  const [obsDialog, setObsDialog] = useState<ObsDialogState | null>(null);
  const [prioritasOpen, setPrioritasOpen] = useState(false);

  const indikator = useMemo(() => flattenIndikator(master), [master]);
  const peta = useMemo(() => petaIndikator(indikator), [indikator]);

  const muatMaster = useCallback(async () => {
    setMasterLoading(true);
    setMasterError(null);
    try {
      setMaster(await kedisiplinanApi.master());
    } catch (err) {
      setMasterError(pesanErrorKedisiplinan(err));
    } finally {
      setMasterLoading(false);
    }
  }, []);

  const muatPrioritas = useCallback(async () => {
    setPrioritasLoading(true);
    setPrioritasError(null);
    try {
      setPrioritas(await kedisiplinanApi.prioritas.list({ periode, aktif: true, limit: 100 }));
    } catch (err) {
      setPrioritasError(pesanErrorKedisiplinan(err));
    } finally {
      setPrioritasLoading(false);
    }
  }, [periode]);

  const muatObservasi = useCallback(async () => {
    setObsLoading(true);
    setObsError(null);
    try {
      const { mulai, selesai } = periodeRange(periode);
      setObservasi(
        await kedisiplinanApi.observasi.list({
          lembaga: lembagaFilter || undefined,
          status: (statusFilter || undefined) as ObservasiStatus | undefined,
          start_date: mulai,
          end_date: selesai,
          limit: 300,
        }),
      );
    } catch (err) {
      setObsError(pesanErrorKedisiplinan(err));
    } finally {
      setObsLoading(false);
    }
  }, [periode, lembagaFilter, statusFilter]);

  useEffect(() => {
    muatMaster();
  }, [muatMaster]);

  useEffect(() => {
    muatPrioritas();
  }, [muatPrioritas]);

  useEffect(() => {
    muatObservasi();
  }, [muatObservasi]);

  const prioritasTampil = useMemo(
    () =>
      prioritas.filter(
        p => p.lembaga === LEMBAGA_SEMUA || !lembagaFilter || p.lembaga === lembagaFilter,
      ),
    [prioritas, lembagaFilter],
  );

  const bolehKelolaPrioritas = access.canWrite && access.isManager;
  const bolehCatat = access.canWrite;

  const hapusPrioritas = async (row: AdabPrioritas) => {
    const ok = await confirm({
      title: 'Hapus adab prioritas ini?',
      description: `${row.adabJudul ?? 'Adab'} (${row.indikatorKode}) akan dihapus dari daftar periode ${formatPeriodeLabel(row.periode)}. Observasi yang sudah tercatat tidak ikut terhapus.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kedisiplinanApi.prioritas.remove(row.id);
      setPrioritas(prev => prev.filter(p => p.id !== row.id));
      toast({ title: 'Adab prioritas dihapus', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus adab prioritas',
        description: pesanErrorKedisiplinan(err),
        variant: 'destructive',
      });
    }
  };

  const hapusObservasi = async (row: AdabObservasi) => {
    const ok = await confirm({
      title: 'Hapus observasi ini?',
      description: `Observasi ${row.santriNama} (${formatTanggal(row.tanggal)}) akan dihapus dari lembar pantau.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kedisiplinanApi.observasi.remove(row.id);
      setObservasi(prev => prev.filter(o => o.id !== row.id));
      toast({ title: 'Observasi dihapus', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus observasi',
        description: pesanErrorKedisiplinan(err),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <FilterBar>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="asesmen-periode" className="text-xs text-muted-foreground">
              Periode
            </Label>
            <Input
              id="asesmen-periode"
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

      <SectionCard
        title="Adab Prioritas"
        description={`Fokus pembinaan periode ${formatPeriodeLabel(periode)}. Mulai dari satu indikator prioritas per periode.`}
        icon={Target}
        actions={
          bolehKelolaPrioritas ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setPrioritasOpen(true)}
              disabled={masterLoading || !indikator.length}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah prioritas
            </Button>
          ) : undefined
        }
      >
        {prioritasError ? (
          <ErrorState
            title="Gagal memuat adab prioritas"
            description={prioritasError}
            onRetry={muatPrioritas}
          />
        ) : prioritasLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Memuat adab prioritas…
          </p>
        ) : prioritasTampil.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Belum ada adab prioritas untuk periode ini.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {prioritasTampil.map(row => (
              <div
                key={row.id}
                className="flex flex-col gap-3 rounded-xl border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {row.rumpunLabel || 'Adab'}
                    </span>
                    <span className="rounded-full border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {row.lembaga === LEMBAGA_SEMUA ? LEMBAGA_SEMUA_LABEL : row.lembaga}
                    </span>
                  </div>
                  {bolehKelolaPrioritas && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-red-600 hover:text-red-700"
                      onClick={() => hapusPrioritas(row)}
                      aria-label={`Hapus prioritas ${row.adabJudul ?? row.indikatorKode}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                      {row.indikatorKode}
                    </span>
                    {row.adabJudul ? ` · ${row.adabJudul}` : ''}
                  </p>
                  <p className="text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100">
                    {row.adabIndikator || peta.get(row.indikatorKode)?.indikator || '—'}
                  </p>
                </div>

                {(row.pic || row.kesempatan) && (
                  <div className="space-y-0.5 text-xs text-muted-foreground">
                    {row.pic && <p>PIC: {row.pic}</p>}
                    {row.kesempatan && <p>Kesempatan: {row.kesempatan}</p>}
                  </div>
                )}

                {row.catatan && (
                  <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                    {row.catatan}
                  </p>
                )}

                {bolehCatat && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() =>
                        setObsDialog({
                          row: null,
                          indikatorKode: row.indikatorKode,
                          kesempatan: row.kesempatan || undefined,
                        })
                      }
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Catat observasi
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Lembar Pantau Adab"
        description="Observasi per indikator pada periode terpilih. Urutan terbaru di atas; bukan peringkat santri."
        icon={ClipboardCheck}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={statusFilter || 'all'}
              onValueChange={value => setStatusFilter(value === 'all' ? '' : value)}
            >
              <SelectTrigger className="h-9 w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua status</SelectItem>
                {OBS_STATUS_ORDER.map(status => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {bolehCatat && (
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                onClick={() => setObsDialog({ row: null })}
                disabled={masterLoading || !indikator.length}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Catat Observasi
              </Button>
            )}
          </div>
        }
        contentClassName="p-0 md:p-0"
      >
        {obsError ? (
          <div className="p-5 md:p-6">
            <ErrorState
              title="Gagal memuat observasi"
              description={obsError}
              onRetry={muatObservasi}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[110px]">Tanggal</TableHead>
                  <TableHead className="min-w-[180px]">Santri</TableHead>
                  <TableHead className="min-w-[260px]">Indikator</TableHead>
                  <TableHead className="min-w-[220px]">Perilaku</TableHead>
                  <TableHead className="w-[110px]">Bantuan</TableHead>
                  <TableHead className="w-[80px]">Status</TableHead>
                  <TableHead className="w-[130px]">Pencatat</TableHead>
                  <TableHead className="w-[80px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {obsLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      Memuat observasi…
                    </TableCell>
                  </TableRow>
                ) : observasi.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      Belum ada observasi pada periode ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  observasi.map(row => {
                    const info = peta.get(row.indikatorKode);
                    const canManage =
                      access.canWrite &&
                      bolehKelolaCatatanKedisiplinan(currentUser?.uid, row.pencatatUid, access);
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="text-sm text-slate-700 dark:text-slate-200">
                          {formatTanggal(row.tanggal)}
                        </TableCell>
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
                        <TableCell>
                          <p className="text-xs text-muted-foreground">
                            <span className="font-mono font-semibold">{row.indikatorKode}</span>
                            {info?.adabJudul ? ` · ${info.adabJudul}` : ''}
                          </p>
                          <p
                            className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200"
                            title={info?.indikator}
                          >
                            {info?.indikator || '—'}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p
                            className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200"
                            title={row.perilaku}
                          >
                            {row.perilaku}
                          </p>
                          {row.tindakLanjut && (
                            <p
                              className="mt-0.5 line-clamp-1 text-xs text-muted-foreground"
                              title={row.tindakLanjut}
                            >
                              Tindak lanjut: {row.tindakLanjut}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-slate-700 dark:text-slate-200">
                            {BANTUAN_LABEL[row.bantuan]}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {JENIS_BUKTI_LABEL[row.jenisBukti]}
                          </p>
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                              OBS_STATUS_BADGE[row.status],
                            )}
                            title={OBS_STATUS_DESKRIPSI[row.status]}
                          >
                            {row.status}
                          </span>
                          {row.status === 'BT' && row.alasan && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground" title={row.alasan}>
                              {row.alasan}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.pencatatNama || '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          {canManage ? (
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setObsDialog({ row })}
                                aria-label={`Ubah observasi ${row.santriNama}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-600 hover:text-red-700"
                                onClick={() => hapusObservasi(row)}
                                aria-label={`Hapus observasi ${row.santriNama}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>

      <div className="flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50/60 p-4 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          {master?.rubrik.catatan ??
            'Rubrik pembinaan internal, bukan peringkat moral. B0 tidak dipublikasikan; BT dipakai saat bukti belum memadai.'}
        </p>
      </div>

      {masterError && (
        <ErrorState
          title="Gagal memuat kurikulum adab"
          description={masterError}
          onRetry={muatMaster}
        />
      )}

      {obsDialog && (
        <ObservasiAdabDialog
          students={students}
          indikator={indikator}
          initial={obsDialog.row}
          defaultIndikatorKode={obsDialog.indikatorKode}
          defaultKesempatan={obsDialog.kesempatan}
          onClose={() => setObsDialog(null)}
          onSaved={() => {
            setObsDialog(null);
            muatObservasi();
          }}
        />
      )}

      {prioritasOpen && (
        <PrioritasAdabDialog
          indikator={indikator}
          institutions={institutions}
          defaultPeriode={periode}
          defaultLembaga={lembagaFilter || LEMBAGA_SEMUA}
          onClose={() => setPrioritasOpen(false)}
          onSaved={() => {
            setPrioritasOpen(false);
            muatPrioritas();
          }}
        />
      )}
    </div>
  );
}
