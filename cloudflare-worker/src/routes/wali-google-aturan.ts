/**
 * Aturan murni tautan Google wali: kapan Google uid boleh diingat untuk
 * langsung masuk ke akun wali @ortu, dan kapan profil akun dianggap staf.
 * Tanpa import agar bisa diuji dengan Node (`check:wali-google`).
 */

const DOMAIN_WALI = '@ortu.icentre.id';

const PERAN_STAF = new Set([
  'super_admin', 'superadmin', 'admin', 'admin_asrama', 'kepala_sekolah', 'kepsek',
  'kesiswaan', 'kurikulum', 'keuangan', 'wali_kelas', 'guru_tahfidz', 'guru', 'musyrif',
  'tu', 'tata_usaha', 'petugas_monitor', 'penguji', 'pengurus_yayasan', 'viewer',
]);

export interface KandidatTautanGoogle {
  googleUid?: string | null;
  googleEmail?: string | null;
  waliUid?: string | null;
  waliEmail?: string | null;
  googleStaf?: boolean;
}

/**
 * Tautan hanya disimpan setelah verifikasi ID Santri + TTL lolos, untuk akun
 * wali keluarga `@ortu.icentre.id` yang berbeda dari uid Google. Akun staf
 * tidak pernah dipindahkan otomatis ke akun wali (peran staf tetap menang).
 */
export function bolehCatatTautanGoogle(kandidat: KandidatTautanGoogle): boolean {
  const googleUid = String(kandidat.googleUid ?? '').trim();
  const waliUid = String(kandidat.waliUid ?? '').trim();
  const googleEmail = String(kandidat.googleEmail ?? '').trim().toLowerCase();
  const waliEmail = String(kandidat.waliEmail ?? '').trim().toLowerCase();
  if (!googleUid || !waliUid || !googleEmail) return false;
  if (googleUid === waliUid) return false;
  if (!waliEmail.endsWith(DOMAIN_WALI)) return false;
  if (kandidat.googleStaf) return false;
  return true;
}

/** Token role/jabatan yang menandakan akun staf (bukan wali murni). */
export function tokenPeranStaf(nilai: unknown): boolean {
  const v = String(nilai ?? '').trim().toLowerCase();
  if (!v) return false;
  if (PERAN_STAF.has(v)) return true;
  return v.includes('admin')
    || v.includes('kepala sekolah')
    || v.includes('kepsek')
    || v.includes('guru')
    || v.includes('ustadz')
    || v.includes('musyrif')
    || v.includes('tata usaha')
    || v.includes('kesiswaan')
    || v.includes('kurikulum');
}

/** Periksa bukti staf pada baris profil `users` (kolom + raw_json). */
export function profilWaliStaf(peran: unknown, jabatan: unknown, raw: unknown): boolean {
  if (tokenPeranStaf(peran) || tokenPeranStaf(jabatan)) return true;
  if (!raw) return false;
  let parsed: any = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return false;
    }
  }
  if (!parsed || typeof parsed !== 'object') return false;
  const daftar = [
    ...(Array.isArray(parsed.roles) ? parsed.roles : []),
    ...(Array.isArray(parsed.positions) ? parsed.positions : []),
    parsed.role,
    parsed.position,
  ];
  return daftar.some(tokenPeranStaf);
}
