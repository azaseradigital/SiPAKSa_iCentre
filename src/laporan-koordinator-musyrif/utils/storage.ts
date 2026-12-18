import { Santri, StaffMusyrif, LaporanMusyrif } from '../types';
import { INITIAL_SANTRI, INITIAL_STAFF_MUSYRIF, SAMPLE_INITIAL_LAPORAN } from '../data/initialData';

const STORAGE_KEYS = {
  SANTRI: 'app_musyrif_santri_v2',
  STAFF_MUSYRIF: 'app_musyrif_staff_v2',
  LAPORAN: 'app_musyrif_laporan_v2',
};

// Daftar nama dummy / sampel lama yang harus dibersihkan total
const DUMMY_NAMES = [
  'muhammad rizky',
  'farhan al-ghifari',
  'salman al-farisi',
  'zaid bin tsabit',
  'ahmad fauzi',
  'syahrul ramadhan',
  'budi santoso',
  'hamzah abdullah',
  'haidar ali',
  'fatih robbani',
  'ibrahim al-husaini'
];

function isDummyReport(lap: LaporanMusyrif): boolean {
  if (!lap) return true;
  if (lap.id === 'lap-001') return true;
  const str = JSON.stringify(lap).toLowerCase();
  return DUMMY_NAMES.some(name => str.includes(name));
}

export const getStoredSantri = (): Santri[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SANTRI);
    if (!raw) return INITIAL_SANTRI;
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading santri:', e);
    return INITIAL_SANTRI;
  }
};

export const saveStoredSantri = (list: Santri[]): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.SANTRI, JSON.stringify(list));
  } catch (e) {
    console.error('Error saving santri:', e);
  }
};

export const getStoredStaffMusyrif = (): StaffMusyrif[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STAFF_MUSYRIF);
    if (!raw) return INITIAL_STAFF_MUSYRIF;
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading staff/musyrif:', e);
    return INITIAL_STAFF_MUSYRIF;
  }
};

export const saveStoredStaffMusyrif = (list: StaffMusyrif[]): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.STAFF_MUSYRIF, JSON.stringify(list));
  } catch (e) {
    console.error('Error saving staff/musyrif:', e);
  }
};

export const getStoredLaporan = (): LaporanMusyrif[] => {
  try {
    // Bersihkan legacy dummy keys
    localStorage.removeItem('app_musyrif_laporan_v1');
    localStorage.removeItem('app_musyrif_staff_v1');
    localStorage.removeItem('app_musyrif_santri_v1');

    const raw = localStorage.getItem(STORAGE_KEYS.LAPORAN);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.LAPORAN, JSON.stringify([SAMPLE_INITIAL_LAPORAN]));
      return [SAMPLE_INITIAL_LAPORAN];
    }
    const parsed: LaporanMusyrif[] = JSON.parse(raw);
    const cleaned = parsed.filter(l => !isDummyReport(l));
    if (cleaned.length === 0) {
      localStorage.setItem(STORAGE_KEYS.LAPORAN, JSON.stringify([SAMPLE_INITIAL_LAPORAN]));
      return [SAMPLE_INITIAL_LAPORAN];
    }
    return cleaned;
  } catch (e) {
    console.error('Error loading laporan:', e);
    return [SAMPLE_INITIAL_LAPORAN];
  }
};

export const saveStoredLaporan = (list: LaporanMusyrif[]): void => {
  try {
    const cleaned = list.filter(l => !isDummyReport(l));
    localStorage.setItem(STORAGE_KEYS.LAPORAN, JSON.stringify(cleaned));
  } catch (e) {
    console.error('Error saving laporan:', e);
  }
};

export const resetToFactoryData = (): void => {
  localStorage.removeItem('app_musyrif_laporan_v1');
  localStorage.removeItem('app_musyrif_staff_v1');
  localStorage.removeItem('app_musyrif_santri_v1');
  localStorage.setItem(STORAGE_KEYS.SANTRI, JSON.stringify(INITIAL_SANTRI));
  localStorage.setItem(STORAGE_KEYS.STAFF_MUSYRIF, JSON.stringify(INITIAL_STAFF_MUSYRIF));
  localStorage.setItem(STORAGE_KEYS.LAPORAN, JSON.stringify([SAMPLE_INITIAL_LAPORAN]));
};
