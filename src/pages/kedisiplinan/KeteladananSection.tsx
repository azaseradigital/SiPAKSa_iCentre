import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { GraduationCap, Info, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { ErrorState, FilterBar, SectionCard, useConfirm } from '@/components/layout';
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
import { cn, formatInstitution } from '@/lib/utils';
import { kedisiplinanApi } from '@/services/kedisiplinanApi';
import type { KedisiplinanAccess } from '@/lib/kedisiplinanAccess';
import { bolehKelolaCatatanKedisiplinan } from '@/lib/kedisiplinanAccess';
import type { KeteladananGuru } from '@/types/kedisiplinan';
import { KeteladananDialog } from './KeteladananDialog';
import {
  KETELADANAN_INDIKATOR_LABEL,
  KETELADANAN_NILAI_BADGE,
  KETELADANAN_NILAI_LABEL,
  KETELADANAN_SUMBER_LABEL,
  LEMBAGA_SEMUA_LABEL,
  currentPeriodLocal,
  formatPeriodeLabel,
  formatTanggal,
  pesanErrorKedisiplinan,
} from './constants';

interface Props {
  access: KedisiplinanAccess;
}

const URUTAN_LEMBAGA = ['TKTA', 'MTA', 'SDITA', 'SMPITA', 'SMAITA'];

export function KeteladananSection({ access }: Props) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { staffList } = useAuthorizedStaff();
  const canSeeTkta = useCanSeeTkta();

  const [periode, setPeriode] = useState(currentPeriodLocal());
  const [lembagaFilter, setLembagaFilter] = useState('');

  const [rows, setRows] = useState<KeteladananGuru[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState<{ row: KeteladananGuru | null } | null>(null);

  const lembagaOptions = useMemo(() => {
    const set = new Set<string>();
    if (canSeeTkta) set.add('TKTA');
    for (const s of staffList) {
      const lem = formatInstitution(s.institution || s.assignedLembaga || s.dutyLocation || '');
      if (!lem) continue;
      if (!canSeeTkta && lem === 'TKTA') continue;
      set.add(lem);
    }
    return Array.from(set).sort((a, b) => {
      const ia = URUTAN_LEMBAGA.indexOf(a);
      const ib = URUTAN_LEMBAGA.indexOf(b);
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
      setRows(
        await kedisiplinanApi.keteladanan.list({
          periode,
          lembaga: lembagaFilter || undefined,
          limit: 200,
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

  const hapus = async (row: KeteladananGuru) => {
    const ok = await confirm({
      title: 'Hapus catatan keteladanan ini?',
      description: `Catatan keteladanan ${row.namaGuru} (${formatTanggal(row.tanggal)}) akan dihapus.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kedisiplinanApi.keteladanan.remove(row.id);
      setRows(prev => prev.filter(r => r.id !== row.id));
      toast({ title: 'Catatan keteladanan dihapus', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus catatan keteladanan',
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
            <Label htmlFor="ktl-periode" className="text-xs text-muted-foreground">
              Periode
            </Label>
            <Input
              id="ktl-periode"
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
        title="Keteladanan Guru (Uswah)"
        description={`Catatan keteladanan yang teramati pada periode ${formatPeriodeLabel(periode)}.`}
        icon={GraduationCap}
        actions={
          access.canWrite ? (
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              onClick={() => setDialog({ row: null })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Catatan
            </Button>
          ) : undefined
        }
        contentClassName="p-0 md:p-0"
      >
        {error ? (
          <div className="p-5 md:p-6">
            <ErrorState
              title="Gagal memuat catatan keteladanan"
              description={error}
              onRetry={muat}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[110px]">Tanggal</TableHead>
                  <TableHead className="min-w-[180px]">Guru</TableHead>
                  <TableHead className="min-w-[190px]">Indikator</TableHead>
                  <TableHead className="w-[110px]">Nilai</TableHead>
                  <TableHead className="w-[150px]">Sumber</TableHead>
                  <TableHead className="min-w-[200px]">Catatan</TableHead>
                  <TableHead className="w-[120px]">Pencatat</TableHead>
                  <TableHead className="w-[90px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      Memuat catatan keteladanan…
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      Belum ada catatan keteladanan pada periode ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map(row => {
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
                            {row.namaGuru}
                          </p>
                          {(row.jabatan || row.lembaga) && (
                            <p className="text-xs text-muted-foreground">
                              {[row.jabatan, row.lembaga].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-slate-700 dark:text-slate-200">
                            {KETELADANAN_INDIKATOR_LABEL[row.indikatorKey] || row.indikatorKey}
                          </p>
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                              KETELADANAN_NILAI_BADGE[row.nilai] ||
                                KETELADANAN_NILAI_BADGE.belum,
                            )}
                          >
                            {KETELADANAN_NILAI_LABEL[row.nilai] || row.nilai}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm text-slate-700 dark:text-slate-200">
                          {KETELADANAN_SUMBER_LABEL[row.sumber] || row.sumber}
                        </TableCell>
                        <TableCell>
                          {row.catatan ? (
                            <p
                              className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200"
                              title={row.catatan}
                            >
                              {row.catatan}
                            </p>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                          {row.tindakLanjut && (
                            <p
                              className="mt-0.5 line-clamp-1 text-xs text-muted-foreground"
                              title={row.tindakLanjut}
                            >
                              Tindak lanjut: {row.tindakLanjut}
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
                                onClick={() => setDialog({ row })}
                                aria-label={`Ubah catatan keteladanan ${row.namaGuru}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-600 hover:text-red-700"
                                onClick={() => hapus(row)}
                                aria-label={`Hapus catatan keteladanan ${row.namaGuru}`}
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
          Uswah dicatat sebagai bahan pembinaan dan apresiasi, bukan penilaian kinerja bernomor
          atau peringkat. Pengamatan pimpinan, koordinator, dan rekan dicatat untuk guru yang
          bersangkutan; penilaian diri sendiri hanya untuk akun Anda sendiri.
        </p>
      </div>

      {dialog && (
        <KeteladananDialog
          staff={staffList}
          initial={dialog.row}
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
