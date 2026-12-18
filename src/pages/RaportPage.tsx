import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData } from '@/hooks/useStudentData';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useMenuPermissions } from '@/hooks/useMenuPermissions';
import { jsPDF } from 'jspdf';
import { 
  FileText, 
  Settings, 
  Download, 
  Layers, 
  User, 
  Calendar, 
  Sliders, 
  Trophy, 
  Search, 
  RefreshCw, 
  Info,
  ChevronRight,
  BookOpen,
  Edit,
  Eye,
  CheckCircle2,
  XCircle,
  FileCheck,
  ClipboardList,
  Save,
  Check,
  Copy,
  LayoutGrid,
  ChevronDown,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Label } from '@/components/ui/label';

import { DEFAULT_CURRICULUM_DATA, getExpectedJuzList, normalizeKurikulumKelas, resolveEffectiveCurriculumClass, matchesKurikulumKelas, LembagaType } from '@/config/curriculumData';
import { getTahfizhPredikat, getCapaianStatus, resolveCapaianSekolah } from '@/utils/tahfizhPredikat';

// Include jsPDF in window
if (typeof window !== 'undefined') {
  (window as any).jspdf = { jsPDF };
}

interface SesiUjian {
  id: string;
  juz: number;
  santri_id: string;
  santri_name: string;
  tipe_ujian: string;
  paket?: number;
  generated_at: string;
  selesai_at: string;
  locked_at?: string;
  status: string;
  total_skor?: number;
  rata_rata?: number;
  nilai_hafalan?: number;
  keterangan?: 'lulus' | 'tidak_lulus';
  examiner_name?: string;
  penguji?: string;
  pengujiNama?: string;
  materi_display?: string;
  catatan?: string;
  tajwid?: {
    makhraj?: number;
    sifat?: number;
    ghunnah?: number;
    mad?: number;
    assessments?: Record<string, any>;
  };
  deleted?: boolean;
}

interface Student {
  id: string;
  id_santri?: string;
  nama: string;
  lembaga?: string;
  nis?: string;
  nisn?: string;
  kelas: string;
  tingkat: string;
  guruHalaqah?: string;
  totalHafalan?: number;
  dormitory: string;
  // Opsi 3: tahun masuk pesantren untuk kalkulasi kelas efektif santri pindahan
  tahun_masuk?: string | null;
  angkatan?: string | null;
}

interface KurikulumRecord {
  id: string;
  lembaga: 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA';
  kelas: string;
  periode: 'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2';
  tipe_target: 'Kelas' | 'Sekolah';
  kurikulum_detail: {
    juz: string;
    halaman: number;
    target: number;
    range: string;
    detail_per_juz: string;
  };
}

interface CustomRaportData {
  student_id?: string;
  exam_type?: string;
  semester?: string;
  tahun_ajaran?: string;
  capaian_target_pts?: number | string;
  capaian_target_sekolah_pts?: number | string;
  keterangan_pts?: string;
  keterangan_sekolah_pts?: string;
  etika?: string;
  kesungguhan?: string;
  makhraj_huruf?: string;
  shifatul_huruf?: string;
  mad_huruf?: string;
  ghunnah_huruf?: string;
  waqaf_huruf?: string;
  catatan_makhraj?: string;
  catatan_shifatul?: string;
  catatan_mad?: string;
  catatan_ghunnah?: string;
  catatan_waqaf?: string;
  catatan_tajwid?: string;
  alpa?: number | string;
  izin?: number | string;
  sakit?: number | string;
  peringkat?: string;
  catatan_pembimbing?: string;
  nilai_ziyadah?: number | string;
  materi_ziyadah?: string;
  nilai_materi_1?: number | string;
  nilai_materi_2?: number | string;
  format_pts1_kelas7?: 'tahsin' | 'reguler';
  tanggal_raport?: string;
  tempat_raport?: string;
  // Opsi 2: Override target manual untuk santri pindahan
  override_target_halaman?: number;
  override_target_sekolah_halaman?: number;
  is_pindahan?: boolean;
  /** Total hafalan legacy yang tersimpan di raw_json; dipakai mendahului students.totalHafalan. */
  total_juz?: number;
  updated_at?: string;
}

interface RaportSettings {
  nama_sekolah_kop?: string;
  nama_sekolah?: string;
  alamat_sekolah?: string;
  kepala_sekolah?: string;
  niy_kepala_sekolah?: string;
  tempat_raport_default?: string;
  tanggal_raport_default?: string;
  catatan_umum_raport?: string;
  periode_ujian_aktif?: string;
  tahun_ajaran_aktif?: string;
  semester_aktif?: string;
}

const CATATAN_TEMPLATES = {
  makhraj: {
    title: "Template Catatan Makhraj",
    categories: [
      {
        name: "Sangat Baik",
        templates: [
          "Makhraj sudah sangat baik and benar, pertahankan!",
          "Alhamdulillah, makhraj huruf hijaiyah sudah sempurna",
          "Makhraj sudah tepat dan jelas, terus istiqomah",
          "Masya Allah, makhraj huruf sudah sangat baik dan benar"
        ]
      },
      {
        name: "Baik",
        templates: [
          "Makhraj sudah baik dan benar",
          "Makhraj huruf hijaiyah sudah baik, pertahankan",
          "Alhamdulillah makhraj sudah baik, terus tingkatkan",
          "Makhraj sudah benar, terus latihan agar lebih lancar"
        ]
      },
      {
        name: "Cukup Baik",
        templates: [
          "Makhraj cukup baik, perlu latihan lebih konsisten",
          "Makhraj sudah lumayan, tingkatkan lagi dengan latihan rutin",
          "Makhraj cukup baik, perlu perbaikan pada beberapa huruf",
          "Makhraj sudah cukup, perlu bimbingan lebih intensif"
        ]
      },
      {
        name: "Perlu Perbaikan",
        templates: [
          "Perlu perbaikan makhraj huruf hijaiyah, terutama huruf yang keluar dari tenggorokan",
          "Makhraj perlu diperbaiki, fokus pada huruf-huruf yang sulit",
          "Perlu latihan makhraj lebih intensif dengan bimbingan guru",
          "Makhraj masih perlu banyak perbaikan, semangat terus belajar"
        ]
      },
      {
        name: "Spesifik",
        templates: [
          "Makhraj huruf ح، خ، ع، غ perlu diperbaiki",
          "Perlu perbaikan makhraj huruf yang keluar dari tenggorokan",
          "Makhraj huruf ص، ض، ط، ظ masih perlu latihan",
          "Fokus perbaikan pada makhraj huruf-huruf syafawi (bibir)"
        ]
      }
    ]
  },
  shifatul: {
    title: "Template Catatan Shifatul Huruf",
    categories: [
      {
        name: "Sangat Baik",
        templates: [
          "Shifatul huruf sudah sangat tepat and sempurna",
          "Masya Allah, sifat-sifat huruf sudah dikuasai dengan baik",
          "Shifatul huruf sudah sangat baik, pertahankan kualitasnya",
          "Alhamdulillah, penerapan sifat huruf sudah sempurna"
        ]
      },
      {
        name: "Baik",
        templates: [
          "Shifatul huruf sudah baik dan tepat",
          "Sifat-sifat huruf sudah dikuasai dengan baik",
          "Shifatul huruf sudah benar, terus pertahankan",
          "Penerapan sifat huruf sudah baik, tingkatkan terus"
        ]
      },
      {
        name: "Cukup Baik",
        templates: [
          "Shifatul huruf cukup baik, perlu latihan lebih rutin",
          "Sifat huruf sudah lumayan, tingkatkan pemahaman",
          "Shifatul huruf cukup, perlu bimbingan lebih intensif",
          "Penerapan sifat huruf cukup baik, perlu konsistensi"
        ]
      },
      {
        name: "Perlu Perbaikan",
        templates: [
          "Perlu perbaikan shifatul huruf, terutama sifat jahr dan hams",
          "Shifatul huruf masih perlu banyak latihan dan bimbingan",
          "Perlu fokus mempelajari sifat-sifat huruf dengan lebih detail",
          "Shifatul huruf perlu diperbaiki, semangat terus belajar"
        ]
      }
    ]
  },
  tajwid: {
    title: "Template Catatan Tajwid",
    categories: [
      {
        name: "Sangat Baik",
        templates: [
          "Tajwid sudah sangat baik dan benar, pertahankan!",
          "Masya Allah, penguasaan hukum tajwid sudah sempurna",
          "Tajwid sudah sangat baik, terus istiqomah dalam bacaan",
          "Alhamdulillah, semua hukum tajwid sudah diterapkan dengan benar"
        ]
      },
      {
        name: "Baik",
        templates: [
          "Tajwid sudah baik dan benar",
          "Hukum tajwid sudah dikuasai dengan baik",
          "Tajwid sudah benar, pertahankan kualitas bacaan",
          "Penerapan hukum tajwid sudah baik, terus tingkatkan"
        ]
      },
      {
        name: "Cukup Baik",
        templates: [
          "Tajwid cukup baik, perlu latihan lebih konsisten",
          "Hukum tajwid sudah lumayan, tingkatkan pemahaman",
          "Tajwid cukup baik, perlu perbaikan pada beberapa hukum",
          "Penerapan tajwid cukup, perlu bimbingan lebih intensif"
        ]
      },
      {
        name: "Perlu Perbaikan",
        templates: [
          "Perlu perbaikan hukum tajwid, terutama mad dan ghunnah",
          "Tajwid masih perlu banyak latihan, fokus pada hukum nun sukun",
          "Perlu bimbingan intensif untuk hukum-hukum tajwid",
          "Tajwid perlu diperbaiki, semangat terus belajar"
        ]
      },
      {
        name: "Spesifik",
        templates: [
          "Perlu perbaikan hukum mad (panjang pendek bacaan)",
          "Fokus pada hukum nun sukun dan tanwin (idgham, ikhfa, iqlab, izhar)",
          "Perlu latihan hukum qalqalah dan ra' (tafkhim dan tarqiq)",
          "Tingkatkan pemahaman hukum mim sukun dan lam ta'rif"
        ]
      }
    ]
  },
  mad: {
    title: "Template Catatan Ahkamul Madd wal Qashr",
    categories: [
      {
        name: "Sangat Baik",
        templates: [
          "Kadar panjang mad thabi'i (2 harakat) dan mad far'i sangat akurat dan konsisten.",
          "Penerapan hukum mad sangat tepat, stabil, dan sesuai kaidah tajwid.",
          "Masya Allah, ukuran harakat mad wajib, jaiz, dan lazim terlaksana sempurna."
        ]
      },
      {
        name: "Baik",
        templates: [
          "Ketepatan mad thabi'i (2 harakat) dan mad far'i konsisten.",
          "Penerapan hukum mad sudah baik dan benar sesuai ukuran harakat.",
          "Kadar panjang bacaan mad sudah terkontrol dengan baik."
        ]
      },
      {
        name: "Cukup Baik",
        templates: [
          "Kadar panjang mad cukup baik, namun sesekali mad thabi'i masih kurang dari 2 harakat.",
          "Penerapan mad thabi'i cukup, perlu menjaga kestabilan panjang mad wajib dan jaiz.",
          "Perlu lebih teliti dan tenang agar ukuran panjang mad tidak terburu-buru."
        ]
      },
      {
        name: "Perlu Perbaikan",
        templates: [
          "Perlu perbaikan mendasar pada ukuran panjang pendek bacaan mad.",
          "Mad thabi'i sering terbaca terlalu pendek atau mad far'i tidak mencapai kadar harakatnya.",
          "Wajib bimbingan intensif dalam mengukur ketukan dan harakat mad."
        ]
      }
    ]
  },
  ghunnah: {
    title: "Template Catatan Ahkamul Huruf & Ghunnah",
    categories: [
      {
        name: "Sangat Baik",
        templates: [
          "Penerapan hukum nun/mim mati dan kesempurnaan ghunnah sangat tepat dan merdu.",
          "Masya Allah, tempo ghunnah (akmal ma yakun) pada nun/mim bertasydid dan ikhfa sangat sempurna.",
          "Penguasaan izhar, idgham, iqlab, dan ikhfa sangat baik dan jelas."
        ]
      },
      {
        name: "Baik",
        templates: [
          "Hukum nun/mim mati dan dengung (ghunnah) terlaksana tepat.",
          "Penerapan hukum nun sukun, tanwin, dan mim mati sudah baik.",
          "Tempo dengung ghunnah sudah tertahan dengan baik."
        ]
      },
      {
        name: "Cukup Baik",
        templates: [
          "Penerapan ghunnah cukup baik, namun tempo dengung terkadang masih terburu-buru.",
          "Hukum nun/mim mati cukup, perlu penguatan pada kesempurnaan dengung ikhfa dan idgham.",
          "Dengung ghunnah sudah ada, perlu penyesuaian kadar tahanan suaranya."
        ]
      },
      {
        name: "Perlu Perbaikan",
        templates: [
          "Perlu perbaikan hukum nun/mim mati, dengung ghunnah sering tidak terbaca.",
          "Hukum ikhfa dan idgham bighunnah belum teraplikasi, dengung sering terlewat.",
          "Wajib dibimbing lebih teliti dalam membedakan izhar, idgham, iqlab, dan ikhfa."
        ]
      }
    ]
  },
  waqaf: {
    title: "Template Catatan Ahkamul Waqaf wal Ibtida'",
    categories: [
      {
        name: "Sangat Baik",
        templates: [
          "Pemberhentian nafas (waqaf) dan memulai kembali (ibtida') sangat tepat dan sempurna.",
          "Masya Allah, pemenggalan ayat dan pemilihan tempat waqaf sangat tepat sesuai makna ayat.",
          "Penguasaan tanda-tanda waqaf mushaf sangat akurat dan teratur."
        ]
      },
      {
        name: "Baik",
        templates: [
          "Pemberhentian nafas dan ibtida' sesuai tanda waqaf mushaf.",
          "Penerapan waqaf dan ibtida' sudah baik dan teratur.",
          "Pengaturan nafas dan pemotongan ayat sudah tepat."
        ]
      },
      {
        name: "Cukup Baik",
        templates: [
          "Penerapan waqaf cukup baik, sesekali masih berhenti di sembarang tempat karena kehabisan nafas.",
          "Waqaf dan ibtida' cukup, perlu lebih cermat memperhatikan tanda waqaf mushaf.",
          "Perlu latihan pengaturan nafas agar tidak memotong kata di tengah kalimat."
        ]
      },
      {
        name: "Perlu Perbaikan",
        templates: [
          "Penerapan waqaf dan ibtida' masih kurang tepat, sering memotong kata/kalimat yang belum sempurna.",
          "Perlu bimbingan intensif dalam kaidah berhenti dan memulai bacaan Al-Qur'an.",
          "Belum memahami tanda waqaf mushaf, nafas sering terputus di tengah ayat tanpa ibtida' yang benar."
        ]
      }
    ]
  },
  pembimbing: {
    title: "Template Catatan Pembimbing",
    categories: [
      {
        name: "Sangat Baik",
        templates: [
          "Masya Allah, hafalan sangat lancar dan berkualitas. Pertahankan semangat dan istiqomah muroja'ah!",
          "Alhamdulillah, progress hafalan sangat baik. Terus tingkatkan kualitas dan kuantitas hafalan!",
          "Luar biasa! Hafalan lancar, tajwid benar, semangat tinggi. Jadilah teladan bagi teman-teman!",
          "Sangat membanggakan! Hafalan kuat, bacaan bagus, kedisiplinan tinggi. Barakallahu fiik!"
        ]
      },
      {
        name: "Baik - Motivasi",
        templates: [
          "Hafalan sudah baik dan lancar, terus semangat muroja'ah setiap hari!",
          "Alhamdulillah progress baik, tingkatkan lagi kualitas hafalan and tajwid",
          "Hafalan lancar, pertahankan semangat dan konsistensi muroja'ah",
          "Bagus! Terus istiqomah menambah dan muroja'ah hafalan setiap hari"
        ]
      },
      {
        name: "Baik - Saran",
        templates: [
          "Hafalan baik, namun perlu lebih rajin muroja'ah agar tidak lupa",
          "Progress baik, tingkatkan kualitas dengan fokus pada tajwid dan makhraj",
          "Hafalan lancar, namun perlu lebih konsisten dalam setoran harian",
          "Bagus, namun perlu lebih disiplin dalam jadwal muroja'ah"
        ]
      },
      {
        name: "Cukup - Motivasi",
        templates: [
          "Hafalan cukup baik, tingkatkan semangat dan konsistensi muroja'ah",
          "Progress cukup, perlu lebih fokus dan disiplin dalam menghafal",
          "Hafalan lumayan, tingkatkan dengan muroja'ah lebih rutin",
          "Cukup baik, namun perlu lebih semangat dan istiqomah"
        ]
      },
      {
        name: "Perlu Perbaikan",
        templates: [
          "Perlu lebih rajin muroja'ah dan setoran hafalan. Semangat, pasti bisa!",
          "Hafalan masih perlu banyak perbaikan, tingkatkan kedisiplinan dan fokus",
          "Perlu bimbingan lebih intensif dan muroja'ah lebih rutin. Jangan menyerah!",
          "Masih perlu usaha lebih keras, tingkatkan semangat and konsistensi"
        ]
      },
      {
        name: "Motivasi Umum",
        templates: [
          "Terus semangat menghafal Al-Qur'an, Allah akan mudahkan setiap langkahmu!",
          "Jangan pernah menyerah, hafalan Al-Qur'an adalah investasi akhirat terbaik!",
          "Istiqomah adalah kunci, sedikit demi sedikit asal konsisten pasti berhasil!",
          "Allah bersama orang-orang yang sabar and istiqomah. Terus semangat!"
        ]
      },
      {
        name: "Saran Praktis",
        templates: [
          "Tingkatkan muroja'ah minimal 2 juz per hari agar hafalan tidak mudah lupa",
          "Fokus pada kualitas bacaan, jangan terburu-buru dalam menghafal",
          "Manfaatkan waktu pagi setelah subuh untuk menghafal, lebih berkah dan mudah",
          "Buat jadwal muroja'ah yang teratur dan disiplin menjalankannya"
        ]
      }
    ]
  }
};

export type TajwidAspect = 'makhraj' | 'shifatul' | 'mad' | 'ghunnah' | 'waqaf';

export const getTajwidDefaultCatatan = (
  aspect: TajwidAspect,
  predikat: string = 'Baik',
  isKelas7TahsinMode: boolean = false
): string => {
  const norm = (predikat || '').toLowerCase();
  const isIstimewa = norm.includes('istimewa') || norm.includes('sangat');
  const isCukup = norm.includes('cukup');
  const isKurang = norm.includes('kurang') || norm.includes('perlu');

  // Khusus Kelas 7 SMPITA Mode Tahsin (Materi Sesi A / Ujian Lisan Tahsin)
  if (isKelas7TahsinMode) {
    if (aspect === 'makhraj') {
      if (isKurang) return 'Pelafalan 6 huruf Al-Halq masih kurang tepat, perlu bimbingan intensif pada huruf tenggorokan.';
      if (isCukup) return 'Pelafalan 6 huruf Al-Halq cukup baik, perlu terus melatih ketepatan Aqshal, Wasthul, dan Adnal Halq.';
      if (isIstimewa) return 'Pelafalan 6 huruf Al-Halq (ء هـ ع ح غ خ) sangat fasih, tepat, dan sempurna.';
      return 'Ketepatan pelafalan 6 huruf Al-Halq (ء هـ ع ح غ خ): Aqshal, Wasthul, dan Adnal Halq.';
    }
    if (aspect === 'shifatul') {
      if (isKurang) return 'Penerapan sifat huruf halq (hams, jahr, syiddah) masih kurang, perlu latihan khusus.';
      if (isCukup) return 'Penerapan sifat huruf halq cukup, perlu pembiasaan sifat hams dan jahr pada huruf tenggorokan.';
      if (isIstimewa) return 'Penerapan sifat huruf halq sangat tepat dan sempurna pada seluruh ayat praktik.';
      return 'Penerapan sifat huruf halq: Hams, Jahr, Syiddah, Rikhawah, dan Tawassuth pada huruf tenggorokan.';
    }
    if (aspect === 'mad') {
      if (isKurang) return 'Ketepatan mad thabi\'i pada ayat-ayat praktik Al-Halq masih sering terburu-buru, perlu perbaikan.';
      if (isCukup) return 'Kadar panjang mad thabi\'i cukup baik, perlu menjaga kestabilan 2 harakat pada praktik ayat.';
      if (isIstimewa) return 'Ketepatan mad thabi\'i (2 harakat) pada ayat-ayat praktik Al-Halq sangat konsisten dan akurat.';
      return 'Ketepatan mad thabi\'i (2 harakat) pada ayat-ayat praktik ujian Al-Halq.';
    }
    if (aspect === 'ghunnah') {
      if (isKurang) return 'Penguasaan Ahkam Nun Sukun & Tanwin masih kurang, sering keliru membedakan izhar, idgham, dan ikhfa.';
      if (isCukup) return 'Penguasaan Ahkam Nun Sukun & Tanwin cukup, perlu pemantapan tempo dengung pada ikhfa dan idgham.';
      if (isIstimewa) return 'Penguasaan Ahkam Nun Sukun & Tanwin (Izhar, Idgham, Iqlab, Ikhfa) sangat sempurna dan akurat.';
      return 'Penguasaan Ahkam Nun Sukun & Tanwin: Izhar Halqi, Idgham, Iqlab, dan Ikhfa\' Haqiqi.';
    }
    if (aspect === 'waqaf') {
      if (isKurang) return 'Ketepatan waqaf dan ibtida\' pada ayat praktik masih kurang tepat, nafas terputus di sembarang kata.';
      if (isCukup) return 'Ketepatan waqaf dan ibtida\' cukup baik, perlu lebih cermat memperhatikan tanda waqaf mushaf.';
      if (isIstimewa) return 'Ketepatan waqaf dan ibtida\' pada ayat praktik ujian lisan sangat sempurna dan akurat.';
      return 'Ketepatan waqaf dan ibtida\' pada ayat-ayat praktik ujian lisan kelas 7.';
    }
  }

  // Standar Umum Seluruh Jenjang (SDITA, SMPITA, SMAITA, MTA)
  if (aspect === 'makhraj') {
    if (isKurang) return 'Makhraj masih kurang tepat, wajib bimbingan intensif pada makharijul huruf.';
    if (isCukup) return 'Makhraj cukup baik, perlu latihan lebih konsisten pada huruf-huruf tertentu.';
    if (isIstimewa) return 'Pengucapan makhorijul huruf sudah sangat baik, tepat, dan fasih.';
    return 'Ketepatan makhraj 29 huruf hijaiyyah sudah baik dan benar.';
  }

  if (aspect === 'shifatul') {
    if (isKurang) return 'Perlu perbaikan shifatul huruf, terutama sifat jahr, hams, dan qolqolah.';
    if (isCukup) return 'Shifatul huruf cukup baik, namun pantulan qolqolah dan desis hams perlu dilatih lebih rutin.';
    if (isIstimewa) return 'Penerapan sifatul huruf dan qolqolah sangat tepat, terkontrol, dan sempurna.';
    return 'Penerapan sifatul huruf dan qolqolah terkontrol dengan baik.';
  }

  if (aspect === 'mad') {
    if (isKurang) return 'Perlu perbaikan mendasar pada ukuran panjang pendek bacaan mad.';
    if (isCukup) return 'Kadar panjang mad cukup baik, namun sesekali mad thabi\'i masih kurang dari 2 harakat.';
    if (isIstimewa) return 'Kadar panjang mad thabi\'i (2 harakat) dan mad far\'i sangat akurat dan konsisten.';
    return 'Ketepatan mad thabi\'i (2 harakat) dan mad far\'i konsisten.';
  }

  if (aspect === 'ghunnah') {
    if (isKurang) return 'Perlu perbaikan hukum nun/mim mati, dengung ghunnah sering tidak terbaca.';
    if (isCukup) return 'Penerapan ghunnah cukup baik, namun tempo dengung terkadang masih terburu-buru.';
    if (isIstimewa) return 'Penerapan hukum nun/mim mati dan kesempurnaan ghunnah sangat tepat dan merdu.';
    return 'Hukum nun/mim mati dan dengung (ghunnah) terlaksana tepat.';
  }

  if (aspect === 'waqaf') {
    if (isKurang) return 'Penerapan waqaf dan ibtida\' masih kurang tepat, sering memotong kata/kalimat yang belum sempurna.';
    if (isCukup) return 'Penerapan waqaf cukup baik, sesekali masih berhenti di sembarang tempat karena kehabisan nafas.';
    if (isIstimewa) return 'Pemberhentian nafas (waqaf) dan memulai kembali (ibtida\') sangat tepat dan sempurna.';
    return 'Pemberhentian nafas dan ibtida\' sesuai tanda waqaf mushaf.';
  }

  return 'Sudah dinilai dengan baik.';
};

export const isCatatanInconsistentWithPredikat = (
  predikat: string,
  catatan?: string
): boolean => {
  if (!catatan || catatan.trim() === '') return true;
  const p = (predikat || '').toLowerCase();
  const c = catatan.trim();

  // Daftar template default kalimat bernada positif ("Baik") bawaan generator lama
  const knownPositiveDefaults = [
    "Ketepatan mad thabi'i (2 harakat) dan mad far'i konsisten.",
    "Ketepatan mad thabi'i (2 harakat) pada ayat-ayat praktik ujian Al-Halq.",
    "Hukum nun/mim mati dan dengung (ghunnah) terlaksana tepat.",
    "Penguasaan Ahkam Nun Sukun & Tanwin: Izhar Halqi, Idgham, Iqlab, dan Ikhfa' Haqiqi.",
    "Pemberhentian nafas dan ibtida' sesuai tanda waqaf mushaf.",
    "Ketepatan waqaf dan ibtida' pada ayat-ayat praktik ujian lisan kelas 7.",
    "Ketepatan makhraj 29 huruf hijaiyyah sesuai kaidah lembaga.",
    "Makhorijul huruf dan tajwid telah dinilai dalam ujian.",
    "Penerapan sifatul huruf dan qolqolah terkontrol dengan baik.",
    "Penerapan sifatul huruf sudah baik, hanya perlu penyempurnaan kecil.",
    "Penerapan sifat huruf halq: Hams, Jahr, Syiddah, Rikhawah, dan Tawassuth pada huruf tenggorokan.",
    "Ketepatan pelafalan 6 huruf Al-Halq (ء هـ ع ح غ خ): Aqshal, Wasthul, dan Adnal Halq."
  ];

  if ((p.includes('kurang') || p.includes('cukup')) && knownPositiveDefaults.includes(c)) {
    return true;
  }

  // Jika predikat Kurang, namun kalimat mencerminkan capaian baik/tepat/konsisten
  if (p.includes('kurang')) {
    if (
      c.includes('terlaksana tepat') || 
      c.includes('dan mad far\'i konsisten') || 
      c.includes('sesuai tanda waqaf mushaf') ||
      c.includes('terkontrol dengan baik') ||
      c.includes('sudah sangat baik') ||
      c.includes('sudah baik dan benar')
    ) {
      return true;
    }
  }

  // Jika predikat Cukup, namun kalimat menyatakan konsisten / terlaksana tepat
  if (p.includes('cukup')) {
    if (
      c.includes('terlaksana tepat') || 
      c.includes('dan mad far\'i konsisten') ||
      c.includes('sangat akurat dan konsisten') ||
      c.includes('sudah sangat baik')
    ) {
      return true;
    }
  }

  return false;
};

export const resolveTajwidCatatanWithSync = (
  aspect: TajwidAspect,
  predikat: string,
  customCatatan?: string,
  sessionCatatan?: string,
  isKelas7TahsinMode: boolean = false
): string => {
  // 1. Jika ada catatan khusus dari penguji sesi ujian (khusus makhraj)
  if (aspect === 'makhraj' && sessionCatatan && (!customCatatan || customCatatan.trim() === '')) {
    return sessionCatatan;
  }

  // 2. Jika ada customCatatan yang sudah disimpan atau diinput
  if (customCatatan && customCatatan.trim() !== '') {
    // Periksa apakah bertentangan dengan predikat santri (misal predikat Kurang tapi catatan memuji)
    if (isCatatanInconsistentWithPredikat(predikat, customCatatan)) {
      return getTajwidDefaultCatatan(aspect, predikat, isKelas7TahsinMode);
    }
    return customCatatan;
  }

  // 3. Fallback sinkron otomatis sesuai predikat
  return getTajwidDefaultCatatan(aspect, predikat, isKelas7TahsinMode);
};

const getLembaga = (kelas: string, tingkat: string): 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA' => {
  const cleanKelas = (kelas || '').toUpperCase().trim();
  const cleanTingkat = (tingkat || '').toUpperCase().trim();
  
  if (cleanKelas.includes('SDITA') || cleanTingkat.includes('SDITA') || cleanTingkat === 'SD') return 'SDITA';
  if (cleanKelas.includes('SMPITA') || cleanTingkat.includes('SMPITA') || cleanTingkat === 'SMP') return 'SMPITA';
  if (cleanKelas.includes('SMAITA') || cleanTingkat.includes('SMAITA') || cleanTingkat === 'SMA') return 'SMAITA';
  if (cleanKelas.includes('MTA') || cleanTingkat.includes('MTA')) return 'MTA';
  
  const num = parseInt(cleanKelas) || 0;
  if (num >= 1 && num <= 6) return 'SDITA';
  if (num >= 7 && num <= 9) return 'SMPITA';
  if (num >= 10 && num <= 12) return 'SMAITA';
  
  return 'SDITA';
};

const normalizeKelasForKurikulum = (kelas: string): string => {
  if (!kelas) return '';
  let clean = kelas.trim().toUpperCase();

  // Khusus MTA
  const mtaMatch = clean.match(/MTA\s*(\d+|I{1,6}|IV|V|VI)/i);
  if (mtaMatch) {
    const val = mtaMatch[1].toUpperCase();
    const romanToArabic: Record<string, string> = { 'I': '1', 'II': '2', 'III': '3', 'IV': '4', 'V': '5', 'VI': '6' };
    const num = romanToArabic[val] || val;
    return `MTA ${num}`;
  }

  // Non-MTA: Hapus prefix lembaga & kata kelas
  let normalized = clean
    .replace(/\s+/g, '')
    .replace(/^(SDITA|SMPITA|SMAITA|SD|SMP|SMA)/, '')
    .replace(/^KELAS/, '');

  const overrideMatch = normalized.match(/(?:TARGET|KURIKULUM|T|K)[:\s]?(?:KELAS)?[:\s]?(\d+|XII|XI|X|IX|VIII|VII|VI|IV|V|I{1,3})/i);
  let source = overrideMatch ? overrideMatch[1] : normalized;

  const arabicMatch = source.match(/^(\d+)/);
  if (arabicMatch) return arabicMatch[1];
  
  const romanMatch = source.match(/^(XII|XI|X|IX|VIII|VII|VI|IV|V|I{1,3})/);
  if (romanMatch) {
    const romanToArabic: Record<string, string> = { 'I': '1', 'II': '2', 'III': '3', 'IV': '4', 'V': '5', 'VI': '6', 'VII': '7', 'VIII': '8', 'IX': '9', 'X': '10', 'XI': '11', 'XII': '12' };
    return romanToArabic[romanMatch[1]] || source;
  }
  
  return kelas;
};

const getSemesterDateRange = (tahunAjaran: string, semester: string) => {
  const _currentYear = new Date().getFullYear();
  const _defaultTA = `${_currentYear}/${_currentYear + 1}`;
  const parts = (tahunAjaran || _defaultTA).split('/');
  const startYear = parseInt(parts[0]) || _currentYear;
  const endYear = parseInt(parts[1]) || (startYear + 1);
  
  if (semester === '1') {
    const start = new Date(startYear, 6, 1);
    const end = new Date(startYear, 11, 31, 23, 59, 59);
    return { start, end };
  } else {
    const start = new Date(endYear, 0, 1);
    const end = new Date(endYear, 5, 30, 23, 59, 59);
    return { start, end };
  }
};

const getPredikat = (nilai: number, kkm: number): string => getTahfizhPredikat(nilai, kkm);

const getEstimatedHeight = (val: any) => {
  const text = String(val || '');
  if (!text) return '38px';
  const lines = text.split('\n');
  let lineCount = lines.length;
  lines.forEach(line => {
    lineCount += Math.floor(line.length / 24);
  });
  return `${Math.max(1, Math.min(6, lineCount)) * 20 + 16}px`;
};

// Auto-resizable TextArea component
const AutoResizableTextarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className, style, ...props }) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  };

  return (
    <textarea
      {...props}
      ref={textareaRef}
      onFocus={adjustHeight}
      onInput={(e) => {
        adjustHeight();
        if (props.onInput) props.onInput(e);
      }}
      style={{ height: getEstimatedHeight(props.value), ...style }}
      rows={1}
    />
  );
};
interface StudentInputRowProps {
  row: {
    student: Student;
    details: any;
    rataRata: number;
    predikat: string;
    juzCount: number;
  };
  idx: number;
  examType: string;
  semester: string;
  tahunAjaran: string;
  lembagaFilter: string;
  customData: CustomRaportData;
  targetHalaman: number;
  targetSekolahHalaman: number;
  savedFields: Record<string, boolean>;
  handleCellChange: (student: Student, field: keyof CustomRaportData, value: any) => void;
  handleTriggerTemplate: (field: 'makhraj' | 'shifatul' | 'mad' | 'ghunnah' | 'waqaf' | 'tajwid' | 'pembimbing', formKey: string, studentIdx: number | null, localSetter?: (value: string) => void) => void;
  handleCopyCatatanToAll: (sourceIdx: number, field: keyof CustomRaportData, localValue: string) => void;
  onTemplateApply?: (field: keyof CustomRaportData, value: string) => void;
  registerRowSetters: (studentId: string, setters: Partial<Record<keyof CustomRaportData, (v: string) => void>>) => void;
  unregisterRowSetters: (studentId: string) => void;
  isSelected?: boolean;
  onToggleSelect?: (studentId: string) => void;
}

const StudentInputRow: React.FC<StudentInputRowProps> = React.memo(({
  row,
  idx,
  examType,
  semester,
  tahunAjaran,
  lembagaFilter,
  customData,
  targetHalaman,
  targetSekolahHalaman,
  savedFields,
  handleCellChange,
  handleTriggerTemplate,
  handleCopyCatatanToAll,
  onTemplateApply,
  registerRowSetters,
  unregisterRowSetters,
  isSelected = false,
  onToggleSelect
}) => {
  // Local states for inputs to avoid lag and ensure real-time dependent calculations (e.g. getKetBadge)
  const [capaianKelas, setCapaianKelas] = useState<number | string>(customData.capaian_target_pts ?? 0);
  const [peringkat, setPeringkat] = useState<string>(customData.peringkat || '');
  const [alpa, setAlpa] = useState<number | string>(customData.alpa ?? 0);
  const [izin, setIzin] = useState<number | string>(customData.izin ?? 0);
  const [sakit, setSakit] = useState<number | string>(customData.sakit ?? 0);
  // Opsi 2: Override target untuk santri pindahan
  const [overrideTarget, setOverrideTarget] = useState<number | string>(customData.override_target_halaman ?? '');
  const [overrideTargetSekolah, setOverrideTargetSekolah] = useState<number | string>(customData.override_target_sekolah_halaman ?? '');
  const [isFocusedOverride, setIsFocusedOverride] = useState(false);
  const [isFocusedOverrideSekolah, setIsFocusedOverrideSekolah] = useState(false);

  const [catatanMakhraj, setCatatanMakhraj] = useState<string>(customData.catatan_makhraj || '');
  const [catatanShifatul, setCatatanShifatul] = useState<string>(customData.catatan_shifatul || '');
  const [catatanTajwid, setCatatanTajwid] = useState<string>(customData.catatan_tajwid || '');
  const [catatanPembimbing, setCatatanPembimbing] = useState<string>(customData.catatan_pembimbing || '');

  // Local focus states to hide '0' temporarily on click
  const [isFocusedCapaian, setIsFocusedCapaian] = useState(false);
  const [isFocusedAlpa, setIsFocusedAlpa] = useState(false);
  const [isFocusedIzin, setIsFocusedIzin] = useState(false);
  const [isFocusedSakit, setIsFocusedSakit] = useState(false);

  // Sync props -> local state
  useEffect(() => { setCapaianKelas(customData.capaian_target_pts ?? 0); }, [customData.capaian_target_pts]);
  useEffect(() => { setPeringkat(customData.peringkat || ''); }, [customData.peringkat]);
  useEffect(() => { setAlpa(customData.alpa ?? 0); }, [customData.alpa]);
  useEffect(() => { setIzin(customData.izin ?? 0); }, [customData.izin]);
  useEffect(() => { setSakit(customData.sakit ?? 0); }, [customData.sakit]);
  useEffect(() => { setOverrideTarget(customData.override_target_halaman ?? ''); }, [customData.override_target_halaman]);
  useEffect(() => { setOverrideTargetSekolah(customData.override_target_sekolah_halaman ?? ''); }, [customData.override_target_sekolah_halaman]);

  useEffect(() => { setCatatanMakhraj(customData.catatan_makhraj || ''); }, [customData.catatan_makhraj]);
  useEffect(() => { setCatatanShifatul(customData.catatan_shifatul || ''); }, [customData.catatan_shifatul]);
  useEffect(() => { setCatatanTajwid(customData.catatan_tajwid || ''); }, [customData.catatan_tajwid]);
  useEffect(() => { setCatatanPembimbing(customData.catatan_pembimbing || ''); }, [customData.catatan_pembimbing]);

  // Register setters with parent so copy-to-all can directly update local state
  useEffect(() => {
    registerRowSetters(row.student.id, {
      catatan_makhraj: setCatatanMakhraj,
      catatan_shifatul: setCatatanShifatul,
      catatan_tajwid: setCatatanTajwid,
      catatan_pembimbing: setCatatanPembimbing,
    });
    return () => unregisterRowSetters(row.student.id);
  }, [row.student.id, registerRowSetters, unregisterRowSetters]);

  const totalHafalanJuz = customData.total_juz || row.student.totalHafalan || 0;
  const capaianSekolah = resolveCapaianSekolah(totalHafalanJuz, targetSekolahHalaman, customData.capaian_target_sekolah_pts).capaian;

  const idLabel = (lembagaFilter === 'MTA' || lembagaFilter === 'SDITA') ? (row.student.nis || '-') : (row.student.nisn || '-');

  const getKetBadge = (cap: any, tar: any) => {
    const numCap = Number(cap) || 0;
    const numTar = Number(tar) || 0;
    if (numTar === 0) return <span className="text-slate-600 dark:text-slate-300 font-bold">-</span>;
    if (numCap > numTar) return <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 rounded-full font-bold uppercase text-[9px] border border-blue-100 dark:border-blue-800">Terlampaui</span>;
    if (numCap === numTar) return <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 rounded-full font-bold uppercase text-[9px] border border-emerald-100 dark:border-emerald-800">Tercapai</span>;
    return <span className="px-2 py-0.5 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 rounded-full font-bold uppercase text-[9px] border border-rose-100 dark:border-rose-800">Tidak Tercapai</span>;
  };

  const getIndicatorClass = (field: string) => {
    const isSaving = savedFields[`${row.student.id}_${field}`];
    return isSaving ? 'border-emerald-500 ring-2 ring-emerald-100 bg-emerald-50/20 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-border';
  };

  return (
    <tr className="hover:bg-slate-50/50 dark:hover:bg-muted/50 transition-all duration-150">
      {/* Sticky Columns Left */}
      <td className="sticky left-0 bg-slate-100 dark:bg-muted z-10 text-center font-bold text-slate-600 dark:text-slate-300 border-r shadow-[2px_0_5px_rgba(0,0,0,0.05)] py-2">
        {idx + 1}
      </td>
      <td className="sticky left-[50px] bg-slate-100 dark:bg-muted z-10 font-extrabold text-slate-800 dark:text-slate-100 border-r shadow-[2px_0_5px_rgba(0,0,0,0.05)] px-3">
        <div className="flex items-center gap-2">
          {onToggleSelect && (
            <input 
              type="checkbox" 
              checked={isSelected}
              onChange={() => onToggleSelect(row.student.id)}
              className="w-4 h-4 rounded border-slate-300 dark:border-border text-indigo-700 dark:text-indigo-400 focus:ring-indigo-500 cursor-pointer shrink-0"
            />
          )}
          <span className="truncate block">{row.student.nama}</span>
        </div>
      </td>
      <td className="sticky left-[230px] bg-slate-100 dark:bg-muted z-10 text-center text-slate-600 dark:text-slate-300 font-mono border-r shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
        {idLabel}
      </td>
      <td className="sticky left-[330px] bg-slate-100 dark:bg-muted z-10 text-center border-r-2 border-r-slate-400 shadow-[3px_0_6px_rgba(0,0,0,0.08)] py-1.5 px-1">
        <div className="flex flex-col items-center justify-center gap-1">
          <span className="px-2 py-0.5 bg-white dark:bg-card text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-border rounded font-bold leading-none">{row.student.kelas}</span>
          {row.details?.isPindahan && (
            <span title={`Santri pindahan — mengikuti kurikulum kelas ${row.details.kelasEfektif}`} className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 leading-none">
              Pindahan • Kls {row.details.kelasEfektif}
            </span>
          )}
          {row.details?.isKelas7PTS1 && (
            <button
              type="button"
              title={`Format Raport PTS 1: ${row.details.isKelas7TahsinMode ? 'Materi Tahsin (Al-Halq & Nun)' : 'Kurikulum Reguler (Juz 30)'}. Klik untuk beralih.`}
              onClick={() => {
                const currentMode = row.details.formatModePTS1 || 'tahsin';
                const nextMode = currentMode === 'tahsin' ? 'reguler' : 'tahsin';
                handleCellChange(row.student, 'format_pts1_kelas7', nextMode);
              }}
              className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border transition-all cursor-pointer shadow-xs hover:scale-105 active:scale-95 leading-none ${
                row.details.isKelas7TahsinMode
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                  : 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/40'
              }`}
            >
              {row.details.isKelas7TahsinMode ? 'Tahsin' : 'Reguler'}
            </button>
          )}
        </div>
      </td>

      {/* Target & Capaian Kelas */}
      <td className="text-center font-bold text-slate-600 dark:text-slate-300 border-r bg-slate-50/50 dark:bg-muted/50">{targetHalaman}</td>
      <td className="p-1 border-r text-center">
        <Input 
          type="number" 
          step="0.1" 
          value={(isFocusedCapaian && (capaianKelas === 0 || capaianKelas === '0')) ? '' : capaianKelas}
          onFocus={(e) => {
            setIsFocusedCapaian(true);
            e.target.select();
          }}
          onChange={(e) => setCapaianKelas(e.target.value === '' ? '' : Number(e.target.value))}
          onBlur={() => {
            setIsFocusedCapaian(false);
            const finalVal = capaianKelas === '' ? 0 : Number(capaianKelas);
            if (finalVal !== (customData.capaian_target_pts ?? 0)) {
              handleCellChange(row.student, 'capaian_target_pts', finalVal);
            }
          }}
          className={`h-8 w-24 text-center rounded-lg font-bold p-0 ${getIndicatorClass('capaian_target_pts')}`}
        />
      </td>
      <td className="text-center border-r">{getKetBadge(capaianKelas, targetHalaman)}</td>

      {/* Opsi 2: Override Target Kelas — tersembunyi, hanya aktif jika santri pindahan */}
      <td className="hidden"></td>

      {/* Target & Capaian Sekolah */}
      <td className="text-center font-bold text-slate-600 dark:text-slate-300 border-r bg-slate-50/50 dark:bg-muted/50">{targetSekolahHalaman}</td>
      <td className="p-1 border-r text-center text-slate-600 dark:text-slate-300 font-bold bg-slate-50/30 dark:bg-muted/50">
        {capaianSekolah}
      </td>
      <td className="text-center border-r">{getKetBadge(capaianSekolah, targetSekolahHalaman)}</td>

      {/* Opsi 2: Override Target Sekolah — tersembunyi, hanya aktif jika santri pindahan */}
      <td className="hidden"></td>

      {/* Peringkat */}
      <td className="p-1 border-r">
        <Input 
          type="text" 
          placeholder="-"
          value={peringkat}
          onChange={(e) => setPeringkat(e.target.value)}
          onBlur={() => {
            if (peringkat !== (customData.peringkat || '')) {
              handleCellChange(row.student, 'peringkat', peringkat);
            }
          }}
          className={`h-8 w-16 text-center rounded-lg font-bold p-0 ${getIndicatorClass('peringkat')}`}
        />
      </td>

      {/* Optional Fields (Etika, Makhraj, Shifatul) */}
      <td className="p-1 border-r">
        <select 
          value={customData.etika || 'Baik'}
          onChange={(e) => handleCellChange(row.student, 'etika', e.target.value)}
          className={`h-8 w-full border rounded-lg px-1 font-bold focus:outline-none focus:border-indigo-600 ${getIndicatorClass('etika')}`}
        >
          <option value="Sangat Baik">Sangat Baik</option>
          <option value="Baik">Baik</option>
          <option value="Cukup">Cukup</option>
          <option value="Kurang">Kurang</option>
        </select>
      </td>
      <td className="p-1 border-r">
        <select 
          value={customData.makhraj_huruf || (row.details.bestSessionWithTajwid?.tajwid?.assessments as any)?.makhraj || 'Cukup'}
          onChange={(e) => {
            const val = e.target.value;
            handleCellChange(row.student, 'makhraj_huruf', val);
            if (!catatanMakhraj || isCatatanInconsistentWithPredikat(val, catatanMakhraj)) {
              const newCatatan = getTajwidDefaultCatatan('makhraj', val, row.details.isKelas7TahsinMode);
              setCatatanMakhraj(newCatatan);
              handleCellChange(row.student, 'catatan_makhraj', newCatatan);
            }
          }}
          className={`h-8 w-full border rounded-lg px-1 font-bold focus:outline-none focus:border-indigo-600 ${getIndicatorClass('makhraj_huruf')}`}
        >
          <option value="Istimewa">Istimewa</option>
          <option value="Baik">Baik</option>
          <option value="Cukup">Cukup</option>
          <option value="Kurang">Kurang</option>
        </select>
      </td>
      <td className="p-1 border-r">
        <select 
          value={customData.shifatul_huruf || (row.details.bestSessionWithTajwid?.tajwid?.assessments as any)?.sifat || 'Cukup'}
          onChange={(e) => {
            const val = e.target.value;
            handleCellChange(row.student, 'shifatul_huruf', val);
            if (!catatanShifatul || isCatatanInconsistentWithPredikat(val, catatanShifatul)) {
              const newCatatan = getTajwidDefaultCatatan('shifatul', val, row.details.isKelas7TahsinMode);
              setCatatanShifatul(newCatatan);
              handleCellChange(row.student, 'catatan_shifatul', newCatatan);
            }
          }}
          className={`h-8 w-full border rounded-lg px-1 font-bold focus:outline-none focus:border-indigo-600 ${getIndicatorClass('shifatul_huruf')}`}
        >
          <option value="Istimewa">Istimewa</option>
          <option value="Baik">Baik</option>
          <option value="Cukup">Cukup</option>
          <option value="Kurang">Kurang</option>
        </select>
      </td>

      {/* Absen Kehadiran (Alpa, Izin, Sakit) */}
      <td className="p-1 border-r">
        <Input 
          type="number" 
          min="0"
          value={(isFocusedAlpa && (alpa === 0 || alpa === '0')) ? '' : alpa}
          onFocus={(e) => {
            setIsFocusedAlpa(true);
            e.target.select();
          }}
          onChange={(e) => setAlpa(e.target.value === '' ? '' : Number(e.target.value))}
          onBlur={() => {
            setIsFocusedAlpa(false);
            const finalVal = alpa === '' ? 0 : Number(alpa);
            if (finalVal !== (customData.alpa ?? 0)) {
              handleCellChange(row.student, 'alpa', finalVal);
            }
          }}
          className={`h-8 w-full text-center rounded-lg font-bold p-0 ${getIndicatorClass('alpa')}`}
        />
      </td>
      <td className="p-1 border-r">
        <Input 
          type="number" 
          min="0"
          value={(isFocusedIzin && (izin === 0 || izin === '0')) ? '' : izin}
          onFocus={(e) => {
            setIsFocusedIzin(true);
            e.target.select();
          }}
          onChange={(e) => setIzin(e.target.value === '' ? '' : Number(e.target.value))}
          onBlur={() => {
            setIsFocusedIzin(false);
            const finalVal = izin === '' ? 0 : Number(izin);
            if (finalVal !== (customData.izin ?? 0)) {
              handleCellChange(row.student, 'izin', finalVal);
            }
          }}
          className={`h-8 w-full text-center rounded-lg font-bold p-0 ${getIndicatorClass('izin')}`}
        />
      </td>
      <td className="p-1 border-r">
        <Input 
          type="number" 
          min="0"
          value={(isFocusedSakit && (sakit === 0 || sakit === '0')) ? '' : sakit}
          onFocus={(e) => {
            setIsFocusedSakit(true);
            e.target.select();
          }}
          onChange={(e) => setSakit(e.target.value === '' ? '' : Number(e.target.value))}
          onBlur={() => {
            setIsFocusedSakit(false);
            const finalVal = sakit === '' ? 0 : Number(sakit);
            if (finalVal !== (customData.sakit ?? 0)) {
              handleCellChange(row.student, 'sakit', finalVal);
            }
          }}
          className={`h-8 w-full text-center rounded-lg font-bold p-0 ${getIndicatorClass('sakit')}`}
        />
      </td>

      {/* Comments Textareas with Template Trigger & Copy Icon */}
      <td className="p-1 border-r">
        <div className="flex gap-1 items-center">
          <AutoResizableTextarea 
            value={catatanMakhraj}
            onChange={(e) => setCatatanMakhraj(e.target.value)}
            onBlur={() => {
              if (catatanMakhraj !== (customData.catatan_makhraj || '')) {
                handleCellChange(row.student, 'catatan_makhraj', catatanMakhraj);
              }
            }}
            placeholder="Makhraj..."
            className={getIndicatorClass('catatan_makhraj')}
          />
          <div className="flex flex-col gap-0.5">
            <button 
              type="button"
              onClick={() => handleTriggerTemplate('makhraj', 'catatan_makhraj', idx, setCatatanMakhraj)}
              className="p-1 border rounded bg-slate-50 dark:bg-muted/50 hover:bg-slate-100 dark:hover:bg-muted text-indigo-700 dark:text-indigo-400 animate-none"
              title="Pilih template"
            >
              <ClipboardList className="w-3.5 h-3.5" />
            </button>
            <button 
              type="button"
              onClick={() => handleCopyCatatanToAll(idx, 'catatan_makhraj', catatanMakhraj)}
              className="p-1 border rounded bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 animate-none"
              title="Salin ke semua santri"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </td>

      <td className="p-1 border-r">
        <div className="flex gap-1 items-center">
          <AutoResizableTextarea 
            value={catatanShifatul}
            onChange={(e) => setCatatanShifatul(e.target.value)}
            onBlur={() => {
              if (catatanShifatul !== (customData.catatan_shifatul || '')) {
                handleCellChange(row.student, 'catatan_shifatul', catatanShifatul);
              }
            }}
            placeholder="Shifatul..."
            className={getIndicatorClass('catatan_shifatul')}
          />
          <div className="flex flex-col gap-0.5">
            <button 
              type="button"
              onClick={() => handleTriggerTemplate('shifatul', 'catatan_shifatul', idx, setCatatanShifatul)}
              className="p-1 border rounded bg-slate-50 dark:bg-muted/50 hover:bg-slate-100 dark:hover:bg-muted text-indigo-700 dark:text-indigo-400 animate-none"
              title="Pilih template"
            >
              <ClipboardList className="w-3.5 h-3.5" />
            </button>
            <button 
              type="button"
              onClick={() => handleCopyCatatanToAll(idx, 'catatan_shifatul', catatanShifatul)}
              className="p-1 border rounded bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 animate-none"
              title="Salin ke semua santri"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </td>

      <td className="p-1 border-r">
        <div className="flex gap-1 items-center">
          <AutoResizableTextarea 
            value={catatanTajwid}
            onChange={(e) => setCatatanTajwid(e.target.value)}
            onBlur={() => {
              if (catatanTajwid !== (customData.catatan_tajwid || '')) {
                handleCellChange(row.student, 'catatan_tajwid', catatanTajwid);
              }
            }}
            placeholder="Tajwid..."
            className={getIndicatorClass('catatan_tajwid')}
          />
          <div className="flex flex-col gap-0.5">
            <button 
              type="button"
              onClick={() => handleTriggerTemplate('tajwid', 'catatan_tajwid', idx, setCatatanTajwid)}
              className="p-1 border rounded bg-slate-50 dark:bg-muted/50 hover:bg-slate-100 dark:hover:bg-muted text-indigo-700 dark:text-indigo-400 animate-none"
              title="Pilih template"
            >
              <ClipboardList className="w-3.5 h-3.5" />
            </button>
            <button 
              type="button"
              onClick={() => handleCopyCatatanToAll(idx, 'catatan_tajwid', catatanTajwid)}
              className="p-1 border rounded bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 animate-none"
              title="Salin ke semua santri"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </td>

      <td className="p-1">
        <div className="flex gap-1 items-center">
          <AutoResizableTextarea 
            value={catatanPembimbing}
            onChange={(e) => setCatatanPembimbing(e.target.value)}
            onBlur={() => {
              if (catatanPembimbing !== (customData.catatan_pembimbing || '')) {
                handleCellChange(row.student, 'catatan_pembimbing', catatanPembimbing);
              }
            }}
            placeholder="Catatan..."
            className={getIndicatorClass('catatan_pembimbing')}
          />
          <div className="flex flex-col gap-0.5">
            <button 
              type="button"
              onClick={() => handleTriggerTemplate('pembimbing', 'catatan_pembimbing', idx, setCatatanPembimbing)}
              className="p-1 border rounded bg-slate-50 dark:bg-muted/50 hover:bg-slate-100 dark:hover:bg-muted text-indigo-700 dark:text-indigo-400 animate-none"
              title="Pilih template"
            >
              <ClipboardList className="w-3.5 h-3.5" />
            </button>
            <button 
              type="button"
              onClick={() => handleCopyCatatanToAll(idx, 'catatan_pembimbing', catatanPembimbing)}
              className="p-1 border rounded bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 animate-none"
              title="Salin ke semua santri"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </td>
    </tr>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.idx === nextProps.idx &&
    prevProps.examType === nextProps.examType &&
    prevProps.semester === nextProps.semester &&
    prevProps.tahunAjaran === nextProps.tahunAjaran &&
    prevProps.lembagaFilter === nextProps.lembagaFilter &&
    prevProps.targetHalaman === nextProps.targetHalaman &&
    prevProps.targetSekolahHalaman === nextProps.targetSekolahHalaman &&
    prevProps.customData === nextProps.customData &&
    Object.keys(prevProps.savedFields).filter(k => k.startsWith(prevProps.row.student.id)).every(
      k => prevProps.savedFields[k] === nextProps.savedFields[k]
    )
  );
});
StudentInputRow.displayName = 'StudentInputRow';

const RaportPage: React.FC = () => {
  const { currentUser, role, roles, institution } = useAuth();
  const { students: studentList, loading: studentLoading } = useStudentData();
  const { authorizedStaffList } = useAuthorizedStaff();
  const { canAccess, loading: permLoading } = useMenuPermissions();
  const navigate = useNavigate();
  const confirm = useConfirm();

  // Guard: cek menu permission dinamis (diatur via MenuAccessManager)
  const isAllowed = permLoading ? true : canAccess('/raport', [role || '', ...(roles || [])], institution || '');
  if (!permLoading && !isAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-3xl">
            🔒
          </div>
          <h2 className="text-xl font-black text-slate-800 dark:text-white">Akses Ditutup</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Halaman Raport Tahfizh belum dibuka untuk unit Anda saat ini.
            Hubungi Admin jika ada pertanyaan.
          </p>
          <button
            onClick={() => navigate('/')}
            className="mt-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors"
          >
            ← Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  // Check if user is Admin or Super Admin
  const isAdminOrSuperAdmin = role === 'admin' || role === 'super_admin';

  // Navigation Tabs State
  const [activeTab, setActiveTab] = useState<'daftar' | 'massal' | 'pengaturan'>('daftar');

  // Filters State
  const [examType, setExamType] = useState<'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2'>('PTS 1');
  const [semester, setSemester] = useState<'1' | '2'>('1');
  const [tahunAjaran, setTahunAjaran] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    return m >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
  });
  const [lembagaFilter, setLembagaFilter] = useState<'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA'>('SDITA');
  const [kelasFilter, setKelasFilter] = useState<string>('all');
  const [guruFilter, setGuruFilter] = useState<string>('all');
  const [guruPopoverOpen, setGuruPopoverOpen] = useState<boolean>(false);
  const [guruSearch, setGuruSearch] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Bulk Selection State
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());

  // Data State
  const [sessions, setSessions] = useState<SesiUjian[]>([]);
  const [kurikulumRecords, setKurikulumRecords] = useState<KurikulumRecord[]>([]);
  const [raportSettings, setRaportSettings] = useState<Record<string, any>>({});
  const [savedRaportData, setSavedRaportData] = useState<Record<string, CustomRaportData>>({});
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Edit Modal State (Single student edit fallback)
  const [isEditOpen, setIsEditOpen] = useState<boolean>(false);
  const [activeStudent, setActiveStudent] = useState<Student | null>(null);
  const [editFormData, setEditFormData] = useState<CustomRaportData & { attendanceLoading?: boolean }>({});
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  // Focus states for zero-clearing numeric inputs in single edit modal
  const [isFocusedCapaianPts, setIsFocusedCapaianPts] = useState(false);
  const [isFocusedCapaianSekolah, setIsFocusedCapaianSekolah] = useState(false);
  const [isFocusedSakit, setIsFocusedSakit] = useState(false);
  const [isFocusedIzin, setIsFocusedIzin] = useState(false);
  const [isFocusedAlpa, setIsFocusedAlpa] = useState(false);

  // Template Modal State
  const [isTemplateOpen, setIsTemplateOpen] = useState<boolean>(false);
  const [templateField, setTemplateField] = useState<'makhraj' | 'shifatul' | 'mad' | 'ghunnah' | 'waqaf' | 'tajwid' | 'pembimbing'>('makhraj');
  const [targetFormKey, setTargetFormKey] = useState<string>('');
  const [targetStudentIndex, setTargetStudentIndex] = useState<number | null>(null); // For mass input grid
  const localSetterCallbackRef = useRef<((value: string) => void) | null>(null);
  // Registry of row-level local setters for copy-to-all instant UI update
  const rowSettersRegistry = useRef<Map<string, Partial<Record<keyof CustomRaportData, (v: string) => void>>>>(new Map());

  const registerRowSetters = useCallback((studentId: string, setters: Partial<Record<keyof CustomRaportData, (v: string) => void>>) => {
    rowSettersRegistry.current.set(studentId, setters);
  }, []);

  const unregisterRowSetters = useCallback((studentId: string) => {
    rowSettersRegistry.current.delete(studentId);
  }, []);

  // Settings State Form
  const [settingsForm, setSettingsForm] = useState<RaportSettings & { selectedLembaga: 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA' }>(() => {
    const _y = new Date().getFullYear();
    return {
      selectedLembaga: 'SDITA',
      nama_sekolah_kop: '',
      nama_sekolah: '',
      alamat_sekolah: '',
      kepala_sekolah: '',
      niy_kepala_sekolah: '',
      tempat_raport_default: '',
      tanggal_raport_default: '',
      catatan_umum_raport: '',
      periode_ujian_aktif: 'PTS 1',
      tahun_ajaran_aktif: `${_y}/${_y + 1}`,
      semester_aktif: '1'
    };
  });

  // Track saved field status dynamically for mass-input visual feedback
  const [savedFields, setSavedFields] = useState<Record<string, boolean>>({});

  // Load semua data raport via Cloudflare D1 Worker
  useEffect(() => {
    setLoadingData(true);
    const loadRaportAll = async () => {
      try {
        const res = await fetch('https://sipaksa.azaseradigital.workers.dev/api/raport/all');
        const json = await res.json();
        if (json.ok && json.data) {
          const { settings, kurikulum, savedRaportData: savedData, sessions: sesData } = json.data;
          setSessions(sesData || []);
          setKurikulumRecords(kurikulum || []);
          setRaportSettings(settings || {});
          const currentLembaga = settingsForm.selectedLembaga;
          if (settings && settings[currentLembaga]) {
            setSettingsForm(prev => ({ ...prev, ...settings[currentLembaga] }));
          }
          setSavedRaportData(savedData || {});
          setLoadingData(false);
          return;
        }
        throw new Error('Worker /api/raport/all returned non-ok');
      } catch (err) {
        console.warn('Worker /api/raport/all failed:', err);
        setLoadingData(false);
      }
    };

    loadRaportAll();
  }, [settingsForm.selectedLembaga]);

  // Update semester automatically based on examType
  useEffect(() => {
    if (examType === 'PTS 1' || examType === 'PAS 1') {
      setSemester('1');
    } else {
      setSemester('2');
    }
  }, [examType]);

  // Auto-fill active filters if loaded from default settings
  useEffect(() => {
    const defaultSettings = raportSettings[lembagaFilter];
    if (defaultSettings) {
      if (defaultSettings.periode_ujian_aktif) setExamType(defaultSettings.periode_ujian_aktif);
      if (defaultSettings.tahun_ajaran_aktif) {
        setTahunAjaran(defaultSettings.tahun_ajaran_aktif);
      } else {
        // Fallback: hitung berdasarkan kalender akademik Indonesia (tahun ajaran mulai Juli)
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth() + 1; // 1-12
        const activeYear = m >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
        setTahunAjaran(activeYear);
      }
      if (defaultSettings.semester_aktif) setSemester(defaultSettings.semester_aktif);
    }
  }, [lembagaFilter, raportSettings]);

  // Derived filter options
  const uniqueYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = new Set<string>();

    // Generate otomatis: 3 tahun lalu s.d. 1 tahun ke depan
    for (let y = currentYear - 3; y <= currentYear + 1; y++) {
      years.add(`${y}/${y + 1}`);
    }

    return Array.from(years).sort().reverse();
  }, []);

  // Derived unique teachers (Guru Halaqah) based on active lembagaFilter
  const uniqueTeachers = useMemo(() => {
    const teachers = new Set<string>();
    studentList.forEach(s => {
      const studentLembaga = getLembaga(s.kelas, s.tingkat);
      if (studentLembaga === lembagaFilter && s.guruHalaqah) {
        teachers.add(s.guruHalaqah);
      }
    });
    return Array.from(teachers).sort();
  }, [studentList, lembagaFilter]);

  // Derived class filter options based on lembagaFilter and selected guruFilter
  const uniqueClasses = useMemo(() => {
    const classes = new Set<string>();
    studentList.forEach(s => {
      const studentLembaga = getLembaga(s.kelas, s.tingkat);
      if (studentLembaga === lembagaFilter && s.kelas) {
        if (guruFilter === 'all' || s.guruHalaqah === guruFilter) {
          classes.add(s.kelas);
        }
      }
    });
    return Array.from(classes).sort();
  }, [studentList, lembagaFilter, guruFilter]);

  // Reset class and teacher selections if they change relative to lembaga
  useEffect(() => {
    setGuruFilter('all');
    setKelasFilter('all');
  }, [lembagaFilter]);

  // Reset class filter if not available in current list
  useEffect(() => {
    if (kelasFilter !== 'all' && !uniqueClasses.includes(kelasFilter)) {
      setKelasFilter('all');
    }
  }, [uniqueClasses, kelasFilter]);

  // Reset selection on filter change
  useEffect(() => {
    setSelectedStudentIds(new Set());
  }, [examType, semester, tahunAjaran, lembagaFilter, guruFilter, kelasFilter]);

  // Filter students
  const filteredStudents = useMemo(() => {
    return studentList.filter(s => {
      const studentLembaga = getLembaga(s.kelas, s.tingkat);
      if (studentLembaga !== lembagaFilter) return false;
      if (guruFilter !== 'all' && s.guruHalaqah !== guruFilter) return false;
      if (kelasFilter !== 'all' && s.kelas !== kelasFilter) return false;
      if (searchQuery.trim()) {
        const queryStr = searchQuery.toLowerCase().trim();
        const matchesName = s.nama.toLowerCase().includes(queryStr);
        const matchesNisn = s.nisn?.toLowerCase().includes(queryStr);
        return matchesName || matchesNisn;
      }
      return true;
    }).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [studentList, lembagaFilter, guruFilter, kelasFilter, searchQuery]);

  // KKM determined by Lembaga
  const kkmValue = useMemo(() => {
    return lembagaFilter === 'MTA' ? 80 : 75;
  }, [lembagaFilter]);

  // Helper to resolve student score and target details
  const getStudentRaportDetails = useCallback((
    student: Student,
    overrideExamType?: string,
    overrideSemester?: string,
    overrideTahunAjaran?: string
  ) => {
    const activeExamType = overrideExamType || examType;
    const activeSemester = overrideSemester || semester;
    const activeTahunAjaran = overrideTahunAjaran || tahunAjaran || '2026/2027';

    const taStr = activeTahunAjaran;
    const tahunMulai = parseInt(taStr.slice(0, 4), 10) || 2026;
    const tahunSelesai = tahunMulai + 1;
    const semesterNum = String(activeSemester || '1') === '2' ? 2 : 1;

    const semesterStart = semesterNum === 1
      ? new Date(tahunMulai, 6, 1)
      : new Date(tahunSelesai, 0, 1);
    const semesterEnd = semesterNum === 1
      ? new Date(tahunMulai, 11, 31, 23, 59, 59, 999)
      : new Date(tahunSelesai, 5, 30, 23, 59, 59, 999);

    const studentSessions = sessions.filter(ses => {
      // 1. Pencocokan ID Santri (ID unik, id_santri, NISN, atau NIS)
      const cleanSesId = (ses.santri_id || '').trim();
      const cleanStId = (student.id || '').trim();
      const cleanStSantriId = (student.id_santri || '').trim();
      const cleanStNisn = (student.nisn || student.nis || '').trim();

      const matchId = !!cleanSesId && (
        cleanSesId === cleanStId ||
        cleanSesId === cleanStSantriId ||
        cleanSesId === cleanStNisn ||
        cleanSesId.replace(/^nis_/, '') === cleanStId.replace(/^nis_/, '') ||
        (!!cleanStNisn && cleanSesId.replace(/^nis_/, '') === cleanStNisn)
      );

      // 2. Pencocokan Nama Santri Eksak (Trimmed & Lowercase)
      // DILARANG keras menggunakan .includes() parsial karena nama tunggal seperti "Abdillah"
      // akan mencocokkan santri lain seperti "Arkhan Musyaffa Abdillah", "Fatan Abdillah", dll.
      const sName = (student.nama || '').trim().toLowerCase();
      const sesName = (ses.santri_name || '').trim().toLowerCase();
      const matchExactName = !!sName && !!sesName && sName === sesName;

      // Aturan: Jika sesi dan santri sama-sama memiliki ID, utamakan pencocokan ID
      // Jangan gunakan fallback nama jika ID keduanya ada tapi tidak cocok
      let isMatch = false;
      if (cleanSesId && (cleanStId || cleanStNisn)) {
        isMatch = matchId;
      } else {
        // Fallback ke pencocokan nama eksak hanya jika salah satu tidak memiliki ID (data sesi historis lama)
        isMatch = matchId || matchExactName;
      }
      if (!isMatch) return false;

      const d = new Date(ses.locked_at || ses.generated_at);
      if (!(d >= semesterStart && d <= semesterEnd)) return false;

      const sesType = (ses.tipe_ujian || '').trim().toUpperCase();
      const targetType = activeExamType.trim().toUpperCase();
      
      if (!sesType) return true;
      
      const sesTypeClean = sesType.replace(/[\s-]/g, '');
      const targetTypeClean = targetType.replace(/[\s-]/g, '').replace('TARGET', '');
      
      return sesType === targetType || 
             sesType.includes(targetType) || 
             targetType.includes(sesType) ||
             sesTypeClean === targetTypeClean ||
             sesTypeClean.includes(targetTypeClean) ||
             targetTypeClean.includes(sesTypeClean);
    });

    const targetExamType = activeExamType.startsWith('Target ') ? activeExamType : `Target ${activeExamType}`;
    const activeExamTypeClean = activeExamType.replace(/[\s-]/g, '').toUpperCase().replace('TARGET', '');

    const studentLembaga = ((student.lembaga || student.tingkat || lembagaFilter) as LembagaType) || 'SDITA';
    const isMTALembaga = studentLembaga === 'MTA' || lembagaFilter === 'MTA' || (student.kelas || '').toUpperCase().includes('MTA');

    // Kalkulasi kelas efektif untuk santri pindahan (berbasis tahun_masuk / angkatan 4 digit)
    const {
      kelasEfektif: kelasUntukTarget,
      isPindahan,
    } = resolveEffectiveCurriculumClass(student, activeTahunAjaran || tahunAjaran, lembagaFilter);

    const findKurikulumRecord = (tipe: 'Kelas' | 'Sekolah') => {
      const matchesMeta = (k: KurikulumRecord) => {
        const kPeriodeClean = (k.periode || '').replace(/[\s-]/g, '').toUpperCase().replace('TARGET', '');
        return (
          (k.lembaga === studentLembaga || k.lembaga === lembagaFilter) &&
          (k.periode === activeExamType || k.periode === targetExamType || kPeriodeClean === activeExamTypeClean) &&
          k.tipe_target === tipe
        );
      };
      // Prioritas 1: cocokkan berdasarkan kelas efektif (penting untuk santri pindahan)
      const byEfektif = kurikulumRecords.find(k => matchesMeta(k) && matchesKurikulumKelas(k.kelas || '', kelasUntukTarget));
      if (byEfektif) return byEfektif;
      // Fallback: kelas asli jika kelas efektif tidak ditemukan
      return kurikulumRecords.find(k => matchesMeta(k) && matchesKurikulumKelas(k.kelas || '', student.kelas || ''));
    };

    const periodTarget = findKurikulumRecord('Kelas');
    const schoolTarget = findKurikulumRecord('Sekolah');

    // Lookup Master Dataset Kurikulum Resmi sebagai Fallback Pasti Akurat
    const defaultList = DEFAULT_CURRICULUM_DATA[studentLembaga] || DEFAULT_CURRICULUM_DATA[lembagaFilter as LembagaType] || [];
    const matchesDefaultPeriode = (r: { periode: string }) => {
      const rPeriodeClean = r.periode.replace(/[\s-]/g, '').toUpperCase().replace('TARGET', '');
      return r.periode === activeExamType || rPeriodeClean === activeExamTypeClean;
    };
    const defaultRow =
      defaultList.find(r => matchesDefaultPeriode(r) && matchesKurikulumKelas(r.kelas, kelasUntukTarget)) ||
      defaultList.find(r => matchesDefaultPeriode(r) && matchesKurikulumKelas(r.kelas, student.kelas || ''));

    // Target kumulatif sekolah (Juz)
    const targetValueFromDb = schoolTarget?.kurikulum_detail?.target !== undefined ? Number(schoolTarget.kurikulum_detail.target) : undefined;
    const targetValue = (targetValueFromDb !== undefined && !isNaN(targetValueFromDb) && targetValueFromDb > 0)
      ? targetValueFromDb
      : (defaultRow ? defaultRow.tsJuz : 0);

    const defaultPeriodHalaman = defaultRow ? defaultRow.tkHal : 0;
    const defaultSchoolHalaman = defaultRow ? defaultRow.tsHal : 0;

    let schoolTargetJuzList: number[] = [];
    if (targetValue > 0) {
      schoolTargetJuzList = getExpectedJuzList(studentLembaga, targetValue);
    }

    let kurikulumJuzList: number[] = [];
    if (periodTarget?.kurikulum_detail?.juz) {
      if (typeof periodTarget.kurikulum_detail.juz === 'string') {
        kurikulumJuzList = periodTarget.kurikulum_detail.juz.split(',').map(j => parseInt(j.trim())).filter(j => !isNaN(j));
      } else if (typeof periodTarget.kurikulum_detail.juz === 'number') {
        kurikulumJuzList = [periodTarget.kurikulum_detail.juz].filter(j => !isNaN(j) && j > 0);
      }
    }
    if (kurikulumJuzList.length === 0 && defaultRow && defaultRow.tkJuz > 0) {
      kurikulumJuzList = getExpectedJuzList(studentLembaga, defaultRow.tkJuz);
    }

    // Gunakan seluruh sesi yang cocok dengan siswa, periode, dan tipe ujian.
    // Sebelumnya hanya grup tanggal+tipe yang paling dominan yang dipakai,
    // sehingga sesi Juz lain atau ujian ulang dapat hilang dari rapor.
    const filteredSessionsForRaport: SesiUjian[] = studentSessions;

    const testedJuzList = filteredSessionsForRaport
      .map(ses => ses.juz)
      .filter(j => typeof j === 'number' && !isNaN(j));

    const hasTestedAny = testedJuzList.length > 0;

    let allJuz: number[];
    if (hasTestedAny) {
      allJuz = [...testedJuzList];
    } else {
      allJuz = [...schoolTargetJuzList, ...kurikulumJuzList, ...testedJuzList];
    }
    
    const targetJuzList = Array.from(new Set(allJuz)).sort((a, b) => {
      if (isMTALembaga) {
        return b - a;
      }
      const order = (j: number) => (j === 30 ? 0 : j === 29 ? 1 : j + 2);
      return order(a) - order(b);
    });
    
    console.log('[RaportPage] Final Juz List:', {
      lembaga: lembagaFilter,
      kelas: student.kelas,
      periode: activeExamType,
      semester: activeSemester,
      tahunAjaran: activeTahunAjaran,
      testedJuzList: testedJuzList,
      hasTestedAny,
      targetJuzListFinal: targetJuzList
    });

    // Deteksi khusus Kelas 7 SMPITA pada periode PTS 1 (Materi Tahsin Lisan Al-Halq & Ahkam Nun vs Kurikulum Reguler)
    const cleanClassUpper = (student.kelas || '').toUpperCase().trim();
    const isKelas7 = cleanClassUpper.startsWith('7') || cleanClassUpper.includes('KELAS 7') || cleanClassUpper.includes('7A') || cleanClassUpper.includes('7B') || cleanClassUpper.includes('7C');
    const isSMPITAStudent = studentLembaga === 'SMPITA' || lembagaFilter === 'SMPITA';
    const isKelas7PTS1 = isSMPITAStudent && isKelas7 && activeExamType === 'PTS 1';

    const key = `${student.id}_${activeExamType}_${activeSemester}_${activeTahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
    const customData = savedRaportData[key] || {};

    // Opsi C: Deteksi mode format rapot Kelas 7 PTS 1 (tahsin vs reguler)
    // Default: 7C = 'reguler', 7A/7B/lainnya = 'tahsin'. Jika diset manual di customData, ikuti pilihan pengguna.
    const is7C = cleanClassUpper.includes('7C') || cleanClassUpper.includes('7-C');
    const formatModePTS1: 'tahsin' | 'reguler' = 
      customData.format_pts1_kelas7 || (is7C ? 'reguler' : 'tahsin');
    const isKelas7TahsinMode = isKelas7PTS1 && formatModePTS1 === 'tahsin';

    let nilaiPerJuz: {
      juz: number | string;
      materiName?: string;
      nilai: number;
      keterangan: string;
      examDate: string;
      penguji: string;
      targetHalaman: number;
    }[] = [];

    const buildKkmStatus = (nilai: number) =>
      nilai > 0
        ? (nilai >= kkmValue ? `Lulus KKM ${kkmValue}` : `Belum lulus KKM ${kkmValue}`)
        : 'Belum diujikan';

    if (isKelas7TahsinMode) {
      // Cari sesi ujian materi Al-Halq / Ujian Bersama Tahsin Kelas 7
      const sesiHalq = studentSessions.find(ses => {
        const t = ((ses.materi_display || '') + ' ' + (ses.tipe_ujian || '') + ' ' + (ses.catatan || '')).toLowerCase();
        return t.includes('halq') || t.includes('tenggorokan');
      });

      // Cari sesi ujian materi Ahkam Nun / Tanwin jika ada sesi ujian terpisah
      const sesiNunKhusus = studentSessions.find(ses => {
        const t = ((ses.materi_display || '') + ' ' + (ses.tipe_ujian || '') + ' ' + (ses.catatan || '')).toLowerCase();
        return (t.includes('nun') || t.includes('tanwin') || t.includes('sakinah')) && !t.includes('halq');
      });

      // Sesi efektif Ahkam Nun: jika tidak ada sesi terpisah, gunakan sesi bersama (sesiHalq) karena diuji bersamaan
      const sesiNun = sesiNunKhusus || sesiHalq;

      const nilaiHalq = customData.nilai_materi_1 !== undefined && customData.nilai_materi_1 !== ''
        ? Number(customData.nilai_materi_1)
        : (sesiHalq?.rata_rata || sesiHalq?.nilai_hafalan || 0);

      const nilaiNun = customData.nilai_materi_2 !== undefined && customData.nilai_materi_2 !== ''
        ? Number(customData.nilai_materi_2)
        : (sesiNun?.rata_rata || sesiNun?.nilai_hafalan || 0);

      nilaiPerJuz = [
        {
          juz: 1,
          materiName: 'Makharijul Huruf Al-Halq (Tenggorokan)',
          nilai: nilaiHalq,
          keterangan: buildKkmStatus(nilaiHalq),
          examDate: sesiHalq?.selesai_at || sesiHalq?.generated_at || '-',
          penguji: sesiHalq?.examiner_name || sesiHalq?.penguji || '-',
          targetHalaman: 1
        },
        {
          juz: 2,
          materiName: 'Hukum Nun Sukun & Tanwin (Ahkam Nun)',
          nilai: nilaiNun,
          keterangan: buildKkmStatus(nilaiNun),
          examDate: sesiNun?.selesai_at || sesiNun?.generated_at || '-',
          penguji: sesiNun?.examiner_name || sesiNun?.penguji || '-',
          targetHalaman: 1
        }
      ];
    } else {
      nilaiPerJuz = targetJuzList.map(juzNum => {
        const juzSession = filteredSessionsForRaport
          .filter(ses => ses.juz === juzNum)
          .reduce((best, curr) => {
            if (!best) return curr;
            const tCurr = new Date(curr.locked_at || curr.generated_at).getTime();
            const tBest = new Date(best.locked_at || best.generated_at).getTime();
            return tCurr > tBest ? curr : best;
          }, null as SesiUjian | null);

        const nilai = juzSession?.rata_rata || 0;
        return {
          juz: juzNum,
          nilai,
          keterangan: buildKkmStatus(nilai),
          examDate: juzSession?.selesai_at || juzSession?.generated_at || '-',
          penguji: juzSession?.examiner_name || juzSession?.penguji || juzSession?.pengujiNama || '-',
          targetHalaman: periodTarget?.kurikulum_detail?.halaman || defaultPeriodHalaman || 0
        };
      });
    }

    // Sesi Ujian Ziyadah (Hafalan Baru / Baca Full)
    const effectiveSessions = filteredSessionsForRaport.length > 0 ? filteredSessionsForRaport : studentSessions;

    const ziyadahSessions = effectiveSessions.filter(ses => {
      const t = (ses.tipe_ujian || '').toLowerCase();
      return t.includes('baru') || t.includes('ziyadah') || (ses as any).isBacaFull || (ses as any).tipe_soal === 'Baca Full';
    });

    const ziyadahScores = ziyadahSessions.map(s => s.rata_rata || 0).filter(s => s > 0);
    const avgZiyadah = ziyadahScores.length > 0
      ? parseFloat((ziyadahScores.reduce((a, b) => a + b, 0) / ziyadahScores.length).toFixed(1))
      : (customData.nilai_ziyadah ? parseFloat(String(customData.nilai_ziyadah)) : 0);

    const testedMurojaah = nilaiPerJuz.map(n => n.nilai).filter(n => n > 0);
    const avgMurojaah = testedMurojaah.length > 0
      ? parseFloat((testedMurojaah.reduce((a, b) => a + b, 0) / testedMurojaah.length).toFixed(1))
      : 0;

    // Nilai Rata-rata Gabungan (Untuk Kelas 7 PTS 1 Tahsin murni dari materi tahsin yang diuji)
    let nilaiRataRata = 0;
    if (isKelas7TahsinMode) {
      nilaiRataRata = avgMurojaah;
    } else if (avgMurojaah > 0 && avgZiyadah > 0) {
      nilaiRataRata = parseFloat(((avgMurojaah * 0.5) + (avgZiyadah * 0.5)).toFixed(1));
    } else if (avgMurojaah > 0) {
      nilaiRataRata = avgMurojaah;
    } else if (avgZiyadah > 0) {
      nilaiRataRata = avgZiyadah;
    }
    const predikat = getPredikat(nilaiRataRata, kkmValue);

    const bestSessionWithTajwid = effectiveSessions.reduce(
      (best, curr) => (!best || (curr.rata_rata || 0) > (best.rata_rata || 0)) ? curr : best, 
      null as SesiUjian | null
    );

    const makhrajScore = bestSessionWithTajwid?.tajwid?.makhraj;
    const sifatScore = bestSessionWithTajwid?.tajwid?.sifat;

    return {
      nilaiPerJuz,
      nilaiRataRata,
      avgMurojaah,
      avgZiyadah,
      ziyadahSessions,
      predikat,
      periodTarget,
      schoolTarget,
      // Opsi 2: override_target_halaman dari customData menggantikan kurikulum jika diisi
      // Opsi 3: sudah terpakai di periodTarget/schoolTarget/defaultRow via kelasUntukTarget
      targetHalaman: customData.override_target_halaman
        ? customData.override_target_halaman
        : (isKelas7TahsinMode ? 2 : (periodTarget?.kurikulum_detail?.halaman || defaultPeriodHalaman || 10)),
      targetSekolahHalaman: customData.override_target_sekolah_halaman
        ? customData.override_target_sekolah_halaman
        : (isKelas7TahsinMode ? 2 : (schoolTarget?.kurikulum_detail?.halaman || defaultSchoolHalaman || 20)),
      customData,
      bestSessionWithTajwid,
      makhrajScore,
      sifatScore,
      isKelas7PTS1,
      isKelas7TahsinMode,
      formatModePTS1,
      isPindahan,
      kelasEfektif: kelasUntukTarget,
    };
  }, [sessions, kurikulumRecords, examType, semester, tahunAjaran, lembagaFilter, savedRaportData, kkmValue]);

  // Get student raport history & completeness for current academic year
  const getStudentRaportHistory = useCallback((studentId: string) => {
    const periods: ('PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2')[] = ['PTS 1', 'PAS 1', 'PTS 2', 'PAS 2'];
    const history: { examType: 'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2'; semester: string; tahunAjaran: string; data: CustomRaportData; key: string }[] = [];
    const effectiveTahunAjaran = tahunAjaran || '2026/2027';
    
    periods.forEach(p => {
      const sem = p.endsWith('1') ? '1' : '2';
      const key = `${studentId}_${p}_${sem}_${effectiveTahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
      if (savedRaportData[key]) {
        history.push({
          examType: p,
          semester: sem,
          tahunAjaran: effectiveTahunAjaran,
          data: savedRaportData[key],
          key
        });
      }
    });
    return history;
  }, [savedRaportData, tahunAjaran]);

  // Load attendance data from Cloudflare D1 Backend automatically
  const loadAttendanceFromBackend = useCallback(async (student: Student) => {
    try {
      setEditFormData(prev => ({ ...prev, attendanceLoading: true }));
      const { start, end } = getSemesterDateRange(tahunAjaran, semester);
      const startStr = start.toISOString().split('T')[0];
      const endStr = end.toISOString();

      const d1Url = (typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_SIPAKSA_API_URL : undefined) || 'https://sipaksa.azaseradigital.workers.dev';
      
      const params = new URLSearchParams({
        nama: student.nama,
        start_date: startStr,
        end_date: endStr,
        limit: '1000'
      });
      if (student.id) {
        params.set('student_id', student.id);
      }

      const res = await fetch(`${d1Url}/api/attendance/santri?${params.toString()}`);
      const json = await res.json().catch(() => null);
      let records: any[] = json?.ok && Array.isArray(json.data) ? json.data : [];

      // Fallback: jika nama santri memiliki spasi/tanda baca sedikit berbeda
      if (records.length === 0 && student.nama) {
        const cleanStudentName = student.nama.toLowerCase().replace(/[^a-z0-9]/g, '');
        const firstName = student.nama.trim().split(' ')[0];
        if (firstName && firstName.length >= 3) {
          const fallbackParams = new URLSearchParams({
            nama: firstName,
            start_date: startStr,
            end_date: endStr,
            limit: '1000'
          });
          const fbRes = await fetch(`${d1Url}/api/attendance/santri?${fallbackParams.toString()}`).then(r => r.json()).catch(() => null);
          if (fbRes?.ok && Array.isArray(fbRes.data)) {
            records = fbRes.data.filter((r: any) => {
              const cleanRecName = (r.namaSantri || '').toLowerCase().replace(/[^a-z0-9]/g, '');
              return cleanRecName.includes(cleanStudentName) || cleanStudentName.includes(cleanRecName);
            });
          }
        }
      }

      let alpa = 0;
      let izin = 0;
      let sakit = 0;

      records.forEach((rec: any) => {
        const status = (rec.status || '').toLowerCase().trim();
        if (status === 'alpa' || status === 'alpha') alpa++;
        else if (status === 'izin') izin++;
        else if (status === 'sakit') sakit++;
      });

      setEditFormData(prev => ({
        ...prev,
        alpa,
        izin,
        sakit,
        attendanceLoading: false
      }));

      toast({
        title: 'Presensi Santri Berhasil Disinkronkan',
        description: `Ditemukan Sakit: ${sakit}, Izin: ${izin}, Alpa: ${alpa}`,
        variant: 'default'
      });
    } catch (err) {
      console.error('Error fetching attendance from backend:', err);
      setEditFormData(prev => ({ ...prev, attendanceLoading: false }));
      toast({
        title: 'Gagal Sinkronisasi Absen',
        description: 'Terjadi kesalahan saat membaca data presensi santri dari server.',
        variant: 'destructive'
      });
    }
  }, [tahunAjaran, semester]);

  // Open Edit Details Dialog (fallback single edit modal)
  const handleOpenEdit = useCallback((student: Student) => {
    setActiveStudent(student);
    const details = getStudentRaportDetails(student);
    
    let makhraj_huruf = details.customData.makhraj_huruf || (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.makhraj;
    let catatan_makhraj = details.customData.catatan_makhraj || details.bestSessionWithTajwid?.catatan;
    if (!makhraj_huruf && details.makhrajScore !== undefined) {
      const score = details.makhrajScore;
      if (score >= 30) {
        makhraj_huruf = 'Istimewa';
        catatan_makhraj = 'Pengucapan makhorijul huruf sudah sangat baik dan tepat.';
      } else if (score >= 25) {
        makhraj_huruf = 'Baik';
        catatan_makhraj = 'Pengucapan makhorijul huruf sudah baik, hanya perlu sedikit ketelitian.';
      } else if (score >= 20) {
        makhraj_huruf = 'Cukup';
        catatan_makhraj = 'Pengucapan makhorijul huruf cukup baik, perlu terus berlatih melafadzkan huruf-huruf tertentu.';
      } else {
        makhraj_huruf = 'Kurang';
        catatan_makhraj = 'Pengucapan makhorijul huruf masih kurang tepat, wajib dibimbing secara intensif.';
      }
    }

    let shifatul_huruf = details.customData.shifatul_huruf || (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.sifat;
    let catatan_shifatul = details.customData.catatan_shifatul;
    if (!shifatul_huruf && details.sifatScore !== undefined) {
      const score = details.sifatScore;
      if (score >= 30) {
        shifatul_huruf = 'Istimewa';
        catatan_shifatul = 'Penerapan sifatul huruf sudah sangat baik dan sempurna.';
      } else if (score >= 25) {
        shifatul_huruf = 'Baik';
        catatan_shifatul = 'Penerapan sifatul huruf sudah baik, hanya perlu penyempurnaan kecil.';
      } else if (score >= 20) {
        shifatul_huruf = 'Cukup';
        catatan_shifatul = 'Penerapan sifatul huruf cukup baik, terus perkuat latihan sifat lazimah dan aridhoh.';
      } else {
        shifatul_huruf = 'Kurang';
        catatan_shifatul = 'Penerapan sifatul huruf masih kurang tepat, perlu latihan intensif pada sifat-sifat huruf.';
      }
    }

    const targetKelas = details.targetHalaman || details.periodTarget?.kurikulum_detail?.halaman || 0;
    const targetSekolah = details.targetSekolahHalaman || details.schoolTarget?.kurikulum_detail?.halaman || 0;
    // Untuk Kelas 7 Tahsin mode: capaian dihitung dari jumlah materi yang sudah diuji (nilai > 0),
    // karena PanduanUjianKelas7Page tidak menyimpan capaian_target_pts ke raport_data.
    // Untuk mode reguler: ambil dari customData (yang disimpan manual oleh guru).
    const currentCapaianKelas = details.isKelas7TahsinMode
      ? details.nilaiPerJuz.filter(n => n.nilai > 0).length
      : Number(details.customData.capaian_target_pts ?? 0);

    // Capaian Sekolah selalu turunan total hafalan (1 Juz = 20 halaman),
    // sama seperti grid dan cetak PDF.
    const derivedSekolah = resolveCapaianSekolah(
      details.customData.total_juz || student.totalHafalan || 0,
      targetSekolah,
      details.customData.capaian_target_sekolah_pts
    );

    let calculatedKetPts: string = '';
    if (targetKelas > 0 && (details.isKelas7TahsinMode || currentCapaianKelas > 0)) {
      calculatedKetPts = getCapaianStatus(currentCapaianKelas, targetKelas);
    }

    const defaultSettings = raportSettings[lembagaFilter] || {};

    const resolvedMakhrajPredikat = makhraj_huruf || 'Cukup';
    const resolvedShifatulPredikat = shifatul_huruf || 'Baik';
    const resolvedMadPredikat = details.customData.mad_huruf || (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.mad || 'Baik';
    const resolvedGhunnahPredikat = details.customData.ghunnah_huruf || (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.ghunnah || (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.ikhfa || 'Baik';
    const resolvedWaqafPredikat = details.customData.waqaf_huruf || (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.waqaf || 'Baik';

    const defaultFormData: CustomRaportData = {
      etika: 'Baik',
      catatan_tajwid: '',
      catatan_pembimbing: '',
      peringkat: '-',
      alpa: 0,
      izin: 0,
      sakit: 0,
      makhraj_huruf: resolvedMakhrajPredikat,
      shifatul_huruf: resolvedShifatulPredikat,
      mad_huruf: resolvedMadPredikat,
      ghunnah_huruf: resolvedGhunnahPredikat,
      waqaf_huruf: resolvedWaqafPredikat,
      tempat_raport: defaultSettings.tempat_raport_default || 'Pangkal Pinang',
      tanggal_raport: defaultSettings.tanggal_raport_default || new Date().toISOString().split('T')[0],
      capaian_target_pts: currentCapaianKelas,
      keterangan_pts: calculatedKetPts,
      nilai_materi_1: details.customData.nilai_materi_1 !== undefined && details.customData.nilai_materi_1 !== '' ? details.customData.nilai_materi_1 : (details.isKelas7TahsinMode ? (details.nilaiPerJuz[0]?.nilai || '') : ''),
      nilai_materi_2: details.customData.nilai_materi_2 !== undefined && details.customData.nilai_materi_2 !== '' ? details.customData.nilai_materi_2 : (details.isKelas7TahsinMode ? (details.nilaiPerJuz[1]?.nilai || '') : ''),
      format_pts1_kelas7: details.customData.format_pts1_kelas7 || details.formatModePTS1,
      ...details.customData,
      // Timpa catatan jika sebelumnya menyimpan default lama yang bentrok dengan predikat
      catatan_makhraj: resolveTajwidCatatanWithSync('makhraj', resolvedMakhrajPredikat, details.customData.catatan_makhraj || catatan_makhraj, details.bestSessionWithTajwid?.catatan, details.isKelas7TahsinMode),
      catatan_shifatul: resolveTajwidCatatanWithSync('shifatul', resolvedShifatulPredikat, details.customData.catatan_shifatul || catatan_shifatul, undefined, details.isKelas7TahsinMode),
      catatan_mad: resolveTajwidCatatanWithSync('mad', resolvedMadPredikat, details.customData.catatan_mad, undefined, details.isKelas7TahsinMode),
      catatan_ghunnah: resolveTajwidCatatanWithSync('ghunnah', resolvedGhunnahPredikat, details.customData.catatan_ghunnah, undefined, details.isKelas7TahsinMode),
      catatan_waqaf: resolveTajwidCatatanWithSync('waqaf', resolvedWaqafPredikat, details.customData.catatan_waqaf, undefined, details.isKelas7TahsinMode),
      // Nilai turunan wajib berlaku setelah spread customData, agar angka lama
      // (mis. capaian 79 saat hafalan 4,9 Juz) tidak menimpa hasil hitung ulang.
      capaian_target_sekolah_pts: derivedSekolah.capaian,
      keterangan_sekolah_pts: derivedSekolah.keterangan,
      kesungguhan: derivedSekolah.kesungguhan,
      // Untuk Kelas 7 Tahsin: paksa override capaian & keterangan kelas dari data ujian.
      ...(details.isKelas7TahsinMode ? {
        capaian_target_pts: currentCapaianKelas,
        keterangan_pts: calculatedKetPts,
      } : {}),
    };

    setEditFormData(defaultFormData);
    setIsEditOpen(true);
  }, [getStudentRaportDetails, raportSettings, lembagaFilter]);

  // Trigger template selector
  const handleTriggerTemplate = (
    field: 'makhraj' | 'shifatul' | 'mad' | 'ghunnah' | 'waqaf' | 'tajwid' | 'pembimbing',
    formKey: string,
    studentIdx: number | null = null,
    localSetter?: (value: string) => void
  ) => {
    setTemplateField(field);
    setTargetFormKey(formKey);
    setTargetStudentIndex(studentIdx);
    localSetterCallbackRef.current = localSetter ?? null;
    setIsTemplateOpen(true);
  };

  const handleSelectTemplate = (text: string) => {
    if (targetStudentIndex === null) {
      // Modifying Single Edit Modal
      setEditFormData(prev => ({
        ...prev,
        [targetFormKey]: text
      }));
    } else {
      // Modifying Mass Input Grid Row
      const student = filteredStudents[targetStudentIndex];
      // Immediately update local state in the row so textarea shows the text right away
      if (localSetterCallbackRef.current) {
        localSetterCallbackRef.current(text);
      }
      // Also persist to Firebase
      handleCellChange(student, targetFormKey as keyof CustomRaportData, text);
    }
    setIsTemplateOpen(false);
  };

  // Save Custom Raport Data (Single modal)
  const handleSaveEdit = async () => {
    if (!activeStudent) return;
    setSavingEdit(true);
    
    try {
      const key = `${activeStudent.id}_${examType}_${semester}_${tahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
      const payload = { ...editFormData };
      delete payload.attendanceLoading;

      // Ensure empty strings for numeric fields are stored as 0
      if (payload.capaian_target_pts === '') payload.capaian_target_pts = 0;
      if (payload.capaian_target_sekolah_pts === '') payload.capaian_target_sekolah_pts = 0;
      if (payload.sakit === '') payload.sakit = 0;
      if (payload.izin === '') payload.izin = 0;
      if (payload.alpa === '') payload.alpa = 0;

      // Turunkan Capaian Sekolah saat simpan agar payload tidak membawa angka lama
      // (spread customData) saat hafalan santri sudah berubah.
      const saveDetails = getStudentRaportDetails(activeStudent);
      const saveTargetSekolah = saveDetails.targetSekolahHalaman || saveDetails.schoolTarget?.kurikulum_detail?.halaman || 0;
      const derivedSekolah = resolveCapaianSekolah(
        editFormData.total_juz || activeStudent.totalHafalan || 0,
        saveTargetSekolah,
        payload.capaian_target_sekolah_pts
      );
      payload.capaian_target_sekolah_pts = derivedSekolah.capaian;
      payload.keterangan_sekolah_pts = derivedSekolah.keterangan;
      payload.kesungguhan = derivedSekolah.kesungguhan;

      const token = await currentUser?.getIdToken(/* forceRefresh */ true).catch(() => null);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (!token) {
        throw new Error('Sesi login tidak aktif. Silakan refresh halaman atau login ulang, lalu simpan kembali.');
      }

      const response = await fetch('https://sipaksa.azaseradigital.workers.dev/api/raport/data', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...payload,
          id: key,
          student_id: activeStudent.id,
          exam_type: examType,
          semester,
          tahun_ajaran: tahunAjaran
        })
      });
      const responseBody = await response.json().catch(() => null);
      if (!response.ok || responseBody?.ok === false) {
        throw new Error(responseBody?.error || `Gagal menyimpan data raport (HTTP ${response.status})`);
      }

      setSavedRaportData(prev => ({ ...prev, [key]: { ...payload, student_id: activeStudent.id, exam_type: examType, semester, tahun_ajaran: tahunAjaran } }));
      toast({
        title: 'Berhasil Disimpan',
        description: `Data tambahan raport untuk ${activeStudent.nama} berhasil diperbarui.`,
        variant: 'success'
      });
      setIsEditOpen(false);
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Menyimpan',
        description: 'Terjadi kesalahan saat menyimpan ke database.',
        variant: 'destructive'
      });
    } finally {
      setSavingEdit(false);
    }
  };

  // Save cell change — Auto-save ke Cloudflare D1 via Worker
  const handleCellChange = async (student: Student, field: keyof CustomRaportData, value: any) => {
    const key = `${student.id}_${examType}_${semester}_${tahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
    
    // Read current custom data
    const existing = savedRaportData[key] || {};
    const targetDetails = getStudentRaportDetails(student);
    const targetHalaman = targetDetails.targetHalaman || targetDetails.periodTarget?.kurikulum_detail?.halaman || 10;
    const targetSekolahHalaman = targetDetails.targetSekolahHalaman || targetDetails.schoolTarget?.kurikulum_detail?.halaman || 20;

    // Nilai turunan dihitung ulang pada setiap autosave, sehingga menyimpan kolom
    // lain tidak membawa capaian/keterangan/kesungguhan lama ke server.
    const derivedSekolah = resolveCapaianSekolah(
      existing.total_juz || student.totalHafalan || 0,
      targetSekolahHalaman,
      field === 'capaian_target_sekolah_pts' ? value : existing.capaian_target_sekolah_pts
    );

    const updated = {
      ...existing,
      student_id: student.id,
      exam_type: examType,
      semester: semester,
      tahun_ajaran: tahunAjaran,
      [field]: value,
      capaian_target_sekolah_pts: derivedSekolah.capaian,
      keterangan_sekolah_pts: derivedSekolah.keterangan,
      kesungguhan: derivedSekolah.kesungguhan,
      updated_at: new Date().toISOString()
    };
    setSavedRaportData(prev => ({ ...prev, [key]: updated }));

    if (field === 'capaian_target_pts') {
      const num = parseFloat(value) || 0;
      updated.keterangan_pts = num > 0 ? getCapaianStatus(num, targetHalaman) : '';
    }

    // Set field save loading/saved indicator
    const fieldKey = `${student.id}_${String(field)}`;
    setSavedFields(prev => ({ ...prev, [fieldKey]: true }));

    try {
      const authToken = await currentUser?.getIdToken(true).catch(() => null);
      const authHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) authHeaders['Authorization'] = `Bearer ${authToken}`;

      const response = await fetch('https://sipaksa.azaseradigital.workers.dev/api/raport/data', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ ...updated, id: key })
      });
      const responseBody = await response.json().catch(() => null);
      if (!response.ok || responseBody?.ok === false) {
        throw new Error(responseBody?.error || `Gagal sinkronisasi data raport (HTTP ${response.status})`);
      }

      // Reset indicator back to normal border after 1.5s
      setTimeout(() => {
        setSavedFields(prev => ({ ...prev, [fieldKey]: false }));
      }, 1500);

    } catch (e) {
      console.error(e);
      toast({
        title: 'Gagal Auto-save',
        description: `Tidak dapat menyimpan kolom ${String(field)} untuk ${student.nama}`,
        variant: 'destructive'
      });
    }
  };

  // Copy Catatan Column to All Students in current list
  const handleCopyCatatanToAll = async (sourceIdx: number, field: keyof CustomRaportData, localValue: string) => {
    // Use the local value passed directly from the row (works even if not yet blurred/saved)
    const sourceValue = localValue.trim() !== '' ? localValue : (() => {
      const sourceStudent = filteredStudents[sourceIdx];
      const sourceKey = `${sourceStudent.id}_${examType}_${semester}_${tahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
      return String(savedRaportData[sourceKey]?.[field] || '');
    })();

    if (!sourceValue || sourceValue.trim() === '') {
      toast({
        title: 'Kolom Kosong',
        description: 'Tulis isi catatan terlebih dahulu sebelum menyalin.',
        variant: 'destructive'
      });
      return;
    }

    const confirmCopy = await confirm({
      title: `Salin catatan ini ke seluruh (${filteredStudents.length}) santri yang difilter?`,
      confirmLabel: 'Salin',
      tone: 'primary',
    });
    if (!confirmCopy) return;

    // Immediately update local state of all rendered rows via registry
    filteredStudents.forEach(student => {
      const rowSetters = rowSettersRegistry.current.get(student.id);
      if (rowSetters && rowSetters[field]) {
        (rowSetters[field] as (v: string) => void)(sourceValue);
      }
    });

    try {
      const now = new Date().toISOString();
      const token = await (currentUser as any)?.getIdToken?.().catch(() => null);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const promises = filteredStudents.map(student => {
        const key = `${student.id}_${examType}_${semester}_${tahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
        const existing = savedRaportData[key] || {};
        const details = getStudentRaportDetails(student);
        const targetSekolah = details.targetSekolahHalaman || details.schoolTarget?.kurikulum_detail?.halaman || 0;
        const derivedSekolah = resolveCapaianSekolah(
          existing.total_juz || student.totalHafalan || 0,
          targetSekolah,
          existing.capaian_target_sekolah_pts
        );
        const payload = {
          ...existing,
          student_id: student.id,
          exam_type: examType,
          semester,
          tahun_ajaran: tahunAjaran,
          [field]: sourceValue,
          capaian_target_sekolah_pts: derivedSekolah.capaian,
          keterangan_sekolah_pts: derivedSekolah.keterangan,
          kesungguhan: derivedSekolah.kesungguhan,
          updated_at: now,
          id: key
        };
        return fetch('https://sipaksa.azaseradigital.workers.dev/api/raport/data', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        }).catch(err => console.warn('copy catatan sync error:', err));
      });

      await Promise.all(promises);

      // Update local state
      setSavedRaportData(prev => {
        const next = { ...prev };
        filteredStudents.forEach(student => {
          const key = `${student.id}_${examType}_${semester}_${tahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
          next[key] = { ...prev[key], [field]: sourceValue, updated_at: now };
        });
        return next;
      });
      toast({
        title: 'Berhasil Menyalin',
        description: `Catatan disalin ke seluruh santri di halaman ini.`,
        variant: 'success'
      });
    } catch (e) {
      console.error(e);
      toast({
        title: 'Gagal Menyalin Catatan',
        description: 'Terjadi kesalahan sistem saat menyalin.',
        variant: 'destructive'
      });
    }
  };

  // Auto Generate Raport entries from exam scores
  const handleGenerateFromUjian = async () => {
    if (!filteredStudents.length) {
      toast({
        title: 'Filter Kosong',
        description: 'Pilih guru & kelas terlebih dahulu untuk men-generate.',
        variant: 'destructive'
      });
      return;
    }

    const confirmGen = await confirm({
      title: `Buat data raport otomatis dari nilai ujian untuk ${filteredStudents.length} santri?`,
      confirmLabel: 'Buat',
      tone: 'primary',
    });
    if (!confirmGen) return;

    try {
      const updatesMap: Record<string, any> = {};
      const now = new Date().toISOString();
      let generatedCount = 0;

      filteredStudents.forEach(student => {
        const key = `${student.id}_${examType}_${semester}_${tahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
        
        // Only generate for students who do NOT have raport data yet
        if (!savedRaportData[key]) {
          const details = getStudentRaportDetails(student);
          const totalHafalanJuz = student.totalHafalan || 0;
          const targetHalaman = details.targetHalaman || details.periodTarget?.kurikulum_detail?.halaman || 10;
          const targetSekolahHalaman = details.targetSekolahHalaman || details.schoolTarget?.kurikulum_detail?.halaman || 20;

          // Default makhraj & shifatul scores
          let makhraj_huruf = (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.makhraj || 'Cukup';
          let catatan_makhraj = details.bestSessionWithTajwid?.catatan || 'Makhorijul huruf dan tajwid telah dinilai dalam ujian.';
          if (!((details.bestSessionWithTajwid?.tajwid?.assessments as any)?.makhraj) && details.makhrajScore !== undefined) {
            const score = details.makhrajScore;
            if (score >= 30) { makhraj_huruf = 'Istimewa'; catatan_makhraj = 'Pengucapan makhorijul huruf sudah sangat baik dan tepat.'; }
            else if (score >= 25) { makhraj_huruf = 'Baik'; catatan_makhraj = 'Pengucapan makhorijul huruf sudah baik, hanya perlu sedikit ketelitian.'; }
            else if (score >= 20) { makhraj_huruf = 'Cukup'; catatan_makhraj = 'Pengucapan makhorijul huruf cukup baik, perlu terus berlatih melafadzkan huruf-huruf tertentu.'; }
            else { makhraj_huruf = 'Kurang'; catatan_makhraj = 'Pengucapan makhorijul huruf masih kurang tepat, wajib dibimbing secara intensif.'; }
          }

          let shifatul_huruf = (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.sifat || 'Baik';
          let catatan_shifatul = 'Penerapan sifatul huruf sudah baik, hanya perlu penyempurnaan kecil.';
          if (!((details.bestSessionWithTajwid?.tajwid?.assessments as any)?.sifat) && details.sifatScore !== undefined) {
            const score = details.sifatScore;
            if (score >= 30) { shifatul_huruf = 'Istimewa'; catatan_shifatul = 'Penerapan sifatul huruf sudah sangat baik dan sempurna.'; }
            else if (score >= 25) { shifatul_huruf = 'Baik'; catatan_shifatul = 'Penerapan sifatul huruf sudah baik, hanya perlu penyempurnaan kecil.'; }
            else if (score >= 20) { shifatul_huruf = 'Cukup'; catatan_shifatul = 'Penerapan sifatul huruf cukup baik, terus perkuat latihan sifat lazimah dan aridhoh.'; }
            else { shifatul_huruf = 'Kurang'; catatan_shifatul = 'Penerapan sifatul huruf masih kurang tepat, perlu latihan intensif pada sifat-sifat huruf.'; }
          }

          // Capaian kelas dalam satuan halaman diisi guru; jumlah juz lulus bukan halaman.
          const capaianKelas = 0;
          const derivedSekolah = resolveCapaianSekolah(totalHafalanJuz, targetSekolahHalaman, 0);
          const capaianSekolah = derivedSekolah.capaian;

          const defaultSettings = raportSettings[lembagaFilter] || {};

          const mad_huruf = (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.mad || 'Baik';
          const ghunnah_huruf = (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.ghunnah || (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.ikhfa || 'Baik';
          const waqaf_huruf = (details.bestSessionWithTajwid?.tajwid?.assessments as any)?.waqaf || 'Baik';

          updatesMap[`raport_data/${key}`] = {
            student_id: student.id,
            exam_type: examType,
            semester: semester,
            tahun_ajaran: tahunAjaran,
            capaian_target_pts: capaianKelas,
            capaian_target_sekolah_pts: capaianSekolah,
            keterangan_pts: '',
            keterangan_sekolah_pts: derivedSekolah.keterangan,
            etika: 'Baik',
            kesungguhan: derivedSekolah.kesungguhan,
            makhraj_huruf,
            shifatul_huruf,
            mad_huruf,
            ghunnah_huruf,
            waqaf_huruf,
            catatan_makhraj: resolveTajwidCatatanWithSync('makhraj', makhraj_huruf, catatan_makhraj, details.bestSessionWithTajwid?.catatan, details.isKelas7TahsinMode),
            catatan_shifatul: resolveTajwidCatatanWithSync('shifatul', shifatul_huruf, catatan_shifatul, undefined, details.isKelas7TahsinMode),
            catatan_mad: getTajwidDefaultCatatan('mad', mad_huruf, details.isKelas7TahsinMode),
            catatan_ghunnah: getTajwidDefaultCatatan('ghunnah', ghunnah_huruf, details.isKelas7TahsinMode),
            catatan_waqaf: getTajwidDefaultCatatan('waqaf', waqaf_huruf, details.isKelas7TahsinMode),
            catatan_tajwid: 'Hukum-hukum tajwid dasar telah dikuasai dengan baik.',
            alpa: 0,
            izin: 0,
            sakit: 0,
            peringkat: '-',
            catatan_pembimbing: defaultSettings.catatan_umum_raport || 'Semoga tetap istiqomah dan semangat terus menghafal. Hasanakallah',
            nilai_materi_1: details.isKelas7TahsinMode ? (details.nilaiPerJuz[0]?.nilai || '') : '',
            nilai_materi_2: details.isKelas7TahsinMode ? (details.nilaiPerJuz[1]?.nilai || '') : '',
            format_pts1_kelas7: details.formatModePTS1,
            tempat_raport: defaultSettings.tempat_raport_default || 'Pangkal Pinang',
            tanggal_raport: defaultSettings.tanggal_raport_default || new Date().toISOString().split('T')[0],
            created_at: now,
            updated_at: now
          };
          generatedCount++;
        }
      });

      if (generatedCount === 0) {
        toast({
          title: 'Tidak Ada Data Baru',
          description: 'Seluruh santri dalam filter ini telah memiliki data raport.',
          variant: 'default'
        });
        return;
      }

      // Simpan ke Cloudflare D1 via Worker (bulk)
      const tokenGen = await (currentUser as any)?.getIdToken?.().catch(() => null);
      const headersGen: Record<string, string> = { 'Content-Type': 'application/json' };
      if (tokenGen) headersGen['Authorization'] = `Bearer ${tokenGen}`;
      await Promise.all(
        Object.entries(updatesMap).map(([k, v]) =>
          fetch('https://sipaksa.azaseradigital.workers.dev/api/raport/data', {
            method: 'POST', headers: headersGen,
            body: JSON.stringify({ ...v, id: k.replace('raport_data/', '') })
          }).catch(err => console.warn('generate raport sync error:', err))
        )
      );
      setSavedRaportData(prev => {
        const next = { ...prev };
        Object.entries(updatesMap).forEach(([k, v]) => {
          next[k.replace('raport_data/', '')] = v;
        });
        return next;
      });
      toast({
        title: 'Selesai!',
        description: `Berhasil men-generate ${generatedCount} data raport santri.`,
        variant: 'success'
      });
    } catch (e) {
      console.error(e);
      toast({
        title: 'Gagal Men-generate',
        description: 'Terjadi kesalahan sistem saat membuat data raport.',
        variant: 'destructive'
      });
    }
  };

  // Helper to load image as base64
  const getBase64Image = (src: string): Promise<{ ratio: number; dataURL: string | null }> => {
    return new Promise(resolve => {
      try {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
          const ratio = img.width && img.height ? (img.width / img.height) : 1;
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            try {
              const dataURL = canvas.toDataURL('image/png');
              resolve({ ratio, dataURL });
            } catch (e) {
              resolve({ ratio, dataURL: null });
            }
          } else {
            resolve({ ratio: 1, dataURL: null });
          }
        };
        img.onerror = () => resolve({ ratio: 1, dataURL: null });
        img.src = img.src; // Trigger load
        img.src = src;
      } catch {
        resolve({ ratio: 1, dataURL: null });
      }
    });
  };

  // PDF Generator Engine (Draw exactly matching SIPELTA layout)
  const drawPDFTemplate = useCallback(async (
    doc: jsPDF, 
    student: Student,
    overrideExamType?: string,
    overrideSemester?: string,
    overrideTahunAjaran?: string
  ) => {
    const activeExamType = overrideExamType || examType;
    const activeSemester = overrideSemester || semester;
    const activeTahunAjaran = overrideTahunAjaran || tahunAjaran;

    const details = getStudentRaportDetails(student, activeExamType, activeSemester, activeTahunAjaran);
    const isMTA = student.kelas.toUpperCase().includes('MTA');
    const useF4 = isMTA;
    
    const pageWidth = useF4 ? 215 : 210;
    const pageHeight = useF4 ? 330 : 297;
    const margin = 15;
    const bottomMargin = 20; // ruang aman dari bawah halaman

    // Helper: tambah halaman baru & kembalikan yPos awal halaman baru
    const addNewPage = () => {
      doc.addPage(useF4 ? [215, 330] : 'a4', 'portrait');
      return margin + 5; // yPos awal konten setelah margin atas
    };

    // Helper: cek apakah butuh page break sebelum menggambar blok setinggi `neededHeight`
    const checkPageBreak = (currentY: number, neededHeight: number): number => {
      if (currentY + neededHeight > pageHeight - bottomMargin) {
        return addNewPage();
      }
      return currentY;
    };

    const settings = raportSettings[lembagaFilter];

    const studentLembaga = student.lembaga || getLembaga(student.kelas, '');

    let defaultKop = "PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID";
    let defaultName = "Pondok Pesantren Islamic Centre At-Tauhid";
    let defaultAddress = "Jl.  Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang Kota Pangkal Pinang";

    if (studentLembaga === 'SDITA') {
      defaultKop = "SD ISLAM TAHFIZH AL QUR'AN AT TAUHID";
      defaultName = "SDITA At-Tauhid";
      defaultAddress = 'Jl. Jebung Dalam Kel. Jerambah Gantung Kec. Gabek Pangkal Pinang';
    } else if (studentLembaga === 'SMPITA') {
      defaultKop = "SMP ISLAM TAHFIZH AL-QUR'AN  AT-TAUHID";
      defaultName = 'SMPITA At-Tauhid';
    } else if (studentLembaga === 'SMAITA') {
      defaultKop = "SMA ISLAM TAHFIZH AL QUR'AN AT-TAUHID";
      defaultName = 'SMAITA At-Tauhid';
    } else if (studentLembaga === 'MTA') {
      defaultKop = "MANZHUMAH TAKHOSHUSH AL QUR'AN AT-TAUHID";
      defaultName = 'MTA At-Tauhid';
    }

    // Always prefer the correct default unless explicitly customized for this specific student's lembaga
    const studentSettings = raportSettings[studentLembaga] || {};
    let schoolNameKop = studentSettings.nama_sekolah_kop || defaultKop;
    // Jika nama sekolah hanya singkatan pendek (1 kata ≤ 6 karakter), gunakan nama default yang lengkap
    const savedName = studentSettings.nama_sekolah || '';
    let schoolName = (savedName && savedName.trim().split(/\s+/).length > 1) ? savedName : defaultName;
    let schoolAddress = studentSettings.alamat_sekolah || defaultAddress;

    const isSDITA = studentLembaga === 'SDITA';
    const logoBox = 26;
    const logoY = 7;
    const fitIntoBox = (ratio: number) => {
      let w = logoBox;
      let h = w / ratio;
      if (h > logoBox) {
        h = logoBox;
        w = h * ratio;
      }
      return { w, h, dx: (logoBox - w) / 2, dy: (logoBox - h) / 2 };
    };

    try {
      const leftLogoPath = isSDITA ? '/logo/logo Yayasan.png' : '/logo/ikon-ict.png';
      const { ratio: leftRatio, dataURL: leftData } = await getBase64Image(leftLogoPath);
      const leftFit = fitIntoBox(leftRatio);
      if (leftData) {
        doc.addImage(leftData, 'PNG', margin + leftFit.dx, (logoY - 1) + leftFit.dy, leftFit.w, leftFit.h);
      }
    } catch (e) {
      doc.setDrawColor(200, 200, 200);
      doc.rect(margin, logoY - 1, logoBox, logoBox, 'S');
    }

    try {
      let rightLogoPath = '/logo/logo-smpita.png';
      if (isSDITA) rightLogoPath = '/logo/logo-sdita.png';
      else if (lembagaFilter === 'SMAITA') rightLogoPath = '/logo/logo-smaita.png';
      else if (lembagaFilter === 'MTA') rightLogoPath = '/logo/logo-mta.png';

      const { ratio: rightRatio, dataURL: rightData } = await getBase64Image(rightLogoPath);
      const rightFit = fitIntoBox(rightRatio);
      if (rightData) {
        doc.addImage(rightData, 'PNG', pageWidth - margin - logoBox + rightFit.dx, (logoY - 1) + rightFit.dy, rightFit.w, rightFit.h);
      }
    } catch (e) {
      doc.setDrawColor(200, 200, 200);
      doc.rect(pageWidth - margin - logoBox, logoY, logoBox, logoBox, 'S');
    }

    doc.setTextColor(0, 0, 0);
    if (isSDITA) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('YAYASAN AT TAUHID AL ISLAMY BANGKA BELITUNG', pageWidth / 2, 10, { align: 'center' });
      doc.setFontSize(10);
      doc.text('KOTA PANGKAL PINANG', pageWidth / 2, 14, { align: 'center' });
      doc.setFontSize(14);
      doc.text("SD ISLAM TAHFIZH AL QUR'AN AT TAUHID", pageWidth / 2, 20, { align: 'center' });
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.text('Jl. Jebung Dalam Kel. Jerambah Gantung Kec. Gabek Pangkal Pinang', pageWidth / 2, 25, { align: 'center' });
      doc.text('Kep. Bangka Belitung', pageWidth / 2, 29, { align: 'center' });
    } else {
      // Lebar area teks antara 2 logo: pageWidth - 2*margin - 2*logoBox
      const textAreaWidth = pageWidth - 2 * margin - 2 * logoBox - 4;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('PONDOK PESANTREN', pageWidth / 2, 9, { align: 'center' });
      doc.text('ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG', pageWidth / 2, 14, { align: 'center' });

      // Nama lembaga — wrap otomatis jika terlalu panjang
      doc.setFontSize(15);
      const kopLines = doc.splitTextToSize(schoolNameKop, textAreaWidth);
      const kopY = kopLines.length > 1 ? 21 : 23;
      doc.text(kopLines, pageWidth / 2, kopY, { align: 'center' });

      const addressY = kopLines.length > 1 ? 30 : 31;
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'italic');
      const addressLines = doc.splitTextToSize(schoolAddress, textAreaWidth + 10);
      doc.text(addressLines, pageWidth / 2, addressY, { align: 'center' });
    }

    doc.setDrawColor(26, 26, 26);
    doc.setLineWidth(0.1);
    doc.line(margin, 34, pageWidth - margin, 34);

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    let subtitleText = 'LAPORAN HASIL PENILAIAN';
    if (activeExamType.includes('PTS')) {
      subtitleText = 'LAPORAN HASIL PENILAIAN TENGAH SEMESTER';
    } else if (activeExamType.includes('PAS')) {
      subtitleText = 'LAPORAN HASIL PENILAIAN AKHIR SEMESTER';
    }
    doc.text(subtitleText, pageWidth / 2, 40, { align: 'center' });
    doc.setFontSize(11);
    doc.text("TAHFIZH AL - QUR'AN", pageWidth / 2, 45, { align: 'center' });

    let yPos = 51;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const semesterText = activeSemester === '1' ? '1/Ganjil' : '2/Genap';
    const idLabel = (lembagaFilter === 'MTA') ? 'NIS' : 'NISN';
    const idValue = idLabel === 'NIS' ? (student.nis || '-') : (student.nisn || '-');
    const cleanClassDisplay = student.kelas;

    const studentInfo = [
      { label: 'Nama Siswa', value: student.nama, label2: 'Kelas', value2: cleanClassDisplay },
      { label: idLabel, value: idValue, label2: 'Semester', value2: semesterText },
      { label: 'Nama Sekolah', value: schoolName, label2: 'Tahun Ajaran', value2: activeTahunAjaran }
    ];

    studentInfo.forEach(info => {
      doc.setFont('helvetica', 'normal');
      doc.text(info.label, margin, yPos);
      doc.text(':', margin + 35, yPos);
      doc.setFont('helvetica', 'bold');
      doc.text(info.value, margin + 38, yPos);

      doc.setFont('helvetica', 'normal');
      doc.text(info.label2, margin + 110, yPos);
      doc.text(':', margin + 145, yPos);
      doc.setFont('helvetica', 'bold');
      doc.text(info.value2, margin + 148, yPos);

      yPos += 5.2;
    });

    yPos -= 1.5;

    doc.setLineWidth(0.1);
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, yPos, pageWidth - 2 * margin, 7, 'F');
    doc.rect(margin, yPos, pageWidth - 2 * margin, 7, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);

    // FORMAT TUNGGAL: Tabel sederhana tanpa sub-seksi untuk semua jenis ujian (PTS & PAS)
    doc.text('A.  Materi', margin + 2, yPos + 4.8);

    yPos += 7;

    // Column definitions
    const colLines = [margin + 8, margin + 76, margin + 90, margin + 105, margin + 123];
    const colX = {
      no: margin + 4,
      kurikulum: margin + 10,
      kurikulumHeader: margin + 42,
      kkm: margin + 83,
      nilai: margin + 97.5,
      predikat: margin + 114,
      keterangan: margin + 125,
      keteranganHeader: 166.5
    };
    const colWidth = {
      kurikulum: (colLines[1] - colLines[0]) - 4,
      keterangan: pageWidth - margin - colX.keterangan - 2
    };

    const isMultiPage = details.nilaiPerJuz.length > 13;
    const baseRowHeight = isMultiPage ? 4.5 : (details.nilaiPerJuz.length > 8 ? 4.8 : 5.4);

    // Table Header
    doc.setFillColor(255, 255, 255);
    doc.rect(margin, yPos, pageWidth - 2 * margin, 6.2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('No', colX.no, yPos + 4.2, { align: 'center' });
    const col2Header = details.isKelas7TahsinMode ? 'Materi Ujian' : 'Kurikulum';
    doc.text(col2Header, colX.kurikulumHeader, yPos + 4.2, { align: 'center' });
    doc.text('KKM', colX.kkm, yPos + 4.2, { align: 'center' });
    doc.text('NILAI', colX.nilai, yPos + 4.2, { align: 'center' });
    doc.text('Predikat', colX.predikat, yPos + 4.2, { align: 'center' });
    doc.text('Status KKM', colX.keteranganHeader, yPos + 4.2, { align: 'center' });

    colLines.forEach(x => {
      doc.line(x, yPos, x, yPos + 6.2);
    });

    yPos += 6.2;
    doc.setFont('helvetica', 'normal');

    details.nilaiPerJuz.forEach((nilai, index) => {
      const predikat = getPredikat(nilai.nilai, kkmValue);
      const nilaiText = nilai.nilai > 0 ? String(nilai.nilai) : '-';
      const kurikulumDisplay = (nilai as any).materiName || `Juz ${nilai.juz}`;
      const kurDisplayLines = doc.splitTextToSize(kurikulumDisplay, colWidth.kurikulum);

      const keteranganText = nilai.nilai > 0
        ? (nilai.nilai >= kkmValue ? `Lulus KKM ${kkmValue}` : `Belum lulus KKM ${kkmValue}`)
        : 'Belum diujikan';

      doc.setFontSize(7.5);
      const keteranganLines = doc.splitTextToSize(keteranganText, colWidth.keterangan);

      const lineSpacing = 3.2;
      const rowHeight = Math.max(baseRowHeight, Math.max(kurDisplayLines.length * lineSpacing, keteranganLines.length * lineSpacing) + 0.8);

      if (index % 2 === 0) doc.setFillColor(248, 250, 252);
      else doc.setFillColor(255, 255, 255);
      doc.rect(margin, yPos, pageWidth - 2 * margin, rowHeight, 'F');
      doc.rect(margin, yPos, pageWidth - 2 * margin, rowHeight, 'S');
      colLines.forEach(x => {
        doc.line(x, yPos, x, yPos + rowHeight);
      });

      doc.setTextColor(0, 0, 0);
      doc.setFontSize(8);
      const textY = yPos + (rowHeight / 2) + 1.2;

      doc.text((index + 1).toString(), colX.no, textY, { align: 'center' });
      const kurBlockHeight = kurDisplayLines.length * lineSpacing;
      const kurStartY = yPos + (rowHeight - kurBlockHeight) / 2 + 2.4;
      doc.text(kurDisplayLines, colX.kurikulum, kurDisplayLines.length > 1 ? kurStartY : textY);

      doc.setFont('helvetica', 'bold');
      doc.text(kkmValue.toString(), colX.kkm, textY, { align: 'center' });
      doc.text(nilaiText, colX.nilai, textY, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.text(predikat, colX.predikat, textY, { align: 'center' });

      doc.setFontSize(7.5);
      const ketBlockHeight = keteranganLines.length * 3.2;
      const ketStartY = yPos + (rowHeight - ketBlockHeight) / 2 + 2.2;
      doc.text(keteranganLines, colX.keterangan, ketStartY);

      yPos += rowHeight;
    });

    // Footer "Nilai Rata-rata"
    const avgRowHeightAll = 5.2;
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, yPos, pageWidth - 2 * margin, avgRowHeightAll, 'F');
    doc.rect(margin, yPos, pageWidth - 2 * margin, avgRowHeightAll, 'S');
    [colLines[2], colLines[3], colLines[4]].forEach(x => {
      doc.line(x, yPos, x, yPos + avgRowHeightAll);
    });
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.text('Nilai Rata-rata', colLines[2] - 3, yPos + 3.6, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    const rataRataAll = details.nilaiRataRata > 0 ? String(details.nilaiRataRata) : '-';
    doc.text(rataRataAll, colX.nilai, yPos + 3.6, { align: 'center' });
    doc.text(getPredikat(details.nilaiRataRata, kkmValue), colX.predikat, yPos + 3.6, { align: 'center' });
    yPos += avgRowHeightAll;

    // Jika Multi-page (> 13 Juz), pindah ke Halaman 2 untuk Section B, C, dan Tanda Tangan
    if (isMultiPage) {
      doc.addPage(useF4 ? [215, 330] : 'a4', 'portrait');
      let page2Y = margin;
      doc.setFillColor(245, 245, 245);
      doc.rect(margin, page2Y, pageWidth - 2 * margin, 11, 'F');
      doc.rect(margin, page2Y, pageWidth - 2 * margin, 11, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(`LAPORAN HASIL PENILAIAN TAHFIZH AL-QUR'AN (${activeExamType})`, margin + 3, page2Y + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(`Nama: ${student.nama}   |   ${idLabel}: ${idValue}   |   Kelas: ${cleanClassDisplay}   |   Semester: ${semesterText} (${activeTahunAjaran})`, margin + 3, page2Y + 8.5);
      yPos = page2Y + 14;
    } else {
      yPos += 3;
    }

    // Section B (Penilaian dan Pencapaian)
    const bHeaderHeight = 6;
    doc.rect(margin, yPos, pageWidth - 2 * margin, bHeaderHeight, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('B. Penilaian dan Pencapaian', margin + 2, yPos + 4.2);

    yPos += bHeaderHeight + 1;

    const totalHafalanJuz = details.customData.total_juz || student.totalHafalan || 0;
    const targetHalaman = details.targetHalaman || details.periodTarget?.kurikulum_detail?.halaman || 10;
    const targetSekolahHalaman = details.targetSekolahHalaman || details.schoolTarget?.kurikulum_detail?.halaman || 20;

    const formatPageValue = (val: number) => {
      if (!val || val === 0) return '-';
      return `${val} Halaman`;
    };

    const passedExams = details.nilaiPerJuz.filter(n => n.nilai >= kkmValue);
    // Kelas 7 Tahsin: capaian = jumlah materi yang diuji (satuan materi).
    // Reguler: capaian dalam satuan halaman, hanya dari input guru (0 = belum diisi).
    const capaianTargetPts = details.isKelas7TahsinMode
      ? passedExams.length
      : Number(details.customData.capaian_target_pts ?? 0);

    // Capaian Sekolah selalu turunan total hafalan; nilai tersimpan hanya
    // fallback bila santri belum punya hafalan.
    const derivedSekolah = resolveCapaianSekolah(
      totalHafalanJuz,
      targetSekolahHalaman,
      details.customData.capaian_target_sekolah_pts
    );
    const capaianTargetSekolah = derivedSekolah.capaian;

    const keteranganPts = getCapaianStatus(capaianTargetPts, targetHalaman);
    const keteranganSekolah = derivedSekolah.keterangan;
    const kesungguhan = derivedSekolah.kesungguhan;

    const targetKelasDisplay = details.isKelas7TahsinMode ? '2 Materi Ujian Tahsin' : formatPageValue(targetHalaman);
    const capaianKelasVal = details.isKelas7TahsinMode ? `${passedExams.length} Materi` : formatPageValue(capaianTargetPts);
    const targetSekolahDisplay = details.isKelas7TahsinMode ? 'Tahsin & Tajwid Dasar' : formatPageValue(targetSekolahHalaman);
    const capaianSekolahDisplay = details.isKelas7TahsinMode ? `${passedExams.length} Materi Tercapai` : formatPageValue(capaianTargetSekolah);
    // Selalu hitung ulang keterangan & kesungguhan dari capaian vs target aktual
    // agar nilai lama yang tersimpan di D1 tidak menimpa hasil perhitungan terbaru.
    const ketPtsVal = details.isKelas7TahsinMode
      ? (passedExams.length >= 2 ? 'Tercapai' : (passedExams.length === 1 ? 'Tercapai Sebagian' : 'Belum Tercapai'))
      : keteranganPts;
    const ketSekolahVal = details.isKelas7TahsinMode
      ? (passedExams.length >= 2 ? 'Tercapai' : (passedExams.length === 1 ? 'Tercapai Sebagian' : 'Belum Tercapai'))
      : keteranganSekolah;

    const sectionBData = [
      {
        label: `Target ${activeExamType}`,
        value: targetKelasDisplay,
        label2: `Capaian ${activeExamType}`,
        value2: (details.isKelas7TahsinMode || capaianTargetPts > 0) && ketPtsVal
          ? `${capaianKelasVal} (${ketPtsVal})`
          : capaianKelasVal,
      },
      {
        label: `Target Sekolah ${activeExamType}`,
        value: targetSekolahDisplay,
        label2: `Capaian Sekolah ${activeExamType}`,
        value2: capaianTargetSekolah > 0 && ketSekolahVal
          ? `${capaianSekolahDisplay} (${ketSekolahVal})`
          : capaianSekolahDisplay,
      },
      { label: 'Total Hafalan', value: `${totalHafalanJuz} Juz`, label2: 'Etika', value2: details.customData.etika || 'Baik' },
      { label: 'Kesungguhan', value: kesungguhan || '-', label2: '', value2: '' }
    ];

    const bRowHeight = 5.2;
    const labelX = margin + 4;
    const colonX = margin + 50;
    const valueX = colonX + 2;
    const label2X = margin + 98;
    const colon2X = margin + 138;
    const value2X = colon2X + 2;

    sectionBData.forEach((row, index) => {
      if (index % 2 === 0) doc.setFillColor(245, 245, 245);
      else doc.setFillColor(255, 255, 255);
      doc.rect(margin, yPos - 1, pageWidth - 2 * margin, bRowHeight, 'F');
      doc.rect(margin, yPos - 1, pageWidth - 2 * margin, bRowHeight, 'S');

      doc.line(margin + 95, yPos - 1, margin + 95, yPos - 1 + bRowHeight);

      if (row.label || row.value) {
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(row.label, labelX, yPos + 2.8);
        if (row.label) doc.text(':', colonX, yPos + 2.8);
        doc.setFont('helvetica', 'bold');
        doc.text(row.value, valueX, yPos + 2.8);
      }

      doc.setFontSize(8);
      if (row.label2) {
        doc.setFont('helvetica', 'normal');
        doc.text(row.label2, label2X, yPos + 2.8);
        doc.text(':', colon2X, yPos + 2.8);
        doc.setFont('helvetica', 'bold');
        const maxValue2Width = pageWidth - margin - value2X - 2;
        let value2Size = 8;
        while (value2Size > 6 && doc.getTextWidth(row.value2) > maxValue2Width) {
          value2Size -= 0.2;
          doc.setFontSize(value2Size);
        }
        doc.text(row.value2, value2X, yPos + 2.8);
      }

      yPos += bRowHeight;
    });

    yPos += 2;

    // Section C (Penilaian Aspek Tajwid)
    const isManyJuz = details.nilaiPerJuz.length > 7;
    const cHeaderHeight = isManyJuz ? 5.2 : 5.8;
    doc.rect(margin, yPos, pageWidth - 2 * margin, cHeaderHeight, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('C. Penilaian Aspek Tajwid', margin + 2, yPos + (isManyJuz ? 3.7 : 4.1));

    yPos += cHeaderHeight;

    const tajwidAssessments = (details.bestSessionWithTajwid?.tajwid?.assessments as any) || {};

    const makhrajHuruf = details.customData.makhraj_huruf || 
      tajwidAssessments.makhraj || 
      (details.makhrajScore && details.makhrajScore >= 25 ? 'Baik' : 'Cukup');
    const shifatulHuruf = details.customData.shifatul_huruf || 
      tajwidAssessments.sifat || 'Baik';
    const madHuruf = details.customData.mad_huruf || 
      tajwidAssessments.mad || 'Baik';
    const ghunnahHuruf = details.customData.ghunnah_huruf || 
      tajwidAssessments.ghunnah || tajwidAssessments.ikhfa || tajwidAssessments.idghom || 'Baik';
    const waqafHuruf = details.customData.waqaf_huruf || 
      tajwidAssessments.waqaf || 'Baik';

    // Nilai Ahkam Nun (Materi 2) untuk kelas 7 tahsin — ambil dari nilaiPerJuz[1]
    const nilaiNunRaw = details.isKelas7TahsinMode ? (details.nilaiPerJuz[1]?.nilai ?? 0) : 0;
    const ahkamNunPredikat = details.isKelas7TahsinMode
      ? (details.customData.ghunnah_huruf || (nilaiNunRaw >= 91 ? 'Istimewa' : nilaiNunRaw >= 75 ? 'Baik' : nilaiNunRaw >= 60 ? 'Cukup' : nilaiNunRaw > 0 ? 'Kurang' : 'Baik'))
      : ghunnahHuruf;

    // Catatan deskriptif aspek tajwid disinkronkan otomatis dengan predikat santri
    const catatanMakhraj = resolveTajwidCatatanWithSync('makhraj', String(makhrajHuruf), details.customData.catatan_makhraj, details.bestSessionWithTajwid?.catatan, details.isKelas7TahsinMode);
    const catatanShifatul = resolveTajwidCatatanWithSync('shifatul', String(shifatulHuruf), details.customData.catatan_shifatul, undefined, details.isKelas7TahsinMode);
    const catatanMad = resolveTajwidCatatanWithSync('mad', String(madHuruf), details.customData.catatan_mad, undefined, details.isKelas7TahsinMode);
    const catatanGhunnah = resolveTajwidCatatanWithSync('ghunnah', String(ahkamNunPredikat), details.customData.catatan_ghunnah, undefined, details.isKelas7TahsinMode);
    const catatanWaqaf = resolveTajwidCatatanWithSync('waqaf', String(waqafHuruf), details.customData.catatan_waqaf, undefined, details.isKelas7TahsinMode);

    const tableStartX = margin;
    const tableWidth = pageWidth - 2 * margin;
    const col1Width = tableWidth * 0.38;
    const col2Width = tableWidth * 0.62;

    const tajwidRowHeight = isManyJuz ? 4.3 : 4.8;
    const colonPosCol1 = tableStartX + 42;
    const colonCatatanPos = tableStartX + col1Width + 16;
    const catatanTextX = colonCatatanPos + 2;

    // Untuk kelas 7 tahsin: label dan nilai aspek C disesuaikan dengan materi Sesi A (4 aspek saja)
    const fiveClusters = details.isKelas7TahsinMode ? [
      {
        label: '1. Makhraj Huruf Al-Halq',
        value: String(makhrajHuruf),
        catatan: catatanMakhraj
      },
      {
        label: '2. Sifat Huruf Halq & Qolqolah',
        value: String(shifatulHuruf),
        catatan: catatanShifatul
      },
      {
        label: '3. Ahkamul Madd (Praktik Ayat)',
        value: String(madHuruf),
        catatan: catatanMad
      },
      {
        label: '4. Ahkam Nun Sukun & Tanwin',
        value: String(ahkamNunPredikat),
        catatan: catatanGhunnah
      },
    ] : [
      { label: '1. Makharijul Huruf', value: String(makhrajHuruf), catatan: catatanMakhraj },
      { label: '2. Sifatul Huruf & Qolqolah', value: String(shifatulHuruf), catatan: catatanShifatul },
      { label: '3. Ahkamul Madd wal Qashr', value: String(madHuruf), catatan: catatanMad },
      { label: '4. Ahkamul Huruf & Ghunnah', value: String(ghunnahHuruf), catatan: catatanGhunnah },
      { label: '5. Ahkamul Waqaf wal Ibtida\'', value: String(waqafHuruf), catatan: catatanWaqaf },
    ];

    fiveClusters.forEach((cluster, cIdx) => {
      if (cIdx % 2 === 0) doc.setFillColor(248, 250, 252);
      else doc.setFillColor(255, 255, 255);
      doc.rect(tableStartX, yPos, tableWidth, tajwidRowHeight, 'F');
      doc.rect(tableStartX, yPos, tableWidth, tajwidRowHeight, 'S');
      doc.line(tableStartX + col1Width, yPos, tableStartX + col1Width, yPos + tajwidRowHeight);

      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.text(cluster.label, tableStartX + 2.5, yPos + (tajwidRowHeight / 2) + 1.1);
      doc.text(':', colonPosCol1, yPos + (tajwidRowHeight / 2) + 1.1);
      doc.setFont('helvetica', 'bold');
      doc.text(cluster.value, colonPosCol1 + 2.5, yPos + (tajwidRowHeight / 2) + 1.1);

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.2);
      doc.text('Catatan', tableStartX + col1Width + 2.5, yPos + (tajwidRowHeight / 2) + 1.1);
      doc.text(':', colonCatatanPos, yPos + (tajwidRowHeight / 2) + 1.1);
      doc.setFont('helvetica', 'normal');
      const catLines = doc.splitTextToSize(cluster.catatan, col2Width - 22);
      doc.text(catLines[0] || '', catatanTextX, yPos + (tajwidRowHeight / 2) + 1.1);

      yPos += tajwidRowHeight;
    });

    // Row Gabungan: Absen Kehadiran & Peringkat (Sangat Hemat Ruang)
    const attendRowHeight = isManyJuz ? 4.6 : 5.0;
    doc.setFillColor(245, 245, 245);
    doc.rect(tableStartX, yPos, tableWidth, attendRowHeight, 'F');
    doc.rect(tableStartX, yPos, tableWidth, attendRowHeight, 'S');

    const alpa = details.customData.alpa !== undefined ? details.customData.alpa : 0;
    const izin = details.customData.izin !== undefined ? details.customData.izin : 0;
    const sakit = details.customData.sakit !== undefined ? details.customData.sakit : 0;
    const peringkat = details.customData.peringkat || '-';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.text('Absensi Kehadiran', tableStartX + 2.5, yPos + (attendRowHeight / 2) + 1.1);
    doc.text(':', tableStartX + 30, yPos + (attendRowHeight / 2) + 1.1);

    // Render Alpa, Izin, Sakit dengan jarak longgar agar tidak rapat
    const absenStartX = tableStartX + 33;
    doc.setFont('helvetica', 'normal');
    doc.text('Alpa:', absenStartX, yPos + (attendRowHeight / 2) + 1.1);
    doc.setFont('helvetica', 'bold');
    doc.text(alpa === 0 ? '-' : String(alpa), absenStartX + 10, yPos + (attendRowHeight / 2) + 1.1);

    doc.setFont('helvetica', 'normal');
    doc.text('Izin:', absenStartX + 22, yPos + (attendRowHeight / 2) + 1.1);
    doc.setFont('helvetica', 'bold');
    doc.text(izin === 0 ? '-' : String(izin), absenStartX + 32, yPos + (attendRowHeight / 2) + 1.1);

    doc.setFont('helvetica', 'normal');
    doc.text('Sakit:', absenStartX + 44, yPos + (attendRowHeight / 2) + 1.1);
    doc.setFont('helvetica', 'bold');
    doc.text(sakit === 0 ? '-' : String(sakit), absenStartX + 55, yPos + (attendRowHeight / 2) + 1.1);

    doc.line(tableStartX + 120, yPos, tableStartX + 120, yPos + attendRowHeight);
    doc.text('Peringkat :', tableStartX + 123, yPos + (attendRowHeight / 2) + 1.1);
    doc.setFont('helvetica', 'bold');
    doc.text(peringkat.toString(), tableStartX + 141, yPos + (attendRowHeight / 2) + 1.1);

    yPos += attendRowHeight;

    // Row Catatan Pembimbing Halaqah
    const catatanPembimbing = details.customData.catatan_pembimbing || settings?.catatan_umum_raport || 'Semoga tetap istiqomah dan semangat terus menghafal. Hasanakallah';
    doc.setFontSize(7.2);
    const pembimbingWrapped = doc.splitTextToSize(catatanPembimbing, tableWidth - 8);
    const pembimbingRowH = isManyJuz ? 7.2 : 8.0;

    doc.setFillColor(255, 255, 255);
    doc.rect(tableStartX, yPos, tableWidth, pembimbingRowH, 'F');
    doc.rect(tableStartX, yPos, tableWidth, pembimbingRowH, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.text('Catatan Pembimbing Halaqah :', tableStartX + 2.5, yPos + 3.2);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.2);
    doc.text(pembimbingWrapped.slice(0, 2), tableStartX + 2.5, yPos + 6.2);

    yPos += pembimbingRowH + (isManyJuz ? 5 : 8);

    // Area Tanda Tangan (2 Tingkat: Baris 1 Orangtua & Pembimbing, Baris 2 Kepala Sekolah/Ma'had)
    let guruNiy = '';
    if (student.guruHalaqah) {
      const cleanGuru = student.guruHalaqah.replace(/^(ustadz|ustadzah|ust|uzt)\.?\s+/gi, '').toLowerCase().trim();
      const matchedStaff = authorizedStaffList.find(s => (s.name || '').toLowerCase().trim() === cleanGuru);
      if (matchedStaff && matchedStaff.niy) {
        guruNiy = matchedStaff.niy;
      }
    }

    let dateStr = '-';
    let rawDateStr = details.customData.tanggal_raport || settings?.tanggal_raport_default;
    if (rawDateStr) {
      const customDate = new Date(rawDateStr);
      if (!isNaN(customDate.getTime())) {
        dateStr = customDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      }
    } else {
      dateStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    const tempatRaport = details.customData.tempat_raport || settings?.tempat_raport_default || 'Pangkal Pinang';

    let kepsekName = settings?.kepala_sekolah;
    let kepsekId = settings?.niy_kepala_sekolah;

    // Fallback hardcode per lembaga jika settings kosong
    if (!kepsekName) {
      if (lembagaFilter === 'SDITA') {
        kepsekName = 'Subrian Muji Putra, S.Pd';
      } else if (lembagaFilter === 'SMPITA') {
        kepsekName = 'Meditoma, S.Pd.';
      } else if (lembagaFilter === 'SMAITA') {
        kepsekName = 'Delly Arhadath, S.Pd';
      } else {
        kepsekName = "Kepala Ma'had";
      }
    }

    // NIY fallback per lembaga — dipakai jika settings tidak mengisi NIY
    if (!kepsekId) {
      if (lembagaFilter === 'SDITA') {
        kepsekId = '19850615 201001 1 001';
      } else if (lembagaFilter === 'SMPITA') {
        kepsekId = '199405220720181024';
      } else if (lembagaFilter === 'SMAITA') {
        kepsekId = '19750823 199803 1 003';
      }
    }

    // Kepsek MTA tidak perlu NIY
    if (isMTA) kepsekId = undefined;

    const leftCenter = margin + 25;
    const rightCenter = pageWidth - margin - 28;
    const centerCenter = pageWidth / 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    // Baris 1: Orangtua / Wali (kiri) & Pembimbing Halaqah (kanan)
    doc.text('Mengetahui', leftCenter, yPos, { align: 'center' });
    doc.text('Orangtua/Wali,', leftCenter, yPos + 3.2, { align: 'center' });

    doc.text(`${tempatRaport}, ${dateStr}`, rightCenter, yPos, { align: 'center' });
    doc.text('Pembimbing Halaqah,', rightCenter, yPos + 3.2, { align: 'center' });

    const signGap1 = isManyJuz ? 11 : 14;
    yPos += signGap1;

    doc.line(leftCenter - 22, yPos, leftCenter + 22, yPos);
    doc.line(rightCenter - 25, yPos, rightCenter + 25, yPos);

    yPos += 3.2;
    doc.setFont('helvetica', 'bold');
    doc.text(student.guruHalaqah || 'Pembimbing Halaqah', rightCenter, yPos, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    if (guruNiy) {
      doc.text(`NIY. ${guruNiy}`, rightCenter, yPos + 2.8, { align: 'center' });
    }

    // Baris 2: Kepala Sekolah / Kepala Ma'had (di tengah)
    const signGap2 = isManyJuz ? 10 : 13;
    yPos += signGap2;
    doc.setFontSize(8);
    doc.text('Mengetahui', centerCenter, yPos, { align: 'center' });
    const kepsekTitle = isMTA ? "Kepala Ma'had," : "Kepala Sekolah,";
    doc.text(kepsekTitle, centerCenter, yPos + 3.2, { align: 'center' });

    const signGap3 = isManyJuz ? 12 : 15;
    yPos += signGap3;
    doc.line(centerCenter - 28, yPos, centerCenter + 28, yPos);

    yPos += 3.2;
    doc.setFont('helvetica', 'bold');
    doc.text(kepsekName, centerCenter, yPos, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    if (kepsekId) {
      doc.text(`NIY. ${kepsekId}`, centerCenter, yPos + 2.8, { align: 'center' });
    }
  }, [getStudentRaportDetails, savedRaportData, raportSettings, lembagaFilter, examType, semester, tahunAjaran, kkmValue, authorizedStaffList]);

  // Download PDF Action
  const handleDownloadPDF = async (
    student: Student,
    overrideExamType?: string,
    overrideSemester?: string,
    overrideTahunAjaran?: string
  ) => {
    try {
      const activeExamType = overrideExamType || examType;
      const activeSemester = overrideSemester || semester;
      const activeTahunAjaran = overrideTahunAjaran || tahunAjaran;

      const isMTA = student.kelas.toUpperCase().includes('MTA');
      const paperFormat = isMTA ? [215, 330] : 'a4';

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: paperFormat
      });

      await drawPDFTemplate(doc, student, activeExamType, activeSemester, activeTahunAjaran);
      const filename = `Raport_${student.nama.replace(/\s+/g, '_')}_${activeExamType.replace(/\s+/g, '_')}_${activeTahunAjaran.replace('/', '-')}.pdf`;
      doc.save(filename);
      toast({
        title: 'PDF Terunduh',
        description: `Raport untuk ${student.nama} berhasil diunduh.`,
        variant: 'success'
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Cetak PDF',
        description: 'Terjadi kesalahan saat membuat berkas PDF.',
        variant: 'destructive'
      });
    }
  };

  // Bulk Download Action
  const handleBulkDownload = async () => {
    const listToDownload = filteredStudents.filter(s => selectedStudentIds.has(s.id));
    const targetList = listToDownload.length > 0 ? listToDownload : filteredStudents;

    if (targetList.length === 0) {
      toast({
        title: 'Daftar Kosong',
        description: 'Tidak ada data santri yang difilter untuk dicetak.',
        variant: 'destructive'
      });
      return;
    }

    const confirmMsg = listToDownload.length > 0
      ? `Unduh PDF raport untuk ${listToDownload.length} santri terpilih?`
      : `Unduh PDF raport untuk seluruh (${filteredStudents.length}) santri di kelas ini?`;

    const lanjut = await confirm({
      title: confirmMsg,
      confirmLabel: 'Unduh',
      tone: 'primary',
    });
    if (!lanjut) return;

    toast({
      title: 'Proses Cetak Masal',
      description: `Mulai membuat PDF untuk ${targetList.length} santri. Silakan tunggu...`,
      variant: 'default'
    });

    try {
      for (const student of targetList) {
        const isMTA = student.kelas.toUpperCase().includes('MTA');
        const paperFormat = isMTA ? [215, 330] : 'a4';

        const doc = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: paperFormat
        });

        await drawPDFTemplate(doc, student);
        const filename = `Raport_${student.nama.replace(/\s+/g, '_')}_${examType.replace(/\s+/g, '_')}_${tahunAjaran.replace('/', '-')}.pdf`;
        doc.save(filename);
        await new Promise(r => setTimeout(r, 450));
      }

      toast({
        title: 'Cetak Masal Selesai',
        description: 'Seluruh berkas PDF berhasil diunduh.',
        variant: 'success'
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Cetak Masal',
        description: 'Terjadi gangguan saat mengunduh raport masal.',
        variant: 'destructive'
      });
    }
  };

  // Save Settings Action
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetLembaga = settingsForm.selectedLembaga;
    const payload = { ...settingsForm };
    delete (payload as any).selectedLembaga;

    try {
      const token = await currentUser?.getIdToken(/* forceRefresh */ true).catch(() => null);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (!token) {
        throw new Error('Sesi login tidak aktif. Silakan refresh halaman atau login ulang, lalu simpan kembali.');
      }

      await fetch(`https://sipaksa.azaseradigital.workers.dev/api/raport/settings/${targetLembaga}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload)
      }).catch(err => console.warn('Worker raport settings PUT failed:', err));

      toast({
        title: 'Pengaturan Disimpan',
        description: `Pengaturan default untuk lembaga ${targetLembaga} berhasil diperbarui.`,
        variant: 'success'
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal Menyimpan',
        description: 'Kesalahan saat menyimpan pengaturan ke database.',
        variant: 'destructive'
      });
    }
  };

  // Toggle Bulk Selection Checkbox
  const handleToggleSelectStudent = (studentId: string) => {
    setSelectedStudentIds(prev => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
      }
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (selectedStudentIds.size === filteredStudents.length) {
      setSelectedStudentIds(new Set());
    } else {
      setSelectedStudentIds(new Set(filteredStudents.map(s => s.id)));
    }
  };

  // Calculations for Grid display
  const studentRows = useMemo(() => {
    return filteredStudents.map(student => {
      const details = getStudentRaportDetails(student);
      return {
        student,
        details,
        rataRata: details.nilaiRataRata,
        predikat: details.predikat,
        juzCount: details.nilaiPerJuz.length
      };
    });
  }, [filteredStudents, getStudentRaportDetails]);

  // Statistics summaries
  const stats = useMemo(() => {
    const total = studentRows.length;
    if (total === 0) return { total: 0, average: 0, passed: 0, failed: 0 };
    const validScores = studentRows.map(r => r.rataRata).filter(s => s > 0);
    const average = validScores.length > 0 ? parseFloat((validScores.reduce((a, b) => a + b, 0) / validScores.length).toFixed(2)) : 0;
    const passed = studentRows.filter(r => r.rataRata >= kkmValue).length;
    const failed = studentRows.filter(r => r.rataRata > 0 && r.rataRata < kkmValue).length;

    return { total, average, passed, failed };
  }, [studentRows, kkmValue]);

  return (
    <div className="flex flex-col gap-3 p-3 md:p-4 min-h-screen bg-slate-50 dark:bg-muted/50 raport-page-container">
      <style>{`
        .raport-page-container input::placeholder,
        .raport-page-container textarea::placeholder {
          color: #94a3b8 !important;
          opacity: 0.55 !important;
          font-weight: 400 !important;
        }
        .raport-page-container input::-webkit-input-placeholder,
        .raport-page-container textarea::-webkit-input-placeholder {
          color: #94a3b8 !important;
          opacity: 0.55 !important;
          font-weight: 400 !important;
        }
        .raport-page-container input::-moz-placeholder,
        .raport-page-container textarea::-moz-placeholder {
          color: #94a3b8 !important;
          opacity: 0.55 !important;
          font-weight: 400 !important;
        }
        .raport-page-container input:-ms-input-placeholder,
        .raport-page-container textarea:-ms-input-placeholder {
          color: #94a3b8 !important;
          opacity: 0.55 !important;
          font-weight: 400 !important;
        }
      `}</style>
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 px-1">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <FileCheck className="w-5 h-5 md:w-6 md:h-6 text-indigo-700 dark:text-indigo-400 animate-pulse" />
            Raport Tahfizh Al-Qur'an
          </h1>
          <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-medium">
            Penilaian semester &amp; cetak raport masal santri (SDITA, SMPITA, SMAITA, MTA).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto shrink-0">
          <Button 
            variant="outline" 
            onClick={() => window.location.href = '/raport-diniyah'}
            className="rounded-lg h-8 px-3 border-emerald-300 dark:border-emerald-800 hover:border-emerald-400 text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 font-bold flex items-center gap-1.5 shadow-sm text-[10px] md:text-xs transition-all duration-150"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> Raport Diniyah
          </Button>
          <Button 
            variant="outline" 
            onClick={handleGenerateFromUjian} 
            disabled={filteredStudents.length === 0}
            className="rounded-lg h-8 px-3 border-slate-200 dark:border-border hover:border-slate-300 text-slate-700 dark:text-slate-200 bg-white dark:bg-card font-bold flex items-center gap-1.5 shadow-sm text-[10px] md:text-xs transition-all duration-150"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" /> Generate Ujian
          </Button>
          <Button 
            variant="default" 
            onClick={handleBulkDownload} 
            disabled={studentRows.length === 0}
            className="rounded-lg h-8 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-sm text-[10px] md:text-xs transition-all duration-150"
          >
            <Download className="w-3.5 h-3.5" /> Cetak PDF ({selectedStudentIds.size > 0 ? `${selectedStudentIds.size} Santri` : 'Semua'})
          </Button>
        </div>
      </div>

      {/* Filter Grid */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-2 bg-white dark:bg-card p-2 md:p-2.5 rounded-xl border border-slate-100 dark:border-border shadow-sm">
        <div className="flex flex-col gap-1">
          <Label className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wide uppercase px-0.5">Jenis Ujian</Label>
          <Select value={examType} onValueChange={(val: any) => setExamType(val)}>
            <SelectTrigger className="h-8 rounded-lg border-slate-200 dark:border-border text-xs font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PTS 1">PTS 1</SelectItem>
              <SelectItem value="PAS 1">PAS 1</SelectItem>
              <SelectItem value="PTS 2">PTS 2</SelectItem>
              <SelectItem value="PAS 2">PAS 2</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wide uppercase px-0.5">Tahun Ajaran</Label>
          <Select value={tahunAjaran} onValueChange={setTahunAjaran}>
            <SelectTrigger className="h-8 rounded-lg border-slate-200 dark:border-border text-xs font-semibold">
              <SelectValue placeholder="Memuat..." />
            </SelectTrigger>
            <SelectContent>
              {uniqueYears.map(y => (
                <SelectItem key={y} value={y}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wide uppercase px-0.5">Lembaga</Label>
          <Select value={lembagaFilter} onValueChange={(val: any) => setLembagaFilter(val)}>
            <SelectTrigger className="h-8 rounded-lg border-slate-200 dark:border-border text-xs font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SDITA">SDITA</SelectItem>
              <SelectItem value="SMPITA">SMPITA</SelectItem>
              <SelectItem value="SMAITA">SMAITA</SelectItem>
              <SelectItem value="MTA">MTA</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wide uppercase px-0.5">Guru Halaqah</Label>
          <Popover
            open={guruPopoverOpen}
            onOpenChange={(open) => {
              setGuruPopoverOpen(open);
              if (!open) setGuruSearch('');
            }}
          >
            <PopoverTrigger asChild>
              <button
                type="button"
                role="combobox"
                aria-expanded={guruPopoverOpen}
                className="flex h-8 w-full items-center justify-between rounded-lg border border-slate-200 dark:border-border bg-background px-3 py-2 text-xs font-semibold ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="truncate text-left">
                  {guruFilter === 'all' ? 'Semua Guru' : guruFilter}
                </span>
                <ChevronDown className="h-4 w-4 opacity-50 shrink-0 ml-1" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[240px] p-0" align="start">
              <div className="flex items-center border-b border-slate-100 dark:border-border px-2.5 py-1.5 gap-1.5">
                <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                <Input
                  placeholder="Cari nama guru..."
                  value={guruSearch}
                  onChange={(e) => setGuruSearch(e.target.value)}
                  className="h-7 border-0 p-0 text-xs focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none"
                  autoFocus
                />
                {guruSearch && (
                  <button
                    type="button"
                    onClick={() => setGuruSearch('')}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-600 p-0.5 rounded"
                    aria-label="Hapus pencarian guru"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="max-h-64 overflow-y-auto p-1">
                {(!guruSearch.trim() || 'semua guru'.includes(guruSearch.trim().toLowerCase())) && (
                  <button
                    type="button"
                    onClick={() => {
                      setGuruFilter('all');
                      setGuruPopoverOpen(false);
                      setGuruSearch('');
                    }}
                    className={`relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-7 pr-2 text-xs outline-none hover:bg-slate-100 dark:hover:bg-muted ${
                      guruFilter === 'all' ? 'bg-slate-100 dark:bg-muted font-semibold text-slate-900 dark:text-slate-50' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
                      {guruFilter === 'all' && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="truncate">Semua Guru</span>
                  </button>
                )}
                {(() => {
                  const q = guruSearch.trim().toLowerCase();
                  const matched = q
                    ? uniqueTeachers.filter((g) => g.toLowerCase().includes(q))
                    : uniqueTeachers;
                  if (matched.length === 0) {
                    return (
                      <div className="py-4 text-center text-xs text-slate-600 dark:text-slate-300">
                        Guru tidak ditemukan
                      </div>
                    );
                  }
                  return matched.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        setGuruFilter(g);
                        setGuruPopoverOpen(false);
                        setGuruSearch('');
                      }}
                      className={`relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-7 pr-2 text-xs outline-none hover:bg-slate-100 dark:hover:bg-muted text-left ${
                        guruFilter === g ? 'bg-slate-100 dark:bg-muted font-semibold text-slate-900 dark:text-slate-50' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
                        {guruFilter === g && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span className="truncate">{g}</span>
                    </button>
                  ));
                })()}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wide uppercase px-0.5">Kelas</Label>
          <Select value={kelasFilter} onValueChange={setKelasFilter}>
            <SelectTrigger className="h-8 rounded-lg border-slate-200 dark:border-border text-xs font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kelas</SelectItem>
              {uniqueClasses.map(c => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
          <Label className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wide uppercase px-0.5">Cari Santri</Label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <Input 
              placeholder="Ketik nama..." 
              value={searchQuery} 
              onChange={e => setSearchQuery(e.target.value)} 
              className="h-8 pl-8 rounded-lg border-slate-200 dark:border-border text-xs" 
            />
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-border gap-1 overflow-x-auto no-scrollbar">
        <button 
          onClick={() => setActiveTab('daftar')}
          className={`px-4 py-2 text-xs md:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 rounded-t-lg whitespace-nowrap ${activeTab === 'daftar' ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400 bg-white dark:bg-card' : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-600'}`}
        >
          <ClipboardList className="w-3.5 h-3.5 md:w-4 md:h-4" /> Daftar &amp; Cetak
        </button>
        <button 
          onClick={() => setActiveTab('massal')}
          className={`px-4 py-2 text-xs md:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 rounded-t-lg whitespace-nowrap ${activeTab === 'massal' ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400 bg-white dark:bg-card' : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-600'}`}
        >
          <LayoutGrid className="w-3.5 h-3.5 md:w-4 md:h-4" /> Input Massal
        </button>
        {isAdminOrSuperAdmin && (
          <button 
            onClick={() => setActiveTab('pengaturan')}
            className={`px-4 py-2 text-xs md:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 rounded-t-lg whitespace-nowrap ${activeTab === 'pengaturan' ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400 bg-white dark:bg-card' : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-600'}`}
          >
            <Settings className="w-3.5 h-3.5 md:w-4 md:h-4" /> Pengaturan
          </button>
        )}
      </div>

      {/* Summary Cards (Only visible in Daftar/Massal views) */}
      {activeTab !== 'pengaturan' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 animate-fadeIn">
          <div className="bg-white dark:bg-card p-2.5 rounded-xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-2.5">
            <div className="p-1.5 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 rounded-lg">
              <User className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Total Santri</span>
              <span className="text-sm md:text-base font-black text-slate-800 dark:text-slate-100 leading-tight">{stats.total}</span>
            </div>
          </div>
          <div className="bg-white dark:bg-card p-2.5 rounded-xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-2.5">
            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 rounded-lg">
              <Trophy className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Rata-rata Kelas</span>
              <span className="text-sm md:text-base font-black text-emerald-700 dark:text-emerald-400 leading-tight">{stats.average || '-'}</span>
            </div>
          </div>
          <div className="bg-white dark:bg-card p-2.5 rounded-xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-2.5">
            <div className="p-1.5 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Lulus KKM (≥{kkmValue})</span>
              <span className="text-sm md:text-base font-black text-blue-700 dark:text-blue-400 leading-tight">{stats.passed}</span>
            </div>
          </div>
          <div className="bg-white dark:bg-card p-2.5 rounded-xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-2.5">
            <div className="p-1.5 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 rounded-lg">
              <XCircle className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] md:text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Belum Lulus</span>
              <span className="text-sm md:text-base font-black text-rose-700 dark:text-rose-400 leading-tight">{stats.failed}</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Daftar & Cetak */}
      {activeTab === 'daftar' && (
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-100 dark:border-border shadow-sm overflow-hidden animate-fadeIn">
          <div className="p-3 md:p-4 border-b border-slate-100 dark:border-border bg-slate-50/50 dark:bg-muted/50 flex justify-between items-center flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <h3 className="text-sm md:text-base font-extrabold text-slate-700 dark:text-slate-200">Daftar Hasil Raport Santri</h3>
              <div className="flex bg-slate-100 dark:bg-muted p-0.5 rounded-lg border border-slate-200 dark:border-border">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setViewMode('grid')}
                  className={`rounded-lg h-7 px-2.5 text-[10px] font-bold ${viewMode === 'grid' ? 'bg-white dark:bg-card shadow-sm text-slate-800 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300 hover:text-slate-800'}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 mr-1" /> Grid
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setViewMode('table')}
                  className={`rounded-lg h-7 px-2.5 text-[10px] font-bold ${viewMode === 'table' ? 'bg-white dark:bg-card shadow-sm text-slate-800 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300 hover:text-slate-800'}`}
                >
                  <FileText className="w-3.5 h-3.5 mr-1" /> Tabel
                </Button>
              </div>
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-300 font-bold bg-white dark:bg-card px-3 py-1.5 rounded-xl border border-slate-100 dark:border-border">
              KKM Lembaga: <b className="text-indigo-700 dark:text-indigo-400 font-black">{kkmValue}</b>
            </span>
          </div>

          {studentLoading || loadingData ? (
            <div className="p-10 flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-700 dark:text-indigo-400" />
              <span className="text-sm font-bold">Memuat data raport...</span>
            </div>
          ) : studentRows.length === 0 ? (
            <div className="p-10 text-center text-slate-600 dark:text-slate-300 text-sm font-bold">
              Tidak ada data santri yang cocok dengan filter aktif.
            </div>
          ) : (
            viewMode === 'grid' ? (
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
                {studentRows.map((row, index) => {
                  const historyList = getStudentRaportHistory(row.student.id);
                  const completenessCount = historyList.length;
                  const completenessPercent = (completenessCount / 4) * 100;
                  
                  return (
                    <div 
                      key={row.student.id} 
                      className={`bg-white dark:bg-card rounded-3xl border ${selectedStudentIds.has(row.student.id) ? 'border-indigo-400 shadow-md ring-2 ring-indigo-50' : 'border-slate-100 dark:border-border hover:border-indigo-100 hover:shadow-xl hover:-translate-y-1'} transition-all duration-300 p-5 flex flex-col gap-4 relative overflow-hidden group shadow-sm`}
                    >
                      {/* Ribbon for KKM pass */}
                      {row.rataRata >= kkmValue && (
                        <div className="absolute top-0 right-0 w-16 h-16 overflow-hidden pointer-events-none z-0">
                          <div className="absolute top-3 -right-5 w-24 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-[8px] font-black text-center py-1 rotate-45 border border-indigo-200/20 dark:border-indigo-800 uppercase tracking-wider">
                            Lulus KKM
                          </div>
                        </div>
                      )}

                      {/* Header: Student Initials Avatar & Meta */}
                      <div className="flex items-center gap-3 relative z-10">
                        <div className="flex items-center justify-center shrink-0 pr-1">
                          <input 
                            type="checkbox" 
                            checked={selectedStudentIds.has(row.student.id)}
                            onChange={() => handleToggleSelectStudent(row.student.id)}
                            className="w-5 h-5 rounded border-slate-300 dark:border-border text-indigo-700 dark:text-indigo-400 focus:ring-indigo-500 cursor-pointer transition-colors"
                          />
                        </div>
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 font-black text-lg flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-800 uppercase shadow-sm">
                          {row.student.nama.substring(0, 2)}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm truncate pr-6 group-hover:text-indigo-600 transition-colors">
                            {row.student.nama}
                          </h4>
                          <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold font-mono mt-0.5">
                            NISN: {row.student.nisn || '-'}
                          </span>
                        </div>
                      </div>

                      {/* Badge info */}
                      <div className="flex flex-wrap gap-1.5">
                        <span className="px-2.5 py-1 bg-slate-50 dark:bg-muted/50 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-border rounded-lg text-xs font-bold">
                          Kelas {row.student.kelas}
                        </span>
                        {row.rataRata > 0 && (
                          <>
                            <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-800 rounded-lg text-xs font-black">
                              Rerata: {row.rataRata}
                            </span>
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                              row.predikat === 'Sangat Baik' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-800' :
                              row.predikat === 'Baik' ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-800' :
                              row.predikat === 'Cukup' ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-100 dark:border-amber-800' :
                              'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border-rose-100 dark:border-rose-800'
                            }`}>
                              Predikat: {row.predikat}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Progress Kelengkapan Raport */}
                      <div className="flex flex-col gap-1.5 bg-slate-50/50 dark:bg-muted/50 p-3 rounded-2xl border border-slate-100/50 dark:border-border">
                        <div className="flex justify-between items-center text-xs font-bold text-slate-600 dark:text-slate-300">
                          <span>Kelengkapan Rapor ({tahunAjaran})</span>
                          <span className="text-indigo-700 dark:text-indigo-400 font-extrabold">{completenessCount}/4 Periode</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-muted h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-indigo-600 h-full rounded-full transition-all duration-500" 
                            style={{ width: `${completenessPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Riwayat Raport / Action */}
                      <div className="flex flex-col gap-2 flex-1 justify-end">
                        <div className="flex flex-col gap-1.5">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Riwayat Periode</span>
                          {historyList.length === 0 ? (
                            <span className="text-xs text-slate-600 dark:text-slate-300 italic">Belum ada penilaian tersimpan.</span>
                          ) : (
                            <div className="flex flex-col gap-1.5">
                              {historyList.map(hist => {
                                const isCurrent = hist.examType === examType;
                                return (
                                  <div 
                                    key={hist.key} 
                                    className={`flex justify-between items-center text-xs p-2 rounded-xl border transition-all ${
                                      isCurrent 
                                        ? 'bg-indigo-50/30 dark:bg-indigo-950/30 border-indigo-100/60 dark:border-indigo-800 font-bold' 
                                        : 'bg-white dark:bg-card border-slate-100/60 dark:border-border'
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <span className={isCurrent ? 'text-indigo-700 dark:text-indigo-400 font-extrabold' : 'text-slate-600 dark:text-slate-300'}>
                                        {hist.examType}
                                      </span>
                                      {hist.data.keterangan_sekolah_pts && (
                                        <span className={`px-1.5 py-0.5 text-[8px] rounded-md font-black uppercase ${
                                          hist.data.keterangan_sekolah_pts === 'Tercapai' || hist.data.keterangan_sekolah_pts === 'Terlampaui'
                                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-100/50 dark:border-emerald-800'
                                            : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-100/50 dark:border-rose-800'
                                        }`}>
                                          {hist.data.keterangan_sekolah_pts}
                                        </span>
                                      )}
                                    </div>
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDownloadPDF(row.student, hist.examType, hist.semester, hist.tahunAjaran);
                                      }}
                                      className="w-7 h-7 rounded-lg text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </Button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-border mt-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => handleOpenEdit(row.student)}
                            className="rounded-xl h-9 border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted/50 flex items-center gap-1 font-bold flex-1 shadow-sm"
                          >
                            <Edit className="w-3.5 h-3.5" /> Detail &amp; Edit
                          </Button>
                          <Button 
                            variant="default" 
                            size="sm" 
                            disabled={row.rataRata === 0}
                            onClick={() => handleDownloadPDF(row.student)}
                            className="rounded-xl h-9 bg-indigo-600 text-white hover:bg-indigo-700 font-bold flex items-center gap-1 shadow-sm px-3 shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" /> Cetak
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-border text-xs font-black text-slate-600 dark:text-slate-300 uppercase bg-slate-50/20 dark:bg-muted/50">
                      <th className="py-4 px-6 text-center w-12">
                        <input 
                          type="checkbox" 
                          checked={selectedStudentIds.size === filteredStudents.length && filteredStudents.length > 0}
                          onChange={handleToggleSelectAll}
                          className="w-4 h-4 rounded border-slate-300 dark:border-border text-indigo-700 dark:text-indigo-400 focus:ring-indigo-500"
                        />
                      </th>
                      <th className="py-4 px-6 text-center w-12">No</th>
                      <th className="py-4 px-6">Nama Lengkap</th>
                      <th className="py-4 px-6">NISN</th>
                      <th className="py-4 px-6 text-center">Kelas</th>
                      <th className="py-4 px-6 text-center">Target Juz</th>
                      <th className="py-4 px-6 text-center">Nilai Rerata</th>
                      <th className="py-4 px-6 text-center">Predikat</th>
                      <th className="py-4 px-6 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-border">
                    {studentRows.map((row, index) => (
                      <tr key={row.student.id} className="hover:bg-slate-50/60 dark:hover:bg-muted/50 transition-all duration-150 text-sm">
                        <td className="py-3.5 px-6 text-center">
                          <input 
                            type="checkbox" 
                            checked={selectedStudentIds.has(row.student.id)}
                            onChange={() => handleToggleSelectStudent(row.student.id)}
                            className="w-4 h-4 rounded border-slate-300 dark:border-border text-indigo-700 dark:text-indigo-400 focus:ring-indigo-500"
                          />
                        </td>
                        <td className="py-3.5 px-6 text-center text-slate-600 dark:text-slate-300 font-bold">{index + 1}</td>
                        <td className="py-3.5 px-6 font-extrabold text-slate-800 dark:text-slate-100">{row.student.nama}</td>
                        <td className="py-3.5 px-6 text-slate-600 dark:text-slate-300 font-mono text-xs">{row.student.nisn || '-'}</td>
                        <td className="py-3.5 px-6 text-center"><span className="px-2.5 py-1 bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold">{row.student.kelas}</span></td>
                        <td className="py-3.5 px-6 text-center font-bold text-slate-600 dark:text-slate-300">{row.juzCount} Juz</td>
                        <td className={`py-3.5 px-6 text-center font-black ${row.rataRata >= kkmValue ? 'text-indigo-700 dark:text-indigo-400' : (row.rataRata > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300')}`}>
                          {row.rataRata || '-'}
                        </td>
                        <td className="py-3.5 px-6 text-center">
                          {row.rataRata > 0 ? (
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${
                              row.predikat === 'Sangat Baik' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400' :
                              row.predikat === 'Baik' ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400' :
                              row.predikat === 'Cukup' ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400' :
                              'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400'
                            }`}>
                              {row.predikat}
                            </span>
                          ) : '-'}
                        </td>
                        <td className="py-3.5 px-6 text-right flex justify-end gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => handleOpenEdit(row.student)}
                            className="rounded-xl h-9 border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted flex items-center gap-1.5 font-bold"
                          >
                            <Edit className="w-3.5 h-3.5" /> Detail &amp; Edit
                          </Button>
                          <Button 
                            variant="default" 
                            size="sm" 
                            disabled={row.rataRata === 0}
                            onClick={() => handleDownloadPDF(row.student)}
                            className="rounded-xl h-9 bg-indigo-600 text-white hover:bg-indigo-700 font-bold flex items-center gap-1.5 shadow-sm"
                          >
                            <Download className="w-3.5 h-3.5" /> Cetak
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      )}

      {/* Tab: Input Massal */}
      {activeTab === 'massal' && (
        <div className="bg-white dark:bg-card rounded-3xl border border-slate-100 dark:border-border shadow-sm overflow-hidden animate-fadeIn flex flex-col">
          <div className="p-5 border-b border-slate-100 dark:border-border bg-slate-50/50 dark:bg-muted/50 flex justify-between items-center">
            <div>
              <h3 className="font-extrabold text-slate-700 dark:text-slate-200">Input Penilaian &amp; Capaian Santri Massal</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Input Anda akan otomatis tersimpan langsung ke database setiap memindahkan kursor (Auto-save).</p>
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-300 font-bold bg-white dark:bg-card px-3 py-1.5 rounded-xl border border-slate-100 dark:border-border flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Koneksi Realtime Database Aktif
            </span>
          </div>

          {studentLoading || loadingData ? (
            <div className="p-10 flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-700 dark:text-indigo-400" />
              <span className="text-sm font-bold">Memuat tabel input massal...</span>
            </div>
          ) : studentRows.length === 0 ? (
            <div className="p-10 text-center text-slate-600 dark:text-slate-300 text-sm font-bold">
              Tidak ada data santri untuk filter aktif.
            </div>
          ) : (
            <div className="overflow-auto max-h-[70vh] border border-slate-100 dark:border-border rounded-b-2xl">
              <table className="w-full text-left border-collapse min-w-[2800px] table-fixed">
                <thead>
                  {/* Category Headers */}
                  <tr className="border-b border-slate-200 dark:border-border text-xs font-black text-slate-600 dark:text-slate-300 uppercase bg-slate-100 dark:bg-muted h-10">
                    <th className="sticky left-0 top-0 bg-slate-200 dark:bg-muted z-30 text-center w-[50px] shadow-[2px_0_5px_rgba(0,0,0,0.05)] border-r text-slate-700 dark:text-slate-200" rowSpan={2}>No</th>
                    <th className="sticky left-[50px] top-0 bg-slate-200 dark:bg-muted z-30 w-[180px] shadow-[2px_0_5px_rgba(0,0,0,0.05)] border-r text-slate-700 dark:text-slate-200 px-3" rowSpan={2}>
                      <div className="flex items-center gap-2">
                        <input 
                          type="checkbox" 
                          checked={selectedStudentIds.size === filteredStudents.length && filteredStudents.length > 0}
                          onChange={handleToggleSelectAll}
                          className="w-4 h-4 rounded border-slate-300 dark:border-border text-indigo-700 dark:text-indigo-400 focus:ring-indigo-500 cursor-pointer shrink-0"
                          title="Pilih Semua"
                        />
                        <span>Nama Santri</span>
                      </div>
                    </th>
                    <th className="sticky left-[230px] top-0 bg-slate-200 dark:bg-muted z-30 w-[100px] shadow-[2px_0_5px_rgba(0,0,0,0.05)] border-r text-slate-700 dark:text-slate-200" rowSpan={2}>NIS/NISN</th>
                    <th className="sticky left-[330px] top-0 bg-slate-200 dark:bg-muted z-30 w-[70px] border-r-2 border-r-slate-400 shadow-[3px_0_6px_rgba(0,0,0,0.08)] text-slate-700 dark:text-slate-200" rowSpan={2}>Kelas</th>
                    
                    <th className="sticky top-0 text-center bg-slate-100 dark:bg-muted border-r w-[420px] z-20" colSpan={3}>Target &amp; Capaian Kelas</th>
                    <th className="sticky top-0 text-center bg-slate-200 dark:bg-muted border-r w-[420px] z-20" colSpan={3}>Target &amp; Capaian Sekolah</th>
                    
                    <th className="sticky top-0 text-center w-[90px] border-r z-20 bg-slate-100 dark:bg-muted" rowSpan={2}>Peringkat</th>
                    <th className="sticky top-0 text-center bg-indigo-100 dark:bg-indigo-950/40 w-[1370px] z-20" colSpan={10}>Penilaian &amp; Data Tambahan (Aspek B &amp; C)</th>
                  </tr>
                  
                  {/* Detailed Headers */}
                  <tr className="border-b border-slate-200 dark:border-border text-2xs font-bold text-slate-600 dark:text-slate-300 uppercase bg-slate-50 dark:bg-muted/50">
                    {/* Target Kelas columns */}
                    <th className="sticky top-10 w-[100px] text-center border-r bg-slate-50 dark:bg-muted/50 z-20">Target (Hal)</th>
                    <th className="sticky top-10 w-[140px] text-center border-r bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 z-20">Capaian (Hal)</th>
                    <th className="sticky top-10 w-[180px] text-center border-r bg-slate-50 dark:bg-muted/50 z-20">Keterangan</th>

                    {/* Target Sekolah columns */}
                    <th className="sticky top-10 w-[100px] text-center border-r bg-slate-100 dark:bg-muted z-20">Target (Hal)</th>
                    <th className="sticky top-10 w-[140px] text-center border-r bg-slate-100 dark:bg-muted z-20">Capaian (Hal)</th>
                    <th className="sticky top-10 w-[180px] text-center border-r bg-slate-100 dark:bg-muted z-20">Keterangan</th>

                    {/* Optional/Grade Columns */}
                    <th className="sticky top-10 w-[110px] text-center border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Etika</th>
                    <th className="sticky top-10 w-[120px] text-center border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Makhraj (B/S)</th>
                    <th className="sticky top-10 w-[120px] text-center border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Shifatul (B/S)</th>
                    <th className="sticky top-10 w-[70px] text-center border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Alpa</th>
                    <th className="sticky top-10 w-[70px] text-center border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Izin</th>
                    <th className="sticky top-10 w-[70px] text-center border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Sakit</th>
                    <th className="sticky top-10 w-[200px] border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Catatan Makhraj</th>
                    <th className="sticky top-10 w-[200px] border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Catatan Shifatul</th>
                    <th className="sticky top-10 w-[200px] border-r bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Catatan Tajwid</th>
                    <th className="sticky top-10 w-[210px] bg-indigo-50 dark:bg-indigo-950/30 z-20 text-indigo-700 dark:text-indigo-300">Catatan Pembimbing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border text-xs">
                  {studentRows.map((row, idx) => {
                    const key = `${row.student.id}_${examType}_${semester}_${tahunAjaran}`.replace(/\s+/g, '_').replace(/\//g, '_');
                    const customData = savedRaportData[key] || {};
                    const targetHalaman = row.details.targetHalaman || row.details.periodTarget?.kurikulum_detail?.halaman || 10;
                    const targetSekolahHalaman = row.details.targetSekolahHalaman || row.details.schoolTarget?.kurikulum_detail?.halaman || 20;

                    return (
                      <StudentInputRow
                        key={row.student.id}
                        row={row}
                        idx={idx}
                        examType={examType}
                        semester={semester}
                        tahunAjaran={tahunAjaran}
                        lembagaFilter={lembagaFilter}
                        customData={customData}
                        targetHalaman={targetHalaman}
                        targetSekolahHalaman={targetSekolahHalaman}
                        savedFields={savedFields}
                        handleCellChange={handleCellChange}
                        handleTriggerTemplate={handleTriggerTemplate}
                        handleCopyCatatanToAll={handleCopyCatatanToAll}
                        registerRowSetters={registerRowSetters}
                        unregisterRowSetters={unregisterRowSetters}
                        isSelected={selectedStudentIds.has(row.student.id)}
                        onToggleSelect={handleToggleSelectStudent}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Pengaturan */}
      {activeTab === 'pengaturan' && isAdminOrSuperAdmin && (
        <form onSubmit={handleSaveSettings} className="bg-white dark:bg-card p-6 rounded-3xl border border-slate-100 dark:border-border shadow-sm flex flex-col gap-6 max-w-4xl animate-fadeIn">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-lg flex items-center gap-2">
              <Settings className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
              Pengaturan Default Raport
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Ubah pimpinan, KOP surat, default tanggal, and parameter raport sesuai lembaga.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 col-span-2">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Pilih Lembaga Penerbit *</Label>
              <Select 
                value={settingsForm.selectedLembaga} 
                onValueChange={(val: any) => setSettingsForm(prev => ({ ...prev, selectedLembaga: val }))}
              >
                <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-border font-extrabold text-slate-800 dark:text-slate-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SDITA">SDITA</SelectItem>
                  <SelectItem value="SMPITA">SMPITA</SelectItem>
                  <SelectItem value="SMAITA">SMAITA</SelectItem>
                  <SelectItem value="MTA">MTA</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5 col-span-2">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Nama Sekolah (KOP Surat) *</Label>
              <Input 
                type="text"
                placeholder="Contoh: SD ISLAM TAHFIZH AL QUR'AN AT TAUHID"
                value={settingsForm.nama_sekolah_kop || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, nama_sekolah_kop: e.target.value }))}
                className="h-11 rounded-xl border-slate-200 dark:border-border font-bold"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Nama Singkat Sekolah *</Label>
              <Input 
                type="text"
                placeholder="Contoh: SDITA At-Tauhid"
                value={settingsForm.nama_sekolah || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, nama_sekolah: e.target.value }))}
                className="h-11 rounded-xl border-slate-200 dark:border-border font-bold"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Alamat Sekolah *</Label>
              <Input 
                type="text"
                placeholder="Alamat sekolah..."
                value={settingsForm.alamat_sekolah || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, alamat_sekolah: e.target.value }))}
                className="h-11 rounded-xl border-slate-200 dark:border-border font-bold"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Nama Kepala Sekolah / Pimpinan *</Label>
              <Input 
                type="text"
                placeholder="Nama lengkap pimpinan..."
                value={settingsForm.kepala_sekolah || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, kepala_sekolah: e.target.value }))}
                className="h-11 rounded-xl border-slate-200 dark:border-border font-bold"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">NIY Kepala Sekolah / Pimpinan</Label>
              <Input 
                type="text"
                placeholder="NIY. pimpinan..."
                value={settingsForm.niy_kepala_sekolah || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, niy_kepala_sekolah: e.target.value }))}
                className="h-11 rounded-xl border-slate-200 dark:border-border font-bold"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Tempat Penerbitan Raport Default</Label>
              <Input 
                type="text"
                placeholder="Contoh: Pangkal Pinang"
                value={settingsForm.tempat_raport_default || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, tempat_raport_default: e.target.value }))}
                className="h-11 rounded-xl border-slate-200 dark:border-border font-bold"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Tanggal Penerbitan Raport Default</Label>
              <Input 
                type="date"
                value={settingsForm.tanggal_raport_default || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, tanggal_raport_default: e.target.value }))}
                className="h-11 rounded-xl border-slate-200 dark:border-border font-bold"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Tahun Ajaran Aktif *</Label>
              <Select 
                value={settingsForm.tahun_ajaran_aktif || ''} 
                onValueChange={(val: string) => setSettingsForm(prev => ({ ...prev, tahun_ajaran_aktif: val }))}
              >
                <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-border font-extrabold text-slate-800 dark:text-slate-100">
                  <SelectValue placeholder="Pilih Tahun Ajaran" />
                </SelectTrigger>
                <SelectContent>
                  {uniqueYears.map(y => (
                    <SelectItem key={y} value={y}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Periode Ujian Aktif *</Label>
              <Select 
                value={settingsForm.periode_ujian_aktif || 'PTS 1'} 
                onValueChange={(val: string) => {
                  const newSem = (val === 'PTS 1' || val === 'PAS 1') ? '1' : '2';
                  setSettingsForm(prev => ({ 
                    ...prev, 
                    periode_ujian_aktif: val,
                    semester_aktif: newSem
                  }));
                }}
              >
                <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-border font-extrabold text-slate-800 dark:text-slate-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PTS 1">PTS 1 (Semester 1 / Ganjil)</SelectItem>
                  <SelectItem value="PAS 1">PAS 1 (Semester 1 / Ganjil)</SelectItem>
                  <SelectItem value="PTS 2">PTS 2 (Semester 2 / Genap)</SelectItem>
                  <SelectItem value="PAS 2">PAS 2 (Semester 2 / Genap)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5 col-span-2">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Catatan Umum Pembimbing (Default)</Label>
              <AutoResizableTextarea 
                placeholder="Catatan umum yang otomatis disalin ketika raport di-generate..."
                value={settingsForm.catatan_umum_raport || ''}
                onChange={e => setSettingsForm(prev => ({ ...prev, catatan_umum_raport: e.target.value }))}
                className="border-slate-200 dark:border-border font-semibold"
              />
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-border gap-2">
            <Button 
              type="submit"
              className="rounded-xl h-11 px-6 bg-indigo-600 text-white hover:bg-indigo-700 font-bold shadow-md"
            >
              Simpan Pengaturan
            </Button>
          </div>
        </form>
      )}

      {/* Edit & Details Modal Dialog (fallback single edit) */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-0 overflow-hidden rounded-3xl border-0 shadow-2xl">
          <DialogHeader className="p-6 pb-4 border-b border-slate-100 dark:border-border shrink-0">
            <DialogTitle className="text-xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <User className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
              Detail &amp; Penilaian Raport: {activeStudent?.nama}
            </DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-300">
              Ubah etika, catatan tajwid, serta sinkronisasi absensi secara otomatis.
            </DialogDescription>
          </DialogHeader>

          {/* Scrollable Form Body */}
          <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-6">
            {/* Auto Attendance Sync Panel */}
            <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-100/50 dark:border-indigo-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h4 className="font-extrabold text-indigo-950 text-sm flex items-center gap-1.5">
                  <RefreshCw className={`w-4 h-4 text-indigo-700 dark:text-indigo-400 ${editFormData.attendanceLoading ? 'animate-spin' : ''}`} />
                  Otomatisasi Kehadiran (Presensi Santri)
                </h4>
                <p className="text-xs text-indigo-700 dark:text-indigo-400 mt-0.5">
                  Menghitung Sakit, Izin, dan Alpa santri dalam periode {tahunAjaran} Semester {semester}.
                </p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={editFormData.attendanceLoading || !activeStudent}
                onClick={() => activeStudent && loadAttendanceFromBackend(activeStudent)}
                className="rounded-xl border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-white dark:bg-card hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-bold shrink-0 shadow-sm cursor-pointer"
              >
                {editFormData.attendanceLoading ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
              </Button>
            </div>

            {/* Penilaian Target & Capaian Section */}
            {activeStudent && (
              <div className="flex flex-col gap-4 border border-slate-100 dark:border-border rounded-2xl p-4 bg-slate-50/30 dark:bg-muted/50 animate-fadeIn">
                <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                  Penilaian Target &amp; Capaian
                </h4>
                
                {/* Target Kelas */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Target Kelas (Halaman)</Label>
                    <Input 
                      type="number" 
                      value={activeStudent ? (getStudentRaportDetails(activeStudent).targetHalaman || 0) : 0}
                      disabled
                      className="rounded-xl border-slate-200 dark:border-border h-10 font-bold bg-slate-100/80 dark:bg-muted text-slate-600 dark:text-slate-300" 
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Capaian Kelas (Halaman)</Label>
                    <Input 
                      type="number" 
                      step="0.1"
                      placeholder="Masukkan capaian halaman kelas"
                      value={(isFocusedCapaianPts && (editFormData.capaian_target_pts === 0 || editFormData.capaian_target_pts === '0')) ? '' : (editFormData.capaian_target_pts ?? '')}
                      onFocus={(e) => {
                        setIsFocusedCapaianPts(true);
                        e.target.select();
                      }}
                      onBlur={() => {
                        setIsFocusedCapaianPts(false);
                        if (editFormData.capaian_target_pts === '' || editFormData.capaian_target_pts === undefined) {
                          setEditFormData(prev => ({ ...prev, capaian_target_pts: 0 }));
                        }
                      }}
                      onChange={e => {
                        const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                        const numVal = val === '' ? 0 : val;
                        const target = activeStudent ? (getStudentRaportDetails(activeStudent).targetHalaman || 0) : 0;
                        const ket = numVal > 0 ? getCapaianStatus(numVal, target) : '';
                        setEditFormData(prev => ({
                          ...prev,
                          capaian_target_pts: val,
                          keterangan_pts: ket
                        }));
                      }}
                      className="rounded-xl border-slate-200 dark:border-border h-10 font-bold" 
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Keterangan Kelas</Label>
                    <Input 
                      type="text" 
                      value={editFormData.keterangan_pts || '-'}
                      disabled
                      className={`rounded-xl border-slate-200 dark:border-border h-10 font-bold bg-slate-100/80 dark:bg-muted ${
                        editFormData.keterangan_pts === 'Tercapai' || editFormData.keterangan_pts === 'Terlampaui'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : editFormData.keterangan_pts === 'Tidak Tercapai'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`} 
                    />
                  </div>
                </div>

                {/* Target Sekolah */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Target Sekolah (Halaman)</Label>
                    <Input 
                      type="number" 
                      value={activeStudent ? (getStudentRaportDetails(activeStudent).targetSekolahHalaman || 0) : 0}
                      disabled
                      className="rounded-xl border-slate-200 dark:border-border h-10 font-bold bg-slate-100/80 dark:bg-muted text-slate-600 dark:text-slate-300" 
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Capaian Sekolah (Halaman)</Label>
                    <Input 
                      type="number" 
                      step="0.1"
                      placeholder="Masukkan capaian halaman sekolah"
                      title={(editFormData.total_juz || activeStudent?.totalHafalan || 0) > 0 ? 'Dihitung otomatis dari total hafalan (1 Juz = 20 halaman)' : undefined}
                      disabled={(editFormData.total_juz || activeStudent?.totalHafalan || 0) > 0}
                      value={(isFocusedCapaianSekolah && (editFormData.capaian_target_sekolah_pts === 0 || editFormData.capaian_target_sekolah_pts === '0')) ? '' : (editFormData.capaian_target_sekolah_pts ?? '')}
                      onFocus={(e) => {
                        setIsFocusedCapaianSekolah(true);
                        e.target.select();
                      }}
                      onBlur={() => {
                        setIsFocusedCapaianSekolah(false);
                        if (editFormData.capaian_target_sekolah_pts === '' || editFormData.capaian_target_sekolah_pts === undefined) {
                          setEditFormData(prev => ({ ...prev, capaian_target_sekolah_pts: 0 }));
                        }
                      }}
                      onChange={e => {
                        const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                        const target = activeStudent ? (getStudentRaportDetails(activeStudent).targetSekolahHalaman || 0) : 0;
                        const derived = resolveCapaianSekolah(editFormData.total_juz || activeStudent?.totalHafalan || 0, target, val === '' ? 0 : val);
                        setEditFormData(prev => ({
                          ...prev,
                          capaian_target_sekolah_pts: derived.capaian,
                          keterangan_sekolah_pts: derived.keterangan,
                          kesungguhan: derived.kesungguhan
                        }));
                      }}
                      className={`rounded-xl border-slate-200 dark:border-border h-10 font-bold ${(editFormData.total_juz || activeStudent?.totalHafalan || 0) > 0 ? 'bg-slate-100/80 dark:bg-muted text-slate-600 dark:text-slate-300' : ''}`} 
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Keterangan Sekolah</Label>
                    <Input 
                      type="text" 
                      value={editFormData.keterangan_sekolah_pts || '-'}
                      disabled
                      className={`rounded-xl border-slate-200 dark:border-border h-10 font-bold bg-slate-100/80 dark:bg-muted ${
                        editFormData.keterangan_sekolah_pts === 'Tercapai' || editFormData.keterangan_sekolah_pts === 'Terlampaui'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : editFormData.keterangan_sekolah_pts === 'Tidak Tercapai'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`} 
                    />
                  </div>
                </div>

                {/* Kesungguhan */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Kesungguhan</Label>
                    <Input 
                      type="text" 
                      value={editFormData.kesungguhan || '-'}
                      disabled
                      className={`rounded-xl border-slate-200 dark:border-border h-10 font-bold bg-slate-100/80 dark:bg-muted ${
                        editFormData.kesungguhan === 'Baik' || editFormData.kesungguhan === 'Baik Sekali'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : editFormData.kesungguhan === 'Kurang'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`} 
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Penerbitan Raport Section */}
            <div className="flex flex-col gap-4 border border-slate-100 dark:border-border rounded-2xl p-4 bg-slate-50/30 dark:bg-muted/50 animate-fadeIn">
              <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                Penerbitan Raport
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Tempat Penerbitan</Label>
                  <Input 
                    type="text" 
                    placeholder="Contoh: Pangkal Pinang"
                    value={editFormData.tempat_raport || ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, tempat_raport: e.target.value }))}
                    className="rounded-xl border-slate-200 dark:border-border h-10 font-bold" 
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Tanggal Penerbitan</Label>
                  <Input 
                    type="date" 
                    value={editFormData.tanggal_raport || ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, tanggal_raport: e.target.value }))}
                    className="rounded-xl border-slate-200 dark:border-border h-10 font-bold" 
                  />
                </div>
              </div>
            </div>

            {/* Attendance & Rank Inputs */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Sakit (Hari)</Label>
                <Input 
                  type="number" 
                  value={(isFocusedSakit && (editFormData.sakit === 0 || editFormData.sakit === '0')) ? '' : (editFormData.sakit ?? '')}
                  onFocus={(e) => {
                    setIsFocusedSakit(true);
                    e.target.select();
                  }}
                  onBlur={() => {
                    setIsFocusedSakit(false);
                    if (editFormData.sakit === '' || editFormData.sakit === undefined) {
                      setEditFormData(prev => ({ ...prev, sakit: 0 }));
                    }
                  }}
                  onChange={e => {
                    const val = e.target.value === '' ? '' : Number(e.target.value);
                    setEditFormData(prev => ({ ...prev, sakit: val }));
                  }}
                  className="rounded-xl border-slate-200 dark:border-border h-10 font-bold" 
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Izin (Hari)</Label>
                <Input 
                  type="number" 
                  value={(isFocusedIzin && (editFormData.izin === 0 || editFormData.izin === '0')) ? '' : (editFormData.izin ?? '')}
                  onFocus={(e) => {
                    setIsFocusedIzin(true);
                    e.target.select();
                  }}
                  onBlur={() => {
                    setIsFocusedIzin(false);
                    if (editFormData.izin === '' || editFormData.izin === undefined) {
                      setEditFormData(prev => ({ ...prev, izin: 0 }));
                    }
                  }}
                  onChange={e => {
                    const val = e.target.value === '' ? '' : Number(e.target.value);
                    setEditFormData(prev => ({ ...prev, izin: val }));
                  }}
                  className="rounded-xl border-slate-200 dark:border-border h-10 font-bold" 
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Alpa (Hari)</Label>
                <Input 
                  type="number" 
                  value={(isFocusedAlpa && (editFormData.alpa === 0 || editFormData.alpa === '0')) ? '' : (editFormData.alpa ?? '')}
                  onFocus={(e) => {
                    setIsFocusedAlpa(true);
                    e.target.select();
                  }}
                  onBlur={() => {
                    setIsFocusedAlpa(false);
                    if (editFormData.alpa === '' || editFormData.alpa === undefined) {
                      setEditFormData(prev => ({ ...prev, alpa: 0 }));
                    }
                  }}
                  onChange={e => {
                    const val = e.target.value === '' ? '' : Number(e.target.value);
                    setEditFormData(prev => ({ ...prev, alpa: val }));
                  }}
                  className="rounded-xl border-slate-200 dark:border-border h-10 font-bold" 
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Peringkat</Label>
                <Input 
                  type="text" 
                  placeholder="Contoh: 4"
                  value={editFormData.peringkat || ''}
                  onChange={e => setEditFormData(prev => ({ ...prev, peringkat: e.target.value }))}
                  className="rounded-xl border-slate-200 dark:border-border h-10 font-bold" 
                />
              </div>
            </div>

            {/* Khusus Kelas 7 PTS 1: Pemilihan Format Raport & Penyesuaian Nilai */}
            {activeStudent && examType === 'PTS 1' && (activeStudent.kelas?.includes('7') || activeStudent.kelas?.toLowerCase().includes('vii')) && (() => {
              const currentFormatMode = editFormData.format_pts1_kelas7 || (activeStudent.kelas?.toUpperCase().includes('7C') ? 'reguler' : 'tahsin');
              return (
                <div className="p-3.5 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-2xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-indigo-100 dark:border-indigo-800">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-indigo-900 dark:text-indigo-100 uppercase tracking-wider">Format Raport PTS 1 (Kelas 7)</span>
                    </div>
                    <div className="flex items-center gap-1 bg-white dark:bg-card p-1 rounded-xl border border-indigo-200 dark:border-indigo-800 shadow-xs self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setEditFormData(prev => ({ ...prev, format_pts1_kelas7: 'tahsin' }))}
                        className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          currentFormatMode === 'tahsin'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        Materi Tahsin (7A/7B)
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditFormData(prev => ({ ...prev, format_pts1_kelas7: 'reguler' }))}
                        className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          currentFormatMode === 'reguler'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        Kurikulum Reguler (7C)
                      </button>
                    </div>
                  </div>

                  {currentFormatMode === 'tahsin' ? (
                    <div className="space-y-2.5">
                      <p className="text-[11px] text-emerald-800 dark:text-emerald-200 leading-relaxed">
                        Format ini menampilkan <strong>2 Materi Ujian Tahsin</strong> (Al-Halq & Ahkam Nun). Anda dapat menyesuaikan nilai di bawah ini jika diperlukan:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1.5">
                          <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Materi 1: Makharijul Huruf Al-Halq</Label>
                          <Input 
                            type="number"
                            placeholder="Nilai Al-Halq..."
                            value={editFormData.nilai_materi_1 ?? ''}
                            onChange={e => setEditFormData(prev => ({ ...prev, nilai_materi_1: e.target.value === '' ? '' : Number(e.target.value) }))}
                            className="rounded-xl border-emerald-200 dark:border-emerald-800 h-10 font-bold bg-white dark:bg-card focus:border-emerald-500"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Materi 2: Ahkam Nun Sukun & Tanwin</Label>
                          <Input 
                            type="number"
                            placeholder="Nilai Ahkam Nun..."
                            value={editFormData.nilai_materi_2 ?? ''}
                            onChange={e => setEditFormData(prev => ({ ...prev, nilai_materi_2: e.target.value === '' ? '' : Number(e.target.value) }))}
                            className="rounded-xl border-emerald-200 dark:border-emerald-800 h-10 font-bold bg-white dark:bg-card focus:border-emerald-500"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl text-xs text-blue-800 dark:text-blue-200 leading-relaxed">
                      Santri ini menggunakan <strong>Kurikulum Reguler</strong> (Target Hafalan Juz 30). Nilai ujian, KKM, predikat, dan capaian target diambil langsung secara otomatis dari sesi ujian kurikulum hafalan santri.
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Etika & Makhraj / Shifat Predicate Inputs */}
            {/* Nilai Etika */}
            <div className="flex flex-col gap-1.5 max-w-xs">
              <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Nilai Etika</Label>
              <Select value={editFormData.etika || 'Baik'} onValueChange={val => setEditFormData(prev => ({ ...prev, etika: val }))}>
                <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-border font-bold text-slate-800 dark:text-slate-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sangat Baik">Sangat Baik</SelectItem>
                  <SelectItem value="Baik">Baik</SelectItem>
                  <SelectItem value="Cukup">Cukup</SelectItem>
                  <SelectItem value="Kurang">Kurang</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Aspek Penilaian Tajwid (5 Aspek Lengkap) */}
            <div className="flex flex-col gap-3 border border-slate-200 dark:border-border rounded-2xl p-4 bg-slate-50/50 dark:bg-muted/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                  C. Penilaian Aspek Tajwid & Catatan Deskriptif (5 Aspek)
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300">Catatan otomatis sinkron saat predikat dipilih</span>
              </div>

              {/* 1. Makharijul Huruf */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white dark:bg-card rounded-xl border border-slate-100 dark:border-border shadow-xs items-start">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">1. Makharijul Huruf</Label>
                  <Select 
                    value={editFormData.makhraj_huruf || 'Cukup'} 
                    onValueChange={val => setEditFormData(prev => {
                      const next = { ...prev, makhraj_huruf: val };
                      if (!prev.catatan_makhraj || isCatatanInconsistentWithPredikat(val, prev.catatan_makhraj)) {
                        next.catatan_makhraj = getTajwidDefaultCatatan('makhraj', val, activeStudent ? getStudentRaportDetails(activeStudent).isKelas7TahsinMode : false);
                      }
                      return next;
                    })}
                  >
                    <SelectTrigger className="h-9 rounded-xl border-slate-200 dark:border-border font-bold text-slate-800 dark:text-slate-100 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Istimewa">Istimewa</SelectItem>
                      <SelectItem value="Baik">Baik</SelectItem>
                      <SelectItem value="Cukup">Cukup</SelectItem>
                      <SelectItem value="Kurang">Kurang</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Catatan Makharijul Huruf</Label>
                    <Button 
                      type="button"
                      variant="link" 
                      size="sm" 
                      onClick={() => handleTriggerTemplate('makhraj', 'catatan_makhraj')}
                      className="h-auto p-0 text-xs text-indigo-700 dark:text-indigo-400 font-extrabold"
                    >
                      Pilih Template
                    </Button>
                  </div>
                  <AutoResizableTextarea 
                    value={editFormData.catatan_makhraj || ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, catatan_makhraj: e.target.value }))}
                    className="rounded-xl border-slate-200 dark:border-border font-semibold text-xs min-h-[38px]" 
                  />
                </div>
              </div>

              {/* 2. Sifatul Huruf & Qolqolah */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white dark:bg-card rounded-xl border border-slate-100 dark:border-border shadow-xs items-start">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">2. Sifatul Huruf & Qolqolah</Label>
                  <Select 
                    value={editFormData.shifatul_huruf || 'Baik'} 
                    onValueChange={val => setEditFormData(prev => {
                      const next = { ...prev, shifatul_huruf: val };
                      if (!prev.catatan_shifatul || isCatatanInconsistentWithPredikat(val, prev.catatan_shifatul)) {
                        next.catatan_shifatul = getTajwidDefaultCatatan('shifatul', val, activeStudent ? getStudentRaportDetails(activeStudent).isKelas7TahsinMode : false);
                      }
                      return next;
                    })}
                  >
                    <SelectTrigger className="h-9 rounded-xl border-slate-200 dark:border-border font-bold text-slate-800 dark:text-slate-100 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Istimewa">Istimewa</SelectItem>
                      <SelectItem value="Baik">Baik</SelectItem>
                      <SelectItem value="Cukup">Cukup</SelectItem>
                      <SelectItem value="Kurang">Kurang</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Catatan Sifatul Huruf & Qolqolah</Label>
                    <Button 
                      type="button"
                      variant="link" 
                      size="sm" 
                      onClick={() => handleTriggerTemplate('shifatul', 'catatan_shifatul')}
                      className="h-auto p-0 text-xs text-indigo-700 dark:text-indigo-400 font-extrabold"
                    >
                      Pilih Template
                    </Button>
                  </div>
                  <AutoResizableTextarea 
                    value={editFormData.catatan_shifatul || ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, catatan_shifatul: e.target.value }))}
                    className="rounded-xl border-slate-200 dark:border-border font-semibold text-xs min-h-[38px]" 
                  />
                </div>
              </div>

              {/* 3. Ahkamul Madd wal Qashr */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white dark:bg-card rounded-xl border border-slate-100 dark:border-border shadow-xs items-start">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">3. Ahkamul Madd wal Qashr</Label>
                  <Select 
                    value={editFormData.mad_huruf || 'Baik'} 
                    onValueChange={val => setEditFormData(prev => {
                      const next = { ...prev, mad_huruf: val };
                      if (!prev.catatan_mad || isCatatanInconsistentWithPredikat(val, prev.catatan_mad)) {
                        next.catatan_mad = getTajwidDefaultCatatan('mad', val, activeStudent ? getStudentRaportDetails(activeStudent).isKelas7TahsinMode : false);
                      }
                      return next;
                    })}
                  >
                    <SelectTrigger className="h-9 rounded-xl border-slate-200 dark:border-border font-bold text-slate-800 dark:text-slate-100 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Istimewa">Istimewa</SelectItem>
                      <SelectItem value="Baik">Baik</SelectItem>
                      <SelectItem value="Cukup">Cukup</SelectItem>
                      <SelectItem value="Kurang">Kurang</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Catatan Ahkamul Madd</Label>
                    <Button 
                      type="button"
                      variant="link" 
                      size="sm" 
                      onClick={() => handleTriggerTemplate('mad', 'catatan_mad')}
                      className="h-auto p-0 text-xs text-indigo-700 dark:text-indigo-400 font-extrabold"
                    >
                      Pilih Template
                    </Button>
                  </div>
                  <AutoResizableTextarea 
                    value={editFormData.catatan_mad || ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, catatan_mad: e.target.value }))}
                    className="rounded-xl border-slate-200 dark:border-border font-semibold text-xs min-h-[38px]" 
                  />
                </div>
              </div>

              {/* 4. Ahkamul Huruf & Ghunnah */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white dark:bg-card rounded-xl border border-slate-100 dark:border-border shadow-xs items-start">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">4. Ahkamul Huruf & Ghunnah</Label>
                  <Select 
                    value={editFormData.ghunnah_huruf || 'Baik'} 
                    onValueChange={val => setEditFormData(prev => {
                      const next = { ...prev, ghunnah_huruf: val };
                      if (!prev.catatan_ghunnah || isCatatanInconsistentWithPredikat(val, prev.catatan_ghunnah)) {
                        next.catatan_ghunnah = getTajwidDefaultCatatan('ghunnah', val, activeStudent ? getStudentRaportDetails(activeStudent).isKelas7TahsinMode : false);
                      }
                      return next;
                    })}
                  >
                    <SelectTrigger className="h-9 rounded-xl border-slate-200 dark:border-border font-bold text-slate-800 dark:text-slate-100 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Istimewa">Istimewa</SelectItem>
                      <SelectItem value="Baik">Baik</SelectItem>
                      <SelectItem value="Cukup">Cukup</SelectItem>
                      <SelectItem value="Kurang">Kurang</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Catatan Ahkamul Ghunnah</Label>
                    <Button 
                      type="button"
                      variant="link" 
                      size="sm" 
                      onClick={() => handleTriggerTemplate('ghunnah', 'catatan_ghunnah')}
                      className="h-auto p-0 text-xs text-indigo-700 dark:text-indigo-400 font-extrabold"
                    >
                      Pilih Template
                    </Button>
                  </div>
                  <AutoResizableTextarea 
                    value={editFormData.catatan_ghunnah || ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, catatan_ghunnah: e.target.value }))}
                    className="rounded-xl border-slate-200 dark:border-border font-semibold text-xs min-h-[38px]" 
                  />
                </div>
              </div>

              {/* 5. Ahkamul Waqaf wal Ibtida' */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white dark:bg-card rounded-xl border border-slate-100 dark:border-border shadow-xs items-start">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">5. Ahkamul Waqaf wal Ibtida'</Label>
                  <Select 
                    value={editFormData.waqaf_huruf || 'Baik'} 
                    onValueChange={val => setEditFormData(prev => {
                      const next = { ...prev, waqaf_huruf: val };
                      if (!prev.catatan_waqaf || isCatatanInconsistentWithPredikat(val, prev.catatan_waqaf)) {
                        next.catatan_waqaf = getTajwidDefaultCatatan('waqaf', val, activeStudent ? getStudentRaportDetails(activeStudent).isKelas7TahsinMode : false);
                      }
                      return next;
                    })}
                  >
                    <SelectTrigger className="h-9 rounded-xl border-slate-200 dark:border-border font-bold text-slate-800 dark:text-slate-100 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Istimewa">Istimewa</SelectItem>
                      <SelectItem value="Baik">Baik</SelectItem>
                      <SelectItem value="Cukup">Cukup</SelectItem>
                      <SelectItem value="Kurang">Kurang</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <Label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Catatan Ahkamul Waqaf</Label>
                    <Button 
                      type="button"
                      variant="link" 
                      size="sm" 
                      onClick={() => handleTriggerTemplate('waqaf', 'catatan_waqaf')}
                      className="h-auto p-0 text-xs text-indigo-700 dark:text-indigo-400 font-extrabold"
                    >
                      Pilih Template
                    </Button>
                  </div>
                  <AutoResizableTextarea 
                    value={editFormData.catatan_waqaf || ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, catatan_waqaf: e.target.value }))}
                    className="rounded-xl border-slate-200 dark:border-border font-semibold text-xs min-h-[38px]" 
                  />
                </div>
              </div>
            </div>

            {/* Catatan Tajwid */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Catatan Tajwid</Label>
                <Button 
                  variant="link" 
                  size="sm" 
                  onClick={() => handleTriggerTemplate('tajwid', 'catatan_tajwid')}
                  className="h-auto p-0 text-xs text-indigo-700 dark:text-indigo-400 font-extrabold"
                >
                  Pilih Template
                </Button>
              </div>
              <AutoResizableTextarea 
                placeholder="Misal: Perlu menguatkan ghunnah dan makhraj..."
                value={editFormData.catatan_tajwid || ''}
                onChange={e => setEditFormData(prev => ({ ...prev, catatan_tajwid: e.target.value }))}
                className="rounded-xl border-slate-200 dark:border-border font-bold" 
              />
            </div>

            {/* Catatan Pembimbing */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-300">Catatan Pembimbing Halaqah</Label>
                <Button 
                  variant="link" 
                  size="sm" 
                  onClick={() => handleTriggerTemplate('pembimbing', 'catatan_pembimbing')}
                  className="h-auto p-0 text-xs text-indigo-700 dark:text-indigo-400 font-extrabold"
                >
                  Pilih Template
                </Button>
              </div>
              <AutoResizableTextarea 
                placeholder="Misal: Tetap semangat dan istiqomah..."
                value={editFormData.catatan_pembimbing || ''}
                onChange={e => setEditFormData(prev => ({ ...prev, catatan_pembimbing: e.target.value }))}
                className="rounded-xl border-slate-200 dark:border-border font-bold" 
              />
            </div>
          </div>

          <DialogFooter className="p-6 border-t border-slate-100 dark:border-border bg-slate-50/50 dark:bg-muted/50 shrink-0">
            <Button 
              variant="ghost" 
              onClick={() => setIsEditOpen(false)}
              className="rounded-xl h-11 px-6 font-bold"
            >
              Batal
            </Button>
            <Button 
              disabled={savingEdit}
              onClick={handleSaveEdit}
              className="rounded-xl h-11 px-6 bg-indigo-600 text-white hover:bg-indigo-700 font-bold shadow-md"
            >
              {savingEdit ? 'Menyimpan...' : 'Simpan Detail'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Template Selector Modal */}
      <Dialog open={isTemplateOpen} onOpenChange={setIsTemplateOpen}>
        <DialogContent className="max-w-lg max-h-[75vh] flex flex-col p-0 overflow-hidden rounded-3xl border-0 shadow-2xl">
          <DialogHeader className="p-5 pb-3 border-b border-slate-100 dark:border-border shrink-0">
            <DialogTitle className="text-lg font-black text-slate-800 dark:text-slate-100">
              {CATATAN_TEMPLATES[templateField]?.title || 'Pilih Template'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 dark:text-slate-300">
              Pilih kalimat di bawah untuk menyalin langsung ke catatan santri.
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
            {CATATAN_TEMPLATES[templateField]?.categories.map((category, catIdx) => (
              <div key={catIdx} className="flex flex-col gap-2">
                <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/30 px-2 py-1 rounded w-fit">
                  {category.name}
                </span>
                <div className="flex flex-col gap-1.5">
                  {category.templates.map((template, tplIdx) => (
                    <button 
                      key={tplIdx}
                      onClick={() => handleSelectTemplate(template)}
                      className="text-left p-3 text-sm font-semibold border border-slate-100 dark:border-border hover:border-indigo-100 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/40 rounded-xl transition duration-150 text-slate-700 dark:text-slate-200"
                    >
                      {template}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RaportPage;
