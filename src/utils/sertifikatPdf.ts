/**
 * Ekspor sertifikat sebagai PDF vektor A4 landscape.
 * Layer template digambar langsung ke jsPDF (teks, bingkai, garis, jalur,
 * motif, logo) pada bidang 277 × 190 mm dengan margin 10 mm — bukan tangkapan
 * layar. Gradasi digambar sebagai pita berwarna yang dipotong mengikuti jalur.
 */
import { GState, jsPDF } from 'jspdf';
import {
  HALAMAN_MARGIN_MM,
  buatDataSertifikat,
  hitungMotif,
  idSegelSertifikat,
  isiToken,
  kolomTandaTangan,
  kotakStempelSertifikat,
  kotakTandaTanganSertifikat,
  labelTempatTanggal,
  normalisasiGambarTtd,
  pusatTanggalTandaTangan,
  tataLetakTandaTangan,
  ukuranLapisanTeks,
  ukuranTeksTandaTangan,
  type GambarTtdSertifikat,
  type GerakJalur,
  type KotakGambarSertifikat,
  type LapisanSertifikat,
  type PenandaTangan,
  type PengaturanTempatTanggal,
  type RedaksiSertifikat,
  type SertifikatData,
  type SertifikatFont,
  type SertifikatTemplate,
  type ZonaTandaTangan,
} from './sertifikatTemplate.ts';
import type { KegiatanRow, SertifikatRow } from '../types/kegiatanPanitia';

const FONT_PDF: Record<SertifikatFont, string> = {
  sans: 'helvetica',
  serif: 'times',
  script: 'times',
  // Font blueprint (Cinzel/Cormorant Garamond/Lora) tidak ditanam; Times
  // menjaga keluaran tetap vektor dengan lebar baris yang mendekati.
  display: 'times',
  garamond: 'times',
  lora: 'times',
};

const MM_PER_PT = 0.352778;

const keRgb = (hex: string): [number, number, number] => {
  const bersih = hex.replace('#', '');
  return [
    parseInt(bersih.slice(0, 2), 16),
    parseInt(bersih.slice(2, 4), 16),
    parseInt(bersih.slice(4, 6), 16),
  ];
};

const setFill = (pdf: jsPDF, hex: string) => {
  const [r, g, b] = keRgb(hex);
  pdf.setFillColor(r, g, b);
};

const setDraw = (pdf: jsPDF, hex: string) => {
  const [r, g, b] = keRgb(hex);
  pdf.setDrawColor(r, g, b);
};

const campurKanal = (dari: number, ke: number, t: number) => (
  Math.round(dari + (ke - dari) * t).toString(16).padStart(2, '0')
);

const campurDuaWarna = (dari: string, ke: string, t: number): string => {
  const [dr, dg, db] = keRgb(dari);
  const [kr, kg, kb] = keRgb(ke);
  const rasio = Math.min(Math.max(t, 0), 1);
  return `#${campurKanal(dr, kr, rasio)}${campurKanal(dg, kg, rasio)}${campurKanal(db, kb, rasio)}`;
};

// Motif digambar sebagai garis; sebagian pembaca PDF tidak menerapkan opacity
// pada garis, jadi warna dicampur ke latar agar tint tetap lembut.
const campurWarna = (latar: string, warna: string, alpha: number): string => {
  const [lr, lg, lb] = keRgb(latar);
  const [wr, wg, wb] = keRgb(warna);
  const a = Math.min(Math.max(alpha, 0), 1);
  return `#${campurKanal(lr, wr, a)}${campurKanal(lg, wg, a)}${campurKanal(lb, wb, a)}`;
};

const namaGaya = (lapisan: Extract<LapisanSertifikat, { tipe: 'teks' }>): string => {
  if (lapisan.tebal && lapisan.miring) return 'bolditalic';
  if (lapisan.tebal) return 'bold';
  if (lapisan.miring) return 'italic';
  return 'normal';
};

/** Pita horizontal berwarna untuk meniru gradasi linear pada PDF. */
function gambarGradasi(
  pdf: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  dari: string,
  ke: string,
  jumlah = 24,
) {
  const langkah = h / jumlah;
  for (let i = 0; i < jumlah; i++) {
    setFill(pdf, campurDuaWarna(dari, ke, (i + 0.5) / jumlah));
    pdf.rect(x, y + i * langkah, w, langkah + 0.02, 'F');
  }
}

interface JalurPdf {
  garis: { op: string; c: number[] }[];
  batas: { x: number; y: number; w: number; h: number };
}

/** Ubah gerak jalur template (mm) ke operator path jsPDF + kotak batasnya. */
function susunJalur(gerak: GerakJalur[], offsetX: number, offsetY: number): JalurPdf {
  const garis: { op: string; c: number[] }[] = [];
  let kini: [number, number] = [0, 0];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const catat = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };

  for (const langkah of gerak) {
    if (langkah.op === 'm' || langkah.op === 'l') {
      const [x, y] = langkah.koord;
      kini = [x, y];
      catat(offsetX + x, offsetY + y);
      garis.push({ op: langkah.op, c: [offsetX + x, offsetY + y] });
      continue;
    }
    if (langkah.op === 'c') {
      const [x1, y1, x2, y2, x3, y3] = langkah.koord;
      kini = [x3, y3];
      catat(offsetX + x1, offsetY + y1);
      catat(offsetX + x2, offsetY + y2);
      catat(offsetX + x3, offsetY + y3);
      garis.push({
        op: 'c',
        c: [offsetX + x1, offsetY + y1, offsetX + x2, offsetY + y2, offsetX + x3, offsetY + y3],
      });
      continue;
    }
    if (langkah.op === 'q') {
      const [qx, qy, x, y] = langkah.koord;
      const [px, py] = kini;
      const c1x = px + (2 / 3) * (qx - px);
      const c1y = py + (2 / 3) * (qy - py);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      kini = [x, y];
      catat(offsetX + qx, offsetY + qy);
      catat(offsetX + x, offsetY + y);
      garis.push({
        op: 'c',
        c: [offsetX + c1x, offsetY + c1y, offsetX + c2x, offsetY + c2y, offsetX + x, offsetY + y],
      });
      continue;
    }
    garis.push({ op: 'h', c: [] });
  }

  return {
    garis,
    batas: {
      x: minX,
      y: minY,
      w: Math.max(0, maxX - minX),
      h: Math.max(0, maxY - minY),
    },
  };
}

function gambarLapisan(
  pdf: jsPDF,
  lapisan: LapisanSertifikat,
  data: SertifikatData,
  latar: string,
  logoDataUrl: string,
  offsetX: number,
  offsetY: number,
) {
  if (lapisan.tipe === 'kotak') {
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: lapisan.opacity }));
    }
    if (lapisan.isi) setFill(pdf, lapisan.isi);
    if (lapisan.garis) {
      setDraw(pdf, lapisan.garis);
      pdf.setLineWidth(lapisan.tebal ?? 0.4);
    }
    const gaya = lapisan.isi && lapisan.garis ? 'FD' : lapisan.isi ? 'F' : 'S';
    if (lapisan.radius) {
      pdf.roundedRect(offsetX + lapisan.x, offsetY + lapisan.y, lapisan.w, lapisan.h, lapisan.radius, lapisan.radius, gaya);
    } else {
      pdf.rect(offsetX + lapisan.x, offsetY + lapisan.y, lapisan.w, lapisan.h, gaya);
    }
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: 1 }));
    }
    return;
  }

  if (lapisan.tipe === 'gambar') {
    if (logoDataUrl) {
      try {
        pdf.addImage(logoDataUrl, 'PNG', offsetX + lapisan.x, offsetY + lapisan.y, lapisan.w, lapisan.h, undefined, 'FAST');
      } catch {
        // Logo gagal ditanam: biarkan area kosong, teks tetap tercetak.
      }
    }
    return;
  }

  if (lapisan.tipe === 'garis') {
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: lapisan.opacity }));
    }
    setDraw(pdf, lapisan.warna);
    pdf.setLineWidth(lapisan.tebal ?? 0.4);
    pdf.setLineDashPattern(lapisan.putus ? [1.6, 1.2] : [], 0);
    pdf.line(offsetX + lapisan.x1, offsetY + lapisan.y1, offsetX + lapisan.x2, offsetY + lapisan.y2);
    pdf.setLineDashPattern([], 0);
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: 1 }));
    }
    return;
  }

  if (lapisan.tipe === 'jalur') {
    const { garis, batas } = susunJalur(lapisan.gerak, offsetX, offsetY);
    if (garis.length === 0) return;
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: lapisan.opacity }));
    }
    if (lapisan.gradasi) {
      pdf.saveGraphicsState();
      pdf.path(garis);
      pdf.clip();
      pdf.discardPath();
      gambarGradasi(pdf, batas.x, batas.y, batas.w, batas.h, lapisan.gradasi.dari, lapisan.gradasi.ke, 36);
      pdf.restoreGraphicsState();
      if (lapisan.garis) {
        setDraw(pdf, lapisan.garis);
        pdf.setLineWidth(lapisan.tebal ?? 0.4);
        pdf.path(garis);
        pdf.stroke();
      }
    } else if (lapisan.isi) {
      setFill(pdf, lapisan.isi);
      if (lapisan.garis) {
        setDraw(pdf, lapisan.garis);
        pdf.setLineWidth(lapisan.tebal ?? 0.4);
        pdf.path(garis);
        pdf.fillStroke();
      } else {
        pdf.path(garis);
        pdf.fill();
      }
    } else if (lapisan.garis) {
      setDraw(pdf, lapisan.garis);
      pdf.setLineWidth(lapisan.tebal ?? 0.4);
      pdf.path(garis);
      pdf.stroke();
    }
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: 1 }));
    }
    return;
  }

  if (lapisan.tipe === 'poligon') {
    if (lapisan.titik.length < 3) return;
    const [pertama, ...sisanya] = lapisan.titik;
    const garis = [
      { op: 'm', c: [offsetX + pertama.x, offsetY + pertama.y] },
      ...sisanya.map(titik => ({ op: 'l', c: [offsetX + titik.x, offsetY + titik.y] })),
      { op: 'h', c: [] },
    ];
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: lapisan.opacity }));
    }
    if (lapisan.isi) setFill(pdf, lapisan.isi);
    if (lapisan.garis) {
      setDraw(pdf, lapisan.garis);
      pdf.setLineWidth(lapisan.tebal ?? 0.4);
    }
    pdf.path(garis);
    if (lapisan.isi && lapisan.garis) pdf.fillStroke();
    else if (lapisan.isi) pdf.fill();
    else if (lapisan.garis) pdf.stroke();
    if (lapisan.opacity !== undefined) {
      pdf.setGState(new GState({ opacity: 1 }));
    }
    return;
  }

  if (lapisan.tipe === 'motif') {
    const geometri = hitungMotif(lapisan.motif, lapisan.w, lapisan.h);
    const warna = lapisan.opacity !== undefined && lapisan.opacity < 1
      ? campurWarna(latar, lapisan.warna, lapisan.opacity)
      : lapisan.warna;
    setDraw(pdf, warna);
    const kelompok = new Map<number, typeof geometri.segmen>();
    for (const segmen of geometri.segmen) {
      const tebal = segmen.tebal ?? lapisan.tebal ?? 0.35;
      const daftar = kelompok.get(tebal) ?? [];
      daftar.push(segmen);
      kelompok.set(tebal, daftar);
    }
    for (const [tebal, segmen] of kelompok) {
      pdf.setLineWidth(tebal);
      for (const item of segmen) {
        pdf.line(
          offsetX + lapisan.x + item.x1,
          offsetY + lapisan.y + item.y1,
          offsetX + lapisan.x + item.x2,
          offsetY + lapisan.y + item.y2,
        );
      }
    }
    if (geometri.lingkaran.length > 0) {
      pdf.setLineWidth(lapisan.tebal ?? 0.35);
      for (const lingkaran of geometri.lingkaran) {
        pdf.circle(offsetX + lapisan.x + lingkaran.cx, offsetY + lapisan.y + lingkaran.cy, lingkaran.r, 'S');
      }
    }
    if (geometri.poligon?.length) {
      setFill(pdf, warna);
      for (const poligon of geometri.poligon) {
        const [pertama, ...sisanya] = poligon.titik;
        pdf.path([
          { op: 'm', c: [offsetX + lapisan.x + pertama[0], offsetY + lapisan.y + pertama[1]] },
          ...sisanya.map(([x, y]) => ({ op: 'l', c: [offsetX + lapisan.x + x, offsetY + lapisan.y + y] })),
          { op: 'h', c: [] },
        ]);
        pdf.fill();
      }
    }
    return;
  }

  const isi = isiToken(lapisan.isi, data);
  if (!isi) return;
  const teks = lapisan.hurufBesar ? isi.toUpperCase() : isi;
  const ukuran = ukuranLapisanTeks(lapisan, data);
  const [r, g, b] = keRgb(lapisan.warna);
  pdf.setFont(FONT_PDF[lapisan.font], namaGaya(lapisan));
  pdf.setFontSize(ukuran);
  pdf.setTextColor(r, g, b);
  const tinggiBaris = ukuran * MM_PER_PT * (lapisan.baris ?? 1.22);
  const garisTeks = lapisan.id === 'nama'
    ? [teks]
    : (pdf.splitTextToSize(teks, lapisan.w - 0.5) as string[]);
  const align = lapisan.rata === 'tengah' ? 'center' : lapisan.rata === 'kanan' ? 'right' : 'left';
  const xTeks = align === 'center'
    ? offsetX + lapisan.x + lapisan.w / 2
    : align === 'right'
      ? offsetX + lapisan.x + lapisan.w
      : offsetX + lapisan.x;
  const spasi = lapisan.spasi ?? 0;
  // jsPDF mengalikan charSpace dengan faktor mm→pt sendiri, jadi beri nilai mm.
  // Lebar baris dihitung manual agar anchor rata tengah/kanan akurat.
  const lebarBaris = (baris: string) => {
    const lebarDasar = pdf.getStringUnitWidth(baris) * ukuran * MM_PER_PT;
    return lebarDasar + (spasi ? [...baris].length * spasi : 0);
  };
  const tinggiFont = ukuran * MM_PER_PT;
  const dasar = offsetY + lapisan.y
    + (lapisan.tengahVertikal ? lapisan.h / 2 + tinggiFont * 0.36 : tinggiFont * 0.82);
  garisTeks.forEach((baris, i) => {
    const lebar = lebarBaris(baris);
    const xBaris = align === 'center' ? xTeks - lebar / 2 : align === 'right' ? xTeks - lebar : xTeks;
    pdf.text(baris, xBaris, dasar + i * tinggiBaris, {
      ...(spasi ? { charSpace: spasi } : {}),
    });
  });
}

function gambarGambarDalamKotak(
  pdf: jsPDF,
  dataUrl: string,
  kotak: KotakGambarSertifikat,
  offsetX: number,
  offsetY: number,
) {
  if (!dataUrl) return;
  try {
    const properti = pdf.getImageProperties(dataUrl);
    const lebar = Number(properti?.width || 0);
    const tinggi = Number(properti?.height || 0);
    if (!lebar || !tinggi) return;
    const skala = Math.min(kotak.w / lebar, kotak.h / tinggi);
    const w = lebar * skala;
    const h = tinggi * skala;
    const x = offsetX + kotak.x + (kotak.w - w) / 2;
    const y = offsetY + kotak.y + (kotak.h - h) / 2;
    const format = dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
    pdf.addImage(dataUrl, format, x, y, w, h, undefined, 'FAST');
  } catch {
    // Gambar gagal ditanam: teks tanda tangan tetap tercetak.
  }
}

function gambarTandaTangan(
  pdf: jsPDF,
  zona: ZonaTandaTangan,
  data: SertifikatData,
  tempatTanggal: Partial<PengaturanTempatTanggal> | undefined,
  gambar: GambarTtdSertifikat,
  offsetX: number,
  offsetY: number,
) {
  const kolom = kolomTandaTangan(zona, data.penandaTangan.length);
  const tata = tataLetakTandaTangan(zona);
  const ukuran = ukuranTeksTandaTangan(zona);
  const y0 = offsetY + zona.y;
  const dasar = (poin: number) => poin * MM_PER_PT * 0.82;
  const font = FONT_PDF[zona.font ?? 'sans'];
  const warnaTeks = zona.warnaTeks ?? '#475569';
  const [tanggalR, tanggalG, tanggalB] = keRgb(warnaTeks);
  const [jabatanR, jabatanG, jabatanB] = keRgb(zona.warnaJabatan ?? warnaTeks);

  pdf.setFont(font, 'normal');
  pdf.setFontSize(ukuran.tanggal);
  pdf.setTextColor(tanggalR, tanggalG, tanggalB);
  pdf.text(
    labelTempatTanggal(data, tempatTanggal),
    offsetX + pusatTanggalTandaTangan(zona, kolom),
    y0 + tata.tanggal + dasar(ukuran.tanggal),
    { align: 'center' },
  );

  kolom.forEach((k, i) => {
    const penanda = data.penandaTangan[i] ?? data.penandaTangan[0];
    pdf.setFont(font, 'normal');
    pdf.setFontSize(ukuran.jabatan);
    pdf.setTextColor(jabatanR, jabatanG, jabatanB);
    pdf.text(penanda.jabatan, offsetX + k.cx, y0 + tata.jabatan + dasar(ukuran.jabatan), {
      align: 'center',
    });

    const berkasTtd = gambar.tandaTangan[i];
    if (berkasTtd) {
      gambarGambarDalamKotak(pdf, berkasTtd, kotakTandaTanganSertifikat(zona, k), offsetX, offsetY);
    }

    setDraw(pdf, zona.warnaGaris ?? '#94a3b8');
    pdf.setLineWidth(0.3);
    const lebarGaris = k.w * 0.75;
    pdf.line(
      offsetX + k.cx - lebarGaris / 2,
      y0 + tata.garis,
      offsetX + k.cx + lebarGaris / 2,
      y0 + tata.garis,
    );

    pdf.setFont(font, 'bold');
    pdf.setFontSize(ukuran.nama);
    const [r, g, b] = keRgb(zona.warnaNama ?? '#0f172a');
    pdf.setTextColor(r, g, b);
    const barisNama = pdf.splitTextToSize(penanda.nama, k.w - 1) as string[];
    const tinggiBaris = ukuran.nama * MM_PER_PT * 1.2;
    barisNama.forEach((baris, j) => {
      pdf.text(
        baris,
        offsetX + k.cx,
        y0 + tata.nama + dasar(ukuran.nama) + j * tinggiBaris,
        { align: 'center' },
      );
    });
  });

  // Stempel 30 mm digambar terakhir sebagai overlay di atas tanda tangan.
  if (gambar.stempel) {
    const kotakStempel = kotakStempelSertifikat(zona, kolom);
    if (kotakStempel) {
      gambarGambarDalamKotak(pdf, gambar.stempel, kotakStempel, offsetX, offsetY);
    }
  }
}

export interface OpsiPdfSertifikat {
  template: SertifikatTemplate;
  event: KegiatanRow;
  items: readonly SertifikatRow[];
  penandaTangan?: PenandaTangan[];
  redaksi?: Partial<RedaksiSertifikat>;
  tempatTanggal?: PengaturanTempatTanggal;
  gambarTtd?: GambarTtdSertifikat;
  logoDataUrl?: string;
  onProgres?: (selesai: number, total: number) => void;
}

export interface HasilPdfSertifikat {
  pdf: jsPDF;
  jumlahHalaman: number;
  jumlahSertifikat: number;
}

export async function buatPdfSertifikat(opsi: OpsiPdfSertifikat): Promise<HasilPdfSertifikat> {
  const { template, event, items, penandaTangan, redaksi, tempatTanggal, gambarTtd, logoDataUrl = '', onProgres } = opsi;
  const gambar = normalisasiGambarTtd(gambarTtd);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const offsetX = HALAMAN_MARGIN_MM;
  const offsetY = HALAMAN_MARGIN_MM;

  for (let i = 0; i < items.length; i++) {
    if (i > 0) pdf.addPage('a4', 'landscape');
    setFill(pdf, template.latar);
    pdf.rect(0, 0, 297, 210, 'F');
    if (template.latarGradasi) {
      gambarGradasi(pdf, 0, 0, 297, 210, template.latarGradasi.dari, template.latarGradasi.ke, 32);
    }
    const data = buatDataSertifikat(event, items[i], penandaTangan, redaksi);
    for (const lapisan of template.lapisan) {
      if (gambar.stempel && idSegelSertifikat(lapisan.id)) continue;
      gambarLapisan(pdf, lapisan, data, template.latar, logoDataUrl, offsetX, offsetY);
    }
    gambarTandaTangan(pdf, template.tandaTangan, data, tempatTanggal, gambar, offsetX, offsetY);
    onProgres?.(i + 1, items.length);
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  return { pdf, jumlahHalaman: items.length, jumlahSertifikat: items.length };
}

export async function muatLogoSertifikat(): Promise<string> {
  try {
    const respons = await fetch('/logo-ict.png');
    if (!respons.ok) return '';
    const blob = await respons.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}
