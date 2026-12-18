/**
 * Susunan panitia acara sebagai PDF vektor A4 portrait.
 * Digambar langsung ke jsPDF (teks + garis), bukan tangkapan layar, sehingga
 * ringan dan tajam saat dicetak. Pengelompokan memakai `kelompokkanAnggota`
 * agar urutan sie sama dengan tab Ringkasan. Email/UID akun sengaja tidak ikut.
 */
import { jsPDF } from 'jspdf';
import {
  formatRentangTanggal,
  formatTanggalId,
  kelompokkanAnggota,
  todayWibIso,
} from './kegiatanPanitia.ts';
import type { AnggotaRow, KegiatanRow } from '../types/kegiatanPanitia';

export type AcaraSusunanPanitia = Pick<
  KegiatanRow,
  'nama' | 'tanggal_mulai' | 'tanggal_selesai' | 'lokasi' | 'ketua_nama'
>;

export interface OpsiSusunanPanitiaPdf {
  event: AcaraSusunanPanitia;
  anggota: readonly AnggotaRow[];
  /** Tanggal cetak ISO; bawaan hari ini WIB. */
  tanggalCetak?: string;
}

const LEBAR_HALAMAN_MM = 210;
const TINGGI_HALAMAN_MM = 297;
const MARGIN_MM = 15;
const LEBAR_ISI_MM = LEBAR_HALAMAN_MM - MARGIN_MM * 2;
const BATAS_BAWAH_MM = TINGGI_HALAMAN_MM - 24;

const TEKS: [number, number, number] = [15, 23, 42];
const REDUP: [number, number, number] = [100, 116, 139];
const GARIS: [number, number, number] = [226, 232, 240];
const LATAR_KEPALA: [number, number, number] = [241, 245, 249];
const LATAR_KELOMPOK: [number, number, number] = [226, 232, 240];

const KOLOM = [
  { judul: 'NO', x: MARGIN_MM, w: 10 },
  { judul: 'NAMA', x: MARGIN_MM + 10, w: 62 },
  { judul: 'PERAN', x: MARGIN_MM + 72, w: 55 },
  { judul: 'LEMBAGA', x: MARGIN_MM + 127, w: 53 },
];

const TINGGI_KEPALA_TABEL_MM = 7;
const TINGGI_JUDUL_KELOMPOK_MM = 7;
const BARIS_TINGGI_MM = 4.2;
const PADDING_BARIS_MM = 2.4;

const gambarKepalaTabel = (pdf: jsPDF, y: number): number => {
  pdf.setFillColor(...LATAR_KEPALA);
  pdf.rect(MARGIN_MM, y, LEBAR_ISI_MM, TINGGI_KEPALA_TABEL_MM, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(...REDUP);
  for (const kolom of KOLOM) pdf.text(kolom.judul, kolom.x + 2, y + 4.7);
  return y + TINGGI_KEPALA_TABEL_MM + 1;
};

const potongBaris = (pdf: jsPDF, teks: string, lebar: number): string[] => {
  const baris = pdf.splitTextToSize(String(teks ?? '').trim() || '—', lebar) as string[];
  if (baris.length <= 4) return baris;
  const hasil = baris.slice(0, 4);
  hasil[3] = `${hasil[3].slice(0, Math.max(0, hasil[3].length - 1))}…`;
  return hasil;
};

const ukurBaris = (pdf: jsPDF, row: AnggotaRow) => {
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const selNama = potongBaris(pdf, row.nama, KOLOM[1].w - 4);
  const selPeran = potongBaris(pdf, row.peran, KOLOM[2].w - 4);
  const selLembaga = potongBaris(pdf, row.lembaga, KOLOM[3].w - 4);
  const jumlahBaris = Math.max(selNama.length, selPeran.length, selLembaga.length);
  return {
    selNama,
    selPeran,
    selLembaga,
    tinggi: jumlahBaris * BARIS_TINGGI_MM + PADDING_BARIS_MM,
  };
};

const gambarJudulKelompok = (pdf: jsPDF, y: number, label: string): number => {
  pdf.setFillColor(...LATAR_KELOMPOK);
  pdf.rect(MARGIN_MM, y, LEBAR_ISI_MM, TINGGI_JUDUL_KELOMPOK_MM, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...TEKS);
  pdf.text(label, MARGIN_MM + 2, y + 4.8);
  return y + TINGGI_JUDUL_KELOMPOK_MM;
};

const gambarKop = (pdf: jsPDF, event: AcaraSusunanPanitia, tanggalCetak: string): number => {
  let y = MARGIN_MM + 4;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(...REDUP);
  pdf.text('SUSUNAN PANITIA', MARGIN_MM, y);
  y += 7.5;

  pdf.setFontSize(15);
  pdf.setTextColor(...TEKS);
  const namaAcara = pdf.splitTextToSize(event.nama || 'Kegiatan', LEBAR_ISI_MM) as string[];
  for (const baris of namaAcara.slice(0, 2)) {
    pdf.text(baris, MARGIN_MM, y);
    y += 7;
  }

  y += 1.5;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...REDUP);
  const meta = [
    formatRentangTanggal(event.tanggal_mulai, event.tanggal_selesai),
    event.lokasi,
  ].filter(Boolean).join(' · ');
  if (meta) {
    pdf.text(meta, MARGIN_MM, y);
    y += 5;
  }
  if (event.ketua_nama) {
    pdf.text(`Ketua pelaksana: ${event.ketua_nama}`, MARGIN_MM, y);
    y += 5;
  }
  pdf.text(`Dicetak: ${formatTanggalId(tanggalCetak)}`, MARGIN_MM, y);
  y += 5;

  pdf.setDrawColor(...GARIS);
  pdf.setLineWidth(0.3);
  pdf.line(MARGIN_MM, y, LEBAR_HALAMAN_MM - MARGIN_MM, y);
  return y + 7;
};

const gambarFooter = (pdf: jsPDF, tanggalCetak: string) => {
  const total = pdf.getNumberOfPages();
  for (let halaman = 1; halaman <= total; halaman += 1) {
    pdf.setPage(halaman);
    pdf.setDrawColor(...GARIS);
    pdf.setLineWidth(0.2);
    pdf.line(MARGIN_MM, TINGGI_HALAMAN_MM - 16, LEBAR_HALAMAN_MM - MARGIN_MM, TINGGI_HALAMAN_MM - 16);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...REDUP);
    pdf.text(
      `SiPAKSa iCentre · ${formatTanggalId(tanggalCetak)}`,
      MARGIN_MM,
      TINGGI_HALAMAN_MM - 11,
    );
    pdf.text(`${halaman} / ${total}`, LEBAR_HALAMAN_MM - MARGIN_MM, TINGGI_HALAMAN_MM - 11, {
      align: 'right',
    });
  }
};

export const namaBerkasSusunanPanitia = (eventId: string, stempel = Date.now()): string =>
  `Susunan_Panitia_${String(eventId || 'kegiatan').replace(/[^a-zA-Z0-9]/g, '_')}_${stempel}.pdf`;

export const buatPdfSusunanPanitia = ({
  event,
  anggota,
  tanggalCetak,
}: OpsiSusunanPanitiaPdf): jsPDF => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const cetak = tanggalCetak || todayWibIso();
  const kelompok = kelompokkanAnggota(anggota);

  let y = gambarKop(pdf, event, cetak);
  y = gambarKepalaTabel(pdf, y);

  if (kelompok.length === 0) {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(9);
    pdf.setTextColor(...REDUP);
    pdf.text('Belum ada panitia terdaftar.', MARGIN_MM + 2, y + 5);
  }

  let nomor = 0;
  for (const grup of kelompok) {
    const label = `${grup.kelompok} · ${grup.items.length} orang`;
    // Jangan mulai kelompok di dasar halaman bila hanya menyisakan satu baris.
    const ruangAwal = grup.items
      .slice(0, 2)
      .reduce((total, row) => total + ukurBaris(pdf, row).tinggi, TINGGI_JUDUL_KELOMPOK_MM);
    if (y + ruangAwal > BATAS_BAWAH_MM) {
      pdf.addPage();
      y = gambarKepalaTabel(pdf, MARGIN_MM + 4);
    }
    y = gambarJudulKelompok(pdf, y, label);

    for (const row of grup.items) {
      nomor += 1;
      const { selNama, selPeran, selLembaga, tinggi } = ukurBaris(pdf, row);

      if (y + tinggi > BATAS_BAWAH_MM) {
        pdf.addPage();
        y = gambarKepalaTabel(pdf, MARGIN_MM + 4);
        y = gambarJudulKelompok(pdf, y, `${label} (lanjutan)`);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
      }

      pdf.setTextColor(...TEKS);
      pdf.text(String(nomor), KOLOM[0].x + 2, y + 4.4);
      pdf.text(selNama, KOLOM[1].x + 2, y + 4.4);
      pdf.setTextColor(...REDUP);
      pdf.text(selPeran, KOLOM[2].x + 2, y + 4.4);
      pdf.text(selLembaga, KOLOM[3].x + 2, y + 4.4);

      pdf.setDrawColor(...GARIS);
      pdf.setLineWidth(0.15);
      pdf.line(MARGIN_MM, y + tinggi, LEBAR_HALAMAN_MM - MARGIN_MM, y + tinggi);
      y += tinggi;
    }
  }

  gambarFooter(pdf, cetak);
  return pdf;
};
