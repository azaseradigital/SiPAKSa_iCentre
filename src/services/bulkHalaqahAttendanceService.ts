import { ref, get, set } from '@/services/d1/rtdbShim';
import { attendanceApi } from '@/services/sipaksaApi';
import { mootabaahService } from '@/services/mootabaahService';
import { formatInstitution } from '@/lib/utils';
import { halaqahAktivitas } from '@/lib/halaqahPresensi';

export interface HalaqahSummaryDetail {
  guru: string;
  sesi: 'pagi' | 'sore';
  total: number;
  hadir: number;
  alfa: number;
  sakit: number;
  izin: number;
}

export interface BulkAutoAttendanceResult {
  success: boolean;
  tanggal: string;
  sesi: 'pagi' | 'sore' | 'both';
  totalSantri: number;
  totalHalaqah: number;
  hadirCount: number;
  alfaCount: number;
  sakitCount: number;
  izinCount: number;
  errorsCount: number;
  halaqahDetails: HalaqahSummaryDetail[];
}

export interface BulkAttendanceProgress {
  message: string;
  percent: number;
  currentTeacher?: string;
}

/**
 * Mencocokkan data santri SiPAKSa dengan data setoran Mootaba'ah
 */
export function matchStudentWithSetoran(student: any, setoranItems: any[]): any | null {
  if (!student || !Array.isArray(setoranItems) || setoranItems.length === 0) return null;

  const sNameNorm = (student.nama || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const sNik = student.nik ? String(student.nik).trim() : '';
  const sNisn = student.nisn ? String(student.nisn).trim() : '';

  return setoranItems.find(st => {
    if (!st) return false;
    const stNameNorm = (st.studentName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const stKeyNorm = (st.studentKey || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const stNik = st.nik ? String(st.nik).trim() : '';
    const stNisn = st.nisn ? String(st.nisn).trim() : '';

    if (sNameNorm && (sNameNorm === stNameNorm || sNameNorm === stKeyNorm)) return true;
    if (sNik && stNik && sNik === stNik) return true;
    if (sNisn && stNisn && sNisn === stNisn) return true;
    if (sNameNorm.length >= 5 && stNameNorm.length >= 5) {
      if (sNameNorm.includes(stNameNorm) || stNameNorm.includes(sNameNorm)) return true;
    }
    return false;
  }) || null;
}

const STATUS_MAP: Record<'H' | 'S' | 'I' | 'A', 'Hadir' | 'Sakit' | 'Izin' | 'Alpa'> = {
  H: 'Hadir',
  S: 'Sakit',
  I: 'Izin',
  A: 'Alpa',
};

/**
 * Eksekusi Auto-Absen Massal untuk seluruh halaqah sekaligus
 */
export async function executeBulkAutoAttendance(
  tanggal: string,
  sesi: 'pagi' | 'sore' | 'both',
  students: any[],
  onProgress?: (p: BulkAttendanceProgress) => void
): Promise<BulkAutoAttendanceResult> {
  const result: BulkAutoAttendanceResult = {
    success: false,
    tanggal,
    sesi,
    totalSantri: 0,
    totalHalaqah: 0,
    hadirCount: 0,
    alfaCount: 0,
    sakitCount: 0,
    izinCount: 0,
    errorsCount: 0,
    halaqahDetails: [],
  };

  if (!tanggal || !students || students.length === 0) {
    return result;
  }

  // 1. Ambil data setoran dari Mootaba'ah
  onProgress?.({ message: `Mengambil data setoran Mootaba'ah tanggal ${tanggal}...`, percent: 10 });
  let setoranList: any[] = [];
  try {
    setoranList = await mootabaahService.fetchDailySetoranByDate(tanggal);
  } catch (err) {
    console.warn('Gagal memuat data setoran harian Mootabaah:', err);
    setoranList = [];
  }

  const sessionsToProcess: ('pagi' | 'sore')[] = sesi === 'both' ? ['pagi', 'sore'] : [sesi];
  const allAttendanceRecordsToUpsert: any[] = [];

  for (let sIdx = 0; sIdx < sessionsToProcess.length; sIdx++) {
    const currentSesi = sessionsToProcess[sIdx];
    const aktivitas = halaqahAktivitas(currentSesi);

    // Kumpulkan seluruh santri yang memiliki guru halaqah untuk sesi ini
    const teacherMap = new Map<string, any[]>();
    students.forEach(st => {
      if (!st || !st.nama) return;
      const rawTeacher = currentSesi === 'pagi' ? st.guruHalaqah : st.guruHalaqahSore;
      const teacherName = typeof rawTeacher === 'string' ? rawTeacher.trim() : (rawTeacher ? String(rawTeacher).trim() : '');
      if (!teacherName || teacherName.toLowerCase() === 'belum terplot' || teacherName.toLowerCase().includes('tes')) {
        return;
      }
      if (!teacherMap.has(teacherName)) {
        teacherMap.set(teacherName, []);
      }
      teacherMap.get(teacherName)!.push(st);
    });

    const teacherEntries = Array.from(teacherMap.entries());
    const totalTeachers = teacherEntries.length;
    if (totalTeachers === 0) {
      continue;
    }

    for (let tIdx = 0; tIdx < totalTeachers; tIdx++) {
      const [teacherName, studentGroup] = teacherEntries[tIdx];
      const cleanName = teacherName.replace(/[.#$/[\]]/g, '_');

      const percent = Math.min(
        85,
        15 + Math.round(((sIdx * totalTeachers + tIdx) / (sessionsToProcess.length * totalTeachers)) * 70)
      );
      onProgress?.({
        message: `Memproses ${currentSesi === 'pagi' ? 'Pagi' : 'Sore'} (${tIdx + 1}/${totalTeachers}): ${teacherName}...`,
        percent,
        currentTeacher: teacherName,
      });

      // Baca data presensi eksisting dari D1 RTDB
      let existingAttendance: Record<string, string> = {};
      try {
        const snap = await get(ref(null, `absenHalaqah/${tanggal}/${currentSesi}/${cleanName}`));
        if (snap.exists()) {
          existingAttendance = snap.val() || {};
        }
      } catch (err) {
        console.warn(`Gagal membaca presensi eksisting untuk ${teacherName}:`, err);
      }

      const newAttendance: Record<string, string> = { ...existingAttendance };
      let hCount = 0;
      let sCount = 0;
      let iCount = 0;
      let aCount = 0;

      const halaqahEntries: { student: any; code: string; jam?: string }[] = [];

      studentGroup.forEach(st => {
        const match = matchStudentWithSetoran(st, setoranList);
        const prevCode = existingAttendance[st.id];

        let targetCode = 'A';
        let jamMasuk: string | undefined = undefined;

        if (match) {
          targetCode = 'H';
          jamMasuk = match.jamSetoran || new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
          hCount++;
        } else if (prevCode === 'S') {
          targetCode = 'S';
          sCount++;
        } else if (prevCode === 'I') {
          targetCode = 'I';
          iCount++;
        } else {
          targetCode = 'A';
          aCount++;
        }

        newAttendance[st.id] = targetCode;
        halaqahEntries.push({ student: st, code: targetCode, jam: jamMasuk });

        // Siapkan baris rekap untuk tabel absensi resmi
        const statusName = STATUS_MAP[targetCode as keyof typeof STATUS_MAP] || 'Alpa';
        allAttendanceRecordsToUpsert.push({
          id: `${tanggal}_${aktivitas}_${st.nama}`,
          studentId: st.id,
          namaSantri: st.nama,
          status: statusName,
          tanggal,
          aktivitas,
          kelas: st.kelas,
          lembaga: formatInstitution(st.tingkat || ''),
          dormitory: st.dormitory,
          guruHalaqah: teacherName,
          jamMasuk: targetCode === 'H' ? jamMasuk : null,
        });
      });

      // Simpan ke RTDB D1 untuk halaqah guru ini
      try {
        await set(ref(null, `absenHalaqah/${tanggal}/${currentSesi}/${cleanName}`), newAttendance);
      } catch (err) {
        console.error(`Gagal menyimpan absen RTDB halaqah ${teacherName}:`, err);
        result.errorsCount++;
      }

      result.totalSantri += studentGroup.length;
      result.hadirCount += hCount;
      result.sakitCount += sCount;
      result.izinCount += iCount;
      result.alfaCount += aCount;
      result.totalHalaqah++;

      result.halaqahDetails.push({
        guru: teacherName,
        sesi: currentSesi,
        total: studentGroup.length,
        hadir: hCount,
        sakit: sCount,
        izin: iCount,
        alfa: aCount,
      });
    }
  }

  // Bulk upsert seluruh rekap absensi ke tabel kehadiran santri Sipaksa (secara bertahap / chunked)
  if (allAttendanceRecordsToUpsert.length > 0) {
    onProgress?.({ message: 'Menyinkronkan rekap ke tabel absensi resmi...', percent: 90 });
    const chunkSize = 350;
    for (let i = 0; i < allAttendanceRecordsToUpsert.length; i += chunkSize) {
      const chunk = allAttendanceRecordsToUpsert.slice(i, i + chunkSize);
      try {
        const res = await attendanceApi.bulkUpsert(chunk);
        if (res.errors && res.errors.length > 0) {
          result.errorsCount += res.errors.length;
        }
      } catch (err) {
        console.error('Gagal bulk upsert absensi santri halaqah:', err);
        result.errorsCount += chunk.length;
      }
    }
  }

  onProgress?.({ message: 'Auto-absen massal selesai!', percent: 100 });
  result.success = true;
  return result;
}
