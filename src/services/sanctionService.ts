import { sanksiApi } from './sipaksaApi';
import { PedomanService } from './pedomanService';

export interface SanctionRecord {
  id: string;
  studentId: string;
  studentName: string;
  threshold: number; // The minPoints that triggered this
  description: string;
  status: 'pending' | 'resolved';
  createdAt: any;
  resolvedAt?: any;
  triggerPoints?: number;
  kepalaNote?: string;
}

// Dimuat sekali dari D1, lalu dipakai untuk mencegah trigger ganda pada
// ambang batas yang sama (pengganti sanksi_records_index di RTDB).
let thresholdCache: Promise<Map<string, Set<number>>> | null = null;

function loadTriggeredThresholds(): Promise<Map<string, Set<number>>> {
  if (!thresholdCache) {
    thresholdCache = sanksiApi
      .list()
      .then(rows => {
        const map = new Map<string, Set<number>>();
        rows.forEach((r: any) => {
          if (!r?.studentId) return;
          const set = map.get(r.studentId) || new Set<number>();
          if (r.threshold !== null && r.threshold !== undefined) set.add(Number(r.threshold));
          map.set(r.studentId, set);
        });
        return map;
      })
      .catch(err => {
        thresholdCache = null;
        throw err;
      });
  }
  return thresholdCache;
}

export const SanctionService = {
  /**
   * Main entry point to check if a student reached a new sanction threshold
   */
  async checkAndTriggerSanction(studentId: string, studentName: string, points: number) {
    try {
      // 1. Get current Pedoman to see thresholds
      const pedoman = await PedomanService.seedDataIfEmpty();
      const bab5 = pedoman.bab.find(b => b.id === 'bab5');
      if (!bab5) return;

      const stages = PedomanService.parseSanctionStages(bab5);

      // 2. Find the stage applicable to current points
      // We look for the HIGHEST threshold that the student has reached
      const applicableStage = [...stages]
        .filter(s => points >= s.minPoints)
        .sort((a, b) => b.minPoints - a.minPoints)[0];

      if (!applicableStage) return;

      // 3. Check if this specific threshold has already been recorded for this student
      const triggered = await loadTriggeredThresholds();
      const studentThresholds = triggered.get(studentId);
      if (studentThresholds?.has(Number(applicableStage.minPoints))) {
        // Already triggered this level, skip
        return;
      }

      // 4. Trigger new Sanction
      await sanksiApi.create({
        studentId,
        studentName,
        threshold: applicableStage.minPoints,
        description: applicableStage.description,
        status: 'pending',
        triggerPoints: points
      });

      if (!studentThresholds) {
        triggered.set(studentId, new Set<number>());
      }
      triggered.get(studentId)!.add(Number(applicableStage.minPoints));

      console.log(`[SanctionService] Triggered ${applicableStage.description} for ${studentName}`);
      return true;
    } catch (error) {
      console.error("[SanctionService] Error checking sanctions:", error);
      return false;
    }
  },

  /**
   * Resolve a sanction (Mark as Tuntas)
   */
  async resolveSanction(sanctionId: string) {
    await sanksiApi.update(sanctionId, {
      status: 'resolved',
      resolvedAt: new Date().toISOString()
    });
  },

  /** Simpan arahan/catatan kepala sekolah atau kesiswaan */
  async saveSanctionNote(sanctionId: string, note: string) {
    await sanksiApi.update(sanctionId, { kepalaNote: note });
  },

  /** Muat ulang daftar ambang batas yang sudah pernah dipicu */
  refreshThresholdCache() {
    thresholdCache = null;
  }
};
