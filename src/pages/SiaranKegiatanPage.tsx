/**
 * Halaman siaran kegiatan — dibuka di proyektor semua ruang, tanpa login.
 * Isinya disamakan oleh panitia lewat tab Siaran di detail kegiatan dan
 * disegarkan tiap 3 detik. Halaman ini sengaja mode tampilan penuh (kanvas
 * gelap tanpa chrome aplikasi) agar terbaca dari belakang ruangan.
 */
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, CalendarClock, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { kegiatanPanitiaApi } from '@/services/d1/kegiatanPanitiaApi';
import {
  kelasHurufPengumuman,
  tampilanProyektor,
} from '@/utils/siaranKegiatan';
import type { SiaranPublikInfo } from '@/types/kegiatanPanitia';

const JEDA_POLLING_MS = 3000;

export default function SiaranKegiatanPage() {
  const { id = '' } = useParams<{ id: string }>();

  const [data, setData] = useState<SiaranPublikInfo | null>(null);
  const [memuatAwal, setMemuatAwal] = useState(true);
  const [galat, setGalat] = useState('');
  const [terputus, setTerputus] = useState(false);
  const punyaData = useRef(false);

  useEffect(() => {
    if (!id) {
      setGalat('Tautan siaran tidak lengkap.');
      setMemuatAwal(false);
      return;
    }

    let batal = false;
    let timer: number | undefined;

    const muat = async () => {
      try {
        const info = await kegiatanPanitiaApi.siaranPublik(id);
        if (batal) return;
        punyaData.current = true;
        setData(info);
        setGalat('');
        setTerputus(false);
      } catch (err) {
        if (batal) return;
        const pesan = err instanceof Error ? err.message : 'Gagal memuat siaran.';
        if (punyaData.current) {
          setTerputus(true);
        } else {
          setGalat(pesan);
        }
      } finally {
        if (!batal) {
          setMemuatAwal(false);
          window.clearTimeout(timer);
          timer = window.setTimeout(() => void muat(), JEDA_POLLING_MS);
        }
      }
    };

    void muat();

    const muatSekarang = () => {
      if (document.hidden) return;
      window.clearTimeout(timer);
      void muat();
    };
    document.addEventListener('visibilitychange', muatSekarang);
    window.addEventListener('online', muatSekarang);
    window.addEventListener('focus', muatSekarang);

    return () => {
      batal = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', muatSekarang);
      window.removeEventListener('online', muatSekarang);
      window.removeEventListener('focus', muatSekarang);
    };
  }, [id]);

  useEffect(() => {
    if (data?.event.nama) document.title = `Siaran ${data.event.nama}`;
  }, [data?.event.nama]);

  const tampilan = data ? tampilanProyektor(data.siaran) : null;
  const sesi = data?.sesi_berjalan ?? null;

  // Pramuat slide tetangga agar perpindahan halaman tidak menunggu unduhan.
  const slidesAktif = tampilan?.jenis === 'materi' ? tampilan.slides : null;
  const halamanAktif = tampilan?.jenis === 'materi' ? tampilan.halaman : 0;
  useEffect(() => {
    if (!slidesAktif) return;
    [halamanAktif - 1, halamanAktif + 1]
      .filter(index => index >= 0 && index < slidesAktif.length)
      .forEach(index => {
        const img = new Image();
        img.src = slidesAktif[index];
      });
  }, [slidesAktif, halamanAktif]);

  if (memuatAwal) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        <span className="text-sm">Memuat siaran...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-center text-slate-200">
        <div className="max-w-md space-y-3">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
          <p className="text-lg font-semibold">Tautan siaran tidak dapat dibuka</p>
          <p className="text-sm text-slate-400">{galat || 'Acara tidak ditemukan.'}</p>
          <Button
            variant="outline"
            className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-slate-100"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="mr-1.5 h-4 w-4" /> Coba lagi
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-6 bg-gradient-to-b from-black/70 via-black/30 to-transparent px-6 py-4 md:px-10">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-teal-300/80">
            Siaran Kegiatan
          </p>
          <h1 className="mt-1 truncate text-base font-semibold md:text-lg">{data.event.nama}</h1>
        </div>
        {sesi && (
          <div className="min-w-0 max-w-[55%] text-right">
            <p className="flex items-center justify-end gap-1.5 text-xs font-medium text-teal-200">
              <CalendarClock className="h-3.5 w-3.5" />
              {sesi.waktu_mulai}–{sesi.waktu_selesai}
            </p>
            <p className="mt-0.5 truncate text-sm font-medium md:text-base">{sesi.agenda}</p>
            {sesi.pic && <p className="truncate text-xs text-slate-300">{sesi.pic}</p>}
          </div>
        )}
      </header>

      {tampilan?.jenis === 'materi' && (
        <main className="flex min-h-screen flex-col bg-black">
          <div className="flex flex-1 items-center justify-center pt-20">
            <img
              src={tampilan.slides[tampilan.halaman]}
              alt={`Slide ${tampilan.halaman + 1} — ${tampilan.judul}`}
              className="max-h-[calc(100vh-7rem)] max-w-full object-contain"
            />
          </div>
          <footer className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-6 py-4 text-sm md:px-10">
            <span className="truncate font-medium text-slate-100">{tampilan.judul}</span>
            <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums text-slate-100">
              {tampilan.halaman + 1} / {tampilan.slides.length}
            </span>
          </footer>
        </main>
      )}

      {tampilan?.jenis === 'pengumuman' && (
        <main className="flex min-h-screen flex-col items-center justify-center px-8 pb-16 pt-24 text-center">
          <p className="mb-6 text-[11px] font-semibold uppercase tracking-[0.35em] text-teal-300/80">
            Pengumuman
          </p>
          <p
            className={`max-w-6xl whitespace-pre-wrap break-words font-semibold leading-snug ${kelasHurufPengumuman(tampilan.teks)}`}
          >
            {tampilan.teks}
          </p>
        </main>
      )}

      {tampilan?.jenis === 'video' && (
        <main className="flex min-h-screen items-center justify-center bg-black px-4 pb-4 pt-20">
          <div className="flex h-[calc(100vh-6rem)] w-full items-center justify-center">
            {tampilan.video.jenis === 'youtube' ? (
              <iframe
                key={tampilan.video.embedUrl}
                src={tampilan.video.embedUrl}
                title="Siaran video kegiatan"
                className="aspect-video max-h-full w-full max-w-6xl rounded-lg border border-white/10"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <video
                key={tampilan.video.src}
                src={tampilan.video.src}
                controls
                autoPlay
                playsInline
                className="max-h-full max-w-full rounded-lg"
              />
            )}
          </div>
        </main>
      )}

      {tampilan?.jenis === 'idle' && (
        <main className="flex min-h-screen flex-col items-center justify-center px-8 pb-16 pt-24 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-teal-300/80">
            {data.event.nama}
          </p>
          <h2 className="mt-4 text-4xl font-semibold tracking-tight md:text-6xl">Siaran belum dimulai</h2>
          <p className="mt-4 max-w-xl text-base text-slate-300 md:text-lg">
            Layar ini akan mengikuti tampilan dari pemateri secara otomatis.
          </p>
          {sesi && (
            <div className="mt-10 max-w-2xl rounded-2xl border border-white/10 bg-white/5 px-6 py-4">
              <p className="text-xs font-medium uppercase tracking-wide text-teal-200">
                Agenda sekarang · {sesi.waktu_mulai}–{sesi.waktu_selesai}
              </p>
              <p className="mt-1.5 text-xl font-medium md:text-2xl">{sesi.agenda}</p>
              {sesi.pic && <p className="mt-1 text-sm text-slate-300">{sesi.pic}</p>}
            </div>
          )}
        </main>
      )}

      {terputus && (
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs text-slate-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyambung ulang...
        </div>
      )}
    </div>
  );
}
