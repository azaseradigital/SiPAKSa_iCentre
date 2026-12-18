import { jsPDF } from 'jspdf';
import type { SpmbHafalanQuestion } from '@/services/spmbTestConfigService';
import { getOfficialLembagaFullName } from '@/utils/printSpmbExamSheets';
import { plain } from '@/utils/spmbMathExamPdf';

const GREEN: [number, number, number] = [4, 120, 87];
const NAVY: [number, number, number] = [15, 23, 42];
const SLATE: [number, number, number] = [71, 85, 105];
const MUTED: [number, number, number] = [100, 116, 139];

/** Identitas yang sudah diketahui sistem; kosongkan untuk diisi tangan penguji. */
export interface SpmbHafalanPdfIdentitas {
  noTes?: string;
  namaSantri?: string;
  tanggalTes?: string;
  penguji?: string;
}

const DEFAULT_CATATAN =
  "Simak fashahah, kelancaran tajwid, dan kesesuaian waqaf wal ibtida'.";

function susun(
  lembaga: string,
  list: SpmbHafalanQuestion[],
  identitas: SpmbHafalanPdfIdentitas,
  f: number
): jsPDF {
  const doc = new jsPDF('portrait', 'mm', 'a4');
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 13 * f;
  const contentW = pageW - margin * 2;
  const bottom = pageH - 9 * f;
  let y = 10 * f;

  const s = (pt: number) => pt * f;
  const turun = (mm: number) => { y += mm * f; };
  const geser = (mm: number) => { y += mm; };
  const isi = (c: [number, number, number]) => doc.setFillColor(c[0], c[1], c[2]);
  const tulis = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  const garis = (c: [number, number, number], w = 0.3) => {
    doc.setDrawColor(c[0], c[1], c[2]);
    doc.setLineWidth(w * f);
  };
  const huruf = (bold: boolean, pt: number) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(s(pt));
  };
  // ─── KOP ───────────────────────────────────────────────────────────────
  const kop = () => {
    huruf(false, 7.5);
    tulis(GREEN);
    doc.text('BISMILLAHIRRAHMANIRRAHIM', pageW / 2, y, { align: 'center' });
    turun(4.4);
    huruf(true, 11.5);
    tulis(NAVY);
    doc.text('PONPES ISLAMIC CENTRE AT-TAUHID', pageW / 2, y, { align: 'center' });
    turun(4);
    huruf(true, 8.5);
    tulis(GREEN);
    doc.text(plain(getOfficialLembagaFullName(lembaga)).toUpperCase(), pageW / 2, y, {
      align: 'center',
      maxWidth: contentW,
    });
    turun(3.6);
    huruf(false, 7.5);
    tulis(MUTED);
    doc.text('Seleksi Penerimaan Murid Baru (SPMB)  |  Mata Ujian: Setoran Hafalan Al-Qur\'an', pageW / 2, y, { align: 'center' });
    turun(3.8);
    garis(NAVY, 0.8);
    doc.line(margin, y, pageW - margin, y);
    turun(1.1);
    garis(NAVY, 0.25);
    doc.line(margin, y, pageW - margin, y);
    turun(4);
  };
  kop();

  /** Blok tidak boleh terbelah: bila sisa halaman kurang, halaman baru ikut berkop. */
  const butuh = (mm: number) => {
    if (y + mm * f <= bottom) return false;
    doc.addPage();
    y = 10 * f;
    kop();
    return true;
  };

  const badge = 'LEMBAR TUGAS & PENILAIAN SETORAN LISAN (BIL-GHAIB)';
  huruf(true, 7);
  const badgeW = doc.getTextWidth(badge) + 8 * f;
  isi([237, 233, 254]);
  garis([147, 51, 234]);
  doc.roundedRect((pageW - badgeW) / 2, y - 2.8 * f, badgeW, 5.2 * f, 2.4 * f, 2.4 * f, 'FD');
  tulis([88, 28, 135]);
  doc.text(badge, pageW / 2, y + 0.8 * f, { align: 'center' });
  turun(6.4);

  // ─── IDENTITAS ─────────────────────────────────────────────────────────
  const barisIdentitas: [string, string][] = [
    ['No. Pendaftaran', plain(identitas.noTes)],
    ['Nama Santri', plain(identitas.namaSantri)],
    ['Tanggal Ujian', plain(identitas.tanggalTes)],
    ['Penguji Tahfizh', plain(identitas.penguji)],
  ];
  const kotakT = 15 * f;
  isi([248, 250, 252]);
  garis([203, 213, 225]);
  doc.roundedRect(margin, y, contentW, kotakT, 1.6 * f, 1.6 * f, 'FD');
  const kolomW = contentW / 2;
  garis([148, 163, 184]);
  barisIdentitas.forEach(([label, value], i) => {
    const cx = margin + 4 * f + (i % 2) * kolomW;
    const cy = y + 5 * f + Math.floor(i / 2) * 7 * f;
    huruf(true, 7.5);
    tulis(SLATE);
    doc.text(label, cx, cy);
    const mulai = cx + doc.getTextWidth(label) + 2 * f;
    doc.setLineDashPattern([0.5, 0.8], 0);
    doc.line(mulai, cy + 1 * f, cx + kolomW - 6 * f, cy + 1 * f);
    doc.setLineDashPattern([], 0);
    if (value) {
      huruf(false, 7.5);
      tulis(NAVY);
      doc.text(value, mulai + 1.6 * f, cy, { maxWidth: cx + kolomW - 8 * f - mulai });
    }
  });
  geser(kotakT + 4 * f);

  // ─── PETUNJUK ──────────────────────────────────────────────────────────
  const petunjuk =
    `Tugas setoran diberikan sebelumnya untuk dihafal; saat ujian santri setor lisan tanpa membawa naskah. ` +
    `Paket #1 menentukan batas baris yang dinilai. Centang kotak baris yang benar dan lancar, lalu isi skor 1-5 per aspek.`;
  huruf(false, 7);
  const barisPetunjuk = doc.splitTextToSize(petunjuk, contentW - 8 * f);
  const kotakP = (barisPetunjuk.length * 3.4 + 4.4) * f;
  isi([245, 243, 255]);
  doc.rect(margin, y, contentW, kotakP, 'F');
  isi([124, 58, 237]);
  doc.rect(margin, y, 1.1 * f, kotakP, 'F');
  tulis([67, 56, 202]);
  doc.text(barisPetunjuk, margin + 4 * f, y + 3.6 * f);
  geser(kotakP + 4.5 * f);

  // ─── PAKET ─────────────────────────────────────────────────────────────
  list.forEach((q, idx) => {
    const target = Math.max(1, Number(q.targetBaris) || 15);
    const judul = `PAKET #${idx + 1} - ${plain(q.paketName) || 'Paket Hafalan'}`.toUpperCase();
    const targetTeks = `Target ${target} baris benar`;
    const isiQs = `QS. ${plain(q.surahName) || '-'} (Surat Ke-${q.surahNumber})  |  Hal: ${q.halaman}  |  Ayat: ${q.ayatMulai} s.d ${q.ayatAkhir}`
      .replace(/\|/g, '-');
    const catatan = `Catatan Penguji: ${plain(q.catatanPenguji) || DEFAULT_CATATAN}`;
    const gap = 1.2 * f;
    const sisiKotak = Math.min(8, (contentW / f - gap / f * (target - 1)) / target);

    // Tinggi blok diukur dulu: satu paket tidak boleh terbelah di tengah.
    huruf(true, 8.5);
    const barisQs = doc.splitTextToSize(isiQs, contentW - 2 * f);
    huruf(false, 7);
    const barisCatatan = doc.splitTextToSize(catatan, contentW - 2 * f);
    const tinggiBlok =
      6.6 + barisQs.length * 4.1 + 4.2 + barisCatatan.length * 3.4 + 3 +
      sisiKotak + 1.6 + 4.4 + 5.6 + 4 * 7.4 + 4;
    butuh(tinggiBlok);

    const lebarTarget = doc.getTextWidth(targetTeks) + 4 * f;
    isi([236, 253, 245]);
    garis([167, 243, 208]);
    doc.roundedRect(margin, y - 3.4 * f, contentW, 7.4 * f, 1.6 * f, 1.6 * f, 'FD');
    huruf(true, 8);
    tulis([6, 95, 70]);
    doc.text(judul, margin + 3 * f, y + 0.8 * f, { maxWidth: contentW - lebarTarget - 8 * f });
    huruf(false, 7);
    tulis(GREEN);
    doc.text(targetTeks, pageW - margin - 2 * f, y + 0.6 * f, { align: 'right' });
    turun(6.6);

    huruf(true, 8.5);
    tulis(NAVY);
    doc.text(barisQs, margin + 1 * f, y);
    turun(barisQs.length * 4.1);
    huruf(false, 6.8);
    tulis(MUTED);
    doc.text('Standar Mushaf Madinah', margin + 1 * f, y);
    turun(4.2);

    huruf(false, 7);
    tulis(SLATE);
    doc.text(barisCatatan, margin + 1 * f, y);
    turun(barisCatatan.length * 3.4 + 3);

    // Grid baris penilaian
    const lebarKotak = sisiKotak * f;
    const totalGrid = lebarKotak * target + gap * (target - 1);
    let gx = margin + (contentW - totalGrid) / 2;
    huruf(true, 6.5);
    for (let i = 0; i < target; i++) {
      garis([148, 163, 184], 0.35);
      doc.rect(gx, y, lebarKotak, lebarKotak, 'S');
      tulis(SLATE);
      doc.text(String(i + 1), gx + lebarKotak / 2, y + lebarKotak / 2 + 0.9 * f, { align: 'center' });
      gx += lebarKotak + gap;
    }
    turun(sisiKotak + 1.6);
    huruf(false, 6.5);
    tulis(MUTED);
    doc.text('Beri tanda centang pada baris yang benar dan lancar', pageW / 2, y, { align: 'center' });
    turun(4.4);

    // Tabel aspek penilaian
    const kolom: [string, number][] = [
      ['Aspek Penilaian', 0.46],
      ['Skor (1-5)', 0.22],
      ['Catatan Koreksi Tajwid / Kesalahan', 0.32],
    ];
    const tinggiHead = 5.6 * f;
    const tinggiRow = 7.4 * f;
    const aspek: [string, string][] = [
      [`1. Kelancaran Hafalan (Target ${target} Baris)`, `_____ / ${target} baris`],
      ['2. Makharijul Huruf & Sifat Huruf', '[1]  [2]  [3]  [4]  [5]'],
      ['3. Hukum Tajwid (Ghunnah, Mad, Qalqalah)', '[1]  [2]  [3]  [4]  [5]'],
      ["4. Adab Membaca & Ibtida' (Pemberhentian)", '[1]  [2]  [3]  [4]  [5]'],
    ];

    let tx = margin;
    isi([241, 245, 249]);
    doc.rect(margin, y, contentW, tinggiHead, 'F');
    garis([203, 213, 225]);
    kolom.forEach(([label, lebar], i) => {
      doc.rect(tx, y, contentW * lebar, tinggiHead, 'S');
      huruf(true, 6.8);
      tulis([51, 65, 85]);
      doc.text(label, tx + 1.6 * f, y + 3.7 * f, { maxWidth: contentW * lebar - 3 * f });
      tx += contentW * lebar;
    });
    geser(tinggiHead);

    aspek.forEach(([nama, skor]) => {
      let cx2 = margin;
      garis([203, 213, 225]);
      kolom.forEach(([, lebar]) => {
        doc.rect(cx2, y, contentW * lebar, tinggiRow, 'S');
        cx2 += contentW * lebar;
      });
      huruf(false, 6.8);
      tulis(NAVY);
      doc.text(doc.splitTextToSize(nama, contentW * kolom[0][1] - 3 * f), margin + 1.6 * f, y + 3.1 * f);
      huruf(true, 6.8);
      tulis([6, 95, 70]);
      doc.text(skor, margin + contentW * kolom[0][1] + 1.6 * f, y + 3.1 * f, {
        maxWidth: contentW * kolom[1][1] - 3 * f,
      });
      geser(tinggiRow);
    });

    turun(4);
  });

  // ─── TANDA TANGAN ──────────────────────────────────────────────────────
  butuh(30);
  const yTtd = y;
  const lebarTtd = 52 * f;
  const kolomTtd = [
    ['Mengetahui,', 'Koordinator Tahfizh'],
    ['Pangkalpinang, ........................... 20...', 'Penguji Ujian Lisan Tahfizh,'],
  ];
  kolomTtd.forEach(([atas, nama], i) => {
    const xTtd = i === 0 ? margin : pageW - margin - lebarTtd;
    const tengah = xTtd + lebarTtd / 2;
    huruf(false, 7.5);
    tulis(NAVY);
    doc.text(atas, tengah, yTtd, { align: 'center' });
    huruf(true, 7.5);
    doc.text(nama, tengah, yTtd + 4 * f, { align: 'center' });
    const bawah = yTtd + 17 * f;
    garis(NAVY, 0.35);
    doc.line(xTtd, bawah, xTtd + lebarTtd, bawah);
    huruf(false, 7);
    tulis(MUTED);
    const labelTtd = i === 1 && plain(identitas.penguji) ? plain(identitas.penguji) : 'Nama Terang & Tanda Tangan';
    doc.text(labelTtd, tengah, bawah + 3.4 * f, { align: 'center' });
  });

  return doc;
}

/**
 * Lembar tugas & penilaian setoran hafalan sebagai berkas PDF.
 * Satu paket tidak pernah terbelah; bila lebih dari satu halaman, tiap halaman
 * ulang kop agar tetap terbaca sebagai lembar terpisah.
 */
export function buildSpmbHafalanExamPdf(
  lembaga: string,
  questions: SpmbHafalanQuestion[],
  identitas: SpmbHafalanPdfIdentitas = {}
): jsPDF {
  const list = (questions || []).filter((q) => plain(q.surahName) || plain(q.paketName));
  if (list.length === 0) throw new Error('Bank soal hafalan lembaga ini masih kosong.');

  const targetHalaman = Math.max(1, list.length);
  let terbaik = susun(lembaga, list, identitas, 1);
  for (const f of [0.94, 0.88, 0.82, 0.76]) {
    if (terbaik.getNumberOfPages() <= targetHalaman) break;
    terbaik = susun(lembaga, list, identitas, f);
  }
  return terbaik;
}

/** Unduh lembar hafalan SPMB sebagai berkas PDF — bukan jendela cetak browser. */
export async function downloadSpmbHafalanExamPdf(
  lembaga: string,
  questions: SpmbHafalanQuestion[],
  identitas: SpmbHafalanPdfIdentitas = {}
): Promise<string> {
  const doc = buildSpmbHafalanExamPdf(lembaga, questions, identitas);
  const santri = plain(identitas.namaSantri).replace(/[^A-Za-z0-9]+/g, '_');
  const filename = `Lembar_Hafalan_SPMB_${lembaga}${santri ? `_${santri}` : ''}.pdf`;
  doc.save(filename);
  return filename;
}
