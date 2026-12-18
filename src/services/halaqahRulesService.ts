// Aturan halaqah (tata tertib / SOP guru / alur halaqah) dibaca-tulis dari Cloudflare D1
// lewat rute /api/docs; koleksi: halaqah_rules/{type}.
import { ref, get, update, set } from "@/services/d1/rtdbShim";

export type RuleType = 'tata_tertib' | 'sop_guru' | 'alur_halaqah';

export interface TataTertibData {
  rules: string[];
}

export interface SopGuruSection {
  title: string;
  rules: string[];
}

export interface SopGuruData {
  sections: SopGuruSection[];
}

export interface AlurHalaqahItem {
  time: string;
  duration: string;
  title: string;
  details: string[];
}

export interface SopAlurData {
  headerTitle?: string;
  headerSubtitle1?: string;
  headerSubtitle2?: string;
  timeline: AlurHalaqahItem[];
}

class HalaqahRulesService {
  async getRules<T>(type: RuleType): Promise<T | null> {
    const rulesRef = ref(null, `halaqah_rules/${type}`);
    const snapshot = await get(rulesRef);
    if (snapshot.exists()) {
      return snapshot.val() as T;
    }
    return null;
  }

  async saveRules(type: RuleType, data: any): Promise<void> {
    const rulesRef = ref(null, `halaqah_rules/${type}`);
    await set(rulesRef, data);
  }
}

export const halaqahRulesService = new HalaqahRulesService();
