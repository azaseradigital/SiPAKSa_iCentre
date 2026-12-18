import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { formatInstitution } from '@/lib/utils';

interface WeeklyReportRecord {
  studentName: string;
  kelas: string;
  tingkat: string;
  weeklyPoints: number;
}

export const generateWeeklyReportPDF = (
  data: WeeklyReportRecord[],
  weekStartDate: Date,
  weekEndDate: Date
) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const formattedWeekRange = `${format(weekStartDate, 'dd MMMM', { locale: id })} - ${format(weekEndDate, 'dd MMMM yyyy', { locale: id })}`;

  // Header Laporan
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 100, 60);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, 15, { align: 'center' });
  
  doc.setFontSize(13);
  doc.setTextColor(40, 40, 40);
  doc.text('LAPORAN POIN PELANGGARAN MINGGUAN', pageWidth / 2, 23, { align: 'center' });
  
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`Periode Pekan: ${formattedWeekRange}`, pageWidth / 2, 29, { align: 'center' });

  // Decorative Double Line
  doc.setDrawColor(0, 120, 70);
  doc.setLineWidth(0.8);
  doc.line(15, 32, pageWidth - 15, 32);
  doc.setLineWidth(0.2);
  doc.line(15, 33.5, pageWidth - 15, 33.5);

  const tableData = data.map((record, index) => [
    index + 1,
    record.studentName || '-',
    record.kelas || '-',
    formatInstitution(record.tingkat),
    `+${record.weeklyPoints || 0}`,
  ]);

  autoTable(doc, {
    head: [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Poin Pekan Ini']],
    body: tableData,
    startY: 38,
    margin: { left: 15, right: 15 },
    styles: { halign: 'center', cellPadding: 3.5, fontSize: 9, font: 'Helvetica', valign: 'middle' },
    headStyles: { fillColor: [0, 110, 65], textColor: 255, fontStyle: 'bold', fontSize: 9.5 },
    alternateRowStyles: { fillColor: [245, 252, 248] },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { halign: 'left', fontStyle: 'bold' }, // Nama Santri
      2: { cellWidth: 25, halign: 'center' },
      3: { cellWidth: 30, halign: 'center' },
      4: { cellWidth: 30, fontStyle: 'bold', textColor: [200, 0, 0], halign: 'center' } // Poin Pekan Ini
    },
    didDrawPage: (dataArg) => {
      const totalPages = (doc.internal as any).getNumberOfPages();
      const printDate = new Date().toLocaleDateString('id-ID');
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);
      doc.text(`Hal ${dataArg.pageNumber} dari ${totalPages}`, pageWidth - 15, doc.internal.pageSize.height - 8, { align: 'right' });
      doc.text(`iCentre Attauhid Smart System • Dicetak: ${printDate}`, 15, doc.internal.pageSize.height - 8);
    }
  });

  doc.save(`Laporan_Poin_Mingguan_${format(weekStartDate, 'yyyyMMdd')}.pdf`);
};