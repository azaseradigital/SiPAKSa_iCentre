import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, Pencil, Plus, RefreshCw, Target, Trash2 } from 'lucide-react';
import { ErrorState, FilterBar, SectionCard, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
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
import type { KedisiplinanAccess } from '@/lib/kedisiplinanAccess';
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type { Evaluasi90Hari, FaseEvaluasi } from '@/types/kedisiplinan';
import { Evaluasi90HariDialog } from './Evaluasi90HariDialog';
import {
  EVALUASI_CAPAIAN_BADGE,
  EVALUASI_FASE_LABEL,
  EVALUASI_FASE_NAMA,
  EVALUASI_FASE_ORDER,
  formatTanggal,
  pesanErrorKedisiplinan,
} from './constants';

interface Props {
  access: KedisiplinanAccess;
}

interface GrupEvaluasi {
  key: string;
  periodeMulai: string;
  periodeSelesai: string | null;
  items: Evaluasi90Hari[];
}

interface DialogState {
  row: Evaluasi90Hari | null;
  defaults?: {
    periodeMulai?: string;
    periodeSelesai?: string | null;
    fase?: FaseEvaluasi;
  };
}

function ringkasFase(items: Evaluasi90Hari[], fase: FaseEvaluasi) {
  const list = items.filter(row => row.fase === fase);
  const berskor = list.filter(row => row.skor !== null);
  const rata = berskor.length
    ? Math.round(
        (berskor.reduce((n, row) => n + (row.skor as number), 0) / berskor.length) * 10,
      ) / 10
    : null;
  return {
    total: list.length,
    sudah: list.filter(row => row.sudah).length,
    rata,
  };
}

function Kosong() {
  return <span className="text-muted-foreground">—</span>;
}

function TeksSel({ text }: { text: string | null }) {
  if (!text) return <Kosong />;
  return (
    <p
      className="line-clamp-3 whitespace-pre-line text-sm text-slate-700 dark:text-slate-200"
      title={text}
    >
      {text}
    </p>
  );
}

export function Evaluasi90HariSection({ access }: Props) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const canManage = access.canWrite && access.isEvaluator;

  const [faseFilter, setFaseFilter] = useState('all');
  const [rows, setRows] = useState<Evaluasi90Hari[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const muat = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await kedisiplinanApi.evaluasi.list({ limit: 200 }));
    } catch (err) {
      setError(pesanErrorKedisiplinan(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const grup = useMemo<GrupEvaluasi[]>(() => {
    const map = new Map<string, GrupEvaluasi>();
    for (const row of rows) {
      const key = `${row.periodeMulai}|${row.periodeSelesai ?? ''}`;
      let item = map.get(key);
      if (!item) {
        item = {
          key,
          periodeMulai: row.periodeMulai,
          periodeSelesai: row.periodeSelesai,
          items: [],
        };
        map.set(key, item);
      }
      item.items.push(row);
    }
    return [...map.values()];
  }, [rows]);

  const faseFilterNum = faseFilter === 'all' ? null : (Number(faseFilter) as FaseEvaluasi);

  const grupTampil = useMemo(() => {
    if (!faseFilterNum) {
      return grup.map(g => ({ ...g, semua: g.items, items: g.items }));
    }
    return grup
      .map(g => ({
        ...g,
        semua: g.items,
        items: g.items.filter(row => row.fase === faseFilterNum),
      }))
      .filter(g => g.items.length > 0);
  }, [grup, faseFilterNum]);

  const hapus = async (row: Evaluasi90Hari) => {
    const ok = await confirm({
      title: 'Hapus indikator evaluasi ini?',
      description: `Indikator "${row.indikator}" pada ${EVALUASI_FASE_LABEL[row.fase]} akan dihapus.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kedisiplinanApi.evaluasi.remove(row.id);
      setRows(prev => prev.filter(r => r.id !== row.id));
      toast({ title: 'Indikator evaluasi dihapus', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus indikator evaluasi',
        description: pesanErrorKedisiplinan(err),
        variant: 'destructive',
      });
    }
  };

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
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Fase</Label>
          <Select value={faseFilter} onValueChange={setFaseFilter}>
            <SelectTrigger className="h-9 w-[230px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua fase</SelectItem>
              {EVALUASI_FASE_ORDER.map(fase => (
                <SelectItem key={fase} value={String(fase)}>
                  {EVALUASI_FASE_LABEL[fase]} · {EVALUASI_FASE_NAMA[fase]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </FilterBar>

      {error && rows.length === 0 ? (
        <SectionCard>
          <ErrorState
            title="Gagal memuat lembar evaluasi"
            description={error}
            onRetry={muat}
          />
        </SectionCard>
      ) : loading && rows.length === 0 ? (
        <SectionCard>
          <p className="py-10 text-center text-sm text-muted-foreground">
            Memuat lembar evaluasi…
          </p>
        </SectionCard>
      ) : rows.length === 0 ? (
        <SectionCard
          title="Evaluasi 90 Hari"
          description="Lembar evaluasi implementasi rencana: fase 1 hari ke-30, fase 2 hari ke-60, fase 3 hari ke-90."
          icon={Target}
          actions={
            canManage ? (
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                onClick={() => setDialog({ row: null })}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah Indikator
              </Button>
            ) : undefined
          }
          contentClassName="p-0 md:p-0"
        >
          <p className="py-10 text-center text-sm text-muted-foreground">
            Belum ada lembar evaluasi 90 hari.
          </p>
        </SectionCard>
      ) : grupTampil.length === 0 ? (
        <SectionCard>
          <p className="py-10 text-center text-sm text-muted-foreground">
            Tidak ada indikator pada fase yang dipilih.
          </p>
        </SectionCard>
      ) : (
        grupTampil.map(g => (
          <SectionCard
            key={g.key}
            title={`Periode ${formatTanggal(g.periodeMulai)} – ${
              g.periodeSelesai ? formatTanggal(g.periodeSelesai) : 'berjalan'
            }`}
            description="Lembar evaluasi implementasi rencana per fase."
            icon={Target}
            actions={
              canManage ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    setDialog({
                      row: null,
                      defaults: {
                        periodeMulai: g.periodeMulai,
                        periodeSelesai: g.periodeSelesai,
                        fase: faseFilterNum ?? undefined,
                      },
                    })
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tambah Indikator
                </Button>
              ) : undefined
            }
            contentClassName="p-0 md:p-0"
          >
            <div className="grid gap-3 border-b p-4 sm:grid-cols-3 md:p-5">
              {EVALUASI_FASE_ORDER.map(fase => {
                const ring = ringkasFase(g.semua, fase);
                return (
                  <div
                    key={fase}
                    className="rounded-lg border bg-muted/30 p-3"
                  >
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {EVALUASI_FASE_LABEL[fase]}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {EVALUASI_FASE_NAMA[fase]}
                    </p>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
                        {ring.rata !== null ? `${ring.rata} / 5` : '—'}
                      </span>
                      <span className="text-xs text-muted-foreground">rata-rata skor</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {ring.total > 0
                        ? `${ring.sudah}/${ring.total} indikator sudah tercapai`
                        : 'Belum ada indikator'}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Fase</TableHead>
                    <TableHead className="min-w-[220px]">Indikator</TableHead>
                    <TableHead className="min-w-[160px]">Target</TableHead>
                    <TableHead className="min-w-[180px]">Realisasi / Bukti Fisik</TableHead>
                    <TableHead className="w-[110px]">Status</TableHead>
                    <TableHead className="w-[80px]">Skor</TableHead>
                    <TableHead className="min-w-[180px]">Catatan / Kendala</TableHead>
                    <TableHead className="w-[90px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.items.map(row => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {EVALUASI_FASE_LABEL[row.fase]}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {EVALUASI_FASE_NAMA[row.fase]}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-slate-800 dark:text-slate-100">
                          {row.indikator}
                        </p>
                      </TableCell>
                      <TableCell>
                        <TeksSel text={row.target} />
                      </TableCell>
                      <TableCell>
                        <TeksSel text={row.realisasi} />
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                            EVALUASI_CAPAIAN_BADGE[row.sudah ? 'sudah' : 'belum'],
                          )}
                        >
                          {row.sudah ? 'Sudah' : 'Belum'}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm tabular-nums text-slate-700 dark:text-slate-200">
                        {row.skor !== null ? `${row.skor} / 5` : <Kosong />}
                      </TableCell>
                      <TableCell>
                        <TeksSel text={row.catatan} />
                        {row.penanggungJawab && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            PJ: {row.penanggungJawab}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {canManage ? (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => setDialog({ row })}
                              aria-label={`Ubah indikator ${row.indikator}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-red-600 hover:text-red-700"
                              onClick={() => hapus(row)}
                              aria-label={`Hapus indikator ${row.indikator}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </SectionCard>
        ))
      )}

      <div className="flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50/60 p-4 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Lembar evaluasi 90 hari diisi berkala: fase 1 (hari ke-30) fokus quick wins, fase 2
          (hari ke-60) penguatan sistem, dan fase 3 (hari ke-90) budaya serta transformasi. Skor
          1–5 adalah refleksi internal program, bukan penilaian kinerja guru atau peringkat
          santri.
        </p>
      </div>

      {dialog && (
        <Evaluasi90HariDialog
          initial={dialog.row}
          defaultPeriodeMulai={dialog.defaults?.periodeMulai}
          defaultPeriodeSelesai={dialog.defaults?.periodeSelesai}
          defaultFase={dialog.defaults?.fase}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            muat();
          }}
        />
      )}
    </div>
  );
}
