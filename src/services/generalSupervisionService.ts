import type { GeneralSupervision } from '../types/generalSupervision';
import { generalSupervisionsApi, staffApi } from './sipaksaApi';

// ============================================
// GURU & WALI KELAS LOOKUP
// Mengambil dari Cloudflare Worker authorized staff API.
// Hanya role/jabatan Guru atau Wali Kelas yang masuk.
// Guru Tahfidz, Musyrif, dan non-pengajar DIKECUALIKAN.
// ============================================

export interface GuruWaliKelas {
  id: string;
  name: string;
  position: string; // 'Guru Mata Pelajaran' | 'Wali Kelas' | 'Guru & Wali Kelas'
  institution: string;
}

export const getGuruAndWaliKelasList = async (): Promise<GuruWaliKelas[]> => {
  try {
    const combined: GuruWaliKelas[] = [];
    const seenEmails = new Set<string>();
    const seenNames = new Set<string>();

    const isExcluded = (pos: string, role: string) => {
      return (
        pos.includes('tahfizh') || pos.includes('tahfidz') ||
        pos.includes('musyrif') || pos.includes('musyrifah') ||
        pos.includes('super admin') || pos.includes('admin') ||
        pos.includes('kepala sekolah') || pos.includes('kepsek') ||
        pos.includes('kesiswaan') || pos.includes('kurikulum') ||
        pos.includes('keuangan') || pos.includes('tata usaha') ||
        pos === 'tu' || pos.includes('petugas monitor') ||
        pos.includes('wali santri') || pos.includes('pengurus yayasan') ||
        role === 'guru_tahfidz' || role === 'musyrif' ||
        role === 'super_admin' || role === 'admin' ||
        role === 'kepala_sekolah' || role === 'kesiswaan' ||
        role === 'kurikulum' || role === 'keuangan' ||
        role === 'tu' || role === 'ortu'
      );
    };

    const isGuruOrWali = (pos: string, role: string) => {
      return (
        pos.includes('guru') ||
        pos.includes('wali kelas') ||
        pos.includes('wali_kelas') ||
        role === 'guru' ||
        role === 'wali_kelas'
      );
    };

    const addStaff = (id: string, rawName: string, position: string, role: string, email: string, institution: string) => {
      if (!rawName.trim()) return;
      const nameLower = rawName.trim().toLowerCase();
      const emailLower = email.toLowerCase();
      const pos = position.toLowerCase().trim();
      const r = role.toLowerCase().trim();

      // Skip jika email atau nama sudah ada
      if (emailLower && seenEmails.has(emailLower)) return;
      if (seenNames.has(nameLower)) return;

      if (isExcluded(pos, r)) return;
      if (!isGuruOrWali(pos, r)) return;

      if (emailLower) seenEmails.add(emailLower);
      seenNames.add(nameLower);

      const isGuru = pos.includes('guru') || r === 'guru';
      const isWaliKelas = pos.includes('wali kelas') || pos.includes('wali_kelas') || r === 'wali_kelas';

      let positionLabel: string;
      if (isGuru && isWaliKelas) positionLabel = 'Guru & Wali Kelas';
      else if (isWaliKelas) positionLabel = 'Wali Kelas';
      else positionLabel = 'Guru Mata Pelajaran';

      combined.push({ id, name: rawName.trim(), position: positionLabel, institution });
    };

    const staff = await staffApi.list();
    staff.forEach(member => {
      addStaff(
        member.id,
        member.name || '',
        member.position || '',
        member.role || '',
        member.email || '',
        member.institution || member.assignedLembaga || ''
      );
    });

    combined.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    return combined;
  } catch (error) {
    console.error('Error fetching guru & wali kelas list:', error);
    return [];
  }
};

export const getGeneralSupervisions = async (): Promise<GeneralSupervision[]> => {
  return generalSupervisionsApi.list();
};

export const getGeneralSupervisionById = async (id: string): Promise<GeneralSupervision | null> => {
  try {
    return await generalSupervisionsApi.get(id);
  } catch (error) {
    console.error('Error fetching general supervision by ID:', error);
    return null;
  }
};

export const saveGeneralSupervision = async (data: Partial<GeneralSupervision>, id?: string): Promise<string> => {
  const now = new Date().toISOString();
  const existing = id ? await getGeneralSupervisionById(id) : null;
  if (id && !existing) throw new Error('Data supervisi tidak ditemukan di Cloudflare D1');
  const payload = {
    ...existing,
    ...data,
    id: id || data.id,
    headmaster_name: data.headmaster_name || existing?.headmaster_name || 'Meditoma, S.Pd',
    mudir_name: data.mudir_name || existing?.mudir_name || 'Ali Agustian Bahri, S.Pt., Lc.',
    created_at: data.created_at || existing?.created_at || now,
    updated_at: now,
  };
  return generalSupervisionsApi.save(payload, id);
};

export const deleteGeneralSupervision = async (id: string): Promise<void> => {
  await generalSupervisionsApi.delete(id);
};
