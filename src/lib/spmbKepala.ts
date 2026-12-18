/**
 * spmbKepala.ts — penanda tangan surat keterangan SPMB per lembaga.
 *
 * Kenapa di berkas terpisah: nama/NIY ini dipakai dua hal yang tidak boleh
 * berbeda — generator PDF surat (SpmbManagementPage) dan panel unggah gambar
 * tanda tangan (SpmbTtdSuratModal). Dulu nilainya lokal di dalam generator,
 * sehingga UI unggah tidak tahu siapa yang harus ditampung.
 *
 * TK punya kepalanya sendiri walaupun datanya tersimpan sebagai SDITA — lihat
 * src/lib/spmbLembaga.ts.
 */

export type LembagaTtd = 'TK' | 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA';

export interface KepalaLembaga {
  nama: string;
  niy: string;
}

export const KEPALA_LEMBAGA: Record<LembagaTtd, KepalaLembaga> = {
  TK:     { nama: 'Denny Edison Sitohang',        niy: '-' },
  SDITA:  { nama: 'Subrian Muji Putra, S.Pd.',    niy: '199407240520221106' },
  SMPITA: { nama: 'Meditoma, S.Pd.',              niy: '199405220720181024' },
  SMAITA: { nama: 'Delly Arhadath, S.Pd.',        niy: '200001120120231160' },
  MTA:    { nama: 'Azali',                        niy: '-' },
};

/** Urutan tampil pada panel unggah TTD. */
export const LEMBAGA_TTD_LIST: { kode: LembagaTtd; label: string }[] = [
  { kode: 'TK', label: "TK Tahfizh Al-Qur'an At-Tauhid" },
  { kode: 'SDITA', label: "SD Islam Tahfizh Al-Qur'an At-Tauhid" },
  { kode: 'SMPITA', label: "SMP Islam Tahfizh Al-Qur'an At-Tauhid" },
  { kode: 'SMAITA', label: "SMA Islam Tahfizh Al-Qur'an At-Tauhid" },
  { kode: 'MTA', label: "Manzhumah Takhoshush Al-Qur'an" },
];
