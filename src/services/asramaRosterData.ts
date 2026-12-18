import asramaRosterJson from './asramaRoster.json';

/**
 * Master Data Roster Asrama Resmi Ponpes Islamic Centre At-Tauhid
 * Sumber: Anggota 7 Asrama (Abu Bakar, Ali, Sa'ad, Sa'id, Umar, Ustman, Zaid)
 */

export const ASRAMA_ROSTER_MAP: Record<string, string> = asramaRosterJson as Record<string, string>;

export function getKnownAsramaForStudent(student?: {
  id?: string;
  id_santri?: string;
  nis?: string;
  nama?: string;
}): string | undefined {
  if (!student) return undefined;

  // 1. Cek berdasarkan NIS
  if (student.nis) {
    const byNis = ASRAMA_ROSTER_MAP[`nis:${student.nis.trim()}`];
    if (byNis) return byNis;
  }

  // 2. Cek berdasarkan ID / Firebase ID / D1 ID
  if (student.id) {
    const byId = ASRAMA_ROSTER_MAP[`id:${student.id.trim()}`];
    if (byId) return byId;
  }

  // 3. Cek berdasarkan ID Santri SiPAKSa
  if (student.id_santri) {
    const byIdSantri = ASRAMA_ROSTER_MAP[`id:${student.id_santri.trim()}`];
    if (byIdSantri) return byIdSantri;
  }

  // 4. Cek berdasarkan Nama Lengkap (lowercase trimmed)
  if (student.nama) {
    const nameKey = `name:${student.nama.toLowerCase().trim()}`;
    const byName = ASRAMA_ROSTER_MAP[nameKey];
    if (byName) return byName;
  }

  return undefined;
}

/**
 * Resolver cerdas status asrama santri untuk seluruh modul SiPAKSa.
 * Mengintegrasikan data D1, roster 7 asrama, dan aturan bisnis Ponpes IC At-Tauhid:
 * - SDITA selalu 'Non Asrama' (sekolah pulang-pergi).
 * - MTA wajib 'Asrama' (program Manzhumah Takhoshush Al-Qur'an 30 Juz mukim).
 * - SMPITA & SMAITA yang terdaftar di gedung asrama tertentu dikembalikan nama asramanya.
 */
export function resolveStudentDormitory(s: any, tingkat?: string): string {
  if (!s) return 'Non Asrama';

  const t = String(tingkat || s.tingkat || s.lembaga || '').toUpperCase().trim();
  const rawDorm = String(s.dormitory || s.asrama || s.statusAsrama || '').trim();
  const lowerDorm = rawDorm.toLowerCase();

  // 1. Jika di data santri sudah tersimpan asrama spesifik yang valid (bukan Non Asrama, bukan '-')
  if (rawDorm && !lowerDorm.includes('non') && rawDorm !== '-') {
    if (lowerDorm === 'asrama') {
      // Periksa apakah santri terdaftar di nama gedung spesifik pada roster
      const specific = getKnownAsramaForStudent(s);
      if (specific && specific.toLowerCase() !== 'asrama') return specific;
      return 'Asrama';
    }
    return rawDorm.toLowerCase().startsWith('asrama')
      ? rawDorm
      : `Asrama ${rawDorm.charAt(0).toUpperCase() + rawDorm.slice(1)}`;
  }

  // 2. Jika rawDorm bernilai 'Non Asrama' / kosong, periksa apakah santri terdaftar di master roster asrama
  const rosterMatch = getKnownAsramaForStudent(s);
  if (rosterMatch) {
    return rosterMatch;
  }

  // 3. Fallback aturan bisnis resmi Ponpes IC At-Tauhid:
  // - SDITA / TK selalu Non Asrama
  if (t === 'SDITA' || t === 'SD' || t === 'TK' || t === 'TKTA') {
    return 'Non Asrama';
  }

  // - MTA (Manzhumah Takhoshush Al-Qur'an): Santri pondok tahfizh mukim -> WAJIB ASRAMA!
  if (t === 'MTA') {
    return 'Asrama';
  }

  // - SMPITA / SMAITA: pertahankan nilai rawDorm jika ada, fallback ke Non Asrama jika tidak di asrama
  return rawDorm || 'Non Asrama';
}
