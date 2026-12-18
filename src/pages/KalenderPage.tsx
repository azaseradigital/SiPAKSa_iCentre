import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
// Kegiatan PEKANAN kalender disimpan di D1 sebagai dokumen tanpa tabel
// (app_documents, koleksi 'kalender_pekanan') karena bentuknya (dow/jam/menit/
// durasi) tidak cocok dengan tabel academic_calendar_events. Shim punya nama
// fungsi sama dengan modul Realtime Database lama, jadi pola pemanggilan di
// halaman ini tetap sama. Agenda pendidikan (kalender akademik) memakai rute
// khusus /api/calendar — lihat loadAcademicEvents() di bawah.
import { ref, get, set, remove, push } from '@/services/d1/rtdbShim';
// Operasi massal (hapus banyak / seed sekaligus) memakai docsApi agar sekali jalan.
import { docsApi } from '@/services/d1/docStore';
// Profil pengguna (santri aktif orang tua) dibaca dari tabel D1 `users`.
import { getUserProfile } from '@/services/userProfileService';
import { getStudents } from '@/services/globalStudentCache';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import * as XLSX from 'xlsx';
import { normalizeAcademicTp, buildAcademicPresetEventsForTp, getEventDisplayAbbr, canEditKalender } from './kalenderAcademicUtils';
import { 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Trash2, 
  Edit, 
  Info, 
  Clock, 
  Search, 
  SlidersHorizontal, 
  X, 
  CheckSquare, 
  Square, 
  CalendarDays, 
  Layers,
  Share2,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface CalendarEvent {
  id: string;
  title: string;
  cat: 'akademik' | 'ibadah' | 'admin' | 'evaluasi';
  dow: number; // 0 = Ahad, 1 = Senin, ... 6 = Sabtu
  h: number; // 6 - 21
  m: number; // 0 - 59
  dur: number; // duration in minutes
  desc?: string;
  date?: string; // YYYY-MM-DD for date-specific events
  lembaga?: string;
}

interface AcademicEvent {
  id: string;
  title: string;
  abbr?: string; // Singkatan untuk ditampilkan di cell kalender
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  cat: 'akademik' | 'ujian' | 'libur' | 'kegiatan';
  desc?: string;
  lembaga?: string;
  tp?: string;
}

const ACADEMIC_CATS = [
  { cat: 'akademik', label: 'Akademik', bg: 'bg-sky-50 dark:bg-sky-950/30', border: 'border-sky-300 dark:border-sky-800', text: 'text-sky-800 dark:text-sky-400', badge: 'bg-sky-500 text-white' },
  { cat: 'ujian', label: 'Ujian / Evaluasi', bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-300 dark:border-amber-800', text: 'text-amber-800 dark:text-amber-400', badge: 'bg-amber-500 text-white' },
  { cat: 'libur', label: 'Libur Resmi', bg: 'bg-rose-50 dark:bg-rose-950/30', border: 'border-rose-300 dark:border-rose-800', text: 'text-rose-800 dark:text-rose-400', badge: 'bg-rose-500 text-white' },
  { cat: 'kegiatan', label: 'Kegiatan Pondok', bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-300 dark:border-emerald-800', text: 'text-emerald-800 dark:text-emerald-400', badge: 'bg-emerald-500 text-white' }
];

const DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAYS_FULL = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const HOURS_START = 6;
const HOURS_END = 21;
const SLOT_H = 56;

const CATS_INFO = [
  { cat: 'akademik', label: 'Akademik', bg: 'bg-sky-50 dark:bg-sky-950/30', border: 'border-sky-350 dark:border-sky-800', text: 'text-sky-800 dark:text-sky-300' },
  { cat: 'ibadah', label: 'Ibadah & Kegiatan', bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-350 dark:border-emerald-800', text: 'text-emerald-800 dark:text-emerald-300' },
  { cat: 'admin', label: 'Administrasi', bg: 'bg-rose-50 dark:bg-rose-950/30', border: 'border-rose-350 dark:border-rose-800', text: 'text-rose-800 dark:text-rose-300' },
  { cat: 'evaluasi', label: 'Evaluasi', bg: 'bg-amber-50/70 dark:bg-amber-950/30', border: 'border-amber-350 dark:border-amber-800', text: 'text-amber-800 dark:text-amber-300' },
];

const PRESET_EVENTS: Omit<CalendarEvent, 'id'>[] = [
  { dow: 0, h: 7, m: 0, dur: 60, title: 'Shalat Dhuha berjamaah', cat: 'ibadah', desc: 'Melatih kedisiplinan ibadah sunnah di masjid' },
  { dow: 1, h: 8, m: 0, dur: 90, title: 'Rapat koordinasi staf', cat: 'admin', desc: 'Rapat mingguan evaluasi program pengajaran' },
  { dow: 1, h: 10, m: 0, dur: 120, title: 'Ujian Tahfidz MTA', cat: 'evaluasi', desc: 'Ujian berkala hafalan santri di Aula Utama' },
  { dow: 1, h: 14, m: 0, dur: 60, title: 'Halaqah pembina asrama', cat: 'ibadah', desc: 'Konsolidasi berkala pembina asrama' },
  { dow: 2, h: 8, m: 0, dur: 60, title: 'Input nilai diniyah', cat: 'admin', desc: 'Pengisian rapor nilai kepondokan' },
  { dow: 2, h: 9, m: 30, dur: 90, title: 'KBM Nahwu & Sharaf', cat: 'akademik', desc: 'Pelajaran tata bahasa Arab dasar' },
  { dow: 3, h: 7, m: 30, dur: 60, title: 'Muhadarah santri', cat: 'ibadah', desc: 'Latihan pidato 3 bahasa' },
  { dow: 3, h: 10, m: 0, dur: 60, title: 'Supervisi kelas diniyah', cat: 'akademik', desc: 'Pemantauan kualitas KBM oleh Tim Kurikulum' },
  { dow: 3, h: 13, m: 0, dur: 90, title: 'Piket guru jaga', cat: 'admin', desc: 'Tugas monitoring kedisiplinan siang hari' },
  { dow: 4, h: 8, m: 0, dur: 120, title: 'KBM umum SMP-ITA', cat: 'akademik', desc: 'KBM reguler mata pelajaran umum tingkat SMP' },
  { dow: 4, h: 15, m: 0, dur: 60, title: 'Evaluasi kurikulum bulanan', cat: 'evaluasi', desc: 'Rapat koordinasi khusus kurikulum' },
  { dow: 5, h: 7, m: 0, dur: 60, title: 'Kultum & dzikir pagi', cat: 'ibadah', desc: 'Kajian singkat setelah Shubuh' },
  { dow: 5, h: 8, m: 30, dur: 90, title: 'PTS semester genap', cat: 'evaluasi', desc: 'Penilaian Tengah Semester' },
  { dow: 5, h: 13, m: 0, dur: 30, title: 'Shalat Jumat berjamaah', cat: 'ibadah', desc: 'Kewajiban Shalat Jumat santri & asatidzah' },
  { dow: 6, h: 9, m: 0, dur: 60, title: 'Kegiatan ekstra kurikuler', cat: 'akademik', desc: 'Pramuka, memanah, bela diri, atau kaligrafi' },
];

// ============================================================
// KALENDER PENDIDIKAN SMAITA AT TAUHID TP 2025/2026
// Sumber: "KALENDER AKADEMIK SMAITA AT TAUHID 25-26.xlsx"
// Sheet: NEW KALENDER AKADEMIK
// ============================================================
const PRESET_ACADEMIC_EVENTS: Omit<AcademicEvent, 'id'>[] = [
  { title: 'Libur Akhir Tahun Ajaran 2024/2025', startDate: '2025-07-01', endDate: '2025-07-11', cat: 'libur', desc: 'Libur Akhir Tahun Ajaran 2024/2025', lembaga: 'all' },
  { title: 'Genre Sekolah dan Pra MPLS Murid Baru', startDate: '2025-07-11', endDate: '2025-07-11', cat: 'kegiatan', desc: 'Genre Sekolah dan Pra MPLS Murid Baru', lembaga: 'all' },
  { title: 'AMT Guru Karyawan', startDate: '2025-07-12', endDate: '2025-07-12', cat: 'kegiatan', desc: 'AMT Guru Karyawan', lembaga: 'all' },
  { title: 'Hari Pertama masuk Sekolah T.P 2025/2026', startDate: '2025-07-14', endDate: '2025-07-14', cat: 'akademik', desc: 'Hari Pertama masuk Sekolah T.P 2025/2026', lembaga: 'all' },
  { title: 'MPLS Tahun pelajaran Baru 2025/2026', startDate: '2025-07-14', endDate: '2025-07-18', cat: 'kegiatan', desc: 'MPLS Tahun pelajaran Baru 2025/2026', lembaga: 'all' },
  { title: 'Bela Negara', startDate: '2025-07-21', endDate: '2025-07-23', cat: 'kegiatan', desc: 'Bela Negara', lembaga: 'all' },
  { title: 'Hari Anak Nasional', startDate: '2025-07-23', endDate: '2025-07-23', cat: 'kegiatan', desc: 'Hari Anak Nasional', lembaga: 'all' },
  { title: 'Jaksa Masuk Sekolah', startDate: '2025-08-05', endDate: '2025-08-05', cat: 'kegiatan', desc: 'Jaksa Masuk Sekolah', lembaga: 'all' },
  { title: 'Hari Konversi Alam Nasional', startDate: '2025-08-10', endDate: '2025-08-10', cat: 'kegiatan', desc: 'Hari Konversi Alam Nasional', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2025-08-15', endDate: '2025-08-15', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' },
  { title: 'Hari Kemerdekaan RI ke- 80', startDate: '2025-08-17', endDate: '2025-08-17', cat: 'libur', desc: 'Hari Kemerdekaan RI ke- 80', lembaga: 'all' },
  { title: 'Gladi Bersih ANBK', startDate: '2025-08-18', endDate: '2025-08-21', cat: 'ujian', desc: 'Gladi Bersih ANBK', lembaga: 'all' },
  { title: 'Asesmen Nasional SMP/MTs', startDate: '2025-08-25', endDate: '2025-08-28', cat: 'ujian', desc: 'Asesmen Nasional SMP/MTs', lembaga: 'all' },
  { title: 'POR Siswa Kota Yogyakarta', startDate: '2025-09-01', endDate: '2025-09-04', cat: 'kegiatan', desc: 'POR Siswa Kota Yogyakarta', lembaga: 'all' },
  { title: 'Maulid Nabi Muhammad SAW', startDate: '2025-09-05', endDate: '2025-09-05', cat: 'libur', desc: 'Maulid Nabi Muhammad SAW', lembaga: 'all' },
  { title: 'Gerakan Reresik (GENRE) Sekolah', startDate: '2025-09-19', endDate: '2025-09-19', cat: 'kegiatan', desc: 'Gerakan Reresik (GENRE) Sekolah', lembaga: 'all' },
  { title: 'Pelaksanaan Sulingjar', startDate: '2025-09-30', endDate: '2025-09-30', cat: 'akademik', desc: 'Pelaksanaan Sulingjar', lembaga: 'all' },
  { title: 'Rangkaian Lustrum Mabelta', startDate: '2025-10-02', endDate: '2025-10-06', cat: 'kegiatan', desc: 'Rangkaian Lustrum Mabelta', lembaga: 'all' },
  { title: 'HUT SMPN 15 Yogyakarta ke 50', startDate: '2025-10-05', endDate: '2025-10-05', cat: 'kegiatan', desc: 'HUT SMPN 15 Yogyakarta ke 50', lembaga: 'all' },
  { title: 'Hari Jadi Kota Yogyakarta', startDate: '2025-10-07', endDate: '2025-10-07', cat: 'kegiatan', desc: 'Hari Jadi Kota Yogyakarta', lembaga: 'all' },
  { title: 'Asesmen Sumatif Tengah Semester', startDate: '2025-10-13', endDate: '2025-10-17', cat: 'ujian', desc: 'Asesmen Sumatif Tengah Semester', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2025-10-24', endDate: '2025-10-24', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' },
  { title: 'Pembelajaran Projek Lintas Mapel / P5', startDate: '2025-11-10', endDate: '2025-11-24', cat: 'akademik', desc: 'Pembelajaran Projek Lintas Mapel / P5', lembaga: 'all' },
  { title: 'Hari Guru Nasional', startDate: '2025-11-25', endDate: '2025-11-25', cat: 'kegiatan', desc: 'Hari Guru Nasional', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2025-11-28', endDate: '2025-11-28', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' },
  { title: 'Penilaian Sumatif Akhir Semester 1', startDate: '2025-12-03', endDate: '2025-12-10', cat: 'ujian', desc: 'Penilaian Sumatif Akhir Semester 1', lembaga: 'all' },
  { title: 'Porsenitas dan Sosial Worker', startDate: '2025-12-11', endDate: '2025-12-18', cat: 'kegiatan', desc: 'Porsenitas dan Sosial Worker', lembaga: 'all' },
  { title: 'Penerimaan Laporan Hasil Belajar Akhir Sem 1', startDate: '2025-12-19', endDate: '2025-12-19', cat: 'akademik', desc: 'Penerimaan Laporan Hasil Belajar Akhir Sem 1', lembaga: 'all' },
  { title: 'Libur Akhir Semester 1', startDate: '2025-12-22', endDate: '2025-12-31', cat: 'libur', desc: 'Libur Akhir Semester 1', lembaga: 'all' },
  { title: 'Hari Raya Natal', startDate: '2025-12-25', endDate: '2025-12-25', cat: 'libur', desc: 'Hari Raya Natal', lembaga: 'all' },
  { title: 'Tahun Baru 2026', startDate: '2026-01-01', endDate: '2026-01-01', cat: 'libur', desc: 'Tahun Baru 2026', lembaga: 'all' },
  { title: 'Awal masuk semester 2 / Genre Sekolah', startDate: '2026-01-02', endDate: '2026-01-02', cat: 'akademik', desc: 'Awal masuk semester 2 / Genre Sekolah', lembaga: 'all' },
  { title: 'Isro Miroj Nabi Muhammad SAW', startDate: '2026-01-16', endDate: '2026-01-16', cat: 'libur', desc: 'Isro Miroj Nabi Muhammad SAW', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2026-02-06', endDate: '2026-02-06', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' },
  { title: 'Tahun Baru Imlek', startDate: '2026-02-17', endDate: '2026-02-17', cat: 'libur', desc: 'Tahun Baru Imlek', lembaga: 'all' },
  { title: 'Libur Awal Ramadhan 1447 H', startDate: '2026-02-18', endDate: '2026-02-20', cat: 'libur', desc: 'Libur Awal Ramadhan 1447 H', lembaga: 'all' },
  { title: 'Pesantren Ramadhan Kelas VIII', startDate: '2026-02-26', endDate: '2026-02-27', cat: 'kegiatan', desc: 'Pesantren Ramadhan Kelas VIII', lembaga: 'all' },
  { title: 'Pesantren Kelas VII dan IX', startDate: '2026-03-03', endDate: '2026-03-04', cat: 'kegiatan', desc: 'Pesantren Kelas VII dan IX', lembaga: 'all' },
  { title: 'Tes Kemampuan Akademik (tentatif)', startDate: '2026-03-09', endDate: '2026-03-10', cat: 'ujian', desc: 'Tes Kemampuan Akademik (tentatif)', lembaga: 'all' },
  { title: 'Tes Kemampuan Akademik Daerah (tentatif)', startDate: '2026-03-11', endDate: '2026-03-12', cat: 'ujian', desc: 'Tes Kemampuan Akademik Daerah (tentatif)', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2026-03-13', endDate: '2026-03-13', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' },
  { title: 'Libur Akhir Ramadhan 1447 H', startDate: '2026-03-16', endDate: '2026-03-18', cat: 'libur', desc: 'Libur Akhir Ramadhan 1447 H', lembaga: 'all' },
  { title: 'Hari Raya Nyepi', startDate: '2026-03-19', endDate: '2026-03-19', cat: 'libur', desc: 'Hari Raya Nyepi', lembaga: 'all' },
  { title: 'Hari Raya Idul Fitri 1447 H', startDate: '2026-03-20', endDate: '2026-03-21', cat: 'libur', desc: 'Hari Raya Idul Fitri 1447 H', lembaga: 'all' },
  { title: 'Libur Hari Raya Idul Fitri 1447 H', startDate: '2026-03-23', endDate: '2026-03-27', cat: 'libur', desc: 'Libur Hari Raya Idul Fitri 1447 H', lembaga: 'all' },
  { title: 'Wafat Yesus Kristus', startDate: '2026-04-03', endDate: '2026-04-03', cat: 'libur', desc: 'Wafat Yesus Kristus', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2026-04-17', endDate: '2026-04-17', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' },
  { title: 'Kemah Besar Kelas VII', startDate: '2026-04-28', endDate: '2026-04-30', cat: 'kegiatan', desc: 'Kemah Besar Kelas VII', lembaga: 'all' },
  { title: 'Hari Buruh Nasional', startDate: '2026-05-01', endDate: '2026-05-01', cat: 'libur', desc: 'Hari Buruh Nasional', lembaga: 'all' },
  { title: 'Ujian Sekolah', startDate: '2026-05-04', endDate: '2026-05-11', cat: 'ujian', desc: 'Ujian Sekolah', lembaga: 'all' },
  { title: 'Kenaikan Isa Al Masih', startDate: '2026-05-14', endDate: '2026-05-14', cat: 'libur', desc: 'Kenaikan Isa Al Masih', lembaga: 'all' },
  { title: 'Pembelajaran Projek Lintas Mapel / P5', startDate: '2026-05-18', endDate: '2026-05-29', cat: 'akademik', desc: 'Pembelajaran Projek Lintas Mapel / P5', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2026-05-22', endDate: '2026-05-22', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' },
  { title: 'Hari Raya Idul Adha', startDate: '2026-05-27', endDate: '2026-05-27', cat: 'libur', desc: 'Hari Raya Idul Adha', lembaga: 'all' },
  { title: 'Penyembelihan Hewan Qurban', startDate: '2026-05-28', endDate: '2026-05-28', cat: 'kegiatan', desc: 'Penyembelihan Hewan Qurban', lembaga: 'all' },
  { title: 'Hari Raya Waisak', startDate: '2026-05-31', endDate: '2026-05-31', cat: 'libur', desc: 'Hari Raya Waisak', lembaga: 'all' },
  { title: 'Hari Lahir Pancasila', startDate: '2026-06-01', endDate: '2026-06-01', cat: 'libur', desc: 'Hari Lahir Pancasila', lembaga: 'all' },
  { title: 'Kelulusan SMP/ Paket B', startDate: '2026-06-02', endDate: '2026-06-02', cat: 'akademik', desc: 'Kelulusan SMP/ Paket B', lembaga: 'all' },
  { title: 'Penilaian Sumatif Akhir Tahun Kelas VII dan VIII', startDate: '2026-06-08', endDate: '2026-06-15', cat: 'ujian', desc: 'Penilaian Sumatif Akhir Tahun Kelas VII dan VIII', lembaga: 'all' },
  { title: 'Tahun Baru Islam 1448 H', startDate: '2026-06-17', endDate: '2026-06-17', cat: 'libur', desc: 'Tahun Baru Islam 1448 H', lembaga: 'all' },
  { title: 'Penerimaan Laporan Hasil Belajar', startDate: '2026-06-26', endDate: '2026-06-26', cat: 'akademik', desc: 'Penerimaan Laporan Hasil Belajar', lembaga: 'all' },
  { title: 'Libur Akhir Tahun Pelajaran 2025/2026', startDate: '2026-06-29', endDate: '2026-06-30', cat: 'libur', desc: 'Libur Akhir Tahun Pelajaran 2025/2026', lembaga: 'all' },
  { title: 'Libur Akhir Tahun Pelajaran 2025/2026 (Juli)', startDate: '2026-07-01', endDate: '2026-07-10', cat: 'libur', desc: 'Libur Akhir Tahun Pelajaran 2025/2026 (Juli)', lembaga: 'all' },
  { title: 'Hari pertama masuk sekolah T.P 2026/2027', startDate: '2026-07-13', endDate: '2026-07-13', cat: 'akademik', desc: 'Hari pertama masuk sekolah T.P 2026/2027', lembaga: 'all' },
  { title: 'Genre Sekolah', startDate: '2026-07-31', endDate: '2026-07-31', cat: 'kegiatan', desc: 'Genre Sekolah', lembaga: 'all' }
];

const getMonthGridDays = (date: Date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const firstDayOfWeek = firstDay.getDay(); // 0 = Ahad, 1 = Senin...
  const lastDay = new Date(year, month + 1, 0).getDate();
  
  const totalDaysNeeded = firstDayOfWeek + lastDay;
  const totalGridCells = totalDaysNeeded <= 35 ? 35 : 42;
  
  const grid = [];
  const start = new Date(year, month, 1 - firstDayOfWeek);
  for (let i = 0; i < totalGridCells; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    grid.push(d);
  }
  return grid;
};

const formatLocalDate = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

interface KalenderPageProps {
  defaultTab?: 'weekly' | 'academic';
}

export default function KalenderPage({ defaultTab }: KalenderPageProps = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { role, currentUser, position, roles = [], positions = [] } = useAuth();

  // Memeriksa hak akses edit Kalender (Admin, Super Admin, Kepala Sekolah, Kesiswaan, TU)
  const isAdmin = canEditKalender({ role, position, roles, positions });
  const { toast } = useToast();
  const confirm = useConfirm();

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [anchorMonday, setAnchorMonday] = useState<Date>(() => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - (day === 0 ? 6 : day - 1);
    const monday = new Date(today);
    monday.setDate(diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  // Time marker state
  const [currentTime, setCurrentTime] = useState(new Date());

  // Dialog States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  // Share Dialog States
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768 ? 'list' : 'grid';
    }
    return 'grid';
  });

  // Hapus Multi
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [selectedEventIds, setSelectedEventIds] = useState<string[]>([]);

  // Kalender Pendidikan States - Inisialisasi dari URL query atau props
  const tabQuery = searchParams.get('tab')?.toLowerCase();
  const initialTab: 'weekly' | 'academic' = defaultTab || (
    (tabQuery === 'academic' || tabQuery === 'akademik' || tabQuery === 'kaldik' || tabQuery === 'pendidikan') 
      ? 'academic' 
      : 'weekly'
  );

  const [activeMainTab, setActiveMainTab] = useState<'weekly' | 'academic'>(initialTab);
  const [academicViewMode, setAcademicViewMode] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedTP, setSelectedTP] = useState<string>(() => {
    const tpFromQuery = searchParams.get('tp');
    if (tpFromQuery) return normalizeAcademicTp(tpFromQuery);
    const now = new Date();
    const year = now.getFullYear();
    return now.getMonth() < 6 ? `${year - 1}/${year}` : `${year}/${year + 1}`;
  });

  const [academicEvents, setAcademicEvents] = useState<AcademicEvent[]>([]);
  const [academicMonthOffset, setAcademicMonthOffset] = useState<number>(0);
  const [isAcademicFormOpen, setIsAcademicFormOpen] = useState(false);
  const [editingAcademicId, setEditingAcademicId] = useState<string | null>(null);
  
  // Selected day in monthly grid to display lists below it
  const [selectedAcademicDayStr, setSelectedAcademicDayStr] = useState<string>(() => {
    const now = new Date();
    return formatLocalDate(now);
  });

  // Helper to handle lembaga multi-select toggles
  const handleToggleLembaga = (
    val: string, 
    currentSelected: string, 
    setSelected: (v: string) => void
  ) => {
    if (val === 'all') {
      setSelected('all');
      return;
    }
    
    let list = currentSelected === 'all' || !currentSelected
      ? [] 
      : currentSelected.split(',').filter(Boolean);
      
    if (list.includes(val)) {
      list = list.filter(item => item !== val);
    } else {
      list.push(val);
    }
    
    if (list.length === 0 || list.length === 4) {
      setSelected('all');
    } else {
      setSelected(list.join(','));
    }
  };

  // Form Kalender Pendidikan
  const [academicTitle, setAcademicTitle] = useState('');
  const [academicAbbr, setAcademicAbbr] = useState('');
  const [academicCat, setAcademicCat] = useState<'akademik' | 'ujian' | 'libur' | 'kegiatan'>('akademik');
  const [academicStartDate, setAcademicStartDate] = useState('');
  const [academicEndDate, setAcademicEndDate] = useState('');
  const [academicLembaga, setAcademicLembaga] = useState<string>('all');
  const [academicDesc, setAcademicDesc] = useState('');

  // Form Field States
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCat, setFormCat] = useState<string>('akademik');
  const [formType, setFormType] = useState<'weekly' | 'date'>('weekly');
  const [formDate, setFormDate] = useState<string>('');
  const [formDow, setFormDow] = useState<number>(1);
  const [formHour, setFormHour] = useState<number>(8);
  const [formMinute, setFormMinute] = useState<number>(0);
  const [formDuration, setFormDuration] = useState<number>(60);
  const [formDesc, setFormDesc] = useState('');
  const [formLembaga, setFormLembaga] = useState<string>('all');

  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [lembagaFilter, setLembagaFilter] = useState<string>('all');

  // Academic Calendar Lembaga Filter (paralel dengan lembagaFilter untuk weekly)
  const [academicLembagaFilter, setAcademicLembagaFilter] = useState<string>('all');

  // Tab Switcher with URL synchronization
  const handleTabChange = (newTab: 'weekly' | 'academic') => {
    setActiveMainTab(newTab);
    const newParams = new URLSearchParams(searchParams);
    if (newTab === 'academic') {
      newParams.set('tab', 'akademik');
    } else {
      newParams.delete('tab');
    }
    setSearchParams(newParams, { replace: true });
  };

  // Sync URL parameters when searchParams change
  useEffect(() => {
    const tabParam = searchParams.get('tab')?.toLowerCase();
    if (tabParam === 'academic' || tabParam === 'akademik' || tabParam === 'kaldik' || tabParam === 'pendidikan') {
      setActiveMainTab('academic');
    } else if (tabParam === 'weekly' || tabParam === 'pekanan') {
      setActiveMainTab('weekly');
    }

    const tpParam = searchParams.get('tp');
    if (tpParam) {
      setSelectedTP(normalizeAcademicTp(tpParam));
    }

    const modeParam = searchParams.get('mode')?.toLowerCase();
    if (modeParam === 'yearly' || modeParam === 'monthly') {
      setAcademicViewMode(modeParam as 'monthly' | 'yearly');
    }

    const lembagaParam = searchParams.get('lembaga');
    if (lembagaParam) {
      setAcademicLembagaFilter(lembagaParam);
    }
  }, [searchParams]);

  // URL Tautan Langsung yang siap dibagikan
  const directShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/kalender?tab=akademik';
    const base = `${window.location.origin}/kalender`;
    const params = new URLSearchParams();
    params.set('tab', 'akademik');
    if (selectedTP) {
      params.set('tp', selectedTP);
    }
    if (academicLembagaFilter && academicLembagaFilter !== 'all') {
      params.set('lembaga', academicLembagaFilter);
    }
    return `${base}?${params.toString()}`;
  }, [selectedTP, academicLembagaFilter]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(directShareUrl);
      setIsCopied(true);
      toast({
        title: "Tautan Disalin!",
        description: "Tautan Kalender Pendidikan siap dibagikan.",
      });
      setTimeout(() => setIsCopied(false), 2500);
    } catch (err) {
      toast({
        title: "Gagal Menyalin",
        description: "Silakan salin tautan secara manual.",
        variant: "destructive"
      });
    }
  };

  const handleShareWhatsApp = () => {
    const text = `*📅 KALENDER PENDIDIKAN PESANTREN AT-TAUHID*\n` +
      `Tahun Pelajaran: *${selectedTP}*\n` +
      (academicLembagaFilter !== 'all' ? `Lembaga: *${academicLembagaFilter}*\n` : '') +
      `\nSilakan klik tautan berikut untuk membuka kalender pendidikan:\n` +
      `👉 ${directShareUrl}\n\n` +
      `_Pusat Informasi Ponpes Islamic Centre At-Tauhid_`;

    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Kalender Pendidikan TP ${selectedTP} - IC At-Tauhid`,
          text: `Kalender Pendidikan Ponpes Islamic Centre At-Tauhid TP ${selectedTP}`,
          url: directShareUrl,
        });
      } catch (e) {
        // User cancelled
      }
    }
  };

  // Sync Real-Time Clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // update every minute
    return () => clearInterval(timer);
  }, []);

  // OPTIMIZED: Calendar events - one-time fetch (kalender tidak butuh real-time)
  useEffect(() => {
    setLoading(true);
    // Baca seluruh kegiatan pekanan dari D1; hasilnya tetap map { id: event }
    // seperti bentuk RTDB dulu, jadi pemetaan di bawah tidak berubah.
    get(ref('kalender_pekanan')).then(snapshot => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const list: CalendarEvent[] = Object.keys(data).map(key => ({ id: key, ...data[key] }));
        setEvents(list);
      } else {
        setEvents([]);
      }
      setLoading(false);
    }).catch(err => {
      console.error('Error fetching calendar events:', err);
      setLoading(false);
    });
  }, []);

  // Agenda pendidikan bersumber dari Cloudflare D1 (Firebase hanya untuk login)
  const loadAcademicEvents = () => {
    fetch('https://sipaksa.azaseradigital.workers.dev/api/calendar')
      .then(res => res.json())
      .then(json => {
        setAcademicEvents(json.ok && Array.isArray(json.data) ? json.data : []);
      })
      .catch((err) => {
        console.error('Error fetching academic calendar events:', err);
        setAcademicEvents([]);
      });
  };

  useEffect(() => {
    loadAcademicEvents();
  }, []);

  // Auto-detect and set Lembaga Filter based on parent's active child
  useEffect(() => {
    if (!currentUser || role !== 'ortu') return;
    const fetchParentActiveChild = async () => {
      try {
        // users/{uid} punya sumber sendiri di D1 (tabel `users` lewat /api/users).
        const uData = await getUserProfile(currentUser.uid);
        if (uData) {
          const activeChildId = uData.santriId;
          if (activeChildId) {
            const allStuds = await getStudents({ includeInactive: true });
            const sData = allStuds.find((s: any) => s.id === activeChildId) as any;
            if (sData) {
              const tingkat = sData.tingkat || sData.Lembaga || sData.lembaga || '';
              if (tingkat) {
                const normalized = tingkat.trim().toUpperCase();
                // Map SD, SMP, SMA, MTA to standard values
                let standardLembaga = normalized;
                if (normalized.includes('SD')) standardLembaga = 'SDITA';
                else if (normalized.includes('SMP')) standardLembaga = 'SMPITA';
                else if (normalized.includes('SMA') || normalized.includes('SLTA')) standardLembaga = 'SMAITA';
                else if (normalized.includes('MTA')) standardLembaga = 'MTA';
                
                setLembagaFilter(standardLembaga);
                // Paralel: terapkan juga ke filter Academic agar konsisten.
                setAcademicLembagaFilter(standardLembaga);
              }
            }
          }
        }
      } catch (err) {
        console.error('Error resolving parent child institution:', err);
      }
    };
    fetchParentActiveChild();
  }, [currentUser, role]);

  // Calculate week days Monday to Sunday
  const weekDays = useMemo(() => {
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(anchorMonday);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }, [anchorMonday]);

  // Formatted Label (e.g. "15 – 21 Juni 2026")
  const weekLabel = useMemo(() => {
    const m0 = weekDays[0];
    const m6 = weekDays[6];
    if (m0.getMonth() === m6.getMonth()) {
      return `${m0.getDate()} – ${m6.getDate()} ${MONTHS_FULL[m0.getMonth()]} ${m0.getFullYear()}`;
    } else {
      return `${m0.getDate()} ${MONTHS_ID[m0.getMonth()]} – ${m6.getDate()} ${MONTHS_ID[m6.getMonth()]} ${m6.getFullYear()}`;
    }
  }, [weekDays]);

  // Navigation handlers
  const handlePrevWeek = () => {
    const newMon = new Date(anchorMonday);
    newMon.setDate(newMon.getDate() - 7);
    setAnchorMonday(newMon);
  };

  const handleNextWeek = () => {
    const newMon = new Date(anchorMonday);
    newMon.setDate(newMon.getDate() + 7);
    setAnchorMonday(newMon);
  };

  const handleGoToday = () => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - (day === 0 ? 6 : day - 1);
    const monday = new Date(today);
    monday.setDate(diff);
    monday.setHours(0, 0, 0, 0);
    setAnchorMonday(monday);
  };

  // Filter & Search logic
  const filteredEvents = useMemo(() => {
    // Format weekDays dates as YYYY-MM-DD strings for easy comparison
    const weekDaysStr = weekDays.map(d => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    });

    return events
      .map(ev => {
        // If it's a date-specific event
        if (ev.date) {
          const idx = weekDaysStr.indexOf(ev.date);
          if (idx >= 0) {
            // Event is in the current week, map to the correct DOW column
            return {
              ...ev,
              resolvedDow: (idx + 1) % 7,
              isDateSpecific: true
            };
          }
          // Not in the current week
          return null;
        }
        // Recurring weekly event
        return {
          ...ev,
          resolvedDow: ev.dow,
          isDateSpecific: false
        };
      })
      .filter((ev): ev is any => {
        if (!ev) return false;
        const matchesSearch = ev.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
          (ev.desc || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCat = catFilter === 'all' || ev.cat === catFilter;
        
        const evLembaga = ev.lembaga || 'all';
        const matchesLembaga = lembagaFilter === 'all' || 
          evLembaga === 'all' || 
          evLembaga.split(',').includes(lembagaFilter);

        return matchesSearch && matchesCat && matchesLembaga;
      });
  }, [events, searchTerm, catFilter, lembagaFilter, weekDays]);

  // Filter academic events by lembaga (paralel dengan weekly)
  // Logika: lembaga='all' lolos untuk semua filter; lembaga spesifik harus match atau ada di list koma-separated.
  const filteredAcademicEvents = useMemo(() => {
    const currentTp = normalizeAcademicTp(selectedTP);

    return academicEvents.filter(ev => {
      if (ev.tp && normalizeAcademicTp(ev.tp) !== currentTp) return false;
      if (academicLembagaFilter === 'all') return true;
      const evLembaga = ev.lembaga || 'all';
      if (evLembaga === 'all') return true;
      return evLembaga.split(',').includes(academicLembagaFilter);
    });
  }, [academicEvents, academicLembagaFilter, selectedTP]);

  // ==========================================
  // HANDLERS FOR MULTI-SELECT & BATCH DELETE
  // ==========================================
  const handleToggleMultiSelect = () => {
    setIsMultiSelectMode(!isMultiSelectMode);
    setSelectedEventIds([]);
  };

  const handleToggleEventSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedEventIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleConfirmDeleteMulti = async () => {
    if (selectedEventIds.length === 0) return;
    const ok = await confirm({
      title: `Hapus ${selectedEventIds.length} kegiatan?`,
      description: 'Semua kegiatan yang dipilih akan dihapus permanen.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    
    try {
      // Hapus massal kegiatan pekanan dari koleksi D1 'kalender_pekanan'
      // (dulu update(ref(rtdb), {'calendar_events/<id>': null})).
      await docsApi.removeMany('kalender_pekanan', selectedEventIds);
      
      toast({
        title: 'Pemberitahuan',
        description: `${selectedEventIds.length} kegiatan berhasil dihapus.`,
      });
      
      setSelectedEventIds([]);
      setIsMultiSelectMode(false);
    } catch (err) {
      console.error('Error batch deleting events:', err);
      toast({
        title: 'Kesalahan',
        description: 'Gagal menghapus beberapa kegiatan.',
        variant: 'destructive'
      });
    }
  };

  // ==========================================
  // HANDLERS FOR ACADEMIC CALENDAR (1 TP)
  // ==========================================
  const resetAcademicForm = () => {
    setAcademicTitle('');
    setAcademicAbbr('');
    setAcademicCat('akademik');
    setAcademicStartDate('');
    setAcademicEndDate('');
    setAcademicLembaga('all');
    setAcademicDesc('');
    setEditingAcademicId(null);
  };

  const handleOpenAddAcademic = (initialDateStr?: string) => {
    resetAcademicForm();
    if (initialDateStr) {
      setAcademicStartDate(initialDateStr);
      setAcademicEndDate(initialDateStr);
    }
    setIsAcademicFormOpen(true);
  };

  const handleOpenEditAcademic = (ev: AcademicEvent, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingAcademicId(ev.id);
    setAcademicTitle(ev.title);
    setAcademicAbbr(ev.abbr || '');
    setAcademicCat(ev.cat);
    setAcademicStartDate(ev.startDate);
    setAcademicEndDate(ev.endDate);
    setAcademicLembaga(ev.lembaga || 'all');
    setAcademicDesc(ev.desc || '');
    setIsAcademicFormOpen(true);
  };

  const handleSaveAcademicEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!academicTitle.trim() || !academicStartDate) {
      toast({
        title: 'Peringatan',
        description: 'Judul dan Tanggal Mulai wajib diisi.',
        variant: 'destructive'
      });
      return;
    }

    const payload: Omit<AcademicEvent, 'id'> = {
      title: academicTitle.trim(),
      cat: academicCat,
      startDate: academicStartDate,
      endDate: academicEndDate || academicStartDate,
      lembaga: academicLembaga,
      tp: normalizeAcademicTp(selectedTP)
    };

    const trimmedAbbr = academicAbbr.trim();
    if (trimmedAbbr) {
      payload.abbr = trimmedAbbr;
    }

    const trimmedDesc = academicDesc.trim();
    if (trimmedDesc) {
      payload.desc = trimmedDesc;
    }

    try {
      const token = await currentUser?.getIdToken().catch(() => null);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      if (editingAcademicId) {
        await fetch(`https://sipaksa.azaseradigital.workers.dev/api/calendar/${editingAcademicId}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload)
        }).catch(err => console.warn('Worker calendar PUT error:', err));

        toast({
          title: 'Sukses',
          description: 'Agenda pendidikan berhasil diperbarui.'
        });
      } else {
        await fetch('https://sipaksa.azaseradigital.workers.dev/api/calendar', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        }).catch(err => console.warn('Worker calendar POST error:', err));

        toast({
          title: 'Sukses',
          description: 'Agenda pendidikan baru berhasil ditambahkan.'
        });
      }
      loadAcademicEvents();
      setIsAcademicFormOpen(false);
      resetAcademicForm();
    } catch (err) {
      console.error('Error saving academic event:', err);
      toast({
        title: 'Kesalahan',
        description: 'Gagal menyimpan agenda pendidikan.',
        variant: 'destructive'
      });
    }
  };

  const handleDeleteAcademicEvent = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Hapus agenda pendidikan?',
      description: 'Agenda ini akan dihapus dari kalender pendidikan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const token = await currentUser?.getIdToken().catch(() => null);
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`https://sipaksa.azaseradigital.workers.dev/api/calendar/${id}`, {
        method: 'DELETE',
        headers
      }).catch(err => console.warn('Worker calendar DELETE error:', err));

      loadAcademicEvents();
      toast({
        title: 'Sukses',
        description: 'Agenda pendidikan berhasil dihapus.'
      });
    } catch (err) {
      console.error('Error deleting academic event:', err);
      toast({
        title: 'Kesalahan',
        description: 'Gagal menghapus agenda pendidikan.',
        variant: 'destructive'
      });
    }
  };

  // Helper to open Edit Form
  const handleOpenEdit = (ev: CalendarEvent, e: React.MouseEvent) => {
    e.stopPropagation(); // prevent opening details
    setEditingId(ev.id);
    setFormTitle(ev.title);
    setFormCat(ev.cat);
    setFormType(ev.date ? 'date' : 'weekly');
    setFormDate(ev.date || '');
    setFormDow(ev.dow);
    setFormHour(ev.h);
    setFormMinute(ev.m);
    setFormDuration(ev.dur);
    setFormDesc(ev.desc || '');
    setFormLembaga(ev.lembaga || 'all');
    setIsFormOpen(true);
  };

  // Helper to open Add Form
  const handleOpenAdd = () => {
    setEditingId(null);
    setFormTitle('');
    setFormCat('akademik');
    setFormType('weekly');
    setFormDate('');
    setFormDow(1);
    setFormHour(8);
    setFormMinute(0);
    setFormDuration(60);
    setFormDesc('');
    setFormLembaga('all');
    setIsFormOpen(true);
  };

  // Save Event handler
  const handleSaveEvent = async () => {
    if (!formTitle.trim()) {
      toast({ title: 'Gagal', description: 'Judul kegiatan tidak boleh kosong.', variant: 'destructive' });
      return;
    }
    if (formType === 'date' && !formDate) {
      toast({ title: 'Gagal', description: 'Tanggal kegiatan harus dipilih.', variant: 'destructive' });
      return;
    }

    try {
      const eventData: any = {
        title: formTitle,
        cat: formCat,
        h: Number(formHour),
        m: Number(formMinute),
        dur: Number(formDuration),
        desc: formDesc,
        lembaga: formLembaga,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser?.email || 'Anonymous'
      };

      if (formType === 'date') {
        eventData.date = formDate;
        // Hitung DOW secara otomatis berdasarkan tanggal untuk mempermudah backup/query
        const d = new Date(formDate);
        if (!isNaN(d.getTime())) {
          eventData.dow = d.getDay(); // 0 = Sunday, 1 = Monday, etc.
        } else {
          eventData.dow = 1;
        }
      } else {
        eventData.dow = Number(formDow);
      }

      // Tulis satu dokumen D1: id kegiatan = nama dokumen di koleksi 'kalender_pekanan'
      // (push() pada shim hanya membuat key, set() yang menyimpan isinya).
      if (editingId) {
        await set(ref(`kalender_pekanan/${editingId}`), eventData);
        toast({ title: 'Sukses', description: 'Kegiatan berhasil diperbarui.' });
      } else {
        const newRef = push(ref('kalender_pekanan'));
        await set(newRef, eventData);
        toast({ title: 'Sukses', description: 'Kegiatan baru berhasil ditambahkan.' });
      }
      setIsFormOpen(false);
    } catch (err) {
      console.error('Error saving event:', err);
      toast({ title: 'Gagal', description: 'Gagal menyimpan kegiatan.', variant: 'destructive' });
    }
  };

  // Delete Event handler
  const handleDeleteEvent = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus kegiatan?',
      description: 'Kegiatan ini akan dihapus dari kalender.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await remove(ref(`kalender_pekanan/${id}`));
      toast({ title: 'Sukses', description: 'Kegiatan berhasil dihapus.' });
      setIsDetailOpen(false);
    } catch (err) {
      console.error('Error deleting event:', err);
      toast({ title: 'Gagal', description: 'Gagal menghapus kegiatan.', variant: 'destructive' });
    }
  };

  // Seed default weekly events manually
  const handleSeedPresets = async () => {
    const existingCount = events.length;
    if (existingCount > 0) {
      const ok = await confirm({
        title: 'Timpa jadwal contoh?',
        description: `${existingCount} kegiatan pekanan yang ada akan diganti dengan ${PRESET_EVENTS.length} jadwal contoh bawaan.`,
        confirmLabel: 'Timpa',
        tone: 'danger',
      });
      if (!ok) return;
    } else {
      const ok = await confirm({
        title: 'Muat jadwal contoh?',
        description: `${PRESET_EVENTS.length} jadwal pekanan contoh akan dimuat karena database masih kosong.`,
        confirmLabel: 'Muat',
      });
      if (!ok) return;
    }

    setLoading(true);
    try {
      // Seed menggantikan seluruh isi koleksi 'kalender_pekanan' di D1 — persis
      // seperti set() pada node RTDB dulu: dikosongkan, lalu jadwal contoh ditulis
      // sekaligus (id dokumen dibuatkan server).
      await remove(ref('kalender_pekanan'));
      await docsApi.upsertMany('kalender_pekanan', PRESET_EVENTS.map((item) => ({ ...item })));
      toast({
        title: 'Sukses',
        description: `Berhasil memuat ${PRESET_EVENTS.length} jadwal bawaan (sebelumnya ${existingCount} kegiatan).`,
      });
    } catch (err) {
      console.error('Error seeding presets:', err);
      toast({
        title: 'Gagal',
        description: 'Gagal memuat jadwal contoh.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  // Seed default academic events manually
  const handleSeedAcademicPresets = async () => {
    const existingCount = academicEvents.length;
    if (existingCount > 0) {
      const ok = await confirm({
        title: 'Timpa agenda pendidikan?',
        description: `${existingCount} agenda kalender pendidikan yang ada akan diganti dengan ${PRESET_ACADEMIC_EVENTS.length} agenda contoh bawaan.`,
        confirmLabel: 'Timpa',
        tone: 'danger',
      });
      if (!ok) return;
    } else {
      const ok = await confirm({
        title: 'Muat agenda contoh?',
        description: `${PRESET_ACADEMIC_EVENTS.length} agenda kalender pendidikan contoh akan dimuat karena database masih kosong.`,
        confirmLabel: 'Muat',
      });
      if (!ok) return;
    }

    setLoading(true);
    try {
      const token = await currentUser?.getIdToken().catch(() => null);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const currentTp = normalizeAcademicTp(selectedTP);
      const staleEvents = academicEvents.filter(ev => normalizeAcademicTp(ev.tp) === currentTp);
      for (const ev of staleEvents) {
        await fetch(`https://sipaksa.azaseradigital.workers.dev/api/calendar/${ev.id}`, { method: 'DELETE', headers })
          .catch(err => console.warn('Worker calendar DELETE error:', err));
      }

      const presetEvents = buildAcademicPresetEventsForTp(selectedTP, PRESET_ACADEMIC_EVENTS as Omit<AcademicEvent, 'id'>[]);
      for (const item of presetEvents) {
        await fetch('https://sipaksa.azaseradigital.workers.dev/api/calendar', {
          method: 'POST',
          headers,
          body: JSON.stringify(item)
        }).catch(err => console.warn('Worker calendar POST error:', err));
      }

      loadAcademicEvents();
      toast({
        title: 'Sukses',
        description: `Berhasil memuat ${presetEvents.length} agenda bawaan untuk TP ${selectedTP} (sebelumnya ${existingCount} agenda).`,
      });
    } catch (err) {
      console.error('Error seeding academic presets:', err);
      toast({
        title: 'Gagal',
        description: 'Gagal memuat agenda contoh.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImportAcademicExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json<any>(worksheet);
        
        if (json.length === 0) {
          toast({ title: 'Gagal', description: 'File kosong atau format salah.', variant: 'destructive' });
          return;
        }

        const newEvents: Omit<AcademicEvent, 'id'>[] = [];
        const currentTp = normalizeAcademicTp(selectedTP);

        // Parse DD-MM-YYYY to YYYY-MM-DD
        const parseDate = (dStr: string) => {
          if (!dStr) return '';
          if (typeof dStr === 'number') {
            const date = new Date(Math.round((dStr - 25569) * 864e5));
            return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
          }
          const str = String(dStr).trim();
          if (str.includes('-')) {
            const parts = str.split('-');
            if (parts.length === 3) {
              if (parts[0].length === 4) return str;
              return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
          }
          if (str.includes('/')) {
            const parts = str.split('/');
            if (parts.length === 3) {
              if (parts[2].length === 4) {
                 return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
              }
            }
          }
          return str;
        };

        for (const row of json) {
          const title = row['Kegiatan'] || row['Nama Kegiatan'] || row['Nama'] || row['title'];
          let start = row['Mulai'] || row['Tanggal Mulai'] || row['startDate'] || row['Tanggal'];
          let end = row['Selesai'] || row['Tanggal Selesai'] || row['endDate'] || start;
          const catRaw = (row['Kategori'] || row['cat'] || 'kegiatan').toLowerCase();
          const desc = row['Deskripsi'] || row['Keterangan'] || row['desc'] || '';
          const lembaga = row['Lembaga'] || row['lembaga'] || 'all';
          const abbr = row['Singkatan'] || row['Abbr'] || row['abbr'] || row['Kode'] || '';

          if (!title || !start) continue;

          let cat: any = 'kegiatan';
          if (catRaw.includes('akademik')) cat = 'akademik';
          else if (catRaw.includes('ujian') || catRaw.includes('evaluasi')) cat = 'ujian';
          else if (catRaw.includes('libur')) cat = 'libur';

          const item: Omit<AcademicEvent, 'id'> = {
            title: String(title),
            startDate: parseDate(start),
            endDate: parseDate(end),
            cat,
            lembaga: String(lembaga),
            tp: currentTp
          };

          const trimmedAbbr = abbr ? String(abbr).toUpperCase().trim() : '';
          if (trimmedAbbr) {
            item.abbr = trimmedAbbr;
          }

          const trimmedDesc = String(desc || '').trim();
          if (trimmedDesc) {
            item.desc = trimmedDesc;
          }

          newEvents.push(item);
        }

        if (newEvents.length === 0) {
           toast({ title: 'Gagal', description: 'Tidak ada data valid yang ditemukan.', variant: 'destructive' });
           return;
        }

        const ok = await confirm({
          title: `Impor ${newEvents.length} kegiatan?`,
          description: `Semua jadwal lama di TP ${selectedTP} akan dihapus sebelum data baru dimasukkan.`,
          confirmLabel: 'Impor',
          tone: 'danger',
        });
        if (!ok) {
           if (e.target) e.target.value = '';
           return;
        }

        setLoading(true);
        const token = await currentUser?.getIdToken().catch(() => null);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        for (const ev of academicEvents) {
          if (normalizeAcademicTp(ev.tp) === currentTp) {
            await fetch(`https://sipaksa.azaseradigital.workers.dev/api/calendar/${ev.id}`, { method: 'DELETE', headers })
              .catch(err => console.warn('Worker calendar DELETE error:', err));
          }
        }

        for (const item of newEvents) {
          await fetch('https://sipaksa.azaseradigital.workers.dev/api/calendar', {
            method: 'POST',
            headers,
            body: JSON.stringify(item)
          }).catch(err => console.warn('Worker calendar POST error:', err));
        }

        loadAcademicEvents();
        toast({ title: 'Sukses', description: `Berhasil mengimpor ${newEvents.length} kegiatan.` });
        
      } catch (err) {
        console.error('Import error:', err);
        toast({ title: 'Kesalahan', description: 'Gagal memproses file Excel.', variant: 'destructive' });
      } finally {
        setLoading(false);
        if (e.target) e.target.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleDownloadAcademicTemplate = () => {
    const templateData = [
      {
        'Nama Kegiatan': 'Awal Tahun Pelajaran Baru',
        'Tanggal Mulai': '2026-07-13',
        'Tanggal Selesai': '2026-07-13',
        'Kategori': 'akademik',
        'Singkatan': 'Awal TP',
        'Lembaga': 'all',
        'Keterangan': 'Hari pertama masuk sekolah seluruh lembaga'
      },
      {
        'Nama Kegiatan': 'Masa Pengenalan Lingkungan Sekolah (MPLS)',
        'Tanggal Mulai': '2026-07-14',
        'Tanggal Selesai': '2026-07-16',
        'Kategori': 'kegiatan',
        'Singkatan': 'MPLS',
        'Lembaga': 'all',
        'Keterangan': 'Kegiatan orientasi santri baru'
      },
      {
        'Nama Kegiatan': 'Asesmen Sumatif Tengah Semester (ASTS) 1',
        'Tanggal Mulai': '2026-09-21',
        'Tanggal Selesai': '2026-09-26',
        'Kategori': 'ujian',
        'Singkatan': 'ASTS 1',
        'Lembaga': 'SMAITA',
        'Keterangan': 'Ujian tengah semester Ganjil'
      },
      {
        'Nama Kegiatan': 'Libur Semester Ganjil',
        'Tanggal Mulai': '2026-12-21',
        'Tanggal Selesai': '2027-01-02',
        'Kategori': 'libur',
        'Singkatan': 'Libur Sem 1',
        'Lembaga': 'all',
        'Keterangan': 'Libur akhir semester ganjil'
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Kaldik');

    worksheet['!cols'] = [
      { wch: 45 },
      { wch: 15 },
      { wch: 15 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 45 }
    ];

    const filename = `Template_Kalender_Pendidikan_${normalizeAcademicTp(selectedTP).replace('/', '-')}.xlsx`;
    XLSX.writeFile(workbook, filename);
    toast({
      title: 'Template Diunduh',
      description: `File ${filename} berhasil diunduh.`
    });
  };

  // Render Time Indicator Line variables
  const nowLineDetails = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nowH = currentTime.getHours();
    const nowM = currentTime.getMinutes();

    if (nowH >= HOURS_START && nowH <= HOURS_END) {
      const todayIdx = weekDays.findIndex(d => {
        const compare = new Date(d);
        compare.setHours(0, 0, 0, 0);
        return compare.getTime() === today.getTime();
      });

      if (todayIdx >= 0) {
        const topPx = (nowH - HOURS_START) * SLOT_H + (nowM / 60) * SLOT_H;
        const colW = 100 / 7;
        return {
          visible: true,
          top: topPx,
          left: todayIdx * colW,
          width: colW
        };
      }
    }
    return { visible: false, top: 0, left: 0, width: 0 };
  }, [weekDays, currentTime]);

  // Group events by day of week (for List View)
  const groupedEventsByDay = useMemo(() => {
    const groups: Record<number, { date: Date; events: any[] }> = {};
    
    // Initialize groups for Monday (DOW 1) to Sunday (DOW 0)
    weekDays.forEach((date, idx) => {
      // Monday (idx 0) -> DOW 1, Sunday (idx 6) -> DOW 0
      const dow = (idx + 1) % 7;
      groups[dow] = { date, events: [] };
    });

    // Populate events
    filteredEvents.forEach(ev => {
      if (groups[ev.resolvedDow]) {
        groups[ev.resolvedDow].events.push(ev);
      }
    });

    // Sort events in each day by hour & minute
    Object.keys(groups).forEach(key => {
      const dow = Number(key);
      groups[dow].events.sort((a, b) => {
        if (a.h !== b.h) return a.h - b.h;
        return a.m - b.m;
      });
    });

    return weekDays.map((date, idx) => {
      const dow = (idx + 1) % 7;
      return {
        dow,
        dowName: DAYS_FULL[dow],
        date,
        events: groups[dow].events
      };
    });
  }, [weekDays, filteredEvents]);

  const renderAcademicCalendar = () => {
    const startYear = parseInt(selectedTP.split('/')[0]);

    return (
      <div className="space-y-6 animate-fadeIn">
        {/* ─── FILTERS & CONTROLS ACADEMIC ─── */}
        <Card className="shadow-sm border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl overflow-hidden">
          <CardContent className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            {/* Left Sub-Group: Filters (TP & Lembaga) */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* TP Selector */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-slate-500 dark:text-slate-400 whitespace-nowrap uppercase tracking-wider">Tahun Pelajaran:</span>
                <Select value={selectedTP} onValueChange={(val) => {
                  setSelectedTP(val);
                  setAcademicMonthOffset(0); // reset to July
                }}>
                  <SelectTrigger className="w-36 sm:w-40 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-9 bg-white dark:bg-slate-950 font-black text-slate-700 dark:text-slate-200">
                    <SelectValue placeholder="Tahun Pelajaran" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="2025/2026">TP 2025/2026</SelectItem>
                    <SelectItem value="2026/2027">TP 2026/2027</SelectItem>
                    <SelectItem value="2027/2028">TP 2027/2028</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Lembaga Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-slate-500 dark:text-slate-400 whitespace-nowrap uppercase tracking-wider">Lembaga:</span>
                <Select value={academicLembagaFilter} onValueChange={setAcademicLembagaFilter}>
                  <SelectTrigger className="w-36 sm:w-40 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-9 bg-white dark:bg-slate-950 font-semibold">
                    <SelectValue placeholder="Lembaga" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Lembaga</SelectItem>
                    <SelectItem value="SDITA">SDITA (SD)</SelectItem>
                    <SelectItem value="SMPITA">SMPITA (SMP)</SelectItem>
                    <SelectItem value="SMAITA">SMAITA (SMA)</SelectItem>
                    <SelectItem value="MTA">MTA</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Right Sub-Group: View Mode Switcher & Admin Actions */}
            <div className="flex flex-wrap items-center gap-3">
              {/* View Mode Switcher */}
              <div className="flex bg-slate-100 dark:bg-slate-850 p-1 rounded-2xl border border-slate-200/40 dark:border-slate-850 shadow-inner shrink-0">
                <button
                  type="button"
                  onClick={() => setAcademicViewMode('monthly')}
                  className={`px-3 sm:px-4 py-1.5 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                    academicViewMode === 'monthly'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-650 dark:text-slate-455 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span>📅</span> Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setAcademicViewMode('yearly')}
                  className={`px-3 sm:px-4 py-1.5 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                    academicViewMode === 'yearly'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-655 dark:text-slate-455 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span>🗓️</span> Tahunan (1 TP)
                </button>
              </div>

              {/* Share Button in Kaldik Bar */}
              <Button
                onClick={() => setIsShareModalOpen(true)}
                variant="outline"
                className="h-9 px-3.5 rounded-xl border-emerald-600/35 bg-emerald-50/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/40 text-xs font-black flex items-center gap-1.5 shrink-0 shadow-sm"
                title="Bagikan Tautan Kalender Pendidikan"
              >
                <Share2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Bagikan Kaldik</span>
              </Button>

              {/* Add button for Admin */}
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input 
                    type="file" 
                    accept=".xlsx, .xls, .csv" 
                    id="academic-import" 
                    className="hidden" 
                    onChange={handleImportAcademicExcel} 
                  />
                  <Button
                    onClick={handleDownloadAcademicTemplate}
                    variant="outline"
                    className="h-9 px-3 rounded-xl border-amber-600/35 text-amber-700 dark:text-amber-400 hover:bg-amber-50 text-xs font-black flex items-center gap-1.5 shrink-0"
                    title="Unduh Template Format Excel Kaldik"
                  >
                    <span>📥</span> Template Excel
                  </Button>
                  <Button
                    onClick={() => document.getElementById('academic-import')?.click()}
                    variant="outline"
                    className="h-9 px-3 rounded-xl border-sky-600/35 text-sky-600 hover:bg-sky-50 text-xs font-black flex items-center gap-1.5 shrink-0"
                  >
                    <span>📤</span> Import Excel
                  </Button>
                  <Button 
                    onClick={handleSeedAcademicPresets} 
                    variant="outline"
                    className="h-9 px-3 rounded-xl border-emerald-600/35 text-emerald-600 hover:bg-emerald-50 text-xs font-black flex items-center gap-1.5 shrink-0"
                  >
                    <span>🔄</span> Muat Ulang Kaldik
                  </Button>
                  <Button
                    onClick={() => handleOpenAddAcademic()}
                    className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition-all flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Agenda TP</span>
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ─── VIEW 1: MONTHLY CALENDAR GRID ─── */}
        {academicViewMode === 'monthly' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
            {/* Calendar Grid (2/3 width) */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="shadow-sm border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 rounded-3xl overflow-hidden p-6">
                <div className="flex items-center justify-between mb-6">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setAcademicMonthOffset(prev => Math.max(0, prev - 1))}
                    disabled={academicMonthOffset === 0}
                    className="rounded-xl border-slate-200 dark:border-slate-800 h-9 w-9"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <h2 className="text-sm sm:text-base font-black text-slate-850 dark:text-slate-100 uppercase tracking-widest">
                    {(() => {
                      const mIndex = (6 + academicMonthOffset) % 12;
                      const yVal = startYear + Math.floor((6 + academicMonthOffset) / 12);
                      return `${MONTHS_FULL[mIndex]} ${yVal}`;
                    })()}
                  </h2>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setAcademicMonthOffset(prev => Math.min(11, prev + 1))}
                    disabled={academicMonthOffset === 11}
                    className="rounded-xl border-slate-200 dark:border-slate-800 h-9 w-9"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center mb-2 border-b border-slate-100 dark:border-slate-800/60 pb-2">
                  {DAYS_ID.map((d, i) => (
                    <span key={i} className={`text-[10px] font-black uppercase tracking-wider ${i === 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                      {d}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {(() => {
                    const mIndex = (6 + academicMonthOffset) % 12;
                    const yVal = startYear + Math.floor((6 + academicMonthOffset) / 12);
                    const mDate = new Date(yVal, mIndex, 1);
                    const gridDays = getMonthGridDays(mDate);
                    
                    return gridDays.map((d, dIdx) => {
                      const dStr = formatLocalDate(d);
                      const isCurrentMonth = d.getMonth() === mIndex;
                      const evs = filteredAcademicEvents.filter(ev => dStr >= ev.startDate && dStr <= ev.endDate);
                      const isSelected = selectedAcademicDayStr === dStr;

                      const hasLibur = evs.some(e => e.cat === 'libur');
                      const hasUjian = evs.some(e => e.cat === 'ujian');
                      const hasAkademik = evs.some(e => e.cat === 'akademik');
                      const hasKegiatan = evs.some(e => e.cat === 'kegiatan');
                      
                      let cellBg = 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-350';
                      if (!isCurrentMonth) {
                        cellBg = 'bg-slate-50/40 dark:bg-slate-950/10 text-slate-350 dark:text-slate-600 pointer-events-none opacity-40';
                      } else if (hasLibur) {
                        cellBg = 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-455 font-extrabold';
                      } else if (hasUjian) {
                        cellBg = 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-455 font-extrabold';
                      } else if (hasAkademik) {
                        cellBg = 'bg-sky-500/10 border-sky-500/20 text-sky-600 dark:text-sky-455 font-extrabold';
                      } else if (hasKegiatan) {
                        cellBg = 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-455 font-extrabold';
                      }

                      const today = new Date();
                      const isToday = isCurrentMonth && d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();

                      return (
                        <div
                          key={dIdx}
                          onClick={() => setSelectedAcademicDayStr(dStr)}
                          className={`min-h-[64px] sm:min-h-[70px] p-1.5 rounded-2xl border border-slate-100 dark:border-slate-800/40 cursor-pointer flex flex-col justify-between transition-all select-none hover:shadow-md ${cellBg} ${
                            isSelected ? 'ring-2 ring-emerald-500 ring-offset-1 dark:ring-emerald-400 dark:bg-emerald-500/10' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-black rounded-full w-6 h-6 flex items-center justify-center shrink-0 ${
                              isToday ? 'bg-emerald-600 text-white shadow-sm' : ''
                            }`}>
                              {d.getDate()}
                            </span>
                          </div>
                          
                          {/* Abbreviation chips inside date box */}
                          {isCurrentMonth && evs.length > 0 && (
                            <div className="flex flex-col gap-0.5 my-1">
                              {evs.slice(0, 2).map((ev, i) => (
                                ev.abbr ? (
                                  <span
                                    key={i}
                                    className={`text-[8px] sm:text-[9px] font-black leading-tight px-1 py-0.5 rounded-md truncate text-center shadow-2xs ${
                                      ev.cat === 'libur' ? 'bg-rose-200/90 text-rose-900 dark:bg-rose-950/80 dark:text-rose-200 border border-rose-300/60 dark:border-rose-800/60' :
                                      ev.cat === 'ujian' ? 'bg-amber-200/90 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300/60 dark:border-amber-800/60' :
                                      ev.cat === 'akademik' ? 'bg-sky-200/90 text-sky-900 dark:bg-sky-950/80 dark:text-sky-200 border border-sky-300/60 dark:border-sky-800/60' :
                                      'bg-emerald-200/90 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-200 border border-emerald-300/60 dark:border-emerald-800/60'
                                    }`}
                                    title={ev.title}
                                  >
                                    {ev.abbr}
                                  </span>
                                ) : null
                              ))}
                              {evs.filter(e => e.abbr).length > 2 && (
                                <span className="text-[8px] font-black text-center text-slate-500 dark:text-slate-400">
                                  +{evs.filter(e => e.abbr).length - 2}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex gap-1 justify-center mt-auto pt-0.5">
                            {hasLibur && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shadow-2xs" title="Libur" />}
                            {hasUjian && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-2xs" title="Ujian / Evaluasi" />}
                            {hasAkademik && <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shadow-2xs" title="Akademik" />}
                            {hasKegiatan && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-2xs" title="Kegiatan Pondok" />}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* ─── KETERANGAN KEGIATAN BULAN INI (DI BAGIAN BAWAH KALENDER) ─── */}
                {(() => {
                  const mIndex = (6 + academicMonthOffset) % 12;
                  const yVal = startYear + Math.floor((6 + academicMonthOffset) / 12);
                  const startOfMonthStr = `${yVal}-${String(mIndex + 1).padStart(2, '0')}-01`;
                  const lastDay = new Date(yVal, mIndex + 1, 0).getDate();
                  const endOfMonthStr = `${yVal}-${String(mIndex + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

                  const currentMonthEvents = filteredAcademicEvents.filter(ev => 
                    ev.startDate <= endOfMonthStr && ev.endDate >= startOfMonthStr
                  ).sort((a, b) => a.startDate.localeCompare(b.startDate));

                  const formatDayRange = (s: string, e: string) => {
                    const [sY, sM, sD] = s.split('-').map(Number);
                    const [eY, eM, eD] = e.split('-').map(Number);
                    if (s === e) return `${sD}`;
                    if (sM === eM && sY === eY) return `${sD}-${eD}`;
                    return `${sD} ${MONTHS_ID[sM - 1]} - ${eD} ${MONTHS_ID[eM - 1]}`;
                  };

                  return (
                    <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-350 flex items-center gap-1.5">
                          <span>📋</span> Keterangan Kegiatan ({MONTHS_FULL[mIndex]} {yVal})
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full">
                          {currentMonthEvents.length} Agenda
                        </span>
                      </div>

                      {currentMonthEvents.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic py-2 text-center">
                          Tidak ada agenda pendidikan di bulan {MONTHS_FULL[mIndex]} {yVal}.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                          {currentMonthEvents.map((ev) => {
                            const catInfo = ACADEMIC_CATS.find(c => c.cat === ev.cat) || ACADEMIC_CATS[0];
                            return (
                              <div
                                key={ev.id}
                                onClick={() => setSelectedAcademicDayStr(ev.startDate)}
                                className="p-2.5 rounded-xl border flex items-start gap-2.5 cursor-pointer hover:shadow-sm transition-all bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/60"
                              >
                                <span className="text-xs font-black text-slate-900 dark:text-white shrink-0 min-w-[48px] text-center bg-white dark:bg-slate-900 py-1 px-2 rounded-lg border border-slate-200/60 dark:border-slate-800 shadow-2xs mt-0.5">
                                  {formatDayRange(ev.startDate, ev.endDate)}
                                </span>

                                {ev.abbr && (
                                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-md shrink-0 uppercase tracking-wider shadow-2xs mt-0.5 ${
                                    ev.cat === 'libur' ? 'bg-rose-500 text-white' :
                                    ev.cat === 'ujian' ? 'bg-amber-500 text-white' :
                                    ev.cat === 'akademik' ? 'bg-sky-500 text-white' :
                                    'bg-emerald-500 text-white'
                                  }`}>
                                    {ev.abbr}
                                  </span>
                                )}

                                <div className="flex flex-col flex-grow min-w-0">
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-snug whitespace-normal break-words">
                                    {ev.title}
                                  </span>
                                  {ev.desc && (
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 whitespace-normal break-words">
                                      {ev.desc}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </Card>
            </div>

            {/* Day details & management panel (1/3 width) */}
            <div className="space-y-4">
              <Card className="shadow-sm border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 rounded-3xl overflow-hidden flex flex-col h-full min-h-[350px]">
                <CardHeader className="bg-slate-50/50 dark:bg-slate-950/20 border-b border-slate-100 dark:border-slate-800 p-4">
                  <CardTitle className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-350">
                    Agenda Kegiatan Pendidikan
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 font-semibold mt-1">
                    {(() => {
                      const [y, m, dayVal] = selectedAcademicDayStr.split('-').map(Number);
                      const d = new Date(y, m - 1, dayVal);
                      return `${DAYS_FULL[d.getDay()]}, ${d.getDate()} ${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
                    })()}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 flex-grow overflow-y-auto space-y-3">
                  {(() => {
                    const evs = filteredAcademicEvents.filter(ev => selectedAcademicDayStr >= ev.startDate && selectedAcademicDayStr <= ev.endDate);
                    if (evs.length === 0) {
                      return (
                        <div className="text-center py-12 text-slate-400">
                          <div className="text-2xl mb-2">🍃</div>
                          <p className="text-[11px] font-bold">Tidak ada agenda pendidikan di tanggal ini.</p>
                          {isAdmin && (
                            <Button
                              onClick={() => handleOpenAddAcademic(selectedAcademicDayStr)}
                              variant="outline"
                              className="mt-3 text-[10px] uppercase font-black tracking-widest rounded-xl border-emerald-600/30 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 h-8"
                            >
                              Tambah Agenda
                            </Button>
                          )}
                        </div>
                      );
                    }
                    
                    return evs.map((ev) => {
                      const catInfo = ACADEMIC_CATS.find(c => c.cat === ev.cat) || ACADEMIC_CATS[0];
                      return (
                        <div key={ev.id} className={`p-4 rounded-2xl border flex flex-col gap-2 ${catInfo.bg} ${catInfo.border} ${catInfo.text} animate-fadeIn`}>
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white leading-snug">
                              {ev.title}
                            </span>
                            
                            {isAdmin && (
                              <div className="flex items-center gap-1 shrink-0 bg-white/40 dark:bg-slate-950/20 p-0.5 rounded-lg border border-current/5">
                                <button
                                  onClick={(e) => handleOpenEditAcademic(ev, e)}
                                  className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-slate-900 text-slate-500 hover:text-emerald-600 transition-all"
                                  title="Edit Agenda"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => handleDeleteAcademicEvent(ev.id, e)}
                                  className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-slate-900 text-slate-500 hover:text-rose-600 transition-all"
                                  title="Hapus Agenda"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-1 mt-0.5">
                            <span className={`text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${catInfo.badge}`}>
                              {catInfo.label}
                            </span>
                            {ev.lembaga && ev.lembaga !== 'all' && (
                              <span className="text-[8px] bg-slate-200/80 dark:bg-slate-800 text-slate-850 dark:text-slate-250 font-black uppercase tracking-wider px-2 py-0.5 rounded-md">
                                {ev.lembaga}
                              </span>
                            )}
                          </div>

                          {ev.desc && (
                            <p className="text-[11px] text-slate-550 dark:text-slate-400 mt-1 line-clamp-4">
                              {ev.desc}
                            </p>
                          )}

                          <div className="text-[9px] text-slate-450 mt-1 border-t border-current/10 pt-1.5 flex flex-wrap gap-x-2">
                            <span className="font-bold">Mulai: {ev.startDate}</span>
                            <span className="font-bold">Selesai: {ev.endDate}</span>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          /* ─── VIEW 2: YEARLY CALENDAR GRID (12 MONTHS TP) ─── */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-fadeIn">
            {Array.from({ length: 12 }, (_, offset) => {
              const mIndex = (6 + offset) % 12;
              const yVal = startYear + Math.floor((6 + offset) / 12);
              const mDate = new Date(yVal, mIndex, 1);
              const gridDays = getMonthGridDays(mDate);

              return (
                <Card key={offset} className="shadow-sm border-slate-200/50 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 rounded-3xl overflow-hidden p-4">
                  {/* Mini Calendar Header */}
                  <div className="flex items-center justify-between mb-3 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-205 uppercase tracking-widest">
                      {MONTHS_FULL[mIndex]} {yVal}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setAcademicMonthOffset(offset);
                        setAcademicViewMode('monthly');
                      }}
                      className="h-6 px-2 text-[9px] uppercase font-black text-emerald-600 hover:text-emerald-500 tracking-wider transition-all"
                    >
                      Buka
                    </Button>
                  </div>

                  {/* Mini Grid Weekday labels */}
                  <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
                    {DAYS_ID.map((d, idx) => (
                      <span key={idx} className={`text-[8px] font-black uppercase ${idx === 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                        {d[0]}
                      </span>
                    ))}
                  </div>

                  {/* Mini Grid Day Cells */}
                  <div className="grid grid-cols-7 gap-0.5">
                    {gridDays.map((d, dIdx) => {
                      const dStr = formatLocalDate(d);
                      const isCurrentMonth = d.getMonth() === mIndex;
                      const evs = filteredAcademicEvents.filter(ev => dStr >= ev.startDate && dStr <= ev.endDate);

                      const hasLibur = evs.some(e => e.cat === 'libur');
                      const hasUjian = evs.some(e => e.cat === 'ujian');
                      const hasAkademik = evs.some(e => e.cat === 'akademik');
                      const hasKegiatan = evs.some(e => e.cat === 'kegiatan');

                      let cellClass = 'bg-white dark:bg-slate-900 text-slate-755 dark:text-slate-350';
                      if (!isCurrentMonth) {
                        cellClass = 'bg-slate-50/10 dark:bg-slate-955/5 text-slate-200 dark:text-slate-800 pointer-events-none opacity-20';
                      } else if (hasLibur) {
                        cellClass = 'bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-455 font-extrabold';
                      } else if (hasUjian) {
                        cellClass = 'bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-455 font-extrabold';
                      } else if (hasAkademik) {
                        cellClass = 'bg-sky-500/10 border border-sky-500/20 text-sky-600 dark:text-sky-455 font-extrabold';
                      } else if (hasKegiatan) {
                        cellClass = 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-455 font-extrabold';
                      }

                      const today = new Date();
                      const isToday = isCurrentMonth && d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
                      const abbrList = evs.filter(e => e.abbr).map(e => e.abbr!).slice(0, 1);
                      return (
                        <div
                          key={dIdx}
                          onClick={() => {
                            if (isCurrentMonth) {
                              setSelectedAcademicDayStr(dStr);
                              setAcademicMonthOffset(offset);
                              setAcademicViewMode('monthly');
                            }
                          }}
                          className={`min-h-[30px] rounded-lg text-[9px] font-bold flex flex-col items-center justify-start pt-0.5 relative cursor-pointer hover:shadow-inner ${cellClass} ${
                            isToday ? 'ring-1 ring-emerald-500' : ''
                          }`}
                          title={evs.map(e => e.title).join(' | ')}
                        >
                          <span className="leading-none">{d.getDate()}</span>
                          {isCurrentMonth && abbrList.length > 0 && (
                            <div className="flex flex-col gap-px mt-0.5 w-full px-0.5">
                              {abbrList.map((ab, ai) => (
                                <span key={ai} className="text-[7px] font-extrabold leading-tight text-center truncate opacity-90">{ab}</span>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-0.5 absolute bottom-0.5 justify-center">
                            {hasLibur && <span className="w-0.5 h-0.5 rounded-full bg-rose-500" />}
                            {hasUjian && <span className="w-0.5 h-0.5 rounded-full bg-amber-500" />}
                            {hasAkademik && <span className="w-0.5 h-0.5 rounded-full bg-sky-500" />}
                            {hasKegiatan && <span className="w-0.5 h-0.5 rounded-full bg-emerald-500" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Mini Keterangan List for this Month */}
                  {(() => {
                    const startOfMonthStr = `${yVal}-${String(mIndex + 1).padStart(2, '0')}-01`;
                    const lastDay = new Date(yVal, mIndex + 1, 0).getDate();
                    const endOfMonthStr = `${yVal}-${String(mIndex + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

                    const monthEvs = filteredAcademicEvents.filter(ev => 
                      ev.startDate <= endOfMonthStr && ev.endDate >= startOfMonthStr
                    ).sort((a, b) => a.startDate.localeCompare(b.startDate));

                    const formatDayRange = (s: string, e: string) => {
                      const [sY, sM, sD] = s.split('-').map(Number);
                      const [eY, eM, eD] = e.split('-').map(Number);
                      if (s === e) return `${sD}`;
                      if (sM === eM && sY === eY) return `${sD}-${eD}`;
                      return `${sD} ${MONTHS_ID[sM - 1]} - ${eD} ${MONTHS_ID[eM - 1]}`;
                    };

                    if (monthEvs.length === 0) return null;

                    return (
                      <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 max-h-[160px] overflow-y-auto pr-0.5">
                        {monthEvs.map((ev) => (
                          <div 
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAcademicDayStr(ev.startDate);
                              setAcademicMonthOffset(offset);
                              setAcademicViewMode('monthly');
                            }}
                            className="flex items-start gap-1.5 text-[10px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1 rounded-md transition-all"
                          >
                            <span className="font-black text-slate-900 dark:text-slate-100 shrink-0 bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[9px] min-w-[32px] text-center border border-slate-200/50 dark:border-slate-700">
                              {formatDayRange(ev.startDate, ev.endDate)}
                            </span>
                            {ev.abbr && (
                              <span className={`text-[8px] font-black px-1 py-0.5 rounded shrink-0 uppercase tracking-wider ${
                                ev.cat === 'libur' ? 'bg-rose-500 text-white' :
                                ev.cat === 'ujian' ? 'bg-amber-500 text-white' :
                                ev.cat === 'akademik' ? 'bg-sky-500 text-white' :
                                'bg-emerald-500 text-white'
                              }`}>
                                {ev.abbr}
                              </span>
                            )}
                            <span className="font-bold text-slate-800 dark:text-slate-200 whitespace-normal break-words leading-tight flex-grow">
                              {ev.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </Card>
              );
            })}
          </div>
        )}

        {/* ─── LEGEND & SUMMARY ACADEMIC ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {ACADEMIC_CATS.map((item) => (
              <div key={item.cat} className="flex items-center gap-2 text-xs text-slate-650 dark:text-slate-450 font-bold select-none">
                <div className={`w-3.5 h-3.5 rounded-lg ${item.bg} ${item.border} border-l-[3px] shadow-sm`} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const selectedCatInfo = selectedEvent ? CATS_INFO.find(c => c.cat === selectedEvent.cat) : null;
  const selectedCatColor = selectedEvent
    ? (selectedEvent.cat === 'akademik' ? 'from-sky-400 to-blue-500' :
       selectedEvent.cat === 'ibadah' ? 'from-emerald-400 to-teal-500' :
       selectedEvent.cat === 'admin' ? 'from-rose-400 to-pink-500' :
       'from-amber-400 to-orange-500')
    : '';

  const formCatColor = formCat === 'akademik' ? 'from-sky-400 to-blue-500' :
                       formCat === 'ibadah' ? 'from-emerald-400 to-teal-500' :
                       formCat === 'admin' ? 'from-rose-400 to-pink-500' :
                       'from-amber-400 to-orange-500';

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fadeIn pb-24">
      {/* ─── HEADER BAR ─── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <span>📅</span> Jadwal & Kalender Pesantren
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Sistem manajemen jadwal pekanan kepondokan dan kalender pendidikan tahunan terpadu.
          </p>
        </div>

        {activeMainTab === 'weekly' && isAdmin && (
          <div className="flex items-center gap-2 self-start md:self-auto">
            {events.length === 0 && (
              <Button 
                onClick={handleSeedPresets} 
                variant="outline"
                className="rounded-xl border-emerald-600/35 text-emerald-600 hover:bg-emerald-50 text-xs font-black flex items-center gap-1.5 h-9 px-3"
              >
                <span>🔄</span> Muat Jadwal Bawaan
              </Button>
            )}
            <Button 
              onClick={handleOpenAdd} 
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-md shadow-emerald-500/20 active:scale-95 transition-all animate-fadeIn"
            >
              <Plus className="h-4 w-4" />
              Tambah Kegiatan
            </Button>
          </div>
        )}
      </div>

      {/* ─── MAIN TAB SWITCHER & ACTIONS ─── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex border border-slate-200/50 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-950/20 p-1.5 rounded-2xl w-full sm:w-max shadow-inner">
          <button
            onClick={() => handleTabChange('weekly')}
            className={`flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-black transition-all rounded-xl uppercase tracking-wider w-1/2 sm:w-auto transform active:scale-95 duration-200 ${
              activeMainTab === 'weekly'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20 scale-[1.02]'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-900/30'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Jadwal Pekanan
          </button>
          <button
            onClick={() => handleTabChange('academic')}
            className={`flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-black transition-all rounded-xl uppercase tracking-wider w-1/2 sm:w-auto transform active:scale-95 duration-200 ${
              activeMainTab === 'academic'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20 scale-[1.02]'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-900/30'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            Kalender Pendidikan
          </button>
        </div>

        <Button
          onClick={() => setIsShareModalOpen(true)}
          variant="outline"
          className="rounded-2xl border-emerald-600/30 bg-emerald-50/60 hover:bg-emerald-100/70 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs flex items-center justify-center gap-2 h-11 px-4 shadow-sm active:scale-95 transition-all"
        >
          <Share2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>Bagikan Kalender</span>
        </Button>
      </div>

      {/* ─── TAB 1: AGENDA PEKANAN ─── */}
      {activeMainTab === 'weekly' ? (
        <>
          {/* ─── FILTERS & CONTROLS ─── */}
          <Card className="shadow-sm border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl overflow-hidden animate-fadeIn">
            <CardContent className="p-4 flex flex-col lg:flex-row gap-4 items-center justify-between">
              {/* Left: Navigation Control */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-100 dark:bg-slate-800/60 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-inner w-full lg:w-auto">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handlePrevWeek}
                  className="h-8 w-8 rounded-xl text-slate-650 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 shadow-sm"
                  title="Minggu Sebelumnya"
                >
                  <ChevronLeft className="h-4.5 w-4.5" />
                </Button>
                <span className="text-xs sm:text-sm font-extrabold px-3 text-slate-750 dark:text-slate-200 select-none min-w-[140px] text-center">
                  {weekLabel}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleNextWeek}
                  className="h-8 w-8 rounded-xl text-slate-650 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 shadow-sm"
                  title="Minggu Berikutnya"
                >
                  <ChevronRight className="h-4.5 w-4.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleGoToday}
                  className="h-8 px-2.5 rounded-xl text-[10px] uppercase font-black tracking-wider text-slate-600 dark:text-slate-350 hover:bg-white dark:hover:bg-slate-700 shadow-sm ml-1"
                >
                  Hari Ini
                </Button>
              </div>

              {/* Right wrapper grouping Middle & Right controls */}
              <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-end gap-3 w-full lg:w-auto flex-wrap">
                {/* Middle: View Mode Toggle & Pilih Banyak */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
                  <div className="flex bg-slate-100 dark:bg-slate-850 p-1 rounded-2xl border border-slate-200/40 dark:border-slate-850 shadow-inner">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      className={`px-4 py-1.5 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
                        viewMode === 'grid' 
                          ? 'bg-emerald-600 text-white shadow-sm' 
                          : 'text-slate-600 dark:text-slate-455 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <span>📊</span> Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`px-4 py-1.5 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
                        viewMode === 'list' 
                          ? 'bg-emerald-600 text-white shadow-sm' 
                          : 'text-slate-600 dark:text-slate-455 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <span>📝</span> Daftar
                    </button>
                  </div>

                  {isAdmin && (
                    <Button
                      onClick={handleToggleMultiSelect}
                      variant={isMultiSelectMode ? "destructive" : "outline"}
                      className="h-9 px-3 rounded-2xl font-extrabold text-xs flex items-center gap-1.5 active:scale-95 transition-all shadow-sm"
                    >
                      <CheckSquare className="h-4.5 w-4.5" />
                      <span>{isMultiSelectMode ? 'Batal' : 'Pilih Banyak'}</span>
                    </Button>
                  )}
                </div>

                {/* Right: Search & Category Filter */}
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  <div className="relative w-full sm:w-40 xl:w-48">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Cari kegiatan..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-10 bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500"
                    />
                  </div>

                  <Select value={catFilter} onValueChange={setCatFilter}>
                    <SelectTrigger className="w-full sm:w-32 xl:w-36 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-10 bg-white dark:bg-slate-950 font-semibold">
                      <div className="flex items-center gap-1.5">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                        <SelectValue placeholder="Kategori" />
                      </div>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="all">Semua Kategori</SelectItem>
                      <SelectItem value="akademik">Akademik</SelectItem>
                      <SelectItem value="ibadah">Ibadah & Giat</SelectItem>
                      <SelectItem value="admin">Administrasi</SelectItem>
                      <SelectItem value="evaluasi">Evaluasi</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={lembagaFilter} onValueChange={setLembagaFilter}>
                    <SelectTrigger className="w-full sm:w-32 xl:w-36 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-10 bg-white dark:bg-slate-955 font-semibold">
                      <div className="flex items-center gap-1.5">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                        <SelectValue placeholder="Lembaga" />
                      </div>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="all">Semua Lembaga</SelectItem>
                      <SelectItem value="SDITA">SDITA (SD)</SelectItem>
                      <SelectItem value="SMPITA">SMPITA (SMP)</SelectItem>
                      <SelectItem value="SMAITA">SMAITA (SMA)</SelectItem>
                      <SelectItem value="MTA">MTA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ─── MAIN CONTENT: GRID VIEW vs LIST VIEW ─── */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-emerald-600"></div>
              <p className="text-xs text-slate-400 font-bold">Memuat jadwal kegiatan...</p>
            </div>
          ) : viewMode === 'grid' ? (
            /* ─── CALENDAR GRID PANEL ─── */
            <div className="w-full overflow-x-auto rounded-3xl border border-slate-200 dark:border-slate-800 shadow-md animate-fadeIn">
              <div className="min-w-[850px] flex flex-row relative bg-white dark:bg-slate-900">
                
                {/* Time Column (Left) */}
                <div className="w-[60px] flex-shrink-0 flex flex-col border-r border-slate-100 dark:border-slate-800">
                  <div className="h-14 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20" />
                  <div className="flex-grow flex flex-col">
                    {Array.from({ length: HOURS_END - HOURS_START + 1 }, (_, i) => {
                      const hour = HOURS_START + i;
                      return (
                        <div 
                          key={hour} 
                          className="h-14 border-b border-slate-100 dark:border-slate-800/60 text-[10px] font-black text-slate-400 dark:text-slate-500 flex items-start justify-center pt-2 select-none"
                        >
                          {String(hour).padStart(2, '0')}:00
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Days Grid (Right) */}
                <div className="flex-grow flex flex-col">
                  <div className="h-14 grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                    {weekDays.map((date, idx) => {
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const compare = new Date(date);
                      compare.setHours(0, 0, 0, 0);
                      const isToday = compare.getTime() === today.getTime();
                      const dowName = DAYS_ID[(idx + 1) % 7];

                      return (
                        <div 
                          key={idx} 
                          className="flex flex-col items-center justify-center border-r last:border-r-0 border-slate-200 dark:border-slate-800"
                        >
                          <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{dowName}</span>
                          <span className={`text-xs font-black mt-0.5 w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday 
                              ? 'bg-emerald-600 text-white shadow-sm' 
                              : 'text-slate-700 dark:text-slate-300'
                          }`}>
                            {date.getDate()}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Grid Cells & Overlay Layer */}
                  <div className="relative flex-grow bg-white dark:bg-slate-900" style={{ height: `${(HOURS_END - HOURS_START + 1) * 56}px` }}>
                    {Array.from({ length: HOURS_END - HOURS_START + 1 }, (_, hIdx) => (
                      <div 
                        key={hIdx} 
                        className="absolute left-0 right-0 border-b border-slate-100 dark:border-slate-800/40 pointer-events-none" 
                        style={{ top: `${hIdx * 56}px`, height: '56px' }}
                      />
                    ))}
                    {Array.from({ length: 6 }, (_, colIdx) => (
                      <div 
                        key={colIdx} 
                        className="absolute top-0 bottom-0 border-r border-slate-100 dark:border-slate-800/30 pointer-events-none"
                        style={{ left: `${(colIdx + 1) * (100 / 7)}%` }}
                      />
                    ))}

                    {/* Events Placement Layer */}
                    <div className="absolute inset-0">
                      {filteredEvents.map((ev) => {
                        if (ev.h < HOURS_START || ev.h > HOURS_END) return null;
                        const colIdx = ev.resolvedDow === 0 ? 6 : ev.resolvedDow - 1;
                        const colW = 100 / 7;
                        
                        const topPx = (ev.h - HOURS_START) * 56 + (ev.m / 60) * 56;
                        const hPx = Math.max((ev.dur / 60) * 56 - 3, 24);
                        const leftPct = colIdx * colW + 0.45;
                        const widthPct = colW - 0.9;
                        const catClass = CAT_CLASSES[ev.cat] || CAT_CLASSES.akademik;
                        const isSelected = selectedEventIds.includes(ev.id);

                        return (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              if (isMultiSelectMode) {
                                handleToggleEventSelect(ev.id, e);
                              } else {
                                setSelectedEvent(ev);
                                setIsDetailOpen(true);
                              }
                            }}
                            className={`absolute rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between overflow-hidden shadow-sm cursor-pointer select-none active:scale-[0.98] transition-all hover:shadow-lg hover:scale-[1.02] hover:z-30 hover:!h-auto group ${catClass.bg} ${catClass.border} ${catClass.text} ${
                              isSelected ? 'ring-2 ring-emerald-500 dark:ring-emerald-400 ring-offset-1 z-20' : ''
                            }`}
                            style={{
                              top: `${topPx}px`,
                              height: `${hPx}px`,
                              left: `${leftPct}%`,
                              width: `${widthPct}%`
                            }}
                          >
                            <div className="min-w-0">
                              {isMultiSelectMode && (
                                <div className="absolute top-1.5 right-1.5 z-10 bg-white/95 dark:bg-slate-900 rounded-md p-0.5 border border-slate-200 dark:border-slate-800 shadow-sm">
                                  {isSelected ? (
                                    <CheckSquare className="h-3.5 w-3.5 text-emerald-600 fill-emerald-100 dark:fill-transparent" />
                                  ) : (
                                    <Square className="h-3.5 w-3.5 text-slate-400" />
                                  )}
                                </div>
                              )}
                              <div className="font-extrabold text-[10px] sm:text-xs leading-tight line-clamp-1 group-hover:line-clamp-none" title={ev.title}>
                                {ev.title}
                              </div>
                              <div className="flex flex-wrap gap-1 mt-0.5">
                                {ev.isDateSpecific && (
                                  <span className="text-[8px] bg-rose-500 text-white font-bold px-1 py-0.2 rounded inline-block">📌 Khusus</span>
                                )}
                                {ev.lembaga && ev.lembaga !== 'all' && (
                                  <span className="text-[8px] bg-slate-200/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-extrabold px-1 py-0.2 rounded inline-block">
                                    {ev.lembaga}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-[8px] font-bold opacity-75 mt-1 border-t border-current/10 pt-1 flex items-center gap-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              <span>{String(ev.h).padStart(2, '0')}:{String(ev.m).padStart(2, '0')}</span>
                            </div>
                          </div>
                        );
                      })}

                      {/* Current Time Indicator line */}
                      {(() => {
                        const today = new Date();
                        const currentDow = today.getDay();
                        const isThisWeek = weekDays.some(d => d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear());
                        
                        if (!isThisWeek) return null;
                        if (today.getHours() < HOURS_START || today.getHours() > HOURS_END) return null;
                        
                        const colIdx = currentDow === 0 ? 6 : currentDow - 1;
                        const colW = 100 / 7;
                        const leftPct = colIdx * colW;
                        const topPx = (today.getHours() - HOURS_START) * 56 + (today.getMinutes() / 60) * 56;
                        
                        return (
                          <div 
                            className="absolute right-0 h-0.5 bg-rose-500 dark:bg-rose-600 z-20 pointer-events-none flex items-center"
                            style={{ top: `${topPx}px`, left: `${leftPct}%`, width: `${colW}%` }}
                          >
                            <div className="w-2 h-2 rounded-full bg-rose-500 dark:bg-rose-600 -ml-1 border border-white" />
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ─── LIST / AGENDA VIEW ─── */
            <div className="space-y-4 animate-fadeIn">
              {groupedEventsByDay.map((dayData, dIdx) => {
                if (dayData.events.length === 0) return null;
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const compare = new Date(dayData.date);
                compare.setHours(0, 0, 0, 0);
                const isToday = compare.getTime() === today.getTime();

                return (
                  <div 
                    key={dIdx} 
                    className={`p-4 rounded-3xl border transition-all ${
                      isToday 
                        ? 'bg-emerald-50/20 border-emerald-200 dark:bg-emerald-950/10 dark:border-emerald-800 shadow-sm' 
                        : 'bg-white border-slate-100 dark:bg-slate-900/60 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100/80 dark:border-slate-800/80">
                      <div className={`w-2 h-2 rounded-full ${isToday ? 'bg-emerald-500 animate-pulse' : 'bg-slate-350 dark:bg-slate-655'}`} />
                      <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
                        {dayData.dowName}, {dayData.date.getDate()} {MONTHS_FULL[dayData.date.getMonth()]} {dayData.date.getFullYear()}
                        {isToday && <span className="ml-2 text-[9px] bg-emerald-600 text-white font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg shadow-sm">Hari Ini</span>}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {dayData.events.map((ev) => {
                        const catClass = CAT_CLASSES[ev.cat] || CAT_CLASSES.akademik;
                        const catInfo = CATS_INFO.find(c => c.cat === ev.cat);
                        const isSelected = selectedEventIds.includes(ev.id);

                        return (
                          <div 
                            key={ev.id}
                            onClick={(e) => {
                              if (isMultiSelectMode) {
                                handleToggleEventSelect(ev.id, e);
                              } else {
                                setSelectedEvent(ev);
                                setIsDetailOpen(true);
                              }
                            }}
                            className={`group p-4 rounded-2xl border cursor-pointer active:scale-[0.985] hover:scale-[1.005] transition-all hover:shadow-md flex flex-col justify-between gap-3 ${catClass.bg} ${catClass.border} ${catClass.text} ${
                              isSelected ? 'ring-2 ring-emerald-500 dark:ring-emerald-400 ring-offset-1' : ''
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isMultiSelectMode && (
                                    <div className="mr-1">
                                      {isSelected ? (
                                        <CheckSquare className="h-4 w-4 text-emerald-600 fill-emerald-100 dark:fill-transparent" />
                                      ) : (
                                        <Square className="h-4 w-4 text-slate-400" />
                                      )}
                                    </div>
                                  )}
                                  <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/60 dark:bg-slate-955/60 border border-current/10">
                                    {catInfo?.label}
                                  </span>
                                  {ev.lembaga && ev.lembaga !== 'all' && (
                                    <span className="text-[9px] bg-slate-105/60 dark:bg-slate-800 text-slate-700 dark:text-slate-350 font-black uppercase tracking-wider px-2 py-0.5 rounded-md">
                                      {ev.lembaga}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <h4 className="font-extrabold text-slate-950 dark:text-white text-xs sm:text-sm mt-2 line-clamp-2">
                                {ev.title}
                              </h4>
                              {ev.desc && (
                                <p className="text-[11px] opacity-75 mt-1.5 line-clamp-2 group-hover:line-clamp-none">
                                  {ev.desc}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 text-[11px] font-bold pt-2.5 border-t border-current/10 mt-1">
                              <Clock className="w-3.5 h-3.5 opacity-70" />
                              <span>
                                {String(ev.h).padStart(2, '0')}:{String(ev.m).padStart(2, '0')} WIB ({ev.dur} menit)
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Empty state fallback */}
              {filteredEvents.length === 0 && (
                <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl shadow-sm">
                  <div className="text-4xl mb-3">📅</div>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Tidak ada kegiatan terjadwal untuk minggu ini.</p>
                  <p className="text-xs text-slate-405 mt-1">Silakan cari kata kunci lain atau pilih kategori yang berbeda.</p>
                </div>
              )}
            </div>
          )}

          {/* ─── LEGEND & SUMMARY ─── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 animate-fadeIn">
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {CATS_INFO.map((item) => (
                <div key={item.cat} className="flex items-center gap-2 text-xs text-slate-650 dark:text-slate-450 font-bold select-none">
                  <div className={`w-3.5 h-3.5 rounded-lg ${item.bg} ${item.border} border-l-[3px] shadow-sm`} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
            
            <div className="text-[10px] sm:text-xs text-slate-400 italic flex items-center gap-1.5">
              <Info className="h-4 w-4 text-slate-450 shrink-0" />
              <span>Indikator garis merah menunjukkan posisi waktu berjalan hari ini.</span>
            </div>
          </div>
        </>
      ) : (
        renderAcademicCalendar()
      )}

      {/* Floating Action Bar for multi-select delete */}
      {isMultiSelectMode && selectedEventIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-white/90 dark:bg-slate-900/90 border border-slate-200/50 dark:border-slate-800/80 backdrop-blur-md rounded-2xl shadow-2xl p-4 flex items-center gap-4 animate-slideUp">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Terpilih: <strong className="text-emerald-600 dark:text-emerald-400 font-black">{selectedEventIds.length}</strong> kegiatan
          </span>
          <Button
            variant="destructive"
            onClick={handleConfirmDeleteMulti}
            className="rounded-xl text-xs font-bold px-4 h-9 shadow-md shadow-rose-500/25 active:scale-95 transition-all flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hapus Terpilih
          </Button>
        </div>
      )}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-md rounded-3xl border border-slate-200/50 dark:border-slate-800/80 bg-white/95 dark:bg-slate-955/95 backdrop-blur-xl shadow-2xl p-0 overflow-y-auto max-h-[90vh]">
          {selectedEvent && (
            <>
              {/* Colored top border band based on category */}
              <div className={`h-2 w-full bg-gradient-to-r ${selectedCatColor}`} />

              <div className="p-6 pt-8 pb-8 space-y-6">
                {/* Category and Target Badges */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${selectedCatInfo?.bg} ${selectedCatInfo?.text} border border-current/10 flex items-center gap-1`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                      {selectedCatInfo?.label}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-350 border border-slate-200/50 dark:border-slate-800 flex items-center gap-1">
                      🌐 {selectedEvent.lembaga && selectedEvent.lembaga !== 'all' ? selectedEvent.lembaga : 'Semua Lembaga'}
                    </span>
                  </div>
                  {selectedEvent.date ? (
                    <span className="bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 font-extrabold px-2 py-0.5 rounded-md text-[8px] uppercase tracking-wider border border-rose-200/20">
                      📅 Insidentil
                    </span>
                  ) : (
                    <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 font-extrabold px-2 py-0.5 rounded-md text-[8px] uppercase tracking-wider border border-emerald-200/20">
                      🔁 Rutin Pekan
                    </span>
                  )}
                </div>

                {/* Title */}
                <DialogHeader className="p-0">
                  <DialogTitle className="text-lg font-black text-slate-900 dark:text-white leading-tight">
                    {selectedEvent.title}
                  </DialogTitle>
                </DialogHeader>

                {/* Detail Information Card */}
                <div className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-150/40 dark:border-slate-800/40 space-y-3 shadow-inner">
                  <div className="flex items-start gap-3">
                    <div className="p-1.5 rounded-lg bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 mt-0.5">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] uppercase font-black tracking-widest text-slate-405 block">Waktu Pelaksanaan</span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Hari {DAYS_FULL[selectedEvent.dow]}, Pukul {String(selectedEvent.h).padStart(2, '0')}:{String(selectedEvent.m).padStart(2, '0')} WIB
                      </span>
                      <span className="text-[10px] text-slate-550 dark:text-slate-450 block">
                        Durasi: {selectedEvent.dur} menit (~{Math.round(selectedEvent.dur / 60 * 10) / 10} jam)
                      </span>
                    </div>
                  </div>

                  {selectedEvent.date && (
                    <div className="flex items-start gap-3 border-t border-slate-200/40 dark:border-slate-800/60 pt-3">
                      <div className="p-1.5 rounded-lg bg-rose-100/60 dark:bg-rose-950/40 text-rose-650 dark:text-rose-455 mt-0.5">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[9px] uppercase font-black tracking-widest text-slate-405 block">Tanggal Spesifik</span>
                        <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                          {selectedEvent.date.split('-').reverse().join(' / ')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <span className="text-[9px] uppercase font-black tracking-widest text-slate-450 dark:text-slate-500 block">Deskripsi Kegiatan</span>
                  <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-2xl p-4 border border-slate-150/20 dark:border-slate-850">
                    <p className="text-slate-650 dark:text-slate-350 leading-relaxed text-xs">
                      {selectedEvent.desc || 'Tidak ada deskripsi tambahan untuk kegiatan ini.'}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-150/40 dark:border-slate-850">
                  {isAdmin ? (
                    <div className="flex items-center justify-between w-full">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteEvent(selectedEvent.id)}
                        className="rounded-xl text-xs font-bold text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 active:scale-95 transition-all"
                      >
                        <Trash2 className="h-4 w-4 mr-1.5" /> Hapus
                      </Button>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIsDetailOpen(false)}
                          className="rounded-xl text-xs font-bold h-9"
                        >
                          Tutup
                        </Button>
                        <Button
                          size="sm"
                          onClick={(e) => {
                            setIsDetailOpen(false);
                            handleOpenEdit(selectedEvent, e);
                          }}
                          className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white text-xs font-bold h-9 shadow-md shadow-sky-500/20 active:scale-95 transition-all"
                        >
                          <Edit className="h-4 w-4 mr-1.5" /> Edit
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      onClick={() => setIsDetailOpen(false)}
                      className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-850 dark:hover:bg-slate-700 text-white font-bold h-10 transition-all active:scale-95"
                    >
                      Tutup
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: EVENT FORM (ADD/EDIT) ─── */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-md rounded-3xl border border-slate-200/50 dark:border-slate-800/80 bg-white/95 dark:bg-slate-955/95 backdrop-blur-xl shadow-2xl p-0 overflow-y-auto max-h-[90vh]">
          {/* Accent top line based on selected form category */}
          <div className={`h-2 w-full bg-gradient-to-r ${formCatColor} transition-all duration-300`} />
          
          <div className="p-6 pt-8 pb-8 space-y-6">
            <DialogHeader>
              <DialogTitle className="text-base font-black text-slate-950 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                {editingId ? '✏️ Edit Kegiatan' : '✨ Tambah Kegiatan Baru'}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-455">
                Isi rincian informasi agenda pondok pesantren di bawah ini.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-1 text-xs">
              {/* Judul Kegiatan */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Judul Kegiatan</label>
                <Input
                  placeholder="Contoh: KBM Nahwu & Sharaf"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="rounded-xl border-slate-200 dark:border-slate-800 h-10 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500"
                />
              </div>

              {/* Tipe Agenda (Weekly vs Date Specific) */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Tipe Kegiatan</label>
                <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/50 dark:border-slate-800/80 shadow-inner">
                  <button
                    type="button"
                    onClick={() => setFormType('weekly')}
                    className={`flex-1 py-1.5 text-xs font-black rounded-lg transition-all ${
                      formType === 'weekly'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-655 dark:text-slate-405 hover:text-slate-950 dark:hover:text-slate-200'
                    }`}
                  >
                    🔁 Rutin Pekanan
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormType('date')}
                    className={`flex-1 py-1.5 text-xs font-black rounded-lg transition-all ${
                      formType === 'date'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-655 dark:text-slate-405 hover:text-slate-950 dark:hover:text-slate-200'
                    }`}
                  >
                    📅 Tanggal Spesifik
                  </button>
                </div>
              </div>

              {/* Kategori & Lembaga Grid */}
              <div className="grid grid-cols-2 gap-3">
                {/* Kategori */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Kategori</label>
                  <Select value={formCat} onValueChange={(val) => setFormCat(val)}>
                    <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 h-10 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="akademik">🎓 Akademik</SelectItem>
                      <SelectItem value="ibadah">🕌 Ibadah & Giat</SelectItem>
                      <SelectItem value="admin">📁 Administrasi</SelectItem>
                      <SelectItem value="evaluasi">📊 Evaluasi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Lembaga */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px] mb-1">Lembaga Sasaran</label>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { val: 'all', label: '🌐 Semua' },
                      { val: 'SDITA', label: '🏫 SD' },
                      { val: 'SMPITA', label: '🏫 SMP' },
                      { val: 'SMAITA', label: '🏫 SMA' },
                      { val: 'MTA', label: '🕌 MTA' }
                    ].map((item) => {
                      const isSelected = item.val === 'all' 
                        ? formLembaga === 'all'
                        : formLembaga !== 'all' && formLembaga.split(',').includes(item.val);
                      
                      return (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() => handleToggleLembaga(item.val, formLembaga, setFormLembaga)}
                          className={`px-2 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border ${
                            isSelected
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm scale-95'
                              : 'bg-slate-50/50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-550 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Conditionally render Hari (weekly) or Tanggal (date) */}
              {formType === 'weekly' ? (
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Hari Pelaksanaan</label>
                  <Select value={String(formDow)} onValueChange={(val) => setFormDow(Number(val))}>
                    <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 h-10 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {DAYS_FULL.map((d, i) => (
                        <SelectItem key={i} value={String(i)}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Tanggal Agenda</label>
                  <Input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="rounded-xl border-slate-200 dark:border-slate-800 h-10 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500"
                  />
                </div>
              )}

              {/* Jam, Menit & Durasi */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Jam Mulai</label>
                  <Select value={String(formHour)} onValueChange={(val) => setFormHour(Number(val))}>
                    <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 h-10 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>{String(i).padStart(2, '0')}:00</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="font-extrabold text-slate-555 dark:text-slate-405 uppercase tracking-widest block text-[9px]">Menit</label>
                  <Select value={String(formMinute)} onValueChange={(val) => setFormMinute(Number(val))}>
                    <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 h-10 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                        <SelectItem key={m} value={String(m)}>{String(m).padStart(2, '0')} m</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="font-extrabold text-slate-555 dark:text-slate-405 uppercase tracking-widest block text-[9px]">Durasi</label>
                  <Select value={String(formDuration)} onValueChange={(val) => setFormDuration(Number(val))}>
                    <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 h-10 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {[15, 30, 45, 60, 90, 120, 150, 180, 240].map((d) => (
                        <SelectItem key={d} value={String(d)}>{d} m</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Deskripsi */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Deskripsi Tambahan</label>
                <textarea
                  placeholder="Contoh: Berlangsung di Masjid Jami' Pesantren"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500 focus:outline-none focus:border-slate-350 dark:focus:border-slate-700 transition-all resize-none"
                />
              </div>
            </div>

            <DialogFooter className="flex flex-row justify-end gap-2 pt-4 border-t border-slate-150/40 dark:border-slate-850">
              <Button
                variant="outline"
                onClick={() => setIsFormOpen(false)}
                className="rounded-xl text-xs font-bold h-9"
              >
                Batal
              </Button>
              <Button
                onClick={handleSaveEvent}
                className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-bold h-9 shadow-md shadow-emerald-500/25 active:scale-95 transition-all"
              >
                Simpan Kegiatan
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: AGENDA PENDIDIKAN FORM (ADD/EDIT) ─── */}
      <Dialog open={isAcademicFormOpen} onOpenChange={setIsAcademicFormOpen}>
        <DialogContent className="max-w-md rounded-3xl border border-slate-200/50 dark:border-slate-800/80 bg-white/95 dark:bg-slate-955/95 backdrop-blur-xl shadow-2xl p-0 overflow-y-auto max-h-[90vh]">
          {/* Accent top line based on selected category */}
          <div className={`h-2 w-full bg-gradient-to-r ${
            academicCat === 'akademik' ? 'from-sky-400 to-blue-500' :
            academicCat === 'ujian' ? 'from-amber-400 to-orange-500' :
            academicCat === 'libur' ? 'from-rose-400 to-pink-500' :
            'from-emerald-400 to-teal-500'
          } transition-all duration-300`} />
          
          <form onSubmit={handleSaveAcademicEvent} className="p-6 pt-8 pb-8 space-y-6">
            <DialogHeader>
              <DialogTitle className="text-base font-black text-slate-955 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                {editingAcademicId ? '✏️ Edit Agenda Pendidikan' : '✨ Tambah Agenda Pendidikan'}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-455">
                Isi informasi agenda kalender pendidikan pondok di bawah ini.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-1 text-xs">
              {/* Judul Agenda */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Nama Agenda</label>
                <Input
                  placeholder="Contoh: Pembagian Rapor Semester Ganjil"
                  value={academicTitle}
                  onChange={(e) => setAcademicTitle(e.target.value)}
                  className="rounded-xl border-slate-200 dark:border-slate-800 h-10 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500"
                />
              </div>

              {/* Singkatan (Abbr) */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Singkatan <span className="font-normal normal-case text-slate-400">(tampil di cell kalender)</span></label>
                <Input
                  placeholder="Contoh: PR, SAS-U, MPLS"
                  value={academicAbbr}
                  onChange={(e) => setAcademicAbbr(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="rounded-xl border-slate-200 dark:border-slate-800 h-10 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500 font-black tracking-widest"
                />
              </div>

              {/* Kategori & Lembaga Grid */}
              <div className="grid grid-cols-2 gap-3">
                {/* Kategori */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Kategori</label>
                  <Select value={academicCat} onValueChange={(val: any) => setAcademicCat(val)}>
                    <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 h-10 text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="akademik">🎓 Akademik</SelectItem>
                      <SelectItem value="ujian">📝 Ujian / Evaluasi</SelectItem>
                      <SelectItem value="libur">🛑 Libur Resmi</SelectItem>
                      <SelectItem value="kegiatan">🎪 Kegiatan Pondok</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Lembaga */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px] mb-1">Lembaga Sasaran</label>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { val: 'all', label: '🌐 Semua' },
                      { val: 'SDITA', label: '🏫 SD' },
                      { val: 'SMPITA', label: '🏫 SMP' },
                      { val: 'SMAITA', label: '🏫 SMA' },
                      { val: 'MTA', label: '🕌 MTA' }
                    ].map((item) => {
                      const isSelected = item.val === 'all' 
                        ? academicLembaga === 'all'
                        : academicLembaga !== 'all' && academicLembaga.split(',').includes(item.val);
                      
                      return (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() => handleToggleLembaga(item.val, academicLembaga, setAcademicLembaga)}
                          className={`px-2 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border ${
                            isSelected
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm scale-95'
                              : 'bg-slate-50/50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-555 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Rentang Tanggal Grid */}
              <div className="grid grid-cols-2 gap-3">
                {/* Tanggal Mulai */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Tanggal Mulai</label>
                  <Input
                    type="date"
                    value={academicStartDate}
                    onChange={(e) => setAcademicStartDate(e.target.value)}
                    className="rounded-xl border-slate-200 dark:border-slate-800 h-10 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500"
                  />
                </div>

                {/* Tanggal Selesai */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Tanggal Selesai</label>
                  <Input
                    type="date"
                    value={academicEndDate}
                    onChange={(e) => setAcademicEndDate(e.target.value)}
                    className="rounded-xl border-slate-200 dark:border-slate-800 h-10 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Deskripsi */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-550 dark:text-slate-400 uppercase tracking-widest block text-[9px]">Keterangan / Detail</label>
                <textarea
                  placeholder="Contoh: Santri diperbolehkan pulang mulai pukul 10:00 WIB"
                  value={academicDesc}
                  onChange={(e) => setAcademicDesc(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs bg-slate-50/50 dark:bg-slate-900 focus-visible:ring-emerald-500 focus:outline-none transition-all resize-none"
                />
              </div>
            </div>

            <DialogFooter className="flex flex-row justify-end gap-2 pt-4 border-t border-slate-150/40 dark:border-slate-850">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAcademicFormOpen(false)}
                className="rounded-xl text-xs font-bold h-9"
              >
                Batal
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-bold h-9 shadow-md shadow-emerald-500/25 active:scale-95 transition-all"
              >
                Simpan Agenda
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL BAGIKAN KALENDER PENDIDIKAN ─── */}
      <Dialog open={isShareModalOpen} onOpenChange={setIsShareModalOpen}>
        <DialogContent className="max-w-md rounded-3xl border border-slate-200/50 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                <Share2 className="h-5 w-5" />
              </span>
              Bagikan Kalender Pendidikan
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 pt-1">
              Bagikan tautan langsung ke wali santri, guru, atau grup WhatsApp. Ketika diklik, penerima akan langsung diarahkan ke halaman Kalender Pendidikan ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-400">Tahun Pelajaran:</span>
                <span className="font-black text-emerald-600 dark:text-emerald-400">TP {selectedTP}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-400">Filter Lembaga:</span>
                <span className="font-black text-slate-800 dark:text-slate-200">
                  {academicLembagaFilter === 'all' ? 'Semua Lembaga' : academicLembagaFilter}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Tautan Langsung (Direct Link)
              </label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={directShareUrl}
                  className="text-xs bg-slate-50 dark:bg-slate-900 font-mono text-slate-700 dark:text-slate-300 rounded-xl h-10 select-all"
                />
                <Button
                  onClick={handleCopyLink}
                  className={`h-10 px-3.5 rounded-xl font-bold text-xs shrink-0 transition-all ${
                    isCopied
                      ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-700 dark:hover:bg-slate-600'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-4 w-4 mr-1.5 text-emerald-200" />
                      Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1.5" />
                      Salin
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2.5">
              <Button
                onClick={handleShareWhatsApp}
                className="w-full h-11 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
              >
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                </svg>
                <span>Bagikan ke WhatsApp</span>
              </Button>

              {typeof navigator !== 'undefined' && !!navigator.share && (
                <Button
                  onClick={handleNativeShare}
                  variant="outline"
                  className="w-full h-10 rounded-2xl border-slate-200 dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Opsi Berbagi Lainnya (Share Sheet)</span>
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const CAT_CLASSES: Record<string, { bg: string, border: string, text: string }> = {
  akademik: {
    bg: 'bg-sky-50/70 dark:bg-sky-950/30 border-l-[3px] hover:bg-sky-100/80 dark:hover:bg-sky-950/50',
    border: 'border-sky-300 dark:border-sky-850',
    text: 'text-sky-850 dark:text-sky-350 border-l-sky-500 dark:border-l-sky-400'
  },
  ibadah: {
    bg: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-l-[3px] hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50',
    border: 'border-emerald-300 dark:border-emerald-850',
    text: 'text-emerald-850 dark:text-emerald-350 border-l-emerald-500 dark:border-l-emerald-400'
  },
  admin: {
    bg: 'bg-rose-50/70 dark:bg-rose-950/30 border-l-[3px] hover:bg-rose-100/80 dark:hover:bg-rose-950/50',
    border: 'border-rose-300 dark:border-rose-850',
    text: 'text-rose-850 dark:text-rose-350 border-l-rose-500 dark:border-l-rose-400'
  },
  evaluasi: {
    bg: 'bg-amber-50/70 dark:bg-amber-950/30 border-l-[3px] hover:bg-amber-100/80 dark:hover:bg-amber-950/50',
    border: 'border-amber-300 dark:border-amber-850',
    text: 'text-amber-850 dark:text-amber-350 border-l-amber-500 dark:border-l-amber-400'
  }
};
