import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatInstitution } from '@/lib/utils';

export const generatePDF = (data: any[]) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  
  // Header Kop Laporan
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 100, 60);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, 15, { align: 'center' });
  
  doc.setFontSize(13);
  doc.setTextColor(40, 40, 40);
  doc.text('LAPORAN CATATAN PELANGGARAN SANTRI', pageWidth / 2, 23, { align: 'center' });
  
  // Decorative Double Line
  doc.setDrawColor(0, 120, 70);
  doc.setLineWidth(0.8);
  doc.line(15, 27, pageWidth - 15, 27);
  doc.setLineWidth(0.2);
  doc.line(15, 28.5, pageWidth - 15, 28.5);

  // Tanggal Cetak
  const printDate = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).replace('Minggu', 'Ahad');
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text(`Tanggal Cetak: ${printDate}  |  Total Record: ${data.length} Data`, 15, 34);
  
  // Data Tabel
  const tableData = data.map((item, index) => [
    index + 1,
    new Date(item.tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
    formatInstitution(item.tingkat),
    item.kelas || '-',
    item.namaSantri || '-',
    item.jenisPelanggaran || '-',
    `+${item.pointsAdded || item.studentTotalPoints || 0}`,
    item.keterangan || '-'
  ]);
  
  // Render Tabel dengan Styling Nyaman Dibaca
  autoTable(doc, {
    head: [['No', 'Tanggal', 'Lembaga', 'Kelas', 'Nama Santri', 'Jenis Pelanggaran', 'Poin', 'Keterangan']],
    body: tableData,
    startY: 38,
    margin: { left: 15, right: 15 },
    styles: {
      font: 'Helvetica',
      fontSize: 8.5,
      cellPadding: 3,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: [0, 110, 65],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [245, 252, 248]
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 24, halign: 'center' },
      2: { cellWidth: 18, halign: 'center' },
      3: { cellWidth: 16, halign: 'center' },
      4: { cellWidth: 40, halign: 'left', fontStyle: 'bold' }, // Nama Santri
      5: { cellWidth: 32, halign: 'left' },
      6: { cellWidth: 14, halign: 'center', fontStyle: 'bold', textColor: [200, 0, 0] }, // Poin
      7: { halign: 'left' } // Keterangan
    },
    didDrawPage: (dataArg) => {
      const totalPages = (doc.internal as any).getNumberOfPages();
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);
      doc.text(`Hal ${dataArg.pageNumber} dari ${totalPages}`, pageWidth - 15, doc.internal.pageSize.height - 8, { align: 'right' });
      doc.text(`iCentre Attauhid Smart System • Laporan Resmi untuk Ortu/Staff`, 15, doc.internal.pageSize.height - 8);
    }
  });
  
  doc.save(`Laporan_Pelanggaran_Santri_${new Date().getTime()}.pdf`);
};