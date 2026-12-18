/**
 * backupService.ts
 * Pencadangan otomatis sebelum operasi destruktif (hapus santri, hapus pelanggaran).
 *
 * Data aplikasi sudah pindah ke Cloudflare D1, jadi pencadangannya ikut pindah:
 *   - isi cadangan dibaca langsung dari tabel D1 (students / pelanggaran /
 *     absensi_santri) oleh Worker, bukan dari Firestore;
 *   - arsip cadangan disimpan di tabel D1 `system_backups` (payload gzip+base64);
 *   - restore hanya menulis baris yang HILANG (ON CONFLICT(id) DO NOTHING) sehingga
 *     data hari ini tidak pernah ditimpa dan riwayat tidak pernah dobel.
 *
 * Catatan: versi lama menulis ke koleksi Firestore `data_backups`, yang tidak diberi
 * izin di firestore.rules. Setiap createBackup() gagal, dan pemanggilnya
 * (StudentProfilePage) memblokir operasi dengan toast "Backup Gagal".
 *
 * Endpoint: /api/system-backups — khusus staf/admin.
 */

import { getAuth } from 'firebase/auth';

export interface BackupData {
  timestamp: Date;
  type: 'violation' | 'student' | 'attendance' | 'all';
  data: any[] | { violations: any[]; students: any[]; attendance: any[] };
  metadata: {
    totalItems: number;
    collections: string[];
    triggerUser: string;
    triggerAction: string;
    backupId: string;
  };
}

export interface BackupOptions {
  type: 'violation' | 'student' | 'attendance' | 'all';
  filterCriteria?: {
    studentName?: string;
    dateRange?: { start: Date; end: Date };
    violationIds?: string[];
  };
  triggerUser: string;
  triggerAction: string;
}

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

/** Bentuk respons Worker /api/system-backups (kolom snake_case dinormalisasi di sini). */
interface BackupRow {
  backupId: string;
  type: BackupData['type'];
  collections: string[];
  totalItems: number;
  triggerUser?: string | null;
  triggerAction?: string | null;
  createdAt: string;
  payloadBytes?: number;
  /** Hanya terisi pada GET /api/system-backups/:id */
  data?: Record<string, any[]> | null;
}

async function request<T = any>(path: string, init?: RequestInit): Promise<T> {
  const auth = getAuth();
  const user = auth.currentUser;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (user) headers['Authorization'] = `Bearer ${await user.getIdToken()}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* respons bukan JSON */ }
  if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
  return body as T;
}

function toBackupData(row: BackupRow): BackupData {
  const payload = row.data || {};
  const data = row.type === 'all'
    ? {
        violations: payload.violation || [],
        students: payload.student || [],
        attendance: payload.attendance || [],
      }
    : (payload[row.type] || []);
  return {
    timestamp: new Date(row.createdAt),
    type: row.type,
    data,
    metadata: {
      totalItems: row.totalItems,
      collections: row.collections || [],
      triggerUser: row.triggerUser || '',
      triggerAction: row.triggerAction || '',
      backupId: row.backupId,
    },
  };
}

class BackupService {
  /**
   * Buat pencadangan. Worker membaca D1 di sisi server, jadi tidak ada payload
   * besar yang perlu dikirim dari browser.
   */
  async createBackup(options: BackupOptions): Promise<string> {
    try {
      const res = await request<{ ok: boolean; data: { backupId: string; totalItems: number } }>(
        '/api/system-backups',
        {
          method: 'POST',
          body: JSON.stringify({
            type: options.type,
            filterCriteria: options.filterCriteria || {},
            triggerUser: options.triggerUser,
            triggerAction: options.triggerAction,
          }),
        }
      );
      console.log(`✅ Cadangan ${options.type} tersimpan: ${res.data.backupId} (${res.data.totalItems} baris)`);
      return res.data.backupId;
    } catch (error) {
      console.error('❌ Backup creation failed:', error);
      throw new Error(`Backup gagal dibuat: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /** Daftar ringkas tanpa payload — dipakai BackupRestoreManager. */
  async getAvailableBackups(): Promise<Array<{
    id: string;
    backupId: string;
    type: string;
    timestamp: Date;
    totalItems: number;
    collections: string[];
  }>> {
    try {
      const res = await request<{ ok: boolean; data: BackupRow[] }>('/api/system-backups');
      return (res.data || [])
        .map((row) => ({
          id: row.backupId,
          backupId: row.backupId,
          type: row.type,
          timestamp: new Date(row.createdAt),
          totalItems: row.totalItems,
          collections: row.collections || [],
        }))
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    } catch (error) {
      console.error('Error fetching available backups:', error);
      return [];
    }
  }

  /**
   * Riwayat untuk Dashboard Keamanan. `data` masih kosong pada daftar ini;
   * unduhan mengambil isinya lewat loadBackup saat dibutuhkan.
   */
  async getBackupHistory(type?: string): Promise<BackupData[]> {
    try {
      const path = type
        ? `/api/system-backups?type=${encodeURIComponent(type)}`
        : '/api/system-backups';
      const res = await request<{ ok: boolean; data: BackupRow[] }>(path);
      return (res.data || [])
        .map(toBackupData)
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    } catch (error) {
      console.error('Error fetching backup history:', error);
      return [];
    }
  }

  /** Satu cadangan lengkap (metadata + isi). */
  async loadBackup(backupId: string): Promise<BackupData | null> {
    try {
      const res = await request<{ ok: boolean; data: BackupRow }>(
        `/api/system-backups/${encodeURIComponent(backupId)}`
      );
      return toBackupData(res.data);
    } catch (error) {
      console.error('Error loading backup:', error);
      return null;
    }
  }

  async deleteBackup(backupId: string): Promise<boolean> {
    try {
      await request(`/api/system-backups/${encodeURIComponent(backupId)}`, { method: 'DELETE' });
      return true;
    } catch (error) {
      console.error('Error deleting backup:', error);
      return false;
    }
  }

  exportBackupAsJSON(backup: BackupData): string {
    return JSON.stringify(backup, null, 2);
  }

  /**
   * Unduh cadangan sebagai berkas JSON. Objek hasil getBackupHistory belum
   * memuat isi, jadi isinya diambil pada saat ini juga bila masih kosong.
   */
  async downloadBackup(backup: BackupData): Promise<void> {
    const isEmpty = !backup.data
      || (Array.isArray(backup.data) && backup.data.length === 0)
      || (!Array.isArray(backup.data)
          && Object.values(backup.data).every((list) => !list || list.length === 0));
    const loaded = isEmpty ? await this.loadBackup(backup.metadata?.backupId) : null;
    const target = loaded || backup;

    const dataStr = this.exportBackupAsJSON(target);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sipaksa_backup_${target.type}_${new Date(target.timestamp).toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Unduh lewat id — dipakai daftar cadangan (BackupRestoreManager) yang hanya
   * memuat metadata. Isinya diambil dari Worker pada saat tombol ditekan.
   */
  async downloadBackupById(backupId: string): Promise<void> {
    const backup = await this.loadBackup(backupId);
    if (!backup) throw new Error('Isi cadangan tidak dapat dibaca dari server');
    await this.downloadBackup(backup);
  }

  /**
   * Pulihkan dari cadangan. Hanya baris yang sudah tidak ada di D1 yang ditulis
   * kembali; baris yang masih hidup dibiarkan apa adanya.
   */
  async restoreFromBackup(backupId: string, _options?: {
    overwrite?: boolean;
    restoreType?: 'violation' | 'student' | 'attendance' | 'all';
  }): Promise<{ success: boolean; message: string; restoredCount: number }> {
    try {
      console.log(`🔄 Starting restore from backup: ${backupId}`);
      const res = await request<{ ok: boolean; restored: number; skipped: number; message: string }>(
        `/api/system-backups/${encodeURIComponent(backupId)}/restore`,
        { method: 'POST' }
      );
      console.log(`✅ Restore selesai: ${res.restored} dipulihkan, ${res.skipped} dilewati`);
      return {
        success: true,
        message: res.message || `Berhasil restore ${res.restored} data dari backup`,
        restoredCount: res.restored,
      };
    } catch (error) {
      console.error('❌ Restore failed:', error);
      return {
        success: false,
        message: `Gagal restore data: ${error instanceof Error ? error.message : 'Unknown error'}`,
        restoredCount: 0,
      };
    }
  }
}

export const backupService = new BackupService();

/**
 * Hook for using backup functionality in components
 */
export function useBackup() {
  const createBackupForOperation = async (
    type: BackupOptions['type'],
    triggerAction: string,
    triggerUser: string,
    filterCriteria?: BackupOptions['filterCriteria']
  ): Promise<boolean> => {
    try {
      await backupService.createBackup({
        type,
        triggerUser,
        triggerAction,
        filterCriteria
      });
      return true;
    } catch (error) {
      console.error('Backup failed:', error);
      return false;
    }
  };

  return {
    createBackup: createBackupForOperation,
    getBackupHistory: backupService.getBackupHistory.bind(backupService),
    getAvailableBackups: backupService.getAvailableBackups.bind(backupService),
    loadBackup: backupService.loadBackup.bind(backupService),
    deleteBackup: backupService.deleteBackup.bind(backupService),
    downloadBackup: backupService.downloadBackup.bind(backupService),
    downloadBackupById: backupService.downloadBackupById.bind(backupService),
    exportAsJSON: backupService.exportBackupAsJSON.bind(backupService),
    restoreFromBackup: backupService.restoreFromBackup.bind(backupService),
  };
}
