/**
 * Aturan rentang pengisian tugas liburan.
 *
 * Guru/admin bebas mengisi tanggal kapan pun. Wali santri dibatasi rentang
 * `startDate`–`endDate`, kecuali admin menyalakan `allowOutsideRange` atau
 * rentang belum diatur.
 */

export interface HolidayRangeSettings {
  startDate?: string;
  endDate?: string;
  allowOutsideRange?: boolean;
}

export type HolidayRangeInfo =
  | { mode: 'always'; reason: 'admin' | 'allow-outside' | 'no-range' }
  | { mode: 'range'; startDate: string; endDate: string };

export type HolidayTodayState =
  | { state: 'open' }
  | { state: 'before-start'; startDate: string }
  | { state: 'after-end'; startDate: string; endDate: string };

export function resolveHolidayRange(
  role: string | null | undefined,
  settings: HolidayRangeSettings | null | undefined,
): HolidayRangeInfo {
  if (role !== 'ortu') return { mode: 'always', reason: 'admin' };
  if (settings?.allowOutsideRange) return { mode: 'always', reason: 'allow-outside' };
  const startDate = settings?.startDate || '';
  const endDate = settings?.endDate || '';
  if (!startDate || !endDate) return { mode: 'always', reason: 'no-range' };
  return { mode: 'range', startDate, endDate };
}

export function isHolidayDayDisabled(
  role: string | null | undefined,
  settings: HolidayRangeSettings | null | undefined,
  fullDateStr: string,
): boolean {
  const info = resolveHolidayRange(role, settings);
  if (info.mode === 'always') return false;
  return fullDateStr < info.startDate || fullDateStr > info.endDate;
}

export function getHolidayTodayState(info: HolidayRangeInfo, todayStr: string): HolidayTodayState {
  if (info.mode === 'always') return { state: 'open' };
  if (todayStr < info.startDate) return { state: 'before-start', startDate: info.startDate };
  if (todayStr > info.endDate) return { state: 'after-end', startDate: info.startDate, endDate: info.endDate };
  return { state: 'open' };
}

/** Tanggal lokal YYYY-MM-DD (bukan UTC, agar tidak bergeser sehari di WIB). */
export function getLocalDateStr(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Null jika valid; selain itu pesan kesalahan untuk ditampilkan ke admin. */
export function validateHolidayRangeInput(startDate: string, endDate: string): string | null {
  const start = (startDate || '').trim();
  const end = (endDate || '').trim();
  if (!start && !end) return null;
  if (!start || !end) return 'Isi kedua tanggal (mulai dan selesai) atau kosongkan keduanya.';
  if (start > end) return 'Tanggal mulai tidak boleh melebihi tanggal selesai.';
  return null;
}

/** Ambil tanggal dari query `?isi=YYYY-MM-DD`; null jika tidak valid. */
export function parseHolidayDateParam(raw: string | null): string | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const [year, month, day] = raw.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return raw;
}
