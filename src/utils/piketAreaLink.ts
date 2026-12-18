/**
 * piketAreaLink.ts
 *
 * Jembatan antara Piket Harian (petugas, Firebase RTDB) dan Piket Umum
 * (santri, Cloudflare D1).
 *
 * Lokasi fisik yang sama dicatat di dua tempat (mis. WC Masjid). Modul ini
 * memetakan nama area piket harian ke area_id Piket Umum supaya progres
 * santri bisa ditampilkan di kartu area petugas — dan petugas bisa
 * memverifikasinya tanpa menduplikasi checklist.
 */

import type { PiketUmumTugas } from '@/services/sipaksaApi';

export interface PiketAreaLink {
  /** Pola nama area piket harian (huruf kecil, dicek dengan `includes`). */
  match: string;
  /** area_id pada PIKET_UMUM_AREAS. */
  umum: string[];
  label: string;
}

/** Urutan penting: pola paling spesifik harus lebih dulu (mis. "wc masjid" sebelum "masjid"). */
export const PIKET_AREA_LINKS: PiketAreaLink[] = [
  { match: 'wc masjid', umum: ['wc_masjid', 'wc_masjid_siang'], label: 'WC Masjid' },
  { match: 'wc kelas', umum: ['wc_kelas_smp'], label: 'WC Area Kelas' },
  { match: 'jemuran', umum: ['jemuran_kasir'], label: 'Jemuran & Kasir' },
  { match: 'kantin', umum: ['area_kantin'], label: 'Area Kantin' },
  { match: 'parkir', umum: ['parkiran'], label: 'Parkiran' },
  { match: 'kantor', umum: ['kantor_guru_mudir'], label: 'Kantor Guru & Mudir' },
  { match: 'ping pong', umum: ['lapangan_ping_pong'], label: 'Lapangan Ping Pong' },
  { match: 'asrama', umum: ['area_asrama'], label: 'Area Asrama' },
  { match: 'halaman', umum: ['area_luar_masjid'], label: 'Halaman / Luar Masjid' },
  { match: 'masjid', umum: ['area_dalam_masjid', 'shaf_masjid_siang'], label: 'Area Dalam Masjid' },
];

export function linkUntukAreaHarian(nama: string): PiketAreaLink | null {
  const n = String(nama || '').toLowerCase();
  if (!n) return null;
  return PIKET_AREA_LINKS.find(l => n.includes(l.match)) || null;
}

export function areaUmumUntukHarian(nama: string): string[] {
  return linkUntukAreaHarian(nama)?.umum || [];
}

export function linkUntukAreaUmum(areaIdUmum: string): PiketAreaLink | null {
  return PIKET_AREA_LINKS.find(l => l.umum.includes(areaIdUmum)) || null;
}

export interface SantriProgres {
  total: number;
  selesai: number;
  tidakHadir: number;
  belum: number;
  kelas: string[];
  nama: string[];
  areaUmumNama: string[];
  /** Semua tugas sudah berstatus 'Selesai'. */
  lengkap: boolean;
}

export function ringkasProgresSantri(tugas: PiketUmumTugas[]): SantriProgres | null {
  if (!tugas || tugas.length === 0) return null;
  const selesai = tugas.filter(t => t.status === 'Selesai').length;
  const tidakHadir = tugas.filter(t => t.status === 'Tidak Hadir').length;
  const uniq = (vals: (string | null | undefined)[]) =>
    Array.from(new Set(vals.map(v => String(v || '').trim()).filter(Boolean)));
  return {
    total: tugas.length,
    selesai,
    tidakHadir,
    belum: tugas.length - selesai - tidakHadir,
    kelas: uniq(tugas.map(t => t.kelas)),
    nama: uniq(tugas.map(t => t.nama_santri)),
    areaUmumNama: uniq(tugas.map(t => t.area_nama)),
    lengkap: selesai === tugas.length,
  };
}

/** Status checklist piket harian yang disarankan dari progres santri. */
export function statusDariProgres(p: SantriProgres): 'yes' | 'partial' | 'no' {
  if (p.total === 0) return 'no';
  if (p.lengkap) return 'yes';
  if (p.selesai > 0) return 'partial';
  return 'no';
}

/** Tugas piket umum (satu tanggal) yang berada di area piket harian tertentu. */
export function tugasUntukAreaHarian(tugasHarian: PiketUmumTugas[], namaAreaHarian: string): PiketUmumTugas[] {
  const ids = areaUmumUntukHarian(namaAreaHarian);
  if (ids.length === 0) return [];
  return tugasHarian.filter(t => ids.includes(t.area_id));
}
