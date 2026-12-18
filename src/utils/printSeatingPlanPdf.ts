import {
  ExamCardConfig,
  ExamStudentData,
  getFullInstitutionFormalName,
  getOfficialInstitutionName
} from '@/components/ExamCardItem';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';

export interface SeatingLayoutConfig {
  roomName: string;
  columns: number; // e.g. 4 or 5
  rows: number; // e.g. 4 or 5
  ordering: 'column-first' | 'row-first' | 'snaking' | 'custom';
  doorPosition: 'left' | 'right';
}

export interface DeskPosition {
  deskNumber: number;
  row: number;
  col: number;
  student: ExamStudentData | null;
}

/**
 * Modern Palette for Class Badges (Fill & Text colors in RGB)
 */
const CLASS_PALETTE: Record<number, { fill: [number, number, number]; text: [number, number, number]; border: [number, number, number] }> = {
  0: { fill: [224, 242, 254], text: [3, 105, 161], border: [186, 230, 253] }, // Sky
  1: { fill: [220, 252, 231], text: [21, 128, 61], border: [187, 247, 208] }, // Emerald
  2: { fill: [254, 243, 199], text: [180, 83, 9], border: [253, 230, 138] },  // Amber
  3: { fill: [237, 233, 254], text: [109, 40, 217], border: [221, 214, 254] },// Violet
  4: { fill: [255, 237, 213], text: [194, 65, 12], border: [254, 215, 170] }, // Orange
  5: { fill: [250, 232, 255], text: [162, 28, 175], border: [245, 208, 254] },// Fuchsia
  6: { fill: [255, 228, 230], text: [190, 18, 60], border: [254, 205, 211] }, // Rose
  7: { fill: [204, 251, 241], text: [15, 118, 110], border: [153, 246, 228] },// Teal
};

/**
 * Loads image from URL and converts to base64 Data URL for jsPDF embedding
 */
const getBase64ImageFromUrl = async (imageUrl: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 120;
        canvas.height = img.naturalHeight || 120;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
          return;
        }
      } catch (e) {
        console.warn('Canvas conversion failed, continuing without logo image', e);
      }
      resolve('');
    };
    img.onerror = () => {
      resolve('');
    };
    img.src = imageUrl;
  });
};

/**
 * Generates jsPDF for a single Room Seating Plan (A4 Landscape)
 * Modern Executive Design: Perfectly Centered Kop, Perfectly Centered Grid Matrix.
 */
export const generateSingleSeatingPlanPdfDoc = async (
  roomName: string,
  desks: DeskPosition[],
  config: ExamCardConfig,
  layoutConfig: SeatingLayoutConfig
): Promise<jsPDF> => {
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const logoBase64 = await getBase64ImageFromUrl('/logo-ict.png');

  const rawInst = desks.find(d => d.student)?.student?.institution || desks.find(d => d.student)?.student?.tingkat || '';
  const institutionName = getOfficialInstitutionName(rawInst) || getFullInstitutionFormalName(rawInst) || 'ISLAMIC CENTRE AT-TAUHID';
  const examTitle = config.examTitle || 'PENILAIAN AKHIR SEMESTER';
  const academicYear = config.academicYear || '2024/2025';

  // Count unique classes & assign colors
  const uniqueClasses = Array.from(new Set(desks.map(d => d.student?.kelas).filter(Boolean) as string[])).sort();
  const classColorMap = new Map<string, { fill: [number, number, number]; text: [number, number, number]; border: [number, number, number] }>();
  uniqueClasses.forEach((cls, idx) => {
    classColorMap.set(cls, CLASS_PALETTE[idx % Object.keys(CLASS_PALETTE).length]);
  });

  // Count participants per class
  const classCountMap = new Map<string, number>();
  let totalAssigned = 0;

  desks.forEach(d => {
    if (d.student) {
      totalAssigned++;
      const k = d.student.kelas || 'Lainnya';
      classCountMap.set(k, (classCountMap.get(k) || 0) + 1);
    }
  });

  const classRecapStr = Array.from(classCountMap.entries())
    .map(([cls, cnt]) => `${cls}: ${cnt} Santri`)
    .join('   •   ');

  // Page Dimensions
  const pageWidth = 297;
  const pageHeight = 210;

  // Detect ACTUAL maximum rows and columns (supporting both 0-indexed and 1-indexed desk objects)
  const maxRow = desks.reduce((max, d) => Math.max(max, d.row), 0);
  const maxCol = desks.reduce((max, d) => Math.max(max, d.col), 0);
  const actualRows = Math.max(1, maxRow);
  const actualCols = Math.max(1, maxCol);

  // Dynamic vertical scaling to fit 3 to 8 rows cleanly on A4 Landscape
  const isCompact = actualRows >= 6;
  const isSuperCompact = actualRows >= 7;

  const marginX = 8;
  const marginY = isSuperCompact ? 4.5 : isCompact ? 5.5 : 6.5;
  const contentWidth = pageWidth - marginX * 2; // 281mm

  const kopHeight = isSuperCompact ? 13 : isCompact ? 14.5 : 16;
  const stageHeight = isSuperCompact ? 5 : isCompact ? 5.5 : 6;
  const footerHeight = isSuperCompact ? 13 : isCompact ? 14.5 : 16;

  // ==========================================
  // 1. MODERN HEADER (KOP RESMI EKSEKUTIF - CENTERED)
  // ==========================================
  // Top accent bar
  pdf.setFillColor(15, 23, 42); // slate-900
  pdf.rect(marginX, marginY, contentWidth, 1.2, 'F');

  // Logo (Left)
  if (logoBase64) {
    try {
      const logoSize = isSuperCompact ? 11 : isCompact ? 12 : 13.5;
      pdf.addImage(logoBase64, 'PNG', marginX + 2, marginY + 2.5, logoSize, logoSize);
    } catch (e) {
      // ignore
    }
  }

  // Header Typography (Perfect Center aligned to page center)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(isSuperCompact ? 9.5 : 10.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(institutionName, pageWidth / 2, marginY + (isSuperCompact ? 5.2 : 6), { align: 'center' });

  pdf.setFontSize(isSuperCompact ? 12.5 : 13.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('DENAH TEMPAT DUDUK PESERTA UJIAN', pageWidth / 2, marginY + (isSuperCompact ? 9.8 : 11), { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(isSuperCompact ? 7.5 : 8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`${examTitle}${academicYear ? ` • TAHUN PELAJARAN ${academicYear}` : ''}`, pageWidth / 2, marginY + (isSuperCompact ? 13.5 : 15), { align: 'center' });

  // Room Badge (Top Right - Modern Rounded Card)
  const roomBadgeWidth = Math.max(26, pdf.getTextWidth(roomName) + 10);
  const roomBadgeX = marginX + contentWidth - roomBadgeWidth;
  const roomBadgeH = isSuperCompact ? 8.5 : 9.5;
  pdf.setFillColor(15, 23, 42);
  pdf.roundedRect(roomBadgeX, marginY + 2.5, roomBadgeWidth, roomBadgeH, 2, 2, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(isSuperCompact ? 9 : 10);
  pdf.setTextColor(255, 255, 255);
  pdf.text(roomName, roomBadgeX + roomBadgeWidth / 2, marginY + 2.5 + roomBadgeH / 2 + 1.2, { align: 'center' });

  // Kop Divider Line
  const kopDividerY = marginY + kopHeight + 2;
  pdf.setDrawColor(203, 213, 225); // slate-300
  pdf.setLineWidth(0.4);
  pdf.line(marginX, kopDividerY, marginX + contentWidth, kopDividerY);

  // ==========================================
  // 2. FRONT STAGE (PAPAN TULIS & PINTU MASUK)
  // ==========================================
  const stageY = kopDividerY + (isSuperCompact ? 1.8 : 2.5);
  const doorWidth = 30;

  if (layoutConfig.doorPosition === 'left') {
    // Active Left Door
    pdf.setDrawColor(245, 158, 11); // amber-500
    pdf.setFillColor(254, 243, 199); // amber-100
    pdf.setLineWidth(0.4);
    pdf.roundedRect(marginX, stageY, doorWidth, stageHeight, 1.5, 1.5, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isSuperCompact ? 7 : 7.5);
    pdf.setTextColor(180, 83, 9); // amber-800
    pdf.text('[ PINTU MASUK ]', marginX + doorWidth / 2, stageY + stageHeight / 2 + 1.1, { align: 'center' });

    // Whiteboard Center-Right (Modern Dark Slate Header Bar)
    const whiteboardX = marginX + doorWidth + 4;
    const whiteboardWidth = contentWidth - doorWidth - 4;
    pdf.setFillColor(15, 23, 42); // slate-900
    pdf.roundedRect(whiteboardX, stageY, whiteboardWidth, stageHeight, 1.5, 1.5, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isSuperCompact ? 8 : 8.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text('[ PAPAN TULIS & MEJA PENGAWAS ]', whiteboardX + whiteboardWidth / 2, stageY + stageHeight / 2 + 1.1, { align: 'center' });
  } else {
    // Whiteboard Left-Center
    const whiteboardWidth = contentWidth - doorWidth - 4;
    pdf.setFillColor(15, 23, 42); // slate-900
    pdf.roundedRect(marginX, stageY, whiteboardWidth, stageHeight, 1.5, 1.5, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isSuperCompact ? 8 : 8.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text('[ PAPAN TULIS & MEJA PENGAWAS ]', marginX + whiteboardWidth / 2, stageY + stageHeight / 2 + 1.1, { align: 'center' });

    // Active Right Door
    const doorRightX = marginX + contentWidth - doorWidth;
    pdf.setDrawColor(245, 158, 11); // amber-500
    pdf.setFillColor(254, 243, 199); // amber-100
    pdf.setLineWidth(0.4);
    pdf.roundedRect(doorRightX, stageY, doorWidth, stageHeight, 1.5, 1.5, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isSuperCompact ? 7 : 7.5);
    pdf.setTextColor(180, 83, 9); // amber-800
    pdf.text('[ PINTU MASUK ]', doorRightX + doorWidth / 2, stageY + stageHeight / 2 + 1.1, { align: 'center' });
  }

  // ==========================================
  // 3. DESK MATRIX GRID (PERFECTLY CENTERED IN VIEWPORT)
  // ==========================================
  const rawGridStartY = stageY + stageHeight + (isSuperCompact ? 1.8 : 2.5);
  const footerY = pageHeight - marginY - footerHeight;
  const gridAvailableHeight = footerY - 2.5 - rawGridStartY;

  const gapX = actualCols >= 6 ? 2.5 : 3.5;
  const gapY = isSuperCompact ? 2 : isCompact ? 2.5 : 3.5;

  // Calculate proportional Desk dimensions
  const maxAllowedDeskHeight = actualRows <= 4 ? 28 : actualRows <= 5 ? 25 : actualRows <= 6 ? 23 : 21.5;
  const calculatedDeskHeight = (gridAvailableHeight - (actualRows - 1) * gapY) / actualRows;
  const deskHeight = Math.min(maxAllowedDeskHeight, calculatedDeskHeight);
  const deskWidth = (contentWidth - (actualCols - 1) * gapX) / actualCols;

  // Calculate exact Total Grid Dimensions & Vertical Centering Offset
  const totalGridHeight = actualRows * deskHeight + (actualRows - 1) * gapY;
  const totalGridWidth = actualCols * deskWidth + (actualCols - 1) * gapX;

  const gridStartX = marginX + (contentWidth - totalGridWidth) / 2;
  const gridStartY = rawGridStartY + (gridAvailableHeight - totalGridHeight) / 2;

  desks.forEach(desk => {
    // Normalize 1-indexed or 0-indexed column and row coordinates
    const colIdx = desk.col > 0 ? desk.col - 1 : 0;
    const rowIdx = desk.row > 0 ? desk.row - 1 : 0;

    const dx = gridStartX + colIdx * (deskWidth + gapX);
    const dy = gridStartY + rowIdx * (deskHeight + gapY);

    if (desk.student) {
      const examNo = desk.student.examNumber || '001';
      const studentName = (desk.student.nama || 'Nama Santri').toUpperCase();
      const studentClass = desk.student.kelas || '-';
      const colors = classColorMap.get(studentClass) || CLASS_PALETTE[0];

      // A. Modern Card Background & Sleek Slate Border
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(15, 23, 42); // slate-900
      pdf.setLineWidth(0.35);
      pdf.roundedRect(dx, dy, deskWidth, deskHeight, 1.8, 1.8, 'FD');

      // B. Card Top Header: Desk Number (Left) & Colored Class Badge (Right)
      pdf.setFont('helvetica', 'bold');
      const deskNoFontSize = isSuperCompact ? 6.5 : isCompact ? 7 : 7.5;
      pdf.setFontSize(deskNoFontSize);
      pdf.setTextColor(100, 116, 139); // slate-500
      pdf.text(`MEJA ${String(desk.deskNumber).padStart(2, '0')}`, dx + 2.5, dy + (isSuperCompact ? 3.5 : 4.2));

      // Modern Color-Coded Class Badge (Pill)
      const classBadgeW = Math.max(9, pdf.getTextWidth(studentClass) + 4);
      const classBadgeH = isSuperCompact ? 3.6 : 4.2;
      pdf.setFillColor(colors.fill[0], colors.fill[1], colors.fill[2]);
      pdf.setDrawColor(colors.border[0], colors.border[1], colors.border[2]);
      pdf.setLineWidth(0.2);
      pdf.roundedRect(dx + deskWidth - 2 - classBadgeW, dy + 1, classBadgeW, classBadgeH, 0.8, 0.8, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(isSuperCompact ? 6.2 : 7);
      pdf.setTextColor(colors.text[0], colors.text[1], colors.text[2]);
      pdf.text(studentClass, dx + deskWidth - 2 - classBadgeW / 2, dy + 1 + classBadgeH - 0.9, { align: 'center' });

      // Subtle Divider Hairline
      const sepY = dy + (isSuperCompact ? 4.8 : 5.8);
      pdf.setDrawColor(241, 245, 249); // slate-100
      pdf.setLineWidth(0.25);
      pdf.line(dx + 2, sepY, dx + deskWidth - 2, sepY);

      // C. Center: Big Bold Exam Number
      pdf.setFont('helvetica', 'bold');
      const examFontSize = isSuperCompact ? 8.5 : isCompact ? 9.5 : 11;
      pdf.setFontSize(examFontSize);
      pdf.setTextColor(15, 23, 42); // slate-900
      const examCenterY = sepY + (deskHeight - sepY + dy - (isSuperCompact ? 3.8 : 5.2)) / 2 + (isSuperCompact ? 2.2 : 3);
      pdf.text(examNo, dx + deskWidth / 2, examCenterY, { align: 'center', maxWidth: deskWidth - 3 });

      // D. Bottom: Student Name (Bold & Crisp)
      pdf.setFont('helvetica', 'bold');
      const nameFontSize = isSuperCompact ? 6.2 : isCompact ? 7 : 7.8;
      pdf.setFontSize(nameFontSize);
      pdf.setTextColor(30, 41, 59); // slate-800
      pdf.text(studentName, dx + deskWidth / 2, dy + deskHeight - (isSuperCompact ? 1.6 : 2.2), { align: 'center', maxWidth: deskWidth - 3 });
    } else {
      // Modern Empty Desk Box (Clean dashed pattern)
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.25);
      pdf.setLineDashPattern([1.5, 1.5], 0);
      pdf.roundedRect(dx, dy, deskWidth, deskHeight, 1.8, 1.8, 'FD');
      pdf.setLineDashPattern([], 0);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(isSuperCompact ? 6.5 : 7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text(`MEJA ${String(desk.deskNumber).padStart(2, '0')}`, dx + deskWidth / 2, dy + deskHeight / 2 + 0.8, { align: 'center' });
      pdf.setFontSize(isSuperCompact ? 5 : 6);
      pdf.text('(KOSONG)', dx + deskWidth / 2, dy + deskHeight / 2 + (isSuperCompact ? 3.5 : 4.5), { align: 'center' });
    }
  });

  // ==========================================
  // 4. MODERN FOOTER & SUPERVISOR RECAP
  // ==========================================
  // Footer Top Border Line
  pdf.setDrawColor(15, 23, 42); // slate-900
  pdf.setLineWidth(0.4);
  pdf.line(marginX, footerY, marginX + contentWidth, footerY);

  // Left Recap Box
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(isSuperCompact ? 8 : 8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`Total Peserta: ${totalAssigned} Santri`, marginX + 2, footerY + (isSuperCompact ? 4.2 : 5));

  if (classRecapStr) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(isSuperCompact ? 6.8 : 7.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`(${classRecapStr})`, marginX + 2, footerY + (isSuperCompact ? 8.2 : 9.5), { maxWidth: contentWidth - 100 });
  }

  // Right Supervisor Signature Boxes
  const sig1X = marginX + contentWidth - 88;
  const sig2X = marginX + contentWidth - 40;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(isSuperCompact ? 7.2 : 7.8);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Pengawas Ruang 1', sig1X + 20, footerY + (isSuperCompact ? 4 : 4.8), { align: 'center' });
  pdf.text('Pengawas Ruang 2', sig2X + 20, footerY + (isSuperCompact ? 4 : 4.8), { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(isSuperCompact ? 6.8 : 7.2);
  pdf.setTextColor(51, 65, 85);
  pdf.text('( ........................................ )', sig1X + 20, footerY + (isSuperCompact ? 11.5 : 13.5), { align: 'center' });
  pdf.text('( ........................................ )', sig2X + 20, footerY + (isSuperCompact ? 11.5 : 13.5), { align: 'center' });

  return pdf;
};

/**
 * Downloads single room seating plan PDF
 */
export const downloadSingleSeatingPlanPdf = async (
  roomName: string,
  desks: DeskPosition[],
  config: ExamCardConfig,
  layoutConfig: SeatingLayoutConfig,
  customFilename?: string
): Promise<void> => {
  const pdf = await generateSingleSeatingPlanPdfDoc(roomName, desks, config, layoutConfig);
  const safeRoom = roomName.replace(/[^a-zA-Z0-9]/g, '_');
  const examTitleClean = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = customFilename || `Denah_Duduk_${examTitleClean}_${safeRoom}.pdf`;
  pdf.save(filename);
};

/**
 * Downloads seating plans for all rooms packed into a single ZIP file
 */
export const downloadAllRoomsSeatingPlanZip = async (
  roomNames: string[],
  roomDesksMap: Map<string, DeskPosition[]>,
  config: ExamCardConfig,
  layoutConfigMap: Map<string, SeatingLayoutConfig>,
  onProgress?: (current: number, total: number, roomName: string) => void
): Promise<void> => {
  const zip = new JSZip();
  const examTitleClean = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');

  for (let i = 0; i < roomNames.length; i++) {
    const rName = roomNames[i];
    const desks = roomDesksMap.get(rName) || [];
    const layout = layoutConfigMap.get(rName) || {
      roomName: rName,
      columns: 4,
      rows: Math.max(3, Math.ceil(desks.length / 4)),
      ordering: 'column-first',
      doorPosition: 'left'
    };

    if (onProgress) onProgress(i + 1, roomNames.length, rName);

    const pdf = await generateSingleSeatingPlanPdfDoc(rName, desks, config, layout);
    const pdfBlob = pdf.output('blob');
    const safeRoom = rName.replace(/[^a-zA-Z0-9]/g, '_');
    zip.file(`Denah_Ruang_${examTitleClean}_${safeRoom}.pdf`, pdfBlob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, `Denah_Semua_Ruang_${examTitleClean}_${new Date().getTime()}.zip`);
};
