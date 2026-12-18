import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type {
  AlatPapan, BatasGoresan, Goresan, KotakTampilan, LatarPapan, SudutSeleksi, TitikGoresan,
} from '@/utils/papanTulis';
import {
  batasFaktorSkala,
  batasGoresan,
  batasKotakTeks,
  batasiGeser,
  buatGoresanTeks,
  buatIdGoresan,
  FONT_TEKS_PAPAN,
  gabungPerubahanGoresan,
  geserGoresan,
  goresanDalamLaso,
  goresanTersentuh,
  kotakTampilanSeleksi,
  normalisasiTitik,
  skalaGoresan,
  tebalTampilanGoresan,
  TINGGI_BARIS_TEKS,
} from '@/utils/papanTulis';
import { ukurLebarTeksPapan } from '@/lib/papanTulisTeks';

interface Props {
  goresan: Goresan[];
  alat: AlatPapan;
  warna: string;
  tebal: number;
  ukuranTeks: number;
  latar: LatarPapan;
  onSelesai: (goresan: Goresan) => void;
  onMulaiHapus: () => void;
  onHapus: (ids: string[]) => void;
  onUbahGoresan: (goresan: Goresan[]) => void;
}

export interface PapanTulisKanvasHandle {
  ambilGambarPng: () => Promise<Blob | null>;
  ambilGambarTulisanTangan: () => {
    base64: string;
    mimeType: string;
    lebar: number;
    tinggi: number;
  } | null;
  tempelTeksDiTengah: (teks: string, warna: string, ukuran: number) => Goresan | null;
}

const RADIUS_HAPUS = 18;
const ALPHA_STABILO = 0.32;
const JARAK_MINIMAL = 1.2;
const JARAK_MINIMAL_LASO = 2;
const SETENGAH_PEGANGAN = 6;
const RADIUS_PEGANGAN = 16;
const SKALA_MIN = 0.1;
const SKALA_MAKS = 20;
const WARNA_SELEKSI = '#2563eb';
const ISIAN_SELEKSI = 'rgba(37, 99, 235, 0.06)';
const ISIAN_LASO = 'rgba(37, 99, 235, 0.08)';

const SUDUT_LAWAN: Record<SudutSeleksi, SudutSeleksi> = {
  'kiri-atas': 'kanan-bawah',
  'kanan-atas': 'kiri-bawah',
  'kiri-bawah': 'kanan-atas',
  'kanan-bawah': 'kiri-atas',
};

const KURSOR_SUDUT: Record<SudutSeleksi, string> = {
  'kiri-atas': 'nwse-resize',
  'kanan-bawah': 'nwse-resize',
  'kanan-atas': 'nesw-resize',
  'kiri-bawah': 'nesw-resize',
};

interface TitikPx {
  x: number;
  y: number;
}

interface InteraksiPindah {
  jenis: 'pindah';
  mulaiPx: TitikPx;
  asli: Goresan[];
  batas: BatasGoresan;
  berubah: boolean;
}

interface InteraksiSkala {
  jenis: 'skala';
  mulaiPx: TitikPx;
  jangkarX: number;
  jangkarY: number;
  vektor: TitikPx;
  asli: Goresan[];
  batas: BatasGoresan;
  berubah: boolean;
}

interface InteraksiLaso {
  jenis: 'laso';
  titik: TitikGoresan[];
}

type InteraksiSeleksi = InteraksiPindah | InteraksiSkala | InteraksiLaso;

const sudutKotak = (kotak: KotakTampilan): { sudut: SudutSeleksi; x: number; y: number }[] => [
  { sudut: 'kiri-atas', x: kotak.x, y: kotak.y },
  { sudut: 'kanan-atas', x: kotak.x + kotak.lebar, y: kotak.y },
  { sudut: 'kiri-bawah', x: kotak.x, y: kotak.y + kotak.tinggi },
  { sudut: 'kanan-bawah', x: kotak.x + kotak.lebar, y: kotak.y + kotak.tinggi },
];

const cariPegangan = (kotak: KotakTampilan, px: TitikPx): SudutSeleksi | null => {
  for (const item of sudutKotak(kotak)) {
    if (Math.abs(px.x - item.x) <= RADIUS_PEGANGAN && Math.abs(px.y - item.y) <= RADIUS_PEGANGAN) {
      return item.sudut;
    }
  }
  return null;
};

const dalamKotak = (kotak: KotakTampilan, px: TitikPx): boolean =>
  px.x >= kotak.x && px.x <= kotak.x + kotak.lebar
  && px.y >= kotak.y && px.y <= kotak.y + kotak.tinggi;

const jangkarUntukSudut = (sudut: SudutSeleksi, batas: BatasGoresan): TitikPx => ({
  x: sudut.includes('kiri') ? batas.kanan : batas.kiri,
  y: sudut.includes('atas') ? batas.bawah : batas.atas,
});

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

const gambarTeks = (
  ctx: CanvasRenderingContext2D,
  goresan: Goresan,
  lebar: number,
  tinggi: number,
) => {
  const teks = goresan.teks;
  if (!teks) return;
  const kotak = batasKotakTeks(goresan);
  if (!kotak) return;
  const x1 = kotak.kiri * lebar;
  const y1 = kotak.atas * tinggi;
  const lebarKotak = Math.max(1, (kotak.kanan - kotak.kiri) * lebar);
  const tinggiKotak = Math.max(1, (kotak.bawah - kotak.atas) * tinggi);
  const ukuran = Math.max(1, goresan.tebal);
  const baris = teks.split('\n');
  ctx.save();
  ctx.fillStyle = goresan.warna;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${ukuran}px ${FONT_TEKS_PAPAN}`;
  let lebarAlami = 1;
  for (const item of baris) lebarAlami = Math.max(lebarAlami, ctx.measureText(item).width);
  const tinggiAlami = Math.max(1, baris.length * ukuran * TINGGI_BARIS_TEKS);
  ctx.translate(x1, y1);
  ctx.scale(lebarKotak / lebarAlami, tinggiKotak / tinggiAlami);
  const tinggiBaris = ukuran * TINGGI_BARIS_TEKS;
  baris.forEach((item, indeks) => {
    ctx.fillText(item, 0, (indeks + 0.5) * tinggiBaris);
  });
  ctx.restore();
};

const gambarGoresan = (
  ctx: CanvasRenderingContext2D,
  goresan: Goresan,
  lebar: number,
  tinggi: number,
) => {
  if (goresan.alat === 'teks') {
    gambarTeks(ctx, goresan, lebar, tinggi);
    return;
  }
  const titik = goresan.titik;
  if (titik.length === 0) return;
  const tebal = tebalTampilanGoresan(goresan);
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

const gambarLaso = (
  ctx: CanvasRenderingContext2D,
  titik: TitikGoresan[],
  lebar: number,
  tinggi: number,
) => {
  if (titik.length < 2) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(titik[0].x * lebar, titik[0].y * tinggi);
  for (let i = 1; i < titik.length; i++) {
    ctx.lineTo(titik[i].x * lebar, titik[i].y * tinggi);
  }
  ctx.closePath();
  ctx.fillStyle = ISIAN_LASO;
  ctx.fill();
  ctx.strokeStyle = WARNA_SELEKSI;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.restore();
};

const gambarKotakSeleksi = (ctx: CanvasRenderingContext2D, kotak: KotakTampilan) => {
  ctx.save();
  ctx.fillStyle = ISIAN_SELEKSI;
  ctx.fillRect(kotak.x, kotak.y, kotak.lebar, kotak.tinggi);
  ctx.strokeStyle = WARNA_SELEKSI;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(kotak.x, kotak.y, kotak.lebar, kotak.tinggi);
  ctx.setLineDash([]);
  for (const item of sudutKotak(kotak)) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = WARNA_SELEKSI;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(
      item.x - SETENGAH_PEGANGAN,
      item.y - SETENGAH_PEGANGAN,
      SETENGAH_PEGANGAN * 2,
      SETENGAH_PEGANGAN * 2,
    );
    ctx.fill();
    ctx.stroke();
  }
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
  { goresan, alat, warna, tebal, ukuranTeks, latar, onSelesai, onMulaiHapus, onHapus, onUbahGoresan },
  ref,
) {
  const wadahRef = useRef<HTMLDivElement>(null);
  const dasarRef = useRef<HTMLCanvasElement>(null);
  const aktifRef = useRef<HTMLCanvasElement>(null);
  const ukuranRef = useRef({ lebar: 0, tinggi: 0 });
  const goresanRef = useRef(goresan);
  const latarRef = useRef(latar);
  const goresanAktifRef = useRef<Goresan | null>(null);
  const stylusAktifRef = useRef(0);
  const pointerAktifRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  const seleksiRef = useRef<Set<string>>(new Set());
  const interaksiRef = useRef<InteraksiSeleksi | null>(null);
  const pratinjauRef = useRef<Goresan[] | null>(null);
  const sembunyiRef = useRef<Set<string> | null>(null);
  const [editorTeks, setEditorTeks] = useState<{ x: number; y: number; lebarMaks: number } | null>(null);
  const [nilaiTeks, setNilaiTeks] = useState('');
  const editorTeksRef = useRef<HTMLTextAreaElement>(null);

  goresanRef.current = goresan;
  latarRef.current = latar;

  const gambarDasar = useCallback(() => {
    const kanvas = dasarRef.current;
    const ctx = kanvas?.getContext('2d');
    if (!kanvas || !ctx) return;
    const { lebar, tinggi } = ukuranRef.current;
    if (lebar <= 0 || tinggi <= 0) return;
    ctx.clearRect(0, 0, lebar, tinggi);
    gambarLatar(ctx, lebar, tinggi, latar);
    const sembunyi = sembunyiRef.current;
    for (const item of goresanRef.current) {
      if (sembunyi?.has(item.id)) continue;
      gambarGoresan(ctx, item, lebar, tinggi);
    }
  }, [latar]);

  const gambarAktif = useCallback(() => {
    const kanvas = aktifRef.current;
    const ctx = kanvas?.getContext('2d');
    if (!kanvas || !ctx) return;
    const { lebar, tinggi } = ukuranRef.current;
    if (lebar <= 0 || tinggi <= 0) return;
    ctx.clearRect(0, 0, lebar, tinggi);

    const interaksi = interaksiRef.current;
    if (interaksi?.jenis === 'laso') gambarLaso(ctx, interaksi.titik, lebar, tinggi);

    const pratinjau = pratinjauRef.current;
    if (pratinjau) {
      for (const item of pratinjau) gambarGoresan(ctx, item, lebar, tinggi);
    }

    const ids = seleksiRef.current;
    const terpilih = pratinjau ?? goresanRef.current.filter(item => ids.has(item.id));
    if (terpilih.length > 0) {
      const kotak = kotakTampilanSeleksi(terpilih, lebar, tinggi);
      if (kotak) gambarKotakSeleksi(ctx, kotak);
    }

    if (goresanAktifRef.current) gambarGoresan(ctx, goresanAktifRef.current, lebar, tinggi);
  }, []);

  const jadwalkanGambarAktif = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      gambarAktif();
    });
  }, [gambarAktif]);

  const simpanTeksEditor = useCallback(() => {
    if (!editorTeks) return;
    const teks = nilaiTeks.replace(/\r\n?/g, '\n').trim();
    const posisi = editorTeks;
    setEditorTeks(null);
    setNilaiTeks('');
    if (!teks) return;
    const { lebar, tinggi } = ukuranRef.current;
    const baru = buatGoresanTeks({
      teks,
      warna,
      ukuran: ukuranTeks,
      xPx: posisi.x,
      yPx: posisi.y,
      lebarKanvas: lebar,
      tinggiKanvas: tinggi,
      ukurLebar: ukurLebarTeksPapan,
    });
    if (baru) onSelesai(baru);
  }, [editorTeks, nilaiTeks, onSelesai, ukuranTeks, warna]);

  useEffect(() => {
    if (!editorTeks) return undefined;
    const id = window.requestAnimationFrame(() => editorTeksRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [editorTeks]);

  useEffect(() => {
    if (alat === 'teks' || !editorTeks) return;
    simpanTeksEditor();
  }, [alat, editorTeks, simpanTeksEditor]);

  useEffect(() => {
    const ada = new Set(goresan.map(item => item.id));
    const terpilih = seleksiRef.current;
    if (terpilih.size > 0) {
      const sisa = new Set([...terpilih].filter(id => ada.has(id)));
      if (sisa.size !== terpilih.size) seleksiRef.current = sisa;
    }
    if (goresan.length === 0) seleksiRef.current = new Set();
    gambarDasar();
    gambarAktif();
  }, [gambarAktif, gambarDasar, goresan]);

  useEffect(() => {
    if (wadahRef.current) wadahRef.current.style.cursor = '';
    if (alat === 'seleksi') return;
    const adaSeleksi = seleksiRef.current.size > 0 || pratinjauRef.current !== null;
    seleksiRef.current = new Set();
    interaksiRef.current = null;
    pratinjauRef.current = null;
    sembunyiRef.current = null;
    if (adaSeleksi) {
      gambarDasar();
      gambarAktif();
    }
  }, [alat, gambarAktif, gambarDasar]);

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
      const { lebar, tinggi } = ukuranRef.current;
      if (lebar <= 0 || tinggi <= 0) {
        resolve(null);
        return;
      }
      const kanvas = document.createElement('canvas');
      const ctx = ukurKanvas(kanvas, lebar, tinggi);
      if (!ctx) {
        resolve(null);
        return;
      }
      gambarLatar(ctx, lebar, tinggi, latarRef.current);
      for (const item of goresanRef.current) gambarGoresan(ctx, item, lebar, tinggi);
      kanvas.toBlob(blob => resolve(blob), 'image/png');
    }),
    ambilGambarTulisanTangan: () => {
      const { lebar, tinggi } = ukuranRef.current;
      if (lebar <= 0 || tinggi <= 0) return null;
      const tulisan = goresanRef.current.filter(item => item.alat !== 'teks');
      const batas = batasGoresan(tulisan);
      if (!batas) return null;
      let tebalMaks = 0;
      for (const item of tulisan) tebalMaks = Math.max(tebalMaks, tebalTampilanGoresan(item));
      const tepi = 24 + tebalMaks / 2;
      const x1 = Math.max(0, Math.floor(batas.kiri * lebar - tepi));
      const y1 = Math.max(0, Math.floor(batas.atas * tinggi - tepi));
      const x2 = Math.min(lebar, Math.ceil(batas.kanan * lebar + tepi));
      const y2 = Math.min(tinggi, Math.ceil(batas.bawah * tinggi + tepi));
      const lebarPotong = Math.max(1, x2 - x1);
      const tinggiPotong = Math.max(1, y2 - y1);
      const skalaDasar = lebarPotong < 480 && tinggiPotong < 480 ? 2 : 1;
      const skala = Math.min(skalaDasar, 1400 / Math.max(lebarPotong, tinggiPotong));
      const lebarKeluaran = Math.max(1, Math.round(lebarPotong * skala));
      const tinggiKeluaran = Math.max(1, Math.round(tinggiPotong * skala));
      const kanvas = document.createElement('canvas');
      kanvas.width = lebarKeluaran;
      kanvas.height = tinggiKeluaran;
      const ctx = kanvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, lebarKeluaran, tinggiKeluaran);
      ctx.save();
      ctx.scale(lebarKeluaran / lebarPotong, tinggiKeluaran / tinggiPotong);
      ctx.translate(-x1, -y1);
      for (const item of tulisan) gambarGoresan(ctx, item, lebar, tinggi);
      ctx.restore();

      let base64 = '';
      for (const kualitas of [0.85, 0.7, 0.5]) {
        const dataUrl = kanvas.toDataURL('image/jpeg', kualitas);
        const koma = dataUrl.indexOf(',');
        base64 = koma >= 0 ? dataUrl.slice(koma + 1) : '';
        if (base64 && base64.length * 0.75 <= 1_500_000) break;
      }
      if (!base64) return null;
      return { base64, mimeType: 'image/jpeg', lebar: lebarKeluaran, tinggi: tinggiKeluaran };
    },
    tempelTeksDiTengah: (teks: string, warnaTeks: string, ukuran: number) => {
      const { lebar, tinggi } = ukuranRef.current;
      return buatGoresanTeks({
        teks,
        warna: warnaTeks,
        ukuran,
        lebarKanvas: lebar,
        tinggiKanvas: tinggi,
        ukurLebar: ukurLebarTeksPapan,
        tengah: true,
      });
    },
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

  const keadaanSeleksi = (): { kotak: KotakTampilan; terpilih: Goresan[] } | null => {
    const { lebar, tinggi } = ukuranRef.current;
    const ids = seleksiRef.current;
    if (lebar <= 0 || tinggi <= 0 || ids.size === 0) return null;
    const terpilih = goresanRef.current.filter(item => ids.has(item.id));
    if (terpilih.length === 0) return null;
    const kotak = kotakTampilanSeleksi(terpilih, lebar, tinggi);
    if (!kotak) return null;
    return { kotak, terpilih };
  };

  const mulaiSeleksi = (event: React.PointerEvent<HTMLDivElement>, kotakRect: DOMRect) => {
    const { lebar, tinggi } = ukuranRef.current;
    const px = { x: event.clientX - kotakRect.left, y: event.clientY - kotakRect.top };
    if (lebar > 0 && tinggi > 0) {
      const keadaan = keadaanSeleksi();
      if (keadaan) {
        const batas = batasGoresan(keadaan.terpilih);
        if (batas) {
          const sudut = cariPegangan(keadaan.kotak, px);
          if (sudut) {
            const jangkar = jangkarUntukSudut(sudut, batas);
            const daftarSudut = sudutKotak(keadaan.kotak);
            const ujung = daftarSudut.find(item => item.sudut === sudut)!;
            const lawan = daftarSudut.find(item => item.sudut === SUDUT_LAWAN[sudut])!;
            interaksiRef.current = {
              jenis: 'skala',
              mulaiPx: px,
              jangkarX: jangkar.x,
              jangkarY: jangkar.y,
              vektor: { x: ujung.x - lawan.x, y: ujung.y - lawan.y },
              asli: keadaan.terpilih,
              batas,
              berubah: false,
            };
            return;
          }
          if (dalamKotak(keadaan.kotak, px)) {
            interaksiRef.current = {
              jenis: 'pindah',
              mulaiPx: px,
              asli: keadaan.terpilih,
              batas,
              berubah: false,
            };
            return;
          }
        }
      }
    }
    seleksiRef.current = new Set();
    pratinjauRef.current = null;
    sembunyiRef.current = null;
    interaksiRef.current = {
      jenis: 'laso',
      titik: [normalisasiTitik(event.clientX, event.clientY, kotakRect, 0.5)],
    };
    gambarDasar();
    gambarAktif();
  };

  const lanjutSeleksi = (event: React.PointerEvent<HTMLDivElement>, kotakRect: DOMRect) => {
    const interaksi = interaksiRef.current;
    if (!interaksi) return;
    const { lebar, tinggi } = ukuranRef.current;
    if (lebar <= 0 || tinggi <= 0) return;
    const px = { x: event.clientX - kotakRect.left, y: event.clientY - kotakRect.top };

    if (interaksi.jenis === 'laso') {
      const titik = normalisasiTitik(event.clientX, event.clientY, kotakRect, 0.5);
      const sebelumnya = interaksi.titik[interaksi.titik.length - 1];
      if (sebelumnya) {
        const jarak = Math.hypot(
          (titik.x - sebelumnya.x) * lebar,
          (titik.y - sebelumnya.y) * tinggi,
        );
        if (jarak < JARAK_MINIMAL_LASO) return;
      }
      interaksi.titik.push(titik);
      jadwalkanGambarAktif();
      return;
    }

    const bersihkanPratinjau = () => {
      if (!pratinjauRef.current) return;
      pratinjauRef.current = null;
      sembunyiRef.current = null;
      gambarDasar();
      gambarAktif();
    };

    if (interaksi.jenis === 'pindah') {
      const mentahDx = (px.x - interaksi.mulaiPx.x) / lebar;
      const mentahDy = (px.y - interaksi.mulaiPx.y) / tinggi;
      const { dx, dy } = batasiGeser(interaksi.batas, mentahDx, mentahDy);
      interaksi.berubah = Math.abs(dx) > 1e-5 || Math.abs(dy) > 1e-5;
      if (!interaksi.berubah) {
        bersihkanPratinjau();
        return;
      }
      if (!pratinjauRef.current) {
        sembunyiRef.current = seleksiRef.current;
        gambarDasar();
      }
      pratinjauRef.current = interaksi.asli.map(item => geserGoresan(item, dx, dy));
      jadwalkanGambarAktif();
      return;
    }

    const vektor = interaksi.vektor;
    const panjangKuadrat = vektor.x * vektor.x + vektor.y * vektor.y;
    const proyeksi = panjangKuadrat > 0
      ? ((px.x - interaksi.mulaiPx.x) * vektor.x + (px.y - interaksi.mulaiPx.y) * vektor.y) / panjangKuadrat
      : 0;
    const batasMaks = Math.min(SKALA_MAKS, batasFaktorSkala(interaksi.batas, interaksi.jangkarX, interaksi.jangkarY));
    const faktor = Math.min(Math.max(1, batasMaks), Math.max(SKALA_MIN, 1 + proyeksi));
    interaksi.berubah = Math.abs(faktor - 1) > 1e-3;
    if (!interaksi.berubah) {
      bersihkanPratinjau();
      return;
    }
    if (!pratinjauRef.current) {
      sembunyiRef.current = seleksiRef.current;
      gambarDasar();
    }
    pratinjauRef.current = interaksi.asli.map(item => skalaGoresan(item, interaksi.jangkarX, interaksi.jangkarY, faktor));
    jadwalkanGambarAktif();
  };

  const selesaikanSeleksi = (dibatalkan: boolean) => {
    const interaksi = interaksiRef.current;
    if (!interaksi) return;
    if (interaksi.jenis === 'laso') {
      const ids = interaksi.titik.length >= 3
        ? goresanRef.current
          .filter(item => goresanDalamLaso(item, interaksi.titik))
          .map(item => item.id)
        : [];
      seleksiRef.current = new Set(ids);
      interaksiRef.current = null;
      gambarAktif();
      return;
    }
    const pratinjau = pratinjauRef.current;
    interaksiRef.current = null;
    pratinjauRef.current = null;
    sembunyiRef.current = null;
    if (!dibatalkan && interaksi.berubah && pratinjau) {
      const baru = gabungPerubahanGoresan(goresanRef.current, pratinjau);
      goresanRef.current = baru;
      gambarDasar();
      gambarAktif();
      onUbahGoresan(baru);
    } else {
      gambarDasar();
      gambarAktif();
    }
  };

  const perbaruiKursor = (event: React.PointerEvent<HTMLDivElement>, kotakRect: DOMRect) => {
    const wadah = wadahRef.current;
    if (!wadah) return;
    if (alat !== 'seleksi') {
      wadah.style.cursor = '';
      return;
    }
    const px = { x: event.clientX - kotakRect.left, y: event.clientY - kotakRect.top };
    const keadaan = keadaanSeleksi();
    if (keadaan) {
      const sudut = cariPegangan(keadaan.kotak, px);
      if (sudut) {
        wadah.style.cursor = KURSOR_SUDUT[sudut];
        return;
      }
      if (dalamKotak(keadaan.kotak, px)) {
        wadah.style.cursor = 'move';
        return;
      }
    }
    wadah.style.cursor = '';
  };

  const bukaEditorTeks = (event: React.PointerEvent<HTMLDivElement>, kotak: DOMRect) => {
    if (editorTeks) {
      simpanTeksEditor();
      return;
    }
    const { lebar, tinggi } = ukuranRef.current;
    if (lebar <= 0 || tinggi <= 0) return;
    const x = Math.max(0, Math.min(event.clientX - kotak.left, lebar - 260));
    const y = Math.max(0, Math.min(event.clientY - kotak.top, tinggi - 96));
    setNilaiTeks('');
    setEditorTeks({ x, y, lebarMaks: Math.max(180, lebar - x - 8) });
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (event.pointerType === 'touch' && stylusAktifRef.current > 0) return;
    if (pointerAktifRef.current !== null) return;

    const kotak = kotakKanvas();
    if (!kotak) return;

    if (alat === 'teks') {
      bukaEditorTeks(event, kotak);
      return;
    }

    if (event.pointerType === 'pen') stylusAktifRef.current += 1;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer synth/untrusted tidak bisa ditangkap; gambar tetap jalan tanpa capture.
    }
    pointerAktifRef.current = event.pointerId;

    if (alat === 'seleksi') {
      mulaiSeleksi(event, kotak);
      return;
    }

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
    if (event.pointerType === 'touch' && stylusAktifRef.current > 0) return;
    if (pointerAktifRef.current !== event.pointerId) {
      const kotak = kotakKanvas();
      if (kotak) perbaruiKursor(event, kotak);
      return;
    }
    const kotak = kotakKanvas();
    if (!kotak) return;

    if (alat === 'seleksi') {
      lanjutSeleksi(event, kotak);
      return;
    }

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
    }
    if (alat === 'seleksi') {
      selesaikanSeleksi(event.type === 'pointercancel');
      return;
    }
    const aktif = goresanAktifRef.current;
    goresanAktifRef.current = null;
    gambarAktif();
    if (aktif && aktif.titik.length > 0) onSelesai(aktif);
  };

  const onPointerLeave = () => {
    if (pointerAktifRef.current === null && wadahRef.current) wadahRef.current.style.cursor = '';
  };

  return (
    <div
      ref={wadahRef}
      className={`relative h-full w-full touch-none select-none overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${
        alat === 'penghapus' ? 'cursor-cell' : alat === 'teks' ? 'cursor-text' : 'cursor-crosshair'
      }`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={akhiriPointer}
      onPointerCancel={akhiriPointer}
      onPointerLeave={onPointerLeave}
      onContextMenu={event => event.preventDefault()}
    >
      <canvas ref={dasarRef} className="absolute inset-0" aria-label="Papan tulis rapat" />
      <canvas ref={aktifRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
      {alat === 'seleksi' && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 w-max max-w-[92%] -translate-x-1/2 rounded-full border bg-background/90 px-3 py-1.5 text-center text-xs text-muted-foreground shadow-sm backdrop-blur">
          Lingkari tulisan untuk menyeleksi, lalu seret untuk memindah atau tarik titik sudut untuk mengubah ukuran
        </div>
      )}
      {alat === 'teks' && !editorTeks && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 w-max max-w-[92%] -translate-x-1/2 rounded-full border bg-background/90 px-3 py-1.5 text-center text-xs text-muted-foreground shadow-sm backdrop-blur">
          Klik di papan untuk mengetik teks, lalu tekan Ctrl+Enter atau Tambahkan
        </div>
      )}
      {editorTeks && (
        <div
          className="absolute z-20 flex flex-col gap-1"
          style={{ left: editorTeks.x, top: editorTeks.y, maxWidth: editorTeks.lebarMaks }}
          onPointerDown={event => event.stopPropagation()}
        >
          <textarea
            ref={editorTeksRef}
            value={nilaiTeks}
            onChange={event => setNilaiTeks(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.preventDefault();
                setEditorTeks(null);
                setNilaiTeks('');
                return;
              }
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                simpanTeksEditor();
              }
            }}
            rows={Math.min(6, Math.max(1, nilaiTeks.split('\n').length))}
            placeholder="Ketik teks di sini…"
            aria-label="Teks yang akan ditambahkan ke papan"
            className="select-text resize-none rounded-md border border-blue-400 bg-white/95 px-2 py-1 shadow-lg outline-none focus:ring-2 focus:ring-blue-300"
            style={{
              width: Math.min(420, editorTeks.lebarMaks),
              color: warna,
              fontSize: `${ukuranTeks}px`,
              fontWeight: 600,
              lineHeight: TINGGI_BARIS_TEKS,
              fontFamily: FONT_TEKS_PAPAN,
            }}
          />
          <div className="flex w-max items-center gap-1 rounded-md border bg-background/95 p-1 shadow-sm">
            <Button
              type="button"
              size="sm"
              className="h-7 px-2 text-xs"
              onMouseDown={event => event.preventDefault()}
              onClick={simpanTeksEditor}
            >
              Tambahkan
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onMouseDown={event => event.preventDefault()}
              onClick={() => {
                setEditorTeks(null);
                setNilaiTeks('');
              }}
            >
              Batal
            </Button>
            <span className="px-1 text-[11px] text-muted-foreground">Ctrl+Enter</span>
          </div>
        </div>
      )}
    </div>
  );
});
