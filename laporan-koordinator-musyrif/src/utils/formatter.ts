import { LaporanMusyrif } from '../types';

export function formatLaporanToText(laporan: LaporanMusyrif, isForWhatsApp: boolean = false): string {
  const b = (text: string) => (isForWhatsApp ? `*${text}*` : text);

  // 1. Kehadiran musyrif
  let kehadiranText = laporan.kehadiranMusyrifTeks.trim();
  if (laporan.kehadiranMusyrifDetail && laporan.kehadiranMusyrifDetail.length > 0) {
    const detailLines = laporan.kehadiranMusyrifDetail
      .map((k) => `- ${k.nama} (${k.peran}): ${k.status}${k.keterangan ? ` - ${k.keterangan}` : ''}`)
      .join('\n');
    if (detailLines) {
      kehadiranText = kehadiranText ? `${kehadiranText}\n\nRincian Presensi:\n${detailLines}` : detailLines;
    }
  }
  if (!kehadiranText) {
    kehadiranText = '- Semua musyrif hadir dan bertugas sesuai jadwal.';
  }

  // 2. Pelanggaran santri
  let pelanggaranText = '';
  if (laporan.pelanggaranSantri && laporan.pelanggaranSantri.length > 0) {
    pelanggaranText = laporan.pelanggaranSantri
      .map((item, idx) => {
        const itemNumber = laporan.pelanggaranSantri.length > 1 ? `[Santri ${idx + 1}]\n` : '';
        return `${itemNumber}• Nama: ${item.namaSantri || '-'}\n• Kelas: ${item.kelas || '-'}\n• Pelanggaran: ${item.pelanggaran || '-'}${item.kategori ? ` (${item.kategori})` : ''}\n• Tindakan: ${item.tindakan || '-'}\n• Status: ${item.status || '-'}`;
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
    perhatianText = '- Seluruh santri dalam keadaan aman, tertib, dan sehat.';
  }

  // 4. Masalah asrama
  const masalahText = laporan.masalahAsrama.trim() || '- Tidak ada kendala fasilitas atau dinamika asrama yang mendesak.';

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
    evaluasiText = '- Koordinasi antarmusyrif berjalan kondusif dan pendampingan santri terlaksana baik.';
  }

  // 6. Rekomendasi
  const rekomendasiText = laporan.rekomendasi.trim() || '- Tetap pertahankan kedisiplinan dan mutabaah yaumiyah santri.';

  // Koordinator info
  const koordinatorLine = laporan.namaKoordinator ? `\nKoordinator: ${laporan.namaKoordinator}` : '';
  const asramaLine = laporan.asramaGedung ? `\nAsrama / Gedung: ${laporan.asramaGedung}` : '';

  return `${b('Laporan Koordinator Musyrif')}

${b('Periode:')} ${laporan.periode || '............'}${koordinatorLine}${asramaLine}

${b('1. Kehadiran musyrif:')}
${kehadiranText}

${b('2. Pelanggaran santri:')}
${pelanggaranText}

${b('3. Santri yang perlu perhatian khusus:')}
${perhatianText}

${b('4. Masalah asrama:')}
${masalahText}

${b('5. Evaluasi musyrif:')}
${evaluasiText}

${b('6. Rekomendasi:')}
${rekomendasiText}`;
}

export function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  } else {
    // Fallback for non-https or restricted iframes
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    textArea.style.left = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      textArea.remove();
      return Promise.resolve(true);
    } catch (e) {
      console.error('Fallback copy failed', e);
      textArea.remove();
      return Promise.resolve(false);
    }
  }
}
