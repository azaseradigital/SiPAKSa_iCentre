/**
 * waliGoogleMerge.ts — aturan penggabungan akun Google wali ke akun keluarga.
 *
 * Kenapa modul ini ada: wali yang masuk lewat tombol Google mendapat uid Auth
 * baru (email Gmail), padahal keluarganya sudah punya akun wali `@ortu.icentre.id`
 * dari login manual. Tanpa aturan ini setiap login Google meninggalkan akun
 * kedua untuk anak yang sama. Modul sengaja tanpa impor agar bisa diuji Node.
 */

export const WALI_EMAIL_DOMAIN = '@ortu.icentre.id';

export interface AkunKeluargaKandidat {
  uid?: string | null;
  email?: string | null;
}

export function isAkunKeluargaWali(akun?: AkunKeluargaKandidat | null): boolean {
  const email = String(akun?.email || '').toLowerCase().trim();
  const uid = String(akun?.uid || '').trim();
  return Boolean(uid && email.endsWith(WALI_EMAIL_DOMAIN));
}

export function harusPindahKeAkunKeluarga(params: {
  currentUid: string;
  loginToken?: string | null;
  akunTertaut?: AkunKeluargaKandidat | null;
  hasStaffRole: boolean;
}): boolean {
  if (!params.loginToken) return false;
  if (params.hasStaffRole) return false;
  if (!isAkunKeluargaWali(params.akunTertaut)) return false;
  return String(params.akunTertaut?.uid || '').trim() !== String(params.currentUid || '').trim();
}

/**
 * Urutan ID santri pada profil wali: anak yang datanya baru dipakai login selalu
 * pertama (menjadi anak aktif), lalu tautan lama akun keluarga, saudara, dan
 * tautan lama akun sementara Google yang ikut dipindahkan.
 */
export function gabungIdSantri(
  studentId: string,
  existingIds: unknown,
  existingPrimary: unknown,
  saudara: Array<{ id?: unknown } | null | undefined> = [],
  tambahan: unknown[] = []
): string[] {
  const hasil: string[] = [];
  const tambah = (nilai: unknown) => {
    const id = String(nilai ?? '').trim();
    if (id && !hasil.includes(id)) hasil.push(id);
  };
  tambah(studentId);
  if (Array.isArray(existingIds)) existingIds.forEach(tambah);
  tambah(existingPrimary);
  for (const s of saudara) tambah(s?.id);
  tambahan.forEach(tambah);
  return hasil;
}
