import { jsPDF } from 'jspdf';
import {
  ASPEK_AKHLAK,
  ASPEK_KEPRIBADIAN,
  calculateKepribadianSummary,
  DEFAULT_KEPRIBADIAN_SETTINGS,
  getItemPredikatLabel,
  KepribadianSettings,
  normalizeLembagaCode,
  StudentKepribadianRecord,
} from '@/config/kepribadianConfig';

export interface GenerateRaportKepribadianOptions {
  doc?: jsPDF;
  record: StudentKepribadianRecord;
  poinPelanggaran: number;
  waliKelas: string;
  settings?: KepribadianSettings;
  paperSize?: 'a4' | 'f4';
}

const loadImageWithFallback = async (
  paths: string[]
): Promise<{ ratio: number; dataURL: string | null }> => {
  for (const src of paths) {
    const res = await new Promise<{ ratio: number; dataURL: string | null }>((resolve) => {
      try {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
          const ratio = img.width && img.height ? img.width / img.height : 1;
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            try {
              resolve({ ratio, dataURL: canvas.toDataURL('image/png') });
            } catch {
              resolve({ ratio, dataURL: null });
            }
          } else {
            resolve({ ratio: 1, dataURL: null });
          }
        };
        img.onerror = () => resolve({ ratio: 1, dataURL: null });
        img.src = src;
      } catch {
        resolve({ ratio: 1, dataURL: null });
      }
    });
    if (res.dataURL) return res;
  }
  return { ratio: 1, dataURL: null };
};

const fitImageBox = (ratio: number, boxSize: number) => {
  let w = boxSize;
  let h = boxSize / (ratio || 1);
  if (h > boxSize) {
    h = boxSize;
    w = boxSize * (ratio || 1);
  }
  return {
    w,
    h,
    dx: (boxSize - w) / 2,
    dy: (boxSize - h) / 2,
  };
};

export const generateSingleRaportKepribadian = async ({
  doc: existingDoc,
  record,
  poinPelanggaran,
  waliKelas,
  settings = DEFAULT_KEPRIBADIAN_SETTINGS,
  paperSize = 'a4',
}: GenerateRaportKepribadianOptions): Promise<jsPDF> => {
  const doc =
    existingDoc ||
    new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: paperSize === 'f4' ? [215, 330] : 'a4',
    });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const lembagaCode = normalizeLembagaCode(record.lembaga || record.kelas);
  const kop = settings.lembagaKop[lembagaCode] || DEFAULT_KEPRIBADIAN_SETTINGS.lembagaKop.MTA;

  // 1. KOP SURAT
  const logoBox = 21;
  const logoY = 8;

  const leftCandidates =
    lembagaCode === 'SDITA'
      ? ['/cetak/logo/logo Yayasan.png', '/logo/logo Yayasan.png', '/cetak/logo/ikon-ict.png']
      : ['/cetak/logo/ikon-ict.png', '/logo/ikon-ict.png', '/cetak/logo/logo_ict.png'];

  const rightLower = lembagaCode.toLowerCase();
  const rightCandidates = [
    `/cetak/logo/logo-${rightLower}.png`,
    `/logo/logo-${rightLower}.png`,
    '/cetak/logo/logo-mta.png',
  ];

  const [leftImg, rightImg] = await Promise.all([
    loadImageWithFallback(leftCandidates),
    loadImageWithFallback(rightCandidates),
  ]);

  if (leftImg.dataURL) {
    const fit = fitImageBox(leftImg.ratio, logoBox);
    doc.addImage(leftImg.dataURL, 'PNG', margin + fit.dx, logoY + fit.dy, fit.w, fit.h);
  }
  if (rightImg.dataURL) {
    const fit = fitImageBox(rightImg.ratio, logoBox);
    doc.addImage(
      rightImg.dataURL,
      'PNG',
      pageWidth - margin - logoBox + fit.dx,
      logoY + fit.dy,
      fit.w,
      fit.h
    );
  }

  doc.setTextColor(0, 0, 0);
  const yayasanLines = kop.namaYayasan.split('\n').filter(Boolean);
  let headerTextY = 12;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  yayasanLines.forEach((line) => {
    doc.text(line.trim(), pageWidth / 2, headerTextY, { align: 'center' });
    headerTextY += 4.3;
  });

  doc.setFontSize(10.5);
  doc.text(kop.namaLembagaKop, pageWidth / 2, headerTextY, {
    align: 'center',
    maxWidth: contentWidth - logoBox * 2 - 4,
  });
  headerTextY += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(kop.alamat, pageWidth / 2, headerTextY, { align: 'center' });
  headerTextY += 3.8;
  doc.text(kop.telpEmail, pageWidth / 2, headerTextY, { align: 'center' });

  const lineY = Math.max(logoY + logoBox + 2, headerTextY + 2.5);
  doc.setLineWidth(0.7);
  doc.line(margin, lineY, pageWidth - margin, lineY);
  doc.setLineWidth(0.25);
  doc.line(margin, lineY + 1.1, pageWidth - margin, lineY + 1.1);

  // 2. JUDUL RAPOT
  let y = lineY + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Laporan Penilaian Kepribadian Santri ${kop.namaLembagaJudul}`, pageWidth / 2, y, {
    align: 'center',
  });
  y += 5;
  doc.setFontSize(10.5);
  doc.text(`Akhir Semester ${record.semester || '1'}`, pageWidth / 2, y, { align: 'center' });
  y += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Tahun Pelajaran ${record.tahunAjaran}`, pageWidth / 2, y, { align: 'center' });

  // 3. IDENTITAS SANTRI
  y += 8;
  doc.setFontSize(9.5);
  const leftLabelX = margin + 4;
  const leftColonX = leftLabelX + 26;
  const leftValueX = leftColonX + 3;

  const rightLabelX = pageWidth / 2 + 12;
  const rightColonX = rightLabelX + 12;
  const rightValueX = rightColonX + 3;

  doc.setFont('helvetica', 'bold');
  doc.text('Nama Santri', leftLabelX, y);
  doc.text(':', leftColonX, y);
  doc.text(record.nama || '-', leftValueX, y);

  doc.text('NIS', rightLabelX, y);
  doc.text(':', rightColonX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(record.nis || '-', rightValueX, y);

  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.text('Kelas', leftLabelX, y);
  doc.text(':', leftColonX, y);
  doc.text(record.kelas || '-', leftValueX, y);

  // 4. KALKULASI NILAI
  const summary = calculateKepribadianSummary(
    record.scores,
    poinPelanggaran,
    settings.penaltyRule
  );

  // Definisi lebar kolom (total = contentWidth = 180mm pada A4)
  const wNo = 10;
  const wAspek = contentWidth - 10 - 16 - 28 - 22 - 20; // 84mm
  const wSkor = 16;
  const wPredSkor = 28;
  const wJmlSkor = 22;
  const wPredikat = 20;

  const xNo = margin;
  const xAspek = xNo + wNo;
  const xSkor = xAspek + wAspek;
  const xPredSkor = xSkor + wSkor;
  const xJmlSkor = xPredSkor + wPredSkor;
  const xPredikat = xJmlSkor + wJmlSkor;

  const rowH = 7;

  // --- BAGIAN A: PENILAIAN AKHLAK ---
  y += 4;
  const headerTopA = y;
  const headerH1 = 7;
  const headerH2 = 7;
  const totalHeaderA = headerH1 + headerH2;

  doc.setLineWidth(0.35);
  // Outer box header A
  doc.rect(margin, headerTopA, contentWidth, totalHeaderA);
  // Vertical dividers in header A
  doc.line(xSkor, headerTopA, xSkor, headerTopA + totalHeaderA);
  doc.line(xPredSkor, headerTopA, xPredSkor, headerTopA + totalHeaderA);
  doc.line(xJmlSkor, headerTopA, xJmlSkor, headerTopA + totalHeaderA);
  doc.line(xPredikat, headerTopA, xPredikat, headerTopA + totalHeaderA);

  // Horizontal split only across No + Aspek
  doc.line(margin, headerTopA + headerH1, xSkor, headerTopA + headerH1);
  doc.line(xAspek, headerTopA + headerH1, xAspek, headerTopA + totalHeaderA);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('BAGIAN PENILAIAN', margin + (wNo + wAspek) / 2, headerTopA + 4.8, { align: 'center' });
  doc.setFontSize(9);
  doc.text('No.', xNo + wNo / 2, headerTopA + headerH1 + 4.8, { align: 'center' });
  doc.text('A. PENILAIAN AKHLAK', xAspek + wAspek / 2, headerTopA + headerH1 + 4.8, {
    align: 'center',
  });

  doc.text('Skor', xSkor + wSkor / 2, headerTopA + totalHeaderA / 2 + 1.2, { align: 'center' });
  doc.text('Predikat', xPredSkor + wPredSkor / 2, headerTopA + 5.2, { align: 'center' });
  doc.text('Skor', xPredSkor + wPredSkor / 2, headerTopA + 10.2, { align: 'center' });
  doc.text('Jumlah', xJmlSkor + wJmlSkor / 2, headerTopA + 5.2, { align: 'center' });
  doc.text('Skor', xJmlSkor + wJmlSkor / 2, headerTopA + 10.2, { align: 'center' });
  doc.text('Predikat', xPredikat + wPredikat / 2, headerTopA + totalHeaderA / 2 + 1.2, {
    align: 'center',
  });

  y = headerTopA + totalHeaderA;
  const bodyStartA = y;
  const bodyHeightA = ASPEK_AKHLAK.length * rowH;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  ASPEK_AKHLAK.forEach((aspek, idx) => {
    const ry = bodyStartA + idx * rowH;
    const rawVal = Number(record.scores?.[aspek.id] || 0);
    const skorText = rawVal > 0 ? String(rawVal) : '-';
    const predText = getItemPredikatLabel(rawVal);

    // Borders for left 4 cols
    doc.rect(xNo, ry, wNo, rowH);
    doc.rect(xAspek, ry, wAspek, rowH);
    doc.rect(xSkor, ry, wSkor, rowH);
    doc.rect(xPredSkor, ry, wPredSkor, rowH);

    doc.text(String(aspek.no), xNo + wNo / 2, ry + 4.8, { align: 'center' });
    doc.text(aspek.label, xAspek + 3, ry + 4.8);
    doc.text(skorText, xSkor + wSkor / 2, ry + 4.8, { align: 'center' });
    doc.text(predText, xPredSkor + 2.5, ry + 4.8);
  });

  // Merged summary cells for Bagian A
  doc.rect(xJmlSkor, bodyStartA, wJmlSkor, bodyHeightA);
  doc.rect(xPredikat, bodyStartA, wPredikat, bodyHeightA);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    summary.totalA > 0 ? summary.skorA.toFixed(1) : '-',
    xJmlSkor + wJmlSkor / 2,
    bodyStartA + bodyHeightA / 2 + 1.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    summary.totalA > 0 ? summary.predikatA : '-',
    xPredikat + wPredikat / 2,
    bodyStartA + bodyHeightA / 2 + 1.5,
    { align: 'center' }
  );

  // --- BAGIAN B: PENILAIAN KEPRIBADIAN ---
  y = bodyStartA + bodyHeightA + 5;
  const headerTopB = y;
  const headerHB = 11.5;

  doc.setLineWidth(0.35);
  doc.rect(margin, headerTopB, contentWidth, headerHB);
  doc.line(xAspek, headerTopB, xAspek, headerTopB + headerHB);
  doc.line(xSkor, headerTopB, xSkor, headerTopB + headerHB);
  doc.line(xPredSkor, headerTopB, xPredSkor, headerTopB + headerHB);
  doc.line(xJmlSkor, headerTopB, xJmlSkor, headerTopB + headerHB);
  doc.line(xPredikat, headerTopB, xPredikat, headerTopB + headerHB);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('B. PENILAIAN KEPRIBADIAN', xAspek + wAspek / 2, headerTopB + headerHB / 2 + 1.2, {
    align: 'center',
  });
  doc.text('Skor', xSkor + wSkor / 2, headerTopB + headerHB / 2 + 1.2, { align: 'center' });
  doc.text('Predikat', xPredSkor + wPredSkor / 2, headerTopB + 4.5, { align: 'center' });
  doc.text('Skor', xPredSkor + wPredSkor / 2, headerTopB + 9, { align: 'center' });
  doc.text('Jumlah', xJmlSkor + wJmlSkor / 2, headerTopB + 4.5, { align: 'center' });
  doc.text('Skor', xJmlSkor + wJmlSkor / 2, headerTopB + 9, { align: 'center' });
  doc.text('Predikat', xPredikat + wPredikat / 2, headerTopB + headerHB / 2 + 1.2, {
    align: 'center',
  });

  const bodyStartB = headerTopB + headerHB;
  const bodyHeightB = ASPEK_KEPRIBADIAN.length * rowH;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  ASPEK_KEPRIBADIAN.forEach((aspek, idx) => {
    const ry = bodyStartB + idx * rowH;
    const rawVal = Number(record.scores?.[aspek.id] || 0);
    const skorText = rawVal > 0 ? String(rawVal) : '-';
    const predText = getItemPredikatLabel(rawVal);

    doc.rect(xNo, ry, wNo, rowH);
    doc.rect(xAspek, ry, wAspek, rowH);
    doc.rect(xSkor, ry, wSkor, rowH);
    doc.rect(xPredSkor, ry, wPredSkor, rowH);

    doc.text(String(aspek.no), xNo + wNo / 2, ry + 4.8, { align: 'center' });
    doc.text(aspek.label, xAspek + 3, ry + 4.8);
    doc.text(skorText, xSkor + wSkor / 2, ry + 4.8, { align: 'center' });
    doc.text(predText, xPredSkor + 2.5, ry + 4.8);
  });

  doc.rect(xJmlSkor, bodyStartB, wJmlSkor, bodyHeightB);
  doc.rect(xPredikat, bodyStartB, wPredikat, bodyHeightB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    summary.totalB > 0 ? summary.skorB.toFixed(1) : '-',
    xJmlSkor + wJmlSkor / 2,
    bodyStartB + bodyHeightB / 2 + 1.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    summary.totalB > 0 ? summary.predikatB : '-',
    xPredikat + wPredikat / 2,
    bodyStartB + bodyHeightB / 2 + 1.5,
    { align: 'center' }
  );

  // --- BARIS POIN PELANGGARAN KEDISIPLINAN & PREDIKAT AKHIR ---
  const pelanggaranY = bodyStartB + bodyHeightB;
  const pelanggaranH = 7.5;
  doc.rect(margin, pelanggaranY, contentWidth, pelanggaranH);
  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(9.5);

  const poinDisplay = poinPelanggaran > 0 ? String(poinPelanggaran) : '-';
  const leftSummaryText = `Poin Pelanggaran Kedisiplinan : ${poinDisplay}`;
  doc.text(leftSummaryText, xAspek + wAspek * 0.55, pelanggaranY + 5, { align: 'center' });

  const predAkhirText = `Predikat : ${summary.isComplete ? summary.predikatAkhir : '-'}`;
  doc.text(predAkhirText, xPredSkor + wPredSkor + wJmlSkor / 2, pelanggaranY + 5, {
    align: 'center',
  });

  // 5. LEGENDA PREDIKAT
  y = pelanggaranY + pelanggaranH + 7;
  const legendX = margin + 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Predikat', legendX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  const legendRows: Array<[string, string]> = [
    ['A  =  90 - 100', 'Sangat Baik'],
    ['B  =  80 - 89', 'Baik'],
    ['C  =  70 - 79', 'Cukup'],
    ['D  =  < 70', 'Kurang'],
  ];
  legendRows.forEach(([range, label]) => {
    y += 4.3;
    doc.text(range, legendX, y);
    doc.text(label, legendX + 26, y);
  });

  // 6. GARIS PEMISAH & TANDA TANGAN
  y += 10;
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageWidth - margin, y);

  y += 7;
  const leftSignX = margin + 22;
  const rightSignX = pageWidth - margin - 30;
  const centerSignX = pageWidth / 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  // Kiri: Wali Santri
  doc.text('Mengetahui', leftSignX, y, { align: 'center' });
  doc.text('Wali Santri', leftSignX, y + 4.8, { align: 'center' });
  doc.setLineWidth(0.35);
  doc.line(leftSignX - 20, y + 26, leftSignX + 20, y + 26);

  // Kanan: Wali Kelas
  const tempatTanggal = `${settings.tempatDefault || 'Pangkalpinang'}, ${
    settings.tanggalDefault || ''
  }`.trim();
  doc.text(tempatTanggal, rightSignX, y, { align: 'center' });
  doc.text('Wali Kelas', rightSignX, y + 4.8, { align: 'center' });
  doc.text(waliKelas || '-', rightSignX, y + 26, { align: 'center' });

  // Tengah Bawah: Kepala Madrasah / Kepala Sekolah
  const yKepsek = y + 31;
  const jabatanKepsek = lembagaCode === 'MTA' ? 'Kepala Madrasah' : 'Kepala Sekolah';
  doc.text('Mengetahui,', centerSignX, yKepsek, { align: 'center' });
  doc.text(jabatanKepsek, centerSignX, yKepsek + 4.8, { align: 'center' });
  doc.text(kop.kepalaMadrasah || '-', centerSignX, yKepsek + 24, { align: 'center' });

  return doc;
};
