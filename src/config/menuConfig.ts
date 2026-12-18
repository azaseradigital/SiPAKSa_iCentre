import {
  Home,
  UserCheck,
  AlertCircle,
  Users,
  QrCode,
  Bell,
  BookOpen,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ClipboardList,
  Calendar,
  Video,
  HeartHandshake,
  Settings,
  BarChart3,
  UserPlus,
  Database,
  ArrowLeftRight,
  User,
  MessageSquare,
  BookOpenCheck,
  CalendarCheck,
  FileText,
  MessageCircle,
  Briefcase,
  DollarSign,
  Mail,
  Bot
} from 'lucide-react';

export interface MenuItem {
  icon: React.ComponentType<any>;
  label: string;
  color: string;
  isNew?: boolean;
  category: 'utama' | 'layanan_wali' | 'akademik' | 'monitoring' | 'kepegawaian' | 'admin' | 'publik';
  route?: string;
  action?: () => void;
  permission?: 'all' | 'admin' | 'super_admin' | 'ortu' | 'kepala_sekolah' | 'tu' | 'kesiswaan' | 'guru' | 'guru_tahfidz' | 'petugas_monitor' | 'wali_kelas' | 'admin_asrama' | 'supervisi' | 'kepsek_and_superadmin';
  comingSoon?: boolean;
  desc?: string;
  isExternal?: boolean;
}

export interface SlideItem {
  image: string;
  title: string;
  desc: string;
}

export const slideConfig: SlideItem[] = [];

export const menuConfig: MenuItem[] = [
  // --- UTAMA ---
  {
    icon: Home,
    label: 'Beranda',
    color: 'bg-blue-600',
    category: 'utama',
    route: '/home',
    permission: 'all'
  },
  {
    icon: BarChart3,
    label: 'Dashboard',
    color: 'bg-indigo-600',
    category: 'utama',
    route: '/dashboard',
    permission: 'all'
  },
  {
    icon: Bot,
    label: 'AI Chatbot IC At-Tauhid',
    desc: 'Asisten Cerdas IC At-Tauhid, Bahasa Arab & Tahfizh',
    color: 'bg-emerald-600',
    category: 'utama',
    route: '/ai-chatbot',
    permission: 'all',
    isNew: true
  },
  {
    icon: User,
    label: 'Profil Saya',
    color: 'bg-gray-600',
    category: 'utama',
    route: '/profile',
    permission: 'all'
  },
  {
    icon: Calendar,
    label: 'Jadwal Kegiatan',
    color: 'bg-indigo-500',
    category: 'utama',
    route: '/kalender',
    permission: 'all'
  },

  // --- LAYANAN WALI SANTRI ---
  {
    icon: User,
    label: 'Pantau Giat Santri',
    color: 'bg-emerald-600',
    category: 'layanan_wali',
    route: '/ortu-dashboard',
    permission: 'ortu'
  },
  {
    icon: BookOpen,
    label: 'PPAK - IC Attauhid',
    desc: 'Pembinaan Al-Qur\'an Keluarga (PPAK)',
    color: 'bg-amber-500',
    category: 'layanan_wali',
    route: '/ppak',
    permission: 'all'
  },
  {
    icon: Bell,
    label: 'Pedoman Santri',
    color: 'bg-amber-500',
    category: 'layanan_wali',
    route: '/pedoman',
    permission: 'all'
  },
  {
    icon: BookOpen,
    label: 'Al-Qur\'an Digital',
    color: 'bg-emerald-700',
    category: 'layanan_wali',
    route: '/alquran/alquran.html',
    permission: 'all'
  },
  {
    icon: BookOpen,
    label: 'Zadut Tilawah (Tahsin)',
    color: 'bg-emerald-600',
    category: 'layanan_wali',
    route: '/materi-tahsin',
    permission: 'all',
    isNew: true
  },
  {
    icon: Video,
    label: 'Live Streaming',
    color: 'bg-rose-600',
    category: 'layanan_wali',
    route: '/live-stream',
    permission: 'all'
  },
  {
    icon: HeartHandshake,
    label: 'Infaq Basri',
    color: 'bg-amber-500',
    category: 'layanan_wali',
    route: 'https://basri-infaq.web.app/',
    permission: 'all'
  },
  {
    icon: HeartHandshake,
    label: 'Masjid IC At Tauhid',
    color: 'bg-emerald-600',
    category: 'layanan_wali',
    route: 'https://masjid-icattauhid.web.app/',
    permission: 'all'
  },
  {
    icon: BookOpen,
    label: 'Kajian & Dakwah',
    color: 'bg-emerald-600',
    category: 'layanan_wali',
    route: '/kajian',
    permission: 'all'
  },
  {
    icon: Bell,
    label: 'Radio Dakwah',
    color: 'bg-blue-500',
    category: 'layanan_wali',
    route: '/radio-dakwah',
    permission: 'all'
  },

  // --- AKADEMIK & HALAQAH ---
  {
    icon: UserCheck,
    label: 'Absensi Santri',
    color: 'bg-emerald-500',
    category: 'akademik',
    route: '/absen',
    permission: 'all'
  },
  {
    icon: ClipboardList,
    label: 'Rekap Absen Santri',
    color: 'bg-emerald-600',
    category: 'akademik',
    route: '/student-attendance-report',
    permission: 'all'
  },
  {
    icon: Calendar,
    label: 'Jadwal Pelajaran',
    color: 'bg-indigo-500',
    category: 'akademik',
    route: '/schedule-builder',
    permission: 'admin',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Kelola Mapel & Guru',
    color: 'bg-purple-500',
    category: 'akademik',
    route: '/subject-management',
    permission: 'admin',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Halaqah Saya',
    color: 'bg-emerald-600',
    category: 'akademik',
    route: '/halaqah-saya',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Halaqah Pagi',
    color: 'bg-emerald-700',
    category: 'akademik',
    route: '/halaqah',
    permission: 'admin'
  },
  {
    icon: BookOpen,
    label: 'Halaqah Sore',
    color: 'bg-teal-600',
    category: 'akademik',
    route: '/halaqah-sore',
    permission: 'admin',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Supervisi Guru Tahfidz',
    color: 'bg-emerald-700',
    category: 'kepegawaian',
    route: '/tahfidz-supervision',
    permission: 'supervisi',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Supervisi Guru & Wali Kelas',
    color: 'bg-blue-700',
    category: 'kepegawaian',
    route: '/general-supervision',
    permission: 'supervisi',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Tata Tertib Halaqah',
    color: 'bg-amber-600',
    category: 'akademik',
    route: '/tata-tertib-halaqah',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'SOP Guru Tahfizh',
    color: 'bg-blue-600',
    category: 'akademik',
    route: '/sop-guru-tahfizh',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Alur KBM Halaqah',
    color: 'bg-indigo-600',
    category: 'akademik',
    route: '/sop-alur-halaqah',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Modul Tahsin Al-Qur\'an',
    color: 'bg-teal-600',
    category: 'akademik',
    route: '/materi-tahsin',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Pemesanan Buku Diniyah',
    color: 'bg-amber-600',
    category: 'akademik',
    route: '/pemesanan-buku',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Kurikulum Hafalan',
    color: 'bg-indigo-500',
    category: 'akademik',
    route: '/curriculum',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Mutaba\'ah',
    color: 'bg-indigo-600',
    category: 'akademik',
    route: 'https://mootabaah.pages.dev/',
    permission: 'all',
    isExternal: true
  },
  {
    icon: FileText,
    label: 'Laporan Target Tahfizh',
    color: 'bg-cyan-600',
    category: 'akademik',
    route: '/tahfidz-target-report',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpenCheck,
    label: 'Pantau Giat Santri',
    color: 'bg-emerald-600',
    category: 'akademik',
    route: '/tugas-liburan',
    permission: 'all'
  },
  {
    icon: FileText,
    label: 'Standar Penilaian',
    color: 'bg-amber-500',
    category: 'akademik',
    route: '/standar-penilaian',
    permission: 'all'
  },
  {
    icon: ClipboardList,
    label: 'Ujian Tahfizh',
    color: 'bg-emerald-600',
    category: 'akademik',
    route: '/bank-soal',
    permission: 'all'
  },
  {
    icon: FileText,
    label: 'Hasil Ujian',
    color: 'bg-blue-500',
    category: 'akademik',
    route: '/hasil-ujian',
    permission: 'all'
  },
  {
    icon: FileText,
    label: 'Arsip Ujian',
    color: 'bg-gray-500',
    category: 'akademik',
    route: '/arsip-ujian',
    permission: 'all'
  },
  {
    icon: FileText,
    label: 'Sertifikat Tahfizh',
    color: 'bg-blue-600',
    category: 'akademik',
    route: '/certificates',
    permission: 'all',
    isNew: true
  },
  {
    icon: FileText,
    label: 'Raport Tahfizh',
    color: 'bg-emerald-700',
    category: 'akademik',
    route: '/raport',
    permission: 'all',
    isNew: true
  },
  {
    icon: BookOpen,
    label: 'Raport Diniyah',
    desc: 'Raport Mata Pelajaran Syar\'i & Mulok Custom',
    color: 'bg-teal-700',
    category: 'akademik',
    route: '/raport-diniyah',
    permission: 'all',
    isNew: true
  },
  {
    icon: FileText,
    label: 'Raport Kepribadian',
    desc: 'Penilaian Akhlak, Kepribadian & Poin Kedisiplinan Santri',
    color: 'bg-emerald-600',
    category: 'akademik',
    route: '/raport-kepribadian',
    permission: 'all',
    isNew: true
  },
  {
    icon: FileText,
    label: 'Input Nilai Diniyah',
    color: 'bg-teal-600',
    category: 'akademik',
    route: '/nilai-diniyah/input_nilai_diniyah.html',
    permission: 'all'
  },
  {
    icon: FileText,
    label: 'E-Koreksi Ujian',
    desc: 'Koreksi lembar jawaban otomatis dengan AI Gemini Vision',
    color: 'bg-rose-500',
    category: 'akademik',
    route: 'https://main.e-koreksi.pages.dev/',
    permission: 'all',
    isNew: true,
    isExternal: true
  },

  // --- KEPENGASUHAN & ASRAMA ---
  {
    icon: Home,
    label: 'Manajemen Asrama & Kamar',
    desc: 'Kelola 7 Asrama, musyrif pembina, kapasitas & plotting santri',
    color: 'bg-emerald-600',
    category: 'monitoring',
    route: '/asrama-management',
    permission: 'admin_asrama'
  },
  {
    icon: FileText,
    label: 'Laporan Koordinator Musyrif',
    desc: 'Laporan berkala musyrif, ketertiban santri, dan evaluasi asrama',
    color: 'bg-teal-600',
    category: 'monitoring',
    route: '/laporan-musyrif',
    permission: 'all',
    isNew: true
  },
  {
    icon: ClipboardList,
    label: 'Piket Umum Santri',
    desc: 'Checklist & rotasi piket harian santri per kelas (sekolah, masjid & lingkungan pondok)',
    color: 'bg-teal-600',
    category: 'monitoring',
    route: '/piket-umum',
    permission: 'all'
  },
  {
    icon: ClipboardList,
    label: 'Piket Asrama & Kamar',
    desc: 'Jadwal rotasi kamar, piket kebersihan asrama, ro\'an & evaluasi harian musyrif',
    color: 'bg-emerald-600',
    category: 'monitoring',
    route: '/piket-asrama',
    permission: 'all',
    isNew: true
  },
  {
    icon: ArrowLeftRight,
    label: 'Mutasi & Pindah Kamar',
    desc: 'Riwayat pemindahan santri antar-kamar/asrama',
    color: 'bg-teal-700',
    category: 'monitoring',
    route: '/asrama-transfer',
    permission: 'admin_asrama',
    isNew: true
  },

  // --- KEPEGAWAIAN ---
  {
    icon: Calendar,
    label: 'Piket Guru',
    desc: 'Jadwal pekanan guru/petugas per lokasi dan waktu',
    color: 'bg-emerald-700',
    category: 'kepegawaian',
    route: '/jadwal-piket',
    permission: 'all'
  },
  {
    icon: Users,
    label: 'Direktori Kontak Staf',
    color: 'bg-teal-600',
    category: 'kepegawaian',
    route: '/staff-list',
    permission: 'all'
  },
  {
    icon: UserCheck,
    label: 'Absen PTK',
    color: 'bg-blue-500',
    category: 'kepegawaian',
    route: '/staff-attendance',
    permission: 'all'
  },
  {
    icon: ClipboardList,
    label: 'Rekap Presensi Harian',
    color: 'bg-indigo-500',
    category: 'kepegawaian',
    route: '/staff-attendance-report',
    permission: 'all'
  },
  {
    icon: MessageSquare,
    label: 'Komunikasi Kita',
    color: 'bg-teal-500',
    category: 'kepegawaian',
    route: '/staff-dialog',
    permission: 'all'
  },

  // --- PUSAT ADMIN ---
  {
    icon: Settings,
    label: 'Admin Panel',
    color: 'bg-purple-600',
    category: 'admin',
    route: '/admin-panel',
    permission: 'admin'
  },
  {
    icon: ShieldCheck,
    label: 'Manajemen Halaqah',
    color: 'bg-purple-600',
    category: 'admin',
    route: '/manajemen-halaqah',
    permission: 'admin',
    isNew: true
  },
  {
    icon: Users,
    label: 'Akun Login & Hak Akses',
    color: 'bg-indigo-600',
    category: 'admin',
    route: '/user-management',
    permission: 'admin'
  },
  {
    icon: BookOpen,
    label: 'Kelola Kelas',
    color: 'bg-blue-500',
    category: 'admin',
    route: '/kelola-kelas',
    permission: 'admin',
    isNew: true
  },
  {
    icon: Briefcase,
    label: 'Data Kepegawaian (TU / HRD)',
    color: 'bg-orange-500',
    category: 'admin',
    route: '/staff-management',
    permission: 'admin'
  },
  {
    icon: UserPlus,
    label: 'Akun Wali Santri',
    color: 'bg-indigo-600',
    category: 'admin',
    route: '/ortu-account-manager',
    permission: 'super_admin'
  },
  {
    icon: QrCode,
    label: 'Cetak QR Presensi',
    color: 'bg-cyan-500',
    category: 'admin',
    route: '/qr-presensi',
    permission: 'admin'
  },
  {
    icon: BookOpenCheck,
    label: 'Scan QR Kegiatan & Piket',
    color: 'bg-purple-500',
    category: 'admin',
    route: '/absen-ptk',
    permission: 'admin'
  },
  {
    icon: CalendarCheck,
    label: 'Rekap Presensi Kegiatan',
    color: 'bg-indigo-600',
    category: 'admin',
    route: '/absen-ptk-dashboard',
    permission: 'admin'
  },
  {
    icon: MessageCircle,
    label: 'Broadcast WA',
    color: 'bg-emerald-500',
    category: 'admin',
    route: '/broadcast-wa',
    permission: 'admin',
    isNew: true
  },
  {
    icon: Database,
    label: 'Database Santri',
    color: 'bg-purple-500',
    category: 'admin',
    route: '/students',
    permission: 'tu'
  },
  {
    icon: Database,
    label: 'Backup & Restore',
    color: 'bg-indigo-600',
    category: 'admin',
    route: '/backup-restore',
    permission: 'super_admin'
  },
  {
    icon: ShieldAlert,
    label: 'Audit & Sanitasi Data',
    color: 'bg-purple-600',
    category: 'admin',
    route: '/guru-cleanup-tool',
    permission: 'admin',
    isNew: true
  },
  {
    icon: Users,
    label: 'Name Matching',
    color: 'bg-blue-600',
    category: 'admin',
    route: '/name-matching',
    permission: 'admin'
  },
  {
    icon: UserPlus,
    label: 'Bulk Add Members',
    color: 'bg-emerald-600',
    category: 'admin',
    route: '/bulk-add-members',
    permission: 'admin'
  },
  {
    icon: Database,
    label: 'Sync Tahfizh',
    color: 'bg-emerald-600',
    category: 'admin',
    route: '/sync-tahfidz',
    permission: 'super_admin'
  },
  {
    icon: QrCode,
    label: 'QR Absensi PTK',
    color: 'bg-cyan-500',
    category: 'admin',
    route: '/generate-qr',
    permission: 'admin'
  },
  {
    icon: QrCode,
    label: 'Download Kartu Santri',
    color: 'bg-indigo-500',
    category: 'admin',
    route: '/generate-qr-santri',
    permission: 'tu'
  },
  {
    icon: FileText,
    label: 'Ijazah Tahfizh',
    color: 'bg-blue-600',
    category: 'admin',
    route: '/ijazah',
    permission: 'admin',
    isNew: true
  },
  // --- MEDIA & PUBLIK ---
  {
    icon: Video,
    label: 'Live Streaming',
    color: 'bg-rose-600',
    category: 'publik',
    route: '/live-stream',
    permission: 'all'
  },
  {
    icon: BookOpen,
    label: 'Kajian & Dakwah',
    color: 'bg-emerald-600',
    category: 'publik',
    route: '/kajian',
    permission: 'all'
  },
  {
    icon: Bell,
    label: 'Radio Dakwah',
    color: 'bg-blue-500',
    category: 'publik',
    route: '/radio-dakwah',
    permission: 'all'
  },
  {
    icon: HeartHandshake,
    label: 'Infaq Basri',
    color: 'bg-amber-500',
    category: 'publik',
    route: 'https://basri-infaq.web.app/',
    permission: 'all'
  },
  {
    icon: HeartHandshake,
    label: 'Masjid IC At Tauhid',
    color: 'bg-emerald-600',
    category: 'publik',
    route: 'https://masjid-icattauhid.web.app/',
    permission: 'all'
  }
];

// Configuration for app branding
export const appConfig = {
  name: 'icentre - smart',
  subtitle: 'Sistem Pembinaan Adab dan Ketertiban Santri',
  greeting: 'السَّلاَمُ عَلَيْكُمْ',
  welcomeMessage: 'Semoga hari ini penuh berkah',
  announcement: {
    title: 'Pengumuman Terbaru',
    message: 'Sistem SiPAKSa telah diperbarui dengan fitur-fitur baru. Silakan jelajahi menu yang tersedia untuk mengelola data santri dengan lebih efisien.'
  }
};

// Auto-slide configuration
export const sliderConfig = {
  autoSlideInterval: 4000, // 4 seconds
  showDots: true,
  showArrows: true,
  pauseOnHover: true
};
