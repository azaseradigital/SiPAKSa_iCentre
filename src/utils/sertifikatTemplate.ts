/**
 * Skema template sertifikat kegiatan (A4 landscape, bidang 277 × 190 mm).
 * Dipakai bersama oleh pratinjau DOM dan ekspor PDF vektor supaya hasil layar
 * dan hasil cetak berasal dari data yang sama. Satuan semua geometri: mm.
 */
import { formatRentangTanggal, formatTanggalPendek, SERTIFIKAT_JENIS_LABEL } from './kegiatanPanitia.ts';
import type { GambarTtdSertifikat, KegiatanRow, SertifikatRow } from '../types/kegiatanPanitia';

export type { GambarTtdSertifikat };

export const HALAMAN_LEBAR_MM = 297;
export const HALAMAN_TINGGI_MM = 210;
export const HALAMAN_MARGIN_MM = 10;
export const BIDANG_LEBAR_MM = HALAMAN_LEBAR_MM - HALAMAN_MARGIN_MM * 2;
export const BIDANG_TINGGI_MM = HALAMAN_TINGGI_MM - HALAMAN_MARGIN_MM * 2;

export type SertifikatFont =
  | 'sans'
  | 'serif'
  | 'script'
  | 'display'
  | 'garamond'
  | 'lora';
export type RataTeks = 'kiri' | 'tengah' | 'kanan';
export type MotifSertifikat =
  | 'bintang'
  | 'lengkung'
  | 'arabesque'
  | 'pola-bintang'
  | 'pola-bintang-besar'
  | 'sudut'
  | 'sudut-hias';

export interface ZonaTandaTangan {
  x: number;
  y: number;
  w: number;
  h: number;
  jarak?: number;
  warnaNama?: string;
  /** Warna tanggal & jabatan; bawaan abu-kebiruan gelap. */
  warnaTeks?: string;
  /** Warna jabatan; bawaan mengikuti warna tanggal. */
  warnaJabatan?: string;
  /** Warna garis nama; bawaan abu-abu terang. */
  warnaGaris?: string;
  /** Font blok tanda tangan; bawaan sans. */
  font?: SertifikatFont;
  /** Jarak vertikal dari tepi atas zona, menimpa bawaan. */
  tataLetak?: Partial<{ tanggal: number; jabatan: number; garis: number; nama: number }>;
  /** Ukuran teks blok tanda tangan dalam poin, menimpa bawaan. */
  ukuran?: Partial<{ tanggal: number; jabatan: number; nama: number }>;
}

export interface PenandaTangan {
  jabatan: string;
  nama: string;
}

export interface RedaksiSertifikat {
  pembuka: string;
  /** Paragraf kegiatan; boleh memuat token {{acara}}, {{tanggal_acara}}, {{lokasi}}. */
  kegiatan: string;
  penutup: string;
}

const REDAKSI_KEGIATAN_LAMA = 'Dalam kegiatan Pelatihan {{acara}} yang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal {{tanggal_acara}}, bertempat di {{lokasi}}.';
const REDAKSI_KEGIATAN_BARIS_DUA = 'Dalam kegiatan Pelatihan {{acara}} yang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal {{tanggal_acara}},\nbertempat di {{lokasi}}.';

export const REDAKSI_BAWAAN: RedaksiSertifikat = {
  pembuka: 'Diberikan kepada',
  kegiatan: 'Dalam kegiatan Pelatihan {{acara}}\nyang diselenggarakan oleh Ponpes Islamic Centre At-Tauhid Bangka Belitung pada tanggal {{tanggal_acara}},\nbertempat di {{lokasi}}.',
  penutup: 'Semoga ilmu dan keterampilan yang diperoleh dapat memberikan manfaat serta menjadi bekal dalam meningkatkan kompetensi dan profesionalitas dalam menjalankan tugas dan tanggung jawab.',
};

interface LapisanDasar {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity?: number;
}

export interface LapisanKotak extends LapisanDasar {
  tipe: 'kotak';
  isi?: string;
  garis?: string;
  tebal?: number;
  radius?: number;
}

export interface LapisanGaris {
  tipe: 'garis';
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  warna: string;
  tebal?: number;
  putus?: boolean;
  opacity?: number;
}

export interface LapisanTeks extends LapisanDasar {
  tipe: 'teks';
  isi: string;
  ukuran: number;
  warna: string;
  font: SertifikatFont;
  tebal?: boolean;
  miring?: boolean;
  rata?: RataTeks;
  spasi?: number;
  baris?: number;
  /** Tampilkan teks dalam huruf besar, mis. nama pada plat. */
  hurufBesar?: boolean;
  /** Teks satu baris dipusatkan vertikal di dalam kotaknya (plat nama, pita jenis). */
  tengahVertikal?: boolean;
}

export interface LapisanGambar extends LapisanDasar {
  tipe: 'gambar';
  sumber: 'logo';
}

export interface LapisanMotif extends LapisanDasar {
  tipe: 'motif';
  motif: MotifSertifikat;
  warna: string;
  /** Ketebalan garis motif dalam mm; bawaan 0.35. */
  tebal?: number;
}

export type GerakJalur =
  | { op: 'm' | 'l'; koord: [number, number] }
  | { op: 'c'; koord: [number, number, number, number, number, number] }
  | { op: 'q'; koord: [number, number, number, number] }
  | { op: 'z'; koord: [] };

/** Jalur SVG bebas (mm, absolut) untuk dekorasi berupa lengkung/titik organik. */
export interface LapisanJalur {
  tipe: 'jalur';
  id: string;
  gerak: GerakJalur[];
  isi?: string;
  /** Gradasi linear diagonal dari kiri-atas ke kanan-bawah. */
  gradasi?: { dari: string; ke: string };
  garis?: string;
  tebal?: number;
  opacity?: number;
}

export interface LapisanPoligon {
  tipe: 'poligon';
  id: string;
  titik: { x: number; y: number }[];
  isi?: string;
  garis?: string;
  tebal?: number;
  opacity?: number;
}

export type LapisanSertifikat =
  | LapisanKotak
  | LapisanGaris
  | LapisanTeks
  | LapisanGambar
  | LapisanMotif
  | LapisanJalur
  | LapisanPoligon;

export interface BlokHeaderSertifikat {
  /** id lapisan kotak yang menjadi blok warna header. */
  kotakId: string;
  /** Teks di atas blok; warna gelap dipakai saat blok berwarna terang. */
  teks: { id: string; gelap: string }[];
}

export interface BingkaiSertifikat {
  /** id lapisan kotak garis luar. */
  luarId: string;
  /** id lapisan kotak garis dalam, bila ada. */
  dalamId?: string;
}

export interface OrnamenSertifikat {
  /** id lapisan motif dekoratif (watermark, arabesque, lengkung, kerawang). */
  motifIds: string[];
}

export interface SertifikatTemplate {
  id: string;
  nama: string;
  deskripsi: string;
  latar: string;
  /** Gradasi latar vertikal; latar tetap dipakai sebagai warna dasar/cadangan. */
  latarGradasi?: { dari: string; ke: string };
  lapisan: LapisanSertifikat[];
  tandaTangan: ZonaTandaTangan;
  header?: BlokHeaderSertifikat;
  bingkai?: BingkaiSertifikat;
  ornamen?: OrnamenSertifikat;
}

export type KetebalanBingkai = 'tipis' | 'sedang' | 'tebal';
export type KepekatanOrnamen = 'halus' | 'sedang' | 'tegas';

export interface PengaturanBingkai {
  tampil: boolean;
  /** Warna garis; kosong berarti warna bawaan template. */
  warna: string;
  tebal: KetebalanBingkai;
  /** Sudut membulat mengikuti template; dimatikan berarti sudut tegak. */
  membulat: boolean;
}

export interface PengaturanOrnamen {
  tampil: boolean;
  /** Warna motif; kosong berarti warna bawaan template. */
  warna: string;
  kepekatan: KepekatanOrnamen;
}

export interface PengaturanTempatTanggal {
  /** Kota/tempat pada baris tanggal tanda tangan; kosong berarti "At-Tauhid". */
  tempat: string;
  /** Tanggal pelaksanaan ISO `YYYY-MM-DD`; kosong berarti mengikuti tanggal terbit sertifikat. */
  tanggal: string;
}

export interface TampilanSertifikat {
  bingkai: PengaturanBingkai;
  ornamen: PengaturanOrnamen;
  tempatTanggal: PengaturanTempatTanggal;
}

export const TEMPAT_TANDA_TANGAN_BAWAAN = 'At-Tauhid';

export const TAMPILAN_BAWAAN: TampilanSertifikat = {
  bingkai: { tampil: true, warna: '', tebal: 'sedang', membulat: true },
  ornamen: { tampil: true, warna: '', kepekatan: 'sedang' },
  tempatTanggal: { tempat: '', tanggal: '' },
};

const POLA_TANGGAL_ISO = /^\d{4}-\d{2}-\d{2}$/;

export function tanggalIsoSah(nilai: string): boolean {
  if (!POLA_TANGGAL_ISO.test(nilai)) return false;
  const [tahun, bulan, hari] = nilai.split('-').map(Number);
  const cek = new Date(Date.UTC(tahun, bulan - 1, hari));
  return cek.getUTCFullYear() === tahun
    && cek.getUTCMonth() === bulan - 1
    && cek.getUTCDate() === hari;
}

/** Baris tanggal di blok tanda tangan, mis. "At-Tauhid, 9 Des 2026". */
export function labelTempatTanggal(
  data: SertifikatData,
  pengaturan?: Partial<PengaturanTempatTanggal>,
): string {
  const tempat = pengaturan?.tempat?.trim() || TEMPAT_TANDA_TANGAN_BAWAAN;
  const tanggal = pengaturan?.tanggal
    ? formatTanggalPendek(pengaturan.tanggal)
    : data.tanggal;
  return `${tempat}, ${tanggal}`;
}

const FAKTOR_TEBAL_BINGKAI: Record<KetebalanBingkai, number> = {
  tipis: 0.6,
  sedang: 1,
  tebal: 1.6,
};

const FAKTOR_KEPEKATAN_ORNAMEN: Record<KepekatanOrnamen, number> = {
  halus: 0.6,
  sedang: 1,
  tegas: 1.5,
};

const bulatkanDuaDesimal = (nilai: number) => Math.round(nilai * 100) / 100;

export interface SertifikatData {
  nama: string;
  acara: string;
  jenis: string;
  nomor: string;
  tanggal: string;
  tanggalAcara: string;
  lokasi: string;
  ketua: string;
  penandaTangan: PenandaTangan[];
  redaksiPembuka: string;
  redaksiKegiatan: string;
  redaksiPenutup: string;
}

type KolomToken =
  | 'nama'
  | 'acara'
  | 'jenis'
  | 'nomor'
  | 'tanggal'
  | 'tanggalAcara'
  | 'lokasi'
  | 'ketua'
  | 'redaksiPembuka'
  | 'redaksiKegiatan'
  | 'redaksiPenutup';

const TOKEN: Record<string, KolomToken> = {
  nama: 'nama',
  acara: 'acara',
  jenis: 'jenis',
  nomor: 'nomor',
  tanggal: 'tanggal',
  tanggal_acara: 'tanggalAcara',
  lokasi: 'lokasi',
  ketua: 'ketua',
  redaksi_pembuka: 'redaksiPembuka',
  redaksi_kegiatan: 'redaksiKegiatan',
  redaksi_penutup: 'redaksiPenutup',
};

const gantiToken = (teks: string, data: SertifikatData): string => (
  teks.replace(/\{\{\s*(\w+)\s*\}\}/g, (_utuh, kunci: string) => {
    const field = TOKEN[kunci];
    return field ? data[field] : '';
  })
);

/**
 * Dua lintasan: paragraf redaksi boleh memuat token acara, tanggal, dan lokasi
 * yang baru terlihat setelah token redaksi sendiri diganti.
 */
export function isiToken(teks: string, data: SertifikatData): string {
  return gantiToken(gantiToken(teks, data), data);
}

export function buatDataSertifikat(
  event: KegiatanRow,
  item: Pick<SertifikatRow, 'nama' | 'jenis' | 'nomor' | 'tanggal_terbit'>,
  penandaTangan?: PenandaTangan[],
  redaksi?: Partial<RedaksiSertifikat>,
): SertifikatData {
  const daftar = (penandaTangan ?? [])
    .filter(baris => baris.nama.trim())
    .slice(0, 2);
  const penanda = daftar.length > 0
    ? daftar
    : [{ jabatan: 'Ketua Pelaksana', nama: event.ketua_nama || '........................' }];
  const kata = { ...REDAKSI_BAWAAN, ...(redaksi ?? {}) };
  return {
    nama: item.nama || 'Nama Penerima',
    acara: event.nama || 'Nama Acara',
    jenis: (SERTIFIKAT_JENIS_LABEL[item.jenis] ?? 'Peserta').toUpperCase(),
    nomor: item.nomor || '—',
    tanggal: item.tanggal_terbit ? formatTanggalPendek(item.tanggal_terbit) : '—',
    tanggalAcara: formatRentangTanggal(event.tanggal_mulai, event.tanggal_selesai),
    lokasi: event.lokasi?.trim() || 'Ponpes Islamic Centre At-Tauhid Bangka Belitung',
    ketua: penanda[0].nama,
    penandaTangan: penanda.map(baris => ({ jabatan: baris.jabatan.trim(), nama: baris.nama.trim() })),
    redaksiPembuka: kata.pembuka.trim() || REDAKSI_BAWAAN.pembuka,
    redaksiKegiatan: kata.kegiatan.trim() || REDAKSI_BAWAAN.kegiatan,
    redaksiPenutup: kata.penutup.trim() || REDAKSI_BAWAAN.penutup,
  };
}

// Lebar karakter Times (em) untuk ASCII 32–126. PDF memetakan font nama ke
// Times, jadi ukuran huruf dihitung dari metrik Times agar pasti muat satu baris.
const LEBAR_KARAKTER_TIMES_BOLD = [
  0.25, 0.33, 0.55, 0.5, 0.5, 1, 0.83, 0.28, 0.33, 0.33, 0.5, 0.57, 0.25, 0.33, 0.25, 0.28,
  0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.33, 0.33, 0.57, 0.57, 0.57, 0.5,
  0.93, 0.72, 0.66, 0.72, 0.72, 0.66, 0.61, 0.78, 0.78, 0.39, 0.5, 0.78, 0.66, 0.94, 0.72, 0.78,
  0.61, 0.78, 0.72, 0.55, 0.66, 0.72, 0.72, 1, 0.72, 0.72, 0.66, 0.33, 0.28, 0.33, 0.58, 0.5,
  0.33, 0.5, 0.55, 0.44, 0.55, 0.44, 0.33, 0.5, 0.55, 0.28, 0.33, 0.55, 0.28, 0.83, 0.55, 0.5,
  0.55, 0.55, 0.44, 0.39, 0.33, 0.55, 0.5, 0.72, 0.5, 0.5, 0.44, 0.39, 0.22, 0.39, 0.52,
];
const LEBAR_KARAKTER_TIMES_BOLD_MIRING = [
  0.25, 0.39, 0.55, 0.5, 0.5, 0.83, 0.78, 0.28, 0.33, 0.33, 0.5, 0.57, 0.25, 0.33, 0.25, 0.28,
  0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.33, 0.33, 0.57, 0.57, 0.57, 0.5,
  0.83, 0.66, 0.66, 0.66, 0.72, 0.66, 0.66, 0.72, 0.78, 0.39, 0.5, 0.66, 0.61, 0.89, 0.72, 0.72,
  0.61, 0.72, 0.66, 0.55, 0.61, 0.72, 0.66, 0.89, 0.66, 0.61, 0.61, 0.33, 0.28, 0.33, 0.57, 0.5,
  0.33, 0.5, 0.5, 0.44, 0.5, 0.44, 0.33, 0.5, 0.55, 0.28, 0.28, 0.5, 0.28, 0.78, 0.55, 0.5,
  0.5, 0.5, 0.39, 0.39, 0.28, 0.55, 0.44, 0.66, 0.5, 0.44, 0.39, 0.35, 0.22, 0.35, 0.57,
];
// Font CSS nama lebih lebar dari Times (Georgia untuk script, Helvetica untuk sans).
const FAKTOR_LEBAR_FONT_NAMA: Partial<Record<SertifikatFont, number>> = {
  script: 1.25,
  sans: 1.08,
};
const LEBAR_CADANGAN_KARAKTER = 0.75;
const TEPI_AMAN_NAMA_MM = 2;

function lebarTeksNamaPerPt(lapisan: LapisanTeks, teks: string): number {
  const tabel = lapisan.font === 'script'
    ? LEBAR_KARAKTER_TIMES_BOLD_MIRING
    : LEBAR_KARAKTER_TIMES_BOLD;
  const faktor = FAKTOR_LEBAR_FONT_NAMA[lapisan.font] ?? 1;
  let lebarEm = 0;
  for (const karakter of teks) {
    const indeks = karakter.charCodeAt(0) - 32;
    lebarEm += indeks >= 0 && indeks < tabel.length ? tabel[indeks] : LEBAR_CADANGAN_KARAKTER;
  }
  return lebarEm * faktor * PT_KE_MM;
}

/**
 * Ukuran efektif satu lapisan teks. Nama penerima disusutkan agar nama dan
 * gelarnya tetap muat dalam satu baris di lebar lapisan; lapisan lain tetap.
 */
export function ukuranLapisanTeks(lapisan: LapisanTeks, data: SertifikatData): number {
  if (lapisan.id !== 'nama') return lapisan.ukuran;
  const isi = isiToken(lapisan.isi, data);
  const teks = lapisan.hurufBesar ? isi.toUpperCase() : isi;
  if (!teks.trim()) return lapisan.ukuran;
  const lebarPerPt = lebarTeksNamaPerPt(lapisan, teks);
  if (lebarPerPt <= 0) return lapisan.ukuran;
  const lebarTersedia = Math.max(1, lapisan.w - TEPI_AMAN_NAMA_MM);
  const lebarSpasi = [...teks].length * (lapisan.spasi ?? 0);
  const ukuranMaks = (lebarTersedia - lebarSpasi) / lebarPerPt;
  if (ukuranMaks >= lapisan.ukuran) return lapisan.ukuran;
  return Math.max(4, Math.floor(ukuranMaks * 10) / 10);
}

export interface KolomTandaTangan {
  x: number;
  w: number;
  cx: number;
}

export function kolomTandaTangan(zona: ZonaTandaTangan, jumlah: number): KolomTandaTangan[] {
  const n = Math.min(Math.max(Math.round(jumlah), 1), 2);
  const jarak = zona.jarak ?? 4;
  const w = (zona.w - jarak) / 2;
  const kanan = { x: zona.x + w + jarak, w, cx: zona.x + w + jarak + w / 2 };
  // Satu penanda tangan memakai slot kanan agar segel tengah tetap terlihat.
  if (n === 1) return [kanan];
  return [
    { x: zona.x, w, cx: zona.x + w / 2 },
    kanan,
  ];
}

/** Titik tengah tanggal tanda tangan: tengah halaman untuk dua orang, mengikuti kolom untuk satu orang. */
export function pusatTanggalTandaTangan(zona: ZonaTandaTangan, kolom: KolomTandaTangan[]): number {
  return kolom.length === 1 ? kolom[0].cx : zona.x + zona.w / 2;
}

/** Jarak vertikal dari tepi atas zona tanda tangan, dalam mm. */
export const TATA_LETAK_TANDA_TANGAN = {
  tanggal: 0,
  jabatan: 6,
  garis: 28,
  nama: 30,
} as const;

/** Ukuran teks blok tanda tangan, dalam poin. */
export const UKURAN_TEKS_TANDA_TANGAN = {
  tanggal: 9.5,
  jabatan: 9.5,
  nama: 11,
} as const;

export function tataLetakTandaTangan(
  zona: ZonaTandaTangan,
): { tanggal: number; jabatan: number; garis: number; nama: number } {
  return { ...TATA_LETAK_TANDA_TANGAN, ...(zona.tataLetak ?? {}) };
}

export function ukuranTeksTandaTangan(
  zona: ZonaTandaTangan,
): { tanggal: number; jabatan: number; nama: number } {
  return { ...UKURAN_TEKS_TANDA_TANGAN, ...(zona.ukuran ?? {}) };
}

const POLA_HEKS = /^#[0-9a-fA-F]{6}$/;

export function normalisasiWarnaHeks(warna: string): string {
  const bersih = warna.trim();
  return POLA_HEKS.test(bersih) ? bersih.toLowerCase() : '';
}

const kanalLinier = (nilai: number): number => {
  const rasio = nilai / 255;
  return rasio <= 0.04045 ? rasio / 12.92 : ((rasio + 0.055) / 1.055) ** 2.4;
};

/** Luminansi relatif WCAG (0 = hitam, 1 = putih), dibulatkan 4 desimal. */
export function luminansiWarna(hex: string): number {
  const warna = normalisasiWarnaHeks(hex);
  if (!warna) return 0;
  const r = parseInt(warna.slice(1, 3), 16);
  const g = parseInt(warna.slice(3, 5), 16);
  const b = parseInt(warna.slice(5, 7), 16);
  const nilai = 0.2126 * kanalLinier(r) + 0.7152 * kanalLinier(g) + 0.0722 * kanalLinier(b);
  return Math.round(nilai * 10000) / 10000;
}

/** Blok header dianggap terang bila teks putih di atasnya tidak lagi terbaca. */
export function blokHeaderTerang(hex: string): boolean {
  return luminansiWarna(hex) >= 0.3;
}

export function warnaBlokHeaderBawaan(template: SertifikatTemplate): string {
  if (!template.header) return '';
  const kotak = template.lapisan.find(
    lapisan => lapisan.tipe === 'kotak' && lapisan.id === template.header?.kotakId,
  );
  return kotak?.tipe === 'kotak' ? kotak.isi ?? '' : '';
}

/**
 * Salinan template dengan warna blok header diganti. Warna kosong/tidak sah
 * mengembalikan template apa adanya; blok terang ikut mengganti teks header
 * ke warna gelap agar tetap kontras.
 */
export function terapkanWarnaBlokHeader(template: SertifikatTemplate, warna?: string): SertifikatTemplate {
  const blok = template.header;
  const warnaSah = warna ? normalisasiWarnaHeks(warna) : '';
  if (!blok || !warnaSah) return template;
  const terang = blokHeaderTerang(warnaSah);
  const teksGelap = new Map(blok.teks.map(item => [item.id, item.gelap]));
  return {
    ...template,
    lapisan: template.lapisan.map(lapisan => {
      if (lapisan.tipe === 'kotak' && lapisan.id === blok.kotakId) {
        return { ...lapisan, isi: warnaSah };
      }
      if (terang && lapisan.tipe === 'teks' && teksGelap.has(lapisan.id)) {
        return { ...lapisan, warna: teksGelap.get(lapisan.id) ?? lapisan.warna };
      }
      return lapisan;
    }),
  };
}

export function warnaBingkaiBawaan(template: SertifikatTemplate): string {
  if (!template.bingkai) return '';
  const lapisan = template.lapisan.find(item => item.id === template.bingkai?.luarId);
  return lapisan?.tipe === 'kotak' ? lapisan.garis ?? '' : '';
}

export function warnaOrnamenBawaan(template: SertifikatTemplate): string {
  const id = template.ornamen?.motifIds[0];
  if (!id) return '';
  const lapisan = template.lapisan.find(item => item.id === id);
  if (lapisan?.tipe === 'motif') return lapisan.warna;
  if (lapisan?.tipe === 'jalur') return lapisan.garis ?? '';
  if (lapisan?.tipe === 'poligon') return lapisan.isi ?? '';
  if (lapisan?.tipe === 'garis') return lapisan.warna;
  return '';
}

/**
 * Salinan template dengan pengaturan bingkai dan ornamen diterapkan. Lapisan
 * bingkai/ornamen yang disembunyikan dibuang; warna kosong memakai warna
 * bawaan template. Kerapatan dan ketebalan diubah relatif agar hierarki desain
 * tiap template tetap terjaga.
 */
export function terapkanTampilanSertifikat(
  template: SertifikatTemplate,
  tampilan: TampilanSertifikat = TAMPILAN_BAWAAN,
): SertifikatTemplate {
  const idBingkai = new Set([template.bingkai?.luarId, template.bingkai?.dalamId].filter(Boolean));
  const idOrnamen = new Set(template.ornamen?.motifIds ?? []);
  if (idBingkai.size === 0 && idOrnamen.size === 0) return template;

  const warnaBingkai = normalisasiWarnaHeks(tampilan.bingkai.warna);
  const faktorTebal = FAKTOR_TEBAL_BINGKAI[tampilan.bingkai.tebal] ?? 1;
  const warnaOrnamen = normalisasiWarnaHeks(tampilan.ornamen.warna);
  const faktorKepekatan = FAKTOR_KEPEKATAN_ORNAMEN[tampilan.ornamen.kepekatan] ?? 1;

  return {
    ...template,
    lapisan: template.lapisan.flatMap(lapisan => {
      if (idBingkai.has(lapisan.id)) {
        if (!tampilan.bingkai.tampil) return [];
        if (lapisan.tipe !== 'kotak') return [lapisan];
        return [{
          ...lapisan,
          garis: warnaBingkai || lapisan.garis,
          tebal: bulatkanDuaDesimal((lapisan.tebal ?? 0.4) * faktorTebal),
          radius: tampilan.bingkai.membulat ? lapisan.radius : 0,
        }];
      }
      if (idOrnamen.has(lapisan.id)) {
        if (!tampilan.ornamen.tampil) return [];
        const opacity = Math.min(
          1,
          bulatkanDuaDesimal((lapisan.opacity ?? 1) * faktorKepekatan),
        );
        if (lapisan.tipe === 'motif') {
          return [{
            ...lapisan,
            warna: warnaOrnamen || lapisan.warna,
            opacity,
          }];
        }
        if (lapisan.tipe === 'jalur') {
          return [{ ...lapisan, garis: warnaOrnamen || lapisan.garis, opacity }];
        }
        if (lapisan.tipe === 'poligon') {
          return [{ ...lapisan, isi: warnaOrnamen || lapisan.isi, opacity }];
        }
        if (lapisan.tipe === 'garis') {
          return [{ ...lapisan, warna: warnaOrnamen || lapisan.warna, opacity }];
        }
        return [lapisan];
      }
      return [lapisan];
    }),
  };
}

export const PERAN_FONT_SERTIFIKAT = [
  { id: 'nama', label: 'Nama penerima', min: 26, max: 38 },
  { id: 'keterangan', label: 'Teks redaksi', min: 8, max: 10.5 },
  { id: 'jenis', label: 'Jenis sertifikat', min: 8, max: 16 },
] as const;

export type PeranFontSertifikat = (typeof PERAN_FONT_SERTIFIKAT)[number]['id'];
export type UkuranFontSertifikat = Partial<Record<PeranFontSertifikat, number>>;
export type UkuranFontEfektif = Record<PeranFontSertifikat, number>;

const PT_KE_MM = 25.4 / 72;
const BARIS_REDAKSI = 1.35;
const KAPASITAS_BARIS_REDAKSI = 3;
const JARAK_ANTAR_REDAKSI = 1.8;
const TINGGI_BARIS_TEKS = 1.3;
const BATAS_BAWAH_BLOK_MM = 178;

const UKURAN_CADANGAN: UkuranFontEfektif = {
  nama: 33,
  keterangan: 9.5,
  jenis: 12,
};

const bulatkan02 = (nilai: number) => Math.round(nilai * 100) / 100;

function ukuranLapisan(template: SertifikatTemplate, id: string): number | null {
  const lapisan = template.lapisan.find(item => item.id === id);
  return lapisan?.tipe === 'teks' ? lapisan.ukuran : null;
}

export function ukuranFontBawaan(template: SertifikatTemplate): UkuranFontEfektif {
  const hasil = { ...UKURAN_CADANGAN };
  for (const peran of PERAN_FONT_SERTIFIKAT) {
    const ukuran = ukuranLapisan(template, peran.id);
    if (ukuran !== null) hasil[peran.id] = ukuran;
  }
  return hasil;
}

export function ukuranFontEfektif(
  template: SertifikatTemplate,
  kustom?: UkuranFontSertifikat | null,
): UkuranFontEfektif {
  return { ...ukuranFontBawaan(template), ...(kustom ?? {}) };
}

/** Hanya simpan nilai yang berbeda dari bawaan template, sudah dijepit ke rentang aman. */
export function normalisasiUkuranFont(
  template: SertifikatTemplate,
  input?: UkuranFontSertifikat | null,
): UkuranFontSertifikat {
  const bawaan = ukuranFontBawaan(template);
  // Peran "keterangan" juga mengatur penutup; pertahankan nilai yang berbeda
  // dari salah satu paragraf agar keduanya bisa diseragamkan.
  const penutup = ukuranLapisan(template, 'penutup');
  const hasil: UkuranFontSertifikat = {};
  for (const peran of PERAN_FONT_SERTIFIKAT) {
    const mentah = input?.[peran.id];
    if (typeof mentah !== 'number' || !Number.isFinite(mentah)) continue;
    const nilai = Math.min(peran.max, Math.max(peran.min, Math.round(mentah * 2) / 2));
    const samaKeterangan = peran.id === 'keterangan' && penutup !== null
      ? Math.abs(nilai - penutup) <= 0.01
      : true;
    if (!samaKeterangan || Math.abs(nilai - bawaan[peran.id]) > 0.01) hasil[peran.id] = nilai;
  }
  return hasil;
}

const tinggiRedaksi = (pt: number): number => (
  bulatkan02(KAPASITAS_BARIS_REDAKSI * pt * PT_KE_MM * BARIS_REDAKSI + 0.7)
);

/**
 * Terapkan ukuran font pilihan acara. Tinggi paragraf redaksi diskalakan dari
 * tata letak template (bukan asumsi jumlah baris), penutup mengikuti jarak
 * aslinya, lalu pemisah, segel, dan tanda tangan digeser — dibatasi agar
 * tanda tangan tetap di dalam bidang cetak.
 */
export function terapkanUkuranFont(
  template: SertifikatTemplate,
  kustom?: UkuranFontSertifikat | null,
): SertifikatTemplate {
  const bersih = normalisasiUkuranFont(template, kustom);
  if (Object.keys(bersih).length === 0) return template;
  const bawaan = ukuranFontBawaan(template);
  const ukuran = { ...bawaan, ...bersih };
  const keterangan = template.lapisan.find(item => item.id === 'keterangan');
  const penutup = template.lapisan.find(item => item.id === 'penutup');
  const ubahRedaksi = 'keterangan' in bersih
    && keterangan?.tipe === 'teks'
    && penutup?.tipe === 'teks';

  let tinggiKeterangan = 0;
  let tinggiPenutup = 0;
  let penutupY = 0;
  let turunRedaksi = 0;
  if (ubahRedaksi && keterangan?.tipe === 'teks' && penutup?.tipe === 'teks') {
    const skala = ukuran.keterangan / bawaan.keterangan;
    tinggiKeterangan = bulatkan02(keterangan.h * skala);
    tinggiPenutup = bulatkan02(penutup.h * skala);
    const jarak = Math.max(0, bulatkan02(penutup.y - (keterangan.y + keterangan.h)));
    penutupY = bulatkan02(keterangan.y + tinggiKeterangan + jarak);
    turunRedaksi = bulatkan02((penutupY + tinggiPenutup) - (penutup.y + penutup.h));
  }

  const zona = template.tandaTangan;
  const sisaBawah = Math.max(0, BATAS_BAWAH_BLOK_MM - (zona.y + zona.h));
  const batasAtas = ubahRedaksi
    ? Math.max(Math.min(0, penutupY + tinggiPenutup + 2 - zona.y), -zona.y + 4)
    : 0;
  const delta = bulatkan02(Math.min(Math.max(turunRedaksi, batasAtas), sisaBawah));

  const lapisan = template.lapisan.map(item => {
    if (item.tipe === 'teks' && item.id === 'keterangan' && ubahRedaksi) {
      return {
        ...item,
        ukuran: ukuran.keterangan,
        baris: item.baris ?? BARIS_REDAKSI,
        h: tinggiKeterangan,
      };
    }
    if (item.tipe === 'teks' && item.id === 'penutup' && ubahRedaksi) {
      return {
        ...item,
        ukuran: ukuran.keterangan,
        baris: item.baris ?? BARIS_REDAKSI,
        h: tinggiPenutup,
        y: penutupY,
      };
    }
    if (item.tipe === 'teks' && item.id === 'jenis') {
      const pt = ukuran.jenis;
      return {
        ...item,
        ukuran: pt,
        h: item.tengahVertikal
          ? item.h
          : bulatkan02(Math.max(6, pt * PT_KE_MM * TINGGI_BARIS_TEKS)),
      };
    }
    if (item.tipe === 'teks' && item.id === 'nama') {
      const pt = ukuran.nama;
      return {
        ...item,
        ukuran: pt,
        h: item.tengahVertikal
          ? item.h
          : bulatkan02(Math.max(6, pt * PT_KE_MM * TINGGI_BARIS_TEKS)),
      };
    }
    if (item.tipe === 'garis' && item.id === 'pemisah') {
      return { ...item, y1: bulatkan02(item.y1 + delta), y2: bulatkan02(item.y2 + delta) };
    }
    if ((item.tipe === 'kotak' && item.id === 'segel')
      || (item.tipe === 'motif' && item.id === 'segel-bintang')) {
      return { ...item, y: bulatkan02(item.y + delta) };
    }
    return item;
  });

  return {
    ...template,
    lapisan,
    tandaTangan: delta !== 0 ? { ...zona, y: bulatkan02(zona.y + delta) } : zona,
  };
}

// ─── Gambar tanda tangan & stempel ──────────────────────────────────────────

export const MAKS_GAMBAR_TTD_SERTIFIKAT = 500_000;

export const GAMBAR_TTD_KOSONG: GambarTtdSertifikat = {
  tandaTangan: [null, null],
  stempel: null,
};

const bersihkanGambar = (nilai: unknown): string | null => {
  if (typeof nilai !== 'string') return null;
  const teks = nilai.trim();
  return teks ? teks : null;
};

export function normalisasiGambarTtd(
  input?: Partial<GambarTtdSertifikat> | null,
): GambarTtdSertifikat {
  const daftar = Array.isArray(input?.tandaTangan) ? input.tandaTangan : [];
  return {
    tandaTangan: [bersihkanGambar(daftar[0]), bersihkanGambar(daftar[1])],
    stempel: bersihkanGambar(input?.stempel),
  };
}

/** Layer placeholder segel pada template (kotak + motif bintangnya). */
export function idSegelSertifikat(id: string): boolean {
  return id === 'segel' || id === 'segel-bintang';
}

export interface KotakGambarSertifikat {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Area segel bawaan template (mm dari pojok kiri atas bidang); null bila tidak ada. */
export function kotakSegelSertifikat(template: SertifikatTemplate): KotakGambarSertifikat | null {
  let kiri = Infinity;
  let atas = Infinity;
  let kanan = -Infinity;
  let bawah = -Infinity;
  for (const lapisan of template.lapisan) {
    if (lapisan.tipe !== 'kotak' && lapisan.tipe !== 'motif') continue;
    if (!idSegelSertifikat(lapisan.id)) continue;
    kiri = Math.min(kiri, lapisan.x);
    atas = Math.min(atas, lapisan.y);
    kanan = Math.max(kanan, lapisan.x + lapisan.w);
    bawah = Math.max(bawah, lapisan.y + lapisan.h);
  }
  if (!Number.isFinite(kiri)) return null;
  return { x: kiri, y: atas, w: kanan - kiri, h: bawah - atas };
}

/**
 * Area gambar tanda tangan di satu kolom: di atas garis nama, di bawah jabatan.
 * Tinggi dibatasi agar tidak menabrak teks jabatan maupun garis.
 */
export function kotakTandaTanganSertifikat(
  zona: ZonaTandaTangan,
  kolom: KolomTandaTangan,
): KotakGambarSertifikat {
  const tata = tataLetakTandaTangan(zona);
  const ukuran = ukuranTeksTandaTangan(zona);
  const tinggiJabatan = ukuran.jabatan * PT_KE_MM * 1.2;
  const atas = tata.jabatan + tinggiJabatan + 0.6;
  const batas = tata.garis - 1;
  const h = Math.max(0.8, Math.min(14, batas - atas));
  const w = Math.max(18, Math.min(kolom.w * 0.7, 48));
  return {
    x: bulatkan02(kolom.cx - w / 2),
    y: bulatkan02(zona.y + batas - h),
    w: bulatkan02(w),
    h: bulatkan02(h),
  };
}

/** Ukuran sisi kotak gambar stempel pada sertifikat (mm). */
export const UKURAN_STEMPEL_MM = 30;

/** Geseran tepi kanan stempel ke kiri dari titik tengah kolom tanda tangan (mm). */
export const GESER_KIRI_STEMPEL_MM = 4;

/**
 * Stempel 30 mm ditempel di atas tanda tangan penanda pertama: tepi kanannya
 * sedikit ke kiri dari titik tengah kolom dan tepi bawahnya sejajar garis nama,
 * sehingga stempel naik dan hanya menimpa sebagian kiri nama tanpa melewati bingkai.
 */
export function kotakStempelSertifikat(
  zona: ZonaTandaTangan,
  kolom: KolomTandaTangan[],
): KotakGambarSertifikat | null {
  const utama = kolom[0];
  if (!utama) return null;
  const tata = tataLetakTandaTangan(zona);
  const sisi = UKURAN_STEMPEL_MM;
  const x = Math.min(Math.max(utama.cx - GESER_KIRI_STEMPEL_MM - sisi, 0), BIDANG_LEBAR_MM - sisi);
  const y = Math.min(Math.max(zona.y + tata.nama - sisi, 0), BIDANG_TINGGI_MM - sisi);
  return { x: bulatkan02(x), y: bulatkan02(y), w: sisi, h: sisi };
}

export interface SegmenMotif {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Ketebalan khusus segmen ini dalam mm; menimpa ketebalan lapisan. */
  tebal?: number;
}

export interface GeometriMotif {
  segmen: SegmenMotif[];
  lingkaran: { cx: number; cy: number; r: number }[];
  /** Bidang tertutup yang diisi warna motif, mis. wajik pada ornamen sudut. */
  poligon?: { titik: [number, number][] }[];
}

const r2 = (nilai: number) => Math.round(nilai * 100) / 100;

const bintang = (w: number, h: number): GeometriMotif => {
  const cx = w / 2;
  const cy = h / 2;
  const luar = Math.min(w, h) / 2;
  const dalam = luar * 0.46;
  const jumlah = 8;
  const titik: [number, number][] = [];
  for (let i = 0; i < jumlah * 2; i++) {
    const sudut = (Math.PI * i) / jumlah - Math.PI / 2;
    const radius = i % 2 === 0 ? luar : dalam;
    titik.push([r2(cx + Math.cos(sudut) * radius), r2(cy + Math.sin(sudut) * radius)]);
  }
  const segmen: SegmenMotif[] = titik.map(([x1, y1], i) => {
    const [x2, y2] = titik[(i + 1) % titik.length];
    return { x1, y1, x2, y2 };
  });
  return { segmen, lingkaran: [{ cx: r2(cx), cy: r2(cy), r: r2(luar * 0.18) }] };
};

const lengkung = (w: number, h: number): GeometriMotif => {
  const cx = w / 2;
  const cy = h * 0.98;
  const radiusMaks = Math.min(w * 0.46, h * 0.9);
  const segmen: SegmenMotif[] = [];
  const langkah = 28;
  for (const rasio of [0.68, 0.84, 1]) {
    const radius = radiusMaks * rasio;
    let sebelumnya: [number, number] | null = null;
    for (let i = 0; i <= langkah; i++) {
      const sudut = Math.PI + (Math.PI * i) / langkah;
      const titik: [number, number] = [
        r2(cx + Math.cos(sudut) * radius),
        r2(cy + Math.sin(sudut) * radius),
      ];
      if (sebelumnya) segmen.push({ x1: sebelumnya[0], y1: sebelumnya[1], x2: titik[0], y2: titik[1] });
      sebelumnya = titik;
    }
  }
  return { segmen, lingkaran: [] };
};

const arabesque = (w: number, h: number): GeometriMotif => {
  const segmen: SegmenMotif[] = [];
  const jarak = 14;
  const setengah = 4.6;
  const kolom = Math.max(1, Math.floor(w / jarak));
  const baris = Math.max(1, Math.floor(h / jarak));
  const geserX = (w - (kolom - 1) * jarak) / 2;
  const geserY = (h - (baris - 1) * jarak) / 2;
  for (let r = 0; r < baris; r++) {
    for (let k = 0; k < kolom; k++) {
      const cx = geserX + k * jarak;
      const cy = geserY + r * jarak;
      const titik: [number, number][] = [
        [r2(cx), r2(cy - setengah)],
        [r2(cx + setengah), r2(cy)],
        [r2(cx), r2(cy + setengah)],
        [r2(cx - setengah), r2(cy)],
      ];
      titik.forEach(([x1, y1], i) => {
        const [x2, y2] = titik[(i + 1) % 4];
        segmen.push({ x1, y1, x2, y2 });
      });
    }
  }
  return { segmen, lingkaran: [] };
};

/** Pola bintang kecil berulang: dua persegi (satu diputar 45°) per titik. */
const polaBintang = (w: number, h: number): GeometriMotif => {
  const segmen: SegmenMotif[] = [];
  const jarak = 12;
  const radius = 2.1;
  const kolom = Math.max(1, Math.floor(w / jarak));
  const baris = Math.max(1, Math.floor(h / jarak));
  const geserX = (w - (kolom - 1) * jarak) / 2;
  const geserY = (h - (baris - 1) * jarak) / 2;
  for (let b = 0; b < baris; b++) {
    for (let k = 0; k < kolom; k++) {
      const cx = geserX + k * jarak;
      const cy = geserY + b * jarak;
      for (const putar of [0, Math.PI / 4]) {
        const titik: [number, number][] = [0, 1, 2, 3].map(i => {
          const sudut = (Math.PI / 2) * i + putar;
          return [r2(cx + Math.cos(sudut) * radius), r2(cy + Math.sin(sudut) * radius)];
        });
        titik.forEach(([x1, y1], i) => {
          const [x2, y2] = titik[(i + 1) % 4];
          segmen.push({ x1, y1, x2, y2 });
        });
      }
    }
  }
  return { segmen, lingkaran: [] };
};

/** Ornamen sudut: dua siku bersarang di setiap pojok kotak motif. */
const sudut = (w: number, h: number): GeometriMotif => {
  const segmen: SegmenMotif[] = [];
  const panjang = Math.min(22, w / 4, h / 4);
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    for (const inset of [0, 2.6]) {
      const x = sx === 1 ? w - inset : inset;
      const y = sy === 1 ? h - inset : inset;
      const dx = sx === 1 ? -1 : 1;
      const dy = sy === 1 ? -1 : 1;
      segmen.push({ x1: r2(x), y1: r2(y), x2: r2(x + dx * panjang), y2: r2(y) });
      segmen.push({ x1: r2(x), y1: r2(y), x2: r2(x), y2: r2(y + dy * panjang) });
    }
  }
  return { segmen, lingkaran: [] };
};

/** Pola bintang besar: persegi 5,9 mm dan persegi terputar, jarak 15,8 mm. */
const polaBintangBesar = (w: number, h: number): GeometriMotif => {
  const segmen: SegmenMotif[] = [];
  const jarak = 15.8;
  const radius = 4.17;
  const kolom = Math.max(1, Math.floor(w / jarak));
  const baris = Math.max(1, Math.floor(h / jarak));
  const geserX = (w - (kolom - 1) * jarak) / 2;
  const geserY = (h - (baris - 1) * jarak) / 2;
  for (let b = 0; b < baris; b++) {
    for (let k = 0; k < kolom; k++) {
      const cx = geserX + k * jarak;
      const cy = geserY + b * jarak;
      for (const putar of [Math.PI / 4, 0]) {
        const titik: [number, number][] = [0, 1, 2, 3].map(i => {
          const sudutTitik = (Math.PI / 2) * i + putar;
          return [r2(cx + Math.cos(sudutTitik) * radius), r2(cy + Math.sin(sudutTitik) * radius)];
        });
        titik.forEach(([x1, y1], i) => {
          const [x2, y2] = titik[(i + 1) % 4];
          segmen.push({ x1, y1, x2, y2 });
        });
      }
    }
  }
  return { segmen, lingkaran: [] };
};

const lembekKuadrat = (
  awal: [number, number],
  kontrol: [number, number],
  akhir: [number, number],
  langkah = 10,
): [number, number][] => {
  const titik: [number, number][] = [];
  for (let i = 1; i <= langkah; i++) {
    const t = i / langkah;
    const u = 1 - t;
    titik.push([
      r2(u * u * awal[0] + 2 * u * t * kontrol[0] + t * t * akhir[0]),
      r2(u * u * awal[1] + 2 * u * t * kontrol[1] + t * t * akhir[1]),
    ]);
  }
  return titik;
};

/**
 * Ornamen sudut blueprint: siku berlekuk ganda (90 px) dibentuk sebagai kurva
 * kuadrat, ditambah wajik terisi di dalam sudut. Diterapkan ke keempat pojok
 * dengan pencerminan.
 */
const sudutHias = (w: number, h: number): GeometriMotif => {
  const segmen: SegmenMotif[] = [];
  const poligon: { titik: [number, number][] }[] = [];
  const arm = 21.55;
  const radius = 3.35;
  const inset = 3.45;
  const armDalam = 16.83;
  const radiusDalam = 6.9;
  const pusatWajik = 8.86;
  const radiusWajik = 2.03;
  const tebalLuar = 0.72;
  const tebalDalam = 0.29;
  const tambahGaris = (a: [number, number], b: [number, number], tebal = tebalLuar) => {
    segmen.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], tebal });
  };
  const tambahKurva = (
    awal: [number, number],
    kontrol: [number, number],
    akhir: [number, number],
    tebal = tebalLuar,
  ) => {
    let sebelumnya = awal;
    for (const titik of lembekKuadrat(awal, kontrol, akhir)) {
      tambahGaris(sebelumnya, titik, tebal);
      sebelumnya = titik;
    }
  };
  const wajik: [number, number][] = [
    [pusatWajik, pusatWajik - radiusWajik],
    [pusatWajik + radiusWajik, pusatWajik],
    [pusatWajik, pusatWajik + radiusWajik],
    [pusatWajik - radiusWajik, pusatWajik],
  ];
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const peta = ([x, y]: [number, number]): [number, number] => (
      [sx === 1 ? r2(w - x) : x, sy === 1 ? r2(h - y) : y]
    );
    tambahGaris(peta([0, arm]), peta([0, radius]));
    tambahKurva(peta([0, radius]), peta([0, 0]), peta([radius, 0]));
    tambahGaris(peta([radius, 0]), peta([arm, 0]));
    tambahGaris(peta([inset, armDalam]), peta([inset, radiusDalam]), tebalDalam);
    tambahKurva(
      peta([inset, radiusDalam]),
      peta([inset, inset]),
      peta([radiusDalam, inset]),
      tebalDalam,
    );
    tambahGaris(peta([radiusDalam, inset]), peta([armDalam, inset]), tebalDalam);
    poligon.push({ titik: wajik.map(peta) });
  }
  return { segmen, lingkaran: [], poligon };
};

export function hitungMotif(motif: MotifSertifikat, w: number, h: number): GeometriMotif {
  if (motif === 'lengkung') return lengkung(w, h);
  if (motif === 'arabesque') return arabesque(w, h);
  if (motif === 'pola-bintang') return polaBintang(w, h);
  if (motif === 'pola-bintang-besar') return polaBintangBesar(w, h);
  if (motif === 'sudut') return sudut(w, h);
  if (motif === 'sudut-hias') return sudutHias(w, h);
  return bintang(w, h);
}

export const KUNCI_TEMPLATE_SERTIFIKAT = 'sipak:sertifikat-template';

export function bacaTemplateSertifikat(eventId: string): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem(`${KUNCI_TEMPLATE_SERTIFIKAT}:${eventId}`) || '';
  } catch {
    return '';
  }
}

export function simpanTemplateSertifikat(eventId: string, templateId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${KUNCI_TEMPLATE_SERTIFIKAT}:${eventId}`, templateId);
  } catch {
    // Penyimpanan perangkat bisa diblokir; pilihan tetap berlaku selama sesi.
  }
}

export const KUNCI_TANDA_TANGAN_SERTIFIKAT = 'sipak:sertifikat-ttd';

export function bacaTandaTanganSertifikat(eventId: string): PenandaTangan[] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const mentah = localStorage.getItem(`${KUNCI_TANDA_TANGAN_SERTIFIKAT}:${eventId}`);
    if (!mentah) return null;
    const data: unknown = JSON.parse(mentah);
    if (!Array.isArray(data)) return null;
    const daftar = data
      .filter((baris): baris is PenandaTangan => (
        typeof baris === 'object'
        && baris !== null
        && typeof (baris as PenandaTangan).jabatan === 'string'
        && typeof (baris as PenandaTangan).nama === 'string'
      ))
      .slice(0, 2);
    return daftar.length > 0 ? daftar : null;
  } catch {
    return null;
  }
}

export function simpanTandaTanganSertifikat(eventId: string, daftar: PenandaTangan[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      `${KUNCI_TANDA_TANGAN_SERTIFIKAT}:${eventId}`,
      JSON.stringify(daftar.slice(0, 2)),
    );
  } catch {
    // Penyimpanan perangkat bisa diblokir; pengaturan tetap berlaku selama sesi.
  }
}

export const KUNCI_REDAKSI_SERTIFIKAT = 'sipak:sertifikat-redaksi';

/**
 * Redaksi tersimpan per perangkat. Rekaman versi lama (keterangan/jenis pendek)
 * tidak dipakai lagi; pembuka yang sempat dikustom tetap dipertahankan.
 */
export function bacaRedaksiSertifikat(eventId: string): RedaksiSertifikat | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const mentah = localStorage.getItem(`${KUNCI_REDAKSI_SERTIFIKAT}:${eventId}`);
    if (!mentah) return null;
    const data: unknown = JSON.parse(mentah);
    if (typeof data !== 'object' || data === null) return null;
    const rekam = data as Record<string, unknown>;
    const teks = (kunci: string) => (typeof rekam[kunci] === 'string' ? (rekam[kunci] as string).trim() : '');
    if (!['pembuka', 'kegiatan', 'penutup', 'keterangan', 'jenis'].some(kunci => typeof rekam[kunci] === 'string')) {
      return null;
    }
    const kegiatanTersimpan = teks('kegiatan');
    return {
      pembuka: teks('pembuka') || REDAKSI_BAWAAN.pembuka,
      // Redaksi bawaan versi lama (satu atau dua baris) ikut migrasi ke tiga baris eksplisit.
      kegiatan: !kegiatanTersimpan
        || kegiatanTersimpan === REDAKSI_KEGIATAN_LAMA
        || kegiatanTersimpan === REDAKSI_KEGIATAN_BARIS_DUA
        ? REDAKSI_BAWAAN.kegiatan
        : kegiatanTersimpan,
      penutup: teks('penutup') || REDAKSI_BAWAAN.penutup,
    };
  } catch {
    return null;
  }
}

export function simpanRedaksiSertifikat(eventId: string, redaksi: RedaksiSertifikat): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${KUNCI_REDAKSI_SERTIFIKAT}:${eventId}`, JSON.stringify(redaksi));
  } catch {
    // Penyimpanan perangkat bisa diblokir; pengaturan tetap berlaku selama sesi.
  }
}

export const KUNCI_WARNA_HEADER_SERTIFIKAT = 'sipak:sertifikat-warna-header';

export function bacaWarnaHeaderSertifikat(eventId: string): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    return normalisasiWarnaHeks(localStorage.getItem(`${KUNCI_WARNA_HEADER_SERTIFIKAT}:${eventId}`) || '');
  } catch {
    return '';
  }
}

export function simpanWarnaHeaderSertifikat(eventId: string, warna: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const kunci = `${KUNCI_WARNA_HEADER_SERTIFIKAT}:${eventId}`;
    const warnaSah = normalisasiWarnaHeks(warna);
    if (warnaSah) localStorage.setItem(kunci, warnaSah);
    else localStorage.removeItem(kunci);
  } catch {
    // Penyimpanan perangkat bisa diblokir; pengaturan tetap berlaku selama sesi.
  }
}

export const KUNCI_TAMPILAN_SERTIFIKAT = 'sipak:sertifikat-tampilan';

const KETEBALAN_SAH: KetebalanBingkai[] = ['tipis', 'sedang', 'tebal'];
const KEPEKATAN_SAH: KepekatanOrnamen[] = ['halus', 'sedang', 'tegas'];

const tampilanBawaanBaru = (): TampilanSertifikat => ({
  bingkai: { ...TAMPILAN_BAWAAN.bingkai },
  ornamen: { ...TAMPILAN_BAWAAN.ornamen },
  tempatTanggal: { ...TAMPILAN_BAWAAN.tempatTanggal },
});

export function bacaTampilanSertifikat(eventId: string): TampilanSertifikat {
  const bawaan = tampilanBawaanBaru();
  try {
    if (typeof localStorage === 'undefined') return bawaan;
    const mentah = localStorage.getItem(`${KUNCI_TAMPILAN_SERTIFIKAT}:${eventId}`);
    if (!mentah) return bawaan;
    const data: unknown = JSON.parse(mentah);
    if (typeof data !== 'object' || data === null) return bawaan;
    const rekam = data as {
      bingkai?: Partial<PengaturanBingkai>;
      ornamen?: Partial<PengaturanOrnamen>;
      tempatTanggal?: Partial<PengaturanTempatTanggal>;
    };
    const bingkai = rekam.bingkai ?? {};
    const ornamen = rekam.ornamen ?? {};
    const tempatTanggal = rekam.tempatTanggal ?? {};
    const tanggal = typeof tempatTanggal.tanggal === 'string' ? tempatTanggal.tanggal.trim() : '';
    return {
      bingkai: {
        tampil: typeof bingkai.tampil === 'boolean' ? bingkai.tampil : bawaan.bingkai.tampil,
        warna: typeof bingkai.warna === 'string' ? normalisasiWarnaHeks(bingkai.warna) : '',
        tebal: KETEBALAN_SAH.includes(bingkai.tebal as KetebalanBingkai)
          ? bingkai.tebal as KetebalanBingkai
          : bawaan.bingkai.tebal,
        membulat: typeof bingkai.membulat === 'boolean' ? bingkai.membulat : bawaan.bingkai.membulat,
      },
      ornamen: {
        tampil: typeof ornamen.tampil === 'boolean' ? ornamen.tampil : bawaan.ornamen.tampil,
        warna: typeof ornamen.warna === 'string' ? normalisasiWarnaHeks(ornamen.warna) : '',
        kepekatan: KEPEKATAN_SAH.includes(ornamen.kepekatan as KepekatanOrnamen)
          ? ornamen.kepekatan as KepekatanOrnamen
          : bawaan.ornamen.kepekatan,
      },
      tempatTanggal: {
        tempat: typeof tempatTanggal.tempat === 'string' ? tempatTanggal.tempat.trim() : '',
        tanggal: tanggalIsoSah(tanggal) ? tanggal : '',
      },
    };
  } catch {
    return bawaan;
  }
}

export function simpanTampilanSertifikat(eventId: string, tampilan: TampilanSertifikat): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const tanggal = tampilan.tempatTanggal.tanggal.trim();
    const bersih: TampilanSertifikat = {
      bingkai: {
        tampil: tampilan.bingkai.tampil,
        warna: normalisasiWarnaHeks(tampilan.bingkai.warna),
        tebal: tampilan.bingkai.tebal,
        membulat: tampilan.bingkai.membulat,
      },
      ornamen: {
        tampil: tampilan.ornamen.tampil,
        warna: normalisasiWarnaHeks(tampilan.ornamen.warna),
        kepekatan: tampilan.ornamen.kepekatan,
      },
      tempatTanggal: {
        tempat: tampilan.tempatTanggal.tempat.trim(),
        tanggal: tanggalIsoSah(tanggal) ? tanggal : '',
      },
    };
    localStorage.setItem(`${KUNCI_TAMPILAN_SERTIFIKAT}:${eventId}`, JSON.stringify(bersih));
  } catch {
    // Penyimpanan perangkat bisa diblokir; pengaturan tetap berlaku selama sesi.
  }
}

export const KUNCI_UKURAN_FONT_SERTIFIKAT = 'sipak:sertifikat-font';

export function bacaUkuranFontSertifikat(eventId: string): UkuranFontSertifikat | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const mentah = localStorage.getItem(`${KUNCI_UKURAN_FONT_SERTIFIKAT}:${eventId}`);
    if (!mentah) return null;
    const data: unknown = JSON.parse(mentah);
    if (typeof data !== 'object' || data === null) return null;
    const rekam = data as Record<string, unknown>;
    const hasil: UkuranFontSertifikat = {};
    for (const peran of PERAN_FONT_SERTIFIKAT) {
      const nilai = rekam[peran.id];
      if (typeof nilai === 'number' && Number.isFinite(nilai) && nilai >= 4 && nilai <= 60) {
        hasil[peran.id] = nilai;
      }
    }
    return Object.keys(hasil).length > 0 ? hasil : null;
  } catch {
    return null;
  }
}

export function simpanUkuranFontSertifikat(eventId: string, ukuran: UkuranFontSertifikat): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const kunci = `${KUNCI_UKURAN_FONT_SERTIFIKAT}:${eventId}`;
    const bersih: UkuranFontSertifikat = {};
    for (const peran of PERAN_FONT_SERTIFIKAT) {
      const nilai = ukuran[peran.id];
      if (typeof nilai !== 'number' || !Number.isFinite(nilai)) continue;
      bersih[peran.id] = Math.min(peran.max, Math.max(peran.min, Math.round(nilai * 2) / 2));
    }
    if (Object.keys(bersih).length === 0) localStorage.removeItem(kunci);
    else localStorage.setItem(kunci, JSON.stringify(bersih));
  } catch {
    // Penyimpanan perangkat bisa diblokir; pengaturan tetap berlaku selama sesi.
  }
}
