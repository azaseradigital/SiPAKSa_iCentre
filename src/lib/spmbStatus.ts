import type { SpmbStudent } from '@/services/spmbService';

export type StatusEfektif = 'LULUS' | 'CADANGAN' | 'TIDAK LULUS' | 'PERBAIKAN' | 'BELUM DIUJI';

type Peserta = Pick<SpmbStudent, 'kelulusan' | 'data'>;

/**
 * Penguji menandai peserta untuk kesempatan ulang. Nilai CADANGAN/TIDAK LULUS
 * hasil koreksi sementara masih tersimpan (agar tidak hilang saat disetor ulang)
 * tetapi bukan keputusan final, jadi label finalnya tidak boleh muncul di mana pun.
 */
export function masaPerbaikanAktif(s: Peserta): boolean {
  return Boolean(s.data?.masaPerbaikanAt) && s.kelulusan !== 'LULUS';
}

export function statusEfektif(s: Peserta): StatusEfektif {
  if (masaPerbaikanAktif(s)) return 'PERBAIKAN';
  if (s.kelulusan === 'LULUS' || s.kelulusan === 'CADANGAN' || s.kelulusan === 'TIDAK LULUS') {
    return s.kelulusan;
  }
  return 'BELUM DIUJI';
}
