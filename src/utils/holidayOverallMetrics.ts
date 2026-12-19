/**
 * Perhitungan ringkasan rekap tugas liburan dan bantuan rentang tanggal.
 *
 * Dipisah dari komponen supaya aturan rerata dan persentase verifikasi dapat
 * diuji tanpa browser:
 * - partisipasi hanya menghitung santri terhalaqah (satu identitas = satu santri),
 *   sejalan dengan kartu "santri terhalaqah" di halaman data santri,
 * - rerata sholat/bantu ortu hanya atas santri yang sudah mengisi jurnal,
 * - persentase verifikasi dihitung dari hari terisi (bukan seluruh hari kalender),
 * - skor keaktifan memakai penyebut hari periode libur yang jatuh di bulan terpilih
 *   (bukan seluruh hari kalender) dan hanya menghitung entri sampai hari ini (WIB),
 * - rentang juara mengikuti pengaturan libur, bukan tanggal tetap.
 */
import { kunciIdentitasSantri, punyaHalaqah } from './santriTerhalaqah';

export interface OverallRowStats {
  sholatPercent: number;
  bantuOrtuDays: number;
  verifParentDays: number;
  verifGuruDays: number;
  activeDaysCount: number;
}

export interface OverallMetrics {
  total: number;
  filled: number;
  filledPercent: number;
  avgSholat: number;
  avgBantu: number;
  verifParentPercent: number;
  verifGuruPercent: number;
  entryDays: number;
  verifParentDays: number;
  verifGuruDays: number;
}

export interface HolidayRange {
  startDate: string;
  endDate: string;
}

export function computeOverallMetrics(rows: OverallRowStats[]): OverallMetrics {
  const total = rows.length;
  const filledRows = rows.filter(r => r.activeDaysCount > 0);
  const entryDays = filledRows.reduce((acc, r) => acc + r.activeDaysCount, 0);
  const verifParentDays = rows.reduce((acc, r) => acc + r.verifParentDays, 0);
  const verifGuruDays = rows.reduce((acc, r) => acc + r.verifGuruDays, 0);
  const sumSholat = filledRows.reduce((acc, r) => acc + r.sholatPercent, 0);
  const sumBantu = filledRows.reduce((acc, r) => acc + r.bantuOrtuDays, 0);

  return {
    total,
    filled: filledRows.length,
    filledPercent: total > 0 ? Math.round((filledRows.length / total) * 100) : 0,
    avgSholat: filledRows.length > 0 ? Math.round(sumSholat / filledRows.length) : 0,
    avgBantu: filledRows.length > 0 ? Math.round((sumBantu / filledRows.length) * 10) / 10 : 0,
    verifParentPercent: entryDays > 0 ? Math.round((verifParentDays / entryDays) * 100) : 0,
    verifGuruPercent: entryDays > 0 ? Math.round((verifGuruDays / entryDays) * 100) : 0,
    entryDays,
    verifParentDays,
    verifGuruDays,
  };
}

export interface ParticipationRow {
  id?: string;
  nisn?: string;
  nik?: string;
  guruHalaqah?: string;
  namaHalaqah?: string;
  activeDaysCount: number;
}

export interface ParticipationMetrics {
  total: number;
  filled: number;
  filledPercent: number;
}

/**
 * Partisipasi = santri terhalaqah unik yang sudah mengisi jurnal dibanding
 * seluruh santri terhalaqah. Baris kembar ber-NISN/NIK sama digabung: halaqah
 * dan pengisian dari baris mana pun dihitung untuk santri itu, sehingga baris
 * tanpa halaqah (belum terplot) tidak ikut penyebut.
 * TKTA tidak memakai konsep halaqah, jadi baris TKTA ikut apa adanya.
 */
export function computeParticipation<T extends ParticipationRow>(
  rows: T[],
  wajibTerhalaqah: (row: T) => boolean = () => true,
): ParticipationMetrics {
  const perIdentitas = new Map<string, { terhalaqah: boolean; mengisi: boolean }>();

  (Array.isArray(rows) ? rows : []).forEach((row, index) => {
    const kunci = kunciIdentitasSantri(row, index);
    const entri = perIdentitas.get(kunci) ?? { terhalaqah: false, mengisi: false };
    entri.terhalaqah = entri.terhalaqah || !wajibTerhalaqah(row) || punyaHalaqah(row);
    entri.mengisi = entri.mengisi || row.activeDaysCount > 0;
    perIdentitas.set(kunci, entri);
  });

  let total = 0;
  let filled = 0;
  perIdentitas.forEach((entri) => {
    if (!entri.terhalaqah) return;
    total++;
    if (entri.mengisi) filled++;
  });

  return {
    total,
    filled,
    filledPercent: total > 0 ? Math.round((filled / total) * 100) : 0,
  };
}

const URUTAN_LEMBAGA = ['SDITA', 'SMPITA', 'SMAITA', 'MTA', 'TKTA'];

export interface InstitutionActivityRow extends ParticipationRow {
  tingkat?: string;
  institution?: string;
  score: number;
}

export interface InstitutionActivity extends ParticipationMetrics {
  lembaga: string;
  keaktifan: number;
}

/**
 * Ringkasan per lembaga untuk grafik keaktifan: partisipasi memakai definisi
 * santri terhalaqah (TKTA seluruh santri aktif), keaktifan = rerata skor
 * santri yang sudah mengisi. Urutan lembaga tetap (SD→SMP→SMA→MTA→TKTA).
 */
export function computeInstitutionActivity<T extends InstitutionActivityRow>(
  rows: T[],
  lembagaDari: (row: T) => string,
): InstitutionActivity[] {
  const perLembaga = new Map<string, T[]>();

  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const lembaga = lembagaDari(row) || 'Lainnya';
    const daftar = perLembaga.get(lembaga) ?? [];
    daftar.push(row);
    perLembaga.set(lembaga, daftar);
  });

  const hasil: InstitutionActivity[] = [];
  perLembaga.forEach((daftar, lembaga) => {
    const partisipasi = computeParticipation(daftar, () => lembaga !== 'TKTA');
    const terisi = daftar.filter((row) => row.activeDaysCount > 0);
    const totalSkor = terisi.reduce((acc, row) => acc + (row.score || 0), 0);
    hasil.push({
      lembaga,
      keaktifan: terisi.length > 0 ? Math.round(totalSkor / terisi.length) : 0,
      ...partisipasi,
    });
  });

  return hasil.sort((a, b) => {
    const ia = URUTAN_LEMBAGA.indexOf(a.lembaga);
    const ib = URUTAN_LEMBAGA.indexOf(b.lembaga);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.lembaga.localeCompare(b.lembaga);
  });
}

export type ToneStatus = 'kritis' | 'rendah' | 'cukup' | 'baik';

export interface StatusPersen {
  label: string;
  tone: ToneStatus;
}

/** Status capaian persentase untuk badge kartu sorotan. */
export function statusPersen(persen: number): StatusPersen {
  if (persen < 25) return { label: 'Kritis', tone: 'kritis' };
  if (persen < 50) return { label: 'Rendah', tone: 'rendah' };
  if (persen < 80) return { label: 'Cukup', tone: 'cukup' };
  return { label: 'Baik', tone: 'baik' };
}

export function shiftYearMonth(yearMonth: string, delta: number): string {
  const [year, month] = yearMonth.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function daysInMonth(yearMonth: string): number {
  const [year, month] = yearMonth.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

/** Rentang juara: pengaturan libur bila lengkap, selain itu sebulan penuh. */
export function resolveHolidayWinnerRange(
  settings: { startDate?: string; endDate?: string } | null | undefined,
  yearMonth: string,
): HolidayRange {
  if (settings?.startDate && settings?.endDate) {
    return { startDate: settings.startDate, endDate: settings.endDate };
  }
  return {
    startDate: `${yearMonth}-01`,
    endDate: `${yearMonth}-${String(daysInMonth(yearMonth)).padStart(2, '0')}`,
  };
}

/**
 * Hari-hari (nomor tanggal) dalam rentang libur yang jatuh di bulan `yearMonth`.
 * Menjadi penyebut persentase rekap, mis. periode 13 Des–6 Jan: Des = 13..31, Jan = 1..6.
 */
export function periodDaysInMonth(range: HolidayRange, yearMonth: string): number[] {
  const total = daysInMonth(yearMonth);
  const hasil: number[] = [];
  for (let day = 1; day <= total; day++) {
    const dateStr = `${yearMonth}-${String(day).padStart(2, '0')}`;
    if (dateStr >= range.startDate && dateStr <= range.endDate) hasil.push(day);
  }
  return hasil;
}

/** Tanggal hari ini (yyyy-mm-dd) menurut WIB, bukan zona waktu perangkat. */
export function tanggalHariIniWib(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const ambil = (tipe: string) => parts.find((p) => p.type === tipe)?.value ?? '';
  return `${ambil('year')}-${ambil('month')}-${ambil('day')}`;
}

/**
 * Hari periode yang boleh dihitung: dalam rentang libur, di bulan terpilih,
 * dan tidak melewati hari ini (WIB). Entri bertanggal masa depan diabaikan.
 */
export function hariPeriodeTerhitung(range: HolidayRange, yearMonth: string, todayWib: string): number[] {
  return periodDaysInMonth(range, yearMonth).filter((day) =>
    `${yearMonth}-${String(day).padStart(2, '0')}` <= todayWib,
  );
}

/**
 * Rata-rata hari terverifikasi guru per santri terverifikasi (dibulatkan 1 desimal).
 * Penyebut hanya santri yang punya minimal satu hari terverifikasi.
 */
export function rataRataHariPerSantri(verifications: number, studentsCount: number): number {
  if (!studentsCount || studentsCount <= 0) return 0;
  return Math.round((verifications / studentsCount) * 10) / 10;
}

/** Baris santri untuk peringkat keaktifan: hanya yang sudah mengisi, urut skor lalu nama. */
export function susunPeringkatSantri<T extends { activeDaysCount: number; score?: number; nama?: string }>(rows: T[]): T[] {
  return rows
    .filter((row) => row.activeDaysCount > 0)
    .sort((a, b) => (b.score || 0) - (a.score || 0) || (a.nama || '').localeCompare(b.nama || ''));
}

/** Peringkat guru halaqah aktif: hanya guru dengan verifikasi > 0, urut terbanyak. */
export function susunPeringkatGuruAktif<T extends { verifications: number }>(rows: T[]): T[] {
  return rows.filter((row) => row.verifications > 0).sort((a, b) => b.verifications - a.verifications);
}

export interface HolidayDayCounts {
  sholatChecked: number;
  quranActiveDays: number;
  bantuOrtuDays: number;
  dzikirPagiDays: number;
  dzikirSoreDays: number;
  activeDaysCount: number;
}

export interface HolidayScore {
  sholatPercent: number;
  score: number;
}

/**
 * Skor keaktifan santri: rerata persentase sholat, quran, bantu ortu, dan dzikir
 * dengan penyebut hari periode libur di bulan terpilih (bukan seluruh hari kalender).
 */
export function hitungSkorLiburan(counts: HolidayDayCounts, daysInPeriode: number): HolidayScore {
  if (daysInPeriode <= 0) return { sholatPercent: 0, score: 0 };
  const sholatPercent = (counts.sholatChecked / (daysInPeriode * 5)) * 100;
  const quranPercent = (counts.quranActiveDays / daysInPeriode) * 100;
  const bantuPercent = (counts.bantuOrtuDays / daysInPeriode) * 100;
  const dzikirPercent = ((counts.dzikirPagiDays + counts.dzikirSoreDays) / (daysInPeriode * 2)) * 100;
  const score = counts.activeDaysCount > 0
    ? Math.round((sholatPercent + quranPercent + bantuPercent + dzikirPercent) / 4)
    : 0;
  return { sholatPercent: Math.round(sholatPercent), score };
}

function formatShortDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatHolidayRangeLabel(range: HolidayRange): string {
  return `${formatShortDate(range.startDate)} – ${formatShortDate(range.endDate)}`;
}

export type FillFilter = 'all' | 'filled' | 'empty';

export function matchesHolidaySearch(
  row: { nama?: string; nis?: string; nisn?: string },
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [row.nama, row.nis, row.nisn].some(v => String(v ?? '').toLowerCase().includes(q));
}

export function matchesFillFilter(row: { activeDaysCount: number }, filter: FillFilter): boolean {
  if (filter === 'all') return true;
  return filter === 'filled' ? row.activeDaysCount > 0 : row.activeDaysCount === 0;
}