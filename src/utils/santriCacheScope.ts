/**
 * Cakupan cache santri per akun.
 *
 * Cache santri dipakai bersama oleh banyak halaman dan disimpan juga di
 * `localStorage` sebagai cadangan offline. Tanpa pemilik, data satu akun
 * (mis. wali keluarga lain yang sebelumnya login di perangkat yang sama)
 * terbaca sebagai milik akun yang sedang login. Helper ini menandai entri
 * cache dengan uid pemilik dan menolak entri tanpa pemilik/ milik uid lain.
 */

export function kepemilikanCacheBerubah(
  pemilikTerakhir: string | null,
  uidSaatIni: string
): boolean {
  return pemilikTerakhir !== null && pemilikTerakhir !== uidSaatIni;
}

export function serialisasiCacheSantri<T>(uid: string, data: T[]): string | null {
  if (!uid || !Array.isArray(data) || data.length === 0) return null;
  return JSON.stringify({ uid, timestamp: Date.now(), data });
}

export function bacaDataCacheSantri<T>(raw: string | null, uid: string): T[] | null {
  if (!raw || !uid) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.uid !== uid) return null;
    if (!Array.isArray(parsed.data) || parsed.data.length === 0) return null;
    return parsed.data as T[];
  } catch {
    return null;
  }
}
