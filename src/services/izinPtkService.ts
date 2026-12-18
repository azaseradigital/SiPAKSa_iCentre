/**
 * src/services/izinPtkService.ts
 * Izin PTK (sakit/izin/cuti/dinas) tersimpan di D1 melalui Worker
 * `/api/izin-ptk`. Setiap PTK hanya menulis dan menghapus barisnya sendiri;
 * Admin/Super Admin boleh membaca semua baris untuk rekap presensi.
 */

import { getAuth } from 'firebase/auth';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

export type JenisIzin = 'sakit' | 'izin' | 'cuti' | 'dinas';

export interface IzinPtkRecord {
  id: string;
  uid: string;
  userName: string;
  userPosition?: string | null;
  institution?: string | null;
  jenis: JenisIzin;
  tanggalMulai: string;
  tanggalSelesai: string;
  alasan: string;
  buktiUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface IzinPtkInput {
  jenis: JenisIzin;
  tanggalMulai: string;
  tanggalSelesai: string;
  alasan: string;
  buktiUrl?: string;
  userName?: string;
  userPosition?: string;
  institution?: string;
}

async function idToken(): Promise<string | null> {
  try {
    const user = getAuth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

interface ApiEnvelope {
  ok?: boolean;
  data?: unknown;
  error?: string;
}

async function call<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  const token = await idToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const text = await resp.text();
  let json: ApiEnvelope | null = null;
  try { json = text ? JSON.parse(text) as ApiEnvelope : null; } catch { json = null; }

  if (!resp.ok || !json || json.ok === false) {
    const err = new Error(json?.error || `HTTP ${resp.status} pada ${path}`) as Error & { status?: number };
    err.status = resp.status;
    throw err;
  }
  return json.data as T;
}

export const izinPtkService = {
  /** Riwayat izin. Staf biasa otomatis dibatasi server ke barisnya sendiri. */
  async list(params: {
    uid?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  } = {}): Promise<IzinPtkRecord[]> {
    const qs = new URLSearchParams();
    if (params.uid) qs.set('uid', params.uid);
    if (params.startDate) qs.set('start_date', params.startDate);
    if (params.endDate) qs.set('end_date', params.endDate);
    if (params.limit) qs.set('limit', String(params.limit));
    const res = await call<{ data: IzinPtkRecord[]; total: number }>(`/api/izin-ptk?${qs}`);
    return res?.data ?? [];
  },

  async create(input: IzinPtkInput): Promise<string> {
    const res = await call<{ id: string }>('/api/izin-ptk', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res?.id ?? '';
  },

  async remove(id: string): Promise<void> {
    await call(`/api/izin-ptk/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};

export const JENIS_IZIN_LABEL: Record<JenisIzin, string> = {
  sakit: 'Sakit',
  izin: 'Izin',
  cuti: 'Cuti',
  dinas: 'Dinas',
};
