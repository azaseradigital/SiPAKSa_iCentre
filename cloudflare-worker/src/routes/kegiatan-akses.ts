/**
 * Penentu tunggal hak akses modul Panitia Kegiatan.
 *
 * - Baca: semua staf (ditegakkan requireCaller, bukan di sini).
 * - Kelola acara (canCreate/canEdit): admin, Kepala Sekolah, atau anggota
 *   panitia acara yang akunnya ditautkan.
 * - Absensi (canAbsen): ketiganya ditambah guru yang dipilih sebagai petugas
 *   di menu_permissions.allowed_users untuk route /kegiatan-panitia, selama
 *   tidak dicabut lewat menu_permissions.denied_users.
 *
 * Whitelist sengaja TIDAK memberi canEdit/canCreate: petugas absensi cukup
 * memindai kartu, tanpa hak mengubah data acara lainnya.
 */
export interface KegiatanAksesFlags {
  canCreate: boolean;
  canEdit: boolean;
  canAbsen: boolean;
  finance: boolean;
}

export interface KegiatanAksesInput {
  privileged: boolean;
  whitelisted: boolean;
  member: boolean;
}

export function hitungAksesKegiatan({
  privileged,
  whitelisted,
  member,
}: KegiatanAksesInput): KegiatanAksesFlags {
  return {
    canCreate: privileged,
    canEdit: privileged || member,
    canAbsen: privileged || whitelisted || member,
    finance: privileged,
  };
}

// ─── Daftar akses per guru dari menu_permissions ────────────────────────────

export interface IdentitasAksesUser {
  email?: string | null;
  uid?: string | null;
}

/**
 * Apakah JSON daftar (allowed_users/denied_users) memuat identitas user?
 * Server hanya mengenali email/uid — nama tidak ditegakkan.
 */
export function daftarMencakupUser(
  jsonDaftar: string | null | undefined,
  user: IdentitasAksesUser,
): boolean {
  if (!jsonDaftar) return false;
  let daftar: unknown;
  try {
    daftar = JSON.parse(jsonDaftar);
  } catch {
    return false;
  }
  if (!Array.isArray(daftar)) return false;

  const email = (user.email || '').toLowerCase().trim();
  const uid = (user.uid || '').trim().toLowerCase();
  return daftar.some(entry => {
    const raw = String(entry ?? '').trim().toLowerCase();
    if (!raw) return false;
    return (email !== '' && raw === email) || (uid !== '' && raw === uid);
  });
}

/** Petugas absensi = masuk allowed_users dan TIDAK masuk denied_users. */
export function bolehJadiPetugasAbsensi(
  allowedJson: string | null | undefined,
  deniedJson: string | null | undefined,
  user: IdentitasAksesUser,
): boolean {
  return daftarMencakupUser(allowedJson, user) && !daftarMencakupUser(deniedJson, user);
}
