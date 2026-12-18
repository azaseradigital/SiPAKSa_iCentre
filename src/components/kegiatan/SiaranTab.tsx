import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileUp,
  Loader2,
  Megaphone,
  MonitorPlay,
  Presentation,
  Radio,
  Trash2,
  Upload,
  Youtube,
} from 'lucide-react';
import { SectionCard, StatusBadge, useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import { uploadToCloudinarySigned } from '@/services/cloudinaryUpload';
import {
  halamanValid,
  parseVideoSiaran,
  TAMPILAN_SIARAN_LABEL,
  urlSiaranPublik,
} from '@/utils/siaranKegiatan';
import { namaBerkasSlide, renderPdfJadiGambar } from '@/utils/siaranPdf';
import type {
  KegiatanRow,
  SiaranMateri,
  SiaranPanelInfo,
  SiaranState,
} from '@/types/kegiatanPanitia';

interface Props {
  event: KegiatanRow;
  canEdit: boolean;
}

const MAKS_PDF_BYTES = 60 * 1024 * 1024;
const MAKS_GAMBAR_BYTES = 10 * 1024 * 1024;
const MAKS_GAMBAR_FILES = 200;

const pesanError = (err: unknown, cadangan: string): string =>
  err instanceof Error && err.message ? err.message : cadangan;

const formatWaktuWib = (iso: string): string => {
  if (!iso) return '';
  const waktu = new Date(iso);
  if (Number.isNaN(waktu.getTime())) return '';
  return waktu.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })
    .replace('.', ':') + ' WIB';
};

export function SiaranTab({ event, canEdit }: Props) {
  const confirm = useConfirm();
  const { toast } = useToast();

  const [panel, setPanel] = useState<SiaranPanelInfo | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);

  const [judulMateri, setJudulMateri] = useState('');
  const [berkas, setBerkas] = useState<File[]>([]);
  const [mengunggah, setMengunggah] = useState(false);
  const [progresUnggah, setProgresUnggah] = useState('');
  const inputBerkasRef = useRef<HTMLInputElement | null>(null);

  const [pengumumanDraft, setPengumumanDraft] = useState('');
  const [videoDraft, setVideoDraft] = useState('');

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const data = await kegiatanPanitiaApi.siaranPanel(event.id);
      setPanel(data);
      setPengumumanDraft(data.state.pengumuman);
      setVideoDraft(data.state.video_url);
      setGalat('');
    } catch (err) {
      setGalat(pesanError(err, 'Gagal memuat data siaran.'));
    } finally {
      setMemuat(false);
    }
  }, [event.id]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const tautan = useMemo(
    () => urlSiaranPublik(event.id, typeof window === 'undefined' ? '' : window.location.origin),
    [event.id],
  );

  const kirimState = async (perubahan: Partial<SiaranState>) => {
    if (!panel) return;
    const merged = { ...panel.state, ...perubahan };
    setMenyimpan(true);
    try {
      const { state } = await kegiatanPanitiaApi.simpanSiaran(event.id, {
        aktif: merged.aktif,
        tampilan: merged.tampilan,
        materi_id: merged.materi_id,
        halaman: merged.halaman,
        pengumuman: merged.pengumuman,
        video_url: merged.video_url,
      });
      setPanel(prev => (prev ? { ...prev, state } : prev));
    } catch (err) {
      toast({
        title: 'Gagal mengubah tampilan siaran',
        description: pesanError(err, 'Coba lagi.'),
        variant: 'destructive',
      });
    } finally {
      setMenyimpan(false);
    }
  };

  const salinTautan = async () => {
    try {
      await navigator.clipboard.writeText(tautan);
      toast({ title: 'Tautan siaran disalin', description: 'Bagikan ke operator proyektor di setiap ruang.' });
    } catch {
      toast({
        title: 'Tidak bisa menyalin otomatis',
        description: 'Pilih teks tautan lalu salin manual.',
        variant: 'destructive',
      });
    }
  };

  const resetFormMateri = () => {
    setJudulMateri('');
    setBerkas([]);
    if (inputBerkasRef.current) inputBerkasRef.current.value = '';
  };

  const handleUnggah = async () => {
    if (!canEdit || mengunggah) return;
    const judul = judulMateri.trim();
    if (!judul) {
      toast({ title: 'Judul materi wajib diisi', variant: 'destructive' });
      return;
    }
    if (berkas.length === 0) {
      toast({ title: 'Pilih berkas PDF atau gambar slide', variant: 'destructive' });
      return;
    }
    const adaPdf = berkas.some(file => file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
    if (adaPdf && berkas.length > 1) {
      toast({
        title: 'Unggah PDF satu per satu',
        description: 'Pilih satu berkas PDF, atau beberapa gambar slide sekaligus.',
        variant: 'destructive',
      });
      return;
    }
    if (!adaPdf && berkas.length > MAKS_GAMBAR_FILES) {
      toast({ title: `Maksimal ${MAKS_GAMBAR_FILES} gambar per materi`, variant: 'destructive' });
      return;
    }

    setMengunggah(true);
    try {
      const folder = `sipaksa/kegiatan-siaran/${event.id}`;
      const urls: string[] = [];
      if (adaPdf) {
        const pdf = berkas[0];
        if (pdf.size > MAKS_PDF_BYTES) throw new Error('Ukuran PDF maksimal 60 MB.');
        setProgresUnggah('Membaca halaman PDF...');
        const potongan = await renderPdfJadiGambar(pdf, ({ selesai, total }) => {
          setProgresUnggah(`Merender halaman ${selesai}/${total}...`);
        });
        const dasar = pdf.name.replace(/\.pdf$/i, '');
        for (let i = 0; i < potongan.length; i += 1) {
          setProgresUnggah(`Mengunggah slide ${i + 1}/${potongan.length}...`);
          urls.push(await uploadToCloudinarySigned(potongan[i], namaBerkasSlide(dasar, i + 1), {
            resourceType: 'image',
            folder,
          }));
        }
      } else {
        for (let i = 0; i < berkas.length; i += 1) {
          const file = berkas[i];
          if (!file.type.startsWith('image/')) {
            throw new Error(`Berkas "${file.name}" bukan gambar JPG/PNG/WebP.`);
          }
          if (file.size > MAKS_GAMBAR_BYTES) {
            throw new Error(`Ukuran "${file.name}" melebihi 10 MB.`);
          }
          setProgresUnggah(`Mengunggah slide ${i + 1}/${berkas.length}...`);
          urls.push(await uploadToCloudinarySigned(file, namaBerkasSlide(file.name.replace(/\.[^.]+$/, ''), i + 1), {
            resourceType: 'image',
            folder,
          }));
        }
      }
      await kegiatanPanitiaApi.simpanSiaranMateri(event.id, { judul, slides: urls });
      toast({ title: 'Materi siap ditampilkan', description: `${urls.length} slide tersimpan.` });
      resetFormMateri();
      await muat();
    } catch (err) {
      toast({
        title: 'Gagal mengunggah materi',
        description: pesanError(err, 'Coba lagi beberapa saat.'),
        variant: 'destructive',
      });
    } finally {
      setMengunggah(false);
      setProgresUnggah('');
    }
  };

  const handleHapusMateri = async (materi: SiaranMateri) => {
    const ok = await confirm({
      title: `Hapus materi "${materi.judul}"?`,
      description: 'Materi dan semua slide-nya tidak dapat ditampilkan lagi di proyektor.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await kegiatanPanitiaApi.hapusSiaranMateri(event.id, materi.id);
      toast({ title: 'Materi dihapus' });
      await muat();
    } catch (err) {
      toast({
        title: 'Gagal menghapus materi',
        description: pesanError(err, 'Coba lagi.'),
        variant: 'destructive',
      });
    }
  };

  if (memuat && !panel) {
    return (
      <SectionCard title="Siaran proyektor" icon={MonitorPlay}>
        <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat data siaran...
        </div>
      </SectionCard>
    );
  }

  if (!panel) {
    return (
      <SectionCard title="Siaran proyektor" icon={MonitorPlay}>
        <div className="space-y-3 py-4 text-sm">
          <p className="text-rose-600 dark:text-rose-400">{galat || 'Data siaran tidak dapat dimuat.'}</p>
          <Button variant="outline" size="sm" onClick={() => void muat()}>Coba lagi</Button>
        </div>
      </SectionCard>
    );
  }

  const { state, materi } = panel;
  const materiAktif = materi.find(item => item.id === state.materi_id) ?? null;
  const jumlahSlideAktif = materiAktif?.slides.length ?? 0;
  const halamanAktif = halamanValid(state.halaman, jumlahSlideAktif);
  const materiTayang = state.aktif && state.tampilan === 'materi' && Boolean(materiAktif);
  const pengumumanTayang = state.aktif && state.tampilan === 'pengumuman';
  const videoTayang = state.aktif && state.tampilan === 'video';

  return (
    <div className="space-y-4">
      <SectionCard
        title="Siaran proyektor"
        description="Satu tampilan yang sama untuk proyektor di semua ruang. Operator cukup mengatur dari panel ini; layar proyektor mengikuti dalam beberapa detik."
        icon={MonitorPlay}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={state.aktif ? 'success' : 'neutral'}>
              {state.aktif ? 'Siaran aktif' : 'Siaran nonaktif'}
            </StatusBadge>
            <StatusBadge tone="info">
              Tampilan: {TAMPILAN_SIARAN_LABEL[state.tampilan] ?? state.tampilan}
            </StatusBadge>
            {state.diubah_pada && (
              <span className="text-xs text-muted-foreground">
                Diperbarui {formatWaktuWib(state.diubah_pada)}
                {state.diubah_oleh ? ` oleh ${state.diubah_oleh}` : ''}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="siaran-tautan">Tautan proyektor (bagikan ke operator ruang)</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="siaran-tautan"
                readOnly
                value={tautan}
                onFocus={e => e.currentTarget.select()}
                className="font-mono text-xs"
              />
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => void salinTautan()}>
                  <Copy className="mr-1.5 h-4 w-4" /> Salin
                </Button>
                <Button type="button" variant="outline" asChild>
                  <a href={tautan} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1.5 h-4 w-4" /> Buka
                  </a>
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Buka tautan ini di browser proyektor (mode layar penuh dengan F11). Tanpa login.
            </p>
          </div>

          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={state.aktif ? 'outline' : 'default'}
                disabled={menyimpan}
                onClick={() => void kirimState({ aktif: !state.aktif })}
              >
                <Radio className="mr-1.5 h-4 w-4" />
                {state.aktif ? 'Hentikan siaran' : 'Mulai siaran'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={menyimpan}
                onClick={() => void kirimState({
                  aktif: true,
                  tampilan: 'idle',
                  materi_id: state.materi_id,
                  pengumuman: state.pengumuman,
                  video_url: state.video_url,
                })}
              >
                Tampilkan layar menunggu
              </Button>
            </div>
          )}

          {!canEdit && (
            <p className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Hanya panitia yang berhak mengubah data acara yang dapat mengendalikan siaran.
            </p>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Materi & slide"
        description="Unggah PDF (diubah menjadi gambar per halaman) atau gambar slide JPG/PNG/WebP."
        icon={Presentation}
      >
        <div className="space-y-4">
          {canEdit && (
            <div className="space-y-3 rounded-lg border p-3 sm:p-4">
              <div className="space-y-1.5">
                <Label htmlFor="siaran-judul-materi">Judul materi</Label>
                <Input
                  id="siaran-judul-materi"
                  value={judulMateri}
                  onChange={e => setJudulMateri(e.target.value)}
                  placeholder="Contoh: Pengasuhan Berbasis Fitrah"
                  maxLength={200}
                  disabled={mengunggah}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="siaran-berkas">Berkas materi</Label>
                <Input
                  id="siaran-berkas"
                  ref={inputBerkasRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  multiple
                  disabled={mengunggah}
                  onChange={e => setBerkas(Array.from(e.target.files || []))}
                />
                <p className="text-xs text-muted-foreground">
                  Satu PDF (maks. 60 MB) atau beberapa gambar slide sekaligus. PDF dirender di browser
                  menjadi gambar agar tampil cepat dan seragam di semua proyektor.
                </p>
                {berkas.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Dipilih: {berkas.length === 1 ? berkas[0].name : `${berkas.length} berkas`}
                  </p>
                )}
              </div>
              <Button type="button" onClick={() => void handleUnggah()} disabled={mengunggah}>
                {mengunggah ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    {progresUnggah || 'Mengunggah...'}
                  </>
                ) : (
                  <>
                    <Upload className="mr-1.5 h-4 w-4" /> Unggah materi
                  </>
                )}
              </Button>
            </div>
          )}

          {materi.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Belum ada materi. Unggah PDF atau gambar slide untuk ditampilkan di proyektor.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {materi.map(item => {
                const tayang = materiTayang && item.id === state.materi_id;
                return (
                  <div key={item.id} className="flex gap-3 rounded-lg border p-3">
                    <img
                      src={item.slides[0]}
                      alt={`Slide pembuka ${item.judul}`}
                      className="h-16 w-24 shrink-0 rounded bg-muted object-cover"
                      loading="lazy"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" title={item.judul}>{item.judul}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.slides.length} slide</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {tayang ? (
                          <StatusBadge tone="success">Sedang tampil</StatusBadge>
                        ) : canEdit ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={menyimpan}
                            onClick={() => void kirimState({
                              aktif: true,
                              tampilan: 'materi',
                              materi_id: item.id,
                              halaman: state.materi_id === item.id
                                ? halamanValid(state.halaman, item.slides.length)
                                : 0,
                            })}
                          >
                            <FileUp className="mr-1.5 h-3.5 w-3.5" /> Tampilkan
                          </Button>
                        ) : null}
                        {canEdit && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-rose-600"
                            title={`Hapus ${item.judul}`}
                            onClick={() => void handleHapusMateri(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {materiAktif && jumlahSlideAktif > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2.5">
              <span className="text-sm font-medium">{materiAktif.judul}</span>
              <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                Halaman {halamanAktif + 1} / {jumlahSlideAktif}
              </span>
              {canEdit && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={menyimpan || halamanAktif <= 0}
                    onClick={() => void kirimState({
                      aktif: true,
                      tampilan: 'materi',
                      materi_id: materiAktif.id,
                      halaman: halamanAktif - 1,
                    })}
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" /> Sebelumnya
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={menyimpan || halamanAktif >= jumlahSlideAktif - 1}
                    onClick={() => void kirimState({
                      aktif: true,
                      tampilan: 'materi',
                      materi_id: materiAktif.id,
                      halaman: halamanAktif + 1,
                    })}
                  >
                    Berikutnya <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Pengumuman teks"
        description="Teks besar di layar proyektor semua ruang, mis. info istirahat atau perubahan jadwal."
        icon={Megaphone}
        actions={pengumumanTayang ? <StatusBadge tone="success">Sedang tampil</StatusBadge> : undefined}
      >
        <div className="space-y-3">
          <Textarea
            value={pengumumanDraft}
            onChange={e => setPengumumanDraft(e.target.value)}
            placeholder="Contoh: ISHOMA dimulai pukul 11.00. Peserta kembali ke ruang masing-masing pukul 13.00."
            rows={3}
            maxLength={1000}
            disabled={!canEdit || mengunggah}
          />
          {canEdit && (
            <Button
              type="button"
              disabled={menyimpan}
              onClick={() => {
                const teks = pengumumanDraft.trim();
                if (!teks) {
                  toast({ title: 'Tulis isi pengumuman terlebih dahulu', variant: 'destructive' });
                  return;
                }
                void kirimState({ aktif: true, tampilan: 'pengumuman', pengumuman: teks });
              }}
            >
              <Megaphone className="mr-1.5 h-4 w-4" /> Tampilkan pengumuman
            </Button>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Video"
        description="Tautan YouTube atau berkas video (mp4/webm) yang diputar di proyektor."
        icon={Youtube}
        actions={videoTayang ? <StatusBadge tone="success">Sedang tampil</StatusBadge> : undefined}
      >
        <div className="space-y-3">
          <Input
            value={videoDraft}
            onChange={e => setVideoDraft(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            disabled={!canEdit || mengunggah}
          />
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={menyimpan}
                onClick={() => {
                  const url = videoDraft.trim();
                  if (!parseVideoSiaran(url)) {
                    toast({
                      title: 'Tautan video belum sah',
                      description: 'Gunakan tautan YouTube atau berkas mp4/webm.',
                      variant: 'destructive',
                    });
                    return;
                  }
                  void kirimState({ aktif: true, tampilan: 'video', video_url: url });
                }}
              >
                <Youtube className="mr-1.5 h-4 w-4" /> Tampilkan video
              </Button>
              <span className="text-xs text-muted-foreground">
                Putar/jeda lewat kontrol pemutar di proyektor (tombol play browser).
              </span>
            </div>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
