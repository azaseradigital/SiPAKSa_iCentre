import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInstitution(val?: string | null): string {
  if (!val) return '';
  const str = String(val).toUpperCase().trim();
  if (str.includes('SMP')) return 'SMPITA';
  if (str.includes('SMA')) return 'SMAITA';
  if (str.includes('SD')) return 'SDITA';
  if (str.includes('TK')) return 'TKTA';
  if (str.includes('MTA') || str.includes('TAHFIDZ')) return 'MTA';
  return str;
}

export const formatLembaga = formatInstitution;

/**
 * Tanggal pelanggaran disimpan sebagai 'YYYY-MM-dd' waktu lokal, supaya sama
 * dengan baris yang dibuat modul absensi dan tab laporan: perbandingan string
 * di Worker (tanggal >= awal AND tanggal <= akhir) lalu jatuh di hari yang
 * benar — toISOString() akan bergeser sehari untuk zona WIB.
 */
export function toDateOnlyLocal(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}