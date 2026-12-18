import { Fragment, useMemo, useState } from 'react';
import { CalendarRange, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import { formatTanggalId, urutkanRundownPerJam } from '@/utils/kegiatanPanitia';
import type { KegiatanRow, RundownRow } from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  rundown: RundownRow[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}

interface RundownForm {
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  agenda: string;
  pic: string;
  catatan: string;
}

const emptyForm = (tanggal: string): RundownForm => ({
  tanggal,
  waktu_mulai: '',
  waktu_selesai: '',
  agenda: '',
  pic: '',
  catatan: '',
});

const rincianAgenda = (catatan: string): string[] =>
  catatan.split('•').map(part => part.trim()).filter(Boolean);

export function RundownTab({ event, rundown, canEdit, onChanged }: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RundownRow | null>(null);
  const [form, setForm] = useState<RundownForm>(emptyForm(event.tanggal_mulai));
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<RundownRow | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, RundownRow[]>();
    for (const row of rundown) {
      const key = row.tanggal || event.tanggal_mulai;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([tanggal, items]) => ({ tanggal, items: urutkanRundownPerJam(items) }));
  }, [rundown, event.tanggal_mulai]);

  const openCreate = (tanggal?: string) => {
    setEditing(null);
    setForm(emptyForm(tanggal || event.tanggal_mulai));
    setDialogOpen(true);
  };

  const openEdit = (row: RundownRow) => {
    setEditing(row);
    setForm({
      tanggal: row.tanggal || event.tanggal_mulai,
      waktu_mulai: row.waktu_mulai || '',
      waktu_selesai: row.waktu_selesai || '',
      agenda: row.agenda,
      pic: row.pic || '',
      catatan: row.catatan || '',
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.agenda.trim()) {
      toast({ title: 'Agenda wajib diisi', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'rundown',
        {
          ...form,
          agenda: form.agenda.trim(),
          urutan: editing ? editing.urutan : rundown.filter(row => row.tanggal === form.tanggal).length + 1,
        },
        editing?.id ?? null,
      );
      setDialogOpen(false);
      await onChanged();
      toast({ title: editing ? 'Agenda diperbarui' : 'Agenda ditambahkan' });
    } catch (err) {
      toast({
        title: 'Gagal menyimpan rundown',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: RundownRow) => {
    const ok = await confirm({
      title: 'Hapus agenda ini?',
      description: `${row.waktu_mulai || ''} ${row.agenda}`.trim(),
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteChild(event.id, 'rundown', row.id);
      await onChanged();
      toast({ title: 'Agenda dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus agenda',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <SectionCard
      title="Rundown acara"
      icon={CalendarRange}
      description={`${rundown.length} agenda pada ${groups.length} hari`}
      actions={canEdit ? (
        <Button size="sm" variant="outline" onClick={() => openCreate()}>
          <Plus className="mr-1.5 h-4 w-4" /> Tambah Agenda
        </Button>
      ) : undefined}
    >
      {rundown.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada rundown.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[140px]">Waktu</TableHead>
                <TableHead className="min-w-[240px]">Agenda</TableHead>
                <TableHead>PIC</TableHead>
                <TableHead className="w-[110px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map(group => (
                <Fragment key={group.tanggal}>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableCell colSpan={4} className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {formatTanggalId(group.tanggal)}
                      <span className="ml-2 font-normal normal-case">{group.items.length} agenda</span>
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="ml-3 h-6 px-2 text-xs"
                          onClick={() => openCreate(group.tanggal)}
                        >
                          <Plus className="mr-1 h-3 w-3" /> Agenda
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                  {group.items.map(row => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">
                        {row.waktu_mulai || '—'}
                        {row.waktu_selesai ? ` – ${row.waktu_selesai}` : ''}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900 dark:text-slate-100">{row.agenda}</div>
                        {row.catatan && (
                          <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                            {rincianAgenda(row.catatan).join(' · ')}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.pic || '—'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {row.catatan && (
                            <Button variant="ghost" size="icon" title="Lihat rincian" onClick={() => setDetail(row)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          {canEdit && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Ubah agenda"
                                onClick={() => openEdit(row)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" title="Hapus agenda" onClick={() => void handleDelete(row)}>
                                <Trash2 className="h-4 w-4 text-rose-600" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Ubah Agenda' : 'Tambah Agenda'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="rdn-agenda">Agenda</Label>
              <Input
                id="rdn-agenda"
                value={form.agenda}
                onChange={event => setForm(prev => ({ ...prev, agenda: event.target.value }))}
                placeholder="Materi 1: Kepengasuhan Nabi"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rdn-tanggal">Tanggal</Label>
                <Input
                  id="rdn-tanggal"
                  type="date"
                  value={form.tanggal}
                  onChange={event => setForm(prev => ({ ...prev, tanggal: event.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rdn-mulai">Mulai</Label>
                <Input
                  id="rdn-mulai"
                  value={form.waktu_mulai}
                  onChange={event => setForm(prev => ({ ...prev, waktu_mulai: event.target.value }))}
                  placeholder="07.30"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rdn-selesai">Selesai</Label>
                <Input
                  id="rdn-selesai"
                  value={form.waktu_selesai}
                  onChange={event => setForm(prev => ({ ...prev, waktu_selesai: event.target.value }))}
                  placeholder="09.00"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rdn-pic">PIC / pemateri</Label>
              <Input
                id="rdn-pic"
                value={form.pic}
                onChange={event => setForm(prev => ({ ...prev, pic: event.target.value }))}
                placeholder="Ustadz Arifin Siregar"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rdn-catatan">Rincian / catatan</Label>
              <Textarea
                id="rdn-catatan"
                value={form.catatan}
                onChange={event => setForm(prev => ({ ...prev, catatan: event.target.value }))}
                rows={4}
                placeholder="Uraian materi atau catatan pelaksanaan."
              />
              <p className="text-xs text-muted-foreground">Pisahkan uraian dengan tanda • agar tampil sebagai daftar.</p>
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

      <Dialog open={Boolean(detail)} onOpenChange={open => { if (!open) setDetail(null); }}>
        <DialogContent className="w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detail?.agenda}</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="info">{formatTanggalId(detail.tanggal)}</StatusBadge>
                {detail.waktu_mulai && (
                  <StatusBadge tone="neutral">
                    {detail.waktu_mulai}{detail.waktu_selesai ? ` – ${detail.waktu_selesai}` : ''}
                  </StatusBadge>
                )}
                {detail.pic && <span className="text-muted-foreground">{detail.pic}</span>}
              </div>
              {detail.catatan ? (
                <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                  {rincianAgenda(detail.catatan).map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Tidak ada rincian.</p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
