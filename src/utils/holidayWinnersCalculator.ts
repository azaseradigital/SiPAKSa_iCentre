export interface WinnerRecord {
  id: string;
  name: string;
  kelas: string;
  lembaga: string;
  totalSholat: number;
  totalTilawah: number;
  totalMurojaah: number;
  totalZiyadah: number;
  totalBantuOrtu: number;
  validDays: number;
  score: number;
}

export const calculateHolidayWinners = (
  students: any[],
  allTasks: any,
  startDateStr: string = "2026-06-19",
  endDateStr: string = "2026-07-12"
): Record<string, WinnerRecord[]> => {
  const results: WinnerRecord[] = [];

  // Create lookup for faster student details access
  const studentMap: Record<string, any> = {};
  students.forEach((s) => {
    studentMap[s.id] = s;
  });

  for (const studentId in allTasks) {
    const studentInfo = studentMap[studentId];
    if (!studentInfo || !studentInfo.nama) continue;

    const yearMonths = allTasks[studentId];
    if (!yearMonths) continue;

    let totalSholat = 0,
      totalMurojaah = 0,
      totalTilawah = 0,
      totalZiyadah = 0,
      totalBantuOrtu = 0,
      validDays = 0;

    for (const ym in yearMonths) {
      const days = yearMonths[ym];
      if (!days) continue;

      for (const day in days) {
        if (!days[day]) continue;

        const dayStr = String(day).padStart(2, '0');
        const fullDate = `${ym}-${dayStr}`;

        if (fullDate < startDateStr || fullDate > endDateStr) continue;

        validDays++;
        const dayData = days[day];

        if (dayData.sholat) {
          if (dayData.sholat.subuh) totalSholat++;
          if (dayData.sholat.dhuhr || dayData.sholat.dzuhur) totalSholat++;
          if (dayData.sholat.asr || dayData.sholat.ashar) totalSholat++;
          if (dayData.sholat.maghrib) totalSholat++;
          if (dayData.sholat.isya) totalSholat++;
        }
        
        if (dayData.murojaahSesi) totalMurojaah += Object.keys(dayData.murojaahSesi).length;
        else if (dayData.murojaah && dayData.murojaah.surat) totalMurojaah++;
        
        if (dayData.tilawahSesi) totalTilawah += Object.keys(dayData.tilawahSesi).length;
        else if (dayData.tilawah && dayData.tilawah.surat) totalTilawah++;
        
        if (dayData.ziyadahSesi) totalZiyadah += Object.keys(dayData.ziyadahSesi).length;
        else if (dayData.ziyadah && dayData.ziyadah.surat) totalZiyadah++;
        
        if (dayData.membantOrangTua || dayData.bantuOrtu) totalBantuOrtu++;
      }
    }

    if (validDays > 0) {
      // Skema poin
      const score = 
        (totalSholat * 10) + 
        (totalTilawah * 30) + 
        (totalMurojaah * 40) + 
        (totalZiyadah * 50) + 
        (totalBantuOrtu * 20);

      if (score > 0) {
        results.push({
          id: studentId,
          name: studentInfo.nama,
          kelas: studentInfo.kelas || "-",
          lembaga: studentInfo.tingkat || "Unknown",
          totalSholat,
          totalTilawah,
          totalMurojaah,
          totalZiyadah,
          totalBantuOrtu,
          validDays,
          score
        });
      }
    }
  }

  // Group by lembaga
  const byLembaga: Record<string, WinnerRecord[]> = {};
  for (const r of results) {
    if (!byLembaga[r.lembaga]) byLembaga[r.lembaga] = [];
    byLembaga[r.lembaga].push(r);
  }

  // Sort & take top 5
  for (const lembaga in byLembaga) {
    byLembaga[lembaga].sort((a, b) => b.score - a.score);
    byLembaga[lembaga] = byLembaga[lembaga].slice(0, 5);
  }

  return byLembaga;
};
