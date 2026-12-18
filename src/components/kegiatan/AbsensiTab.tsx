import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownAZ, ArrowUpAZ, CalendarCheck, CheckCheck, Download, QrCode } from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { QrScannerCard } from '@/components/QrScannerCard';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  ABSENSI_LABEL,
  ABSENSI_SESI,
  cariKartuScan,
  daftarTanggalAbsensi,
  formatTanggalId,
  formatTanggalPendek,
  hitungTercatatSesi,
  jamSesi,
  labelSesi,
  pesertaBelumSesi,
  rekapHarian,
  saringAbsensiHarian,
  sesiDariJamWib,
  todayWibIso,
  urutkanPesertaPerNama,
} from '@/utils/kegiatanPanitia';
import type { AbsensiSesi, ArahUrutNama, FilterAbsensi } from '@/utils/kegiatanPanitia';
import { putarNadaPindai } from '@/utils/bunyiPindai';
import {
  buatPdfDaftarHadirPeserta,
  daftarPesertaHadirSesi,
  namaBerkasDaftarHadirPeserta,
} from '@/utils/daftarHadirPesertaPdf';
import { kodePesertaAcara, petaKodePendaftaran } from '@/utils/kartuPesertaAnggota';
import { cn } from '@/lib/utils';
import type {
  AbsensiRow,
  AbsensiStatus,
  AnggotaRow,
  KegiatanRow,
  PendaftaranRow,
  PesertaRow,
  RuangRow,
  RundownRow,
} from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  rundown: RundownRow[];
  peserta: PesertaRow[];
  absensi: AbsensiRow[];
  pendaftaran?: PendaftaranRow[];
  ruang?: RuangRow[];
  anggota?: AnggotaRow[];
  canAbsen: boolean;
  onChanged: () => Promise<void> | void;
}

const STATUS_TONE: Record<AbsensiStatus, 'success' | 'info' | 'warning' | 'danger'> = {
  hadir: 'success',
  izin: 'info',
  sakit: 'warning',
  alfa: 'danger',
};

const SESI_PENDEK: Record<AbsensiSesi, string> = {
  pagi: 'Pagi',
  siang: 'Siang',
  pulang: 'Pulang',
};

/** Jam WIB `HH:MM` agar cocok dengan validasi server dan kolom sesi. */
const jamWibSekarang = (): string =>
  new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(11, 16);

export function AbsensiTab({
  event, rundown, peserta, absensi, pendaftaran = [], ruang = [], anggota = [], canAbsen, onChanged,
}: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const dates = useMemo(
    () => daftarTanggalAbsensi(rundown.map(row => row.tanggal), event.tanggal_mulai, event.tanggal_selesai),
    [rundown, event.tanggal_mulai, event.tanggal_selesai],
  );

  const today = todayWibIso();
  const [selected, setSelected] = useState('');
  const [busyId, setBusyId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [manual, setManual] = useState('');
  const [processing, setProcessing] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [sesi, setSesi] = useState<AbsensiSesi>(() => sesiDariJamWib(jamWibSekarang()));
  const [filter, setFilter] = useState<FilterAbsensi>('semua');
  const [arahNama, setArahNama] = useState<ArahUrutNama>('asc');
  const [riwayat, setRiwayat] = useState<{ id: string; nama: string; jam: string; catatan: string }[]>([]);

  const aktif = dates.includes(selected)
    ? selected
    : dates.includes(today)
      ? today
      : dates[0] || '';

  const recorded = useMemo(() => {
    const map = new Map<string, AbsensiRow>();
    for (const row of absensi) {
      if (row.tanggal === aktif) map.set(row.peserta_id, row);
    }
    return map;
  }, [absensi, aktif]);

  const rekap = rekapHarian(absensi, aktif);
  const definisiSesi = ABSENSI_SESI.find(item => item.id === sesi) || ABSENSI_SESI[0];
  const tercatatSesi = hitungTercatatSesi(absensi, aktif, sesi);
  const belumSesi = pesertaBelumSesi(peserta, absensi, aktif, sesi);

  const kodeByPeserta = useMemo(() => petaKodePendaftaran(pendaftaran), [pendaftaran]);
  const ruangById = useMemo(() => new Map(ruang.map(row => [row.id, row])), [ruang]);
  const pesertaUrut = useMemo(
    () => urutkanPesertaPerNama(peserta, arahNama),
    [peserta, arahNama],
  );
  const pesertaTampil = useMemo(
    () => saringAbsensiHarian(pesertaUrut, absensi, aktif, sesi, filter),
    [pesertaUrut, absensi, aktif, sesi, filter],
  );

  const setStatus = async (pesertaId: string, value: string) => {
    if (!aktif) return;
    if (value === 'belum') {
      const adaJam = ABSENSI_SESI.some(item => jamSesi(recorded.get(pesertaId), item.id));
      if (adaJam) {
        const ok = await confirm({
          title: 'Hapus catatan absensi hari ini?',
          description: `Jam pagi, siang, dan pulang peserta ini pada ${formatTanggalId(aktif)} ikut terhapus.`,
          confirmLabel: 'Hapus',
          tone: 'danger',
        });
        if (!ok) return;
      }
    }
    setBusyId(pesertaId);
    try {
      if (value === 'belum') {
        await kegiatanPanitiaApi.deleteAbsensi(event.id, pesertaId, aktif);
      } else {
        await kegiatanPanitiaApi.saveAbsensi(event.id, {
          peserta_id: pesertaId,
          tanggal: aktif,
          status: value,
        });
      }
      await onChanged();
    } catch (err) {
      toast({
        title: 'Gagal menyimpan absensi',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const markRemaining = async () => {
    const jumlah = belumSesi.length;
    if (jumlah === 0) {
      toast({ title: `Semua peserta sudah tercatat ${labelSesi(sesi)}` });
      return;
    }
    const ok = await confirm({
      title: `Tandai ${jumlah} peserta hadir?`,
      description: `Sesi ${labelSesi(sesi)} · ${formatTanggalId(aktif)}. Peserta yang sudah tercatat pada sesi ini tidak berubah.`,
      confirmLabel: 'Tandai hadir',
      tone: 'primary',
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      await kegiatanPanitiaApi.saveAbsensi(event.id, {
        peserta_ids: belumSesi.map(row => row.id),
        tanggal: aktif,
        status: 'hadir',
        sesi,
        waktu: jamWibSekarang(),
      });
      await onChanged();
      putarNadaPindai('berhasil');
      toast({ title: `${jumlah} peserta tercatat ${labelSesi(sesi)}` });
    } catch (err) {
      putarNadaPindai('gagal');
      toast({
        title: 'Gagal menyimpan absensi',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const catatScan = async (input: string) => {
    if (processing) return;
    const hasil = cariKartuScan(input, peserta, pendaftaran, anggota);
    if (!hasil.ok) {
      putarNadaPindai('gagal');
      if (hasil.alasan === 'panitia_tanpa_tautan') {
        toast({
          title: `Kartu panitia: ${hasil.anggota.nama}`,
          description: 'Panitia ini belum tertaut ke peserta acara, jadi absensi tidak dicatat. Tautkan dari tab Peserta bila ia juga peserta.',
          variant: 'warning',
        });
        return;
      }
      toast({
        title: 'Kartu tidak dikenali',
        description: hasil.alasan === 'kosong'
          ? 'Kode QR kosong. Coba pindai ulang.'
          : hasil.alasan === 'ganda'
            ? 'Ada lebih dari satu orang dengan nama itu. Pilih lewat daftar absensi.'
            : 'Kode tidak cocok dengan peserta atau panitia acara ini.',
        variant: 'destructive',
      });
      return;
    }
    if (!aktif) {
      toast({ title: 'Tanggal absensi belum dipilih', variant: 'destructive' });
      return;
    }
    // Panitia tertaut dicatat atas nama peserta; label ini membuat petugas
    // tahu kehadiran itu berasal dari kartu panitia, bukan kartu peserta.
    const labelKartu = hasil.jenis === 'panitia' ? 'kartu panitia · ' : '';
    const sebelum = recorded.get(hasil.peserta.id);
    const jamLama = jamSesi(sebelum, sesi);
    if (jamLama) {
      putarNadaPindai('ganda');
      setRiwayat(prev => [
        {
          id: hasil.peserta.id,
          nama: hasil.peserta.nama,
          jam: jamLama,
          catatan: `${labelKartu}ganda · ${SESI_PENDEK[sesi].toLowerCase()}`,
        },
        ...prev,
      ].slice(0, 6));
      setManual('');
      setCooldown(true);
      window.setTimeout(() => setCooldown(false), 1500);
      toast({
        title: `${hasil.peserta.nama} sudah tercatat`,
        description: `${hasil.jenis === 'panitia' ? 'Kartu panitia · ' : ''}${labelSesi(sesi)} pukul ${jamLama}. Scan ganda tidak disimpan.`,
        variant: 'warning',
      });
      return;
    }
    setProcessing(true);
    const waktu = jamWibSekarang();
    try {
      const tersimpan = await kegiatanPanitiaApi.saveAbsensi(event.id, {
        peserta_id: hasil.peserta.id,
        tanggal: aktif,
        status: 'hadir',
        sesi,
        waktu,
      });
      await onChanged();
      if (tersimpan.duplikat) {
        putarNadaPindai('ganda');
        toast({
          title: `${hasil.peserta.nama} sudah tercatat`,
          description: `${hasil.jenis === 'panitia' ? 'Kartu panitia · ' : ''}${labelSesi(sesi)} pukul ${tersimpan.waktu || waktu}. Scan ganda tidak disimpan.`,
          variant: 'warning',
        });
        return;
      }
      putarNadaPindai('berhasil');
      setRiwayat(prev => [
        {
          id: hasil.peserta.id,
          nama: hasil.peserta.nama,
          jam: waktu,
          catatan: sebelum?.status && sebelum.status !== 'hadir'
            ? `${labelKartu}${labelSesi(sesi).toLowerCase()} · diubah dari ${ABSENSI_LABEL[sebelum.status]}`
            : `${labelKartu}${labelSesi(sesi).toLowerCase()}`,
        },
        ...prev,
      ].slice(0, 6));
      setManual('');
      setCooldown(true);
      window.setTimeout(() => setCooldown(false), 1500);
      toast({
        title: `${hasil.peserta.nama} tercatat ${labelSesi(sesi).toLowerCase()}`,
        description: `${hasil.jenis === 'panitia' ? 'Kartu panitia · ' : ''}Pukul ${waktu} · ${formatTanggalId(aktif)}`,
        variant: 'success',
      });
    } catch (err) {
      putarNadaPindai('gagal');
      toast({
        title: 'Gagal menyimpan absensi',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const catatRef = useRef(catatScan);
  useEffect(() => {
    catatRef.current = catatScan;
  });

  const handleScan = useCallback((teks: string) => {
    void catatRef.current(teks);
  }, []);

  const handleScanFailure = useCallback((pesan: string) => {
    toast({ title: 'Kamera tidak dapat dipakai', description: pesan, variant: 'destructive' });
  }, [toast]);

  const handleUnduhDaftarHadir = () => {
    if (!aktif) {
      toast({ title: 'Tanggal absensi belum dipilih', variant: 'destructive' });
      return;
    }
    const hadir = daftarPesertaHadirSesi(peserta, absensi, aktif, sesi);
    if (hadir.length === 0) {
      toast({
        title: `Belum ada peserta hadir pada sesi ${labelSesi(sesi)}`,
        variant: 'destructive',
      });
      return;
    }
    try {
      const pdf = buatPdfDaftarHadirPeserta({
        event,
        peserta,
        absensi,
        ruang,
        kodeByPeserta,
        tanggal: aktif,
        sesi,
      });
      pdf.save(namaBerkasDaftarHadirPeserta(event.id, aktif));
      toast({
        title: 'Daftar hadir peserta diunduh',
        description: `${hadir.length} peserta hadir · ${labelSesi(sesi)} · ${formatTanggalId(aktif)} · ${pdf.getNumberOfPages()} halaman A4.`,
      });
    } catch (err) {
      toast({
        title: 'Gagal mengunduh daftar hadir',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  return (
    <SectionCard
      title="Absensi harian"
      icon={CalendarCheck}
      description="Tiga sesi per hari: masuk pagi, masuk siang, dan pulang. Kehadiran bisa diubah kapan saja."
      actions={(
        <Button
          size="sm"
          variant="outline"
          onClick={handleUnduhDaftarHadir}
          disabled={!aktif || tercatatSesi === 0}
          title={`Unduh daftar hadir peserta sesi ${labelSesi(sesi)} sebagai PDF A4`}
        >
          <Download className="mr-1.5 h-4 w-4" /> Unduh PDF
        </Button>
      )}
    >
      {peserta.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada peserta untuk diabsen.</p>
      ) : dates.length === 0 ? (
        <p className="text-sm text-muted-foreground">Rentang tanggal acara belum diisi.</p>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {dates.map(tanggal => (
              <Button
                key={tanggal}
                size="sm"
                variant={tanggal === aktif ? 'default' : 'outline'}
                className="h-8"
                onClick={() => setSelected(tanggal)}
              >
                {formatTanggalPendek(tanggal)}
              </Button>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-2">
              {ABSENSI_SESI.map(item => {
                const jumlah = hitungTercatatSesi(absensi, aktif, item.id);
                const sesiTercatat = item.id === sesi && filter === 'tercatat';
                return (
                  <Button
                    key={item.id}
                    size="sm"
                    variant={item.id === sesi ? 'default' : 'outline'}
                    className="h-8"
                    onClick={() => {
                      setSesi(item.id);
                      setFilter(sesiTercatat ? 'semua' : 'tercatat');
                    }}
                    title={sesiTercatat
                      ? 'Klik lagi untuk menampilkan semua peserta.'
                      : 'Tampilkan hanya peserta yang sudah tercatat pada sesi ini.'}
                  >
                    {item.label}
                    <span className="ml-2 rounded bg-black/10 px-1.5 py-0.5 text-[11px] font-semibold dark:bg-white/20">
                      {jumlah}
                    </span>
                  </Button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              {labelSesi(sesi)} · {definisiSesi.jendela} WIB. Sesi bawaan mengikuti jam sekarang.
              {filter === 'tercatat' && ' Daftar hanya menampilkan peserta yang sudah tercatat pada sesi ini.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{formatTanggalId(aktif)}</span>
            {([
              { kunci: 'tercatat', tone: 'success', label: 'Tercatat', jumlah: tercatatSesi },
              { kunci: 'belum', tone: 'neutral', label: 'Belum', jumlah: belumSesi.length },
              { kunci: 'izin', tone: 'info', label: 'Izin', jumlah: rekap.izin },
              { kunci: 'sakit', tone: 'warning', label: 'Sakit', jumlah: rekap.sakit },
              { kunci: 'alfa', tone: 'danger', label: 'Alfa', jumlah: rekap.alfa },
            ] as const).map(item => {
              const aktifFilter = filter === item.kunci;
              return (
                <button
                  key={item.kunci}
                  type="button"
                  aria-pressed={aktifFilter}
                  onClick={() => setFilter(prev => (prev === item.kunci ? 'semua' : item.kunci))}
                  title={aktifFilter
                    ? 'Klik lagi untuk menampilkan semua peserta.'
                    : `Tampilkan hanya peserta ${item.label.toLowerCase()}.`}
                  className={cn(
                    'rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    aktifFilter && 'ring-2 ring-slate-900/40 ring-offset-2 ring-offset-background dark:ring-white/70',
                  )}
                >
                  <StatusBadge tone={item.tone}>{item.label} {item.jumlah}</StatusBadge>
                </button>
              );
            })}
            {filter !== 'semua' && (
              <span className="text-xs text-muted-foreground">
                Menampilkan {pesertaTampil.length} dari {peserta.length} peserta
              </span>
            )}
          </div>

          {canAbsen && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void markRemaining()}
                disabled={bulkBusy || belumSesi.length === 0}
              >
                <CheckCheck className="mr-1.5 h-4 w-4" />
                {bulkBusy ? 'Menyimpan...' : `Tandai ${belumSesi.length} hadir · ${labelSesi(sesi)}`}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setScanOpen(true)}
                disabled={peserta.length === 0}
              >
                <QrCode className="mr-1.5 h-4 w-4" /> Pindai QR
              </Button>
            </div>
          )}

          {pesertaTampil.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              Tidak ada peserta pada filter ini.
            </p>
          ) : (
          <div className="overflow-x-auto">
            <Table className="[&_th]:border-r [&_td]:border-r [&_th:last-child]:border-r-0 [&_td:last-child]:border-r-0">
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
                      Nama peserta
                      {arahNama === 'asc'
                        ? <ArrowDownAZ className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                        : <ArrowUpAZ className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />}
                    </button>
                  </TableHead>
                  <TableHead>Lembaga</TableHead>
                  <TableHead>Ruangan</TableHead>
                  {ABSENSI_SESI.map(item => (
                    <TableHead key={item.id} className="w-[76px] whitespace-nowrap">
                      {SESI_PENDEK[item.id]}
                    </TableHead>
                  ))}
                  <TableHead className="w-[170px]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pesertaTampil.map(row => {
                  const current = recorded.get(row.id);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {kodePesertaAcara(row.id, kodeByPeserta)}
                      </TableCell>
                      <TableCell className="font-medium text-slate-900 dark:text-slate-100">{row.nama}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.lembaga || '—'}{row.unit ? ` · ${row.unit}` : ''}
                      </TableCell>
                      <TableCell className="text-sm">
                        {ruangById.get((row.ruang_id || '').trim())?.nama || (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      {ABSENSI_SESI.map(item => {
                        const jam = jamSesi(current, item.id);
                        return (
                          <TableCell key={item.id} className="text-xs">
                            <span
                              className={
                                jam
                                  ? 'font-semibold tabular-nums text-slate-900 dark:text-slate-100'
                                  : 'text-muted-foreground'
                              }
                            >
                              {jam || '—'}
                            </span>
                          </TableCell>
                        );
                      })}
                      <TableCell>
                        {canAbsen ? (
                          <Select
                            value={current?.status ?? 'belum'}
                            onValueChange={value => void setStatus(row.id, value)}
                            disabled={busyId === row.id}
                          >
                            <SelectTrigger className="h-8 w-[150px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="belum">Belum dicatat</SelectItem>
                              <SelectItem value="hadir">Hadir</SelectItem>
                              <SelectItem value="izin">Izin</SelectItem>
                              <SelectItem value="sakit">Sakit</SelectItem>
                              <SelectItem value="alfa">Alfa</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : current ? (
                          <StatusBadge tone={STATUS_TONE[current.status]}>
                            {ABSENSI_LABEL[current.status]}
                          </StatusBadge>
                        ) : (
                          <span className="text-sm text-muted-foreground">Belum dicatat</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          )}
        </div>
      )}

      <Dialog open={scanOpen} onOpenChange={setScanOpen}>
        <DialogContent className="w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pindai kehadiran</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Mencatat sesi <span className="font-medium text-foreground">{labelSesi(sesi)}</span> untuk{' '}
            {aktif ? formatTanggalId(aktif) : 'tanggal yang belum dipilih'}.
          </p>
          <div className="flex flex-wrap gap-2">
            {ABSENSI_SESI.map(item => (
              <Button
                key={item.id}
                size="sm"
                variant={item.id === sesi ? 'default' : 'outline'}
                className="h-8"
                onClick={() => setSesi(item.id)}
                disabled={processing}
              >
                {item.label}
              </Button>
            ))}
          </div>
          <QrScannerCard
            title="Pindai kartu peserta atau panitia"
            description="Kartu panitia dicatat bila panitia itu tertaut ke peserta. Satu kartu hanya tercatat sekali per sesi."
            onScanSuccess={handleScan}
            onScanFailure={handleScanFailure}
            isProcessing={processing}
            isScannerPaused={processing || cooldown}
          />
          <div className="space-y-1.5">
            <Label htmlFor="scan-manual">Kode pendaftaran, ID peserta, atau ID panitia</Label>
            <div className="flex gap-2">
              <Input
                id="scan-manual"
                value={manual}
                onChange={e => setManual(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void catatScan(manual);
                  }
                }}
                placeholder="Contoh: WKP-D001 atau PNT-1A2B3C4D"
              />
              <Button onClick={() => void catatScan(manual)} disabled={processing || !manual.trim()}>
                Catat
              </Button>
            </div>
          </div>
          {riwayat.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Tercatat baru saja</p>
              <ul className="space-y-1 text-sm">
                {riwayat.map((item, index) => (
                  <li key={`${item.id}-${item.jam}-${index}`} className="flex justify-between gap-3">
                    <span className="text-slate-900 dark:text-slate-100">{item.nama}</span>
                    <span className="text-muted-foreground">{item.jam} · {item.catatan}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
