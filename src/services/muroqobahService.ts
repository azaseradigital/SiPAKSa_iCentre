// Hasil monitoring muroqobah + kategori dinamis dipindah ke Cloudflare D1
// (koleksi: muroqobah dan settings/muroqobah_categories).
import { ref, push, set, get, onValue, remove, query, orderByChild } from '@/services/d1/rtdbShim';


export interface ChecklistItem {
  id: string;
  indicator: string;
  status: 'YES' | 'NO' | 'PARTIAL';
  notes: string;
}

export interface MonitoringSession {
  id?: string;
  date: string;
  time: string;
  officerId: string;
  officerName: string;
  musyrifName: string;
  asrama: string;
  categoryId: string;
  categoryName: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  createdAt: string;
  items: ChecklistItem[];
  isBulkEntry?: boolean;
}

export const MuroqobahService = {
  /**
   * Save a single monitoring session to RTDB
   */
  async saveSession(session: MonitoringSession) {
    const sessionsRef = ref(null, 'muroqobah');
    const newSessionRef = push(sessionsRef);
    const data = {
      ...session,
      id: newSessionRef.key,
      createdAt: new Date().toISOString()
    };
    await set(newSessionRef, data);
    return data;
  },

  /**
   * Save multiple sessions at once (Bulk Checklist)
   */
  async saveBulkSessions(sessions: MonitoringSession[]) {
    const results = [];
    for (const session of sessions) {
      const result = await this.saveSession(session);
      results.push(result);
    }
    return results;
  },

  /**
   * Get all sessions with real-time updates
   */
  subscribeToSessions(callback: (sessions: MonitoringSession[]) => void) {
    const sessionsRef = ref(null, 'muroqobah');
    return onValue(sessionsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const list: MonitoringSession[] = Object.keys(data).map(key => ({
          ...data[key],
          id: key
        }));
        // Sort by id (key contains timestamp) descending
        list.sort((a, b) => (b.id || '').localeCompare(a.id || ''));
        callback(list);
      } else {
        callback([]);
      }
    });
  },

  /**
   * Delete a session (Admin only)
   */
  async deleteSession(sessionId: string) {
    const sessionRef = ref(null, `muroqobah/${sessionId}`);
    await remove(sessionRef);
  },

  /**
   * Bulk delete sessions
   */
  async bulkDeleteSessions(sessionIds: string[]) {
    const promises = sessionIds.map(id => this.deleteSession(id));
    await Promise.all(promises);
  },

  /**
   * Get dynamic Muroqobah categories configuration
   */
  async getSettings(): Promise<any[]> {
    const settingsRef = ref(null, 'settings/muroqobah_categories');
    const snapshot = await get(settingsRef);
    if (snapshot.exists()) {
      return snapshot.val();
    }
    // Fallback to defaults from monicaShared if none exist yet
    const { MUROQOBAH_CATS } = await import('@/utils/monicaShared');
    return MUROQOBAH_CATS;
  },

  /**
   * Subscribe to dynamic Muroqobah categories configuration
   */
  subscribeToSettings(callback: (categories: any[]) => void) {
    const settingsRef = ref(null, 'settings/muroqobah_categories');
    return onValue(settingsRef, async (snapshot) => {
      if (snapshot.exists()) {
        callback(snapshot.val());
      } else {
        const { MUROQOBAH_CATS } = await import('@/utils/monicaShared');
        callback(MUROQOBAH_CATS);
      }
    });
  },

  /**
   * Save dynamic Muroqobah categories configuration
   */
  async saveSettings(categories: any[]) {
    const settingsRef = ref(null, 'settings/muroqobah_categories');
    await set(settingsRef, categories);
  }
};
