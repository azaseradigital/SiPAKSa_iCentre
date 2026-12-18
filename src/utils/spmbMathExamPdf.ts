import { jsPDF } from 'jspdf';
import { jumlahButirMath, type SpmbMathQuestion } from '@/services/spmbTestConfigService';
import { getOfficialLembagaFullName } from '@/utils/printSpmbExamSheets';

const GREEN: [number, number, number] = [4, 120, 87];
const NAVY: [number, number, number] = [15, 23, 42];
const SLATE: [number, number, number] = [71, 85, 105];
const MUTED: [number, number, number] = [100, 116, 139];
const KEY: [number, number, number] = [21, 128, 61];

// Font bawaan jsPDF (Helvetica/WinAnsi) tidak punya glif Arab & tanda tipografis.
const CHAR_MAP: Record<string, string> = {
  '—': '-', '–': '-', '‘': "'", '’': "'", '“': '"', '”': '"',
  '…': '...', '✓': '(v)', '×': 'x', '÷': ':', '≤': '<=', '≥': '>=',
  '≠': '!=', '√': 'akar ', '°': ' derajat', '½': '1/2', '¼': '1/4', '¾': '3/4',
  '−': '-',
};

/** Disederhanakan ke glif yang dimiliki font bawaan jsPDF (WinAnsi). */
export function plain(text: unknown): string {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[—–‘’“”…✓×÷≤≥≠√°½¼¾−­]/g, (c) => CHAR_MAP[c] ?? ' ')
    // glif di luar Latin-1 (Arab, emoji) dibuang agar tidak jadi karakter rusak
    .replace(/[^\n\x20-\xFF]/g, '')
    .replace(/[ \t]+\n/g, ' ')
    .replace(/\n{2,}/g, ' ')
    .trim();
}

/** Isi identitas yang sudah diketahui sistem; sisanya dikosongkan untuk diisi tangan. */
export interface SpmbMathPdfIdentitas {
  noTes?: string;
  namaSantri?: string;
  tanggalTes?: string;
  penguji?: string;
}

type Bagian = { label: string; judul: string; list: SpmbMathQuestion[] };

function kelompokSoal(list: SpmbMathQuestion[]): Bagian[] {
  const a = list.filter((q) => q.bagian === 'A');
  const b = list.filter((q) => q.bagian !== 'A');
  if (a.length === 0) return [{ label: '', judul: '', list }];
  const bagian: Bagian[] = [];
  if (a.length > 1) {
    bagian.push({ label: 'A', judul: 'PILIH SALAH SATU DARI SOAL DI BAWAH INI', list: a });
  } else {
    b.unshift(...a);
  }
  if (b.length > 0) {
    bagian.push({
      label: a.length > 1 ? 'B' : '',
      judul: a.length > 1 ? 'WAJIB DIKERJAKAN SEMUA' : '',
      list: b,
    });
  }
  return bagian;
}

function susun(
  lembaga: string,
  list: SpmbMathQuestion[],
  isPenguji: boolean,
  identitas: SpmbMathPdfIdentitas,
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
  const butuh = (mm: number) => {
    if (y + mm * f > bottom) { doc.addPage(); y = 10 * f; return true; }
    return false;
  };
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
  doc.text(plain(getOfficialLembagaFullName(lembaga)).toUpperCase(), pageW / 2, y, { align: 'center', maxWidth: contentW });
  turun(3.6);
  huruf(false, 7.5);
  tulis(MUTED);
  doc.text('Seleksi Penerimaan Murid Baru (SPMB)  |  Mata Ujian: Matematika', pageW / 2, y, { align: 'center' });
  turun(3.8);
  garis(NAVY, 0.8);
  doc.line(margin, y, pageW - margin, y);
  turun(1.1);
  garis(NAVY, 0.25);
  doc.line(margin, y, pageW - margin, y);
  turun(4);

  const badge = isPenguji ? 'KUNCI JAWABAN & PANDUAN PENGUJI' : 'LEMBAR SOAL UJIAN CALON SANTRI';
  huruf(true, 7);
  const badgeW = doc.getTextWidth(badge) + 8 * f;
  isi(isPenguji ? [254, 243, 199] : [224, 242, 254]);
  garis(isPenguji ? [245, 158, 11] : [56, 189, 248]);
  doc.roundedRect((pageW - badgeW) / 2, y - 2.8 * f, badgeW, 5.2 * f, 2.4 * f, 2.4 * f, 'FD');
  tulis(isPenguji ? [146, 64, 14] : [3, 105, 161]);
  doc.text(badge, pageW / 2, y + 0.8 * f, { align: 'center' });
  turun(6.4);

  // ─── IDENTITAS ─────────────────────────────────────────────────────────
  const baris: [string, string][] = [
    ['No. Pendaftaran', plain(identitas.noTes)],
    ['Nama Santri', plain(identitas.namaSantri)],
    ['Tanggal Tes', plain(identitas.tanggalTes)],
    ['Penguji', plain(identitas.penguji)],
  ];
  const kotakT = 15 * f;
  isi([248, 250, 252]);
  garis([203, 213, 225]);
  doc.roundedRect(margin, y, contentW, kotakT, 1.6 * f, 1.6 * f, 'FD');
  const kolomW = contentW / 2;
  garis([148, 163, 184]);
  baris.forEach(([label, value], i) => {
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
  const jumlah = jumlahButirMath(list);
  const adaA = list.some((q) => q.bagian === 'A');
  const petunjuk = isPenguji
    ? adaA
      ? `Lembar kunci dan pembahasan untuk penguji. Bagian A dinilai dari satu soal saja, sesuai yang dipilih calon santri; Bagian B seluruhnya (${jumlah} butir dinilai).`
      : `Lembar kunci dan pembahasan untuk penguji. Seluruh butir dinilai (${jumlah} butir).`
    : adaA
      ? `Tulis nama dan nomor tes pada kolom di atas. Centang [  ] pada salah satu soal Bagian A yang kamu pilih, lalu kerjakan seluruh Bagian B (${jumlah} butir dinilai). Pilih satu jawaban yang paling tepat dan beri tanda silang (X). Waktu: 30 menit.`
      : `Tulis nama dan nomor tes pada kolom di atas. Kerjakan seluruh soal (${jumlah} butir dinilai). Pilih satu jawaban yang paling tepat dan beri tanda silang (X). Waktu: 30 menit.`;
  huruf(false, 7);
  const barisPetunjuk = doc.splitTextToSize(petunjuk, contentW - 8 * f);
  const kotakP = (barisPetunjuk.length * 3.4 + 4.4) * f;
  isi([240, 249, 255]);
  doc.rect(margin, y, contentW, kotakP, 'F');
  isi([2, 132, 199]);
  doc.rect(margin, y, 1.1 * f, kotakP, 'F');
  tulis([12, 74, 110]);
  doc.text(barisPetunjuk, margin + 4 * f, y + 3.6 * f);
  geser(kotakP + 4.5 * f);

  // ─── SOAL PER BAGIAN ───────────────────────────────────────────────────
  const lebarOpsi = (contentW - 12 * f) / 4;
  const bagian = kelompokSoal(list);

  bagian.forEach((kel) => {
    if (kel.judul) {
      butuh(6);
      isi([15, 23, 42]);
      doc.rect(margin, y - 2.6 * f, contentW, 5.4 * f, 'F');
      tulis([255, 255, 255]);
      huruf(true, 7.8);
      doc.text(`BAGIAN ${kel.label}. ${kel.judul}`, margin + 3 * f, y + 1 * f);
      turun(8.4);
    }

    kel.list.forEach((q, i) => {
      const kode = kel.label ? `${kel.label}${i + 1}` : `${i + 1}`;
      // Peserta mencentang kotak soal Bagian A yang ia kerjakan.
      const awalan = kel.label === 'A' ? '[  ] ' : '';
      huruf(true, 7.8);
      const barisSoal = doc.splitTextToSize(`${awalan}${kode}. ${plain(q.soal)}`, contentW - 8 * f);
      const opsiTeks = (['A', 'B', 'C', 'D'] as const).map((letter) => {
        const kunciIni = isPenguji && String(q.kunci).toUpperCase() === letter;
        return {
          kunciIni,
          teks: `${letter}. ${plain(q.pilihan?.[letter])}${kunciIni ? ' (KUNCI)' : ''}`,
          baris: [] as string[],
        };
      });
      huruf(false, 7.4);
      const empatSecelah = opsiTeks.every((o) => doc.getTextWidth(o.teks) <= lebarOpsi - 3 * f);
      opsiTeks.forEach((o) => {
        o.baris = doc.splitTextToSize(o.teks, (empatSecelah ? lebarOpsi : contentW / 2) - 3 * f);
      });
      const tinggiOpsi = (empatSecelah ? 1 : Math.max(opsiTeks[0].baris.length, opsiTeks[1].baris.length)
        + Math.max(opsiTeks[2].baris.length, opsiTeks[3].baris.length)) * 3.6;
      const pembahasan = isPenguji ? plain(q.pembahasan) : '';
      const barisKunci = pembahasan
        ? doc.splitTextToSize(`Kunci ${q.kunci}: ${pembahasan}`, contentW - 10 * f)
        : [];
      const tinggiBlok = barisSoal.length * 3.7 + tinggiOpsi + barisKunci.length * 3.2 + 3.4;

      butuh(tinggiBlok);

      tulis(NAVY);
      doc.text(barisSoal, margin, y);
      turun(barisSoal.length * 3.7);

      huruf(false, 7.4);
      const gambarOpsi = (o: typeof opsiTeks[0], cx: number) => {
        tulis(o.kunciIni ? KEY : [30, 41, 59]);
        doc.setFont('helvetica', o.kunciIni ? 'bold' : 'normal');
        doc.text(o.baris, cx, y);
        doc.setFont('helvetica', 'normal');
      };
      if (empatSecelah) {
        opsiTeks.forEach((o, c) => gambarOpsi(o, margin + c * lebarOpsi));
        turun(tinggiOpsi);
      } else {
        [[opsiTeks[0], opsiTeks[1]], [opsiTeks[2], opsiTeks[3]]].forEach((baris) => {
          const tinggi = Math.max(...baris.map((o) => o.baris.length)) * 3.6;
          baris.forEach((o, c) => gambarOpsi(o, margin + (c * contentW) / 2));
          turun(tinggi);
        });
      }

      if (barisKunci.length) {
        huruf(false, 6.6);
        tulis([113, 63, 18]);
        doc.text(barisKunci, margin + 4 * f, y);
        turun(barisKunci.length * 3.2);
      }
      turun(3.4);
    });

    if (kel.label === 'A') turun(1.6);
  });

  // ─── TANDA TANGAN ──────────────────────────────────────────────────────
  butuh(24);
  turun(2);
  const lebarTtd = 52 * f;
  const xTtd = pageW - margin - lebarTtd;
  huruf(false, 7.5);
  tulis(NAVY);
  doc.text('Pangkalpinang, ........................... 20...', xTtd + lebarTtd / 2, y, { align: 'center' });
  turun(4);
  huruf(true, 7.5);
  doc.text('Petugas Penguji,', xTtd + lebarTtd / 2, y, { align: 'center' });
  turun(13);
  garis(NAVY, 0.35);
  doc.line(xTtd, y, xTtd + lebarTtd, y);
  turun(3.2);
  huruf(false, 7);
  tulis(MUTED);
  doc.text(plain(identitas.penguji) || 'Nama Terang & Tanda Tangan', xTtd + lebarTtd / 2, y, { align: 'center' });

  return doc;
}

/**
 * Lembar soal Matematika SPMB dalam SATU halaman A4: ukuran turun bertahap
 * sampai seluruh bagian muat, sehingga tidak pernah ada halaman lanjutan.
 */
export function buildSpmbMathExamPdf(
  lembaga: string,
  questions: SpmbMathQuestion[],
  mode: 'peserta' | 'penguji' = 'peserta',
  identitas: SpmbMathPdfIdentitas = {}
): jsPDF {
  const list = (questions || []).filter((q) => plain(q.soal));
  if (list.length === 0) throw new Error('Bank soal matematika lembaga ini masih kosong.');

  const isPenguji = mode === 'penguji';
  let terbaik = susun(lembaga, list, isPenguji, identitas, 1);
  for (const f of [0.94, 0.88, 0.82, 0.76, 0.7, 0.64]) {
    if (terbaik.getNumberOfPages() <= 1) break;
    terbaik = susun(lembaga, list, isPenguji, identitas, f);
  }
  return terbaik;
}

/**
 * Unduh lembar soal Matematika SPMB sebagai berkas PDF — bukan jendela cetak browser.
 * Mengembalikan nama berkas yang disimpan.
 */
export async function downloadSpmbMathExamPdf(
  lembaga: string,
  questions: SpmbMathQuestion[],
  mode: 'peserta' | 'penguji' = 'peserta',
  identitas: SpmbMathPdfIdentitas = {}
): Promise<string> {
  const doc = buildSpmbMathExamPdf(lembaga, questions, mode, identitas);
  const filename = `Soal_SPMB_Matematika_${lembaga}_${mode === 'penguji' ? 'KunciPenguji' : 'Santri'}.pdf`;
  doc.save(filename);
  return filename;
}
