/**
 * Evaluasi rule akses menu D1 (`menu_permissions`) — modul murni tanpa React
 * supaya bisa dipakai sidebar, guard URL, pratinjau admin, dan unit check.
 *
 * Urutan evaluasi:
 *   1. denied_users — menang atas role & whitelist. Super Admin kebal.
 *   2. allowed_users — whitelist guru/user tertentu (aditif).
 *   3. exclude_institutions — lolos dari pembatasan.
 *   4. allowed_roles — 'all', 'none', atau role spesifik.
 */

export interface IdentitasMenuUser {
  email?: string | null;
  displayName?: string | null;
  uid?: string | null;
}

export interface RuleAksesMenu {
  allowed_roles: string[];
  exclude_institutions: string[];
  allowed_users?: string[] | null;
  denied_users?: string[] | null;
}

const normalisasi = (nilai: string | null | undefined): string =>
  (nilai || '').toLowerCase().trim();

/** Apakah daftar identitas (email/uid/nama) memuat user ini? */
export const identitasAdaDiDaftar = (
  daftar: string[] | null | undefined,
  user: IdentitasMenuUser | null | undefined,
): boolean => {
  if (!daftar || daftar.length === 0 || !user) return false;
  const email = normalisasi(user.email);
  const nama = normalisasi(user.displayName);
  const uid = normalisasi(user.uid);

  return daftar.some(raw => {
    const nilai = normalisasi(raw);
    if (!nilai) return false;
    return (email !== '' && nilai === email)
      || (nama !== '' && nilai === nama)
      || (uid !== '' && nilai === uid);
  });
};

export const isSuperAdminRoles = (roles: string[]): boolean =>
  roles.includes('super_admin') || roles.includes('superadmin');

/** Apakah user ini dicabut aksesnya pada rule ini? Super Admin tidak pernah dicabut. */
export const userDicabutDariRule = (
  rule: RuleAksesMenu,
  role: string | string[],
  user?: IdentitasMenuUser | null,
): boolean => {
  const userRoles = (Array.isArray(role) ? role : [role]).map(normalisasi).filter(Boolean);
  if (isSuperAdminRoles(userRoles)) return false;
  return identitasAdaDiDaftar(rule.denied_users, user);
};

/** Evaluasi satu rule aktif untuk role/user/institusi tertentu. */
export const evaluasiRuleMenu = (
  rule: RuleAksesMenu,
  role: string | string[],
  institution?: string,
  user?: IdentitasMenuUser | null,
): boolean => {
  // 1. Deny list menang atas whitelist & role (Super Admin kebal).
  if (userDicabutDariRule(rule, role, user)) return false;

  // 2. Whitelist guru/user tertentu.
  if (identitasAdaDiDaftar(rule.allowed_users, user)) return true;

  const userRoles = (Array.isArray(role) ? role : [role]).map(normalisasi).filter(Boolean);
  const normalizedInstitution = (institution || '').toUpperCase().trim();

  // 3. Institusi yang dikecualikan lolos dari pembatasan.
  if (
    normalizedInstitution &&
    (rule.exclude_institutions || []).some(inst => (inst || '').toUpperCase() === normalizedInstitution)
  ) {
    return true;
  }

  // 4. Evaluasi roles.
  const allowedRoles = (rule.allowed_roles || []).map(normalisasi);
  if (allowedRoles.includes('all')) return true;
  if (allowedRoles.includes('none')) return false;
  if (isSuperAdminRoles(userRoles)) return true;

  return userRoles.some(r => allowedRoles.includes(r));
};
