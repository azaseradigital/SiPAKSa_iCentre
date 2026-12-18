/**
 * piketGenerator.ts
 *
 * Menyusun jadwal Piket Umum dari JADWAL ROTASI, bukan dari kertas kosong.
 *
 * Masalah yang diatasi: baris jadwal disimpan per tanggal
 * (`piket_umum_jadwal.id = tanggal_area_urut`), sehingga tiap hari baru selalu
 * tampil kosong dan penyusun harus mengklik ulang 66 baris. Padahal yang berubah
 * tiap minggu hanyalah "kelas mana bertugas di hari apa" — isi penugasannya
 * berulang.
 *
 * Aturan generator:
 *   1. Baris yang sudah ada untuk tanggal target tidak pernah ditimpa — status
 *      hasil centang hari itu dipertahankan, penugasan yang sudah ada dipakai.
 *   2. Bila satu baris belum ada penugasan, diambil dari hari dengan nama yang
 *      sama 1–2 minggu sebelumnya (jadwal berulang).
 *   3. Teks tugas selalu diambil dari master terbaru, sehingga label lama ikut
 *      tersinkron.
 *
 * Generator ini sengaja TIDAK memilihkan santri dari roster kelas: penunjukan
 * santri adalah keputusan penyusun. Yang diambil alih mesin hanyalah mengulang
 * keputusan minggu lalu supaya tidak perlu diklik ulang 66 baris setiap hari.
 */

import { addDays, format, startOfWeek } from 'date-fns';
import type { PiketUmumTugas } from '@/services/sipaksaApi';
import { PIKET_AREAS_MASTER } from './piketAreasMaster';

export const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

export const ymd = (d: Date): string => format(d, 'yyyy-MM-dd');
export const namaHari = (d: Date): string => NAMA_HARI[d.getDay()];

/** Payload POST /api/piket-umum (baris, tanpa id & timestamp server). */
export type TugasPayload = Omit<PiketUmumTugas, 'id' | 'created_at' | 'updated_at'>;

export interface SantriTugas {
  id: string;
  nama: string;
  kelas: string;
}

export interface RencanaHari {
  tanggal: string;
  hari: string;
  tugas: TugasPayload[];
  /** Tanggal sumber penugasan ikut dibawa, bila ada. */
  sumberTanggal: string | null;
  /** Jumlah baris yang terisi santri pada rencana ini. */
  terisi: number;
  /** Berapa baris yang diambil dari minggu sebelumnya (bukan yang sudah ada). */
  membawa: number;
}

/** Senin–Jumat pada minggu yang memuat tanggal `d`. */
export function hariKerjaSeminggu(d: Date): Date[] {
  const senin = startOfWeek(d, { weekStartsOn: 1 });
  return [0, 1, 2, 3, 4].map(i => addDays(senin, i));
}

export const adaPenugasan = (t: PiketUmumTugas | TugasPayload): boolean =>
  Boolean(t.santri_id || t.nama_santri || listSantri(t).length > 0);

/** Baca daftar santri dari sebuah baris (format baru: JSON di `catatan`). */
export function listSantri(t: PiketUmumTugas | TugasPayload): SantriTugas[] {
  const raw = t.catatan;
  if (typeof raw === 'string' && raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw) as SantriTugas[];
      if (Array.isArray(parsed)) {
        return parsed.filter(s => s && (s.nama || s.id));
      }
    } catch {
      /* catatan bukan JSON — jatuh ke fallback di bawah */
    }
  }
  if (t.santri_id && t.nama_santri) {
    return [{ id: t.santri_id, nama: t.nama_santri, kelas: t.kelas || '' }];
  }
  return [];
}

export function kelompokPerTanggal(rows: PiketUmumTugas[]): Record<string, PiketUmumTugas[]> {
  const out: Record<string, PiketUmumTugas[]> = {};
  for (const r of rows) {
    (out[r.tanggal] ||= []).push(r);
  }
  return out;
}

/**
 * Cari hari sumber terdekat dengan nama hari yang sama (7, lalu 14 hari
 * sebelumnya) yang benar-benar punya penugasan.
 */
export function sumberUntukHari(
  target: Date,
  byTanggal: Record<string, PiketUmumTugas[]>
): { tanggal: string; rows: PiketUmumTugas[] } | null {
  for (const mundur of [7, 14]) {
    const tanggal = ymd(addDays(target, -mundur));
    const rows = byTanggal[tanggal];
    if (rows && rows.some(adaPenugasan)) return { tanggal, rows };
  }
  return null;
}

const kunciBaris = (area_id: string, no_urut: number) => `${area_id}|${no_urut}`;

/**
 * Susun rencana jadwal satu hari.
 *
 * @param target   tanggal yang disusun
 * @param existing baris yang sudah tersimpan untuk `target` (dipertahankan)
 * @param sumber   baris dari hari yang sama pada minggu sebelumnya (opsional)
 */
export function susunHari(
  target: Date,
  existing: PiketUmumTugas[],
  sumber: { tanggal: string; rows: PiketUmumTugas[] } | null
): RencanaHari {
  const tanggal = ymd(target);
  const hari = namaHari(target);

  const existingMap = new Map(existing.map(r => [kunciBaris(r.area_id, r.no_urut), r]));
  const sumberMap = new Map(
    (sumber?.rows ?? []).map(r => [kunciBaris(r.area_id, r.no_urut), r])
  );

  const tugas: TugasPayload[] = [];
  let terisi = 0;
  let membawa = 0;

  for (const area of PIKET_AREAS_MASTER) {
    area.tugas.forEach((teks, idx) => {
      const no_urut = idx + 1;
      const key = kunciBaris(area.id, no_urut);
      const ex = existingMap.get(key);
      const sr = sumberMap.get(key);

      const dariServer = ex ? listSantri(ex) : [];
      const list = dariServer.length > 0 ? dariServer : sr ? listSantri(sr) : [];
      if (list.length > 0) {
        terisi++;
        if (dariServer.length === 0) membawa++;
      }

      const kelas = list.length > 0
        ? (list[0].kelas || ex?.kelas || sr?.kelas || null)
        : null;

      tugas.push({
        area_id: area.id,
        area_nama: area.nama,
        area_group: area.group,
        no_urut,
        nama_tugas: teks,
        santri_id: list[0]?.id ?? null,
        nama_santri: list[0]?.nama ?? null,
        kelas,
        status: ex?.status ?? 'Belum',
        tanggal,
        hari,
        catatan: list.length > 0 ? JSON.stringify(list) : null,
      });
    });
  }

  return { tanggal, hari, tugas, sumberTanggal: sumber?.tanggal ?? null, terisi, membawa };
}

/**
 * Susun beberapa hari sekaligus. `byTanggal` sebaiknya memuat rentang target
 * plus 14 hari sebelumnya, supaya penugasan minggu lama bisa dibawa.
 */
export function susunTanggal(
  dates: Date[],
  byTanggal: Record<string, PiketUmumTugas[]>
): RencanaHari[] {
  return dates.map(d =>
    susunHari(d, byTanggal[ymd(d)] ?? [], sumberUntukHari(d, byTanggal))
  );
}

/** Rentang aman untuk getByRange: 14 hari sebelum tanggal pertama. */
export function rentangUntukPenyusunan(dates: Date[]): { dari: string; sampai: string } {
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  return {
    dari: ymd(addDays(sorted[0], -14)),
    sampai: ymd(sorted[sorted.length - 1]),
  };
}
