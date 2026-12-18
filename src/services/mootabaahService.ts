import { formatInstitution } from '@/lib/utils';
import { getJuzFromSurahAndAyah } from '@/utils/quranData';
import { bulkUpsertStudentsD1 } from '@/services/studentSyncService';
import { sessionFetch } from '@/services/sipaksaApi';
import { timeoutSignal } from '@/utils/fetchTimeout';
import { calculateLinesFromSetoranList, BatchSetoranInput, SetoranCalculationSummary } from '@/utils/quranLineCounter';

export const MOOTABAAH_API_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_MOOTABAAH_API_URL
  : undefined) || 'https://mootabaah.pages.dev';

const MOOTABAAH_API_KEY = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_MOOTABAAH_API_KEY
  : undefined) || '';

/** Header untuk request ke Mootabaah — GET pakai X-API-Key, POST juga */
const mootabaahHeaders = (extra?: Record<string, string>): Record<string, string> => ({
  ...(MOOTABAAH_API_KEY ? { 'X-API-Key': MOOTABAAH_API_KEY } : {}),
  ...extra,
});

const D1_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

export interface MootabaahStudent {
  nik: string;
  namaSiswa: string;
  kelas: string;
  guruHalaqoh: string;
  lembaga: string;
  totalHafalan?: string;
  updatedAt?: string;
  nisn?: string;
  nis?: string;
  jenisKelamin?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  tempatLahir?: string;
  tanggallahir?: any;
  tanggalLahir?: any;
  kontakWali?: string;
}

// Helper to clean identifiers from Excel scientific notation (e.g. 1.67114E+15 -> 1671140000000000)
export const cleanIdentifier = (val: any): string => {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(str)) {
    try {
      const num = Number(str);
      if (!isNaN(num)) {
        str = BigInt(Math.round(num)).toString();
      }
    } catch {
      // ignore
    }
  }
  return str;
};

// Helper to normalize identifiers by removing leading zeros for consistent matching
export const normalizeIdentifier = (val: any): string => {
  const cleaned = cleanIdentifier(val);
  if (!cleaned) return '';
  return cleaned.replace(/^0+/, '') || cleaned;
};

// Helper to sanitize keys for Firebase RTDB paths
export const sanitizeFirebaseKey = (key: any): string => {
  const cleaned = cleanIdentifier(key);
  return cleaned.replace(/[.#$/[\]]/g, '_').trim();
};

// Helper to convert Excel date values or alternate date formats to YYYY-MM-DD
const parseDateValue = (dateVal: any): string => {
  if (!dateVal) return "";
  if (typeof dateVal === 'number' || (!isNaN(Number(dateVal)) && !String(dateVal).includes('-') && !String(dateVal).includes('/'))) {
    const num = Number(dateVal);
    const date = new Date(Math.round((num - 25569) * 86400 * 1000));
    return date.toISOString().split('T')[0];
  }
  const dateStr = String(dateVal).trim();
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3 && parts[2].length === 4) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
  }
  return dateStr;
};

export const mootabaahService = {
  /**
   * Fetch profiles for a specific institution from Mootabaah Cloudflare API (data-tahfidz.pages.dev)
   */
  async fetchProfiles(level: 'sd' | 'smp' | 'sma' | 'mta'): Promise<MootabaahStudent[]> {
    try {
      const response = await fetch(`${MOOTABAAH_API_BASE_URL}/api/profil?jenjang=${level}&limit=200000`, {
        headers: mootabaahHeaders(),
        signal: timeoutSignal(10000)
      });
      if (response.ok) {
        const items = await response.json();
        if (Array.isArray(items) && items.length > 0) {
          const parsedProfiles: MootabaahStudent[] = items.map((it: any) => {
            const p = typeof it.payload === 'string' ? JSON.parse(it.payload) : (it.payload || {});
            return {
              ...p,
              nik: cleanIdentifier(p.nik || ''),
              nis: cleanIdentifier(p.nis || ''),
              nisn: cleanIdentifier(p.nisn || ''),
              namaSiswa: p.namaSiswa || p.nama || '',
              kelas: p.kelas || '',
              guruHalaqoh: p.guruHalaqoh || p.namaHalaqoh || '',
              lembaga: p.lembaga || (level === 'sd' ? 'SDITA' : level === 'smp' ? 'SMPITA' : level === 'sma' ? 'SMAITA' : 'MTA'),
              totalHafalan: p.totalHafalan !== undefined && p.totalHafalan !== null ? String(p.totalHafalan) : undefined,
              updatedAt: it.updated_at || it.created_at || p.updatedAt
            };
          }).filter(p => p.namaSiswa || p.nik || p.nisn);

          return parsedProfiles;
        }
      }
    } catch (apiError) {
      console.warn(`[mootabaahService] fetchProfiles for ${level} failed:`, apiError);
    }
    return [];
  },

  /**
   * Fetch total hafalan for a specific level and teacher from Cloudflare API
   */
  async fetchTotalHafalan(level: 'sd' | 'smp' | 'sma' | 'mta', teacherName: string): Promise<any[]> {
    try {
      const bulk = await this.fetchBulkTotalHafalan(level);
      return bulk[teacherName] || [];
    } catch (error) {
      console.error(`Error fetching total hafalan for ${teacherName}:`, error);
      return [];
    }
  },

  /**
   * Fetch all total hafalan for a level directly from Cloudflare API via profil endpoint
   */
  async fetchBulkTotalHafalan(level: 'sd' | 'smp' | 'sma' | 'mta'): Promise<Record<string, any>> {
    const result: Record<string, any> = {};

    try {
      const profiles = await this.fetchProfiles(level);
      profiles.forEach(p => {
        const teacher = p.guruHalaqoh || 'Umum';
        const studentName = p.namaSiswa;
        if (!studentName) return;

        if (!result[teacher]) result[teacher] = {};
        if (!result[teacher][studentName]) {
          result[teacher][studentName] = {
            nama: studentName,
            namaSiswa: studentName,
            nik: p.nik || '',
            nis: p.nis || '',
            nisn: p.nisn || '',
            kelas: p.kelas || '',
            totalHafalan: p.totalHafalan || '0'
          };
        } else if (p.totalHafalan && (!result[teacher][studentName].totalHafalan || result[teacher][studentName].totalHafalan === '0')) {
          result[teacher][studentName].totalHafalan = p.totalHafalan;
        }
      });
    } catch (e) {
      console.warn(`[mootabaahService] fetchBulkTotalHafalan error for ${level}:`, e);
    }

    return result;
  },

  /**
   * Fetch list of student names from Cloudflare API
   */
  async fetchListNama(level: 'sd' | 'smp' | 'sma' | 'mta'): Promise<any[]> {
    try {
      const profiles = await this.fetchProfiles(level);
      return profiles.map(p => ({ namaSiswa: p.namaSiswa, nik: p.nik, kelas: p.kelas }));
    } catch (error) {
      console.error(`Error fetching list nama for ${level}:`, error);
      return [];
    }
  },

  /**
   * Sync all students for a level
   */
  async syncAllByLevel(level: 'sd' | 'smp' | 'sma' | 'mta', onProgress?: (msg: string) => void) {
    onProgress?.(`Mengambil profil santri ${level.toUpperCase()} dari Cloudflare...`);
    const profiles = await this.fetchProfiles(level);

    const validProfiles = profiles.filter(p => p !== null && typeof p === 'object');

    if (validProfiles.length === 0) {
      onProgress?.(`Tidak ada profil ditemukan untuk ${level.toUpperCase()}.`);
      return;
    }

    onProgress?.(`Ditemukan ${validProfiles.length} santri. Mengambil seluruh data hafalan ${level.toUpperCase()} dari Mootabaah...`);
    const bulkHafalan = await this.fetchBulkTotalHafalan(level);

    const profileNameMap: Record<string, MootabaahStudent> = {};
    validProfiles.forEach(p => {
      if (p.namaSiswa) {
        profileNameMap[p.namaSiswa.toLowerCase().trim()] = p;
      }
      const cNik = cleanIdentifier(p.nik);
      const cNisn = cleanIdentifier(p.nisn);
      const cNis = cleanIdentifier(p.nis);
      if (cNik) profileNameMap[cNik] = p;
      if (cNisn) profileNameMap[cNisn] = p;
      if (cNis && cNis !== '-') profileNameMap[cNis] = p;
    });

    const allHafalanData: Record<string, any> = {};

    Object.entries(bulkHafalan).forEach(([teacherName, studentsMap]) => {
      if (!studentsMap || typeof studentsMap !== 'object') return;
      Object.entries(studentsMap).forEach(([studentName, info]: [string, any]) => {
        if (!info || typeof info !== 'object') return;

        const cleanInfo = {
          teacherName,
          totalHafalan: info.totalHafalan !== undefined ? String(info.totalHafalan) : "0",
          ...info
        };

        const updateIfHigher = (key: string) => {
          const cleanKey = key.toLowerCase().trim();
          if (!cleanKey) return;
          const existing = allHafalanData[cleanKey];
          if (!existing || parseFloat(cleanInfo.totalHafalan) > parseFloat(existing.totalHafalan)) {
            allHafalanData[cleanKey] = cleanInfo;
          }
        };

        if (info.nik) updateIfHigher(cleanIdentifier(info.nik));
        if (info.nisn) updateIfHigher(cleanIdentifier(info.nisn));
        updateIfHigher(studentName);
        if (info.nama && typeof info.nama === 'string') updateIfHigher(info.nama);
        if (info.namaSiswa && typeof info.namaSiswa === 'string') updateIfHigher(info.namaSiswa);

        const profileByName = profileNameMap[studentName.toLowerCase().trim()];
        if (profileByName) {
          const pNik = cleanIdentifier(profileByName.nik);
          const pNisn = cleanIdentifier(profileByName.nisn);
          const pNis = cleanIdentifier(profileByName.nis);
          if (pNik) updateIfHigher(pNik);
          if (pNisn) updateIfHigher(pNisn);
          if (pNis && pNis !== '-') updateIfHigher(pNis);
        }
      });
    });

    onProgress?.(`Membaca database santri Cloudflare D1 untuk pemetaan...`);
    const localStudents: Record<string, any> = {};
    try {
      const d1Res = await sessionFetch(`${D1_BASE_URL}/api/students?status=all&limit=5000`);
      if (d1Res.ok) {
        const d1Data = await d1Res.json();
        if (d1Data.ok && Array.isArray(d1Data.data)) {
          d1Data.data.forEach((s: any) => {
            if (s && s.id) localStudents[s.id] = s;
          });
        }
      }
    } catch (e) {
      console.warn('Error fetching students from D1:', e);
    }

    const nikToKeyMap: Record<string, string[]> = {};
    const nameToKeyMap: Record<string, string[]> = {};
    const nisnToKeyMap: Record<string, string[]> = {};
    const nisToKeyMap: Record<string, string[]> = {};

    Object.entries(localStudents).forEach(([key, val]: [string, any]) => {
      if (!val || typeof val !== 'object') return;
      const localNik = normalizeIdentifier(val.nik || val.NIK);
      if (localNik) { if (!nikToKeyMap[localNik]) nikToKeyMap[localNik] = []; nikToKeyMap[localNik].push(key); }
      const localNisn = normalizeIdentifier(val.nisn || val.NISN);
      if (localNisn) { if (!nisnToKeyMap[localNisn]) nisnToKeyMap[localNisn] = []; nisnToKeyMap[localNisn].push(key); }
      const localNis = normalizeIdentifier(val.nis || val.NIS);
      if (localNis) { if (!nisToKeyMap[localNis]) nisToKeyMap[localNis] = []; nisToKeyMap[localNis].push(key); }
      const localName = val.nama || val.Nama || val.name;
      if (localName) {
        const k = String(localName).toLowerCase().trim();
        if (!nameToKeyMap[k]) nameToKeyMap[k] = [];
        nameToKeyMap[k].push(key);
        const kNorm = k.replace(/[^a-z0-9]/g, "");
        if (kNorm && kNorm !== k) {
          if (!nameToKeyMap[kNorm]) nameToKeyMap[kNorm] = [];
          nameToKeyMap[kNorm].push(key);
        }
      }
    });

    onProgress?.(`Mensinkronisasi data ke database...`);
    let count = 0;
    const d1StudentsToUpsert: any[] = [];

    for (const student of validProfiles) {
      const rawNik = cleanIdentifier(student.nik || '');
      const rawNisn = cleanIdentifier(student.nisn || '');
      const rawNis = cleanIdentifier(student.nis || '');
      const normNik = normalizeIdentifier(student.nik || '');
      const normNisn = normalizeIdentifier(student.nisn || '');
      const normNis = normalizeIdentifier(student.nis || '');

      if (!normNik && !normNisn && !normNis && !student.namaSiswa) continue;

      const cleanStudentName = student.namaSiswa ? student.namaSiswa.toLowerCase().trim() : '';
      const normStudentName = cleanStudentName.replace(/[^a-z0-9]/g, '');
      const hafalanKey = rawNik || normNik || rawNisn || normNisn || cleanStudentName;
      const hafalan = (hafalanKey ? allHafalanData[hafalanKey] : null) || (cleanStudentName ? allHafalanData[cleanStudentName] : null);

      const targetLevelInst = formatInstitution(student.lembaga || (level === 'sd' ? 'SDITA' : level === 'smp' ? 'SMPITA' : level === 'sma' ? 'SMAITA' : 'MTA'));
      const institution = targetLevelInst;
      const resolvedTeacher = student.guruHalaqoh || hafalan?.teacherName || "";
      const resolvedKelas = student.kelas || hafalan?.kelas || "";

      const isValidTargetKey = (k: string): boolean => {
        const candidate = localStudents[k];
        if (!candidate) return false;
        const candidateInst = formatInstitution(candidate.tingkat || candidate.institution || '');
        if (candidateInst && targetLevelInst && candidateInst !== targetLevelInst) return false;
        const cCandidateNik = normalizeIdentifier(candidate.nik);
        // Hanya tolak NIK jika keduanya merupakan 16 digit lengkap dan berbeda
        if (cCandidateNik && normNik && cCandidateNik !== normNik) {
          if (cCandidateNik.length === 16 && normNik.length === 16) {
            return false;
          }
        }
        return true;
      };

      const targetKeys = new Set<string>();

      if (normNik) {
        (nikToKeyMap[normNik] || []).filter(k => isValidTargetKey(k)).forEach(k => targetKeys.add(sanitizeFirebaseKey(k)));
      }
      if (targetKeys.size === 0 && normNisn) {
        (nisnToKeyMap[normNisn] || []).filter(k => isValidTargetKey(k)).forEach(k => targetKeys.add(sanitizeFirebaseKey(k)));
      }
      if (targetKeys.size === 0 && normNis) {
        (nisToKeyMap[normNis] || []).filter(k => isValidTargetKey(k)).forEach(k => targetKeys.add(sanitizeFirebaseKey(k)));
      }
      if (targetKeys.size === 0 && cleanStudentName) {
        (nameToKeyMap[cleanStudentName] || []).filter(k => isValidTargetKey(k)).forEach(k => targetKeys.add(sanitizeFirebaseKey(k)));
      }
      if (targetKeys.size === 0 && normStudentName) {
        (nameToKeyMap[normStudentName] || []).filter(k => isValidTargetKey(k)).forEach(k => targetKeys.add(sanitizeFirebaseKey(k)));
      }

      // KESELAMATAN: Tarik Hafalan TIDAK BOLEH meng-insert santri baru sembarangan jika tidak ada di SiPAKSa.
      if (targetKeys.size === 0) {
        console.warn(`[mootabaahService] Santri "${student.namaSiswa}" (${institution}) tidak ditemukan di SiPAKSa, dilewati agar tidak membuat duplikat.`);
        continue;
      }

      const resolvedTotalHafalan = (student.totalHafalan !== undefined && student.totalHafalan !== null && String(student.totalHafalan).trim() !== "")
        ? String(student.totalHafalan)
        : (hafalan?.totalHafalan !== undefined && hafalan?.totalHafalan !== null ? String(hafalan.totalHafalan) : "0");

      targetKeys.forEach((targetKey) => {
        const existingStudent = localStudents[targetKey];
        if (!existingStudent) return;

        const upsertItem: any = {
          id: targetKey,
          nama: existingStudent.nama || student.namaSiswa,
          kelas: resolvedKelas || existingStudent.kelas || '',
          tingkat: existingStudent.tingkat || institution,
          totalHafalan: parseFloat(resolvedTotalHafalan) || 0,
          status: existingStudent.status || 'Aktif',
          updatedAt: student.updatedAt || hafalan?.updatedAt || new Date().toISOString(),
        };
        // Jangan timpa guruHalaqah resmi SiPAKSa dengan data pendek/cacat dari Mootabaah.
        // Nama guru di SiPAKSa sudah divalidasi admin dan harus dipertahankan.
        if (resolvedTeacher && !existingStudent.guruHalaqah) {
          upsertItem.guruHalaqah = resolvedTeacher;
        } else if (existingStudent.guruHalaqah) {
          upsertItem.guruHalaqah = existingStudent.guruHalaqah;
        }
        // Pertahankan data resmi SiPAKSa agar tidak tertimpa data terpotong/cacat dari Mootabaah
        if (existingStudent.nik) {
          upsertItem.nik = existingStudent.nik;
        } else if (rawNik && rawNik.length === 16) {
          upsertItem.nik = rawNik;
        }
        if (existingStudent.nisn) {
          upsertItem.nisn = existingStudent.nisn;
        } else if (student.nisn) {
          upsertItem.nisn = String(student.nisn).trim();
        }
        if (existingStudent.nis) {
          upsertItem.nis = existingStudent.nis;
        } else if (student.nis && String(student.nis).trim() !== '-') {
          upsertItem.nis = String(student.nis).trim();
        }
        if (existingStudent.jenisKelamin) {
          upsertItem.jenisKelamin = existingStudent.jenisKelamin;
        } else if (student.jenisKelamin) {
          let jk = String(student.jenisKelamin).trim();
          if (jk === 'Laki-laki' || jk === 'Laki-Laki') jk = 'L';
          else if (jk === 'Perempuan') jk = 'P';
          upsertItem.jenisKelamin = jk;
        }
        if (existingStudent.dormitory) upsertItem.dormitory = existingStudent.dormitory;
        if (existingStudent.alamat) upsertItem.alamat = existingStudent.alamat;
        else if (student.alamat) upsertItem.alamat = String(student.alamat).trim();
        if (existingStudent.namaAyah) upsertItem.namaAyah = existingStudent.namaAyah;
        else if (student.namaAyah) upsertItem.namaAyah = String(student.namaAyah).trim();
        if (existingStudent.namaIbu) upsertItem.namaIbu = existingStudent.namaIbu;
        else if (student.namaIbu) upsertItem.namaIbu = String(student.namaIbu).trim();
        if (existingStudent.tempatLahir) upsertItem.tempatLahir = existingStudent.tempatLahir;
        else if (student.tempatLahir) upsertItem.tempatLahir = String(student.tempatLahir).trim();
        if (existingStudent.hpOrtu) upsertItem.hpOrtu = existingStudent.hpOrtu;
        else if (student.kontakWali) upsertItem.hpOrtu = String(student.kontakWali).trim();
        if (existingStudent.tanggalLahir) {
          upsertItem.tanggalLahir = existingStudent.tanggalLahir;
        } else {
          const dobVal = student.tanggallahir || student.tanggalLahir;
          if (dobVal) upsertItem.tanggalLahir = parseDateValue(dobVal);
        }
        d1StudentsToUpsert.push(upsertItem);
      });

      count++;
    }

    if (d1StudentsToUpsert.length > 0) {
      onProgress?.(`Menyimpan ${d1StudentsToUpsert.length} data hafalan santri ke Cloudflare D1...`);
      await bulkUpsertStudentsD1(d1StudentsToUpsert);
    }

    onProgress?.(`Selesai! ${count} data santri telah disinkronkan ke Cloudflare D1.`);
  },

  /**
   * Cleanup any duplicate orphan records created by previous syncs
   */
  async cleanupDuplicateStudents(): Promise<number> {
    return 0;
  },

  /**
   * Fetch daily setoran history for a specific student from Mootabaah Cloudflare API
   */
  async fetchSetoranHistoryFromMootabaah(
    lembaga?: string,
    guruHalaqah?: string,
    studentName?: string,
    nik?: string,
    nisn?: string
  ): Promise<any[]> {
    if (!studentName) return [];

    const cleanStudentName = studentName.toLowerCase().trim();
    const normStudentName = cleanStudentName.replace(/[^a-z0-9]/g, '');
    const cleanNik = nik ? String(nik).trim() : '';
    const cleanNisn = nisn ? String(nisn).trim() : '';

    const levelsToTry: ('sd' | 'smp' | 'sma' | 'mta')[] = [];
    if (lembaga) {
      const cleanLembaga = lembaga.toLowerCase().trim();
      if (cleanLembaga.includes('mta')) levelsToTry.push('mta');
      else if (cleanLembaga.includes('sd')) levelsToTry.push('sd');
      else if (cleanLembaga.includes('smp')) levelsToTry.push('smp');
      else if (cleanLembaga.includes('sma')) levelsToTry.push('sma');
    }
    (['smp', 'sd', 'sma', 'mta'] as const).forEach(lvl => {
      if (!levelsToTry.includes(lvl)) levelsToTry.push(lvl);
    });

    const historyList: any[] = [];
    const seenIds = new Set<string>();

    // Ambil 90 hari terakhir — cukup untuk riwayat santri, jauh lebih ringan dari limit=200000
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    for (const lvl of levelsToTry) {
      try {
        const res = await fetch(
          `${MOOTABAAH_API_BASE_URL}/api/setoran?jenjang=${lvl}&start=${startDate}&end=${endDate}&limit=200000`,
          { headers: mootabaahHeaders(), signal: timeoutSignal(8000) }
        );
        if (res.ok) {
          const items = await res.json();
          if (Array.isArray(items) && items.length > 0) {
            items.forEach((it: any) => {
              const p = typeof it.payload === 'string' ? JSON.parse(it.payload) : (it.payload || {});
              const itemStudent = (p.namaSiswa || it.santri || '').toLowerCase().trim();
              const normKey = itemStudent.replace(/[^a-z0-9]/g, '');
              const itemNik = cleanIdentifier(p.nik);
              const itemNisn = cleanIdentifier(p.nisn);

              let matched = false;
              if (normKey === normStudentName) matched = true;
              else if (cleanNik && itemNik && itemNik === cleanNik) matched = true;
              else if (cleanNisn && itemNisn && itemNisn === cleanNisn) matched = true;
              else if (normStudentName.length >= 5 && normKey.length >= 5 && (normKey.includes(normStudentName) || normStudentName.includes(normKey))) matched = true;

              if (matched) {
                const uniqueId = `${it.tanggal || p.tanggal}-${it.santri || p.namaSiswa}`;
                if (seenIds.has(uniqueId)) return;
                seenIds.add(uniqueId);

                const details: string[] = [];
                if (p.namaSurat1 || p.namaSurat) {
                  const s1 = p.namaSurat1 || p.namaSurat;
                  const range1 = (p.surat1Dari || p.ayat) ? ` (Ayat ${(p.surat1Dari || p.ayat)} - ${p.surat1Ke || p.ayatKe || p.surat1Dari || p.ayat})` : '';
                  details.push(`${s1}${range1}`);
                }
                if (p.namaSurat2) {
                  const range2 = p.surat2Dari ? ` (Ayat ${p.surat2Dari} - ${p.surat2Ke || p.surat2Dari})` : '';
                  details.push(`${p.namaSurat2}${range2}`);
                }

                const mainDetail = details.join(' & ');
                const meta: string[] = [];
                if (p.kelancaran) meta.push(`Kelancaran: ${p.kelancaran}`);
                if (p.kesalahan !== undefined && p.kesalahan !== null && p.kesalahan !== '') meta.push(`Kesalahan: ${p.kesalahan}`);
                if (p.jamSetoran) meta.push(`Jam: ${p.jamSetoran}`);
                if (p.kehadiran && p.kehadiran !== 'hadir') meta.push(`Status: ${p.kehadiran}`);

                const parsedKeterangan = [mainDetail, meta.join(' · '), p.keterangan].filter(Boolean).join(' · ');

                const surahName = p.namaSurat1 || p.namaSurat || '';
                const startVerse = p.surat1Dari || p.ayat || '';
                const rawJuz = p.juz || p.juzHafalan || p.juzSetoran || p.juz1 || '';
                const computedJuz = rawJuz && rawJuz !== '-' ? String(rawJuz) : getJuzFromSurahAndAyah(surahName, startVerse || mainDetail);

                historyList.push({
                  id: uniqueId,
                  tanggal: p.tanggal || p.tanggalSetor || it.tanggal,
                  juz: computedJuz,
                  surat: surahName,
                  namaSurat: surahName,
                  awalAyat: startVerse,
                  akhirAyat: p.surat1Ke || p.ayatKe || p.surat1Dari || p.ayat || '',
                  keterangan: parsedKeterangan,
                  guruHalaqah: p.guruHalaqoh || it.halaqoh || guruHalaqah || ''
                });
              }
            });

            if (historyList.length > 0) {
              return historyList.sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 30);
            }
          }
        }
      } catch (apiErr) {
        console.warn(`[mootabaahService] Setoran history for ${lvl} failed:`, apiErr);
      }
    }

    return historyList.sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 30);
  },

  /**
   * Universal alias supporting both calling conventions
   */
  async fetchSetoranHistory(
    arg1?: string,
    arg2?: string,
    arg3?: string,
    arg4?: string,
    arg5?: string
  ): Promise<any[]> {
    const isFirstArgLembaga = arg1 && /^(sd|smp|sma|mta|sdita|smpita|smaita)$/i.test(arg1.trim());
    if (isFirstArgLembaga) {
      return this.fetchSetoranHistoryFromMootabaah(arg1, arg2, arg3, arg4, arg5);
    } else {
      return this.fetchSetoranHistoryFromMootabaah(arg5, arg2, arg1, arg3, arg4);
    }
  },

  /**
   * Fetch all setoran entries from Mootabaah Cloudflare API for a specific date
   */
  async fetchDailySetoranByDate(targetDate: string): Promise<any[]> {
    if (!targetDate) return [];
    const levels: ('sd' | 'smp' | 'sma' | 'mta')[] = ['smp', 'sd', 'sma', 'mta'];
    const results: any[] = [];

    for (const lvl of levels) {
      try {
        const res = await fetch(`${MOOTABAAH_API_BASE_URL}/api/setoran?jenjang=${lvl}&date=${targetDate}`, {
          headers: mootabaahHeaders(),
          signal: timeoutSignal(6000)
        });
        if (res.ok) {
          const items = await res.json();
          if (Array.isArray(items)) {
            items.forEach((item: any) => {
              const p = typeof item.payload === 'string' ? JSON.parse(item.payload) : (item.payload || {});
              results.push({
                level: lvl,
                teacher: p.guruHalaqoh || p.namaHalaqoh || item.halaqoh || '',
                studentKey: item.santri || p.namaSiswa || '',
                studentName: p.namaSiswa || p.nama || item.santri || '',
                kelas: p.kelas || '',
                nik: p.nik || '',
                nisn: p.nisn || '',
                tanggal: item.tanggal || p.tanggal || targetDate,
                jamSetoran: p.jamSetoran || p.jam || '',
                namaSurat1: p.namaSurat1 || p.namaSurat || p.suratData || '',
                surat1Dari: p.surat1Dari || p.ayat || p.juzdari || '',
                surat1Ke: p.surat1Ke || p.ayatKe || p.juzke || '',
                totalSetoran: p.totalSetoran || 0,
                kelancaran: p.kelancaran || '',
                kesalahan: p.kesalahan !== undefined ? p.kesalahan : null,
                kehadiran: p.kehadiran || 'hadir',
                keterangan: p.keterangan || ''
              });
            });
          }
        }
      } catch (e) {
        console.warn(`[mootabaahService] Daily setoran failed for ${lvl} on ${targetDate}:`, e);
      }
    }

    return results;
  },

  /**
   * Fetch daily Murojaah entries from Cloudflare API
   */
  async fetchDailyMurojaahByDate(targetDate: string, level?: 'sd' | 'smp' | 'sma' | 'mta'): Promise<any[]> {
    const levels = level ? [level] : (['smp', 'sd', 'sma', 'mta'] as const);
    const results: any[] = [];
    for (const lvl of levels) {
      try {
        const res = await fetch(`${MOOTABAAH_API_BASE_URL}/api/murojaah?jenjang=${lvl}&date=${targetDate}`, {
          headers: mootabaahHeaders(),
          signal: timeoutSignal(5000)
        });
        if (res.ok) {
          const items = await res.json();
          if (Array.isArray(items)) {
            items.forEach((it: any) => {
              const p = typeof it.payload === 'string' ? JSON.parse(it.payload) : (it.payload || {});
              results.push({ level: lvl, id: it.id, tanggal: it.tanggal || targetDate, halaqoh: it.halaqoh || p.guruHalaqoh || '', santri: it.santri || p.namaSiswa || '', payload: p });
            });
          }
        }
      } catch (e) {
        console.warn(`[mootabaahService] Error fetching murojaah for ${lvl}:`, e);
      }
    }
    return results;
  },

  /**
   * Fetch daily Hadits entries from Cloudflare API
   */
  async fetchDailyHaditsByDate(targetDate: string, level?: 'sd' | 'smp' | 'sma' | 'mta'): Promise<any[]> {
    const levels = level ? [level] : (['smp', 'sd', 'sma', 'mta'] as const);
    const results: any[] = [];
    for (const lvl of levels) {
      try {
        const res = await fetch(`${MOOTABAAH_API_BASE_URL}/api/hadits?jenjang=${lvl}&date=${targetDate}`, {
          headers: mootabaahHeaders(),
          signal: timeoutSignal(5000)
        });
        if (res.ok) {
          const items = await res.json();
          if (Array.isArray(items)) {
            items.forEach((it: any) => {
              const p = typeof it.payload === 'string' ? JSON.parse(it.payload) : (it.payload || {});
              results.push({ level: lvl, id: it.id, tanggal: it.tanggal || targetDate, halaqoh: it.halaqoh || '', santri: it.santri || p.nama || '', payload: p });
            });
          }
        }
      } catch (e) {
        console.warn(`[mootabaahService] Error fetching hadits for ${lvl}:`, e);
      }
    }
    return results;
  },

  /**
   * Fetch daily Absen entries from Cloudflare API
   */
  async fetchDailyAbsenByDate(targetDate: string, level?: 'sd' | 'smp' | 'sma' | 'mta'): Promise<any[]> {
    const levels = level ? [level] : (['smp', 'sd', 'sma', 'mta'] as const);
    const results: any[] = [];
    for (const lvl of levels) {
      try {
        const res = await fetch(`${MOOTABAAH_API_BASE_URL}/api/absen?jenjang=${lvl}&date=${targetDate}`, {
          headers: mootabaahHeaders(),
          signal: timeoutSignal(5000)
        });
        if (res.ok) {
          const items = await res.json();
          if (Array.isArray(items)) {
            items.forEach((it: any) => {
              const p = typeof it.payload === 'string' ? JSON.parse(it.payload) : (it.payload || {});
              results.push({ level: lvl, id: it.id, tanggal: it.tanggal || targetDate, kunci: it.kunci, payload: p });
            });
          }
        }
      } catch (e) {
        console.warn(`[mootabaahService] Error fetching absen for ${lvl}:`, e);
      }
    }
    return results;
  },

  /**
   * Fetch daftar unik Guru Halaqoh dari Mootabaah Cloudflare API.
   */
  async fetchMootabaahTeachers(): Promise<string[]> {
    const teachers = new Set<string>();
    const levels: ('sd' | 'smp' | 'sma' | 'mta')[] = ['sd', 'smp', 'sma', 'mta'];

    await Promise.all(levels.map(async (lvl) => {
      try {
        const profiles = await this.fetchProfiles(lvl);
        profiles.forEach(p => {
          const name = (p.guruHalaqoh || '').trim();
          if (name) teachers.add(name);
        });
      } catch (e) {
        console.warn(`[mootabaahService] fetchMootabaahTeachers error for ${lvl}:`, e);
      }
    }));

    return Array.from(teachers).sort();
  }
};
