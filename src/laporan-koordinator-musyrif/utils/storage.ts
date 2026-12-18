import { docsApi } from '@/services/d1/docStore';
import type { LaporanMusyrif } from '../types';
import {
  KOLEKSI_ARSIP_LAPORAN,
  LEGACY_ARSIP_KEY,
  bacaArsipLokalLama,
  laporanSahDariBaris,
} from './arsip';

/** Pindahkan arsip localStorage dari versi lama ke D1 satu kali; berhasil semua baru kunci dihapus. */
async function migrasiArsipLokalKeServer(): Promise<void> {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LEGACY_ARSIP_KEY);
  } catch {
    return;
  }
  if (!raw) return;

  const lama = bacaArsipLokalLama(raw);
  try {
    for (const laporan of lama) {
      await docsApi.set(KOLEKSI_ARSIP_LAPORAN, laporan.id, laporan);
    }
    localStorage.removeItem(LEGACY_ARSIP_KEY);
  } catch (err) {
    console.error('Gagal memigrasi arsip laporan musyrif lokal ke server:', err);
  }
}

export async function loadLaporanMusyrif(): Promise<LaporanMusyrif[]> {
  await migrasiArsipLokalKeServer();
  const rows = await docsApi.list(KOLEKSI_ARSIP_LAPORAN);
  return laporanSahDariBaris(rows);
}

export async function saveLaporanMusyrif(laporan: LaporanMusyrif): Promise<void> {
  await docsApi.set(KOLEKSI_ARSIP_LAPORAN, laporan.id, laporan);
}

export async function deleteLaporanMusyrif(id: string): Promise<void> {
  await docsApi.remove(KOLEKSI_ARSIP_LAPORAN, id);
}
