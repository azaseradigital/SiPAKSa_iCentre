/**
 * authRole.ts — penentu role efektif sebuah akun saat login.
 *
 * Kenapa modul ini ada: satu orang bisa berperan ganda (Guru sekaligus Wali Santri).
 * Kolom tunggal `users.role` pernah ditimpa menjadi 'ortu' oleh penautan santri dan
 * perbaikan massal akun wali, sehingga guru yang login dengan email staf ikut
 * terlempar ke dashboard wali. Role utama harus dihitung dari seluruh bukti yang ada
 * (profil D1 + jabatan + direktori authorized_staff), bukan dari satu kolom, dan
 * role wali tidak boleh hilang dari daftar role saat akun dinaikkan ke staf.
 */

import {
  ADMIN_ROLES,
  ROLE_HIERARCHY,
  getRoleFromPosition,
  getRoleLabel,
  normalizeRole,
  type UserRole,
} from '@/config/rolesConfig';

export const ORTU_EMAIL_DOMAIN = '@ortu.icentre.id';

/** Role yang berarti "staf/asatidzah" — selalu menang atas 'ortu' sebagai role utama. */
const STAFF_ROLES: string[] = ADMIN_ROLES as unknown as string[];

export interface RoleEvidence {
  email?: string | null;
  role?: string | null;
  roles?: string[] | null;
  position?: string | null;
  positions?: string[] | null;
  santriId?: string | null;
  santriIds?: string[] | null;
  /** Baris direktori (authorized_staff / admin_users) untuk email/uid yang sama. */
  directory?: { role?: string | null; position?: string | null } | null;
}

export interface EffectiveRole {
  role: UserRole;
  roles: UserRole[];
  position: string | null;
  positions: string[];
  isStaff: boolean;
  isWali: boolean;
}

const toList = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map((v) => String(v ?? '').trim()).filter(Boolean);
  const single = String(value ?? '').trim();
  return single ? [single] : [];
};

const distinct = <T,>(items: T[]): T[] => Array.from(new Set(items));

/** Role staf yang terbaca dari sekumpulan kandidat (slug role atau nama jabatan). */
const staffFrom = (roleLike: string[], positionLike: string[]): UserRole[] =>
  distinct([...roleLike.map(normalizeRole), ...positionLike.map(getRoleFromPosition)]
    .filter((r) => STAFF_ROLES.includes(r)) as UserRole[]);

/** Role tertinggi (menurut ROLE_HIERARCHY) di antara kandidat — dipakai sebagai role utama. */
const highestStaffRole = (candidates: UserRole[]): UserRole | null => {
  if (candidates.length === 0) return null;
  return candidates.reduce((best, r) =>
    ROLE_HIERARCHY.indexOf(r) > ROLE_HIERARCHY.indexOf(best) ? r : best
  );
};

export function isStaffRoleValue(role?: string | null): boolean {
  if (!role) return false;
  return STAFF_ROLES.includes(normalizeRole(role));
}

/** Cukupkah bukti di profil saja — jika tidak, direktori staf perlu ditanyakan. */
export function profileHasStaffEvidence(e: RoleEvidence): boolean {
  return staffFrom(
    [toList(e.role), toList(e.roles)].flat(),
    [toList(e.position), toList(e.positions)].flat()
  ).length > 0;
}

export function resolveEffectiveRole(evidence: RoleEvidence): EffectiveRole {
  const email = (evidence.email || '').toLowerCase().trim();
  const storedRoles = [toList(evidence.role), toList(evidence.roles)].flat().map(normalizeRole);
  const storedPositions = distinct([
    ...toList(evidence.positions),
    ...toList(evidence.position),
  ]);
  const directoryPositions = distinct(toList(evidence.directory?.position));
  const directoryRoles = toList(evidence.directory?.role);

  const staffFromProfile: UserRole[] = staffFrom(storedRoles, storedPositions);
  const staffFromDirectory: UserRole[] = staffFrom(directoryRoles, directoryPositions);
  const staffRoles: UserRole[] = distinct<UserRole>([...staffFromDirectory, ...staffFromProfile]);

  const hasLinkedSantri = toList(evidence.santriIds).length > 0 || Boolean(evidence.santriId);
  const isDualRoleWali = hasLinkedSantri || email.endsWith(ORTU_EMAIL_DOMAIN);
  const isWali =
    isDualRoleWali ||
    directoryRoles.includes('ortu') ||
    (staffRoles.length === 0 && (
      storedRoles.includes('ortu') ||
      storedPositions.some((p) => getRoleFromPosition(p) === 'ortu')
    ));

  // Role utama pilihan admin (kolom tunggal `role`) dipertahankan selama masih
  // role staf sah DAN tidak dibantah direktori — kalau dibantah (mis. direktori
  // hanya punya jabatan lebih tinggi tanpa role), pakai hierarki agar tidak
  // terjadi penurunan jabatan. `admin` lebih tinggi dari `kepala_sekolah`, jadi
  // tanpa aturan ini role utama Kepsek bisa ter-flip ke Admin tiap login.
  const explicitPrimary = normalizeRole(evidence.role || '');
  const directoryPrimary = normalizeRole(evidence.directory?.role || '');
  const hasDirectoryEvidence = directoryRoles.length > 0 || directoryPositions.length > 0;
  const honorExplicit =
    staffRoles.includes(explicitPrimary) &&
    (!hasDirectoryEvidence || directoryPrimary === explicitPrimary);
  const primary = honorExplicit
    ? explicitPrimary
    : (staffRoles[0] ? highestStaffRole(staffRoles) : null);
  const role: UserRole = primary || (isWali ? 'ortu' : 'user');
  const isStaff = role !== 'user' && role !== 'ortu' && STAFF_ROLES.includes(role);

  // Role wali hanya disimpan di daftar role jika akun benar-benar memiliki status wali
  // (mis. punya anak tertaut atau domain @ortu). Residu role 'ortu' dari database
  // lama tidak boleh mengotori akun staf murni.
  const candidateRoles: UserRole[] = [role, ...staffRoles];
  if (isWali) candidateRoles.push('ortu');
  storedRoles.forEach((r) => {
    if (r === 'ortu' && !isWali) return;
    candidateRoles.push(r);
  });
  const roles = distinct<UserRole>(
    candidateRoles.length > 1 ? candidateRoles.filter((r) => r !== 'user') : candidateRoles
  );

  const allPositions = distinct([...directoryPositions, ...storedPositions]).filter(
    (p) => isWali || (p !== 'Wali Santri' && p !== 'wali santri' && p !== 'wali_santri')
  );
  const positionForPrimary = allPositions.find(
    (p) => getRoleFromPosition(p) === primary
  );
  // Tanpa jabatan staf yang cocok, `position` bisa tertinggal 'Wali Santri'
  // sementara role utamanya staf — guard berbasis jabatan akan salah baca.
  const position = primary
    ? positionForPrimary || directoryPositions[0] || getRoleLabel(primary)
    : allPositions.find((p) => p !== 'Wali Santri') || allPositions[0] || null;

  return { role, roles, position, positions: allPositions, isStaff, isWali };
}
