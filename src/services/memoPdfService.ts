/**
 * memoPdfService.ts — unduh memo sebagai berkas PDF (bukan dialog print).
 *
 * Dipakai halaman baca-saja "Memo untuk Yayasan" (/memo-yayasan). Logika
 * menggambar meniru `generatePDF` di MemoListPage (kop surat, garis ganda,
 * kotak Dari/Kepada, autoTable, blok tanda tangan) supaya dokumen yang diterima
 * Yayasan identik dengan arsip Kepala Sekolah — dengan satu perbaikan: stempel
 * dan tanda tangan diletakkan BERSAMPINGAN (stempel kiri, tanda tangan kanan)
 * sehingga tidak saling menutupi seperti pada ekspor lama mode dua tanda tangan.
 *
 * Catatan: fungsi ini sengaja TIDAK mengisi teks bawaan bila `opening` /
 * `description` kosong — dokumen hanya berisi isi memo yang sebenarnya.
 *
 * Kop surat diambil dari memo itu sendiri (lembaga pembuat + suntingan yang
 * tersimpan pada `memo.letterhead`), jadi PDF yayasan memakai kop lembaga yang
 * mengirim memo — bukan kop satu lembaga tetap.
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MemoData } from '@/types/memo';
import { resolveMemoLetterhead } from '@/config/memoLetterhead';

const loadImage = (url?: string): Promise<HTMLImageElement | null> =>
  new Promise(resolve => {
    if (!url || url.trim() === '') { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

/** Aman untuk gambar CORS-tainted / format aneh: lewati, jangan batalkan unduhan. */
const drawImage = (
  doc: jsPDF,
  img: HTMLImageElement | null,
  x: number, y: number, w: number, h: number
) => {
  if (!img) return;
  try {
    doc.addImage(img, 'PNG', x, y, w, h);
  } catch (e) {
    console.warn('[memoPdf] gambar dilewati:', e);
  }
};

const formatDateId = (value?: string): string => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

/**
 * Satu kolom tanda tangan: label peran di atas, stempel kiri + tanda tangan
 * kanan berdampingan, nama bergaris di bawah.
 */
const drawSignColumn = (
  doc: jsPDF,
  opts: {
    centerX: number;
    topY: number;
    roleLines: string[];
    signatureImg: HTMLImageElement | null;
    stampImg: HTMLImageElement | null;
    name: string;
  }
) => {
  const { centerX, topY, roleLines, signatureImg, stampImg, name } = opts;
  const blockLeft = centerX - 30;
  const blockRight = centerX + 30;
  const sigY = topY + 11;
  const STAMP_SIZE = 30; // 30 mm

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  roleLines.forEach((line, i) => doc.text(line, centerX, topY + i * 6, { align: 'center' }));

  const hasBoth = Boolean(signatureImg && stampImg);

  if (stampImg) {
    // stempel 30mm: kiri kolom (atau tengah bila tanpa tanda tangan)
    const w = STAMP_SIZE, h = STAMP_SIZE;
    const x = hasBoth ? blockLeft + 4 : centerX - w / 2;
    drawImage(doc, stampImg, x, sigY, w, h);
  }
  if (signatureImg) {
    // tanda tangan: kanan kolom (atau tengah bila tanpa stempel)
    const w = hasBoth ? 28 : 28, h = hasBoth ? 18 : 18;
    const x = hasBoth ? blockRight - w + 2 : centerX - w / 2;
    drawImage(doc, signatureImg, x, sigY + (hasBoth ? 6 : 4), w, h);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  // Jarak nama dinamis merenggang mengikuti ukuran stempel 30mm
  const nameY = sigY + STAMP_SIZE + 6;
  doc.text(name || '...................................', centerX, nameY, { align: 'center' });
  const nameW = doc.getTextWidth(name || '...................................');
  doc.setLineWidth(0.2);
  doc.line(centerX - nameW / 2, nameY + 1, centerX + nameW / 2, nameY + 1);

  return nameY;
};

export const downloadMemoPdf = async (memo: MemoData): Promise<string> => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const [logoLeft, logoRight, mudirStamp, mudirSig, stamp, sig] = await Promise.all([
    loadImage(memo.logo_left_url),
    loadImage(memo.logo_right_url),
    loadImage(memo.mudir_stamp_url),
    loadImage(memo.mudir_signature_url),
    loadImage(memo.stamp_url),
    loadImage(memo.signature_url),
  ]);

  // ── Kop surat lembaga pembuat memo ────────────────────────────────────────
  const kop = resolveMemoLetterhead(memo);
  drawImage(doc, logoLeft, 15, 12, 22, 22);
  drawImage(doc, logoRight, pageWidth - 37, 12, 22, 22);

  doc.setTextColor(0);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(kop.line1, pageWidth / 2, 15, { align: 'center' });
  doc.setFontSize(13);
  doc.text(kop.line2, pageWidth / 2, 22, { align: 'center' });
  doc.setFontSize(11);
  doc.text(kop.line3, pageWidth / 2, 28, { align: 'center' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(kop.address, pageWidth / 2, 33, { align: 'center' });
  doc.text(kop.contact, pageWidth / 2, 37, { align: 'center' });

  doc.setLineWidth(0.5); doc.line(15, 40, pageWidth - 15, 40);
  doc.setLineWidth(0.2); doc.line(15, 41, pageWidth - 15, 41);

  // ── Judul ──────────────────────────────────────────────────────────────────
  doc.setFontSize(10);
  doc.setFont('helvetica', 'italic');
  doc.text(kop.bismillah, pageWidth / 2, 48, { align: 'center' });
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  const title = memo.document_title || kop.titleFallback;
  doc.text(title, pageWidth / 2, 55, { align: 'center' });
  doc.line(pageWidth / 2 - 25, 56, pageWidth / 2 + 25, 56);

  // ── Meta ───────────────────────────────────────────────────────────────────
  let y = 65;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Nomor', 20, y);
  doc.text(': ' + (memo.memo_number || '-'), 45, y);
  doc.text('Perihal', 20, y + 6);
  doc.text(': ' + (memo.subject || '-'), 45, y + 6);
  y += 15;

  if (memo.show_from_to !== false) {
    doc.setDrawColor(0);
    doc.rect(20, y, pageWidth - 40, 15);
    doc.text('Dari', 25, y + 6);
    doc.text(': ' + (memo.from || '-'), 50, y + 6);
    doc.text('Kepada', 25, y + 11);
    doc.text(': ' + (memo.to || '-'), 50, y + 11);
    y += 25;
  } else {
    y += 10;
  }

  // ── Isi ────────────────────────────────────────────────────────────────────
  const printParagraph = (text: string) => {
    const lines = doc.splitTextToSize(text, pageWidth - 40);
    for (let i = 0; i < lines.length; i++) {
      if (y > pageHeight - 20) { doc.addPage(); y = 20; }
      doc.text(lines[i], 20, y);
      y += 5;
    }
    y += 4;
  };

  if (memo.opening) printParagraph(memo.opening);

  for (const table of memo.tables || []) {
    if (table.title) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(table.title, pageWidth / 2, y, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      y += 6;
    }
    autoTable(doc, {
      startY: y,
      head: [table.headers || []],
      body: table.rows || [],
      theme: 'grid',
      headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', lineWidth: 0.1, lineColor: [0, 0, 0] },
      styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.1 },
      margin: { left: 20, right: 20 },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 8;
  }

  if (memo.description) printParagraph(memo.description);

  // ── Tanda tangan ───────────────────────────────────────────────────────────
  const dateLabel = `Pangkalpinang, ${formatDateId(memo.date)}`;
  const blockHeight = 58;
  if (y + blockHeight > pageHeight - 15) { doc.addPage(); y = 40; }

  if (memo.show_mudir === true) {
    drawSignColumn(doc, {
      centerX: 55,
      topY: y,
      roleLines: ['Mengetahui,', 'Mudir'],
      signatureImg: mudirSig,
      stampImg: mudirStamp,
      name: memo.mudir_name || memo.signatory_name || '',
    });
    drawSignColumn(doc, {
      centerX: pageWidth - 55,
      topY: y,
      roleLines: [dateLabel, memo.signatory_role || 'Penandatangan'],
      signatureImg: sig,
      stampImg: stamp,
      name: memo.signatory_name || '',
    });
  } else {
    drawSignColumn(doc, {
      centerX: pageWidth - 55,
      topY: y,
      roleLines: [dateLabel, memo.signatory_role || 'Penandatangan'],
      signatureImg: sig,
      stampImg: stamp,
      name: memo.signatory_name || '',
    });
  }

  const filename = `Memo-${(memo.memo_number || 'Internal').replace(/[\\/:*?"<>|]/g, '-')}.pdf`;
  doc.save(filename);
  return filename;
};
