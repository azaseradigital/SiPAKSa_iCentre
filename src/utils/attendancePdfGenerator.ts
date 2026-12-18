import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { formatInstitution } from '@/lib/utils';

interface StudentDetails {
  kelas: string;
  tingkat: string;
  dormitory: string;
}

interface AttendanceRecord {
  namaSantri: string;
  status: string;
  jamMasuk?: string | null;
}

export const generateAttendancePDF = (
  students: string[],
  attendanceRecords: AttendanceRecord[],
  studentDetailsMap: Map<string, StudentDetails>,
  selectedDate: Date,
  activity: 'Pagi' | 'KBM' | 'Kembali Pondok',
  filters: {
    institution: string;
    kelas: string;
    dormitory: string;
    status: string;
  }
) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const formattedDate = format(selectedDate, 'EEEE, dd MMMM yyyy', { locale: id });

  // Header Laporan
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 100, 60);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, 15, { align: 'center' });
  
  doc.setFontSize(13);
  doc.setTextColor(40, 40, 40);
  doc.text(`LAPORAN KEHADIRAN SANTRI (${activity.toUpperCase()})`, pageWidth / 2, 23, { align: 'center' });
  
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`Hari & Tanggal: ${formattedDate}`, pageWidth / 2, 29, { align: 'center' });

  // Filter Info Subtitle
  const filterInfo: string[] = [];
  if (filters.institution && filters.institution !== 'all') {
    filterInfo.push(`Lembaga: ${filters.institution.toUpperCase()}`);
  }
  if (activity === 'Kembali Pondok' && filters.dormitory && filters.dormitory !== 'all') {
    filterInfo.push(`Asrama: ${filters.dormitory}`);
  } else if (filters.kelas && filters.kelas !== 'all') {
    filterInfo.push(`Kelas: ${filters.kelas}`);
  }
  if (filters.status && filters.status !== 'all') {
    filterInfo.push(`Status: ${filters.status}`);
  }
  const filterText = filterInfo.length > 0 ? filterInfo.join(' | ') : 'Semua Data';
  doc.text(`Filter - ${filterText}`, pageWidth / 2, 34, { align: 'center' });

  // Decorative Double Line
  doc.setDrawColor(0, 120, 70);
  doc.setLineWidth(0.8);
  doc.line(15, 37, pageWidth - 15, 37);
  doc.setLineWidth(0.2);
  doc.line(15, 38.5, pageWidth - 15, 38.5);

  const attendanceMap = new Map<string, AttendanceRecord>();
  attendanceRecords.forEach(rec => {
    attendanceMap.set(rec.namaSantri, rec);
  });

  const tableData = students.map((studentName, index) => {
    const details = studentDetailsMap.get(studentName);
    const record = attendanceMap.get(studentName);
    const status = record?.status || 'Belum Absen';
    const jamMasuk = record?.jamMasuk || '-';

    return [
      index + 1,
      studentName,
      details?.kelas || '-',
      details ? formatInstitution(details.tingkat) : '-',
      details?.dormitory || 'Non Asrama',
      status,
      jamMasuk
    ];
  });

  autoTable(doc, {
    head: [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Status Asrama', 'Status Kehadiran', 'Jam Masuk']],
    body: tableData,
    startY: 43,
    margin: { left: 15, right: 15 },
    styles: { halign: 'center', cellPadding: 3.5, fontSize: 8.5, font: 'Helvetica', valign: 'middle' },
    headStyles: { fillColor: [0, 110, 65], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    alternateRowStyles: { fillColor: [245, 252, 248] },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 45 }, // Nama Santri
      2: { cellWidth: 18, halign: 'center' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 28, halign: 'center' },
      5: { cellWidth: 30, halign: 'center', fontStyle: 'bold' }, // Status Kehadiran
      6: { cellWidth: 22, halign: 'center' }
    },
    didParseCell: function (data) {
      if (data.column.index === 5 && data.cell.section === 'body') {
        const raw = String(data.cell.raw);
        if (raw === 'Hadir') {
          data.cell.styles.textColor = [0, 130, 60];
        } else if (raw === 'Alpa') {
          data.cell.styles.textColor = [220, 0, 0];
        } else if (raw === 'Belum Absen') {
          data.cell.styles.textColor = [120, 130, 140];
        } else if (raw === 'Sakit' || raw === 'Izin') {
          data.cell.styles.textColor = [220, 120, 0];
        }
      }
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

  doc.save(`Laporan_Absensi_${activity.toLowerCase().replace(/\s/g, '_')}_${format(selectedDate, 'yyyyMMdd')}.pdf`);
};