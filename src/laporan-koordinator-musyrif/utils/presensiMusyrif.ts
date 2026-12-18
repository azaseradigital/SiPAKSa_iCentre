import type { AttendanceStatus, MusyrifAttendance } from '../types';

/** Status yang sah diisi untuk presensi; `Belum Diisi` berarti belum dicatat. */
export const STATUS_KEHADIRAN_TERISI: AttendanceStatus[] = ['Hadir', 'Izin', 'Sakit', 'Tugas Luar', 'Alpa'];

export function statusKehadiranTerisi(status: string | null | undefined): boolean {
  return STATUS_KEHADIRAN_TERISI.includes(status as AttendanceStatus);
}

export function hitungBelumDiisi(details: MusyrifAttendance[] | null | undefined): number {
  return (details || []).filter((d) => !statusKehadiranTerisi(d.status)).length;
}

/**
 * Rangkuman teks hanya dibuat bila semua musyrif sudah diisi statusnya.
 * Mengembalikan null bila daftar kosong atau masih ada yang belum diisi —
 * jangan pernah mengarang kehadiran.
 */
export function ringkasPresensiMusyrif(details: MusyrifAttendance[] | null | undefined): string | null {
  const list = details || [];
  const total = list.length;
  if (total === 0) return null;
  if (list.some((d) => !statusKehadiranTerisi(d.status))) return null;

  const hadir = list.filter((d) => d.status === 'Hadir');
  if (hadir.length === total) {
    return `Alhamdulillah seluruh musyrif (${total} orang) hadir lengkap bertugas mendampingi santri.`;
  }

  const izin = list.filter((d) => d.status === 'Izin');
  const sakit = list.filter((d) => d.status === 'Sakit');
  const tugasLuar = list.filter((d) => d.status === 'Tugas Luar');
  const alpa = list.filter((d) => d.status === 'Alpa');

  const parts = [`Total musyrif: ${total} orang. Hadir: ${hadir.length}.`];
  if (izin.length > 0) parts.push(`Izin: ${izin.map((i) => `${i.nama}${i.keterangan ? ` (${i.keterangan})` : ''}`).join(', ')}.`);
  if (sakit.length > 0) parts.push(`Sakit: ${sakit.map((s) => `${s.nama}${s.keterangan ? ` (${s.keterangan})` : ''}`).join(', ')}.`);
  if (tugasLuar.length > 0) parts.push(`Tugas Luar: ${tugasLuar.map((t) => `${t.nama}${t.keterangan ? ` (${t.keterangan})` : ''}`).join(', ')}.`);
  if (alpa.length > 0) parts.push(`Tanpa Keterangan: ${alpa.map((a) => a.nama).join(', ')}.`);
  return parts.join(' ');
}
