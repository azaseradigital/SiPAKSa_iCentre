/**
 * spmbAttendance.ts — menafsirkan kehadiran peserta tes SPMB.
 *
 * Kenapa modul ini ada:
 * Kolom `konfirmasi_hadir` di D1 hanya berisi 'YA', 'TIDAK', atau NULL. Nilai
 * "belum dikonfirmasi" disimpan sebagai NULL (lihat cloudflare-worker/
 * src/routes/spmb-jadwal.ts: 'BELUM' ditulis sebagai null). UI lama membandingkan
 * `konfirmasi !== 'BELUM'`, sehingga NULL ikut dianggap sudah dikonfirmasi dan —
 * karena bukan 'YA' — langsung dilabeli "Tidak Hadir". Akibatnya peserta yang
 * sudah mengikuti tes dan punya nilai tetap tampil merah "Tidak Hadir".
 *
 * Aturan baru (urutan bukti, paling kuat lebih dulu):
 *  1. panitia menandai ✅  → Hadir
 *  2. peserta sudah diuji (status 'SUDAH DIUJI', atau nilai > 0 / ada keputusan
 *     kelulusan bila status kosong) → Hadir, dengan alasan "sudah mengikuti tes".
 *     Bukti kehadiran ini mengalahkan tanda ❌ lama yang tercatat sebelum hari-H
 *     (kasus nyata: 4 peserta sesi Jumat 09-10-2026, dua di antaranya masih
 *     membawa 'TIDAK' dari 02-10-2026 padahal ketiganya SUDAH DIUJI).
 *  3. panitia menandai ❌ dan belum diuji → Tidak Hadir
 *  4. selain itu → Belum dikonfirmasi (netral, bukan merah)
 *
 * Catatan data: baris `BELUM DIUJI` menyimpan `nilai_akhir = 0` (bukan NULL),
 * jadi nilai 0 BUKAN bukti tes. Sebaliknya `status = 'BELUM DIUJI'` adalah
 * pernyataan eksplisit sehingga mengalahkan kolom `kelulusan` yang kadang terisi
 * dari sinkron lama.
 */

export type KehadiranState = 'HADIR' | 'TIDAK_HADIR' | 'BELUM';

export interface KehadiranSumber {
  konfirmasiHadir?: string | null;
  status?: string | null;
  nilaiAkhir?: number | string | null;
  kelulusan?: string | null;
}

export interface KehadiranInfo {
  state: KehadiranState;
  /** Teks pendek untuk badge */
  label: string;
  /** 'KONFIRMASI_PANITIA' bila dari tanda panitia, 'TES' bila dari bukti tes */
  alasan: 'KONFIRMASI_PANITIA' | 'TES' | null;
  /** Penjelasan untuk atribut title/tooltip */
  hint: string;
}

const upper = (v?: string | null) => String(v ?? '').trim().toUpperCase();

/** Nilai tes yang sah: angka > 0 (baris belum diuji memakai default 0). */
const nilaiTes = (v?: number | string | null): number | null => {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(v);
  if (Number.isNaN(n) || n <= 0) return null;
  return n;
};

/** Peserta dianggap hadir-bukti-tes bila status/nilai/kelulusan menunjukkan ia diuji. */
export const sudahMengikutiTes = (s: KehadiranSumber): boolean => {
  const status = upper(s.status);
  if (status === 'SUDAH DIUJI') return true;
  // Status kosong/bukan 'BELUM DIUJI' → boleh memakai bukti lain.
  if (status === 'BELUM DIUJI') return false;
  if (nilaiTes(s.nilaiAkhir) !== null) return true;
  const kel = upper(s.kelulusan);
  return Boolean(kel && kel !== 'BELUM DIUJI' && kel !== 'BELUM');
};

const ringkasNilai = (s: KehadiranSumber): string => {
  const n = nilaiTes(s.nilaiAkhir);
  return n === null ? '' : ` · nilai ${n}`;
};

export const resolveKehadiran = (s: KehadiranSumber): KehadiranInfo => {
  const konfirmasi = upper(s.konfirmasiHadir);
  const diuji = sudahMengikutiTes(s);

  if (konfirmasi === 'YA') {
    return {
      state: 'HADIR',
      label: 'Hadir',
      alasan: 'KONFIRMASI_PANITIA',
      hint: 'Dikonfirmasi hadir oleh panitia.',
    };
  }
  if (diuji) {
    return {
      state: 'HADIR',
      label: 'Hadir',
      alasan: 'TES',
      hint: `Sudah mengikuti tes${ringkasNilai(s)} — tercatat hadir walau panitia belum menandai absensi.`,
    };
  }
  if (konfirmasi === 'TIDAK') {
    return {
      state: 'TIDAK_HADIR',
      label: 'Tidak Hadir',
      alasan: 'KONFIRMASI_PANITIA',
      hint: 'Ditandai tidak hadir oleh panitia dan belum mengikuti tes.',
    };
  }
  return {
    state: 'BELUM',
    label: 'Belum dikonfirmasi',
    alasan: null,
    hint: 'Belum ada tanda kehadiran dari panitia dan peserta belum diuji.',
  };
};

/** Ringkasan jumlah peserta per status kehadiran (dipakai recap/statistik slot). */
export const hitungKehadiran = (rows: KehadiranSumber[]): Record<KehadiranState, number> => {
  const total: Record<KehadiranState, number> = { HADIR: 0, TIDAK_HADIR: 0, BELUM: 0 };
  (rows || []).forEach(r => { total[resolveKehadiran(r).state] += 1; });
  return total;
};
