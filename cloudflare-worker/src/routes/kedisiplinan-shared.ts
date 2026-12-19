/**
 * routes/kedisiplinan-shared.ts
 * Konstanta, validasi, RBAC, dan pemetaan baris untuk modul Kedisiplinan
 * (Kurikulum Adab ET 2026: 50 adab, 155 indikator, rubrik B0-B3 + BT).
 */

import { Env } from '../types';
import type { DecodedToken } from '../auth';
import { resolveUserRole, isAdminRole, isStaffRole, isYayasanRole } from '../rbac';

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const PERIODE_RE = /^\d{4}-\d{2}$/;

export const OBS_STATUS = ['B0', 'B1', 'B2', 'B3', 'BT'] as const;
export const OBS_BANTUAN = ['mandiri', 'pengingat', 'bimbingan'] as const;
export const OBS_JENIS_BUKTI = ['kebiasaan', 'latihan'] as const;
export const KATEGORI_AKAR = [
  'rindu_rumah', 'konflik_teman', 'tekanan_hafalan', 'kesehatan', 'keluarga', 'krisis_spiritual', 'lainnya',
] as const;
export const EVALUASI_STATUS = ['belum', 'membaik', 'stabil', 'memburuk'] as const;
export const KETELADANAN_INDIKATOR = [
  'hadir_lebih_awal', 'menyapa_santri', 'teladan_adab_prioritas', 'kesiapan_mengajar', 'tindak_lanjut_pembinaan',
] as const;
export const KETELADANAN_NILAI = ['terlaksana', 'sebagian', 'belum'] as const;
export const KETELADANAN_SUMBER = ['pimpinan', 'koordinator', 'rekan', 'diri_sendiri'] as const;

const MANAGER_TOKENS = ['admin', 'super_admin', 'kepala_sekolah', 'kesiswaan', 'kurikulum', 'admin_asrama', 'musyrif'];
const EVALUATOR_TOKENS = ['admin', 'super_admin', 'kepala_sekolah', 'kesiswaan', 'kurikulum'];

export function inList<T extends readonly string[]>(list: T, value: string): value is T[number] {
  return (list as readonly string[]).includes(value);
}

export function str(v: unknown): string {
  return v === undefined || v === null ? '' : String(v).trim();
}

export function strOrNull(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s : null;
}

export function isValidDate(v: string): boolean {
  if (!DATE_RE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidPeriode(v: string): boolean {
  if (!PERIODE_RE.test(v)) return false;
  const m = Number(v.slice(5, 7));
  return m >= 1 && m <= 12;
}

export function parseLimit(url: URL, def = 200, max = 1000): number {
  const raw = parseInt(url.searchParams.get('limit') || '', 10);
  if (!Number.isFinite(raw) || raw <= 0) return def;
  return Math.min(raw, max);
}

function normalizePeran(value: string): string {
  const s = (value || '').toLowerCase().trim().replace(/\s+/g, '_');
  return s === 'musyrifah' ? 'musyrif' : s;
}

export interface Caller {
  user: DecodedToken;
  role: string;
  position: string;
  institution: string;
  isAdmin: boolean;
  isStaff: boolean;
  isYayasan: boolean;
  /** Admin / kepsek / kesiswaan / kurikulum / admin asrama / musyrif — pengelola adab prioritas. */
  isManager: boolean;
  /** Admin / kepsek / kesiswaan / kurikulum — pengisi lembar evaluasi 90 hari. */
  isEvaluator: boolean;
}

export async function resolveCaller(env: Env, user: DecodedToken): Promise<Caller> {
  const { role, position, institution } = await resolveUserRole(env, user);
  const tokens = [role, normalizePeran(position), normalizePeran(user.role || '')];
  const isAdmin = isAdminRole(role, position);
  return {
    user,
    role,
    position,
    institution,
    isAdmin,
    isStaff: isStaffRole(role, position),
    isYayasan: isYayasanRole(role, position, user.role),
    isManager: isAdmin || tokens.some(t => MANAGER_TOKENS.includes(t)),
    isEvaluator: isAdmin || tokens.some(t => EVALUATOR_TOKENS.includes(t)),
  };
}

export function pencatat(caller: Caller): { uid: string; nama: string } {
  return {
    uid: caller.user.uid,
    nama: caller.user.name || caller.user.email || 'Staf',
  };
}

/** Pengelola baris catatan (ubah/hapus): pencatat aslinya atau admin. */
export function bolehKelola(caller: Caller, pencatatUid: string | null | undefined): boolean {
  return caller.isAdmin || (Boolean(pencatatUid) && pencatatUid === caller.user.uid);
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function indikatorAda(env: Env, kode: string): Promise<boolean> {
  const row = await env.DB
    .prepare('SELECT kode FROM adab_indikator WHERE kode = ? AND is_active = 1')
    .bind(kode)
    .first<any>();
  return Boolean(row?.kode);
}

export function mapPrioritas(r: any): Record<string, unknown> {
  return {
    id: r.id,
    indikatorKode: r.indikator_kode,
    periode: r.periode,
    lembaga: r.lembaga,
    pic: r.pic ?? '',
    kesempatan: r.kesempatan ?? '',
    catatan: r.catatan ?? null,
    isActive: Boolean(r.is_active),
    adabIndikator: r.adab_indikator_teks ?? null,
    adabKode: r.adab_kode ?? null,
    adabJudul: r.adab_judul ?? null,
    rumpun: r.adab_rumpun ?? null,
    rumpunLabel: r.adab_rumpun_label ?? null,
    createdBy: r.created_by ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? null,
  };
}

export function mapObservasi(r: any): Record<string, unknown> {
  return {
    id: r.id,
    santriId: r.santri_id ?? null,
    santriNama: r.santri_nama,
    kelas: r.kelas ?? null,
    lembaga: r.lembaga ?? null,
    indikatorKode: r.indikator_kode,
    tanggal: r.tanggal,
    kesempatan: r.kesempatan ?? '',
    perilaku: r.perilaku,
    bantuan: r.bantuan,
    status: r.status,
    alasan: r.alasan ?? null,
    jenisBukti: r.jenis_bukti ?? 'kebiasaan',
    tindakLanjut: r.tindak_lanjut ?? null,
    pencatatUid: r.pencatat_uid ?? null,
    pencatatNama: r.pencatat_nama ?? null,
    isDeleted: Boolean(r.is_deleted),
    deletedAt: r.deleted_at ?? null,
    deletedBy: r.deleted_by ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? null,
  };
}

export function mapPendampingan(r: any): Record<string, unknown> {
  return {
    id: r.id,
    santriId: r.santri_id ?? null,
    santriNama: r.santri_nama,
    kelas: r.kelas ?? null,
    lembaga: r.lembaga ?? null,
    tanggal: r.tanggal,
    gejala: r.gejala,
    kategoriAkar: r.kategori_akar ?? 'lainnya',
    akarMasalah: r.akar_masalah ?? '',
    tindakLanjut: r.tindak_lanjut,
    evaluasiStatus: r.evaluasi_status ?? 'belum',
    evaluasiTanggal: r.evaluasi_tanggal ?? null,
    evaluasiCatatan: r.evaluasi_catatan ?? null,
    pelanggaranId: r.pelanggaran_id ?? null,
    pencatatUid: r.pencatat_uid ?? null,
    pencatatNama: r.pencatat_nama ?? null,
    isDeleted: Boolean(r.is_deleted),
    deletedAt: r.deleted_at ?? null,
    deletedBy: r.deleted_by ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? null,
  };
}

export function mapKeteladanan(r: any): Record<string, unknown> {
  return {
    id: r.id,
    uid: r.uid,
    namaGuru: r.nama_guru,
    jabatan: r.jabatan ?? null,
    lembaga: r.lembaga ?? null,
    periode: r.periode,
    tanggal: r.tanggal,
    indikatorKey: r.indikator_key,
    nilai: r.nilai,
    sumber: r.sumber ?? 'pimpinan',
    catatan: r.catatan ?? null,
    tindakLanjut: r.tindak_lanjut ?? null,
    pencatatUid: r.pencatat_uid ?? null,
    pencatatNama: r.pencatat_nama ?? null,
    isDeleted: Boolean(r.is_deleted),
    deletedAt: r.deleted_at ?? null,
    deletedBy: r.deleted_by ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? null,
  };
}

export function mapEvaluasi(r: any): Record<string, unknown> {
  return {
    id: r.id,
    periodeMulai: r.periode_mulai,
    periodeSelesai: r.periode_selesai ?? null,
    fase: r.fase,
    indikator: r.indikator,
    target: r.target ?? null,
    realisasi: r.realisasi ?? null,
    sudah: Boolean(r.sudah),
    skor: r.skor ?? null,
    catatan: r.catatan ?? null,
    penanggungJawab: r.penanggung_jawab ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? null,
  };
}

export function mapMasterAdab(a: any, indikator: any[]): Record<string, unknown> {
  return {
    kode: a.kode,
    rumpun: a.rumpun,
    rumpunLabel: a.rumpun_label,
    judul: a.judul,
    gejala: a.gejala ?? '',
    sasaran: a.sasaran ?? '',
    urutan: a.urutan,
    indikator: indikator.map(i => ({
      kode: i.kode,
      adabKode: i.adab_kode,
      indikator: i.indikator,
      program: i.program ?? '',
      evaluasi: i.evaluasi ?? '',
      tindakLanjut: i.tindak_lanjut ?? '',
      urutan: i.urutan,
      isActive: Boolean(i.is_active),
    })),
  };
}
