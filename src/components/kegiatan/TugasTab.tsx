import { Fragment, useEffect, useMemo, useState } from 'react';
import { ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  TUGAS_STATUS_LABEL,
  formatTanggalPendek,
  hitungProgresTugas,
  isTugasTerlambat,
  kelompokkanTugas,
  todayWibIso,
} from '@/utils/kegiatanPanitia';
import type { KegiatanRow, TugasRow, TugasStatus } from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  tugas: TugasRow[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}

interface TugasForm {
  kelompok: string;
  judul: string;
  pic: string;
  tenggat: string;
  status: TugasStatus;
  catatan: string;
}

const EMPTY: TugasForm = {
  kelompok: 'Umum',
  judul: '',
  pic: '',
  tenggat: '',
  status: 'belum',
  catatan: '',
};

export function TugasTab({ event, tugas, canEdit, onChanged }: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TugasRow | null>(null);
  const [form, setForm] = useState<TugasForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const today = todayWibIso();
  const progres = hitungProgresTugas(tugas, today);
  const groups = useMemo(() => kelompokkanTugas(tugas), [tugas]);

  useEffect(() => {
    if (!dialogOpen) return;
    setForm(editing ? {
      kelompok: editing.kelompok || 'Umum',
      judul: editing.judul,
      pic: editing.pic || '',
      tenggat: editing.tenggat || '',
      status: editing.status,
      catatan: editing.catatan || '',
    } : EMPTY);
  }, [dialogOpen, editing]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.judul.trim()) {
      toast({ title: 'Judul tugas wajib diisi', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'tugas',
        {
          ...form,
          judul: form.judul.trim(),
          kelompok: form.kelompok.trim() || 'Umum',
          urutan: editing ? editing.urutan : tugas.length + 1,
        },
        editing?.id ?? null,
      );
      setDialogOpen(false);
      await onChanged();
      toast({ title: editing ? 'Tugas diperbarui' : 'Tugas ditambahkan' });
    } catch (err) {
      toast({
        title: 'Gagal menyimpan tugas',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (row: TugasRow, status: TugasStatus) => {
    if (row.status === status) return;
    setBusyId(row.id);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'tugas',
        {
          kelompok: row.kelompok,
          judul: row.judul,
          pic: row.pic,
          tenggat: row.tenggat,
          status,
          catatan: row.catatan,
          urutan: row.urutan,
        },
        row.id,
      );
      await onChanged();
      toast({ title: `Status: ${TUGAS_STATUS_LABEL[status]}` });
    } catch (err) {
      toast({
        title: 'Gagal mengubah status',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (row: TugasRow) => {
    const ok = await confirm({
      title: 'Hapus tugas ini?',
      description: row.judul,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteChild(event.id, 'tugas', row.id);
      await onChanged();
      toast({ title: 'Tugas dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus tugas',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <SectionCard
      title="Daftar tugas kepanitiaan"
      icon={ListChecks}
      description={`${progres.selesai} selesai · ${progres.proses} proses · ${progres.belum} belum${progres.terlambat ? ` · ${progres.terlambat} terlambat` : ''}`}
      actions={canEdit ? (
        <Button size="sm" variant="outline" onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" /> Tambah Tugas
        </Button>
      ) : undefined}
    >
      {tugas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada tugas.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[240px]">Tugas</TableHead>
                <TableHead>PIC</TableHead>
                <TableHead className="w-[140px]">Tenggat</TableHead>
                <TableHead className="w-[130px]">Status</TableHead>
                {canEdit && <TableHead className="w-[80px] text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map(group => {
                const groupProgres = hitungProgresTugas(group.items, today);
                return (
                  <Fragment key={group.kelompok}>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableCell colSpan={canEdit ? 5 : 4} className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {group.kelompok}
                        <span className="ml-2 font-normal normal-case">
                          {groupProgres.selesai}/{groupProgres.total}
                        </span>
                      </TableCell>
                    </TableRow>
                    {group.items.map(row => {
                      const overdue = isTugasTerlambat(row.tenggat, row.status, today);
                      return (
                        <TableRow key={row.id}>
                          <TableCell>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{row.judul}</div>
                            {row.catatan && (
                              <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{row.catatan}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{row.pic || '—'}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">
                            {row.tenggat ? formatTanggalPendek(row.tenggat) : '—'}
                            {overdue && (
                              <StatusBadge tone="danger" className="ml-2">Terlambat</StatusBadge>
                            )}
                          </TableCell>
                          <TableCell>
                            {canEdit ? (
                              <Select
                                value={row.status}
                                onValueChange={value => void handleStatus(row, value as TugasStatus)}
                                disabled={busyId === row.id}
                              >
                                <SelectTrigger className="h-8 w-[118px] text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="belum">Belum</SelectItem>
                                  <SelectItem value="proses">Proses</SelectItem>
                                  <SelectItem value="selesai">Selesai</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <StatusBadge
                                tone={row.status === 'selesai' ? 'success' : row.status === 'proses' ? 'info' : 'neutral'}
                              >
                                {TUGAS_STATUS_LABEL[row.status]}
                              </StatusBadge>
                            )}
                          </TableCell>
                          {canEdit && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Ubah tugas"
                                  onClick={() => { setEditing(row); setDialogOpen(true); }}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" title="Hapus tugas" onClick={() => void handleDelete(row)}>
                                  <Trash2 className="h-4 w-4 text-rose-600" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Ubah Tugas' : 'Tambah Tugas'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tgs-judul">Judul tugas</Label>
              <Input
                id="tgs-judul"
                value={form.judul}
                onChange={event => setForm(prev => ({ ...prev, judul: event.target.value }))}
                placeholder="Susun daftar peserta yang dikonfirmasi"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tgs-kelompok">Kelompok</Label>
                <Input
                  id="tgs-kelompok"
                  value={form.kelompok}
                  onChange={event => setForm(prev => ({ ...prev, kelompok: event.target.value }))}
                  placeholder="Kepesertaan"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tgs-pic">PIC</Label>
                <Input
                  id="tgs-pic"
                  value={form.pic}
                  onChange={event => setForm(prev => ({ ...prev, pic: event.target.value }))}
                  placeholder="Nama penanggung jawab"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tgs-tenggat">Tenggat</Label>
                <Input
                  id="tgs-tenggat"
                  type="date"
                  value={form.tenggat}
                  onChange={event => setForm(prev => ({ ...prev, tenggat: event.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tgs-status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={value => setForm(prev => ({ ...prev, status: value as TugasStatus }))}
                >
                  <SelectTrigger id="tgs-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="belum">Belum</SelectItem>
                    <SelectItem value="proses">Proses</SelectItem>
                    <SelectItem value="selesai">Selesai</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tgs-catatan">Catatan</Label>
              <Textarea
                id="tgs-catatan"
                value={form.catatan}
                onChange={event => setForm(prev => ({ ...prev, catatan: event.target.value }))}
                rows={3}
                placeholder="Rincian atau tautan dokumen bila perlu."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Batal</Button>
            <Button onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
