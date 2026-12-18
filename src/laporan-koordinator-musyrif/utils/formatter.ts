import { LaporanMusyrif } from '../types';

export function formatLaporanToText(laporan: LaporanMusyrif, isForWhatsApp: boolean = false): string {
  const b = (text: string) => (isForWhatsApp ? `*${text}*` : text);

  // 1. Kehadiran musyrif
  let kehadiranText = laporan.kehadiranMusyrifTeks.trim();
  if (laporan.kehadiranMusyrifDetail && laporan.kehadiranMusyrifDetail.length > 0) {
    const detailLines = laporan.kehadiranMusyrifDetail
      .map((k) => {
        const dorm = k.asrama ? ` [${k.asrama.startsWith('Asrama') ? k.asrama : `Asrama ${k.asrama}`}]` : '';
        return `• ${k.nama}${dorm}: ${b(k.status)}${k.keterangan ? ` - _${k.keterangan}_` : ''}`;
      })
      .join('\n');
    if (detailLines) {
      kehadiranText = kehadiranText ? `${kehadiranText}\n\n${b('Rincian Presensi:')}\n${detailLines}` : detailLines;
    }
  }
  if (!kehadiranText) {
    kehadiranText = '• Semua musyrif hadir dan bertugas sesuai jadwal.';
  }

  // 2. Pelanggaran santri
  let pelanggaranText = '';
  if (laporan.pelanggaranSantri && laporan.pelanggaranSantri.length > 0) {
    pelanggaranText = laporan.pelanggaranSantri
      .map((item, idx) => {
        const itemNumber = laporan.pelanggaranSantri.length > 1 ? `[Santri ${idx + 1}]\n` : '';
        return `${itemNumber}• Nama: ${item.namaSantri || '-'}\n• Kelas: ${item.kelas || '-'}\n• Pelanggaran: ${item.pelanggaran || '-'}${item.points ? ` [${item.points} Poin]` : ''}${item.kategori ? ` (${item.kategori})` : ''}\n• Tindakan: ${item.tindakan || '-'}\n• Status: ${item.status || '-'}`;
      })
      .join('\n\n');
  } else {
    pelanggaranText = '• Nihil (Tidak ada pelanggaran tercatat)';
  }

  // 3. Santri yang perlu perhatian khusus
  let perhatianText = laporan.santriPerhatianKhususTeks.trim();
  if (laporan.santriPerhatianKhususItems && laporan.santriPerhatianKhususItems.length > 0) {
    const itemLines = laporan.santriPerhatianKhususItems
      .map((p, i) => `${i + 1}. ${p.namaSantri} (${p.kelas}): ${p.alasan}${p.tindakLanjut ? ` [Tindak lanjut: ${p.tindakLanjut}]` : ''}`)
      .join('\n');
    if (itemLines) {
      perhatianText = perhatianText ? `${perhatianText}\n\n${itemLines}` : itemLines;
    }
  }
  if (!perhatianText) {
    perhatianText = '• Seluruh santri dalam keadaan aman, tertib, dan sehat.';
  }

  // 4. Masalah asrama
  const masalahText = laporan.masalahAsrama.trim() || '• Tidak ada kendala fasilitas atau dinamika asrama yang mendesak.';

  // 5. Evaluasi musyrif
  let evaluasiText = laporan.evaluasiMusyrifTeks.trim();
  if (laporan.evaluasiMusyrifItems && laporan.evaluasiMusyrifItems.length > 0) {
    const itemLines = laporan.evaluasiMusyrifItems
      .map((e, i) => `${i + 1}. ${e.namaMusyrif}: ${e.catatan}${e.aspek ? ` (${e.aspek})` : ''}`)
      .join('\n');
    if (itemLines) {
      evaluasiText = evaluasiText ? `${evaluasiText}\n\n${itemLines}` : itemLines;
    }
  }
  if (!evaluasiText) {
    evaluasiText = '• Koordinasi antarmusyrif berjalan kondusif dan pendampingan santri terlaksana baik.';
  }

  // 6. Rekomendasi
  const rekomendasiText = laporan.rekomendasi.trim() || '• Tetap pertahankan kedisiplinan dan mutabaah yaumiyah santri.';

  // Format Pesan Akhir
  const koordinatorLine = laporan.namaKoordinator
    ? `\nKoordinator: ${laporan.namaKoordinator}${laporan.asramaGedung ? ` (${laporan.asramaGedung})` : ''}`
    : '';

  return `Laporan Koordinator Musyrif
Periode: ${laporan.periode || '-'}${koordinatorLine}

1. Kehadiran musyrif:
${kehadiranText}

2. Pelanggaran santri:
${pelanggaranText}

3. Santri yang perlu perhatian khusus:
${perhatianText}

4. Masalah asrama:
${masalahText}

5. Evaluasi musyrif:
${evaluasiText}

6. Rekomendasi:
${rekomendasiText}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.left = '-999999px';
      textarea.style.top = '-999999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);
      return successful;
    }
  } catch (err) {
    console.error('Failed to copy text: ', err);
    return false;
  }
}
