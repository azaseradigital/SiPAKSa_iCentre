import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatInstitution } from '@/lib/utils';

interface StudentRecord {
  nama: string;
  kelas: string;
  tingkat: string;
}

export const generateStudentListPDF = (
  students: StudentRecord[],
  filters: { searchQuery: string; selectedInstitution: string; selectedClass: string }
) => {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(18);
  doc.setTextColor(0, 100, 0);
  doc.text('Ponpes IC - At Tauhid Bangka Belitung', 105, 15, { align: 'center' });
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text('Daftar Santri', 105, 22, { align: 'center' });

  // Add filters info
  doc.setFontSize(10);
  let filterTextParts: string[] = [];
  if (filters.searchQuery) filterTextParts.push(`Cari: "${filters.searchQuery}"`);
  if (filters.selectedInstitution !== 'all') {
    filterTextParts.push(`Lembaga: ${filters.selectedInstitution}`);
  }
  if (filters.selectedClass !== 'all') filterTextParts.push(`Kelas: ${filters.selectedClass}`);
  
  const allInstitutionsText = 'Semua Lembaga: MTA, SMPITA, SMAITA';
  const finalFilterText = filterTextParts.length > 0 ? filterTextParts.join(', ') : allInstitutionsText;
  doc.text(finalFilterText, 105, 28, { align: 'center' });

  // Add decorative elements
  doc.setDrawColor(0, 100, 0);
  doc.setLineWidth(0.5);
  doc.line(20, 32, 190, 32);

  // Prepare table data
  const tableData = students.map(student => [
    student.nama,
    student.kelas,
    formatInstitution(student.tingkat)
  ]);

  // Create table using autoTable function directly
  autoTable(doc, {
    head: [['Nama Santri', 'Kelas', 'Lembaga']],
    body: tableData,
    startY: 38,
    styles: {
      halign: 'center',
      cellPadding: 3,
      fontSize: 10
    },
    headStyles: {
      fillColor: [0, 100, 0],
      textColor: 255,
      fontStyle: 'bold'
    },
    alternateRowStyles: {
      fillColor: [230, 247, 230]
    },
    columnStyles: {
      0: { halign: 'left' } // 'Nama Santri' column (index 0)
    }
  });

  // Footer
  const printDate = new Date().toLocaleDateString('id-ID');
  doc.text(`Dicetak pada: ${printDate}`, 20, doc.internal.pageSize.height - 10);
  
  // Save PDF
  doc.save(`daftar-santri-${new Date().getTime()}.pdf`);
};