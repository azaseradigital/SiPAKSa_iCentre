import { Santri, StaffMusyrif, LaporanMusyrif } from '../types';
import { INITIAL_SANTRI, INITIAL_STAFF_MUSYRIF, SAMPLE_INITIAL_LAPORAN } from '../data/initialData';

const STORAGE_KEYS = {
  SANTRI: 'app_musyrif_santri_v1',
  STAFF_MUSYRIF: 'app_musyrif_staff_v1',
  LAPORAN: 'app_musyrif_laporan_v1',
};

export const getStoredSantri = (): Santri[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SANTRI);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.SANTRI, JSON.stringify(INITIAL_SANTRI));
      return INITIAL_SANTRI;
    }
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
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.STAFF_MUSYRIF, JSON.stringify(INITIAL_STAFF_MUSYRIF));
      return INITIAL_STAFF_MUSYRIF;
    }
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
    const raw = localStorage.getItem(STORAGE_KEYS.LAPORAN);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.LAPORAN, JSON.stringify([SAMPLE_INITIAL_LAPORAN]));
      return [SAMPLE_INITIAL_LAPORAN];
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading laporan:', e);
    return [SAMPLE_INITIAL_LAPORAN];
  }
};

export const saveStoredLaporan = (list: LaporanMusyrif[]): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.LAPORAN, JSON.stringify(list));
  } catch (e) {
    console.error('Error saving laporan:', e);
  }
};

export const resetToFactoryData = (): void => {
  localStorage.setItem(STORAGE_KEYS.SANTRI, JSON.stringify(INITIAL_SANTRI));
  localStorage.setItem(STORAGE_KEYS.STAFF_MUSYRIF, JSON.stringify(INITIAL_STAFF_MUSYRIF));
  localStorage.setItem(STORAGE_KEYS.LAPORAN, JSON.stringify([SAMPLE_INITIAL_LAPORAN]));
};
