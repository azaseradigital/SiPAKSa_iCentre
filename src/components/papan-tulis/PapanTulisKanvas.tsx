import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type { AlatPapan, Goresan, LatarPapan, TitikGoresan } from '@/utils/papanTulis';
import { buatIdGoresan, goresanTersentuh, normalisasiTitik } from '@/utils/papanTulis';

interface Props {
  goresan: Goresan[];
  alat: AlatPapan;
  warna: string;
  tebal: number;
  latar: LatarPapan;
  onSelesai: (goresan: Goresan) => void;
  onMulaiHapus: () => void;
  onHapus: (ids: string[]) => void;
}

export interface PapanTulisKanvasHandle {
  ambilGambarPng: () => Promise<Blob | null>;
}

const RADIUS_HAPUS = 18;
const ALPHA_STABILO = 0.32;
const SKALA_STABILO = 3;
const JARAK_MINIMAL = 1.2;

const gambarLatar = (
  ctx: CanvasRenderingContext2D,
  lebar: number,
  tinggi: number,
  latar: LatarPapan,
) => {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, lebar, tinggi);
  if (latar === 'grid') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 32; x < lebar; x += 32) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, tinggi);
    }
    for (let y = 32; y < tinggi; y += 32) {
      ctx.moveTo(0, y);
      ctx.lineTo(lebar, y);
    }
    ctx.stroke();
  } else if (latar === 'titik') {
    ctx.fillStyle = '#cbd5e1';
    for (let x = 28; x < lebar; x += 28) {
      for (let y = 28; y < tinggi; y += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
};

const gambarGoresan = (
  ctx: CanvasRenderingContext2D,
  goresan: Goresan,
  lebar: number,
  tinggi: number,
) => {
  const titik = goresan.titik;
  if (titik.length === 0) return;
  const tebal = goresan.tebal * (goresan.alat === 'stabilo' ? SKALA_STABILO : 1);
  ctx.save();
  ctx.globalAlpha = goresan.alat === 'stabilo' ? ALPHA_STABILO : 1;
  ctx.strokeStyle = goresan.warna;
  ctx.fillStyle = goresan.warna;
  ctx.lineWidth = tebal;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (titik.length === 1) {
    ctx.beginPath();
    ctx.arc(titik[0].x * lebar, titik[0].y * tinggi, tebal / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(titik[0].x * lebar, titik[0].y * tinggi);
  for (let i = 1; i < titik.length; i++) {
    const sebelumnya = titik[i - 1];
    const sekarang = titik[i];
    const tengahX = ((sebelumnya.x + sekarang.x) / 2) * lebar;
    const tengahY = ((sebelumnya.y + sekarang.y) / 2) * tinggi;
    ctx.quadraticCurveTo(sebelumnya.x * lebar, sebelumnya.y * tinggi, tengahX, tengahY);
  }
  const terakhir = titik[titik.length - 1];
  ctx.lineTo(terakhir.x * lebar, terakhir.y * tinggi);
  ctx.stroke();
  ctx.restore();
};

const ukurKanvas = (kanvas: HTMLCanvasElement, lebar: number, tinggi: number) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  kanvas.width = Math.max(1, Math.round(lebar * dpr));
  kanvas.height = Math.max(1, Math.round(tinggi * dpr));
  kanvas.style.width = `${lebar}px`;
  kanvas.style.height = `${tinggi}px`;
  const ctx = kanvas.getContext('2d');
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
};

const tekananEvent = (event: PointerEvent, jatuhTembus: boolean): number => {
  if (event.pointerType !== 'pen') return 0.5;
  if (jatuhTembus && event.pressure === 0) return 0.5;
  return event.pressure || 0.5;
};

export const PapanTulisKanvas = forwardRef<PapanTulisKanvasHandle, Props>(function PapanTulisKanvas(
  { goresan, alat, warna, tebal, latar, onSelesai, onMulaiHapus, onHapus },
  ref,
) {
  const wadahRef = useRef<HTMLDivElement>(null);
  const dasarRef = useRef<HTMLCanvasElement>(null);
  const aktifRef = useRef<HTMLCanvasElement>(null);
  const ukuranRef = useRef({ lebar: 0, tinggi: 0 });
  const goresanRef = useRef(goresan);
  const goresanAktifRef = useRef<Goresan | null>(null);
  const stylusAktifRef = useRef(0);
  const pointerAktifRef = useRef<number | null>(null);
  const rafRef = useRef(0);

  goresanRef.current = goresan;

  const gambarDasar = useCallback(() => {
    const kanvas = dasarRef.current;
    const ctx = kanvas?.getContext('2d');
    if (!kanvas || !ctx) return;
    const { lebar, tinggi } = ukuranRef.current;
    if (lebar <= 0 || tinggi <= 0) return;
    ctx.clearRect(0, 0, lebar, tinggi);
    gambarLatar(ctx, lebar, tinggi, latar);
    for (const item of goresanRef.current) gambarGoresan(ctx, item, lebar, tinggi);
  }, [latar]);

  const gambarAktif = useCallback(() => {
    const kanvas = aktifRef.current;
    const ctx = kanvas?.getContext('2d');
    if (!kanvas || !ctx) return;
    const { lebar, tinggi } = ukuranRef.current;
    ctx.clearRect(0, 0, lebar, tinggi);
    if (goresanAktifRef.current) gambarGoresan(ctx, goresanAktifRef.current, lebar, tinggi);
  }, []);

  const jadwalkanGambarAktif = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      gambarAktif();
    });
  }, [gambarAktif]);

  useEffect(() => {
    gambarDasar();
  }, [gambarDasar, goresan]);

  useEffect(() => {
    const wadah = wadahRef.current;
    if (!wadah) return undefined;
    const atur = () => {
      const lebar = wadah.clientWidth;
      const tinggi = wadah.clientHeight;
      ukuranRef.current = { lebar, tinggi };
      if (dasarRef.current) ukurKanvas(dasarRef.current, lebar, tinggi);
      if (aktifRef.current) ukurKanvas(aktifRef.current, lebar, tinggi);
      gambarDasar();
      gambarAktif();
    };
    atur();
    const observer = new ResizeObserver(atur);
    observer.observe(wadah);
    return () => observer.disconnect();
  }, [gambarAktif, gambarDasar]);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  useImperativeHandle(ref, () => ({
    ambilGambarPng: () => new Promise<Blob | null>(resolve => {
      const kanvas = dasarRef.current;
      if (!kanvas) {
        resolve(null);
        return;
      }
      kanvas.toBlob(blob => resolve(blob), 'image/png');
    }),
  }), []);

  const kotakKanvas = (): DOMRect | null => wadahRef.current?.getBoundingClientRect() ?? null;

  const hapusDi = useCallback((event: PointerEvent, kotak: DOMRect) => {
    const { lebar, tinggi } = ukuranRef.current;
    const titik = normalisasiTitik(event.clientX, event.clientY, kotak, 0.5);
    const kena = goresanRef.current
      .filter(item => goresanTersentuh(item, titik.x, titik.y, RADIUS_HAPUS, lebar, tinggi))
      .map(item => item.id);
    if (kena.length > 0) onHapus(kena);
  }, [onHapus]);

  const tambahTitik = (event: PointerEvent, kotak: DOMRect) => {
    const aktif = goresanAktifRef.current;
    if (!aktif) return;
    const titik = normalisasiTitik(event.clientX, event.clientY, kotak, tekananEvent(event, false));
    const { lebar, tinggi } = ukuranRef.current;
    const sebelumnya = aktif.titik[aktif.titik.length - 1];
    if (sebelumnya) {
      const jarak = Math.hypot(
        (titik.x - sebelumnya.x) * lebar,
        (titik.y - sebelumnya.y) * tinggi,
      );
      if (jarak < JARAK_MINIMAL) return;
    }
    aktif.titik.push(titik);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (event.pointerType === 'touch' && stylusAktifRef.current > 0) return;
    if (event.pointerType === 'pen') stylusAktifRef.current += 1;
    if (pointerAktifRef.current !== null) return;

    const kotak = kotakKanvas();
    if (!kotak) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer synth/untrusted tidak bisa ditangkap; gambar tetap jalan tanpa capture.
    }
    pointerAktifRef.current = event.pointerId;

    if (alat === 'penghapus') {
      onMulaiHapus();
      hapusDi(event.nativeEvent, kotak);
      return;
    }

    goresanAktifRef.current = {
      id: buatIdGoresan(),
      alat,
      warna,
      tebal,
      titik: [normalisasiTitik(event.clientX, event.clientY, kotak, tekananEvent(event.nativeEvent, true))],
    };
    gambarAktif();
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerAktifRef.current !== event.pointerId) return;
    if (event.pointerType === 'touch' && stylusAktifRef.current > 0) return;
    const kotak = kotakKanvas();
    if (!kotak) return;

    if (alat === 'penghapus') {
      hapusDi(event.nativeEvent, kotak);
      return;
    }

    const asli = event.nativeEvent;
    const daftar = typeof asli.getCoalescedEvents === 'function' ? asli.getCoalescedEvents() : [];
    if (daftar.length > 0) {
      for (const item of daftar) tambahTitik(item, kotak);
    } else {
      tambahTitik(asli, kotak);
    }
    jadwalkanGambarAktif();
  };

  const akhiriPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'pen' && stylusAktifRef.current > 0) stylusAktifRef.current -= 1;
    if (pointerAktifRef.current !== event.pointerId) return;
    pointerAktifRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }    const aktif = goresanAktifRef.current;
    goresanAktifRef.current = null;
    gambarAktif();
    if (aktif && aktif.titik.length > 0) onSelesai(aktif);
  };

  return (
    <div
      ref={wadahRef}
      className={`relative h-full w-full touch-none select-none overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${
        alat === 'penghapus' ? 'cursor-cell' : 'cursor-crosshair'
      }`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={akhiriPointer}
      onPointerCancel={akhiriPointer}
      onContextMenu={event => event.preventDefault()}
    >
      <canvas ref={dasarRef} className="absolute inset-0" aria-label="Papan tulis rapat" />
      <canvas ref={aktifRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
    </div>
  );
});
