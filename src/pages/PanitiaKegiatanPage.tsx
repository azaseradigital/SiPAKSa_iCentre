import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader, PageShell, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { KegiatanFormDialog } from '@/components/kegiatan/KegiatanFormDialog';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import { formatRentangTanggal } from '@/utils/kegiatanPanitia';
import type { KegiatanAkses, KegiatanRow, KegiatanStatus } from '@/types/kegiatanPanitia';

const STATUS_TONE: Record<KegiatanStatus, 'warning' | 'info' | 'success' | 'danger'> = {
  persiapan: 'warning',
  berjalan: 'info',
  selesai: 'success',
  batal: 'danger',
};

const STATUS_LABEL: Record<KegiatanStatus, string> = {
  persiapan: 'Persiapan',
  berjalan: 'Berjalan',
  selesai: 'Selesai',
  batal: 'Batal',
};

export default function PanitiaKegiatanPage() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { toast } = useToast();

  const [items, setItems] = useState<KegiatanRow[]>([]);
  const [access, setAccess] = useState<KegiatanAkses>({ canCreate: false, canEdit: false, canAbsen: false, finance: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<KegiatanRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await kegiatanPanitiaApi.list();
      setItems(data.items);
      setAccess(data.access);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar kegiatan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = async (item: KegiatanRow) => {
    const ok = await confirm({
      title: `Hapus "${item.nama}"?`,
      description: 'Seluruh tugas, peserta, rundown, absensi, dan sertifikat acara ini ikut terhapus.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteEvent(item.id);
      setItems(prev => prev.filter(row => row.id !== item.id));
      toast({ title: 'Kegiatan dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus kegiatan',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <PageShell>
      <PageHeader
        icon={CalendarDays}
        eyebrow="Kegiatan & Acara"
        title="Panitia Kegiatan"
        description="Kelola persiapan acara: tugas bertenggat, peserta, rundown, absensi harian, dan sertifikat."
        actions={access.canCreate ? (
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" />
            Kegiatan Baru
          </Button>
        ) : undefined}
      />

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-muted-foreground">Memuat kegiatan...</div>
        ) : error ? (
          <div className="space-y-3 p-10 text-center">
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
            <Button variant="outline" size="sm" onClick={() => void load()}>Coba lagi</Button>
          </div>
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">Belum ada kegiatan.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Acara</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Ketua</TableHead>
                  <TableHead className="w-[180px]">Progres tugas</TableHead>
                  <TableHead className="text-center">Peserta</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[92px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map(item => {
                  const total = item.tugas_total ?? 0;
                  const done = item.tugas_selesai ?? 0;
                  const persen = total === 0 ? 0 : Math.round((done / total) * 100);
                  return (
                    <TableRow
                      key={item.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/kegiatan-panitia/${item.id}`)}
                    >
                      <TableCell>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{item.nama}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.kategori}{item.lokasi ? ` · ${item.lokasi}` : ''}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {formatRentangTanggal(item.tanggal_mulai, item.tanggal_selesai)}
                      </TableCell>
                      <TableCell className="text-sm">{item.ketua_nama || '—'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${persen}%` }} />
                          </div>
                          <span className="text-xs text-muted-foreground">{done}/{total}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        {item.peserta_hadir ?? 0}/{item.peserta_total ?? 0}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={STATUS_TONE[item.status]}>
                          {STATUS_LABEL[item.status] || item.status}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {access.canCreate && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Ubah kegiatan"
                              onClick={event => {
                                event.stopPropagation();
                                setEditing(item);
                                setFormOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {access.canCreate && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Hapus kegiatan"
                              onClick={event => {
                                event.stopPropagation();
                                void handleDelete(item);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-rose-600" />
                            </Button>
                          )}
                          <ChevronRight className="mt-2 h-4 w-4 text-muted-foreground" />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <KegiatanFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        onSaved={id => {
          if (editing) void load();
          else navigate(`/kegiatan-panitia/${id}`);
        }}
      />
    </PageShell>
  );
}
