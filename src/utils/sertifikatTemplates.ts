/**
 * Katalog template sertifikat kegiatan. Tiga desain awal yang menonjol di
 * kertas A4 landscape, bukan lembar polos: bingkai, motif, dan blok warna.
 */
import { BIDANG_LEBAR_MM, BIDANG_TINGGI_MM } from './sertifikatTemplate.ts';
import type {
  GerakJalur,
  LapisanSertifikat,
  MotifSertifikat,
  SertifikatTemplate,
  ZonaTandaTangan,
} from './sertifikatTemplate.ts';

const teks = (
  id: string,
  x: number,
  y: number,
  w: number,
  isi: string,
  ukuran: number,
  warna: string,
  opsi: Partial<Pick<Extract<LapisanSertifikat, { tipe: 'teks' }>, 'font' | 'tebal' | 'miring' | 'rata' | 'spasi' | 'baris' | 'hurufBesar' | 'tengahVertikal'>> & { tinggi?: number } = {},
): Extract<LapisanSertifikat, { tipe: 'teks' }> => {
  const { tinggi, ...gaya } = opsi;
  return {
    tipe: 'teks',
    id,
    x,
    y,
    w,
    h: tinggi ?? Math.max(6, ukuran * 0.5),
    isi,
    ukuran,
    warna,
    font: gaya.font ?? 'sans',
    ...gaya,
  };
};

const kotak = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opsi: Partial<Pick<Extract<LapisanSertifikat, { tipe: 'kotak' }>, 'isi' | 'garis' | 'tebal' | 'radius' | 'opacity'>> = {},
): Extract<LapisanSertifikat, { tipe: 'kotak' }> => ({
  tipe: 'kotak',
  id,
  x,
  y,
  w,
  h,
  ...opsi,
});

const garis = (
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  warna: string,
  tebal = 0.4,
  putus = false,
): Extract<LapisanSertifikat, { tipe: 'garis' }> => ({
  tipe: 'garis',
  id,
  x1,
  y1,
  x2,
  y2,
  warna,
  tebal,
  putus,
});

const motif = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  motifNama: MotifSertifikat,
  warna: string,
  opacity: number,
  tebal?: number,
): Extract<LapisanSertifikat, { tipe: 'motif' }> => ({
  tipe: 'motif',
  id,
  x,
  y,
  w,
  h,
  motif: motifNama,
  warna,
  opacity,
  ...(tebal !== undefined ? { tebal } : {}),
});

const jalur = (
  id: string,
  gerak: GerakJalur[],
  opsi: Partial<Pick<Extract<LapisanSertifikat, { tipe: 'jalur' }>, 'isi' | 'gradasi' | 'garis' | 'tebal' | 'opacity'>> = {},
): Extract<LapisanSertifikat, { tipe: 'jalur' }> => ({
  tipe: 'jalur',
  id,
  gerak,
  ...opsi,
});

const poligon = (
  id: string,
  titik: [number, number][],
  opsi: Partial<Pick<Extract<LapisanSertifikat, { tipe: 'poligon' }>, 'isi' | 'garis' | 'tebal' | 'opacity'>> = {},
): Extract<LapisanSertifikat, { tipe: 'poligon' }> => ({
  tipe: 'poligon',
  id,
  titik: titik.map(([x, y]) => ({ x, y })),
  ...opsi,
});

const logo = (id: string, x: number, y: number, w: number, h: number): Extract<LapisanSertifikat, { tipe: 'gambar' }> => ({
  tipe: 'gambar',
  id,
  x,
  y,
  w,
  h,
  sumber: 'logo',
});

const EMAS = '#c9a227';
const EMAS_MUDA = '#e6d7a8';

/* ---------- Blueprint 1123 × 794 px → bidang 277 × 190 mm ---------- */
const SX = BIDANG_LEBAR_MM / 1123;
const SY = BIDANG_TINGGI_MM / 794;
const PX = (px: number) => Math.round(px * SX * 100) / 100;
const PY = (px: number) => Math.round(px * SY * 100) / 100;
const PT = (px: number) => Math.round(px * SY * (72 / 25.4) * 10) / 10;

const WARNA_BLUEPRINT = {
  zamrud: {
    kepala: '#0F4D2E',
    emas: '#C9A24B',
    redup: '#4a4a4a',
    tinta: '#2b2b2b',
    plat: '#F3E9C8',
    pita: '#0F4D2E',
    pitaTinta: '#F3E3A6',
  },
  klasik: {
    kepala: '#7A1F2B',
    emas: '#B8913A',
    redup: '#555555',
    tinta: '#2b2b2b',
    plat: '#FBF3DC',
    pita: '#7A1F2B',
    pitaTinta: '#FBEFC8',
  },
  midnight: {
    kepala: '#D4AF37',
    emas: '#D4AF37',
    redup: '#B9B7AA',
    tinta: '#E8E4D4',
    plat: '#122540',
    pita: '#1B7A5C',
    pitaTinta: '#FFFFFF',
  },
  modern: {
    kepala: '#12513A',
    emas: '#C9A24B',
    redup: '#52606d',
    tinta: '#1f2933',
    plat: '#F1F5F2',
    pita: '#12513A',
    pitaTinta: '#FFFFFF',
  },
} as const;

type WarnaBlueprint = (typeof WARNA_BLUEPRINT)[keyof typeof WARNA_BLUEPRINT];

/** Isi sertifikat blueprint: logo, judul, plat nama, pita jenis, redaksi, penutup. */
const kontenBlueprint = (warna: WarnaBlueprint): LapisanSertifikat[] => [
  logo('logo', PX(515.5), PY(44), PX(92), PY(92)),
  teks('judul', 0, PY(144), BIDANG_LEBAR_MM, 'SERTIFIKAT', PT(66), warna.kepala, {
    font: 'display', tebal: true, rata: 'tengah', spasi: PX(8), hurufBesar: true, tinggi: PY(80),
  }),
  teks('nomor', 0, PY(222), BIDANG_LEBAR_MM, 'Nomor: {{nomor}}', PT(13), warna.redup, {
    font: 'lora', rata: 'tengah', tinggi: PY(20),
  }),
  teks('pembuka', 0, PY(256), BIDANG_LEBAR_MM, '{{redaksi_pembuka}}:', PT(20), warna.redup, {
    font: 'garamond', miring: true, rata: 'tengah', tinggi: PY(24),
  }),
  kotak('plat-nama', PX(261.5), PY(286), PX(600), PY(70), {
    isi: warna.plat, garis: warna.emas, tebal: PY(2),
  }),
  kotak('plat-nama-dalam', PX(267.5), PY(292), PX(588), PY(58), {
    garis: warna.emas, tebal: PY(1),
  }),
  teks('nama', PX(267.5), PY(292), PX(588), '{{nama}}', 26, warna.kepala, {
    font: 'garamond', tebal: true, rata: 'tengah', spasi: PX(2), hurufBesar: true,
    tengahVertikal: true, tinggi: PY(58),
  }),
  teks('sebagai', 0, PY(372), BIDANG_LEBAR_MM, 'Sebagai', PT(19), warna.redup, {
    font: 'garamond', miring: true, rata: 'tengah', tinggi: PY(24),
  }),
  kotak('pita', PX(411.5), PY(400), PX(300), PY(42), {
    isi: warna.pita, garis: warna.emas, tebal: PY(2),
  }),
  teks('jenis', PX(411.5), PY(400), PX(300), '{{jenis}}', PT(22), warna.pitaTinta, {
    font: 'display', tebal: true, rata: 'tengah', spasi: PX(6), hurufBesar: true,
    tengahVertikal: true, tinggi: PY(42),
  }),
  teks('keterangan', 33.5, PY(468), 210, '{{redaksi_kegiatan}}', PT(15.5), warna.tinta, {
    font: 'lora', rata: 'tengah', baris: 26 / 15.5, tinggi: PY(82),
  }),
  teks('penutup', PX(230), PY(552), PX(663), '{{redaksi_penutup}}', PT(17), warna.redup, {
    font: 'garamond', miring: true, rata: 'tengah', baris: 24 / 17, tinggi: PY(48),
  }),
];

const zonaBlueprint = (warna: WarnaBlueprint): ZonaTandaTangan => ({
  x: 25.42,
  y: PY(628),
  w: 226.16,
  h: 32,
  jarak: 68.3,
  warnaTeks: warna.tinta,
  warnaJabatan: warna.kepala,
  warnaNama: warna.tinta,
  warnaGaris: warna.tinta,
  font: 'lora',
  tataLetak: {
    tanggal: 0,
    jabatan: PY(20),
    garis: PY(102),
    nama: PY(107),
  },
  ukuran: { tanggal: 9.2, jabatan: 9.2, nama: 9.2 },
});

/**
 * Zamrud Tradisional: nama penanda tangan dinaikkan ke bidang krem agar tidak
 * menimpa lengkung emas dan sudut hijau bawah. Garis nama ikut naik supaya
 * tidak memotong lengkung, sementara tanggal dan jabatan tetap berurutan.
 */
const zonaZamrudTradisional = (): ZonaTandaTangan => ({
  ...zonaBlueprint(WARNA_BLUEPRINT.zamrud),
  y: PY(612),
  tataLetak: {
    tanggal: 0,
    jabatan: PY(22),
    garis: PY(51),
    nama: PY(56),
  },
});

const zamrudEmas: SertifikatTemplate = {
  id: 'zamrud-emas',
  nama: 'Zamrud Emas',
  deskripsi: 'Pita zamrud dengan aksen emas, selaras dengan tanda pengenal peserta.',
  latar: '#ffffff',
  lapisan: [
    kotak('pita', 0, 0, 277, 56, { isi: '#0b5c4f' }),
    kotak('pita-aksen', 0, 56, 277, 1.1, { isi: EMAS }),
    kotak('bingkai-luar', 5, 5, 267, 180, { garis: EMAS, tebal: 0.5, radius: 3 }),
    kotak('bingkai-dalam', 8, 8, 261, 174, { garis: '#0b5c4f', tebal: 0.25, radius: 2 }),
    kotak('logo-bulat', 112, 7, 26, 26, { isi: '#ffffff', radius: 13 }),
    logo('logo', 116, 11, 18, 18),
    teks('judul', 0, 35, 277, 'SERTIFIKAT', 24, '#ffffff', { tebal: true, rata: 'tengah', spasi: 6 }),
    teks('subjudul', 0, 46, 277, 'PENGHARGAAN', 10, EMAS_MUDA, { rata: 'tengah', spasi: 4 }),
    motif('watermark', 84, 58, 110, 74, 'bintang', '#0b5c4f', 0.05),
    teks('pembuka', 0, 64, 277, '{{redaksi_pembuka}}', 10, '#475569', { rata: 'tengah', spasi: 2.5 }),
    teks('nama', 20, 73, 237, '{{nama}}', 32, '#0f172a', { font: 'script', tebal: true, miring: true, rata: 'tengah' }),
    garis('garis-nama', 84, 97, 193, 97, EMAS, 0.5),
    teks('jenis', 0, 102, 277, '{{jenis}}', 12, '#0b5c4f', { tebal: true, rata: 'tengah' }),
    teks('keterangan', 26, 109.5, 225, '{{redaksi_kegiatan}}', 9.5, '#334155', { rata: 'tengah', baris: 1.35, tinggi: 14.27 }),
    teks('penutup', 26, 126.27, 225, '{{redaksi_penutup}}', 9.5, '#334155', { rata: 'tengah', baris: 1.35, tinggi: 9.75 }),
    teks('label-nomor', 14, 12.5, 80, 'NOMOR SERTIFIKAT', 6.5, EMAS_MUDA, { spasi: 1 }),
    teks('nomor', 14, 18, 90, '{{nomor}}', 8.5, '#ffffff'),
    garis('pemisah', 24, 138.5, 253, 138.5, '#d6c18a', 0.35),
    kotak('segel', 128, 146, 22, 22, { garis: EMAS, tebal: 0.6, radius: 11 }),
    motif('segel-bintang', 131, 149, 16, 16, 'bintang', EMAS, 0.85),
    teks('kaki', 0, 176.5, 277, 'Pondok Pesantren Islamic Centre At-Tauhid · Bangka Belitung', 7, '#94a3b8', { rata: 'tengah' }),
  ],
  tandaTangan: { x: 26, y: 139, w: 225, h: 34, jarak: 113, warnaNama: '#0f172a' },
  header: {
    kotakId: 'pita',
    teks: [
      { id: 'judul', gelap: '#0f172a' },
      { id: 'subjudul', gelap: '#6b5310' },
      { id: 'label-nomor', gelap: '#6b5310' },
      { id: 'nomor', gelap: '#0f172a' },
    ],
  },
  bingkai: { luarId: 'bingkai-luar', dalamId: 'bingkai-dalam' },
  ornamen: { motifIds: ['watermark'] },
};

const navyClassic: SertifikatTemplate = {
  id: 'navy-classic',
  nama: 'Navy Klasik',
  deskripsi: 'Bingkai navy ganda dengan ornamen emas dan tipografi serif.',
  latar: '#fdfdfb',
  lapisan: [
    kotak('bingkai-luar', 6, 6, 265, 178, { garis: '#12284c', tebal: 1.1, radius: 1 }),
    kotak('bingkai-dalam', 10, 10, 257, 170, { garis: '#b08d2e', tebal: 0.45 }),
    motif('ornamen-kiri-atas', 14, 44, 58, 24, 'arabesque', '#b08d2e', 0.4),
    motif('ornamen-kanan-atas', 205, 44, 58, 24, 'arabesque', '#b08d2e', 0.4),
    logo('logo', 126, 16, 24, 24),
    teks('label-nomor', 14, 13.5, 80, 'NOMOR SERTIFIKAT', 6.5, '#64748b', { spasi: 1 }),
    teks('nomor', 14, 19, 90, '{{nomor}}', 8.5, '#12284c'),
    teks('judul', 0, 40, 277, 'SERTIFIKAT', 24, '#12284c', { tebal: true, rata: 'tengah', spasi: 6 }),
    teks('subjudul', 0, 52, 277, 'PIAGAM PENGHARGAAN', 9.5, '#b08d2e', { rata: 'tengah', spasi: 4 }),
    garis('judul-garis', 88, 61, 189, 61, '#b08d2e', 0.5),
    motif('watermark', 88, 62, 100, 70, 'bintang', '#12284c', 0.04),
    teks('pembuka', 0, 66, 277, '{{redaksi_pembuka}}', 10, '#64748b', { rata: 'tengah', spasi: 2.5 }),
    teks('nama', 20, 75, 237, '{{nama}}', 33, '#12284c', { font: 'script', tebal: true, miring: true, rata: 'tengah' }),
    garis('garis-nama', 90, 98, 187, 98, '#b08d2e', 0.4),
    teks('jenis', 0, 103, 277, '{{jenis}}', 12, '#12284c', { tebal: true, rata: 'tengah' }),
    teks('keterangan', 26, 110.5, 225, '{{redaksi_kegiatan}}', 9.5, '#475569', { rata: 'tengah', baris: 1.35, tinggi: 14.27 }),
    teks('penutup', 26, 127.27, 225, '{{redaksi_penutup}}', 9.5, '#475569', { rata: 'tengah', baris: 1.35, tinggi: 9.75 }),
    garis('pemisah', 30, 138.5, 247, 138.5, '#d8c9a3', 0.35),
    teks('kaki', 0, 175.5, 277, 'Sertifikat diterbitkan oleh SiPAKSa iCentre', 7.5, '#94a3b8', { rata: 'tengah' }),
  ],
  tandaTangan: { x: 26, y: 139.5, w: 225, h: 34, jarak: 113, warnaNama: '#12284c' },
  bingkai: { luarId: 'bingkai-luar', dalamId: 'bingkai-dalam' },
  ornamen: { motifIds: ['ornamen-kiri-atas', 'ornamen-kanan-atas', 'watermark'] },
};

const maroonOrnamen: SertifikatTemplate = {
  id: 'maroon-ornamen',
  nama: 'Maroon Ornamen',
  deskripsi: 'Nuansa maroon hangat dengan lengkung mihrab dan ornamen kerawang.',
  latar: '#fff8f2',
  lapisan: [
    kotak('pita', 0, 0, 277, 24, { isi: '#5e1a24' }),
    kotak('pita-aksen', 0, 24, 277, 0.9, { isi: EMAS }),
    kotak('bingkai', 5, 5, 267, 180, { garis: '#c9a227', tebal: 0.5, radius: 3 }),
    kotak('bingkai-dalam', 8, 8, 261, 174, { garis: '#8a3b45', tebal: 0.25, radius: 2 }),
    kotak('logo-bulat', 124, 3, 26, 26, { isi: '#fffdf8', radius: 13 }),
    logo('logo', 127.5, 6.5, 19, 19),
    teks('keterangan-atas', 0, 30.5, 277, 'PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG', 7.5, '#8a3b45', {
      rata: 'tengah',
      spasi: 2,
    }),
    teks('judul', 0, 40, 277, 'SERTIFIKAT', 25, '#5e1a24', { tebal: true, rata: 'tengah', spasi: 6 }),
    teks('subjudul', 0, 52, 277, 'PENGHARGAAN', 9.5, '#b08d2e', { rata: 'tengah', spasi: 4 }),
    motif('lengkung', 40, 56, 197, 76, 'lengkung', '#5e1a24', 0.05),
    teks('pembuka', 0, 70, 277, '{{redaksi_pembuka}}', 10, '#6b7280', { rata: 'tengah', spasi: 2.5 }),
    teks('nama', 20, 78, 237, '{{nama}}', 33, '#3f121a', { font: 'script', tebal: true, miring: true, rata: 'tengah' }),
    garis('garis-nama', 92, 103, 185, 103, EMAS, 0.45),
    teks('jenis', 0, 107.5, 277, '{{jenis}}', 12, '#5e1a24', { tebal: true, rata: 'tengah' }),
    teks('keterangan', 26, 114.5, 225, '{{redaksi_kegiatan}}', 9.5, '#4b5563', { rata: 'tengah', baris: 1.35, tinggi: 14.27 }),
    teks('penutup', 26, 130.77, 225, '{{redaksi_penutup}}', 9.5, '#4b5563', { rata: 'tengah', baris: 1.35, tinggi: 9.5 }),
    motif('kerawang-kiri', 14, 70, 34, 28, 'arabesque', '#b08d2e', 0.45),
    motif('kerawang-kanan', 229, 70, 34, 28, 'arabesque', '#b08d2e', 0.45),
    garis('pemisah', 26, 142, 251, 142, '#e3cfae', 0.4),
    teks('label-nomor', 14, 9.5, 80, 'NOMOR SERTIFIKAT', 6.5, '#e3cfae', { spasi: 1 }),
    teks('nomor', 14, 15, 90, '{{nomor}}', 8.5, '#ffffff'),
    kotak('segel', 127.5, 148, 22, 22, { garis: EMAS, tebal: 0.6, radius: 11 }),
    motif('segel-bintang', 130.5, 151, 16, 16, 'bintang', EMAS, 0.85),
    teks('kaki', 0, 178.5, 277, 'Pondok Pesantren Islamic Centre At-Tauhid · Bangka Belitung', 7, '#a8a29e', { rata: 'tengah' }),
  ],
  tandaTangan: { x: 26, y: 142.5, w: 225, h: 33, jarak: 113, warnaNama: '#3f121a' },
  header: {
    kotakId: 'pita',
    teks: [
      { id: 'label-nomor', gelap: '#6b5310' },
      { id: 'nomor', gelap: '#3f121a' },
    ],
  },
  bingkai: { luarId: 'bingkai', dalamId: 'bingkai-dalam' },
  ornamen: { motifIds: ['lengkung', 'kerawang-kiri', 'kerawang-kanan'] },
};

const zamrudTradisional: SertifikatTemplate = {
  id: 'zamrud-tradisional',
  nama: 'Zamrud Tradisional',
  deskripsi: 'Sudut hijau organik bergradasi, garis emas melengkung, dan tipografi klasik pesantren.',
  latar: '#FBFAF4',
  lapisan: [
    kotak('bingkai-luar', PX(30), PY(30), PX(1063), PY(734), {
      garis: '#C9A24B', tebal: PY(1.5), opacity: 0.5,
    }),
    jalur('sudut-atas-kiri', [
      { op: 'm', koord: [0, 0] },
      { op: 'l', koord: [PX(340), 0] },
      { op: 'c', koord: [PX(250), PY(40), PX(120), PY(80), 0, PY(200)] },
      { op: 'z', koord: [] },
    ], { gradasi: { dari: '#0A3A22', ke: '#1C7A4A' } }),
    jalur('sudut-atas-kanan', [
      { op: 'm', koord: [PX(1123), 0] },
      { op: 'l', koord: [PX(790), 0] },
      { op: 'c', koord: [PX(880), PY(36), PX(1010), PY(70), PX(1123), PY(180)] },
      { op: 'z', koord: [] },
    ], { gradasi: { dari: '#0A3A22', ke: '#1C7A4A' } }),
    jalur('sudut-bawah-kiri', [
      { op: 'm', koord: [0, PY(794)] },
      { op: 'l', koord: [0, PY(630)] },
      { op: 'c', koord: [PX(150), PY(700), PX(330), PY(780), PX(540), PY(794)] },
      { op: 'z', koord: [] },
    ], { gradasi: { dari: '#0A3A22', ke: '#1C7A4A' } }),
    jalur('sudut-bawah-kanan', [
      { op: 'm', koord: [PX(1123), PY(794)] },
      { op: 'l', koord: [PX(1123), PY(640)] },
      { op: 'c', koord: [PX(960), PY(715), PX(800), PY(780), PX(690), PY(794)] },
      { op: 'z', koord: [] },
    ], { gradasi: { dari: '#0A3A22', ke: '#1C7A4A' } }),
    jalur('lengkung-atas-kiri', [
      { op: 'm', koord: [0, PY(214)] },
      { op: 'c', koord: [PX(125), PY(92), PX(255), PY(52), PX(362), 0] },
    ], { garis: '#C9A24B', tebal: PY(4) }),
    jalur('lengkung-atas-kanan', [
      { op: 'm', koord: [PX(1123), PY(196)] },
      { op: 'c', koord: [PX(1010), PY(84), PX(890), PY(46), PX(770), 0] },
    ], { garis: '#C9A24B', tebal: PY(4) }),
    jalur('lengkung-bawah-kiri', [
      { op: 'm', koord: [0, PY(614)] },
      { op: 'c', koord: [PX(150), PY(684), PX(340), PY(764), PX(560), PY(794)] },
    ], { garis: '#C9A24B', tebal: PY(4) }),
    jalur('lengkung-bawah-kanan', [
      { op: 'm', koord: [PX(1123), PY(624)] },
      { op: 'c', koord: [PX(960), PY(700), PX(790), PY(766), PX(670), PY(794)] },
    ], { garis: '#C9A24B', tebal: PY(4) }),
    ...kontenBlueprint(WARNA_BLUEPRINT.zamrud),
  ],
  tandaTangan: zonaZamrudTradisional(),
  bingkai: { luarId: 'bingkai-luar' },
  ornamen: {
    motifIds: [
      'lengkung-atas-kiri',
      'lengkung-atas-kanan',
      'lengkung-bawah-kiri',
      'lengkung-bawah-kanan',
    ],
  },
};

const klasikBingkai: SertifikatTemplate = {
  id: 'klasik-bingkai',
  nama: 'Klasik Bingkai',
  deskripsi: 'Pola bintang, bingkai ganda emas-maroon, dan siku sudut berwajik ala piagam klasik.',
  latar: '#FFFDF5',
  lapisan: [
    motif('pola', 0, 0, BIDANG_LEBAR_MM, BIDANG_TINGGI_MM, 'pola-bintang-besar', '#B8913A', 0.1, PY(1)),
    kotak('bingkai-luar', PX(22), PY(22), PX(1079), PY(750), {
      garis: '#B8913A', tebal: PY(4),
    }),
    kotak('bingkai-dalam', PX(36), PY(36), PX(1051), PY(722), {
      garis: '#7A1F2B', tebal: PY(1.5),
    }),
    motif('ornamen-sudut', PX(46), PY(46), PX(1031), PY(702), 'sudut-hias', '#B8913A', 1),
    ...kontenBlueprint(WARNA_BLUEPRINT.klasik),
  ],
  tandaTangan: zonaBlueprint(WARNA_BLUEPRINT.klasik),
  bingkai: { luarId: 'bingkai-luar', dalamId: 'bingkai-dalam' },
  ornamen: { motifIds: ['pola', 'ornamen-sudut'] },
};

const midnightSacred: SertifikatTemplate = {
  id: 'midnight-sacred',
  nama: 'Sacred Midnight',
  deskripsi: 'Latar navy bergradasi, bingkai emas-hijau, dan siku sudut berwajik yang khidmat.',
  latar: '#0A1628',
  latarGradasi: { dari: '#0E1F3A', ke: '#0A1628' },
  lapisan: [
    motif('pola', 0, 0, BIDANG_LEBAR_MM, BIDANG_TINGGI_MM, 'pola-bintang-besar', '#D4AF37', 0.12, PY(1)),
    kotak('bingkai-luar', PX(24), PY(24), PX(1075), PY(746), {
      garis: '#D4AF37', tebal: PY(2.5),
    }),
    kotak('bingkai-dalam', PX(34), PY(34), PX(1055), PY(726), {
      garis: '#1B7A5C', tebal: PY(1.5),
    }),
    motif('ornamen-sudut', PX(44), PY(44), PX(1035), PY(706), 'sudut-hias', '#D4AF37', 1),
    ...kontenBlueprint(WARNA_BLUEPRINT.midnight),
  ],
  tandaTangan: zonaBlueprint(WARNA_BLUEPRINT.midnight),
  bingkai: { luarId: 'bingkai-luar', dalamId: 'bingkai-dalam' },
  ornamen: { motifIds: ['pola', 'ornamen-sudut'] },
};

const modernMinimal: SertifikatTemplate = {
  id: 'modern-minimal',
  nama: 'Modern Minimal',
  deskripsi: 'Pilar hijau di kedua sisi, garis emas, dan segitiga plat nama yang bersih.',
  latar: '#FFFFFF',
  lapisan: [
    kotak('pilar-kiri', 0, 0, PX(56), BIDANG_TINGGI_MM, { isi: '#12513A' }),
    garis('garis-emas-kiri', PX(67.5), 0, PX(67.5), BIDANG_TINGGI_MM, '#C9A24B', PY(3)),
    kotak('pilar-kanan', PX(1067), 0, PX(56), BIDANG_TINGGI_MM, { isi: '#12513A' }),
    garis('garis-emas-kanan', PX(1055.5), 0, PX(1055.5), BIDANG_TINGGI_MM, '#C9A24B', PY(3)),
    kotak('dasar-emas', PX(56), PY(784), PX(1011), PY(10), { isi: '#C9A24B' }),
    poligon('segitiga-kanan', [
      [PX(1067), 0],
      [PX(1067), PY(170)],
      [PX(863), 0],
    ], { isi: '#F1F5F2' }),
    poligon('segitiga-kiri', [
      [PX(56), 0],
      [PX(56), PY(120)],
      [PX(190), 0],
    ], { isi: '#F1F5F2' }),
    ...kontenBlueprint(WARNA_BLUEPRINT.modern),
  ],
  tandaTangan: zonaBlueprint(WARNA_BLUEPRINT.modern),
  ornamen: { motifIds: ['segitiga-kiri', 'segitiga-kanan'] },
};

export const SERTIFIKAT_TEMPLATES: SertifikatTemplate[] = [
  zamrudEmas,
  navyClassic,
  maroonOrnamen,
  zamrudTradisional,
  klasikBingkai,
  midnightSacred,
  modernMinimal,
];

export const TEMPLATE_SERTIFIKAT_BAWAAN = SERTIFIKAT_TEMPLATES[0].id;

export function cariTemplateSertifikat(id: string): SertifikatTemplate {
  return SERTIFIKAT_TEMPLATES.find(template => template.id === id) ?? SERTIFIKAT_TEMPLATES[0];
}
