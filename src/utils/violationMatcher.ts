import { VioTypeParsed } from '@/services/pedomanService';

const SYNONYMS: Record<string, string[]> = {
  'terlambat': ['telat', 'tardy', 'late', 'waktu', 'jam'],
  'pakaian': ['seragam', 'baju', 'atribut', 'peci', 'sepatu', 'kaos kaki', 'isbal', 'pakaian'],
  'shalat': ['sholat', 'jamaah', 'masjid', 'ibadah'],
  'rambut': ['gondrong', 'cukuran', 'mohawk', 'qoza'],
  'hp': ['handphone', 'telepon', 'elektronik', 'gadget'],
  'santri': ['siswa', 'murid'],
  'asrama': ['pondok', 'mahad', 'kamar'],
};

/**
 * Normalizes a string for matching (lowercase, no symbols)
 */
const normalize = (str: string): string => {
  return str.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Finds top matches for a violation name in the Pedoman list.
 */
export const findTopMatches = (
  query: string,
  pedoman: VioTypeParsed[],
  limit: number = 3,
  categoryHint?: string
): { match: VioTypeParsed; score: number }[] => {
  if (pedoman.length === 0) return [];

  const q = normalize(query);
  if (!q) return [];
  const qWords = q.split(' ');

  const scoredResults = pedoman.map(item => {
    let score = 0;
    const itemName = normalize(item.name);
    const itemWords = itemName.split(' ');

    // 1. Exact Name Match (Highest priority)
    if (itemName === q) {
      score += 1000;
    }

    // 2. Contains exact query string
    if (itemName.includes(q)) {
      score += 200;
    }

    // 3. Exact Word Match
    qWords.forEach(qw => {
      if (itemWords.includes(qw)) {
        score += 50;
      }
    });

    // 4. Synonym Match
    qWords.forEach(qw => {
      for (const [key, synonyms] of Object.entries(SYNONYMS)) {
        if (qw === key || synonyms.includes(qw)) {
          if (itemWords.some(iw => iw === key || synonyms.includes(iw))) {
            score += 30;
          }
        }
      }
    });

    // 5. Category Hint Match
    if (categoryHint && normalize(item.kat).includes(normalize(categoryHint))) {
      score += 10;
    }

    return { match: item, score };
  });

  return scoredResults
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};

/**
 * Finds the best match for a violation name in the Pedoman list.
 * Always returns a result to satisfy "poin tdk boleh kosong".
 */
export const findBestMatch = (
  query: string,
  pedoman: VioTypeParsed[],
  categoryHint?: string
): { match: VioTypeParsed; score: number } => {
  const top = findTopMatches(query, pedoman, 1, categoryHint);
  if (top.length > 0) return top[0];
  
  // Extreme fallback
  return { match: pedoman[0], score: 0 };
};

/**
 * Special handler for lateness duration matching
 * e.g. "Terlambat 10 Menit"
 */
export const findLatenessMatch = (
  minutesLate: number,
  pedoman: VioTypeParsed[]
): VioTypeParsed => {
  const latenessEntries = pedoman.filter(v => normalize(v.name).includes('terlambat') || normalize(v.name).includes('waktu'));
  
  if (latenessEntries.length === 0) return pedoman[0];

  // If there's only one, use it
  if (latenessEntries.length === 1) return latenessEntries[0];

  // Try to find the most appropriate based on minutes mentioned in the name
  // Sort by mentioned numbers or just fallback to findBestMatch with minutes as hint
  const { match } = findBestMatch(`terlambat ${minutesLate} menit`, latenessEntries, "Kehadiran");
  return match;
};
