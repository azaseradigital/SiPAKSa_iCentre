/**
 * src/services/attendanceService.ts
 *
 * Kehadiran PTK & piket kini disimpan di Cloudflare D1 (Worker `/api/attendance`),
 * bukan lagi di Realtime Database:
 *   RTDB staffAttendance/{tanggal}/{uid}        -> tabel staff_attendance
 *   RTDB piketAttendance/{tanggal}/{uid}_{sid}  -> tabel piket_attendance
 *   RTDB piketAttendance/weekend/{t}/{key}       -> tabel piket_attendance (date 'weekend/{t}')
 *   Firestore absensi (kegiatan PTK)             -> tabel ptk_absensi (migrasi 043)
 * Field di luar kolom tetap utuh di raw_json, jadi kegiatan tambahan (activities),
 * lokasi scan, jenis absen, dan data verifikasi tidak ada yang hilang.
 *
 * Firebase hanya dipakai untuk AUTH (ID token dikirim sebagai Bearer), tidak untuk
 * menyimpan data. Roster jadwal piket dibaca lewat rtdbShim (koleksi D1 `jadwal`).
 */

import { getAuth } from 'firebase/auth';
import { format } from 'date-fns';
import { ref, get } from '@/services/d1/rtdbShim';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

export type AttendanceRow = Record<string, any>;

async function idToken(): Promise<string | null> {
  try {
    const user = getAuth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

async function call<T = any>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (auth) {
    const token = await idToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const text = await resp.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!resp.ok || !json || json.ok === false) {
    const err: any = new Error((json && json.error) || `HTTP ${resp.status} pada ${path}`);
    err.status = resp.status;
    throw err;
  }
  return json.data as T;
}

// ── penyalur tulis ───────────────────────────────────────────────────────────
// Rute REST /api/attendance/{staff|piket|ptk} menerima POST/PATCH/DELETE begitu
// dispatcher-nya dibuka di index.ts. Selama masih 405, tulis dikirim lewat
// POST /api/attendance/santri dengan penanda `__attendance` + `__op` (handler
// Worker yang sama). Hasilnya identik: satu tabel, satu sumber kebenaran.
type AttSub = 'staff' | 'piket' | 'ptk';
let restWriteSupported: boolean | null = null;

async function write<T = any>(sub: AttSub, op: 'upsert' | 'patch' | 'delete', payload: any): Promise<T> {
  const body = JSON.stringify(payload);

  if (restWriteSupported !== false) {
    const method = op === 'upsert' ? 'POST' : op === 'patch' ? 'PATCH' : 'DELETE';
    try {
      return await call<T>(`/api/attendance/${sub}`, { method, body });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const tidakDukungan = err?.status === 405 || err?.status === 404
        || /Method tidak didukung|tidak ditemukan/i.test(msg);
      if (!tidakDukungan) throw err;
      restWriteSupported = false;
    }
  }

  return await call<T>('/api/attendance/santri', {
    method: 'POST',
    body: JSON.stringify({ __attendance: sub, __op: op, ...payload }),
  });
}

// ── kehadiran staf (tabel staff_attendance) ─────────────────────────────────
export const staffAttendanceApi = {
  /** Baris kehadiran staf; filter tanggal dan/atau uid. */
  async list(params: { date?: string; uid?: string } = {}): Promise<AttendanceRow[]> {
    const qs = new URLSearchParams();
    if (params.date) qs.set('date', params.date);
    if (params.uid) qs.set('uid', params.uid);
    const res = await call<{ data: AttendanceRow[]; total: number }>(`/api/attendance/staff?${qs}`, {}, false);
    return res?.data ?? [];
  },

  /** Peta {uid: record} untuk satu tanggal — bentuk yang dipakai UI (dulu RTDB). */
  async mapForDate(date: string): Promise<Record<string, AttendanceRow>> {
    const rows = await staffAttendanceApi.list({ date });
    const out: Record<string, AttendanceRow> = {};
    rows.forEach((r) => { out[String(r.uid)] = r; });
    return out;
  },

  /** Record satu staf pada satu tanggal (null bila belum ada). */
  async get(date: string, uid: string): Promise<AttendanceRow | null> {
    const rows = await staffAttendanceApi.list({ date, uid });
    return rows.find(r => String(r.uid) === String(uid)) || rows[0] || null;
  },

  /** Tulis penuh (check-in / overwrite sadar). */
  async upsert(record: AttendanceRow): Promise<string> {
    const res = await write<{ id: string }>('staff', 'upsert', { record });
    return res?.id ?? String(record.id || '');
  },

  /** Update sebagian (check-out, perubahan lokasi, dsb.) — merge di server. */
  async patch(date: string, uid: string, patch: AttendanceRow): Promise<void> {
    await write('staff', 'patch', { id: `${date}_${uid}`, patch });
  },

  /**
   * Tambah satu kegiatan (activities) pada record hari ini. Dahulunya
   * `push(ref(rtdb, 'staffAttendance/{date}/{uid}/activities'))`; array-nya
   * disimpan di dalam raw_json baris yang sama.
   */
  async addActivity(date: string, uid: string, activity: AttendanceRow): Promise<string> {
    const existing = await staffAttendanceApi.get(date, uid) || { uid, date };
    const key = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const activities = { ...(toActivitiesMap(existing.activities)), [key]: activity };
    await staffAttendanceApi.upsert({ ...existing, uid, date, activities });
    return key;
  },

  /**
   * Update sebagian yang aman untuk pemanggil konkuren ((absen pagi + sinkron piket
   * pada detik yang sama): baris dibaca dulu, digabung, lalu ditulis — padanan
   * `update(ref, {...})` RTDB. Dengan `replacing` peta kegiatan ikut ditimpa
   * (dipakai saat admin membersihkan daftar kegiatan).
   */
  async patchMerged(
    date: string,
    uid: string,
    patch: AttendanceRow,
    opts: { replacing?: boolean } | boolean = {},
  ): Promise<void> {
    const replacing = typeof opts === 'boolean' ? opts : !!opts?.replacing;
    const existing = await staffAttendanceApi.get(date, uid) || { uid, date };
    const next: AttendanceRow = { ...existing, ...patch };
    if (!replacing) {
      for (const key of AKTIVITAS_FIELDS) {
        if ((patch as any)[key] === undefined) continue;
        (next as any)[key] = {
          ...toActivitiesMap((existing as any)[key]),
          ...toActivitiesMap((patch as any)[key]),
        };
      }
    }
    await staffAttendanceApi.upsert({ ...next, uid, date });
  },

  /** Padanan push() pada sub-node `activities` (list atau peta, sesuai storeAsList). */
  async pushActivity(date: string, uid: string, storeAsList: boolean, activity: AttendanceRow): Promise<string> {
    const existing = await staffAttendanceApi.get(date, uid) || { uid, date };
    const { id, activities } = appendActivity(existing.activities, storeAsList, activity);
    await staffAttendanceApi.upsert({ ...existing, uid, date, activities });
    return id;
  },

  async remove(date: string, uid: string): Promise<void> {
    await write('staff', 'delete', { id: `${date}_${uid}` });
  },
};

/** Field "daftar kegiatan" pada record staf — selalu digabung kecuali diminta menimpa. */
const AKTIVITAS_FIELDS = ['activities', 'absenSoreActivities'];

/** activities boleh datang sebagai array (hasil impor) atau peta — seragamkan ke peta. */
function toActivitiesMap(value: any): Record<string, any> {
  if (!value) return {};
  if (Array.isArray(value)) {
    const out: Record<string, any> = {};
    value.forEach((v, i) => { out[String(i)] = v; });
    return out;
  }
  if (typeof value === 'object') return { ...value };
  return {};
}

/**
 * Tambah satu entri kegiatan, meniru `push()` RTDB: kunci unik dibuat di sini.
 * `storeAsList` true  -> susun sebagai array (cara lama menyimpan riwayat sore),
 * false -> simpan sebagai peta berkey kunci tersebut.
 */
function appendActivity(
  current: any,
  storeAsList: boolean,
  activity: AttendanceRow,
): { id: string; activities: any } {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  if (storeAsList) {
    const list = Array.isArray(current) ? [...current] : Object.values(toActivitiesMap(current));
    list.push({ ...activity, id });
    return { id, activities: list };
  }
  return { id, activities: { ...toActivitiesMap(current), [id]: activity } };
}

// ── kehadiran piket (tabel piket_attendance) ────────────────────────────────
export const piketAttendanceApi = {
  async list(params: { date?: string; datePrefix?: string; piketId?: string; uid?: string } = {}): Promise<AttendanceRow[]> {
    const qs = new URLSearchParams();
    if (params.date) qs.set('date', params.date);
    if (params.datePrefix) qs.set('date_prefix', params.datePrefix);
    if (params.piketId) qs.set('piket_id', params.piketId);
    if (params.uid) qs.set('uid', params.uid);
    const res = await call<{ data: AttendanceRow[]; total: number }>(`/api/attendance/piket?${qs}`, {}, false);
    return res?.data ?? [];
  },

  /**
   * Peta {piketId: record} untuk satu tanggal, seperti `piketAttendance/{tanggal}`
   * versi RTDB. Untuk tanggal akhir pekan (prefix 'weekend') baris warisan hasil
   * impor (date='weekend', piket_id=tanggal, raw_json = peta semua kunci) ikut
   * digabung supaya riwayat lama tetap tampil.
   */
  async mapForDate(date: string): Promise<Record<string, AttendanceRow>> {
    const rows = await piketAttendanceApi.list({ date });
    const out: Record<string, AttendanceRow> = {};
    for (const row of rows) {
      const key = String(row.piketId ?? String(row.id || '').slice(String(row.date || '').length + 1));
      if (!key) continue;
      out[key] = row;
    }

    // Akhir pekan: baris warisan (date='weekend', piket_id=tanggal) menyimpan semua
    // kunci dalam satu raw_json — ikut dimuat agar absensi lama tidak hilang.
    if (date.startsWith('weekend/')) {
      const tanggal = date.slice('weekend/'.length);
      const [legacy] = await piketAttendanceApi.list({ date: 'weekend', piketId: tanggal });
      if (legacy) {
        for (const [k, v] of Object.entries(legacy)) {
          if (!v || typeof v !== 'object') continue;
          if (!(k in out)) out[k] = v as AttendanceRow;
        }
      }
    }
    return out;
  },

  /** Semua kehadiran piket akhir pekan per tanggal: { '2026-10-11': { key: record } }. */
  async weekendByDate(): Promise<Record<string, Record<string, AttendanceRow>>> {
    const rows = await piketAttendanceApi.list({ datePrefix: 'weekend' });
    const out: Record<string, Record<string, AttendanceRow>> = {};
    for (const row of rows) {
      const rawDate = String(row.date || '');
      if (rawDate === 'weekend') {
        // Baris impor: piket_id = tanggal, isi raw_json = peta {uid}_{sesi}
        const tanggal = String(row.piketId || '');
        if (!tanggal) continue;
        const map = (row && typeof row === 'object' ? row : {}) as Record<string, any>;
        const bucket = (out[tanggal] ||= {});
        for (const [k, v] of Object.entries(map)) {
          if (k === 'id' || k === 'date' || k === 'piketId' || k === 'savedAt' || k === 'timestamp'
            || k === 'waktuCheckIn' || typeof v === 'string' || typeof v === 'number') continue;
          bucket[k] = v;
        }
        continue;
      }
      const tanggal = rawDate.startsWith('weekend/') ? rawDate.slice('weekend/'.length) : rawDate;
      const key = String(row.piketId ?? String(row.id || '').slice(rawDate.length + 1));
      if (!tanggal || !key) continue;
      (out[tanggal] ||= {})[key] = row;
    }
    return out;
  },

  /** Satu record piket (uid + sesi jadwal) pada satu tanggal; null bila belum ada. */
  async get(date: string, key: string): Promise<AttendanceRow | null> {
    const rows = await piketAttendanceApi.list({ date, piketId: key });
    const hit = rows.find(r => String(r.piketId) === String(key)) || rows[0];
    if (hit) return hit;
    // Record akhir pekan warisan tersimpan di dalam satu baris (date='weekend').
    if (date.startsWith('weekend/')) {
      const map = await piketAttendanceApi.mapForDate(date);
      return map[String(key)] || null;
    }
    return null;
  },

  /**
   * Update sebagian pada satu record piket (mis. hanya mengisi waktu check-out)
   * tanpa kehilangan field lain di baris yang sama. `replacing` menimpa peta
   * kegiatan alih-alih menggabungkannya.
   */
  async patchMerged(
    date: string,
    key: string,
    patch: AttendanceRow,
    opts: { replacing?: boolean } | boolean = {},
  ): Promise<void> {
    const replacing = typeof opts === 'boolean' ? opts : !!opts?.replacing;
    const existing = await piketAttendanceApi.get(date, key) || { date, piketId: key };
    const next: AttendanceRow = { ...existing, ...patch };
    if (!replacing) {
      for (const field of AKTIVITAS_FIELDS) {
        if ((patch as any)[field] === undefined) continue;
        (next as any)[field] = {
          ...toActivitiesMap((existing as any)[field]),
          ...toActivitiesMap((patch as any)[field]),
        };
      }
    }
    await piketAttendanceApi.upsert({ ...next, date, piketId: key });
  },

  /** Padanan `push(ref, {...})` pada sub-node `activities` record piket. */
  async pushActivity(date: string, key: string, storeAsList: boolean, activity: AttendanceRow): Promise<string> {
    const existing = await piketAttendanceApi.get(date, key) || { date, piketId: key };
    const { id, activities } = appendActivity(existing.activities, storeAsList, activity);
    await piketAttendanceApi.upsert({ ...existing, date, piketId: key, activities });
    return id;
  },

  /** Tulis penuh record piket (date + piketId menentukan barisnya). */
  async upsert(record: AttendanceRow): Promise<string> {
    const res = await write<{ id: string }>('piket', 'upsert', { record });
    return res?.id ?? '';
  },

  /** Update sebagian pada `piketAttendance/{date}/{key}` lama. */
  async patch(date: string, key: string, patch: AttendanceRow): Promise<void> {
    await write('piket', 'patch', { id: `${date}_${key}`, patch });
  },

  async remove(date: string, key: string): Promise<void> {
    await write('piket', 'delete', { id: `${date}_${key}` });
  },
};

// ── absensi PTK per kegiatan (tabel ptk_absensi) ────────────────────────────
export const ptkAttendanceApi = {
  async list(params: { date?: string; startDate?: string; endDate?: string; kegiatanId?: string; uid?: string } = {}): Promise<AttendanceRow[]> {
    const qs = new URLSearchParams();
    if (params.date) qs.set('date', params.date);
    if (params.startDate) qs.set('start_date', params.startDate);
    if (params.endDate) qs.set('end_date', params.endDate);
    if (params.kegiatanId) qs.set('kegiatan_id', params.kegiatanId);
    if (params.uid) qs.set('uid', params.uid);
    const res = await call<{ data: AttendanceRow[]; total: number }>(`/api/attendance/ptk?${qs}`, {}, false);
    return res?.data ?? [];
  },

  async upsert(record: AttendanceRow): Promise<string> {
    const res = await write<{ id: string }>('ptk', 'upsert', { record });
    return res?.id ?? String(record.id || '');
  },

  async upsertMany(records: AttendanceRow[]): Promise<string[]> {
    const res = await write<{ ids: string[] }>('ptk', 'upsert', { records });
    return res?.ids ?? [];
  },

  async patch(id: string, patch: AttendanceRow): Promise<void> {
    await write('ptk', 'patch', { id, patch });
  },

  async remove(id: string): Promise<void> {
    await write('ptk', 'delete', { id });
  },
};

// ── AttendanceService (ekspor lama, signature tetap) ─────────────────────────
export const AttendanceService = {
  async checkIn(user: any, context: { role: string; position: string; institution: string; locationName: string; distance: number }) {
    if (!user) return;

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const jamOnly = format(new Date(), 'HH:mm');

    // Validasi berlapis: pastikan tidak menimpa absen masuk yang sudah terisi di database
    const existing = await staffAttendanceApi.get(todayStr, user.uid);
    if (existing?.checkIn) {
      console.warn(`[AttendanceService] checkIn sudah ada untuk ${user.uid}, skip overwrite.`);
      return false;
    }

    const now = new Date().toISOString();

    // 1. Simpan Absen Utama (staff_attendance — kolom + raw_json)
    await staffAttendanceApi.upsert({
      checkIn: now,
      date: todayStr,
      userName: user.displayName || user.email,
      userRole: context.role || 'Staff',
      userPosition: context.position || 'Pengajar',
      institution: context.institution || 'Yayasan',
      uid: user.uid,
      locationName: context.locationName,
      distance: context.distance,
    });

    // 2. Sync ke Piket jika ada jadwal (roster dibaca dari koleksi D1 `jadwal`)
    const rosterSnap = await get(ref(null, 'jadwal'));
    const data: any = rosterSnap.exists() ? rosterSnap.val() : null;
    if (data) {
      const mySchedules = Object.keys(data)
        .map(k => ({ id: k, ...data[k] }))
        .filter((s: any) => {
          const userName = (user.displayName || "").toLowerCase().trim();
          const sNama = (s.nama || "").toLowerCase().trim();
          return sNama === userName || s.jadwalUserId === user.uid;
        });

      for (const s of mySchedules) {
        await piketAttendanceApi.upsert({
          date: todayStr,
          piketId: `${user.uid}_${s.id}`,
          waktuCheckIn: `Sync PTK | ${jamOnly}`,
          timestamp: Date.now(),
          nama: user.displayName || user.email || "Staf",
          uid: user.uid,
          isSynced: true,
        });
      }
    }

    return true;
  },

  async isAlreadyCheckedIn(uid: string) {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const record = await staffAttendanceApi.get(todayStr, uid);
    return !!record?.checkIn;
  },
};
