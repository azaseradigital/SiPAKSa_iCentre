import type { LaporanMusyrif } from '../types';

export const KOLEKSI_ARSIP_LAPORAN = 'laporan_koordinator_musyrif';
export const LEGACY_ARSIP_KEY = 'app_musyrif_laporan_v2';
export const LEGACY_TEMPLATE_ID = 'lap-clean-template';

export function laporanSah(nilai: unknown): nilai is LaporanMusyrif {
  if (!nilai || typeof nilai !== 'object') return false;
  const r = nilai as Record<string, unknown>;
  return (
    typeof r.id === 'string' && r.id.trim().length > 0 &&
    typeof r.periode === 'string' &&
    typeof r.kehadiranMusyrifTeks === 'string' &&
    Array.isArray(r.pelanggaranSantri)
  );
}

export function urutkanLaporanTerbaru(list: LaporanMusyrif[]): LaporanMusyrif[] {
  const waktu = (l: LaporanMusyrif) => Date.parse(l.updatedAt || l.createdAt || '') || 0;
  return [...list].sort((a, b) => waktu(b) - waktu(a));
}

/** Saring baris D1: buang baris rusak/skema lama dan templat contoh lama, urutkan terbaru dulu. */
export function laporanSahDariBaris(rows: unknown[]): LaporanMusyrif[] {
  const out: LaporanMusyrif[] = [];
  for (const row of rows) {
    if (!laporanSah(row)) continue;
    if (row.id === LEGACY_TEMPLATE_ID) continue;
    out.push(row);
  }
  return urutkanLaporanTerbaru(out);
}

/** Arsip lokal lama (sebelum pindah ke D1): ambil laporan sah saja, tanpa templat contoh. */
export function bacaArsipLokalLama(raw: string | null): LaporanMusyrif[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(item => laporanSah(item) && item.id !== LEGACY_TEMPLATE_ID);
  } catch {
    return [];
  }
}
