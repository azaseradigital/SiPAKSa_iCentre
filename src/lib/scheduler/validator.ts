// ============================================================
// SCHEDULE VALIDATOR — Hard & Soft Constraint Checks
// ============================================================

import type {
  SlotJadwal, ScheduleConflict, ValidationResult,
  JadwalGuru, JadwalMapel, JadwalKelas, AlokasiMapel,
  PengaturanJadwal, HariAktif
} from './types';

export interface ValidatorContext {
  slots: SlotJadwal[];
  guru: JadwalGuru[];
  mapel: JadwalMapel[];
  kelas: JadwalKelas[];
  alokasi: AlokasiMapel[];
  pengaturan: PengaturanJadwal;
}

export function validateSchedule(ctx: ValidatorContext): ValidationResult {
  const errors: ScheduleConflict[] = [];
  const warnings: ScheduleConflict[] = [];

  const { slots, guru, mapel, kelas, alokasi, pengaturan } = ctx;
  const belajarJPs = new Set(pengaturan.slotWaktu.filter(s => s.tipe === 'belajar').map(s => s.jpKe));

  // ── H1: Guru tidak boleh mengajar 2 kelas di jam sama ─────────────
  const guruTimeMap = new Map<string, SlotJadwal[]>();
  slots.forEach(s => {
    if (!belajarJPs.has(s.jpKe)) return;
    const key = `${s.guruId}|${s.hari}|${s.jpKe}`;
    if (!guruTimeMap.has(key)) guruTimeMap.set(key, []);
    guruTimeMap.get(key)!.push(s);
  });
  guruTimeMap.forEach((ss) => {
    if (ss.length > 1) {
      const g = guru.find(g => g.id === ss[0].guruId);
      const kelasNama = ss.map(s => kelas.find(k => k.id === s.kelasId)?.namaKelas || s.kelasId).join(' & ');
      errors.push({
        type: 'TEACHER_DOUBLE',
        severity: 'error',
        message: `${g?.nama || ss[0].guruId} mengajar 2 kelas bersamaan: ${kelasNama} — ${ss[0].hari} JP ${ss[0].jpKe}`,
        guruId: ss[0].guruId,
        guruNama: g?.nama,
        hari: ss[0].hari as HariAktif,
        jpKe: ss[0].jpKe,
        slotIds: ss.map(s => s.id),
        suggestion: 'Pindahkan salah satu mapel ke jam lain',
      });
    }
  });

  // ── H2: Kelas tidak boleh punya 2 guru di jam sama ────────────────
  const kelasTimeMap = new Map<string, SlotJadwal[]>();
  slots.forEach(s => {
    if (!belajarJPs.has(s.jpKe)) return;
    const key = `${s.kelasId}|${s.hari}|${s.jpKe}`;
    if (!kelasTimeMap.has(key)) kelasTimeMap.set(key, []);
    kelasTimeMap.get(key)!.push(s);
  });
  kelasTimeMap.forEach((ss) => {
    if (ss.length > 1) {
      const k = kelas.find(k => k.id === ss[0].kelasId);
      errors.push({
        type: 'CLASS_DOUBLE',
        severity: 'error',
        message: `Kelas ${k?.namaKelas || ss[0].kelasId} punya 2 pelajaran sekaligus — ${ss[0].hari} JP ${ss[0].jpKe}`,
        kelasId: ss[0].kelasId,
        kelasNama: k?.namaKelas,
        hari: ss[0].hari as HariAktif,
        jpKe: ss[0].jpKe,
        slotIds: ss.map(s => s.id),
        suggestion: 'Hapus salah satu slot yang dobel',
      });
    }
  });

  // ── H4-H5: Guru tidak melebihi batas jam ──────────────────────────
  const guruLoadMap = new Map<string, number>();
  const guruDayMap = new Map<string, Map<HariAktif, number>>();

  slots.forEach(s => {
    if (!belajarJPs.has(s.jpKe)) return;
    guruLoadMap.set(s.guruId, (guruLoadMap.get(s.guruId) || 0) + 1);
    if (!guruDayMap.has(s.guruId)) guruDayMap.set(s.guruId, new Map());
    const dayMap = guruDayMap.get(s.guruId)!;
    dayMap.set(s.hari as HariAktif, (dayMap.get(s.hari as HariAktif) || 0) + 1);
  });

  guru.forEach(g => {
    const weekLoad = guruLoadMap.get(g.id) || 0;
    if (weekLoad > g.maksimalJamMinggu) {
      warnings.push({
        type: 'TEACHER_OVERLOAD',
        severity: 'warning',
        message: `${g.nama}: ${weekLoad} JP/pekan (max ${g.maksimalJamMinggu})`,
        guruId: g.id,
        guruNama: g.nama,
        suggestion: `Kurangi beban ${g.nama} atau sesuaikan batas maksimal`,
      });
    }
    const dayMap = guruDayMap.get(g.id);
    if (dayMap) {
      dayMap.forEach((dayLoad, hari) => {
        if (dayLoad > g.maksimalJamHari) {
          warnings.push({
            type: 'TEACHER_OVERLOAD',
            severity: 'warning',
            message: `${g.nama}: ${dayLoad} JP di ${hari} (max ${g.maksimalJamHari}/hari)`,
            guruId: g.id,
            guruNama: g.nama,
            hari,
            suggestion: `Pindahkan sebagian JP ${g.nama} di hari ${hari} ke hari lain`,
          });
        }
      });
    }
  });

  // ── H9: Total JP per mapel per kelas terpenuhi ────────────────────
  alokasi.forEach(a => {
    const actualJP = slots.filter(
      s => s.kelasId === a.kelasId && s.mapelId === a.mapelId
    ).length;
    if (actualJP < a.jpPerMinggu) {
      const k = kelas.find(k => k.id === a.kelasId);
      const m = mapel.find(m => m.id === a.mapelId);
      warnings.push({
        type: 'UNALLOCATED',
        severity: 'warning',
        message: `${m?.namaMapel || a.mapelId} di kelas ${k?.namaKelas || a.kelasId}: ${actualJP}/${a.jpPerMinggu} JP terpenuhi`,
        kelasId: a.kelasId,
        kelasNama: k?.namaKelas,
        mapelId: a.mapelId,
        guruId: a.guruId,
        suggestion: `Tambahkan ${a.jpPerMinggu - actualJP} JP lagi`,
      });
    }
  });

  // ── H11-H12: Guru tidak mengajar di hari libur / jam tidak bersedia
  slots.forEach(s => {
    const g = guru.find(g => g.id === s.guruId);
    if (!g) return;
    if (g.hariLibur.includes(s.hari as HariAktif)) {
      errors.push({
        type: 'UNAVAILABLE',
        severity: 'error',
        message: `${g.nama} dijadwalkan di ${s.hari} (hari libur guru)`,
        guruId: g.id,
        guruNama: g.nama,
        hari: s.hari as HariAktif,
        jpKe: s.jpKe,
        slotIds: [s.id],
        suggestion: `Pindahkan slot ini ke hari lain`,
      });
    }
    const unavailable = g.jamTidakBersedia.some(
      j => j.hari === s.hari && s.jpKe >= j.jpMulai && s.jpKe <= j.jpSelesai
    );
    if (unavailable) {
      warnings.push({
        type: 'UNAVAILABLE',
        severity: 'warning',
        message: `${g.nama} tidak bersedia di ${s.hari} JP ${s.jpKe}`,
        guruId: g.id,
        guruNama: g.nama,
        hari: s.hari as HariAktif,
        jpKe: s.jpKe,
        slotIds: [s.id],
        suggestion: `Sesuaikan jadwal dengan kesediaan ${g.nama}`,
      });
    }
  });

  const summary = {
    noTeacherConflict: errors.filter(e => e.type === 'TEACHER_DOUBLE').length === 0,
    noClassConflict: errors.filter(e => e.type === 'CLASS_DOUBLE').length === 0,
    allJPAllocated: warnings.filter(w => w.type === 'UNALLOCATED').length === 0,
    teacherLoadValid: warnings.filter(w => w.type === 'TEACHER_OVERLOAD').length === 0,
    noUnavailableViolation: errors.filter(e => e.type === 'UNAVAILABLE').length === 0,
  };

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    summary,
  };
}

// ── Quick check: is a specific slot placement valid? ─────────────────
export function isSlotValid(
  slot: Omit<SlotJadwal, 'id'>,
  existingSlots: SlotJadwal[],
  guru: JadwalGuru[]
): { valid: boolean; reason?: string } {
  const g = guru.find(g => g.id === slot.guruId);

  // Teacher double at same time
  const guruConflict = existingSlots.find(
    s => s.id !== (slot as SlotJadwal).id &&
         s.guruId === slot.guruId &&
         s.hari === slot.hari &&
         s.jpKe === slot.jpKe
  );
  if (guruConflict) {
    return { valid: false, reason: `${g?.nama || 'Guru'} sudah mengajar di jam ini` };
  }

  // Kelas conflict
  const kelasConflict = existingSlots.find(
    s => s.id !== (slot as SlotJadwal).id &&
         s.kelasId === slot.kelasId &&
         s.hari === slot.hari &&
         s.jpKe === slot.jpKe
  );
  if (kelasConflict) {
    return { valid: false, reason: `Kelas sudah ada pelajaran di jam ini` };
  }

  // Guru hari libur
  if (g?.hariLibur.includes(slot.hari as HariAktif)) {
    return { valid: false, reason: `${g.nama} libur di hari ${slot.hari}` };
  }

  return { valid: true };
}
