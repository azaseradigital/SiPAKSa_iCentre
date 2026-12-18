import { useState, useEffect, useMemo, useCallback } from 'react';
// Absensi piket dibaca dari tabel D1 piket_attendance; roster jadwal dari collection
// D1 `jadwal` lewat rtdbShim (onValue menjadi polling 20 detik) agar tetap identik
// dengan halaman yang menulis jadwal lewat shim yang sama.
import { ref, onValue } from '@/services/d1/rtdbShim';
import { piketAttendanceApi } from '@/services/attendanceService';
import { getLogicalDate, getDayName, dateKeyLokal } from '@/utils/monicaShared';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { piketJadwalApi, type PiketHariIniRow } from '@/services/sipaksaApi';

const nameKey = (s: string) => String(s || '').toLowerCase().trim();

/**
 * Roster petugas hari ini + absensi.
 *
 * Sumber utama: Cloudflare D1 `/api/piket-jadwal` (sama dengan /jadwal-piket).
 * Fallback: collection D1 `jadwal` (sistem lama) bila D1 belum punya entri hari ini.
 * Absensi dari tabel D1 `piket_attendance` (polling).
 */
export const useJadwalPiket = () => {
  const { authorizedStaffList } = useAuthorizedStaff();

  const [jadwal, setJadwal] = useState<any[]>([]);
  const [piketAttendance, setPiketAttendance] = useState<any>({});
  const [cfHariIni, setCfHariIni] = useState<PiketHariIniRow[]>([]);
  const [cfReady, setCfReady] = useState(false);
  const [loading, setLoading] = useState(true);

  const d = getLogicalDate();
  const todayISO = dateKeyLokal(d);
  const activeTodayDay = getDayName(d);

  useEffect(() => {
    // Absensi hari ini: tabel D1 piket_attendance (dulu RTDB piketAttendance/{tanggal}).
    let berhenti = false;
    const tarikAbsensi = async () => {
      try {
        const map = await piketAttendanceApi.mapForDate(todayISO);
        if (!berhenti) setPiketAttendance(map);
      } catch (e) {
        console.warn('[useJadwalPiket] muat piket_attendance gagal', e);
      }
    };
    tarikAbsensi();
    const absensiTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') tarikAbsensi();
    }, 20_000);

    // Roster lama: collection D1 `jadwal`.
    const unsubJadwal = onValue(ref(null, 'jadwal'), (snap) => {
      const data = snap.val();
      const jadwalRaw = data ? Object.entries(data).map(([id, val]: any) => ({ ...val, id })) : [];
      setJadwal(jadwalRaw);
      setLoading(false);
    });

    return () => {
      berhenti = true;
      unsubJadwal();
      window.clearInterval(absensiTimer);
    };
  }, [todayISO]);

  const loadCfHariIni = useCallback(async () => {
    try {
      const res = await piketJadwalApi.getHariIni(activeTodayDay);
      setCfHariIni(res.jadwals || []);
    } catch (e) {
      console.warn('[useJadwalPiket] Cloudflare hari-ini gagal, fallback RTDB', e);
      setCfHariIni([]);
    } finally {
      setCfReady(true);
    }
  }, [activeTodayDay]);

  useEffect(() => {
    loadCfHariIni();
    const t = setInterval(loadCfHariIni, 30000);
    return () => clearInterval(t);
  }, [loadCfHariIni]);

  const isAttended = (nama: string, guruId?: string) => {
    return Object.entries(piketAttendance || {}).some(([key, a]: [string, any]) => {
      if (guruId && (key.startsWith(`${guruId}_`) || a?.uid === guruId || a?.userId === guruId)) {
        return !!(a?.waktuCheckIn || a?.in);
      }
      return nameKey(a?.nama || a?.name || '') === nameKey(nama) && !!(a?.waktuCheckIn || a?.in);
    });
  };

  const guruHariIniCloudflare = useMemo(() => {
    if (!cfReady || cfHariIni.length === 0) return [];

    const staffById = new Map(authorizedStaffList.map((s) => [s.id, s]));
    const rows: any[] = [];

    const pushPerson = (j: PiketHariIniRow, guruId: string, role: 'main' | 'partner') => {
      if (!guruId) return;
      const staff = staffById.get(guruId);
      const nama = staff?.name || guruId;
      const shift = j.shift;
      const lokasi = j.lokasi;
      const jam =
        shift?.jam_mulai && shift?.jam_selesai
          ? `${shift.jam_mulai}–${shift.jam_selesai}`
          : '';
      const sesi = [shift?.nama, jam].filter(Boolean).join(' ');

      rows.push({
        id: role === 'partner' ? `${j.id}_partner` : j.id,
        nama,
        jabatan: lokasi?.nama || 'Petugas Piket',
        sesi: sesi || undefined,
        lokasi: lokasi?.nama,
        jadwalUserId: guruId,
        aktif: true,
        sudahHadir: isAttended(nama, guruId),
        source: 'cloudflare',
        hari: j.hari,
        shift_id: j.shift_id,
        lokasi_id: j.lokasi_id,
      });
    };

    for (const j of cfHariIni) {
      if (j.guru_id) pushPerson(j, j.guru_id, 'main');
      if (j.partner_id) pushPerson(j, j.partner_id, 'partner');
    }

    return rows.sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
  }, [cfReady, cfHariIni, authorizedStaffList, piketAttendance]);

  // Fallback RTDB lama
  const guruHariIniRtdb = useMemo(() => {
    if (jadwal.length === 0) return [];

    const rawPekan = Math.ceil(d.getDate() / 7);
    const pekanBerjalan = rawPekan > 5 ? 1 : rawPekan;
    const curMonthIdx = d.getMonth();
    const months = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
    const curMonthKey = months[curMonthIdx];

    const targetKataPekan = new RegExp(`${activeTodayDay}\\s*Pekan\\s*${pekanBerjalan}`, 'i');
    const deteksiPekanKhusus = /pekan\s*\d/i;
    const isWeekendToday = activeTodayDay === 'Sabtu' || activeTodayDay === 'Ahad';

    const filtered = jadwal.filter((g: any) => {
      if (!g.aktif) return false;

      if (g.tanggal && g.tanggal === todayISO) return true;
      if (g.tanggal && g.tanggal !== todayISO) return false;

      const isSabtu = activeTodayDay.toLowerCase().includes('sab');
      const isAhad =
        activeTodayDay.toLowerCase().includes('ahd') ||
        activeTodayDay.toLowerCase().includes('min');

      const gHariRaw = String(g.hari_raw || '').toLowerCase();
      const gHariArr = (g.hari || []).map((h: any) => String(h).toLowerCase());

      const matchDay =
        (isSabtu && (gHariRaw.includes('sab') || gHariArr.some((h: string) => h.includes('sab')))) ||
        (isAhad &&
          (gHariRaw.includes('ahd') ||
            gHariRaw.includes('min') ||
            gHariArr.some((h: string) => h.includes('ahd') || h.includes('min')))) ||
        (!isSabtu &&
          !isAhad &&
          (gHariArr.includes(activeTodayDay.toLowerCase()) || gHariRaw.includes(activeTodayDay.toLowerCase())));

      if (!matchDay) return false;

      if (g.bulan) {
        const bStr = g.bulan.toLowerCase().trim();
        const curMonthFull = [
          'januari', 'februari', 'maret', 'april', 'mei', 'juni',
          'juli', 'agustus', 'september', 'oktober', 'november', 'desember',
        ][curMonthIdx];
        if (!bStr.includes(curMonthKey) && !bStr.includes(curMonthFull) && bStr !== '') return false;
      }

      if (isWeekendToday) {
        const candidates = jadwal.filter((x) => {
          if (!x.aktif) return false;
          const xHariRaw = String(x.hari_raw || '').toLowerCase();
          const xHariArr = (x.hari || []).map((h: any) => String(h).toLowerCase());
          return (
            (isSabtu && (xHariRaw.includes('sab') || xHariArr.some((h: string) => h.includes('sab')))) ||
            (isAhad &&
              (xHariRaw.includes('ahd') ||
                xHariRaw.includes('min') ||
                xHariArr.some((h: string) => h.includes('ahd') || h.includes('min'))))
          );
        });

        const fullMonthName = [
          'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
          'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
        ][curMonthIdx];
        const monthMatches = candidates.filter(
          (x) =>
            String(x.bulan || '').toLowerCase().includes(fullMonthName.toLowerCase()) ||
            String(x.bulan || '') === ''
        );
        const scope = monthMatches.length > 0 ? monthMatches : candidates;
        const rotaMatches = scope.filter((x) => {
          const p = String(x.pekan || '').toLowerCase();
          if (p.includes('tiap') || p.includes('setiap')) return true;
          const startP = Number(x.startPekan !== undefined ? x.startPekan : x.pekan_start || 1);
          const shifted = (((pekanBerjalan - 1) + startP - 1) % 5) + 1;
          return p.includes(String(shifted)) || p === String(shifted);
        });
        const result = rotaMatches.length > 0 ? rotaMatches : scope;
        return result.some((r) => String(r.id) === String(g.id));
      }

      if (gHariRaw && deteksiPekanKhusus.test(gHariRaw)) {
        const segments = gHariRaw.split(/[,|]+/).map((s: string) => s.trim());
        const activeSegment = segments.find((s: string) => s.includes(activeTodayDay.toLowerCase()));
        if (activeSegment && deteksiPekanKhusus.test(activeSegment)) {
          return targetKataPekan.test(activeSegment);
        }
      }

      return true;
    });

    return filtered.map((g) => ({
      ...g,
      source: 'rtdb',
      sudahHadir: isAttended(g.nama || '', g.jadwalUserId || g.uid),
    }));
  }, [jadwal, piketAttendance, todayISO, activeTodayDay]);

  const guruHariIni = useMemo(() => {
    if (guruHariIniCloudflare.length > 0) return guruHariIniCloudflare;
    return guruHariIniRtdb;
  }, [guruHariIniCloudflare, guruHariIniRtdb]);

  return {
    jadwal,
    guruHariIni,
    piketAttendance,
    loading: loading || !cfReady,
    jadwalSource: guruHariIniCloudflare.length > 0 ? ('cloudflare' as const) : ('rtdb' as const),
    refreshHariIni: loadCfHariIni,
  };
};
