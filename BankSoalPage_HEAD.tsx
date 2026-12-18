/**
 * BankSoalPage.tsx
 * Halaman Bank Soal Ujian Tahfizh — SiPAKSa / iCentre Smart
 * Firebase Realtime Database Integration
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref, onValue, push, set, update, get, query, orderByChild, equalTo, remove } from 'firebase/database';
import { rtdb as db } from '../firebase-config'; 
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { useAuth } from '@/contexts/AuthContext';

// ─── TYPES ──────────────────────────────────────────────────────────────────

export interface BankSoalItem {
  id?: string;
  juz: number;
  surah: string;
  nomor_surah: number;
  nomor_ayat: number;
  halaman: number;
  teks_ayat: string;
  potongan_tengah: string;
  level: 'mudah' | 'sedang' | 'sulit';
  created_at?: string;
}

export interface Student {
  id: string;
  nama: string;
  kelas: string;
  tingkat: string;
  gender: string;
  id_santri: string;
  guruHalaqah?: string;
  namaHalaqah?: string;
  musyrif?: string;
}

export interface SoalGenerated {
  id: string;
  tipe: TipeSoal;
  pertanyaan: string;
  tampil: string;
  info: string;
  jawaban_ref: string;
  jawaban_info: string;
  full_page_text?: string;
  level: string;
  source_id: string | number;
  skor?: number;
  maxScore?: number; // Poin maksimal per soal
  // Kesalahan (KR-KS-KB)
  kr?: number;
  ks?: number;
  kb?: number;
  // Audio info
  nomor_surah?: number;
  nomor_ayat?: number;
  halaman?: number;
}

export interface SesiUjian {
  id?: string;
  juz: number;
  santri_id?: string;
  santri_name?: string;
  tipe_ujian?: string;
  paket?: number;
  generated_at: string;
  locked_at: string;
  status: 'aktif' | 'selesai';
  soal: SoalGenerated[];
  total_skor?: number;
  rata_rata?: number;
  keterangan?: 'lulus' | 'tidak_lulus';
  // Penilaian Tajwid (sipelta style)
  tajwid?: {
    assessments?: Record<string, string>;
    makhraj?: number;
    sifat?: number;
    ghunnah?: number;
    mad?: number;
    total: number;
  };
  catatan?: string;
  // Audit Log untuk anti-manipulasi
  audit_log?: {
    timestamp: string;
    santri_id: string | null;
    santri_name: string;
    juz: number;
    paket_dipilih: number;
    paket_rekomendasi: number | null;
    alasan_rekomendasi: string | null;
    sesuai_rekomendasi: boolean;
    warning: string | null;
  };
}

type TipeSoal = 'Sambung Ayat' | 'Mundur/Reverse' | 'Potongan Tengah' | 'Identifikasi Halaman';
type ViewTab = 'generator' | 'bank' | 'history' | 'tambah' | 'seed';

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const TIPE: Record<string, TipeSoal> = {
  SAMBUNG: 'Sambung Ayat',
  MUNDUR: 'Mundur/Reverse',
  POTONGAN: 'Potongan Tengah',
  HALAMAN: 'Identifikasi Halaman',
};

// Poin per tipe soal berdasarkan jumlah soal yang dipilih
// Total selalu 98 poin
const TIPE_POIN_CONFIG: Record<number, number[]> = {
  2: [48, 50],               // 2 soal: S1=48, S2=50 (Total 98)
  3: [30, 30, 38],           // 3 soal: S1=30, S2=30, S3=38 (Total 98)
  4: [20, 20, 28, 30],       // 4 soal: S1=20, S2=20, S3=28, S4=30 (Total 98)
};

const TIPE_COLOR: Record<string, string> = {
  'Sambung Ayat': '#3B82F6',
  'Mundur/Reverse': '#8B5CF6',
  'Potongan Tengah': '#F59E0B',
  'Identifikasi Halaman': '#10B981',
};

const LEVEL_COLOR: Record<string, string> = {
  mudah: '#22C55E',
  sedang: '#F59E0B',
  sulit: '#EF4444',
};

// Helper function untuk mendapatkan poin per soal berdasarkan jumlah soal
function getMaxScoreForQuestion(questionIndex: number, totalQuestions: number): number {
  const config = TIPE_POIN_CONFIG[totalQuestions];
  if (!config) {
    // Fallback jika jumlah soal tidak sesuai
    return 20;
  }
  return config[questionIndex] || 20;
}

// Daftar nama Musyrif yang tidak boleh ditampilkan sebagai Guru Halaqah
const MUSYRIF_NAMES = [
  'Ustadz Wahyudi Abu Amr',
  'Ustadz Ibrohim',
  'Ustadz Wahyudi',
  'Davin',
  'Akh Ahmad Subhi',  // Musyrif Asrama Zaid
  'Dzaky Akmal',
  'Imam',
  'Septian'
];

const isMusyrif = (name: string | undefined): boolean => {
  if (!name) return false;
  const nameLower = name.toLowerCase().trim();
  return MUSYRIF_NAMES.some(musyrif => 
    nameLower.includes(musyrif.toLowerCase()) || 
    musyrif.toLowerCase().includes(nameLower)
  );
};

const SURAH_NAMES: Record<number, string> = {
  1: "Al-Fatihah", 2: "Al-Baqarah", 3: "Ali 'Imran", 4: "An-Nisa'", 5: "Al-Ma'idah",
  6: "Al-An'am", 7: "Al-A'raf", 8: "Al-Anfal", 9: "At-Tawbah", 10: "Yunus",
  11: "Hud", 12: "Yusuf", 13: "Ar-Ra'd", 14: "Ibrahim", 15: "Al-Hijr",
  16: "An-Nahl", 17: "Al-Isra", 18: "Al-Kahf", 19: "Maryam", 20: "Ta-Ha",
  21: "Al-Anbya", 22: "Al-Hajj", 23: "Al-Mu'minun", 24: "An-Nur", 25: "Al-Furqan",
  26: "Ash-Shu'ara", 27: "An-Naml", 28: "Al-Qasas", 29: "Al-'Ankabut", 30: "Ar-Rum",
  31: "Luqman", 32: "As-Sajdah", 33: "Al-Ahzab", 34: "Saba", 35: "Fatir",
  36: "Ya-Sin", 37: "As-Saffat", 38: "Sad", 39: "Az-Zumar", 40: "Ghafir",
  41: "Fussilat", 42: "Ash-Shura", 43: "Az-Zukhruf", 44: "Ad-Dukhan", 45: "Al-Jathiyah",
  46: "Al-Ahqaf", 47: "Muhammad", 48: "Al-Fath", 49: "Al-Hujurat", 50: "Qaf",
  51: "Adh-Dhariyat", 52: "At-Tur", 53: "An-Najm", 54: "Al-Qamar", 55: "Ar-Rahman",
  56: "Al-Waqi'ah", 57: "Al-Hadid", 58: "Al-Mujadila", 59: "Al-Hashr", 60: "Al-Mumtahanah",
  61: "As-Saf", 62: "Al-Jumu'ah", 63: "Al-Munafiqun", 64: "At-Taghabun", 65: "At-Talaq",
  66: "At-Tahrim", 67: "Al-Mulk", 68: "Al-Qalam", 69: "Al-Haqqah", 70: "Al-Ma'arij",
  71: "Nuh", 72: "Al-Jinn", 73: "Al-Muzzammil", 74: "Al-Muddaththir", 75: "Al-Qiyamah",
  76: "Al-Insan", 77: "Al-Mursalat", 78: "An-Naba", 79: "An-Nazi'at", 80: "'Abasa",
  81: "At-Takwir", 82: "Al-Infitar", 83: "Al-Muthaffifin", 84: "Al-Insyiqaq", 85: "Al-Buruj",
  86: "At-Tariq", 87: "Al-A'la", 88: "Al-Ghasyiyah", 89: "Al-Fajr", 90: "Al-Balad",
  91: "Asy-Syams", 92: "Al-Lail", 93: "Al-Duha", 94: "Al-Insyirah", 95: "At-Tin",
  96: "Al-'Alaq", 97: "Al-Qadr", 98: "Al-Bayyinah", 99: "Az-Zalzalah", 100: "Al-'Adiyat",
  101: "Al-Qari'ah", 102: "At-Takatsur", 103: "Al-'Asr", 104: "Al-Humazah", 105: "Al-Fil",
  106: "Quraisy", 107: "Al-Ma'un", 108: "Al-Kautsar", 109: "Al-Kafirun", 110: "An-Nasr",
  111: "Al-Masad", 112: "Al-Ikhlas", 113: "Al-Falaq", 114: "An-Nas"
};

const JUZ_MAPPING = [
  { "juz": 1, "start_page": 1, "start": { "surah_number": 1, "ayah": 1 }, "end_page": 21, "end": { "surah_number": 2, "ayah": 141 } },
  { "juz": 2, "start_page": 22, "start": { "surah_number": 2, "ayah": 142 }, "end_page": 41, "end": { "surah_number": 2, "ayah": 252 } },
  { "juz": 3, "start_page": 42, "start": { "surah_number": 2, "ayah": 253 }, "end_page": 61, "end": { "surah_number": 3, "ayah": 91 } },
  { "juz": 4, "start_page": 62, "start": { "surah_number": 3, "ayah": 92 }, "end_page": 81, "end": { "surah_number": 4, "ayah": 23 } },
  { "juz": 5, "start_page": 82, "start": { "surah_number": 4, "ayah": 24 }, "end_page": 101, "end": { "surah_number": 4, "ayah": 147 } },
  { "juz": 6, "start_page": 102, "start": { "surah_number": 4, "ayah": 148 }, "end_page": 121, "end": { "surah_number": 5, "ayah": 82 } },
  { "juz": 7, "start_page": 122, "start": { "surah_number": 5, "ayah": 83 }, "end_page": 141, "end": { "surah_number": 6, "ayah": 110 } },
  { "juz": 8, "start_page": 142, "start": { "surah_number": 6, "ayah": 111 }, "end_page": 161, "end": { "surah_number": 7, "ayah": 87 } },
  { "juz": 9, "start_page": 162, "start": { "surah_number": 7, "ayah": 88 }, "end_page": 181, "end": { "surah_number": 8, "ayah": 40 } },
  { "juz": 10, "start_page": 182, "start": { "surah_number": 8, "ayah": 41 }, "end_page": 201, "end": { "surah_number": 9, "ayah": 93 } },
  { "juz": 11, "start_page": 202, "start": { "surah_number": 9, "ayah": 94 }, "end_page": 221, "end": { "surah_number": 11, "ayah": 5 } },
  { "juz": 12, "start_page": 222, "start": { "surah_number": 11, "ayah": 6 }, "end_page": 241, "end": { "surah_number": 12, "ayah": 52 } },
  { "juz": 13, "start_page": 242, "start": { "surah_number": 12, "ayah": 53 }, "end_page": 261, "end": { "surah_number": 14, "ayah": 52 } },
  { "juz": 14, "start_page": 262, "start": { "surah_number": 15, "ayah": 1 }, "end_page": 281, "end": { "surah_number": 16, "ayah": 128 } },
  { "juz": 15, "start_page": 282, "start": { "surah_number": 17, "ayah": 1 }, "end_page": 301, "end": { "surah_number": 18, "ayah": 74 } },
  { "juz": 16, "start_page": 302, "start": { "surah_number": 18, "ayah": 75 }, "end_page": 321, "end": { "surah_number": 20, "ayah": 135 } },
  { "juz": 17, "start_page": 322, "start": { "surah_number": 21, "ayah": 1 }, "end_page": 341, "end": { "surah_number": 22, "ayah": 78 } },
  { "juz": 18, "start_page": 342, "start": { "surah_number": 23, "ayah": 1 }, "end_page": 361, "end": { "surah_number": 25, "ayah": 20 } },
  { "juz": 19, "start_page": 362, "start": { "surah_number": 25, "ayah": 21 }, "end_page": 381, "end": { "surah_number": 27, "ayah": 55 } },
  { "juz": 20, "start_page": 382, "start": { "surah_number": 27, "ayah": 56 }, "end_page": 401, "end": { "surah_number": 29, "ayah": 45 } },
  { "juz": 21, "start_page": 402, "start": { "surah_number": 29, "ayah": 46 }, "end_page": 421, "end": { "surah_number": 33, "ayah": 30 } },
  { "juz": 22, "start_page": 422, "start": { "surah_number": 33, "ayah": 31 }, "end_page": 441, "end": { "surah_number": 36, "ayah": 27 } },
  { "juz": 23, "start_page": 442, "start": { "surah_number": 36, "ayah": 28 }, "end_page": 461, "end": { "surah_number": 39, "ayah": 31 } },
  { "juz": 24, "start_page": 462, "start": { "surah_number": 39, "ayah": 32 }, "end_page": 481, "end": { "surah_number": 41, "ayah": 46 } },
  { "juz": 25, "start_page": 482, "start": { "surah_number": 41, "ayah": 47 }, "end_page": 501, "end": { "surah_number": 45, "ayah": 32 } },
  { "juz": 26, "start_page": 502, "start": { "surah_number": 45, "ayah": 33 }, "end_page": 521, "end": { "surah_number": 51, "ayah": 30 } },
  { "juz": 27, "start_page": 522, "start": { "surah_number": 51, "ayah": 31 }, "end_page": 541, "end": { "surah_number": 57, "ayah": 29 } },
  { "juz": 28, "start_page": 542, "start": { "surah_number": 58, "ayah": 1 }, "end_page": 561, "end": { "surah_number": 66, "ayah": 12 } },
  { "juz": 29, "start_page": 562, "start": { "surah_number": 67, "ayah": 1 }, "end_page": 581, "end": { "surah_number": 77, "ayah": 50 } },
  { "juz": 30, "start_page": 582, "start": { "surah_number": 78, "ayah": 1 }, "end_page": 604, "end": { "surah_number": 114, "ayah": 6 } }
];

async function fetchJuzVersesFromMushaf(juzNumber: number): Promise<BankSoalItem[]> {
  const mapping = JUZ_MAPPING.find(m => m.juz === juzNumber);
  if (!mapping) return [];

  const verses: BankSoalItem[] = [];
  const startPage = mapping.start_page;
  const endPage = mapping.end_page;

  // Fetch all pages in parallel
  const pagePromises = [];
  for (let p = startPage; p <= endPage; p++) {
    const pageStr = String(p).padStart(3, '0');
    pagePromises.push(fetch(`/mushaf/page-${pageStr}.json`).then(r => r.json()));
  }

  const pagesData = await Promise.all(pagePromises);

  pagesData.forEach((pageData, index) => {
    const pageNum = startPage + index;
    // Gunakan pageData.lines sesuai struktur data yang baru
    const lines = pageData.lines || [];
    
    // Kelompokkan kata-kata menjadi ayat
    const verseMap: Record<string, { text: string[], surah: number, ayah: number }> = {};
    
    lines.forEach((line: any) => {
      if (line.words) {
        line.words.forEach((w: any) => {
          const [s, a] = w.location.split(':').map(Number);
          const key = `${s}:${a}`;
          if (!verseMap[key]) verseMap[key] = { text: [], surah: s, ayah: a };
          const wordText = w.word.replace(/[0-9]/g, '').trim();
          if (wordText) verseMap[key].text.push(wordText);
        });
      }
    });

    Object.entries(verseMap).forEach(([key, data]) => {
      const ayatText = data.text.join(' ');
      const autoLevel = deriveLevelFromText(ayatText);

      verses.push({
        id: `mushaf_${pageNum}_${data.surah}_${data.ayah}`,
        juz: juzNumber,
        surah: SURAH_NAMES[data.surah] || `Surah ${data.surah}`,
        nomor_surah: data.surah,
        nomor_ayat: data.ayah,
        halaman: pageNum,
        teks_ayat: ayatText,
        potongan_tengah: data.text.slice(0, 3).join(' '),
        level: autoLevel,
      });
    });
  });

  return verses;
}

// Map surah to its standard page range (Mushaf Madinah)
// Format: [start_page, end_page]
const SURAH_PAGE_MAPPING: Record<number, [number, number]> = {
  1: [1, 1], 2: [2, 49], 3: [50, 76], 4: [77, 106], 5: [106, 127], 6: [128, 150], 7: [151, 176], 8: [177, 186], 9: [187, 207], 10: [208, 221],
  11: [221, 235], 12: [235, 248], 13: [249, 255], 14: [255, 261], 15: [262, 267], 16: [267, 281], 17: [282, 293], 18: [293, 304], 19: [305, 312], 20: [312, 321],
  21: [322, 331], 22: [332, 341], 23: [342, 350], 24: [350, 359], 25: [359, 366], 26: [367, 376], 27: [377, 385], 28: [385, 396], 29: [396, 404], 30: [404, 410],
  31: [411, 414], 32: [415, 417], 33: [418, 427], 34: [428, 434], 35: [434, 440], 36: [440, 445], 37: [446, 452], 38: [453, 458], 39: [458, 467], 40: [467, 476],
  41: [477, 482], 42: [483, 489], 43: [489, 495], 44: [496, 498], 45: [499, 502], 46: [502, 506], 47: [507, 510], 48: [511, 515], 49: [515, 517], 50: [518, 520],
  51: [520, 523], 52: [523, 525], 53: [526, 528], 54: [528, 531], 55: [531, 534], 56: [534, 537], 57: [537, 541], 58: [542, 545], 59: [545, 548], 60: [549, 551],
  61: [551, 552], 62: [553, 554], 63: [554, 555], 64: [556, 557], 65: [558, 559], 66: [559, 561], 67: [562, 564], 68: [564, 566], 69: [566, 568], 70: [568, 570],
  71: [570, 571], 72: [572, 573], 73: [574, 575], 74: [575, 577], 75: [577, 578], 76: [578, 580], 77: [580, 581], 78: [582, 583], 79: [583, 585], 80: [585, 585],
  81: [586, 586], 82: [587, 587], 83: [587, 589], 84: [589, 589], 85: [590, 590], 86: [591, 591], 87: [591, 592], 88: [592, 592], 89: [593, 594], 90: [594, 594],
  91: [595, 595], 92: [595, 596], 93: [596, 596], 94: [596, 596], 95: [597, 597], 96: [597, 598], 97: [598, 598], 98: [598, 599], 99: [599, 599], 100: [599, 600],
  101: [600, 600], 102: [600, 600], 103: [601, 601], 104: [601, 601], 105: [601, 601], 106: [602, 602], 107: [602, 602], 108: [602, 602], 109: [603, 603], 110: [603, 603],
  111: [603, 603], 112: [604, 604], 113: [604, 604], 114: [604, 604]
};

// Crisp Modern Light palette — konsisten dengan iCentre Attauhid
const C = {
  bg: '#F8FAFC',        // Slate 50
  card: '#FFFFFF',      // Pure White
  cardB: '#E2E8F0',     // Slate 200
  gold: '#0D9488',      // Teal 600
  goldD: '#0F766E',     // Teal 700
  goldL: '#CCFBF1',     // Teal 100
  text: '#1E293B',      // Slate 800
  muted: '#64748B',     // Slate 500
  dim: '#94A3B8',       // Slate 400
  ok: '#10B981',        // Emerald 500
  warn: '#F59E0B',      // Amber 500
  err: '#EF4444',       // Red 500
  primary: '#0D9488',   // Teal 600
  secondary: '#0F766E', // Teal 700
};

// ─── UTILS ───────────────────────────────────────────────────────────────────

function getRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Strip semua harakat/tashkil Arab agar bisa dibandingkan lintas sumber
function stripTashkil(text: string): string {
  if (!text) return '';
  return text
    // Remove all harakat/tashkil marks
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g, '')
    // Remove tatweel (kashida)
    .replace(/\u0640/g, '')
    // Remove Arabic punctuation
    .replace(/[\u060C\u061B\u061F\u06D4]/g, '')
    // Remove numbers (verse markers)
    .replace(/[0-9\u0660-\u0669\u06F0-\u06F9]/g, '')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

function getSourceKey(item: Pick<BankSoalItem, 'id' | 'nomor_surah' | 'nomor_ayat'>): string {
  if (item.id) return String(item.id);
  return `${item.nomor_surah}:${item.nomor_ayat}`;
}

function normalizeSourceId(sourceId: string | number | null | undefined): string {
  if (sourceId === null || sourceId === undefined) return '';
  return String(sourceId);
}

function deriveLevelFromText(text?: string): 'mudah' | 'sedang' | 'sulit' {
  if (!text) return 'mudah';
  const words = text.trim().split(/\s+/).filter(Boolean);
  const count = words.length;
  if (count >= 20) return 'sulit';
  if (count >= 10) return 'sedang';
  return 'mudah';
}

function getEffectiveLevel(item: Pick<BankSoalItem, 'level' | 'teks_ayat'>): 'mudah' | 'sedang' | 'sulit' {
  const derived = deriveLevelFromText(item.teks_ayat);
  const declared = item.level;
  if (!declared) return derived;
  if (declared === 'mudah' && derived !== 'mudah') return derived;
  if (declared === 'sedang' && derived === 'sulit') return 'sulit';
  return declared;
}

function countLevelDistribution(items: BankSoalItem[]): Record<'mudah' | 'sedang' | 'sulit', number> {
  return items.reduce((acc, item) => {
    const level = getEffectiveLevel(item);
    acc[level] += 1;
    return acc;
  }, { mudah: 0, sedang: 0, sulit: 0 });
}

function getPackageMinLevelRequirement(packageNum: number): Record<'mudah' | 'sedang' | 'sulit', number> {
  if (packageNum === 1) return { mudah: 5, sedang: 0, sulit: 0 };
  if (packageNum === 2) return { mudah: 3, sedang: 2, sulit: 0 };
  return { mudah: 2, sedang: 2, sulit: 1 };
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function nowISO(): string {
  return new Date().toISOString();
}

// ─── GENERATE LOGIC ──────────────────────────────────────────────────────────

async function fetchPageText(pageNum: number): Promise<string> {
  try {
    const pageStr = String(pageNum).padStart(3, '0');
    const response = await fetch(`/mushaf/page-${pageStr}.json`);
    const pageData = await response.json();
    
    const lines = pageData.lines || [];
    const allWords: string[] = [];
    lines.forEach((line: any) => {
      if (line.words) {
        line.words.forEach((w: any) => {
          const wordText = w.word.replace(/[0-9]/g, '').trim();
          if (wordText) allWords.push(wordText);
        });
      }
    });
    return allWords.join(' ');
  } catch (err) {
    console.error('Error fetching page text:', err);
    return '';
  }
}

async function generateSoal(
  pool: BankSoalItem[], 
  usedSourceIds: (string | number)[], 
  packageNum: number = 1,
  selectedTypes: Record<string, boolean> = {}
): Promise<SoalGenerated[]> {
  if (pool.length < 4) return [];

  // PENGACAKAN TINGKAT KESULITAN BERDASARKAN PAKET
  const usedSet = new Set(usedSourceIds.map(normalizeSourceId).filter(Boolean));
  const result: SoalGenerated[] = [];
  const usedPages = new Set<number>(); // Track pages used so far in THIS generation

  const pickByLevel = (
    levels: ('mudah' | 'sedang' | 'sulit')[],
    predicate?: (item: BankSoalItem) => boolean
  ): BankSoalItem => {
    const withPredicate = (item: BankSoalItem) => !predicate || predicate(item);

    // Build candidate pool: correct level + predicate + not recently used
    let subPool = pool.filter(s =>
      levels.includes(getEffectiveLevel(s)) &&
      withPredicate(s) &&
      !usedSet.has(getSourceKey(s))
    );
    if (subPool.length === 0) subPool = pool.filter(s => levels.includes(getEffectiveLevel(s)));
    if (subPool.length === 0) subPool = pool.filter(s => withPredicate(s) && !usedSet.has(getSourceKey(s)));
    if (subPool.length === 0) subPool = pool.filter(s => withPredicate(s));

    // 🎲 Prefer unused pages to maximise variety
    const freshPagePool = subPool.filter(s => !usedPages.has(s.halaman));
    const pickPool = freshPagePool.length > 0 ? freshPagePool : subPool;

    const chosen = pickPool.length > 0 ? getRandom(pickPool) : getRandom(pool);
    usedSet.add(getSourceKey(chosen));
    usedPages.add(chosen.halaman); // Mark this page as used
    return chosen;
  };

  const comp = packageNum === 1 
    ? { l1: ['mudah'], l2: ['mudah'], l3: ['mudah'], l4: ['mudah'], l5: ['mudah'] }
    : packageNum === 2
    ? { l1: ['mudah'], l2: ['mudah'], l3: ['sedang'], l4: ['mudah'], l5: ['sedang'] }
    : { l1: ['mudah'], l2: ['sedang'], l3: ['sulit'], l4: ['sedang'], l5: ['mudah'] };

  // Helper untuk membuat soal dengan full page text (tanpa maxScore, akan di-assign nanti)
  const createSoal = async (v: BankSoalItem, tipe: TipeSoal, q: string, display: string, ans: string, ansInfo: string, audioRef?: { s: number, a: number }): Promise<SoalGenerated> => {
    const fullPage = await fetchPageText(v.halaman);
    return {
      id: `${Date.now()}_${tipe.replace(/\s/g, '_')}_${v.nomor_ayat}`,
      tipe,
      pertanyaan: q,
      tampil: display,
      info: `${v.surah} : ${v.nomor_ayat}`,
      jawaban_ref: ans,
      jawaban_info: ansInfo,
      halaman: v.halaman,
      full_page_text: fullPage,
      level: getEffectiveLevel(v),
      source_id: getSourceKey(v),
      maxScore: 0, // Akan di-set setelah semua soal terkumpul
      nomor_surah: audioRef?.s ?? v.nomor_surah,
      nomor_ayat: audioRef?.a ?? v.nomor_ayat,
    };
  };

  // Generate soal berdasarkan pilihan user
  // SISTEM BARU:
  // - Soal 1-3: WAJIB (Sambung, Potongan, Sambung lagi)
  // - Soal 4-5: OPSIONAL (Mundur, Identifikasi Halaman)
  // Total: 3-5 soal tergantung pilihan
  
  // SOAL WAJIB 1: Sambung Ayat
  const v1 = pickByLevel(comp.l1 as any, (item) => pool.some(s => s.nomor_surah === item.nomor_surah && s.nomor_ayat === item.nomor_ayat + 1));
  const next1 = pool.find(s => s.nomor_surah === v1.nomor_surah && s.nomor_ayat === v1.nomor_ayat + 1);
  if (next1) {
    result.push(await createSoal(v1, TIPE.SAMBUNG, 'Lanjutkan ayat berikut:', v1.teks_ayat, next1.teks_ayat, `${next1.surah} : ${next1.nomor_ayat}`, { s: v1.nomor_surah, a: v1.nomor_ayat }));
  }

  // SOAL WAJIB 2: Potongan Tengah
  const v2 = pickByLevel(comp.l2 as any);
  result.push(await createSoal(v2, TIPE.POTONGAN, 'Lengkapi ayat berikut:', v2.potongan_tengah + ' ...', v2.teks_ayat, `${v2.surah} : ${v2.nomor_ayat}`));

  // SOAL WAJIB 3: Sambung Ayat (lagi)
  const v3 = pickByLevel(comp.l1 as any, (item) => pool.some(s => s.nomor_surah === item.nomor_surah && s.nomor_ayat === item.nomor_ayat + 1));
  const next3 = pool.find(s => s.nomor_surah === v3.nomor_surah && s.nomor_ayat === v3.nomor_ayat + 1);
  if (next3) {
    result.push(await createSoal(v3, TIPE.SAMBUNG, 'Lanjutkan ayat berikut:', v3.teks_ayat, next3.teks_ayat, `${next3.surah} : ${next3.nomor_ayat}`, { s: v3.nomor_surah, a: v3.nomor_ayat }));
  }

  // SOAL OPSIONAL 4: Mundur / Reverse (jika dipilih)
  if (selectedTypes[TIPE.MUNDUR] === true) {
    const v4 = pickByLevel(comp.l3 as any, (item) => pool.some(s => s.nomor_surah === item.nomor_surah && s.nomor_ayat === item.nomor_ayat - 1));
    const prev4 = pool.find(s => s.nomor_surah === v4.nomor_surah && s.nomor_ayat === v4.nomor_ayat - 1);
    if (prev4) {
      result.push(await createSoal(v4, TIPE.MUNDUR, 'Sebutkan ayat SEBELUM ayat ini:', v4.teks_ayat, prev4.teks_ayat, `${prev4.surah} : ${prev4.nomor_ayat}`));
    }
  }

  // SOAL OPSIONAL 5: Identifikasi Halaman (jika dipilih)
  if (selectedTypes[TIPE.HALAMAN] === true) {
    const v5 = pickByLevel(comp.l4 as any);
    const pageAyat = pool.filter(s => s.halaman === v5.halaman);
    result.push(await createSoal(v5, TIPE.HALAMAN, 'Sebutkan ayat-ayat pada halaman ini (Mushaf Madinah):', `Halaman ${v5.halaman} — ${v5.surah}`, pageAyat.map(a => `(${a.nomor_ayat}) ${a.teks_ayat}`).join('\n'), `${pageAyat.length} ayat`));
  }

  // Assign maxScore berdasarkan jumlah soal
  const totalQuestions = result.length;
  
  // Distribusi poin dinamis:
  // 3 soal: 30 + 30 + 38 = 98
  // 4 soal: 20 + 20 + 28 + 30 = 98
  // 5 soal: 20 + 20 + 20 + 20 + 18 = 98
  const scoreDistribution: Record<number, number[]> = {
    3: [30, 30, 38],
    4: [20, 20, 28, 30],
    5: [20, 20, 20, 20, 18],
  };
  
  const scores = scoreDistribution[totalQuestions] || [20, 20, 20, 20, 18];
  result.forEach((soal, index) => {
    soal.maxScore = scores[index] || 20;
  });

  return result;
}

// ─── SUB-COMPONENTS ───────────────────────────────────────────────────────────

interface SoalCardProps {
  soal: SoalGenerated;
  idx: number;
  errors: { kr: number; ks: number; kb: number };
  showJawaban: boolean;
  selectedReciter: number;
  reciters: any[];
  segmentsCache: Record<string, any[]>;
  onUpdateSegments: (key: string, segs: any[]) => void;
  onErrorChange: (type: 'kr' | 'ks' | 'kb', val: number) => void;
  onToggleJawaban: () => void;
  simakPageNum: number;
  setSimakPageNum: (pageNum: number) => void;
  isSimakFullscreen: boolean;
  setIsSimakFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
}

const SoalCard: React.FC<SoalCardProps> = ({ 
  soal, idx, errors, showJawaban, 
  selectedReciter, reciters, segmentsCache, onUpdateSegments,
  onErrorChange, onToggleJawaban,
  simakPageNum, setSimakPageNum,
  isSimakFullscreen, setIsSimakFullscreen
}) => {
  const [mushafFontSize, setMushafFontSize] = useState<number>(28);
  const tc = TIPE_COLOR[soal.tipe] ?? C.gold;
  const lc = LEVEL_COLOR[soal.level] ?? C.muted;
  const [showFullPage, setShowFullPage] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false); // Track playback state untuk prevent multiple calls
  const mushafPanelRef = useRef<HTMLDivElement | null>(null); // Ref untuk auto-scroll ke mushaf
  const highlightedTextRef = useRef<HTMLSpanElement | null>(null); // Ref untuk scroll ke highlight
  const prevShowJawabanRef = useRef(showJawaban); // Track previous showJawaban value
  
  const resolvedQuestionPage = React.useMemo(() => {
    if (soal.halaman && soal.halaman > 0) return soal.halaman;
    // Backward compatibility for previously generated records without `halaman`.
    if (typeof soal.source_id === 'string') {
      const m = soal.source_id.match(/^mushaf_(\d+)_/);
      if (m) return Number(m[1]);
    }
    return 1;
  }, [soal.halaman, soal.source_id]);

  // Sync showFullPage dengan showJawaban — satu tombol kontrol keduanya
  useEffect(() => {
    const wasOpen = prevShowJawabanRef.current; // Get previous value from ref
    setShowFullPage(showJawaban);
    
    // Auto-scroll ke mushaf panel saat dibuka (dari tutup → buka)
    if (showJawaban && !wasOpen) {
      console.log('🎯 Auto-scroll triggered:', { showJawaban, wasOpen, hasRef: !!mushafPanelRef.current });
      // Reset page back to question page when opening
      if (resolvedQuestionPage) {
        setSimakPageNum(resolvedQuestionPage);
      }
      setTimeout(() => {
        // Prioritas 1: Scroll ke highlighted text jika ada
        if (highlightedTextRef.current) {
          console.log('📍 Scrolling to highlighted text...');
          highlightedTextRef.current.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' // Center untuk lebih jelas
          });
        } 
        // Prioritas 2: Scroll ke panel mushaf
        else if (mushafPanelRef.current) {
          console.log('📍 Scrolling to mushaf panel...');
          mushafPanelRef.current.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'start' 
          });
        } else {
          console.warn('⚠️ No scroll target available');
        }
      }, 300); // Delay lebih lama untuk memastikan highlight sudah ter-render
    }
    
    // Update ref untuk next render
    prevShowJawabanRef.current = showJawaban;
  }, [showJawaban, resolvedQuestionPage, setSimakPageNum]);

  // State for Simak Navigation (lifted to props)
  const [simakText, setSimakText] = useState<string>('');
  const [simakLoading, setSimakLoading] = useState(false);
  const [simakWords, setSimakWords] = useState<any[]>([]);
  const [activeWordLoc, setActiveWordLoc] = useState<string | null>(null);
  const wordAudioRef = useRef<HTMLAudioElement | null>(null);

  // Memoize highlight calculation di top level (Rules of Hooks)
  const highlightRange = React.useMemo(() => {
    if (simakWords.length === 0) return { hlStart: -1, hlEnd: -1 };
    
    const canHighlight = simakPageNum === resolvedQuestionPage
      && soal.tipe !== 'Identifikasi Halaman'
      && !!soal.jawaban_ref;

    let hlStart = -1, hlEnd = -1;
    
    if (canHighlight) {
      const normJawab = stripTashkil(soal.jawaban_ref);
      const jawabanWords = normJawab.split(/\s+/).filter(Boolean);
      
      console.log('🔍 HIGHLIGHT DEBUG:', {
        soalTipe: soal.tipe,
        jawabanRef: soal.jawaban_ref,
        normJawab,
        jawabanWords,
        simakWordsCount: simakWords.length,
        firstFewSimakWords: simakWords.slice(0, 10).map(w => ({
          text: w.text,
          plainText: w.plainText,
          stripped: stripTashkil(w.plainText || '')
        }))
      });
      
      for (let wi = 0; wi <= simakWords.length - jawabanWords.length; wi++) {
        const match = jawabanWords.every((jw, ji) => {
          const simakWord = simakWords[wi + ji];
          const stripped = stripTashkil(simakWord?.plainText || '');
          const isMatch = stripped === jw;
          
          // Log first attempt details
          if (wi === 0 && ji < 3) {
            console.log(`  Word ${ji}: "${jw}" vs "${stripped}" = ${isMatch}`);
          }
          
          return isMatch;
        });
        if (match) { 
          hlStart = wi; 
          hlEnd = wi + jawabanWords.length - 1; 
          console.log('✅ Full match found:', { hlStart, hlEnd });
          break; 
        }
      }
      
      // Fallback 1: coba 6 kata pertama jawaban
      if (hlStart === -1) {
        console.log('⚠️ Full match failed, trying fallback with first 6 words...');
        const shortWords = jawabanWords.slice(0, 6);
        for (let wi = 0; wi <= simakWords.length - shortWords.length; wi++) {
          const match = shortWords.every((jw, ji) => {
            const simakWord = simakWords[wi + ji];
            const stripped = stripTashkil(simakWord?.plainText || '');
            return stripped === jw;
          });
          if (match) { 
            hlStart = wi; 
            hlEnd = wi + shortWords.length - 1; 
            console.log('✅ Fallback 1 match found:', { hlStart, hlEnd });
            break; 
          }
        }
      }

      // Fallback 2: coba 3 kata pertama jawaban (jika 6 kata gagal)
      if (hlStart === -1 && jawabanWords.length > 0) {
        console.log('⚠️ Fallback 1 failed, trying fallback with first 3 words...');
        const tinyWords = jawabanWords.slice(0, Math.min(3, jawabanWords.length));
        for (let wi = 0; wi <= simakWords.length - tinyWords.length; wi++) {
          const match = tinyWords.every((jw, ji) => {
            const simakWord = simakWords[wi + ji];
            const stripped = stripTashkil(simakWord?.plainText || '');
            return stripped === jw;
          });
          if (match) { 
            hlStart = wi; 
            hlEnd = wi + tinyWords.length - 1; 
            console.log('✅ Fallback 2 match found:', { hlStart, hlEnd });
            break; 
          }
        }
      }
      
      if (hlStart === -1) {
        console.warn('⚠️ Highlight notice - no matching verse text found on this page');
      }
    }
    
    return { hlStart, hlEnd };
  }, [simakWords, simakPageNum, soal.jawaban_ref, soal.tipe, resolvedQuestionPage]);
  useEffect(() => {
    if (showFullPage && simakPageNum) {
      fetchPage(simakPageNum);
    } else if (showFullPage && !soal.halaman && soal.full_page_text) {
      setSimakText(soal.full_page_text);
      setSimakWords([]);
    }
  }, [showFullPage, simakPageNum, soal.halaman, soal.full_page_text]);

  const playWord = async (loc: string) => {
    if (!loc) return;

    // Toggle stop: klik kata yang sedang diputar → stop
    if (activeWordLoc === loc) {
      if (wordAudioRef.current) {
        wordAudioRef.current.pause();
        wordAudioRef.current.onended = null;
      }
      setActiveWordLoc(null);
      return;
    }

    // Stop kata sebelumnya jika ada
    if (wordAudioRef.current) {
      wordAudioRef.current.pause();
      wordAudioRef.current.onended = null;
    }

    const parts = loc.split(':').map(Number);
    if (parts.length < 3) return;
    const s = parts[0], a = parts[1], wIdx = parts[2];
    const verseKey = `${s}:${a}`;
    
    setActiveWordLoc(loc);

    try {
      let segments = segmentsCache[verseKey];
      let audioUrl = "";

      const res = await fetch(`https://api.quran.com/api/v4/recitations/${selectedReciter}/by_ayah/${verseKey}?fields=segments`);
      const data = await res.json();
      const audioFile = data.audio_files?.[0];
      
      if (audioFile) {
        audioUrl = audioFile.url.startsWith('http') ? audioFile.url : `https://audio.qurancdn.com/${audioFile.url}`;
        if (audioFile.segments) {
          segments = audioFile.segments;
          onUpdateSegments(verseKey, segments);
        }
      }

      if (!audioUrl) throw new Error("Audio URL not found");

      // Hitung seek time
      let seekSec = 0;
      if (segments && segments.length > 0) {
        const w0 = wIdx - 1;
        const seg = segments.find((s: any) => s[0] === w0 || s[2] === w0);
        if (seg) {
          if (seg[2] > 100) seekSec = seg[2] / 1000;
          else if (seg[1] > 100) seekSec = seg[1] / 1000;
        }
      }

      if (!wordAudioRef.current || wordAudioRef.current.src !== audioUrl) {
        wordAudioRef.current = new Audio(audioUrl);
      }
      wordAudioRef.current.currentTime = seekSec;
      wordAudioRef.current.onended = () => setActiveWordLoc(null);
      wordAudioRef.current.play().catch(e => console.error("Audio error:", e));

    } catch (err) {
      console.error("WBW Audio Error:", err);
      // Fallback: WBW per kata langsung
      const sPad = String(s).padStart(3, '0');
      const aPad = String(a).padStart(3, '0');
      const wPad = String(wIdx).padStart(3, '0');
      const fallbackUrl = `https://audio.qurancdn.com/wbw/${sPad}_${aPad}_${wPad}.mp3`;
      wordAudioRef.current = new Audio(fallbackUrl);
      wordAudioRef.current.onended = () => setActiveWordLoc(null);
      wordAudioRef.current.play().catch(e => {
        console.log("Fallback WBW failed", e);
        setActiveWordLoc(null);
      });
    }
  };

  const fetchPage = async (pageNum: number) => {
    const safePageNum = Math.max(1, Math.min(604, Number(pageNum) || 1));
    setSimakLoading(true);
    setSimakPageNum(safePageNum);
    try {
      const pageStr = String(safePageNum).padStart(3, '0');
      const res = await fetch(`/mushaf/page-${pageStr}.json`);
      if (!res.ok) throw new Error('Not found');
      const data = await res.json();
      
      const lines = data.lines || [];
      const wordsArr: any[] = [];
      const textLines: string[] = [];
      
      lines.forEach((line: any) => {
        if (line.words) {
          line.words.forEach((w: any) => {
            const text = w.word ? w.word.trim() : '';
            const plainText = text.replace(/[0-9]/g, '').trim(); 
            
            let audioUrl = '';
            if (w.location) {
               const parts = w.location.split(':');
               if (parts.length === 3) {
                 const s = parts[0].padStart(3, '0');
                 const a = parts[1].padStart(3, '0');
                 const wIdx = parts[2].padStart(3, '0');
                 audioUrl = `https://audio.qurancdn.com/wbw/${s}_${a}_${wIdx}.mp3`;
               }
            }
            
            if (text) {
              const currentTextLen = textLines.join('\n').length;
              const startIdx = currentTextLen;
              wordsArr.push({
                location: w.location,
                text: text,
                plainText: plainText,
                audioUrl: audioUrl,
                startIdx: startIdx,
                endIdx: startIdx + plainText.length
              });
            }
          });
        }
      });
      // Keep mushaf display consistent in non word-by-word mode for all pages.
      // Build each line from API line.text when available, fallback to joined words.
      lines.forEach((line: any) => {
        if (line.type === 'surah-header' || line.type === 'basmala') {
          if (line.text) textLines.push(String(line.text).trim());
          return;
        }
        if (line.text) {
          textLines.push(String(line.text).trim());
          return;
        }
        if (Array.isArray(line.words)) {
          const joined = line.words
            .map((w: any) => String(w?.word || '').trim().replace(/[0-9]/g, '').trim())
            .filter(Boolean)
            .join(' ');
          if (joined) textLines.push(joined);
        }
      });

      setSimakText(textLines.join('\n').trim());
      setSimakWords(wordsArr);
      setSimakLoading(false);
      
      // Return wordsArr untuk digunakan langsung tanpa menunggu state update
      return wordsArr;
    } catch (err) {
      console.error('Failed to fetch page', err);
      if (safePageNum === resolvedQuestionPage && soal.full_page_text) {
        setSimakText(soal.full_page_text);
        setSimakWords([]);
      } else {
        setSimakText('Halaman tidak tersedia.');
        setSimakWords([]);
      }
      setSimakLoading(false);
      return [];
    }
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      isPlayingRef.current = false;
    };
  }, []);

  const handlePlayAudio = async () => {
    if (!soal.nomor_surah || !soal.nomor_ayat) {
      console.error('Audio data missing:', { s: soal.nomor_surah, a: soal.nomor_ayat });
      alert('Data ayat tidak lengkap untuk memutar audio.');
      return;
    }

    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
      return;
    }

    // Untuk Potongan Tengah: play per kata dari potongan soal saja (bukan ayat penuh)
    // agar tidak membocorkan jawaban
    if (soal.tipe === TIPE.POTONGAN && !showJawaban) {
      // Prevent multiple simultaneous calls
      if (isPlayingRef.current) {
        console.log('⏸ Already playing, ignoring duplicate call');
        return;
      }
      
      const potongan = soal.tampil.replace(/\s*\.\.\.\s*$/, '').trim();
      const words = potongan.split(/\s+/).filter(Boolean);
      if (words.length === 0) return;

      console.log('🎵 Playing Potongan Tengah:', { potongan, words, simakWordsCount: simakWords.length });

      // Pastikan simakWords sudah di-load
      let wordsToUse = simakWords;
      if (wordsToUse.length === 0 && resolvedQuestionPage) {
        console.log('📖 Loading mushaf page first...');
        wordsToUse = await fetchPage(resolvedQuestionPage);
        console.log(`📖 Loaded ${wordsToUse.length} words from page ${resolvedQuestionPage}`);
      }

      setIsPlaying(true);
      isPlayingRef.current = true;
      let idx = 0;
      
      const playNext = () => {
        if (idx >= words.length || !isPlayingRef.current) {
          setIsPlaying(false);
          isPlayingRef.current = false;
          console.log('✅ Playback finished');
          return;
        }
        
        const targetWord = words[idx];
        console.log(`  Playing word ${idx + 1}/${words.length}: "${targetWord}"`);
        
        // Cari kata di wordsToUse berdasarkan teks (dengan normalisasi)
        const w = wordsToUse.find(sw => {
          const match = stripTashkil(sw.plainText || sw.text) === stripTashkil(targetWord);
          if (match) console.log(`    ✅ Found match: ${sw.plainText || sw.text}`);
          return match;
        });
        
        if (w?.audioUrl) {
          console.log(`    🔊 Playing: ${w.audioUrl}`);
          const a = new Audio(w.audioUrl);
          a.onended = () => { idx++; playNext(); };
          a.onerror = (e) => { 
            console.error(`    ❌ Audio error:`, e); 
            idx++; 
            playNext(); 
          };
          a.play().catch((e) => { 
            console.error(`    ❌ Play failed:`, e); 
            idx++; 
            playNext(); 
          });
        } else {
          console.warn(`    ⚠️ Word not found in wordsToUse, trying direct WBW...`);
          // Fallback: coba WBW langsung berdasarkan nomor ayat
          const s = String(soal.nomor_surah).padStart(3, '0');
          const a = String(soal.nomor_ayat).padStart(3, '0');
          const wIdx = String(idx + 1).padStart(3, '0'); // Asumsi kata ke-idx adalah word index ke-(idx+1)
          const fallbackUrl = `https://audio.qurancdn.com/wbw/${s}_${a}_${wIdx}.mp3`;
          console.log(`    🔄 Fallback URL: ${fallbackUrl}`);
          
          const a2 = new Audio(fallbackUrl);
          a2.onended = () => { idx++; playNext(); };
          a2.onerror = () => { 
            console.error(`    ❌ Fallback also failed`);
            idx++; 
            playNext(); 
          };
          a2.play().catch(() => { idx++; playNext(); });
        }
      };
      
      // Mulai playback
      playNext();
      return;
    }

    const s = String(soal.nomor_surah).padStart(3, '0');
    const a = String(soal.nomor_ayat).padStart(3, '0');
    const verseKey = `${soal.nomor_surah}:${soal.nomor_ayat}`;
    
    // Jika Ayman Swed dipilih (ID 999), gunakan everyayah.com langsung
    const sources = selectedReciter === 999 
      ? [
          `https://everyayah.com/data/Ayman_Sowaid_64kbps/${s}${a}.mp3`,
          `https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3`,
          `https://everyayah.com/data/Husary_128kbps/${s}${a}.mp3`
        ]
      : [
          `FETCH_API`, 
          `https://cdn.idnbogor.id/audio-partial/Misyari-Rasyid-Al-Afasi/${s}${a}.mp3`,
          `https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3`,
          `https://everyayah.com/data/Husary_128kbps/${s}${a}.mp3`
        ];

    let currentSourceIdx = 0;

    const playWithFallback = async (url: string) => {
      console.log(`[Audio] Memutar dari: ${url}`);
      
      let finalUrl = url;
      if (url === 'FETCH_API') {
        try {
          const res = await fetch(`https://api.quran.com/api/v4/recitations/${selectedReciter}/by_ayah/${verseKey}`);
          const data = await res.json();
          const audioFile = data.audio_files?.[0];
          if (audioFile) {
            finalUrl = audioFile.url.startsWith('http') ? audioFile.url : `https://audio.qurancdn.com/${audioFile.url}`;
          } else {
            throw new Error("No API audio");
          }
        } catch (e) {
          console.warn("API Audio failed, using fallback", e);
          currentSourceIdx++;
          if (currentSourceIdx < sources.length) {
            playWithFallback(sources[currentSourceIdx]);
          }
          return;
        }
      }
      
      if (!audioRef.current) {
        audioRef.current = new Audio(finalUrl);
      } else {
        audioRef.current.src = finalUrl;
      }

      audioRef.current.onended = () => {
        setIsPlaying(false);
        console.log('[Audio] Selesai.');
      };

      const handleError = (e: Event | string) => {
        console.warn(`[Audio] Gagal memuat: ${url}`, e);
        currentSourceIdx++;
        if (currentSourceIdx < sources.length) {
          playWithFallback(sources[currentSourceIdx]);
        } else {
          setIsPlaying(false);
          alert('Gagal memutar audio dari semua server. Periksa koneksi internet Anda.');
        }
      };

      audioRef.current.onerror = handleError;

      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => {
          console.error('[Audio] Playback error:', err);
          if (err.name === 'NotAllowedError') {
            alert('Browser memblokir audio otomatis. Silakan klik lagi.');
            setIsPlaying(false);
          } else {
            handleError(err);
          }
        });
      }
    };

    setIsPlaying(true);
    playWithFallback(sources[currentSourceIdx]);
  };

  return (
    <div style={{
      background: C.card,
      border: `1px solid ${C.cardB}`,
      borderLeft: `3px solid ${tc}`,
      borderRadius: 10,
      padding: 18,
      marginBottom: 12,
      animation: 'fadeIn .35s ease',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ background: C.bg, border: `1px solid ${C.cardB}`, borderRadius: 6, padding: '2px 9px', fontSize: 13, fontWeight: 700, color: C.gold }}>
            #{idx + 1}
          </span>
          <span style={{ background: `${tc}22`, border: `1px solid ${tc}40`, borderRadius: 5, padding: '2px 9px', fontSize: 11, color: tc, fontWeight: 600 }}>
            {soal.tipe}
          </span>
          <span style={{ background: `${lc}18`, border: `1px solid ${lc}35`, borderRadius: 5, padding: '2px 8px', fontSize: 11, color: lc, fontWeight: 600 }}>
            {soal.level}
          </span>
          <button 
            onClick={handlePlayAudio}
            title={
              soal.tipe === TIPE.POTONGAN && !showJawaban
                ? 'Play audio potongan soal (word-by-word, Qori: Husary)'
                : `Play audio ayat lengkap (Qori: ${reciters.find(r => r.id === selectedReciter)?.reciter_name || 'Default'})`
            }
            style={{ 
              background: isPlaying ? `${C.gold}22` : 'transparent', 
              border: `1px solid ${C.gold}50`, 
              color: C.gold, 
              borderRadius: 6, 
              padding: '2px 8px', 
              fontSize: 11, 
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              transition: 'all .2s'
            }}
          >
            {isPlaying ? '⏸ Stop' : '▶ Play'}
          </button>
          <button
            className={`exam-simak-btn ${showJawaban ? 'open' : 'closed'}`}
            onClick={onToggleJawaban}
            title={showJawaban ? 'Tutup Simak Jawaban' : 'Simak & Buka Kunci Jawaban'}
          >
            {showJawaban ? (
              <>✕ <span className="hide-on-mobile">Tutup Simak</span><span className="show-only-on-mobile">Tutup</span></>
            ) : (
              <>📖 <span className="hide-on-mobile">Jawaban & </span>Simak</>
            )}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: C.muted }}>{soal.info}</span>
          {soal.tipe === TIPE.POTONGAN && !showJawaban && (
            <span style={{ 
              fontSize: 9, 
              color: C.gold + '99', 
              background: C.gold + '11',
              padding: '2px 6px',
              borderRadius: 4,
              border: `1px solid ${C.gold}22`
            }}>
              🎙️ Audio: Word-by-word (Husary)
            </span>
          )}
          {(soal.tipe !== TIPE.POTONGAN || showJawaban) && reciters.length > 0 && (
            <span style={{ 
              fontSize: 9, 
              color: C.gold + '99', 
              background: C.gold + '11',
              padding: '2px 6px',
              borderRadius: 4,
              border: `1px solid ${C.gold}22`
            }}>
              🎙️ Qori: {reciters.find(r => r.id === selectedReciter)?.reciter_name || 'Default'}
            </span>
          )}
        </div>
      </div>

      <p style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>{soal.pertanyaan}</p>

      <div style={{ 
        background: `linear-gradient(135deg, #F0FDFA 0%, #CCFBF1 100%)`, 
        border: `1px solid ${tc}30`, 
        borderRadius: 12, 
        padding: '16px 20px', 
        marginBottom: 14,
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Ornamen pojok */}
        <div style={{ position: 'absolute', top: 0, right: 0, width: 40, height: 40, background: `radial-gradient(circle at top right, ${tc}15, transparent 70%)` }} />
        
        <p style={{ 
          fontFamily: "'Amiri', serif", 
          direction: 'rtl', 
          textAlign: 'right', 
          fontSize: soal.tipe === TIPE.HALAMAN ? 16 : 24, 
          lineHeight: 1.85, 
          margin: 0, 
          color: C.text, 
          whiteSpace: 'pre-line' 
        }}>
          <span style={{ 
            color: C.gold, 
            fontWeight: 700,
            display: soal.tipe === TIPE.HALAMAN ? 'inline-block' : 'inline',
            marginBottom: soal.tipe === TIPE.HALAMAN && showJawaban ? 10 : 0
          }}>
            {soal.tampil}
          </span>
          {showJawaban && (
            <span style={{ color: C.goldD }}>
              {soal.tipe === TIPE.HALAMAN ? '\n' : ' '}
              {soal.jawaban_ref}
            </span>
          )}
        </p>
        {showJawaban && (
          <div style={{ fontSize: 11, color: C.ok, fontWeight: 700, marginTop: 10, textAlign: 'left' }}>
            Referensi Jawaban: {soal.jawaban_info}
          </div>
        )}
      </div>

      {showFullPage && (
        <div 
          ref={mushafPanelRef}
          style={isSimakFullscreen ? { 
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: '#f5edd8',
            display: 'flex',
            flexDirection: 'column',
            padding: 10,
            animation: 'fadeIn 0.2s ease'
          } : { 
            marginBottom: 20, 
            padding: 10, 
            background: C.card, 
            borderRadius: 12, 
            border: `1px solid ${C.cardB}`,
            animation: 'fadeInSlide 0.3s ease-out',
            boxShadow: `0 8px 30px rgba(15, 118, 110, 0.08)`
          }}
        >
          <div className="simak-header">
            <div className="simak-title">
              <span style={{ color: C.gold, fontSize: 18 }}>📖</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: C.text, letterSpacing: 0.5 }}>MODE SIMAK MUSHAF</span>
            </div>
            
            {/* Font size controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto', marginRight: 12 }}>
              <button
                onClick={() => setMushafFontSize(s => Math.max(16, s - 2))}
                title="Perkecil font"
                style={{
                  background: '#f0e6d3',
                  border: '1px solid #c8a96e',
                  color: '#5a3e1b',
                  borderRadius: 6,
                  width: 28,
                  height: 28,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: mushafFontSize <= 16 ? 'not-allowed' : 'pointer',
                  opacity: mushafFontSize <= 16 ? 0.4 : 1,
                  transition: 'all .15s'
                }}
              >
                A−
              </button>
              <span style={{ fontSize: 11, color: C.muted, minWidth: 32, textAlign: 'center', fontWeight: 600 }}>
                {mushafFontSize}px
              </span>
              <button
                onClick={() => setMushafFontSize(s => Math.min(48, s + 2))}
                title="Perbesar font"
                style={{
                  background: '#f0e6d3',
                  border: '1px solid #c8a96e',
                  color: '#5a3e1b',
                  borderRadius: 6,
                  width: 28,
                  height: 28,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: mushafFontSize >= 48 ? 'not-allowed' : 'pointer',
                  opacity: mushafFontSize >= 48 ? 0.4 : 1,
                  transition: 'all .15s'
                }}
              >
                A+
              </button>
            </div>

            {resolvedQuestionPage > 0 && simakPageNum !== resolvedQuestionPage && (
              <button
                onClick={() => setSimakPageNum(resolvedQuestionPage)}
                style={{
                  background: `${C.ok}20`,
                  border: `1px solid ${C.ok}`,
                  color: C.ok,
                  borderRadius: 6,
                  padding: '4px 10px',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all .2s',
                  marginRight: 12
                }}
                title="Kembali sinkron ke halaman soal"
              >
                Sinkron Hal. Soal ({resolvedQuestionPage})
              </button>
            )}

            {/* Fullscreen toggle */}
            <button
              onClick={() => setIsSimakFullscreen(f => !f)}
              title={isSimakFullscreen ? 'Keluar Fullscreen' : 'Fullscreen'}
              style={{
                background: isSimakFullscreen ? '#5a3e1b' : '#f0e6d3',
                border: '1px solid #c8a96e',
                color: isSimakFullscreen ? '#f5edd8' : '#5a3e1b',
                borderRadius: 6,
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                cursor: 'pointer',
                marginRight: 8,
                transition: 'all .15s',
                flexShrink: 0
              }}
            >
              {isSimakFullscreen ? '⊠' : '⛶'}
            </button>

            <button 
              onClick={() => { setShowFullPage(false); setIsSimakFullscreen(false); }}
              className="simak-close"
              style={{ marginLeft: 0 }}
            >
              ×
            </button>
          </div>

          <div style={{ 
            minHeight: isSimakFullscreen ? 0 : 100, 
            flex: isSimakFullscreen ? 1 : undefined,
            position: 'relative',
            background: '#f5edd8',
            borderRadius: isSimakFullscreen ? 8 : 10,
            overflow: isSimakFullscreen ? 'auto' : 'hidden',
            boxShadow: '0 4px 15px rgba(0,0,0,.3)'
          }}>
            <div style={{ 
              position: 'absolute', 
              inset: 0, 
              background: 'radial-gradient(800px 500px at 15% 10%, rgba(255,255,255,.3), transparent 60%), repeating-linear-gradient(135deg, rgba(139,115,82,.05) 0 1px, transparent 1px 8px)',
              opacity: 0.3,
              mixBlendMode: 'multiply',
              pointerEvents: 'none'
            }} />
            
            <div style={{
              border: '2px solid #8b7343',
              margin: 6,
              borderRadius: 6,
              position: 'relative',
              zIndex: 1
            }}>
              <div style={{
                border: '1px solid rgba(139,115,82,.45)',
                margin: 2,
                padding: '16px 12px',
                paddingBottom: isSimakFullscreen ? 160 : '16px',
                borderRadius: 3
              }}>
                {simakLoading ? (
                  <div style={{ color: '#8b7343', textAlign: 'center', padding: 30, fontSize: 14, fontWeight: 600 }}>Memuat halaman {simakPageNum}...</div>
                ) : (
                  <p style={{ fontFamily: "'LPMQ IsepMisbah', 'Amiri', serif", direction: 'rtl', textAlign: 'justify', textAlignLast: 'center', fontSize: mushafFontSize, lineHeight: 2.6, color: '#1a1208', margin: 0 }}>
                    {simakWords.length > 0 ? (
                      simakWords.map((w, i) => {
                        const isHL = highlightRange.hlStart !== -1 && i >= highlightRange.hlStart && i <= highlightRange.hlEnd;
                        const isActive = activeWordLoc === w.location;
                        const isFirstHighlight = isHL && i === highlightRange.hlStart; // Kata pertama yang di-highlight
                        
                        return (
                          <span
                            key={i}
                            ref={isFirstHighlight ? highlightedTextRef : null} // Attach ref ke kata pertama highlight
                            onClick={() => w.location && playWord(w.location)}
                            title={w.location ? (isActive ? 'Klik untuk stop' : 'Klik untuk putar') : ''}
                            style={{
                              display: 'inline',
                              cursor: w.location ? 'pointer' : 'default',
                              background: isActive ? '#b8f5c8' : isHL ? '#fdf2b3' : 'transparent',
                              boxShadow: isActive
                                ? '3px 0 0 #b8f5c8, -3px 0 0 #b8f5c8'
                                : isHL
                                ? '3px 0 0 #fdf2b3, -3px 0 0 #fdf2b3'
                                : 'none',
                              borderRadius: 2,
                              margin: '0 1px',
                              transition: 'background .15s',
                              outline: isActive ? '1px solid #22C55E' : 'none',
                            }}
                          >
                            {isActive && <span style={{ fontSize: 9, verticalAlign: 'super', color: '#16a34a', marginLeft: 1 }}>⏸</span>}
                            {w.text}{' '}
                          </span>
                        );
                      })
                    ) : (() => {
                      // Fallback teks biasa dengan highlight via stripTashkil
                      const canHighlight = simakPageNum === resolvedQuestionPage
                        && soal.tipe !== 'Identifikasi Halaman'
                        && !!soal.jawaban_ref && !!simakText;
                      if (!canHighlight) return simakText;

                      const normPage  = stripTashkil(simakText);
                      const normJawab = stripTashkil(soal.jawaban_ref);
                      const matchIdx  = normPage.indexOf(normJawab);
                      const searchStr = matchIdx !== -1 ? normJawab : normJawab.split(' ').slice(0, 5).join(' ');
                      const searchIdx = matchIdx !== -1 ? matchIdx : normPage.indexOf(searchStr);
                      if (searchIdx === -1) return simakText;

                      const harakatRe = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/;
                      let normCount = 0, realStart = 0, realEnd = simakText.length, foundStart = false;
                      for (let ri = 0; ri < simakText.length; ri++) {
                        const ch = simakText[ri];
                        if (harakatRe.test(ch)) continue;
                        if (ch === ' ' && normCount > 0 && normPage[normCount - 1] === ' ') continue;
                        if (normCount === searchIdx && !foundStart) { realStart = ri; foundStart = true; }
                        if (normCount === searchIdx + searchStr.length) { realEnd = ri; break; }
                        normCount++;
                      }
                      return (
                        <>
                          {simakText.slice(0, realStart)}
                          <span style={{ background: '#fdf2b3', borderRadius: 3, boxShadow: '4px 0 0 #fdf2b3, -4px 0 0 #fdf2b3' }}>
                            {simakText.slice(realStart, realEnd)}
                          </span>
                          {simakText.slice(realEnd)}
                        </>
                      );
                    })()}
                  </p>
                )}
                
                {/* Warning when highlight fails */}
                {showJawaban && simakWords.length > 0 && (() => {
                  const canHighlight = simakPageNum === resolvedQuestionPage
                    && soal.tipe !== 'Identifikasi Halaman'
                    && !!soal.jawaban_ref;
                  if (!canHighlight) return null;
                  
                  const normJawab = stripTashkil(soal.jawaban_ref);
                  const jawabanWords = normJawab.split(/\s+/).filter(Boolean);
                  let found = false;
                  
                  for (let wi = 0; wi <= simakWords.length - jawabanWords.length; wi++) {
                    const match = jawabanWords.every((jw, ji) =>
                      stripTashkil(simakWords[wi + ji]?.plainText || '') === jw
                    );
                    if (match) { found = true; break; }
                  }
                  
                  if (!found) {
                    const shortWords = jawabanWords.slice(0, 6);
                    for (let wi = 0; wi <= simakWords.length - shortWords.length; wi++) {
                      const match = shortWords.every((jw, ji) =>
                        stripTashkil(simakWords[wi + ji]?.plainText || '') === jw
                      );
                      if (match) { found = true; break; }
                    }
                  }
                  
                  if (!found) {
                    return (
                      <div style={{
                        marginTop: 12,
                        padding: '8px 12px',
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        borderRadius: 4,
                        color: '#991b1b',
                        fontSize: 12,
                        textAlign: 'center'
                      }}>
                        ⚠️ Jawaban tidak ditemukan di halaman ini. Periksa console untuk detail.
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

const BankSoalPage: React.FC = () => {
  return (
    <>
      <style>
        {`
          @font-face {
              font-family: 'LPMQ IsepMisbah';
              src: url('/font/LPMQ IsepMisbah.ttf') format('truetype');
              font-weight: normal;
              font-style: normal;
              font-display: swap;
          }
          .qword {
              cursor: pointer;
              border-radius: 4px;
              padding: 1px 2px;
              transition: background .15s, color .15s;
              display: inline;
          }
          .qword:hover {
              background: rgba(201, 168, 76, 0.18);
          }
          .qword.active {
              background: #d4af37 !important;
              color: #fff !important;
              border-radius: 5px;
              box-shadow: 0 2px 8px rgba(212,175,55,0.35);
          }
          @keyframes fadeInSlide {
              from {
                  opacity: 0;
                  transform: translateY(-10px);
              }
              to {
                  opacity: 1;
                  transform: translateY(0);
              }
          }
        `}
      </style>
      <BankSoalContent />
    </>
  );
};

const toArabicNumerals = (num: number): string => {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((d) => {
      const digit = parseInt(d);
      return isNaN(digit) ? d : arabicDigits[digit];
    })
    .join('');
};

const getResolvedQuestionPage = (soal: SoalGenerated): number => {
  if (soal.halaman && soal.halaman > 0) return soal.halaman;
  if (typeof soal.source_id === 'string') {
    const m = soal.source_id.match(/^mushaf_(\d+)_/);
    if (m) return Number(m[1]);
  }
  return 1;
};

const BankSoalContent: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, role, displayName } = useAuth();
  const canManageQuestionBank = role === 'admin' || role === 'super_admin' || role === 'guru_tahfidz';
  const [view, setView] = useState<ViewTab>('generator');
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [hasStartedExamFlow, setHasStartedExamFlow] = useState<boolean>(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [bankSoal, setBankSoal] = useState<BankSoalItem[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [selectedJuz, setSelectedJuz] = useState<number>(1);
  const [isMultiJuzMode, setIsMultiJuzMode] = useState(false);
  const [selectedJuzList, setSelectedJuzList] = useState<number[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'juz' | 'surah'>('juz');
  const [currentEditingJuz, setCurrentEditingJuz] = useState<number | null>(null);
  const [multiJuzQueue, setMultiJuzQueue] = useState<number[]>([]);
  const [currentJuzChain, setCurrentJuzChain] = useState<number[]>([]);
  const [juzPackageMapping, setJuzPackageMapping] = useState<Record<number, number>>({});
  const [selectedPackage, setSelectedPackage] = useState<number>(1);
  const [showPackageOverride, setShowPackageOverride] = useState<boolean>(false);
  const [santriName, setSantriName] = useState('');
  const [selectedExamType, setSelectedExamType] = useState<string>('');
  const [generatedSoal, setGeneratedSoal] = useState<SoalGenerated[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [lockTime, setLockTime] = useState<Date | null>(null);
  const [currentSesiId, setCurrentSesiId] = useState<string | null>(null);
  const [questionErrors, setQuestionErrors] = useState<Record<string, { kr: number; ks: number; kb: number }>>({});
  const [showJawaban, setShowJawaban] = useState<Record<string, boolean>>({});
  const [showTajwidModal, setShowTajwidModal] = useState(false);
  const [tajwidAssessments, setTajwidAssessments] = useState<Record<string, string>>({});
  const [tajwidNotes, setTajwidNotes] = useState('');
  const [sessionHistory, setSessionHistory] = useState<SesiUjian[]>([]);
  
  // State for Simak page number (lifted from SoalCard)
  const [simakPageNum, setSimakPageNum] = useState<number>(1);
  const [isSimakFullscreen, setIsSimakFullscreen] = useState<boolean>(false);
  
  const isStepUnlocked = (s: number) => {
    if (s === 1) return true;
    if (s === 2) return !!selectedStudent;
    if (s === 3) return !!selectedStudent && !!selectedExamType;
    return false;
  };

  const [timer, setTimer] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef<number>();
  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const [alerted30Min, setAlerted30Min] = useState(false);
  const [alerted45Min, setAlerted45Min] = useState(false);
  const [reciters, setReciters] = useState<any[]>([]);
  const [selectedReciter, setSelectedReciter] = useState<number>(7); // Default: Alafasy
  const [segmentsCache, setSegmentsCache] = useState<Record<string, any[]>>({});

  const [newAyat, setNewAyat] = useState<Partial<BankSoalItem>>({ level: 'mudah' });
  const [addLoading, setAddLoading] = useState(false);
  const [addSuccess, setAddSuccess] = useState(false);

  // ── State Auto-Seed ──────────────────────────────────────────────────────
  const [seedJuzList, setSeedJuzList] = useState<number[]>([]);
  const [seedMode, setSeedMode] = useState<'juz' | 'all'>('juz');
  const [seedLoading, setSeedLoading] = useState(false);
  const [seedProgress, setSeedProgress] = useState<{ current: number; total: number; label: string } | null>(null);
  const [seedResult, setSeedResult] = useState<{ added: number; skipped: number; errors: number } | null>(null);
  const [seedOverwrite, setSeedOverwrite] = useState(false);

  const [bankFilterJuz, setBankFilterJuz] = useState<string>('all');
  const [bankSearch, setBankSearch] = useState('');

  // ── Anti-Manipulasi: Rekomendasi Paket ──────────────────────────────────
  const [recommendedPackage, setRecommendedPackage] = useState<number | null>(null);
  const [packageWarning, setPackageWarning] = useState<string>('');

  // Fungsi untuk menghitung rekomendasi paket berdasarkan riwayat santri
  const calculateRecommendedPackage = useCallback((santriId: string): { package: number; reason: string } => {
    const santriHistory = sessionHistory.filter(s => s.santri_id === santriId && s.status === 'selesai');
    
    if (santriHistory.length === 0) {
      return { package: 1, reason: 'Belum ada riwayat ujian (santri baru)' };
    }

    // Hitung statistik
    const totalUjian = santriHistory.length;
    const rataRataKeseluruhan = santriHistory.reduce((sum, s) => sum + (s.rata_rata || 0), 0) / totalUjian;
    const jumlahLulus = santriHistory.filter(s => s.keterangan === 'lulus').length;
    const persenLulus = (jumlahLulus / totalUjian) * 100;
    
    // Hitung paket terakhir yang digunakan
    const paketTerakhir = santriHistory.sort((a, b) => 
      new Date(b.locked_at).getTime() - new Date(a.locked_at).getTime()
    )[0]?.paket || 1;

    // Logika rekomendasi
    if (totalUjian < 3) {
      return { package: 1, reason: `Ujian baru (${totalUjian}x) - gunakan Paket 1 untuk baseline` };
    }

    if (rataRataKeseluruhan >= 90 && persenLulus >= 80) {
      // Santri sangat baik → naik level atau tetap di level tinggi
      if (paketTerakhir < 3) {
        return { package: paketTerakhir + 1, reason: `Performa sangat baik (rata-rata ${rataRataKeseluruhan.toFixed(1)}, ${persenLulus.toFixed(0)}% lulus) - naik ke Paket ${paketTerakhir + 1}` };
      }
      return { package: 3, reason: `Performa sangat baik (rata-rata ${rataRataKeseluruhan.toFixed(1)}) - pertahankan Paket 3` };
    }

    if (rataRataKeseluruhan >= 86 && persenLulus >= 70) {
      // Santri baik → tetap di level atau naik bertahap
      if (paketTerakhir === 1) {
        return { package: 2, reason: `Performa baik (rata-rata ${rataRataKeseluruhan.toFixed(1)}) - naik ke Paket 2` };
      }
      return { package: paketTerakhir, reason: `Performa baik (rata-rata ${rataRataKeseluruhan.toFixed(1)}) - pertahankan Paket ${paketTerakhir}` };
    }

    if (rataRataKeseluruhan < 86 || persenLulus < 50) {
      // Santri perlu perbaikan → turun level atau tetap di level rendah
      if (paketTerakhir > 1) {
        return { package: paketTerakhir - 1, reason: `Perlu perbaikan (rata-rata ${rataRataKeseluruhan.toFixed(1)}, ${persenLulus.toFixed(0)}% lulus) - turun ke Paket ${paketTerakhir - 1}` };
      }
      return { package: 1, reason: `Perlu perbaikan (rata-rata ${rataRataKeseluruhan.toFixed(1)}) - pertahankan Paket 1 untuk penguatan` };
    }

    // Default: tetap di paket terakhir
    return { package: paketTerakhir, reason: `Performa stabil - pertahankan Paket ${paketTerakhir}` };
  }, [sessionHistory]);

  // Sync simakPageNum to active question page
  useEffect(() => {
    if (Array.isArray(generatedSoal) && generatedSoal[currentQuestionIndex]) {
      const q = generatedSoal[currentQuestionIndex];
      const pageNum = getResolvedQuestionPage(q);
      setSimakPageNum(pageNum);
    }
  }, [currentQuestionIndex, generatedSoal]);

  // Update rekomendasi saat santri dipilih
  useEffect(() => {
    if (selectedStudent && currentStep === 3) {
      const recommendation = calculateRecommendedPackage(selectedStudent.id);
      setRecommendedPackage(recommendation.package);
      
      // Set warning jika paket yang dipilih tidak sesuai rekomendasi
      if (selectedPackage !== recommendation.package) {
        const diff = Math.abs(selectedPackage - recommendation.package);
        if (selectedPackage < recommendation.package) {
          setPackageWarning(`⚠️ PERHATIAN: Paket ${selectedPackage} lebih mudah dari rekomendasi sistem (Paket ${recommendation.package}). ${recommendation.reason}`);
        } else if (diff === 1) {
          setPackageWarning(`⚠️ PERHATIAN: Paket ${selectedPackage} lebih sulit dari rekomendasi sistem (Paket ${recommendation.package}). ${recommendation.reason}`);
        } else {
          setPackageWarning(`🚨 PERINGATAN KERAS: Paket ${selectedPackage} jauh lebih sulit dari rekomendasi sistem (Paket ${recommendation.package}). ${recommendation.reason}`);
        }
      } else {
        setPackageWarning('');
      }
    }
  }, [selectedStudent, selectedPackage, currentStep, calculateRecommendedPackage]);

  // ── Pemilihan Kategori Soal ──────────────────────────────────────────────
  // Soal 1-3: WAJIB (auto aktif, tidak bisa dimatikan)
  // Soal 4-5: OPSIONAL (bisa dipilih)
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<Record<string, boolean>>({
    [TIPE.SAMBUNG]: true,   // WAJIB - tidak bisa diubah
    [TIPE.POTONGAN]: true,  // WAJIB - tidak bisa diubah
    [TIPE.MUNDUR]: false,   // OPSIONAL
    [TIPE.HALAMAN]: false,  // OPSIONAL
  });

  // ── Form Tambah Ayat Logic ───────────────────────────────────────────────
  const [availableAyats, setAvailableAyats] = useState<{ nomor: number; text: string }[]>([]);
  const [loadingAyats, setLoadingAyats] = useState(false);

  useEffect(() => {
    const fetchReciters = async () => {
      try {
        const res = await fetch('https://api.quran.com/api/v4/resources/recitations?language=id');
        const data = await res.json();
        
        // Tambahkan Ayman Swed secara manual (tidak ada di API)
        const customReciters = [
          {
            id: 999, // ID custom untuk Ayman Swed
            reciter_name: 'Ayman Ruysdi (Ayman Swed)',
            style: null,
            translated_name: { name: 'Ayman Ruysdi' }
          }
        ];
        
        // Gabungkan dengan reciters dari API
        setReciters([...customReciters, ...(data.recitations || [])]);
      } catch (err) {
        console.error("Failed to load reciters:", err);
        // Fallback: hanya Ayman Swed jika API gagal
        setReciters([
          {
            id: 999,
            reciter_name: 'Ayman Ruysdi (Ayman Swed)',
            style: null
          }
        ]);
      }
    };
    fetchReciters();
  }, []);

  useEffect(() => {
    const loadAyats = async () => {
      if (view === 'tambah' && newAyat.halaman && newAyat.nomor_surah) {
        setLoadingAyats(true);
        try {
          const pageStr = String(newAyat.halaman).padStart(3, '0');
          const response = await fetch(`/mushaf/page-${pageStr}.json`);
          if (!response.ok) throw new Error('File tidak ditemukan');
          const pageData = await response.json();
          
          // Struktur data baru: pageData.lines[] -> words[] -> location (surah:ayah:word)
          const verseMap: Record<number, string[]> = {};
          
          if (pageData.lines) {
            pageData.lines.forEach((line: any) => {
              if (line.words) {
                line.words.forEach((w: any) => {
                  const [s, a] = w.location.split(':').map(Number);
                  if (s === newAyat.nomor_surah) {
                    if (!verseMap[a]) verseMap[a] = [];
                    // Hindari duplikasi kata jika line overlapping
                    const wordText = w.word.replace(/[0-9]/g, '').trim(); // bersihkan nomor ayat dari teks jika ada
                    if (wordText) verseMap[a].push(wordText);
                  }
                });
              }
            });
          }

          const filtered = Object.entries(verseMap).map(([no, words]) => ({
            nomor: Number(no),
            text: words.join(' ')
          })).sort((a, b) => a.nomor - b.nomor);
          
          setAvailableAyats(filtered);
        } catch (err) {
          console.error('Gagal memuat data ayat halaman:', err);
          setAvailableAyats([{ nomor: 1, text: '' }]); 
        } finally {
          setLoadingAyats(false);
        }
      } else {
        setAvailableAyats([]);
      }
    };
    loadAyats();
  }, [view, newAyat.halaman, newAyat.nomor_surah]);

  useEffect(() => {
    if (!canManageQuestionBank && view === 'tambah') {
      setView('generator');
    }
    if (!canManageQuestionBank && view === 'seed') {
      setView('generator');
    }
  }, [canManageQuestionBank, view]);

  const exportToPDF = (sesi: SesiUjian) => {
    const doc = new jsPDF();
    const timestamp = new Date(sesi.generated_at).toLocaleString('id-ID');
    
    doc.setFontSize(18);
    doc.text('HASIL UJIAN TAHFIZH', 105, 20, { align: 'center' });
    doc.setFontSize(14);
    doc.text('PONPES IC AT TAUHID', 105, 28, { align: 'center' });
    
    doc.setLineWidth(0.5);
    doc.line(20, 35, 190, 35);
    
    doc.setFontSize(11);
    doc.text(`Nama Santri  : ${sesi.santri_name}`, 20, 45);
    doc.text(`Jenis Ujian  : ${sesi.tipe_ujian || 'Pekanan'}`, 20, 52);
    doc.text(`Juz / Paket  : Juz ${sesi.juz} / Paket ${sesi.paket || '-'}`, 20, 59);
    doc.text(`Waktu Ujian  : ${timestamp}`, 20, 66);
    
    const rataRata = sesi.rata_rata || 0;
    doc.setFontSize(14);
    doc.setTextColor(rataRata >= 75 ? 34 : 239, rataRata >= 75 ? 197 : 68, rataRata >= 75 ? 94 : 68);
    doc.text(`SKOR RATA-RATA: ${rataRata}`, 190, 45, { align: 'right' });
    doc.text(`STATUS: ${sesi.keterangan?.toUpperCase() || 'SELESAI'}`, 190, 55, { align: 'right' });
    
    doc.setTextColor(0, 0, 0);
    
    const tableData = (sesi.soal || []).map((s, i) => [
      i + 1,
      s.tipe,
      s.info,
      s.skor ?? '-'
    ]);
    
    // 1. Tabel Hafalan
    (doc as any).autoTable({
      startY: 75,
      head: [['No', 'Tipe Soal', 'Referensi', 'Skor']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillStyle: [13, 21, 38], textColor: [201, 168, 76] },
      styles: { fontSize: 10, cellPadding: 5 }
    });
    
    let lastY = (doc as any).lastAutoTable.finalY + 15;

    // 2. Rincian Tajwid (Jika ada)
    if (sesi.tajwid && sesi.tajwid.assessments) {
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('RINCIAN PENILAIAN TAJWID', 20, lastY);
      
      const tajwidData = [
        ['Mad (المد)', sesi.tajwid.assessments.mad || '-'],
        ['Idghom (الإدغام)', sesi.tajwid.assessments.idghom || '-'],
        ['Izhar (الإظهار)', sesi.tajwid.assessments.izhar || '-'],
        ['Ikhfa (الإخفاء)', sesi.tajwid.assessments.ikhfa || '-'],
        ['Iqlab (الإقلاب)', sesi.tajwid.assessments.iqlab || '-'],
        ['Qolqolah (القلقلة)', sesi.tajwid.assessments.qolqolah || '-'],
        ['Makhraj (مخرج الحروف)', sesi.tajwid.assessments.makhraj || '-'],
        ['Sifat (صفة الحروف)', sesi.tajwid.assessments.sifat || '-'],
      ];

      (doc as any).autoTable({
        startY: lastY + 5,
        body: tajwidData,
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 2 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } }
      });
      
      lastY = (doc as any).lastAutoTable.finalY + 15;
    }

    // 3. Catatan Penguji
    if (sesi.catatan) {
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('CATATAN PENGUJI:', 20, lastY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const splitNotes = doc.splitTextToSize(sesi.catatan, 170);
      doc.text(splitNotes, 20, lastY + 7);
      lastY += (splitNotes.length * 5) + 15;
    }

    const finalY = Math.min(270, lastY + 10);
    doc.setFontSize(11);
    doc.text('Penguji,', 150, finalY);
    doc.text('____________________', 150, finalY + 25);
    
    doc.save(`Hasil_Ujian_${sesi.santri_name}_Juz${sesi.juz}.pdf`);
  };

  const [searchSantri, setSearchSantri] = useState('');
  const [filterLembagaSantri, setFilterLembagaSantri] = useState<string>('SDITA');
  const [filterGuruHalaqah, setFilterGuruHalaqah] = useState<string>('all');

  useEffect(() => {
    const bankRef = ref(db, 'bank_soal_quran');
    const unsub = onValue(bankRef, snap => {
      if (snap.exists()) {
        const raw = snap.val() as Record<string, Omit<BankSoalItem, 'id'>>;
        const items: BankSoalItem[] = Object.entries(raw).map(([key, val]) => ({ ...val, id: key }));
        setBankSoal(items);
      } else {
        setBankSoal([]);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // Load students data once on mount (not dependent on view/step)
  useEffect(() => {
    setLoadingStudents(true);
    const studentsRef = ref(db, 'students');
    const unsub = onValue(studentsRef, snap => {
      if (snap.exists()) {
        const raw = snap.val() as Record<string, Student>;
        const items: Student[] = Object.entries(raw)
          .filter(([_, val]) => val && typeof val === 'object' && isStudentActive(val))
          .map(([key, val]) => {
            const canonicalLembaga = formatInstitution(val.lembaga || val.tingkat || val.institution || '');
            return {
              ...val,
              id: key,
              nama: val.nama || val.Nama || '',
              tingkat: canonicalLembaga,
              lembaga: canonicalLembaga,
              institution: canonicalLembaga,
              id_santri: val.id_santri || val.nis || val.nisn || key,
              kelas: val.kelas || '',
              gender: val.gender || val.jenisKelamin || val.JK || '',
              guruHalaqah: val.guruHalaqah || val.musyrif || val['Guru Halaqah'] || '',
              namaHalaqah: val.namaHalaqah || val.halaqah || '',
            };
          });
        setStudents(items);
      } else {
        setStudents([]);
      }
      setLoadingStudents(false);
    });
    return () => unsub();
  }, []); // Load once on mount, then listen to real-time updates

  useEffect(() => {
    const sesiRef = ref(db, 'sesi_ujian');
    const unsub = onValue(sesiRef, snap => {
      if (snap.exists()) {
        const raw = snap.val() as Record<string, Omit<SesiUjian, 'id'>>;
        const items: SesiUjian[] = Object.entries(raw)
          .map(([key, val]) => ({ ...val, id: key }))
          .filter(item => !item.deleted) // Filter out soft deleted items
          .sort((a, b) => new Date(b.generated_at).getTime() - new Date(a.generated_at).getTime());
        setSessionHistory(items);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (timerRunning && !isTimerPaused) {
      timerRef.current = window.setInterval(() => {
        setTimer(t => t + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [timerRunning, isTimerPaused]);

  useEffect(() => {
    if (timerRunning) {
      if (timer >= 2700 && !alerted45Min) {
        setAlerted45Min(true);
        setTimeout(() => alert("🚨 Perhatian! Waktu ujian sudah mencapai 45 menit."), 10);
      } else if (timer >= 1800 && !alerted30Min) {
        setAlerted30Min(true);
        setTimeout(() => alert("💡 Perhatian! Waktu ujian sudah mencapai 30 menit."), 10);
      }
    }
  }, [timer, timerRunning, alerted30Min, alerted45Min]);

  const handleGenerate = useCallback(async (options?: { forceRegenerate?: boolean; juzOverride?: number }) => {
    if (isLocked && !options?.forceRegenerate) return;
    if (isLocked && options?.forceRegenerate && currentSesiId) {
      await update(ref(db, `sesi_ujian/${currentSesiId}`), {
        status: 'selesai',
        catatan: 'Digenerate ulang sebelum sesi selesai.',
        selesai_at: nowISO(),
        durasi_detik: timer,
      });
    }

    setLoading(true); // Show loading while fetching from Mushaf
    
    let activeJuz = options?.juzOverride ?? selectedJuz;

    // Inisialisasi antrean Ujian Multi-Juz
    if (isMultiJuzMode && !options?.juzOverride) {
      if (selectedJuzList.length === 0) {
        setLoading(false);
        alert('Pilih minimal satu Juz untuk ujian multi-Juz.');
        return;
      }
      const initialQueue = [...selectedJuzList];
      const firstJuz = initialQueue[0];
      setMultiJuzQueue(initialQueue.slice(1));
      setCurrentJuzChain(initialQueue);
      setSelectedJuz(firstJuz);
      activeJuz = firstJuz;
    }
    
    const activePackage = isMultiJuzMode ? (juzPackageMapping[activeJuz] || selectedPackage) : selectedPackage;

    let pool = bankSoal.filter(s => s.juz === activeJuz);
    
    // Auto-enrich pool from Mushaf if needed
    if (pool.length < 10) {
      console.log(`📚 Pool for Juz ${activeJuz} is small (${pool.length}). Enriching from Mushaf...`);
      try {
        const mushafVerses = await fetchJuzVersesFromMushaf(activeJuz);
        pool = [...pool, ...mushafVerses];
      } catch (err) {
        console.error('Failed to fetch from Mushaf:', err);
      }
    }

    // 🚫 Exclude Al-Fatihah from Juz 1 pool — tidak perlu diuji
    if (activeJuz === 1) {
      pool = pool.filter(s => s.nomor_surah !== 1);
    }

    if (pool.length < 4) {
      setLoading(false);
      alert(`Bank soal Juz ${activeJuz} belum cukup. Minimal 4 ayat diperlukan.`);
      return;
    }

    const levelCounts = countLevelDistribution(pool);
    const minRequirement = getPackageMinLevelRequirement(activePackage);
    const requirementNotMet = (['mudah', 'sedang', 'sulit'] as const).some(
      (level) => levelCounts[level] < minRequirement[level]
    );
    if (requirementNotMet) {
      setLoading(false);
      alert(
        `Komposisi level belum memenuhi syarat Paket ${activePackage}.\n` +
        `Tersedia: Mudah ${levelCounts.mudah}, Sedang ${levelCounts.sedang}, Sulit ${levelCounts.sulit}.\n` +
        `Minimal Paket ${activePackage}: Mudah ${minRequirement.mudah}, Sedang ${minRequirement.sedang}, Sulit ${minRequirement.sulit}.`
      );
      return;
    }

    const globalRecent = sessionHistory
      .slice(0, 5)
      .flatMap(s => (s.soal ?? []).map(q => q.source_id));

    const studentRecent = selectedStudent 
      ? sessionHistory
          .filter(s => s.santri_id === selectedStudent.id)
          .slice(0, 3)
          .flatMap(s => (s.soal ?? []).map(q => q.source_id))
      : [];

    const currentSessionUsed = generatedSoal.map(q => q.source_id);
    const smartUsedIds = [...new Set([...globalRecent, ...studentRecent, ...currentSessionUsed])];
    
    let finalSoal = await generateSoal(pool, smartUsedIds, activePackage, selectedQuestionTypes);
    
    if (finalSoal.length === 0) {
      finalSoal = await generateSoal(pool, [], activePackage, selectedQuestionTypes);
    }

    if (finalSoal.length === 0) {
      setLoading(false);
      alert('Gagal generate soal. Periksa data bank soal.');
      return;
    }

    const now = nowISO();
    
    // Audit Log: Catat pemilihan paket dan rekomendasi sistem
    const recommendation = selectedStudent ? calculateRecommendedPackage(selectedStudent.id) : null;
    const auditLog = {
      timestamp: now,
      santri_id: selectedStudent?.id || null,
      santri_name: selectedStudent?.nama || santriName || 'Tidak dicatat',
      juz: activeJuz,
      paket_dipilih: activePackage,
      paket_rekomendasi: recommendation?.package || null,
      alasan_rekomendasi: recommendation?.reason || null,
      sesuai_rekomendasi: activePackage === recommendation?.package,
      warning: packageWarning || null,
    };
    
    const sesiData: Omit<SesiUjian, 'id'> = {
      juz: activeJuz,
      santri_id: selectedStudent?.id || null,
      santri_name: selectedStudent?.nama || santriName || 'Tidak dicatat',
      tipe_ujian: selectedExamType || 'Pekanan',
      paket: activePackage,
      generated_at: now,
      locked_at: now,
      status: 'aktif',
      soal: finalSoal,
      audit_log: auditLog, // Simpan audit log
    };

    const sesiRef = ref(db, 'sesi_ujian');
    const newSesiRef = push(sesiRef);
    await set(newSesiRef, sesiData);
    const newSesiId = newSesiRef.key!;

    setCurrentSesiId(newSesiId);
    setGeneratedSoal(finalSoal);
    setIsLocked(true);
    setLockTime(new Date());
    setQuestionErrors({}); // Reset errors
    setShowJawaban({});
    setTimer(0);
    setTimerRunning(true);
    setLoading(false);
    setCurrentQuestionIndex(0);
  }, [isLocked, bankSoal, selectedJuz, sessionHistory, selectedStudent, santriName, selectedExamType, selectedPackage, currentSesiId, timer, generatedSoal, isMultiJuzMode, selectedJuzList, juzPackageMapping]);

  const handleRegenerate = useCallback(async () => {
    const ok = window.confirm('Generate ulang akan menutup sesi aktif saat ini. Lanjutkan?');
    if (!ok) return;
    await handleGenerate({ forceRegenerate: true });
  }, [handleGenerate]);

  const handleSelesai = useCallback(async () => {
    if (!currentSesiId) return;
    setShowTajwidModal(true); // Tampilkan modal tajwid dulu seperti sipelta
  }, [currentSesiId]);

  const finalizeExam = useCallback(async () => {
    if (!currentSesiId) return;

    // Hitung skor per soal berdasarkan KR-KS-KB
    const updatedSoal = generatedSoal.map(s => {
      const err = questionErrors[s.id] || { kr: 0, ks: 0, kb: 0 };
      const maxScore = s.maxScore || 20; // Fallback untuk soal lama
      const score = Math.max(0, maxScore - (err.kr * 1) - (err.ks * 2) - (err.kb * 3));
      return { ...s, skor: score, kr: err.kr, ks: err.ks, kb: err.kb };
    });

    const totalSkorHafalan = updatedSoal.reduce((s, q) => s + (q.skor || 0), 0);
    const maxSkorTotal = updatedSoal.reduce((s, q) => s + (q.maxScore || 20), 0); // Total maksimal
    const rataRataHafalan = maxSkorTotal > 0 ? Math.round((totalSkorHafalan / maxSkorTotal) * 100) : 0; // Konversi ke skala 100
    
    // Bobot Nilai per Predikat (Total 100 dari 8 kategori)
    const weights: Record<string, number> = { 'Sangat Baik': 12.5, 'Baik': 10, 'Cukup': 7.5, 'Kurang': 5 };
    const categories = ['mad', 'idghom', 'izhar', 'ikhfa', 'iqlab', 'qolqolah', 'makhraj', 'sifat'];
    
    let totalTajwid = 0;
    categories.forEach(cat => {
      const pred = tajwidAssessments[cat] || 'Sangat Baik';
      totalTajwid += weights[pred];
    });

    const rataRataTotal = Math.round((rataRataHafalan + totalTajwid) / 2);
    const keterangan: SesiUjian['keterangan'] =
      rataRataTotal >= 86 ? 'lulus' : 'tidak_lulus';

    await update(ref(db, `sesi_ujian/${currentSesiId}`), {
      status: 'selesai',
      soal: updatedSoal,
      total_skor: totalSkorHafalan,
      rata_rata: rataRataTotal,
      tajwid: { assessments: tajwidAssessments, total: totalTajwid },
      catatan: tajwidNotes,
      keterangan,
      selesai_at: nowISO(),
      durasi_detik: timer,
    });

    if (multiJuzQueue.length > 0) {
      // Masih ada antrean Juz berikutnya
      const nextJuz = multiJuzQueue[0];
      setMultiJuzQueue(prev => prev.slice(1));
      setSelectedJuz(nextJuz);
      
      setShowTajwidModal(false);
      setTimer(0);
      setIsTimerPaused(false);
      setAlerted30Min(false);
      setAlerted45Min(false);
      
      alert(`✓ Ujian Juz ${selectedJuz} Selesai!\nNilai Hafalan: ${rataRataHafalan}\nNilai Tajwid: ${totalTajwid}\nTotal Akhir: ${rataRataTotal} (${keterangan.toUpperCase()})\n\nSelanjutnya: Memulai ujian untuk Juz ${nextJuz}...`);
      
      setTimeout(() => {
        handleGenerate({ juzOverride: nextJuz, forceRegenerate: true });
      }, 100);
    } else {
      // Ujian selesai sepenuhnya
      setTimerRunning(false);
      setIsTimerPaused(false);
      setAlerted30Min(false);
      setAlerted45Min(false);
      setIsLocked(false); // Lepas kunci agar banner merah hilang
      setShowTajwidModal(false);
      setMultiJuzQueue([]);
      setCurrentJuzChain([]);
      
      const titleMessage = isMultiJuzMode ? 'Semua Sesi Ujian Multi-Juz Selesai!' : 'Ujian Selesai!';
      alert(`${titleMessage}\nNilai Hafalan: ${rataRataHafalan}\nNilai Tajwid: ${totalTajwid}\nTotal Akhir: ${rataRataTotal} (${keterangan.toUpperCase()})`);
    }
  }, [currentSesiId, questionErrors, generatedSoal, timer, tajwidAssessments, tajwidNotes, selectedJuz, multiJuzQueue, handleGenerate, isMultiJuzMode]);

  const handleSesiBaru = () => {
    setGeneratedSoal([]); // Reset to empty array
    setIsLocked(false);
    setHasStartedExamFlow(false);
    setLockTime(null);
    setCurrentSesiId(null);
    setQuestionErrors({});
    setShowJawaban({});
    setTimerRunning(false);
    setIsTimerPaused(false);
    setAlerted30Min(false);
    setAlerted45Min(false);
    setTimer(0);
    setSantriName('');
    setSelectedStudent(null);
    setSelectedExamType('');
    setCurrentStep(1);
    setCurrentQuestionIndex(0);
    setMultiJuzQueue([]);
    setCurrentJuzChain([]);
    setSelectedJuzList([]);
    setJuzPackageMapping({});
    setIsMultiJuzMode(false);
    setCurrentEditingJuz(null);
    setActiveSubTab('juz');
  };

  const handleJuzTabClick = (juzNum: number) => {
    if (isLocked) return;
    
    // Toggle Juz selection in selectedJuzList
    setSelectedJuzList(prev => {
      let nextList: number[];
      if (prev.includes(juzNum)) {
        nextList = prev.filter(x => x !== juzNum);
        // If we deselect the current editing juz, reset it
        if (currentEditingJuz === juzNum) {
          setCurrentEditingJuz(nextList.length > 0 ? nextList[nextList.length - 1] : null);
        }
      } else {
        nextList = [...prev, juzNum].sort((a, b) => a - b);
        setCurrentEditingJuz(juzNum);
      }
      
      // Auto-set multi juz mode based on list length
      const isMulti = nextList.length > 1;
      setIsMultiJuzMode(isMulti);
      if (nextList.length === 1) {
        setSelectedJuz(nextList[0]);
      }
      
      return nextList;
    });
  };

  const handleSelectPackage = (pkgNum: number) => {
    if (isLocked) return;
    setSelectedPackage(pkgNum);
    if (currentEditingJuz !== null) {
      setJuzPackageMapping(prev => ({
        ...prev,
        [currentEditingJuz]: pkgNum
      }));
    }
  };

  // Delete session from history (Admin only) - SOFT DELETE
  const handleDeleteHistory = async (sessionId: string, sessionName: string) => {
    if (!canManageQuestionBank) {
      alert('⚠️ Hanya admin yang dapat menghapus riwayat ujian!');
      return;
    }

    const confirmed = window.confirm(
      `🗑️ Hapus Riwayat Ujian?\n\n` +
      `Santri: ${sessionName}\n` +
      `ID: ${sessionId}\n\n` +
      `Data akan dipindahkan ke Arsip dan dapat di-restore. Lanjutkan?`
    );

    if (!confirmed) return;

    try {
      const sessionRef = ref(db, `sesi_ujian/${sessionId}`);
      await update(sessionRef, {
        deleted: true,
        deleted_at: nowISO(),
        deleted_by: currentUser?.uid || 'unknown'
      });
      alert('✅ Riwayat ujian berhasil dipindahkan ke Arsip!');
    } catch (error) {
      console.error('Error deleting session:', error);
      alert('❌ Gagal menghapus riwayat ujian. Silakan coba lagi.');
    }
  };

  const examTypes = [
    { type: 'Pekanan', icon: '📅', desc: 'Evaluasi rutin tiap pekan' },
    { type: 'Kenaikan Juz', icon: '📈', desc: 'Penilaian kelayakan naik juz' },
    { type: 'PTS 1', icon: '📖', desc: 'Penilaian Tengah Semester 1' },
    { type: 'PAS 1', icon: '🎓', desc: 'Penilaian Akhir Semester 1' },
    { type: 'PTS 2', icon: '📖', desc: 'Penilaian Tengah Semester 2' },
    { type: 'PAS 2', icon: '🎓', desc: 'Penilaian Akhir Semester 2' },
    { type: 'Akhir', icon: '🏆', desc: 'Ujian akhir program/tingkat' },
    { type: 'Surat Pilihan', icon: '📝', desc: 'Ujian surat khusus' },
    { type: 'Juz Pilihan', icon: '👆', desc: 'Ujian juz bebas/fleksibel' },
  ];

  const handleTambahAyat = useCallback(async () => {
    if (!canManageQuestionBank) {
      alert('Anda tidak memiliki hak untuk menambah soal. Hubungi admin atau guru tahfidz.');
      return;
    }
    const required: (keyof BankSoalItem)[] = ['juz', 'surah', 'nomor_surah', 'nomor_ayat', 'halaman', 'teks_ayat', 'potongan_tengah'];
    for (const k of required) {
      if (!newAyat[k] && newAyat[k] !== 0) {
        alert(`Field "${k}" wajib diisi.`);
        return;
      }
    }
    setAddLoading(true);
    const bankRef = ref(db, 'bank_soal_quran');
    await push(bankRef, { ...newAyat, created_at: nowISO() });
    setNewAyat({ level: 'mudah' });
    setAddLoading(false);
    setAddSuccess(true);
    setTimeout(() => setAddSuccess(false), 2500);
  }, [newAyat, canManageQuestionBank]);

  // ── Auto-Seed: Fetch dari quran.com API lalu push ke Firebase ────────────
  const handleAutoSeed = useCallback(async () => {
    if (!canManageQuestionBank) {
      alert('Anda tidak memiliki hak untuk mengelola bank soal.');
      return;
    }

    const targetJuzList = seedMode === 'all'
      ? Array.from({ length: 30 }, (_, i) => i + 1)
      : seedJuzList;

    if (targetJuzList.length === 0) {
      alert('Pilih minimal satu Juz terlebih dahulu.');
      return;
    }

    const confirmed = window.confirm(
      `Akan mengambil data dari API quran.com untuk ${targetJuzList.length} Juz.\n` +
      `Mode: ${seedOverwrite ? 'Timpa semua (overwrite)' : 'Lewati yang sudah ada (skip duplikat)'}.\n\n` +
      `Proses ini mungkin memakan waktu beberapa menit. Lanjutkan?`
    );
    if (!confirmed) return;

    setSeedLoading(true);
    setSeedResult(null);
    let totalAdded = 0;
    let totalSkipped = 0;
    let totalErrors = 0;

    // Ambil semua key yang sudah ada di Firebase untuk deteksi duplikat
    const existingKeys = new Set<string>();
    if (!seedOverwrite) {
      bankSoal.forEach(item => {
        existingKeys.add(`${item.nomor_surah}:${item.nomor_ayat}`);
      });
    }

    const bankRef = ref(db, 'bank_soal_quran');

    for (let juzIdx = 0; juzIdx < targetJuzList.length; juzIdx++) {
      const juzNum = targetJuzList[juzIdx];
      const mapping = JUZ_MAPPING.find(m => m.juz === juzNum);
      if (!mapping) continue;

      setSeedProgress({
        current: juzIdx + 1,
        total: targetJuzList.length,
        label: `Memproses Juz ${juzNum}...`
      });

      try {
        // Fetch semua ayat dalam juz ini dari quran.com API
        const res = await fetch(
          `https://api.quran.com/api/v4/verses/by_juz/${juzNum}` +
          `?language=id&words=false&translations=33` +
          `&fields=text_uthmani,verse_number,verse_key,chapter_id,page_number` +
          `&per_page=300`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const verses: any[] = data.verses || [];

        setSeedProgress({
          current: juzIdx + 1,
          total: targetJuzList.length,
          label: `Juz ${juzNum}: menyimpan ${verses.length} ayat...`
        });

        // Push ke Firebase dalam batch kecil (10 per batch) agar tidak timeout
        const BATCH = 10;
        for (let i = 0; i < verses.length; i += BATCH) {
          const batch = verses.slice(i, i + BATCH);
          const pushPromises = batch.map(async (v: any) => {
            const surahNum = v.chapter_id || parseInt(v.verse_key.split(':')[0]);
            const ayatNum = v.verse_number;
            const key = `${surahNum}:${ayatNum}`;

            // Skip duplikat jika mode skip
            if (!seedOverwrite && existingKeys.has(key)) {
              totalSkipped++;
              return;
            }

            const teks = v.text_uthmani || '';
            const words = teks.trim().split(/\s+/).filter(Boolean);
            // Potongan tengah: ambil kata ke-3 sampai ke-6 (tengah ayat)
            const midStart = Math.floor(words.length * 0.3);
            const midEnd = Math.min(midStart + 4, words.length - 1);
            const potongan = words.slice(midStart, midEnd).join(' ') || words.slice(0, 3).join(' ');

            const item: Omit<BankSoalItem, 'id'> = {
              juz: juzNum,
              surah: SURAH_NAMES[surahNum] || `Surah ${surahNum}`,
              nomor_surah: surahNum,
              nomor_ayat: ayatNum,
              halaman: v.page_number || 1,
              teks_ayat: teks,
              potongan_tengah: potongan,
              level: deriveLevelFromText(teks),
              created_at: nowISO(),
            };

            try {
              await push(bankRef, item);
              existingKeys.add(key);
              totalAdded++;
            } catch {
              totalErrors++;
            }
          });
          await Promise.all(pushPromises);
          // Delay kecil agar tidak flood Firebase
          await new Promise(r => setTimeout(r, 150));
        }
      } catch (err) {
        console.error(`Gagal fetch Juz ${juzNum}:`, err);
        totalErrors++;
      }
    }

    setSeedLoading(false);
    setSeedProgress(null);
    setSeedResult({ added: totalAdded, skipped: totalSkipped, errors: totalErrors });
  }, [canManageQuestionBank, seedMode, seedJuzList, seedOverwrite, bankSoal]);

  const juzList = Array.from({ length: 30 }, (_, i) => i + 1);

  const currentQuestionScores = Array.isArray(generatedSoal) 
    ? generatedSoal.map(s => {
        const err = questionErrors[s.id] || { kr: 0, ks: 0, kb: 0 };
        const maxScore = s.maxScore || 20; // Fallback untuk soal lama
        return Math.max(0, maxScore - (err.kr * 1) - (err.ks * 2) - (err.kb * 3));
      })
    : [];

  const totalSkor = currentQuestionScores.reduce((a, b) => a + b, 0);
  const maxSkor = Array.isArray(generatedSoal) ? generatedSoal.reduce((s, q) => s + (q.maxScore || 20), 0) : 0;
  const rataRataVal = maxSkor > 0 
    ? Math.round((totalSkor / maxSkor) * 100) 
    : null;

  const filteredBank = bankSoal
    .filter(s => bankFilterJuz === 'all' || s.juz === Number(bankFilterJuz))
    .filter(s => {
      if (!bankSearch) return true;
      const search = bankSearch.toLowerCase();
      const inSurah = s.surah?.toLowerCase().includes(search);
      const inAyat = s.teks_ayat?.includes(bankSearch);
      return inSurah || inAyat;
    });

  // Count students per lembaga dynamically
  const lembagaCounts = React.useMemo(() => {
    const counts: Record<string, number> = { MTA: 0, SDITA: 0, SMPITA: 0, SMAITA: 0 };
    students.forEach(s => {
      const tingkat = s.tingkat;
      if (tingkat && counts[tingkat] !== undefined) {
        counts[tingkat]++;
      }
    });
    return counts;
  }, [students]);

  const filteredStudents = students
    .filter(s => filterLembagaSantri === 'all' || s.tingkat === filterLembagaSantri)
    .filter(s => filterGuruHalaqah === 'all' || s.guruHalaqah === filterGuruHalaqah)
    .filter(s => {
      if (!searchSantri) return true;
      const search = searchSantri.toLowerCase();
      const inNama = s.nama?.toLowerCase().includes(search);
      const inId = s.id_santri?.toLowerCase().includes(search);
      const inGuru = s.guruHalaqah?.toLowerCase().includes(search);
      const inHalaqah = s.namaHalaqah?.toLowerCase().includes(search);
      return inNama || inId || inGuru || inHalaqah;
    });

  // Get unique guru halaqah list
  const uniqueGuruHalaqah = Array.from(new Set(students.map(s => s.guruHalaqah).filter(Boolean))).sort();

  const filteredHistory = sessionHistory.filter(s => {
    if (!bankSearch) return true;
    const search = bankSearch.toLowerCase();
    const inSantri = s.santri_name?.toLowerCase().includes(search);
    const inTipe = s.tipe_ujian?.toLowerCase().includes(search);
    return inSantri || inTipe;
  });

  const selectedJuzLevelStats = bankSoal
    .filter(s => s.juz === selectedJuz)
    .reduce((acc, item) => {
      const lv = getEffectiveLevel(item);
      acc[lv] += 1;
      return acc;
    }, { mudah: 0, sedang: 0, sulit: 0 });

  const tabStyle = (k: ViewTab) => ({
    padding: '8px 14px',
    background: view === k ? 'linear-gradient(135deg, #0D9488 0%, #10B981 100%)' : 'transparent',
    border: 'none',
    borderRadius: view === k ? '8px 8px 0 0' : '0',
    color: view === k ? '#FFFFFF' : C.muted,
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 700,
    fontFamily: 'inherit',
    transition: 'all .2s',
    position: 'relative' as const,
    boxShadow: view === k ? '0 -2px 8px rgba(13,148,136,0.2)' : 'none',
    transform: view === k ? 'translateY(0)' : 'translateY(0)',
  } as React.CSSProperties);

  const inpStyle: React.CSSProperties = {
    padding: '8px 12px',
    background: '#FFFFFF',
    border: `1px solid ${C.cardB}`,
    borderRadius: 8,
    color: C.text,
    fontSize: 13,
    fontFamily: 'inherit',
    outline: 'none',
    width: '100%',
    transition: 'all .2s',
    height: 40,
    boxSizing: 'border-box'
  };

  const selStyle: React.CSSProperties = {
    ...inpStyle,
    padding: '6px 12px',
    cursor: 'pointer'
  };

  return (
    <div style={{ background: C.bg, minHeight: '100vh', fontFamily: "'Cairo', 'Segoe UI', sans-serif", color: C.text }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@300;400;600;700&display=swap');
        @keyframes fadeIn { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:translateY(0) } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }
        @keyframes slideIn { from { opacity:0; transform:translateX(-10px) } to { opacity:1; transform:translateX(0) } }
        input::placeholder, textarea::placeholder { color: #94A3B8; }
        input:focus, textarea:focus, select:focus { 
          border-color: ${C.gold}; 
          box-shadow: 0 0 0 3px rgba(13,148,136,0.1);
        }
        select option { background: #FFFFFF; color: #1E293B; }
        
        .student-card-item {
          background: #FFFFFF;
          border-radius: 12px;
          padding: 16px 18px;
          border: 2px solid transparent;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
          cursor: pointer;
          position: relative;
          overflow: hidden;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .student-card-item::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 4px;
          height: 100%;
          background: transparent;
          transition: background 0.2s ease;
        }
        .student-card-item:hover {
          border-color: #3B82F6;
          transform: translateY(-4px);
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }
        .student-card-item:hover::before {
          background: #3B82F6;
        }
        .student-card-item.selected {
          border-color: #10B981;
          background: #F0FDF4;
          box-shadow: 0 10px 15px -3px rgba(16, 185, 129, 0.15);
        }
        .student-card-item.selected::before {
          background: #10B981;
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .exam-footer { 
          display: flex; 
          flex-direction: column;
          gap: 8px; 
          background: #384c59;
          padding: 12px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.15);
          position: fixed;
          bottom: 12px;
          left: 50%;
          transform: translateX(-50%);
          width: min(900px, calc(100vw - 24px));
          z-index: 60;
          box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        @media (min-width: 769px) {
          .peer[data-state="expanded"] ~ * .exam-footer {
            left: calc(50% + var(--sidebar-width) / 2);
          }
          .peer[data-state="collapsed"] ~ * .exam-footer {
            left: calc(50% + var(--sidebar-width-icon) / 2);
          }
        }
        
        .exam-footer-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          color: #ffffff;
          padding-bottom: 4px;
        }

        .exam-page-nav-btn {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.2);
          color: #ffffff;
          border-radius: 8px;
          padding: 6px 14px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .exam-page-nav-btn:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.15);
          border-color: rgba(255, 255, 255, 0.3);
        }
        .exam-page-nav-btn:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }

        .exam-page-select-container {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          font-weight: 600;
        }
        .exam-page-select {
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 4px 10px;
          font-size: 14px;
          color: #1e293b;
          font-weight: bold;
          outline: none;
          cursor: pointer;
          font-family: 'Amiri', 'Cairo', serif;
          text-align: center;
          min-width: 60px;
        }

        .exam-footer-bottom {
          background: #ffffff;
          border-radius: 10px;
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          gap: 12px;
          box-sizing: border-box;
        }

        .exam-soal-select {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: #64748b;
          font-weight: 600;
        }
        .exam-soal-btn {
          width: 28px;
          height: 28px;
          border-radius: 6px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          color: #334155;
          font-weight: bold;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
        }
        .exam-soal-btn.active {
          border: 2px solid #334155;
          color: #1e293b;
          font-weight: 800;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .exam-soal-btn:hover:not(.active) {
          background: #f8fafc;
          border-color: #cbd5e1;
        }

        .exam-soal-pt-label {
          font-size: 14px;
          font-weight: bold;
          color: #1e40af;
          margin-left: 8px;
          user-select: none;
        }

        .exam-spinner-container {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .exam-spinner-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
        }
        .exam-spinner-label {
          font-size: 9px;
          font-weight: 800;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .exam-spinner-box {
          display: flex;
          align-items: center;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          background: #ffffff;
          padding: 2px 4px;
        }
        .exam-spinner-value {
          min-width: 24px;
          text-align: center;
          font-size: 14px;
          font-weight: bold;
          color: #1e293b;
          user-select: none;
        }
        .exam-spinner-arrows {
          display: flex;
          flex-direction: column;
          margin-left: 4px;
        }
        .exam-spinner-arrow-btn {
          border: none;
          background: none;
          padding: 0;
          cursor: pointer;
          font-size: 8px;
          color: #64748b;
          line-height: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 14px;
          height: 10px;
          transition: color 0.15s;
        }
        .exam-spinner-arrow-btn:hover {
          color: #1e293b;
        }

        .exam-score-badge {
          background: #10b981;
          color: #ffffff;
          font-size: 14px;
          font-weight: bold;
          border-radius: 6px;
          width: 36px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          user-select: none;
        }

        .exam-total-badge {
          background: #f59e0b;
          color: #ffffff;
          font-size: 13px;
          font-weight: bold;
          border-radius: 6px;
          padding: 6px 12px;
          user-select: none;
          display: flex;
          align-items: center;
          justify-content: center;
          height: 32px;
          box-sizing: border-box;
        }

        .exam-footer-bottom-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .exam-footer-bottom-badges {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .exam-footer-bottom-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .exam-action-btn-circle {
          width: 32px;
          height: 32px;
          border-radius: 6px;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #ffffff;
          cursor: pointer;
          transition: transform 0.15s, opacity 0.15s;
        }
        .exam-action-btn-circle:hover:not(:disabled) {
          transform: scale(1.05);
          opacity: 0.95;
        }
        .exam-action-btn-circle.reset {
          background: #e26f55;
        }
        .exam-action-btn-circle.save {
          background: #5ccbbf;
        }
        .exam-action-btn-circle:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .exam-nav-btn { 
          padding: 8px 14px; 
          font-size: 12px; 
          border-radius: 10px; 
          font-weight: 700; 
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }
        
        .exam-simak-btn {
          padding: 2px 8px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          display: flex;
          align-items: center;
          gap: 4px;
          transition: all 0.2s ease;
        }
        .exam-simak-btn.closed {
          background: rgba(13, 148, 136, 0.08);
          border: 1px solid rgba(13, 148, 136, 0.2);
          color: #0D9488;
        }
        .exam-simak-btn.closed:hover {
          background: rgba(13, 148, 136, 0.15);
        }
        .exam-simak-btn.open {
          background: rgba(239, 68, 68, 0.08);
          border: 1px solid rgba(239, 68, 68, 0.2);
          color: #DC2626;
        }
        .exam-simak-btn.open:hover {
          background: rgba(239, 68, 68, 0.15);
        }

        .exam-content-container { padding-bottom: 96px; }
        
        @media (max-width: 768px) {
          .exam-footer {
            padding: 8px !important;
            width: calc(100vw - 16px) !important;
            bottom: 8px !important;
            border-radius: 8px !important;
          }
          .exam-content-container {
            padding-bottom: 172px !important;
          }
          .exam-footer-top {
            gap: 4px !important;
          }
          .exam-page-nav-btn {
            padding: 6px 10px !important;
            font-size: 11px !important;
          }
          .exam-page-select-container {
            font-size: 11px !important;
            gap: 4px !important;
          }
          .exam-page-select {
            padding: 2px 6px !important;
            font-size: 12px !important;
            min-width: 50px !important;
          }
          .exam-footer-bottom {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 8px !important;
            padding: 8px !important;
            border-radius: 8px !important;
          }
          .exam-footer-bottom-left {
            grid-column: 1 / span 2 !important;
            grid-row: 1 !important;
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            border-bottom: 1px solid #f1f5f9 !important;
            padding-bottom: 6px !important;
          }
          .exam-soal-pt-label {
            font-size: 12px !important;
            margin-left: 4px !important;
          }
          .exam-spinner-container {
            grid-column: 1 / span 2 !important;
            grid-row: 2 !important;
            display: flex !important;
            justify-content: space-around !important;
            width: 100% !important;
            background: #f8fafc !important;
            padding: 6px 0 !important;
            border-radius: 8px !important;
            gap: 0 !important;
          }
          .exam-spinner-box {
            padding: 1px 2px !important;
          }
          .exam-spinner-value {
            font-size: 12px !important;
            min-width: 18px !important;
          }
          .exam-spinner-label {
            font-size: 8px !important;
          }
          .exam-footer-bottom-right {
            display: contents !important;
          }
          .exam-footer-bottom-badges {
            grid-column: 1 !important;
            grid-row: 3 !important;
            display: flex !important;
            align-items: center !important;
            gap: 6px !important;
          }
          .exam-score-badge {
            width: 32px !important;
            height: 28px !important;
            font-size: 12px !important;
          }
          .exam-total-badge {
            height: 28px !important;
            font-size: 12px !important;
            padding: 4px 8px !important;
          }
          .exam-footer-bottom-actions {
            grid-column: 2 !important;
            grid-row: 3 !important;
            display: flex !important;
            justify-content: flex-end !important;
            gap: 6px !important;
          }
          .exam-action-btn-circle {
            width: 28px !important;
            height: 28px !important;
          }
        }
        
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .student-row {
          transition: background 0.15s ease;
        }
        .student-row:hover {
          background-color: rgba(13, 148, 136, 0.04) !important;
        }
        .student-row.selected {
          background-color: rgba(13, 148, 136, 0.08) !important;
        }
        button:focus-visible, select:focus-visible, input:focus-visible {
          outline: 2px solid ${C.gold};
          outline-offset: 2px;
        }
        .show-only-on-mobile {
          display: none !important;
        }
        @media (max-width: 640px) {
          .hide-on-mobile {
            display: none !important;
          }
          .show-only-on-mobile {
            display: inline !important;
          }
        }
        @media (max-width: 500px) {
          .step-label:not(.active) {
            display: none !important;
          }
        }
        .step-item {
          transition: opacity 0.2s;
        }
        .step-item.unlocked:hover {
          opacity: 0.85;
        }
        
        /* Simak Mushaf Panel Header */
        .simak-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 15px;
          border-bottom: 1px solid ${C.cardB};
          margin-bottom: 15px;
          gap: 10px;
        }
        .simak-title {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .simak-pagination {
          display: flex;
          gap: 12px;
          align-items: center;
        }
        .simak-close {
          background: ${C.err}20;
          border: none;
          color: ${C.err};
          border-radius: 50%;
          width: 30px;
          height: 30px;
          cursor: pointer;
          font-weight: 800;
          font-size: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .simak-close:hover {
          background: ${C.err};
          color: #FFFFFF;
        }
        
        @media (max-width: 768px) {
          .simak-header {
            display: grid !important;
            grid-template-columns: 1fr auto !important;
            grid-template-rows: auto auto !important;
            align-items: center !important;
            padding: 10px 12px !important;
            gap: 8px !important;
          }
          .simak-title {
            grid-column: 1 !important;
            grid-row: 1 !important;
          }
          .simak-close {
            grid-column: 2 !important;
            grid-row: 1 !important;
            justify-self: end !important;
          }
          .simak-pagination {
            grid-column: 1 / span 2 !important;
            grid-row: 2 !important;
            justify-content: center !important;
            width: 100% !important;
            margin-top: 5px !important;
            flex-wrap: wrap !important;
            gap: 6px !important;
          }
          .simak-pagination button, .simak-pagination .page-badge {
            font-size: 11px !important;
            padding: 4px 8px !important;
          }
          .simak-pagination .page-badge {
            min-width: 70px !important;
          }
        }
        
        /* Exam Type Selection cards */
        .exam-type-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          padding: 14px;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          display: flex;
          gap: 12px;
          align-items: center;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
          user-select: none;
        }
        .exam-type-card:hover {
          background: #F8FAFC;
          border-color: #CBD5E1;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
        }
        .exam-type-card.selected {
          background: rgba(13, 148, 136, 0.06) !important;
          border: 1.5px solid #0D9488 !important;
          box-shadow: 0 4px 14px rgba(13, 148, 136, 0.1) !important;
        }
        
        /* Timer Badge Styles & Animations */
        .timer-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border-radius: 8px;
          padding: 4px 10px;
          font-family: 'Courier New', Courier, monospace;
          font-weight: 700;
          font-size: 14px;
          color: #FFFFFF;
          border: 1px solid rgba(255, 255, 255, 0.25);
          transition: all 0.3s ease;
        }
        .timer-badge-normal {
          background-color: rgba(255, 255, 255, 0.2);
        }
        .timer-badge-paused {
          background-color: #6B7280 !important;
          border-color: rgba(255, 255, 255, 0.15) !important;
          opacity: 0.85;
        }
        .timer-badge-warning {
          animation: timer-pulse-warning 1.5s infinite ease-in-out;
        }
        .timer-badge-danger {
          animation: timer-pulse-danger 1s infinite ease-in-out;
        }
        @keyframes timer-pulse-warning {
          0%, 100% { background-color: #D97706; transform: scale(1); box-shadow: 0 0 4px rgba(217,119,6,0.3); }
          50% { background-color: #F59E0B; transform: scale(1.03); box-shadow: 0 0 16px rgba(217,119,6,0.7); }
        }
        @keyframes timer-pulse-danger {
          0%, 100% { background-color: #DC2626; transform: scale(1); box-shadow: 0 0 6px rgba(220,38,38,0.4); }
          50% { background-color: #EF4444; transform: scale(1.05); box-shadow: 0 0 20px rgba(220,38,38,0.8); }
        }

        /* Juz Tabs Grid */
        .juz-tabs-container {
          background: #FFFFFF;
          border-radius: 12px;
          margin-bottom: 20px;
        }
        .juz-tabs-banner {
          background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%);
          color: #FFFFFF;
          padding: 12px 18px;
          border-radius: 12px 12px 0 0;
          font-weight: 700;
          font-size: 13px;
          display: flex;
          align-items: center;
          gap: 8px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .juz-tabs-grid-wrapper {
          border: 2px solid #D4AF37;
          border-radius: 0 0 15px 15px;
          padding: 20px;
          background: linear-gradient(135deg, #F8F9FA 0%, #E8F5E8 100%);
          box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.05);
        }
        .juz-tabs-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 10px;
        }
        @media (max-width: 640px) {
          .juz-tabs-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (max-width: 400px) {
          .juz-tabs-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        .juz-tab-button {
          padding: 12px 8px;
          background: #FEFEFE;
          border: 2px solid #D4AF37;
          border-radius: 12px;
          cursor: pointer;
          font-weight: 700;
          color: #1B4332;
          transition: all 0.2s ease;
          user-select: none;
          position: relative;
          text-align: center;
          font-size: 13px;
          min-height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 4px rgba(0,0,0,0.06);
          font-family: inherit;
        }
        .juz-tab-button:hover {
          border-color: #2C5530;
          color: #2C5530;
          transform: translateY(-1px);
          box-shadow: 0 4px 10px rgba(44, 85, 48, 0.2);
          background: linear-gradient(135deg, #E8F5E8 0%, #F0F8F0 100%);
        }
        .juz-tab-button.active {
          background: linear-gradient(135deg, #2C5530 0%, #1B4332 100%);
          color: #FEFEFE;
          border-color: #D4AF37;
          box-shadow: 0 4px 10px rgba(44, 85, 48, 0.3);
        }
        .juz-tab-button.has-package::after {
          content: "✓";
          position: absolute;
          top: -6px;
          right: -6px;
          background: #10B981;
          color: white;
          border-radius: 50%;
          width: 20px;
          height: 20px;
          font-size: 11px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
        }

        /* Package Selection Cards */
        .sipelta-package-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
          max-width: 700px;
          margin: 0 auto;
        }
        @media (max-width: 600px) {
          .sipelta-package-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }
        }
        .sipelta-package-card {
          background: #FEFEFE;
          border: 2px solid #D4AF37;
          border-radius: 16px;
          padding: 20px 14px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s ease;
          position: relative;
          box-shadow: 0 3px 6px rgba(0, 0, 0, 0.05);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }
        .sipelta-package-card:hover {
          border-color: #2C5530;
          transform: translateY(-2px);
          box-shadow: 0 10px 20px rgba(44, 85, 48, 0.15);
          background: linear-gradient(135deg, #E8F5E8 0%, #F0F8F0 100%);
        }
        .sipelta-package-card.selected {
          background: #1A237E !important;
          color: white !important;
          border-color: #1A237E !important;
          box-shadow: 0 4px 10px rgba(26, 35, 126, 0.25) !important;
        }
        .sipelta-package-card.selected h5,
        .sipelta-package-card.selected p,
        .sipelta-package-card.selected span,
        .sipelta-package-card.selected div,
        .sipelta-package-card.selected i {
          color: white !important;
        }
        .sipelta-package-card h5 {
          font-size: 16px;
          margin: 0;
          font-weight: 700;
          color: #1E293B;
        }
        .sipelta-package-card p {
          font-size: 11px;
          margin: 0;
          opacity: 0.8;
          color: #64748B;
        }
        .sipelta-package-card .package-icon {
          font-size: 24px;
          margin-bottom: 2px;
        }

        /* Tabs Navigation */
        .sipelta-tab-nav {
          display: flex;
          gap: 8px;
          margin-bottom: 16px;
          border-bottom: 2px solid #E2E8F0;
        }
        .sipelta-tab-btn {
          padding: 10px 16px;
          border: none;
          background: transparent;
          color: #64748B;
          font-weight: 600;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s ease;
          border-bottom: 3px solid transparent;
          display: flex;
          align-items: center;
          gap: 6px;
          font-family: inherit;
        }
        .sipelta-tab-btn:hover {
          color: #4F46E5;
          background: rgba(99, 102, 241, 0.05);
        }
        .sipelta-tab-btn.active {
          color: #4F46E5;
          border-bottom-color: #4F46E5;
          background: rgba(99, 102, 241, 0.08);
        }
      `}</style>

      {/* Header - Modern, Slim & Bounded */}
      {(hasStartedExamFlow || isLocked || view !== 'generator') && (
        <>
          <div style={{ 
            background: 'linear-gradient(135deg, #059669 0%, #0D9488 100%)', 
            padding: '10px 16px',
            maxWidth: 900,
            margin: '0 auto',
            borderRadius: (!hasStartedExamFlow && !isLocked) ? '12px 12px 0 0' : '12px',
            boxShadow: '0 2px 8px rgba(5,150,105,0.06)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button 
                  onClick={() => {
                    if (hasStartedExamFlow && !isLocked) {
                      if (currentStep > 1) {
                        setCurrentStep(currentStep - 1);
                      } else {
                        setHasStartedExamFlow(false);
                      }
                    } else {
                      navigate(-1);
                    }
                  }} 
                  style={{ 
                    background: 'rgba(255,255,255,0.15)', 
                    border: 'none',
                    color: '#fff', 
                    borderRadius: 6, 
                    padding: '5px 10px', 
                    fontSize: 13, 
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all .2s',
                    fontWeight: 600
                  }}
                  onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.25)'}
                  onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
                  title="Kembali"
                >
                  ← Kembali
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 18 }}>📖</span>
                  <span style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>Bank Soal Ujian Tahfizh</span>
                  <span style={{ background: 'rgba(255,255,255,0.2)', padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 600, color: '#fff', marginLeft: 4 }}>
                    {bankSoal.length} ayat
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {/* Timer (if running) */}
                {timerRunning && (() => {
                  let badgeClass = "timer-badge timer-badge-normal";
                  if (isTimerPaused) {
                    badgeClass = "timer-badge timer-badge-paused";
                  } else if (timer >= 2700) {
                    badgeClass = "timer-badge timer-badge-danger";
                  } else if (timer >= 1800) {
                    badgeClass = "timer-badge timer-badge-warning";
                  }

                  return (
                    <div className={badgeClass}>
                      <span style={{ fontSize: 13 }}>⏱️</span>
                      <span>{formatTime(timer)}</span>
                      <button
                        onClick={() => setIsTimerPaused(!isTimerPaused)}
                        style={{
                          background: 'rgba(255, 255, 255, 0.25)',
                          border: 'none',
                          borderRadius: 4,
                          color: '#ffffff',
                          cursor: 'pointer',
                          width: 22,
                          height: 22,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 10,
                          transition: 'all 0.2s',
                          marginLeft: 4,
                          padding: 0
                        }}
                        title={isTimerPaused ? 'Lanjutkan Ujian (Play)' : 'Jeda Ujian (Pause)'}
                        onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.45)'}
                        onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.25)'}
                      >
                        {isTimerPaused ? '▶️' : '⏸️'}
                      </button>
                    </div>
                  );
                })()}
                
                {/* Qari selector (only visible when exam is running) */}
                {isLocked && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.9)', fontWeight: 600 }}>Qari:</span>
                    <select 
                      value={selectedReciter} 
                      onChange={(e) => setSelectedReciter(Number(e.target.value))}
                      style={{ 
                        background: 'rgba(255, 255, 255, 0.15)', 
                        border: '1px solid rgba(255, 255, 255, 0.3)', 
                        color: '#FFFFFF', 
                        borderRadius: 6, 
                        padding: '4px 8px', 
                        fontSize: 12, 
                        outline: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      {reciters.map(r => (
                        <option key={r.id} value={r.id} style={{ color: '#1E293B', background: '#FFFFFF' }}>
                          {r.reciter_name} {r.style ? `(${r.style})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Tab Menu - Bounded */}
      {(!hasStartedExamFlow && !isLocked) && (
        <>
          <div style={{ 
            background: '#FFFFFF',
            maxWidth: 900, 
            margin: '0 auto', 
            padding: '6px 16px 0', 
            borderLeft: `1px solid ${C.cardB}`,
            borderRight: `1px solid ${C.cardB}`,
            borderBottom: `1px solid ${C.cardB}`, 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            flexWrap: 'wrap', 
            gap: 12
          }}>
            {/* Left Side: Scrollable View Tabs */}
            <div style={{ 
              display: 'flex', 
              gap: 2, 
              overflowX: 'auto', 
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
              flex: '1 1 auto',
              maxWidth: '100%'
            }} className="no-scrollbar">
              <button 
                style={tabStyle('generator')} 
                onClick={() => setView('generator')}
                onMouseOver={(e) => {
                  if (view !== 'generator') {
                    e.currentTarget.style.background = 'rgba(201,168,76,0.08)';
                    e.currentTarget.style.color = C.gold;
                  }
                }}
                onMouseOut={(e) => {
                  if (view !== 'generator') {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = C.muted;
                  }
                }}
              >
                ⚡ Mulai Ujian
              </button>
              <button 
                style={tabStyle('bank')} 
                onClick={() => setView('bank')}
                onMouseOver={(e) => {
                  if (view !== 'bank') {
                    e.currentTarget.style.background = 'rgba(201,168,76,0.08)';
                    e.currentTarget.style.color = C.gold;
                  }
                }}
                onMouseOut={(e) => {
                  if (view !== 'bank') {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = C.muted;
                  }
                }}
              >
                📚 Bank Soal ({bankSoal.length})
              </button>
              <button 
                style={tabStyle('history')} 
                onClick={() => setView('history')}
                onMouseOver={(e) => {
                  if (view !== 'history') {
                    e.currentTarget.style.background = 'rgba(201,168,76,0.08)';
                    e.currentTarget.style.color = C.gold;
                  }
                }}
                onMouseOut={(e) => {
                  if (view !== 'history') {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = C.muted;
                  }
                }}
              >
                🕐 Riwayat ({sessionHistory.length})
              </button>
              {canManageQuestionBank && (
                <button 
                  style={tabStyle('tambah')} 
                  onClick={() => setView('tambah')}
                  onMouseOver={(e) => {
                    if (view !== 'tambah') {
                      e.currentTarget.style.background = 'rgba(201,168,76,0.08)';
                      e.currentTarget.style.color = C.gold;
                    }
                  }}
                  onMouseOut={(e) => {
                    if (view !== 'tambah') {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = C.muted;
                    }
                  }}
                >
                  ＋ Tambah Ayat
                </button>
              )}
              {canManageQuestionBank && (
                <button 
                  style={tabStyle('seed')} 
                  onClick={() => setView('seed')}
                  onMouseOver={(e) => {
                    if (view !== 'seed') {
                      e.currentTarget.style.background = 'rgba(201,168,76,0.08)';
                      e.currentTarget.style.color = C.gold;
                    }
                  }}
                  onMouseOut={(e) => {
                    if (view !== 'seed') {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = C.muted;
                    }
                  }}
                >
                  ⚡ Auto-Seed
                </button>
              )}
            </div>
            
            {/* Right Side: Compact action buttons row */}
            <div style={{ 
              display: 'flex', 
              gap: 6, 
              alignItems: 'center', 
              paddingBottom: 6,
              flex: '0 0 auto'
            }}>
              <button
                onClick={() => navigate('/bank-soal-guide')}
                style={{
                  background: 'rgba(201,168,76,0.12)',
                  border: `1px solid ${C.gold}30`,
                  color: C.gold,
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: 11,
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'all .2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.background = 'rgba(201,168,76,0.2)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.background = 'rgba(201,168,76,0.12)';
                }}
                title="Buka panduan pelaksanaan ujian"
              >
                📘 Panduan
              </button>
              <button
                onClick={() => navigate('/standar-penilaian')}
                style={{
                  background: 'rgba(34,197,94,0.12)',
                  border: `1px solid ${C.ok}30`,
                  color: C.ok,
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: 11,
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'all .2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.background = 'rgba(34,197,94,0.2)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.background = 'rgba(34,197,94,0.12)';
                }}
                title="Lihat standar penilaian tahfidz"
              >
                📋 Standar
              </button>
              <button
                onClick={() => navigate('/hasil-ujian')}
                style={{
                  background: 'rgba(14,165,233,0.12)',
                  border: `1px solid ${C.primary}30`,
                  color: C.primary,
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: 11,
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'all .2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.background = 'rgba(14,165,233,0.2)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.background = 'rgba(14,165,233,0.12)';
                }}
                title="Lihat hasil ujian santri"
              >
                📊 Hasil
              </button>
            </div>
          </div>
        </>
      )}

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '12px 0' }}>
        {view === 'generator' && (
          <div>
            {/* Info Box: Sistem Paket Soal */}
            {false && currentStep === 3 && (
              <div style={{
                background: `linear-gradient(135deg, ${C.primary}15, ${C.secondary}15)`,
                border: `1px solid ${C.primary}40`,
                borderRadius: 12,
                padding: '16px 20px',
                marginBottom: 20,
                animation: 'fadeIn .4s ease'
              }}>
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'flex-start', 
                  gap: 12 
                }}>
                  <div style={{ 
                    fontSize: 24,
                    lineHeight: 1
                  }}>
                    📦
                  </div>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ 
                      margin: '0 0 8px', 
                      fontSize: 14, 
                      fontWeight: 700, 
                      color: C.gold 
                    }}>
                      ℹ️ Tentang Sistem Paket Soal
                    </h4>
                    <div style={{ 
                      fontSize: 12, 
                      lineHeight: 1.6, 
                      color: C.muted 
                    }}>
                      <div style={{ marginBottom: 8 }}>
                        Paket soal menentukan <b style={{ color: C.text }}>tingkat kesulitan</b> berdasarkan komposisi ayat yang diambil:
                      </div>
                      <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
                        gap: 10,
                        marginTop: 10
                      }}>
                        <div style={{ 
                          background: '#22C55E15', 
                          border: '1px solid #22C55E40',
                          borderRadius: 8,
                          padding: '8px 12px'
                        }}>
                          <div style={{ fontWeight: 700, color: C.ok, marginBottom: 4 }}>
                            🟢 Paket 1 - Mudah
                          </div>
                          <div style={{ fontSize: 11, color: C.muted }}>
                            Min. 5 ayat mudah<br/>
                            <span style={{ opacity: 0.8 }}>Untuk pemula</span>
                          </div>
                        </div>
                        <div style={{ 
                          background: '#F59E0B15', 
                          border: '1px solid #F59E0B40',
                          borderRadius: 8,
                          padding: '8px 12px'
                        }}>
                          <div style={{ fontWeight: 700, color: C.warn, marginBottom: 4 }}>
                            🟡 Paket 2 - Sedang
                          </div>
                          <div style={{ fontSize: 11, color: C.muted }}>
                            Min. 3 mudah + 2 sedang<br/>
                            <span style={{ opacity: 0.8 }}>Untuk menengah</span>
                          </div>
                        </div>
                        <div style={{ 
                          background: '#EF444415', 
                          border: '1px solid #EF444440',
                          borderRadius: 8,
                          padding: '8px 12px'
                        }}>
                          <div style={{ fontWeight: 700, color: C.err, marginBottom: 4 }}>
                            🔴 Paket 3 - Sulit
                          </div>
                          <div style={{ fontSize: 11, color: C.muted }}>
                            Min. 2 mudah + 2 sedang + 1 sulit<br/>
                            <span style={{ opacity: 0.8 }}>Untuk mahir</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ 
                        marginTop: 10, 
                        fontSize: 11, 
                        color: C.dim,
                        fontStyle: 'italic'
                      }}>
                        💡 Tingkat kesulitan ditentukan oleh panjang ayat (jumlah kata)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {false && currentStep > 1 && (
              <div style={{ 
                background: C.card, 
                border: `1px solid ${C.cardB}`, 
                borderRadius: 14, 
                padding: '16px 20px', 
                marginBottom: 20,
                boxShadow: '0 4px 18px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                animation: 'fadeIn 0.3s ease'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
                  <span role="img" aria-label="Wizard" style={{ fontSize: 16 }}>🛠️</span>
                  <span style={{ fontSize: 13, fontWeight: 800, color: C.gold, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Alur Persiapan Ujian Baru
                  </span>
                </div>
                
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center', width: '100%', maxWidth: 500 }}>
                  {[1, 2, 3].map(s => {
                    const unlocked = isStepUnlocked(s);
                    const completed = s < currentStep;
                    const active = currentStep === s;
                    return (
                      <React.Fragment key={s}>
                        <div 
                          onClick={() => {
                            if (unlocked) {
                              setCurrentStep(s);
                            }
                          }}
                          className={`step-item ${unlocked ? 'unlocked' : ''}`}
                          title={!unlocked ? (s === 2 ? "Pilih santri terlebih dahulu" : "Pilih santri dan jenis ujian terlebih dahulu") : ""}
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: 8,
                            cursor: unlocked ? 'pointer' : 'not-allowed',
                            userSelect: 'none',
                            padding: '4px 8px',
                            borderRadius: 8,
                            background: active ? `${C.gold}08` : 'transparent',
                            transition: 'all 0.2s'
                          }}
                        >
                          <div style={{
                            width: 24, height: 24, borderRadius: '50%',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: active || completed ? C.gold : '#E2E8F0',
                            color: active || completed ? '#FFFFFF' : '#64748B',
                            fontSize: 12, fontWeight: 800, 
                            border: active ? `2px solid ${C.goldL}` : 'none',
                            transition: 'all 0.2s',
                            boxShadow: active ? `0 0 0 3px ${C.gold}25` : 'none'
                          }}>
                            {completed ? '✓' : s}
                          </div>
                          <span 
                            className={`step-label ${active ? 'active' : ''}`}
                            style={{ 
                              fontSize: 12, 
                              color: active || completed ? C.gold : '#64748B', 
                              fontWeight: active ? 800 : 600,
                              transition: 'color 0.2s'
                            }}
                          >
                            {s === 1 ? 'Pilih Santri' : s === 2 ? 'Jenis Ujian' : 'Paket Soal'}
                          </span>
                        </div>
                        {s < 3 && (
                          <div style={{ 
                            flex: 1, 
                            height: 2, 
                            background: completed ? C.gold : '#E2E8F0', 
                            margin: '0 4px',
                            transition: 'background 0.3s ease'
                          }} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Modern Highlighted Helper Banner */}
                <div style={{ 
                  marginTop: 16, 
                  background: 'rgba(13, 148, 136, 0.05)', 
                  border: '1px dashed rgba(13, 148, 136, 0.25)', 
                  borderRadius: 10, 
                  padding: '8px 16px',
                  width: '100%',
                  textAlign: 'center',
                  fontSize: 12,
                  fontWeight: 600,
                  color: C.goldD,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}>
                  <span role="img" aria-label="info">💡</span>
                  <span>
                    {currentStep === 1 && "Silakan cari nama santri di bawah, lalu klik namanya untuk memulai."}
                    {currentStep === 2 && `Pilih jenis ujian yang akan diujikan kepada santri: ${selectedStudent?.nama}.`}
                    {currentStep === 3 && `Tentukan detail Juz yang diuji dan paket soal untuk santri: ${selectedStudent?.nama}.`}
                  </span>
                </div>
              </div>
            )}

            {!isLocked && !hasStartedExamFlow && (
              <div style={{ 
                animation: 'fadeIn .4s ease', 
                display: 'flex', 
                justifyContent: 'center', 
                alignItems: 'center', 
                padding: '40px 20px', 
                minHeight: '50vh' 
              }}>
                <div style={{
                  background: '#FFFFFF',
                  borderRadius: 16,
                  padding: '40px 32px',
                  maxWidth: 500,
                  width: '100%',
                  textAlign: 'center',
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.05), 0 0 0 1px rgba(226, 232, 240, 0.8)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 24
                }}>
                  <div style={{
                    width: 70,
                    height: 70,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2.2rem',
                    color: '#FFFFFF',
                    boxShadow: '0 10px 20px rgba(102, 126, 234, 0.3)'
                  }}>
                    ⚡
                  </div>
                  <div>
                    <h2 style={{ margin: '0 0 8px 0', fontSize: '1.5rem', fontWeight: 800, color: '#1E293B' }}>
                      Ujian Tahfizh Al-Qur'an
                    </h2>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: '#64748B', lineHeight: 1.6 }}>
                      Sistem pengujian tahfizh mandiri. Klik tombol di bawah untuk memulai sesi ujian baru bagi santri.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHasStartedExamFlow(true);
                      setCurrentStep(1);
                    }}
                    style={{
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: 12,
                      padding: '14px 36px',
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 10px 20px rgba(102, 126, 234, 0.4)',
                      transition: 'all 0.2s ease',
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8
                    }}
                    onMouseOver={e => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 12px 24px rgba(102, 126, 234, 0.5)';
                    }}
                    onMouseOut={e => {
                      e.currentTarget.style.transform = 'none';
                      e.currentTarget.style.boxShadow = '0 10px 20px rgba(102, 126, 234, 0.4)';
                    }}
                  >
                    ⚡ MULAI UJIAN
                  </button>
                </div>
              </div>
            )}

            {currentStep === 1 && !isLocked && hasStartedExamFlow && (
              <div style={{ animation: 'fadeIn .4s ease' }}>
                <div style={{
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  borderRadius: 16,
                  padding: '24px',
                  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16
                }}>
                  {/* Page Header Box */}
                  <div style={{
                    background: '#FFFFFF',
                    borderRadius: 12,
                    padding: '16px 20px',
                    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.05)',
                    textAlign: 'center'
                  }}>
                    <h2 style={{
                      color: '#2D3748',
                      fontSize: '1.4rem',
                      fontWeight: 700,
                      margin: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8
                    }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="8.5" cy="7" r="4" />
                        <polyline points="17 11 19 13 23 9" />
                      </svg>
                      Pilih Santri untuk Ujian
                    </h2>
                  </div>

                  {/* Penguji Box */}
                  <div style={{
                    background: '#FFFFFF',
                    borderRadius: 12,
                    padding: '20px',
                    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.05)'
                  }}>
                    <h3 style={{
                      margin: '0 0 16px 0',
                      fontSize: '1rem',
                      fontWeight: 700,
                      color: '#2D3748',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8
                    }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M4 21v-2a4 4 0 0 1 3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
                      </svg>
                      Penguji
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        background: '#F1F5F9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#64748B',
                        fontSize: '1.2rem',
                        fontWeight: 'bold'
                      }}>
                        👤
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1E293B', textTransform: 'uppercase' }}>
                          {displayName || currentUser?.displayName || 'Penguji'}
                        </h4>
                        <p style={{ margin: '4px 0 0 0', fontSize: '0.9rem', color: '#64748B' }}>
                          {currentUser?.email || 'ponpesic.attauhid@gmail.com'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Pilih Santri Box */}
                  <div style={{
                    background: '#FFFFFF',
                    borderRadius: 12,
                    padding: '20px',
                    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.05)'
                  }}>
                    <h3 style={{
                      margin: '0 0 16px 0',
                      fontSize: '1rem',
                      fontWeight: 700,
                      color: '#2D3748',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8
                    }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      Pilih Santri untuk Diuji
                    </h3>

                    {/* Lembaga Tabs */}
                    <div style={{
                      display: 'flex',
                      gap: 8,
                      marginBottom: 16,
                      padding: 6,
                      background: '#F1F5F9',
                      borderRadius: 8,
                      overflowX: 'auto'
                    }}>
                      {['MTA', 'SDITA', 'SMPITA', 'SMAITA'].map(lembaga => {
                        const isActive = filterLembagaSantri === lembaga;
                        const count = lembagaCounts[lembaga] || 0;
                        return (
                          <button
                            key={lembaga}
                            type="button"
                            onClick={() => setFilterLembagaSantri(lembaga)}
                            style={{
                              padding: '8px 16px',
                              border: `1px solid ${isActive ? '#3B82F6' : '#E2E8F0'}`,
                              borderRadius: 6,
                              background: isActive ? '#3B82F6' : '#FFFFFF',
                              color: isActive ? '#FFFFFF' : '#64748B',
                              fontWeight: 700,
                              fontSize: '0.85rem',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              transition: 'all 0.2s ease',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            <span>
                              {lembaga === 'MTA' && '🏫'}
                              {lembaga === 'SDITA' && '👶'}
                              {lembaga === 'SMPITA' && '🎓'}
                              {lembaga === 'SMAITA' && '👨‍🎓'}
                            </span>
                            <span>{lembaga}</span>
                            <span style={{
                              background: isActive ? 'rgba(255, 255, 255, 0.3)' : '#F1F5F9',
                              color: isActive ? '#FFFFFF' : '#64748B',
                              padding: '1px 6px',
                              borderRadius: 10,
                              fontSize: '0.75rem',
                              fontWeight: 700
                            }}>
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Search row */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr auto',
                      gap: 12,
                      alignItems: 'flex-end'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>Cari Santri</label>
                        <input 
                          placeholder="Masukkan nama santri..." 
                          value={searchSantri} 
                          onChange={e => setSearchSantri(e.target.value)} 
                          style={inpStyle} 
                        />
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>Guru Halaqah</label>
                        <select 
                          value={filterGuruHalaqah} 
                          onChange={e => setFilterGuruHalaqah(e.target.value)} 
                          style={selStyle}
                        >
                          <option value="all">Semua Guru Halaqah</option>
                          {uniqueGuruHalaqah.map(guru => (
                            <option key={guru} value={guru}>{guru}</option>
                          ))}
                        </select>
                      </div>

                      <button 
                        type="button" 
                        style={{
                          background: '#3B82F6',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: 8,
                          padding: '0 20px',
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          height: 38,
                          transition: 'all 0.2s',
                          boxShadow: '0 2px 4px rgba(59, 130, 246, 0.2)'
                        }}
                        onMouseOver={e => e.currentTarget.style.background = '#2563EB'}
                        onMouseOut={e => e.currentTarget.style.background = '#3B82F6'}
                      >
                        🔍 Cari
                      </button>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, fontSize: 11, color: C.muted }}>
                      <span>Menampilkan <b>{filteredStudents.length}</b> dari <b>{students.length}</b> santri</span>
                    </div>

                    {/* Students Grid of Cards */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                      gap: 16,
                      maxHeight: 400,
                      overflowY: 'auto',
                      padding: '8px 4px',
                      marginTop: 12,
                      border: '1px solid #E2E8F0',
                      borderRadius: 8
                    }}>
                      {loadingStudents ? (
                        <div style={{ gridColumn: '1 / -1', padding: 40, textAlign: 'center', color: '#64748B' }}>Memuat data santri...</div>
                      ) : filteredStudents.length === 0 ? (
                        <div style={{ gridColumn: '1 / -1', padding: 40, textAlign: 'center', color: '#64748B' }}>Santri tidak ditemukan.</div>
                      ) : (
                        filteredStudents.map(s => {
                          const isSelected = selectedStudent?.id === s.id;
                          return (
                            <div 
                              key={s.id} 
                              className={`student-card-item ${isSelected ? 'selected' : ''}`}
                              onClick={() => {
                                setSelectedStudent(s);
                                setSantriName(s.nama);
                                setCurrentStep(2);
                              }}
                            >
                              <div style={{
                                position: 'absolute',
                                top: 8,
                                right: 8,
                                background: '#10B981',
                                color: '#FFFFFF',
                                borderRadius: '50%',
                                width: 20,
                                height: 20,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 11,
                                fontWeight: 'bold',
                                opacity: isSelected ? 1 : 0,
                                transform: isSelected ? 'scale(1)' : 'scale(0.8)',
                                transition: 'all 0.2s ease',
                                zIndex: 10
                              }}>
                                ✓
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <h4 style={{ 
                                  margin: 0, 
                                  fontSize: 14, 
                                  fontWeight: 700, 
                                  color: '#1E293B',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6
                                }}>
                                  👤 {s.nama}
                                </h4>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 11, color: '#64748B' }}>
                                  <div><strong>Kelas:</strong> {s.kelas}</div>
                                  <div><strong>Lembaga:</strong> {s.tingkat}</div>
                                  <div><strong>Guru Halaqah:</strong> {s.guruHalaqah && !isMusyrif(s.guruHalaqah) ? s.guruHalaqah : 'Belum diisi'}</div>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Floating/Sticky Continue Section */}
                    {selectedStudent && (
                      <div style={{
                        background: '#FFFFFF',
                        borderRadius: 12,
                        padding: '16px 24px',
                        boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1), 0 0 0 1px rgba(59, 130, 246, 0.1)',
                        border: '2px solid #3B82F6',
                        borderTop: '5px solid #3B82F6',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 20,
                        marginTop: 20,
                        animation: 'slideUp 0.3s ease-out'
                      }}>
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#059669', display: 'flex', alignItems: 'center', gap: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            <span>✓</span> Santri Terpilih
                          </div>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 4 }}>
                            <span style={{ fontSize: 15, fontWeight: 700, color: '#1E293B' }}>{selectedStudent.nama}</span>
                            <span style={{ fontSize: 11, color: '#64748B', background: '#F1F5F9', padding: '2px 8px', borderRadius: 4 }}>{selectedStudent.kelas}</span>
                            <span style={{ fontSize: 11, color: '#94A3B8' }}>{selectedStudent.tingkat}</span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 12 }}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudent(null);
                              setSantriName('');
                            }}
                            style={{
                              background: '#F1F5F9',
                              color: '#64748B',
                              border: '1px solid #E2E8F0',
                              borderRadius: 8,
                              padding: '8px 14px',
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer',
                              transition: 'all 0.2s'
                            }}
                            onMouseOver={e => e.currentTarget.style.background = '#E2E8F0'}
                            onMouseOut={e => e.currentTarget.style.background = '#F1F5F9'}
                          >
                            ✕ Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => setCurrentStep(2)}
                            style={{
                              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: 8,
                              padding: '8px 16px',
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)',
                              transition: 'all 0.2s'
                            }}
                            onMouseOver={e => e.currentTarget.style.transform = 'translateY(-1px)'}
                            onMouseOut={e => e.currentTarget.style.transform = 'none'}
                          >
                            Lanjut ke Jenis Ujian →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {currentStep === 2 && !isLocked && (
              <div style={{ animation: 'fadeIn .4s ease' }}>
                <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 12, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 15, color: C.gold }}>Langkah 2: Pilih Jenis Ujian</h3>
                    <button onClick={() => setCurrentStep(1)} style={{ background: 'transparent', border: `1px solid ${C.dim}`, color: C.muted, borderRadius: 6, padding: '5px 12px', fontSize: 12, cursor: 'pointer' }}>
                      ← Kembali
                    </button>
                  </div>
                  <div style={{ background: `${C.gold}08`, border: `1px solid ${C.gold}20`, borderRadius: 10, padding: 12, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 36, height: 36, background: `linear-gradient(135deg, ${C.gold}, ${C.goldD})`, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: '#fff' }}>👤</div>
                    <div>
                      <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, letterSpacing: '0.05em' }}>SANTRI TERPILIH</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{selectedStudent?.nama}</div>
                      <div style={{ fontSize: 10, color: C.gold, fontWeight: 600 }}>{selectedStudent?.kelas} · {selectedStudent?.tingkat}</div>
                    </div>
                  </div>
                  <div style={{
                    background: 'rgba(13, 148, 136, 0.05)',
                    border: '1px dashed rgba(13, 148, 136, 0.25)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    marginBottom: 14,
                    fontSize: 12,
                    color: C.goldD,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    lineHeight: 1.5
                  }}>
                    <span style={{ fontSize: 16 }}>💡</span>
                    <div>
                      Silakan <strong>klik salah satu kartu Jenis Ujian</strong> di bawah ini untuk melanjutkan konfigurasi paket soal.
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                    {examTypes.map(et => (
                      <div 
                        key={et.type} 
                        className={`exam-type-card ${selectedExamType === et.type ? 'selected' : ''}`}
                        onClick={() => {
                          setSelectedExamType(et.type);
                          setCurrentStep(3);
                        }}
                      >
                        <div style={{ fontSize: 24 }}>{et.icon}</div>
                        <div>
                          <div style={{ fontWeight: 700, color: selectedExamType === et.type ? C.gold : C.text, fontSize: 14 }}>{et.type}</div>
                          <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{et.desc}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div style={{ animation: 'fadeIn .4s ease' }}>
                {!isLocked && (
                  <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: 18, marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ fontSize: 20 }}>{examTypes.find(t => t.type === selectedExamType)?.icon || '📝'}</div>
                      <div>
                        <div style={{ fontSize: 11, color: C.muted }}>JENIS UJIAN</div>
                        <div style={{ fontSize: 16, fontWeight: 700, color: C.gold }}>{selectedExamType}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: C.muted }}>SANTRI</div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{selectedStudent?.nama}</div>
                    </div>
                    {!isLocked && (
                      <button onClick={() => setCurrentStep(2)} style={{ background: 'transparent', border: `1px solid ${C.dim}`, color: C.muted, borderRadius: 6, padding: '5px 12px', fontSize: 12, cursor: 'pointer' }}>Ubah</button>
                    )}
                  </div>

                {/* Package Selection Section */}
                {selectedJuzList.length > 0 && currentEditingJuz !== null && activeSubTab === 'juz' && (
                  <div id="package-selection-section" style={{ 
                    background: '#FFFFFF', 
                    border: `1px solid ${C.cardB}`, 
                    borderRadius: 16, 
                    padding: 12, 
                    marginBottom: 16, 
                    boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
                    animation: 'fadeIn 0.3s ease'
                  }}>
                    <h4 style={{ 
                      fontSize: 13, 
                      fontWeight: 800, 
                      color: '#1E293B', 
                      marginBottom: 12,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6
                    }}>
                      <span>📦</span> Pilih Paket untuk Juz {currentEditingJuz}
                    </h4>

                    {/* Recommendation and Warnings */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                      {/* Rekomendasi Sistem */}
                      {recommendedPackage && (
                        <div style={{
                          background: `${C.primary}15`,
                          border: `1px solid ${C.primary}40`,
                          borderRadius: 8,
                          padding: '6px 10px',
                          fontSize: 11,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8
                        }}>
                          <span style={{ fontSize: 16 }}>🤖</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 700, color: C.primary, marginBottom: 2 }}>
                              Rekomendasi Sistem untuk Santri ini: Paket {recommendedPackage}
                            </div>
                            <div style={{ color: C.muted, fontSize: 10 }}>
                              {calculateRecommendedPackage(selectedStudent?.id || '').reason}
                            </div>
                          </div>
                          {((juzPackageMapping[currentEditingJuz] || selectedPackage) === recommendedPackage) && (
                            <span style={{ color: C.ok, fontSize: 16 }}>✓</span>
                          )}
                        </div>
                      )}

                      {/* Warning jika tidak sesuai rekomendasi */}
                      {packageWarning && (
                        <div style={{
                          background: packageWarning.includes('🚨') ? `${C.err}15` : `${C.warn}15`,
                          border: `1px solid ${packageWarning.includes('🚨') ? C.err : C.warn}40`,
                          borderRadius: 8,
                          padding: '10px 12px',
                          fontSize: 11,
                          lineHeight: 1.5,
                          color: packageWarning.includes('🚨') ? C.err : C.warn,
                          animation: 'pulse 2s ease-in-out infinite'
                        }}>
                          {packageWarning}
                        </div>
                      )}
                    </div>

                    {/* Package Info Row: compact summary + override option */}
                    {(() => {
                      const currentPkg = juzPackageMapping[currentEditingJuz!] || selectedPackage;
                      const pkgLabels: Record<number, { icon: string; name: string; desc: string }> = {
                        1: { icon: '📦', name: 'Paket 1', desc: 'Soal Dasar (Mudah)' },
                        2: { icon: '📖', name: 'Paket 2', desc: 'Soal Menengah (Sedang)' },
                        3: { icon: '🏆', name: 'Paket 3', desc: 'Soal Lanjutan (Sulit)' },
                      };
                      const label = pkgLabels[currentPkg];
                      const isRecommended = currentPkg === recommendedPackage;
                      return (
                        <>
                          {/* Compact selected package summary */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: isRecommended ? `${C.ok}12` : `${C.warn}12`,
                            border: `1px solid ${isRecommended ? C.ok : C.warn}40`,
                            borderRadius: 10,
                            padding: '8px 14px',
                            marginBottom: showPackageOverride ? 10 : 0,
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontSize: 18 }}>{label?.icon}</span>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13, color: C.text }}>
                                  {label?.name}
                                  {isRecommended && (
                                    <span style={{ marginLeft: 6, fontSize: 10, color: C.ok, fontWeight: 600, background: `${C.ok}18`, padding: '2px 6px', borderRadius: 10 }}>✓ Rekomendasi</span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: C.muted }}>{label?.desc}</div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowPackageOverride(v => !v)}
                              style={{
                                background: 'transparent',
                                border: `1px solid ${C.dim}`,
                                borderRadius: 6,
                                padding: '4px 10px',
                                fontSize: 11,
                                color: C.muted,
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                fontWeight: 600,
                                transition: 'all .2s'
                              }}
                            >
                              {showPackageOverride ? '✕ Tutup' : 'Ubah'}
                            </button>
                          </div>

                          {/* Override grid — only shown when user clicks Ubah */}
                          {showPackageOverride && (
                            <div className="sipelta-package-grid" style={{ animation: 'fadeIn 0.2s ease' }}>
                              {[
                                { num: 1, name: 'Paket 1', desc: 'Soal Dasar (Mudah)', icon: '📦' },
                                { num: 2, name: 'Paket 2', desc: 'Soal Menengah (Sedang)', icon: '📖' },
                                { num: 3, name: 'Paket 3', desc: 'Soal Lanjutan (Sulit)', icon: '🏆' },
                              ].map(p => {
                                const isSel = currentPkg === p.num;
                                return (
                                  <div
                                    key={p.num}
                                    className={`sipelta-package-card ${isSel ? 'selected' : ''}`}
                                    onClick={() => {
                                      handleSelectPackage(p.num);
                                      setShowPackageOverride(false);
                                    }}
                                  >
                                    <div className="package-icon">{p.icon}</div>
                                    <h5>{p.name}</h5>
                                    <p>{p.desc}</p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* Main Selector Card (Sipelta Style) */}
                <div style={{ background: '#FFFFFF', border: `1px solid ${C.cardB}`, borderRadius: 16, padding: 20, marginBottom: 16, boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  {/* Sub-tabs for Juz and Surat */}
                  <div className="sipelta-tab-nav">
                    <button 
                      type="button"
                      className={`sipelta-tab-btn ${activeSubTab === 'juz' ? 'active' : ''}`}
                      onClick={() => setActiveSubTab('juz')}
                    >
                      <span>🏷️</span> Pilih Juz
                    </button>
                    <button 
                      type="button"
                      className={`sipelta-tab-btn ${activeSubTab === 'surah' ? 'active' : ''}`}
                      onClick={() => setActiveSubTab('surah')}
                    >
                      <span>📖</span> Pilih Surat
                    </button>
                  </div>

                  {activeSubTab === 'juz' ? (
                    <div className="juz-tabs-container">
                      <div className="juz-tabs-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>🏷️</span> Pilih Juz yang akan diujikan
                        </span>
                        {selectedJuzList.length > 0 && (
                          <span style={{
                            background: 'rgba(255,255,255,0.2)',
                            borderRadius: 20,
                            padding: '2px 10px',
                            fontSize: 11,
                            fontWeight: 700,
                            color: '#FFFFFF'
                          }}>
                            {selectedJuzList.length} terpilih
                          </span>
                        )}
                      </div>
                      <div className="juz-tabs-grid-wrapper">
                        <div className="juz-tabs-grid">
                          {Array.from({ length: 30 }, (_, idx) => idx + 1).map(juzNum => {
                            const isSelected = selectedJuzList.includes(juzNum);
                            const hasPkg = !!juzPackageMapping[juzNum];
                            return (
                              <button
                                key={juzNum}
                                type="button"
                                className={`juz-tab-button ${isSelected ? 'active' : ''} ${hasPkg ? 'has-package' : ''}`}
                                onClick={() => handleJuzTabClick(juzNum)}
                                disabled={isLocked}
                              >
                                Juz {juzNum}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ 
                      background: 'rgba(79, 70, 229, 0.05)', 
                      border: '1px dashed rgba(79, 70, 229, 0.25)', 
                      borderRadius: 12, 
                      padding: '24px 20px', 
                      textAlign: 'center',
                      color: '#4F46E5',
                      fontSize: 13,
                      lineHeight: 1.6
                    }}>
                      <div style={{ fontSize: 24, marginBottom: 8 }}>📖</div>
                      <strong>Mode Surat Pilihan</strong>
                      <div style={{ marginTop: 6, color: '#64748B' }}>
                        Untuk ujian surat khusus (seperti surat-surat pilihan), silakan pilih opsi <strong>"Surat Pilihan"</strong> pada langkah sebelumnya (Jenis Ujian). Sistem akan secara otomatis mengoptimalkan kurikulum pengetesan yang sesuai.
                      </div>
                    </div>
                  )}
                </div>

                {/* Audio and Playback Settings Card */}
                <div style={{ 
                  background: '#FFFFFF', 
                  border: `1px solid ${C.cardB}`, 
                  borderRadius: 16, 
                  padding: 20, 
                  marginBottom: 16,
                  boxShadow: '0 4px 15px rgba(0,0,0,0.02)'
                }}>
                  <h4 style={{ 
                    fontSize: 12, 
                    fontWeight: 800, 
                    color: '#64748B', 
                    marginBottom: 12,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em'
                  }}>
                    ⚙️ Pengaturan Tambahan
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 15 }}>
                    <div>
                      <div style={{ fontSize: 11, color: C.muted, marginBottom: 5, fontWeight: 700 }}>QARI (PLAYBACK AUDIO)</div>
                      <select
                        value={selectedReciter}
                        onChange={e => setSelectedReciter(Number(e.target.value))}
                        disabled={isLocked}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: 8,
                          border: `1px solid ${C.cardB}`,
                          background: '#FFFFFF',
                          fontSize: 13,
                          outline: 'none',
                          color: C.text,
                          cursor: 'pointer'
                        }}
                      >
                        {reciters.map(r => (
                          <option key={r.id} value={r.id}>
                            {r.reciter_name} {r.style ? `(${r.style})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                  {/* Kategori Soal Selection */}
                  {!isLocked && (
                    <div style={{ marginTop: 15, padding: 15, background: '#F8FAFC', border: `1px solid ${C.cardB}`, borderRadius: 10 }}>
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        marginBottom: 10,
                        flexWrap: 'wrap',
                        gap: 8
                      }}>
                        <div style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>
                          📋 KATEGORI SOAL
                          <span style={{ marginLeft: 8, fontSize: 10, color: C.ok }}>
                            (3 soal wajib + pilihan soal 4-5)
                          </span>
                        </div>
                        
                        {/* Dynamic Info: Jumlah Soal & Distribusi Poin */}
                        {(() => {
                          const optionalCount = (selectedQuestionTypes[TIPE.MUNDUR] ? 1 : 0) + 
                                               (selectedQuestionTypes[TIPE.HALAMAN] ? 1 : 0);
                          const totalSoal = 3 + optionalCount; // 3 wajib + opsional
                          
                          const scoreDistribution: Record<number, number[]> = {
                            3: [30, 30, 38],
                            4: [20, 20, 28, 30],
                            5: [20, 20, 20, 20, 18],
                          };
                          
                          const scores = scoreDistribution[totalSoal] || [30, 30, 38];
                          const totalPoints = scores.reduce((sum, p) => sum + p, 0);
                          
                          return (
                            <div style={{
                              background: `${C.gold}15`,
                              border: `1px solid ${C.gold}40`,
                              borderRadius: 6,
                              padding: '6px 12px',
                              fontSize: 11,
                              fontWeight: 600,
                              color: C.gold,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6
                            }}>
                              <span>📊</span>
                              <span>
                                {totalSoal} Soal = {scores.join(' + ')} = {totalPoints} poin
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                      
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                        {/* SOAL WAJIB 1-3: Auto aktif, tidak bisa dimatikan */}
                        {[
                          { key: TIPE.SAMBUNG, label: '1. Sambung Ayat', icon: '🔗', required: true, disabled: true },
                          { key: TIPE.POTONGAN, label: '2. Potongan Tengah', icon: '✂️', required: true, disabled: true },
                          { key: TIPE.SAMBUNG, label: '3. Sambung Ayat (lagi)', icon: '🔗', required: true, disabled: true, isSecond: true },
                        ].map((cat, idx) => (
                          <div
                            key={`${cat.key}_${idx}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '10px 12px',
                              background: `${C.ok}15`,
                              border: `1px solid ${C.ok}40`,
                              borderRadius: 8,
                              opacity: 1,
                              cursor: 'not-allowed',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={true}
                              disabled={true}
                              style={{ width: 16, height: 16, cursor: 'not-allowed' }}
                            />
                            <span style={{ fontSize: 18 }}>{cat.icon}</span>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 13, fontWeight: 600, color: C.ok }}>
                                {cat.label}
                              </div>
                            </div>
                          </div>
                        ))}

                        {/* SOAL OPSIONAL 4-5: Bisa dipilih */}
                        {[
                          { key: TIPE.MUNDUR, label: '4. Mundur/Reverse', icon: '⏪', required: false },
                          { key: TIPE.HALAMAN, label: '5. Identifikasi Halaman', icon: '📄', required: false },
                        ].map(cat => (
                          <label
                            key={cat.key}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '10px 12px',
                              background: selectedQuestionTypes[cat.key] ? `${C.gold}15` : C.cardB,
                              border: `1px solid ${selectedQuestionTypes[cat.key] ? C.gold : 'transparent'}`,
                              borderRadius: 8,
                              cursor: 'pointer',
                              transition: 'all .2s',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={selectedQuestionTypes[cat.key] !== false}
                              onChange={e => {
                                setSelectedQuestionTypes(prev => ({
                                  ...prev,
                                  [cat.key]: e.target.checked
                                }));
                              }}
                              style={{ width: 16, height: 16, cursor: 'pointer' }}
                            />
                            <span style={{ fontSize: 18 }}>{cat.icon}</span>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 13, fontWeight: 600, color: selectedQuestionTypes[cat.key] ? C.gold : C.text }}>
                                {cat.label}
                              </div>
                            </div>
                          </label>
                        ))}
                      </div>
                      
                      {/* Info Box: Penjelasan Sistem Poin */}
                      {(() => {
                        const selectedCount = Object.values(selectedQuestionTypes).filter(Boolean).length;
                        
                        if (true) return null;
                        
                        // SELALU 5 SOAL dengan distribusi tetap
                        const fixedScores = [20, 20, 20, 20, 18];
                        const totalPoints = 98;
                        
                        return (
                          <div style={{
                            marginTop: 12,
                            background: `${C.primary}10`,
                            border: `1px solid ${C.primary}30`,
                            borderRadius: 8,
                            padding: '12px 14px',
                            fontSize: 11,
                            lineHeight: 1.6
                          }}>
                            <div style={{ 
                              fontWeight: 700, 
                              color: C.primary, 
                              marginBottom: 6,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6
                            }}>
                              <span>💡</span>
                              <span>Sistem Penilaian Otomatis</span>
                            </div>
                            <div style={{ color: C.muted }}>
                              <div style={{ marginBottom: 4 }}>
                                • <b style={{ color: C.text }}>Jumlah soal: SELALU 5 soal</b>
                              </div>
                              <div style={{ marginBottom: 4 }}>
                                • <b style={{ color: C.text }}>Distribusi poin: {fixedScores.join(' + ')} = {totalPoints} poin</b>
                              </div>
                              <div style={{ marginBottom: 4 }}>
                                • Kategori yang dicentang akan digunakan, sisanya diulang dari kategori wajib
                              </div>
                              <div style={{ marginBottom: 4 }}>
                                • Konversi ke skala 100: <b style={{ color: C.text }}>(total skor / {totalPoints}) × 100</b>
                              </div>
                              <div>
                                • KKM: <b style={{ color: C.ok }}>86</b> (Lulus ≥ 86, Tidak Lulus &lt; 86)
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Generate Button moved to floating bar at the bottom */}
                  <div style={{ marginTop: 12, fontSize: 11, color: C.muted, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ color: LEVEL_COLOR.mudah }}>Mudah: {selectedJuzLevelStats.mudah}</span>
                    <span style={{ color: LEVEL_COLOR.sedang }}>Sedang: {selectedJuzLevelStats.sedang}</span>
                    <span style={{ color: LEVEL_COLOR.sulit }}>Sulit: {selectedJuzLevelStats.sulit}</span>
                    {(selectedJuzLevelStats.sedang === 0 || selectedJuzLevelStats.sulit === 0) && (
                      <span style={{ color: C.warn }}>Komposisi level belum seimbang untuk Juz ini.</span>
                    )}
                  </div>
                  {isLocked && lockTime && (
                    <div style={{ marginTop: 12, padding: '8px 14px', background: `${C.err}10`, border: `1px solid ${C.err}30`, borderRadius: 7, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ color: C.err }}>🔒</span>
                      <span style={{ fontSize: 12, color: C.err, fontWeight: 600 }}>Sesi dikunci sejak {lockTime.toLocaleTimeString('id-ID')} — selesaikan untuk simpan hasil.</span>
                    </div>
                  )}
                </div>
              )}

              {isLocked && (
                <div style={{ animation: 'fadeIn .3s ease' }}>
                  <div style={{ 
                    background: C.card, 
                    border: `1px solid ${C.cardB}`, 
                    borderRadius: 14, 
                    padding: '16px 20px', 
                    marginBottom: 16,
                    boxShadow: '0 4px 18px rgba(0, 0, 0, 0.04)',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'stretch', flexWrap: 'wrap', gap: 16 }}>
                      {/* Left: Student Info */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 300px' }}>
                        <div style={{ 
                          width: 44, 
                          height: 44, 
                          background: `linear-gradient(135deg, ${C.gold}, ${C.goldD})`, 
                          borderRadius: '50%', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center', 
                          fontSize: 20,
                          color: '#fff',
                          boxShadow: '0 4px 10px rgba(13, 148, 136, 0.2)'
                        }}>
                          👤
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            SANTRI SEDANG DIUJI
                          </div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginTop: 2 }}>
                            {selectedStudent?.nama || santriName}
                          </div>
                          <div style={{ fontSize: 12, color: C.gold, fontWeight: 600, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span>{selectedStudent?.kelas}</span>
                            <span style={{ color: '#CBD5E1' }}>•</span>
                            <span>{selectedStudent?.tingkat}</span>
                            {selectedStudent?.guruHalaqah && !isMusyrif(selectedStudent.guruHalaqah) && (
                              <>
                                <span style={{ color: '#CBD5E1' }}>•</span>
                                <span style={{ color: C.muted }}>📖 {selectedStudent.guruHalaqah}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Middle: Exam Info */}
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', flex: '1 1 auto' }}>
                        <div style={{ background: '#F8FAFC', border: `1px solid ${C.cardB}`, borderRadius: 10, padding: '8px 14px', minWidth: 100 }}>
                          <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, textTransform: 'uppercase' }}>Jenis Ujian</div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginTop: 2 }}>{selectedExamType || 'Harian'}</div>
                        </div>

                        <div style={{ background: '#F8FAFC', border: `1px solid ${C.cardB}`, borderRadius: 10, padding: '8px 14px', minWidth: 80 }}>
                          <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, textTransform: 'uppercase' }}>Juz Ujian</div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: C.gold, marginTop: 2 }}>
                            Juz {selectedJuz}
                            {isMultiJuzMode && currentJuzChain.length > 0 && (
                              <span style={{ fontSize: 11, color: C.muted, fontWeight: 400, marginLeft: 4 }}>
                                ({currentJuzChain.indexOf(selectedJuz) + 1}/{currentJuzChain.length})
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ background: '#F8FAFC', border: `1px solid ${C.cardB}`, borderRadius: 10, padding: '8px 14px', minWidth: 80 }}>
                          <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, textTransform: 'uppercase' }}>Paket Soal</div>
                          {(() => {
                            const currentPackage = isMultiJuzMode ? (juzPackageMapping[selectedJuz] || selectedPackage) : selectedPackage;
                            return (
                              <div style={{ fontSize: 13, fontWeight: 700, color: currentPackage === 1 ? C.ok : currentPackage === 2 ? C.warn : C.err, marginTop: 2 }}>
                                Paket {currentPackage}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {timerRunning ? (
                          <button 
                            onClick={handleSelesai} 
                            style={{ 
                              padding: '9px 18px', 
                              background: `linear-gradient(135deg, ${C.ok}, #059669)`, 
                              border: 'none', 
                              borderRadius: 8, 
                              color: '#fff', 
                              fontSize: 13, 
                              fontWeight: 700, 
                              cursor: 'pointer', 
                              boxShadow: '0 4px 10px rgba(16, 185, 129, 0.2)',
                              transition: 'all 0.2s'
                            }}
                            onMouseOver={e => e.currentTarget.style.opacity = '0.9'}
                            onMouseOut={e => e.currentTarget.style.opacity = '1'}
                          >
                            ✓ Selesai Ujian
                          </button>
                        ) : (
                          <button 
                            onClick={() => { const currentSesi = sessionHistory.find(s => s.id === currentSesiId); if (currentSesi) exportToPDF(currentSesi); }} 
                            style={{ 
                              padding: '9px 18px', 
                              background: `linear-gradient(135deg, ${C.gold}, ${C.goldD})`, 
                              border: 'none', 
                              borderRadius: 8, 
                              color: '#fff', 
                              fontSize: 13, 
                              fontWeight: 700, 
                              cursor: 'pointer', 
                              boxShadow: '0 4px 10px rgba(13, 148, 136, 0.2)',
                              transition: 'all 0.2s'
                            }}
                            onMouseOver={e => e.currentTarget.style.opacity = '0.9'}
                            onMouseOut={e => e.currentTarget.style.opacity = '1'}
                          >
                            🖨️ Cetak PDF
                          </button>
                        )}
                        <button
                          onClick={handleRegenerate}
                          disabled={loading}
                          style={{ 
                            padding: '9px 18px', 
                            background: '#FFFBEB', 
                            border: `1px solid ${C.warn}40`, 
                            borderRadius: 8, 
                            color: C.warn, 
                            fontSize: 13, 
                            fontWeight: 700, 
                            cursor: loading ? 'not-allowed' : 'pointer', 
                            transition: 'all 0.2s' 
                          }}
                          onMouseOver={e => e.currentTarget.style.background = '#FEF3C7'}
                          onMouseOut={e => e.currentTarget.style.background = '#FFFBEB'}
                        >
                          🔁 Generate Ulang
                        </button>
                        <button 
                          onClick={handleSesiBaru} 
                          style={{ 
                            padding: '9px 18px', 
                            background: '#FEF2F2', 
                            border: `1px solid ${C.err}30`, 
                            borderRadius: 8, 
                            color: C.err, 
                            fontSize: 13, 
                            fontWeight: 700, 
                            cursor: 'pointer', 
                            transition: 'all 0.2s' 
                          }}
                          onMouseOver={e => e.currentTarget.style.background = '#FEE2E2'}
                          onMouseOut={e => e.currentTarget.style.background = '#FEF2F2'}
                        >
                          🔄 Sesi Baru
                        </button>
                      </div>
                    </div>
                    
                    {/* Status & Info Stats */}
                    <div style={{ 
                      marginTop: 14, 
                      borderTop: `1px solid ${C.cardB}`, 
                      paddingTop: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 12,
                      fontSize: 11,
                      color: C.muted
                    }}>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ color: LEVEL_COLOR.mudah }}>Mudah: {selectedJuzLevelStats.mudah}</span>
                        <span style={{ color: LEVEL_COLOR.sedang }}>Sedang: {selectedJuzLevelStats.sedang}</span>
                        <span style={{ color: LEVEL_COLOR.sulit }}>Sulit: {selectedJuzLevelStats.sulit}</span>
                        {(selectedJuzLevelStats.sedang === 0 || selectedJuzLevelStats.sulit === 0) && (
                          <span style={{ color: C.warn, fontWeight: 600 }}>⚠️ Komposisi level belum seimbang untuk Juz ini.</span>
                        )}
                      </div>
                      {isLocked && lockTime && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: C.err, fontWeight: 600 }}>
                          <span>🔒 Sesi Ujian Aktif sejak {lockTime.toLocaleTimeString('id-ID')}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

                {Array.isArray(generatedSoal) && generatedSoal.length > 0 && (
                  <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: '12px 18px', marginBottom: 14, display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 10, color: C.muted }}>TOTAL SKOR</div>
                      <div style={{ fontSize: 24, fontWeight: 700, color: C.gold }}>{totalSkor} / {maxSkor}</div>
                    </div>
                    <div style={{ flex: 1, minWidth: 100 }}>
                      <div style={{ height: 7, background: C.cardB, borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${maxSkor > 0 ? Math.round((totalSkor / maxSkor) * 100) : 0}%`, height: '100%', background: `linear-gradient(90deg, ${C.gold}, ${C.ok})`, borderRadius: 4, transition: 'width .5s' }} />
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: C.muted }}>{generatedSoal.length} soal diuji</div>
                    {rataRataVal !== null && (
                      <div style={{ fontSize: 13, fontWeight: 700, color: rataRataVal >= 86 ? C.ok : C.err }}>
                        {rataRataVal >= 86 ? '✦ LULUS' : '✗ TIDAK LULUS'} ({rataRataVal})
                      </div>
                    )}
                  </div>
                )}

                {Array.isArray(generatedSoal) && generatedSoal.length > 0 && (
                  <div className="exam-content-container">
                    <SoalCard
                      key={generatedSoal[currentQuestionIndex].id}
                      soal={generatedSoal[currentQuestionIndex]}
                      idx={currentQuestionIndex}
                      errors={questionErrors[generatedSoal[currentQuestionIndex].id] || { kr: 0, ks: 0, kb: 0 }}
                      showJawaban={showJawaban[generatedSoal[currentQuestionIndex].id] ?? false}
                      selectedReciter={selectedReciter}
                      reciters={reciters}
                      segmentsCache={segmentsCache}
                      onUpdateSegments={(key, segs) => setSegmentsCache(p => ({ ...p, [key]: segs }))}
                      onErrorChange={(type, val) => setQuestionErrors(p => ({
                        ...p,
                        [generatedSoal[currentQuestionIndex].id]: { ...(p[generatedSoal[currentQuestionIndex].id] || { kr: 0, ks: 0, kb: 0 }), [type]: val }
                      }))}
                      onToggleJawaban={() => setShowJawaban(p => ({ ...p, [generatedSoal[currentQuestionIndex].id]: !p[generatedSoal[currentQuestionIndex].id] }))}
                      simakPageNum={simakPageNum}
                      setSimakPageNum={setSimakPageNum}
                      isSimakFullscreen={isSimakFullscreen}
                      setIsSimakFullscreen={setIsSimakFullscreen}
                    />
                    
                    <div 
                      className="exam-footer"
                      style={{
                        zIndex: isSimakFullscreen ? 10000 : undefined,
                        left: isSimakFullscreen ? '50%' : undefined,
                        transform: isSimakFullscreen ? 'translateX(-50%)' : undefined,
                      }}
                    >
                      {/* Top Row: Mushaf mode page pagination (visible only when showJawaban is true) */}
                      {(showJawaban[generatedSoal[currentQuestionIndex].id] ?? false) && (
                        <div className="exam-footer-top">
                          <button
                            className="exam-page-nav-btn"
                            onClick={() => setSimakPageNum(Math.max(1, simakPageNum - 1))}
                            disabled={simakPageNum <= 1}
                          >
                            &lt; Hal. Sebelumnya
                          </button>
                          <div className="exam-page-select-container">
                            <span>Hal:</span>
                            <select
                              className="exam-page-select"
                              value={simakPageNum}
                              onChange={(e) => setSimakPageNum(Number(e.target.value))}
                            >
                              {Array.from({ length: 604 }, (_, i) => i + 1).map((p) => (
                                <option key={p} value={p}>
                                  {toArabicNumerals(p)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            className="exam-page-nav-btn"
                            onClick={() => setSimakPageNum(Math.min(604, simakPageNum + 1))}
                            disabled={simakPageNum >= 604}
                          >
                            Hal. Berikutnya &gt;
                          </button>
                        </div>
                      )}

                      {/* Bottom Row: Score & error controls white card */}
                      <div className="exam-footer-bottom">
                        {/* Left Section: Question jumper */}
                        <div className="exam-footer-bottom-left">
                          <div className="exam-soal-select">
                            <span>Soal:</span>
                            {generatedSoal.map((s, idx) => (
                              <button
                                key={s.id}
                                className={`exam-soal-btn ${idx === currentQuestionIndex ? 'active' : ''}`}
                                onClick={() => setCurrentQuestionIndex(idx)}
                              >
                                {idx + 1}
                              </button>
                            ))}
                          </div>
                          <span className="exam-soal-pt-label">S{currentQuestionIndex + 1} ({generatedSoal[currentQuestionIndex].maxScore}pt)</span>
                        </div>

                        {/* Middle Section: KR, KS, KB spinners */}
                        <div className="exam-spinner-container">
                          {(['kr', 'ks', 'kb'] as const).map((type) => {
                            const current = questionErrors[generatedSoal[currentQuestionIndex].id] || { kr: 0, ks: 0, kb: 0 };
                            const val = current[type];
                            return (
                              <div key={type} className="exam-spinner-item">
                                <span className="exam-spinner-label">{type}</span>
                                <div className="exam-spinner-box">
                                  <span className="exam-spinner-value">{val}</span>
                                  <div className="exam-spinner-arrows">
                                    <button
                                      className="exam-spinner-arrow-btn"
                                      onClick={() => timerRunning && setQuestionErrors(p => ({
                                        ...p,
                                        [generatedSoal[currentQuestionIndex].id]: {
                                          ...(p[generatedSoal[currentQuestionIndex].id] || { kr: 0, ks: 0, kb: 0 }),
                                          [type]: val + 1
                                        }
                                      }))}
                                      disabled={!timerRunning}
                                    >
                                      ▲
                                    </button>
                                    <button
                                      className="exam-spinner-arrow-btn"
                                      onClick={() => timerRunning && setQuestionErrors(p => ({
                                        ...p,
                                        [generatedSoal[currentQuestionIndex].id]: {
                                          ...(p[generatedSoal[currentQuestionIndex].id] || { kr: 0, ks: 0, kb: 0 }),
                                          [type]: Math.max(0, val - 1)
                                        }
                                      }))}
                                      disabled={!timerRunning}
                                    >
                                      ▼
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Right Section: Badges & Actions */}
                        <div className="exam-footer-bottom-right">
                          <div className="exam-footer-bottom-badges">
                            <div className="exam-score-badge" title="Skor Soal Ini">
                              {Math.max(0, (generatedSoal[currentQuestionIndex].maxScore || 20) - (questionErrors[generatedSoal[currentQuestionIndex].id]?.kr || 0) - ((questionErrors[generatedSoal[currentQuestionIndex].id]?.ks || 0) * 2) - ((questionErrors[generatedSoal[currentQuestionIndex].id]?.kb || 0) * 3))}
                            </div>
                            <div className="exam-total-badge">
                              Total: {totalSkor}
                            </div>
                          </div>
                          
                          <div className="exam-footer-bottom-actions">
                            <button
                              className="exam-action-btn-circle reset"
                              title="Reset Kesalahan Soal Ini"
                              onClick={() => {
                                if (timerRunning && confirm("Reset kesalahan untuk soal ini?")) {
                                  setQuestionErrors(p => ({
                                    ...p,
                                    [generatedSoal[currentQuestionIndex].id]: { kr: 0, ks: 0, kb: 0 }
                                  }));
                                }
                              }}
                              disabled={!timerRunning}
                              style={{
                                opacity: timerRunning ? 1 : 0.5,
                                cursor: timerRunning ? 'pointer' : 'not-allowed'
                              }}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
                              </svg>
                            </button>
                            <button
                              className="exam-action-btn-circle save"
                              title="Selesai & Simpan Ujian"
                              onClick={handleSelesai}
                              disabled={!timerRunning}
                              style={{
                                opacity: timerRunning ? 1 : 0.5,
                                cursor: timerRunning ? 'pointer' : 'not-allowed'
                              }}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                                <polyline points="17 21 17 13 7 13 7 21"/>
                                <polyline points="7 3 7 8 15 8"/>
                              </svg>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {!isLocked && (!Array.isArray(generatedSoal) || generatedSoal.length === 0) && (
                  <div style={{ textAlign: 'center', padding: '60px 20px', background: C.card, borderRadius: 12, border: `1px dashed ${C.dim}`, marginBottom: 80 }}>
                    <div style={{ color: C.gold, fontSize: 42, marginBottom: 12 }}>📦</div>
                    <p style={{ color: C.muted, fontSize: 14 }}>Klik <b style={{ color: C.gold }}>Tampilkan Soal</b> untuk mengambil soal acak dari Juz {selectedJuz}.</p>
                  </div>
                )}

                {/* Floating Action Bar */}
                <div style={{ 
                  position: 'sticky', 
                  bottom: 24, 
                  marginTop: 20, 
                  marginBottom: 10, 
                  display: 'flex', 
                  justifyContent: 'center', 
                  zIndex: 50,
                  pointerEvents: 'none' // allow clicking through empty space
                }}>
                  <div style={{
                    pointerEvents: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    background: 'rgba(255, 255, 255, 0.95)',
                    padding: '10px',
                    borderRadius: 20,
                    boxShadow: '0 8px 30px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    {!isLocked ? (
                      <button
                        onClick={() => {
                          handleGenerate();
                        }}
                        disabled={loading || selectedJuzList.length === 0}
                        style={{ padding: '14px 40px', background: `linear-gradient(135deg, ${C.gold}, ${C.goldD})`, border: 'none', borderRadius: 14, color: '#FFFFFF', fontSize: 16, fontWeight: 800, cursor: (loading || selectedJuzList.length === 0) ? 'not-allowed' : 'pointer', fontFamily: 'inherit', opacity: (loading || selectedJuzList.length === 0) ? 0.6 : 1, transition: 'transform 0.2s, box-shadow 0.2s', boxShadow: '0 4px 15px rgba(212,175,55,0.3)' }}
                        onMouseOver={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(212,175,55,0.4)'; }}
                        onMouseOut={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 15px rgba(212,175,55,0.3)'; }}
                      >
                        🚀 Tampilkan Soal
                      </button>
                    ) : (
                      <>
                        {timerRunning ? (
                          <button onClick={handleSelesai} style={{ padding: '12px 24px', background: `${C.ok}15`, border: `1px solid ${C.ok}40`, borderRadius: 12, color: C.ok, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>✓ Selesai</button>
                        ) : (
                          <button 
                            onClick={() => { const currentSesi = sessionHistory.find(s => s.id === currentSesiId); if (currentSesi) exportToPDF(currentSesi); }} 
                            style={{ padding: '12px 24px', background: `${C.gold}15`, border: `1px solid ${C.gold}40`, borderRadius: 12, color: C.gold, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
                          >
                            🖨️ Cetak PDF
                          </button>
                        )}
                        <button
                          onClick={handleRegenerate}
                          disabled={loading}
                          style={{ padding: '12px 24px', background: `${C.warn}15`, border: `1px solid ${C.warn}40`, borderRadius: 12, color: C.warn, fontSize: 14, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'inherit', opacity: loading ? 0.6 : 1 }}
                        >
                          🔁 Ulang
                        </button>
                        <button onClick={handleSesiBaru} style={{ padding: '12px 24px', background: '#FFFFFF', border: `1px solid ${C.err}50`, borderRadius: 12, color: C.err, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>🔄 Baru</button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {view === 'bank' && (
          <div>
            <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: 14, marginBottom: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select value={bankFilterJuz} onChange={e => setBankFilterJuz(e.target.value)} style={{ ...inpStyle, width: 'auto' }}>
                <option value="all">Semua Juz</option>
                {juzList.map(j => <option key={j} value={j}>Juz {j}</option>)}
              </select>
              <input placeholder="Cari surah..." value={bankSearch} onChange={e => setBankSearch(e.target.value)} style={{ ...inpStyle, flex: 1, minWidth: 140 }} />
              <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{filteredBank.length} ayat</span>
            </div>
            <div style={{ maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredBank.map(a => (
                <div key={a.id} style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 5, minWidth: 130, flexShrink: 0 }}>
                    <span style={{ fontSize: 11, color: C.gold, background: `${C.gold}15`, padding: '2px 6px', borderRadius: 4 }}>J{a.juz}</span>
                    <span style={{ fontSize: 11, color: C.dim }}>H{a.halaman}</span>
                    <span style={{ fontSize: 11, color: LEVEL_COLOR[a.level], background: `${LEVEL_COLOR[a.level]}15`, padding: '2px 6px', borderRadius: 4 }}>{a.level}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, color: C.muted, marginBottom: 2 }}>{a.surah} : {a.nomor_ayat}</div>
                    <div style={{ fontFamily: "'Amiri', serif", direction: 'rtl', textAlign: 'right', fontSize: 17, lineHeight: 1.6, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.teks_ayat}
                    </div>
                  </div>
                </div>
              ))}
              {filteredBank.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: C.muted }}>Tidak ada data ditemukan.</div>}
            </div>
          </div>
        )}

        {view === 'history' && (
          <div>
            <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: 14, marginBottom: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <input placeholder="Cari riwayat santri..." value={bankSearch} onChange={e => setBankSearch(e.target.value)} style={{ ...inpStyle, flex: 1 }} />
              <span style={{ fontSize: 12, color: C.muted }}>{sessionHistory.length} sesi</span>
            </div>
            {sessionHistory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <div style={{ fontSize: 40, marginBottom: 10 }}>📜</div>
                <p style={{ color: C.muted }}>Belum ada sesi ujian tersimpan.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filteredHistory.map(sesi => {
                  const statusColor = sesi.status === 'selesai' ? (sesi.keterangan === 'lulus' ? C.ok : C.err) : C.muted;
                  return (
                    <div key={sesi.id} style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: 16 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <div style={{ fontWeight: 700, color: C.text, fontSize: 14 }}>{sesi.santri_name ?? 'Tidak dicatat'} — Juz {sesi.juz}</div>
                          <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{sesi.tipe_ujian || 'Pekanan'} · Paket {sesi.paket || '-'} · {new Date(sesi.generated_at).toLocaleString('id-ID')}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button onClick={() => exportToPDF(sesi)} style={{ background: 'transparent', border: `1px solid ${C.gold}40`, color: C.gold, padding: '4px 8px', borderRadius: 6, fontSize: 11, cursor: 'pointer' }}>🖨️ PDF</button>
                          {canManageQuestionBank && (
                            <button 
                              onClick={() => handleDeleteHistory(sesi.id!, sesi.santri_name ?? 'Tidak dicatat')} 
                              style={{ 
                                background: `${C.err}15`, 
                                border: `1px solid ${C.err}40`, 
                                color: C.err, 
                                padding: '4px 8px', 
                                borderRadius: 6, 
                                fontSize: 11, 
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = `${C.err}30`;
                                e.currentTarget.style.borderColor = C.err;
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = `${C.err}15`;
                                e.currentTarget.style.borderColor = `${C.err}40`;
                              }}
                            >
                              🗑️ Hapus
                            </button>
                          )}
                          {sesi.rata_rata !== undefined && <span style={{ fontSize: 20, fontWeight: 700, color: statusColor }}>{sesi.rata_rata}</span>}
                          <span style={{ fontSize: 11, background: `${statusColor}20`, border: `1px solid ${statusColor}40`, borderRadius: 5, padding: '2px 9px', color: statusColor, fontWeight: 700 }}>{sesi.status === 'selesai' ? (sesi.keterangan ?? 'selesai').toUpperCase() : 'AKTIF'}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {(sesi.soal ?? []).map(q => (
                          <span key={q.id} style={{ fontSize: 11, background: `${TIPE_COLOR[q.tipe] ?? C.gold}20`, border: `1px solid ${TIPE_COLOR[q.tipe] ?? C.gold}35`, borderRadius: 5, padding: '2px 8px', color: TIPE_COLOR[q.tipe] ?? C.gold }}>{q.tipe}{q.skor !== undefined && q.skor !== null ? ` (${q.skor})` : ''}</span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {view === 'tambah' && (          <div>
            <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: 20 }}>
              <h3 style={{ margin: '0 0 16px', color: C.gold, fontSize: 16 }}>Tambah Ayat ke Bank Soal</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>Pilih Juz</div>
                  <select 
                    value={newAyat.juz ?? ''} 
                    onChange={e => {
                      const val = Number(e.target.value);
                      setNewAyat({ juz: val, level: 'mudah' }); // Reset others on juz change
                    }} 
                    style={inpStyle}
                  >
                    <option value="">Pilih Juz...</option>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map(j => (
                      <option key={j} value={j}>Juz {j}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>Nama Surah (dalam Juz)</div>
                  <select 
                    value={newAyat.nomor_surah ?? ''} 
                    disabled={!newAyat.juz}
                    onChange={e => {
                      const val = Number(e.target.value);
                      setNewAyat(p => ({ 
                        ...p, 
                        nomor_surah: val,
                        surah: SURAH_NAMES[val],
                        halaman: undefined,
                        nomor_ayat: undefined
                      }));
                    }} 
                    style={{ ...inpStyle, opacity: !newAyat.juz ? 0.5 : 1 }}
                  >
                    <option value="">Pilih Surah...</option>
                    {newAyat.juz && (() => {
                      const j = JUZ_MAPPING[newAyat.juz - 1];
                      const options = [];
                      for (let n = j.start.surah_number; n <= j.end.surah_number; n++) {
                        options.push(<option key={n} value={n}>{n}. {SURAH_NAMES[n]}</option>);
                      }
                      return options;
                    })()}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>Halaman (dalam Surah & Juz)</div>
                  <select 
                    value={newAyat.halaman ?? ''} 
                    disabled={!newAyat.nomor_surah}
                    onChange={e => {
                      const val = Number(e.target.value);
                      setNewAyat(p => ({ ...p, halaman: val, nomor_ayat: undefined }));
                    }} 
                    style={{ ...inpStyle, opacity: !newAyat.nomor_surah ? 0.5 : 1 }}
                  >
                    <option value="">Pilih Halaman...</option>
                    {newAyat.nomor_surah && newAyat.juz && (() => {
                      const j = JUZ_MAPPING[newAyat.juz - 1];
                      const sRange = SURAH_PAGE_MAPPING[newAyat.nomor_surah];
                      if (!sRange) return null;
                      
                      const start = Math.max(j.start_page, sRange[0]);
                      const end = Math.min(j.end_page, sRange[1]);
                      
                      const options = [];
                      for (let p = start; p <= end; p++) {
                        options.push(<option key={p} value={p}>Halaman {p}</option>);
                      }
                      return options;
                    })()}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>Nomor Ayat</div>
                  <select 
                    value={newAyat.nomor_ayat ?? ''} 
                    disabled={!newAyat.halaman || loadingAyats}
                    onChange={e => {
                      const val = Number(e.target.value);
                      const selected = availableAyats.find(a => a.nomor === val);
                      const autoLevel = deriveLevelFromText(selected?.text || '');
                      setNewAyat(p => ({ 
                        ...p, 
                        nomor_ayat: val,
                        teks_ayat: selected?.text || '',
                        potongan_tengah: selected?.text ? selected.text.split(' ').slice(0, 3).join(' ') : '',
                        level: autoLevel
                      }));
                    }} 
                    style={{ ...inpStyle, opacity: !newAyat.halaman ? 0.5 : 1 }}
                  >
                    <option value="">{loadingAyats ? 'Memuat...' : 'Pilih Ayat...'}</option>
                    {availableAyats.map(a => (
                      <option key={a.nomor} value={a.nomor}>Ayat {a.nomor}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>Level Kesulitan</div>
                  <select value={newAyat.level ?? 'mudah'} onChange={e => setNewAyat(p => ({ ...p, level: e.target.value as BankSoalItem['level'] }))} style={inpStyle}>
                    <option value="mudah">Mudah</option>
                    <option value="sedang">Sedang</option>
                    <option value="sulit">Sulit</option>
                  </select>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 4 }}>Otomatis dari panjang ayat, tetap bisa diubah manual.</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <div style={{ fontSize: 10, color: C.gold, background: `${C.gold}15`, padding: '8px 12px', borderRadius: 6, width: '100%' }}>
                    {newAyat.juz && newAyat.nomor_surah ? (
                      <>Ref: <b>QS. {newAyat.surah}</b> (Juz {newAyat.juz})</>
                    ) : 'Silakan pilih Juz & Surah'}
                  </div>
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>Teks Ayat (Arab)</div>
                <textarea value={newAyat.teks_ayat ?? ''} onChange={e => setNewAyat(p => ({ ...p, teks_ayat: e.target.value }))} rows={3} style={{ ...inpStyle, resize: 'vertical', fontFamily: "'Amiri', serif", fontSize: 20, direction: 'rtl', textAlign: 'right', lineHeight: 1.8 }} placeholder="بِسْمِ اللَّهِ..." />
              </div>
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>Potongan Tengah (awal ayat untuk soal)</div>
                <input value={newAyat.potongan_tengah ?? ''} onChange={e => setNewAyat(p => ({ ...p, potongan_tengah: e.target.value }))} style={{ ...inpStyle, fontFamily: "'Amiri', serif", fontSize: 16, direction: 'rtl' }} placeholder="Bagian awal ayat saja..." />
              </div>
              <button onClick={handleTambahAyat} disabled={addLoading} style={{ padding: '10px 28px', background: addSuccess ? `${C.ok}22` : `linear-gradient(135deg, ${C.gold}, ${C.goldD})`, border: addSuccess ? `1px solid ${C.ok}` : 'none', borderRadius: 8, color: addSuccess ? C.ok : '#FFFFFF', fontSize: 14, fontWeight: 700, cursor: addLoading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>{addLoading ? 'Menyimpan...' : addSuccess ? '✓ Tersimpan!' : '＋ Simpan Soal'}</button>
            </div>
          </div>
        )}

        {/* ══════════ AUTO-SEED ══════════ */}
        {view === 'seed' && (
          <div>
            <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: 20, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <span style={{ fontSize: 22 }}>⚡</span>
                <div>
                  <h3 style={{ margin: 0, color: C.gold, fontSize: 16 }}>Auto-Seed Bank Soal</h3>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                    Ambil data ayat otomatis dari API quran.com dan simpan ke Firebase sekaligus
                  </div>
                </div>
                <div style={{ marginLeft: 'auto', fontSize: 12, color: C.muted, background: C.bg, padding: '4px 10px', borderRadius: 6, border: `1px solid ${C.cardB}` }}>
                  {bankSoal.length} ayat tersimpan
                </div>
              </div>

              {/* Mode pilih */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Mode Seed</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['juz', 'all'] as const).map(m => (
                    <button
                      key={m}
                      onClick={() => setSeedMode(m)}
                      style={{
                        padding: '8px 18px',
                        borderRadius: 8,
                        border: `1px solid ${seedMode === m ? C.gold : C.dim}`,
                        background: seedMode === m ? `${C.gold}18` : C.bg,
                        color: seedMode === m ? C.gold : C.muted,
                        fontSize: 13,
                        fontWeight: seedMode === m ? 700 : 400,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        transition: 'all .15s',
                      }}
                    >
                      {m === 'juz' ? '📌 Pilih Juz Tertentu' : '📦 Semua Juz (1–30)'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pilih Juz (hanya jika mode juz) */}
              {seedMode === 'juz' && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Pilih Juz ({seedJuzList.length} dipilih)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map(j => {
                      const isSelected = seedJuzList.includes(j);
                      const existingCount = bankSoal.filter(b => b.juz === j).length;
                      return (
                        <button
                          key={j}
                          onClick={() => setSeedJuzList(prev =>
                            isSelected ? prev.filter(x => x !== j) : [...prev, j]
                          )}
                          title={`${existingCount} ayat tersimpan`}
                          style={{
                            width: 44, height: 44,
                            borderRadius: 8,
                            border: `1px solid ${isSelected ? C.gold : C.dim}`,
                            background: isSelected ? `${C.gold}22` : C.bg,
                            color: isSelected ? C.gold : existingCount > 0 ? C.ok : C.muted,
                            fontSize: 12,
                            fontWeight: isSelected ? 700 : 400,
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            position: 'relative',
                            transition: 'all .12s',
                          }}
                        >
                          {j}
                          {existingCount > 0 && (
                            <span style={{
                              position: 'absolute', top: -4, right: -4,
                              background: C.ok, color: '#000',
                              borderRadius: '50%', width: 14, height: 14,
                              fontSize: 8, fontWeight: 700,
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>✓</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => setSeedJuzList(Array.from({ length: 30 }, (_, i) => i + 1))}
                      style={{ fontSize: 11, color: C.gold, background: 'transparent', border: `1px solid ${C.goldD}`, borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}
                    >Pilih Semua</button>
                    <button
                      onClick={() => setSeedJuzList([])}
                      style={{ fontSize: 11, color: C.muted, background: 'transparent', border: `1px solid ${C.dim}`, borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}
                    >Reset</button>
                    <button
                      onClick={() => {
                        const emptyJuz = Array.from({ length: 30 }, (_, i) => i + 1)
                          .filter(j => bankSoal.filter(b => b.juz === j).length === 0);
                        setSeedJuzList(emptyJuz);
                      }}
                      style={{ fontSize: 11, color: C.warn, background: 'transparent', border: `1px solid ${C.warn}50`, borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}
                    >Hanya yang Kosong</button>
                  </div>
                </div>
              )}

              {/* Opsi overwrite */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={seedOverwrite}
                    onChange={e => setSeedOverwrite(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: C.warn, cursor: 'pointer' }}
                  />
                  <div>
                    <span style={{ fontSize: 13, color: seedOverwrite ? C.warn : C.muted, fontWeight: seedOverwrite ? 700 : 400 }}>
                      Timpa data yang sudah ada (overwrite)
                    </span>
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                      Jika dicentang, ayat yang sudah ada akan ditambah lagi (duplikat). Biarkan kosong untuk skip duplikat.
                    </div>
                  </div>
                </label>
              </div>

              {/* Info ringkasan */}
              <div style={{ background: C.bg, border: `1px solid ${C.cardB}`, borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 12, color: C.muted, lineHeight: 1.8 }}>
                <div>📡 <b style={{ color: C.text }}>Sumber:</b> api.quran.com — teks Uthmani resmi</div>
                <div>🔢 <b style={{ color: C.text }}>Estimasi:</b> ~{(seedMode === 'all' ? 30 : seedJuzList.length) * 200} ayat ({seedMode === 'all' ? 30 : seedJuzList.length} Juz × ~200 ayat/juz)</div>
                <div>⏱ <b style={{ color: C.text }}>Waktu:</b> ~{Math.ceil((seedMode === 'all' ? 30 : seedJuzList.length) * 0.5)} menit</div>
                <div>🔒 <b style={{ color: C.text }}>Duplikat:</b> {seedOverwrite ? 'Akan ditambah ulang' : 'Dilewati otomatis'}</div>
              </div>

              {/* Tombol mulai */}
              <button
                onClick={handleAutoSeed}
                disabled={seedLoading || (seedMode === 'juz' && seedJuzList.length === 0)}
                style={{
                  padding: '12px 32px',
                  background: seedLoading
                    ? `${C.muted}22`
                    : `linear-gradient(135deg, ${C.gold}, ${C.goldD})`,
                  border: 'none',
                  borderRadius: 10,
                  color: seedLoading ? C.muted : '#FFFFFF',
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: seedLoading || (seedMode === 'juz' && seedJuzList.length === 0) ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                  opacity: seedMode === 'juz' && seedJuzList.length === 0 ? 0.5 : 1,
                  transition: 'all .2s',
                }}
              >
                {seedLoading ? '⏳ Sedang Proses...' : '⚡ Mulai Auto-Seed'}
              </button>
            </div>

            {/* Progress bar */}
            {seedLoading && seedProgress && (
              <div style={{ background: C.card, border: `1px solid ${C.cardB}`, borderRadius: 10, padding: 20, marginBottom: 14 }}>
                <div style={{ fontSize: 13, color: C.text, marginBottom: 10, fontWeight: 600 }}>
                  {seedProgress.label}
                </div>
                <div style={{ height: 8, background: C.cardB, borderRadius: 4, overflow: 'hidden', marginBottom: 8 }}>
                  <div style={{
                    width: `${Math.round((seedProgress.current / seedProgress.total) * 100)}%`,
                    height: '100%',
                    background: `linear-gradient(90deg, ${C.gold}, ${C.ok})`,
                    borderRadius: 4,
                    transition: 'width .4s ease',
                  }} />
                </div>
                <div style={{ fontSize: 11, color: C.muted }}>
                  Juz {seedProgress.current} dari {seedProgress.total} ({Math.round((seedProgress.current / seedProgress.total) * 100)}%)
                </div>
              </div>
            )}

            {/* Hasil */}
            {seedResult && !seedLoading && (
              <div style={{
                background: seedResult.errors > 0 ? `${C.warn}12` : `${C.ok}12`,
                border: `1px solid ${seedResult.errors > 0 ? C.warn : C.ok}40`,
                borderRadius: 10,
                padding: 20,
              }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: seedResult.errors > 0 ? C.warn : C.ok, marginBottom: 12 }}>
                  {seedResult.errors > 0 ? '⚠ Selesai dengan beberapa error' : '✓ Auto-Seed Berhasil!'}
                </div>
                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 28, fontWeight: 800, color: C.ok }}>{seedResult.added}</div>
                    <div style={{ fontSize: 11, color: C.muted }}>Ayat ditambahkan</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 28, fontWeight: 800, color: C.muted }}>{seedResult.skipped}</div>
                    <div style={{ fontSize: 11, color: C.muted }}>Dilewati (duplikat)</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 28, fontWeight: 800, color: C.err }}>{seedResult.errors}</div>
                    <div style={{ fontSize: 11, color: C.muted }}>Error</div>
                  </div>
                </div>
                <div style={{ marginTop: 14, fontSize: 12, color: C.muted }}>
                  Bank soal sekarang memiliki <b style={{ color: C.gold }}>{bankSoal.length}</b> ayat tersimpan.
                  Pergi ke tab <b style={{ color: C.gold }}>📚 Bank Soal</b> untuk melihat hasilnya.
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ══════════ MODAL TAJWID (SIPELTA STYLE) ══════════ */}
      {showTajwidModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 2000, backdropFilter: 'blur(4px)', padding: 20
        }}>
          <div style={{
            background: '#FFFFFF', borderRadius: 12, overflow: 'hidden',
            maxWidth: 800, width: '100%', animation: 'fadeIn .3s ease',
            boxShadow: '0 25px 60px rgba(0,0,0,0.3)', color: '#333'
          }}>
            {/* Header */}
            <div style={{ 
              background: 'linear-gradient(90deg, #6366F1 0%, #A855F7 100%)', 
              padding: '18px 25px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, color: '#FFF', fontSize: 22, fontWeight: 700 }}>Penilaian Tajwid</h2>
              <button onClick={() => setShowTajwidModal(false)} style={{ background: 'transparent', border: 'none', color: '#FFF', fontSize: 24, cursor: 'pointer' }}>×</button>
            </div>

            <div style={{ padding: 25, maxHeight: '80vh', overflowY: 'auto' }}>
              {/* Info Santri */}
              <div style={{ background: '#F8FAFC', borderLeft: '4px solid #6366F1', padding: '15px 20px', borderRadius: 6, marginBottom: 25 }}>
                <div style={{ fontSize: 14, color: '#64748B', marginBottom: 5 }}><b>Santri:</b> {selectedStudent?.nama || 'Barkha Ramadhana'}</div>
                <div style={{ fontSize: 14, color: '#64748B' }}><b>Surah:</b> Juz {selectedJuz}, Paket {selectedPackage}</div>
              </div>

              {/* Kategori */}
              {[
                { id: 'mad', label: 'Mad (المد)' },
                { id: 'idghom', label: 'Idghom (الإدغام)' },
                { id: 'izhar', label: 'Izhar (الإظهار)' },
                { id: 'ikhfa', label: 'Ikhfa (الإخفاء)' },
                { id: 'iqlab', label: 'Iqlab (الإقلاب)' },
                { id: 'qolqolah', label: 'Qolqolah (القلقلة)' },
                { id: 'makhraj', label: 'Makhroj Huruf (مخرج الحروف)' },
                { id: 'sifat', label: 'Sifatul Huruf (صفة الحروف)' },
              ].map(cat => (
                <div key={cat.id} style={{ marginBottom: 25 }}>
                  <label style={{ display: 'block', marginBottom: 12, fontSize: 16, fontWeight: 700, color: '#1E293B' }}>{cat.label}</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    {['Sangat Baik', 'Baik', 'Cukup', 'Kurang'].map(val => {
                      const colors: Record<string, string> = {
                        'Sangat Baik': '#10B981', // Green
                        'Baik': '#6366F1',        // Indigo
                        'Cukup': '#F59E0B',       // Amber
                        'Kurang': '#EF4444'       // Rose
                      };
                      const isActive = (tajwidAssessments[cat.id] || 'Sangat Baik') === val;
                      const activeColor = colors[val];
                      
                      return (
                        <button
                          key={val}
                          onClick={() => setTajwidAssessments(p => ({ ...p, [cat.id]: val }))}
                          style={{
                            padding: '10px 5px',
                            borderRadius: 8,
                            border: `1px solid ${isActive ? activeColor : '#E2E8F0'}`,
                            background: isActive ? activeColor : '#FFF',
                            color: isActive ? '#FFF' : '#475569',
                            fontSize: 13,
                            fontWeight: 700,
                            cursor: 'pointer',
                            transition: 'all .2s',
                            boxShadow: isActive ? `0 4px 10px ${activeColor}40` : 'none'
                          }}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div style={{ marginTop: 30 }}>
                <label style={{ display: 'block', marginBottom: 10, fontSize: 14, fontWeight: 700, color: '#1E293B' }}>Catatan Penguji</label>
                <textarea 
                  value={tajwidNotes}
                  onChange={e => setTajwidNotes(e.target.value)}
                  placeholder="Tuliskan catatan detail mengenai bacaan santri..."
                  style={{ width: '100%', padding: 15, borderRadius: 8, border: '1px solid #E2E8F0', height: 100, fontSize: 14, color: '#333', outline: 'none' }}
                />
              </div>

              <div style={{ 
                marginTop: 30, background: '#F1F5F9', padding: 20, borderRadius: 12, 
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #E2E8F0'
              }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: '#64748B' }}>TOTAL NILAI TAJWID:</span>
                <span style={{ fontSize: 32, fontWeight: 800, color: '#F59E0B' }}>
                  {(() => {
                    const weights: Record<string, number> = { 'Sangat Baik': 12.5, 'Baik': 10, 'Cukup': 7.5, 'Kurang': 5 };
                    let total = 0;
                    ['mad', 'idghom', 'izhar', 'ikhfa', 'iqlab', 'qolqolah', 'makhraj', 'sifat'].forEach(c => {
                      total += weights[tajwidAssessments[c] || 'Sangat Baik'];
                    });
                    return total;
                  })()} / 100
                </span>
              </div>
            </div>

            {/* Footer */}
            <div style={{ padding: '20px 25px', display: 'flex', gap: 15, background: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
              <button
                onClick={() => setShowTajwidModal(false)}
                style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid #CBD5E1', borderRadius: 10, color: '#64748B', cursor: 'pointer', fontWeight: 600 }}
              >
                Batal
              </button>
              <button
                onClick={finalizeExam}
                style={{ 
                  flex: 3, padding: '14px', 
                  background: '#F59E0B', 
                  border: 'none', borderRadius: 10, color: '#FFF', 
                  cursor: 'pointer', fontWeight: 800, fontSize: 16,
                  boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
                }}
              >
                Simpan & Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BankSoalPage;
