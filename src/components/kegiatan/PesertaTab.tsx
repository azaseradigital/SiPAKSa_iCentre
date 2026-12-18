import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownAZ, ArrowUpAZ, Link2, Pencil, Plus, QrCode, Search, Trash2, UserCog, UserPlus, Users,
} from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { KartuPesertaDialog } from '@/components/kegiatan/KartuPesertaDialog';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  KONFIRMASI_LABEL,
  payloadPanitiaDariPeserta,
  petaJenisKelaminPeserta,
  rekapJenisKelaminPeserta,
  rekapKonfirmasi,
  urutkanPesertaPerNama,
} from '@/utils/kegiatanPanitia';
import type { ArahUrutNama } from '@/utils/kegiatanPanitia';
import {
  kodePesertaAcara,
  petaKodePendaftaran,
  saranTautanPanitia,
} from '@/utils/kartuPesertaAnggota';
import type {
  AnggotaRow,
  JenisKelamin,
  KegiatanRow,
  KonfirmasiStatus,
  PendaftaranRow,
  PesertaRow,
  RuangRow,
} from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  peserta: PesertaRow[];
  pendaftaran?: PendaftaranRow[];
  ruang?: RuangRow[];
  anggota?: AnggotaRow[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}

interface PesertaForm {
  nama: string;
  lembaga: string;
  unit: string;
  kontak: string;
  status_konfirmasi: KonfirmasiStatus;
  catatan: string;
}

const EMPTY: PesertaForm = {
  nama: '',
  lembaga: '',
  unit: '',
  kontak: '',
  status_konfirmasi: 'belum',
  catatan: '',
};

const KONFIRMASI_TONE: Record<KonfirmasiStatus, 'neutral' | 'success' | 'info' | 'danger'> = {
  belum: 'neutral',
  hadir: 'success',
  izin: 'info',
  tidak_hadir: 'danger',
};

export function PesertaTab({ event, peserta, pendaftaran = [], ruang = [], anggota = [], canEdit, onChanged }: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState<'semua' | JenisKelamin>('semua');
  const [arahNama, setArahNama] = useState<ArahUrutNama>('asc');
  const [tampilPanitia, setTampilPanitia] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [kartuOpen, setKartuOpen] = useState(false);
  const [editing, setEditing] = useState<PesertaRow | null>(null);
  const [form, setForm] = useState<PesertaForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const [tautanOpen, setTautanOpen] = useState(false);
  const [tautanPeserta, setTautanPeserta] = useState<PesertaRow | null>(null);
  const [tautanAnggotaId, setTautanAnggotaId] = useState('');
  const [tautanSaving, setTautanSaving] = useState(false);
  const [tautanBulkSaving, setTautanBulkSaving] = useState(false);
  const [buatPeran, setBuatPeran] = useState('Panitia');
  const [buatLembaga, setBuatLembaga] = useState('');
  const [buatSaving, setBuatSaving] = useState(false);

  const rekap = rekapKonfirmasi(peserta);
  const rekapJenis = useMemo(
    () => rekapJenisKelaminPeserta(peserta, pendaftaran),
    [peserta, pendaftaran],
  );
  const jenisByPeserta = useMemo(
    () => petaJenisKelaminPeserta(pendaftaran),
    [pendaftaran],
  );
  const adaDataJenis = rekapJenis.akhwat + rekapJenis.ikhwan > 0;

  const panitiaByPeserta = useMemo(() => {
    const map = new Map<string, AnggotaRow>();
    for (const row of anggota) {
      const pesertaId = (row.peserta_id || '').trim();
      if (pesertaId && !map.has(pesertaId)) map.set(pesertaId, row);
    }
    return map;
  }, [anggota]);

  const tautanTertaut = tautanPeserta ? panitiaByPeserta.get(tautanPeserta.id) : undefined;
  const targetTautanId = tautanAnggotaId === '__none' ? '' : tautanAnggotaId;
  const tautanBerubah = tautanTertaut
    ? tautanTertaut.id !== targetTautanId
    : Boolean(targetTautanId);
  const labelSimpanTautan = !tautanBerubah
    ? 'Simpan'
    : !targetTautanId
      ? 'Lepas dari panitia'
      : tautanTertaut ? 'Simpan tautan' : 'Jadikan panitia';

  const saranTautan = useMemo(
    () => saranTautanPanitia(peserta, anggota),
    [peserta, anggota],
  );

  const kodeByPeserta = useMemo(() => petaKodePendaftaran(pendaftaran), [pendaftaran]);
  const ruangById = useMemo(() => new Map(ruang.map(row => [row.id, row])), [ruang]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const hasil = peserta.filter(row => {
      if (!tampilPanitia && panitiaByPeserta.has(row.id)) return false;
      if (filterJenis !== 'semua' && jenisByPeserta.get(row.id) !== filterJenis) return false;
      if (!needle) return true;
      return [row.nama, row.lembaga, row.unit, row.kontak]
        .some(value => (value || '').toLowerCase().includes(needle));
    });
    return urutkanPesertaPerNama(hasil, arahNama);
  }, [peserta, search, filterJenis, jenisByPeserta, arahNama, tampilPanitia, panitiaByPeserta]);

  useEffect(() => {
    if (!dialogOpen) return;
    setForm(editing ? {
      nama: editing.nama,
      lembaga: editing.lembaga || '',
      unit: editing.unit || '',
      kontak: editing.kontak || '',
      status_konfirmasi: editing.status_konfirmasi,
      catatan: editing.catatan || '',
    } : EMPTY);
  }, [dialogOpen, editing]);

  const handleSave = async () => {
    if (!form.nama.trim()) {
      toast({ title: 'Nama peserta wajib diisi', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'peserta',
        {
          ...form,
          nama: form.nama.trim(),
          urutan: editing ? editing.urutan : peserta.length + 1,
        },
        editing?.id ?? null,
      );
      setDialogOpen(false);
      await onChanged();
      toast({ title: editing ? 'Data peserta diperbarui' : 'Peserta ditambahkan' });
    } catch (err) {
      toast({
        title: 'Gagal menyimpan peserta',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleKonfirmasi = async (row: PesertaRow, status: KonfirmasiStatus) => {
    if (row.status_konfirmasi === status) return;
    setBusyId(row.id);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'peserta',
        {
          nama: row.nama,
          lembaga: row.lembaga,
          unit: row.unit,
          kontak: row.kontak,
          status_konfirmasi: status,
          catatan: row.catatan,
          urutan: row.urutan,
        },
        row.id,
      );
      await onChanged();
      toast({ title: `${row.nama}: ${KONFIRMASI_LABEL[status]}` });
    } catch (err) {
      toast({
        title: 'Gagal mengubah konfirmasi',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (row: PesertaRow) => {
    const ok = await confirm({
      title: `Hapus ${row.nama} dari peserta?`,
      description: 'Absensi dan data terkait peserta ini ikut dihapus.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteChild(event.id, 'peserta', row.id);
      await onChanged();
      toast({ title: 'Peserta dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus peserta',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  const bukaTautan = (row: PesertaRow) => {
    setTautanPeserta(row);
    setBuatPeran('Panitia');
    setBuatLembaga(row.lembaga || '');
    const sekarang = panitiaByPeserta.get(row.id);
    if (sekarang) {
      setTautanAnggotaId(sekarang.id);
    } else {
      const saran = saranTautan.find(pair => pair.peserta.id === row.id);
      setTautanAnggotaId(saran?.anggota.id ?? '__none');
    }
    setTautanOpen(true);
  };

  const payloadAnggota = (row: AnggotaRow, pesertaId: string) => ({
    nama: row.nama,
    peran: row.peran,
    lembaga: row.lembaga,
    user_uid: row.user_uid,
    user_email: row.user_email,
    urutan: row.urutan,
    peserta_id: pesertaId,
  });

  const simpanTautan = async () => {
    if (!tautanPeserta) return;
    const targetId = tautanAnggotaId === '__none' ? '' : tautanAnggotaId;
    const sekarang = panitiaByPeserta.get(tautanPeserta.id);
    setTautanSaving(true);
    try {
      if (sekarang && sekarang.id !== targetId) {
        await kegiatanPanitiaApi.saveChild(event.id, 'anggota', payloadAnggota(sekarang, ''), sekarang.id);
      }
      if (targetId) {
        const target = anggota.find(row => row.id === targetId);
        if (!target) throw new Error('Data panitia tidak ditemukan.');
        await kegiatanPanitiaApi.saveChild(event.id, 'anggota', payloadAnggota(target, tautanPeserta.id), target.id);
      }
      setTautanOpen(false);
      await onChanged();
      toast({
        title: targetId
          ? sekarang
            ? `${tautanPeserta.nama} ditautkan ke panitia`
            : `${tautanPeserta.nama} dijadikan panitia`
          : `${tautanPeserta.nama} dilepas dari panitia`,
      });
    } catch (err) {
      toast({
        title: 'Gagal menyimpan tautan panitia',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setTautanSaving(false);
    }
  };

  const tautkanSaran = async () => {
    if (saranTautan.length === 0) return;
    const contoh = saranTautan
      .slice(0, 4)
      .map(pair => `${pair.peserta.nama} ↔ ${pair.anggota.nama}`)
      .join('; ');
    const sisa = saranTautan.length > 4 ? ` dan ${saranTautan.length - 4} lainnya` : '';
    const ok = await confirm({
      title: `Tautkan ${saranTautan.length} panitia ke peserta?`,
      description: `Kartu peserta tidak dicetak ganda untuk: ${contoh}${sisa}.`,
      confirmLabel: 'Tautkan',
    });
    if (!ok) return;
    setTautanBulkSaving(true);
    try {
      for (const pair of saranTautan) {
        await kegiatanPanitiaApi.saveChild(
          event.id,
          'anggota',
          payloadAnggota(pair.anggota, pair.peserta.id),
          pair.anggota.id,
        );
      }
      await onChanged();
      toast({ title: `${saranTautan.length} panitia ditautkan ke peserta` });
    } catch (err) {
      toast({
        title: 'Gagal menautkan panitia',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
      await onChanged();
    } finally {
      setTautanBulkSaving(false);
    }
  };

  const buatPanitiaDariPeserta = async () => {
    if (!tautanPeserta) return;
    setBuatSaving(true);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'anggota',
        payloadPanitiaDariPeserta(tautanPeserta, {
          peran: buatPeran,
          lembaga: buatLembaga,
          urutan: anggota.length + 1,
        }),
        null,
      );
      setTautanOpen(false);
      await onChanged();
      toast({ title: `${tautanPeserta.nama} dijadikan panitia` });
    } catch (err) {
      toast({
        title: 'Gagal menjadikan panitia',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBuatSaving(false);
    }
  };

  return (
    <SectionCard
      title="Peserta kegiatan"
      icon={Users}
      description={`${rekap.total} peserta · ${rekap.hadir} hadir · ${rekap.izin} izin · ${rekap.tidak_hadir} tidak hadir · ${rekap.belum} belum konfirmasi${adaDataJenis ? ` · ${rekapJenis.akhwat} akhwat · ${rekapJenis.ikhwan} ikhwan` : ''}${adaDataJenis && rekapJenis.tanpaData > 0 ? ` · ${rekapJenis.tanpaData} belum terdata` : ''}${!tampilPanitia && panitiaByPeserta.size > 0 ? ` · ${panitiaByPeserta.size} panitia disembunyikan` : ''}`}
      actions={canEdit ? (
        <div className="flex flex-wrap gap-2">
          {saranTautan.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void tautkanSaran()}
              disabled={tautanBulkSaving}
              title="Cocokkan nama yang ejaannya sedikit berbeda dan tautkan sekaligus agar kartu tidak dobel"
            >
              <Link2 className="mr-1.5 h-4 w-4" />
              {tautanBulkSaving ? 'Menautkan...' : `Tautkan ${saranTautan.length} panitia`}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setKartuOpen(true)}
            disabled={peserta.length === 0}
          >
            <QrCode className="mr-1.5 h-4 w-4" /> Tanda Pengenal
          </Button>
          <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus className="mr-1.5 h-4 w-4" /> Tambah Peserta
          </Button>
        </div>
      ) : undefined}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Cari nama, lembaga, atau kontak"
            className="pl-9"
          />
        </div>
        {adaDataJenis && (
          <ToggleGroup
            type="single"
            value={filterJenis}
            onValueChange={value => { if (value) setFilterJenis(value as 'semua' | JenisKelamin); }}
            variant="outline"
            size="sm"
            className="justify-start"
          >
            <ToggleGroupItem value="semua">Semua jenis ({peserta.length})</ToggleGroupItem>
            <ToggleGroupItem value="akhwat">Akhwat ({rekapJenis.akhwat})</ToggleGroupItem>
            <ToggleGroupItem value="ikhwan">Ikhwan ({rekapJenis.ikhwan})</ToggleGroupItem>
          </ToggleGroup>
        )}
        {panitiaByPeserta.size > 0 && (
          <ToggleGroup
            type="single"
            value={tampilPanitia ? 'semua' : 'peserta'}
            onValueChange={value => { if (value) setTampilPanitia(value === 'semua'); }}
            variant="outline"
            size="sm"
            className={adaDataJenis ? 'ml-1 justify-start border-l pl-2' : 'justify-start'}
          >
            <ToggleGroupItem value="peserta">
              Peserta saja ({peserta.length - panitiaByPeserta.size})
            </ToggleGroupItem>
            <ToggleGroupItem value="semua">Termasuk panitia ({peserta.length})</ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      {peserta.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada peserta.</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">Tidak ada peserta yang cocok dengan pencarian atau filter.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[130px]">No. Peserta</TableHead>
                <TableHead className="min-w-[200px]">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 font-medium"
                    onClick={() => setArahNama(prev => (prev === 'asc' ? 'desc' : 'asc'))}
                    title={arahNama === 'asc' ? 'Nama urut A–Z. Klik untuk Z–A.' : 'Nama urut Z–A. Klik untuk A–Z.'}
                  >
                    Nama
                    {arahNama === 'asc'
                      ? <ArrowDownAZ className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                      : <ArrowUpAZ className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />}
                  </button>
                </TableHead>
                <TableHead>Lembaga / Unit</TableHead>
                <TableHead>Kontak</TableHead>
                <TableHead>Ruangan</TableHead>
                <TableHead className="w-[160px]">Konfirmasi</TableHead>
                {canEdit && <TableHead className="w-[80px] text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(row => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {kodePesertaAcara(row.id, kodeByPeserta)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{row.nama}</div>
                    {row.catatan && (
                      <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{row.catatan}</div>
                    )}
                    {panitiaByPeserta.get(row.id) && (
                      <StatusBadge tone="info" dot={false} className="mt-1 max-w-[200px] truncate">
                        Panitia{panitiaByPeserta.get(row.id)?.peran ? ` · ${panitiaByPeserta.get(row.id)?.peran}` : ''}
                      </StatusBadge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div>{row.lembaga || '—'}</div>
                    {row.unit && <div className="text-xs text-muted-foreground">{row.unit}</div>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{row.kontak || '—'}</TableCell>
                  <TableCell className="text-sm">
                    {ruangById.get((row.ruang_id || '').trim())?.nama || (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {canEdit ? (
                      <Select
                        value={row.status_konfirmasi}
                        onValueChange={value => void handleKonfirmasi(row, value as KonfirmasiStatus)}
                        disabled={busyId === row.id}
                      >
                        <SelectTrigger className="h-8 w-[150px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="belum">Belum konfirmasi</SelectItem>
                          <SelectItem value="hadir">Hadir</SelectItem>
                          <SelectItem value="izin">Izin</SelectItem>
                          <SelectItem value="tidak_hadir">Tidak hadir</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <StatusBadge tone={KONFIRMASI_TONE[row.status_konfirmasi]}>
                        {KONFIRMASI_LABEL[row.status_konfirmasi]}
                      </StatusBadge>
                    )}
                  </TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Atur status panitia"
                          onClick={() => bukaTautan(row)}
                        >
                          <UserCog className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Ubah peserta"
                          onClick={() => { setEditing(row); setDialogOpen(true); }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Hapus peserta" onClick={() => void handleDelete(row)}>
                          <Trash2 className="h-4 w-4 text-rose-600" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <KartuPesertaDialog
        open={kartuOpen}
        onOpenChange={setKartuOpen}
        event={event}
        peserta={peserta}
        pendaftaran={pendaftaran}
        ruang={ruang}
        anggota={anggota}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Ubah Peserta' : 'Tambah Peserta'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pst-nama">Nama</Label>
              <Input
                id="pst-nama"
                value={form.nama}
                onChange={event => setForm(prev => ({ ...prev, nama: event.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pst-lembaga">Lembaga</Label>
                <Input
                  id="pst-lembaga"
                  value={form.lembaga}
                  onChange={event => setForm(prev => ({ ...prev, lembaga: event.target.value }))}
                  placeholder="MTA / SMPITA / SMAITA"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pst-unit">Unit / asal</Label>
                <Input
                  id="pst-unit"
                  value={form.unit}
                  onChange={event => setForm(prev => ({ ...prev, unit: event.target.value }))}
                  placeholder="Pondok / sekolah"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pst-kontak">Kontak</Label>
                <Input
                  id="pst-kontak"
                  value={form.kontak}
                  onChange={event => setForm(prev => ({ ...prev, kontak: event.target.value }))}
                  placeholder="08xx atau email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pst-konfirmasi">Konfirmasi</Label>
                <Select
                  value={form.status_konfirmasi}
                  onValueChange={value => setForm(prev => ({ ...prev, status_konfirmasi: value as KonfirmasiStatus }))}
                >
                  <SelectTrigger id="pst-konfirmasi">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="belum">Belum konfirmasi</SelectItem>
                    <SelectItem value="hadir">Hadir</SelectItem>
                    <SelectItem value="izin">Izin</SelectItem>
                    <SelectItem value="tidak_hadir">Tidak hadir</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pst-catatan">Catatan</Label>
              <Textarea
                id="pst-catatan"
                value={form.catatan}
                onChange={event => setForm(prev => ({ ...prev, catatan: event.target.value }))}
                rows={2}
                placeholder="Kebutuhan khusus, kamar, atau catatan lain."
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

      <Dialog open={tautanOpen} onOpenChange={setTautanOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Atur status panitia</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg border bg-muted/40 px-3 py-2">
              <p className="text-sm font-medium">{tautanPeserta?.nama}</p>
              <p className="text-xs text-muted-foreground">
                Satu orang cukup punya satu kartu. Panitia yang tertaut tidak dicetak ganda sebagai peserta.
              </p>
            </div>
            {!tautanTertaut && (
              <div className="space-y-2 rounded-lg border px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <UserPlus className="h-4 w-4" /> Jadikan panitia dari peserta ini
                </div>
                <p className="text-xs text-muted-foreground">
                  Data panitia dibuat dari data peserta dan langsung tertaut, tanpa menambah manual di tab Ringkasan.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="buat-peran" className="text-xs">Peran</Label>
                    <Input
                      id="buat-peran"
                      value={buatPeran}
                      onChange={event => setBuatPeran(event.target.value)}
                      placeholder="Panitia"
                      className="h-8"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="buat-lembaga" className="text-xs">Lembaga</Label>
                    <Input
                      id="buat-lembaga"
                      value={buatLembaga}
                      onChange={event => setBuatLembaga(event.target.value)}
                      placeholder="MTA / SMPITA / SMAITA"
                      className="h-8"
                    />
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => void buatPanitiaDariPeserta()}
                  disabled={buatSaving || tautanSaving}
                >
                  {buatSaving ? 'Membuat...' : 'Buat & tautkan'}
                </Button>
              </div>
            )}
            {!tautanTertaut && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                atau tautkan ke data panitia yang sudah ada
                <span className="h-px flex-1 bg-border" />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="tautan-panitia">Data panitia</Label>
              <Select value={tautanAnggotaId} onValueChange={setTautanAnggotaId}>
                <SelectTrigger id="tautan-panitia">
                  <SelectValue placeholder="Pilih panitia" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Tidak sebagai panitia</SelectItem>
                  {anggota.map(row => {
                    const tertautLain = (row.peserta_id || '').trim() && row.peserta_id !== tautanPeserta?.id;
                    return (
                      <SelectItem key={row.id} value={row.id} disabled={Boolean(tertautLain)}>
                        {row.nama}{row.peran ? ` — ${row.peran}` : ''}{tertautLain ? ' (tertaut peserta lain)' : ''}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {anggota.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Belum ada data panitia untuk ditautkan. Buat baru dari peserta ini di atas.
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Sertifikat jenis Peserta tidak lagi ditawarkan untuknya dan terbit lewat jenis Panitia.
              Sertifikat yang sudah terbit tidak diubah.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTautanOpen(false)} disabled={tautanSaving || buatSaving}>Batal</Button>
            <Button onClick={() => void simpanTautan()} disabled={tautanSaving || buatSaving || !tautanBerubah}>
              {tautanSaving ? 'Menyimpan...' : labelSimpanTautan}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
