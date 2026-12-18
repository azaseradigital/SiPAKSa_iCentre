/**
 * piketAsramaService.ts
 *
 * Layanan data & rotasi otomatis untuk modul Piket Asrama & Kamar.
 * Struktur fisik saat ini: 1 Gedung Asrama yang terdiri dari 7 Kamar
 * (Abu Bakar, Ali, Sa'ad, Sa'id, Umar, Utsman, Zaid).
 *
 * Penyimpanan menggunakan Cloudflare D1 (`app_documents`) melalui rtdbShim:
 * - `piketAsramaConfig/gedung_utama` : Pengaturan tugas & jumlah petugas/hari per kamar
 * - `piketAsramaLogs/gedung_utama/<YYYY-MM-DD>` : Log piket harian (Senin–Ahad)
 */

import { ref, get, set } from '@/services/d1/rtdbShim';

export type PiketAsramaStatus = 'pending' | 'tuntas' | 'ulang' | 'tidak_piket';

export const GEDUNG_ASRAMA_KEY = 'gedung_utama';

export interface KamarInfo {
  id: string;
  name: string;
  musyrif: string;
  studentIds: string[];
  petugasPerHari: number;
}

export interface PiketAsramaConfig {
  gedungKey: string;
  /** Jumlah petugas piket per hari untuk tiap kamar (key = roomId) */
  petugasPerHariByRoom: Record<string, number>;
  kamarTasks: string[];
  areaTasks: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface KamarPiketEntry {
  roomId: string;
  roomName: string;
  musyrif?: string;
  assignedStudentIds: string[];
  assignedNames: string[];
  checklist: Record<string, boolean>;
  status: PiketAsramaStatus;
  absentStudentIds?: string[];
  catatan?: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface AreaPiketEntry {
  areaId: string;
  areaName: string;
  assignedRoomId: string;
  assignedRoomName: string;
  status: PiketAsramaStatus;
  catatan?: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface PiketAsramaDailyLog {
  tanggal: string;
  gedungKey: string;
  isRoan?: boolean;
  kamarPiket: Record<string, KamarPiketEntry>;
  areaPiket: Record<string, AreaPiketEntry>;
  updatedAt?: string;
}

export const DEFAULT_KAMAR_TASKS: string[] = [
  'Sapu & pel lantai kamar',
  'Rapikan kasur, bantal & lemari',
  'Kosongkan tempat sampah kamar',
  'Matikan lampu & kipas sebelum ke sekolah',
];

export const DEFAULT_AREA_TASKS: string[] = [
  'WC & Kamar Mandi Asrama',
  'Tempat Wudhu Asrama',
  'Lorong & Teras Asrama',
  'Area Jemuran & Rak Sepatu',
  'Area Galon & Kebersihan Umum',
];

/** Normalisasi nama kamar/asrama menjadi key stabil (mis. "Asrama Abu bakar" -> "abu_bakar") */
export function normalizeKamarKey(name?: string | null): string {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/^(asrama|kamar)[\s-]+/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/** Format tampilan nama agar konsisten sebagai "Kamar ..." */
export function formatKamarLabel(name?: string | null): string {
  const clean = String(name || '')
    .trim()
    .replace(/^(asrama|kamar)[\s-]+/i, '')
    .trim();
  if (!clean) return 'Kamar';
  // Kapitalisasi kata pertama tiap kata bila huruf kecil semua
  const titled = clean.replace(/\b\w/g, (c) => c.toUpperCase());
  return `Kamar ${titled}`;
}

/** Hitung indeks hari deterministik dari YYYY-MM-DD agar rotasi konsisten di semua perangkat */
export function getDayIndex(ymdStr: string): number {
  const [y, m, d] = ymdStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/** Rotasi round-robin deterministik untuk menentukan santri yang piket kamar pada tanggal tertentu */
export function getScheduledStudentsForKamar(
  kamar: KamarInfo,
  ymdStr: string
): string[] {
  const ids = kamar.studentIds || [];
  if (ids.length === 0) return [];
  const count = Math.min(
    ids.length,
    Math.max(1, kamar.petugasPerHari ?? (ids.length <= 3 ? 1 : 2))
  );
  const dayIdx = getDayIndex(ymdStr);
  const start = ((dayIdx * count) % ids.length + ids.length) % ids.length;
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(ids[(start + i) % ids.length]);
  }
  return result;
}

/** Rotasi antar-kamar untuk menentukan kamar penanggung jawab area bersama asrama */
export function getScheduledKamarForArea(
  kamars: KamarInfo[],
  areaIdx: number,
  ymdStr: string
): KamarInfo | null {
  if (!kamars || kamars.length === 0) return null;
  const dayIdx = getDayIndex(ymdStr);
  const idx = ((dayIdx + areaIdx) % kamars.length + kamars.length) % kamars.length;
  return kamars[idx];
}

export function slugAreaId(name: string, idx: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || `area_${idx + 1}`;
}

export const piketAsramaService = {
  async getConfig(): Promise<PiketAsramaConfig> {
    try {
      const snap = await get(ref(undefined, `piketAsramaConfig/${GEDUNG_ASRAMA_KEY}`));
      if (snap.exists()) {
        const val = snap.val() as Partial<PiketAsramaConfig>;
        return {
          gedungKey: GEDUNG_ASRAMA_KEY,
          petugasPerHariByRoom: val.petugasPerHariByRoom || {},
          kamarTasks:
            Array.isArray(val.kamarTasks) && val.kamarTasks.length > 0
              ? val.kamarTasks
              : [...DEFAULT_KAMAR_TASKS],
          areaTasks:
            Array.isArray(val.areaTasks) && val.areaTasks.length > 0
              ? val.areaTasks
              : [...DEFAULT_AREA_TASKS],
          updatedAt: val.updatedAt,
          updatedBy: val.updatedBy,
        };
      }
    } catch (err) {
      console.warn('[piketAsramaService] getConfig fallback default:', err);
    }
    return {
      gedungKey: GEDUNG_ASRAMA_KEY,
      petugasPerHariByRoom: {},
      kamarTasks: [...DEFAULT_KAMAR_TASKS],
      areaTasks: [...DEFAULT_AREA_TASKS],
    };
  },

  async saveConfig(config: PiketAsramaConfig): Promise<void> {
    const payload: PiketAsramaConfig = {
      ...config,
      gedungKey: GEDUNG_ASRAMA_KEY,
      updatedAt: new Date().toISOString(),
    };
    await set(ref(undefined, `piketAsramaConfig/${GEDUNG_ASRAMA_KEY}`), payload);
  },

  async getDailyLog(tanggal: string): Promise<PiketAsramaDailyLog | null> {
    try {
      const snap = await get(
        ref(undefined, `piketAsramaLogs/${GEDUNG_ASRAMA_KEY}/${tanggal}`)
      );
      if (snap.exists()) {
        return snap.val() as PiketAsramaDailyLog;
      }
    } catch (err) {
      console.warn('[piketAsramaService] getDailyLog error:', err);
    }
    return null;
  },

  async saveDailyLog(log: PiketAsramaDailyLog): Promise<void> {
    const payload: PiketAsramaDailyLog = {
      ...log,
      gedungKey: GEDUNG_ASRAMA_KEY,
      updatedAt: new Date().toISOString(),
    };
    await set(
      ref(undefined, `piketAsramaLogs/${GEDUNG_ASRAMA_KEY}/${log.tanggal}`),
      payload
    );
  },

  async getLogsForDates(
    dates: string[]
  ): Promise<Record<string, PiketAsramaDailyLog>> {
    const results: Record<string, PiketAsramaDailyLog> = {};
    await Promise.all(
      dates.map(async (tgl) => {
        const log = await piketAsramaService.getDailyLog(tgl);
        if (log) results[tgl] = log;
      })
    );
    return results;
  },
};
