import {
  ExamCardConfig,
  ExamStudentData,
  getFullInstitutionFormalName,
  getOfficialInstitutionName
} from '@/components/ExamCardItem';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';

export interface DeskLabelConfig {
  examTitle?: string;
  academicYear?: string;
  semester?: string;
  themeColor?: string;
}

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
 * Generates clean HTML string for a single compact Desk Label (for browser popup print preview)
 */
export const renderDeskLabelHtml = (
  student: ExamStudentData,
  config: ExamCardConfig | DeskLabelConfig
): string => {
  const rawInst = student.institution || student.tingkat || '';
  const institutionName = getOfficialInstitutionName(rawInst) || getFullInstitutionFormalName(rawInst) || 'ISLAMIC CENTRE AT-TAUHID';
  const examNumber = student.examNumber || '001';
  const studentName = student.nama || 'Nama Santri';
  const studentClass = student.kelas || '-';
  const studentRoom = student.room || (config as ExamCardConfig).roomNumber || 'Ruang 01';
  const examTitle = config.examTitle || 'PENILAIAN AKHIR SEMESTER';
  const academicYear = config.academicYear || '2024/2025';

  const numLen = examNumber.length;
  const examNumFontSize = numLen > 14 ? '18px' : numLen > 10 ? '21px' : '25px';

  return `
    <div class="desk-label-card">
      <div class="desk-label-header">
        <div class="desk-label-logo">
          <img src="/logo-ict.png" alt="Logo" />
        </div>
        <div class="desk-label-header-info">
          <div class="desk-label-inst">${institutionName}</div>
          <div class="desk-label-exam-title">${examTitle} ${academicYear ? `• TP ${academicYear}` : ''}</div>
        </div>
        <div class="desk-label-room-badge">
          ${studentRoom}
        </div>
      </div>

      <div class="desk-label-number-box">
        <div class="desk-label-number-sub">NOMOR PESERTA UJIAN</div>
        <div class="desk-label-number-val" style="font-size: ${examNumFontSize};">
          ${examNumber}
        </div>
      </div>

      <div class="desk-label-footer">
        <div class="desk-label-name" title="${studentName}">
          ${studentName}
        </div>
        <div class="desk-label-meta">
          <span class="desk-label-class">Kelas: <strong>${studentClass}</strong></span>
          ${student.nis || student.nisn ? `<span class="desk-label-nis">NIS: ${student.nis || student.nisn}</span>` : ''}
        </div>
      </div>
    </div>
  `;
};

/**
 * Returns CSS styles for direct browser window printing
 */
export const getDeskLabelCss = (): string => `
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    color-adjust: exact !important;
  }

  body {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    background-color: #ffffff;
  }

  @page {
    size: A4 portrait;
    margin: 0;
  }

  .desk-label-a4-page {
    width: 210mm;
    height: 297mm;
    page-break-after: always;
    background: #ffffff;
    display: grid;
    grid-template-columns: repeat(2, 98mm);
    grid-template-rows: repeat(5, 54mm);
    gap: 0;
    padding: 13.5mm 7mm;
    justify-content: center;
    align-content: center;
    position: relative;
    box-sizing: border-box;
  }

  .desk-label-cell {
    width: 98mm;
    height: 54mm;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    padding: 2mm;
    box-sizing: border-box;
  }

  .desk-label-cell::after {
    content: '';
    position: absolute;
    inset: 0;
    border: 1px dashed #cbd5e1;
    pointer-events: none;
  }

  .desk-label-card {
    width: 94mm;
    height: 50mm;
    background: #ffffff;
    border: 1.5px solid #0f172a;
    border-radius: 6px;
    padding: 5px 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
  }

  .desk-label-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    border-bottom: 1.5px solid #0f172a;
    padding-bottom: 3px;
  }

  .desk-label-logo {
    width: 22px;
    height: 22px;
    flex-shrink: 0;
  }

  .desk-label-logo img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .desk-label-header-info {
    flex: 1;
    min-width: 0;
    text-align: left;
  }

  .desk-label-inst {
    font-size: 9.5px;
    font-weight: 800;
    color: #0f172a;
    text-transform: uppercase;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .desk-label-exam-title {
    font-size: 7.5px;
    font-weight: 600;
    color: #475569;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .desk-label-room-badge {
    background: #0f172a;
    color: #ffffff;
    font-size: 8px;
    font-weight: 800;
    padding: 2px 6px;
    border-radius: 3px;
    text-transform: uppercase;
    white-space: nowrap;
    letter-spacing: 0.03em;
    flex-shrink: 0;
  }

  .desk-label-number-box {
    background: #f8fafc;
    border: 1.5px solid #0f172a;
    border-radius: 5px;
    padding: 3px 6px;
    text-align: center;
    margin: 2px 0;
  }

  .desk-label-number-sub {
    font-size: 7px;
    font-weight: 800;
    color: #64748b;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    line-height: 1.2;
  }

  .desk-label-number-val {
    font-family: monospace;
    font-weight: 900;
    color: #0f172a;
    letter-spacing: 0.04em;
    line-height: 1.3;
    white-space: nowrap;
  }

  .desk-label-footer {
    display: flex;
    flex-direction: column;
    gap: 2px;
    border-top: 1.5px solid #0f172a;
    padding-top: 3px;
  }

  .desk-label-name {
    font-size: 9.5px;
    font-weight: 800;
    color: #0f172a;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.3;
  }

  .desk-label-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 8px;
    color: #334155;
    line-height: 1.3;
  }
`;

/**
 * Builds printable HTML page for direct browser printing
 */
export const buildDeskLabelsPrintHtml = (
  students: ExamStudentData[],
  config: ExamCardConfig | DeskLabelConfig
): string => {
  const cardsPerPage = 10;
  const pagesCount = Math.ceil(students.length / cardsPerPage);
  let pagesHtml = '';

  for (let p = 0; p < pagesCount; p++) {
    const pageStudents = students.slice(p * cardsPerPage, (p + 1) * cardsPerPage);
    let cellsHtml = '';

    for (let c = 0; c < cardsPerPage; c++) {
      const student = pageStudents[c];
      if (student) {
        cellsHtml += `
          <div class="desk-label-cell">
            ${renderDeskLabelHtml(student, config)}
          </div>
        `;
      } else {
        cellsHtml += `<div class="desk-label-cell"></div>`;
      }
    }

    pagesHtml += `
      <div class="desk-label-a4-page">
        ${cellsHtml}
      </div>
    `;
  }

  return `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>Label Nomor Tempel Meja Santri</title>
      <style>${getDeskLabelCss()}</style>
    </head>
    <body>
      ${pagesHtml}
    </body>
    </html>
  `;
};

/**
 * Generates jsPDF document containing all Desk Labels (10 per A4 sheet, 2x5 grid)
 * Pure Native Vector & Text Rendering: 100% immune to html2canvas clipping or font race conditions.
 */
export const generateDeskLabelsPdfDoc = async (
  students: ExamStudentData[],
  config: ExamCardConfig | DeskLabelConfig,
  onProgress?: (current: number, total: number) => void
): Promise<jsPDF> => {
  const cardsPerPage = 10;
  const totalPages = Math.ceil(students.length / cardsPerPage);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  // Pre-load logo once
  const logoBase64 = await getBase64ImageFromUrl('/logo-ict.png');

  // Card millimeter dimensions on A4
  const cardWidth = 96;
  const cardHeight = 52;

  // 10 Card positions on A4 Portrait (2 columns x 5 rows)
  const positions10 = [
    { x: 6.5, y: 6 },     // Row 1, Col 1
    { x: 107.5, y: 6 },   // Row 1, Col 2
    { x: 6.5, y: 64 },    // Row 2, Col 1
    { x: 107.5, y: 64 },  // Row 2, Col 2
    { x: 6.5, y: 122 },   // Row 3, Col 1
    { x: 107.5, y: 122 }, // Row 3, Col 2
    { x: 6.5, y: 180 },   // Row 4, Col 1
    { x: 107.5, y: 180 }, // Row 4, Col 2
    { x: 6.5, y: 238 },   // Row 5, Col 1
    { x: 107.5, y: 238 }  // Row 5, Col 2
  ];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    if (pageIdx > 0) {
      pdf.addPage('a4', 'portrait');
    }

    if (onProgress) onProgress(pageIdx + 1, totalPages);

    // 1. Draw subtle dashed cut guide lines in native vector
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.2);
    pdf.setLineDashPattern([2, 2], 0);

    // Vertical center guide line
    pdf.line(105, 4, 105, 293);

    // Horizontal guide lines between the 5 rows
    pdf.line(4, 61, 206, 61);
    pdf.line(4, 119, 206, 119);
    pdf.line(4, 177, 206, 177);
    pdf.line(4, 235, 206, 235);

    // Reset line dash pattern for cards
    pdf.setLineDashPattern([], 0);

    const pageStudents = students.slice(pageIdx * cardsPerPage, (pageIdx + 1) * cardsPerPage);

    for (let cardIdx = 0; cardIdx < pageStudents.length; cardIdx++) {
      const student = pageStudents[cardIdx];
      const pos = positions10[cardIdx];
      const cx = pos.x;
      const cy = pos.y;

      const rawInst = student.institution || student.tingkat || '';
      const institutionName = getOfficialInstitutionName(rawInst) || getFullInstitutionFormalName(rawInst) || 'ISLAMIC CENTRE AT-TAUHID';
      const examNumber = student.examNumber || '001';
      const studentName = (student.nama || 'Nama Santri').toUpperCase();
      const studentClass = student.kelas || '-';
      const studentNis = student.nis || student.nisn || '';
      const studentRoom = student.room || (config as ExamCardConfig).roomNumber || 'Ruang 01';
      const examTitle = config.examTitle || 'PENILAIAN AKHIR SEMESTER';
      const academicYear = config.academicYear || '2024/2025';
      const subtitleStr = `${examTitle}${academicYear ? ` • TP ${academicYear}` : ''}`;

      // A. Outer Card Box
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(15, 23, 42); // slate-900
      pdf.setLineWidth(0.4);
      pdf.roundedRect(cx, cy, cardWidth, cardHeight, 2.5, 2.5, 'FD');

      // B. Header: Logo (Left)
      if (logoBase64) {
        try {
          pdf.addImage(logoBase64, 'PNG', cx + 3, cy + 2.5, 8, 8);
        } catch (e) {
          // ignore if image failed
        }
      }

      // C. Header: Text Info
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(institutionName, cx + 12.5, cy + 5.8, { maxWidth: 60 });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.5);
      pdf.setTextColor(71, 85, 105); // slate-600
      pdf.text(subtitleStr, cx + 12.5, cy + 9.5, { maxWidth: 60 });

      // D. Header: Room Badge (Right)
      const badgeWidth = Math.max(18, pdf.getTextWidth(studentRoom) + 6);
      const badgeX = cx + cardWidth - 3 - badgeWidth;
      pdf.setFillColor(15, 23, 42);
      pdf.roundedRect(badgeX, cy + 2.8, badgeWidth, 5.5, 1.2, 1.2, 'F');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(255, 255, 255);
      pdf.text(studentRoom, badgeX + badgeWidth / 2, cy + 6.6, { align: 'center' });

      // E. Header Divider Line
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.35);
      pdf.line(cx + 3, cy + 12, cx + cardWidth - 3, cy + 12);

      // F. Center: Exam Number Box
      pdf.setFillColor(248, 250, 252); // slate-50
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.35);
      pdf.roundedRect(cx + 3, cy + 13.8, cardWidth - 6, 17.5, 1.8, 1.8, 'FD');

      // Subtitle "NOMOR PESERTA UJIAN"
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.5);
      pdf.setTextColor(100, 116, 139); // slate-500
      pdf.text('NOMOR PESERTA UJIAN', cx + cardWidth / 2, cy + 18, { align: 'center' });

      // Bold Exam Number Value
      pdf.setFont('helvetica', 'bold');
      const numFontSize = examNumber.length > 14 ? 11 : examNumber.length > 10 ? 13 : 15.5;
      pdf.setFontSize(numFontSize);
      pdf.setTextColor(15, 23, 42);
      pdf.text(examNumber, cx + cardWidth / 2, cy + 26.5, { align: 'center' });

      // G. Footer: Divider Line
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.35);
      pdf.line(cx + 3, cy + 33.5, cx + cardWidth - 3, cy + 33.5);

      // H. Footer: Student Name
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(studentName, cx + 4, cy + 39.5, { maxWidth: cardWidth - 8 });

      // I. Footer: Class & NIS
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(51, 65, 85);
      pdf.text('Kelas: ', cx + 4, cy + 46.5);

      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(15, 23, 42);
      pdf.text(studentClass, cx + 12.5, cy + 46.5);

      if (studentNis) {
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(71, 85, 105);
        pdf.text(`NIS: ${studentNis}`, cx + cardWidth - 4, cy + 46.5, { align: 'right' });
      }
    }
  }

  return pdf;
};

/**
 * Downloads Desk Labels as a single PDF
 */
export const downloadDeskLabelsPdf = async (
  students: ExamStudentData[],
  config: ExamCardConfig | DeskLabelConfig,
  customFilename?: string,
  onProgress?: (current: number, total: number) => void
): Promise<void> => {
  const pdf = await generateDeskLabelsPdfDoc(students, config, onProgress);
  const title = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = customFilename || `Label_Meja_Ujian_${title}.pdf`;
  pdf.save(filename);
};

/**
 * Downloads Desk Labels separated per Room into a single ZIP file
 */
export const downloadDeskLabelsByRoomZip = async (
  students: ExamStudentData[],
  config: ExamCardConfig | DeskLabelConfig,
  onProgress?: (current: number, total: number, currentRoom: string) => void
): Promise<void> => {
  // Group students by room
  const roomMap = new Map<string, ExamStudentData[]>();
  students.forEach(s => {
    const roomName = s.room || (config as ExamCardConfig).roomNumber || 'Ruang 01';
    if (!roomMap.has(roomName)) roomMap.set(roomName, []);
    roomMap.get(roomName)!.push(s);
  });

  const rooms = Array.from(roomMap.keys()).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const zip = new JSZip();
  const examTitleClean = (config.examTitle || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_');

  for (let i = 0; i < rooms.length; i++) {
    const roomName = rooms[i];
    const roomStudents = roomMap.get(roomName) || [];
    if (onProgress) onProgress(i + 1, rooms.length, roomName);

    const pdf = await generateDeskLabelsPdfDoc(roomStudents, config);
    const pdfBlob = pdf.output('blob');
    const safeRoom = roomName.replace(/[^a-zA-Z0-9]/g, '_');
    zip.file(`Label_Meja_${examTitleClean}_${safeRoom}.pdf`, pdfBlob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, `Label_Meja_Per_Ruang_${examTitleClean}_${new Date().getTime()}.zip`);
};

/**
 * Direct Print Desk Labels via browser popup window
 */
export const printDeskLabelsHtml = async (
  students: ExamStudentData[],
  config: ExamCardConfig | DeskLabelConfig
): Promise<void> => {
  const htmlContent = buildDeskLabelsPrintHtml(students, config);
  const printWindow = window.open('', '_blank', 'width=900,height=750');

  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();

    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 500);
    };
  } else {
    alert('Popup diblokir oleh browser. Harap izinkan popup untuk mencetak langsung.');
  }
};
