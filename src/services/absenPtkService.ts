/**
 * src/services/absenPtkService.ts — Absensi PTK (kegiatan Tahsin / PTK / Dauroh)
 *
 * Semua tulisan dan baca modul ini kini lewat Cloudflare D1, tidak ada lagi
 * Firestore. Pemetaan koleksi Firestore -> rumah barunya:
 *
 *   Firestore `absensi`   -> tabel D1 `ptk_absensi`   (rute /api/attendance/ptk, migrasi 043)
 *   Firestore `kegiatan`  -> tabel D1 `kegiatan`      (rute /api/kegiatan, location_config di migrasi 046)
 *   Firestore `settings`  -> app_documents 'settings' (rute /api/docs, id 'attendance' dkk)
 *   Firestore `audit_logs`-> app_documents 'ptk_audit_logs' (rute /api/docs)
 *
 * Id absensi PTK mengikuti kanon D1: `{tanggal}_{kegiatanId}_{uid}` sehingga
 * scan ganda untuk hari yang sama memperbarui satu baris, bukan membuat dokumen
 * baru. Field di luar kolom (verification anti-kecurangan, jamPulang, keterangan
 * dsb.) tetap utuh di `raw_json`.
 *
 * Firebase hanya untuk AUTH (ID token dikirim sebagai Bearer).
 *
 * `Timestamp` dipertahankan sebagai pembungkus ISO supaya UI lama
 * (`tanggalMulai.toDate()`, `Timestamp.fromDate(date)`) tetap bekerja setelah
 * tanggal tidak lagi berupa objek Firestore.
 */

import { getAuth } from 'firebase/auth';
import { docsApi } from '@/services/d1/docStore';
import { ptkAttendanceApi, type AttendanceRow } from './attendanceService';
import {
  getUserProfile,
  listUserProfiles,
  listUsersByRoles,
  type UserProfileRecord,
} from './userProfileService';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

/** Koleksi app_documents untuk dokumen settings & jejak audit Absen PTK. */
const SETTINGS_COLLECTION = 'settings';
const AUDIT_COLLECTION = 'ptk_audit_logs';

/**
 * ISO 8601 dengan offset zona waktu perangkat (mis. `2026-10-12T06:30:00+07:00`).
 * Penting karena kolom `tanggal` di D1 hanya berisi 10 karakter pertama string
 * ini: `Date.toISOString()` memakai UTC, sehingga absen pagi (06:30 WIB = 23:30
 * UTC hari sebelumnya) akan tercatat di hari yang salah. Dengan offset lokal,
 * potongan 10 karakter pertama tetap hari lokal dan `new Date()` membacanya
 * sebagai waktu yang tepat.
 */
export const isoLokal = (value: Date | string | number): string => {
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return new Date().toISOString();
  const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
  const menit = -d.getTimezoneOffset();
  const tanda = menit >= 0 ? '+' : '-';
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${tanda}${pad(Math.floor(Math.abs(menit) / 60))}:${pad(Math.abs(menit) % 60)}`
  );
};

// ── Timestamp pengganti tipe Firestore ───────────────────────────────────────
export class Timestamp {
  readonly seconds: number;
  readonly nanoseconds: number;

  constructor(seconds: number, nanoseconds = 0) {
    this.seconds = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
    this.nanoseconds = Number.isFinite(nanoseconds) ? Math.abs(nanoseconds) : 0;
  }

  static fromDate(date: Date): Timestamp {
    const ms = date instanceof Date && !isNaN(date.getTime()) ? date.getTime() : Date.now();
    return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6);
  }

  static now(): Timestamp { return Timestamp.fromDate(new Date()); }

  toDate(): Date { return new Date(this.seconds * 1000 + Math.round(this.nanoseconds / 1e6)); }

  /** Serialisasi ISO memakai offset lokal (lihat `isoLokal`) agar hari tidak bergeser. */
  toISOString(): string { return isoLokal(this.toDate()); }

  /** Serialisasi JSON = ISO, jadi Worker cukup membaca string tanggal. */
  toJSON(): string { return this.toISOString(); }
  toString(): string { return this.toISOString(); }
}

// Types
export interface UserData {
  uid: string;
  email: string;
  displayName: string;
  role: 'guru' | 'admin' | 'super_admin';
  jabatan: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface KegiatanData {
  id: string;
  nama: string;
  kategori: 'tahsin' | 'ptk';
  aktif: boolean;
  // Location configuration for anti-fraud verification
  locationConfig?: {
    enabled: boolean;
    latitude: number;
    longitude: number;
    radius: number; // in meters
    name?: string;
    description?: string;
    blockOutsideRadius?: boolean; // Hard block scanning from outside radius (default: true)
  };
  // Time configuration for verification
  timeConfig?: {
    allowedHours: {
      startHour: number; // 0-23
      endHour: number;   // 0-23
    };
    allowedDays: number[]; // 0-6 (Sunday-Saturday)
  };
  jamMasukTarget?: string;  // Format HH:mm
  jamPulangTarget?: string; // Format HH:mm
  tanggalMulai?: Timestamp;  // Mulai berlaku
  tanggalSelesai?: Timestamp; // Selesai berlaku (opsional, kosong = tidak ada batas)
  createdAt: Timestamp;
}

export interface SettingsData {
  jamAbsen?: {
    tahsin: string[];
    ptk: string[];
  };
  tahunAjaran?: {
    aktif: string;
    semester: string;
  };
  updatedAt?: Timestamp | string;
  [key: string]: unknown;
}

export interface GeolocationInput {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  timestamp?: Timestamp | Date;
  ipAddress?: string;
}

export interface DeviceInfoInput {
  userAgent: string;
  platform: string;
  language: string;
  timezone: string;
}

export interface SuspiciousActivity {
  id: string;
  eventType: string;
  userId: string;
  details: Record<string, unknown>;
  severity: string;
  timestamp: Date;
}

export interface AbsensiData {
  id: string;
  userId: string;
  namaGuru: string;
  jabatan: string;
  kegiatanId: string;
  kegiatanNama: string;
  kategori: 'tahsin' | 'ptk';
  tanggal: Timestamp;
  waktu: string;         // jam masuk (backward compat)
  jamMasuk?: string;     // jam masuk (eksplisit)
  jamPulang?: string;    // jam pulang — diisi saat scan QR Pulang
  status: 'hadir' | 'izin' | 'sakit' | 'alpha';
  statusMasuk?: 'tepat_waktu' | 'terlambat';
  statusPulang?: 'tepat_waktu' | 'pulang_awal';
  keterangan: string;
  createdAt: Timestamp;
  createdBy: string;
  // Anti-fraud verification data
  verification?: {
    geolocation?: {
      latitude: number;
      longitude: number;
      accuracy: number;
      timestamp: Timestamp | string;
    };
    deviceInfo?: {
      userAgent: string;
      platform: string;
      language: string;
      timezone: string;
    };
    ipAddress?: string;
    qrCodeId?: string;
    photoUrl?: string;
    verificationScore: number;
    flags?: string[];
  };
}

export interface AbsensiInput {
  userId: string;
  namaGuru: string;
  jabatan: string;
  kegiatanId: string;
  kegiatanNama: string;
  kategori: 'tahsin' | 'ptk';
  tanggal: Date;
  waktu: string;    // jam masuk
  jamMasuk?: string;
  jamPulang?: string;
  status: 'hadir' | 'izin' | 'sakit' | 'alpha';
  keterangan: string;
  createdBy: string;
}

export interface DashboardStats {
  totalAbsensi: number;
  totalHadir: number;
  totalIzin: number;
  totalSakit: number;
  totalAlpha: number;
  persentaseKehadiran: number;
  kegiatanTerpopuler: string;
  guruTeraktif: string;
}

// ── Helpers D1 ───────────────────────────────────────────────────────────────
async function idToken(): Promise<string | null> {
  try {
    const user = getAuth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

/** Panggil rute Worker dan buka pembungkus `{ ok, data }`. */
async function call<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  const token = await idToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const text = await resp.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!resp.ok || !json || json.ok === false) {
    throw new Error((json && json.error) || `HTTP ${resp.status} pada ${path}`);
  }
  return json.data as T;
}

const now = () => new Date().toISOString();
/** Hari kalender lokal — harus seragam dengan `tanggal` yang dikirim ke D1. */
const datePart = (d: Date | string) => isoLokal(d).slice(0, 10);

/** Nilai tanggal dari D1 (ISO / 'YYYY-MM-DD' / `{_seconds}`) -> Timestamp. */
const asTimestamp = (value: unknown): Timestamp | undefined => {
  if (!value) return undefined;
  if (value instanceof Timestamp) return value;
  if (value instanceof Date) return isNaN(value.getTime()) ? undefined : Timestamp.fromDate(value);
  if (typeof value === 'number') return Timestamp.fromDate(new Date(value < 1e12 ? value * 1000 : value));
  if (typeof value === 'string') {
    // Baris lama ada yang menyimpan objek Firestore apa adanya ('{"_seconds":...}').
    const teks = value.trim();
    if (teks.startsWith('{')) {
      try { return asTimestamp(JSON.parse(teks)); } catch { return undefined; }
    }
    const iso = teks.length === 10 ? `${teks}T00:00:00` : teks;
    const d = new Date(iso);
    return isNaN(d.getTime()) ? undefined : Timestamp.fromDate(d);
  }
  const o = value as any;
  if (typeof o._seconds === 'number' || typeof o.seconds === 'number') {
    const secs = Number(o._seconds ?? o.seconds);
    const nanos = Number(o._nanoseconds ?? o.nanoseconds ?? 0);
    return Timestamp.fromDate(new Date(secs * 1000 + Math.round(nanos / 1e6)));
  }
  return undefined;
};

/** 'HH:mm' | 'HH.mm' | ISO -> 'HH:mm' (kosong bila tidak terbaca). */
const jamPart = (value: unknown): string => {
  if (!value) return '';
  const raw = String(value);
  const m = raw.match(/(\d{1,2})[.:](\d{2})/);
  if (!m) return '';
  return `${m[1].padStart(2, '0')}:${m[2]}`;
};

/**
 * Tanggal lengkap untuk UI: kolom `tanggal` D1 hanya berisi hari, jadi jam
 * masuk (kolom `waktu`) dipakai untuk melengkapi agar `tanggal.toDate()`
 * tetap menampilkan jam absen seperti dulu.
 */
const rowToTimestamp = (row: AttendanceRow): Timestamp => {
  const hari = String(row.tanggal || '').slice(0, 10);
  const penuh = asTimestamp(row.tanggal);
  if (penuh && String(row.tanggal).length > 10) return penuh;
  const jam = jamPart(row.waktu || row.jamMasuk);
  if (hari && jam) {
    const d = new Date(`${hari}T${jam}:00`);
    if (!isNaN(d.getTime())) return Timestamp.fromDate(d);
  }
  return asTimestamp(row.createdAt) || asTimestamp(hari) || Timestamp.now();
};

// ── Kegiatan: tabel `kegiatan` lewat /api/kegiatan ────────────────────────────
interface KegiatanRow extends Record<string, any> {
  id: string;
  nama?: string;
  kategori?: string;
  aktif?: boolean | number;
  jam_masuk_target?: string;
  jam_pulang_target?: string;
  tanggal_mulai?: string;
  tanggal_selesai?: string;
  time_config?: any;
  location_config?: any;
  created_at?: string;
  updated_at?: string;
}

const rowToKegiatan = (r: KegiatanRow): KegiatanData => ({
  id: String(r.id),
  nama: r.nama || '',
  kategori: (r.kategori || 'ptk') as 'tahsin' | 'ptk',
  aktif: r.aktif === true || Number(r.aktif) === 1,
  locationConfig: (r.location_config ?? r.locationConfig) as KegiatanData['locationConfig'],
  timeConfig: (r.time_config ?? r.timeConfig) as KegiatanData['timeConfig'],
  jamMasukTarget: r.jam_masuk_target || r.jamMasukTarget || undefined,
  jamPulangTarget: r.jam_pulang_target || r.jamPulangTarget || undefined,
  tanggalMulai: asTimestamp(r.tanggal_mulai ?? r.tanggalMulai),
  tanggalSelesai: asTimestamp(r.tanggal_selesai ?? r.tanggalSelesai),
  createdAt: asTimestamp(r.created_at ?? r.createdAt) || Timestamp.now(),
});

/** Bentuk body yang dimengerti rute /api/kegiatan (nama kolom boleh camelCase). */
const kegiatanToBody = (k: Partial<KegiatanData> & { id?: string }) => ({
  id: k.id,
  nama: k.nama,
  kategori: k.kategori,
  aktif: k.aktif,
  jamMasukTarget: k.jamMasukTarget,
  jamPulangTarget: k.jamPulangTarget,
  tanggalMulai: k.tanggalMulai,
  tanggalSelesai: k.tanggalSelesai,
  timeConfig: k.timeConfig,
  locationConfig: k.locationConfig,
});

const listKegiatanRows = async (): Promise<KegiatanRow[]> =>
  await call<KegiatanRow[]>('/api/kegiatan') || [];

/**
 * Rute /api/kegiatan menulis seluruh baris (setara set(), bukan merge), jadi
 * update sebagian harus membaca baris lama dulu agar kolom lain tidak hilang.
 */
const getKegiatanRow = async (id: string): Promise<KegiatanData | null> => {
  const rows = await listKegiatanRows();
  const row = rows.find(r => String(r.id) === String(id));
  return row ? rowToKegiatan(row) : null;
};

// User Operations — profil sudah di D1 (Worker /api/users, lihat userProfileService)
/**
 * Profil pengguna kini berada di Cloudflare D1 (Worker `/api/users`),
 * see userProfileService. Pembacaan Firestore `users` di sini sudah dihapus
 * supaya Absen PTK memakai sumber identitas yang sama dengan login.
 */
const toUserData = (record: UserProfileRecord): UserData => ({
  ...(record as unknown as Omit<UserData, 'uid' | 'email'>),
  uid: record.uid,
  email: record.email || '',
});

export const getUserById = async (userId: string): Promise<UserData | null> => {
  try {
    const record = await getUserProfile(userId);
    return record ? toUserData(record) : null;
  } catch (error) {
    console.error('Error getting user:', error);
    throw error;
  }
};

export const getAllUsers = async (): Promise<UserData[]> => {
  try {
    const records = await listUserProfiles();
    return records.map(toUserData);
  } catch (error) {
    console.error('Error getting users:', error);
    throw error;
  }
};

export const getUsersByRole = async (role: string): Promise<UserData[]> => {
  try {
    const records = await listUsersByRoles([role]);
    return records.map(toUserData);
  } catch (error) {
    console.error('Error getting users by role:', error);
    throw error;
  }
};

// Kegiatan Operations
export const getAllKegiatan = async (): Promise<KegiatanData[]> => {
  try {
    const rows = await listKegiatanRows();
    return rows.map(rowToKegiatan);
  } catch (error) {
    console.error('Error getting kegiatan:', error);
    throw error;
  }
};

export const getKegiatanByKategori = async (kategori: 'tahsin' | 'ptk'): Promise<KegiatanData[]> => {
  try {
    // Rute hanya punya filter `aktif`; kategori disaring di klien (setara query
    // komposit Firestore). Hanya kegiatan aktif yang dipakai form absen.
    const rows = await call<KegiatanRow[]>('/api/kegiatan?aktif=1');
    return (rows || []).map(rowToKegiatan).filter(k => k.kategori === kategori);
  } catch (error) {
    console.error('Error getting kegiatan by kategori:', error);
    throw error;
  }
};

export const addKegiatan = async (kegiatan: Omit<KegiatanData, 'id' | 'createdAt'>): Promise<string> => {
  try {
    const res = await call<{ id: string }>('/api/kegiatan', {
      method: 'POST',
      body: JSON.stringify({
        ...kegiatanToBody(kegiatan as Partial<KegiatanData>),
        createdAt: now(),
      }),
    });
    return String(res?.id || '');
  } catch (error) {
    console.error('Error adding kegiatan:', error);
    throw error;
  }
};

export const updateKegiatan = async (id: string, data: Partial<KegiatanData>): Promise<void> => {
  try {
    const lama = await getKegiatanRow(id);
    const merged: Partial<KegiatanData> = { ...(lama || {}), ...data };
    await call(`/api/kegiatan/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ ...kegiatanToBody(merged), updatedAt: now() }),
    });
  } catch (error) {
    console.error('Error updating kegiatan:', error);
    throw error;
  }
};

// Helper untuk membandingkan waktu (HH:mm)
const isTimeLater = (time1: string, time2: string): boolean => {
  if (!time1 || !time2) return false;
  // Ganti separator titik (.) menjadi titik dua (:) agar support format Indonesia (misal: 13.00)
  const cleanTime1 = time1.replace('.', ':');
  const cleanTime2 = time2.replace('.', ':');
  const [h1, m1] = cleanTime1.split(':').map(Number);
  const [h2, m2] = cleanTime2.split(':').map(Number);
  return (h1 * 60 + m1) > (h2 * 60 + m2);
};

// ── Absensi: tabel `ptk_absensi` lewat /api/attendance/ptk ──────────────────
const rowToAbsensi = (r: AttendanceRow): AbsensiData => {
  const tanggal = rowToTimestamp(r);
  const verification = r.verification
    ? { ...r.verification, geolocation: r.verification.geolocation }
    : undefined;
  return {
    ...r,
    id: String(r.id),
    userId: String(r.userId || r.uid || ''),
    namaGuru: String(r.namaGuru || r.nama || ''),
    jabatan: String(r.jabatan || ''),
    kegiatanId: String(r.kegiatanId || r.kegiatan_id || ''),
    kegiatanNama: String(r.kegiatanNama || ''),
    kategori: (r.kategori || 'ptk') as 'tahsin' | 'ptk',
    tanggal,
    waktu: String(r.waktu || r.jamMasuk || ''),
    jamMasuk: String(r.jamMasuk || r.waktu || ''),
    jamPulang: r.jamPulang ? String(r.jamPulang) : undefined,
    status: (r.status || 'hadir') as AbsensiData['status'],
    statusMasuk: r.statusMasuk,
    statusPulang: r.statusPulang,
    keterangan: String(r.keterangan || ''),
    createdAt: asTimestamp(r.createdAt) || tanggal,
    createdBy: String(r.createdBy || r.userId || r.uid || ''),
    verification,
  } as AbsensiData;
};

/**
 * `tanggal` disimpan sebagai ISO lengkap di raw_json; kolomnya hanya hari.
 * Urutan tanggal descending mengikuti perilaku query Firestore lama.
 */
const sortDesc = (rows: AbsensiData[]) =>
  rows.sort((a, b) => b.tanggal.toDate().getTime() - a.tanggal.toDate().getTime());

// Absensi Operations
export const submitAbsensi = async (absensi: AbsensiInput): Promise<string> => {
  try {
    // Ambil data kegiatan untuk cek target waktu
    const kegiatan = await getKegiatanRow(absensi.kegiatanId);
    let statusMasuk: 'tepat_waktu' | 'terlambat' = 'tepat_waktu';

    if (kegiatan?.jamMasukTarget && isTimeLater(absensi.waktu, kegiatan.jamMasukTarget)) {
      statusMasuk = 'terlambat';
    }

    const id = await ptkAttendanceApi.upsert({
      ...absensi,
      jamMasuk: absensi.jamMasuk || absensi.waktu,
      statusMasuk,
      tanggal: Timestamp.fromDate(absensi.tanggal).toISOString(),
      createdAt: now(),
    });
    return String(id || '');
  } catch (error) {
    console.error('Error submitting absensi:', error);
    throw error;
  }
};

// Update jam pulang pada record absensi hari ini
export const updateJamPulang = async (
  userId: string,
  kegiatanId: string,
  jamPulang: string
): Promise<{ success: boolean; message: string }> => {
  try {
    const hari = datePart(new Date());
    // Filter tanggal di D1, sisanya (userId + kegiatanId) di klien — sama seperti
    // semantik Firestore lama yang menghindari composite index.
    const rows = await ptkAttendanceApi.list({ date: hari });
    const matches = rows
      .map(rowToAbsensi)
      .filter(a => a.userId === userId && a.kegiatanId === kegiatanId)
      .sort((a, b) => a.tanggal.toDate().getTime() - b.tanggal.toDate().getTime());

    if (matches.length === 0) {
      return { success: false, message: 'Anda belum absen masuk hari ini.' };
    }

    const latest = matches[matches.length - 1];

    // Tentukan status pulang jika ada target
    let statusPulang: 'tepat_waktu' | 'pulang_awal' = 'tepat_waktu';
    const kegiatan = await getKegiatanRow(kegiatanId);
    if (kegiatan?.jamPulangTarget && isTimeLater(kegiatan.jamPulangTarget, jamPulang)) {
      statusPulang = 'pulang_awal';
    }

    await ptkAttendanceApi.patch(latest.id, { jamPulang, statusPulang, updatedAt: now() });

    const statusMsg = statusPulang === 'pulang_awal' ? ' (Pulang Awal)' : '';
    return { success: true, message: `Jam pulang ${jamPulang}${statusMsg} berhasil dicatat.` };
  } catch (error) {
    console.error('Error updating jam pulang:', error);
    throw error;
  }
};

export const getAbsensiByDateRange = async (
  startDate: Date,
  endDate: Date,
  kategori?: 'tahsin' | 'ptk'
): Promise<AbsensiData[]> => {
  try {
    const rows = await ptkAttendanceApi.list({
      startDate: datePart(startDate),
      endDate: datePart(endDate),
    });
    const all = sortDesc(rows.map(rowToAbsensi));
    if (!kategori) return all;
    return all.filter(a => a.kategori === kategori);
  } catch (error) {
    console.error('Error getting absensi by date range:', error);
    throw error;
  }
};

export const getAbsensiByUserId = async (userId: string): Promise<AbsensiData[]> => {
  try {
    const rows = await ptkAttendanceApi.list({ uid: userId });
    return sortDesc(rows.map(rowToAbsensi));
  } catch (error) {
    console.error('Error getting absensi by user:', error);
    throw error;
  }
};

export const getAbsensiByKegiatan = async (kegiatanId: string): Promise<AbsensiData[]> => {
  try {
    const rows = await ptkAttendanceApi.list({ kegiatanId });
    return sortDesc(rows.map(rowToAbsensi));
  } catch (error) {
    console.error('Error getting absensi by kegiatan:', error);
    throw error;
  }
};

// Dashboard Operations
export const getDashboardStats = async (
  startDate?: Date,
  endDate?: Date
): Promise<DashboardStats> => {
  try {
    const defaultStartDate = startDate || new Date(new Date().setDate(new Date().getDate() - 30));
    const defaultEndDate = endDate || new Date();

    const absensiData = await getAbsensiByDateRange(defaultStartDate, defaultEndDate);

    const totalAbsensi = absensiData.length;
    const totalHadir = absensiData.filter(a => a.status === 'hadir').length;
    const totalIzin = absensiData.filter(a => a.status === 'izin').length;
    const totalSakit = absensiData.filter(a => a.status === 'sakit').length;
    const totalAlpha = absensiData.filter(a => a.status === 'alpha').length;
    const persentaseKehadiran = totalAbsensi > 0 ? (totalHadir / totalAbsensi) * 100 : 0;

    // Hitung kegiatan terpopuler
    const kegiatanCount: Record<string, number> = {};
    absensiData.forEach(a => {
      kegiatanCount[a.kegiatanNama] = (kegiatanCount[a.kegiatanNama] || 0) + 1;
    });
    const kegiatanTerpopuler = Object.entries(kegiatanCount)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Tidak ada data';

    // Hitung guru teraktif
    const guruCount: Record<string, number> = {};
    absensiData.forEach(a => {
      guruCount[a.namaGuru] = (guruCount[a.namaGuru] || 0) + 1;
    });
    const guruTeraktif = Object.entries(guruCount)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Tidak ada data';

    return {
      totalAbsensi,
      totalHadir,
      totalIzin,
      totalSakit,
      totalAlpha,
      persentaseKehadiran,
      kegiatanTerpopuler,
      guruTeraktif
    };
  } catch (error) {
    console.error('Error getting dashboard stats:', error);
    throw error;
  }
};

// Export Operations
export const exportAbsensiToCSV = async (
  startDate: Date,
  endDate: Date,
  kategori?: 'tahsin' | 'ptk'
): Promise<string> => {
  try {
    const absensiData = await getAbsensiByDateRange(startDate, endDate, kategori);

    // Filter by kategori if specified
    const filteredData = kategori
      ? absensiData.filter(a => a.kategori === kategori)
      : absensiData;

    // Create CSV headers
    const headers = ['Tanggal', 'Nama Guru', 'Jabatan', 'Kegiatan', 'Kategori', 'Waktu', 'Status', 'Keterangan'];

    // Create CSV rows
    const rows = filteredData.map(a => [
      a.tanggal.toDate().toLocaleDateString('id-ID'),
      a.namaGuru,
      a.jabatan,
      a.kegiatanNama,
      a.kategori,
      a.waktu,
      a.status,
      a.keterangan || ''
    ]);

    // Combine headers and rows
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    return csvContent;
  } catch (error) {
    console.error('Error exporting to CSV:', error);
    throw error;
  }
};

// Settings Operations — app_documents(collection='settings')
export const getSettings = async (settingId: string): Promise<SettingsData | null> => {
  try {
    const doc = await docsApi.get<SettingsData>(SETTINGS_COLLECTION, settingId);
    return doc ?? null;
  } catch (error) {
    console.error('Error getting settings:', error);
    throw error;
  }
};

export const updateSettings = async (settingId: string, data: Partial<SettingsData>): Promise<void> => {
  try {
    await docsApi.update(SETTINGS_COLLECTION, settingId, {
      ...data,
      updatedAt: now(),
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    throw error;
  }
};

// ============================================
// ANTI-FRAUD VERIFICATION SYSTEM
// ============================================

// Interface for verification data
export interface VerificationData {
  geolocation?: {
    latitude: number;
    longitude: number;
    accuracy: number;
    timestamp: Timestamp | string;
  };
  deviceInfo?: {
    userAgent: string;
    platform: string;
    language: string;
    timezone: string;
  };
  ipAddress?: string;
  qrCodeId?: string;
  photoUrl?: string;
  verificationScore: number;
  flags?: string[];
}

// Get current geolocation from browser
export const getCurrentGeolocation = (): Promise<GeolocationPosition> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser'));
      return;
    }

    const options = {
      enableHighAccuracy: true,
      timeout: 10000, // 10 seconds
      maximumAge: 0 // Don't use cached position
    };

    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
};

// Get device information
export const getDeviceInfo = () => {
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
  };
};

// Calculate verification score based on multiple factors
export const calculateVerificationScore = async (
  geolocation: GeolocationInput | null,
  expectedLocation: { latitude: number; longitude: number; radius: number },
  deviceInfo: DeviceInfoInput | null,
  submissionTime: Date
): Promise<{ score: number; flags: string[] }> => {
  const flags: string[] = [];
  let score = 100; // Start with perfect score

  // 1. Geolocation accuracy check (30% of score)
  if (geolocation) {
    const distance = calculateDistance(
      geolocation.latitude,
      geolocation.longitude,
      expectedLocation.latitude,
      expectedLocation.longitude
    );

    if (distance > expectedLocation.radius) {
      score -= 30;
      flags.push('suspicious_location');
    } else if (distance > expectedLocation.radius * 0.5) {
      score -= 15;
      flags.push('borderline_location');
    }

    // Check accuracy of GPS reading
    if (geolocation.accuracy > 100) { // More than 100 meters accuracy
      score -= 10;
      flags.push('low_accuracy_gps');
    }
  } else {
    score -= 30; // No geolocation data
    flags.push('no_geolocation');
  }

  // 2. Time verification (25% of score)
  const now = new Date();
  const timeDiff = Math.abs(now.getTime() - submissionTime.getTime()) / (1000 * 60); // in minutes

  // Check if submission time is realistic
  if (timeDiff > 15) {
    score -= 25;
    flags.push('unusual_submission_time');
  } else if (timeDiff > 5) {
    score -= 10;
    flags.push('delayed_submission');
  }

  // Check timezone consistency
  const validatedTime = getValidatedCurrentTime();
  if (!validatedTime.isValid) {
    score -= 15;
    flags.push('timezone_mismatch');
  }

  // Check if submission is during working hours (7 AM to 5 PM)
  const submissionHour = submissionTime.getHours();
  if (submissionHour < 7 || submissionHour > 17) {
    score -= 10;
    flags.push('outside_working_hours');
  }

  // 3. Device consistency check (20% of score)
  if (deviceInfo) {
    // Check for common emulator/automation indicators
    if (deviceInfo.userAgent.includes('HeadlessChrome') ||
        deviceInfo.userAgent.includes('PhantomJS')) {
      score -= 20;
      flags.push('suspicious_user_agent');
    }

    // Check for VPN/proxy indicators
    if (deviceInfo.timezone !== 'Asia/Jakarta') { // Expected timezone
      score -= 10;
      flags.push('unexpected_timezone');
    }
  }

  // 4. IP address check (15% of score)
  let ipCheckResult = { isSuspicious: false, reason: '' };

  if (geolocation?.ipAddress && geolocation.ipAddress !== 'detecting...') {
    // Check if IP is suspicious
    ipCheckResult = await checkSuspiciousIP(geolocation.ipAddress);

    if (ipCheckResult.isSuspicious) {
      score -= 15;
      flags.push(ipCheckResult.reason || 'suspicious_ip');
    } else if (geolocation.ipAddress === 'unknown' || geolocation.ipAddress === 'error') {
      score -= 10;
      flags.push('ip_detection_failed');
    }
  } else {
    score -= 15; // No IP address data
    flags.push('no_ip_address');
  }

  // 5. Historical pattern check (10% of score)
  // This would require checking previous submissions
  // For now, we'll reserve this portion

  // Ensure score is between 0 and 100
  score = Math.max(0, Math.min(100, score));

  return { score, flags };
};

// Helper function to calculate distance between two coordinates (Haversine formula)
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c * 1000; // Convert to meters
};

// Location validation with hard block - prevents scanning outside allowed radius
export const validateLocationForSubmission = (
  geolocation: GeolocationInput | null,
  expectedLocation: { latitude: number; longitude: number; radius: number } | undefined,
  blockOutsideRadius: boolean = true // Hard block flag
): { isAllowed: boolean; distance?: number; reason?: string } => {
  // If no location config or geolocation, allow submission
  if (!expectedLocation || !geolocation) {
    return { isAllowed: true };
  }

  // Calculate distance from expected location
  const distance = calculateDistance(
    geolocation.latitude,
    geolocation.longitude,
    expectedLocation.latitude,
    expectedLocation.longitude
  );

  // Check if outside radius
  if (distance > expectedLocation.radius) {
    if (blockOutsideRadius) {
      return {
        isAllowed: false,
        distance: Math.round(distance),
        reason: `Anda berada di luar area yang diizinkan. Jarak dari lokasi: ${Math.round(distance)}m (Radius: ${expectedLocation.radius}m). Pindahkan ke lokasi yang benar untuk melakukan absensi.`
      };
    }
  }

  return { isAllowed: true, distance: Math.round(distance) };
};

// Timestamp verification functions
export const validateTimestamp = (submissionTime: Date, expectedTimeRange: {
  startHour: number;
  endHour: number;
  allowedMinutesBefore: number;
  allowedMinutesAfter: number;
}): { isValid: boolean; reason?: string } => {
  const submissionHour = submissionTime.getHours();
  const submissionMinute = submissionTime.getMinutes();

  // Check if within expected time range
  if (submissionHour < expectedTimeRange.startHour ||
      submissionHour > expectedTimeRange.endHour) {
    return {
      isValid: false,
      reason: `Submission outside allowed hours (${expectedTimeRange.startHour}:00-${expectedTimeRange.endHour}:00)`
    };
  }

  // Check if too early
  if (submissionHour === expectedTimeRange.startHour &&
      submissionMinute < expectedTimeRange.allowedMinutesBefore) {
    return {
      isValid: false,
      reason: `Submission too early (minimum ${expectedTimeRange.allowedMinutesBefore} minutes before start)`
    };
  }

  // Check if too late
  if (submissionHour === expectedTimeRange.endHour &&
      submissionMinute > expectedTimeRange.allowedMinutesAfter) {
    return {
      isValid: false,
      reason: `Submission too late (maximum ${expectedTimeRange.allowedMinutesAfter} minutes after end)`
    };
  }

  return { isValid: true };
};

// Get current time with timezone validation
export const getValidatedCurrentTime = (expectedTimezone: string = 'Asia/Jakarta'): {
  time: Date;
  timezone: string;
  isValid: boolean;
} => {
  const currentTime = new Date();
  const currentTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return {
    time: currentTime,
    timezone: currentTimezone,
    isValid: currentTimezone === expectedTimezone
  };
};

// Get IP address using external service
export const getIPAddress = async (): Promise<string> => {
  try {
    // Try multiple IP detection services for reliability
    const services = [
      'https://api.ipify.org?format=json',
      'https://ipapi.co/json/',
      'https://ipinfo.io/json'
    ];

    for (const service of services) {
      try {
        const response = await fetch(service, {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });

        if (response.ok) {
          const data = await response.json();
          if (service.includes('ipify')) {
            return data.ip;
          } else if (service.includes('ipapi') || service.includes('ipinfo')) {
            return data.ip || data.ip_address;
          }
        }
      } catch (error) {
        console.warn(`IP service ${service} failed:`, error);
        continue;
      }
    }

    return 'unknown';
  } catch (error) {
    console.error('Error getting IP address:', error);
    return 'error';
  }
};

// Check if IP address is suspicious (VPN/Proxy detection)
export const checkSuspiciousIP = async (ipAddress: string): Promise<{
  isSuspicious: boolean;
  reason: string;
  details?: Record<string, unknown>;
}> => {
  try {
    // Simple check for local/private IPs
    if (ipAddress.startsWith('192.168.') ||
        ipAddress.startsWith('10.') ||
        ipAddress.startsWith('172.16.') ||
        ipAddress === '127.0.0.1' ||
        ipAddress === 'localhost') {
      return {
        isSuspicious: true,
        reason: 'private_ip_address',
        details: { ip: ipAddress }
      };
    }

    // Check for known VPN/proxy indicators
    if (ipAddress.includes('.vpn.') ||
        ipAddress.includes('.proxy.') ||
        ipAddress.includes('.tor.')) {
      return {
        isSuspicious: true,
        reason: 'vpn_proxy_detected',
        details: { ip: ipAddress }
      };
    }

    return { isSuspicious: false, reason: 'not_suspicious' };
  } catch (error) {
    console.error('Error checking suspicious IP:', error);
    return { isSuspicious: false, reason: 'error_checking_ip' };
  }
};

// Audit trail system — app_documents(collection='ptk_audit_logs')
/** Kunci yang diurutkan menurut waktu, meniru perilaku addDoc + orderBy. */
const newAuditId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const logAuditEvent = async (
  eventType: 'absensi_submission' | 'suspicious_activity' | 'admin_action' | 'system_event',
  userId: string,
  details: Record<string, unknown>,
  severity: 'low' | 'medium' | 'high' = 'low'
): Promise<void> => {
  try {
    const id = newAuditId();
    const auditData = {
      id,
      eventType,
      userId,
      details,
      severity,
      timestamp: now(),
      userAgent: navigator.userAgent,
      ipAddress: await getIPAddress().catch(() => 'unknown')
    };

    await docsApi.set(AUDIT_COLLECTION, id, auditData);
  } catch (error) {
    console.error('Error logging audit event:', error);
  }
};

// Get expected location for a kegiatan
export const getExpectedLocationForKegiatan = async (
  kegiatanId: string
): Promise<{ latitude: number; longitude: number; radius: number } | null> => {
  try {
    const kegiatan = await getKegiatanRow(kegiatanId);

    if (kegiatan?.locationConfig?.enabled) {
      return {
        latitude: kegiatan.locationConfig.latitude,
        longitude: kegiatan.locationConfig.longitude,
        radius: kegiatan.locationConfig.radius
      };
    }

    // Return default location if no specific configuration
    return {
      latitude: -6.2088, // Default: Jakarta
      longitude: 106.8456,
      radius: 100 // 100 meters
    };
  } catch (error) {
    console.error('Error getting expected location:', error);
    return null;
  }
};

// Update kegiatan location configuration
export const updateKegiatanLocationConfig = async (
  kegiatanId: string,
  locationConfig: {
    enabled: boolean;
    latitude: number;
    longitude: number;
    radius: number;
    name?: string;
    description?: string;
  }
): Promise<void> => {
  try {
    await updateKegiatan(kegiatanId, { locationConfig } as Partial<KegiatanData>);
  } catch (error) {
    console.error('Error updating kegiatan location config:', error);
    throw error;
  }
};

// Get suspicious activities — dibaca dari app_documents, disaring di klien
export const getSuspiciousActivities = async (
  startDate: Date,
  endDate: Date,
  limitCount: number = 50
): Promise<SuspiciousActivity[]> => {
  try {
    const rows = (await docsApi.list(AUDIT_COLLECTION)) as unknown as Array<Record<string, any>>;
    const from = startDate.getTime();
    const to = endDate.getTime();

    return (rows || [])
      .map(r => ({
        id: String(r.id),
        eventType: String(r.eventType || ''),
        userId: String(r.userId || ''),
        details: (r.details || {}) as Record<string, unknown>,
        severity: String(r.severity || 'low'),
        timestamp: new Date(r.timestamp || 0),
      }))
      .filter(a => (a.severity === 'medium' || a.severity === 'high')
        && a.timestamp.getTime() >= from && a.timestamp.getTime() <= to)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, Math.max(0, limitCount)) as SuspiciousActivity[];
  } catch (error) {
    console.error('Error getting suspicious activities:', error);
    throw error;
  }
};

// Enhanced submit absensi function with fraud detection
export const submitAbsensiWithVerification = async (
  absensiData: AbsensiInput,
  expectedLocation?: { latitude: number; longitude: number; radius: number },
  blockOutsideRadius: boolean = true // Hard block scanning from outside radius
): Promise<string> => {
  try {
    // Collect verification data
    const verificationData: Partial<VerificationData> = {};

    try {
      // Get geolocation
      const position = await getCurrentGeolocation();
      verificationData.geolocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: Timestamp.fromDate(new Date(position.timestamp)).toISOString()
      };

      // ✅ HARD BLOCK: Validate location before processing
      const locationValidation = validateLocationForSubmission(
        {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        },
        expectedLocation,
        blockOutsideRadius
      );

      if (!locationValidation.isAllowed) {
        throw new Error(locationValidation.reason || 'Lokasi tidak valid untuk absensi');
      }

    } catch (geoError) {
      console.warn('Could not get geolocation:', geoError);
      // If location validation failed, throw the error
      if (geoError instanceof Error && geoError.message.includes('Anda berada')) {
        throw geoError;
      }
    }

    // Get device info
    verificationData.deviceInfo = getDeviceInfo();

    // Get IP address
    try {
      verificationData.ipAddress = await getIPAddress();
    } catch (ipError) {
      console.warn('Could not get IP address:', ipError);
      verificationData.ipAddress = 'error';
    }

    // Calculate verification score
    const submissionTime = new Date();
    const { score, flags } = await calculateVerificationScore(
      verificationData.geolocation
        ? { ...verificationData.geolocation } as GeolocationInput
        : null,
      expectedLocation as { latitude: number; longitude: number; radius: number },
      verificationData.deviceInfo as DeviceInfoInput,
      submissionTime
    );

    verificationData.verificationScore = score;
    if (flags.length > 0) {
      verificationData.flags = flags;
    }

    // Prepare data with verification info
    const dataToSubmit: Record<string, any> = {
      ...absensiData,
      verification: verificationData,
      createdAt: now(),
      createdBy: absensiData.createdBy || absensiData.userId
    };

    // Calculate statusMasuk/statusPulang jika data kegiatan tersedia
    try {
      const kegiatan = await getKegiatanRow(absensiData.kegiatanId);

      if (kegiatan) {
        // Handle Check-in status
        if (absensiData.waktu) {
          dataToSubmit.jamMasuk = absensiData.waktu;
          if (kegiatan.jamMasukTarget) {
            dataToSubmit.statusMasuk = isTimeLater(absensiData.waktu, kegiatan.jamMasukTarget)
              ? 'terlambat'
              : 'tepat_waktu';
          } else {
            dataToSubmit.statusMasuk = 'tepat_waktu';
          }
        }

        // Handle Check-out status (if this submission includes jamPulang)
        if (absensiData.jamPulang) {
          if (kegiatan.jamPulangTarget) {
            dataToSubmit.statusPulang = isTimeLater(kegiatan.jamPulangTarget, absensiData.jamPulang)
              ? 'pulang_awal'
              : 'tepat_waktu';
          } else {
            dataToSubmit.statusPulang = 'tepat_waktu';
          }
        }
      }
    } catch (kError) {
      console.warn('Could not fetch kegiatan data for status calculation:', kError);
    }

    // Simpan ke D1 (ptk_absensi)
    const absensiId = await ptkAttendanceApi.upsert({
      ...dataToSubmit,
      tanggal: Timestamp.fromDate(absensiData.tanggal).toISOString(),
    });

    // Log audit event
    await logAuditEvent(
      'absensi_submission',
      absensiData.userId,
      {
        absensiId,
        kegiatanId: absensiData.kegiatanId,
        kategori: absensiData.kategori,
        verificationScore: score,
        flags: flags,
        location: verificationData.geolocation
      },
      score < 50 ? 'high' : score < 70 ? 'medium' : 'low'
    );

    // Log suspicious activity
    if (score < 70) {
      console.warn('⚠️ Suspicious absensi submission detected:', {
        userId: absensiData.userId,
        score,
        flags,
        location: verificationData.geolocation
      });

      // Log suspicious activity to audit trail
      await logAuditEvent(
        'suspicious_activity',
        absensiData.userId,
        {
          absensiId,
          score,
          flags,
          location: verificationData.geolocation,
          expectedLocation,
          deviceInfo: verificationData.deviceInfo
        },
        score < 50 ? 'high' : 'medium'
      );
    }

    return String(absensiId || '');
  } catch (error) {
    console.error('Error submitting absensi with verification:', error);
    throw error;
  }
};

// Get absensi with fraud risk assessment
export const getAbsensiWithRiskAssessment = async (
  startDate: Date,
  endDate: Date,
  kategori?: 'tahsin' | 'ptk'
): Promise<Array<AbsensiData & { riskLevel: 'low' | 'medium' | 'high' }>> => {
  try {
    const absensiData = await getAbsensiByDateRange(startDate, endDate, kategori);

    return absensiData.map(item => {
      const score = item.verification?.verificationScore || 0;
      let riskLevel: 'low' | 'medium' | 'high' = 'low';

      if (score < 50) riskLevel = 'high';
      else if (score < 70) riskLevel = 'medium';

      return {
        ...item,
        riskLevel
      };
    });
  } catch (error) {
    console.error('Error getting absensi with risk assessment:', error);
    throw error;
  }
};

// Delete Absensi Record (Admin Only)
export const deleteAbsensi = async (absensiId: string): Promise<void> => {
  try {
    await ptkAttendanceApi.remove(absensiId);
  } catch (error) {
    console.error('Error deleting absensi:', error);
    throw error;
  }
};

// Perbaiki status hari ini untuk kegiatan "Piket Antar Santri" (ptk_absensi)
export const correctTodaysPiketAntarSantriStatus = async (): Promise<{ count: number }> => {
  try {
    const hari = datePart(new Date());
    const rows = (await ptkAttendanceApi.list({ date: hari })).map(rowToAbsensi);
    let count = 0;

    for (const absensi of rows) {
      if (absensi.kegiatanNama !== 'Piket Antar Santri') continue;
      const updates: Record<string, any> = {};

      // 1. Perbaiki status masuk jika terlambat tapi check-in sebelum 13:00
      if (absensi.statusMasuk === 'terlambat' && absensi.waktu) {
        const [h, m] = String(absensi.waktu).replace('.', ':').split(':').map(Number);
        if (h * 60 + m <= 13 * 60) {
          updates.statusMasuk = 'tepat_waktu';
        }
      }

      // 2. Isi jam pulang yang kosong dengan '15:00'
      if (!absensi.jamPulang || absensi.jamPulang === '-' || absensi.jamPulang === '') {
        updates.jamPulang = '15:00';
        updates.statusPulang = 'tepat_waktu';
      }

      if (Object.keys(updates).length > 0) {
        await ptkAttendanceApi.patch(absensi.id, { ...updates, updatedAt: now() });
        count++;
      }
    }

    return { count };
  } catch (error) {
    console.error('Error correcting today\'s status:', error);
    throw error;
  }
};
