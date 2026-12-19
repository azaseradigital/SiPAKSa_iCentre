/**
 * Helper roster guru dari satu sumber data staf D1 (`authorized_staff`,
 * disinkronkan dari API Hijrah). Roster tidak lagi menyimpan daftar guru
 * sendiri — hanya urutan id yang dipilih pengguna.
 */

export const ROSTER_URUTAN_PATH = 'roster/urutan';

export interface StafSumberRoster {
  id: string;
  name?: string | null;
  position?: string | null;
  institution?: string | null;
  gender?: string | null;
  authUid?: string | null;
}

export interface RosterGuru {
  id: string;
  nama: string;
  name: string;
  jabatan: string;
  jenisKelamin: string;
  lembaga: string;
  authUid?: string;
  order: number;
  source: 'd1';
}

export function bacaUrutanRoster(nilai: unknown): string[] {
  if (!nilai || typeof nilai !== 'object') return [];
  const ids = (nilai as { ids?: unknown }).ids;
  if (!Array.isArray(ids)) return [];
  const hasil: string[] = [];
  const sudah = new Set<string>();
  for (const v of ids) {
    if (typeof v !== 'string') continue;
    const id = v.trim();
    if (!id || sudah.has(id)) continue;
    sudah.add(id);
    hasil.push(id);
  }
  return hasil;
}

function buatEntri(s: StafSumberRoster, order: number): RosterGuru {
  const id = String(s.id).trim();
  const nama = String(s.name || '').trim();
  const jabatan = String(s.position || '').trim() || 'Staf';
  const entri: RosterGuru = {
    id,
    nama,
    name: nama,
    jabatan,
    jenisKelamin: String(s.gender || '').trim(),
    lembaga: String(s.institution || '').trim(),
    order,
    source: 'd1',
  };
  if (s.authUid) entri.authUid = s.authUid;
  return entri;
}

/**
 * Gabungkan daftar staf D1 dengan urutan id tersimpan. Id di urutan yang tidak
 * lagi ada di daftar staf dilewati; staf yang belum punya urutan ditaruh di
 * belakang secara alfabetis.
 */
export function susunRosterStaf(
  stafList: StafSumberRoster[] | null | undefined,
  urutanIds: string[] | null | undefined
): RosterGuru[] {
  const byId = new Map<string, StafSumberRoster>();
  for (const s of stafList || []) {
    if (!s) continue;
    const id = String(s.id || '').trim();
    const nama = String(s.name || '').trim();
    if (!id || !nama || byId.has(id)) continue;
    byId.set(id, s);
  }

  const entri: RosterGuru[] = [];
  const sudah = new Set<string>();
  for (const rawId of urutanIds || []) {
    const id = String(rawId || '').trim();
    if (!id || sudah.has(id)) continue;
    const s = byId.get(id);
    if (!s) continue;
    sudah.add(id);
    entri.push(buatEntri(s, 0));
  }

  const sisa = Array.from(byId.values())
    .filter(s => !sudah.has(String(s.id).trim()))
    .sort((a, b) => String(a.name || '').trim().localeCompare(String(b.name || '').trim(), 'id'));

  for (const s of sisa) entri.push(buatEntri(s, 0));

  return entri.map((item, i) => ({ ...item, order: i + 1 }));
}

export function tukarUrutanIds(ids: string[], index: number, arah: -1 | 1): string[] {
  const target = index + arah;
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) return [...ids];
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
