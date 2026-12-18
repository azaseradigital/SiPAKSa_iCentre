import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  GeneralSupervision, 
  GENERAL_SUPERVISION_CATEGORIES, 
  getGeneralGradeFromPercentage,
  isCategoryActiveForPosition,
  isIndicatorActiveForPosition
} from '../types/generalSupervision';
import { fetchImageAsBase64, isBase64Image, isCloudinaryUrl } from '../services/cloudinaryService';

export const generateGeneralSupervisionPDF = async (supervision: GeneralSupervision) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = margin;

  // Theme Colors
  const darkTextColor: [number, number, number] = [30, 41, 59];      // Slate 800
  const mutedTextColor: [number, number, number] = [100, 116, 139];  // Slate 500
  const primaryBrandColor: [number, number, number] = [30, 58, 138]; // Blue 900

  // 1. KOP SURAT SMPIT AL-QUR'AN AT-TAUHID
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...primaryBrandColor);
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE BANGKA BELITUNG', pageW / 2, y, { align: 'center' });
  y += 5;

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('SMPIT AL-QUR’AN AT-TAUHID', pageW / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedTextColor);
  doc.text('Jl. Gerunggang Dalam, Kel. Air Kepala Tujuh Kec. Gerunggang, Pangkalpinang', pageW / 2, y, { align: 'center' });
  y += 3.5;
  doc.text('Telp. 0812-7459-7362 | E-mail: smpalquranattauhid@pangkalpinangkota.go.id | NPSN: 70012126', pageW / 2, y, { align: 'center' });
  y += 4;

  // Double Line Divider
  doc.setLineWidth(0.8);
  doc.setDrawColor(30, 58, 138);
  doc.line(margin, y, pageW - margin, y);
  y += 1.2;
  doc.setLineWidth(0.2);
  doc.line(margin, y, pageW - margin, y);
  y += 5;

  // Document Title
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...primaryBrandColor);
  doc.text('LAPORAN EVALUASI & SUPERVISI GURU UMUM / WALI KELAS', pageW / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedTextColor);
  doc.text(`Tahun Ajaran ${supervision.year || '-'} — Periode: ${supervision.period || '-'}`, pageW / 2, y, { align: 'center' });
  y += 5;

  // 2. METADATA SUMMARY TABLE
  const teacherName = supervision.teacher_name || '-';
  const position = supervision.position || 'Guru Mata Pelajaran';
  const dateStr = supervision.supervision_date || '-';
  const statusStr = (supervision.status || 'DRAFT').toUpperCase();

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.8, textColor: darkTextColor },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 35, textColor: mutedTextColor },
      1: { fontStyle: 'bold', cellWidth: 55 },
      2: { fontStyle: 'bold', cellWidth: 35, textColor: mutedTextColor },
      3: { fontStyle: 'bold', cellWidth: 45 }
    },
    body: [
      [
        { content: 'Nama Guru' },
        { content: `: ${teacherName}` },
        { content: 'Jabatan / Tugas' },
        { content: `: ${position}` }
      ],
      [
        { content: 'Tanggal Observasi' },
        { content: `: ${dateStr}` },
        { content: 'Status Berkas' },
        { content: `: ${statusStr}` }
      ]
    ]
  });

  y = (doc as any).lastAutoTable.finalY + 4;

  // 3. SKOR & PREDIKAT HIGHLIGHT BOX
  const totalScore = supervision.total_score || 0;
  const maxScore = supervision.max_score || 210;
  const percentage = supervision.percentage || Math.round((totalScore / maxScore) * 100);
  const grade = supervision.category || getGeneralGradeFromPercentage(percentage);

  // Background Box (Deep Navy / Blue)
  doc.setFillColor(30, 58, 138);
  doc.roundedRect(margin, y, contentW, 20, 3, 3, 'F');

  // Text Left: Total Skor
  doc.setTextColor(191, 219, 254);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('TOTAL SKOR SUPERVISI', margin + 6, y + 6);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  const scoreVal = (totalScore / maxScore) * 100;
  const calculatedScore = scoreVal % 1 === 0 ? scoreVal.toFixed(0) : scoreVal.toFixed(2);
  doc.text(`${totalScore} / ${maxScore} (${calculatedScore})`, margin + 6, y + 14);

  // Text Right: Predikat Badge
  doc.setTextColor(191, 219, 254);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('PREDIKAT KINERJA', pageW - margin - 6, y + 6, { align: 'right' });

  // Predikat Pill
  doc.setFillColor(255, 255, 255);
  const catWidth = Math.max(doc.getTextWidth(grade) + 12, 28);
  doc.roundedRect(pageW - margin - 6 - catWidth, y + 8.5, catWidth, 7.5, 2, 2, 'F');

  doc.setTextColor(30, 58, 138);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(grade, pageW - margin - 6 - (catWidth / 2), y + 13.5, { align: 'center' });

  y += 24;

  // 4. TABEL RUBRIK 4 KATEGORI EVALUASI
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkTextColor);
  doc.text('RINCIAN EVALUASI 4 KATEGORI SUPERVISI', margin, y);
  y += 3;

  const tableRows: any[] = [];

  GENERAL_SUPERVISION_CATEGORIES.filter(cat => isCategoryActiveForPosition(cat.code, position)).forEach((cat, idx) => {
    const visibleIndicators = cat.indicators.filter(ind => isIndicatorActiveForPosition(cat.code, ind.number, position));
    const catDisplayNum = idx + 1;

    // Header Kategori
    tableRows.push([
      {
        content: `KATEGORI ${catDisplayNum}: ${cat.name.toUpperCase()}`,
        colSpan: 4,
        styles: { 
          fillColor: [239, 246, 255], 
          textColor: [30, 58, 138], 
          fontStyle: 'bold',
          fontSize: 8.5,
          cellPadding: 2
        }
      }
    ]);

    visibleIndicators.forEach(ind => {
      const itemData = supervision.items ? supervision.items.find(i => i.category_code === cat.code && i.indicator_number === ind.number) : null;
      const scoreVal = itemData ? itemData.score : '-';
      const noteVal = itemData && itemData.notes ? `Catatan: ${itemData.notes}` : '';

      tableRows.push([
        ind.number.toString(),
        ind.text,
        noteVal,
        `${scoreVal} / 5`
      ]);
    });

    // Subtotal Row per Category
    let catSubtotal = 0;
    if (cat.code === 'mengajar') catSubtotal = supervision.score_mengajar || 0;
    if (cat.code === 'pengelolaan_kelas') catSubtotal = supervision.score_pengelolaan_kelas || 0;
    if (cat.code === 'wawancara_siswa') catSubtotal = supervision.score_wawancara_siswa || 0;
    if (cat.code === 'luar_kelas') catSubtotal = supervision.score_luar_kelas || 0;
    const catMax = visibleIndicators.length * 5;

    tableRows.push([
      {
        content: `Subtotal Hasil ${cat.name}`,
        colSpan: 3,
        styles: { fontStyle: 'bold', halign: 'right', fillColor: [248, 250, 252] }
      },
      {
        content: `${catSubtotal} / ${catMax}`,
        styles: { fontStyle: 'bold', halign: 'center', fillColor: [248, 250, 252], textColor: [30, 58, 138] }
      }
    ]);
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [
      [
        { content: 'No', styles: { halign: 'center', cellWidth: 10 } },
        { content: 'Indikator Penilaian Supervisi', styles: { cellWidth: 95 } },
        { content: 'Catatan Penguji / Observer', styles: { cellWidth: 55 } },
        { content: 'Skor', styles: { halign: 'center', cellWidth: 22 } }
      ]
    ],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left'
    },
    styles: {
      fontSize: 8,
      cellPadding: 1.8,
      textColor: darkTextColor,
      overflow: 'linebreak'
    },
    columnStyles: {
      0: { halign: 'center', fontStyle: 'bold' },
      3: { halign: 'center', fontStyle: 'bold' }
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...mutedTextColor);
        doc.text(`Supervisi Guru/Wali Kelas — ${teacherName} (${supervision.period || ''})`, margin, 9);
        doc.text(`Halaman ${data.pageNumber}`, pageW - margin, 9, { align: 'right' });
        doc.setLineWidth(0.2);
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, 11, pageW - margin, 11);
      }
    }
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  // 5. TABEL HASIL WAWANCARA SISWA (Jika ada)
  if (supervision.student_interviews && supervision.student_interviews.length > 0) {
    if (y > pageH - 50) {
      doc.addPage();
      y = 15;
    }

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...darkTextColor);
    doc.text('HASIL PENGAMATAN & WAWANCARA DENGAN SISWA', margin, y);
    y += 3;

    const studentRows = supervision.student_interviews.map((st, idx) => [
      (idx + 1).toString(),
      st.student_name + (st.class_name ? ` (${st.class_name})` : ''),
      st.observation_result || '-'
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [
        [
          { content: 'No', styles: { halign: 'center', cellWidth: 12 } },
          { content: 'Siswa yang Diwawancara', styles: { cellWidth: 60 } },
          { content: 'Hasil Pengamatan / Respon Siswa', styles: { cellWidth: 110 } }
        ]
      ],
      body: studentRows,
      theme: 'grid',
      headStyles: {
        fillColor: [51, 65, 85],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5
      },
      styles: {
        fontSize: 8,
        cellPadding: 2,
        textColor: darkTextColor,
        overflow: 'linebreak'
      }
    });

    y = (doc as any).lastAutoTable.finalY + 6;
  }

  if (y > pageH - 60) {
    doc.addPage();
    y = 15;
  }

  // 6. RINGKASAN EVALUASI & RENCANA TINDAK LANJUT
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkTextColor);
  doc.text('RINGKASAN EVALUASI & RENCANA TINDAK LANJUT', margin, y);
  y += 4;

  const summaryData = [
    [
      { content: '[+] KELEBIHAN UTAMA (STRENGTHS):\n' + (supervision.strengths || '-'), styles: { fillColor: [236, 253, 245] } },
      { content: '[-] HAL PERLU DIPERBAIKI (WEAKNESSES):\n' + (supervision.weaknesses || '-'), styles: { fillColor: [254, 252, 232] } }
    ],
    [
      { content: '[*] REKOMENDASI:\n' + (supervision.recommendations || '-'), styles: { fillColor: [239, 246, 255] } },
      { content: '[>] RENCANA TINDAK LANJUT (ACTION PLAN):\n' + (supervision.action_plan || '-'), styles: { fillColor: [250, 245, 255] } }
    ]
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    body: summaryData as any,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: darkTextColor,
      overflow: 'linebreak'
    }
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  // 7. DOKUMENTASI FOTO
  if (supervision.documentation_photos && supervision.documentation_photos.length > 0) {
    // Filter foto valid: base64 atau URL Cloudinary
    const rawPhotos = supervision.documentation_photos.filter(p =>
      isBase64Image(p) || isCloudinaryUrl(p)
    );

    // Fetch URL Cloudinary ke base64 agar jsPDF bisa addImage
    const validPhotos: string[] = [];
    for (const photo of rawPhotos) {
      if (isBase64Image(photo)) {
        validPhotos.push(photo);
      } else {
        try {
          const b64 = await fetchImageAsBase64(photo);
          validPhotos.push(b64);
        } catch {
          // Skip foto yang gagal di-fetch
        }
      }
    }

    if (validPhotos.length > 0) {
      if (y > pageH - 80) {
        doc.addPage();
        y = 15;
      }

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...darkTextColor);
      doc.text('DOKUMENTASI FOTO SUPERVISI', margin, y);
      y += 5;

      const photoSize = 55;
      const photoCols = 3;
      const photoGap = 4;

      let photoY = y;

      for (let i = 0; i < validPhotos.length; i++) {
        const col = i % photoCols;

        if (col === 0 && i > 0) {
          photoY += photoSize + 10;
        }

        if (photoY + photoSize > pageH - 20) {
          doc.addPage();
          photoY = 15;
        }

        const x = margin + col * (photoSize + photoGap);
        const imgData = validPhotos[i];
        const format = imgData.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(imgData, format, x, photoY, photoSize, photoSize);

        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...mutedTextColor);
        doc.text(`Foto ${i + 1}`, x + photoSize / 2, photoY + photoSize + 4, { align: 'center' });
      }

      y = photoY + photoSize + 12;
    }
  }

  // 8. TANDA TANGAN FOOTER (Mudir Umum & Kepala Sekolah)
  if (y > pageH - 45) {
    doc.addPage();
    y = 20;
  } else {
    y += 4;
  }

  const colW = contentW / 2;

  const institutionUpper = (supervision.institution || '').toUpperCase();
  const kepsekTitle = institutionUpper.includes('SD')
    ? 'Kepala SDITA At-Tauhid'
    : institutionUpper.includes('SMA')
    ? 'Kepala SMAITA At-Tauhid'
    : institutionUpper.includes('MTA')
    ? 'Rais MTA At-Tauhid'
    : 'Kepala SMPITA At Tauhid';

  const kepsekDefaultName = institutionUpper.includes('SD')
    ? 'Subrian Muji Putra, S.Pd'
    : institutionUpper.includes('SMA')
    ? 'Delly Arhadath, S.Pd'
    : institutionUpper.includes('MTA')
    ? 'Azali'
    : 'Meditoma, S.Pd';

  const mudirName = supervision.mudir_name || 'Ali Agustian Bahri, S.Pt., Lc.';
  const kepsekName = supervision.headmaster_name || kepsekDefaultName;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...darkTextColor);

  // Baris tanggal di kolom kanan
  doc.text('Pangkalpinang, ' + dateStr, margin + colW + (colW / 2), y, { align: 'center' });
  y += 5;

  // Baris jabatan penanda tangan
  doc.text('Mengetahui,', margin + (colW / 2), y, { align: 'center' });
  y += 4;
  doc.text('Mudir Umum,', margin + (colW / 2), y, { align: 'center' });
  doc.text(kepsekTitle + ',', margin + colW + (colW / 2), y, { align: 'center' });

  y += 18;

  // Baris nama penanda tangan
  doc.setFont('helvetica', 'bold');
  doc.text(`( ${mudirName} )`, margin + (colW / 2), y, { align: 'center' });
  doc.text(`( ${kepsekName} )`, margin + colW + (colW / 2), y, { align: 'center' });

  // Save PDF File
  const sanitizeName = teacherName.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const filename = `Supervisi_Guru_SMPITA_${sanitizeName}_${supervision.period || 'Periode'}.pdf`;
  doc.save(filename);
};
