/**
 * studentSyncService.ts
 *
 * Cloudflare D1 Helper & SSOT (Single Source of Truth) Manager:
 * Semua perubahan data santri ditulis langsung ke Cloudflare D1 API.
 * Firebase RTDB master node 'students' sudah ditiadakan agar tidak ada duplikasi data.
 */

import { getAuth } from 'firebase/auth';
import { invalidateStudentCache, updateStudentCacheLocally } from './globalStudentCache';
import { timeoutSignal } from '@/utils/fetchTimeout';

const D1_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

// ─── Token helper ─────────────────────────────────────────────────────────────

async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const token = await getAuth().currentUser?.getIdToken();
    if (token) {
      return { 'Authorization': `Bearer ${token}` };
    }
  } catch {
    // ignore
  }
  return {};
}

// ─── Core sync (fire-and-forget) ──────────────────────────────────────────────

/**
 * Sync partial update ke D1 (PATCH).
 * Fire-and-forget — tidak blocking, tidak throw.
 */
export function syncStudentUpdate(
  id: string,
  patch: Record<string, unknown>
): void {
  if (!id || !patch || Object.keys(patch).length === 0) return;

  (async () => {
    try {
      const authHeader = await getAuthHeader();
      const res = await fetch(`${D1_BASE_URL}/api/students/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...authHeader,
        },
        body: JSON.stringify(patch),
        signal: timeoutSignal(10000),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.warn('[studentSync] D1 PATCH failed:', id, err);
      }
    } catch (err) {
      console.warn('[studentSync] D1 sync error (non-blocking):', err);
    }
  })();
}

/**
 * Sync create santri baru ke D1.
 * Fire-and-forget.
 */
export function syncStudentCreate(student: Record<string, unknown>): void {
  if (!student.id) return;

  (async () => {
    try {
      const authHeader = await getAuthHeader();
      const res = await fetch(`${D1_BASE_URL}/api/students`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeader,
        },
        body: JSON.stringify(student),
        signal: timeoutSignal(10000),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.warn('[studentSync] D1 CREATE failed:', student.id, err);
      }
    } catch (err) {
      console.warn('[studentSync] D1 create error (non-blocking):', err);
    }
  })();
}

/**
 * Sync delete santri ke D1.
 * Fire-and-forget.
 */
export function syncStudentDelete(id: string): void {
  if (!id) return;

  (async () => {
    try {
      const authHeader = await getAuthHeader();
      await fetch(`${D1_BASE_URL}/api/students/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { ...authHeader },
        signal: timeoutSignal(10000),
      });
    } catch (err) {
      console.warn('[studentSync] D1 delete error (non-blocking):', err);
    }
  })();
}

// ─── Direct Async Await D1 API (SSOT Promises) ────────────────────────────────

export async function updateStudentD1(
  id: string,
  patch: Record<string, unknown>
): Promise<boolean> {
  if (!id || !patch || Object.keys(patch).length === 0) return false;
  try {
    const authHeader = await getAuthHeader();
    const res = await fetch(`${D1_BASE_URL}/api/students/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify(patch),
      signal: timeoutSignal(10000),
    });
    if (res.ok) {
      updateStudentCacheLocally(id, patch as any);
      return true;
    }
    const err = await res.json().catch(() => ({}));
    console.error('[updateStudentD1] Failed:', err);
    return false;
  } catch (err) {
    console.error('[updateStudentD1] Error:', err);
    return false;
  }
}

export async function createStudentD1(
  student: Record<string, unknown>
): Promise<boolean> {
  if (!student || !student.id) return false;
  try {
    const authHeader = await getAuthHeader();
    const res = await fetch(`${D1_BASE_URL}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify(student),
      signal: timeoutSignal(10000),
    });
    if (res.ok) {
      invalidateStudentCache();
      return true;
    }
    return false;
  } catch (err) {
    console.error('[createStudentD1] Error:', err);
    return false;
  }
}

export async function deleteStudentD1(id: string): Promise<boolean> {
  if (!id) return false;
  try {
    const authHeader = await getAuthHeader();
    const res = await fetch(`${D1_BASE_URL}/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { ...authHeader },
      signal: timeoutSignal(10000),
    });
    if (res.ok) {
      invalidateStudentCache();
      return true;
    }
    return false;
  } catch (err) {
    console.error('[deleteStudentD1] Error:', err);
    return false;
  }
}

export async function bulkUpsertStudentsD1(
  students: any[]
): Promise<{ upserted: number; errors?: string[] }> {
  if (!Array.isArray(students) || students.length === 0) {
    return { upserted: 0 };
  }
  try {
    const authHeader = await getAuthHeader();
    const res = await fetch(`${D1_BASE_URL}/api/students/bulk-upsert`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({ students }),
      signal: timeoutSignal(30000),
    });
    if (res.ok) {
      const json = await res.json();
      invalidateStudentCache();
      return json.data || { upserted: students.length };
    }
    const err = await res.json().catch(() => ({}));
    return { upserted: 0, errors: [err.error || 'Bulk upsert failed'] };
  } catch (err) {
    console.error('[bulkUpsertStudentsD1] Error:', err);
    return { upserted: 0, errors: [(err as Error).message] };
  }
}

/**
 * Kombinasi: invalidate cache + sync ke D1.
 */
export function afterStudentWrite(
  id: string,
  patch: Record<string, unknown>,
  operation: 'update' | 'create' | 'delete' = 'update'
): void {
  invalidateStudentCache();
  if (operation === 'update') syncStudentUpdate(id, patch);
  else if (operation === 'create') syncStudentCreate({ id, ...patch });
  else if (operation === 'delete') syncStudentDelete(id);
}
