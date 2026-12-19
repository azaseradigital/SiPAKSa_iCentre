import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { WinnerRecord } from './holidayWinnersCalculator';

interface ExportRecord {
  No: number;
  'Nama Santri': string;
  'NIS / NISN': string;
  Kelas: string;
  Lembaga: string;
  'Asrama': string;
  'Sholat (%)': string;
  'Tilawah (Juz)': string;
  'Murojaah (Juz)': string;
  'Ziyadah (Juz)': string;
  'Bantu Ortu (Hari)': string;
  'Verif Ortu (Hari)': string;
  'Guru Halaqah': string;
}

export const generateHolidayTasksOverallExcel = (
  data: ExportRecord[],
  monthLabel: string
) => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Tugas Liburan');
  
  // Auto-fit column widths
  const colWidths = Object.keys(data[0] || {}).map(key => {
    let maxLen = key.length;
    data.forEach(row => {
      const val = String((row as any)[key] || '');
      if (val.length > maxLen) maxLen = val.length;
    });
    return { wch: maxLen + 3 };
  });
  ws['!cols'] = colWidths;

  const fileName = `Rekap_Tugas_Liburan_${monthLabel.replace(/\s+/g, '_')}_${new Date().getTime()}.xlsx`;
  XLSX.writeFile(wb, fileName);
};

export const generateHolidayTasksOverallPDF = (
  title: string,
  headers: string[][],
  body: any[][],
  monthLabel: string
) => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const width = doc.internal.pageSize.width;

  // Header Laporan
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 100, 60);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID BABEL', width / 2, 14, { align: 'center' });
  
  doc.setFontSize(12);
  doc.setTextColor(40, 40, 40);
  doc.text(title.toUpperCase(), width / 2, 21, { align: 'center' });
  
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text(`Periode Laporan: ${monthLabel}`, width / 2, 26, { align: 'center' });

  // Decorative Double Line
  doc.setDrawColor(0, 120, 70);
  doc.setLineWidth(0.8);
  doc.line(15, 29, width - 15, 29);
  doc.setLineWidth(0.2);
  doc.line(15, 30.5, width - 15, 30.5);

  // Generate Table
  autoTable(doc, {
    head: headers,
    body: body,
    startY: 34,
    margin: { left: 15, right: 15 },
    styles: {
      font: 'Helvetica',
      fontSize: 8,
      cellPadding: 2.5,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: [0, 110, 65],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5
    },
    alternateRowStyles: {
      fillColor: [245, 252, 248]
    },
    columnStyles: {
      0: { cellWidth: 10 }, // No
      1: { cellWidth: 44, halign: 'left', fontStyle: 'bold' }, // Nama Santri
      2: { cellWidth: 14 }, // Kelas
      3: { cellWidth: 16 }, // Lembaga
      4: { cellWidth: 22 }, // Asrama
      5: { cellWidth: 20, fontStyle: 'bold', textColor: [0, 110, 65] }, // Keaktifan (%)
      6: { cellWidth: 18 }, // Sholat (%)
      7: { cellWidth: 21 }, // Tilawah
      8: { cellWidth: 21 }, // Murojaah
      9: { cellWidth: 21 }, // Ziyadah
      10: { cellWidth: 19 }, // Bantu Ortu
      11: { cellWidth: 20 }, // Verif Wali
      12: { cellWidth: 20 }  // Guru Halaqah
    },
    didDrawPage: (dataArg) => {
      const totalPages = (doc.internal as any).getNumberOfPages();
      const printDate = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).replace('Minggu', 'Ahad');
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(120, 120, 120);
      doc.text(`Hal ${dataArg.pageNumber} dari ${totalPages}`, width - 15, doc.internal.pageSize.height - 8, { align: 'right' });
      doc.text(`iCentre Attauhid Smart System • Dicetak: ${printDate}`, 15, doc.internal.pageSize.height - 8);
    }
  });

  // Save PDF
  const fileName = `Rekap_Tugas_Liburan_${monthLabel.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
  doc.save(fileName);
};

export interface RankingStudentRow {
  nama: string;
  kelas: string;
  lembaga: string;
  keaktifan: string;
  sholat: string;
  guruHalaqah: string;
}

export interface RankingTeacherRow {
  nama: string;
  verifikasi: number;
  rataRata: number;
  santri: number;
}

const createRankingDoc = (title: string, monthLabel: string) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const width = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(0, 100, 60);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID BABEL', width / 2, 15, { align: 'center' });

  doc.setFontSize(12);
  doc.setTextColor(40, 40, 40);
  doc.text(title, width / 2, 22, { align: 'center' });

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text(`Periode Laporan: ${monthLabel}`, width / 2, 27.5, { align: 'center' });

  doc.setDrawColor(0, 120, 70);
  doc.setLineWidth(0.8);
  doc.line(14, 30.5, width - 14, 30.5);
  doc.setLineWidth(0.2);
  doc.line(14, 32, width - 14, 32);

  return { doc, width, pageHeight };
};

const finalizeRankingDoc = (doc: jsPDF, width: number, pageHeight: number, fileName: string) => {
  const totalPages = (doc.internal as any).getNumberOfPages();
  const printDate = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).replace('Minggu', 'Ahad');
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(`Hal ${page} dari ${totalPages}`, width - 14, pageHeight - 8, { align: 'right' });
    doc.text(`iCentre Attauhid Smart System • Dicetak: ${printDate}`, 14, pageHeight - 8);
  }
  doc.save(fileName);
};

export const generateStudentRankingPDF = (
  students: RankingStudentRow[],
  monthLabel: string,
  options: { scopeLabel?: string; limit?: number | null } = {},
) => {
  const { doc, width, pageHeight } = createRankingDoc('PERINGKAT KEAKTIFAN SANTRI', monthLabel);

  let y = 39;
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  const scopeLine = [
    options.scopeLabel ? `Cakupan: ${options.scopeLabel}` : null,
    options.limit ? `${options.limit} peringkat teratas` : null,
  ].filter(Boolean).join(' • ');
  if (scopeLine) {
    doc.text(scopeLine, 14, y);
    y += 3.5;
  }
  doc.text('Santri yang sudah mengisi jurnal pada filter dan bulan terpilih, urut dari keaktifan tertinggi.', 14, y);
  y += 4;

  if (students.length === 0) {
    doc.setFont('Helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text('Belum ada santri yang mengisi pada filter terpilih.', 14, y + 2);
  } else {
    autoTable(doc, {
      startY: y,
      head: [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Keaktifan (%)', 'Sholat (%)', 'Guru Halaqah']],
      body: students.map((s, i) => [
        i + 1,
        s.nama,
        s.kelas || '—',
        s.lembaga,
        s.keaktifan,
        s.sholat,
        s.guruHalaqah || '—',
      ]),
      theme: 'grid',
      margin: { left: 14, right: 14 },
      styles: { font: 'Helvetica', fontSize: 8, cellPadding: 2, valign: 'middle', halign: 'center' },
      headStyles: { fillColor: [0, 110, 65], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
      alternateRowStyles: { fillColor: [245, 252, 248] },
      columnStyles: {
        0: { cellWidth: 10 },
        1: { cellWidth: 58, halign: 'left', fontStyle: 'bold' },
        2: { cellWidth: 16 },
        3: { cellWidth: 20 },
        4: { cellWidth: 22, fontStyle: 'bold', textColor: [0, 110, 65] },
        5: { cellWidth: 18 },
        6: { cellWidth: 38, halign: 'left' },
      },
    });
  }

  const fileName = `Peringkat_Santri_${monthLabel.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
  finalizeRankingDoc(doc, width, pageHeight, fileName);
};

export const generateTeacherRankingPDF = (
  teachers: RankingTeacherRow[],
  monthLabel: string,
  options: { scopeLabel?: string } = {},
) => {
  const { doc, width, pageHeight } = createRankingDoc('PERINGKAT GURU HALAQAH AKTIF', monthLabel);

  let y = 39;
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  if (options.scopeLabel) {
    doc.text(`Cakupan: ${options.scopeLabel}`, 14, y);
    y += 3.5;
  }
  doc.text('Guru yang sudah memverifikasi jurnal santri (verifikasi > 0), urut dari verifikasi terbanyak.', 14, y);
  y += 4;

  if (teachers.length === 0) {
    doc.setFont('Helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text('Belum ada guru yang memverifikasi jurnal pada filter terpilih.', 14, y + 2);
  } else {
    autoTable(doc, {
      startY: y,
      head: [['No', 'Nama Guru', 'Verifikasi', 'Rata-rata', 'Santri Terverifikasi']],
      body: teachers.map((t, i) => [
        i + 1,
        t.nama,
        `${t.verifikasi} verifikasi`,
        `${t.rataRata} hari/santri`,
        t.santri,
      ]),
      theme: 'grid',
      margin: { left: 14, right: 14 },
      styles: { font: 'Helvetica', fontSize: 9, cellPadding: 2.5, valign: 'middle', halign: 'center' },
      headStyles: { fillColor: [0, 110, 65], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: [245, 252, 248] },
      columnStyles: {
        0: { cellWidth: 12 },
        1: { cellWidth: 74, halign: 'left', fontStyle: 'bold' },
        2: { cellWidth: 38 },
        3: { cellWidth: 38 },
        4: { cellWidth: 30 },
      },
    });
  }

  const fileName = `Peringkat_Guru_Halaqah_${monthLabel.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
  finalizeRankingDoc(doc, width, pageHeight, fileName);
};

export const generateHolidayWinnersExcel = (
  winnersByLembaga: Record<string, WinnerRecord[]>,
  periodLabel: string
) => {
  const wb = XLSX.utils.book_new();
  
  for (const lembaga in winnersByLembaga) {
    const winners = winnersByLembaga[lembaga];
    const data = winners.map((w, index) => ({
      'Peringkat': index + 1,
      'Nama Santri': w.name,
      'Kelas': w.kelas,
      'Total Sholat': w.totalSholat,
      'Total Tilawah': w.totalTilawah,
      'Total Murojaah': w.totalMurojaah,
      'Total Ziyadah': w.totalZiyadah,
      'Bantu Ortu (Hari)': w.totalBantuOrtu,
      'Skor Akhir': w.score
    }));
    
    const ws = XLSX.utils.json_to_sheet(data);
    const colWidths = [
      { wch: 10 },
      { wch: 30 },
      { wch: 10 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 20 },
      { wch: 15 },
    ];
    ws['!cols'] = colWidths;
    
    XLSX.utils.book_append_sheet(wb, ws, `Juara ${lembaga}`);
  }
  
  const fileName = `Daftar_Juara_Liburan_${periodLabel.replace(/\s+/g, '_')}_${new Date().getTime()}.xlsx`;
  XLSX.writeFile(wb, fileName);
};

export const generateHolidayWinnersPDF = (
  winnersByLembaga: Record<string, WinnerRecord[]>,
  periodLabel: string
) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const width = doc.internal.pageSize.width;
  
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 100, 60);
  doc.text('DAFTAR JUARA KEGIATAN LIBURAN', width / 2, 20, { align: 'center' });
  doc.setFontSize(12);
  doc.setTextColor(40, 40, 40);
  doc.text(`Pondok Pesantren Islamic Centre At-Tauhid Babel`, width / 2, 28, { align: 'center' });
  doc.setFontSize(10);
  doc.text(`Periode: ${periodLabel}`, width / 2, 35, { align: 'center' });
  
  let currentY = 45;
  
  for (const lembaga in winnersByLembaga) {
    if (currentY > 250) {
      doc.addPage();
      currentY = 20;
    }
    
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(0, 100, 60);
    doc.text(`Lembaga: ${lembaga}`, 14, currentY);
    currentY += 5;
    
    const winners = winnersByLembaga[lembaga];
    const headers = [['Peringkat', 'Nama Santri', 'Kelas', 'Skor Akhir']];
    const body = winners.map((w, index) => [
      `Juara ${index + 1}`,
      w.name,
      w.kelas,
      w.score.toString()
    ]);
    
    autoTable(doc, {
      startY: currentY,
      head: headers,
      body: body,
      theme: 'grid',
      headStyles: { fillColor: [0, 150, 136], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 3 },
    });
    
    currentY = (doc as any).lastAutoTable.finalY + 15;
  }
  
  const fileName = `Daftar_Juara_Liburan_${periodLabel.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
  doc.save(fileName);
};

export const generateHolidayCertificatesPDF = async (
  winnersByLembaga: Record<string, WinnerRecord[]>,
  periodLabel: string
) => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const width = doc.internal.pageSize.width;
  const height = doc.internal.pageSize.height;
  
  const loadImg = async (src: string) => {
    try {
      const img = new Image();
      img.src = src;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        setTimeout(() => reject(new Error('timeout')), 3000);
      });
      return img;
    } catch (e) {
      return null;
    }
  };

  const frameImg = await loadImg('/cetak/frame/f-3.png'); // Menggunakan frame emas elegan
  const logoIct = await loadImg('/logo-ict.png');
  const logoSdita = await loadImg('/cetak/logo/logo-sdita.png');
  const logoSmpita = await loadImg('/cetak/logo/logo-smpita.png');
  const logoSmaita = await loadImg('/cetak/logo/logo-smaita.png');
  const logoMta = await loadImg('/cetak/logo/logo-mta.png');
  
  let isFirstPage = true;
  
  for (const lembaga in winnersByLembaga) {
    const winners = winnersByLembaga[lembaga];
    
    for (let index = 0; index < winners.length; index++) {
      const w = winners[index];
      
      if (!isFirstPage) {
        doc.addPage();
      }
      isFirstPage = false;
      
      // Background / Border
      if (frameImg) {
        doc.addImage(frameImg, 'PNG', 0, 0, width, height);
      } else {
        doc.setDrawColor(0, 100, 60);
        doc.setLineWidth(5);
        doc.rect(10, 10, width - 20, height - 20);
        
        doc.setDrawColor(212, 175, 55);
        doc.setLineWidth(1);
        doc.rect(15, 15, width - 30, height - 30);
      }
      
      // Logos
      const logoSize = 24;
      const logoY = 14;
      
      if (logoIct) {
        doc.addImage(logoIct, 'PNG', 30, logoY, logoSize, logoSize);
      }
      
      let rightLogo = logoIct;
      if (lembaga === 'SDITA') rightLogo = logoSdita || logoIct;
      else if (lembaga === 'SMPITA') rightLogo = logoSmpita || logoIct;
      else if (lembaga === 'SMAITA') rightLogo = logoSmaita || logoIct;
      else if (lembaga === 'MTA') rightLogo = logoMta || logoIct;
      
      if (rightLogo) {
        doc.addImage(rightLogo, 'PNG', width - 30 - logoSize, logoY, logoSize, logoSize);
      }
      
      // KOP Text
      let kopY = 18;
      
      doc.setFontSize(11);
      doc.setFont('Helvetica', 'bold');
      doc.setTextColor(40, 40, 40);
      doc.text('PONDOK PESANTREN', width / 2, kopY, { align: 'center' });
      kopY += 5;
      
      doc.setFontSize(12);
      doc.setTextColor(20, 20, 20);
      doc.text('ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG', width / 2, kopY, { align: 'center' });
      kopY += 5;
      
      let lembagaFullName = '';
      if (lembaga === 'SDITA') lembagaFullName = 'SEKOLAH DASAR ISLAM TERPADU AT-TAUHID';
      else if (lembaga === 'SMPITA') lembagaFullName = 'SEKOLAH MENENGAH PERTAMA ISLAM TAHFIZH AL-QURAN AT-TAUHID';
      else if (lembaga === 'SMAITA') lembagaFullName = 'SEKOLAH MENENGAH ATAS ISLAM TAHFIZH AL-QURAN AT-TAUHID';
      else if (lembaga === 'MTA') lembagaFullName = "MA'HAD TAHFIZH AT-TAUHID";
      else lembagaFullName = lembaga;
      
      doc.setFontSize(13);
      doc.setTextColor(0, 0, 0);
      doc.text(lembagaFullName, width / 2, kopY, { align: 'center' });
           let yPos = 40;
      
      // Title
      doc.setFont('times', 'bold');
      doc.setFontSize(38);
      doc.setTextColor(0, 100, 60); 
      doc.text('SERTIFIKAT PENGHARGAAN', width / 2, yPos, { align: 'center' });
      yPos += 7;
      
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(60, 60, 60);
      doc.text(`TUGAS LIBURAN SANTRI - PERIODE ${periodLabel.toUpperCase()}`, width / 2, yPos, { align: 'center' });
      yPos += 14;
      
      // Diberikan kepada
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(12);
      doc.setTextColor(60, 60, 60);
      doc.text('Diberikan kepada:', width / 2, yPos, { align: 'center' });
      yPos += 10;
      
      // Name
      doc.setFont('times', 'bold');
      doc.setFontSize(32);
      doc.setTextColor(0, 0, 0);
      doc.text(w.name, width / 2, yPos, { align: 'center' });
      yPos += 8;
      
      // Details
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(12);
      doc.setTextColor(60, 60, 60);
      doc.text(`Kelas ${w.kelas} - ${lembaga}`, width / 2, yPos, { align: 'center' });
      yPos += 12;
      
      // Description like Tahfizh
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(14);
      doc.setTextColor(40, 40, 40);
      doc.text('telah menyelesaikan Program Kegiatan Tugas Liburan Santri dengan baik', width / 2, yPos, { align: 'center' });
      yPos += 6;
      doc.text('yang diselenggarakan oleh Pondok Pesantren Islamic Centre At-Tauhid', width / 2, yPos, { align: 'center' });
      yPos += 12;
      
      doc.text('dan dinyatakan sebagai:', width / 2, yPos, { align: 'center' });
      yPos += 18;
      
      // Box for Predikat (Juara)
      doc.setFont('times', 'bold');
      doc.setFontSize(24);
      const boxWidth = 75;
      const boxHeight = 16;
      const boxX = (width - boxWidth) / 2;
      
      doc.setFillColor(253, 249, 237); // Light gold/cream background
      doc.setDrawColor(212, 175, 55);  // Gold border
      doc.setLineWidth(0.8);
      doc.roundedRect(boxX, yPos - 12, boxWidth, boxHeight, 4, 4, 'FD'); // FD = Fill and Draw
      
      doc.setTextColor(0, 100, 60);
      doc.text(`JUARA ${index + 1}`, width / 2, yPos, { align: 'center' });
      yPos += 14;
      
      // Redaksi Penutup (Tahfizh style)
      doc.setFontSize(10.5);
      doc.setFont('Helvetica', 'italic');
      doc.setTextColor(60, 60, 60);
      doc.text('Penghargaan ini diterbitkan sebagai bukti apresiasi atas kesungguhan santri/orang tua dan sebagai', width / 2, yPos, { align: 'center' });
      yPos += 5;
      doc.text('pengingat amanah untuk senantiasa menjaga amal shalih di mana pun berada.', width / 2, yPos, { align: 'center' });
      
      // Signatures
      const sigY = 165;
      const leftSigX = 65;
      const rightSigX = width - 65;

      doc.setFontSize(10.5);
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      doc.text(`Pangkalpinang, ${new Date().toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'})}`, rightSigX, sigY - 8, { align: 'center' });
      
      doc.setFontSize(10);
      doc.text('Kabid Tahfizh', leftSigX, sigY, { align: 'center' });
      doc.text(`Kepala ${lembaga}`, rightSigX, sigY, { align: 'center' });
      
      // Signature lines
      doc.setLineWidth(0.3);
      doc.line(leftSigX - 30, sigY + 18, leftSigX + 30, sigY + 18);
      doc.line(rightSigX - 30, sigY + 18, rightSigX + 30, sigY + 18);
      
      doc.setFont('Helvetica', 'bold');
      doc.text('Azali', leftSigX, sigY + 23, { align: 'center' });
      
      // Different kepala based on lembaga
      let kepsekName = '';
      if (lembaga === 'SDITA') kepsekName = 'Subrian Muji Putra, S.Pd';
      else if (lembaga === 'SMPITA') kepsekName = 'Meditoma, S.Pd';
      else if (lembaga === 'SMAITA') kepsekName = 'Delly Arhadhat, S.Pd';
      else if (lembaga === 'MTA') kepsekName = 'Azali';
      else kepsekName = '( ___________________ )';
      
      doc.text(kepsekName, rightSigX, sigY + 23, { align: 'center' });
    }
  }
  
  const fileName = `Sertifikat_Juara_Liburan_${periodLabel.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
  doc.save(fileName);
};
