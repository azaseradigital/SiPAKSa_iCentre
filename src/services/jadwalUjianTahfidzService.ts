// Jadwal & master penguji/pengawas ujian tahfidz: RTDB -> Cloudflare D1
// (app_documents, koleksi bernama sama: jadwal_ujian_tahfidz,
//  master_penguji_tahfidz, master_pengawas_tahfidz). Nama fungsi dipertahankan
// lewat rtdbShim sehingga push() tetap mengembalikan ref ber-.key.
import { ref, set, get, remove, push } from '@/services/d1/rtdbShim';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { isSameTeacher } from '@/hooks/useStudentData';

export interface MasterExamStaffItem {
  id: string;
  nama: string;
  lembaga?: string; // 'SMPITA' | 'SMAITA' | 'MTA' | 'ALL'
  keterangan?: string; // e.g. 'Guru Halaqah', 'Penguji Eksternal', 'Wali Kelas'
  isActive: boolean;
  roleType: 'penguji' | 'pengawas';
  createdAt?: number;
  updatedAt?: number;
}

export interface JadwalRoomConfig {
  id: string;
  roomName: string; // e.g. "7B / 7A"
  pengawas: string; // e.g. "YASSER & ANNAS" (dari Guru/Wali Kelas)
  penguji: string[]; // e.g. ["Abdurrahman", "Sugeng"] (dari Guru Tahfizh)
}

export interface JadwalEntry {
  id: string;
  no: number; // Urutan santri per penguji (1..N)
  penguji: string; // Nama Penguji (Guru Tahfizh)
  halaqahTeacher: string; // Guru Halaqah Asal Santri
  studentId: string;
  studentName: string;
  studentClass: string;
  lembaga?: string;
  room: string; // Ruang Tunggu / Ruang Ujian
  pengawas: string; // Pengawas (Guru / Wali Kelas)
  kurikulumTarget: string; // e.g. "1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)"
  catatan?: string;
}

export interface JadwalUjianTahfidz {
  id: string;
  title: string; // e.g. "Jadwal Ujian Tahfizh PAS 2"
  tanggal: string; // e.g. "2025-05-22"
  sesiName: string; // e.g. "Kamis, 22 Mei 2025 - SESI 1"
  lembaga: string; // "ALL" | "MTA" | "SDITA" | "SMPITA" | "SMAITA"
  semester: string; // "Ganjil" | "Genap" | "PAS 1" | "PAS 2" | "PTS 1" | "PTS 2"
  academicYear: string; // e.g. "2025/2026"
  rooms: JadwalRoomConfig[];
  entries: JadwalEntry[];
  createdAt: number;
  updatedAt: number;
  createdBy?: string;
}

// Target kurikulum cerdas per semester dan kelas
export const getKurikulumTargetMap = (semester: string = 'PAS 2'): Record<string, string> => {
  const normSem = (semester || '').toUpperCase().trim();

  if (normSem.includes('PAS 1') || normSem.includes('GANJIL') || normSem === 'PAS1') {
    return {
      '7': '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)',
      '7A': '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)',
      '7B': '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)',
      '7C': '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)',
      '8': '2,5 JUZ - JUZ 30, 29 & JUZ 1 (AL-BAQARAH 1 - 74)',
      '8A': '2,5 JUZ - JUZ 30, 29 & JUZ 1 (AL-BAQARAH 1 - 74)',
      '8B': '2,5 JUZ - JUZ 30, 29 & JUZ 1 (AL-BAQARAH 1 - 74)',
      '8C': '2,5 JUZ - JUZ 30, 29 & JUZ 1 (AL-BAQARAH 1 - 74)',
      '9': '4,5 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 2: 253 - 3: 50)',
      '9A': '4,5 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 2: 253 - 3: 50)',
      '9B': '4,5 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 2: 253 - 3: 50)',
      '9C': '4,5 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 2: 253 - 3: 50)',
      '10': '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)',
      '10A': '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)',
      '10B': '1 JUZ - JUZ 30 (AN-NAAS - AN-NABA)',
      '11': '2,5 JUZ - JUZ 30, 29 & JUZ 1 (AL-BAQARAH 1 - 74)',
      '11A': '2,5 JUZ - JUZ 30, 29 & JUZ 1 (AL-BAQARAH 1 - 74)',
      '11B': '2,5 JUZ - JUZ 30, 29 & JUZ 1 (AL-BAQARAH 1 - 74)',
      '12': '4,5 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 2: 253 - 3: 50)',
      '12A': '4,5 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 2: 253 - 3: 50)',
      '12B': '4,5 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 2: 253 - 3: 50)',
      '1': 'JUZ 30 (An-Naas - An-Naba)',
      '2': 'JUZ 30 & JUZ 29 (Al-Mulk - Al-Mursalat)',
      '3': 'JUZ 30, 29 & JUZ 1',
      '4': 'JUZ 30, 29, 1 & JUZ 2',
      '5': 'JUZ 30, 29, 1, 2 & JUZ 3',
      '6': '5 JUZ (30, 29, 1, 2, 3)',
      'MTA-1': '3 JUZ (Mundur: Juz 30 - 28)',
      'MTA-2': '7,5 JUZ (Mundur: Juz 30 - 24)',
      'MTA-3': '12,5 JUZ (Mundur: Juz 30 - 18)',
      'MTA-4': '17,5 JUZ (Mundur: Juz 30 - 13)',
      'MTA-5': '22,5 JUZ (Mundur: Juz 30 - 8)',
      'MTA-6': '28 JUZ (Mundur: Juz 30 - 3)',
    };
  }

  if (normSem.includes('PTS 1') || normSem === 'PTS1') {
    return {
      '7': '0,5 JUZ - JUZ 30 (AN-NAAS - AT-THARIQ)',
      '7A': '0,5 JUZ - JUZ 30 (AN-NAAS - AT-THARIQ)',
      '7B': '0,5 JUZ - JUZ 30 (AN-NAAS - AT-THARIQ)',
      '7C': '0,5 JUZ - JUZ 30 (AN-NAAS - AT-THARIQ)',
      '8': '2 JUZ - JUZ 30 & 29 (AL-MULK - AN-NAAS)',
      '8A': '2 JUZ - JUZ 30 & 29 (AL-MULK - AN-NAAS)',
      '8B': '2 JUZ - JUZ 30 & 29 (AL-MULK - AN-NAAS)',
      '8C': '2 JUZ - JUZ 30 & 29 (AL-MULK - AN-NAAS)',
      '9': '4 JUZ - JUZ 30, 29, 1, 2 (QS: AL-BAQARAH 1 - 252)',
      '9A': '4 JUZ - JUZ 30, 29, 1, 2 (QS: AL-BAQARAH 1 - 252)',
      '9B': '4 JUZ - JUZ 30, 29, 1, 2 (QS: AL-BAQARAH 1 - 252)',
      '9C': '4 JUZ - JUZ 30, 29, 1, 2 (QS: AL-BAQARAH 1 - 252)',
      '10': '0,5 JUZ - JUZ 30 (AN-NAAS - AT-THARIQ)',
      '10A': '0,5 JUZ - JUZ 30 (AN-NAAS - AT-THARIQ)',
      '10B': '0,5 JUZ - JUZ 30 (AN-NAAS - AT-THARIQ)',
      '11': '2 JUZ - JUZ 30 & 29 (AL-MULK - AN-NAAS)',
      '11A': '2 JUZ - JUZ 30 & 29 (AL-MULK - AN-NAAS)',
      '11B': '2 JUZ - JUZ 30 & 29 (AL-MULK - AN-NAAS)',
      '12': '4 JUZ - JUZ 30, 29, 1, 2 (QS: AL-BAQARAH 1 - 252)',
      '12A': '4 JUZ - JUZ 30, 29, 1, 2 (QS: AL-BAQARAH 1 - 252)',
      '12B': '4 JUZ - JUZ 30, 29, 1, 2 (QS: AL-BAQARAH 1 - 252)',
      '1': 'JUZ 30 (An-Naas - Al-A\'la)',
      '2': 'JUZ 30 & 29',
      '3': 'JUZ 30, 29 & 1',
      '4': 'JUZ 30, 29, 1 & 2',
      '5': 'JUZ 30, 29, 1, 2 & 3',
      '6': '5 JUZ',
      'MTA-1': '2,5 JUZ (Mundur: Juz 30 - 29)',
      'MTA-2': '6 JUZ (Mundur: Juz 30 - 25)',
      'MTA-3': '11 JUZ (Mundur: Juz 30 - 20)',
      'MTA-4': '16 JUZ (Mundur: Juz 30 - 15)',
      'MTA-5': '21 JUZ (Mundur: Juz 30 - 10)',
      'MTA-6': '26 JUZ (Mundur: Juz 30 - 5)',
    };
  }

  if (normSem.includes('PTS 2') || normSem === 'PTS2') {
    return {
      '7': '1,25 JUZ - JUZ 30 & 29 (AL-MURSALAT - AL-HAQQAH)',
      '7A': '1,25 JUZ - JUZ 30 & 29 (AL-MURSALAT - AL-HAQQAH)',
      '7B': '1,25 JUZ - JUZ 30 & 29 (AL-MURSALAT - AL-HAQQAH)',
      '7C': '1,25 JUZ - JUZ 30 & 29 (AL-MURSALAT - AL-HAQQAH)',
      '8': '3 JUZ - JUZ 30, 29, 1 (QS: AL-BAQARAH 1 - 141)',
      '8A': '3 JUZ - JUZ 30, 29, 1 (QS: AL-BAQARAH 1 - 141)',
      '8B': '3 JUZ - JUZ 30, 29, 1 (QS: AL-BAQARAH 1 - 141)',
      '8C': '3 JUZ - JUZ 30, 29, 1 (QS: AL-BAQARAH 1 - 141)',
      '9': '4,75 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 3: 1 - 50)',
      '9A': '4,75 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 3: 1 - 50)',
      '9B': '4,75 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 3: 1 - 50)',
      '9C': '4,75 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 3: 1 - 50)',
      '10': '1,25 JUZ - JUZ 30 & 29 (AL-MURSALAT - AL-HAQQAH)',
      '10A': '1,25 JUZ - JUZ 30 & 29 (AL-MURSALAT - AL-HAQQAH)',
      '10B': '1,25 JUZ - JUZ 30 & 29 (AL-MURSALAT - AL-HAQQAH)',
      '11': '3 JUZ - JUZ 30, 29, 1 (QS: AL-BAQARAH 1 - 141)',
      '11A': '3 JUZ - JUZ 30, 29, 1 (QS: AL-BAQARAH 1 - 141)',
      '11B': '3 JUZ - JUZ 30, 29, 1 (QS: AL-BAQARAH 1 - 141)',
      '12': '4,75 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 3: 1 - 50)',
      '12A': '4,75 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 3: 1 - 50)',
      '12B': '4,75 JUZ - JUZ 30, 29, 1, 2, 3 (QS: 3: 1 - 50)',
      '1': 'JUZ 30',
      '2': 'JUZ 30 & 29',
      '3': 'JUZ 30, 29 & 1',
      '4': 'JUZ 30, 29, 1 & 2',
      '5': 'JUZ 30, 29, 1, 2 & 3',
      '6': '5 JUZ',
      'MTA-1': '4 JUZ (Mundur: Juz 30 - 27)',
      'MTA-2': '9 JUZ (Mundur: Juz 30 - 22)',
      'MTA-3': '14 JUZ (Mundur: Juz 30 - 17)',
      'MTA-4': '19 JUZ (Mundur: Juz 30 - 12)',
      'MTA-5': '24 JUZ (Mundur: Juz 30 - 7)',
      'MTA-6': '29 JUZ (Mundur: Juz 30 - 2)',
    };
  }

  // Default: PAS 2 (Semester Genap)
  return {
    // SMPITA
    '7A': '1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)',
    '7B': '1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)',
    '7C': '1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)',
    '7': '1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)',
    '8A': '3,5 JUZ - JUZ 30, 29, 1, 2 (QS: 2 : 142 - 202)',
    '8B': '3,5 JUZ - JUZ 30, 29, 1, 2 (QS: 2 : 142 - 202)',
    '8C': '3,5 JUZ - JUZ 30, 29, 1, 2 (QS: 2 : 142 - 202)',
    '8': '3,5 JUZ - JUZ 30, 29, 1, 2 (QS: 2 : 142 - 202)',
    '9A': '5 JUZ (30, 29, 1, 2, 3 QS. 3 : 1 : 91)',
    '9B': '5 JUZ (30, 29, 1, 2, 3 QS. 3 : 1 : 91)',
    '9C': '5 JUZ (30, 29, 1, 2, 3 QS. 3 : 1 : 91)',
    '9': '5 JUZ (30, 29, 1, 2, 3 QS. 3 : 1 : 91)',
    // SMAITA
    '10': '1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)',
    '10A': '1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)',
    '10B': '1,5 JUZ - JUZ 30, 29 (AL MULK - NUH)',
    '11': '3,5 JUZ - JUZ 30, 29, 1, 2 (QS: 2 : 142 - 202)',
    '11A': '3,5 JUZ - JUZ 30, 29, 1, 2 (QS: 2 : 142 - 202)',
    '11B': '3,5 JUZ - JUZ 30, 29, 1, 2 (QS: 2 : 142 - 202)',
    '12': '5 JUZ (30, 29, 1, 2, 3 QS. 3 : 1 : 91)',
    '12A': '5 JUZ (30, 29, 1, 2, 3 QS. 3 : 1 : 91)',
    '12B': '5 JUZ (30, 29, 1, 2, 3 QS. 3 : 1 : 91)',
    // SDITA
    '1': 'JUZ 30 (An-Naas - An-Naba)',
    '2': 'JUZ 30 & JUZ 29 (Al-Mulk - Al-Mursalat)',
    '3': 'JUZ 30, 29 & JUZ 1',
    '4': 'JUZ 30, 29, 1 & JUZ 2',
    '5': 'JUZ 30, 29, 1, 2 & JUZ 3',
    '6': '5 JUZ (30, 29, 1, 2, 3)',
    // MTA (30 Juz Mundur Penuh)
    'MTA-1': '5 JUZ (Mundur: Juz 30 - 26)',
    'MTA-2': '10 JUZ (Mundur: Juz 30 - 21)',
    'MTA-3': '15 JUZ (Mundur: Juz 30 - 16)',
    'MTA-4': '20 JUZ (Mundur: Juz 30 - 11)',
    'MTA-5': '25 JUZ (Mundur: Juz 30 - 6)',
    'MTA-6': '30 JUZ (Mundur Penuh: Juz 30 - 1 s/d Al-Fatihah)',
  };
};

export const DEFAULT_KURIKULUM_TARGET = getKurikulumTargetMap('PAS 2');

/**
 * RTDB CRUD Functions
 */
export const saveJadwalUjian = async (jadwal: Partial<JadwalUjianTahfidz>): Promise<string> => {
  const id = jadwal.id || push(ref('jadwal_ujian_tahfidz')).key || Date.now().toString();
  const now = Date.now();
  
  const payload: JadwalUjianTahfidz = {
    id,
    title: jadwal.title || 'Jadwal Ujian Tahfizh',
    tanggal: jadwal.tanggal || new Date().toISOString().split('T')[0],
    sesiName: jadwal.sesiName || 'SESI 1',
    lembaga: jadwal.lembaga || 'ALL',
    semester: jadwal.semester || 'PAS 2',
    academicYear: jadwal.academicYear || '2025/2026',
    rooms: jadwal.rooms || [],
    entries: jadwal.entries || [],
    createdAt: jadwal.createdAt || now,
    updatedAt: now,
    createdBy: jadwal.createdBy || 'Admin',
  };

  await set(ref(`jadwal_ujian_tahfidz/${id}`), payload);
  return id;
};

export const getJadwalUjianList = async (): Promise<JadwalUjianTahfidz[]> => {
  const snapshot = await get(ref('jadwal_ujian_tahfidz'));
  if (!snapshot.exists()) return [];
  const val = snapshot.val();
  return Object.keys(val).map(k => val[k]).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
};

export const getJadwalUjianById = async (id: string): Promise<JadwalUjianTahfidz | null> => {
  const snapshot = await get(ref(`jadwal_ujian_tahfidz/${id}`));
  if (!snapshot.exists()) return null;
  return snapshot.val() as JadwalUjianTahfidz;
};

export const deleteJadwalUjian = async (id: string): Promise<void> => {
  await remove(ref(`jadwal_ujian_tahfidz/${id}`));
};

/**
 * Master Penguji (Guru Tahfizh) Operations
 */
export const getMasterPengujiList = async (): Promise<MasterExamStaffItem[]> => {
  const snapshot = await get(ref('master_penguji_tahfidz'));
  if (!snapshot.exists()) return [];
  const val = snapshot.val();
  return Object.keys(val).map(k => ({ ...val[k], id: k })).sort((a, b) => a.nama.localeCompare(b.nama));
};

export const saveMasterPenguji = async (item: Partial<MasterExamStaffItem>): Promise<string> => {
  const id = item.id || push(ref('master_penguji_tahfidz')).key || Date.now().toString();
  const payload: MasterExamStaffItem = {
    id,
    nama: (item.nama || '').trim(),
    lembaga: item.lembaga || 'ALL',
    keterangan: item.keterangan || '',
    isActive: item.isActive !== undefined ? item.isActive : true,
    roleType: 'penguji',
    createdAt: item.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  await set(ref(`master_penguji_tahfidz/${id}`), payload);
  return id;
};

export const deleteMasterPenguji = async (id: string): Promise<void> => {
  await remove(ref(`master_penguji_tahfidz/${id}`));
};

export const cleanDuplicatePenguji = async (): Promise<{ removed: number; kept: number }> => {
  const list = await getMasterPengujiList();
  const kept: MasterExamStaffItem[] = [];
  let deleted = 0;
  for (const item of list) {
    // Check if an existing kept item matches via isSameTeacher or exact name
    const match = kept.find(k => isSameTeacher(k.nama, item.nama));
    if (match) {
      // If the current item has a longer/more complete name, keep current and delete match
      if (item.nama.trim().length > match.nama.trim().length) {
        await deleteMasterPenguji(match.id);
        const idx = kept.indexOf(match);
        kept[idx] = item;
      } else {
        await deleteMasterPenguji(item.id);
      }
      deleted++;
    } else {
      kept.push(item);
    }
  }
  return { removed: deleted, kept: kept.length };
};

/**
 * Master Pengawas (Guru / Wali Kelas) Operations
 */
export const getMasterPengawasList = async (): Promise<MasterExamStaffItem[]> => {
  const snapshot = await get(ref('master_pengawas_tahfidz'));
  if (!snapshot.exists()) return [];
  const val = snapshot.val();
  return Object.keys(val).map(k => ({ ...val[k], id: k })).sort((a, b) => a.nama.localeCompare(b.nama));
};

export const saveMasterPengawas = async (item: Partial<MasterExamStaffItem>): Promise<string> => {
  const id = item.id || push(ref('master_pengawas_tahfidz')).key || Date.now().toString();
  const payload: MasterExamStaffItem = {
    id,
    nama: (item.nama || '').trim(),
    lembaga: item.lembaga || 'ALL',
    keterangan: item.keterangan || '',
    isActive: item.isActive !== undefined ? item.isActive : true,
    roleType: 'pengawas',
    createdAt: item.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  await set(ref(`master_pengawas_tahfidz/${id}`), payload);
  return id;
};

export const deleteMasterPengawas = async (id: string): Promise<void> => {
  await remove(ref(`master_pengawas_tahfidz/${id}`));
};

export const cleanDuplicatePengawas = async (): Promise<{ removed: number; kept: number }> => {
  const list = await getMasterPengawasList();
  const kept: MasterExamStaffItem[] = [];
  let deleted = 0;
  for (const item of list) {
    const match = kept.find(k => isSameTeacher(k.nama, item.nama));
    if (match) {
      if (item.nama.trim().length > match.nama.trim().length) {
        await deleteMasterPengawas(match.id);
        const idx = kept.indexOf(match);
        kept[idx] = item;
      } else {
        await deleteMasterPengawas(item.id);
      }
      deleted++;
    } else {
      kept.push(item);
    }
  }
  return { removed: deleted, kept: kept.length };
};

/**
 * Smart Scheduling Algorithm (Silang Penguji Engine)
 * Santri TIDAK BOLEH diuji oleh guru halaqahnya sendiri (Penguji !== Guru Halaqah).
 */
export interface ScheduleGenerationParams {
  students: {
    id: string;
    nama: string;
    kelas: string;
    lembaga?: string;
    tingkat?: string;
    namaHalaqah?: string;
    guruHalaqah?: string;
  }[];
  rooms: JadwalRoomConfig[];
  kurikulumMap?: Record<string, string>;
  defaultKurikulum?: string;
  targetSlotsPerPenguji?: number;
}

export const generateSmartSchedule = (params: ScheduleGenerationParams): JadwalEntry[] => {
  const { students, rooms, kurikulumMap = {}, defaultKurikulum = 'Kurikulum Standar', targetSlotsPerPenguji = 6 } = params;
  
  const allExaminers: { name: string; roomId: string; roomName: string; pengawas: string }[] = [];
  rooms.forEach(r => {
    (r.penguji || []).forEach(p => {
      const trimmed = p.trim();
      if (trimmed) {
        allExaminers.push({
          name: trimmed,
          roomId: r.id,
          roomName: r.roomName,
          pengawas: r.pengawas,
        });
      }
    });
  });

  if (allExaminers.length === 0) {
    throw new Error('Minimal harus ada 1 Asatidzah Penguji pada konfigurasi ruangan.');
  }

  // Tracking beban santri per penguji
  const examinerStudentCount: Record<string, number> = {};
  allExaminers.forEach(e => {
    examinerStudentCount[e.name] = 0;
  });

  const entries: JadwalEntry[] = [];

  // Urutkan santri berdasarkan kelas lalu nama
  const sortedStudents = [...students].sort((a, b) => {
    const clsA = (a.kelas || '').localeCompare(b.kelas || '', undefined, { numeric: true });
    if (clsA !== 0) return clsA;
    return (a.nama || '').localeCompare(b.nama || '');
  });

  for (const student of sortedStudents) {
    const studentHalaqahTeacher = (student.guruHalaqah || '').trim();

    // Cari kandidat penguji yang BUKAN guru halaqah santri ini
    let validExaminers = allExaminers.filter(e => !isSameTeacher(e.name, studentHalaqahTeacher));

    // Jika seluruh penguji bentrok, fallback ke semua penguji
    if (validExaminers.length === 0) {
      validExaminers = allExaminers;
    }

    // Urutkan penguji berdasarkan beban paling sedikit
    validExaminers.sort((a, b) => {
      const countA = examinerStudentCount[a.name] || 0;
      const countB = examinerStudentCount[b.name] || 0;
      return countA - countB;
    });

    const chosenExaminer = validExaminers[0];
    examinerStudentCount[chosenExaminer.name] = (examinerStudentCount[chosenExaminer.name] || 0) + 1;
    const currentNoForPenguji = examinerStudentCount[chosenExaminer.name];

    // Tentukan target kurikulum
    const rawClass = (student.kelas || '').trim();
    const cleanClass = rawClass.replace(/^(kelas|kls)\s+/i, '').trim();
    const kurikulum = kurikulumMap[cleanClass] || kurikulumMap[rawClass] || DEFAULT_KURIKULUM_TARGET[cleanClass] || defaultKurikulum;

    entries.push({
      id: `entry_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      no: currentNoForPenguji,
      penguji: chosenExaminer.name,
      halaqahTeacher: studentHalaqahTeacher || '-',
      studentId: student.id,
      studentName: student.nama,
      studentClass: rawClass,
      lembaga: student.lembaga || student.tingkat,
      room: chosenExaminer.roomName,
      pengawas: chosenExaminer.pengawas || '-',
      kurikulumTarget: kurikulum,
    });
  }

  // Urutkan entries sesuai alur ruangan -> penguji -> no urut
  entries.sort((a, b) => {
    const roomA = a.room.localeCompare(b.room);
    if (roomA !== 0) return roomA;
    const pengujiComp = a.penguji.localeCompare(b.penguji);
    if (pengujiComp !== 0) return pengujiComp;
    return a.no - b.no;
  });

  return entries;
};

/**
 * Excel Exporter (Sesuai format Google Sheet referensi)
 */
export const exportJadwalToExcel = (jadwal: JadwalUjianTahfidz) => {
  const dataRows: any[] = [];

  // Header Title Sheet
  dataRows.push([jadwal.title.toUpperCase()]);
  dataRows.push([jadwal.sesiName.toUpperCase()]);
  dataRows.push([`LEMBAGA: ${jadwal.lembaga} | SEMESTER: ${jadwal.semester} | T.A: ${jadwal.academicYear}`]);
  dataRows.push([]); // Blank row

  // Table Column Headers (Match exact Google Sheet format)
  dataRows.push([
    `${jadwal.sesiName} No`,
    'PENGUJI',
    'HALAQAH',
    'Nama',
    'Kelas',
    'RUANG TUNGGU / UJIAN',
    'PENGAWAS',
    `KURIKULUM ${jadwal.semester.toUpperCase()}`,
  ]);

  jadwal.entries.forEach((row, idx) => {
    const isFirstInPenguji = idx === 0 || jadwal.entries[idx - 1].penguji !== row.penguji;
    const isFirstInRoom = idx === 0 || jadwal.entries[idx - 1].room !== row.room;

    dataRows.push([
      row.no,
      row.penguji,
      row.halaqahTeacher || '-',
      row.studentName,
      row.studentClass,
      row.room,
      isFirstInRoom ? row.pengawas : '',
      isFirstInPenguji ? row.kurikulumTarget : '',
    ]);
  });

  // Footer / Signatures
  dataRows.push([]);
  dataRows.push(['', '', 'Mengetahui,', '', '', 'Panitia Pelaksana,']);
  dataRows.push(['', '', 'Koordinator Tahfizh', '', '', 'Ketua Panitia']);
  dataRows.push([]);
  dataRows.push([]);
  dataRows.push(['', '', '( ........................................ )', '', '', '( ........................................ )']);

  const worksheet = XLSX.utils.aoa_to_sheet(dataRows);

  // Column Widths
  worksheet['!cols'] = [
    { wch: 10 }, // No
    { wch: 25 }, // Penguji
    { wch: 22 }, // Halaqah
    { wch: 30 }, // Nama Santri
    { wch: 10 }, // Kelas
    { wch: 25 }, // Ruang
    { wch: 25 }, // Pengawas
    { wch: 45 }, // Kurikulum Target
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Jadwal Ujian');

  const cleanFileName = `Jadwal_Ujian_Tahfidz_${jadwal.sesiName.replace(/[^a-zA-Z0-9_-]/g, '_')}.xlsx`;
  XLSX.writeFile(workbook, cleanFileName);
};

/**
 * Export Jadwal Ujian Tahfidz to PDF
 */
export const exportJadwalToPdf = (jadwal: JadwalUjianTahfidz): void => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, 13, { align: 'center' });

  doc.setFontSize(12);
  doc.text(jadwal.title.toUpperCase(), pageWidth / 2, 19, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text(
    `${jadwal.sesiName}   |   Lembaga: ${jadwal.lembaga}   |   Semester: ${jadwal.semester}   |   T.A: ${jadwal.academicYear}`,
    pageWidth / 2,
    25,
    { align: 'center' }
  );

  // Decorative Line
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.4);
  doc.line(14, 28, pageWidth - 14, 28);

  // Prepare table rows
  const tableRows = (jadwal.entries || []).map((row, idx) => {
    const isFirstInPenguji = idx === 0 || jadwal.entries[idx - 1].penguji !== row.penguji;
    const isFirstInRoom = idx === 0 || jadwal.entries[idx - 1].room !== row.room;

    return [
      row.no.toString(),
      row.penguji || '-',
      row.halaqahTeacher || '-',
      row.studentName || '-',
      row.studentClass || '-',
      row.room || '-',
      isFirstInRoom ? (row.pengawas || '-') : '',
      isFirstInPenguji ? (row.kurikulumTarget || '-') : '',
    ];
  });

  autoTable(doc, {
    head: [[
      'No',
      'PENGUJI',
      'HALAQAH',
      'NAMA SANTRI',
      'KELAS',
      'RUANG TUNGGU / UJIAN',
      'PENGAWAS',
      `KURIKULUM ${jadwal.semester.toUpperCase()}`,
    ]],
    body: tableRows,
    startY: 31,
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.15,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [16, 120, 75], // emerald-700
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 }, // No
      1: { fontStyle: 'bold', cellWidth: 32 }, // Penguji
      2: { cellWidth: 30 }, // Halaqah
      3: { fontStyle: 'bold', cellWidth: 42 }, // Nama
      4: { halign: 'center', cellWidth: 14 }, // Kelas
      5: { halign: 'center', cellWidth: 34 }, // Ruang Tunggu / Ujian
      6: { halign: 'center', cellWidth: 34, fontStyle: 'bold' }, // Pengawas
      7: { cellWidth: 'auto' }, // Kurikulum
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // slate-50
    },
    margin: { left: 14, right: 14, bottom: 25 },
    didDrawPage: (data) => {
      // Footer text
      const str = `Halaman ${data.pageNumber} • Dicetak dari Portal iCentre At-Tauhid (${new Date().toLocaleDateString('id-ID')})`;
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(str, pageWidth / 2, pageHeight - 6, { align: 'center' });
    }
  });

  // After table: Add signatures
  const finalY = (doc as any).lastAutoTable?.finalY || 140;
  let signY = finalY + 10;
  if (signY + 30 > pageHeight - 10) {
    doc.addPage();
    signY = 20;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');

  // Mengetahui
  const leftX = 50;
  doc.text('Mengetahui,', leftX, signY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Koordinator Tahfizh', leftX, signY + 4, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text('( ........................................ )', leftX, signY + 20, { align: 'center' });

  // Panitia
  const rightX = pageWidth - 50;
  doc.text('Panitia Pelaksana,', rightX, signY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Ketua Panitia Ujian', rightX, signY + 4, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text('( ........................................ )', rightX, signY + 20, { align: 'center' });

  const cleanFileName = `Jadwal_Ujian_Tahfidz_${jadwal.sesiName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  doc.save(cleanFileName);
};

/**
 * Generate WhatsApp Text Broadcast
 */
export const generateWhatsAppBroadcastText = (jadwal: JadwalUjianTahfidz): string => {
  let text = `📋 *${jadwal.title.toUpperCase()}*\n`;
  text += `📅 *${jadwal.sesiName}*\n`;
  text += `🏫 Lembaga: *${jadwal.lembaga}* | Semester: *${jadwal.semester}*\n`;
  text += `-------------------------------------------\n\n`;

  const groupedByRoom: Record<string, JadwalEntry[]> = {};
  jadwal.entries.forEach(e => {
    if (!groupedByRoom[e.room]) groupedByRoom[e.room] = [];
    groupedByRoom[e.room].push(e);
  });

  Object.keys(groupedByRoom).forEach((roomName, rIdx) => {
    const entriesInRoom = groupedByRoom[roomName];
    const pengawas = entriesInRoom[0]?.pengawas || '-';

    text += `📍 *RUANGAN ${rIdx + 1}: ${roomName}*\n`;
    text += `👮 *Pengawas:* ${pengawas}\n`;

    const groupedByPenguji: Record<string, JadwalEntry[]> = {};
    entriesInRoom.forEach(e => {
      if (!groupedByPenguji[e.penguji]) groupedByPenguji[e.penguji] = [];
      groupedByPenguji[e.penguji].push(e);
    });

    Object.keys(groupedByPenguji).forEach(pengujiName => {
      const santriList = groupedByPenguji[pengujiName];
      const kurikulum = santriList[0]?.kurikulumTarget || '';

      text += `\n  👳‍♂️ *Penguji: ${pengujiName}*\n`;
      if (kurikulum) text += `  📖 *Target:* ${kurikulum}\n`;

      santriList.forEach(s => {
        text += `    ${s.no}. ${s.studentName} (${s.studentClass}) - [Halaqah: ${s.halaqahTeacher}]\n`;
      });
    });

    text += `\n===========================================\n\n`;
  });

  text += `_Harap seluruh santri hadir tepat waktu di ruang tunggu yang telah ditentukan. Barakallahu fiikum._`;
  return text;
};
