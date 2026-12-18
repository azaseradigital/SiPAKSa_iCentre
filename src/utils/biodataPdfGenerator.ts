import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface BiodataSantriData {
  nama?: string | number;
  nisn?: string | number;
  nik?: string | number;
  nis?: string | number;
  jenisKelamin?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  namaAyah?: string;
  namaIbu?: string;
  namaOrangTua?: string;
  alamat?: string;
  alamatOrtu?: string;
  tingkat?: string;
  kelas?: string;
}

/**
 * Format date string (YYYY-MM-DD or date string) to Indonesian date
 */
const formatTanggalIndo = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return String(dateStr);
  }
};

const safeStr = (val: any): string => {
  if (val === null || val === undefined) return '';
  return String(val).trim();
};

/**
 * Generates a clean, aligned, and informative BIODATA SANTRI PDF Table
 * Matches the official table format: No | Data Identitas | Keterangan / Isian
 */
export const generateBiodataSantriPDF = (santri?: BiodataSantriData, isBlankTemplate: boolean = false) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.width; // 210mm

  // Header Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 20, 20);
  doc.text('BIODATA SANTRI', pageWidth / 2, 22, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, 28, { align: 'center' });

  if (santri?.tingkat || santri?.kelas) {
    const subInfo = [
      santri?.tingkat ? `Lembaga: ${santri.tingkat}` : '',
      santri?.kelas ? `Kelas: ${santri.kelas}` : ''
    ].filter(Boolean).join('  |  ');
    doc.setFontSize(9);
    doc.text(subInfo, pageWidth / 2, 33, { align: 'center' });
  }

  // Garis Header Pembatas
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.5);
  doc.line(15, 36, pageWidth - 15, 36);

  // Format Nilai Santri dengan konversi string yang aman
  const nama = safeStr(santri?.nama);
  const nis = safeStr(santri?.nis);
  const nisn = safeStr(santri?.nisn);
  const nik = safeStr(santri?.nik);
  
  const jkRaw = safeStr(santri?.jenisKelamin).toUpperCase();
  const isLaki = jkRaw === 'L' || jkRaw.includes('LAKI');
  const isPerempuan = jkRaw === 'P' || jkRaw.includes('PEREMPUAN');

  let jkDisplay = '';
  if (isBlankTemplate) {
    jkDisplay = ': [  ] Laki-laki      [  ] Perempuan';
  } else {
    const checkLaki = isLaki ? '[ ✓ ] Laki-laki' : '[   ] Laki-laki';
    const checkPerempuan = isPerempuan ? '[ ✓ ] Perempuan' : '[   ] Perempuan';
    jkDisplay = `: ${checkLaki}      ${checkPerempuan}`;
  }

  const tempat = safeStr(santri?.tempatLahir);
  const tgl = safeStr(santri?.tanggalLahir);
  let ttlDisplay = '';
  if (isBlankTemplate) {
    ttlDisplay = ': ........................................, ..... / .................... / ..........';
  } else {
    if (tempat && tgl) {
      ttlDisplay = `: ${tempat}, ${formatTanggalIndo(tgl)}`;
    } else if (tempat) {
      ttlDisplay = `: ${tempat}`;
    } else if (tgl) {
      ttlDisplay = `: ${formatTanggalIndo(tgl)}`;
    } else {
      ttlDisplay = ': —';
    }
  }

  const ayah = safeStr(santri?.namaAyah) || (!safeStr(santri?.namaIbu) ? safeStr(santri?.namaOrangTua) : '');
  const ibu = safeStr(santri?.namaIbu);
  const alamat = safeStr(santri?.alamatOrtu) || safeStr(santri?.alamat);

  const dots = '....................................................................................';

  // Construct Table Body
  const bodyRows: any[] = [
    [
      { content: '1.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Nama Lengkap Santri', styles: { fontStyle: 'bold' } },
      { content: `: ${!isBlankTemplate && nama ? nama : dots}`, styles: { fontStyle: 'bold' } }
    ],
    [
      { content: '2.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Nomor Induk Santri (NIS)', styles: { fontStyle: 'bold' } },
      { content: `: ${!isBlankTemplate && nis ? nis : dots}` }
    ],
    [
      { content: '3.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Nomor Induk Siswa Nasional (NISN)', styles: { fontStyle: 'bold' } },
      { content: `: ${!isBlankTemplate && nisn ? nisn : dots}` }
    ],
    [
      { content: '4.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Nomor Induk Kependudukan (NIK)', styles: { fontStyle: 'bold' } },
      { content: `: ${!isBlankTemplate && nik ? nik : dots}` }
    ],
    [
      { content: '5.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Jenis Kelamin', styles: { fontStyle: 'bold' } },
      { content: jkDisplay }
    ],
    [
      { content: '6.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Tempat, Tanggal Lahir', styles: { fontStyle: 'bold' } },
      { content: ttlDisplay }
    ],
    [
      { content: '7.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Nama Orang Tua', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [248, 249, 250] } }
    ],
    [
      { content: '', styles: { halign: 'center' } },
      { content: '    a. Nama Ayah', styles: { fontStyle: 'normal' } },
      { content: `: ${!isBlankTemplate && ayah ? ayah : dots}` }
    ],
    [
      { content: '', styles: { halign: 'center' } },
      { content: '    b. Nama Ibu', styles: { fontStyle: 'normal' } },
      { content: `: ${!isBlankTemplate && ibu ? ibu : dots}` }
    ],
    [
      { content: '8.', styles: { halign: 'center', fontStyle: 'bold' } },
      { content: 'Alamat Orang Tua', styles: { fontStyle: 'bold' } },
      { 
        content: isBlankTemplate 
          ? `: ${dots}\n  RT/RW: ........  Kel/Desa: .........................  Kec: .........................`
          : `: ${alamat || '—'}`,
        styles: { cellPadding: 3.5 }
      }
    ]
  ];

  // Render Table
  autoTable(doc, {
    head: [['No', 'Data Identitas', 'Keterangan / Isian']],
    body: bodyRows,
    startY: 40,
    margin: { left: 15, right: 15 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      cellPadding: 3.2,
      textColor: [30, 30, 30],
      lineColor: [180, 180, 180],
      lineWidth: 0.2,
      valign: 'middle'
    },
    headStyles: {
      fillColor: [35, 40, 48],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'left',
      cellPadding: 4
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 62 },
      2: { cellWidth: 'auto' }
    },
    didDrawPage: (dataArg) => {
      const totalPages = (doc.internal as any).getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 140);
      const printDate = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      doc.text(`Dicetak pada: ${printDate}  •  iCentre At-Tauhid Smart System`, 15, doc.internal.pageSize.height - 8);
      doc.text(`Hal ${dataArg.pageNumber} dari ${totalPages}`, pageWidth - 15, doc.internal.pageSize.height - 8, { align: 'right' });
    }
  });

  // Save PDF
  const filename = !isBlankTemplate && nama 
    ? `Biodata_Santri_${nama.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`
    : `Format_Biodata_Santri.pdf`;

  doc.save(filename);
  return doc;
};
