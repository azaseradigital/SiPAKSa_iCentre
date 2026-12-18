/**
 * quranLineCounter.ts
 * Integrasi penghitung baris Mushaf Madinah (15 baris per halaman, 604 halaman).
 * Mengonversi rentang ayat Ziyadah menjadi jumlah baris fisik dan penambahan Juz.
 *
 * Rumus standar:
 * - 1 halaman = 15 baris
 * - 1 juz = 20 halaman = 300 baris
 * - Penambahan Juz = totalBaris / 300
 */

import { QURAN_SURAH_LIST } from './quranData';

export interface SurahMeta {
  id: number;
  name: string;
  transliteration: string;
  translation: string;
  translationId?: string;
  type: 'meccan' | 'medinan';
  total_verses: number;
  start_page: number;
}

export interface VerseToPageEntry {
  surah: number;
  ayah: number;
}

export interface LineToken {
  s: number; // nomor surah
  a: number; // nomor ayat
  w: number; // nomor kata
}

export interface PageLine {
  type: 'surah-header' | 'ayah-line';
  text?: string;
  tokens?: LineToken[];
}

export interface PageData {
  page: number;
  lines: PageLine[];
}

export interface ZiyadahLineResult {
  surahId: number;
  surahName: string;
  startAyah: number;
  endAyah: number;
  totalAyahs: number;
  totalLines: number;
  totalPages: number;
  juzIncrement: number;
  pagesInvolved: number[];
}

export interface BatchSetoranInput {
  surat: string | number;
  awalAyat: number | string;
  akhirAyat?: number | string;
}

export interface SetoranCalculationSummary {
  totalVerses: number;
  totalLines: number;
  totalPages: number;
  totalJuz: number;
  surahBreakdown: Array<{
    surahId: number;
    surahName: string;
    verseCount: number;
    lineCount: number;
    juzIncrement: number;
  }>;
}

// In-memory caches agar fetch sangat cepat dan tidak berulang
let cachedMetaList: SurahMeta[] | null = null;
let cachedVerseToPage: VerseToPageEntry[] | null = null;
const pageCache = new Map<number, PageData>();
const inFlightPages = new Map<number, Promise<PageData>>();

/**
 * Muat metadata 114 surah
 */
export async function loadSurahMetaList(): Promise<SurahMeta[]> {
  if (cachedMetaList) return cachedMetaList;
  try {
    const res = await fetch('/data/quran-pages/meta.json');
    if (!res.ok) throw new Error(`Gagal memuat meta surah: ${res.status}`);
    cachedMetaList = await res.json();
    return cachedMetaList!;
  } catch (err) {
    console.error('[quranLineCounter] Error loadSurahMetaList:', err);
    throw err;
  }
}

/**
 * Muat indeks verse-to-page
 */
export async function loadVerseToPageIndex(): Promise<VerseToPageEntry[]> {
  if (cachedVerseToPage) return cachedVerseToPage;
  try {
    const res = await fetch('/data/quran-pages/verse-to-page.json');
    if (!res.ok) throw new Error(`Gagal memuat verse-to-page: ${res.status}`);
    cachedVerseToPage = await res.json();
    return cachedVerseToPage!;
  } catch (err) {
    console.error('[quranLineCounter] Error loadVerseToPageIndex:', err);
    throw err;
  }
}

/**
 * Ambil data 1 halaman mushaf (1 - 604)
 */
export async function loadPageData(pageNum: number): Promise<PageData> {
  if (pageNum < 1 || pageNum > 604) {
    throw new Error(`Nomor halaman tidak valid: ${pageNum} (harus 1-604)`);
  }
  if (pageCache.has(pageNum)) {
    return pageCache.get(pageNum)!;
  }
  if (inFlightPages.has(pageNum)) {
    return inFlightPages.get(pageNum)!;
  }

  const pStr = String(pageNum).padStart(3, '0');
  const req = fetch(`/data/quran-pages/page-${pStr}.json`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Gagal memuat halaman ${pageNum}: ${res.status}`);
      const data: PageData = await res.json();
      pageCache.set(pageNum, data);
      inFlightPages.delete(pageNum);
      return data;
    })
    .catch((err) => {
      inFlightPages.delete(pageNum);
      throw err;
    });

  inFlightPages.set(pageNum, req);
  return req;
}

/**
 * Cari nomor surah dari nama teks atau angka
 */
export function resolveSurahNumber(surahNameOrNumber: string | number): number {
  if (typeof surahNameOrNumber === 'number' && surahNameOrNumber >= 1 && surahNameOrNumber <= 114) {
    return surahNameOrNumber;
  }
  const rawStr = String(surahNameOrNumber || '').trim();
  const parsed = parseInt(rawStr, 10);
  if (!isNaN(parsed) && parsed >= 1 && parsed <= 114) {
    return parsed;
  }

  const clean = rawStr.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean) return 0;

  const found = QURAN_SURAH_LIST.find((s) => {
    const sNorm = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    return sNorm === clean || sNorm.includes(clean) || clean.includes(sNorm);
  });

  return found ? found.number : 0;
}

/**
 * Cari halaman-halaman yang terlibat untuk rentang surah dan ayat
 */
export function findPagesForVerseRange(
  surahId: number,
  startAyah: number,
  endAyah: number,
  verseToPage: VerseToPageEntry[]
): number[] {
  let startPage = 1;
  for (let i = 0; i < verseToPage.length; i++) {
    const entry = verseToPage[i];
    const pageNum = i + 1;
    if (entry.surah < surahId || (entry.surah === surahId && entry.ayah <= startAyah)) {
      startPage = pageNum;
    } else {
      break;
    }
  }

  let endPage = startPage;
  for (let i = 0; i < verseToPage.length; i++) {
    const entry = verseToPage[i];
    const pageNum = i + 1;
    if (entry.surah < surahId || (entry.surah === surahId && entry.ayah <= endAyah)) {
      endPage = pageNum;
    } else {
      break;
    }
  }

  const pages: number[] = [];
  for (let p = startPage; p <= endPage; p++) {
    pages.push(p);
  }
  return pages;
}

/**
 * Hitung jumlah baris fisik untuk satu sesi rentang ayat tertentu dalam Mushaf Madinah
 */
export async function calculateZiyadahLines(
  surahNameOrNumber: string | number,
  fromAyah: number | string,
  toAyah?: number | string
): Promise<ZiyadahLineResult | null> {
  const surahId = resolveSurahNumber(surahNameOrNumber);
  if (!surahId) return null;

  const surahInfo = QURAN_SURAH_LIST.find((s) => s.number === surahId);
  const totalVerses = surahInfo?.totalVerses || 286;

  let startAyah = typeof fromAyah === 'number' ? fromAyah : parseInt(String(fromAyah || '1'), 10);
  if (isNaN(startAyah) || startAyah < 1) startAyah = 1;

  let endAyah = toAyah !== undefined && toAyah !== null && String(toAyah).trim() !== ''
    ? (typeof toAyah === 'number' ? toAyah : parseInt(String(toAyah), 10))
    : startAyah;
  if (isNaN(endAyah) || endAyah < startAyah) endAyah = startAyah;
  if (endAyah > totalVerses) endAyah = totalVerses;

  try {
    const verseToPage = await loadVerseToPageIndex();
    const involvedPages = findPagesForVerseRange(surahId, startAyah, endAyah, verseToPage);

    // Muat semua halaman terkait secara paralel
    const pagesData = await Promise.all(involvedPages.map((p) => loadPageData(p)));

    const uniqueLineKeys = new Set<string>();

    pagesData.forEach((pageData) => {
      if (!pageData.lines) return;
      pageData.lines.forEach((line, lineIdx) => {
        if (line.type !== 'ayah-line' || !line.tokens) return;

        // Cek apakah ada token kata pada baris ini yang masuk rentang ayat
        const hasMatchingToken = line.tokens.some(
          (t) => t.s === surahId && t.a >= startAyah && t.a <= endAyah
        );

        if (hasMatchingToken) {
          uniqueLineKeys.add(`p${pageData.page}_l${lineIdx + 1}`);
        }
      });
    });

    const totalLines = uniqueLineKeys.size;
    const totalPages = Number((totalLines / 15).toFixed(2));
    // 1 juz = 20 halaman = 300 baris
    const rawIncrement = totalLines / 300;
    // Dibulatkan ke 2 desimal standar (contoh: 15 baris -> 0.05 Juz, 30 baris -> 0.10 Juz)
    const juzIncrement = Number(rawIncrement.toFixed(2));

    return {
      surahId,
      surahName: surahInfo?.name || `Surah ${surahId}`,
      startAyah,
      endAyah,
      totalAyahs: endAyah - startAyah + 1,
      totalLines,
      totalPages,
      juzIncrement,
      pagesInvolved: involvedPages,
    };
  } catch (err) {
    console.warn('[quranLineCounter] Gagal menghitung baris:', err);
    return null;
  }
}

/**
 * Hitung akumulasi baris & Juz dari SELURUH riwayat setoran Ziyadah seorang santri.
 * Menggunakan prinsip "Himpunan Ayat Unik" (Union of Verses) agar ayat yang diulang/remidi
 * TIDAK terhitung berulang kali (Anti Double-Counting).
 */
export async function calculateLinesFromSetoranList(
  entries: BatchSetoranInput[]
): Promise<SetoranCalculationSummary> {
  const surahVersesMap = new Map<number, Set<number>>();

  entries.forEach((item) => {
    if (!item.surat) return;
    const sId = resolveSurahNumber(item.surat);
    if (!sId) return;

    const surahInfo = QURAN_SURAH_LIST.find((s) => s.number === sId);
    const maxVerses = surahInfo?.totalVerses || 286;

    let start = typeof item.awalAyat === 'number' ? item.awalAyat : parseInt(String(item.awalAyat || '1'), 10);
    if (isNaN(start) || start < 1) start = 1;

    let end = item.akhirAyat !== undefined && item.akhirAyat !== null && String(item.akhirAyat).trim() !== ''
      ? (typeof item.akhirAyat === 'number' ? item.akhirAyat : parseInt(String(item.akhirAyat), 10))
      : start;
    if (isNaN(end) || end < start) end = start;
    if (end > maxVerses) end = maxVerses;

    if (!surahVersesMap.has(sId)) {
      surahVersesMap.set(sId, new Set<number>());
    }
    const set = surahVersesMap.get(sId)!;
    for (let a = start; a <= end; a++) {
      set.add(a);
    }
  });

  if (surahVersesMap.size === 0) {
    return {
      totalVerses: 0,
      totalLines: 0,
      totalPages: 0,
      totalJuz: 0,
      surahBreakdown: [],
    };
  }

  try {
    const verseToPage = await loadVerseToPageIndex();
    const allInvolvedPagesSet = new Set<number>();

    for (const [surahId, verseSet] of surahVersesMap.entries()) {
      const minVerse = Math.min(...Array.from(verseSet));
      const maxVerse = Math.max(...Array.from(verseSet));
      const pages = findPagesForVerseRange(surahId, minVerse, maxVerse, verseToPage);
      pages.forEach((p) => allInvolvedPagesSet.add(p));
    }

    const pagesData = await Promise.all(
      Array.from(allInvolvedPagesSet).map((p) => loadPageData(p))
    );

    const globalUniqueLines = new Set<string>();
    const surahLinesMap = new Map<number, Set<string>>();

    pagesData.forEach((pageData) => {
      if (!pageData.lines) return;
      pageData.lines.forEach((line, lineIdx) => {
        if (line.type !== 'ayah-line' || !line.tokens) return;

        line.tokens.forEach((t) => {
          const vSet = surahVersesMap.get(t.s);
          if (vSet && vSet.has(t.a)) {
            const lineKey = `p${pageData.page}_l${lineIdx + 1}`;
            globalUniqueLines.add(lineKey);

            if (!surahLinesMap.has(t.s)) {
              surahLinesMap.set(t.s, new Set<string>());
            }
            surahLinesMap.get(t.s)!.add(lineKey);
          }
        });
      });
    });

    let totalVersesCount = 0;
    const surahBreakdown: SetoranCalculationSummary['surahBreakdown'] = [];

    for (const [surahId, verseSet] of surahVersesMap.entries()) {
      const sInfo = QURAN_SURAH_LIST.find((s) => s.number === surahId);
      const lineCount = (surahLinesMap.get(surahId) || new Set()).size;
      totalVersesCount += verseSet.size;

      surahBreakdown.push({
        surahId,
        surahName: sInfo?.name || `Surah ${surahId}`,
        verseCount: verseSet.size,
        lineCount,
        juzIncrement: Number((lineCount / 300).toFixed(2)),
      });
    }

    // Urutkan per nomor surah
    surahBreakdown.sort((a, b) => a.surahId - b.surahId);

    const totalLines = globalUniqueLines.size;
    const totalPages = Number((totalLines / 15).toFixed(2));
    const totalJuz = Number((totalLines / 300).toFixed(2));

    return {
      totalVerses: totalVersesCount,
      totalLines,
      totalPages,
      totalJuz,
      surahBreakdown,
    };
  } catch (err) {
    console.warn('[quranLineCounter] Gagal menghitung batch setoran:', err);
    return {
      totalVerses: 0,
      totalLines: 0,
      totalPages: 0,
      totalJuz: 0,
      surahBreakdown: [],
    };
  }
}
