/**
 * lib/cocok-staf.ts
 *
 * Pencocokan nama pegawai antara Hijrah dan D1. Aturannya sengaja ketat:
 * sinkronisasi staf menggabungkan baris duplikat (memindahkan riwayat kerja
 * lalu menghapus baris lama), jadi satu kata nama yang kebetulan sama tidak
 * cukup untuk menyatakan dua guru adalah orang yang sama — mis. "Nur Azizah"
 * dan "Lia Alfiana Azizah, S.Pd." pernah dianggap satu orang hanya karena
 * sama-sama memuat "azizah", lalu baris Nur Azizah dihapus.
 */

export const TITLE_PREFIX_REGEX = /^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|guru|pembimbing|kh|kyai|nyai|dr|drs|prof|syaikh|syekh|akh|ukht|akhwat|ikhwan)[\s\u00A0.]+/i;

export function cleanStaffName(name?: string | null): string {
  if (!name || typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .replace(/[,.]?\s*\b(s|a|m|dr|drs|prof|lc)\s*\.\s*[a-z0-9.]+/gi, '')
    .replace(/[,.]?\s*\b(s\.pd|s\.kom|a\.md|s\.pdi|s\.ag|s\.si|s\.h|s\.sos|s\.t|m\.pd|s\.e|s\.m|lc)\b/gi, '')
    .replace(TITLE_PREFIX_REGEX, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenNamaStaf(name?: string | null): string[] {
  if (!name || typeof name !== 'string') return [];
  return name
    .toLowerCase()
    .replace(TITLE_PREFIX_REGEX, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(w => w.length > 1);
}

export function isSameStaffName(name1?: string | null, name2?: string | null): boolean {
  if (!name1 || !name2) return false;
  const c1 = cleanStaffName(name1);
  const c2 = cleanStaffName(name2);
  if (c1 && c2 && c1 === c2) return true;

  // Token dibentuk dari nama ringan (hanya awalan gelar yang dibuang), bukan
  // dari cleanStaffName yang memotong potongan mirip gelar dan pernah membuat
  // "M. Ananda Aulia" menyusut jadi "aulia".
  const w1 = tokenNamaStaf(name1);
  const w2 = tokenNamaStaf(name2);
  if (w1.length === 0 || w2.length === 0) return false;

  if (w1.length === 1 && w2.length === 1) return w1[0] === w2[0];
  if (w1.length === 1) return w1[0].length >= 4 && w2.includes(w1[0]);
  if (w2.length === 1) return w2[0].length >= 4 && w1.includes(w2[0]);

  // Semua kata pada nama yang lebih pendek harus muncul di nama yang lebih
  // panjang; berbagi satu kata saja bukan bukti orang yang sama.
  const pendek = w1.length <= w2.length ? w1 : w2;
  const panjang = w1.length <= w2.length ? w2 : w1;
  return pendek.every(kata => panjang.includes(kata));
}

export interface BarisStafIdentitas {
  id?: string | null;
  name?: string | null;
  niy?: string | null;
}

export interface BarisStafHijrah {
  id?: string | null;
  name?: string | null;
  nip?: string | null;
}

/** Placeholder yang pernah terisi di kolom NIY dianggap kosong, bukan nomor nyata. */
export function niyBersih(nilai?: string | null): string {
  const s = String(nilai ?? '').trim();
  if (!s) return '';
  return ['-', '—', '–', 'null', 'undefined', 'n/a'].includes(s.toLowerCase()) ? '' : s;
}

/**
 * Apakah baris D1 milik pegawai Hijrah ini? NIY yang sama tetap harus
 * didukung nama yang cocok — data lama bisa salah menempelkan NIP orang lain
 * ke baris pegawai yang berbeda (mis. NIP Nur Azizah ada di baris Lia).
 */
export function cocokStafHijrah(pegawai: BarisStafHijrah, baris: BarisStafIdentitas): boolean {
  if (pegawai.id && baris.id && pegawai.id === baris.id) return true;
  const nipHijrah = niyBersih(pegawai.nip);
  const niyBaris = niyBersih(baris.niy);
  if (nipHijrah && niyBaris && niyBaris !== nipHijrah) return false;
  return isSameStaffName(pegawai.name, baris.name);
}

/**
 * Apakah baris `calon` benar-benar orang yang sama dengan `utama`?
 * Hanya kesamaan id atau nama bersih yang persis sama (tanpa NIY yang
 * bertabrakan) yang boleh dilebur. Kesamaan NIY saja tidak cukup karena
 * pernah menempelkan baris guru berbeda.
 */
export function identitasStafSama(
  calon: BarisStafIdentitas,
  utama: BarisStafIdentitas
): boolean {
  if (calon.id && calon.id === utama.id) return true;

  const namaCalon = cleanStaffName(calon.name);
  const namaUtama = cleanStaffName(utama.name);
  if (!namaCalon || namaCalon !== namaUtama) return false;

  const niyCalon = niyBersih(calon.niy);
  const niyUtama = niyBersih(utama.niy);
  if (niyCalon && niyUtama && niyCalon !== niyUtama) return false;
  return true;
}
