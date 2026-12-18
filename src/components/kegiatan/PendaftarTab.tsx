import { useMemo, useState } from 'react';
import {
  BedDouble, CheckCircle2, ClipboardCopy, DoorOpen, ExternalLink, Search, Trash2, TriangleAlert, UserPlus, UserRoundCheck,
} from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  JENIS_KELAMIN_LABEL,
  PENDAFTARAN_STATUS_LABEL,
  cariKemungkinanDuplikat,
  formatTanggalPendek,
  rekapPendaftaran,
} from '@/utils/kegiatanPanitia';
import { pesanCekRuangPeserta } from '@/utils/pesanRuangPeserta';
import type { KegiatanRow, PendaftaranRow, PendaftaranStatus } from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  pendaftaran: PendaftaranRow[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}

const STATUS_TONE: Record<PendaftaranStatus, 'neutral' | 'success' | 'danger'> = {
  baru: 'neutral',
  dikonfirmasi: 'success',
  ditolak: 'danger',
};

export function PendaftarTab({ event, pendaftaran, canEdit, onChanged }: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [savingBuka, setSavingBuka] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const rekap = rekapPendaftaran(pendaftaran);
  const terbuka = Number(event.pendaftaran_buka ?? 1) === 1;
  const publicUrl = `${window.location.origin}/daftar/${event.id}`;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return pendaftaran;
    return pendaftaran.filter(row =>
      [row.kode, row.nama, row.asal_instansi, row.jabatan, row.kontak, row.email]
        .some(value => (value || '').toLowerCase().includes(needle)),
    );
  }, [pendaftaran, search]);

  const eligible = useMemo(
    () => filtered.filter(row => !row.peserta_id),
    [filtered],
  );
  const semuaDipilih = eligible.length > 0 && eligible.every(row => selected.includes(row.id));
  const sebagianDipilih = selected.length > 0 && !semuaDipilih;

  const duplikat = useMemo(() => cariKemungkinanDuplikat(pendaftaran), [pendaftaran]);
  const jumlahPasanganDuplikat = useMemo(
    () => Math.round(Array.from(duplikat.values()).reduce((total, kode) => total + kode.length, 0) / 2),
    [duplikat],
  );

  const toggleRow = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const toggleSemua = () => {
    setSelected(semuaDipilih ? [] : eligible.map(row => row.id));
  };

  const salinTautan = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast({ title: 'Tautan pendaftaran disalin' });
    } catch {
      toast({
        title: 'Gagal menyalin otomatis',
        description: 'Salin manual dari kolom tautan di atas.',
        variant: 'destructive',
      });
    }
  };

  const pesanRuang = pesanCekRuangPeserta({
    namaAcara: event.nama,
    eventId: event.id,
    origin: window.location.origin,
    kodeContoh: `${event.kode_sertifikat || 'WKP'}-D001`,
  });

  const salinPesanRuang = async () => {
    try {
      await navigator.clipboard.writeText(pesanRuang);
      toast({
        title: 'Pesan cek ruangan disalin',
        description: 'Tempel di grup atau pesan WhatsApp peserta.',
      });
    } catch {
      toast({
        title: 'Gagal menyalin otomatis',
        description: 'Pilih teks pratinjau di bawah lalu salin manual.',
        variant: 'destructive',
      });
    }
  };

  const toggleBuka = async (next: boolean) => {
    setSavingBuka(true);
    try {
      await kegiatanPanitiaApi.updateEvent(event.id, { pendaftaran_buka: next ? 1 : 0 });
      await onChanged();
      toast({ title: next ? 'Formulir pendaftaran dibuka' : 'Formulir pendaftaran ditutup' });
    } catch (err) {
      toast({
        title: 'Gagal mengubah status pendaftaran',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSavingBuka(false);
    }
  };

  const ubahStatus = async (row: PendaftaranRow, status: PendaftaranStatus) => {
    if (row.status === status) return;
    setBusyId(row.id);
    try {
      await kegiatanPanitiaApi.updatePendaftaran(event.id, row.id, status);
      await onChanged();
      toast({ title: `${row.nama}: ${PENDAFTARAN_STATUS_LABEL[status]}` });
    } catch (err) {
      toast({
        title: 'Gagal mengubah status pendaftar',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const jadikanPeserta = async (row: PendaftaranRow) => {
    setBusyId(row.id);
    try {
      await kegiatanPanitiaApi.promotePendaftaran(event.id, row.id);
      await onChanged();
      toast({
        title: `${row.nama} kini peserta acara`,
        description: 'Data masuk ke tab Peserta dan siap dipakai untuk absensi serta sertifikat.',
      });
    } catch (err) {
      toast({
        title: 'Gagal menjadikan peserta',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const jadikanPesertaMassal = async () => {
    const ids = selected.filter(id => pendaftaran.some(row => row.id === id && !row.peserta_id));
    if (ids.length === 0) return;
    const ok = await confirm({
      title: `Jadikan ${ids.length} pendaftar sebagai peserta?`,
      description: 'Peserta masuk ke tab Peserta dengan status hadir, siap dipakai untuk absensi dan sertifikat.',
      confirmLabel: 'Jadikan peserta',
      tone: 'primary',
    });
    if (!ok) return;

    setBulkBusy(true);
    let created = 0;
    try {
      for (let index = 0; index < ids.length; index += 50) {
        const hasil = await kegiatanPanitiaApi.promotePendaftaranBatch(event.id, ids.slice(index, index + 50));
        created += hasil.created;
      }
      setSelected([]);
      await onChanged();
      toast({
        title: `${created} pendaftar kini peserta acara`,
        description: created < ids.length
          ? `${ids.length - created} baris dilewati karena sudah menjadi peserta.`
          : 'Data masuk ke tab Peserta.',
      });
    } catch (err) {
      await onChanged();
      toast({
        title: 'Gagal menjadikan peserta',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const hapus = async (row: PendaftaranRow) => {
    const ok = await confirm({
      title: `Hapus pendaftar ${row.nama}?`,
      description: 'Pendaftar dihapus dari daftar acara ini. Jika sudah menjadi peserta, data peserta tidak ikut terhapus.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deletePendaftaran(event.id, row.id);
      await onChanged();
      toast({ title: 'Pendaftar dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus pendaftar',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Formulir pendaftaran publik"
        icon={ExternalLink}
        description="Calon peserta mendaftar lewat tautan ini tanpa akun. Data pendaftar berdiri sendiri — tidak dicampur data santri, staf, atau lembaga pondok."
        actions={(
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{terbuka ? 'Dibuka' : 'Ditutup'}</span>
            <Switch
              checked={terbuka}
              onCheckedChange={value => void toggleBuka(value)}
              disabled={!canEdit || savingBuka}
              aria-label="Buka formulir pendaftaran publik"
            />
          </div>
        )}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input readOnly value={publicUrl} className="font-mono text-xs" onFocus={event_ => event_.currentTarget.select()} />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => void salinTautan()}>
              <ClipboardCopy className="mr-1.5 h-4 w-4" /> Salin
            </Button>
            <Button type="button" variant="outline" asChild>
              <a href={publicUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-1.5 h-4 w-4" /> Buka
              </a>
            </Button>
          </div>
        </div>
        {!canEdit && (
          <p className="mt-2 text-xs text-muted-foreground">
            Hanya panitia berwenang yang dapat membuka atau menutup formulir.
          </p>
        )}
      </SectionCard>

      <SectionCard
        title="Info cek ruangan peserta"
        icon={DoorOpen}
        description="Pesan siap kirim agar peserta mengecek ruangannya sendiri di halaman jadwal publik."
        actions={(
          <Button type="button" variant="outline" onClick={() => void salinPesanRuang()}>
            <ClipboardCopy className="mr-1.5 h-4 w-4" /> Salin pesan
          </Button>
        )}
      >
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-3 font-sans text-xs leading-relaxed text-muted-foreground select-text">
          {pesanRuang}
        </pre>
      </SectionCard>

      <SectionCard
        title="Pendaftar"
        icon={UserRoundCheck}
        description={`${rekap.total} pendaftar · ${rekap.baru} baru · ${rekap.dikonfirmasi} dikonfirmasi · ${rekap.sudahPeserta} sudah jadi peserta`}
        actions={(
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={event_ => setSearch(event_.target.value)}
              placeholder="Cari nama, instansi, atau kode"
              className="pl-9"
            />
          </div>
        )}
      >
        {pendaftaran.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada pendaftar. Bagikan tautan di atas ke calon peserta.
          </p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground">Tidak ada pendaftar yang cocok dengan pencarian.</p>
        ) : (
          <div className="space-y-3">
            {jumlahPasanganDuplikat > 0 && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  {jumlahPasanganDuplikat} pasangan pendaftar punya nama sama plus email, nomor WhatsApp,
                  atau instansi yang sama. Periksa dulu sebelum menjadikan peserta — hapus salah satu bila
                  terbukti orang yang sama.
                </p>
              </div>
            )}
            {canEdit && eligible.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">{selected.length} dipilih</span>
                <Button
                  size="sm"
                  onClick={() => void jadikanPesertaMassal()}
                  disabled={selected.length === 0 || bulkBusy}
                >
                  <UserPlus className="mr-1.5 h-4 w-4" />
                  {bulkBusy ? 'Memproses...' : `Jadikan peserta (${selected.length})`}
                </Button>
                {selected.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => setSelected([])} disabled={bulkBusy}>
                    Batalkan pilihan
                  </Button>
                )}
              </div>
            )}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {canEdit && (
                      <TableHead className="w-[44px]">
                        <Checkbox
                          checked={semuaDipilih ? true : sebagianDipilih ? 'indeterminate' : false}
                          onCheckedChange={toggleSemua}
                          disabled={eligible.length === 0 || bulkBusy}
                          aria-label="Pilih semua pendaftar yang belum menjadi peserta"
                        />
                      </TableHead>
                    )}
                    <TableHead className="min-w-[100px]">Kode</TableHead>
                    <TableHead className="min-w-[200px]">Nama</TableHead>
                    <TableHead>Instansi</TableHead>
                    <TableHead>Kontak</TableHead>
                    <TableHead className="w-[160px]">Status</TableHead>
                    <TableHead className="w-[100px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(row => (
                    <TableRow key={row.id}>
                      {canEdit && (
                        <TableCell>
                          {!row.peserta_id ? (
                            <Checkbox
                              checked={selected.includes(row.id)}
                              onCheckedChange={() => toggleRow(row.id)}
                              disabled={bulkBusy}
                              aria-label={`Pilih ${row.nama}`}
                            />
                          ) : null}
                        </TableCell>
                      )}
                      <TableCell>
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">{row.kode}</div>
                      <div className="text-xs text-muted-foreground">{formatTanggalPendek(row.created_at.slice(0, 10))}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                        {row.nama}
                        <StatusBadge tone="neutral">{JENIS_KELAMIN_LABEL[row.jenis_kelamin]}</StatusBadge>
                      </div>
                      {row.jabatan && <div className="text-xs text-muted-foreground">{row.jabatan}</div>}
                      {(duplikat.get(row.id) || []).length > 0 && (
                        <div className="mt-1">
                          <StatusBadge tone="warning" className="whitespace-normal text-left">
                            Kemungkinan sama dengan {duplikat.get(row.id)!.join(', ')}
                          </StatusBadge>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      <div>{row.asal_instansi}</div>
                      {Number(row.perlu_penginapan) === 1 && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <BedDouble className="h-3.5 w-3.5" /> Perlu penginapan
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      <div>{row.kontak}</div>
                      {row.email && <div className="text-xs">{row.email}</div>}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        {canEdit ? (
                          <Select
                            value={row.status}
                            onValueChange={value => void ubahStatus(row, value as PendaftaranStatus)}
                            disabled={busyId === row.id}
                          >
                            <SelectTrigger className="h-8 w-[140px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="baru">Baru</SelectItem>
                              <SelectItem value="dikonfirmasi">Dikonfirmasi</SelectItem>
                              <SelectItem value="ditolak">Ditolak</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <StatusBadge tone={STATUS_TONE[row.status]}>
                            {PENDAFTARAN_STATUS_LABEL[row.status]}
                          </StatusBadge>
                        )}
                        {row.peserta_id && (
                          <span className="inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Sudah jadi peserta
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {canEdit && !row.peserta_id && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Jadikan peserta acara"
                            disabled={busyId === row.id}
                            onClick={() => void jadikanPeserta(row)}
                          >
                            <UserPlus className="h-4 w-4 text-teal-600" />
                          </Button>
                        )}
                        {canEdit && (
                          <Button variant="ghost" size="icon" title="Hapus pendaftar" onClick={() => void hapus(row)}>
                            <Trash2 className="h-4 w-4 text-rose-600" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
