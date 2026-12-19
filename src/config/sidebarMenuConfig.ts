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
  ClipboardCheck,
  ClipboardList,
  Calendar,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  Video,
  HeartHandshake,
  Settings,
  BarChart3,
  UserPlus,
  Database,
  RefreshCw,
  ArrowLeftRight,
  User,
  MessageSquare,
  BookOpenCheck,
  CalendarCheck,
  FileText,
  Nfc,
  CreditCard,
  MessageCircle,
  Briefcase,
  GraduationCap,
  DollarSign,
  Mail,
  Inbox,
  UserX,
  Megaphone,
  Bot,
  Ticket,
  Wallet,
  PenLine,
  Sparkles,
  Languages,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

export type SidebarSubMenuItem = Omit<SidebarMenuItem, 'icon' | 'subItems'>;

export interface SidebarMenuItem {
  icon: LucideIcon;
  iconImage?: string;
  label: string;
  route: string;
  permission: 'all' | 'admin' | 'super_admin' | 'ortu' | 'kepala_sekolah' | 'tu' | 'kesiswaan' | 'guru' | 'guru_tahfidz' | 'petugas_monitor' | 'wali_kelas' | 'admin_asrama' | 'supervisi' | 'kepsek_and_superadmin' | 'memo_yayasan' | 'surat_yayasan' | 'keaktifan_tahfizh' | 'izin_ptk_monitor';
  isNew?: boolean;
  isExternal?: boolean;
  subItems?: SidebarSubMenuItem[];
}

export interface SidebarMenuGroup {
  label: string;
  items: SidebarMenuItem[];
}

export const sidebarMenuGroups: SidebarMenuGroup[] = [
  {
    label: 'Utama',
    items: [
      { icon: Home, iconImage: '/icons/menu/home.svg', label: 'Beranda', route: '/home', permission: 'all' },
      { icon: BarChart3, iconImage: '/icons/menu/dashboard.svg', label: 'Dashboard', route: '/dashboard', permission: 'all' },
      { icon: Bot, iconImage: '/icons/menu/ai-chatbot.svg', label: 'AI Chatbot IC At-Tauhid', route: '/ai-chatbot', permission: 'all', isNew: true },
      { icon: User, iconImage: '/icons/menu/profile.svg', label: 'Profil Saya', route: '/profile', permission: 'all' },
      { icon: Calendar, iconImage: '/icons/menu/kalender.svg', label: 'Jadwal Kegiatan', route: '/kalender', permission: 'all' },
      { icon: Megaphone, iconImage: '/icons/menu/redaksi-pengumuman.svg', label: 'Redaksi & VO Studio', route: '/redaksi-pengumuman', permission: 'all', isNew: true },
    ],
  },
  {
    label: 'Akademik & Halaqah',
    items: [
      { icon: UserCheck, iconImage: '/icons/menu/absen.svg', label: 'Presensi Santri', route: '/absen', permission: 'all' },
      { icon: ClipboardList, iconImage: '/icons/menu/student-attendance-report.svg', label: 'Rekap Presensi Santri', route: '/student-attendance-report', permission: 'all' },
      { icon: Wallet, iconImage: '/icons/menu/kas-santri.svg', label: 'Kas & Tabungan Santri', route: '/kas-santri', permission: 'all', isNew: true },
      { icon: CreditCard, iconImage: '/icons/menu/nfc-registrasi.svg', label: 'Registrasi Kartu NFC', route: '/nfc-registrasi', permission: 'super_admin', isNew: true },
      { icon: Calendar, iconImage: '/icons/menu/jadwal-pelajaran.svg', label: 'Jadwal Pelajaran', route: '/jadwal-pelajaran', permission: 'admin', isNew: true },
      { icon: BookOpen, iconImage: '/icons/menu/subject-management.svg', label: 'Kelola Mapel & Guru', route: '/subject-management', permission: 'admin', isNew: true },
      {
        icon: BookOpen,
        iconImage: '/icons/menu/halaqah-saya.svg',
        label: 'Halaqah Saya',
        route: '/halaqah-saya',
        permission: 'all',
        isNew: true,
        subItems: [
          { label: 'Anggota & Hafalan', route: '/halaqah-saya', permission: 'all' },
          { label: 'Zadut Tilawah (Tahsin)', route: '/materi-tahsin', permission: 'all' },
          { label: 'Tata Tertib Halaqah', route: '/tata-tertib-halaqah', permission: 'all' },
          { label: 'SOP Guru Tahfizh', route: '/sop-guru-tahfizh', permission: 'all' },
          { label: 'Alur KBM Halaqah', route: '/sop-alur-halaqah', permission: 'all' }
        ]
      },
      { icon: BookOpen, iconImage: '/icons/menu/curriculum.svg', label: 'Kurikulum Hafalan', route: '/curriculum', permission: 'all', isNew: true },
      {
        icon: Languages,
        iconImage: '/icons/menu/arabiyyah.svg',
        label: 'Pusat Bahasa Arab',
        route: '/arabiyyah',
        permission: 'all',
        isNew: true,
        subItems: [
          { label: 'Maklumat, Khutbah & Hiwar', route: '/arabiyyah', permission: 'all' },
          { label: "Mutaba'ah Lughah", route: '/arabiyyah/mutabaah', permission: 'all' },
          { label: 'Kelola Materi Arabiyyah', route: '/arabiyyah/kelola', permission: 'all' },
        ]
      },
      { icon: BookOpen, iconImage: '/icons/menu/mutabaah.svg', label: "Mutaba'ah", route: 'https://mootabaah.pages.dev/', permission: 'all', isExternal: true },
      { icon: FileText, iconImage: '/icons/menu/standar-penilaian.svg', label: 'Standar Penilaian', route: '/standar-penilaian', permission: 'all' },
      { icon: BookOpenCheck, iconImage: '/icons/menu/tugas-liburan.svg', label: 'Pantau Giat Santri', route: '/tugas-liburan', permission: 'all' },
      { icon: FileText, iconImage: '/icons/menu/tahfidz-target-report.svg', label: 'Laporan Target Tahfizh', route: '/tahfidz-target-report', permission: 'all', isNew: true },
      { icon: ClipboardList, iconImage: '/icons/menu/bank-soal.svg', label: 'SiPelta - Ujian Tahfizh', route: '/bank-soal', permission: 'all' },
      { icon: BookOpenCheck, iconImage: '/icons/menu/bank-soal-tajwid.svg', label: 'SiPelta - Bank Soal Tajwid', route: '/bank-soal-tajwid', permission: 'all', isNew: true },
      { icon: CalendarCheck, iconImage: '/icons/menu/jadwal-ujian-tahfidz.svg', label: 'SiPelta - Jadwal Ujian', route: '/jadwal-ujian-tahfidz', permission: 'all', isNew: true },
      { icon: FileText, iconImage: '/icons/menu/hasil-ujian.svg', label: 'SiPelta - Hasil Ujian', route: '/hasil-ujian', permission: 'all' },
      { icon: FileText, iconImage: '/icons/menu/arsip-ujian.svg', label: 'SiPelta - Arsip Ujian', route: '/arsip-ujian', permission: 'all' },
      { icon: FileText, iconImage: '/icons/menu/certificates.svg', label: 'Sertifikat Tahfizh', route: '/certificates', permission: 'all', isNew: true },
      { icon: FileText, iconImage: '/icons/menu/raport.svg', label: 'Raport Tahfizh', route: '/raport', permission: 'all', isNew: true },
      { icon: BookOpen, iconImage: '/icons/menu/raport-diniyah.svg', label: 'Raport Diniyah', route: '/raport-diniyah', permission: 'all', isNew: true },
      { icon: FileText, iconImage: '/icons/menu/raport.svg', label: 'Raport Kepribadian', route: '/raport-kepribadian', permission: 'all', isNew: true },
      { icon: FileText, iconImage: '/icons/menu/input-nilai-diniyah.svg', label: 'Input Nilai Diniyah', route: '/nilai-diniyah/input_nilai_diniyah.html', permission: 'all', isExternal: true },
      { icon: ClipboardList, iconImage: '/icons/menu/e-koreksi.svg', label: 'E-Koreksi Ujian', route: 'https://main.e-koreksi.pages.dev/', permission: 'all', isExternal: true, isNew: true },
      { icon: GraduationCap, iconImage: '/icons/menu/e-imtihan.svg', label: 'E-Imtihan (CBT)', route: 'https://e-imtihan.online/sso', permission: 'all', isExternal: true, isNew: true },
      { icon: BookOpen, iconImage: '/icons/menu/pemesanan-buku.svg', label: 'Pemesanan Buku Diniyah', route: '/pemesanan-buku', permission: 'all', isNew: true },
    ],
  },
  {
    label: 'Kepengasuhan & Asrama',
    items: [
      { icon: Home, iconImage: '/icons/menu/asrama-management.svg', label: 'Manajemen Asrama & Kamar', route: '/asrama-management', permission: 'admin_asrama' },
      { icon: ShieldCheck, label: 'Muroqobah Asrama', route: '/muroqobah', permission: 'all', isNew: true },
      { icon: BarChart3, label: 'Rekap Muroqobah', route: '/muroqobah-report', permission: 'all', isNew: true },
      { icon: FileText, iconImage: '/icons/menu/laporan-musyrif.svg', label: 'Laporan Koordinator Musyrif', route: '/laporan-musyrif', permission: 'all', isNew: true },
      { icon: ClipboardList, iconImage: '/icons/menu/piket-umum.svg', label: 'Piket Asrama & Kamar', route: '/piket-asrama', permission: 'all', isNew: true },
      { icon: ClipboardList, iconImage: '/icons/menu/piket-umum.svg', label: 'Piket Umum Santri', route: '/piket-umum', permission: 'all' },
      { icon: ShieldAlert, iconImage: '/icons/menu/pelanggaran.svg', label: 'Pelanggaran & Disiplin', route: '/pelanggaran', permission: 'all', isNew: true },
      { icon: ClipboardCheck, label: 'Kedisiplinan', route: '/kedisiplinan', permission: 'all', isNew: true },
      { icon: ArrowLeftRight, iconImage: '/icons/menu/asrama-transfer.svg', label: 'Mutasi & Pindah Kamar', route: '/asrama-transfer', permission: 'admin_asrama', isNew: true },
    ],
  },
  {
    label: 'Kegiatan & Acara',
    items: [
      { icon: CalendarDays, iconImage: '/icons/menu/kalender.svg', label: 'Panitia Kegiatan', route: '/kegiatan-panitia', permission: 'all', isNew: true },
      { icon: PenLine, label: 'Papan Tulis Rapat', route: '/kegiatan-panitia/papan-tulis', permission: 'all', isNew: true },
    ],
  },
  {
    label: 'Laporan & Keuangan',
    items: [
      { icon: CreditCard, iconImage: '/icons/menu/nota-pembayaran.svg', label: 'Nota Pembayaran', route: '/nota-pembayaran', permission: 'all', isNew: true },
      { icon: Ticket, iconImage: '/icons/menu/voucher-jajan.svg', label: 'Voucher Jajan Kantin', route: '/voucher-jajan', permission: 'all', isNew: true },
      { icon: FileText, iconImage: '/icons/menu/giat-lapor.svg', label: 'Lapor Giat Kegiatan', route: '/giat-lapor', permission: 'kepsek_and_superadmin', isNew: true },
      { icon: DollarSign, iconImage: '/icons/menu/rab.svg', label: 'Rencana Anggaran (RAB)', route: '/rab', permission: 'kepsek_and_superadmin', isNew: true },
      { icon: DollarSign, iconImage: '/icons/menu/rab-realization.svg', label: 'Realisasi Anggaran', route: '/rab-realization', permission: 'kepsek_and_superadmin', isNew: true },
      { icon: Mail, iconImage: '/icons/menu/memos.svg', label: 'Surat Memo Internal', route: '/memos', permission: 'kepsek_and_superadmin', isNew: true },
      { icon: Inbox, iconImage: '/icons/menu/memo-yayasan.svg', label: 'Memo untuk Yayasan', route: '/memo-yayasan', permission: 'memo_yayasan', isNew: true },
      { icon: FileText, iconImage: '/icons/menu/surat-yayasan.svg', label: 'Surat untuk Yayasan', route: '/surat-yayasan', permission: 'surat_yayasan', isNew: true },
    ],
  },
  {
    label: 'Kepegawaian',
    items: [
      { icon: Users, iconImage: '/icons/menu/staff-list.svg', label: 'Direktori Kontak Staf', route: '/staff-list', permission: 'all' },
      { icon: UserCheck, iconImage: '/icons/menu/staff-attendance.svg', label: 'Presensi PTK', route: '/staff-attendance', permission: 'all' },
      { icon: CalendarOff, label: 'Izin PTK', route: '/izin-ptk', permission: 'all', isNew: true },
      { icon: ClipboardList, iconImage: '/icons/menu/staff-attendance-report.svg', label: 'Rekap Presensi Harian', route: '/staff-attendance-report', permission: 'all' },
      { icon: CalendarRange, label: 'Rekap Izin PTK', route: '/izin-ptk-yayasan', permission: 'izin_ptk_monitor', isNew: true },
      { icon: Calendar, iconImage: '/icons/menu/jadwal-piket.svg', label: 'Piket Guru', route: '/jadwal-piket', permission: 'all' },
      { icon: Trophy, iconImage: '/icons/menu/keaktifan-guru-tahfizh.svg', label: 'Keaktifan Guru Tahfizh', route: '/keaktifan-guru-tahfizh', permission: 'keaktifan_tahfizh', isNew: true },
      { icon: BookOpen, iconImage: '/icons/menu/tahfidz-supervision.svg', label: 'Supervisi Guru Tahfidz', route: '/tahfidz-supervision', permission: 'supervisi', isNew: true },
      { icon: BookOpen, iconImage: '/icons/menu/general-supervision.svg', label: 'Supervisi Guru & Wali Kelas', route: '/general-supervision', permission: 'supervisi', isNew: true },
      { icon: MessageSquare, iconImage: '/icons/menu/staff-dialog.svg', label: 'Komunikasi Kita', route: '/staff-dialog', permission: 'all' },
    ],
  },
  {
    label: 'Layanan Wali Santri',
    items: [
      { icon: User, iconImage: '/icons/menu/ortu-dashboard.svg', label: 'Pantau Giat Santri', route: '/ortu-dashboard', permission: 'ortu' },
      { icon: BookOpen, iconImage: '/icons/menu/ppak.svg', label: 'PPAK - IC Attauhid', route: '/ppak', permission: 'all' },
      { icon: Bell, iconImage: '/icons/menu/pedoman.svg', label: 'Pedoman Santri', route: '/pedoman', permission: 'all' },
      { icon: BookOpen, iconImage: '/icons/menu/alquran.svg', label: "Al-Qur'an Digital", route: '/alquran/alquran.html', permission: 'all', isExternal: true },
      { icon: BookOpenCheck, iconImage: '/icons/menu/materi-tahsin.svg', label: "Zadut Tilawah (Tahsin)", route: '/materi-tahsin', permission: 'all', isNew: true },
      { icon: Video, iconImage: '/icons/menu/live-stream.svg', label: 'Live Streaming', route: '/live-stream', permission: 'all' },
      { icon: BookOpen, iconImage: '/icons/menu/kajian.svg', label: 'Kajian & Dakwah', route: '/kajian', permission: 'all' },
      { icon: Bell, iconImage: '/icons/menu/radio-dakwah.svg', label: 'Radio Dakwah', route: '/radio-dakwah', permission: 'all' },
      { icon: HeartHandshake, iconImage: '/icons/menu/infaq-basri.svg', label: 'Infaq Basri', route: 'https://basri-infaq.web.app/', permission: 'all', isExternal: true },
      { icon: HeartHandshake, iconImage: '/icons/menu/masjid.svg', label: 'Masjid IC At Tauhid', route: 'https://masjid-icattauhid.web.app/', permission: 'all', isExternal: true },
    ],
  },
  {
    label: 'Pusat Admin',
    items: [
      { icon: Settings, iconImage: '/icons/menu/admin-panel.svg', label: 'Admin Panel', route: '/admin-panel', permission: 'admin' },
      { icon: ShieldCheck, iconImage: '/icons/menu/manajemen-halaqah.svg', label: 'Manajemen Halaqah', route: '/manajemen-halaqah', permission: 'admin', isNew: true },
      { icon: Sparkles, iconImage: '/icons/menu/face-id.svg', label: 'Laboratorium Face ID V.2', route: '/face-id', permission: 'admin', isNew: true },
      { icon: Users, iconImage: '/icons/menu/user-management.svg', label: 'Akun Login & Hak Akses', route: '/user-management', permission: 'admin' },
      { icon: BookOpen, iconImage: '/icons/menu/kelola-kelas.svg', label: 'Kelola Kelas', route: '/kelola-kelas', permission: 'admin', isNew: true },
      { icon: Briefcase, iconImage: '/icons/menu/staff-management.svg', label: 'Data Kepegawaian (TU / HRD)', route: '/staff-management', permission: 'admin' },
      { icon: UserPlus, iconImage: '/icons/menu/ortu-account-manager.svg', label: 'Akun Wali Santri', route: '/ortu-account-manager', permission: 'super_admin' },
      { icon: QrCode, iconImage: '/icons/menu/qr-presensi.svg', label: 'Cetak QR Presensi', route: '/qr-presensi', permission: 'admin' },
      { icon: BookOpenCheck, iconImage: '/icons/menu/absen-ptk.svg', label: 'Scan QR Kegiatan & Piket', route: '/absen-ptk', permission: 'admin' },
      { icon: CalendarCheck, iconImage: '/icons/menu/absen-ptk-dashboard.svg', label: 'Rekap Presensi Kegiatan', route: '/absen-ptk-dashboard', permission: 'admin' },
      { icon: MessageCircle, iconImage: '/icons/menu/broadcast-wa.svg', label: 'Broadcast WA', route: '/broadcast-wa', permission: 'admin', isNew: true },
      { icon: Database, iconImage: '/icons/menu/students.svg', label: 'Database Santri', route: '/students', permission: 'tu' },
      { icon: GraduationCap, iconImage: '/icons/menu/spmb-management.svg', label: 'Manajemen SPMB', route: '/spmb-management', permission: 'tu', isNew: true },
      { icon: Database, iconImage: '/icons/menu/backup-restore.svg', label: 'Backup & Restore', route: '/backup-restore', permission: 'super_admin' },
      { icon: ShieldAlert, iconImage: '/icons/menu/guru-cleanup-tool.svg', label: 'Audit & Sanitasi Data', route: '/guru-cleanup-tool', permission: 'admin', isNew: true },
      { icon: Users, iconImage: '/icons/menu/name-matching.svg', label: 'Name Matching', route: '/name-matching', permission: 'admin' },
      { icon: UserPlus, iconImage: '/icons/menu/bulk-add-members.svg', label: 'Bulk Add Members', route: '/bulk-add-members', permission: 'admin' },
      { icon: QrCode, iconImage: '/icons/menu/generate-qr.svg', label: 'Cetak Kartu Santri & Ujian', route: '/generate-qr', permission: 'admin' },
      { icon: QrCode, iconImage: '/icons/menu/generate-qr-santri.svg', label: 'Download Kartu Santri', route: '/generate-qr-santri', permission: 'tu' },
      { icon: FileText, iconImage: '/icons/menu/ijazah.svg', label: 'Ijazah Tahfizh', route: '/ijazah', permission: 'admin', isNew: true },
    ],
  },
];
