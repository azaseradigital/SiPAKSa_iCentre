import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ─── Color Palette ───
const C = {
  green:    [27, 94, 32]   as [number, number, number],
  greenLt:  [200, 230, 201] as [number, number, number],
  amber:    [146, 99, 10]  as [number, number, number],
  amberLt:  [255, 243, 205] as [number, number, number],
  red:      [153, 60, 29]  as [number, number, number],
  redLt:    [255, 235, 230] as [number, number, number],
  gray:     [80, 80, 80]   as [number, number, number],
  grayLt:   [245, 245, 245] as [number, number, number],
  white:    [255, 255, 255] as [number, number, number],
  black:    [30, 30, 30]   as [number, number, number],
  border:   [220, 220, 220] as [number, number, number],
};

export interface WeekendChecklistEntry {
  dateKey: string;          // '2026-04-26'
  hariNama: string;         // 'Sabtu'
  tglLabel: string;         // '26 April 2026'
  pekan: number;
  scorePagi: number | null;
  scoreSiang: number | null;
  sesi1: { nama: string; in: string; out: string }[];
  sesi2: { nama: string; in: string; out: string }[];
  areasPagi: { name: string; items: string[]; results: Record<string, string> }[];
  areasSiang: { name: string; items: string[]; results: Record<string, string> }[];
}

const statusLabel = (res: string | undefined): string =>
  res === 'yes' ? 'Ya' : res === 'partial' ? 'Sebagian' : 'Tidak';

const statusColor = (res: string | undefined): [number, number, number] =>
  res === 'yes' ? C.green : res === 'partial' ? C.amber : C.red;

const statusBg = (res: string | undefined): [number, number, number] =>
  res === 'yes' ? C.greenLt : res === 'partial' ? C.amberLt : C.redLt;

const scoreColor = (score: number | null): [number, number, number] => {
  if (score === null) return C.gray;
  if (score >= 80) return C.green;
  if (score >= 50) return C.amber;
  return C.red;
};

// ─── Draw page header (repeated on each page) ───
const drawHeader = (doc: jsPDF, monthLabel: string, pageW: number) => {
  // Green top bar
  doc.setFillColor(...C.green);
  doc.rect(0, 0, pageW, 22, 'F');

  doc.setTextColor(...C.white);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('PONPES IC AT-TAUHID BANGKA BELITUNG', pageW / 2, 9, { align: 'center' });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Laporan Checklist Piket Sabtu-Ahad  ·  ' + monthLabel, pageW / 2, 16, { align: 'center' });
};

// ─── Draw page footer ───
const drawFooter = (doc: jsPDF, pageNum: number, totalPages: number, pageW: number, pageH: number) => {
  const printDate = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
  doc.setFontSize(7);
  doc.setTextColor(...C.gray);
  doc.setFont('helvetica', 'normal');
  doc.text(`Dicetak: ${printDate}`, 14, pageH - 8);
  doc.text(`Halaman ${pageNum} / ${totalPages}`, pageW - 14, pageH - 8, { align: 'right' });
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.3);
  doc.line(14, pageH - 12, pageW - 14, pageH - 12);
};

// ─── Section title band ───
const drawSectionBand = (doc: jsPDF, y: number, label: string, score: number | null,
  sesiColor: [number,number,number], pageW: number): number => {
  const bandH = 9;
  doc.setFillColor(...sesiColor);
  doc.roundedRect(14, y, pageW - 28, bandH, 2, 2, 'F');

  doc.setTextColor(...C.white);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(label, 19, y + 6);

  if (score !== null) {
    const scoreStr = `Skor Kebersihan: ${score}%`;
    doc.text(scoreStr, pageW - 19, y + 6, { align: 'right' });
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.text('(Belum Ada Data)', pageW - 19, y + 6, { align: 'right' });
  }
  return y + bandH + 3;
};

// ─── Draw score badge (circle) ───
const drawScoreBadge = (doc: jsPDF, x: number, y: number, score: number | null) => {
  const r = 12;
  const sc = score !== null ? score : 0;
  const col = scoreColor(score);
  // Background ring
  doc.setFillColor(230, 230, 230);
  doc.circle(x, y, r, 'F');
  // Filled arc approximation — use filled circle with score color
  doc.setFillColor(...col);
  doc.circle(x, y, r * 0.72, 'F');
  doc.setFillColor(...C.white);
  doc.circle(x, y, r * 0.46, 'F');

  // Score text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(score !== null && score < 100 ? 9 : 8);
  doc.setTextColor(...col);
  doc.text(score !== null ? `${score}%` : '-', x, y + 3.2, { align: 'center' });
};

// ─── Main export function ───
export const generateWeekendPiketPDF = async (
  entries: WeekendChecklistEntry[],
  monthLabel: string
) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.width;
  const pageH = doc.internal.pageSize.height;
  const marginL = 14;
  const marginR = pageW - 14;
  const contentW = pageW - 28;

  // ─── COVER PAGE ───
  drawHeader(doc, monthLabel, pageW);

  // Ornamental circle logo area
  doc.setFillColor(...C.greenLt);
  doc.circle(pageW / 2, 75, 28, 'F');
  doc.setFillColor(...C.green);
  doc.circle(pageW / 2, 75, 22, 'F');

  try {
    const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load logo image'));
      img.src = '/image/logo-ict.png';
    });
    // Draw the image centered. Circle center is (pageW/2, 75). Image size 28x28mm.
    doc.addImage(logoImg, 'PNG', pageW / 2 - 14, 75 - 14, 28, 28);
  } catch (err) {
    // Fallback to text if image fails to load
    doc.setFillColor(...C.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...C.white);
    doc.text('IC', pageW / 2, 83, { align: 'center' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...C.green);
  doc.text('LAPORAN PIKET WEEKEND', pageW / 2, 115, { align: 'center' });

  doc.setFontSize(13);
  doc.setTextColor(...C.black);
  doc.text(monthLabel, pageW / 2, 124, { align: 'center' });

  doc.setDrawColor(...C.green);
  doc.setLineWidth(1);
  doc.line(pageW / 2 - 30, 128, pageW / 2 + 30, 128);

  // Summary stats on cover
  const totalHari = entries.length;
  const allSesi1 = entries.flatMap(e => e.sesi1);
  const allSesi2 = entries.flatMap(e => e.sesi2);
  const uniquePetugas = new Set([...allSesi1, ...allSesi2].map(r => r.nama)).size;
  const avgPagi  = entries.filter(e => e.scorePagi  !== null).map(e => e.scorePagi!);
  const avgSiang = entries.filter(e => e.scoreSiang !== null).map(e => e.scoreSiang!);
  const avgAll   = [...avgPagi, ...avgSiang];
  const rataRata = avgAll.length > 0 ? Math.round(avgAll.reduce((a,b) => a+b, 0) / avgAll.length) : null;

  const stats = [
    { label: 'Hari Aktif', value: `${totalHari}` },
    { label: 'Total Petugas', value: `${uniquePetugas} Org` },
    { label: 'Rata-rata Skor', value: rataRata !== null ? `${rataRata}%` : 'N/A' },
  ];

  let sx = marginL;
  const statW = contentW / 3;
  stats.forEach((s, i) => {
    const cx = sx + statW * i + statW / 2;
    doc.setFillColor(...C.grayLt);
    doc.roundedRect(sx + statW * i, 140, statW - 4, 28, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...C.green);
    doc.text(s.value, cx, 153, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...C.gray);
    doc.text(s.label.toUpperCase(), cx, 162, { align: 'center' });
  });

  // Tanggal print
  doc.setFontSize(8);
  doc.setTextColor(...C.gray);
  doc.setFont('helvetica', 'italic');
  doc.text(`Dicetak: ${new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })}`, pageW / 2, 200, { align: 'center' });

  // ─── CONTENT PAGES ───
  let lastPekan = -1;

  entries.forEach((entry, eIdx) => {
    doc.addPage();
    drawHeader(doc, monthLabel, pageW);

    let y = 28;

    // ── Date header ──
    if (entry.pekan !== lastPekan) {
      doc.setFillColor(240, 248, 240);
      doc.roundedRect(marginL, y, contentW, 7, 1, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.green);
      doc.text(`MINGGU KE-${entry.pekan}`, marginL + 3, y + 4.8);
      y += 10;
      lastPekan = entry.pekan;
    }

    // Date card
    doc.setFillColor(...C.green);
    doc.roundedRect(marginL, y, contentW, 14, 3, 3, 'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`${entry.hariNama}, ${entry.tglLabel}`, marginL + 5, y + 9);
    y += 18;

    // ── Score badges row ──
    const badgeCols = [
      { label: 'Sesi 1', score: entry.scorePagi,  color: C.amber },
      { label: 'Sesi 2', score: entry.scoreSiang, color: C.red   },
    ];
    const badgeW = contentW / 2;
    badgeCols.forEach((b, i) => {
      const bx = marginL + i * badgeW;
      doc.setFillColor(...C.grayLt);
      doc.roundedRect(bx, y, badgeW - 2, 30, 2, 2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...b.color);
      doc.text(b.label, bx + badgeW / 2, y + 7, { align: 'center' });

      drawScoreBadge(doc, bx + badgeW / 2, y + 20, b.score);
    });
    y += 36;

    // ─── SESI 1 ───
    y = drawSectionBand(doc, y, 'SESI 1  (Pagi  08.00 – 12.00)', entry.scorePagi, C.amber, pageW);

    // Petugas Sesi 1
    if (entry.sesi1.length > 0) {
      autoTable(doc, {
        head: [['Petugas', 'Jam Masuk', 'Jam Keluar', 'Status']],
        body: entry.sesi1.map(r => [
          r.nama,
          r.in  || '–',
          r.out || '–',
          r.out ? 'Selesai' : (r.in ? 'Bertugas' : 'Belum'),
        ]),
        startY: y,
        margin: { left: marginL, right: 14 },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        headStyles: { fillColor: C.amberLt, textColor: C.amber, fontStyle: 'bold', halign: 'center' },
        bodyStyles: { halign: 'center' },
        columnStyles: { 0: { halign: 'left', cellWidth: 70 } },
        didParseCell: (d) => {
          if (d.section === 'body' && d.column.index === 3) {
            if (d.cell.raw === 'Selesai')  { d.cell.styles.textColor = C.green; d.cell.styles.fontStyle = 'bold'; }
            if (d.cell.raw === 'Bertugas') { d.cell.styles.textColor = C.amber; d.cell.styles.fontStyle = 'bold'; }
          }
        },
        theme: 'grid',
      });
      y = (doc as any).lastAutoTable.finalY + 4;
    } else {
      doc.setFontSize(8);
      doc.setTextColor(...C.gray);
      doc.setFont('helvetica', 'italic');
      doc.text('(Tidak ada petugas tercatat)', marginL + 4, y + 5);
      y += 10;
    }

    // Checklist Sesi 1
    if (entry.areasPagi.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...C.amber);
      doc.text('Rincian Checklist:', marginL, y + 5);
      y += 8;

      autoTable(doc, {
        head: [['Area', 'Indikator Kebersihan', 'Status']],
        body: entry.areasPagi.flatMap(area =>
          area.items.map(item => {
            const res = (area.results || {})[item];
            return [area.name, item, statusLabel(res)];
          })
        ),
        startY: y,
        margin: { left: marginL, right: 14 },
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: C.grayLt, textColor: C.black, fontStyle: 'bold', halign: 'center', lineColor: C.border, lineWidth: 0.3 },
        columnStyles: {
          0: { cellWidth: 38, fontStyle: 'bold', halign: 'left' },
          1: { halign: 'left' },
          2: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell: (d) => {
          if (d.section === 'body' && d.column.index === 2) {
            const raw = d.cell.raw as string;
            d.cell.styles.textColor = statusColor(raw === 'Ya' ? 'yes' : raw === 'Sebagian' ? 'partial' : 'no');
            d.cell.styles.fillColor = statusBg(raw === 'Ya' ? 'yes' : raw === 'Sebagian' ? 'partial' : 'no');
          }
        },
        theme: 'striped',
        alternateRowStyles: { fillColor: [250, 250, 250] },
      });
      y = (doc as any).lastAutoTable.finalY + 6;
    }

    // ─── SESI 2 ───
    // Add new page if not enough space
    if (y > pageH - 80) {
      doc.addPage();
      drawHeader(doc, monthLabel, pageW);
      y = 28;
    }

    y = drawSectionBand(doc, y, 'SESI 2  (Siang  13.00 – 17.00)', entry.scoreSiang, C.red, pageW);

    if (entry.sesi2.length > 0) {
      autoTable(doc, {
        head: [['Petugas', 'Jam Masuk', 'Jam Keluar', 'Status']],
        body: entry.sesi2.map(r => [
          r.nama,
          r.in  || '–',
          r.out || '–',
          r.out ? 'Selesai' : (r.in ? 'Bertugas' : 'Belum'),
        ]),
        startY: y,
        margin: { left: marginL, right: 14 },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        headStyles: { fillColor: C.redLt, textColor: C.red, fontStyle: 'bold', halign: 'center' },
        bodyStyles: { halign: 'center' },
        columnStyles: { 0: { halign: 'left', cellWidth: 70 } },
        didParseCell: (d) => {
          if (d.section === 'body' && d.column.index === 3) {
            if (d.cell.raw === 'Selesai')  { d.cell.styles.textColor = C.green; d.cell.styles.fontStyle = 'bold'; }
            if (d.cell.raw === 'Bertugas') { d.cell.styles.textColor = C.red;   d.cell.styles.fontStyle = 'bold'; }
          }
        },
        theme: 'grid',
      });
      y = (doc as any).lastAutoTable.finalY + 4;
    } else {
      doc.setFontSize(8);
      doc.setTextColor(...C.gray);
      doc.setFont('helvetica', 'italic');
      doc.text('(Tidak ada petugas tercatat)', marginL + 4, y + 5);
      y += 10;
    }

    if (entry.areasSiang.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...C.red);
      doc.text('Rincian Checklist:', marginL, y + 5);
      y += 8;

      autoTable(doc, {
        head: [['Area', 'Indikator Kebersihan', 'Status']],
        body: entry.areasSiang.flatMap(area =>
          area.items.map(item => {
            const res = (area.results || {})[item];
            return [area.name, item, statusLabel(res)];
          })
        ),
        startY: y,
        margin: { left: marginL, right: 14 },
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: C.grayLt, textColor: C.black, fontStyle: 'bold', halign: 'center', lineColor: C.border, lineWidth: 0.3 },
        columnStyles: {
          0: { cellWidth: 38, fontStyle: 'bold', halign: 'left' },
          1: { halign: 'left' },
          2: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell: (d) => {
          if (d.section === 'body' && d.column.index === 2) {
            const raw = d.cell.raw as string;
            d.cell.styles.textColor = statusColor(raw === 'Ya' ? 'yes' : raw === 'Sebagian' ? 'partial' : 'no');
            d.cell.styles.fillColor = statusBg(raw === 'Ya' ? 'yes' : raw === 'Sebagian' ? 'partial' : 'no');
          }
        },
        theme: 'striped',
        alternateRowStyles: { fillColor: [250, 250, 250] },
      });
      y = (doc as any).lastAutoTable.finalY + 4;
    }

    // Divider
    if (eIdx < entries.length - 1) {
      doc.setDrawColor(...C.border);
      doc.setLineWidth(0.3);
      doc.line(marginL, Math.min(y + 4, pageH - 18), marginR, Math.min(y + 4, pageH - 18));
    }
  });

  // ─── Add footers to all pages ───
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, i, totalPages, pageW, pageH);
  }

  // Save
  const now = new Date();
  const fileTag = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  doc.save(`LaporanPiketWeekend_${monthLabel.replace(/\s/g, '_')}_${fileTag}.pdf`);
};
