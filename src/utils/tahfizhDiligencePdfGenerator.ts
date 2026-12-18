import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { LOGO_PONPES_ICT_BASE64 } from '@/assets/logoPonpesBase64';

export interface TahfizhTeacherStats {
  name: string;
  lembaga: string;
  daysCount: number;
  totalPossibleDates: number;
  pctAttendance: number;
  totalEntries: number;
  uniqueStudents?: number;
  avgEntriesPerDay?: number;
  peakHour?: string;
  dataQualityPct?: number;
}

export interface SignatureSettings {
  signerLeftTitle?: string;
  signerLeftName?: string;
  signerLeftNip?: string;
  signerLeftSignature?: string; // base64 dataUrl
  signerLeftStamp?: string; // Cap stempel Bidang Tahfizh (base64 dataUrl)

  signerRightCityDate?: string;
  signerRightTitle?: string;
  signerRightName?: string;
  signerRightNip?: string;
  signerRightSignature?: string; // base64 dataUrl
  signerRightStamp?: string; // Cap stempel resmi Ponpes (base64 dataUrl)
  stampSignature?: string; // fallback alias untuk stempel ponpes
}

export interface ExportTahfizhDiligenceOptions {
  teachersList: TahfizhTeacherStats[];
  lembagaFilter?: string;
  periodTitle?: string;
  periodType?: string;
  totalDays?: number;
  fileName?: string;
  signatures?: SignatureSettings;
}

const INSTITUTION_FULL_NAMES: Record<string, string> = {
  MTA: "Manzhumah Takhoshush Al-Qur'an At-Tauhid (MTA)",
  SDITA: "SD Islam Tahfizh Al-Qur'an At-Tauhid (SDITA)",
  SMPITA: "SMP Islam Tahfizh Al-Qur'an At-Tauhid (SMPITA)",
  SMAITA: "SMA Islam Tahfizh Al-Qur'an At-Tauhid (SMAITA)",
  ALL: "Seluruh Lembaga (MTA, SDITA, SMPITA, SMAITA)"
};

/**
 * Otomatis menghapus latar belakang putih/terang pada berkas gambar tanda tangan & stempel
 * agar dapat berbaur (overlay) secara alami tanpa saling menutupi (tembus pandang).
 */
export async function makeImageTransparent(dataUrl?: string, threshold = 210): Promise<string | undefined> {
  if (!dataUrl || typeof window === 'undefined' || !dataUrl.startsWith('data:image')) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        const len = d.length;

        for (let i = 0; i < len; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const a = d[i + 3];

          // Jika pixel sudah transparan, lewati
          if (a === 0) continue;

          const minChannel = Math.min(r, g, b);
          const brightness = (r * 299 + g * 587 + b * 114) / 1000;

          // Hapus background putih / terang
          if (minChannel >= threshold || brightness >= threshold) {
            d[i + 3] = 0; // transparan 100%
          } else if (minChannel >= threshold - 35 || brightness >= threshold - 35) {
            // Haluskan tepi (anti-aliasing)
            const diff = threshold - Math.min(minChannel, brightness);
            const factor = Math.max(0, Math.min(1, diff / 35));
            d[i + 3] = Math.round(a * factor);
          }
        }

        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        console.warn('Gagal memproses transparansi gambar:', err);
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const generateTahfizhDiligencePDF = async ({
  teachersList,
  lembagaFilter = 'ALL',
  periodTitle = 'Tahun Ajaran Berjalan',
  totalDays = 30,
  fileName,
  signatures
}: ExportTahfizhDiligenceOptions) => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 10;

  const primaryGreen: [number, number, number] = [6, 95, 70];
  const headerGreen: [number, number, number] = [0, 110, 65];
  const darkText: [number, number, number] = [30, 41, 59];
  const mutedText: [number, number, number] = [100, 116, 139];

  // 1. KOP SURAT RESMI (Clean, Elegant, Official Ponpes ICT)
  const logoSize = 20;
  const logoX = margin + 4;
  const logoY = y;

  try {
    if (LOGO_PONPES_ICT_BASE64) {
      doc.addImage(LOGO_PONPES_ICT_BASE64, 'PNG', logoX, logoY, logoSize, logoSize);
    }
  } catch (err) {
    console.warn('Gagal memuat logo Ponpes ICT ke PDF:', err);
  }

  // Teks Kop Tengah
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...primaryGreen);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageW / 2, y + 3.5, { align: 'center' });
  y += 7.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...darkText);
  doc.text("BIDANG PENDIDIKAN & PENGAWASAN MUTU TAHFIZH AL-QUR'AN", pageW / 2, y + 2, { align: 'center' });
  y += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...primaryGreen);
  doc.text('LAPORAN STATISTIK & REKAP KEDISIPLINAN INPUT DATA GURU TAHFIZH', pageW / 2, y + 2, { align: 'center' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedText);
  const lembagaLabel = INSTITUTION_FULL_NAMES[lembagaFilter] || lembagaFilter;
  doc.text(`Lembaga: ${lembagaLabel}   |   Periode: ${periodTitle}`, pageW / 2, y + 2, { align: 'center' });
  y += 5.5;

  // Double Line Divider Resmi (Garis Ganda Bersih)
  doc.setDrawColor(...primaryGreen);
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageW - margin, y);
  y += 1;
  doc.setLineWidth(0.2);
  doc.line(margin, y, pageW - margin, y);
  y += 4;

  // 2. SUMMARY CARDS
  const totalTeachers = teachersList.length;
  const totalEntries = teachersList.reduce((acc, t) => acc + (t.totalEntries || 0), 0);
  const avgAttendance = totalTeachers > 0
    ? (teachersList.reduce((acc, t) => acc + (t.pctAttendance || 0), 0) / totalTeachers).toFixed(1)
    : '0';
  const topTeacher = teachersList[0] ? `${teachersList[0].name} (${teachersList[0].pctAttendance}%)` : '-';

  const cardW = contentW / 4 - 3;
  const cardH = 15;
  const cards: Array<{ title: string; val: string; color: [number, number, number] }> = [
    { title: 'TOTAL GURU TERCATAT', val: `${totalTeachers} Ustadz/Ustdz`, color: [16, 185, 129] },
    { title: 'TOTAL SETORAN DIINPUT', val: `${totalEntries.toLocaleString('id-ID')} Kali`, color: [59, 130, 246] },
    { title: 'RATA-RATA KEAKTIFAN', val: `${avgAttendance}% Kehadiran`, color: [245, 158, 11] },
    { title: 'PERINGKAT 1 (TERAJIN)', val: topTeacher, color: [139, 92, 246] }
  ];

  cards.forEach((c, idx) => {
    const cardX = margin + idx * (cardW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, y, cardW, cardH, 2, 2, 'FD');

    doc.setFillColor(...c.color);
    doc.rect(cardX, y, 2.5, cardH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...mutedText);
    doc.text(c.title, cardX + 5, y + 5);

    doc.setFontSize(8.5);
    doc.setTextColor(...darkText);
    doc.text(c.val, cardX + 5, y + 11.5);
  });

  y += cardH + 5;

  // 3. TABLE OF TEACHERS
  const tableData = teachersList.map((t, idx) => {
    let predikat = 'Perlu Pembinaan';
    if (t.pctAttendance >= 80) predikat = 'Sangat Disiplin';
    else if (t.pctAttendance >= 65) predikat = 'Disiplin';
    else if (t.pctAttendance >= 45) predikat = 'Cukup Disiplin';

    let rankLabel = (idx + 1).toString();

    return [
      rankLabel,
      t.name,
      t.lembaga,
      `${t.daysCount} / ${t.totalPossibleDates || totalDays} hari`,
      `${t.pctAttendance}%`,
      t.totalEntries,
      t.uniqueStudents || '-',
      t.avgEntriesPerDay || '-',
      t.peakHour || '-',
      `${t.dataQualityPct ?? 100}%`,
      predikat
    ];
  });

  autoTable(doc, {
    head: [[
      'No',
      'Nama Guru Tahfizh',
      'Lembaga',
      'Hari Aktif',
      '% Keaktifan',
      'Total Setoran',
      'Santri',
      'Rata2/Hari',
      'Jam Rutin',
      'Kualitas',
      'Predikat Kedisiplinan'
    ]],
    body: tableData,
    startY: y,
    margin: { left: margin, right: margin },
    tableWidth: contentW,
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      font: 'helvetica',
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: headerGreen,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8.5
    },
    alternateRowStyles: {
      fillColor: [248, 252, 250]
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 70, halign: 'left', fontStyle: 'bold' }, // Luas & lega untuk nama Ustadz/Ustdz
      2: { cellWidth: 17, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 24, halign: 'center' },
      4: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
      6: { cellWidth: 15, halign: 'center' },
      7: { cellWidth: 17, halign: 'center' },
      8: { cellWidth: 19, halign: 'center' },
      9: { cellWidth: 17, halign: 'center' },
      10: { cellWidth: 41, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (data) => {
      // Styling No Column
      if (data.section === 'body' && data.column.index === 0) {
        if (data.row.index === 0) {
          data.cell.styles.textColor = [180, 83, 9]; // Gold
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 1) {
          data.cell.styles.textColor = [71, 85, 105]; // Silver
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 2) {
          data.cell.styles.textColor = [161, 98, 7]; // Bronze
          data.cell.styles.fontStyle = 'bold';
        } else {
          data.cell.styles.textColor = [100, 116, 139];
        }
      }

      // Styling Predikat
      if (data.section === 'body' && data.column.index === 10) {
        const val = String(data.cell.raw);
        if (val === 'Sangat Disiplin') {
          data.cell.styles.textColor = [6, 95, 70];
        } else if (val === 'Disiplin') {
          data.cell.styles.textColor = [30, 64, 175];
        } else if (val === 'Cukup Disiplin') {
          data.cell.styles.textColor = [180, 83, 9];
        } else {
          data.cell.styles.textColor = [220, 38, 38];
        }
      }
      if (data.section === 'body' && data.row.index < 3) {
        data.cell.styles.fontStyle = 'bold';
      }
    },
    didDrawPage: (dataArg) => {
      const totalPages = (doc.internal as any).getNumberOfPages();
      const printDate = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(140, 140, 140);
      doc.text(
        `iCentre At-Tauhid • Sistem Monitoring & Evaluasi Tahfizh Terpadu • Dicetak: ${printDate}`,
        margin,
        pageH - 6
      );
      doc.text(
        `Halaman ${dataArg.pageNumber} dari ${totalPages}`,
        pageW - margin,
        pageH - 6,
        { align: 'right' }
      );
    }
  });

  const lastTableY = (doc as any).lastAutoTable?.finalY || y;
  
  // Safe clearance from bottom footer (pageH is 210mm, footer is at pageH - 6)
  // The signature block needs ~50mm. If not enough space, add a new page!
  let signY = lastTableY + 10;
  if (signY + 50 > pageH - 18) {
    doc.addPage();
    signY = 25;
  }

  const signColW = 75;
  const leftX = margin + 12;
  const rightX = pageW - margin - signColW - 12;

  const sigs = signatures || {};
  const leftTitle = sigs.signerLeftTitle || "Kepala Bidang Tahfizh Al-Qur'an";
  const leftName = sigs.signerLeftName || "Azali";
  const leftNip = sigs.signerLeftNip;

  const rightDate = sigs.signerRightCityDate || `Pangkalpinang, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const rightTitle = sigs.signerRightTitle || "Mudir Pondok Pesantren";
  const rightName = sigs.signerRightName || "Ustadz Ali Agustian Bahri, S.Pt., Lc.";
  const rightNip = sigs.signerRightNip;

  // Bersihkan background putih agar tembus pandang (overlay transparan murni)
  const leftSig = await makeImageTransparent(sigs.signerLeftSignature);
  const leftStamp = await makeImageTransparent(sigs.signerLeftStamp);
  const rightSig = await makeImageTransparent(sigs.signerRightSignature);
  const rightStamp = await makeImageTransparent(sigs.signerRightStamp || sigs.stampSignature);

  doc.setFontSize(8.5);
  doc.setTextColor(...darkText);

  // Kiri: Kepala Bidang Tahfizh
  const leftCenterX = leftX + (signColW / 2);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui / Mengesahkan,', leftCenterX, signY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(leftTitle, leftCenterX, signY + 4.5, { align: 'center' });
  doc.text('Ponpes Islamic Centre At-Tauhid', leftCenterX, signY + 9, { align: 'center' });

  // 1. Gambar Tanda Tangan Kiri DULU (Layer Bawah)
  if (leftSig) {
    try {
      doc.addImage(leftSig, 'PNG', leftCenterX - 14, signY + 12.5, 36, 18);
    } catch (e) {
      console.warn('Gagal memuat gambar tanda tangan kiri:', e);
    }
  }

  // 2. Gambar Cap Stempel Kiri KEMUDIAN (Layer Atas, menimpa/overlay secara resmi & natural)
  if (leftStamp) {
    try {
      const stampSize = 25;
      const stampX = leftCenterX - 24;
      const stampY = signY + 9.5;
      const docAny = doc as any;
      if (docAny.GState && docAny.setGState) {
        docAny.setGState(new docAny.GState({ opacity: 0.93 }));
      }
      doc.addImage(leftStamp, 'PNG', stampX, stampY, stampSize, stampSize);
      if (docAny.GState && docAny.setGState) {
        docAny.setGState(new docAny.GState({ opacity: 1.0 }));
      }
    } catch (e) {
      console.warn('Gagal memuat gambar stempel Kabid:', e);
    }
  }

  // Nama Kiri
  const nameY = signY + 33;
  doc.setFont('helvetica', 'bold');
  doc.text(`( ${leftName} )`, leftCenterX, nameY, { align: 'center' });
  doc.setDrawColor(...darkText);
  doc.setLineWidth(0.3);
  doc.line(leftX + 4, nameY + 1.5, leftX + signColW - 4, nameY + 1.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...mutedText);
  if (leftNip && leftNip.trim()) {
    doc.text(`NIP / ID: ${leftNip}`, leftCenterX, nameY + 5.5, { align: 'center' });
  } else {
    doc.text("Bidang Tahfizh Al-Qur'an", leftCenterX, nameY + 5.5, { align: 'center' });
  }

  // Kanan: Mudir Ponpes IC At-Tauhid Bangka Belitung
  const rightCenterX = rightX + (signColW / 2);
  doc.setFontSize(8.5);
  doc.setTextColor(...darkText);
  doc.setFont('helvetica', 'normal');
  doc.text(rightDate, rightCenterX, signY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(rightTitle, rightCenterX, signY + 4.5, { align: 'center' });
  doc.text('Ponpes IC At-Tauhid Bangka Belitung', rightCenterX, signY + 9, { align: 'center' });

  // 1. Gambar Tanda Tangan Kanan DULU (Layer Bawah)
  if (rightSig) {
    try {
      doc.addImage(rightSig, 'PNG', rightCenterX - 14, signY + 12.5, 36, 18);
    } catch (e) {
      console.warn('Gagal memuat gambar tanda tangan kanan:', e);
    }
  }

  // 2. Gambar Cap Stempel Kanan KEMUDIAN (Layer Atas, menimpa/overlay secara resmi & natural)
  if (rightStamp) {
    try {
      const stampSize = 25;
      const stampX = rightCenterX - 24;
      const stampY = signY + 9.5;
      const docAny = doc as any;
      if (docAny.GState && docAny.setGState) {
        docAny.setGState(new docAny.GState({ opacity: 0.93 }));
      }
      doc.addImage(rightStamp, 'PNG', stampX, stampY, stampSize, stampSize);
      if (docAny.GState && docAny.setGState) {
        docAny.setGState(new docAny.GState({ opacity: 1.0 }));
      }
    } catch (e) {
      console.warn('Gagal memuat gambar stempel Ponpes:', e);
    }
  }

  // Nama Kanan
  doc.setFont('helvetica', 'bold');
  doc.text(`( ${rightName} )`, rightX + (signColW / 2), nameY, { align: 'center' });
  doc.setDrawColor(...darkText);
  doc.setLineWidth(0.3);
  doc.line(rightX + 4, nameY + 1.5, rightX + signColW - 4, nameY + 1.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...mutedText);
  if (rightNip && rightNip.trim()) {
    doc.text(`NIP / ID: ${rightNip}`, rightX + (signColW / 2), nameY + 5.5, { align: 'center' });
  } else {
    doc.text('Mudir Ponpes IC At-Tauhid Bangka Belitung', rightX + (signColW / 2), nameY + 5.5, { align: 'center' });
  }

  const saveName = fileName || `Laporan_Statistik_Guru_Tahfizh_${lembagaFilter}_${Date.now()}.pdf`;
  doc.save(saveName);
};
