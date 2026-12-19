/**
 * utils/guruHalaqahOptions.ts
 *
 * Daftar opsi filter "Guru Halaqah". Satu orang bisa merangkap Wali Kelas
 * dan Guru Tahfizh, sehingga jabatan di direktori staf tidak cukup sebagai
 * satu-satunya bukti. Staf dianggap guru halaqah bila jabatan/role bertanda
 * tahfizh/musyrif ATAU ia memegang penugasan halaqah (`assignedHalaqahId/Ids`).
 */

export interface StafKandidatGuruHalaqah {
  name?: string | null;
  position?: string | null;
  role?: string | null;
  assignedHalaqahId?: string | null;
  assignedHalaqahName?: string | null;
  assignedHalaqahIds?: string[] | null;
}

export function punyaPenugasanHalaqah(staf: StafKandidatGuruHalaqah | null | undefined): boolean {
  if (!staf) return false;
  if (String(staf.assignedHalaqahId ?? '').trim()) return true;
  if (String(staf.assignedHalaqahName ?? '').trim()) return true;
  if (Array.isArray(staf.assignedHalaqahIds)) {
    return staf.assignedHalaqahIds.some((id) => String(id ?? '').trim().length > 0);
  }
  return false;
}

function bertandaTahfizh(nilai?: string | null): boolean {
  const teks = String(nilai ?? '').toLowerCase();
  return (
    teks.includes('tahfizh') ||
    teks.includes('tahfidz') ||
    teks.includes('tahfiz') ||
    teks.includes('musyrif')
  );
}

export function isKandidatGuruHalaqah(staf: StafKandidatGuruHalaqah | null | undefined): boolean {
  if (!staf) return false;
  return (
    bertandaTahfizh(staf.position) ||
    bertandaTahfizh(staf.role) ||
    punyaPenugasanHalaqah(staf)
  );
}

export function susunOpsiGuruHalaqah(
  stafList: StafKandidatGuruHalaqah[] | null | undefined,
  bersihkanNama: (nama: string) => string = (nama) => nama.trim()
): string[] {
  const set = new Set<string>();
  for (const staf of stafList || []) {
    if (!staf) continue;
    const nama = String(staf.name ?? '').trim();
    if (!nama || !isKandidatGuruHalaqah(staf)) continue;
    const bersih = String(bersihkanNama(nama) ?? '').trim();
    if (bersih) set.add(bersih);
  }
  return Array.from(set).sort();
}
