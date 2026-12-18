// ============================================================
// SCHEDULE SERVICE — Cloudflare D1
//
// Tujuan penyimpanan data (dulu Firestore):
//   subjects          -> tabel D1 `subjects` (rute /api/jadwal-akademik/subjects)
//   schedule_configs  -> tabel D1 `schedule_configs` (.../schedule-configs)
//   teacher_targets   -> app_documents koleksi `teacher_targets` (id = email)
//   class_schedules   -> app_documents koleksi `class_schedules`
//                        (id = "{lembaga}_{kelas}", sama dengan id Firestore lama)
// ============================================================

import { getAuth } from 'firebase/auth';
import { docsApi } from '@/services/d1/docStore';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';
const API = `${BASE_URL}/api/jadwal-akademik`;

// Types
export interface Subject {
  id: string;
  code: string;
  name: string;
  color: string;
}

export interface TeacherTarget {
  email: string;
  name: string;
  targetHours: number;
}

export interface ScheduleSlot {
  id: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  type: 'subject' | 'break' | 'custom';
  label: string; // e.g. "Upacara", "Istirahat", "Sesi 1"
}

export interface ScheduleConfig {
  lembaga: string; // e.g. "SMPITA"
  days: {
    [day: string]: ScheduleSlot[]; // "Senin", "Selasa", etc.
  };
}

export interface ClassScheduleEntry {
  slotId: string;
  subjectId: string;
  teacherEmail: string;
}

export interface ClassSchedule {
  id: string; // format: "{lembaga}_{kelas}"
  lembaga: string;
  kelas: string;
  schedules: {
    [day: string]: ClassScheduleEntry[];
  };
}

// ── Helper D1 ────────────────────────────────────────────────────────────────

async function akademikFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const user = getAuth().currentUser;
    const token = user ? await user.getIdToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    /* tanpa token = hanya baca data, tulis ditolak Worker */
  }
  const resp = await fetch(`${API}${path}`, { ...init, headers });
  const text = await resp.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!resp.ok || !json || json.ok === false) {
    throw new Error((json && json.error) || `HTTP ${resp.status} pada ${path}`);
  }
  return json.data as T;
}

// Service Functions

export const getSubjects = async (): Promise<Subject[]> => {
  const rows = await akademikFetch<any[]>('/subjects');
  return rows.map(r => ({ id: r.id, code: r.code || '', name: r.name || '', color: r.color || '' } as Subject));
};

export const saveSubject = async (subject: Subject): Promise<void> => {
  await akademikFetch('/subjects', { method: 'POST', body: JSON.stringify(subject) });
};

export const deleteSubject = async (id: string): Promise<void> => {
  await akademikFetch(`/subjects/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

export const getTeacherTargets = async (): Promise<TeacherTarget[]> => {
  // app_documents: satu dokumen per email guru (id = email lower-case).
  const rows = await docsApi.list('teacher_targets');
  return rows.map(r => ({
    email: String(r.id),
    name: (r as any).name || '',
    targetHours: Number((r as any).targetHours || 0),
  } as TeacherTarget));
};

export const saveTeacherTarget = async (target: TeacherTarget): Promise<void> => {
  const safeEmail = target.email.toLowerCase();
  await docsApi.set('teacher_targets', safeEmail, target);
};

export const getScheduleConfig = async (lembaga: string): Promise<ScheduleConfig | null> => {
  const rows = await akademikFetch<any[]>(`/schedule-configs?id=${encodeURIComponent(lembaga)}`);
  const row = rows.find(r => r.id === lembaga);
  if (!row) return null;
  return { lembaga: row.lembaga || row.id, days: row.days || {} } as ScheduleConfig;
};

export const saveScheduleConfig = async (config: ScheduleConfig): Promise<void> => {
  await akademikFetch('/schedule-configs', {
    method: 'POST',
    body: JSON.stringify({ id: config.lembaga, ...config }),
  });
};

export const getClassSchedule = async (lembaga: string, kelas: string): Promise<ClassSchedule | null> => {
  const id = `${lembaga}_${kelas}`;
  const doc = await docsApi.get<ClassSchedule>('class_schedules', id);
  return doc ?? null;
};

export const saveClassSchedule = async (schedule: ClassSchedule): Promise<void> => {
  const id = `${schedule.lembaga}_${schedule.kelas}`;
  schedule.id = id;
  await docsApi.set('class_schedules', id, schedule);
};

export const getAllClassSchedules = async (lembaga?: string): Promise<ClassSchedule[]> => {
  const rows = await docsApi.list('class_schedules');
  const all = rows.map(r => r as unknown as ClassSchedule);
  if (!lembaga) return all;
  return all.filter(s => s.lembaga === lembaga);
};
