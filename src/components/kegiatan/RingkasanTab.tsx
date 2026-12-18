import { Fragment, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarRange, DollarSign, Download, FileText, Mail, Pencil, Plus, Trash2, Users,
} from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  formatRentangTanggal,
  hitungProgresTugas,
  kelompokkanAnggota,
  kelompokkanTugas,
  todayWibIso,
} from '@/utils/kegiatanPanitia';
import { buatPdfSusunanPanitia, namaBerkasSusunanPanitia } from '@/utils/susunanPanitiaPdf';
import type {
  AnggotaRow,
  KegiatanRow,
  PesertaRow,
  TugasRow,
} from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  tugas: TugasRow[];
  peserta: PesertaRow[];
  anggota: AnggotaRow[];
  canEdit: boolean;
  finance: boolean;
  onChanged: () => Promise<void> | void;
}

interface AnggotaForm {
  nama: string;
  peran: string;
  lembaga: string;
  user_email: string;
  user_uid: string;
}

const EMPTY_ANGGOTA: AnggotaForm = { nama: '', peran: '', lembaga: '', user_email: '', user_uid: '' };

export function RingkasanTab({ event, tugas, peserta, anggota, canEdit, finance, onChanged }: Props) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AnggotaRow | null>(null);
  const [form, setForm] = useState<AnggotaForm>(EMPTY_ANGGOTA);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dialogOpen) return;
    setForm(editing ? {
      nama: editing.nama,
      peran: editing.peran || '',
      lembaga: editing.lembaga || '',
      user_email: editing.user_email || '',
      user_uid: editing.user_uid || '',
    } : EMPTY_ANGGOTA);
  }, [dialogOpen, editing]);

  const totalKehadiran = hitungProgresTugas(tugas, todayWibIso());
  const kelompokAnggota = kelompokkanAnggota(anggota);

  const handleSave = async () => {
    if (!form.nama.trim()) {
      toast({ title: 'Nama panitia wajib diisi', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'anggota',
        { ...form, urutan: editing ? editing.urutan : anggota.length + 1 },
        editing?.id ?? null,
      );
      setDialogOpen(false);
      await onChanged();
      toast({ title: editing ? 'Data panitia diperbarui' : 'Panitia ditambahkan' });
    } catch (err) {
      toast({
        title: 'Gagal menyimpan panitia',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: AnggotaRow) => {
    const ok = await confirm({
      title: `Hapus ${item.nama} dari panitia?`,
      description: 'Jika akunnya ditautkan, ia tidak lagi bisa mengubah data acara ini.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteChild(event.id, 'anggota', item.id);
      await onChanged();
      toast({ title: 'Panitia dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus panitia',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  const handleUnduhSusunan = () => {
    if (anggota.length === 0) {
      toast({ title: 'Belum ada panitia untuk diunduh', variant: 'destructive' });
      return;
    }
    try {
      const pdf = buatPdfSusunanPanitia({ event, anggota });
      pdf.save(namaBerkasSusunanPanitia(event.id));
      toast({
        title: 'Susunan panitia diunduh',
        description: `${anggota.length} panitia · ${pdf.getNumberOfPages()} halaman A4.`,
      });
    } catch (err) {
      toast({
        title: 'Gagal mengunduh susunan panitia',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <SectionCard title="Informasi acara" icon={CalendarRange}>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Tanggal</dt>
              <dd className="mt-0.5 font-medium">{formatRentangTanggal(event.tanggal_mulai, event.tanggal_selesai)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Lokasi</dt>
              <dd className="mt-0.5 font-medium">{event.lokasi || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Ketua pelaksana</dt>
              <dd className="mt-0.5 font-medium">{event.ketua_nama || 'Belum diisi'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Kode sertifikat</dt>
              <dd className="mt-0.5 font-mono text-xs">{event.kode_sertifikat || 'SERT'}</dd>
            </div>
            {event.catatan && (
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Catatan</dt>
                <dd className="mt-0.5 whitespace-pre-line text-muted-foreground">{event.catatan}</dd>
              </div>
            )}
          </dl>
        </SectionCard>

        <SectionCard
          title="Progres persiapan"
          description={`${totalKehadiran.selesai} dari ${totalKehadiran.total} tugas selesai${totalKehadiran.terlambat ? ` · ${totalKehadiran.terlambat} terlambat` : ''}`}
        >
          {tugas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada tugas.</p>
          ) : (
            <div className="space-y-4">
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${totalKehadiran.persen}%` }} />
              </div>
              <div className="space-y-3">
                {kelompokkanTugas(tugas).map(group => {
                  const progres = hitungProgresTugas(group.items, todayWibIso());
                  return (
                    <div key={group.kelompok}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-200">{group.kelompok}</span>
                        <span className="text-muted-foreground">{progres.selesai}/{progres.total}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${progres.persen}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Panitia & akses"
          icon={Users}
          description="Tautkan email akun agar panitia bisa mengubah data acara ini tanpa menjadi admin. Unduh PDF memuat nama, peran, dan lembaga saja."
          actions={(
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleUnduhSusunan}
                disabled={anggota.length === 0}
                title="Unduh susunan panitia sebagai PDF A4 untuk dibagikan"
              >
                <Download className="mr-1.5 h-4 w-4" /> Unduh PDF
              </Button>
              {canEdit && (
                <Button size="sm" variant="outline" onClick={() => { setEditing(null); setDialogOpen(true); }}>
                  <Plus className="mr-1.5 h-4 w-4" /> Tambah
                </Button>
              )}
            </div>
          )}
        >
          {anggota.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada panitia terdaftar.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead>Peran</TableHead>
                    <TableHead>Akun tertaut</TableHead>
                    {canEdit && <TableHead className="w-[80px] text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {kelompokAnggota.map(group => (
                    <Fragment key={group.kelompok}>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableCell colSpan={canEdit ? 4 : 3} className="py-1.5">
                          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {group.kelompok} · {group.items.length} orang
                          </span>
                        </TableCell>
                      </TableRow>
                      {group.items.map(item => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.nama}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{item.peran || '—'}</TableCell>
                          <TableCell className="text-xs">
                            {item.user_email || item.user_uid || (
                              <span className="text-muted-foreground">Belum ditautkan</span>
                            )}
                          </TableCell>
                          {canEdit && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Ubah"
                                  onClick={() => { setEditing(item); setDialogOpen(true); }}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" title="Hapus" onClick={() => void handleDelete(item)}>
                                  <Trash2 className="h-4 w-4 text-rose-600" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="space-y-6">
        <SectionCard title="Ringkasan cepat">
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Peserta</span>
              <StatusBadge tone="info">{peserta.length} orang</StatusBadge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Sudah konfirmasi hadir</span>
              <StatusBadge tone="success">
                {peserta.filter(row => row.status_konfirmasi === 'hadir').length} orang
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Panitia terdaftar</span>
              <StatusBadge tone="neutral">{anggota.length} orang</StatusBadge>
            </div>
          </div>
        </SectionCard>

        {finance && (
          <SectionCard title="Tautan cepat" description="Dokumen pendukung tetap dikelola di modulnya masing-masing.">
            <div className="flex flex-col gap-2">
              <Button variant="outline" className="justify-start" onClick={() => navigate('/rab')}>
                <DollarSign className="mr-2 h-4 w-4" /> Rencana Anggaran (RAB)
              </Button>
              <Button variant="outline" className="justify-start" onClick={() => navigate('/memos')}>
                <Mail className="mr-2 h-4 w-4" /> Surat Memo Internal
              </Button>
              <Button variant="outline" className="justify-start" onClick={() => navigate('/surat-yayasan')}>
                <FileText className="mr-2 h-4 w-4" /> Surat untuk Yayasan
              </Button>
            </div>
          </SectionCard>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Ubah Panitia' : 'Tambah Panitia'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pnt-nama">Nama</Label>
              <Input
                id="pnt-nama"
                value={form.nama}
                onChange={event => setForm(prev => ({ ...prev, nama: event.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pnt-peran">Peran</Label>
                <Input
                  id="pnt-peran"
                  value={form.peran}
                  onChange={event => setForm(prev => ({ ...prev, peran: event.target.value }))}
                  placeholder="Koordinator acara"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pnt-lembaga">Lembaga</Label>
                <Input
                  id="pnt-lembaga"
                  value={form.lembaga}
                  onChange={event => setForm(prev => ({ ...prev, lembaga: event.target.value }))}
                  placeholder="MTA / PPAK"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pnt-email">Email akun</Label>
              <Input
                id="pnt-email"
                type="email"
                value={form.user_email}
                onChange={event => setForm(prev => ({ ...prev, user_email: event.target.value }))}
                placeholder="nama@icentresmart.my.id"
              />
              <p className="text-xs text-muted-foreground">
                Email akun yang boleh mengubah data acara ini. Boleh dikosongkan.
              </p>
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
    </div>
  );
}
