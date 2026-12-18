import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  RefreshCw,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { format, parseISO, subDays, addDays } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { getKeaktifanAccess } from '@/lib/keaktifanAccess';
import {
  ErrorState,
  PageHeader,
  PageShell,
  SearchInput,
  StatCard,
} from '@/components/layout';
import {
  keaktifanTahfizhApi,
  type GuruRekap,
  type HariLibur,
  type HarapanHarian,
  type HarianBaris,
} from '@/services/keaktifanTahfizhService';

// ─── Label & pewarna ──────────────────────────────────────────────────────────

const NAMA_HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const LABEL_KEGIATAN: Record<string, string> = {
  ziyadah: 'Ziyadah',
  setoran_harian: 'Setoran harian',
  ujian_pekanan_hafalan_lama: 'Ujian hafalan LAMA',
  ujian_pekanan_hafalan_baru: 'Ujian hafalan BARU',
  tidak_wajib: 'Tidak wajib',
};

const kegiatanLabel = (teks?: string | null) =>
  !teks ? '—' : teks.split('|').filter(Boolean).map(k => LABEL_KEGIATAN[k] || k).join(' + ');

const ALASAN_LABEL: Record<string, string> = {
  libur_pondok: 'Libur pondok',
  libur_lembaga: 'Libur lembaga',
  libur_halaqah: 'Halaqah libur',
  pengecualian: 'Pengecualian disetujui',
  hari_tidak_wajib: 'Memang bukan hari wajib',
  halaqah_belum_dipetakan: 'Halaqah belum dipetakan',
};

const alasanLabel = (teks?: string | null) => {
  if (!teks) return null;
  const kunci = teks.split(':')[0];
  return ALASAN_LABEL[kunci] || teks;
};

const predikatVariant = (predikat: string | null): 'default' | 'secondary' | 'outline' | 'destructive' => {
  if (predikat === 'Sangat Disiplin') return 'default';
  if (predikat === 'Disiplin') return 'secondary';
  if (predikat === 'Cukup Disiplin') return 'outline';
  return 'destructive';
};

const hariName = (tanggal: string) => {
  try {
    return NAMA_HARI[new Date(`${tanggal}T00:00:00`).getDay()];
  } catch {
    return '';
  }
};

type Urutan = 'persentase' | 'diisi' | 'entri' | 'nama';

// ─── Halaman ──────────────────────────────────────────────────────────────────

export default function KeaktifanGuruTahfizhPage() {
  const { role, position, roles, positions } = useAuth();
  const akses = useMemo(
    () => getKeaktifanAccess({ role, position, roles, positions }),
    [role, position, roles, positions]
  );
  const { toast } = useToast();

  const [tab, setTab] = useState(akses.pengelola ? 'peringkat' : 'saya');
  const [bulan, setBulan] = useState(() => format(new Date(), 'yyyy-MM'));
  const [tanggal, setTanggal] = useState(() => format(subDays(new Date(), 1), 'yyyy-MM-dd'));

  const [rekap, setRekap] = useState<Awaited<ReturnType<typeof keaktifanTahfizhApi.rekap>> | null>(null);
  const [harian, setHarian] = useState<Awaited<ReturnType<typeof keaktifanTahfizhApi.harian>> | null>(null);
  const [saya, setSaya] = useState<Awaited<ReturnType<typeof keaktifanTahfizhApi.saya>> | null>(null);
  const [harapan, setHarapan] = useState<HarapanHarian[]>([]);
  const [libur, setLibur] = useState<HariLibur[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'peringkat' | 'harian' | 'saya' | 'kalender' | null>(null);

  const [cari, setCari] = useState('');
  const [lembaga, setLembaga] = useState('all');
  const [urutan, setUrutan] = useState<Urutan>('persentase');
  const [hanyaBolong, setHanyaBolong] = useState(false);

  const [detail, setDetail] = useState<GuruRekap | null>(null);
  const [formLibur, setFormLibur] = useState({ tanggal: '', cakupan: 'pondok', kunci: '', jenis: 'libur', keterangan: '' });

  // ── Pemuat per tab ─────────────────────────────────────────────────────────

  const muatRekap = useCallback(async () => {
    setBusy('peringkat');
    setError('');
    try {
      setRekap(await keaktifanTahfizhApi.rekap(bulan));
    } catch (e: any) {
      setError(e?.message || 'Gagal memuat rekap.');
    } finally {
      setBusy(null);
    }
  }, [bulan]);

  const muatHarian = useCallback(async () => {
    setBusy('harian');
    setError('');
    try {
      setHarian(await keaktifanTahfizhApi.harian(tanggal));
    } catch (e: any) {
      setError(e?.message || 'Gagal memuat grid harian.');
    } finally {
      setBusy(null);
    }
  }, [tanggal]);

  const muatSaya = useCallback(async () => {
    setBusy('saya');
    setError('');
    try {
      setSaya(await keaktifanTahfizhApi.saya(bulan));
    } catch (e: any) {
      setError(e?.message || 'Gagal memuat rekap Anda.');
    } finally {
      setBusy(null);
    }
  }, [bulan]);

  const muatKalender = useCallback(async () => {
    setBusy('kalender');
    setError('');
    try {
      const [k, l] = await Promise.all([keaktifanTahfizhApi.kalender(), keaktifanTahfizhApi.libur(bulan)]);
      setHarapan(k.harapan || []);
      setLibur(l.libur || []);
    } catch (e: any) {
      setError(e?.message || 'Gagal memuat kalender.');
    } finally {
      setBusy(null);
    }
  }, [bulan]);

  useEffect(() => {
    if (tab === 'peringkat') void muatRekap();
    if (tab === 'harian') void muatHarian();
    if (tab === 'saya') void muatSaya();
    if (tab === 'kalender') void muatKalender();
  }, [tab, muatRekap, muatHarian, muatSaya, muatKalender]);

  // ── Turunan ────────────────────────────────────────────────────────────────

  const daftarBulan = useMemo(() => {
    const kini = new Date();
    return Array.from({ length: 18 }, (_, i) => {
      const d = new Date(kini.getFullYear(), kini.getMonth() - i, 1);
      return format(d, 'yyyy-MM');
    });
  }, []);

  const judulBulan = useMemo(() => {
    try {
      return format(parseISO(`${bulan}-01`), 'MMMM yyyy', { locale: localeId });
    } catch {
      return bulan;
    }
  }, [bulan]);

  const daftarLembaga = useMemo(() => {
    const s = new Set((rekap?.guru || []).map(g => (g.institution || '').trim()).filter(Boolean));
    return ['all', ...Array.from(s).sort()];
  }, [rekap]);

  const barisTampil = useMemo(() => {
    const guru = (rekap?.guru || []).filter(g => {
      if (lembaga !== 'all' && (g.institution || '').trim() !== lembaga) return false;
      if (cari.trim() && !g.nama.toLowerCase().includes(cari.trim().toLowerCase())) return false;
      if (hanyaBolong && !(g.hari_bolong > 0)) return false;
      return true;
    });
    const totalEntri = (g: GuruRekap) => g.ziyadah + g.murojaah + g.ujian_lama + g.ujian_baru + g.ujian_tanpa_hari;
    return [...guru].sort((a, b) => {
      if (urutan === 'nama') return a.nama.localeCompare(b.nama);
      if (urutan === 'diisi') return (b.persen_diisi_sendiri ?? -1) - (a.persen_diisi_sendiri ?? -1);
      if (urutan === 'entri') return totalEntri(b) - totalEntri(a);
      return (b.persentase ?? -1) - (a.persentase ?? -1);
    });
  }, [rekap, lembaga, cari, hanyaBolong, urutan]);

  const ringkasan = useMemo(() => {
    const guru = rekap?.guru || [];
    const dinilai = guru.filter(g => g.persentase !== null);
    return {
      guru: guru.length,
      dinilai: dinilai.length,
      rata: dinilai.length ? Math.round(dinilai.reduce((s, g) => s + (g.persentase || 0), 0) / dinilai.length) : 0,
      nol: guru.filter(g => g.persentase !== null && g.hari_terpenuhi === 0).length,
    };
  }, [rekap]);

  // ── Aksi ───────────────────────────────────────────────────────────────────

  const hitungUlang = async () => {
    setBusy('harian');
    try {
      const r = await keaktifanTahfizhApi.hitungUlang(tanggal);
      const hasil = r.hasil?.[0];
      toast({
        title: `Snapshot ${tanggal} dijalankan`,
        description: hasil
          ? `${hasil.ditulis} baris guru. Sumber: ${hasil.sumber_data}${hasil.catatan ? ` — ${hasil.catatan}` : ''}`
          : 'Tidak ada hasil kembali.',
      });
      await muatHarian();
    } catch (e: any) {
      toast({ title: 'Gagal menghitung ulang', description: e?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  const tambahLibur = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(formLibur.tanggal)) {
      toast({ title: 'Tanggal belum benar', description: 'Format harus YYYY-MM-DD.', variant: 'destructive' });
      return;
    }
    setBusy('kalender');
    try {
      await keaktifanTahfizhApi.tambahLibur(formLibur);
      toast({ title: 'Hari libur tercatat', description: `${formLibur.tanggal} tidak akan dihitung sebagai hari wajib.` });
      setFormLibur({ ...formLibur, tanggal: '', keterangan: '' });
      await muatKalender();
    } catch (e: any) {
      toast({ title: 'Gagal mencatat libur', description: e?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  const hapusLibur = async (id: string) => {
    setBusy('kalender');
    try {
      await keaktifanTahfizhApi.hapusLibur(id);
      await muatKalender();
    } catch (e: any) {
      toast({ title: 'Gagal menghapus', description: e?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  const unduhExcel = () => {
    if (!rekap) return;
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(
      barisTampil.map((g, i) => ({
        Peringkat: i + 1,
        Nama: g.nama,
        Lembaga: g.institution || '',
        'Hari wajib': g.hari_wajib,
        'Hari terisi': g.hari_terpenuhi,
        '%': g.persentase ?? '',
        Predikat: g.predikat || '',
        Ziyadah: g.ziyadah,
        "Muroja'ah": g.murojaah,
        'Ujian hafalan lama': g.ujian_lama,
        'Ujian hafalan baru': g.ujian_baru,
        'Ujian lain (PTS/Kenaikan Juz/Marhalah)': g.ujian_lain,
        'Hari sesuai jenis jadwal': g.hari_sesuai,
        'Santri terinput': g.santri_terinput,
        'Santri binaan': g.santri_binaan,
        '% diisi sendiri': g.persen_diisi_sendiri ?? '',
        'Entri penulis lain': g.penulis_orang_lain,
        'Entri penulis tak dikenal': g.penulis_tak_dikenal,
        'Hari bolong': g.hari_bolong,
        'Tanggal bolong': g.tanggal_bolong.join(', '),
      }))
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Peringkat');
    const meta = XLSX.utils.aoa_to_sheet([
      ['Laporan Keaktifan Guru Tahfizh'],
      ['Periode', rekap.bulan],
      ['Hari wajib tercatat', rekap.hari_wajib_tercatat],
      ['Catatan', rekap.catatan || '-'],
      ['Dibuat', format(new Date(), 'yyyy-MM-dd HH:mm')],
      [],
      ['Cara baca'],
      ['%', 'Hari wajib yang ada kegiatan tercatat apa pun, dari snapshot harian yang dibekukan — bukan dari API hidup.'],
      ['Hari sesuai jenis jadwal', 'Dari hari terisi di atas, berapa yang jenis kegiatannya memang dijadwalkan hari itu (mis. ziyadah pada Selasa). Selisihnya bukan malas, tapi kegiatan tercatat di luar jenis yang diharapkan.'],
      ['Predikat', 'Sangat Disiplin >= 80, Disiplin >= 65, Cukup Disiplin >= 45, sisanya Perlu Pembinaan.'],
      ['% diisi sendiri', 'Bagian entri yang penulisnya dikenali sebagai guru itu, dibagi entri yang penulisnya dikenali. Entri dari uid yang belum tertaut tidak dihitung di mana pun — angkanya ada di kolom terpisah.'],
      ['Libur & pengecualian', 'Hari yang libur atau dikecualikan tidak dihitung sebagai kewajiban.'],
    ]);
    XLSX.utils.book_append_sheet(wb, meta, 'Keterangan');
    XLSX.writeFile(wb, `Keaktifan_Guru_Tahfizh_${rekap.bulan}.xlsx`);
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  if (!akses.allowed) {
    return (
      <div className="w-full px-4 md:px-6 py-10 max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              Keaktifan Guru Tahfizh
            </CardTitle>
            <CardDescription>{akses.roleHint}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const kontrolBulan = (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={bulan} onValueChange={setBulan}>
        <SelectTrigger className="w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {daftarBulan.map(b => (
            <SelectItem key={b} value={b}>{format(parseISO(`${b}-01`), 'MMMM yyyy', { locale: localeId })}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const tabelKosong = (pesan: string) => (
    <div className="py-10 text-center text-sm text-muted-foreground">{pesan}</div>
  );

  return (
    <PageShell>
      <PageHeader
        title="Keaktifan Guru Tahfizh"
        description={`Rekap ${judulBulan} — dibekukan per hari, ${rekap?.hari_wajib_tercatat ?? 0} hari wajib tercatat.`}
        icon={Trophy}
        actions={kontrolBulan}
      />

      {error && (
        <ErrorState
          title="Gagal memuat rekap keaktifan"
          description={error}
          onRetry={() => void muatRekap()}
        />
      )}

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="w-full">
          {akses.pengelola && <TabsTrigger value="peringkat">Peringkat Guru</TabsTrigger>}
          {akses.pengelola && <TabsTrigger value="harian">Grid Harian</TabsTrigger>}
          {akses.pengelola && <TabsTrigger value="kalender">Kalender &amp; Libur</TabsTrigger>}
          <TabsTrigger value="saya">Rekap Saya</TabsTrigger>
        </TabsList>

        {/* ── PERINGKAT ── */}
        {akses.pengelola && (
          <TabsContent value="peringkat" className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard label="Guru di roster" value={String(ringkasan.guru)} icon={UserCheck} tone="primary" />
              <StatCard label="Rata-rata ketercapaian" value={`${ringkasan.rata}%`} icon={Trophy} tone="success" />
              <StatCard label="Belum ada hari terisi" value={String(ringkasan.nol)} icon={AlertTriangle} tone="warning" />
              <StatCard
                label="Hari wajib tercatat"
                value={String(rekap?.hari_wajib_tercatat ?? 0)}
                icon={CalendarDays}
                tone="info"
              />
            </div>

            {rekap?.catatan && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-2xl text-xs md:text-sm flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{rekap.catatan}</span>
              </div>
            )}

            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <SearchInput
                    value={cari}
                    onChange={setCari}
                    placeholder="Cari nama guru..."
                    ariaLabel="Cari nama guru"
                    className="min-w-[180px] flex-1"
                  />
                  <Select value={lembaga} onValueChange={setLembaga}>
                    <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {daftarLembaga.map(l => (
                        <SelectItem key={l} value={l}>{l === 'all' ? 'Semua lembaga' : l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={urutan} onValueChange={v => setUrutan(v as Urutan)}>
                    <SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="persentase">Urut: % hari terisi</SelectItem>
                      <SelectItem value="diisi">Urut: % diisi sendiri</SelectItem>
                      <SelectItem value="entri">Urut: jumlah entri</SelectItem>
                      <SelectItem value="nama">Urut: nama</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant={hanyaBolong ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setHanyaBolong(v => !v)}
                  >
                    Hanya ada bolong
                  </Button>
                  <Button variant="outline" size="sm" onClick={unduhExcel} disabled={!rekap}>
                    <Download className="h-4 w-4 mr-1.5" /> Excel
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void muatRekap()} disabled={busy === 'peringkat'}>
                    <RefreshCw className={`h-4 w-4 mr-1.5 ${busy === 'peringkat' ? 'animate-spin' : ''}`} /> Muat ulang
                  </Button>
                </div>

                <p className="text-[11px] md:text-xs text-muted-foreground">
                  "Terisi" berarti ada kegiatan apa pun tercatat hari itu — termasuk ujian non-pekanan seperti PTS; angka
                  "sesuai jenis jadwal" menunjukkan bagian yang memang dijadwalkan pada hari itu. Guru tanpa halaqah
                  terpetakan tidak dinilai. "Diisi sendiri" adalah bukti dari akun penulis tiap baris entri Mootaba'ah.
                  Angka rendah berarti akun penulis belum tertaut ke guru tersebut — bukan otomatis berarti entri dibuat
                  orang lain.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-0">
                {busy === 'peringkat' && !rekap ? (
                  <div className="flex items-center justify-center py-12 text-sm text-muted-foreground gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Memuat rekap...
                  </div>
                ) : barisTampil.length === 0 ? (
                  tabelKosong('Belum ada guru yang cocok dengan filter ini.')
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Nama</TableHead>
                          <TableHead className="min-w-[160px]">Hari terisi</TableHead>
                          <TableHead>Predikat</TableHead>
                          <TableHead className="text-right">Setoran Z/M</TableHead>
                          <TableHead className="text-right" title="Hafalan lama / hafalan baru / ujian lain (PTS, Kenaikan Juz, Marhalah)">Ujian L/B/L</TableHead>
                          <TableHead className="text-right">Santri</TableHead>
                          <TableHead className="text-right">Diisi sendiri</TableHead>
                          <TableHead className="text-right">Bolong</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {barisTampil.map((g, i) => (
                          <TableRow key={g.staff_id}>
                            <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                            <TableCell>
                              <div className="font-medium">{g.nama}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {g.institution || '—'}
                                {g.halaqah_dipetakan === 0 && ' · halaqah belum dipetakan'}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Progress value={g.persentase ?? 0} className="h-2 w-20" />
                                <span className="text-xs tabular-nums">
                                  {g.hari_terpenuhi}/{g.hari_wajib}
                                  {g.persentase !== null && ` (${g.persentase}%)`}
                                </span>
                              </div>
                              {g.persentase !== null && g.hari_sesuai < g.hari_terpenuhi && (
                                <div className="text-[11px] text-muted-foreground">
                                  {g.hari_sesuai} sesuai jenis jadwal
                                </div>
                              )}
                              {g.hari_dikecualikan > 0 && (
                                <div className="text-[11px] text-muted-foreground">
                                  +{g.hari_dikecualikan} dikecualikan
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              {g.predikat
                                ? <Badge variant={predikatVariant(g.predikat)} className="text-[10px]">{g.predikat}</Badge>
                                : <span className="text-xs text-muted-foreground">tidak dinilai</span>}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{g.ziyadah} / {g.murojaah}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{g.ujian_lama} / {g.ujian_baru} / {g.ujian_lain}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{g.santri_terinput}/{g.santri_binaan}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">
                              {g.persen_diisi_sendiri === null ? (
                                <span className="text-muted-foreground">
                                  {g.penulis_tak_dikenal > 0 ? 'belum bisa dinilai' : '—'}
                                </span>
                              ) : (
                                `${g.persen_diisi_sendiri}%`
                              )}
                              {g.penulis_tak_dikenal > 0 && (
                                <div className="text-[10px] text-muted-foreground">
                                  {g.penulis_tak_dikenal} penulis tak tertaut
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              {g.hari_bolong > 0 ? (
                                <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setDetail(g)}>
                                  {g.hari_bolong} tanggal
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ── GRID HARIAN ── */}
        {akses.pengelola && (
          <TabsContent value="harian" className="space-y-4">
            <Card>
              <CardContent className="p-4 flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setTanggal(t => format(subDays(parseISO(t), 1), 'yyyy-MM-dd'))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Input
                  type="date"
                  value={tanggal}
                  onChange={e => setTanggal(e.target.value)}
                  className="w-[170px]"
                />
                <Button variant="outline" size="sm" onClick={() => setTanggal(t => format(addDays(parseISO(t), 1), 'yyyy-MM-dd'))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium">{hariName(tanggal)}, {tanggal}</span>
                <div className="flex-1" />
                {akses.pengelolaSistem && (
                  <Button size="sm" onClick={() => void hitungUlang()} disabled={busy === 'harian'}>
                    {busy === 'harian'
                      ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                      : <RefreshCw className="h-4 w-4 mr-1.5" />}
                    Hitung ulang snapshot
                  </Button>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-0">
                {!harian || harian.tanggal !== tanggal ? (
                  <div className="flex items-center justify-center py-12 text-sm text-muted-foreground gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Memuat grid...
                  </div>
                ) : harian.baris.length === 0 ? (
                  tabelKosong('Belum ada snapshot untuk tanggal ini. Cron membekukan hari sebelumnya pada 03:00 WIB.')
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nama</TableHead>
                          <TableHead>Harapan hari itu</TableHead>
                          <TableHead className="text-right">Z</TableHead>
                          <TableHead className="text-right">M</TableHead>
                          <TableHead className="text-right">U-Lama</TableHead>
                          <TableHead className="text-right">U-Baru</TableHead>
                          <TableHead className="text-right" title="PTS, Kenaikan Juz, Marhalah, PAS">U-lain</TableHead>
                          <TableHead className="text-center">Status</TableHead>
                          <TableHead className="text-right">Penulis</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {harian.baris.map((b: HarianBaris) => (
                          <TableRow key={b.staff_id}>
                            <TableCell>
                              <div className="font-medium text-sm">{b.nama || b.staff_id}</div>
                              <div className="text-[11px] text-muted-foreground">{b.lembaga || b.institution || '—'}</div>
                            </TableCell>
                            <TableCell className="text-xs">
                              {b.hari_wajib === 1
                                ? kegiatanLabel(b.harapan)
                                : <span className="text-muted-foreground">{alasanLabel(b.alasan_bukan_wajib) || 'Tidak wajib'}</span>}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{b.entri_ziyadah}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{b.entri_murojaah}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{b.entri_ujian_lama}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{b.entri_ujian_baru}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{b.entri_ujian_lain}</TableCell>
                            <TableCell className="text-center">
                              {b.hari_wajib === 0 ? (
                                <span className="text-xs text-muted-foreground">—</span>
                              ) : b.terpenuhi === 1 ? (
                                <Badge variant="secondary" className="text-[10px]">terisi</Badge>
                              ) : (
                                <Badge variant="destructive" className="text-[10px]">bolong</Badge>
                              )}
                              {b.sesuai_aturan === 0 && b.terpenuhi === 1 && (
                                <div className="text-[10px] text-amber-700 mt-1">jenis tidak sesuai jadwal</div>
                              )}
                              {b.sumber_data === 'snapshot_lama' && (
                                <div className="text-[10px] text-muted-foreground mt-1">arsip lama (API mati)</div>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-xs">
                              {b.entri_penulis_sendiri}/{b.entri}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ── KALENDER & LIBUR ── */}
        {akses.pengelola && (
          <TabsContent value="kalender" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Kalender pekanan</CardTitle>
                <CardDescription>
                  Kegiatan yang diharapkan per lembaga dan hari. Hari yang tidak diharapkan tidak dihitung sebagai bolong.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Lembaga</TableHead>
                        {[1, 2, 3, 4, 5, 6, 0].map(h => <TableHead key={h}>{NAMA_HARI[h]}</TableHead>)}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {['SDITA', 'SMPITA', 'SMAITA', 'MTA'].map(lg => (
                        <TableRow key={lg}>
                          <TableCell className="font-medium">{lg}</TableCell>
                          {[1, 2, 3, 4, 5, 6, 0].map(h => {
                            const k = harapan.filter(x => x.lembaga === lg && x.hari === h);
                            return (
                              <TableCell key={h} className="text-[11px]">
                                {k.length === 0 ? <span className="text-muted-foreground">—</span> : k.map(x => (
                                  <div key={x.kegiatan}>{LABEL_KEGIATAN[x.kegiatan] || x.kegiatan}</div>
                                ))}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Hari libur {judulBulan}</CardTitle>
                <CardDescription>
                  Hari libur ditetapkan Kepala Sekolah. Guru tidak dinilai bolong pada hari-hari ini.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(akses.kepsek || akses.pengelolaSistem) && (
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">Tanggal</label>
                      <Input type="date" value={formLibur.tanggal} onChange={e => setFormLibur(f => ({ ...f, tanggal: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">Cakupan</label>
                      <Select value={formLibur.cakupan} onValueChange={v => setFormLibur(f => ({ ...f, cakupan: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pondok">Pondok</SelectItem>
                          <SelectItem value="lembaga">Lembaga</SelectItem>
                          <SelectItem value="halaqah">Halaqah</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">Kunci (lembaga/halaqah)</label>
                      <Input value={formLibur.kunci} onChange={e => setFormLibur(f => ({ ...f, kunci: e.target.value }))} placeholder="SDITA" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">Jenis</label>
                      <Select value={formLibur.jenis} onValueChange={v => setFormLibur(f => ({ ...f, jenis: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="libur">Libur</SelectItem>
                          <SelectItem value="libur_halaqah">Libur halaqah</SelectItem>
                          <SelectItem value="ujian">Ujian</SelectItem>
                          <SelectItem value="tahun_ajaran_baru">Tahun ajaran baru</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">Keterangan</label>
                      <Input value={formLibur.keterangan} onChange={e => setFormLibur(f => ({ ...f, keterangan: e.target.value }))} placeholder="Libur Maulid" />
                    </div>
                    <Button size="sm" onClick={() => void tambahLibur()} disabled={busy === 'kalender'}>
                      <CalendarDays className="h-4 w-4 mr-1.5" /> Catat
                    </Button>
                  </div>
                )}

                {libur.length === 0 ? (
                  tabelKosong('Belum ada hari libur tercatat bulan ini.')
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tanggal</TableHead>
                          <TableHead>Cakupan</TableHead>
                          <TableHead>Kunci</TableHead>
                          <TableHead>Jenis</TableHead>
                          <TableHead>Keterangan</TableHead>
                          <TableHead>Ditetapkan oleh</TableHead>
                          {(akses.kepsek || akses.pengelolaSistem) && <TableHead className="w-10" />}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {libur.map(l => (
                          <TableRow key={l.id}>
                            <TableCell className="text-xs">{l.tanggal} · {hariName(l.tanggal)}</TableCell>
                            <TableCell className="text-xs">{l.cakupan}</TableCell>
                            <TableCell className="text-xs">{l.kunci || '—'}</TableCell>
                            <TableCell className="text-xs">{l.jenis.replace(/_/g, ' ')}</TableCell>
                            <TableCell className="text-xs">{l.keterangan}</TableCell>
                            <TableCell className="text-xs">{l.ditetapkan_nama || l.ditetapkan_oleh}</TableCell>
                            {(akses.kepsek || akses.pengelolaSistem) && (
                              <TableCell>
                                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => void hapusLibur(l.id)}>
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ── REKAP SAYA ── */}
        <TabsContent value="saya" className="space-y-4">
          {saya && saya.guru.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-muted-foreground">
                <UserCheck className="h-5 w-5 mb-2" />
                Akun Anda belum tertaut ke baris kepegawaian guru tahfizh, jadi belum ada rekap pribadi.
              </CardContent>
            </Card>
          ) : saya ? (
            <>
              {saya.guru.map(g => (
                <Card key={g.staff_id}>
                  <CardContent className="p-4 flex flex-wrap items-center gap-4">
                    <div>
                      <div className="font-semibold">{g.nama}</div>
                      <div className="text-xs text-muted-foreground">{g.institution || '—'}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress value={g.persentase ?? 0} className="h-2 w-32" />
                      <span className="text-sm tabular-nums">{g.hari_terpenuhi}/{g.hari_wajib} hari</span>
                    </div>
                    {g.predikat && <Badge variant={predikatVariant(g.predikat)}>{g.predikat}</Badge>}
                    <div className="text-xs text-muted-foreground">
                      Ziyadah {g.ziyadah} · Muroja'ah {g.murojaah} · Ujian lama {g.ujian_lama} · Ujian baru {g.ujian_baru}
                    </div>
                  </CardContent>
                </Card>
              ))}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Rincian harian {judulBulan}</CardTitle>
                  <CardDescription>
                    Hari yang bolong bisa Anda sanggah bila penyebabnya libur atau pengecualian yang belum tercatat.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tanggal</TableHead>
                          <TableHead>Harapan</TableHead>
                          <TableHead className="text-right">Z</TableHead>
                          <TableHead className="text-right">M</TableHead>
                          <TableHead className="text-right">U-Lama</TableHead>
                          <TableHead className="text-right">U-Baru</TableHead>
                          <TableHead className="text-center">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {saya.harian.map(h => (
                          <TableRow key={h.tanggal}>
                            <TableCell className="text-xs">{h.tanggal} · {hariName(h.tanggal)}</TableCell>
                            <TableCell className="text-xs">
                              {h.hari_wajib === 1 ? kegiatanLabel(h.harapan) : <span className="text-muted-foreground">{alasanLabel(h.alasan_bukan_wajib) || 'Tidak wajib'}</span>}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{h.entri_ziyadah}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{h.entri_murojaah}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{h.entri_ujian_lama}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{h.entri_ujian_baru}</TableCell>
                            <TableCell className="text-center">
                              {h.hari_wajib === 0 ? (
                                <span className="text-xs text-muted-foreground">—</span>
                              ) : h.terpenuhi === 1 ? (
                                <Badge variant="secondary" className="text-[10px]">terisi</Badge>
                              ) : (
                                <Badge variant="destructive" className="text-[10px]">bolong</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat rekap Anda...
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={!!detail} onOpenChange={open => !open && setDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Tanggal bolong — {detail?.nama}</DialogTitle>
            <DialogDescription>
              {detail ? `${detail.hari_bolong} hari wajib tanpa kegiatan di bulan ${judulBulan}.` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {(detail?.tanggal_bolong || []).map(t => (
              <Badge key={t} variant="outline" className="text-[11px]">{t} · {hariName(t)}</Badge>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Bila penyebabnya libur pondok/lembaga atau izin yang sudah disetujui Kepala Sekolah tetapi belum tercatat,
            sampaikan ke penanggung jawab kalender agar hari itu dicatat — ia akan keluar dari perhitungan.
          </p>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
