/**
 * Daftar peserta per ruang acara sebagai PDF vektor A4 portrait.
 * Satu ruang satu halaman agar tiap koordinator cukup menerima lembarnya
 * sendiri. Hanya nama, lembaga, dan unit yang dicetak — kontak tidak ikut.
 * Peserta tanpa ruang sah tidak dimasukkan.
 */
import { jsPDF } from 'jspdf';
import {
  formatRentangTanggal,
  formatTanggalId,
  todayWibIso,
} from './kegiatanPanitia.ts';
import { ringkasNamaKoordinator, urutkanRuang } from './ruangKegiatan.ts';
import type { KegiatanRow, PesertaRow, RuangRow } from '../types/kegiatanPanitia';

export type AcaraDaftarRuang = Pick<
  KegiatanRow,
  'nama' | 'tanggal_mulai' | 'tanggal_selesai' | 'lokasi'
>;

export interface OpsiDaftarPesertaRuangPdf {
  event: AcaraDaftarRuang;
  ruang: readonly RuangRow[];
  peserta: readonly PesertaRow[];
  /** Tanggal cetak ISO; bawaan hari ini WIB. */
  tanggalCetak?: string;
}

export interface RuangDenganPeserta {
  ruang: RuangRow;
  peserta: PesertaRow[];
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

const KOLOM = [
  { judul: 'NO', x: MARGIN_MM, w: 10 },
  { judul: 'NAMA', x: MARGIN_MM + 10, w: 72 },
  { judul: 'LEMBAGA', x: MARGIN_MM + 82, w: 48 },
  { judul: 'UNIT', x: MARGIN_MM + 130, w: 50 },
];

const TINGGI_KEPALA_TABEL_MM = 7;
const BARIS_TINGGI_MM = 4.2;
const PADDING_BARIS_MM = 2.4;

const JENIS_LABEL: Record<string, string> = {
  akhwat: 'Akhwat',
  ikhwan: 'Ikhwan',
  umum: 'Umum',
};

/** Ruang menurut `urutan`, peserta di dalam ruang urut A–Z. */
export const kelompokkanPesertaRuang = (
  ruang: readonly RuangRow[],
  peserta: readonly PesertaRow[],
): RuangDenganPeserta[] => {
  const rooms = urutkanRuang(ruang);
  const byRuang = new Map<string, PesertaRow[]>(rooms.map(room => [room.id, []]));
  for (const row of peserta) {
    byRuang.get((row.ruang_id || '').trim())?.push(row);
  }
  return rooms.map(room => ({
    ruang: room,
    peserta: [...(byRuang.get(room.id) || [])]
      .sort((a, b) => a.nama.localeCompare(b.nama)),
  }));
};

const potongBaris = (pdf: jsPDF, teks: string, lebar: number, maks = 3): string[] => {
  const baris = pdf.splitTextToSize(String(teks ?? '').trim() || '—', lebar) as string[];
  if (baris.length <= maks) return baris;
  const hasil = baris.slice(0, maks);
  hasil[maks - 1] = `${hasil[maks - 1].slice(0, Math.max(0, hasil[maks - 1].length - 1))}…`;
  return hasil;
};

const ukurBaris = (pdf: jsPDF, row: PesertaRow) => {
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const selNama = potongBaris(pdf, row.nama, KOLOM[1].w - 4);
  const selLembaga = potongBaris(pdf, row.lembaga, KOLOM[2].w - 4, 2);
  const selUnit = potongBaris(pdf, row.unit, KOLOM[3].w - 4, 2);
  const jumlahBaris = Math.max(selNama.length, selLembaga.length, selUnit.length);
  return {
    selNama,
    selLembaga,
    selUnit,
    tinggi: jumlahBaris * BARIS_TINGGI_MM + PADDING_BARIS_MM,
  };
};

const gambarKepalaTabel = (pdf: jsPDF, y: number): number => {
  pdf.setFillColor(...LATAR_KEPALA);
  pdf.rect(MARGIN_MM, y, LEBAR_ISI_MM, TINGGI_KEPALA_TABEL_MM, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(...REDUP);
  for (const kolom of KOLOM) pdf.text(kolom.judul, kolom.x + 2, y + 4.7);
  return y + TINGGI_KEPALA_TABEL_MM + 1;
};

const gambarKop = (pdf: jsPDF, event: AcaraDaftarRuang, tanggalCetak: string): number => {
  let y = MARGIN_MM + 4;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(...REDUP);
  pdf.text('DAFTAR PESERTA RUANG', MARGIN_MM, y);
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
  pdf.text(`Dicetak: ${formatTanggalId(tanggalCetak)}`, MARGIN_MM, y);
  y += 5;

  pdf.setDrawColor(...GARIS);
  pdf.setLineWidth(0.3);
  pdf.line(MARGIN_MM, y, LEBAR_HALAMAN_MM - MARGIN_MM, y);
  return y + 7;
};

const gambarKepalaRuang = (
  pdf: jsPDF,
  y: number,
  item: RuangDenganPeserta,
  lanjutan = false,
): number => {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(...TEKS);
  const judul = pdf.splitTextToSize(item.ruang.nama || 'Ruang', LEBAR_ISI_MM) as string[];
  for (const baris of judul.slice(0, 2)) {
    pdf.text(lanjutan ? `${baris} (lanjutan)` : baris, MARGIN_MM, y);
    y += 6;
  }

  const jumlah = item.peserta.length;
  const kapasitas = item.ruang.kapasitas > 0
    ? `kapasitas ${item.ruang.kapasitas}`
    : 'tanpa batas';
  const melebihi = item.ruang.kapasitas > 0 && jumlah > item.ruang.kapasitas;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(...REDUP);
  pdf.text(
    `${JENIS_LABEL[item.ruang.jenis] || 'Umum'} · ${jumlah} peserta · ${kapasitas}${melebihi ? ' · melebihi kapasitas' : ''}`,
    MARGIN_MM,
    y,
  );
  y += 4.6;

  const koordinator = ringkasNamaKoordinator(item.ruang.koordinator || []);
  if (koordinator) {
    pdf.text(`Koordinator: ${koordinator}`, MARGIN_MM, y);
    y += 4.6;
  }

  return y + 2.4;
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

export const namaBerkasDaftarPesertaRuang = (eventId: string, stempel = Date.now()): string =>
  `Daftar_Peserta_Ruang_${String(eventId || 'kegiatan').replace(/[^a-zA-Z0-9]/g, '_')}_${stempel}.pdf`;

export const buatPdfDaftarPesertaRuang = ({
  event,
  ruang,
  peserta,
  tanggalCetak,
}: OpsiDaftarPesertaRuangPdf): jsPDF => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const cetak = tanggalCetak || todayWibIso();
  const kelompok = kelompokkanPesertaRuang(ruang, peserta);

  for (const [indeks, item] of kelompok.entries()) {
    if (indeks > 0) pdf.addPage();
    let y = gambarKop(pdf, event, cetak);
    y = gambarKepalaRuang(pdf, y, item);
    y = gambarKepalaTabel(pdf, y);

    if (item.peserta.length === 0) {
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(9);
      pdf.setTextColor(...REDUP);
      pdf.text('Belum ada peserta ditempatkan di ruang ini.', MARGIN_MM + 2, y + 5);
      continue;
    }

    let nomor = 0;
    for (const row of item.peserta) {
      nomor += 1;
      const { selNama, selLembaga, selUnit, tinggi } = ukurBaris(pdf, row);

      if (y + tinggi > BATAS_BAWAH_MM) {
        pdf.addPage();
        y = gambarKop(pdf, event, cetak);
        y = gambarKepalaRuang(pdf, y, item, true);
        y = gambarKepalaTabel(pdf, y);
      }

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(...TEKS);
      pdf.text(String(nomor), KOLOM[0].x + 2, y + 4.4);
      pdf.text(selNama, KOLOM[1].x + 2, y + 4.4);
      pdf.setTextColor(...REDUP);
      pdf.text(selLembaga, KOLOM[2].x + 2, y + 4.4);
      pdf.text(selUnit, KOLOM[3].x + 2, y + 4.4);

      pdf.setDrawColor(...GARIS);
      pdf.setLineWidth(0.15);
      pdf.line(MARGIN_MM, y + tinggi, LEBAR_HALAMAN_MM - MARGIN_MM, y + tinggi);
      y += tinggi;
    }
  }

  gambarFooter(pdf, cetak);
  return pdf;
};
