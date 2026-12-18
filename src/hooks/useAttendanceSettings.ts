import { useState, useEffect, useCallback } from 'react';
// Pengaturan absensi punya SATU sumber kebenaran di D1: dokumen
// app_documents(collection='settings', id='attendance'). Dulunya ada dua tempat
// (Firestore settings/attendance + RTDB settings/attendance); keduanya sekarang
// dibaca-ditulis lewat docsApi pada dokumen yang sama.
import { docsApi } from '@/services/d1/docStore';
import { useToast } from '@/components/ui/use-toast';

export interface KembaliPondokSchedule {
  id: string;
  name: string;
  targetClasses: string[];
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  violationPoints: number;
  violationSanction?: string;
  isActive?: boolean;
}

export interface DaySchedule {
  enabled: boolean;
  deadlineHour: number;
  deadlineMinute: number;
  violationPoints?: number;
}

export interface AttendanceSettingsData {
  absenPagi_deadlineHour?: number;
  absenPagi_deadlineMinute?: number;
  absenPagi_violationPoints?: number; // These points are ADDED
  absenPagi_dailySchedules?: Record<string, DaySchedule>; // Day index '0'-'6'
  kembaliAsrama_deadlineHour?: number;
  kembaliAsrama_deadlineMinute?: number;
  kembaliAsrama_violationPoints?: number; // These points are ADDED
  // Kembali Pondok (RTDB settings)
  kembaliPondok_date?: string;
  kembaliPondok_startDate?: string;
  kembaliPondok_startTime?: string;
  kembaliPondok_deadlineHour?: number;
  kembaliPondok_deadlineMinute?: number;
  kembaliPondok_violationPoints?: number;
  kembaliPondok_violationSanction?: string;
  // Dynamic multi schedules
  kembaliPondokSchedules?: KembaliPondokSchedule[];
}

export const DAYS_OF_WEEK = [
  { index: 1, key: '1', label: 'Senin' },
  { index: 2, key: '2', label: 'Selasa' },
  { index: 3, key: '3', label: 'Rabu' },
  { index: 4, key: '4', label: 'Kamis' },
  { index: 5, key: '5', label: 'Jumat' },
  { index: 6, key: '6', label: 'Sabtu' },
  { index: 0, key: '0', label: 'Ahad' },
];

export function getMorningCutoff(date: Date, settings: AttendanceSettingsData) {
  const dayNum = date.getDay();
  const dayIndexStr = dayNum.toString();
  const dailySchedules = settings?.absenPagi_dailySchedules;
  let daySchedule: DaySchedule | undefined;

  if (dailySchedules) {
    if (Array.isArray(dailySchedules)) {
      daySchedule = dailySchedules[dayNum];
    } else if (typeof dailySchedules === 'object') {
      daySchedule = dailySchedules[dayIndexStr] || (dailySchedules as any)[dayNum];
    }
  }

  if (daySchedule && daySchedule.enabled) {
    const rawH = Number(daySchedule.deadlineHour);
    const rawM = Number(daySchedule.deadlineMinute);
    const rawP = Number(daySchedule.violationPoints);

    const dHour = !isNaN(rawH) ? rawH : (typeof settings?.absenPagi_deadlineHour === 'number' ? settings.absenPagi_deadlineHour : 7);
    const dMinute = !isNaN(rawM) ? rawM : (typeof settings?.absenPagi_deadlineMinute === 'number' ? settings.absenPagi_deadlineMinute : 10);
    const dPoints = !isNaN(rawP) ? rawP : (typeof settings?.absenPagi_violationPoints === 'number' ? settings.absenPagi_violationPoints : 1);

    return {
      hour: dHour,
      minute: dMinute,
      points: dPoints,
      isCustomDay: true,
    };
  }

  const defH = Number(settings?.absenPagi_deadlineHour);
  const defM = Number(settings?.absenPagi_deadlineMinute);
  const defP = Number(settings?.absenPagi_violationPoints);

  return {
    hour: !isNaN(defH) ? defH : 7,
    minute: !isNaN(defM) ? defM : 10,
    points: !isNaN(defP) ? defP : 1,
    isCustomDay: false,
  };
}

const SETTINGS_DOC_ID = 'attendance';

export const useAttendanceSettings = () => {
  const [settings, setSettings] = useState<AttendanceSettingsData>({});
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Satu dokumen pengaturan di D1 (pengganti Firestore settings/attendance)
      const docSnap = await docsApi.get<Record<string, any>>('settings', SETTINGS_DOC_ID);
      let firestoreSettings: AttendanceSettingsData = {};
      if (docSnap) {
        firestoreSettings = docSnap as AttendanceSettingsData;
      } else {
        firestoreSettings = {
          absenPagi_deadlineHour: 7,
          absenPagi_deadlineMinute: 10,
          absenPagi_violationPoints: 1,
          kembaliAsrama_deadlineHour: 7,
          kembaliAsrama_deadlineMinute: 10,
          kembaliAsrama_violationPoints: 5,
        };
      }

      // 2. Bagian "kembali pondok" kini berada di dokumen yang sama (bukan RTDB lagi),
      //    jadi kedua bagian dibaca dari satu sumber — tidak ada lagi dua sumber kebenaran.
      const rtdbSnapData = docSnap;
      let rtdbSettings: Partial<AttendanceSettingsData> = rtdbSnapData ? rtdbSnapData : {};

      const unifiedPondokHour = rtdbSettings.kembaliPondok_deadlineHour ?? firestoreSettings.kembaliAsrama_deadlineHour ?? 17;
      const unifiedPondokMinute = rtdbSettings.kembaliPondok_deadlineMinute ?? firestoreSettings.kembaliAsrama_deadlineMinute ?? 0;
      const unifiedPondokPoints = rtdbSettings.kembaliPondok_violationPoints ?? firestoreSettings.kembaliAsrama_violationPoints ?? 5;

      let rtdbSchedules: KembaliPondokSchedule[] = [];
      if (rtdbSettings.kembaliPondokSchedules) {
        if (Array.isArray(rtdbSettings.kembaliPondokSchedules)) {
          rtdbSchedules = rtdbSettings.kembaliPondokSchedules.filter(Boolean);
        } else {
          rtdbSchedules = Object.values(rtdbSettings.kembaliPondokSchedules);
        }
      }

      if (rtdbSchedules.length === 0) {
        rtdbSchedules = [
          {
            id: 'default_sunday',
            name: 'Jadwal Kedatangan Ahad (MTA 1, Kelas 7 & 10)',
            targetClasses: ['7A', '7B', '7C', '7D', '10A', '10B', '10C', '10D', 'MTA 1', 'MTA 1A', 'MTA 1B'],
            startDate: rtdbSettings.kembaliPondok_startDate ?? '',
            startTime: rtdbSettings.kembaliPondok_startTime ?? '07:30',
            endDate: rtdbSettings.kembaliPondok_date ?? '',
            endTime: `${String(unifiedPondokHour).padStart(2, '0')}:${String(unifiedPondokMinute).padStart(2, '0')}`,
            violationPoints: unifiedPondokPoints,
            violationSanction: rtdbSettings.kembaliPondok_violationSanction ?? 'Jika Terlambat : Sanksi : Bawa 1 Sak Semen'
          }
        ];
      }

      setSettings({
        ...firestoreSettings,
        ...rtdbSettings,
        absenPagi_deadlineHour: rtdbSettings.absenPagi_deadlineHour ?? firestoreSettings.absenPagi_deadlineHour ?? 7,
        absenPagi_deadlineMinute: rtdbSettings.absenPagi_deadlineMinute ?? firestoreSettings.absenPagi_deadlineMinute ?? 10,
        absenPagi_violationPoints: rtdbSettings.absenPagi_violationPoints ?? firestoreSettings.absenPagi_violationPoints ?? 1,
        absenPagi_dailySchedules: rtdbSettings.absenPagi_dailySchedules ?? firestoreSettings.absenPagi_dailySchedules ?? {},
        kembaliPondokSchedules: rtdbSchedules,
        kembaliPondok_startDate: rtdbSettings.kembaliPondok_startDate ?? firestoreSettings.kembaliPondok_startDate ?? '',
        kembaliPondok_startTime: rtdbSettings.kembaliPondok_startTime ?? firestoreSettings.kembaliPondok_startTime ?? '00:00',
        kembaliPondok_violationSanction: rtdbSettings.kembaliPondok_violationSanction ?? firestoreSettings.kembaliPondok_violationSanction ?? '',
        kembaliPondok_deadlineHour: unifiedPondokHour,
        kembaliPondok_deadlineMinute: unifiedPondokMinute,
        kembaliPondok_violationPoints: unifiedPondokPoints,
        kembaliAsrama_deadlineHour: unifiedPondokHour,
        kembaliAsrama_deadlineMinute: unifiedPondokMinute,
        kembaliAsrama_violationPoints: unifiedPondokPoints,
      });
    } catch (error) {
      console.error("Error fetching attendance settings:", error);
      toast({
        title: 'Gagal memuat pengaturan absensi',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSettings = async (newSettings: AttendanceSettingsData) => {
    try {
      const firstSchedule = newSettings.kembaliPondokSchedules?.[0];
      const targetDate = firstSchedule?.endDate ?? newSettings.kembaliPondok_date ?? '';
      const targetStartDate = firstSchedule?.startDate ?? newSettings.kembaliPondok_startDate ?? '';
      const targetStartTime = firstSchedule?.startTime ?? newSettings.kembaliPondok_startTime ?? '00:00';
      const targetSanction = firstSchedule?.violationSanction ?? newSettings.kembaliPondok_violationSanction ?? '';
      
      const targetHour = firstSchedule 
        ? Number(firstSchedule.endTime.split(':')[0]) 
        : (newSettings.kembaliPondok_deadlineHour ?? newSettings.kembaliAsrama_deadlineHour ?? 17);
      const targetMinute = firstSchedule 
        ? Number(firstSchedule.endTime.split(':')[1]) 
        : (newSettings.kembaliPondok_deadlineMinute ?? newSettings.kembaliAsrama_deadlineMinute ?? 0);
      const targetPoints = firstSchedule?.violationPoints ?? newSettings.kembaliPondok_violationPoints ?? newSettings.kembaliAsrama_violationPoints ?? 5;

      // 1. Field lama Firestore (kini kolom dokumen yang sama di D1)
      const firestoreFields = {
        absenPagi_deadlineHour: newSettings.absenPagi_deadlineHour ?? 7,
        absenPagi_deadlineMinute: newSettings.absenPagi_deadlineMinute ?? 10,
        absenPagi_violationPoints: newSettings.absenPagi_violationPoints ?? 1,
        absenPagi_dailySchedules: newSettings.absenPagi_dailySchedules ?? null,
        kembaliAsrama_deadlineHour: targetHour,
        kembaliAsrama_deadlineMinute: targetMinute,
        kembaliAsrama_violationPoints: targetPoints,
        kembaliPondok_startDate: targetStartDate || null,
        kembaliPondok_startTime: targetStartTime || null,
        kembaliPondok_violationSanction: targetSanction || null,
      };

      // 2. Field lama RTDB settings/attendance — ikut ditulis ke dokumen D1 yang
      //    sama supaya pembaca lama (mis. absenPtkService) tetap menemukan nilainya.
      const rtdbFields = {
        absenPagi_deadlineHour: newSettings.absenPagi_deadlineHour ?? 7,
        absenPagi_deadlineMinute: newSettings.absenPagi_deadlineMinute ?? 10,
        absenPagi_violationPoints: newSettings.absenPagi_violationPoints ?? 1,
        absenPagi_dailySchedules: newSettings.absenPagi_dailySchedules ?? null,
        kembaliPondok_date: targetDate || null,
        kembaliPondok_startDate: targetStartDate || null,
        kembaliPondok_startTime: targetStartTime || null,
        kembaliPondok_violationSanction: targetSanction || null,
        kembaliPondok_deadlineHour: targetHour,
        kembaliPondok_deadlineMinute: targetMinute,
        kembaliPondok_violationPoints: targetPoints,
        kembaliAsrama_deadlineHour: targetHour,
        kembaliAsrama_deadlineMinute: targetMinute,
        kembaliAsrama_violationPoints: targetPoints,
        kembaliPondokSchedules: newSettings.kembaliPondokSchedules ?? settings?.kembaliPondokSchedules ?? null,
      };

      // Satu tulis, satu sumber: app_documents settings/attendance (merge seperti setDoc merge).
      await docsApi.update('settings', SETTINGS_DOC_ID, { ...firestoreFields, ...rtdbFields });

      setSettings(prev => ({
        ...prev,
        ...newSettings,
        absenPagi_dailySchedules: newSettings.absenPagi_dailySchedules ?? prev.absenPagi_dailySchedules,
        kembaliPondokSchedules: newSettings.kembaliPondokSchedules ?? prev.kembaliPondokSchedules,
        kembaliPondok_date: targetDate,
        kembaliPondok_startDate: targetStartDate,
        kembaliPondok_startTime: targetStartTime,
        kembaliPondok_violationSanction: targetSanction,
        kembaliPondok_deadlineHour: targetHour,
        kembaliPondok_deadlineMinute: targetMinute,
        kembaliPondok_violationPoints: targetPoints,
        kembaliAsrama_deadlineHour: targetHour,
        kembaliAsrama_deadlineMinute: targetMinute,
        kembaliAsrama_violationPoints: targetPoints,
      }));
    } catch (error) {
      console.error("Error updating attendance settings:", error);
      toast({
        title: 'Gagal menyimpan pengaturan',
        variant: 'destructive',
      });
      throw error;
    }
  };

  return { settings, loading, fetchSettings, updateSettings };
};