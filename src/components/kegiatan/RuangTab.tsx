import { useEffect, useMemo, useState } from 'react';
import {
  DoorOpen, Download, ListPlus, Pencil, Plus, Search, Settings2, Shuffle, Trash2, TriangleAlert,
  UserRound,
} from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import { petaJenisKelaminPeserta, rekapJenisKelaminPeserta } from '@/utils/kegiatanPanitia';
import {
  buatPdfDaftarPesertaRuang, kelompokkanPesertaRuang, namaBerkasDaftarPesertaRuang,
} from '@/utils/daftarPesertaRuangPdf';
import {
  bagiRuangOtomatis, pesertaBelumRuang, rekapRuang, ringkasNamaKoordinator, urutkanRuang,
} from '@/utils/ruangKegiatan';
import { KoordinatorRuangEditor } from './KoordinatorRuangEditor';
import type {
  AnggotaRow, KegiatanRow, PendaftaranRow, PesertaRow, RuangJenis, RuangKoordinatorDraft,
  RuangRow,
} from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  peserta: PesertaRow[];
  pendaftaran: PendaftaranRow[];
  ruang: RuangRow[];
  anggota: AnggotaRow[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}

const JENIS_LABEL: Record<RuangJenis, string> = {
  akhwat: 'Akhwat',
  ikhwan: 'Ikhwan',
  umum: 'Umum',
};

const JENIS_TONE: Record<RuangJenis, 'info' | 'success' | 'neutral'> = {
  akhwat: 'info',
  ikhwan: 'success',
  umum: 'neutral',
};

/** D1 membatasi jumlah pernyataan per batch; kirim penempatan per potongan. */
const UKURAN_KIRIM = 400;

const NAMA_JENIS = (jenis: string | undefined): string =>
  (jenis === 'akhwat' ? 'Akhwat' : jenis === 'ikhwan' ? 'Ikhwan' : '—');

export function RuangTab({ event, peserta, pendaftaran, ruang, anggota, canEdit, onChanged }: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [bulkBusy, setBulkBusy] = useState('');
  const [kelolaOpen, setKelolaOpen] = useState(false);

  const daftarRuang = useMemo(() => urutkanRuang(ruang), [ruang]);
  const daftarPeserta = useMemo(
    () => [...peserta].sort((a, b) => a.nama.localeCompare(b.nama)),
    [peserta],
  );
  const rekap = useMemo(() => rekapRuang(daftarRuang, daftarPeserta), [daftarRuang, daftarPeserta]);
  const rekapJenis = useMemo(
    () => rekapJenisKelaminPeserta(daftarPeserta, pendaftaran),
    [daftarPeserta, pendaftaran],
  );
  const jenisByPeserta = useMemo(() => petaJenisKelaminPeserta(pendaftaran), [pendaftaran]);
  const belum = useMemo(
    () => pesertaBelumRuang(daftarPeserta, daftarRuang),
    [daftarPeserta, daftarRuang],
  );

  const anggotaRuang = useMemo(() => {
    const map = new Map<string, PesertaRow[]>();
    for (const room of daftarRuang) map.set(room.id, []);
    for (const row of daftarPeserta) {
      const daftar = map.get((row.ruang_id || '').trim());
      if (daftar) daftar.push(row);
    }
    return map;
  }, [daftarRuang, daftarPeserta]);

  const kataKunci = search.trim().toLowerCase();
  const hasilCari = useMemo(() => {
    if (!kataKunci) return [];
    return daftarPeserta.filter(row =>
      [row.nama, row.lembaga, row.unit]
        .some(value => (value || '').toLowerCase().includes(kataKunci)),
    );
  }, [daftarPeserta, kataKunci]);

  const kirimPenempatan = async (items: { peserta_id: string; ruang_id: string }[]) => {
    for (let i = 0; i < items.length; i += UKURAN_KIRIM) {
      await kegiatanPanitiaApi.simpanPenempatan(event.id, {
        items: items.slice(i, i + UKURAN_KIRIM),
      });
    }
  };

  const pindahkan = async (row: PesertaRow, ruangId: string) => {
    const target = ruangId === '__none' ? '' : ruangId;
    if ((row.ruang_id || '').trim() === target) return;
    setBusyId(row.id);
    try {
      await kegiatanPanitiaApi.simpanPenempatan(event.id, {
        items: [{ peserta_id: row.id, ruang_id: target }],
      });
      await onChanged();
      const nama = daftarRuang.find(room => room.id === target)?.nama;
      toast({ title: nama ? `${row.nama} → ${nama}` : `${row.nama} dilepas dari ruang` });
    } catch (err) {
      toast({
        title: 'Gagal menyimpan penempatan',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const bagiOtomatis = async () => {
    const hasil = bagiRuangOtomatis(daftarRuang, daftarPeserta, pendaftaran);
    if (hasil.size === 0) {
      toast({ title: 'Belum ada ruang atau peserta untuk dibagi', variant: 'destructive' });
      return;
    }
    const ok = await confirm({
      title: 'Bagi semua peserta ke ruang?',
      description: 'Peserta dibagikan rata sesuai jenis kelamin ke ruang yang tersedia. Penempatan manual sebelumnya ditimpa.',
      confirmLabel: 'Bagi otomatis',
      tone: 'danger',
    });
    if (!ok) return;
    setBulkBusy('bagi');
    try {
      await kirimPenempatan([...hasil].map(([pesertaId, ruangId]) => ({
        peserta_id: pesertaId,
        ruang_id: ruangId,
      })));
      await onChanged();
      toast({ title: `${hasil.size} peserta ditempatkan` });
    } catch (err) {
      toast({
        title: 'Gagal membagi ruang',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBulkBusy('');
    }
  };

  const isiYangBelum = async () => {
    if (belum.length === 0) return;
    const idBelum = new Set(belum.map(row => row.id));
    const hasil = bagiRuangOtomatis(daftarRuang, daftarPeserta, pendaftaran, { hanyaKosong: true });
    const items = [...hasil]
      .filter(([pesertaId]) => idBelum.has(pesertaId))
      .map(([pesertaId, ruangId]) => ({ peserta_id: pesertaId, ruang_id: ruangId }));
    if (items.length === 0) {
      toast({ title: 'Belum ada ruang tujuan untuk peserta yang belum ditempatkan', variant: 'destructive' });
      return;
    }
    setBulkBusy('isi');
    try {
      await kirimPenempatan(items);
      await onChanged();
      toast({ title: `${items.length} peserta ditempatkan` });
    } catch (err) {
      toast({
        title: 'Gagal mengisi ruang',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBulkBusy('');
    }
  };

  const seleksiRuang = (row: PesertaRow) => {
    const sekarang = (row.ruang_id || '').trim();
    const sah = daftarRuang.some(room => room.id === sekarang);
    return sah ? sekarang : '__none';
  };

  const handleUnduhDaftarRuang = () => {
    if (daftarRuang.length === 0) {
      toast({ title: 'Belum ada ruang untuk diunduh', variant: 'destructive' });
      return;
    }
    try {
      const kelompok = kelompokkanPesertaRuang(daftarRuang, daftarPeserta);
      const ditempatkan = kelompok.reduce((total, item) => total + item.peserta.length, 0);
      const pdf = buatPdfDaftarPesertaRuang({ event, ruang: daftarRuang, peserta: daftarPeserta });
      pdf.save(namaBerkasDaftarPesertaRuang(event.id));
      toast({
        title: 'Daftar peserta ruang diunduh',
        description: `${kelompok.length} ruang · ${ditempatkan} peserta · ${pdf.getNumberOfPages()} halaman A4${belum.length ? ` · ${belum.length} belum ditempatkan tidak ikut` : ''}.`,
      });
    } catch (err) {
      toast({
        title: 'Gagal mengunduh daftar peserta',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <SectionCard
      title="Penempatan ruang"
      icon={DoorOpen}
      description={[
        `${rekap.baris.length} ruang`,
        `${peserta.length - rekap.belumDitempatkan} ditempatkan`,
        `${rekap.belumDitempatkan} belum`,
        `${rekapJenis.akhwat} akhwat · ${rekapJenis.ikhwan} ikhwan`,
      ].join(' · ')}
      actions={(
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleUnduhDaftarRuang}
            disabled={daftarRuang.length === 0}
            title="Unduh daftar peserta per ruang sebagai PDF A4, satu ruang satu halaman"
          >
            <Download className="mr-1.5 h-4 w-4" /> Unduh PDF
          </Button>
          {canEdit && (
            <>
              <Button size="sm" variant="outline" onClick={() => setKelolaOpen(true)}>
                <Settings2 className="mr-1.5 h-4 w-4" /> Kelola ruang
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void isiYangBelum()}
                disabled={belum.length === 0 || Boolean(bulkBusy)}
              >
                <ListPlus className="mr-1.5 h-4 w-4" /> Isi yang belum
              </Button>
              <Button
                size="sm"
                onClick={() => void bagiOtomatis()}
                disabled={daftarRuang.length === 0 || daftarPeserta.length === 0 || Boolean(bulkBusy)}
              >
                <Shuffle className="mr-1.5 h-4 w-4" />
                {bulkBusy === 'bagi' ? 'Membagi...' : 'Bagi otomatis'}
              </Button>
            </>
          )}
        </div>
      )}
    >
      <div className="mb-4 flex items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Cari peserta untuk dipindah"
            className="pl-9"
          />
        </div>
      </div>

      {kataKunci && (
        <div className="mb-4">
          <p className="mb-2 text-sm font-medium">
            Hasil pencarian ({hasilCari.length})
          </p>
          {hasilCari.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada peserta yang cocok.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[200px]">Nama</TableHead>
                    <TableHead className="w-[100px]">Jenis</TableHead>
                    <TableHead>Lembaga</TableHead>
                    <TableHead className="w-[210px]">Ruang</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {hasilCari.map(row => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.nama}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {NAMA_JENIS(jenisByPeserta.get(row.id))}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.lembaga || '—'}</TableCell>
                      <TableCell>
                        {canEdit ? (
                          <Select
                            value={seleksiRuang(row)}
                            onValueChange={value => void pindahkan(row, value)}
                            disabled={busyId === row.id}
                          >
                            <SelectTrigger className="h-8 w-[190px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none">Belum ditempatkan</SelectItem>
                              {daftarRuang.map(room => (
                                <SelectItem key={room.id} value={room.id}>
                                  {room.nama} · {JENIS_LABEL[room.jenis]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            {daftarRuang.find(room => room.id === (row.ruang_id || '').trim())?.nama || '—'}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {daftarRuang.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Belum ada ruang untuk acara ini. {canEdit ? 'Tambahkan lewat "Kelola ruang".' : ''}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rekap.baris.map(({ ruang: room, jumlah, melebihi }) => {
            const anggota = anggotaRuang.get(room.id) || [];
            return (
              <div key={room.id} className="flex flex-col rounded-xl border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold leading-tight">{room.nama}</p>
                    <StatusBadge tone={JENIS_TONE[room.jenis]} dot={false} className="mt-1">
                      {JENIS_LABEL[room.jenis]}
                    </StatusBadge>
                  </div>
                  <span className={`text-sm font-semibold tabular-nums ${melebihi ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}`}>
                    {jumlah}{room.kapasitas > 0 ? ` / ${room.kapasitas}` : ''}
                  </span>
                </div>
                {melebihi && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                    <TriangleAlert className="h-3.5 w-3.5" />
                    Melebihi kapasitas
                  </p>
                )}
                {(room.koordinator?.length ?? 0) > 0 && (
                  <p className="mt-1.5 flex items-start gap-1 text-xs text-muted-foreground">
                    <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Koordinator: {ringkasNamaKoordinator(room.koordinator || [])}</span>
                  </p>
                )}
                <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1 text-sm">
                  {anggota.length === 0 ? (
                    <li className="text-muted-foreground">Belum ada peserta.</li>
                  ) : anggota.map(row => (
                    <li key={row.id} className="flex items-baseline justify-between gap-2">
                      <span className="truncate">{row.nama}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{row.lembaga || ''}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 rounded-xl border border-dashed p-3">
        <p className="mb-2 text-sm font-medium">Belum ditempatkan ({belum.length})</p>
        {belum.length === 0 ? (
          <p className="text-sm text-muted-foreground">Semua peserta sudah punya ruang.</p>
        ) : canEdit ? (
          <div className="max-h-80 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Nama</TableHead>
                  <TableHead className="w-[100px]">Jenis</TableHead>
                  <TableHead className="w-[210px]">Ruang</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {belum.map(row => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.nama}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {NAMA_JENIS(jenisByPeserta.get(row.id))}
                    </TableCell>
                    <TableCell>
                      <Select
                        value="__none"
                        onValueChange={value => void pindahkan(row, value)}
                        disabled={busyId === row.id}
                      >
                        <SelectTrigger className="h-8 w-[190px] text-xs">
                          <SelectValue placeholder="Pilih ruang" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none">Belum ditempatkan</SelectItem>
                          {daftarRuang.map(room => (
                            <SelectItem key={room.id} value={room.id}>
                              {room.nama} · {JENIS_LABEL[room.jenis]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {belum.map(row => row.nama).join(', ')}
          </p>
        )}
      </div>

      <KelolaRuangDialog
        open={kelolaOpen}
        onOpenChange={setKelolaOpen}
        event={event}
        ruang={daftarRuang}
        anggota={anggota}
        peserta={peserta}
        onChanged={onChanged}
      />
    </SectionCard>
  );
}

interface KelolaForm {
  nama: string;
  jenis: RuangJenis;
  kapasitas: string;
  urutan: string;
  koordinator: RuangKoordinatorDraft[];
}

interface KelolaProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: KegiatanRow;
  ruang: RuangRow[];
  anggota: AnggotaRow[];
  peserta: PesertaRow[];
  onChanged: () => Promise<void> | void;
}

function KelolaRuangDialog({
  open, onOpenChange, event, ruang, anggota, peserta, onChanged,
}: KelolaProps) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [editing, setEditing] = useState<RuangRow | null>(null);
  const [form, setForm] = useState<KelolaForm>({
    nama: '', jenis: 'akhwat', kapasitas: '25', urutan: '1', koordinator: [],
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setForm({
        nama: editing.nama,
        jenis: editing.jenis,
        kapasitas: String(editing.kapasitas),
        urutan: String(editing.urutan),
        koordinator: (editing.koordinator || []).map(row => ({
          anggota_id: row.anggota_id,
          kontak: row.kontak || '',
        })),
      });
    } else {
      setForm({
        nama: '', jenis: 'akhwat', kapasitas: '25', urutan: String(ruang.length + 1), koordinator: [],
      });
    }
  }, [open, editing, ruang.length]);

  const simpan = async () => {
    if (!form.nama.trim()) {
      toast({ title: 'Nama ruang wajib diisi', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await kegiatanPanitiaApi.saveChild(
        event.id,
        'ruang',
        {
          nama: form.nama.trim(),
          jenis: form.jenis,
          kapasitas: Number(form.kapasitas) || 0,
          urutan: Number(form.urutan) || 0,
          koordinator: form.koordinator.map(row => ({
            anggota_id: row.anggota_id,
            kontak: row.kontak.trim(),
          })),
        },
        editing?.id ?? null,
      );
      await onChanged();
      toast({ title: editing ? 'Ruang diperbarui' : 'Ruang ditambahkan' });
      setEditing(null);
    } catch (err) {
      toast({
        title: 'Gagal menyimpan ruang',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const hapus = async (row: RuangRow) => {
    const ok = await confirm({
      title: `Hapus ${row.nama}?`,
      description: 'Peserta yang ada di ruang ini menjadi belum ditempatkan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteChild(event.id, 'ruang', row.id);
      if (editing?.id === row.id) setEditing(null);
      await onChanged();
      toast({ title: 'Ruang dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus ruang',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? `Ubah ${editing.nama}` : 'Kelola ruang acara'}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ruang-nama">Nama ruang</Label>
            <Input
              id="ruang-nama"
              value={form.nama}
              onChange={event => setForm(prev => ({ ...prev, nama: event.target.value }))}
              placeholder="Ruang 01 / Masjid Thalabul Ilmi"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ruang-jenis">Jenis</Label>
              <Select
                value={form.jenis}
                onValueChange={value => setForm(prev => ({ ...prev, jenis: value as RuangJenis }))}
              >
                <SelectTrigger id="ruang-jenis">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="akhwat">Akhwat</SelectItem>
                  <SelectItem value="ikhwan">Ikhwan</SelectItem>
                  <SelectItem value="umum">Umum</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ruang-kapasitas">Kapasitas</Label>
              <Input
                id="ruang-kapasitas"
                inputMode="numeric"
                value={form.kapasitas}
                onChange={event => setForm(prev => ({ ...prev, kapasitas: event.target.value }))}
                placeholder="0 = tanpa batas"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ruang-urutan">Urutan</Label>
              <Input
                id="ruang-urutan"
                inputMode="numeric"
                value={form.urutan}
                onChange={event => setForm(prev => ({ ...prev, urutan: event.target.value }))}
              />
            </div>
          </div>
          <KoordinatorRuangEditor
            anggota={anggota}
            peserta={peserta}
            value={form.koordinator}
            onChange={koordinator => setForm(prev => ({ ...prev, koordinator }))}
          />
          <div className="flex justify-end gap-2">
            {editing && (
              <Button variant="ghost" onClick={() => setEditing(null)} disabled={saving}>Batal ubah</Button>
            )}
            <Button onClick={() => void simpan()} disabled={saving}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan perubahan' : (<><Plus className="mr-1.5 h-4 w-4" /> Tambah ruang</>)}
            </Button>
          </div>
        </div>

        <div className="mt-2 space-y-2">
          <p className="text-sm font-medium">Daftar ruang ({ruang.length})</p>
          {ruang.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada ruang.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {ruang.map(row => (
                <li key={row.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{row.nama}</p>
                    <p className="text-xs text-muted-foreground">
                      {JENIS_LABEL[row.jenis]} · {row.kapasitas > 0 ? `kapasitas ${row.kapasitas}` : 'tanpa batas'} · urutan {row.urutan}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon" title="Ubah ruang" onClick={() => setEditing(row)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Hapus ruang" onClick={() => void hapus(row)}>
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Tutup</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
