import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  HeartHandshake,
  Info,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  ErrorState,
  FilterBar,
  SearchInput,
  SectionCard,
  useConfirm,
} from '@/components/layout';
import { Button } from '@/components/ui/button';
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
  EvaluasiPendampinganStatus,
  KategoriAkar,
  PendampinganSantri,
} from '@/types/kedisiplinan';
import { PendampinganDialog } from './PendampinganDialog';
import { EvaluasiPendampinganDialog } from './EvaluasiPendampinganDialog';
import {
  EVALUASI_PENDAMPINGAN_BADGE,
  EVALUASI_PENDAMPINGAN_LABEL,
  EVALUASI_PENDAMPINGAN_ORDER,
  KATEGORI_AKAR_LABEL,
  KATEGORI_AKAR_ORDER,
  formatTanggal,
  pesanErrorKedisiplinan,
} from './constants';

interface Props {
  access: KedisiplinanAccess;
  students: CachedStudent[];
}

export function PendampinganSection({ access, students }: Props) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();

  const [rows, setRows] = useState<PendampinganSantri[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');

  const [dialog, setDialog] = useState<{ row: PendampinganSantri | null } | null>(null);
  const [evaluasiRow, setEvaluasiRow] = useState<PendampinganSantri | null>(null);

  const muat = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await kedisiplinanApi.pendampingan.list({ limit: 300 }));
    } catch (err) {
      setError(pesanErrorKedisiplinan(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const tampil = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(row => {
      if (statusFilter && row.evaluasiStatus !== statusFilter) return false;
      if (kategoriFilter && row.kategoriAkar !== kategoriFilter) return false;
      if (!q) return true;
      return [row.santriNama, row.gejala, row.tindakLanjut]
        .filter(Boolean)
        .some(text => String(text).toLowerCase().includes(q));
    });
  }, [rows, search, statusFilter, kategoriFilter]);

  const adaFilter = Boolean(search.trim() || statusFilter || kategoriFilter);

  const hapus = async (row: PendampinganSantri) => {
    const ok = await confirm({
      title: 'Hapus catatan pendampingan ini?',
      description: `Catatan pendampingan ${row.santriNama} (${formatTanggal(row.tanggal)}) akan dihapus.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kedisiplinanApi.pendampingan.remove(row.id);
      setRows(prev => prev.filter(r => r.id !== row.id));
      toast({ title: 'Catatan pendampingan dihapus', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus catatan pendampingan',
        description: pesanErrorKedisiplinan(err),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Buku Catatan Pendampingan Santri"
        description="Catatan pendampingan individual: pisahkan fakta yang teramati, akar masalah hasil dialog, tindak lanjut, lalu evaluasinya."
        icon={HeartHandshake}
        actions={
          access.canWrite ? (
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              onClick={() => setDialog({ row: null })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Pendampingan
            </Button>
          ) : undefined
        }
        contentClassName="p-0 md:p-0"
      >
        <div className="border-b p-4 md:p-4">
          <FilterBar
            className="border-0 p-0 shadow-none"
            onReset={
              adaFilter
                ? () => {
                    setSearch('');
                    setStatusFilter('');
                    setKategoriFilter('');
                  }
                : undefined
            }
            actions={
              <span className="text-xs text-muted-foreground">{tampil.length} catatan</span>
            }
          >
            <SearchInput
              className="w-full sm:w-[260px]"
              value={search}
              onChange={setSearch}
              placeholder="Cari santri, gejala, tindak lanjut…"
              ariaLabel="Cari catatan pendampingan"
            />
            <Select
              value={statusFilter || 'all'}
              onValueChange={value => setStatusFilter(value === 'all' ? '' : value)}
            >
              <SelectTrigger className="h-9 w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua evaluasi</SelectItem>
                {EVALUASI_PENDAMPINGAN_ORDER.map(value => (
                  <SelectItem key={value} value={value}>
                    {EVALUASI_PENDAMPINGAN_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={kategoriFilter || 'all'}
              onValueChange={value => setKategoriFilter(value === 'all' ? '' : value)}
            >
              <SelectTrigger className="h-9 w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kategori akar</SelectItem>
                {KATEGORI_AKAR_ORDER.map(value => (
                  <SelectItem key={value} value={value}>
                    {KATEGORI_AKAR_LABEL[value as KategoriAkar]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FilterBar>
        </div>

        {error ? (
          <div className="p-5 md:p-6">
            <ErrorState
              title="Gagal memuat catatan pendampingan"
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
                  <TableHead className="min-w-[180px]">Santri</TableHead>
                  <TableHead className="min-w-[200px]">Gejala</TableHead>
                  <TableHead className="min-w-[200px]">Akar Masalah</TableHead>
                  <TableHead className="min-w-[200px]">Tindak Lanjut</TableHead>
                  <TableHead className="min-w-[160px]">Evaluasi</TableHead>
                  <TableHead className="w-[120px]">Pencatat</TableHead>
                  <TableHead className="w-[180px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      Memuat catatan pendampingan…
                    </TableCell>
                  </TableRow>
                ) : tampil.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      {adaFilter
                        ? 'Tidak ada catatan yang cocok dengan filter.'
                        : 'Belum ada catatan pendampingan.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  tampil.map(row => {
                    const canManage =
                      access.canWrite &&
                      bolehKelolaCatatanKedisiplinan(currentUser?.uid, row.pencatatUid, access);
                    const status = row.evaluasiStatus as EvaluasiPendampinganStatus;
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
                          <p
                            className="line-clamp-3 text-sm text-slate-700 dark:text-slate-200"
                            title={row.gejala}
                          >
                            {row.gejala}
                          </p>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex rounded-full border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {KATEGORI_AKAR_LABEL[row.kategoriAkar] || row.kategoriAkar}
                          </span>
                          {row.akarMasalah && (
                            <p
                              className="mt-1 line-clamp-3 text-sm text-slate-700 dark:text-slate-200"
                              title={row.akarMasalah}
                            >
                              {row.akarMasalah}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <p
                            className="line-clamp-3 text-sm text-slate-700 dark:text-slate-200"
                            title={row.tindakLanjut}
                          >
                            {row.tindakLanjut}
                          </p>
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                              EVALUASI_PENDAMPINGAN_BADGE[status] || EVALUASI_PENDAMPINGAN_BADGE.belum,
                            )}
                          >
                            {EVALUASI_PENDAMPINGAN_LABEL[status] || status}
                          </span>
                          {row.evaluasiTanggal && (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {formatTanggal(row.evaluasiTanggal)}
                            </p>
                          )}
                          {row.evaluasiCatatan && (
                            <p
                              className="mt-0.5 line-clamp-2 text-xs text-muted-foreground"
                              title={row.evaluasiCatatan}
                            >
                              {row.evaluasiCatatan}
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
                                variant="outline"
                                size="sm"
                                className="h-8 gap-1 px-2 text-xs"
                                onClick={() => setEvaluasiRow(row)}
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                Evaluasi
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setDialog({ row })}
                                aria-label={`Ubah catatan pendampingan ${row.santriNama}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-600 hover:text-red-700"
                                onClick={() => hapus(row)}
                                aria-label={`Hapus catatan pendampingan ${row.santriNama}`}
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
          Alur pendampingan: catat <strong>gejala</strong> sebagai fakta yang terlihat, gali{' '}
          <strong>akar masalah</strong> melalui dialog, tetapkan <strong>tindak lanjut</strong> yang
          konkret, lalu <strong>evaluasi</strong> setelah satu minggu. Catatan ini bersifat
          pembinaan, bukan hukuman.
        </p>
      </div>

      {dialog && (
        <PendampinganDialog
          students={students}
          initial={dialog.row}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            muat();
          }}
        />
      )}

      {evaluasiRow && (
        <EvaluasiPendampinganDialog
          row={evaluasiRow}
          onClose={() => setEvaluasiRow(null)}
          onSaved={() => {
            setEvaluasiRow(null);
            muat();
          }}
        />
      )}
    </div>
  );
}
