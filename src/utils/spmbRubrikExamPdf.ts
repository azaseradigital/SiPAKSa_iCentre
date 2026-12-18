import { jsPDF } from 'jspdf';
import type { LembagaRubrikConfig, RubrikItem } from '@/services/spmbTestConfigService';
import { getOfficialLembagaFullName } from '@/utils/printSpmbExamSheets';
import { plain } from '@/utils/spmbMathExamPdf';

const GREEN: [number, number, number] = [4, 120, 87];
const NAVY: [number, number, number] = [15, 23, 42];
const SLATE: [number, number, number] = [71, 85, 105];
const MUTED: [number, number, number] = [100, 116, 139];

export interface SpmbRubrikPdfIdentitas {
  noTes?: string;
  namaSantri?: string;
  tanggalTes?: string;
  penguji?: string;
}

/** 'penilaian' = lembar isi skor; 'kriteria' = lembar pegangan berisi makna tiap poin 1-5. */
export type ModeRubrikPdf = 'penilaian' | 'kriteria';

const poinAktif = (list: RubrikItem[]) =>
  (list || []).filter((i) => i.active).sort((a, b) => (a.order || 0) - (b.order || 0));

function susun(
  lembaga: string,
  cfg: LembagaRubrikConfig,
  mode: ModeRubrikPdf,
  identitas: SpmbRubrikPdfIdentitas,
  f: number
): jsPDF {
  const doc = new jsPDF('portrait', 'mm', 'a4');
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 13 * f;
  const contentW = pageW - margin * 2;
  const bottom = pageH - 9 * f;
  let y = 10 * f;

  const s = (pt: number) => pt * f;
  const turun = (mm: number) => { y += mm * f; };
  const geser = (mm: number) => { y += mm; };
  const isi = (c: [number, number, number]) => doc.setFillColor(c[0], c[1], c[2]);
  const tulis = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  const garis = (c: [number, number, number], w = 0.3) => {
    doc.setDrawColor(c[0], c[1], c[2]);
    doc.setLineWidth(w * f);
  };
  const huruf = (bold: boolean, pt: number) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(s(pt));
  };

  const kop = () => {
    huruf(false, 7.5);
    tulis(GREEN);
    doc.text('BISMILLAHIRRAHMANIRRAHIM', pageW / 2, y, { align: 'center' });
    turun(4.4);
    huruf(true, 11.5);
    tulis(NAVY);
    doc.text('PONPES ISLAMIC CENTRE AT-TAUHID', pageW / 2, y, { align: 'center' });
    turun(4);
    huruf(true, 8.5);
    tulis(GREEN);
    doc.text(plain(getOfficialLembagaFullName(lembaga)).toUpperCase(), pageW / 2, y, {
      align: 'center',
      maxWidth: contentW,
    });
    turun(3.6);
    huruf(false, 7.5);
    tulis(MUTED);
    doc.text('Seleksi Penerimaan Murid Baru (SPMB)  |  Rubrik Penilaian Santri & Wawancara Orang Tua', pageW / 2, y, {
      align: 'center',
      maxWidth: contentW,
    });
    turun(3.8);
    garis(NAVY, 0.8);
    doc.line(margin, y, pageW - margin, y);
    turun(1.1);
    garis(NAVY, 0.25);
    doc.line(margin, y, pageW - margin, y);
    turun(4.4);
  };

  kop();

  /** Baris kriteria tidak boleh terbelah; halaman baru selalu ikut berkop. */
  const butuh = (mm: number) => {
    if (y + mm * f <= bottom) return false;
    doc.addPage();
    y = 10 * f;
    kop();
    return true;
  };

  const badge = mode === 'kriteria' ? 'PEGANGAN PENGUJI - MAKNA TIAP POIN' : 'LEMBAR PENILAIAN PENGUJI';
  huruf(true, 7);
  const badgeW = doc.getTextWidth(badge) + 8 * f;
  isi(mode === 'kriteria' ? [254, 243, 199] : [224, 242, 254]);
  garis(mode === 'kriteria' ? [245, 158, 11] : [56, 189, 248]);
  doc.roundedRect((pageW - badgeW) / 2, y - 2.8 * f, badgeW, 5.2 * f, 2.4 * f, 2.4 * f, 'FD');
  tulis(mode === 'kriteria' ? [146, 64, 14] : [3, 105, 161]);
  doc.text(badge, pageW / 2, y + 0.8 * f, { align: 'center' });
  turun(6.4);

  const barisIdentitas: [string, string][] = [
    ['No. Pendaftaran', plain(identitas.noTes)],
    ['Nama Calon Santri', plain(identitas.namaSantri)],
    ['Tanggal Wawancara', plain(identitas.tanggalTes)],
    ['Pewawancara', plain(identitas.penguji)],
  ];
  const kotakT = 15 * f;
  isi([248, 250, 252]);
  garis([203, 213, 225]);
  doc.roundedRect(margin, y, contentW, kotakT, 1.6 * f, 1.6 * f, 'FD');
  const kolomW = contentW / 2;
  garis([148, 163, 184]);
  barisIdentitas.forEach(([label, value], i) => {
    const cx = margin + 4 * f + (i % 2) * kolomW;
    const cy = y + 5 * f + Math.floor(i / 2) * 7 * f;
    huruf(true, 7.5);
    tulis(SLATE);
    doc.text(label, cx, cy);
    const mulai = cx + doc.getTextWidth(label) + 2 * f;
    doc.setLineDashPattern([0.5, 0.8], 0);
    doc.line(mulai, cy + 1 * f, cx + kolomW - 6 * f, cy + 1 * f);
    doc.setLineDashPattern([], 0);
    if (value) {
      huruf(false, 7.5);
      tulis(NAVY);
      doc.text(value, mulai + 1.6 * f, cy, { maxWidth: cx + kolomW - 8 * f - mulai });
    }
  });
  geser(kotakT + 4 * f);

  const petunjuk = mode === 'kriteria'
    ? 'Lembar pegangan penguji: makna setiap poin dicetak agar penilaian tidak berbeda antar penguji. Pusatkan keterangan pada kolom Skor saja.'
    : 'Beri tanda centang pada SATU angka 1-5 untuk setiap kriteria. 1 = sangat kurang, 3 = cukup, 5 = sangat baik. Isi bagian Catatan bila ada jawaban yang perlu dijelaskan.';
  huruf(false, 7);
  const barisPetunjuk = doc.splitTextToSize(petunjuk, contentW - 8 * f);
  const kotakP = (barisPetunjuk.length * 3.4 + 4.4) * f;
  isi([240, 249, 255]);
  doc.rect(margin, y, contentW, kotakP, 'F');
  isi([2, 132, 199]);
  doc.rect(margin, y, 1.1 * f, kotakP, 'F');
  tulis([12, 74, 110]);
  doc.text(barisPetunjuk, margin + 4 * f, y + 3.6 * f);
  geser(kotakP + 4.5 * f);

  // Kotak skor di kanan, teks kriteria di kiri.
  const sisiKotak = 6.4;
  const gapKotak = 1.6;
  const lebarSkor = sisiKotak * 5 + gapKotak * 4 + 2;
  const lebarTeks = contentW - lebarSkor * f - 3 * f;

  const sections: [string, RubrikItem[]][] = [
    ['BAGIAN 1 - PENILAIAN CALON SANTRI', poinAktif(cfg.anak)],
    ['BAGIAN 2 - WAWANCARA ORANG TUA', poinAktif(cfg.ortu)],
  ];

  sections.forEach(([judul, list]) => {
    // Judul bagian tidak boleh jadi yatim di dasar halaman: siapkan ruang untuknya + kepala kolom.
    butuh(16);
    isi([15, 23, 42]);
    doc.rect(margin, y - 2.6 * f, contentW, 5.4 * f, 'F');
    tulis([255, 255, 255]);
    huruf(true, 7.6);
    doc.text(`${judul} (${list.length} kriteria)`, margin + 3 * f, y + 1 * f);
    turun(7.4);

    if (list.length === 0) {
      huruf(false, 7);
      tulis(MUTED);
      doc.text('(Tidak ada kriteria aktif untuk bagian ini.)', margin + 3 * f, y);
      turun(6);
      return;
    }

    // Kepala kolom skor
    butuh(5);
    huruf(true, 6.2);
    tulis(MUTED);
    for (let p = 1; p <= 5; p++) {
      const bx = margin + contentW - (lebarSkor * f) + 1 * f + (p - 1) * (sisiKotak + gapKotak) * f;
      doc.text(String(p), bx + (sisiKotak * f) / 2, y + 1.4 * f, { align: 'center' });
    }
    turun(2.6);
    garis([203, 213, 225], 0.25);
    doc.line(margin, y, pageW - margin, y);
    turun(1.4);

    list.forEach((item, i) => {
      const teksItem = `${i + 1}. ${plain(item.name) || '(tanpa nama)'}`;
      huruf(false, 7.2);
      const barisItem = doc.splitTextToSize(teksItem, lebarTeks);
      const deskripsi = mode === 'kriteria'
        ? ([1, 2, 3, 4, 5] as const)
            .map((p) => ({ p, teks: plain(item.criteria?.[p]) }))
            .filter((d) => d.teks)
            .flatMap((d) =>
              doc.splitTextToSize(`${d.p}: ${d.teks}`, contentW - 8 * f).map((baris: string) => ({
                p: d.p,
                baris,
              }))
            )
        : [];
      const tinggiItem = 3.6;
      const tinggiDeskripsi = 3.1;
      butuh(barisItem.length * tinggiItem + deskripsi.length * tinggiDeskripsi + 3.2);

      const yKotak = y;
      huruf(false, 7.2);
      tulis(NAVY);
      doc.text(barisItem, margin, y);
      for (let p = 1; p <= 5; p++) {
        const bx = margin + contentW - lebarSkor * f + 1 * f + (p - 1) * (sisiKotak + gapKotak) * f;
        garis([148, 163, 184], 0.35);
        doc.rect(bx, yKotak - 2.6 * f, sisiKotak * f, sisiKotak * f, 'S');
      }
      turun(barisItem.length * tinggiItem);

      if (deskripsi.length) {
        huruf(false, 6.4);
        deskripsi.forEach((d) => {
          tulis(d.p >= 4 ? [6, 95, 70] : d.p <= 2 ? [153, 27, 27] : [146, 64, 14]);
          doc.text(d.baris, margin + 4 * f, y);
          turun(tinggiDeskripsi);
        });
      }

      garis([226, 232, 240], 0.2);
      doc.line(margin, y, pageW - margin, y);
      turun(1.6);
    });

    // Ruang catatan pewawancara
    butuh(3 + 4 * 5.2);
    huruf(true, 6.8);
    tulis(SLATE);
    doc.text('Catatan / jawaban yang perlu dijelaskan:', margin, y);
    turun(3);
    garis([203, 213, 225], 0.25);
    for (let i = 0; i < 4; i++) {
      doc.setLineDashPattern([0.6, 1], 0);
      doc.line(margin, y, pageW - margin, y);
      doc.setLineDashPattern([], 0);
      turun(5.2);
    }
    turun(3);
  });

  butuh(28);
  const yTtd = y;
  const lebarTtd = 52 * f;
  const kolomTtd = [
    ['Mengetahui,', 'Koordinator SPMB'],
    ['Pangkalpinang, ........................... 20...', 'Pewawancara,'],
  ];
  kolomTtd.forEach(([atas, nama], i) => {
    const xTtd = i === 0 ? margin : pageW - margin - lebarTtd;
    const tengah = xTtd + lebarTtd / 2;
    huruf(false, 7.5);
    tulis(NAVY);
    doc.text(atas, tengah, yTtd, { align: 'center' });
    huruf(true, 7.5);
    doc.text(nama, tengah, yTtd + 4 * f, { align: 'center' });
    const bawah = yTtd + 17 * f;
    garis(NAVY, 0.35);
    doc.line(xTtd, bawah, xTtd + lebarTtd, bawah);
    huruf(false, 7);
    tulis(MUTED);
    const label = i === 1 && plain(identitas.penguji) ? plain(identitas.penguji) : 'Nama Terang & Tanda Tangan';
    doc.text(label, tengah, bawah + 3.4 * f, { align: 'center' });
  });

  return doc;
}

/** Rubrik panjang: tiap kriteria dijaga tidak terbelah, tiap halaman baru ulang berkop. */
export function buildSpmbRubrikExamPdf(
  lembaga: string,
  config: LembagaRubrikConfig,
  mode: ModeRubrikPdf = 'penilaian',
  identitas: SpmbRubrikPdfIdentitas = {}
): jsPDF {
  const anak = poinAktif(config?.anak);
  const ortu = poinAktif(config?.ortu);
  if (anak.length === 0 && ortu.length === 0) {
    throw new Error('Rubrik penilaian lembaga ini masih kosong atau tidak ada kriteria aktif.');
  }
  return susun(lembaga, { anak, ortu }, mode, identitas, 1);
}

/** Unduh rubrik SPMB sebagai berkas PDF — bukan jendela cetak browser. */
export async function downloadSpmbRubrikExamPdf(
  lembaga: string,
  config: LembagaRubrikConfig,
  mode: ModeRubrikPdf = 'penilaian',
  identitas: SpmbRubrikPdfIdentitas = {}
): Promise<string> {
  const doc = buildSpmbRubrikExamPdf(lembaga, config, mode, identitas);
  const santri = plain(identitas.namaSantri).replace(/[^A-Za-z0-9]+/g, '_');
  const namaMode = mode === 'kriteria' ? 'Kriteria' : 'Penilaian';
  const filename = `Rubrik_SPMB_${lembaga}_${namaMode}${santri ? `_${santri}` : ''}.pdf`;
  doc.save(filename);
  return filename;
}
