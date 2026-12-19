/**
 * Konstanta sesi dan operasi simpan untuk tugas liburan (Pantau Giat Santri).
 *
 * Dokumen hari di D1 berbentuk satu objek JSON per `{santriId}/{yyyy-MM}/{hari}`.
 * Penulisan harus mengganti dokumen utuh (PUT), bukan PATCH deep-merge: PATCH
 * mempertahankan kunci lama di dalam `tilawahSesi`/`murojaahSesi`, sehingga sesi
 * yang sudah dihapus pengguna akan muncul lagi saat data dimuat ulang.
 */

import { ref, remove, set } from '@/services/d1/rtdbShim';

export const SESI_KEYS = ['subuh', 'dhuha', 'zhuhur', 'ashar', 'maghrib', 'isya_malam'] as const;
export type SesiKey = typeof SESI_KEYS[number];

export const SESI_SUB_WAKTU: Record<SesiKey, string[]> = {
  subuh: ["Qobla Shubuh", "Ba'da Shubuh"],
  dhuha: ["Waktu Dhuha"],
  zhuhur: ["Qobla Zhuhur", "Ba'da Zhuhur"],
  ashar: ["Qobla Ashar", "Ba'da Ashar"],
  maghrib: ["Qobla Maghrib", "Ba'da Maghrib"],
  isya_malam: ["Qobla Isya'", "Ba'da Isya'", "Sebelum Tidur", "Malam Hari"],
};

export interface TilawahSesiItem {
  waktu: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  awalHalaman?: string;
  akhirHalaman?: string;
}

export interface MurojaahSesiItem {
  waktu: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  keterangan: string;
  awalHalaman?: string;
  akhirHalaman?: string;
}

export const resetTilawahSesiItem = (key: SesiKey): TilawahSesiItem => ({
  waktu: SESI_SUB_WAKTU[key][0],
  juz: '',
  surat: '',
  awalAyat: '',
  akhirAyat: '',
  awalHalaman: '',
  akhirHalaman: '',
});

export const resetMurojaahSesiItem = (key: SesiKey): MurojaahSesiItem => ({
  waktu: SESI_SUB_WAKTU[key][0],
  juz: '',
  surat: '',
  awalAyat: '',
  akhirAyat: '',
  keterangan: '',
  awalHalaman: '',
  akhirHalaman: '',
});

export const makeTilawahSesiRecord = (): Record<SesiKey, TilawahSesiItem> =>
  Object.fromEntries(SESI_KEYS.map(k => [k, resetTilawahSesiItem(k)])) as Record<SesiKey, TilawahSesiItem>;

export const makeMurojaahSesiRecord = (): Record<SesiKey, MurojaahSesiItem> =>
  Object.fromEntries(SESI_KEYS.map(k => [k, resetMurojaahSesiItem(k)])) as Record<SesiKey, MurojaahSesiItem>;

/** Apakah data sesi (bentuk keyed/array) punya minimal satu bacaan terisi. */
export function sesiQuranTerisi(sesiData: unknown): boolean {
  if (!sesiData) return false;
  const items = Array.isArray(sesiData)
    ? sesiData
    : typeof sesiData === 'object'
      ? Object.values(sesiData as Record<string, unknown>)
      : [];
  return items.some((s: any) => !!(s?.juz || s?.surat));
}

export interface HolidayDayPayloadInput {
  sholat: { subuh: boolean; dhuhr: boolean; asr: boolean; maghrib: boolean; isya: boolean };
  tilawahSesi: Record<string, TilawahSesiItem>;
  murojaahSesi: Record<string, MurojaahSesiItem>;
  ziyadah: Record<string, any>;
  membantOrangTua: boolean;
  dzikirPagi: boolean;
  dzikirSore: boolean;
  verifiedByParent: boolean;
  verifiedByGuru: boolean;
  catatan: string;
  updatedAt: string;
  updatedBy: string;
}

/**
 * Bentuk dokumen hari yang disimpan: hanya sesi Quran yang terisi yang ikut,
 * sedangkan field lama satu-entri (`tilawah`/`murojaah`) dikosongkan agar
 * fallback pembaca tidak menghidupkan kembali sesi yang sudah dihapus.
 */
export function buildHolidayDayPayload(input: HolidayDayPayloadInput): Record<string, any> {
  const tilawahSesi: Record<string, any> = {};
  SESI_KEYS.forEach(k => {
    const s = input.tilawahSesi?.[k];
    if (s && (s.juz || s.surat)) {
      tilawahSesi[k] = {
        waktu: s.waktu || SESI_SUB_WAKTU[k][0],
        juz: s.juz,
        surat: s.surat,
        awalAyat: s.awalAyat,
        akhirAyat: s.akhirAyat,
        awalHalaman: s.awalHalaman || '',
        akhirHalaman: s.akhirHalaman || '',
      };
    }
  });

  const murojaahSesi: Record<string, any> = {};
  SESI_KEYS.forEach(k => {
    const s = input.murojaahSesi?.[k];
    if (s && (s.juz || s.surat)) {
      murojaahSesi[k] = {
        waktu: s.waktu || SESI_SUB_WAKTU[k][0],
        juz: s.juz,
        surat: s.surat,
        awalAyat: s.awalAyat,
        akhirAyat: s.akhirAyat,
        keterangan: s.keterangan || '',
        awalHalaman: s.awalHalaman || '',
        akhirHalaman: s.akhirHalaman || '',
      };
    }
  });

  return {
    sholat: input.sholat,
    tilawah: { waktu: '', juz: '', surat: '', awalAyat: '', akhirAyat: '', awalHalaman: '', akhirHalaman: '' },
    tilawahSesi,
    murojaah: { juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '', awalHalaman: '', akhirHalaman: '' },
    murojaahSesi,
    ziyadah: input.ziyadah,
    membantOrangTua: input.membantOrangTua,
    dzikirPagi: input.dzikirPagi,
    dzikirSore: input.dzikirSore,
    verifiedByParent: input.verifiedByParent,
    verifiedByGuru: input.verifiedByGuru,
    catatan: input.catatan,
    updatedAt: input.updatedAt,
    updatedBy: input.updatedBy,
  };
}

/**
 * Terapkan peta path (`holiday_tasks/{santri}/{yyyy-MM}/{hari}`) ke D1:
 * nilai `null` menghapus dokumen, nilai lain mengganti dokumen hari utuh.
 */
export async function applyHolidayUpdates(updates: Record<string, any>): Promise<void> {
  for (const [path, value] of Object.entries(updates || {})) {
    if (value === null || value === undefined) await remove(ref(null, path));
    else await set(ref(null, path), value);
  }
}
