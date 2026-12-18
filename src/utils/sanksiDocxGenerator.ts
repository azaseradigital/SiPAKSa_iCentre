import { 
  Document, 
  Packer, 
  Paragraph, 
  Table, 
  TableRow, 
  TableCell, 
  TextRun, 
  AlignmentType, 
  WidthType, 
  BorderStyle, 
  ImageRun, 
  TableLayoutType
} from 'docx';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export interface ArsipSanksiData {
  id?: string;
  namaSantri: string;
  nis?: string;
  kelas: string;
  tingkat: string;
  asrama?: string;
  namaMusyrif: string;
  jenisPelanggaran: string;
  kronologi?: string;
  poinPelanggaran: number;
  totalPoin: number;
  tahapSanksi: 'SP1' | 'SP2' | 'SP3' | 'Peringatan' | 'Dikeluarkan';
  tanggalSkorsingMulai: string;
  tanggalSkorsingSelesai: string;
  namaKepalaSekolah?: string;
  namaWali: string;
  hubunganWali?: string;
  hpWali: string;
  alamatWali?: string;
  tanggalPertemuan?: string;
  nomorSurat?: string;
  createdAt?: number;
  createdBy?: string;
  createdByName?: string;
}

const GREEN_DARK = '1B4332';
const GREEN_MID = '2D6A4F';
const FONT_FAMILY = 'Times New Roman';

let cachedLogoBuffer: ArrayBuffer | null = null;

async function getLogoBuffer(): Promise<ArrayBuffer | null> {
  if (cachedLogoBuffer) return cachedLogoBuffer;
  try {
    const res = await fetch('/image/logo-ict.png');
    if (res.ok) {
      cachedLogoBuffer = await res.arrayBuffer();
      return cachedLogoBuffer;
    }
  } catch (err) {
    console.warn("Logo fetch failed for docx:", err);
  }
  return null;
}

export function getKepsekDefaultByLembaga(tingkat?: string): string {
  const t = (tingkat || '').toUpperCase().trim();
  if (t.includes('SMPITA') || t === 'SMP') return 'Ustadz Meditoma, S.Pd.';
  if (t.includes('SMAITA') || t === 'SMA') return 'Ustadz Delly Arhadath, S.Pd.';
  if (t.includes('MTA')) return 'Ustadz Azali';
  if (t.includes('SDITA') || t === 'SD') return 'Subrian Muji Putra, S.Pd.';
  return 'Ali Agustian Bahri, S.Pt, Lc.';
}

export function resolveKepalaSekolah(tingkat?: string, customName?: string): string {
  const defaultKepsek = getKepsekDefaultByLembaga(tingkat);
  if (!customName || customName.trim() === '' || customName.includes('Ali Agustian')) {
    return defaultKepsek;
  }
  return customName;
}

export function getNamaLembagaResmi(tingkat?: string): string {
  const t = (tingkat || '').toUpperCase().trim();
  if (t.includes('SMPITA') || t === 'SMP') return "SMP Islam Tahfizh Al-Qur'an At-Tauhid (SMPITA)";
  if (t.includes('SMAITA') || t === 'SMA') return "SMA Islam Tahfizh Al-Qur'an At-Tauhid (SMAITA)";
  if (t.includes('MTA')) return "Manzhumah Takhoshush Al-Qur'an At-Tauhid (MTA)";
  if (t.includes('SDITA') || t === 'SD') return "SD Islam Tahfizh Al-Qur'an At-Tauhid (SDITA)";
  return "Pondok Pesantren Islamic Centre At-Tauhid";
}

export function getJabatanKepalaLembaga(tingkat?: string): string {
  const t = (tingkat || '').toUpperCase().trim();
  if (t.includes('MTA')) return 'Kepala MTA At-Tauhid';
  if (t.includes('SMPITA') || t === 'SMP') return 'Kepala Sekolah SMPITA At-Tauhid';
  if (t.includes('SMAITA') || t === 'SMA') return 'Kepala Sekolah SMAITA At-Tauhid';
  if (t.includes('SDITA') || t === 'SD') return 'Kepala Sekolah SDITA At-Tauhid';
  return 'Kepala Sekolah / Mudir Pondok Pesantren';
}

export function formatNamaMusyrif(musyrif?: string, tingkat?: string): string {
  const m = (musyrif || '').trim();
  const t = (tingkat || '').toUpperCase().trim();

  if (t === 'SDITA' || t === 'SD' || m.toLowerCase() === 'non asrama' || m.toLowerCase() === 'non-asrama' || m === '-') {
    return 'Wali Kelas / Guru Pembina';
  }

  if (!m || m === 'Musyrif Asrama' || m === 'Ustadz Pembina Asrama' || m === 'Ustadz -') {
    return 'Musyrif Asrama';
  }

  // If already formatted with Ustadz / Ustadzah
  if (/^(ustadz|ustaz|ust|akh|ustadzah|usth)\.?\s+/i.test(m)) {
    return m;
  }

  return `Ustadz ${m}`;
}

export function formatAsramaDanMusyrif(asrama?: string, musyrif?: string, tingkat?: string): string {
  const aRaw = (asrama || '').trim();
  const mRaw = (musyrif || '').trim();
  const t = (tingkat || '').toUpperCase().trim();

  // If string already contains combined slash (e.g. "Asrama Abu Bakar / Ustadz Septian")
  if (aRaw.includes('/') || mRaw.includes('/')) {
    return aRaw.includes('/') ? aRaw : mRaw;
  }

  const isNonAsrama = 
    t === 'SDITA' || 
    t === 'SD' || 
    aRaw.toLowerCase() === 'non asrama' || 
    aRaw.toLowerCase() === 'non-asrama' ||
    mRaw.toLowerCase() === 'non asrama' || 
    mRaw.toLowerCase() === 'non-asrama';

  if (isNonAsrama) {
    return 'Non-Asrama / -';
  }

  let formattedAsrama = aRaw;
  if (formattedAsrama && !formattedAsrama.toLowerCase().startsWith('asrama')) {
    formattedAsrama = `Asrama ${formattedAsrama}`;
  }

  let formattedMusyrif = mRaw;
  if (formattedMusyrif && !/^(ustadz|ustaz|ust|akh|ustadzah|usth)\.?\s+/i.test(formattedMusyrif) && formattedMusyrif !== '-') {
    formattedMusyrif = `Ustadz ${formattedMusyrif}`;
  }

  if (formattedAsrama && formattedMusyrif && formattedMusyrif !== '-') {
    return `${formattedAsrama} / ${formattedMusyrif}`;
  }
  if (formattedAsrama) {
    return `${formattedAsrama} / -`;
  }
  if (formattedMusyrif && formattedMusyrif !== '-') {
    return `Asrama Pondok / ${formattedMusyrif}`;
  }

  return '-';
}

function getRomanMonth(monthIndex: number): string {
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return romans[monthIndex] || 'VIII';
}

// ── KOP SURAT RESMI ─────────────────────────────────────────────────────────
function createKopSurat(logoData: ArrayBuffer | null) {
  const logoChildren = logoData ? [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new ImageRun({
          data: logoData,
          transformation: { width: 75, height: 75 },
          type: 'png',
        }),
      ],
    }),
  ] : [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: '[ICT]', bold: true, size: 24, font: FONT_FAMILY, color: GREEN_DARK })],
    }),
  ];

  return new Table({
    layout: TableLayoutType.FIXED,
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NIL },
      right: { style: BorderStyle.NIL },
      bottom: { style: BorderStyle.NIL },
      left: { style: BorderStyle.NIL },
      insideH: { style: BorderStyle.NIL },
      insideV: { style: BorderStyle.NIL },
    } as any,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 15, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
            children: logoChildren,
          }),
          new TableCell({
            width: { size: 85, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [new TextRun({ text: 'YAYASAN AT-TAUHID AL ISLAMY', bold: true, size: 20, font: FONT_FAMILY, color: GREEN_DARK })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 30 },
                children: [new TextRun({ text: 'PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', bold: true, size: 24, font: FONT_FAMILY, color: GREEN_DARK })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [new TextRun({ text: 'Jl. Gerunggang Dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang, Kota Pangkalpinang', size: 17, font: FONT_FAMILY, color: '444444' })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [new TextRun({ text: 'Telp: 0852-6868-0049  |  Email: ponpesic.attauhid@gmail.com', size: 17, font: FONT_FAMILY, color: '444444' })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function createGarisPemisah() {
  return new Paragraph({
    spacing: { before: 80, after: 180 },
    border: {
      bottom: { style: BorderStyle.THICK, size: 16, color: GREEN_DARK },
    },
    children: [new TextRun({ text: '', size: 2, font: FONT_FAMILY })],
  });
}

function createParagraf(text: string, opts: { bold?: boolean; italic?: boolean; indent?: boolean; spacingBefore?: number; spacingAfter?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; size?: number; color?: string } = {}) {
  return new Paragraph({
    alignment: opts.align || AlignmentType.JUSTIFIED,
    spacing: { before: opts.spacingBefore ?? 40, after: opts.spacingAfter ?? 50, line: 276 },
    indent: opts.indent ? { left: 400 } : undefined,
    children: [
      new TextRun({
        text,
        size: opts.size ?? 22,
        bold: opts.bold || false,
        italics: opts.italic || false,
        font: FONT_FAMILY,
        color: opts.color || '111111',
      }),
    ],
  });
}

function createKvTable(items: Array<[string, string]>, labelWidthPct = 28, valueWidthPct = 68) {
  return new Table({
    layout: TableLayoutType.FIXED,
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NIL },
      right: { style: BorderStyle.NIL },
      bottom: { style: BorderStyle.NIL },
      left: { style: BorderStyle.NIL },
      insideH: { style: BorderStyle.NIL },
      insideV: { style: BorderStyle.NIL },
    } as any,
    rows: items.map(([label, val]) =>
      new TableRow({
        children: [
          new TableCell({
            width: { size: labelWidthPct, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
            children: [
              new Paragraph({
                spacing: { before: 20, after: 20, line: 240 },
                children: [new TextRun({ text: label, size: 22, font: FONT_FAMILY, bold: true, color: '222222' })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 4, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
            children: [
              new Paragraph({
                spacing: { before: 20, after: 20, line: 240 },
                children: [new TextRun({ text: ':', size: 22, font: FONT_FAMILY, bold: true, color: '222222' })],
              }),
            ],
          }),
          new TableCell({
            width: { size: valueWidthPct, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
            children: [
              new Paragraph({
                spacing: { before: 20, after: 20, line: 240 },
                children: [new TextRun({ text: val || '—', size: 22, font: FONT_FAMILY, bold: true, color: '111111' })],
              }),
            ],
          }),
        ],
      })
    ),
  });
}

function createGarisKosong(n = 1) {
  return Array.from({ length: n }, () => new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: '', size: 22, font: FONT_FAMILY })] }));
}

function createTtdDua(posisiKiri: string, namaKiri: string, posisiKanan: string, namaKanan: string, tanggalKanan?: string) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NIL },
      right: { style: BorderStyle.NIL },
      bottom: { style: BorderStyle.NIL },
      left: { style: BorderStyle.NIL },
      insideH: { style: BorderStyle.NIL },
      insideV: { style: BorderStyle.NIL },
    } as any,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
            children: [
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: posisiKiri, size: 22, font: FONT_FAMILY, bold: true })] }),
              ...createGarisKosong(3),
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: `( ${namaKiri || '_______________________'} )`, size: 22, font: FONT_FAMILY, bold: true })] }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
            children: [
              ...(tanggalKanan ? [
                new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: tanggalKanan, size: 22, font: FONT_FAMILY })] }),
              ] : []),
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: posisiKanan, size: 22, font: FONT_FAMILY, bold: true })] }),
              ...createGarisKosong(3),
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: `( ${namaKanan || '_______________________'} )`, size: 22, font: FONT_FAMILY, bold: true })] }),
            ],
          }),
        ],
      }),
    ],
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// 1. GENERATOR SURAT KEPUTUSAN SANKSI DISIPLIN SANTRI
// ══════════════════════════════════════════════════════════════════════════════
export async function generateSKSanksiDocx(data: ArsipSanksiData): Promise<Blob> {
  const logo = await getLogoBuffer();
  const kepsek = resolveKepalaSekolah(data.tingkat, data.namaKepalaSekolah);
  const jabatanKepala = getJabatanKepalaLembaga(data.tingkat);
  const asramaMusyrifStr = formatAsramaDanMusyrif(data.asrama, data.namaMusyrif, data.tingkat);
  const romanMonth = getRomanMonth(new Date().getMonth());
  const year = new Date().getFullYear();
  const noSurat = data.nomorSurat || `0${data.tahapSanksi === 'SP2' ? '2' : data.tahapSanksi === 'SP3' ? '3' : '1'}/SK-SANTRI/IC-AT/${romanMonth}/${year}`;

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1200, right: 1200, bottom: 1200, left: 1440 } } },
      children: [
        createKopSurat(logo),
        createGarisPemisah(),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 20 },
          children: [new TextRun({ text: 'SURAT KEPUTUSAN', bold: true, size: 26, font: FONT_FAMILY, color: GREEN_DARK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 60 },
          children: [new TextRun({ text: `Nomor: ${noSurat}`, size: 22, font: FONT_FAMILY, bold: true })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 20 },
          children: [new TextRun({ text: 'TENTANG', bold: true, size: 22, font: FONT_FAMILY })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [new TextRun({ text: 'PEMBERIAN SANKSI DISIPLIN BERUPA SKORSING SEMENTARA', bold: true, size: 24, font: FONT_FAMILY, color: GREEN_MID })],
        }),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 120 },
          children: [new TextRun({ text: 'Bismillāhirraḥmānirraḥīm', italics: true, size: 22, font: FONT_FAMILY, bold: true })],
        }),

        createParagraf('Yang bertanda tangan di bawah ini:', { bold: true }),
        createKvTable([
          ['Nama', kepsek],
          ['Jabatan', jabatanKepala],
        ]),

        new Paragraph({ spacing: { before: 60, after: 40 }, children: [new TextRun({ text: 'dengan ini menetapkan keputusan terhadap:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createKvTable([
          ['Nama Santri', data.namaSantri],
          ['NIS / NISN', data.nis || '-'],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
          ['Asrama / Musyrif', asramaMusyrifStr],
        ]),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'MENIMBANG:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('1. Bahwa setiap santri wajib menaati seluruh tata tertib, peraturan, ketentuan, dan disiplin yang berlaku di Pondok Pesantren Islamic Centre At-Tauhid.', { indent: true }),
        createParagraf(`2. Bahwa yang bersangkutan telah melakukan beberapa pelanggaran tata tertib pesantren berupa "${data.jenisPelanggaran}" yang tercatat dalam sistem pembinaan dengan akumulasi ${data.totalPoin} poin.`, { indent: true }),
        createParagraf('3. Bahwa terhadap yang bersangkutan telah diberikan pembinaan, teguran, arahan, dan/atau sanksi sesuai tahapan pembinaan yang berlaku.', { indent: true }),
        createParagraf('4. Bahwa berdasarkan akumulasi pelanggaran dan poin yang telah diperoleh, diperlukan tindakan pembinaan yang lebih tegas agar yang bersangkutan menyadari kesalahan, memperbaiki perilaku, dan tidak mengulangi pelanggaran.', { indent: true }),
        createParagraf(`5. Bahwa demi menjaga ketertiban, kedisiplinan, keamanan, dan suasana pendidikan di lingkungan pesantren, dipandang perlu menetapkan sanksi berupa skorsing sementara (${data.tahapSanksi}).`, { indent: true }),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'MENGINGAT:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf("1. Al-Qur'an dan Sunnah sebagai landasan pembinaan akhlak dan kedisiplinan santri.", { indent: true }),
        createParagraf('2. Peraturan dan Tata Tertib Santri Pondok Pesantren Islamic Centre At-Tauhid.', { indent: true }),
        createParagraf('3. Ketentuan sistem poin pelanggaran dan pembinaan santri yang berlaku di Pondok Pesantren Islamic Centre At-Tauhid.', { indent: true }),
        createParagraf('4. Hasil catatan pembinaan dan rekapitulasi pelanggaran santri yang bersangkutan.', { indent: true }),

        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 20 }, children: [new TextRun({ text: 'MEMUTUSKAN:', size: 24, font: FONT_FAMILY, bold: true })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 80 }, children: [new TextRun({ text: 'MENETAPKAN:', size: 22, font: FONT_FAMILY, bold: true })] }),

        createParagraf(`KESATU : Memberikan Sanksi Disiplin Berupa Skorsing Sementara (${data.tahapSanksi}) kepada:`, { bold: true }),
        createKvTable([
          ['Nama Santri', data.namaSantri],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
          ['Hari / Tanggal Mulai', data.tanggalSkorsingMulai || '___'],
          ['Sampai dengan', data.tanggalSkorsingSelesai || '___'],
        ], 32, 64),

        createParagraf('KEDUA : Selama masa skorsing, santri yang bersangkutan tidak diperkenankan mengikuti kegiatan pembelajaran dan/atau kegiatan kepesantrenan sebagaimana ketentuan yang ditetapkan oleh pihak pesantren, dan wajib menjalankan ketentuan pembinaan yang diberikan oleh pesantren.', { spacingBefore: 60 }),
        createParagraf('KETIGA : Selama masa skorsing, santri tetap berkewajiban menjaga adab, nama baik diri sendiri, keluarga, dan Pondok Pesantren Islamic Centre At-Tauhid serta tidak melakukan tindakan yang bertentangan dengan ketentuan pesantren.'),
        createParagraf('KEEMPAT : Orang tua/wali santri diharapkan mengambil peran aktif dalam proses pembinaan selama masa skorsing, melakukan pendampingan, serta memastikan santri memahami dan menyadari kesalahan yang telah dilakukan.'),
        createParagraf('KELIMA : Sebelum kembali mengikuti kegiatan pesantren, santri wajib mengikuti proses evaluasi dan pembinaan yang ditentukan oleh pihak pesantren sebagai bagian dari persyaratan pengaktifan kembali status santri.'),
        createParagraf('KEENAM : Apabila setelah diberikan pembinaan dan sanksi ini santri kembali melakukan pelanggaran berat atau mengulangi pelanggaran secara berulang, maka pihak pesantren dapat memberikan sanksi lanjutan sesuai dengan tingkat pelanggaran dan ketentuan tata tertib pesantren.'),
        createParagraf('KETUJUH : Keputusan ini berlaku sejak tanggal ditetapkan dan akan ditinjau kembali apabila terdapat kekeliruan atau perkembangan yang memerlukan perubahan keputusan.'),

        createParagraf('Demikian Surat Keputusan ini dibuat untuk dapat dipahami, dilaksanakan, dan menjadi perhatian bersama. Sanksi ini diberikan bukan semata-mata sebagai bentuk hukuman, tetapi sebagai upaya pembinaan agar santri menyadari kesalahan, memperbaiki diri, dan kembali menjalankan kehidupan pendidikan di pesantren dengan disiplin dan tanggung jawab.', { spacingBefore: 80, spacingAfter: 120 }),

        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
                  children: [new Paragraph({ children: [new TextRun({ text: '', size: 22 })] })],
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
                  children: [
                    new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Ditetapkan di : Pangkalpinang', size: 22, font: FONT_FAMILY })] }),
                    new Paragraph({ spacing: { before: 0, after: 40 }, children: [new TextRun({ text: `Pada tanggal  : ${data.tanggalPertemuan || data.tanggalSkorsingMulai || '___'}`, size: 22, font: FONT_FAMILY })] }),
                    new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: jabatanKepala, size: 22, font: FONT_FAMILY, bold: true })] }),
                    new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Pondok Pesantren Islamic Centre At-Tauhid', size: 22, font: FONT_FAMILY, bold: true })] }),
                    ...createGarisKosong(4),
                    new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text: `( ${kepsek} )`, size: 22, font: FONT_FAMILY, bold: true, underline: {} })] }),
                  ],
                }),
              ],
            }),
          ],
        }),

        ...createGarisKosong(2),
        new Paragraph({
          border: { top: { style: BorderStyle.DASHED, size: 8, color: '888888' } },
          spacing: { before: 120, after: 80 },
          children: [new TextRun({ text: '', size: 4 })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 40 },
          children: [new TextRun({ text: 'PERNYATAAN ORANG TUA / WALI SANTRI', bold: true, size: 24, font: FONT_FAMILY, color: GREEN_DARK, underline: {} })],
        }),

        createParagraf('Saya yang bertanda tangan di bawah ini:', { bold: true }),
        createKvTable([
          ['Nama Orang Tua / Wali', data.namaWali || '_______________________________________'],
          ['Nama Santri', data.namaSantri],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
        ]),

        createParagraf('telah menerima, membaca, dan memahami Surat Keputusan Pemberian Sanksi Disiplin Berupa Skorsing Sementara ini.', { spacingBefore: 60 }),
        createParagraf('Saya bersedia bekerja sama dengan pihak pesantren dalam proses pembinaan santri dan memberikan pendampingan agar santri tidak mengulangi pelanggaran yang telah dilakukan.'),
        createParagraf('Demikian pernyataan ini dibuat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya.', { spacingAfter: 80 }),

        createTtdDua(
          'Santri yang Bersangkutan,',
          data.namaSantri,
          'Orang Tua / Wali Santri,',
          data.namaWali || '_______________________',
          `Pangkalpinang, ${data.tanggalPertemuan || data.tanggalSkorsingMulai || '___'}`
        ),
      ],
    }],
  });

  return await Packer.toBlob(doc);
}

// ══════════════════════════════════════════════════════════════════════════════
// 2. GENERATOR FORM TUGAS PEMBINAAN SANTRI
// ══════════════════════════════════════════════════════════════════════════════
export async function generateTugasPembinaanDocx(data: ArsipSanksiData): Promise<Blob> {
  const logo = await getLogoBuffer();
  const year = new Date().getFullYear();
  const asramaMusyrifStr = formatAsramaDanMusyrif(data.asrama, data.namaMusyrif, data.tingkat);

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1200, right: 1200, bottom: 1200, left: 1440 } } },
      children: [
        createKopSurat(logo),
        createGarisPemisah(),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'FORM TUGAS PEMBINAAN SANTRI', bold: true, size: 26, font: FONT_FAMILY, color: GREEN_DARK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: [new TextRun({ text: 'SELAMA MASA SKORSING', bold: true, size: 22, font: FONT_FAMILY, color: GREEN_MID })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [new TextRun({ text: `Nomor Formulir : FRM/KESAN/${data.tahapSanksi}/${year}`, size: 20, font: FONT_FAMILY, italics: true })],
        }),

        new Paragraph({ spacing: { before: 60, after: 40 }, children: [new TextRun({ text: 'A. IDENTITAS SANTRI', size: 22, font: FONT_FAMILY, bold: true })] }),
        createKvTable([
          ['Nama Santri', data.namaSantri],
          ['NIS / NISN', data.nis || '-'],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
          ['Asrama / Musyrif', asramaMusyrifStr],
          ['Tanggal Mulai Skorsing', data.tanggalSkorsingMulai || '___'],
          ['Tanggal Berakhir', data.tanggalSkorsingSelesai || '___'],
        ]),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'B. DASAR PEMBINAAN', size: 22, font: FONT_FAMILY, bold: true })] }),
        createKvTable([
          ['Total Poin Pelanggaran', `${data.totalPoin} Poin (${data.tahapSanksi})`],
          ['Jenis Pelanggaran Utama', data.jenisPelanggaran],
          ['Riwayat Pembinaan Sebelumnya', data.kronologi || '-'],
        ]),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'C. TUGAS PEMBINAAN', size: 22, font: FONT_FAMILY, bold: true })] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({ width: { size: 8, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'No.', bold: true, size: 20, font: FONT_FAMILY })] })] }),
                new TableCell({ width: { size: 45, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: 'Tugas Pembinaan', bold: true, size: 20, font: FONT_FAMILY })] })] }),
                new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Target', bold: true, size: 20, font: FONT_FAMILY })] })] }),
                new TableCell({ width: { size: 17, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Batas Waktu', bold: true, size: 20, font: FONT_FAMILY })] })] }),
                new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Verifikasi', bold: true, size: 20, font: FONT_FAMILY })] })] }),
              ],
            }),
            ...[
              ['1', 'Refleksi Tertulis Kesalahan Diri', 'Selesai', data.tanggalSkorsingSelesai || '___', '☐'],
              ['2', 'Materi Pembinaan & Resume Kitab Adab', 'Selesai', data.tanggalSkorsingSelesai || '___', '☐'],
              ['3', 'Surat Komitmen & Ikrar Perbaikan', 'Selesai', data.tanggalSkorsingSelesai || '___', '☐'],
              ['4', 'Tugas Khusus Sesuai Jenis Pelanggaran', 'Selesai', data.tanggalSkorsingSelesai || '___', '☐'],
              ['5', 'Target Qur’ani / Muraja’ah Tahfizh Harian', 'Tuntas', data.tanggalSkorsingSelesai || '___', '☐'],
              ['6', 'Evaluasi Wawancara dengan Pembina', 'Lulus', 'Hari Reaktivasi', '☐'],
            ].map(([no, tugas, target, batas, cek]) =>
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: no, size: 20, font: FONT_FAMILY })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: tugas, size: 20, font: FONT_FAMILY })] })] }),
                  new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: target, size: 20, font: FONT_FAMILY })] }),],
                  }),
                  new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: batas, size: 20, font: FONT_FAMILY })] })] }),
                  new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: cek, size: 20, font: FONT_FAMILY })] })] }),
                ],
              })
            ),
          ],
        }),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'D. REFLEKSI SANTRI', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('1. Pelanggaran yang saya lakukan:'),
        createParagraf('____________________________________________________________________________________', { color: '888888' }),
        createParagraf('2. Mengapa saya melakukan pelanggaran tersebut?'),
        createParagraf('____________________________________________________________________________________', { color: '888888' }),
        createParagraf('3. Apa dampaknya terhadap diri saya dan orang lain?'),
        createParagraf('____________________________________________________________________________________', { color: '888888' }),
        createParagraf('4. Apa yang seharusnya saya lakukan?'),
        createParagraf('____________________________________________________________________________________', { color: '888888' }),
        createParagraf('5. Apa yang akan saya lakukan agar tidak mengulanginya?'),
        createParagraf('____________________________________________________________________________________', { color: '888888' }),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'E. KOMITMEN PERBAIKAN', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('Saya menyadari bahwa pelanggaran yang saya lakukan bertentangan dengan tata tertib dan nilai-nilai pembinaan Pondok Pesantren Islamic Centre At-Tauhid. Saya bersedia memperbaiki diri, menaati peraturan, menerima pembinaan, dan bertanggung jawab atas tindakan saya.'),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'F. VERIFIKASI PEMBINA', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('☐ Tugas selesai dan memenuhi standar.\n☐ Tugas selesai tetapi perlu perbaikan.\n☐ Tugas belum selesai.'),
        createParagraf('Catatan Pembina : _________________________________________________________________'),

        createTtdDua(
          'Santri yang Bersangkutan,',
          data.namaSantri,
          'Musyrif / Pembina Asrama,',
          formatNamaMusyrif(data.namaMusyrif, data.tingkat),
          `Pangkalpinang, ${data.tanggalSkorsingSelesai || '___'}`
        ),
      ],
    }],
  });

  return await Packer.toBlob(doc);
}

// ══════════════════════════════════════════════════════════════════════════════
// 3. GENERATOR BERITA ACARA PERTEMUAN WALI
// ══════════════════════════════════════════════════════════════════════════════
export async function generateBeritaAcaraDocx(data: ArsipSanksiData): Promise<Blob> {
  const logo = await getLogoBuffer();
  const year = new Date().getFullYear();
  const kepsek = resolveKepalaSekolah(data.tingkat, data.namaKepalaSekolah);
  const jabatanKepala = getJabatanKepalaLembaga(data.tingkat);
  const asramaMusyrifStr = formatAsramaDanMusyrif(data.asrama, data.namaMusyrif, data.tingkat);
  const namaMusyrifFormatted = formatNamaMusyrif(data.namaMusyrif, data.tingkat);

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1200, right: 1200, bottom: 1200, left: 1440 } } },
      children: [
        createKopSurat(logo),
        createGarisPemisah(),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'BERITA ACARA', bold: true, size: 26, font: FONT_FAMILY, color: GREEN_DARK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: [new TextRun({ text: 'PERTEMUAN DAN PEMBINAAN ORANG TUA/WALI SANTRI', bold: true, size: 22, font: FONT_FAMILY, color: GREEN_MID })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [new TextRun({ text: `Nomor : BA/KESAN/${data.tahapSanksi}/${year}`, size: 20, font: FONT_FAMILY, italics: true })],
        }),

        createParagraf(`Pada hari ini, tanggal ${data.tanggalPertemuan || data.tanggalSkorsingMulai || '___'}, telah dilaksanakan pertemuan pembinaan terhadap:`),
        createKvTable([
          ['Nama Santri', data.namaSantri],
          ['NIS / NISN', data.nis || '-'],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
          ['Asrama / Musyrif', asramaMusyrifStr],
        ]),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'PIHAK YANG HADIR:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createKvTable([
          ['Orang Tua / Wali', `${data.namaWali} (${data.hubunganWali || 'Orang Tua'})`],
          ['Santri', data.namaSantri],
          ['Musyrif Asrama', namaMusyrifFormatted],
          ['Wali Kelas', `Wali Kelas ${data.kelas}`],
          ['Perwakilan Kesantrian', 'Bagian Kesiswaan & Kedisiplinan'],
          [jabatanKepala, kepsek],
        ]),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'AGENDA PERTEMUAN:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('☑ Pembahasan pelanggaran santri\n☑ Evaluasi akumulasi poin\n☑ Pembinaan khusus\n☑ Pelaksanaan skorsing\n☑ Persiapan reaktivasi'),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'HASIL PEMBAHASAN:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf(`Berdasarkan catatan pelanggaran "${data.jenisPelanggaran}" dengan akumulasi ${data.totalPoin} poin (${data.tahapSanksi}), santri diberikan sanksi skorsing pembinaan sementara.`),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'KESEPAKATAN PEMBINAAN:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('1. Santri akan menyelesaikan tugas pembinaan yang telah ditetapkan.', { indent: true }),
        createParagraf('2. Orang tua/wali akan melakukan pendampingan selama masa pembinaan.', { indent: true }),
        createParagraf('3. Santri akan mengikuti evaluasi yang ditentukan pesantren.', { indent: true }),
        createParagraf('4. Reaktivasi santri mengikuti hasil evaluasi dan keputusan pihak yang berwenang.', { indent: true }),
        createParagraf('5. Apabila terjadi pelanggaran kembali, penanganan akan mengikuti ketentuan tata tertib pesantren.', { indent: true }),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'CATATAN ORANG TUA / WALI:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('Orang tua/wali menerima keputusan pembinaan ini demi perbaikan santri.'),

        createParagraf('Demikian berita acara ini dibuat sebagai dokumentasi resmi proses pembinaan santri.', { spacingBefore: 60, spacingAfter: 100 }),

        createTtdDua(
          'Orang Tua / Wali,',
          data.namaWali || '_______________________',
          'Santri,',
          data.namaSantri,
          `Pangkalpinang, ${data.tanggalPertemuan || data.tanggalSkorsingMulai || '___'}`
        ),

        ...createGarisKosong(1),
        createTtdDua(
          'Musyrif Asrama,',
          namaMusyrifFormatted,
          'Perwakilan Kesantrian,',
          'Bagian Kesiswaan'
        ),

        ...createGarisKosong(1),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'Mengetahui,', size: 22, font: FONT_FAMILY })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 60 },
          children: [new TextRun({ text: `${jabatanKepala},`, size: 22, font: FONT_FAMILY, bold: true })],
        }),
        ...createGarisKosong(3),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [new TextRun({ text: `( ${kepsek} )`, size: 22, font: FONT_FAMILY, bold: true, underline: {} })],
        }),
      ],
    }],
  });

  return await Packer.toBlob(doc);
}

// ══════════════════════════════════════════════════════════════════════════════
// 4. GENERATOR SURAT PERNYATAAN KESANGGUPAN
// ══════════════════════════════════════════════════════════════════════════════
export async function generatePernyataanDocx(data: ArsipSanksiData): Promise<Blob> {
  const logo = await getLogoBuffer();
  const asramaMusyrifStr = formatAsramaDanMusyrif(data.asrama, data.namaMusyrif, data.tingkat);
  const namaMusyrifFormatted = formatNamaMusyrif(data.namaMusyrif, data.tingkat);

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1200, right: 1200, bottom: 1200, left: 1440 } } },
      children: [
        createKopSurat(logo),
        createGarisPemisah(),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'SURAT PERNYATAAN', bold: true, size: 26, font: FONT_FAMILY, color: GREEN_DARK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [new TextRun({ text: 'KESANGGUPAN MEMATUHI TATA TERTIB DAN PEMBINAAN', bold: true, size: 22, font: FONT_FAMILY, color: GREEN_MID })],
        }),

        createParagraf('Saya yang bertanda tangan di bawah ini:', { bold: true }),
        createKvTable([
          ['Nama Santri', data.namaSantri],
          ['NIS / NISN', data.nis || '-'],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
          ['Asrama / Musyrif', asramaMusyrifStr],
        ]),

        createParagraf('Dengan ini menyatakan bahwa saya telah melakukan pelanggaran tata tertib pesantren sebagaimana tercatat dalam administrasi pembinaan santri.', { spacingBefore: 60 }),
        createParagraf('Saya telah menerima pembinaan dan sanksi dari pihak Pondok Pesantren Islamic Centre At-Tauhid.'),
        createParagraf('Setelah menjalani proses pembinaan, dengan kesadaran dan tanpa paksaan saya menyatakan:'),

        createParagraf('1. Mengakui kesalahan dan bertanggung jawab atas pelanggaran yang telah saya lakukan.', { indent: true }),
        createParagraf('2. Bersedia menaati seluruh tata tertib dan ketentuan pesantren.', { indent: true }),
        createParagraf('3. Bersedia menerima pembinaan apabila melakukan pelanggaran.', { indent: true }),
        createParagraf('4. Tidak akan mengulangi pelanggaran yang sama maupun pelanggaran lainnya.', { indent: true }),
        createParagraf('5. Bersedia menerima konsekuensi sesuai tata tertib apabila kembali melakukan pelanggaran.', { indent: true }),
        createParagraf('6. Bersedia mengikuti pemantauan khusus apabila ditetapkan oleh pihak pesantren.', { indent: true }),
        createParagraf('7. Bersedia menjaga nama baik diri sendiri, keluarga, dan Pondok Pesantren Islamic Centre At-Tauhid.', { indent: true }),

        createParagraf('Demikian pernyataan ini saya buat dengan sebenar-benarnya dan penuh tanggung jawab.', { spacingBefore: 60, spacingAfter: 100 }),

        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
                  children: [new Paragraph({ children: [new TextRun({ text: '', size: 22 })] })],
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
                  children: [
                    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: `Pangkalpinang, ${data.tanggalPertemuan || data.tanggalSkorsingMulai || '___'}`, size: 22, font: FONT_FAMILY })] }),
                    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Santri yang membuat pernyataan,', size: 22, font: FONT_FAMILY, bold: true })] }),
                    ...createGarisKosong(4),
                    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: `( ${data.namaSantri} )`, size: 22, font: FONT_FAMILY, bold: true, underline: {} })] }),
                  ],
                }),
              ],
            }),
          ],
        }),

        ...createGarisKosong(1),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'Mengetahui,', size: 22, font: FONT_FAMILY, bold: true })],
        }),
        createTtdDua(
          'Orang Tua / Wali,',
          data.namaWali || '_______________________',
          'Musyrif Asrama,',
          namaMusyrifFormatted
        ),
      ],
    }],
  });

  return await Packer.toBlob(doc);
}

// ══════════════════════════════════════════════════════════════════════════════
// 5. GENERATOR FORM EVALUASI KELAYAKAN REAKTIVASI SANTRI
// ══════════════════════════════════════════════════════════════════════════════
export async function generateEvaluasiReaktivasiDocx(data: ArsipSanksiData): Promise<Blob> {
  const logo = await getLogoBuffer();
  const year = new Date().getFullYear();
  const kepsek = resolveKepalaSekolah(data.tingkat, data.namaKepalaSekolah);
  const jabatanKepala = getJabatanKepalaLembaga(data.tingkat);
  const asramaMusyrifStr = formatAsramaDanMusyrif(data.asrama, data.namaMusyrif, data.tingkat);
  const namaMusyrifFormatted = formatNamaMusyrif(data.namaMusyrif, data.tingkat);

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1200, right: 1200, bottom: 1200, left: 1440 } } },
      children: [
        createKopSurat(logo),
        createGarisPemisah(),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'FORM EVALUASI KELAYAKAN REAKTIVASI SANTRI', bold: true, size: 26, font: FONT_FAMILY, color: GREEN_DARK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [new TextRun({ text: `Nomor Formulir : EVL/REAKTIVASI/${data.tahapSanksi}/${year}`, size: 20, font: FONT_FAMILY, italics: true })],
        }),

        new Paragraph({ spacing: { before: 60, after: 40 }, children: [new TextRun({ text: 'A. IDENTITAS SANTRI', size: 22, font: FONT_FAMILY, bold: true })] }),
        createKvTable([
          ['Nama Santri', data.namaSantri],
          ['NIS / NISN', data.nis || '-'],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
          ['Asrama / Musyrif', asramaMusyrifStr],
          ['Masa Skorsing', `${data.tanggalSkorsingMulai || '___'} s.d. ${data.tanggalSkorsingSelesai || '___'}`],
          ['Tanggal Evaluasi', data.tanggalSkorsingSelesai || '___'],
          ['Tim Penilai / Pembina', `${namaMusyrifFormatted} & Tim Kesantrian`],
        ]),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'B. INDIKATOR EVALUASI KELAYAKAN', size: 22, font: FONT_FAMILY, bold: true })] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({ width: { size: 8, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'No.', bold: true, size: 20, font: FONT_FAMILY })] })] }),
                new TableCell({ width: { size: 52, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: 'Aspek & Indikator Evaluasi', bold: true, size: 20, font: FONT_FAMILY })] })] }),
                new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Status', bold: true, size: 20, font: FONT_FAMILY })] })] }),
                new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Keterangan', bold: true, size: 20, font: FONT_FAMILY })] })] }),
              ],
            }),
            ...[
              ['1', 'Penyelesaian Tugas Refleksi Tertulis', 'Memenuhi / Belum', 'Lengkap & Rapi'],
              ['2', 'Pemahaman Kesalahan & Komitmen Tidak Mengulangi', 'Memenuhi / Belum', 'Sadar & Ikhlas'],
              ['3', 'Pelaksanaan Target Pembinaan Khusus / Tahfizh', 'Memenuhi / Belum', 'Tuntas'],
              ['4', 'Sikap, Adab, dan Etika Saat Wawancara Evaluasi', 'Memenuhi / Belum', 'Sopan & Khusyuk'],
              ['5', 'Keterlibatan & Pendampingan Orang Tua/Wali', 'Memenuhi / Belum', 'Kooperatif'],
              ['6', 'Rekomendasi Musyrif / Pembina Asrama', 'Rekomendasi / Belum', 'Layak Aktif'],
            ].map(([no, aspek, status, ket]) =>
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: no, size: 20, font: FONT_FAMILY })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: aspek, size: 20, font: FONT_FAMILY })] })] }),
                  new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: status, size: 20, font: FONT_FAMILY })] })] }),
                  new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: ket, size: 20, font: FONT_FAMILY })] })] }),
                ],
              })
            ),
          ],
        }),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'C. KESIMPULAN HASIL EVALUASI', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('☑ A. LAYAK AKTIF KEMBALI — Santri telah memenuhi seluruh persyaratan evaluasi.\n☐ B. AKTIF KEMBALI DENGAN PEMANTAUAN KHUSUS — Santri aktif dengan pengawasan intensif.\n☐ C. BELUM LAYAK AKTIF KEMBALI — Santri wajib memperpanjang masa pembinaan.'),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'D. CATATAN & REKOMENDASI PEMBINA', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('Santri menunjukkan itikad baik untuk memperbaiki diri dan siap kembali mengikuti KBM dan halaqah tahfizh.'),

        createTtdDua(
          'Musyrif Asrama / Penilai,',
          namaMusyrifFormatted,
          'Kepala Bidang Kesantrian,',
          'Bagian Kesiswaan & Kedisiplinan',
          `Pangkalpinang, ${data.tanggalSkorsingSelesai || '___'}`
        ),

        ...createGarisKosong(1),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'Menyetujui,', size: 22, font: FONT_FAMILY })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 60 },
          children: [new TextRun({ text: `${jabatanKepala},`, size: 22, font: FONT_FAMILY, bold: true })],
        }),
        ...createGarisKosong(3),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [new TextRun({ text: `( ${kepsek} )`, size: 22, font: FONT_FAMILY, bold: true, underline: {} })],
        }),
      ],
    }],
  });

  return await Packer.toBlob(doc);
}

// ══════════════════════════════════════════════════════════════════════════════
// 6. GENERATOR SURAT KEPUTUSAN REAKTIVASI STATUS SANTRI
// ══════════════════════════════════════════════════════════════════════════════
export async function generateSKReaktivasiDocx(data: ArsipSanksiData): Promise<Blob> {
  const logo = await getLogoBuffer();
  const kepsek = resolveKepalaSekolah(data.tingkat, data.namaKepalaSekolah);
  const jabatanKepala = getJabatanKepalaLembaga(data.tingkat);
  const asramaMusyrifStr = formatAsramaDanMusyrif(data.asrama, data.namaMusyrif, data.tingkat);
  const romanMonth = getRomanMonth(new Date().getMonth());
  const year = new Date().getFullYear();
  const noSurat = `01/SK-REAKTIVASI/IC-AT/${romanMonth}/${year}`;

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1200, right: 1200, bottom: 1200, left: 1440 } } },
      children: [
        createKopSurat(logo),
        createGarisPemisah(),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 20 },
          children: [new TextRun({ text: 'SURAT KEPUTUSAN', bold: true, size: 26, font: FONT_FAMILY, color: GREEN_DARK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: [new TextRun({ text: 'TENTANG', bold: true, size: 22, font: FONT_FAMILY })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 60 },
          children: [new TextRun({ text: 'REAKTIVASI STATUS SANTRI PASCA SKORSING', bold: true, size: 24, font: FONT_FAMILY, color: GREEN_MID })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [new TextRun({ text: `Nomor: ${noSurat}`, size: 22, font: FONT_FAMILY, bold: true })],
        }),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 120 },
          children: [new TextRun({ text: 'Bismillāhirraḥmānirraḥīm', italics: true, size: 22, font: FONT_FAMILY, bold: true })],
        }),

        createParagraf('Yang bertanda tangan di bawah ini:', { bold: true }),
        createKvTable([
          ['Nama', kepsek],
          ['Jabatan', jabatanKepala],
        ]),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'MENIMBANG:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('1. Bahwa Pondok Pesantren Islamic Centre At-Tauhid berkewajiban menyelenggarakan pembinaan santri secara terarah, objektif, dan bertanggung jawab.', { indent: true }),
        createParagraf(`2. Bahwa santri yang bersangkutan sebelumnya telah diberikan sanksi disiplin berupa skorsing berdasarkan Surat Keputusan Sanksi (${data.tahapSanksi}).`, { indent: true }),
        createParagraf('3. Bahwa selama masa skorsing yang bersangkutan telah menjalani proses pembinaan dan evaluasi.', { indent: true }),
        createParagraf('4. Bahwa berdasarkan hasil evaluasi, yang bersangkutan dinyatakan memenuhi persyaratan untuk kembali mengikuti kegiatan pendidikan dan kepesantrenan.', { indent: true }),

        new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: 'MENGINGAT:', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('1. Tata Tertib Santri Pondok Pesantren Islamic Centre At-Tauhid.', { indent: true }),
        createParagraf('2. Sistem poin pelanggaran dan pembinaan santri.', { indent: true }),
        createParagraf('3. SOP Penanganan Pelanggaran, Skorsing, dan Reaktivasi Santri.', { indent: true }),
        createParagraf(`4. Hasil evaluasi pembinaan santri tanggal ${data.tanggalSkorsingSelesai || '___'}.`, { indent: true }),

        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 20 }, children: [new TextRun({ text: 'MEMUTUSKAN:', size: 24, font: FONT_FAMILY, bold: true })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 80 }, children: [new TextRun({ text: 'MENETAPKAN:', size: 22, font: FONT_FAMILY, bold: true })] }),

        createParagraf('KESATU : Mengaktifkan kembali status santri:', { bold: true }),
        createKvTable([
          ['Nama Santri', data.namaSantri],
          ['NIS / NISN', data.nis || '-'],
          ['Kelas / Lembaga', `${data.kelas} (${data.tingkat})`],
          ['Asrama / Musyrif', asramaMusyrifStr],
          ['Terhitung Sejak', data.tanggalSkorsingSelesai || '___'],
        ], 32, 64),

        createParagraf('KEDUA : Dengan keputusan ini, santri yang bersangkutan diperbolehkan kembali mengikuti kegiatan pendidikan dan kepesantrenan sesuai ketentuan yang berlaku.', { spacingBefore: 60 }),
        createParagraf('KETIGA : Santri yang bersangkutan wajib menaati seluruh tata tertib pesantren, menjaga adab dan kedisiplinan, menjalankan pembinaan lanjutan apabila ditetapkan, mengikuti pemantauan khusus, dan tidak mengulangi pelanggaran yang telah dilakukan maupun pelanggaran lainnya.'),
        createParagraf('KEEMPAT : Apabila yang bersangkutan kembali melakukan pelanggaran, pihak pesantren berhak melakukan penanganan dan memberikan sanksi sesuai tata tertib yang berlaku dengan mempertimbangkan riwayat pembinaan sebelumnya.'),
        createParagraf('KELIMA : Keputusan ini berlaku sejak tanggal ditetapkan.'),

        createParagraf('Demikian Surat Keputusan ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.', { spacingBefore: 80, spacingAfter: 120 }),

        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
                  children: [new Paragraph({ children: [new TextRun({ text: '', size: 22 })] })],
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: { top: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL } },
                  children: [
                    new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Ditetapkan di : Pangkalpinang', size: 22, font: FONT_FAMILY })] }),
                    new Paragraph({ spacing: { before: 0, after: 40 }, children: [new TextRun({ text: `Pada tanggal  : ${data.tanggalSkorsingSelesai || '___'}`, size: 22, font: FONT_FAMILY })] }),
                    new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: jabatanKepala, size: 22, font: FONT_FAMILY, bold: true })] }),
                    new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Pondok Pesantren Islamic Centre At-Tauhid', size: 22, font: FONT_FAMILY, bold: true })] }),
                    ...createGarisKosong(4),
                    new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text: `( ${kepsek} )`, size: 22, font: FONT_FAMILY, bold: true, underline: {} })] }),
                  ],
                }),
              ],
            }),
          ],
        }),

        ...createGarisKosong(2),
        createParagraf('TEMBUSAN:', { bold: true }),
        createParagraf('1. Ketua Yayasan At-Tauhid Al-Islamy\n2. Kepala Bidang Kesantrian\n3. Wali Kelas\n4. Musyrif / Musyrifah Asrama\n5. Arsip', { size: 20 }),
      ],
    }],
  });

  return await Packer.toBlob(doc);
}

// ══════════════════════════════════════════════════════════════════════════════
// 7. GENERATOR SOP PENANGANAN PELANGGARAN DAN SKORSING RESMI
// ══════════════════════════════════════════════════════════════════════════════
export async function generateSOPProsedurDocx(data?: ArsipSanksiData): Promise<Blob> {
  const logo = await getLogoBuffer();
  const kepsek = resolveKepalaSekolah(data?.tingkat, data?.namaKepalaSekolah);
  const jabatanKepala = getJabatanKepalaLembaga(data?.tingkat);

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1200, right: 1200, bottom: 1200, left: 1440 } } },
      children: [
        createKopSurat(logo),
        createGarisPemisah(),

        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [new TextRun({ text: 'STANDAR OPERASIONAL PROSEDUR (SOP)', bold: true, size: 26, font: FONT_FAMILY, color: GREEN_DARK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: [new TextRun({ text: 'PENANGANAN PELANGGARAN, SKORSING, DAN REAKTIVASI SANTRI', bold: true, size: 22, font: FONT_FAMILY, color: GREEN_MID })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [new TextRun({ text: 'Nomor Dokumen : SOP/KESAN/SKORSING/2026  |  Status : Dokumen Resmi Internal', size: 18, font: FONT_FAMILY, italics: true })],
        }),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'A. TUJUAN', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('1. Menjamin penanganan pelanggaran santri dilakukan secara objektif, bertahap, adil, dan terdokumentasi.\n2. Menjadikan sistem poin sebagai alat pembinaan, bukan sekadar alat penghukuman.\n3. Memberikan konsekuensi yang jelas terhadap pelanggaran berulang atau pelanggaran berat.\n4. Melibatkan orang tua/wali dalam proses pembinaan.\n5. Memastikan santri yang kembali aktif telah menjalani proses evaluasi dan pembinaan.'),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'B. PRINSIP PEMBINAAN', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('1. Edukatif & Proporsional.\n2. Objektif berdasarkan fakta dan bukti.\n3. Bertahap sesuai tingkat pelanggaran.\n4. Konsisten dan tidak diskriminatif.\n5. Menjaga kehormatan dan martabat santri.\n6. Berorientasi pada perbaikan perilaku dan pemulihan adab.'),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'C. TINGKAT PENANGANAN', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('• Tahap I (Pembinaan Awal): Teguran, nasihat, pencatatan pelanggaran, dan input kredit poin.\n• Tahap II (Pembinaan Lanjutan): Pemanggilan santri, pembinaan musyrif/wali kelas, dan tugas pembinaan.\n• Tahap III (Pembinaan Khusus): Pemanggilan orang tua/wali, kontrak pernyataan, dan SP1 (31-50 poin).\n• Tahap IV (Skorsing Sementara): SP2/SP3 (51-90 poin) atau pelanggaran berat.'),

        new Paragraph({ spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'D. SYARAT REAKTIVASI SANTRI', size: 22, font: FONT_FAMILY, bold: true })] }),
        createParagraf('Santri tidak otomatis aktif hanya karena masa skorsing selesai. Santri wajib menyelesaikan seluruh tugas pembinaan, mengikuti wawancara evaluasi dengan pembina, menandatangani surat kesanggupan, dan mendapatkan persetujuan Mudir/Kepala Sekolah.'),

        createParagraf('Demikian SOP ini menjadi pedoman dalam melaksanakan penanganan pelanggaran dan pembinaan santri secara tertib, objektif, dan bertanggung jawab.', { spacingBefore: 80, spacingAfter: 120 }),

        createTtdDua(
          'Kepala Bidang Kesantrian,',
          'Bagian Kesiswaan & Kedisiplinan',
          `${jabatanKepala},`,
          kepsek,
          'Pangkalpinang, 2026'
        ),
      ],
    }],
  });

  return await Packer.toBlob(doc);
}

// ══════════════════════════════════════════════════════════════════════════════
// 8. ZIP BUNDLER: DOWNLOAD ALL 7 DOKUMEN LENGKAP
// ══════════════════════════════════════════════════════════════════════════════
export async function downloadSanksiZip(data: ArsipSanksiData): Promise<void> {
  const zip = new JSZip();

  const cleanName = data.namaSantri.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const tahap = data.tahapSanksi || 'SP';
  const folderName = `Berkas_Sanksi_${cleanName}_${tahap}`;
  const folder = zip.folder(folderName);

  const [
    skBlob,
    tugasBlob,
    baBlob,
    pernyataanBlob,
    evaluasiBlob,
    reaktivasiBlob,
    sopBlob
  ] = await Promise.all([
    generateSKSanksiDocx(data),
    generateTugasPembinaanDocx(data),
    generateBeritaAcaraDocx(data),
    generatePernyataanDocx(data),
    generateEvaluasiReaktivasiDocx(data),
    generateSKReaktivasiDocx(data),
    generateSOPProsedurDocx(data),
  ]);

  if (folder) {
    folder.file(`01_Surat_Keputusan_Sanksi_Disiplin_${cleanName}.docx`, skBlob);
    folder.file(`02_Form_Tugas_Pembinaan_${cleanName}.docx`, tugasBlob);
    folder.file(`03_Berita_Acara_Pertemuan_Wali_${cleanName}.docx`, baBlob);
    folder.file(`04_Surat_Pernyataan_Kesanggupan_${cleanName}.docx`, pernyataanBlob);
    folder.file(`05_Form_Evaluasi_Kelayakan_Reaktivasi_${cleanName}.docx`, evaluasiBlob);
    folder.file(`06_Surat_Keputusan_Reaktivasi_${cleanName}.docx`, reaktivasiBlob);
    folder.file(`07_SOP_Penanganan_Pelanggaran_dan_Skorsing.docx`, sopBlob);
  }

  const zipContent = await zip.generateAsync({ type: 'blob' });
  const dateStr = new Date().toISOString().split('T')[0];
  saveAs(zipContent, `Berkas_Sanksi_Lengkap_${cleanName}_${tahap}_${dateStr}.zip`);
}
