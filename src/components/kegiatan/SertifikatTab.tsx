import { useEffect, useMemo, useState } from 'react';
import { Award, LayoutTemplate, Palette, PenLine, PencilLine, Printer, Trash2, UserPlus } from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { SertifikatPrintView } from '@/components/kegiatan/SertifikatPrintView';
import { SertifikatGaleriDialog } from '@/components/kegiatan/sertifikat/SertifikatGaleriDialog';
import { SertifikatLembar } from '@/components/kegiatan/sertifikat/SertifikatLembar';
import {
  SertifikatPengaturanDialog,
  type NilaiPengaturanSertifikat,
} from '@/components/kegiatan/sertifikat/SertifikatPengaturanDialog';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  GAMBAR_TTD_KOSONG,
  REDAKSI_BAWAAN,
  bacaRedaksiSertifikat,
  bacaTampilanSertifikat,
  bacaTandaTanganSertifikat,
  bacaTemplateSertifikat,
  bacaUkuranFontSertifikat,
  bacaWarnaHeaderSertifikat,
  buatDataSertifikat,
  normalisasiGambarTtd,
  normalisasiUkuranFont,
  simpanRedaksiSertifikat,
  simpanTampilanSertifikat,
  simpanTandaTanganSertifikat,
  simpanTemplateSertifikat,
  simpanUkuranFontSertifikat,
  simpanWarnaHeaderSertifikat,
  terapkanTampilanSertifikat,
  terapkanUkuranFont,
  terapkanWarnaBlokHeader,
  ukuranFontBawaan,
  warnaBingkaiBawaan,
  warnaBlokHeaderBawaan,
  warnaOrnamenBawaan,
  type GambarTtdSertifikat,
  type PenandaTangan,
  type RedaksiSertifikat,
  type TampilanSertifikat,
  type UkuranFontSertifikat,
} from '@/utils/sertifikatTemplate';
import {
  TEMPLATE_SERTIFIKAT_BAWAAN,
  cariTemplateSertifikat,
} from '@/utils/sertifikatTemplates';
import {
  SERTIFIKAT_JENIS_LABEL,
  formatTanggalPendek,
  todayWibIso,
} from '@/utils/kegiatanPanitia';
import { pesertaUntukJenisSertifikat } from '@/utils/kartuPesertaAnggota';
import type {
  AnggotaRow,
  KegiatanRow,
  PesertaRow,
  SertifikatJenis,
  SertifikatRow,
  SertifikatStatus,
} from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  peserta: PesertaRow[];
  anggota: AnggotaRow[];
  sertifikat: SertifikatRow[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}

const toggleInSet = (set: Set<string>, id: string): Set<string> => {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

export function SertifikatTab({ event, peserta, anggota, sertifikat, canEdit, onChanged }: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [jenis, setJenis] = useState<SertifikatJenis>('peserta');
  const [tanggalTerbit, setTanggalTerbit] = useState(todayWibIso());
  const [statusTerbit, setStatusTerbit] = useState<SertifikatStatus>('terbit');
  const [templateId, setTemplateId] = useState(
    () => bacaTemplateSertifikat(event.id) || TEMPLATE_SERTIFIKAT_BAWAAN,
  );
  const [galeriOpen, setGaleriOpen] = useState(false);
  const [pengaturanOpen, setPengaturanOpen] = useState(false);
  const [penandaTangan, setPenandaTangan] = useState<PenandaTangan[]>(
    () => bacaTandaTanganSertifikat(event.id)
      ?? [{ jabatan: 'Ketua Pelaksana', nama: event.ketua_nama || '' }],
  );
  const [redaksi, setRedaksi] = useState<RedaksiSertifikat>(
    () => bacaRedaksiSertifikat(event.id) ?? REDAKSI_BAWAAN,
  );
  const [warnaHeader, setWarnaHeader] = useState(() => bacaWarnaHeaderSertifikat(event.id));
  const [tampilan, setTampilan] = useState<TampilanSertifikat>(() => bacaTampilanSertifikat(event.id));
  const [ukuranFont, setUkuranFont] = useState<UkuranFontSertifikat>(
    () => bacaUkuranFontSertifikat(event.id) ?? {},
  );
  const [gambarTtd, setGambarTtd] = useState<GambarTtdSertifikat>(GAMBAR_TTD_KOSONG);
  const [selectedCreate, setSelectedCreate] = useState<Set<string>>(new Set());
  const [printSelected, setPrintSelected] = useState<Set<string>>(new Set());
  const [printItems, setPrintItems] = useState<SertifikatRow[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [busyId, setBusyId] = useState('');

  const [manualOpen, setManualOpen] = useState(false);
  const [manualNama, setManualNama] = useState('');
  const [manualSaving, setManualSaving] = useState(false);

  useEffect(() => {
    setTemplateId(bacaTemplateSertifikat(event.id) || TEMPLATE_SERTIFIKAT_BAWAAN);
    setPenandaTangan(
      bacaTandaTanganSertifikat(event.id)
        ?? [{ jabatan: 'Ketua Pelaksana', nama: event.ketua_nama || '' }],
    );
    setRedaksi(bacaRedaksiSertifikat(event.id) ?? REDAKSI_BAWAAN);
    setWarnaHeader(bacaWarnaHeaderSertifikat(event.id));
    setTampilan(bacaTampilanSertifikat(event.id));
    setUkuranFont(bacaUkuranFontSertifikat(event.id) ?? {});
  }, [event.id, event.ketua_nama]);

  useEffect(() => {
    let batal = false;
    setGambarTtd(GAMBAR_TTD_KOSONG);
    kegiatanPanitiaApi.getSertifikatTtd(event.id)
      .then(hasil => {
        if (!batal) setGambarTtd(normalisasiGambarTtd(hasil));
      })
      .catch(() => {
        // Gagal memuat gambar tidak menghalangi pengaturan lain; cetak tanpa gambar.
      });
    return () => { batal = true; };
  }, [event.id]);

  const templateDasar = cariTemplateSertifikat(templateId);
  const template = useMemo(
    () => terapkanUkuranFont(
      terapkanTampilanSertifikat(
        terapkanWarnaBlokHeader(templateDasar, warnaHeader),
        tampilan,
      ),
      ukuranFont,
    ),
    [templateDasar, warnaHeader, tampilan, ukuranFont],
  );
  const dataContoh = useMemo(
    () => buatDataSertifikat(
      event,
      sertifikat[0] ?? {
        nama: 'Nama Penerima',
        jenis: 'peserta',
        nomor: '001/SERT/2026',
        tanggal_terbit: '',
      },
      penandaTangan,
      redaksi,
    ),
    [event, sertifikat, penandaTangan, redaksi],
  );

  const handlePilihTemplate = (id: string) => {
    setTemplateId(id);
    simpanTemplateSertifikat(event.id, id);
    setGaleriOpen(false);
    toast({
      title: 'Template sertifikat diperbarui',
      description: cariTemplateSertifikat(id).nama,
    });
  };

  const handleSimpanPengaturan = async (nilai: NilaiPengaturanSertifikat) => {
    const gambarBersih = normalisasiGambarTtd(nilai.gambarTtd);
    await kegiatanPanitiaApi.saveSertifikatTtd(event.id, gambarBersih);
    const ukuranBersih = normalisasiUkuranFont(templateDasar, nilai.ukuranFont);
    setPenandaTangan(nilai.penandaTangan);
    setRedaksi(nilai.redaksi);
    setWarnaHeader(nilai.warnaHeader);
    setTampilan(nilai.tampilan);
    setUkuranFont(ukuranBersih);
    setGambarTtd(gambarBersih);
    simpanTandaTanganSertifikat(event.id, nilai.penandaTangan);
    simpanRedaksiSertifikat(event.id, nilai.redaksi);
    simpanWarnaHeaderSertifikat(event.id, nilai.warnaHeader);
    simpanTampilanSertifikat(event.id, nilai.tampilan);
    simpanUkuranFontSertifikat(event.id, ukuranBersih);
    setPengaturanOpen(false);
    toast({ title: 'Pengaturan sertifikat disimpan' });
  };

  const issuedForJenis = useMemo(
    () => new Set(sertifikat.filter(row => row.jenis === jenis && row.peserta_id).map(row => row.peserta_id)),
    [sertifikat, jenis],
  );

  // Penerima mengikuti tautan peserta ↔ panitia yang diatur di tab Peserta.
  const jumlahPanitia = useMemo(
    () => pesertaUntukJenisSertifikat(peserta, anggota, 'panitia').length,
    [peserta, anggota],
  );
  const eligible = useMemo(
    () => pesertaUntukJenisSertifikat(peserta, anggota, jenis).filter(row => !issuedForJenis.has(row.id)),
    [peserta, anggota, jenis, issuedForJenis],
  );
  const selectedEligible = eligible.filter(row => selectedCreate.has(row.id));

  const handleCreate = async () => {
    if (selectedEligible.length === 0) {
      toast({ title: 'Pilih minimal satu peserta', variant: 'destructive' });
      return;
    }
    setCreating(true);
    try {
      const result = await kegiatanPanitiaApi.createSertifikat(event.id, {
        jenis,
        tanggal_terbit: tanggalTerbit,
        status: statusTerbit,
        peserta_ids: selectedEligible.map(row => row.id),
      });
      setSelectedCreate(new Set());
      await onChanged();
      toast({
        title: `${result.created} sertifikat dibuat`,
        description: result.skipped ? `${result.skipped} dilewati karena sudah punya sertifikat jenis ini.` : undefined,
      });
    } catch (err) {
      toast({
        title: 'Gagal membuat sertifikat',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleManual = async () => {
    if (!manualNama.trim()) {
      toast({ title: 'Nama penerima wajib diisi', variant: 'destructive' });
      return;
    }
    setManualSaving(true);
    try {
      await kegiatanPanitiaApi.createSertifikat(event.id, {
        nama: manualNama.trim(),
        jenis,
        tanggal_terbit: tanggalTerbit,
        status: statusTerbit,
      });
      setManualOpen(false);
      setManualNama('');
      await onChanged();
      toast({ title: 'Sertifikat dibuat' });
    } catch (err) {
      toast({
        title: 'Gagal membuat sertifikat',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setManualSaving(false);
    }
  };

  const handleStatus = async (row: SertifikatRow, status: SertifikatStatus) => {
    if (row.status === status) return;
    setBusyId(row.id);
    try {
      await kegiatanPanitiaApi.updateSertifikat(event.id, row.id, { status });
      await onChanged();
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

  const handleDelete = async (row: SertifikatRow) => {
    const ok = await confirm({
      title: 'Hapus sertifikat ini?',
      description: `${row.nama} · ${row.nomor || 'tanpa nomor'}`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteSertifikat(event.id, row.id);
      setPrintSelected(prev => {
        if (!prev.has(row.id)) return prev;
        const next = new Set(prev);
        next.delete(row.id);
        return next;
      });
      await onChanged();
      toast({ title: 'Sertifikat dihapus' });
    } catch (err) {
      toast({
        title: 'Gagal menghapus sertifikat',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteSelected = async () => {
    const rows = sertifikat.filter(row => printSelected.has(row.id));
    if (rows.length === 0) {
      toast({ title: 'Pilih sertifikat yang ingin dihapus', variant: 'destructive' });
      return;
    }
    const ok = await confirm({
      title: `Hapus ${rows.length} sertifikat?`,
      description: 'Sertifikat yang dihapus tidak dapat dikembalikan.',
      confirmLabel: `Hapus ${rows.length}`,
      tone: 'danger',
    });
    if (!ok) return;
    setBulkDeleting(true);
    try {
      const result = await kegiatanPanitiaApi.deleteSertifikatBulk(event.id, rows.map(row => row.id));
      setPrintSelected(new Set());
      await onChanged();
      toast({ title: `${result.deleted} sertifikat dihapus` });
    } catch (err) {
      toast({
        title: 'Gagal menghapus sertifikat',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBulkDeleting(false);
    }
  };

  const printPicked = () => {
    const rows = sertifikat.filter(row => printSelected.has(row.id));
    if (rows.length === 0) {
      toast({ title: 'Pilih sertifikat yang ingin dicetak', variant: 'destructive' });
      return;
    }
    setPrintItems(rows);
  };

  const semuaSertifikatDipilih = sertifikat.length > 0
    && sertifikat.every(row => printSelected.has(row.id));
  const sebagianSertifikatDipilih = printSelected.size > 0 && !semuaSertifikatDipilih;
  const toggleSemuaSertifikat = () => {
    setPrintSelected(semuaSertifikatDipilih ? new Set() : new Set(sertifikat.map(row => row.id)));
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Desain sertifikat"
        icon={Palette}
        description="Template dipakai saat mencetak dan mengunduh PDF."
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setGaleriOpen(true)}>
              <LayoutTemplate className="mr-1.5 h-4 w-4" /> Pilih template
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPengaturanOpen(true)}>
              <PenLine className="mr-1.5 h-4 w-4" /> Pengaturan sertifikat
            </Button>
          </div>
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <SertifikatLembar
            template={template}
            data={dataContoh}
            tempatTanggal={tampilan.tempatTanggal}
            gambarTtd={gambarTtd}
            skala={0.24}
            kelas="rounded-md border shadow-sm"
          />
          <div className="space-y-1">
            <p className="text-sm font-medium">{template.nama}</p>
            <p className="text-sm text-muted-foreground">{template.deskripsi}</p>
            <p className="text-xs text-muted-foreground">
              {penandaTangan.length > 1 ? '2 penanda tangan' : '1 penanda tangan'}
              {penandaTangan[0]?.nama ? ` · ${penandaTangan[0].nama}` : ''}
            </p>
            <p className="line-clamp-1 text-xs text-muted-foreground">Redaksi: “{redaksi.pembuka} … {redaksi.kegiatan}”</p>
            <p className="text-xs text-muted-foreground">
              Pengaturan tampilan tersimpan di perangkat ini; tanda tangan & stempel tersimpan di server acara.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Terbitkan sertifikat"
        icon={Award}
        description="Nomor sertifikat dibuat otomatis berurutan dari kode acara."
      >
        {peserta.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada peserta untuk diberi sertifikat.</p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="srt-jenis">Jenis</Label>
                <Select value={jenis} onValueChange={value => { setJenis(value as SertifikatJenis); setSelectedCreate(new Set()); }}>
                  <SelectTrigger id="srt-jenis">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="peserta">Peserta</SelectItem>
                    <SelectItem value="panitia">Panitia</SelectItem>
                    <SelectItem value="narasumber">Narasumber</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="srt-tanggal">Tanggal terbit</Label>
                <Input
                  id="srt-tanggal"
                  type="date"
                  value={tanggalTerbit}
                  onChange={event => setTanggalTerbit(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="srt-status">Status awal</Label>
                <Select value={statusTerbit} onValueChange={value => setStatusTerbit(value as SertifikatStatus)}>
                  <SelectTrigger id="srt-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="terbit">Terbit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              {jenis === 'narasumber'
                ? 'Penerima narasumber dipilih dari semua peserta.'
                : jumlahPanitia > 0 && (jenis === 'panitia'
                  ? `${jumlahPanitia} peserta ditandai panitia. Atur tautannya dari tab Peserta.`
                  : `${jumlahPanitia} peserta panitia tidak dicantumkan di sini; terbitkan lewat jenis Panitia.`)}
            </p>

            {eligible.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {jenis === 'panitia' && jumlahPanitia === 0
                  ? 'Belum ada peserta yang ditandai sebagai panitia. Atur dari tab Peserta.'
                  : `Semua peserta sudah memiliki sertifikat jenis ${SERTIFIKAT_JENIS_LABEL[jenis].toLowerCase()}.`}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedCreate(new Set(eligible.map(row => row.id)))}
                  >
                    Pilih semua
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedCreate(new Set())}>
                    Kosongkan
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {eligible.length} peserta belum punya sertifikat jenis ini
                  </span>
                </div>

                <div className="max-h-72 overflow-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10" />
                        <TableHead>Nama</TableHead>
                        <TableHead>Lembaga</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {eligible.map(row => (
                        <TableRow key={row.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedCreate.has(row.id)}
                              onCheckedChange={() => setSelectedCreate(prev => toggleInSet(prev, row.id))}
                              aria-label={`Pilih ${row.nama}`}
                            />
                          </TableCell>
                          <TableCell className="font-medium">{row.nama}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{row.lembaga || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canEdit && (
                    <Button onClick={() => void handleCreate()} disabled={creating}>
                      {creating ? 'Menerbitkan...' : `Terbitkan ${selectedEligible.length} sertifikat`}
                    </Button>
                  )}
                </div>
              </>
            )}

            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setManualOpen(true)}>
                  <UserPlus className="mr-1.5 h-4 w-4" /> Penerima manual
                </Button>
              </div>
            )}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Sertifikat terbit"
        icon={PencilLine}
        description={`${sertifikat.length} sertifikat tercatat`}
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={printPicked} disabled={bulkDeleting}>
              <Printer className="mr-1.5 h-4 w-4" /> Cetak terpilih ({printSelected.size})
            </Button>
            {canEdit && (
              <Button
                size="sm"
                variant="outline"
                className="text-rose-600 dark:text-rose-400"
                onClick={() => void handleDeleteSelected()}
                disabled={bulkDeleting || printSelected.size === 0}
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                {bulkDeleting ? 'Menghapus...' : `Hapus terpilih (${printSelected.size})`}
              </Button>
            )}
          </div>
        )}
      >
        {sertifikat.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada sertifikat.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={semuaSertifikatDipilih ? true : sebagianSertifikatDipilih ? 'indeterminate' : false}
                      onCheckedChange={toggleSemuaSertifikat}
                      aria-label="Pilih semua sertifikat yang diterbitkan"
                    />
                  </TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>Nomor</TableHead>
                  <TableHead className="w-[130px]">Terbit</TableHead>
                  <TableHead className="w-[120px]">Status</TableHead>
                  <TableHead className="w-[90px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sertifikat.map(row => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Checkbox
                        checked={printSelected.has(row.id)}
                        onCheckedChange={() => setPrintSelected(prev => toggleInSet(prev, row.id))}
                        aria-label={`Pilih cetak ${row.nama}`}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{row.nama}</TableCell>
                    <TableCell className="text-sm">{SERTIFIKAT_JENIS_LABEL[row.jenis]}</TableCell>
                    <TableCell className="font-mono text-xs">{row.nomor || '—'}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {row.tanggal_terbit ? formatTanggalPendek(row.tanggal_terbit) : '—'}
                    </TableCell>
                    <TableCell>
                      {canEdit ? (
                        <Select
                          value={row.status}
                          onValueChange={value => void handleStatus(row, value as SertifikatStatus)}
                          disabled={busyId === row.id}
                        >
                          <SelectTrigger className="h-8 w-[100px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="terbit">Terbit</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <StatusBadge tone={row.status === 'terbit' ? 'success' : 'neutral'}>
                          {row.status === 'terbit' ? 'Terbit' : 'Draft'}
                        </StatusBadge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Cetak sertifikat ini"
                          onClick={() => setPrintItems([row])}
                        >
                          <Printer className="h-4 w-4" />
                        </Button>
                        {canEdit && (
                          <Button variant="ghost" size="icon" title="Hapus sertifikat" onClick={() => void handleDelete(row)}>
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
        )}
      </SectionCard>

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="w-[95vw] max-w-sm">
          <DialogHeader>
            <DialogTitle>Penerima manual</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="srt-manual-nama">Nama penerima</Label>
            <Input
              id="srt-manual-nama"
              value={manualNama}
              onChange={event => setManualNama(event.target.value)}
              placeholder="Nama di sertifikat"
            />
            <p className="text-xs text-muted-foreground">
              Untuk penerima di luar daftar peserta, misalnya narasumber atau tamu.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualOpen(false)} disabled={manualSaving}>Batal</Button>
            <Button onClick={() => void handleManual()} disabled={manualSaving}>
              {manualSaving ? 'Menyimpan...' : 'Buat Sertifikat'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {printItems && printItems.length > 0 && (
        <SertifikatPrintView
          event={event}
          template={template}
          penandaTangan={penandaTangan}
          redaksi={redaksi}
          tempatTanggal={tampilan.tempatTanggal}
          gambarTtd={gambarTtd}
          items={printItems}
          onClose={() => setPrintItems(null)}
        />
      )}

      <SertifikatGaleriDialog
        open={galeriOpen}
        onOpenChange={setGaleriOpen}
        templateAktif={templateId}
        data={dataContoh}
        warnaHeader={warnaHeader}
        tampilan={tampilan}
        ukuranFont={ukuranFont}
        onPilih={handlePilihTemplate}
      />

      <SertifikatPengaturanDialog
        open={pengaturanOpen}
        onOpenChange={setPengaturanOpen}
        nilai={{ penandaTangan, redaksi, warnaHeader, tampilan, ukuranFont, gambarTtd }}
        warnaHeaderBawaan={warnaBlokHeaderBawaan(templateDasar)}
        warnaBingkaiBawaan={warnaBingkaiBawaan(templateDasar)}
        warnaOrnamenBawaan={warnaOrnamenBawaan(templateDasar)}
        ukuranFontBawaan={ukuranFontBawaan(templateDasar)}
        onSimpan={handleSimpanPengaturan}
      />
    </div>
  );
}
