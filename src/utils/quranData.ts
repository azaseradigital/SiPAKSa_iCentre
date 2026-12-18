export interface QuranSurah {
  number: number; // 1-indexed
  name: string;
  totalVerses: number;
}

export interface JuzSurahRange {
  number: number; // 1-indexed (e.g. 2 for Al-Baqarah)
  name: string;
  startVerse: number;
  endVerse: number;
}

export interface JuzMappingItem {
  juz: number;
  surahs: JuzSurahRange[];
}

export const QURAN_SURAH_LIST: QuranSurah[] = [
  { number: 1, name: "Al-Fatihah", totalVerses: 7 },
  { number: 2, name: "Al-Baqarah", totalVerses: 286 },
  { number: 3, name: "Ali 'Imran", totalVerses: 200 },
  { number: 4, name: "An-Nisa'", totalVerses: 176 },
  { number: 5, name: "Al-Ma'idah", totalVerses: 120 },
  { number: 6, name: "Al-An'am", totalVerses: 165 },
  { number: 7, name: "Al-A'raf", totalVerses: 206 },
  { number: 8, name: "Al-Anfal", totalVerses: 75 },
  { number: 9, name: "At-Taubah", totalVerses: 129 },
  { number: 10, name: "Yunus", totalVerses: 109 },
  { number: 11, name: "Hud", totalVerses: 123 },
  { number: 12, name: "Yusuf", totalVerses: 111 },
  { number: 13, name: "Ar-Ra'd", totalVerses: 43 },
  { number: 14, name: "Ibrahim", totalVerses: 52 },
  { number: 15, name: "Al-Hijr", totalVerses: 99 },
  { number: 16, name: "An-Nahl", totalVerses: 128 },
  { number: 17, name: "Al-Isra'", totalVerses: 111 },
  { number: 18, name: "Al-Kahf", totalVerses: 110 },
  { number: 19, name: "Maryam", totalVerses: 98 },
  { number: 20, name: "Ta Ha", totalVerses: 135 },
  { number: 21, name: "Al-Anbiya'", totalVerses: 112 },
  { number: 22, name: "Al-Hajj", totalVerses: 78 },
  { number: 23, name: "Al-Mu'minun", totalVerses: 118 },
  { number: 24, name: "An-Nur", totalVerses: 64 },
  { number: 25, name: "Al-Furqan", totalVerses: 77 },
  { number: 26, name: "Asy-Syu'ara'", totalVerses: 227 },
  { number: 27, name: "An-Naml", totalVerses: 93 },
  { number: 28, name: "Al-Qashash", totalVerses: 88 },
  { number: 29, name: "Al-'Ankabut", totalVerses: 69 },
  { number: 30, name: "Ar-Rum", totalVerses: 60 },
  { number: 31, name: "Luqman", totalVerses: 34 },
  { number: 32, name: "As-Sajdah", totalVerses: 30 },
  { number: 33, name: "Al-Ahzab", totalVerses: 73 },
  { number: 34, name: "Saba'", totalVerses: 54 },
  { number: 35, name: "Fathir", totalVerses: 45 },
  { number: 36, name: "Ya Sin", totalVerses: 83 },
  { number: 37, name: "Ash-Shaffat", totalVerses: 182 },
  { number: 38, name: "Shad", totalVerses: 88 },
  { number: 39, name: "Az-Zumar", totalVerses: 75 },
  { number: 40, name: "Ghafir", totalVerses: 85 },
  { number: 41, name: "Fushshilat", totalVerses: 54 },
  { number: 42, name: "Asy-Syura", totalVerses: 53 },
  { number: 43, name: "Az-Zukhruf", totalVerses: 89 },
  { number: 44, name: "Ad-Dukhan", totalVerses: 59 },
  { number: 45, name: "Al-Jatsiyah", totalVerses: 37 },
  { number: 46, name: "Al-Ahqaf", totalVerses: 35 },
  { number: 47, name: "Muhammad", totalVerses: 38 },
  { number: 48, name: "Al-Fath", totalVerses: 29 },
  { number: 49, name: "Al-Hujurat", totalVerses: 18 },
  { number: 50, name: "Qaf", totalVerses: 45 },
  { number: 51, name: "Adz-Dzariyat", totalVerses: 60 },
  { number: 52, name: "Ath-Thur", totalVerses: 49 },
  { number: 53, name: "An-Najm", totalVerses: 62 },
  { number: 54, name: "Al-Qamar", totalVerses: 55 },
  { number: 55, name: "Ar-Rahman", totalVerses: 78 },
  { number: 56, name: "Al-Waqi'ah", totalVerses: 96 },
  { number: 57, name: "Al-Hadid", totalVerses: 29 },
  { number: 58, name: "Al-Mujadilah", totalVerses: 22 },
  { number: 59, name: "Al-Hasyr", totalVerses: 24 },
  { number: 60, name: "Al-Mumtahanah", totalVerses: 13 },
  { number: 61, name: "Ash-Shaff", totalVerses: 14 },
  { number: 62, name: "Al-Jumu'ah", totalVerses: 11 },
  { number: 63, name: "Al-Munafiqun", totalVerses: 11 },
  { number: 64, name: "At-Taghabun", totalVerses: 18 },
  { number: 65, name: "At-Thalaq", totalVerses: 12 },
  { number: 66, name: "At-Tahrim", totalVerses: 12 },
  { number: 67, name: "Al-Mulk", totalVerses: 30 },
  { number: 68, name: "Al-Qalam", totalVerses: 52 },
  { number: 69, name: "Al-Haqqah", totalVerses: 52 },
  { number: 70, name: "Al-Ma'arij", totalVerses: 44 },
  { number: 71, name: "Nuh", totalVerses: 28 },
  { number: 72, name: "Al-Jinn", totalVerses: 28 },
  { number: 73, name: "Al-Muzzammil", totalVerses: 20 },
  { number: 74, name: "Al-Muddatstsir", totalVerses: 56 },
  { number: 75, name: "Al-Qiyamah", totalVerses: 40 },
  { number: 76, name: "Al-Insan", totalVerses: 31 },
  { number: 77, name: "Al-Mursalat", totalVerses: 50 },
  { number: 78, name: "An-Naba'", totalVerses: 40 },
  { number: 79, name: "An-Nazi'at", totalVerses: 46 },
  { number: 80, name: "'Abasa", totalVerses: 42 },
  { number: 81, name: "At-Takwir", totalVerses: 29 },
  { number: 82, name: "Al-Infitar", totalVerses: 19 },
  { number: 83, name: "Al-Muthaffifin", totalVerses: 36 },
  { number: 84, name: "Al-Insyiqaq", totalVerses: 25 },
  { number: 85, name: "Al-Buruj", totalVerses: 22 },
  { number: 86, name: "Ath-Thariq", totalVerses: 17 },
  { number: 87, name: "Al-A'la", totalVerses: 19 },
  { number: 88, name: "Al-Ghasyiyah", totalVerses: 26 },
  { number: 89, name: "Al-Fajr", totalVerses: 30 },
  { number: 90, name: "Al-Balad", totalVerses: 20 },
  { number: 91, name: "Asy-Syams", totalVerses: 15 },
  { number: 92, name: "Al-Lail", totalVerses: 21 },
  { number: 93, name: "Ad-Duha", totalVerses: 11 },
  { number: 94, name: "Al-Insyirah", totalVerses: 8 },
  { number: 95, name: "At-Tin", totalVerses: 8 },
  { number: 96, name: "Al-'Alaq", totalVerses: 19 },
  { number: 97, name: "Al-Qadr", totalVerses: 5 },
  { number: 98, name: "Al-Bayyinah", totalVerses: 8 },
  { number: 99, name: "Az-Zalzalah", totalVerses: 8 },
  { number: 100, name: "Al-'Adiyat", totalVerses: 11 },
  { number: 101, name: "Al-Qari'ah", totalVerses: 11 },
  { number: 102, name: "At-Takatsur", totalVerses: 8 },
  { number: 103, name: "Al-'Asr", totalVerses: 3 },
  { number: 104, name: "Al-Humazah", totalVerses: 9 },
  { number: 105, name: "Al-Fil", totalVerses: 5 },
  { number: 106, name: "Quraisy", totalVerses: 4 },
  { number: 107, name: "Al-Ma'un", totalVerses: 7 },
  { number: 108, name: "Al-Kautsar", totalVerses: 3 },
  { number: 109, name: "Al-Kafirun", totalVerses: 6 },
  { number: 110, name: "An-Nashr", totalVerses: 3 },
  { number: 111, name: "Al-Lahab", totalVerses: 5 },
  { number: 112, name: "Al-Ikhlas", totalVerses: 4 },
  { number: 113, name: "Al-Falaq", totalVerses: 5 },
  { number: 114, name: "An-Nas", totalVerses: 6 }
];

export const JUZ_MAPPING: JuzMappingItem[] = [
  { juz: 1, surahs: [ { number: 1, name: "Al-Fatihah", startVerse: 1, endVerse: 7 }, { number: 2, name: "Al-Baqarah", startVerse: 1, endVerse: 141 } ] },
  { juz: 2, surahs: [ { number: 2, name: "Al-Baqarah", startVerse: 142, endVerse: 252 } ] },
  { juz: 3, surahs: [ { number: 2, name: "Al-Baqarah", startVerse: 253, endVerse: 286 }, { number: 3, name: "Ali 'Imran", startVerse: 1, endVerse: 92 } ] },
  { juz: 4, surahs: [ { number: 3, name: "Ali 'Imran", startVerse: 93, endVerse: 200 }, { number: 4, name: "An-Nisa'", startVerse: 1, endVerse: 23 } ] },
  { juz: 5, surahs: [ { number: 4, name: "An-Nisa'", startVerse: 24, endVerse: 147 } ] },
  { juz: 6, surahs: [ { number: 4, name: "An-Nisa'", startVerse: 148, endVerse: 176 }, { number: 5, name: "Al-Ma'idah", startVerse: 1, endVerse: 81 } ] },
  { juz: 7, surahs: [ { number: 5, name: "Al-Ma'idah", startVerse: 82, endVerse: 120 }, { number: 6, name: "Al-An'am", startVerse: 1, endVerse: 110 } ] },
  { juz: 8, surahs: [ { number: 6, name: "Al-An'am", startVerse: 111, endVerse: 165 }, { number: 7, name: "Al-A'raf", startVerse: 1, endVerse: 87 } ] },
  { juz: 9, surahs: [ { number: 7, name: "Al-A'raf", startVerse: 88, endVerse: 206 }, { number: 8, name: "Al-Anfal", startVerse: 1, endVerse: 40 } ] },
  { juz: 10, surahs: [ { number: 8, name: "Al-Anfal", startVerse: 41, endVerse: 75 }, { number: 9, name: "At-Taubah", startVerse: 1, endVerse: 92 } ] },
  { juz: 11, surahs: [ { number: 9, name: "At-Taubah", startVerse: 93, endVerse: 129 }, { number: 10, name: "Yunus", startVerse: 1, endVerse: 109 }, { number: 11, name: "Hud", startVerse: 1, endVerse: 5 } ] },
  { juz: 12, surahs: [ { number: 11, name: "Hud", startVerse: 6, endVerse: 123 }, { number: 12, name: "Yusuf", startVerse: 1, endVerse: 52 } ] },
  { juz: 13, surahs: [ { number: 12, name: "Yusuf", startVerse: 53, endVerse: 111 }, { number: 13, name: "Ar-Ra'd", startVerse: 1, endVerse: 43 }, { number: 14, name: "Ibrahim", startVerse: 1, endVerse: 52 } ] },
  { juz: 14, surahs: [ { number: 15, name: "Al-Hijr", startVerse: 1, endVerse: 99 }, { number: 16, name: "An-Nahl", startVerse: 1, endVerse: 128 } ] },
  { juz: 15, surahs: [ { number: 17, name: "Al-Isra'", startVerse: 1, endVerse: 111 }, { number: 18, name: "Al-Kahf", startVerse: 1, endVerse: 74 } ] },
  { juz: 16, surahs: [ { number: 18, name: "Al-Kahf", startVerse: 75, endVerse: 110 }, { number: 19, name: "Maryam", startVerse: 1, endVerse: 98 }, { number: 20, name: "Ta Ha", startVerse: 1, endVerse: 135 } ] },
  { juz: 17, surahs: [ { number: 21, name: "Al-Anbiya'", startVerse: 1, endVerse: 112 }, { number: 22, name: "Al-Hajj", startVerse: 1, endVerse: 78 } ] },
  { juz: 18, surahs: [ { number: 23, name: "Al-Mu'minun", startVerse: 1, endVerse: 118 }, { number: 24, name: "An-Nur", startVerse: 1, endVerse: 64 }, { number: 25, name: "Al-Furqan", startVerse: 1, endVerse: 20 } ] },
  { juz: 19, surahs: [ { number: 25, name: "Al-Furqan", startVerse: 21, endVerse: 77 }, { number: 26, name: "Asy-Syu'ara'", startVerse: 1, endVerse: 227 }, { number: 27, name: "An-Naml", startVerse: 1, endVerse: 55 } ] },
  { juz: 20, surahs: [ { number: 27, name: "An-Naml", startVerse: 56, endVerse: 93 }, { number: 28, name: "Al-Qashash", startVerse: 1, endVerse: 88 }, { number: 29, name: "Al-'Ankabut", startVerse: 1, endVerse: 45 } ] },
  { juz: 21, surahs: [ { number: 29, name: "Al-'Ankabut", startVerse: 46, endVerse: 69 }, { number: 30, name: "Ar-Rum", startVerse: 1, endVerse: 60 }, { number: 31, name: "Luqman", startVerse: 1, endVerse: 34 }, { number: 32, name: "As-Sajdah", startVerse: 1, endVerse: 30 }, { number: 33, name: "Al-Ahzab", startVerse: 1, endVerse: 30 } ] },
  { juz: 22, surahs: [ { number: 33, name: "Al-Ahzab", startVerse: 31, endVerse: 73 }, { number: 34, name: "Saba'", startVerse: 1, endVerse: 54 }, { number: 35, name: "Fathir", startVerse: 1, endVerse: 45 }, { number: 36, name: "Ya Sin", startVerse: 1, endVerse: 27 } ] },
  { juz: 23, surahs: [ { number: 36, name: "Ya Sin", startVerse: 28, endVerse: 83 }, { number: 37, name: "Ash-Shaffat", startVerse: 1, endVerse: 182 }, { number: 38, name: "Shad", startVerse: 1, endVerse: 88 }, { number: 39, name: "Az-Zumar", startVerse: 1, endVerse: 31 } ] },
  { juz: 24, surahs: [ { number: 39, name: "Az-Zumar", startVerse: 32, endVerse: 75 }, { number: 40, name: "Ghafir", startVerse: 1, endVerse: 85 }, { number: 41, name: "Fushshilat", startVerse: 1, endVerse: 46 } ] },
  { juz: 25, surahs: [ { number: 41, name: "Fushshilat", startVerse: 47, endVerse: 54 }, { number: 42, name: "Asy-Syura", startVerse: 1, endVerse: 53 }, { number: 43, name: "Az-Zukhruf", startVerse: 1, endVerse: 89 }, { number: 44, name: "Ad-Dukhan", startVerse: 1, endVerse: 59 }, { number: 45, name: "Al-Jatsiyah", startVerse: 1, endVerse: 37 } ] },
  { juz: 26, surahs: [ { number: 46, name: "Al-Ahqaf", startVerse: 1, endVerse: 35 }, { number: 47, name: "Muhammad", startVerse: 1, endVerse: 38 }, { number: 48, name: "Al-Fath", startVerse: 1, endVerse: 29 }, { number: 49, name: "Al-Hujurat", startVerse: 1, endVerse: 18 }, { number: 50, name: "Qaf", startVerse: 1, endVerse: 45 }, { number: 51, name: "Adz-Dzariyat", startVerse: 1, endVerse: 30 } ] },
  { juz: 27, surahs: [ { number: 51, name: "Adz-Dzariyat", startVerse: 31, endVerse: 60 }, { number: 52, name: "Ath-Thur", startVerse: 1, endVerse: 49 }, { number: 53, name: "An-Najm", startVerse: 1, endVerse: 62 }, { number: 54, name: "Al-Qamar", startVerse: 1, endVerse: 55 }, { number: 55, name: "Ar-Rahman", startVerse: 1, endVerse: 78 }, { number: 56, name: "Al-Waqi'ah", startVerse: 1, endVerse: 96 }, { number: 57, name: "Al-Hadid", startVerse: 1, endVerse: 29 } ] },
  { juz: 28, surahs: [ { number: 58, name: "Al-Mujadilah", startVerse: 1, endVerse: 22 }, { number: 59, name: "Al-Hasyr", startVerse: 1, endVerse: 24 }, { number: 60, name: "Al-Mumtahanah", startVerse: 1, endVerse: 13 }, { number: 61, name: "Ash-Shaff", startVerse: 1, endVerse: 14 }, { number: 62, name: "Al-Jumu'ah", startVerse: 1, endVerse: 11 }, { number: 63, name: "Al-Munafiqun", startVerse: 1, endVerse: 11 }, { number: 64, name: "At-Taghabun", startVerse: 1, endVerse: 18 }, { number: 65, name: "At-Thalaq", startVerse: 1, endVerse: 12 }, { number: 66, name: "At-Tahrim", startVerse: 1, endVerse: 12 } ] },
  { juz: 29, surahs: [
    { number: 67, name: "Al-Mulk", startVerse: 1, endVerse: 30 },
    { number: 68, name: "Al-Qalam", startVerse: 1, endVerse: 52 },
    { number: 69, name: "Al-Haqqah", startVerse: 1, endVerse: 52 },
    { number: 70, name: "Al-Ma'arij", startVerse: 1, endVerse: 44 },
    { number: 71, name: "Nuh", startVerse: 1, endVerse: 28 },
    { number: 72, name: "Al-Jinn", startVerse: 1, endVerse: 28 },
    { number: 73, name: "Al-Muzzammil", startVerse: 1, endVerse: 20 },
    { number: 74, name: "Al-Muddatstsir", startVerse: 1, endVerse: 56 },
    { number: 75, name: "Al-Qiyamah", startVerse: 1, endVerse: 40 },
    { number: 76, name: "Al-Insan", startVerse: 1, endVerse: 31 },
    { number: 77, name: "Al-Mursalat", startVerse: 1, endVerse: 50 }
  ] },
  { juz: 30, surahs: [
    { number: 78, name: "An-Naba'", startVerse: 1, endVerse: 40 },
    { number: 79, name: "An-Nazi'at", startVerse: 1, endVerse: 46 },
    { number: 80, name: "'Abasa", startVerse: 1, endVerse: 42 },
    { number: 81, name: "At-Takwir", startVerse: 1, endVerse: 29 },
    { number: 82, name: "Al-Infitar", startVerse: 1, endVerse: 19 },
    { number: 83, name: "Al-Muthaffifin", startVerse: 1, endVerse: 36 },
    { number: 84, name: "Al-Insyiqaq", startVerse: 1, endVerse: 25 },
    { number: 85, name: "Al-Buruj", startVerse: 1, endVerse: 22 },
    { number: 86, name: "Ath-Thariq", startVerse: 1, endVerse: 17 },
    { number: 87, name: "Al-A'la", startVerse: 1, endVerse: 19 },
    { number: 88, name: "Al-Ghasyiyah", startVerse: 1, endVerse: 26 },
    { number: 89, name: "Al-Fajr", startVerse: 1, endVerse: 30 },
    { number: 90, name: "Al-Balad", startVerse: 1, endVerse: 20 },
    { number: 91, name: "Asy-Syams", startVerse: 1, endVerse: 15 },
    { number: 92, name: "Al-Lail", startVerse: 1, endVerse: 21 },
    { number: 93, name: "Ad-Duha", startVerse: 1, endVerse: 11 },
    { number: 94, name: "Al-Insyirah", startVerse: 1, endVerse: 8 },
    { number: 95, name: "At-Tin", startVerse: 1, endVerse: 8 },
    { number: 96, name: "Al-'Alaq", startVerse: 1, endVerse: 19 },
    { number: 97, name: "Al-Qadr", startVerse: 1, endVerse: 5 },
    { number: 98, name: "Al-Bayyinah", startVerse: 1, endVerse: 8 },
    { number: 99, name: "Az-Zalzalah", startVerse: 1, endVerse: 8 },
    { number: 100, name: "Al-'Adiyat", startVerse: 1, endVerse: 11 },
    { number: 101, name: "Al-Qari'ah", startVerse: 1, endVerse: 11 },
    { number: 102, name: "At-Takatsur", startVerse: 1, endVerse: 8 },
    { number: 103, name: "Al-'Asr", startVerse: 1, endVerse: 3 },
    { number: 104, name: "Al-Humazah", startVerse: 1, endVerse: 9 },
    { number: 105, name: "Al-Fil", startVerse: 1, endVerse: 5 },
    { number: 106, name: "Quraisy", startVerse: 1, endVerse: 4 },
    { number: 107, name: "Al-Ma'un", startVerse: 1, endVerse: 7 },
    { number: 108, name: "Al-Kautsar", startVerse: 1, endVerse: 3 },
    { number: 109, name: "Al-Kafirun", startVerse: 1, endVerse: 6 },
    { number: 110, name: "An-Nashr", startVerse: 1, endVerse: 3 },
    { number: 111, name: "Al-Lahab", startVerse: 1, endVerse: 5 },
    { number: 112, name: "Al-Ikhlas", startVerse: 1, endVerse: 4 },
    { number: 113, name: "Al-Falaq", startVerse: 1, endVerse: 5 },
    { number: 114, name: "An-Nas", startVerse: 1, endVerse: 6 }
  ] }
];

export const getSurahsInJuz = (juzNumber: number): JuzSurahRange[] => {
  const mapping = JUZ_MAPPING.find(j => j.juz === juzNumber);
  return mapping ? mapping.surahs : [];
};

export const getVerseRangeInJuz = (juzNumber: number, surahNumber: number): { startVerse: number; endVerse: number } | null => {
  const mapping = JUZ_MAPPING.find(j => j.juz === juzNumber);
  if (!mapping) return null;
  const surahRange = mapping.surahs.find(s => s.number === surahNumber);
  return surahRange ? { startVerse: surahRange.startVerse, endVerse: surahRange.endVerse } : null;
};

export const getJuzFromSurahAndAyah = (surahNameOrNumber?: string | number, verseNumber?: number | string): string => {
  if (!surahNameOrNumber) return '-';

  let sNum = 0;
  if (typeof surahNameOrNumber === 'number') {
    sNum = surahNameOrNumber;
  } else {
    const sNameNorm = String(surahNameOrNumber).toLowerCase().replace(/[^a-z0-9]/g, '');
    const foundSurah = QURAN_SURAH_LIST.find(s => {
      const nameNorm = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      return nameNorm === sNameNorm || nameNorm.includes(sNameNorm) || sNameNorm.includes(nameNorm);
    });
    if (foundSurah) {
      sNum = foundSurah.number;
    }
  }

  if (!sNum) return '-';

  let vNum = 1;
  if (typeof verseNumber === 'number' && verseNumber > 0) {
    vNum = verseNumber;
  } else if (typeof verseNumber === 'string') {
    const match = verseNumber.match(/Ayat\s*(\d+)/i) || verseNumber.match(/(\d+)/);
    if (match) vNum = parseInt(match[1], 10);
  }

  for (const jMap of JUZ_MAPPING) {
    const matchedSurah = jMap.surahs.find(s => s.number === sNum);
    if (matchedSurah) {
      if (vNum >= matchedSurah.startVerse && vNum <= matchedSurah.endVerse) {
        return String(jMap.juz);
      }
    }
  }

  // Fallback: return the first Juz that contains this Surah
  for (const jMap of JUZ_MAPPING) {
    if (jMap.surahs.some(s => s.number === sNum)) {
      return String(jMap.juz);
    }
  }

  return '-';
};
