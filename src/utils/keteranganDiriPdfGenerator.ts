import jsPDF from 'jspdf';
import {
  bangunIsianKeteranganDiri,
  namaBerkasKeteranganDiri,
  susunBarisKeteranganDiri,
  type BarisKeteranganDiri,
  type SumberDataKeteranganDiri,
} from './keteranganDiriData';

export interface OpsiKeteranganDiri {
  kepalaSekolah?: string | null;
  kota?: string;
  tanggal?: Date;
}

const LEBAR_HALAMAN = 210;
const X_NOMOR = 18;
const X_LABEL = 24;
const X_SUB = 28;
const X_TITIK_DUA = 94;
const X_NILAI = 100;
const X_KANAN = 195;

const TINGGI_BARIS = 6.1;
const TINGGI_BARIS_LANJUTAN = 5;

const tanggalHuruf = (tanggal: Date): string =>
  tanggal
    .toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    .toUpperCase();

const gambarTitikIsian = (doc: jsPDF, y: number) => {
  doc.setLineDashPattern([0.6, 0.9], 0);
  doc.setDrawColor(120, 120, 120);
  doc.setLineWidth(0.15);
  doc.line(X_NILAI, y + 0.8, X_KANAN, y + 0.8);
  doc.setLineDashPattern([], 0);
};

const tulisBaris = (doc: jsPDF, baris: BarisKeteranganDiri, y: number): number => {
  if (baris.nomor !== undefined) {
    doc.text(`${baris.nomor}.`, X_NOMOR, y, { align: 'right' });
  }

  doc.text(baris.label, baris.sub ? X_SUB : X_LABEL, y);

  if (baris.nilai === undefined) {
    return y + TINGGI_BARIS;
  }

  doc.text(':', X_TITIK_DUA, y);

  if (!baris.nilai) {
    gambarTitikIsian(doc, y);
    return y + TINGGI_BARIS;
  }

  const barisNilai = doc.splitTextToSize(baris.nilai, X_KANAN - X_NILAI) as string[];
  doc.text(barisNilai, X_NILAI, y);
  return y + TINGGI_BARIS + Math.max(0, barisNilai.length - 1) * TINGGI_BARIS_LANJUTAN;
};

const gambarAreaTandaTangan = (
  doc: jsPDF,
  yAwal: number,
  namaKepalaSekolah: string,
  kota: string,
  tanggal: Date,
) => {
  // Kotak foto 3 × 4 (foto belum tersimpan di SiPAKSa).
  doc.setDrawColor(130, 130, 130);
  doc.setLineWidth(0.25);
  doc.rect(20, yAwal, 25, 33);
  doc.setFont('times', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(155, 155, 155);
  doc.text('Foto 3 × 4', 32.5, yAwal + 17, { align: 'center' });

  // Lingkaran putus-putus untuk stempel lembaga asli.
  doc.setLineDashPattern([0.8, 1], 0);
  doc.setDrawColor(165, 165, 165);
  doc.circle(95, yAwal + 16.5, 15);
  doc.setLineDashPattern([], 0);
  doc.setTextColor(170, 170, 170);
  doc.text('Stempel Lembaga', 95, yAwal + 17, { align: 'center' });

  doc.setTextColor(25, 25, 25);
  doc.setFontSize(10);
  let y = yAwal;
  doc.text(`${kota.toUpperCase()}, ${tanggalHuruf(tanggal)}`, X_KANAN, y, { align: 'right' });
  y += 5.5;
  doc.text('Kepala Sekolah,', X_KANAN, y, { align: 'right' });
  y += 20;
  doc.setFont('times', 'bold');
  const barisNama = doc.splitTextToSize(namaKepalaSekolah || '(……………………………………)', 68) as string[];
  doc.text(barisNama, X_KANAN, y, { align: 'right' });
};

/**
 * Cetak formulir "Keterangan Tentang Diri Peserta Didik" ukuran A4.
 * Isian berasal dari baris students D1 (sinkron Hijrah); feld yang belum
 * tersimpan dicetak sebagai garis titik-titik untuk diisi tangan.
 */
export function generateKeteranganDiriPDF(
  sumber?: SumberDataKeteranganDiri | null,
  opsi: OpsiKeteranganDiri = {},
) {
  const data = bangunIsianKeteranganDiri(sumber);
  const baris = susunBarisKeteranganDiri(data);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('times', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(20, 20, 20);
  doc.text('KETERANGAN TENTANG DIRI PESERTA DIDIK', LEBAR_HALAMAN / 2, 20, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 30, 30);

  let y = 34;
  for (const satu of baris) {
    y = tulisBaris(doc, satu, y);
  }

  const yTandaTangan = Math.max(y + 12, 218);
  gambarAreaTandaTangan(
    doc,
    yTandaTangan,
    String(opsi.kepalaSekolah ?? '').trim(),
    String(opsi.kota ?? 'Pangkalpinang').trim() || 'Pangkalpinang',
    opsi.tanggal ?? new Date(),
  );

  doc.save(namaBerkasKeteranganDiri(data.nama));
  return doc;
}
