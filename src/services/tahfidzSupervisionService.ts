import {
  staffApi,
  studentsApi,
  tahfidzAnnualSchedulesApi,
  tahfidzSupervisionsApi,
  tahfidzSupervisionSchedulesApi,
  tahfidzSupervisionTemplateApi,
} from './sipaksaApi';
import { 
  TahfidzSupervision, 
  TahfidzSupervisionSchedule, 
  Teacher,
  SupervisionCategory,
  SUPERVISION_CATEGORIES
} from '../types/tahfidzSupervision';

const cleanApiData = (data: any) => {
  return JSON.parse(JSON.stringify(data));
};

// ============================================
// SUPERVISION CRUD
// ============================================

export const getTahfidzSupervisions = async (institution?: string): Promise<TahfidzSupervision[]> => {
  return tahfidzSupervisionsApi.list(institution);
};

export const getTahfidzSupervisionById = async (id: string): Promise<TahfidzSupervision | null> => {
  try {
    if (!id) return null;
    return await tahfidzSupervisionsApi.get(id);
  } catch (error) {
    console.error('Error fetching supervision by ID:', error);
    return null;
  }
};

export const createTahfidzSupervision = async (data: Omit<TahfidzSupervision, 'id'>): Promise<string> => {
  const now = new Date().toISOString();
  const payload = cleanApiData({
    ...data,
    created_at: data.created_at || now,
    updated_at: now,
  });
  return tahfidzSupervisionsApi.save(payload);
};

export const updateTahfidzSupervision = async (id: string, data: Partial<TahfidzSupervision>): Promise<void> => {
  if (!id) return;
  const existing = await getTahfidzSupervisionById(id);
  if (!existing) throw new Error('Data supervisi tidak ditemukan di Cloudflare D1');
  const payload = cleanApiData({
    ...existing,
    ...data,
    id,
    updated_at: new Date().toISOString(),
  });
  await tahfidzSupervisionsApi.save(payload, id);
};

export const deleteTahfidzSupervision = async (id: string): Promise<void> => {
  if (!id) return;
  await tahfidzSupervisionsApi.delete(id);
};

// ============================================
// SCHEDULES CRUD
// ============================================

export const getSupervisionSchedules = async (): Promise<TahfidzSupervisionSchedule[]> => {
  return tahfidzSupervisionSchedulesApi.list();
};

export const createSupervisionSchedule = async (schedule: Omit<TahfidzSupervisionSchedule, 'id'>): Promise<string> => {
  const now = new Date().toISOString();
  const payload = cleanApiData({ ...schedule, created_at: now, updated_at: now });
  return tahfidzSupervisionSchedulesApi.save(payload);
};

export const updateSupervisionSchedule = async (id: string, data: Partial<TahfidzSupervisionSchedule>): Promise<void> => {
  if (!id) return;
  await tahfidzSupervisionSchedulesApi.save({ ...data, updated_at: new Date().toISOString() }, id);
};

export const deleteSupervisionSchedule = async (id: string): Promise<void> => {
  if (!id) return;
  await tahfidzSupervisionSchedulesApi.delete(id);
};

// ============================================
// ANNUAL SCHEDULE
// ============================================

export interface AnnualScheduleEntry {
  id?: string;
  year: number;
  month: number;
  month_name: string;
  target_supervisions: number;
  completed_supervisions: number;
  institution?: string;
  notes?: string;
}

export const getAnnualSchedules = async (year: number): Promise<AnnualScheduleEntry[]> => {
  return tahfidzAnnualSchedulesApi.list<AnnualScheduleEntry>(year);
};

export const saveAnnualSchedule = async (entry: AnnualScheduleEntry): Promise<void> => {
  const id = `${entry.year}_${entry.month}_${entry.institution || 'default'}`;
  await tahfidzAnnualSchedulesApi.save(cleanApiData({ ...entry, id }));
};

// ============================================
// ============================================
// TEACHERS LOOKUP (Filtered for Guru Tahfidz, Musyrif & Guru Halaqah)
// ============================================

export const getTeachersList = async (): Promise<Teacher[]> => {
  try {
    const combined: Teacher[] = [];
    const seenNames = new Set<string>();

    const isTahfidzTeacher = (position?: string, role?: string, assignedHalaqah?: any) => {
      const pos = (position || '').toLowerCase();
      const r = (role || '').toLowerCase();

      // Include if position/role mentions Tahfidz, Tahfizh, Musyrif, Guru, Pengampu, Al-Qur'an, Muhaffizh, etc.
      if (
        pos.includes('tahfizh') || 
        pos.includes('tahfidz') || 
        pos.includes('tahfiz') || 
        pos.includes('musyrif') ||
        pos.includes('musyrifah') ||
        pos.includes('al-qur\'an') ||
        pos.includes('qur\'an') ||
        pos.includes('quran') ||
        pos.includes('guru') ||
        pos.includes('pengampu') ||
        pos.includes('pengajar') ||
        pos.includes('muhaffizh') ||
        pos.includes('muhaffizhah') ||
        pos.includes('ustadz') ||
        pos.includes('ustadzah') ||
        r.includes('guru_tahfidz') ||
        r.includes('tahfidz') ||
        r.includes('tahfizh') ||
        r.includes('musyrif') ||
        r.includes('guru') ||
        (assignedHalaqah && (typeof assignedHalaqah === 'string' ? assignedHalaqah.trim().length > 0 : Array.isArray(assignedHalaqah) ? assignedHalaqah.length > 0 : true))
      ) {
        return true;
      }

      return false;
    };

    const addTeacher = (id: string, name: string, position?: string, role?: string, institution: string = '', assignedHalaqah?: any) => {
      if (!name || !name.trim()) return;

      // Skip generic admin accounts
      const nameLower = name.trim().toLowerCase();
      if (nameLower === 'admin' || nameLower === 'admin utama' || nameLower === 'super admin' || nameLower === 'administrator') return;

      // Strip Ustadz/Ustadzah prefix FIRST before any dedup or filtering
      let cleanName = name.trim().replace(/^(ustadzah|ustadz|usth\.?|ust\.?)\s+/i, '').trim();

      // Normalisasi nama Annur Rahmah
      const lowerTest = cleanName.toLowerCase();
      if (lowerTest.includes('annur rahmah') || lowerTest.includes('an nur rahmah') || lowerTest.includes('an-nur rahmah')) {
        cleanName = 'Annur Rahmah';
      }

      // Filter: include if criteria match or if position is not specified
      if (isTahfidzTeacher(position, role, assignedHalaqah)) {
        if (!seenNames.has(cleanName.toLowerCase())) {
          seenNames.add(cleanName.toLowerCase());
          combined.push({ id, name: cleanName, institution });
        }
      }
    };

    const staff = await staffApi.list();
    staff.forEach(member => {
      addTeacher(
        member.id,
        member.name || '',
        member.position,
        member.role,
        member.institution || member.assignedLembaga || '',
        member.assignedHalaqahId || member.assignedHalaqahName || member.assignedHalaqahIds
      );
    });

    combined.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    return combined;
  } catch (error) {
    console.error('Error fetching teachers list:', error);
    return [];
  }
};

// ============================================
// HALAQAH STUDENTS LOOKUP FOR SUPERVISION
// ============================================

export const formatToWaNumber = (phoneStr?: string | null): string => {
  if (!phoneStr) return '';
  const asStr = String(phoneStr).trim();
  if (!asStr || asStr === 'null' || asStr === 'undefined') return '';
  let clean = asStr.replace(/\D/g, '');
  if (!clean || clean === '0') return '';

  // Remove leading redundant zeroes like 00...
  if (clean.startsWith('00')) {
    clean = clean.replace(/^0+/, '');
  }

  if (clean.startsWith('0')) {
    clean = '62' + clean.slice(1);
  } else if (clean.startsWith('8')) {
    clean = '62' + clean;
  }

  return clean.startsWith('62') && clean.length >= 9 ? clean : '';
};

export const extractValidPhoneNumbers = (phoneStr?: string | null): string[] => {
  if (!phoneStr) return [];
  
  const rawStr = String(phoneStr).trim();
  // Guard against stringified null/undefined from API
  if (!rawStr || rawStr === 'null' || rawStr === 'undefined') return [];
  const seen = new Set<string>();
  const result: string[] = [];

  // Match sequences of numbers like 08xxxx, 628xxxx, 8xxxx (at least 9 digits)
  const regexMatches = rawStr.match(/(?:\+?628|08|(?<!\d)8\d)\d{7,12}/g);
  if (regexMatches) {
    regexMatches.forEach(m => {
      const formatted = formatToWaNumber(m);
      if (formatted && formatted.startsWith('628') && !seen.has(formatted)) {
        seen.add(formatted);
        result.push(formatted);
      }
    });
  }

  // Fallback if delimiters were used
  if (result.length === 0) {
    const parts = rawStr.split(/[\/,\;]|(?:\s+[-—]\s+)/);
    parts.forEach(part => {
      const formatted = formatToWaNumber(part);
      if (formatted && !seen.has(formatted)) {
        seen.add(formatted);
        result.push(formatted);
      }
    });
  }

  return result;
};

export const formatDisplayPhone = (phone?: string | null): string => {
  if (!phone) return '';
  const wa = formatToWaNumber(phone);
  if (!wa) return String(phone);
  if (wa.startsWith('62')) {
    return '0' + wa.slice(2);
  }
  return wa;
};

export interface HalaqahStudent {
  id: string;
  nama: string;
  kelas?: string;
  hpOrtu?: string;
  phoneNumbers?: string[];
  primaryPhone?: string;
  namaAyah?: string;
  namaIbu?: string;
}

export const getHalaqahStudentsByTeacher = async (teacherName: string): Promise<HalaqahStudent[]> => {
  if (!teacherName) return [];
  try {
    const cleanTeacherName = teacherName.toLowerCase().trim();
    const list: HalaqahStudent[] = [];
    const seenStudentIds = new Set<string>();

    const checkAndAdd = (id: string, data: any) => {
      if (!data || seenStudentIds.has(id)) return;
      const gHalaqah = (data.guruHalaqah || '').toString().toLowerCase().trim();
      const cleanG = gHalaqah.replace(/^(ustadzah|ustadz|usth\.?|ust\.?)\s+/i, '').trim();
      
      if (
        cleanG && 
        (cleanG.includes(cleanTeacherName) || cleanTeacherName.includes(cleanG) || gHalaqah.includes(cleanTeacherName) || cleanTeacherName.includes(gHalaqah))
      ) {
        seenStudentIds.add(id);
        // Use ?? to avoid null values from DB being treated as non-empty strings
        const rawPhone = data.hpOrtu ?? data.parentPhone ?? data.teleponOrtu ?? data.noHpOrtu ?? data.hp ?? data.whatsapp ?? '';
        const rawPhoneStr = String(rawPhone ?? '');
        const validPhones = extractValidPhoneNumbers(rawPhoneStr);
        const primaryPhone = validPhones.length > 0 ? validPhones[0] : (formatToWaNumber(rawPhoneStr) || '');
        const displayPhone = validPhones.length > 0 ? validPhones.map(p => formatDisplayPhone(p)).join(' - ') : (rawPhoneStr.trim() || '');

        list.push({
          id,
          nama: data.nama || data.name || data.Nama || 'Santri',
          kelas: data.kelas || data.tingkat || '',
          hpOrtu: displayPhone,
          phoneNumbers: validPhones,
          primaryPhone: primaryPhone,
          namaAyah: data.namaAyah || data.NamaAyah || '',
          namaIbu: data.namaIbu || data.NamaIbu || ''
        });
      }
    };

    const students = await studentsApi.list({ status: 'all', guru: teacherName, limit: 10000 });
    students.forEach(student => checkAndAdd(student.id, student));

    list.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    return list;
  } catch (error) {
    console.error('Error fetching halaqah students:', error);
    return [];
  }
};

// ============================================
// SUPERVISION TEMPLATE (QUESTIONS) CRUD
// ============================================

export const getTahfidzSupervisionTemplate = async (): Promise<SupervisionCategory[]> => {
  try {
    const categories = await tahfidzSupervisionTemplateApi.get();
    if (Array.isArray(categories)) return categories;
  } catch (error) {
    console.error('Error fetching supervision template from Cloudflare, using default:', error);
  }
  return SUPERVISION_CATEGORIES;
};

export const saveTahfidzSupervisionTemplate = async (categories: SupervisionCategory[]): Promise<void> => {
  await tahfidzSupervisionTemplateApi.save(categories);
};

export const resetTahfidzSupervisionTemplate = async (): Promise<SupervisionCategory[]> => {
  await tahfidzSupervisionTemplateApi.save(SUPERVISION_CATEGORIES);
  return SUPERVISION_CATEGORIES;
};


