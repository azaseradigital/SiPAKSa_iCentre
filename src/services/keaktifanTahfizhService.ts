/**
 * keaktifanTahfizhService.ts
 *
 * Klien untuk /api/keaktifan-tahfizh (Worker + D1 `guru_tahfizh_harian`).
 *
 * Kenapa tidak lewat `apiFetch` seperti modul lain: rute ini membalas payload
 * POLOS (mis. `{ bulan, hari_wajib_tercatat, guru[] }`), bukan amplop
 * `{ ok, data }` seperti `/api/staff`. Satu-satunya bentuk `{ok:false}` yang
 * dikirim Worker adalah respons error, jadi pengecekannya cukup satu arah.
 * `sessionFetch` dipakai karena semua rute ini butuh ID token login.
 */

import { sessionFetch } from '@/services/sipaksaApi';

const BASE = '/api/keaktifan-tahfizh';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const resp = await sessionFetch(`${BASE}${path}`, init);
  const payload = await resp.json().catch(() => null);
  if (!resp.ok || payload?.ok === false) {
    throw new Error(payload?.error || `Permintaan gagal (HTTP ${resp.status})`);
  }
  return payload as T;
}

// ─── Tipe ─────────────────────────────────────────────────────────────────────

/** Satu guru pada satu periode bulan — bentuk baris hasil `rekapBulan()`. */
export interface GuruRekap {
  staff_id: string;
  nama: string;
  role?: string | null;
  position?: string | null;
  institution?: string | null;
  halaqah_dipetakan: number;
  hari_wajib: number;
  hari_terpenuhi: number;
  hari_sesuai: number;
  hari_bolong: number;
  hari_dikecualikan: number;
  /** null bila guru tidak punya satu hari wajib pun bulan ini */
  persentase: number | null;
  predikat: string | null;
  ziyadah: number;
  murojaah: number;
  ujian_lama: number;
  ujian_baru: number;
  ujian_tanpa_hari: number;
  ujian_lain: number;
  santri_terinput: number;
  santri_binaan: number;
  penulis_sendiri: number;
  penulis_orang_lain: number;
  penulis_tak_dikenal: number;
  persen_diisi_sendiri: number | null;
  hari_login: number;
  tanggal_bolong: string[];
  baris_snapshot: number;
  sumber: string;
}

export interface RekapBulan {
  bulan: string;
  hari_wajib_tercatat: number;
  guru: GuruRekap[];
  catatan: string;
}

/** Baris grid satu hari (`SELECT h.*` jadi kolomnya snake_case apa adanya). */
export interface HarianBaris {
  staff_id: string;
  tanggal: string;
  nama?: string | null;
  role?: string | null;
  institution?: string | null;
  lembaga?: string | null;
  hari_wajib: number;
  alasan_bukan_wajib?: string | null;
  harapan?: string | null;
  entri_ziyadah: number;
  entri_murojaah: number;
  entri_ujian_lama: number;
  entri_ujian_baru: number;
  entri_ujian_pekanan_tanpa_hari: number;
  entri_ujian_lain: number;
  entri: number;
  terpenuhi: number | null;
  sesuai_aturan: number | null;
  atribusi_sesuai: number | null;
  santri_terinput: number;
  santri_binaan: number;
  entri_penulis_sendiri: number;
  entri_penulis_orang_lain: number;
  entri_penulis_tak_dikenal: number;
  sumber_data: string;
}

export interface HarianHari {
  tanggal: string;
  baris: HarianBaris[];
}

export interface RekapSaya {
  bulan: string;
  guru: GuruRekap[];
  harian: Array<{
    tanggal: string;
    hari_wajib: number;
    harapan?: string | null;
    entri_ziyadah: number;
    entri_murojaah: number;
    entri_ujian_lama: number;
    entri_ujian_baru: number;
    terpenuhi: number | null;
    sesuai_aturan: number | null;
    alasan_bukan_wajib?: string | null;
  }>;
  catatan: string;
}

export interface HarapanHarian {
  lembaga: string;
  hari: number;
  kegiatan: string;
  keterangan?: string | null;
}

export interface HariLibur {
  id: string;
  tanggal: string;
  cakupan: 'pondok' | 'lembaga' | 'halaqah';
  kunci: string;
  jenis: 'libur' | 'libur_halaqah' | 'ujian' | 'tahun_ajaran_baru';
  keterangan: string;
  ditetapkan_oleh: string;
  ditetapkan_nama?: string | null;
}

export interface HasilSnapshot {
  tanggal: string;
  ditulis: number;
  guru_roster: number;
  sumber_data: string;
  gagal_api: string[];
  catatan: string;
}

// ─── Baca ─────────────────────────────────────────────────────────────────────

export const keaktifanTahfizhApi = {
  /** Peringkat seluruh guru tahfizh untuk satu bulan (YYYY-MM). */
  rekap: (bulan: string) => request<RekapBulan>(`/rekap?bulan=${encodeURIComponent(bulan)}`),

  /** Rekap milik guru yang login saja — disaring server lewat auth_uid/email. */
  saya: (bulan: string) => request<RekapSaya>(`/saya?bulan=${encodeURIComponent(bulan)}`),

  /** Grid satu hari (YYYY-MM-DD). */
  harian: (tanggal: string) => request<HarianHari>(`/harian?tanggal=${encodeURIComponent(tanggal)}`),

  /** Kalender harapan kegiatan per lembaga & hari. */
  kalender: () => request<{ harapan: HarapanHarian[] }>('/kalender'),

  /** Hari libur yang ditetapkan Kepala Sekolah untuk satu bulan. */
  libur: (bulan: string) => request<{ bulan: string; libur: HariLibur[] }>(`/libur?bulan=${encodeURIComponent(bulan)}`),

  /**
   * Bekukan ulang satu hari dari data hidup (khusus admin/Kabid — Worker
   * membalas 403 untuk peran lain). Satu hari per permintaan: endpoint ini
   * memanggil API Mootaba'ah berkali-kali, dan Worker paket gratis punya
   * batas subrequest per invocation.
   */
  hitungUlang: (tanggal: string) =>
    request<{ dijalankan: number; hasil: HasilSnapshot[] }>(
      `/snapshot?dari=${encodeURIComponent(tanggal)}&sampai=${encodeURIComponent(tanggal)}`,
      { method: 'POST' }
    ),

  /**
   * Catat hari libur. Worker menolak (403) bila peran penulis bukan Kepala
   * Sekolah/admin — aturan pondok: libur ditetapkan Kepsek, bukan Kabid.
   */
  tambahLibur: (input: { tanggal: string; cakupan: string; kunci: string; jenis: string; keterangan: string }) =>
    request<{ id: string }>('/libur', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  hapusLibur: (id: string) => request<{ ok: boolean }>(`/libur/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
