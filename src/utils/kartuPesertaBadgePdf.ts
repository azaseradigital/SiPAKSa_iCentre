/**
 * Ekspor tanda pengenal sebagai PDF vektor.
 * Teks, bentuk, QR, dan logo digambar langsung ke jsPDF — tanpa tangkapan
 * layar — sehingga 155 kartu selesai dalam hitungan detik dan memori tetap
 * kecil. Geometri 70 × 100 mm, 4 kartu per A4 portrait mengikuti
 * `kartuPesertaPdf.ts`; palet warna sama dengan pratinjau layar.
 */
import { GState, jsPDF } from 'jspdf';
import {
  KARTU_LEBAR_MM,
  KARTU_TINGGI_MM,
  PALET_BADGE,
  hitungJumlahHalamanKartu,
  posisiKartu,
  type BadgeTone,
  type PosisiKartu,
} from './kartuPesertaPdf.ts';

export interface BadgePdfKartu {
  tone: BadgeTone;
  label: string;
  nama: string;
  fields: { label: string; value: string }[];
  /** Nomor ruang akhwat; digambar sebagai chip menonjol di bawah nama. */
  nomorRuang?: string;
  qr: string;
  kode: string;
  kodeLabel: string;
}

export interface BadgePdfAcara {
  nama: string;
  lokasi?: string;
  rentang: string;
}

export interface OpsiPdfKartu {
  kartu: readonly BadgePdfKartu[];
  acara: BadgePdfAcara;
  logoDataUrl?: string;
  onProgres?: (selesai: number, total: number) => void;
  dibatalkan?: () => boolean;
}

export interface HasilPdfKartu {
  pdf: jsPDF;
  jumlahHalaman: number;
  jumlahKartu: number;
}

const HEADER_TINGGI_MM = 18;
const AKSEN_TINGGI_MM = 0.4;
const FOOTER_TINGGI_MM = 8.4;
const PAD_X_MM = 3.2;
const BODY_ATAS_MM = HEADER_TINGGI_MM + AKSEN_TINGGI_MM;
const FOOTER_ATAS_MM = KARTU_TINGGI_MM - FOOTER_TINGGI_MM;
const LEBAR_ISI_MM = KARTU_LEBAR_MM - PAD_X_MM * 2;
const LOGO_ALIAS = 'logo-ict-pdf';

const pxKePt = (px: number) => px * 0.75;

const keRgb = (hex: string): [number, number, number] => {
  const bersih = hex.replace('#', '');
  return [
    parseInt(bersih.slice(0, 2), 16),
    parseInt(bersih.slice(2, 4), 16),
    parseInt(bersih.slice(4, 6), 16),
  ];
};

const campurWarna = (dasar: string, atas: string, rasio: number): string => {
  const a = keRgb(dasar);
  const b = keRgb(atas);
  const hasil = a.map((nilai, i) => Math.round(nilai * (1 - rasio) + b[i] * rasio));
  return `#${hasil.map(nilai => nilai.toString(16).padStart(2, '0')).join('')}`;
};

const setFill = (pdf: jsPDF, hex: string) => {
  const [r, g, b] = keRgb(hex);
  pdf.setFillColor(r, g, b);
};

const setDraw = (pdf: jsPDF, hex: string) => {
  const [r, g, b] = keRgb(hex);
  pdf.setDrawColor(r, g, b);
};

const setText = (pdf: jsPDF, hex: string) => {
  const [r, g, b] = keRgb(hex);
  pdf.setTextColor(r, g, b);
};

const potongTeks = (pdf: jsPDF, teks: string, lebarMm: number): string => {
  if (!teks) return '';
  if (pdf.getTextWidth(teks) <= lebarMm) return teks;
  let hasil = teks;
  while (hasil.length > 1 && pdf.getTextWidth(`${hasil}…`) > lebarMm) {
    hasil = hasil.slice(0, -1);
  }
  return `${hasil}…`;
};

const bungkusTeks = (pdf: jsPDF, teks: string, lebarMm: number, maksBaris: number): string[] => {
  const baris = pdf.splitTextToSize(teks, lebarMm) as string[];
  if (baris.length <= maksBaris) return baris;
  const dipakai = baris.slice(0, maksBaris);
  dipakai[maksBaris - 1] = potongTeks(pdf, `${dipakai[maksBaris - 1]} ${baris.slice(maksBaris).join(' ')}`, lebarMm);
  return dipakai;
};

type OpPath = { op: 'm' | 'l' | 'c' | 'h'; c?: number[] };

// Bintang 8 sudut motif arabesque; radius 18 px / 4 px pada kartu 70 mm.
const BINTANG_TITIK: [number, number][] = [
  [0, -4.76],
  [1.06, -1.06],
  [4.76, 0],
  [1.06, 1.06],
  [0, 4.76],
  [-1.06, 1.06],
  [-4.76, 0],
  [-1.06, -1.06],
];

const pathBintang = (cx: number, cy: number): OpPath[] => [
  { op: 'm', c: [cx + BINTANG_TITIK[0][0], cy + BINTANG_TITIK[0][1]] },
  ...BINTANG_TITIK.slice(1).map(([x, y]) => ({ op: 'l' as const, c: [cx + x, cy + y] })),
  { op: 'h' },
];

const gambarPerisai = (pdf: jsPDF, x: number, y: number, warna: string) => {
  setFill(pdf, warna);
  pdf.path([
    { op: 'm', c: [x + 1, y] },
    { op: 'l', c: [x + 2, y + 0.45] },
    { op: 'l', c: [x + 2, y + 1.35] },
    { op: 'c', c: [x + 2, y + 1.9, x + 1.55, y + 2.25, x + 1, y + 2.4] },
    { op: 'c', c: [x + 0.45, y + 2.25, x, y + 1.9, x, y + 1.35] },
    { op: 'h' },
  ] as OpPath[]);
  pdf.fill();
  pdf.setDrawColor(255, 255, 255);
  pdf.setLineWidth(0.25);
  pdf.setLineCap('round');
  pdf.line(x + 0.45, y + 1.25, x + 0.85, y + 1.65);
  pdf.line(x + 0.85, y + 1.65, x + 1.6, y + 0.85);
  pdf.setLineCap('butt');
};

function gambarKartu(
  pdf: jsPDF,
  kartu: BadgePdfKartu,
  acara: BadgePdfAcara,
  logoDataUrl: string,
  { x: kx, y: ky }: PosisiKartu,
) {
  const t = PALET_BADGE[kartu.tone];

  pdf.saveGraphicsState();
  pdf.roundedRect(kx, ky, KARTU_LEBAR_MM, KARTU_TINGGI_MM, 3.2, 3.2, null);
  pdf.clip();
  pdf.discardPath();

  setFill(pdf, '#ffffff');
  pdf.rect(kx, ky, KARTU_LEBAR_MM, KARTU_TINGGI_MM, 'F');

  // Motif arabesque: bintang kecil dengan warna campuran 5% (bukan opacity)
  // supaya tint tetap lembut di semua pembaca PDF.
  setFill(pdf, campurWarna('#ffffff', t.header, 0.05));
  for (let baris = 0; baris < 9; baris++) {
    for (let kolom = 0; kolom < 8; kolom++) {
      const cx = kx + 4.76 + kolom * 9.52;
      const cy = ky + BODY_ATAS_MM + 4.76 + baris * 9.52;
      if (cy > ky + FOOTER_ATAS_MM - 2) break;
      pdf.path(pathBintang(cx, cy));
      pdf.fill();
    }
  }

  if (logoDataUrl) {
    pdf.setGState(new GState({ opacity: 0.04 }));
    pdf.addImage(
      logoDataUrl,
      'PNG',
      kx + (KARTU_LEBAR_MM - 33) / 2,
      ky + (BODY_ATAS_MM + FOOTER_ATAS_MM - 33) / 2,
      33,
      33,
      LOGO_ALIAS,
      'FAST',
    );
    pdf.setGState(new GState({ opacity: 1 }));
  }

  // Header: warna instansi, garis gelombang, logo, dan nama acara.
  setFill(pdf, t.header);
  pdf.rect(kx, ky, KARTU_LEBAR_MM, HEADER_TINGGI_MM, 'F');

  setFill(pdf, campurWarna(t.header, '#ffffff', 0.1));
  pdf.path([
    { op: 'm', c: [kx + 39.6, ky] },
    { op: 'c', c: [kx + 50.2, ky + 5.8, kx + 59.4, ky + 1.9, kx + KARTU_LEBAR_MM, ky + 6.4] },
    { op: 'l', c: [kx + KARTU_LEBAR_MM, ky] },
    { op: 'h' },
  ] as OpPath[]);
  pdf.fill();
  setFill(pdf, campurWarna(t.header, '#ffffff', 0.14));
  pdf.path([
    { op: 'm', c: [kx + 46.2, ky] },
    { op: 'c', c: [kx + 55.5, ky + 7.1, kx + 63.4, ky + 2.6, kx + KARTU_LEBAR_MM, ky + 5.1] },
    { op: 'l', c: [kx + KARTU_LEBAR_MM, ky] },
    { op: 'h' },
  ] as OpPath[]);
  pdf.fill();
  setFill(pdf, campurWarna(t.header, '#000000', 0.12));
  pdf.path([
    { op: 'm', c: [kx, ky + HEADER_TINGGI_MM] },
    { op: 'l', c: [kx + KARTU_LEBAR_MM, ky + HEADER_TINGGI_MM] },
    { op: 'l', c: [kx + KARTU_LEBAR_MM, ky + 14.1] },
    { op: 'c', c: [kx + 52.3, ky + 17.4, kx + 31.7, ky + 14.1, kx, ky + 16.7] },
    { op: 'h' },
  ] as OpPath[]);
  pdf.fill();

  setFill(pdf, '#ffffff');
  pdf.roundedRect(kx + 3.2, ky + 3.2, 11.6, 11.6, 1.6, 1.6, 'F');
  if (logoDataUrl) {
    pdf.addImage(logoDataUrl, 'PNG', kx + 4.2, ky + 4.2, 9.6, 9.6, LOGO_ALIAS, 'FAST');
  }

  const teksX = kx + 16.9;
  const teksMaxW = KARTU_LEBAR_MM - 3.2 - 16.9;
  pdf.setFont('helvetica', 'bold');
  // Teks Ponpes header: 7 pt (2,47 mm) + jarak 0,43 mm sebelum nama acara.
  const TINGGI_ORG_MM = 2.9;
  pdf.setFontSize(pxKePt(9.8));
  const barisAcara = bungkusTeks(pdf, acara.nama, teksMaxW, 2);
  const tinggiTeks = TINGGI_ORG_MM + barisAcara.length * 2.35;
  const atasTeks = ky + 3.2 + Math.max(0, (11.6 - tinggiTeks) / 2);

  pdf.setFontSize(7);
  setText(pdf, campurWarna(t.header, '#ffffff', 0.95));
  pdf.text(
    potongTeks(pdf, 'PONPES ISLAMIC CENTRE AT-TAUHID', teksMaxW),
    teksX,
    atasTeks,
    { baseline: 'top' },
  );

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxKePt(9.8));
  setText(pdf, '#ffffff');
  barisAcara.forEach((baris, i) => {
    pdf.text(baris, teksX, atasTeks + TINGGI_ORG_MM + i * 2.35, { baseline: 'top' });
  });

  setFill(pdf, t.accent);
  pdf.rect(kx, ky + HEADER_TINGGI_MM, KARTU_LEBAR_MM, AKSEN_TINGGI_MM, 'F');

  const isiX = kx + PAD_X_MM;
  let y = ky + BODY_ATAS_MM + 2.1;

  // Chip jenis kartu.
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxKePt(6.5));
  const label = kartu.label.toUpperCase();
  const lebarChip = pdf.getTextWidth(label) + 3.2;
  const tinggiChip = 3.6;
  setFill(pdf, t.chipBg);
  pdf.roundedRect(isiX, y, lebarChip, tinggiChip, 0.8, 0.8, 'F');
  setText(pdf, t.chipText);
  pdf.text(label, isiX + 1.6, y + tinggiChip / 2, { baseline: 'middle' });
  y += tinggiChip + 1.1;

  // Nama peserta/panitia.
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxKePt(17));
  setText(pdf, '#0f172a');
  const barisNama = bungkusTeks(pdf, kartu.nama, LEBAR_ISI_MM, 3);
  barisNama.forEach((baris, i) => {
    pdf.text(baris, isiX, y + i * 5.2, { baseline: 'top' });
  });
  y += barisNama.length * 5.2 + 1.6;

  // Chip nomor ruang: nomor dibuat besar agar mudah dibaca petugas di pintu.
  if (kartu.nomorRuang) {
    const teksLabelRuang = 'RUANG';
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxKePt(14));
    const lebarNomor = pdf.getTextWidth(kartu.nomorRuang);
    pdf.setFontSize(pxKePt(5.4));
    const lebarLabelRuang = pdf.getTextWidth(teksLabelRuang);
    const chipW = Math.max(lebarNomor, lebarLabelRuang) + 5;
    const chipH = 7.4;

    setFill(pdf, t.chipBg);
    pdf.roundedRect(isiX, y, chipW, chipH, 1, 1, 'F');
    setDraw(pdf, t.light);
    pdf.setLineWidth(0.22);
    pdf.roundedRect(isiX, y, chipW, chipH, 1, 1, 'S');

    pdf.setFontSize(pxKePt(5.4));
    setText(pdf, '#94a3b8');
    pdf.text(teksLabelRuang, isiX + chipW / 2, y + 1.0, { baseline: 'top', align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxKePt(14));
    setText(pdf, t.chipText);
    pdf.text(kartu.nomorRuang, isiX + chipW / 2, y + 2.3, { baseline: 'top', align: 'center' });
    y += chipH + 1.6;
  }

  // Baris data bergaris putus-putus.
  for (const field of kartu.fields) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxKePt(5.8));
    setText(pdf, '#94a3b8');
    pdf.text(field.label.toUpperCase(), isiX, y, { baseline: 'top' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxKePt(9));
    setText(pdf, '#334155');
    pdf.text(potongTeks(pdf, field.value || '—', LEBAR_ISI_MM), isiX, y + 1.9, { baseline: 'top' });

    setDraw(pdf, '#cbd5e1');
    pdf.setLineWidth(0.16);
    pdf.setLineDashPattern([0.5, 0.5], 0);
    pdf.line(isiX, y + 5.9, isiX + LEBAR_ISI_MM, y + 5.9);
    pdf.setLineDashPattern([], 0);
    y += 7.1;
  }

  // QR dan kode. Kotak QR mengisi ruang tersisa antara data dan footer supaya
  // kartu pendek tidak menyisakan pita kosong; kartu padat memakai kotak lebih
  // kecil (batas bawah 18 mm) agar tetap muat di atas kode dan footer.
  const tinggiKode = 5.4;
  const batasBawah = ky + FOOTER_ATAS_MM - 1.5;
  const ruangKotak = batasBawah - (y + 1) - 1.2 - tinggiKode;
  const kotakQr = Math.max(18, Math.min(36, ruangKotak));
  const blokBawah = kotakQr + 1.2 + tinggiKode;
  let yQr = y + 1 + Math.max(0, (batasBawah - (y + 1) - blokBawah) / 2);
  yQr = Math.min(yQr, batasBawah - blokBawah);
  const xQr = kx + (KARTU_LEBAR_MM - kotakQr) / 2;
  const isiQr = kotakQr - 2.2;

  setFill(pdf, '#ffffff');
  setDraw(pdf, t.light);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(xQr, yQr, kotakQr, kotakQr, 2, 2, 'FD');
  if (kartu.qr) {
    pdf.addImage(kartu.qr, 'PNG', xQr + 1.1, yQr + 1.1, isiQr, isiQr, undefined, 'FAST');
  } else {
    setDraw(pdf, '#cbd5e1');
    pdf.setLineDashPattern([0.6, 0.6], 0);
    pdf.roundedRect(xQr + 1.1, yQr + 1.1, isiQr, isiQr, 1, 1, 'S');
    pdf.setLineDashPattern([], 0);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(pxKePt(8));
    setText(pdf, '#94a3b8');
    pdf.text('QR', kx + KARTU_LEBAR_MM / 2, yQr + kotakQr / 2, { align: 'center', baseline: 'middle' });
  }

  const yKode = yQr + kotakQr + 1.2;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxKePt(5));
  const labelKode = kartu.kodeLabel.toUpperCase();
  const lebarLabelKode = pdf.getTextWidth(labelKode);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(pxKePt(9.5));
  const lebarKode = Math.min(
    Math.max(lebarLabelKode, pdf.getTextWidth(kartu.kode)) + 6.4,
    KARTU_LEBAR_MM - PAD_X_MM * 2,
  );
  const xKode = kx + (KARTU_LEBAR_MM - lebarKode) / 2;

  setFill(pdf, t.chipBg);
  setDraw(pdf, t.light);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(xKode, yKode, lebarKode, tinggiKode, 1.2, 1.2, 'FD');

  setText(pdf, t.chipText);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxKePt(5));
  pdf.text(labelKode, kx + KARTU_LEBAR_MM / 2, yKode + 0.9, { baseline: 'top', align: 'center' });
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(pxKePt(9.5));
  pdf.text(
    potongTeks(pdf, kartu.kode, lebarKode - 3),
    kx + KARTU_LEBAR_MM / 2,
    yKode + 2.35,
    { baseline: 'top', align: 'center' },
  );

  // Footer: lokasi, identitas kartu, dan rentang tanggal.
  setFill(pdf, t.deep);
  pdf.rect(kx, ky + FOOTER_ATAS_MM, KARTU_LEBAR_MM, KARTU_TINGGI_MM - FOOTER_ATAS_MM, 'F');

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7);
  setText(pdf, campurWarna(t.deep, '#ffffff', 0.9));
  pdf.text(potongTeks(pdf, acara.lokasi || ' ', 63.6), kx + PAD_X_MM, ky + FOOTER_ATAS_MM + 1.05, {
    baseline: 'top',
  });

  const ikonX = kx + PAD_X_MM;
  const ikonY = ky + FOOTER_ATAS_MM + 4.5;
  gambarPerisai(pdf, ikonX, ikonY, t.accent);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxKePt(6.6));
  setText(pdf, '#ffffff');
  pdf.text(`KARTU ${label} WORKSHOP`, ikonX + 2.9, ikonY + 1.2, { baseline: 'middle' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxKePt(7.2));
  setText(pdf, t.accent);
  pdf.text(acara.rentang, kx + KARTU_LEBAR_MM - PAD_X_MM, ikonY + 1.2, {
    align: 'right',
    baseline: 'middle',
  });

  pdf.restoreGraphicsState();

  setDraw(pdf, '#cbd5e1');
  pdf.setLineWidth(0.25);
  pdf.roundedRect(kx, ky, KARTU_LEBAR_MM, KARTU_TINGGI_MM, 3.2, 3.2, 'S');
}

export async function buatPdfKartuPeserta(opsi: OpsiPdfKartu): Promise<HasilPdfKartu> {
  const { kartu, acara, logoDataUrl = '', onProgres, dibatalkan } = opsi;
  const total = kartu.length;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  let halamanAktif = 0;

  for (let i = 0; i < total; i++) {
    if (dibatalkan?.()) break;
    const posisi = posisiKartu(i);
    if (posisi.halaman !== halamanAktif) {
      pdf.addPage('a4', 'portrait');
      halamanAktif = posisi.halaman;
    }
    gambarKartu(pdf, kartu[i], acara, logoDataUrl, posisi);
    onProgres?.(i + 1, total);
    if ((i + 1) % 4 === 0 && i + 1 < total) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  return { pdf, jumlahHalaman: hitungJumlahHalamanKartu(total), jumlahKartu: total };
}
