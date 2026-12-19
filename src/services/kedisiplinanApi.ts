/**
 * services/kedisiplinanApi.ts
 * Client API menu Kedisiplinan → Worker /api/kedisiplinan/*.
 * Semua permintaan membawa token sesi (baca & tulis wajib login staf/yayasan).
 */

import { sessionFetch } from './sipaksaApi';
import type {
  AdabPrioritas, AdabPrioritasPayload, AdabObservasi, AdabObservasiPayload, ObservasiListParams,
  PendampinganSantri, PendampinganPayload, PendampinganListParams,
  KeteladananGuru, KeteladananPayload, KeteladananListParams,
  Evaluasi90Hari, Evaluasi90HariPayload, EvaluasiListParams,
  MasterAdabData, RumpunAdab, RekapSantriData, RekapGuruData,
} from '@/types/kedisiplinan';

type QueryValue = string | number | boolean | undefined | null;

function withQuery(path: string, params: Record<string, QueryValue>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'include_deleted' && value === true) { qs.set(key, '1'); continue; }
    qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const resp = await sessionFetch(path, init);
  let payload: any = null;
  try {
    payload = await resp.json();
  } catch {
    throw new Error(`HTTP ${resp.status}`);
  }
  if (!resp.ok || !payload?.ok) {
    throw new Error(payload?.error || `HTTP ${resp.status}`);
  }
  return payload.data as T;
}

export interface HapusHasil {
  id: string;
  deleted: boolean;
}

export const kedisiplinanApi = {
  master(params: { rumpun?: RumpunAdab } = {}): Promise<MasterAdabData> {
    return api<MasterAdabData>(withQuery('/api/kedisiplinan/master', params));
  },

  prioritas: {
    list(params: {
      periode?: string; lembaga?: string; indikator_kode?: string; aktif?: boolean; limit?: number;
    } = {}): Promise<AdabPrioritas[]> {
      return api<AdabPrioritas[]>(withQuery('/api/kedisiplinan/prioritas', {
        periode: params.periode,
        lembaga: params.lembaga,
        indikator_kode: params.indikator_kode,
        aktif: params.aktif === undefined ? undefined : (params.aktif ? '1' : '0'),
        limit: params.limit,
      }));
    },
    create(payload: AdabPrioritasPayload): Promise<AdabPrioritas> {
      return api<AdabPrioritas>('/api/kedisiplinan/prioritas', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    update(id: string, patch: Partial<AdabPrioritasPayload>): Promise<AdabPrioritas> {
      return api<AdabPrioritas>(`/api/kedisiplinan/prioritas/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },
    remove(id: string): Promise<HapusHasil> {
      return api<HapusHasil>(`/api/kedisiplinan/prioritas/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  observasi: {
    list(params: ObservasiListParams = {}): Promise<AdabObservasi[]> {
      return api<AdabObservasi[]>(withQuery('/api/kedisiplinan/observasi', { ...params }));
    },
    create(payload: AdabObservasiPayload): Promise<AdabObservasi> {
      return api<AdabObservasi>('/api/kedisiplinan/observasi', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    update(id: string, patch: Partial<AdabObservasiPayload>): Promise<AdabObservasi> {
      return api<AdabObservasi>(`/api/kedisiplinan/observasi/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },
    remove(id: string): Promise<HapusHasil> {
      return api<HapusHasil>(`/api/kedisiplinan/observasi/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  pendampingan: {
    list(params: PendampinganListParams = {}): Promise<PendampinganSantri[]> {
      return api<PendampinganSantri[]>(withQuery('/api/kedisiplinan/pendampingan', { ...params }));
    },
    create(payload: PendampinganPayload): Promise<PendampinganSantri> {
      return api<PendampinganSantri>('/api/kedisiplinan/pendampingan', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    update(id: string, patch: Partial<PendampinganPayload>): Promise<PendampinganSantri> {
      return api<PendampinganSantri>(`/api/kedisiplinan/pendampingan/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },
    remove(id: string): Promise<HapusHasil> {
      return api<HapusHasil>(`/api/kedisiplinan/pendampingan/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  keteladanan: {
    list(params: KeteladananListParams = {}): Promise<KeteladananGuru[]> {
      return api<KeteladananGuru[]>(withQuery('/api/kedisiplinan/keteladanan', { ...params }));
    },
    create(payload: KeteladananPayload): Promise<KeteladananGuru> {
      return api<KeteladananGuru>('/api/kedisiplinan/keteladanan', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    update(id: string, patch: Partial<KeteladananPayload>): Promise<KeteladananGuru> {
      return api<KeteladananGuru>(`/api/kedisiplinan/keteladanan/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },
    remove(id: string): Promise<HapusHasil> {
      return api<HapusHasil>(`/api/kedisiplinan/keteladanan/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  evaluasi: {
    list(params: EvaluasiListParams = {}): Promise<Evaluasi90Hari[]> {
      return api<Evaluasi90Hari[]>(withQuery('/api/kedisiplinan/evaluasi', { ...params }));
    },
    create(payload: Evaluasi90HariPayload): Promise<Evaluasi90Hari> {
      return api<Evaluasi90Hari>('/api/kedisiplinan/evaluasi', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    update(id: string, patch: Partial<Evaluasi90HariPayload>): Promise<Evaluasi90Hari> {
      return api<Evaluasi90Hari>(`/api/kedisiplinan/evaluasi/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },
    remove(id: string): Promise<HapusHasil> {
      return api<HapusHasil>(`/api/kedisiplinan/evaluasi/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  rekapSantri(params: {
    santri_id?: string; lembaga?: string; kelas?: string; start_date?: string; end_date?: string;
  } = {}): Promise<RekapSantriData> {
    return api<RekapSantriData>(withQuery('/api/kedisiplinan/rekap-santri', { ...params }));
  },

  rekapGuru(params: { periode?: string; lembaga?: string } = {}): Promise<RekapGuruData> {
    return api<RekapGuruData>(withQuery('/api/kedisiplinan/rekap-guru', { ...params }));
  },
};
