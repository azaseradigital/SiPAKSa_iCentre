/**
 * ppakFirebaseService.ts — FASSADE domain PPAK
 *
 * NAMA FILE DIPERTAHANKAN agar konsumen (PpakPage.tsx, dsb.) tidak perlu diubah,
 * tetapi datanya TIDAK LAGI berasal dari Firestore: seluruh baca/tulis kini lewat
 * Cloudflare Worker `/api/ppak/*` ke Cloudflare D1 (lihat src/services/d1/ppakApi.ts).
 *
 * Kontrak yang dijaga:
 *  - nama fungsi + signature + bentuk return sama seperti versi Firestore,
 *  - fungsi baca menelan error dan mengembalikan [] / null (perilaku lama),
 *  - fungsi tulis melempar error bila gagal (perilaku lama),
 *  - token login Firebase tetap dikirim untuk mutasi (Worker menolak tulis tanpa login).
 */

import {
  ppakApi,
  stripUndefined,
  type PpakPeserta,
  type PpakPlacement,
  type PpakKehadiran,
  type PpakAbsensiLog,
  type PpakNilai,
  type PpakKelulusan,
  type PpakHalaqahGroup,
  type PpakSettings,
  type FullPpakData,
} from './d1/ppakApi';

export type {
  PpakPeserta,
  PpakPlacement,
  PpakKehadiran,
  PpakAbsensiLog,
  PpakNilai,
  PpakKelulusan,
  PpakHalaqahGroup,
  PpakSettings,
  FullPpakData,
} from './d1/ppakApi';

// ── SANITIZE DATA (REMOVE UNDEFINED) ─────────────────────────────────────────
/** Alias nama lama — kini hanya membuang `undefined` sebelum dikirim ke D1. */
export const sanitizeForFirestore = stripUndefined;

// ── PESERTA CRUD ─────────────────────────────────────────────────────────────

export const getPpakPesertaList = async (): Promise<PpakPeserta[]> => {
  try {
    return await ppakApi.peserta.list();
  } catch (err) {
    console.error('[PPAK D1] Error getPesertaList:', err);
    return [];
  }
};

export const savePpakPeserta = async (peserta: PpakPeserta): Promise<void> => {
  if (!peserta.id) throw new Error('ID Peserta wajib diisi');
  await ppakApi.peserta.save(peserta);
};

export const saveBatchPpakPeserta = async (list: PpakPeserta[]): Promise<void> => {
  if (!list.length) return;
  await ppakApi.peserta.saveBatch(list);
};

export const deletePpakPeserta = async (id: string): Promise<void> => {
  await ppakApi.peserta.remove(id);
};

// ── PLACEMENT TEST CRUD ──────────────────────────────────────────────────────

export const getPpakPlacementList = async (): Promise<PpakPlacement[]> => {
  try {
    return await ppakApi.placement.list();
  } catch (err) {
    console.error('[PPAK D1] Error getPlacementList:', err);
    return [];
  }
};

export const savePpakPlacement = async (placement: PpakPlacement): Promise<void> => {
  if (!placement.id) throw new Error('ID Placement wajib diisi');
  await ppakApi.placement.save(placement);
};

export const saveBatchPpakPlacement = async (list: PpakPlacement[]): Promise<void> => {
  if (!list.length) return;
  await ppakApi.placement.saveBatch(list);
};

// ── KEHADIRAN & ABSENSI LOGS CRUD ────────────────────────────────────────────

export const getPpakKehadiranList = async (): Promise<PpakKehadiran[]> => {
  try {
    return await ppakApi.kehadiran.list();
  } catch (err) {
    console.error('[PPAK D1] Error getKehadiranList:', err);
    return [];
  }
};

export const saveBatchPpakKehadiran = async (list: PpakKehadiran[]): Promise<void> => {
  if (!list.length) return;
  await ppakApi.kehadiran.saveBatch(list);
};

export const getPpakAbsensiLogs = async (): Promise<PpakAbsensiLog[]> => {
  try {
    return await ppakApi.absensiLogs.list();
  } catch (err) {
    console.error('[PPAK D1] Error getAbsensiLogs:', err);
    return [];
  }
};

export const savePpakAbsensiLog = async (log: PpakAbsensiLog): Promise<void> => {
  if (!log.id) throw new Error('ID AbsensiLog wajib diisi');
  await ppakApi.absensiLogs.save(log);
};

export const deletePpakAbsensiLog = async (id: string): Promise<void> => {
  await ppakApi.absensiLogs.remove(id);
};

export const clearAllPpakAbsensiLogs = async (logIds: string[]): Promise<void> => {
  if (!logIds.length) return;
  await ppakApi.absensiLogs.clear(logIds);
};

// ── HALAQAH GROUPS CRUD ──────────────────────────────────────────────────────

export const getPpakHalaqahGroups = async (): Promise<PpakHalaqahGroup[]> => {
  try {
    return await ppakApi.halaqahGroups.list();
  } catch (err) {
    console.error('[PPAK D1] Error getHalaqahGroups:', err);
    return [];
  }
};

export const savePpakHalaqahGroup = async (group: PpakHalaqahGroup): Promise<void> => {
  if (!group.id) throw new Error('ID Group wajib diisi');
  await ppakApi.halaqahGroups.save(group);
};

export const saveBatchPpakHalaqahGroups = async (groups: PpakHalaqahGroup[]): Promise<void> => {
  if (!groups.length) return;
  await ppakApi.halaqahGroups.saveBatch(groups);
};

// ── NILAI CRUD ───────────────────────────────────────────────────────────────

export const getPpakNilaiList = async (): Promise<PpakNilai[]> => {
  try {
    return await ppakApi.nilai.list();
  } catch (err) {
    console.error('[PPAK D1] Error getNilaiList:', err);
    return [];
  }
};

export const saveBatchPpakNilai = async (list: PpakNilai[]): Promise<void> => {
  if (!list.length) return;
  await ppakApi.nilai.saveBatch(list);
};

// ── KELULUSAN CRUD ───────────────────────────────────────────────────────────

export const getPpakKelulusanList = async (): Promise<PpakKelulusan[]> => {
  try {
    return await ppakApi.kelulusan.list();
  } catch (err) {
    console.error('[PPAK D1] Error getKelulusanList:', err);
    return [];
  }
};

export const saveBatchPpakKelulusan = async (list: PpakKelulusan[]): Promise<void> => {
  if (!list.length) return;
  await ppakApi.kelulusan.saveBatch(list);
};

// ── SETTINGS CRUD ────────────────────────────────────────────────────────────

export const getPpakSettings = async (): Promise<PpakSettings | null> => {
  try {
    return await ppakApi.settings.get();
  } catch (err) {
    console.error('[PPAK D1] Error getPpakSettings:', err);
    return null;
  }
};

export const savePpakSettings = async (settings: PpakSettings): Promise<void> => {
  await ppakApi.settings.save(settings);
};

// ── MASTER FETCH & AUTO SEED ─────────────────────────────────────────────────

/**
 * Mengambil seluruh data PPAK dari Cloudflare D1 lewat Worker `/api/ppak`.
 * Nama fungsi dipertahankan agar konsumen lama tidak berubah.
 */
export const fetchAllPpakDataFromFirestore = async (): Promise<FullPpakData> => {
  const [
    peserta,
    placement,
    kehadiran,
    absensiLogs,
    halaqahGroups,
    nilai,
    kelulusan,
    settings
  ] = await Promise.all([
    getPpakPesertaList(),
    getPpakPlacementList(),
    getPpakKehadiranList(),
    getPpakAbsensiLogs(),
    getPpakHalaqahGroups(),
    getPpakNilaiList(),
    getPpakKelulusanList(),
    getPpakSettings()
  ]);

  return {
    peserta,
    placement,
    kehadiran,
    absensiLogs,
    halaqahGroups,
    nilai,
    kelulusan,
    settings
  };
};

/**
 * Inisialisasi / migrasi dari Google Sheets atau data lokal ke D1
 * bila D1 terdeteksi masih kosong untuk bagian tersebut.
 */
export const autoSeedOrMigrateToFirestore = async (
  initialData: {
    peserta?: PpakPeserta[];
    placement?: PpakPlacement[];
    kehadiran?: PpakKehadiran[];
    halaqahGroups?: PpakHalaqahGroup[];
    nilai?: PpakNilai[];
    kelulusan?: PpakKelulusan[];
    settings?: PpakSettings;
  }
): Promise<void> => {
  try {
    const currentPeserta = await getPpakPesertaList();
    if (currentPeserta.length === 0 && initialData.peserta && initialData.peserta.length > 0) {
      console.log('[PPAK D1] Migrating initial Peserta to D1...');
      await saveBatchPpakPeserta(initialData.peserta);
    }

    const currentGroups = await getPpakHalaqahGroups();
    if (currentGroups.length === 0 && initialData.halaqahGroups && initialData.halaqahGroups.length > 0) {
      console.log('[PPAK D1] Migrating initial Halaqah Groups to D1...');
      await saveBatchPpakHalaqahGroups(initialData.halaqahGroups);
    }

    const currentPlacement = await getPpakPlacementList();
    if (currentPlacement.length === 0 && initialData.placement && initialData.placement.length > 0) {
      console.log('[PPAK D1] Migrating initial Placement to D1...');
      await saveBatchPpakPlacement(initialData.placement);
    }

    const currentKehadiran = await getPpakKehadiranList();
    if (currentKehadiran.length === 0 && initialData.kehadiran && initialData.kehadiran.length > 0) {
      console.log('[PPAK D1] Migrating initial Kehadiran to D1...');
      await saveBatchPpakKehadiran(initialData.kehadiran);
    }

    const currentNilai = await getPpakNilaiList();
    if (currentNilai.length === 0 && initialData.nilai && initialData.nilai.length > 0) {
      console.log('[PPAK D1] Migrating initial Nilai to D1...');
      await saveBatchPpakNilai(initialData.nilai);
    }

    const currentKelulusan = await getPpakKelulusanList();
    if (currentKelulusan.length === 0 && initialData.kelulusan && initialData.kelulusan.length > 0) {
      console.log('[PPAK D1] Migrating initial Kelulusan to D1...');
      await saveBatchPpakKelulusan(initialData.kelulusan);
    }

    const currentSettings = await getPpakSettings();
    if (!currentSettings && initialData.settings) {
      console.log('[PPAK D1] Migrating initial Settings to D1...');
      await savePpakSettings(initialData.settings);
    }
  } catch (err) {
    console.error('[PPAK D1] Migration to D1 error:', err);
  }
};
