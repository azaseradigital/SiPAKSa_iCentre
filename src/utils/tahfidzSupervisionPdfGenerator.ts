import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  TahfidzSupervision, 
  SUPERVISION_CATEGORIES, 
  getCategoryFromPercentage, 
  getMaxScore 
} from '../types/tahfidzSupervision';
import { fetchImageAsBase64, isBase64Image, isCloudinaryUrl } from '../services/cloudinaryService';

export const generateTahfidzSupervisionPDF = async (supervision: TahfidzSupervision) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = margin;

  // Theme Colors
  const darkTextColor: [number, number, number] = [30, 41, 59];      // Slate 800
  const mutedTextColor: [number, number, number] = [100, 116, 139];  // Slate 500

  // 1. KOP SURAT
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(6, 95, 70); // Emerald 800
  doc.text('PONPES IC AT-TAUHID BANGKA BELITUNG', pageW / 2, y, { align: 'center' });
  y += 5.5;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkTextColor);
  doc.text('BIDANG TAHFIZH AL-QUR\'AN', pageW / 2, y, { align: 'center' });
  y += 5.5;

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(6, 95, 70);
  doc.text('LAPORAN EVALUASI & SUPERVISI GURU TAHFIDZ AL-QUR\'AN', pageW / 2, y, { align: 'center' });
  y += 5;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...mutedTextColor);
  doc.text(`Tahun Ajaran ${supervision.year || '-'} — Periode: ${supervision.period || '-'}`, pageW / 2, y, { align: 'center' });
  y += 4;

  // Double Line Divider
  doc.setLineWidth(0.8);
  doc.setDrawColor(6, 95, 70);
  doc.line(margin, y, pageW - margin, y);
  y += 1.2;
  doc.setLineWidth(0.2);
  doc.line(margin, y, pageW - margin, y);
  y += 6;

  // 2. METADATA SUMMARY TABLE
  const teacherName = supervision.teacher_name || '-';
  const institution = supervision.institution || 'Umum';
  const dateStr = supervision.supervision_date || '-';
  const statusStr = (supervision.status || 'DRAFT').toUpperCase();

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 2, textColor: darkTextColor },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 35, textColor: mutedTextColor },
      1: { fontStyle: 'bold', cellWidth: 50 },
      2: { fontStyle: 'bold', cellWidth: 35, textColor: mutedTextColor },
      3: { fontStyle: 'bold', cellWidth: 50 }
    },
    body: [
      [
        { content: 'Nama Guru' },
        { content: `: ${teacherName}` },
        { content: 'Lembaga / Unit' },
        { content: `: ${institution}` }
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
  const totalScore = supervision.total_score || (supervision.items ? supervision.items.reduce((s, i) => s + (i.score || 0), 0) : 0);
  const maxScore = supervision.max_score || getMaxScore();
  const percentage = supervision.percentage || Math.round((totalScore / maxScore) * 100);
  const category = supervision.category || getCategoryFromPercentage(percentage);

  // Background Box (Emerald)
  doc.setFillColor(16, 185, 129);
  doc.roundedRect(margin, y, contentW, 22, 3, 3, 'F');

  // Text Left: Skor
  doc.setTextColor(209, 250, 229);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('HASIL AKHIR EVALUASI', margin + 6, y + 6);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  const scoreVal = (totalScore / maxScore) * 100;
  const calculatedScore = scoreVal % 1 === 0 ? scoreVal.toFixed(0) : scoreVal.toFixed(2);
  doc.text(`${totalScore} / ${maxScore} (${calculatedScore})`, margin + 6, y + 15);

  // Text Right: Predikat Badge
  doc.setTextColor(209, 250, 229);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('PREDIKAT KINERJA', pageW - margin - 6, y + 6, { align: 'right' });

  // Predikat Pill
  doc.setFillColor(255, 255, 255);
  const catText = category || '-';
  const catWidth = Math.max(doc.getTextWidth(catText) + 12, 28);
  doc.roundedRect(pageW - margin - 6 - catWidth, y + 9, catWidth, 8, 2, 2, 'F');

  doc.setTextColor(6, 95, 70);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(catText, pageW - margin - 6 - (catWidth / 2), y + 14.5, { align: 'center' });

  y += 26;

  // 4. REKOMENDASI KENAIKAN GOLONGAN
  let promoText = 'Belum Dapat Ditentukan';
  if (percentage >= 90) promoText = 'Sangat Layak Naik Golongan — Pertahankan & Jadikan Teladan';
  else if (percentage >= 70) promoText = 'Layak Naik Golongan';
  else if (percentage >= 60) promoText = 'Perlu Peningkatan Sebelum Naik Golongan';
  else if (percentage >= 40) promoText = 'Belum Layak Naik Golongan — Butuh Pembinaan';
  else if (percentage > 0)   promoText = 'Tidak Layak — Perlu Pembinaan Intensif & Evaluasi Ulang';

  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(167, 243, 208);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentW, 11, 2, 2, 'FD');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(4, 120, 87);
  doc.text('REKOMENDASI KENAIKAN GOLONGAN:', margin + 4, y + 4.5);

  doc.setFontSize(8.5);
  doc.text(promoText, margin + 4, y + 8.5);

  y += 15;

  // 5. RUBRIK 10 KATEGORI EVALUASI (TABLE)
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkTextColor);
  doc.text('RINCIAN NILAI 10 RUBRIK KATEGORI EVALUASI', margin, y);
  y += 3;

  const tableRows: any[] = [];
  
  SUPERVISION_CATEGORIES.forEach(cat => {
    // Category Header Row
    tableRows.push([
      {
        content: `KATEGORI ${cat.number}: ${cat.name.toUpperCase()}`,
        colSpan: 4,
        styles: { 
          fillColor: [241, 245, 249], 
          textColor: [15, 23, 42], 
          fontStyle: 'bold',
          fontSize: 8.5,
          cellPadding: 2
        }
      }
    ]);

    cat.indicators.forEach(ind => {
      const itemData = supervision.items ? supervision.items.find(i => i.indicator_number === ind.number) : null;
      const scoreVal = itemData ? itemData.score : '-';
      const noteVal = itemData && itemData.notes ? `Catatan: ${itemData.notes}` : '';

      tableRows.push([
        ind.number.toString(),
        ind.text,
        noteVal,
        `${scoreVal} / 5`
      ]);
    });
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [
      [
        { content: 'No', styles: { halign: 'center', cellWidth: 10 } },
        { content: 'Indikator Pengamatan Supervisi', styles: { cellWidth: 95 } },
        { content: 'Catatan Observasi', styles: { cellWidth: 55 } },
        { content: 'Skor', styles: { halign: 'center', cellWidth: 22 } }
      ]
    ],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [16, 185, 129],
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
        doc.text(`Supervisi Tahfidz — ${teacherName} (${supervision.period || ''})`, margin, 9);
        doc.text(`Halaman ${data.pageNumber}`, pageW - margin, 9, { align: 'right' });
        doc.setLineWidth(0.2);
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, 11, pageW - margin, 11);
      }
    }
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  if (y > pageH - 60) {
    doc.addPage();
    y = 15;
  }

  // 6. RINGKASAN STRENGTHS, WEAKNESSES, RECOMMENDATIONS, ACTION PLAN (No Emojis for PDF Safety)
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

  // 7. MASUKAN DAN SARAN UNTUK PEMBINAAN HALAQAH TAHFIZH
  if (y > pageH - 60) {
    doc.addPage();
    y = 15;
  }

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...darkTextColor);
  doc.text('MASUKAN DAN SARAN UNTUK PEMBINAAN HALAQAH TAHFIZH', margin, y);
  y += 4;

  const stScoreStr = supervision.student_rating ? ` [Skor: ${supervision.student_rating}/5]` : '';
  const prScoreStr = supervision.parent_rating ? ` [Skor: ${supervision.parent_rating}/5]` : '';
  const ksScoreStr = supervision.principal_rating ? ` [Skor: ${supervision.principal_rating}/5]` : '';

  const stFeedback = supervision.student_feedback || '-';
  const prFeedback = supervision.parent_feedback || '-';
  const waInfo = supervision.parent_phone ? ` (No. WA: ${supervision.parent_phone})` : '';
  const ksFeedback = supervision.principal_feedback || '-';

  const feedbackRows = [
    [{ 
      content: `1. SANTRI (Observasi/Wawancara)${stScoreStr}\n` +
               '   Aspek Dinilai: Kesabaran & sikap guru, kejelasan talaqqi, pemahaman koreksi, kedisiplinan, suasana halaqah, & motivasi santri.\n' +
               '   Catatan Respon: ' + stFeedback, 
      styles: { fillColor: [236, 253, 245] } 
    }],
    [{ 
      content: `2. ORANG TUA SANTRI (WhatsApp/Wawancara)${waInfo}${prScoreStr}\n` +
               '   Aspek Ditanyakan: Rutinitas muroja\'ah rumah, antusiasme santri, komunikasi & aksesibilitas guru, perubahan adab, & saran pembinaan.\n' +
               '   Catatan Respon: ' + prFeedback, 
      styles: { fillColor: [240, 249, 255] } 
    }],
    [{ 
      content: `3. KEPALA SEKOLAH / KEPALA LEMBAGA${ksScoreStr}\n` +
               '   Aspek Dinilai: Kedisiplinan hadir, ketepatan waktu, kepatuhan SOP Tahfizh, kelengkapan administrasi, koordinasi & profesionalisme.\n' +
               '   Catatan Respon: ' + ksFeedback, 
      styles: { fillColor: [250, 245, 255] } 
    }]
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    body: feedbackRows as any,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: darkTextColor,
      overflow: 'linebreak'
    }
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  // 8. DOKUMENTASI FOTO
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

  // 9. TANDA TANGAN FOOTER
  if (y > pageH - 45) {
    doc.addPage();
    y = 20;
  } else {
    y += 4;
  }

  const colW = contentW / 2;

  const mudirName = supervision.mudir_name || 'Ali Agustian Bahri, S.Pt., Lc.';

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...darkTextColor);

  // Baris tanggal di kolom kanan
  doc.text('Pangkalpinang, ' + dateStr, margin + colW + (colW / 2), y, { align: 'center' });
  y += 5;

  // Jabatan penanda tangan
  doc.text('Mengetahui,', margin + (colW / 2), y, { align: 'center' });
  y += 4;
  doc.text('Mudir Umum,', margin + (colW / 2), y, { align: 'center' });
  doc.text('Supervisor / Tim Penilai,', margin + colW + (colW / 2), y, { align: 'center' });

  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.text(`( ${mudirName} )`, margin + (colW / 2), y, { align: 'center' });
  doc.text('_______________________', margin + colW + (colW / 2), y, { align: 'center' });

  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...mutedTextColor);
  doc.text('Tim Supervisi Bidang Tahfizh Al-Qur\'an', margin + colW + (colW / 2), y, { align: 'center' });

  // Save PDF File
  const sanitizeName = teacherName.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const filename = `Laporan_Supervisi_Tahfidz_${sanitizeName}_${supervision.period || 'Periode'}.pdf`;
  doc.save(filename);
};
