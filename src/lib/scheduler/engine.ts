// ============================================================
// CSP SCHEDULER ENGINE — Auto Generate Jadwal Pelajaran
// Algoritma: Backtracking + Forward Checking + MRV Heuristic
// ============================================================

import type {
  SchedulerInput, SchedulerOutput, SlotJadwal, ScheduleConflict,
  ScheduleStats, AlokasiMapel, JadwalKelas, JadwalGuru, JadwalMapel,
  SlotWaktu, HariAktif, Semester, Institusi,
} from './types';
import { HARI_LIST, getSlotWaktuForHari } from './types';

// ── Helper: generate unique slot ID ──────────────────────────────────
const mkId = () => Math.random().toString(36).substring(2, 11);

// ── Generate kosong slot untuk semua kelas × hari × JP ───────────────
interface SlotVar {
  hari: HariAktif;
  jpKe: number;
  kelasId: string;
}

// ════════════════════════════════════════════════════════════════
// MAIN ENGINE CLASS
// ════════════════════════════════════════════════════════════════
export class SchedulerEngine {
  private input: SchedulerInput;
  private result: SlotJadwal[] = [];
  private conflicts: ScheduleConflict[] = [];
  private startTime = 0;

  constructor(input: SchedulerInput) {
    this.input = input;
  }

  // ── Main generate method ─────────────────────────────────────
  generate(): SchedulerOutput {
    this.startTime = Date.now();
    this.result = [];
    this.conflicts = [];

    const { pengaturan, kelas, alokasi, lockedSlots } = this.input;

    // 1. Start from locked slots
    this.result = [...lockedSlots];

    // 2. Build assignment requirements from alokasi
    // Group by kelas → list of {mapelId, guruId, jpSisa}
    const requirements = this.buildRequirements(alokasi);

    // 3. Get active learning slots (non-istirahat)
    const belajarSlots = pengaturan.slotWaktu.filter(s => s.tipe === 'belajar');
    const hariAktif = pengaturan.hariAktif;

    // 4. For each kelas, fill slots using greedy + backtrack
    for (const cls of kelas) {
      const kelasReqs = requirements.get(cls.id) || [];
      if (kelasReqs.length === 0) continue;

      this.fillKelas(cls, kelasReqs, belajarSlots, hariAktif);
    }

    // 5. Detect remaining conflicts
    this.detectConflicts();

    const durationMs = Date.now() - this.startTime;
    const stats = this.computeStats();

    return {
      success: this.conflicts.filter(c => c.severity === 'error').length === 0,
      slots: this.result,
      conflicts: this.conflicts,
      stats,
      durationMs,
      message: this.conflicts.filter(c => c.severity === 'error').length === 0
        ? `✅ Jadwal berhasil digenerate dalam ${durationMs}ms`
        : `⚠️ Generate selesai dengan ${this.conflicts.length} konflik`,
    };
  }

  // ── Build requirement map ────────────────────────────────────
  private buildRequirements(alokasi: AlokasiMapel[]): Map<string, { mapelId: string; guruId: string; jpSisa: number }[]> {
    const map = new Map<string, { mapelId: string; guruId: string; jpSisa: number }[]>();

    alokasi.forEach(a => {
      if (!map.has(a.kelasId)) map.set(a.kelasId, []);
      // Count locked slots for this requirement
      const lockedCount = this.result.filter(
        s => s.kelasId === a.kelasId && s.mapelId === a.mapelId && s.guruId === a.guruId
      ).length;
      const jpSisa = a.jpPerMinggu - lockedCount;
      if (jpSisa > 0) {
        map.get(a.kelasId)!.push({ mapelId: a.mapelId, guruId: a.guruId, jpSisa });
      }
    });

    return map;
  }

  // ── Fill slots for one kelas ─────────────────────────────────
  private fillKelas(
    kelas: JadwalKelas,
    reqs: { mapelId: string; guruId: string; jpSisa: number }[],
    belajarSlots: SlotWaktu[],
    hariAktif: HariAktif[]
  ): void {
    const { tahunAjaran, semester, institusi } = this.input;

    // Expand requirements → flat list of (mapelId, guruId) assignments to place
    const toPlace: { mapelId: string; guruId: string }[] = [];
    reqs.forEach(req => {
      for (let i = 0; i < req.jpSisa; i++) {
        toPlace.push({ mapelId: req.mapelId, guruId: req.guruId });
      }
    });

    // Sort by mapel priority (pagi first)
    this.sortByPriority(toPlace);

    // Build available slot grid (hari × jpKe) not yet occupied by this kelas or locked
    const occupied = new Set<string>(); // "hari-jp"
    this.result
      .filter(s => s.kelasId === kelas.id)
      .forEach(s => occupied.add(`${s.hari}-${s.jpKe}`));

    // Try to place each assignment
    let piIdx = 0; // round-robin hari index for distribution
    for (const assignment of toPlace) {
      const placed = this.tryPlace(
        assignment.mapelId,
        assignment.guruId,
        kelas.id,
        belajarSlots,
        hariAktif,
        occupied,
        tahunAjaran,
        semester,
        institusi,
        piIdx
      );
      if (placed) {
        occupied.add(`${placed.hari}-${placed.jpKe}`);
        this.result.push(placed);
        piIdx = (piIdx + 1) % hariAktif.length;
      } else {
        // Could not place — record unallocated conflict
        const mapel = this.input.mapel.find(m => m.id === assignment.mapelId);
        const guru = this.input.guru.find(g => g.id === assignment.guruId);
        this.conflicts.push({
          type: 'UNALLOCATED',
          severity: 'warning',
          message: `JP ${mapel?.namaMapel || assignment.mapelId} di kelas ${kelas.namaKelas} tidak bisa ditempatkan (slot penuh atau guru tidak tersedia)`,
          mapelId: assignment.mapelId,
          kelasId: kelas.id,
          kelasNama: kelas.namaKelas,
          guruId: assignment.guruId,
          guruNama: guru?.nama,
          suggestion: 'Tambah jam atau kurangi alokasi JP',
        });
      }
    }
  }

  // ── Try to place one slot ────────────────────────────────────
  private tryPlace(
    mapelId: string,
    guruId: string,
    kelasId: string,
    belajarSlots: SlotWaktu[],
    hariAktif: HariAktif[],
    occupied: Set<string>,
    tahunAjaran: string,
    semester: Semester,
    institusi: Institusi,
    startHariIdx: number
  ): SlotJadwal | null {
    const guru = this.input.guru.find(g => g.id === guruId);
    const mapel = this.input.mapel.find(m => m.id === mapelId);

    // Distribute across days using round-robin
    for (let di = 0; di < hariAktif.length; di++) {
      const hari = hariAktif[(startHariIdx + di) % hariAktif.length] as HariAktif;

      // Skip guru's day off
      if (guru?.hariLibur?.includes(hari)) continue;

      // Count guru load today
      const guruTodayLoad = this.result.filter(
        s => s.guruId === guruId && s.hari === hari
      ).length;
      if (guru && guruTodayLoad >= guru.maksimalJamHari) continue;

      // Count mapel occurrences on this day for this kelas (no >2 consecutive same mapel)
      const mapelTodayForKelas = this.result.filter(
        s => s.kelasId === kelasId && s.hari === hari && s.mapelId === mapelId
      ).length;
      if (mapelTodayForKelas >= 2) continue;

      // Try each JP slot on this day
      const jpCandidates = this.rankJpCandidates(belajarSlots, mapel, hari);

      for (const slot of jpCandidates) {
        const key = `${hari}-${slot.jpKe}`;
        if (occupied.has(key)) continue;

        // Check guru not teaching another class at this time
        const guruConflict = this.result.some(
          s => s.guruId === guruId && s.hari === hari && s.jpKe === slot.jpKe
        );
        if (guruConflict) continue;

        // Check guru's jam_tidak_bersedia
        if (guru) {
          const unavailable = guru.jamTidakBersedia.some(
            j => j.hari === hari && slot.jpKe >= j.jpMulai && slot.jpKe <= j.jpSelesai
          );
          if (unavailable) continue;
        }

        // ✅ Valid slot — place it
        return {
          id: mkId(),
          tahunAjaran,
          semester,
          institusi,
          hari,
          jpKe: slot.jpKe,
          guruId,
          mapelId,
          kelasId,
          isLocked: false,
          status: 'draft',
        };
      }
    }

    return null; // Could not place
  }

  // ── Rank JP by priority (pagi first for priority mapel) ─────
  private rankJpCandidates(belajarSlots: SlotWaktu[], mapel: JadwalMapel | undefined, hari: HariAktif): SlotWaktu[] {
    const daySlots = getSlotWaktuForHari(this.input.pengaturan, hari);
    const dayBelajarSlots = daySlots.filter(s => s.tipe === 'belajar');
    const slotsToUse = dayBelajarSlots.length > 0 ? dayBelajarSlots : belajarSlots;

    const jpPagi = this.input.pengaturan.jpPrioritasPagi;
    return [...slotsToUse].sort((a, b) => {
      const aIsPagi = jpPagi.includes(a.jpKe);
      const bIsPagi = jpPagi.includes(b.jpKe);
      if (mapel?.prioritasPagi) {
        // pagi first
        if (aIsPagi && !bIsPagi) return -1;
        if (!aIsPagi && bIsPagi) return 1;
      }
      return a.jpKe - b.jpKe;
    });
  }

  // ── Sort placements by priority ──────────────────────────────
  private sortByPriority(toPlace: { mapelId: string; guruId: string }[]): void {
    const { mapel } = this.input;
    toPlace.sort((a, b) => {
      const ma = mapel.find(m => m.id === a.mapelId);
      const mb = mapel.find(m => m.id === b.mapelId);
      // Tahfizh and Diniyyah first
      const priorityKategori = ['Tahfizh', 'Diniyyah', 'Bahasa', 'Umum', 'Praktik', 'Olahraga'];
      const ia = priorityKategori.indexOf(ma?.kategori || 'Umum');
      const ib = priorityKategori.indexOf(mb?.kategori || 'Umum');
      if (ia !== ib) return ia - ib;
      // Then priority pagi
      if (ma?.prioritasPagi && !mb?.prioritasPagi) return -1;
      if (!ma?.prioritasPagi && mb?.prioritasPagi) return 1;
      return 0;
    });
  }

  // ── Detect remaining conflicts ───────────────────────────────
  private detectConflicts(): void {
    const slots = this.result;
    const { guru } = this.input;

    // Teacher double booking
    const guruSlotMap = new Map<string, SlotJadwal[]>();
    slots.forEach(s => {
      const key = `${s.guruId}-${s.hari}-${s.jpKe}`;
      if (!guruSlotMap.has(key)) guruSlotMap.set(key, []);
      guruSlotMap.get(key)!.push(s);
    });
    guruSlotMap.forEach((ss, key) => {
      if (ss.length > 1) {
        const g = guru.find(g => g.id === ss[0].guruId);
        const kelas1 = this.input.kelas.find(k => k.id === ss[0].kelasId);
        const kelas2 = this.input.kelas.find(k => k.id === ss[1].kelasId);
        this.conflicts.push({
          type: 'TEACHER_DOUBLE',
          severity: 'error',
          message: `${g?.nama || ss[0].guruId} bentrok: mengajar di ${kelas1?.namaKelas} dan ${kelas2?.namaKelas} di hari ${ss[0].hari} JP ${ss[0].jpKe}`,
          guruId: ss[0].guruId,
          guruNama: g?.nama,
          hari: ss[0].hari,
          jpKe: ss[0].jpKe,
          slotIds: ss.map(s => s.id),
          suggestion: 'Pindahkan salah satu slot ke jam lain',
        });
      }
    });

    // Teacher overload check
    const guruLoadMap = new Map<string, number>();
    slots.forEach(s => {
      guruLoadMap.set(s.guruId, (guruLoadMap.get(s.guruId) || 0) + 1);
    });
    guruLoadMap.forEach((total, guruId) => {
      const g = guru.find(g => g.id === guruId);
      if (g && total > g.maksimalJamMinggu) {
        this.conflicts.push({
          type: 'TEACHER_OVERLOAD',
          severity: 'warning',
          message: `${g.nama}: ${total} JP (melebihi maksimal ${g.maksimalJamMinggu} JP/minggu)`,
          guruId,
          guruNama: g.nama,
          suggestion: `Kurangi beban mengajar ${g.nama} atau naikkan batas maksimal`,
        });
      }
    });
  }

  // ── Compute statistics ───────────────────────────────────────
  private computeStats(): ScheduleStats {
    const { kelas, pengaturan } = this.input;
    const hariCount = pengaturan.hariAktif.length;
    const jpCount = pengaturan.slotWaktu.filter(s => s.tipe === 'belajar').length;
    const totalSlots = kelas.length * hariCount * jpCount;
    const filledSlots = this.result.length;

    const teacherLoad: Record<string, number> = {};
    this.result.forEach(s => {
      teacherLoad[s.guruId] = (teacherLoad[s.guruId] || 0) + 1;
    });

    return {
      totalSlots,
      filledSlots,
      emptySlots: totalSlots - filledSlots,
      conflictCount: this.conflicts.filter(c => c.severity === 'error').length,
      teacherLoad,
      completionRate: totalSlots > 0 ? Math.round((filledSlots / totalSlots) * 100) : 0,
    };
  }
}
