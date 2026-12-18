/**
 * Daftar hadir peserta per tanggal dan sesi sebagai PDF vektor A4 portrait.
 * Hanya peserta yang tercatat hadir pada sesi terpilih yang dicetak, lengkap
 * dengan jam tiap sesi dan kolom tanda tangan. Kontak peserta tidak ikut.
 */
import { jsPDF } from 'jspdf';
import {
  ABSENSI_SESI,
  formatRentangTanggal,
  formatTanggalId,
  jamSesi,
  todayWibIso,
  urutkanPesertaPerNama,
} from './kegiatanPanitia.ts';
import type { AbsensiSesi } from './kegiatanPanitia.ts';
import { kodePesertaAcara } from './kartuPesertaAnggota.ts';
import type {
  AbsensiRow,
  KegiatanRow,
  PesertaRow,
  RuangRow,
} from '../types/kegiatanPanitia';

export type AcaraDaftarHadir = Pick<
  KegiatanRow,
  'nama' | 'tanggal_mulai' | 'tanggal_selesai' | 'lokasi'
>;

export type BarisJamAbsensi = Pick<
  AbsensiRow,
  'peserta_id' | 'tanggal' | 'jam_pagi' | 'jam_siang' | 'jam_pulang'
>;

export interface OpsiDaftarHadirPesertaPdf {
  event: AcaraDaftarHadir;
  peserta: readonly PesertaRow[];
  absensi: readonly BarisJamAbsensi[];
  ruang?: readonly Pick<RuangRow, 'id' | 'nama'>[];
  kodeByPeserta?: ReadonlyMap<string, string>;
  /** Tanggal absensi ISO `YYYY-MM-DD`. */
  tanggal: string;
  sesi: AbsensiSesi;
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

const KOLOM = [
  { judul: 'NO', x: MARGIN_MM, w: 8 },
  { judul: 'NO. PESERTA', x: MARGIN_MM + 8, w: 24 },
  { judul: 'NAMA', x: MARGIN_MM + 32, w: 38 },
  { judul: 'LEMBAGA', x: MARGIN_MM + 70, w: 31 },
  { judul: 'RUANGAN', x: MARGIN_MM + 101, w: 20 },
  { judul: 'PAGI', x: MARGIN_MM + 121, w: 12 },
  { judul: 'SIANG', x: MARGIN_MM + 133, w: 12 },
  { judul: 'PULANG', x: MARGIN_MM + 145, w: 12 },
  { judul: 'TANDA TANGAN', x: MARGIN_MM + 157, w: 23 },
];

const TINGGI_KEPALA_TABEL_MM = 7;
const BARIS_TINGGI_MM = 4.2;
const PADDING_BARIS_MM = 2.4;
const TINGGI_MIN_BARIS_MM = 9;

/**
 * Peserta yang tercatat hadir pada sesi dan tanggal tertentu, urut A–Z.
 * Ukurannya sama dengan hitungan "Tercatat" pada tab Absensi.
 */
export const daftarPesertaHadirSesi = <T extends { id: string; nama: string; urutan?: number }>(
  peserta: readonly T[],
  absensi: readonly BarisJamAbsensi[],
  tanggal: string,
  sesi: AbsensiSesi,
): T[] => {
  const baris = new Map<string, BarisJamAbsensi>();
  for (const row of absensi) {
    if (row.tanggal === tanggal) baris.set(row.peserta_id, row);
  }
  return urutkanPesertaPerNama(
    peserta.filter(row => Boolean(jamSesi(baris.get(row.id), sesi))),
  );
};

const potongBaris = (pdf: jsPDF, teks: string, lebar: number, maks = 3): string[] => {
  const baris = pdf.splitTextToSize(String(teks ?? '').trim() || '—', lebar) as string[];
  if (baris.length <= maks) return baris;
  const hasil = baris.slice(0, maks);
  hasil[maks - 1] = `${hasil[maks - 1].slice(0, Math.max(0, hasil[maks - 1].length - 1))}…`;
  return hasil;
};

interface SelBaris {
  selKode: string[];
  selNama: string[];
  selLembaga: string[];
  selRuang: string[];
  tinggi: number;
}

const ukurBaris = (
  pdf: jsPDF,
  row: PesertaRow,
  kode: string,
  namaRuang: string,
): SelBaris => {
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  const selKode = potongBaris(pdf, kode, KOLOM[1].w - 4, 1);
  const selNama = potongBaris(pdf, row.nama, KOLOM[2].w - 4, 3);
  const selLembaga = potongBaris(
    pdf,
    [row.lembaga, row.unit].filter(Boolean).join(' · '),
    KOLOM[3].w - 4,
    2,
  );
  const selRuang = potongBaris(pdf, namaRuang, KOLOM[4].w - 4, 2);
  const jumlahBaris = Math.max(selKode.length, selNama.length, selLembaga.length, selRuang.length);
  return {
    selKode,
    selNama,
    selLembaga,
    selRuang,
    tinggi: Math.max(jumlahBaris * BARIS_TINGGI_MM + PADDING_BARIS_MM, TINGGI_MIN_BARIS_MM),
  };
};

const gambarKepalaTabel = (pdf: jsPDF, y: number): number => {
  pdf.setFillColor(...LATAR_KEPALA);
  pdf.rect(MARGIN_MM, y, LEBAR_ISI_MM, TINGGI_KEPALA_TABEL_MM, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.setTextColor(...REDUP);
  for (const kolom of KOLOM) pdf.text(kolom.judul, kolom.x + 2, y + 4.7);
  return y + TINGGI_KEPALA_TABEL_MM + 1;
};

const gambarKop = (
  pdf: jsPDF,
  event: AcaraDaftarHadir,
  tanggal: string,
  sesi: AbsensiSesi,
  jumlahHadir: number,
  tanggalCetak: string,
  lanjutan = false,
): number => {
  let y = MARGIN_MM + 4;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(...REDUP);
  pdf.text(lanjutan ? 'DAFTAR HADIR PESERTA (lanjutan)' : 'DAFTAR HADIR PESERTA', MARGIN_MM, y);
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
  const definisi = ABSENSI_SESI.find(item => item.id === sesi) || ABSENSI_SESI[0];
  pdf.text(
    `${formatTanggalId(tanggal)} · ${definisi.label} (${definisi.jendela} WIB) · ${jumlahHadir} peserta hadir`,
    MARGIN_MM,
    y,
  );
  y += 5;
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

export const namaBerkasDaftarHadirPeserta = (
  eventId: string,
  tanggal: string,
  stempel = Date.now(),
): string =>
  `Daftar_Hadir_Peserta_${String(eventId || 'kegiatan').replace(/[^a-zA-Z0-9]/g, '_')}_${String(tanggal || 'tanggal').replace(/[^a-zA-Z0-9]/g, '_')}_${stempel}.pdf`;

export const buatPdfDaftarHadirPeserta = ({
  event,
  peserta,
  absensi,
  ruang = [],
  kodeByPeserta = new Map<string, string>(),
  tanggal,
  sesi,
  tanggalCetak,
}: OpsiDaftarHadirPesertaPdf): jsPDF => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const cetak = tanggalCetak || todayWibIso();
  const hadir = daftarPesertaHadirSesi(peserta, absensi, tanggal, sesi);

  const barisByPeserta = new Map<string, BarisJamAbsensi>();
  for (const row of absensi) {
    if (row.tanggal === tanggal) barisByPeserta.set(row.peserta_id, row);
  }
  const ruangById = new Map(ruang.map(item => [String(item.id ?? '').trim(), item.nama || '']));

  let y = gambarKop(pdf, event, tanggal, sesi, hadir.length, cetak);
  y = gambarKepalaTabel(pdf, y);

  if (hadir.length === 0) {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(9);
    pdf.setTextColor(...REDUP);
    pdf.text('Belum ada peserta hadir pada sesi ini.', MARGIN_MM + 2, y + 5);
  } else {
    let nomor = 0;
    for (const row of hadir) {
      nomor += 1;
      const kode = kodePesertaAcara(row.id, kodeByPeserta);
      const namaRuang = ruangById.get(String(row.ruang_id ?? '').trim()) || '—';
      const { selKode, selNama, selLembaga, selRuang, tinggi } = ukurBaris(pdf, row, kode, namaRuang);

      if (y + tinggi > BATAS_BAWAH_MM) {
        pdf.addPage();
        y = gambarKop(pdf, event, tanggal, sesi, hadir.length, cetak, true);
        y = gambarKepalaTabel(pdf, y);
      }

      const baris = barisByPeserta.get(row.id);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(...TEKS);
      pdf.text(String(nomor), KOLOM[0].x + 2, y + 4.4);
      pdf.text(selKode, KOLOM[1].x + 2, y + 4.4);
      pdf.text(selNama, KOLOM[2].x + 2, y + 4.4);
      pdf.setTextColor(...REDUP);
      pdf.text(selLembaga, KOLOM[3].x + 2, y + 4.4);
      pdf.text(selRuang, KOLOM[4].x + 2, y + 4.4);

      pdf.setFontSize(7.5);
      pdf.setTextColor(...TEKS);
      ABSENSI_SESI.forEach((item, indeks) => {
        const kolom = KOLOM[5 + indeks];
        if (!kolom) return;
        const jam = jamSesi(baris, item.id) || '—';
        pdf.text(jam, kolom.x + kolom.w / 2, y + 4.4, { align: 'center' });
      });

      pdf.setDrawColor(...GARIS);
      pdf.setLineWidth(0.15);
      pdf.line(MARGIN_MM, y + tinggi, LEBAR_HALAMAN_MM - MARGIN_MM, y + tinggi);
      y += tinggi;
    }
  }

  gambarFooter(pdf, cetak);
  return pdf;
};
