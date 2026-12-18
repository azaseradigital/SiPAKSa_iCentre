import { useState, useEffect, useMemo } from 'react';
// Settings halaqah sore (guru pendamping & jadwal) kini tersimpan di Cloudflare D1
// lewat rute /api/docs; koleksi: settings/{halaqahSore/...}.
import { ref, onValue, update } from '@/services/d1/rtdbShim';
import { useStudentData, TEACHER_PREFIX_REGEX, stripTeacherPrefix, isSameTeacher } from './useStudentData';

export interface HalaqahSoreGroup {
  id: string; // e.g. "ahmad_smpita"
  guruUtama: string;
  lembaga: string;
  guruPendamping: string;
  jadwal: {
    hari: string[];
    jamMulai: string;
    jamSelesai: string;
    lokasi: string;
    ruangan: string;
  };
  students: any[];
}

export const useHalaqahSore = (academicYear: string = 'active') => {
  const { students, loading: loadingStudents, refetchStudents } = useStudentData({ academicYear });
  const [settings, setSettings] = useState<any>({});
  const [loadingSettings, setLoadingSettings] = useState(true);

  // Fetch settings for Halaqah Sore (Guru Pendamping & Jadwal)
  useEffect(() => {
    const settingsRef = ref(null, 'settings/halaqahSore');
    const unsub = onValue(settingsRef, (snap) => {
      if (snap.exists()) {
        setSettings(snap.val());
      } else {
        setSettings({});
      }
      setLoadingSettings(false);
    }, (err) => {
      console.error("Error fetching halaqah sore settings:", err);
      setLoadingSettings(false);
    });
    return () => unsub();
  }, []);

  const halaqahSoreGroups = useMemo(() => {
    const groupsArray: HalaqahSoreGroup[] = [];

    students.forEach((student) => {
      const guruRaw = student.guruHalaqah;
      if (!guruRaw || guruRaw.trim() === '' || guruRaw === 'Belum Ditentukan') return; // Skip those without halaqah pagi

      const lembagaRaw = student.tingkat || 'MTA';
      
      // Clean guru name for display (strip Ustadz/Ustadzah prefix)
      const guruCleaned = stripTeacherPrefix(guruRaw);

      // Find if we already have a group for the same teacher and same institution (lembaga)
      let existingGroup = groupsArray.find(g => 
        g.lembaga === lembagaRaw && isSameTeacher(g.guruUtama, guruCleaned)
      );

      if (!existingGroup) {
        // Clean name for ID generation (lowercase, no spaces/prefixes)
        const guruIdPart = guruCleaned.toLowerCase().replace(/[^a-z0-9]/g, '');
        const lembagaIdPart = lembagaRaw.toLowerCase().replace(/[^a-z0-9]/g, '');
        const groupId = `${guruIdPart}_${lembagaIdPart}`;

        const groupSettings = settings[groupId] || {};

        existingGroup = {
          id: groupId,
          guruUtama: guruCleaned, // Use stripped name for display
          lembaga: lembagaRaw,
          guruPendamping: groupSettings.guruPendamping || '',
          jadwal: groupSettings.jadwal || {
            hari: [],
            jamMulai: '',
            jamSelesai: '',
            lokasi: '',
            ruangan: ''
          },
          students: []
        };
        groupsArray.push(existingGroup);
      }

      existingGroup.students.push(student);
    });

    // Sort by guruUtama then lembaga
    return groupsArray.sort((a, b) => {
      const gCmp = a.guruUtama.localeCompare(b.guruUtama);
      if (gCmp !== 0) return gCmp;
      return a.lembaga.localeCompare(b.lembaga);
    });
  }, [students, settings]);

  const updateGroupSettings = async (groupId: string, newSettings: Partial<{ guruPendamping: string, jadwal: any }>) => {
    try {
      const updates: any = {};
      
      if (newSettings.guruPendamping !== undefined) {
        updates[`settings/halaqahSore/${groupId}/guruPendamping`] = newSettings.guruPendamping;
      }
      
      if (newSettings.jadwal !== undefined) {
        updates[`settings/halaqahSore/${groupId}/jadwal`] = newSettings.jadwal;
      }

      await update(ref(null), updates);
      return true;
    } catch (err) {
      console.error("Error updating halaqah sore settings:", err);
      return false;
    }
  };

  return {
    groups: halaqahSoreGroups,
    loading: loadingStudents || loadingSettings,
    updateGroupSettings,
    refetchStudents
  };
};
