/**
 * absensiService.ts
 * Service terpusat untuk menulis data absensi santri ke Cloudflare D1.
 * Dipakai oleh AbsenPage (via handleSetStatus) dan NfcAbsenPage.
 * Memastikan logika late-check, pelanggaran, dan notif hanya ada di satu tempat.
 */

import { format, isToday } from 'date-fns';
import type { AttendanceSettingsData } from '@/hooks/useAttendanceSettings';
import { getMorningCutoff } from '@/hooks/useAttendanceSettings';
import { formatInstitution } from '@/lib/utils';
import { attendanceApi, pelanggaranApi } from '@/services/sipaksaApi';

export type Activity = 'Pagi' | 'KBM' | 'Kembali Pondok';
export type AttendanceStatus = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';
export type AttendanceSource = 'manual' | 'QR' | 'NFC';

export interface StudentDetails {
  id: string;
  nama: string;
  kelas: string;
  lembaga?: string;
  tingkat: string;
  dormitory: string;
  guruHalaqah?: string | null;
  points?: number;
  [key: string]: any;
}

export interface RecordAttendanceParams {
  studentName: string;
  studentDetails: StudentDetails;
  status: AttendanceStatus;
  activity: Activity;
  date: Date;
  settings: AttendanceSettingsData;
  source?: AttendanceSource;
}

export interface RecordAttendanceResult {
  success: boolean;
  isLate: boolean;
  jamMasuk: string | null;
  docId: string;
  pointsAdded?: number;
  violationType?: string;
  violationSanction?: string;
}

// ─── Helper: Cek apakah tanggal dalam range jadwal ─────────────────────────

function isDateInScheduleRange(schedule: any, date: Date): boolean {
  if (!schedule.startDate || !schedule.endDate) return true;
  const [sY, sM, sD] = schedule.startDate.split('-').map(Number);
  const [eY, eM, eD] = schedule.endDate.split('-').map(Number);
  const start = new Date(sY, sM - 1, sD, 0, 0, 0);
  const end = new Date(eY, eM - 1, eD, 23, 59, 59);
  const sel = new Date(date);
  sel.setHours(12, 0, 0, 0);
  return sel >= start && sel <= end;
}

// ─── Helper: Deteksi terlambat ─────────────────────────────────────────────

function detectLate(
  now: Date,
  activity: Activity,
  studentDetails: StudentDetails,
  date: Date,
  settings: AttendanceSettingsData
): {
  isLate: boolean;
  pointsAdded: number;
  violationType: string;
  violationSanction: string;
} {
  let isLate = false;
  let pointsAdded = 0;
  let violationType = '';
  let violationSanction = '';

  if (activity === 'Pagi') {
    const isSelectedDateToday = isToday(date || now);
    if (isSelectedDateToday) {
      const morningCutoff = getMorningCutoff(now, settings);
      const cutoff = new Date(now);
      cutoff.setHours(
        morningCutoff.hour,
        morningCutoff.minute,
        0,
        0
      );
      if (now > cutoff) {
        isLate = true;
        violationType = 'Terlambat Masuk Sekolah';
        pointsAdded = morningCutoff.points;
      }
    }
  } else if (
    activity === 'Kembali Pondok' &&
    studentDetails.dormitory !== 'Non Asrama'
  ) {
    const studentKelas = (studentDetails.kelas || '').trim().toUpperCase();
    const schedules = (settings as any).kembaliPondokSchedules || [];

    // Prioritas: cocok kelas + range tanggal
    let matched =
      schedules.find(
        (s: any) =>
          s.isActive !== false &&
          isDateInScheduleRange(s, date) &&
          (s.targetClasses || []).some(
            (tc: string) => tc.trim().toUpperCase() === studentKelas
          )
      ) ??
      schedules.find(
        (s: any) =>
          s.isActive !== false &&
          isDateInScheduleRange(s, date) &&
          (s.targetClasses || []).some((tc: string) =>
            studentKelas.startsWith(tc.trim().toUpperCase())
          )
      ) ??
      schedules.find(
        (s: any) => s.isActive !== false && isDateInScheduleRange(s, date)
      ) ??
      schedules.find((s: any) => s.isActive !== false);

    let endDateTime: Date;
    if (matched) {
      const [eY, eM, eD] = matched.endDate.split('-').map(Number);
      const [eH, eMin] = matched.endTime.split(':').map(Number);
      endDateTime = new Date(eY, eM - 1, eD, eH, eMin, 0);
      pointsAdded = matched.violationPoints ?? 5;
      violationSanction = matched.violationSanction ?? '';
    } else {
      const dH = settings.kembaliPondok_deadlineHour ?? 17;
      const dMin = settings.kembaliPondok_deadlineMinute ?? 0;
      if (settings.kembaliPondok_date) {
        const [eY, eM, eD] = settings.kembaliPondok_date.split('-').map(Number);
        endDateTime = new Date(eY, eM - 1, eD, dH, dMin, 0);
      } else {
        endDateTime = new Date(now);
        endDateTime.setHours(dH, dMin, 0, 0);
      }
      pointsAdded = settings.kembaliPondok_violationPoints ?? 5;
      violationSanction = settings.kembaliPondok_violationSanction ?? '';
    }

    if (now > endDateTime) {
      isLate = true;
      violationType = 'Terlambat Kembali Pondok';
    }
  }

  return { isLate, pointsAdded, violationType, violationSanction };
}

// ─── Main Function ─────────────────────────────────────────────────────────

export async function recordAttendance(
  params: RecordAttendanceParams
): Promise<RecordAttendanceResult> {
  const { studentName, studentDetails, status, activity, date, settings, source = 'manual' } = params;

  const now = new Date();
  const docId = `${format(date, 'yyyy-MM-dd')}_${activity}_${studentName}`;

  let jamMasuk: string | null = null;
  let isLate = false;
  let pointsAdded = 0;
  let violationType = '';
  let violationSanction = '';

  if (status === 'Hadir') {
    jamMasuk = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const lateResult = detectLate(now, activity, studentDetails, date, settings);
    isLate = lateResult.isLate;
    pointsAdded = lateResult.pointsAdded;
    violationType = lateResult.violationType;
    violationSanction = lateResult.violationSanction;
  }

  const canonicalLembaga = formatInstitution(studentDetails.lembaga || studentDetails.tingkat || '');

  // Tulis ke Cloudflare D1 via Worker API
  await attendanceApi.upsert({
    id: docId,
    studentId: studentDetails.id || (studentDetails as any).id_santri || docId,
    student_id: studentDetails.id || (studentDetails as any).id_santri || docId,
    namaSantri: studentName,
    status,
    tanggal: format(date, 'yyyy-MM-dd'),
    aktivitas: activity,
    kelas: studentDetails.kelas,
    lembaga: canonicalLembaga,
    dormitory: studentDetails.dormitory,
    guruHalaqah: studentDetails.guruHalaqah ?? null,
    jamMasuk,
  });

  // Jika terlambat dan Hadir — catat pelanggaran (idempotent via ID unik)
  if (isLate && status === 'Hadir' && pointsAdded > 0) {
    const sanctionText = violationSanction ? `. Sanksi: ${violationSanction}` : '';
    const violationDocId = `${docId}_terlambat`;

    // Cek apakah pelanggaran sudah ada sebelumnya (idempotency)
    try {
      const existing = await pelanggaranApi.list({ student_id: studentDetails.id, limit: 1 });
      const alreadyExist = existing.some((p: any) => p.id === violationDocId);
      if (!alreadyExist) {
        await pelanggaranApi.create({
          id: violationDocId,
          studentId: studentDetails.id || (studentDetails as any).id_santri,
          namaSantri: studentName,
          tanggal: format(now, 'yyyy-MM-dd'),
          lembaga: canonicalLembaga,
          tingkat: canonicalLembaga,
          kelas: studentDetails.kelas,
          jenisPelanggaran: violationType,
          keterangan: `Terlambat absen ${activity} pada ${jamMasuk}${sanctionText}`,
          pointsAdded,
        } as any);
      }
    } catch (pelanggaranErr) {
      console.warn('[absensiService] Gagal catat pelanggaran (non-blocking):', pelanggaranErr);
    }
  }

  return {
    success: true,
    isLate,
    jamMasuk,
    docId,
    pointsAdded: isLate ? pointsAdded : undefined,
    violationType: isLate ? violationType : undefined,
    violationSanction: isLate && violationSanction ? violationSanction : undefined,
  };
}
