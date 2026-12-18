import { jsPDF } from 'jspdf';
import { 
  StudentDiniyahRaport, 
  DiniyahMapel, 
  getDefaultMapelForLembaga,
  calculatePredikat, 
  calculateKeterangan, 
  calculateRataRataSummary 
} from '@/config/diniyahCurriculumConfig';

interface GenerateRaportDiniyahOptions {
  doc?: jsPDF;
  raport: StudentDiniyahRaport;
  mapelList?: DiniyahMapel[];
  settings?: {
    nama_sekolah_kop?: string;
    nama_sekolah?: string;
    alamat_sekolah?: string;
    telp_email?: string;
    kepala_sekolah?: string;
    niy_kepala_sekolah?: string;
    tempat_default?: string;
    tanggal_default?: string;
    catatan_default?: string;
  };
  paperSize?: 'f4' | 'a4';
}

const getBase64Image = (src: string): Promise<{ ratio: number; dataURL: string | null }> => {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        const ratio = img.width && img.height ? (img.width / img.height) : 1;
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          try {
            const dataURL = canvas.toDataURL('image/png');
            resolve({ ratio, dataURL });
          } catch (e) {
            resolve({ ratio, dataURL: null });
          }
        } else {
          resolve({ ratio: 1, dataURL: null });
        }
      };
      img.onerror = () => resolve({ ratio: 1, dataURL: null });
      img.src = src;
    } catch {
      resolve({ ratio: 1, dataURL: null });
    }
  });
};

export const generateSingleRaportDiniyah = async ({
  doc: existingDoc,
  raport,
  mapelList,
  settings = {},
  paperSize = 'f4'
}: GenerateRaportDiniyahOptions): Promise<jsPDF> => {
  const isMTA = (raport.lembaga || '').toUpperCase().includes('MTA') || (raport.kelas || '').toUpperCase().includes('MTA');
  const useF4 = paperSize === 'f4' || isMTA;
  
  const pageWidth = useF4 ? 215 : 210;
  const pageHeight = useF4 ? 330 : 297;
  const margin = 14;

  const doc = existingDoc || new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: useF4 ? [215, 330] : 'a4'
  });

  const studentLembaga = raport.lembaga || (isMTA ? 'MTA' : 'SDITA');

  // Default Info Lembaga
  let defaultKop = "MANZHUMAH TAKHOSHUSH AL - QUR'AN";
  let defaultName = "MTA At-Tauhid";
  let defaultAddress = "Jl. Gerunggang dalam RT 09/RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang";
  let defaultTelpEmail = "Telp: 0852-6868-0049 E-mail: mtaattauhid@gmail.com";
  let defaultKepsek = "Azali";

  if (studentLembaga === 'SDITA') {
    defaultKop = "SD ISLAM TAHFIZH AL QUR'AN AT TAUHID";
    defaultName = "SDITA At-Tauhid";
    defaultAddress = "Jl. Jebung Dalam Kel. Jerambah Gantung Kec. Gabek Pangkal Pinang";
    defaultTelpEmail = "Telp: 0852-6868-0049 E-mail: sdita.attauhid@gmail.com";
    defaultKepsek = "Kepala Sekolah SDITA";
  } else if (studentLembaga === 'SMPITA') {
    defaultKop = "SMP ISLAM TAHFIZH AL-QUR'AN AT-TAUHID";
    defaultName = "SMPITA At-Tauhid";
    defaultAddress = "Jl. Gerunggang dalam RT 09/RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang";
    defaultTelpEmail = "Telp: 0852-6868-0049 E-mail: smpita.attauhid@gmail.com";
    defaultKepsek = "Kepala Sekolah SMPITA";
  } else if (studentLembaga === 'SMAITA') {
    defaultKop = "SMA ISLAM TAHFIZH AL QUR'AN AT-TAUHID";
    defaultName = "SMAITA At-Tauhid";
    defaultAddress = "Jl. Gerunggang dalam RT 09/RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang";
    defaultTelpEmail = "Telp: 0852-6868-0049 E-mail: smaita.attauhid@gmail.com";
    defaultKepsek = "Kepala Sekolah SMAITA";
  }

  const schoolNameKop = settings.nama_sekolah_kop || defaultKop;
  const schoolName = settings.nama_sekolah || defaultName;
  const schoolAddress = settings.alamat_sekolah || defaultAddress;
  const schoolTelpEmail = settings.telp_email || defaultTelpEmail;
  const kepalaSekolah = raport.kepala_sekolah || settings.kepala_sekolah || defaultKepsek;
  const waliKelas = raport.wali_kelas || 'Alim Ansori';
  const tempat = raport.tempat || settings.tempat_default || 'Pangkalpinang';
  const tanggal = raport.tanggal || settings.tanggal_default || '19 Desember 2025';

  const isSDITA = studentLembaga === 'SDITA';
  const logoBox = 22;
  const logoY = 6.5;
  const fitIntoBox = (ratio: number) => {
    let w = logoBox;
    let h = w / ratio;
    if (h > logoBox) {
      h = logoBox;
      w = h * ratio;
    }
    return { w, h, dx: (logoBox - w) / 2, dy: (logoBox - h) / 2 };
  };

  // Logo Kiri
  try {
    const leftLogoPath = isSDITA ? '/logo/logo Yayasan.png' : '/logo/ikon-ict.png';
    const { ratio: leftRatio, dataURL: leftData } = await getBase64Image(leftLogoPath);
    const leftFit = fitIntoBox(leftRatio);
    if (leftData) {
      doc.addImage(leftData, 'PNG', margin + leftFit.dx, logoY + leftFit.dy, leftFit.w, leftFit.h);
    }
  } catch (e) {
    // fallback ignore
  }

  // Logo Kanan
  try {
    let rightLogoPath = '/logo/logo-mta.png';
    if (studentLembaga === 'SDITA') rightLogoPath = '/logo/logo-sdita.png';
    else if (studentLembaga === 'SMPITA') rightLogoPath = '/logo/logo-smpita.png';
    else if (studentLembaga === 'SMAITA') rightLogoPath = '/logo/logo-smaita.png';

    const { ratio: rightRatio, dataURL: rightData } = await getBase64Image(rightLogoPath);
    const rightFit = fitIntoBox(rightRatio);
    if (rightData) {
      doc.addImage(rightData, 'PNG', pageWidth - margin - logoBox + rightFit.dx, logoY + rightFit.dy, rightFit.w, rightFit.h);
    }
  } catch (e) {
    // fallback ignore
  }

  // Kop Surat Text
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PONDOK PESANTREN', pageWidth / 2, 9.2, { align: 'center' });
  doc.setFontSize(11);
  doc.text('ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG', pageWidth / 2, 13.8, { align: 'center' });

  doc.setFontSize(12);
  doc.text(schoolNameKop, pageWidth / 2, 18.8, { align: 'center' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.text(schoolAddress, pageWidth / 2, 23.5, { align: 'center' });
  doc.text(schoolTelpEmail, pageWidth / 2, 27.0, { align: 'center' });

  // Double line border under Kop
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.7);
  doc.line(margin, 29.5, pageWidth - margin, 29.5);
  doc.setLineWidth(0.2);
  doc.line(margin, 30.3, pageWidth - margin, 30.3);

  // Title Raport (Spaced with breathing room below double lines)
  let yPos = 36.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const periodeText = (raport.periode || 'PAS') === 'PTS' ? 'PENILAIAN TENGAH SEMESTER' : 'PENILAIAN AKHIR SEMESTER';
  doc.text(`LAPORAN HASIL ${periodeText}`, pageWidth / 2, yPos, { align: 'center' });
  
  yPos += 4.5;
  doc.setFontSize(10);
  doc.text(`TAHUN AJARAN ${raport.tahun_ajaran || '2025/2026'}`, pageWidth / 2, yPos, { align: 'center' });

  // Identitas Siswa (2 Kolom)
  yPos += 6;
  doc.setFontSize(8.5);
  const semesterStr = (raport.semester === '1' || (raport.semester as any) === 1) ? 'I / Ganjil' : 'II / Genap';
  const idLabel = isMTA ? 'NIS' : 'NISN';
  const idValue = isMTA ? (raport.nis || '-') : (raport.nisn || raport.nis || '-');

  const studentInfoRows = [
    { label1: 'Nama Peserta Didik', val1: raport.nama || '-', label2: 'Kelas', val2: raport.kelas || '-' },
    { label1: idLabel, val1: idValue, label2: 'Semester', val2: semesterStr },
    { label1: 'Nama Sekolah', val1: schoolName, label2: 'Tahun Pelajaran', val2: raport.tahun_ajaran || '2025/2026' }
  ];

  studentInfoRows.forEach(row => {
    doc.setFont('helvetica', 'normal');
    doc.text(row.label1, margin, yPos);
    doc.text(':', margin + 30, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(row.val1, margin + 33, yPos);

    doc.setFont('helvetica', 'normal');
    doc.text(row.label2, margin + 115, yPos);
    doc.text(':', margin + 140, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(row.val2, margin + 143, yPos);

    yPos += 4.3;
  });

  // Table Setup
  yPos += 1;
  const tableWidth = pageWidth - 2 * margin;

  const colLines = [
    margin + 8,   // batas no & mapel
    margin + 75,  // batas mapel & kkm
    margin + 92,  // batas kkm & nilai
    margin + 114, // batas nilai & predikat
    margin + 140  // batas predikat & keterangan
  ];

  // Header Table
  const headerHeight = 5.6;
  doc.setLineWidth(0.2);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, yPos, tableWidth, headerHeight, 'S');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('NO', (margin + colLines[0]) / 2, yPos + 3.8, { align: 'center' });
  doc.text('MATA PELAJARAN', (colLines[0] + colLines[1]) / 2, yPos + 3.8, { align: 'center' });
  doc.text('KKM', (colLines[1] + colLines[2]) / 2, yPos + 3.8, { align: 'center' });
  doc.text('NILAI', (colLines[2] + colLines[3]) / 2, yPos + 3.8, { align: 'center' });
  doc.text('PREDIKAT', (colLines[3] + colLines[4]) / 2, yPos + 3.8, { align: 'center' });
  doc.text('KETERANGAN', (colLines[4] + margin + tableWidth) / 2, yPos + 3.8, { align: 'center' });

  colLines.forEach(x => {
    doc.line(x, yPos, x, yPos + headerHeight);
  });

  yPos += headerHeight;

  // Render Mapels Grouped by Category
  const activeMapels: DiniyahMapel[] = mapelList && mapelList.length > 0
    ? mapelList
    : (raport.customMapels && raport.customMapels.length > 0
        ? raport.customMapels
        : getDefaultMapelForLembaga(studentLembaga));

  // Grouping
  const categories: Record<string, DiniyahMapel[]> = {};
  activeMapels.forEach(m => {
    const kat = m.kategori || 'MUATAN DINIYAH';
    if (!categories[kat]) categories[kat] = [];
    categories[kat].push(m);
  });

  const categoryKeys = Object.keys(categories);
  const alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];

  const rowHeight = 4.4;
  let totalScoreSum = 0;
  let scoreCount = 0;

  categoryKeys.forEach((catKey, catIdx) => {
    const catLetter = alphabet[catIdx] || String(catIdx + 1);
    
    // Category Header Row
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.rect(margin, yPos, tableWidth, rowHeight, 'S');
    colLines.forEach(x => doc.line(x, yPos, x, yPos + rowHeight));

    doc.text(catLetter, (margin + colLines[0]) / 2, yPos + 3.1, { align: 'center' });
    doc.text(catKey, margin + 11, yPos + 3.1);

    yPos += rowHeight;

    // Mapel rows under category
    const mapelsInCat = categories[catKey];
    mapelsInCat.forEach((mapel, mIdx) => {
      const studentScoreObj = raport.scores ? raport.scores[mapel.id] : undefined;
      const rawVal = studentScoreObj?.nilai;
      const hasVal = rawVal !== undefined && rawVal !== null && rawVal !== ('' as any) && !isNaN(Number(rawVal));
      const nilaiNum = hasVal ? Number(rawVal) : null;
      
      const kkmVal = mapel.kkm || 70;
      const predikat = calculatePredikat(nilaiNum, kkmVal);
      const keterangan = calculateKeterangan(nilaiNum, kkmVal);

      if (hasVal && nilaiNum !== null) {
        totalScoreSum += nilaiNum;
        scoreCount++;
      }

      doc.rect(margin, yPos, tableWidth, rowHeight, 'S');
      colLines.forEach(x => doc.line(x, yPos, x, yPos + rowHeight));

      // No
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(String(mIdx + 1), (margin + colLines[0]) / 2, yPos + 3.1, { align: 'center' });

      // Mata Pelajaran
      doc.text(mapel.nama, margin + 11, yPos + 3.1);

      // KKM
      doc.setFont('helvetica', 'normal');
      doc.text(String(kkmVal), (colLines[1] + colLines[2]) / 2, yPos + 3.1, { align: 'center' });

      // Nilai
      doc.setFont('helvetica', 'normal');
      const displayNilai = hasVal && nilaiNum !== null ? (Number.isInteger(nilaiNum) ? String(nilaiNum) : nilaiNum.toFixed(1)) : '-';
      doc.text(displayNilai, (colLines[2] + colLines[3]) / 2, yPos + 3.1, { align: 'center' });

      // Predikat
      doc.text(predikat, (colLines[3] + colLines[4]) / 2, yPos + 3.1, { align: 'center' });

      // Keterangan
      doc.text(keterangan, (colLines[4] + margin + tableWidth) / 2, yPos + 3.1, { align: 'center' });

      yPos += rowHeight;
    });
  });

  // Nilai Rata-rata Prestasi Santri Row
  const computedAverage = scoreCount > 0 ? (totalScoreSum / scoreCount) : (raport.rataRata || 0);
  const avgSummary = calculateRataRataSummary(computedAverage);
  const displayAvg = computedAverage > 0 ? (Number.isInteger(computedAverage) ? String(computedAverage) : computedAverage.toFixed(1)) : '-';
  const displayAvgPredikat = raport.predikatRataRata || avgSummary.predikat;
  const displayAvgKeterangan = raport.keteranganRataRata || avgSummary.keterangan;

  const summaryRowHeight = 4.8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.rect(margin, yPos, tableWidth, summaryRowHeight, 'S');
  [colLines[1], colLines[2], colLines[3], colLines[4]].forEach(x => {
    doc.line(x, yPos, x, yPos + summaryRowHeight);
  });

  // Merge No + Mapel (shifted to the right by 8px ~ 2.5mm)
  doc.text('NILAI RATA-RATA PRESTASI SANTRI', margin + 5.5, yPos + 3.3);
  doc.text(displayAvg, (colLines[2] + colLines[3]) / 2, yPos + 3.3, { align: 'center' });
  doc.text(displayAvgPredikat, (colLines[3] + colLines[4]) / 2, yPos + 3.3, { align: 'center' });
  doc.text(displayAvgKeterangan, (colLines[4] + margin + tableWidth) / 2, yPos + 3.3, { align: 'center' });

  yPos += summaryRowHeight + 3.5;

  // Tabel Nilai Kepribadian & Ketidakhadiran (Berdampingan)
  const dualTableHeight = 4.8;
  const halfTableWidth = tableWidth / 2 - 2;
  const rightTableStart = margin + halfTableWidth + 4;

  // Left: NO | NILAI KEPRIBADIAN | PREDIKAT
  doc.rect(margin, yPos, halfTableWidth, dualTableHeight, 'S');
  doc.line(margin + 8, yPos, margin + 8, yPos + dualTableHeight);
  doc.line(margin + halfTableWidth - 26, yPos, margin + halfTableWidth - 26, yPos + dualTableHeight);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('NO', margin + 4, yPos + 3.3, { align: 'center' });
  doc.text('NILAI KEPRIBADIAN', margin + 11, yPos + 3.3);
  doc.text('PREDIKAT', margin + halfTableWidth - 13, yPos + 3.3, { align: 'center' });

  // Right: KETIDAK HADIRAN Header
  doc.rect(rightTableStart, yPos, halfTableWidth, dualTableHeight, 'S');
  doc.text('KETIDAK HADIRAN', rightTableStart + (halfTableWidth / 2), yPos + 3.3, { align: 'center' });

  yPos += dualTableHeight;

  // Right Subheader (Sakit | Izin | Alpa)
  const colAbsenWidth = halfTableWidth / 3;
  const absenSubHeight = 4.3;
  doc.rect(rightTableStart, yPos, halfTableWidth, absenSubHeight, 'S');
  doc.line(rightTableStart + colAbsenWidth, yPos, rightTableStart + colAbsenWidth, yPos + absenSubHeight);
  doc.line(rightTableStart + (2 * colAbsenWidth), yPos, rightTableStart + (2 * colAbsenWidth), yPos + absenSubHeight);
  doc.text('Sakit', rightTableStart + (colAbsenWidth / 2), yPos + 3.0, { align: 'center' });
  doc.text('Izin', rightTableStart + colAbsenWidth + (colAbsenWidth / 2), yPos + 3.0, { align: 'center' });
  doc.text('Alpa', rightTableStart + (2 * colAbsenWidth) + (colAbsenWidth / 2), yPos + 3.0, { align: 'center' });

  // Left Row 1: Sikap
  const leftRowHeight = 4.3;
  doc.rect(margin, yPos, halfTableWidth, leftRowHeight, 'S');
  doc.line(margin + 8, yPos, margin + 8, yPos + leftRowHeight);
  doc.line(margin + halfTableWidth - 26, yPos, margin + halfTableWidth - 26, yPos + leftRowHeight);
  doc.setFont('helvetica', 'normal');
  doc.text('1', margin + 4, yPos + 3.0, { align: 'center' });
  doc.text('Sikap', margin + 11, yPos + 3.0);
  doc.setFont('helvetica', 'bold');
  doc.text(raport.sikap || 'BAIK', margin + halfTableWidth - 13, yPos + 3.0, { align: 'center' });

  yPos += leftRowHeight;

  // Left Row 2: Kerajinan
  doc.rect(margin, yPos, halfTableWidth, leftRowHeight, 'S');
  doc.line(margin + 8, yPos, margin + 8, yPos + leftRowHeight);
  doc.line(margin + halfTableWidth - 26, yPos, margin + halfTableWidth - 26, yPos + leftRowHeight);
  doc.setFont('helvetica', 'normal');
  doc.text('2', margin + 4, yPos + 3.0, { align: 'center' });
  doc.text('Kerajinan', margin + 11, yPos + 3.0);
  doc.setFont('helvetica', 'bold');
  doc.text(raport.kerajinan || 'CUKUP', margin + halfTableWidth - 13, yPos + 3.0, { align: 'center' });

  // Right Values Row (spanning rows 2 & 3: height = 2 * leftRowHeight = 8.6mm)
  const absenValHeight = 2 * leftRowHeight;
  doc.rect(rightTableStart, yPos, halfTableWidth, absenValHeight, 'S');
  doc.line(rightTableStart + colAbsenWidth, yPos, rightTableStart + colAbsenWidth, yPos + absenValHeight);
  doc.line(rightTableStart + (2 * colAbsenWidth), yPos, rightTableStart + (2 * colAbsenWidth), yPos + absenValHeight);

  const displaySakit = (raport.sakit !== undefined && raport.sakit !== null && String(raport.sakit) !== '0' && String(raport.sakit) !== '') ? String(raport.sakit) : (raport.sakit === 0 ? '0' : '-');
  const displayIzin = (raport.izin !== undefined && raport.izin !== null && String(raport.izin) !== '0' && String(raport.izin) !== '') ? String(raport.izin) : (raport.izin === 0 ? '0' : '-');
  const displayAlpa = (raport.alpa !== undefined && raport.alpa !== null && String(raport.alpa) !== '0' && String(raport.alpa) !== '') ? String(raport.alpa) : (raport.alpa === 0 ? '0' : '-');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(displaySakit, rightTableStart + (colAbsenWidth / 2), yPos + 5.5, { align: 'center' });
  doc.text(displayIzin, rightTableStart + colAbsenWidth + (colAbsenWidth / 2), yPos + 5.5, { align: 'center' });
  doc.text(displayAlpa, rightTableStart + (2 * colAbsenWidth) + (colAbsenWidth / 2), yPos + 5.5, { align: 'center' });

  yPos += leftRowHeight;

  // Left Row 3: Kesungguhan
  doc.rect(margin, yPos, halfTableWidth, leftRowHeight, 'S');
  doc.line(margin + 8, yPos, margin + 8, yPos + leftRowHeight);
  doc.line(margin + halfTableWidth - 26, yPos, margin + halfTableWidth - 26, yPos + leftRowHeight);
  doc.setFont('helvetica', 'normal');
  doc.text('3', margin + 4, yPos + 3.0, { align: 'center' });
  doc.text('Kesungguhan', margin + 11, yPos + 3.0);
  doc.setFont('helvetica', 'bold');
  doc.text(raport.kesungguhan || 'CUKUP', margin + halfTableWidth - 13, yPos + 3.0, { align: 'center' });

  yPos += leftRowHeight + 3.0;

  // Kotak CATATAN
  const catatanBoxHeight = 12.5;
  doc.rect(margin, yPos, tableWidth, catatanBoxHeight, 'S');
  
  // Header Catatan bar
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('CATATAN', pageWidth / 2, yPos + 3.3, { align: 'center' });
  doc.line(margin, yPos + 4.5, margin + tableWidth, yPos + 4.5);

  // Isi Catatan
  const defaultCatatan = settings.catatan_default || "Terus semangat dalam menghafal dan murojaah tingkatkan terus prestasi belajar";
  const catatanText = raport.catatan || defaultCatatan;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  const catatanLines = doc.splitTextToSize(catatanText, tableWidth - 6);
  doc.text(catatanLines, pageWidth / 2, yPos + 8.2, { align: 'center' });

  yPos += catatanBoxHeight;

  // Kotak Keputusan & Peringkat Kelas
  const keputusanBoxHeight = 9.5;
  doc.rect(margin, yPos, tableWidth, keputusanBoxHeight, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Keputusan :', margin + 3, yPos + 3.3);

  doc.setFont('helvetica', 'italic');
  const keputusanValue = raport.keputusan || '-';
  doc.text(`Berdasarkan rapot penentuan kelulusan, peserta didik dinyatakan : ${keputusanValue}`, margin + 25, yPos + 3.3);

  doc.line(margin, yPos + 4.5, margin + tableWidth, yPos + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('PERINGKAT KELAS', margin + 25, yPos + 7.8);
  const rankingVal = raport.peringkat !== undefined && raport.peringkat !== null ? String(raport.peringkat) : '-';
  doc.text(rankingVal, margin + 75, yPos + 7.8);

  yPos += keputusanBoxHeight + 11.0;

  // Tanda Tangan 3 Kolom
  const colSignWidth = tableWidth / 3;
  const col1X = margin + (colSignWidth / 2);
  const col2X = margin + colSignWidth + (colSignWidth / 2);
  const col3X = margin + (2 * colSignWidth) + (colSignWidth / 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  // Kolom 1 (Kiri): Orangtua/Wali
  doc.text('Mengetahui', col1X, yPos, { align: 'center' });
  doc.text('Orangtua/Wali,', col1X, yPos + 3.6, { align: 'center' });
  doc.text('..........................', col1X, yPos + 20, { align: 'center' });

  // Kolom 2 (Tengah): Kepala Sekolah (Diturunkan 50px ~ 13.2mm)
  const yPosKepsek = yPos + 13.2;
  doc.text('Mengetahui', col2X, yPosKepsek, { align: 'center' });
  doc.text('Kepala Sekolah', col2X, yPosKepsek + 3.6, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(kepalaSekolah, col2X, yPosKepsek + 20, { align: 'center' });

  // Kolom 3 (Kanan): Wali Kelas
  doc.setFont('helvetica', 'normal');
  doc.text(`${tempat}, ${tanggal}`, col3X, yPos, { align: 'center' });
  doc.text('Wali Kelas', col3X, yPos + 3.6, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(waliKelas, col3X, yPos + 20, { align: 'center' });

  return doc;
};
