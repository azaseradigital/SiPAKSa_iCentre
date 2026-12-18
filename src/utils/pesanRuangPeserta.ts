/** Redaksi pesan siap salin untuk peserta mengecek ruangannya di halaman jadwal publik. */
export interface IsianPesanRuangPeserta {
  namaAcara: string;
  eventId: string;
  origin: string;
  /** Contoh kode pada panduan, mis. "WKP-D001". */
  kodeContoh?: string;
}

export const pesanCekRuangPeserta = ({
  namaAcara,
  eventId,
  origin,
  kodeContoh,
}: IsianPesanRuangPeserta): string => {
  const tautan = `${origin.trim().replace(/\/+$/, '')}/jadwal/${encodeURIComponent(eventId)}`;
  const kode = (kodeContoh ?? '').trim() || 'WKP-D001';
  return [
    "Assalamu'alaikum warahmatullahi wabarakatuh.",
    '',
    `Menjelang kegiatan ${namaAcara.trim()}, panitia telah menetapkan pembagian ruang peserta. Silakan cek ruangan Anda secara mandiri dengan langkah berikut:`,
    '',
    `1. Buka tautan: ${tautan}`,
    `2. Masukkan kode pendaftaran yang Anda terima saat mendaftar (contoh: ${kode}).`,
    '3. Masukkan nomor WhatsApp yang Anda gunakan saat mendaftar.',
    '4. Tekan "Lihat jadwal" — ruangan Anda tampil pada keterangan "Ruang Anda", lengkap dengan nama koordinator ruang.',
    '',
    'Ruangan hanya muncul setelah panitia menetapkannya. Bila kode atau nomor tidak dikenali, silakan hubungi panitia acara.',
    '',
    'Terima kasih. Jazakumullahu khairan.',
  ].join('\n');
};
