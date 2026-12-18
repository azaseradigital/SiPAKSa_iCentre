/**
 * Bunyi dan getar umpan balik pemindaian QR.
 * Pola nada murni dipisah dari pemutaran supaya bisa diuji di Node.
 */

export type HasilPindai = 'berhasil' | 'ganda' | 'gagal';

export interface Nada {
  frekuensi: number;
  mulai: number;
  durasi: number;
}

/** Berhasil: satu nada tinggi. Ganda: dua nada tengah. Gagal: satu nada rendah panjang. */
export const NADA_PINDAI: Record<HasilPindai, readonly Nada[]> = {
  berhasil: [{ frekuensi: 880, mulai: 0, durasi: 0.18 }],
  ganda: [
    { frekuensi: 520, mulai: 0, durasi: 0.12 },
    { frekuensi: 520, mulai: 0.16, durasi: 0.12 },
  ],
  gagal: [{ frekuensi: 200, mulai: 0, durasi: 0.35 }],
};

/** Square + limiter supaya tetap terdengar di luar ruangan tanpa terpotong. */
export const JENIS_GELOMBANG: OscillatorType = 'square';
export const PUNCAK_GAIN = 0.7;

export const GETAR_PINDAI: Record<HasilPindai, number | number[]> = {
  berhasil: 40,
  ganda: [60, 60, 60],
  gagal: 200,
};

let konteks: AudioContext | null = null;
let keluaran: GainNode | null = null;

const ambilKeluaran = (ctx: AudioContext): GainNode => {
  if (keluaran) return keluaran;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.12;
  const master = ctx.createGain();
  master.gain.value = 1;
  master.connect(limiter).connect(ctx.destination);
  keluaran = master;
  return master;
};

const ambilKonteks = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const ctor = window.AudioContext
    || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) return null;
  if (!konteks) konteks = new ctor();
  if (konteks.state === 'suspended') void konteks.resume();
  return konteks;
};

/** Putar nada umpan balik; gagal senyap bila perangkat tidak mendukung audio. */
export const putarNadaPindai = (hasil: HasilPindai): void => {
  try {
    const ctx = ambilKonteks();
    if (ctx) {
      const tujuan = ambilKeluaran(ctx);
      const mulai = ctx.currentTime;
      for (const nada of NADA_PINDAI[hasil]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const awal = mulai + nada.mulai;
        const akhir = awal + nada.durasi;
        osc.type = JENIS_GELOMBANG;
        osc.frequency.value = nada.frekuensi;
        gain.gain.setValueAtTime(0.0001, awal);
        gain.gain.exponentialRampToValueAtTime(PUNCAK_GAIN, awal + 0.006);
        gain.gain.setValueAtTime(PUNCAK_GAIN, Math.max(awal + 0.006, akhir - 0.03));
        gain.gain.exponentialRampToValueAtTime(0.0001, akhir);
        osc.connect(gain).connect(tujuan);
        osc.start(awal);
        osc.stop(akhir + 0.02);
      }
    }
  } catch {
    // Suara hanya pelengkap; jangan menggagalkan pencatatan absensi.
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(GETAR_PINDAI[hasil]);
    }
  } catch {
    // Getar opsional.
  }
};
