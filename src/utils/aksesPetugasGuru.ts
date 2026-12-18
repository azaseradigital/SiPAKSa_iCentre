/**
 * Pencocokan whitelist guru di panel Akses Menu.
 *
 * Entri `allowed_users` boleh berupa email, uid auth, atau nama (data lama).
 * Server modul Panitia Kegiatan hanya mencocokkan email/uid, jadi identitas
 * baru selalu disimpan sebagai email atau uid lebih dulu.
 */

export interface IdentitasGuru {
  email?: string | null;
  authUid?: string | null;
  name?: string | null;
}

/** Nilai yang disimpan ke `allowed_users` untuk satu guru. */
export const identifierGuruAkses = (staff: IdentitasGuru | null | undefined): string =>
  (staff?.email || '').toLowerCase().trim()
  || (staff?.authUid || '').trim().toLowerCase()
  || (staff?.name || '').trim();

/** Apakah entri whitelist (email/uid/nama) menunjuk ke guru ini? */
export const cocokGuruAkses = (
  identifier: string,
  staff: IdentitasGuru | null | undefined,
): boolean => {
  if (!staff) return false;
  const nilai = (identifier || '').toLowerCase().trim();
  if (!nilai) return false;
  const email = (staff.email || '').toLowerCase().trim();
  const uid = (staff.authUid || '').toLowerCase().trim();
  const nama = (staff.name || '').toLowerCase().trim();
  return (Boolean(email) && nilai === email)
    || (Boolean(uid) && nilai === uid)
    || (Boolean(nama) && nilai === nama);
};

/**
 * Label switch Per Guru. Switch berarti "guru ini bisa membuka menu":
 * - Dicabut  → guru masuk denied_users (menang atas role/whitelist)
 * - Khusus   → guru masuk whitelist eksplisit
 * - Otomatis → akses terbuka dari role/institusi
 * - Tertutup → tidak ada jalur akses
 */
export const labelSwitchAksesGuru = (
  whitelisted: boolean,
  roleAccess: boolean,
  denied = false,
): string => (denied ? 'Dicabut' : whitelisted ? 'Khusus' : roleAccess ? 'Otomatis' : 'Tertutup');
