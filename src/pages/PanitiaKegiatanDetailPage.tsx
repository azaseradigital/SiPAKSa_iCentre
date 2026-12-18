import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Award, CalendarCheck, CalendarDays, ListChecks, Pencil, Trash2, Users,
} from 'lucide-react';
import {
  PageHeader, PageShell, StatCard, StatusBadge, useConfirm,
} from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { KegiatanFormDialog } from '@/components/kegiatan/KegiatanFormDialog';
import { RingkasanTab } from '@/components/kegiatan/RingkasanTab';
import { TugasTab } from '@/components/kegiatan/TugasTab';
import { PesertaTab } from '@/components/kegiatan/PesertaTab';
import { RuangTab } from '@/components/kegiatan/RuangTab';
import { AnggotaTab } from '@/components/kegiatan/AnggotaTab';
import { RundownTab } from '@/components/kegiatan/RundownTab';
import { AbsensiTab } from '@/components/kegiatan/AbsensiTab';
import { SertifikatTab } from '@/components/kegiatan/SertifikatTab';
import { PendaftarTab } from '@/components/kegiatan/PendaftarTab';
import { SiaranTab } from '@/components/kegiatan/SiaranTab';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  KEGIATAN_STATUS_LABEL,
  formatRentangTanggal,
  hitungProgresTugas,
  todayWibIso,
} from '@/utils/kegiatanPanitia';
import { pisahkanPesertaPanitia } from '@/utils/kartuPesertaAnggota';
import type { KegiatanDetail, KegiatanStatus } from '@/types/kegiatanPanitia';

const STATUS_TONE: Record<KegiatanStatus, 'warning' | 'info' | 'success' | 'danger'> = {
  persiapan: 'warning',
  berjalan: 'info',
  selesai: 'success',
  batal: 'danger',
};

export default function PanitiaKegiatanDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { toast } = useToast();

  const [detail, setDetail] = useState<KegiatanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await kegiatanPanitiaApi.detail(id);
      setDetail(data);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail kegiatan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const progres = useMemo(
    () => hitungProgresTugas(detail?.tugas ?? [], todayWibIso()),
    [detail],
  );
  const jumlahHari = useMemo(
    () => new Set((detail?.rundown ?? []).map(row => row.tanggal)).size,
    [detail],
  );
  const jumlahAnggota = useMemo(() => {
    const panitia = detail?.anggota ?? [];
    const unik = pisahkanPesertaPanitia(detail?.peserta ?? [], panitia).pesertaUnik;
    return panitia.length + unik.length;
  }, [detail]);

  const handleDelete = async () => {
    if (!detail) return;
    const ok = await confirm({
      title: `Hapus "${detail.event.nama}"?`,
      description: 'Seluruh tugas, peserta, pendaftar, rundown, absensi, dan sertifikat acara ini ikut terhapus.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.deleteEvent(detail.event.id);
      toast({ title: 'Kegiatan dihapus' });
      navigate('/kegiatan-panitia');
    } catch (err) {
      toast({
        title: 'Gagal menghapus kegiatan',
        description: err instanceof Error ? err.message : 'Coba lagi.',
        variant: 'destructive',
      });
    }
  };

  if (loading && !detail) {
    return (
      <PageShell>
        <div className="p-10 text-center text-sm text-muted-foreground">Memuat kegiatan...</div>
      </PageShell>
    );
  }

  if (!detail) {
    return (
      <PageShell>
        <div className="space-y-4 p-10 text-center">
          <p className="text-sm text-rose-600 dark:text-rose-400">{error || 'Kegiatan tidak ditemukan.'}</p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()}>Coba lagi</Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('/kegiatan-panitia')}>Kembali</Button>
          </div>
        </div>
      </PageShell>
    );
  }

  const { event, tugas, peserta, anggota, rundown, absensi, sertifikat, pendaftaran = [], ruang = [], access } = detail;
  const hadir = peserta.filter(row => row.status_konfirmasi === 'hadir').length;
  const sertifikatTerbit = sertifikat.filter(row => row.status === 'terbit').length;

  return (
    <PageShell>
      <PageHeader
        icon={CalendarDays}
        eyebrow="Kegiatan & Acara"
        title={event.nama}
        description={[
          formatRentangTanggal(event.tanggal_mulai, event.tanggal_selesai),
          event.lokasi,
          event.ketua_nama ? `Ketua: ${event.ketua_nama}` : '',
        ].filter(Boolean).join(' · ')}
        meta={(
          <>
            <StatusBadge tone={STATUS_TONE[event.status]}>{KEGIATAN_STATUS_LABEL[event.status]}</StatusBadge>
            {event.kategori && <StatusBadge tone="neutral">{event.kategori}</StatusBadge>}
            {event.kode_sertifikat && <StatusBadge tone="neutral">Kode {event.kode_sertifikat}</StatusBadge>}
          </>
        )}
        actions={(
          <>
            <Button variant="outline" onClick={() => navigate('/kegiatan-panitia')}>
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Daftar
            </Button>
            {access.canEdit && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="mr-1.5 h-4 w-4" /> Ubah
              </Button>
            )}
            {access.canCreate && (
              <Button variant="outline" className="text-rose-600" onClick={() => void handleDelete()}>
                <Trash2 className="mr-1.5 h-4 w-4" /> Hapus
              </Button>
            )}
          </>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Progres persiapan"
          value={`${progres.persen}%`}
          hint={`${progres.selesai} dari ${progres.total} tugas selesai`}
          icon={ListChecks}
          tone={progres.terlambat > 0 ? 'warning' : 'success'}
        />
        <StatCard
          label="Peserta"
          value={`${hadir}/${peserta.length}`}
          hint="Sudah konfirmasi hadir"
          icon={Users}
          tone="info"
        />
        <StatCard
          label="Hari rundown"
          value={jumlahHari}
          hint={`${rundown.length} agenda tercatat`}
          icon={CalendarCheck}
          tone="primary"
        />
        <StatCard
          label="Sertifikat"
          value={`${sertifikatTerbit}/${sertifikat.length}`}
          hint="Terbit dari total sertifikat"
          icon={Award}
          tone="neutral"
        />
      </div>

      <Tabs defaultValue="ringkasan" className="space-y-4">
        <TabsList>
          <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
          <TabsTrigger value="tugas">Tugas ({tugas.length})</TabsTrigger>
          <TabsTrigger value="peserta">Peserta ({peserta.length})</TabsTrigger>
          <TabsTrigger value="ruang">Ruang</TabsTrigger>
          <TabsTrigger value="anggota">Anggota ({jumlahAnggota})</TabsTrigger>
          <TabsTrigger value="pendaftar">Pendaftar ({pendaftaran.length})</TabsTrigger>
          <TabsTrigger value="rundown">Rundown ({rundown.length})</TabsTrigger>
          <TabsTrigger value="siaran">Siaran</TabsTrigger>
          <TabsTrigger value="absensi">Absensi</TabsTrigger>
          <TabsTrigger value="sertifikat">Sertifikat ({sertifikat.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="ringkasan">
          <RingkasanTab
            event={event}
            tugas={tugas}
            peserta={peserta}
            anggota={anggota}
            canEdit={access.canEdit}
            finance={access.finance}
            onChanged={load}
          />
        </TabsContent>

        <TabsContent value="tugas">
          <TugasTab event={event} tugas={tugas} canEdit={access.canEdit} onChanged={load} />
        </TabsContent>

        <TabsContent value="peserta">
          <PesertaTab
            event={event}
            peserta={peserta}
            pendaftaran={pendaftaran}
            ruang={ruang}
            anggota={anggota}
            canEdit={access.canEdit}
            onChanged={load}
          />
        </TabsContent>

        <TabsContent value="ruang">
          <RuangTab
            event={event}
            peserta={peserta}
            pendaftaran={pendaftaran}
            ruang={ruang}
            anggota={anggota}
            canEdit={access.canEdit}
            onChanged={load}
          />
        </TabsContent>

        <TabsContent value="anggota">
          <AnggotaTab peserta={peserta} anggota={anggota} />
        </TabsContent>

        <TabsContent value="pendaftar">
          <PendaftarTab
            event={event}
            pendaftaran={pendaftaran}
            canEdit={access.canEdit}
            onChanged={load}
          />
        </TabsContent>

        <TabsContent value="rundown">
          <RundownTab event={event} rundown={rundown} canEdit={access.canEdit} onChanged={load} />
        </TabsContent>

        <TabsContent value="siaran">
          <SiaranTab event={event} canEdit={access.canEdit} />
        </TabsContent>

        <TabsContent value="absensi">
          <AbsensiTab
            event={event}
            rundown={rundown}
            peserta={peserta}
            absensi={absensi}
            pendaftaran={pendaftaran}
            ruang={ruang}
            anggota={anggota}
            canAbsen={access.canAbsen ?? access.canEdit}
            onChanged={load}
          />
        </TabsContent>

        <TabsContent value="sertifikat">
          <SertifikatTab
            event={event}
            peserta={peserta}
            anggota={anggota}
            sertifikat={sertifikat}
            canEdit={access.canEdit}
            onChanged={load}
          />
        </TabsContent>
      </Tabs>

      <KegiatanFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        initial={event}
        onSaved={() => { void load(); }}
      />
    </PageShell>
  );
}
