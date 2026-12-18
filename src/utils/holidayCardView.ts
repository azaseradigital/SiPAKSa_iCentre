/**
 * Ringkasan tampilan kartu tugas liburan.
 *
 * Tampilan kartu sebelumnya merender 31 kartu penuh dengan 6 sesi Quran per
 * hari, termasuk sesi kosong, sehingga halaman sangat panjang. Helper ini
 * menentukan hari yang layak tampil dan apakah satu hari punya isian, supaya
 * kartu kosong bisa diringkas dan daftar bisa dipotong per pekan.
 */

export type CardDayFilter = 'filled' | 'all';

interface SesiLike {
  juz?: unknown;
  surat?: unknown;
  keterangan?: unknown;
}

interface DayLike extends SesiLike {
  sholat?: Record<string, unknown> | null;
  tilawah?: SesiLike | null;
  murojaah?: SesiLike | null;
  ziyadah?: SesiLike | null;
  tilawahSesi?: unknown;
  murojaahSesi?: unknown;
  catatan?: unknown;
}

function sesiTerisi(sesi: unknown): boolean {
  if (!sesi) return false;
  const items = Array.isArray(sesi) ? sesi : Object.values(sesi as Record<string, unknown>);
  return items.some(item => {
    const s = item as SesiLike | null | undefined;
    return !!(s?.juz || s?.surat);
  });
}

function quranTerisi(data: SesiLike | null | undefined): boolean {
  return !!(data?.juz || data?.surat);
}

export function holidayDayHasData(dayData: unknown): boolean {
  if (!dayData || typeof dayData !== 'object') return false;
  const data = dayData as DayLike;
  const sholat = data.sholat || {};
  const hasSholat = !!(
    sholat.subuh || sholat.dhuhr || sholat.asr || sholat.maghrib || sholat.isya
  );
  const hasTilawah = quranTerisi(data.tilawah) || sesiTerisi(data.tilawahSesi);
  const hasMurojaah = quranTerisi(data.murojaah) || sesiTerisi(data.murojaahSesi);
  const hasZiyadah = quranTerisi(data.ziyadah);
  return hasSholat || hasTilawah || hasMurojaah || hasZiyadah || !!data.catatan;
}

export function weekOfDay(day: string): number {
  return Math.ceil(Number(day) / 7);
}

export function cardWeekCount(dayKeys: string[]): number {
  return dayKeys.reduce((max, day) => Math.max(max, weekOfDay(day)), 1);
}

/** Hari yang dirender: hanya hari terisi, atau tujuh hari pada pekan terpilih. */
export function visibleCardDays(
  dayKeys: string[],
  tasks: Record<string, unknown>,
  filter: CardDayFilter,
  week: number,
): string[] {
  const sorted = [...dayKeys].sort((a, b) => Number(a) - Number(b));
  if (filter === 'filled') {
    return sorted.filter(day => holidayDayHasData(tasks[day]));
  }
  const totalWeeks = cardWeekCount(sorted);
  const aktif = Math.min(Math.max(1, week), totalWeeks);
  return sorted.filter(day => weekOfDay(day) === aktif);
}