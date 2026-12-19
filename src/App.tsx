import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { LembagaProvider } from './contexts/LembagaContext';
import ErrorBoundary from './components/ErrorBoundary';
import { ConfirmProvider, PromptProvider } from './components/layout';

// Layouts and Route Guards
import AdaptiveLayout from './components/AdaptiveLayout';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import SuperAdminRoute from './components/SuperAdminRoute';
import SupervisionRoute, { SupervisionWriteRoute } from './components/SupervisionRoute';
import AsramaRoute from './components/AsramaRoute';
import KeuanganRoute from './components/KeuanganRoute';
import DynamicMenuAccessRoute from './components/DynamicMenuAccessRoute';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';
import PelanggaranPage from './pages/PelanggaranPage';
import AbsenPage from './pages/AbsenPage';
import StudentDatabasePage from './pages/StudentDatabasePage';
import StudentProfilePage from './pages/StudentProfilePage';
import AddStudentPage from './pages/AddStudentPage';
import GenerateQrPage from './pages/GenerateQrPage';
import StaffManagementPage from './pages/StaffManagementPage';
import GuruCleanupToolPage from './pages/GuruCleanupToolPage';
import StaffListPage from './pages/StaffListPage';
import UserManagementPage from './pages/UserManagementPage';
import ProfilePage from './pages/ProfilePage';
import NotFound from './pages/NotFound';
import BackupRestorePage from './pages/BackupRestorePage';
import OrtuDashboardPage from './pages/OrtuDashboardPage';
import OrtuProfilePage from './pages/OrtuProfilePage';
import PpakPage from './pages/PpakPage';
import MuroqobahPage from './pages/MuroqobahPage';
import MuroqobahReportPage from './pages/MuroqobahReportPage';
import LiveStreamPage from './pages/LiveStreamPage';
import StaffDialogPage from './pages/StaffDialogPage';
import CurriculumPage from './pages/CurriculumPage';
import KalenderPage from './pages/KalenderPage';
import RedaksiPengumumanPage from './pages/RedaksiPengumumanPage';
import PedomanPage from './pages/PedomanPage';
import RadioDakwahPage from './pages/RadioDakwahPage';
import TataTertibHalaqahPage from './pages/TataTertibHalaqahPage';
import SopGuruTahfizhPage from './pages/SopGuruTahfizhPage';
import SopAlurHalaqahPage from './pages/SopAlurHalaqahPage';
import KajianPage from './pages/KajianPage';
import TugasLiburanPage from './pages/TugasLiburanPage';
import StudentAttendanceReportPage from './pages/StudentAttendanceReportPage';
import NfcAbsenPage from './pages/NfcAbsenPage';
import NfcRegistrationPage from './pages/NfcRegistrationPage';
import KasSantriPage from './pages/KasSantriPage';

// Tahfidz Supervision Pages
import TahfidzSupervisionListPage from './pages/TahfidzSupervisionListPage';
import TahfidzSupervisionFormPage from './pages/TahfidzSupervisionFormPage';
import TahfidzSupervisionViewPage from './pages/TahfidzSupervisionViewPage';
import TahfidzSupervisionSchedulePage from './pages/TahfidzSupervisionSchedulePage';
import TahfidzAnnualSchedulePage from './pages/TahfidzAnnualSchedulePage';

// General Teacher & Wali Kelas Supervision Pages
import GeneralSupervisionListPage from './pages/GeneralSupervisionListPage';
import GeneralSupervisionFormPage from './pages/GeneralSupervisionFormPage';
import GeneralSupervisionViewPage from './pages/GeneralSupervisionViewPage';

// Giat Lapor, RAB, & Memo Pages
import ReportsPage from './pages/ReportsPage';
import CreateReportPage from './pages/CreateReportPage';
import ViewReportPage from './pages/ViewReportPage';
import RABListPage from './pages/RABListPage';
import RABPage from './pages/RABPage';
import RABRealizationPage from './pages/RABRealizationPage';
import MemoListPage from './pages/MemoListPage';
import MemoFormPage from './pages/MemoFormPage';
import MemoYayasanPage from './pages/MemoYayasanPage';
import SuratYayasanPage from './pages/SuratYayasanPage';
import PanitiaKegiatanPage from './pages/PanitiaKegiatanPage';
import PanitiaKegiatanDetailPage from './pages/PanitiaKegiatanDetailPage';
import PapanTulisPage from './pages/PapanTulisPage';

// Additional Pages for Sidebar Navigation
import BroadcastWaPage from './pages/BroadcastWaPage';
import TahfidzDashboardPage from './pages/TahfidzDashboardPage';
import BankSoalPage from './pages/BankSoalPage';
import HasilUjianPage from './pages/HasilUjianPage';
import ArsipUjianPage from './pages/ArsipUjianPage';
import JadwalUjianTahfidzPage from './pages/JadwalUjianTahfidzPage';
import CertificatePage from './pages/CertificatePage';
import RaportPage from './pages/RaportPage';
import RaportDiniyahPage from './pages/RaportDiniyahPage';
import RaportKepribadianPage from './pages/RaportKepribadianPage';
import IjazahPage from './pages/IjazahPage';
import TahfidzTargetReportPage from './pages/TahfidzTargetReportPage';
import MonitoringTahfidzPage from './pages/MonitoringTahfidzPage';
import StandarPenilaianPage from './pages/StandarPenilaianPage';
import SpmbManagementPage from './pages/SpmbManagementPage';
import HalaqahPage from './pages/HalaqahPage';
import HalaqahSayaPage from './pages/HalaqahSayaPage';
import ManajemenHalaqahAdminPage from './pages/ManajemenHalaqahAdminPage';
import HalaqahSorePage from './pages/HalaqahSorePage';
import HalaqahSoreDetailPage from './pages/HalaqahSoreDetailPage';
import BankSoalGuidePage from './pages/BankSoalGuidePage';
import BankSoalGuideMobilePage from './pages/BankSoalGuideMobilePage';
import PanduanUjianKelas7Page from './pages/PanduanUjianKelas7Page';
import PiketWeekendPage from './pages/PiketWeekendPage';
import PiketUmumPage from './pages/PiketUmumPage';
import PiketAsramaPage from './pages/PiketAsramaPage';
import PiketReportPage from './pages/PiketReportPage';
import JadwalPiketSchedulerPage from './pages/admin/JadwalPiketSchedulerPage';
import AsramaManagementPage from './pages/AsramaManagementPage';
import StaffAttendancePage from './pages/StaffAttendancePage';
import QrPresensiPage from './pages/QrPresensiPage';
import AbsenPtkPage from './pages/AbsenPtkPage';
import IzinPtkPage from './pages/IzinPtkPage';
import RekapIzinPtkPage from './pages/RekapIzinPtkPage';
import KedisiplinanPage from './pages/kedisiplinan/KedisiplinanPage';
import AbsenPtkDashboardPage from './pages/AbsenPtkDashboardPage';
import StaffAttendanceReportPage from './pages/StaffAttendanceReportPage';
import KeaktifanGuruTahfizhPage from './pages/KeaktifanGuruTahfizhPage';
import AdminPanelPage from './pages/AdminPanelPage';
import NameMatchingToolPage from './pages/NameMatchingToolPage';
import BulkAddMembersPage from './pages/BulkAddMembersPage';
import AsramaTransferPage from './pages/AsramaTransferPage';
import OrtuAccountManagerPage from './pages/OrtuAccountManagerPage';
import TahfidzSyncPage from './pages/TahfidzSyncPage';
import KelolaKelasPage from './pages/KelolaKelasPage';
import LeaderboardTvPage from './pages/LeaderboardTvPage';
import SubjectManagementPage from './pages/SubjectManagementPage';
import JadwalPelajaranPage from './pages/JadwalPelajaranPage';
import PemesananBukuPage from './pages/PemesananBukuPage';
import AiChatbotPage from './pages/AiChatbotPage';
import NotaPembayaranPage from './pages/NotaPembayaranPage';
import VoucherJajanPage from './pages/VoucherJajanPage';
import PedomanOrtuPage from './pages/PedomanOrtuPage';
import { FaceIDDashboard } from './pages/FaceIDDashboard';
import SelectLembagaPage from './pages/SelectLembagaPage';
import MateriTahsinPage from './pages/MateriTahsinPage';
import LaporanKoordinatorMusyrifPage from './pages/LaporanKoordinatorMusyrifPage';
import DocsIntegrationApiPage from './pages/DocsIntegrationApiPage';
import ArabiyyahHubPage from './pages/arabiyyah/ArabiyyahHubPage';
import ArabiyyahKelolaPage from './pages/arabiyyah/ArabiyyahKelolaPage';
import MutabaahLughahPage from './pages/arabiyyah/MutabaahLughahPage';
import PendaftaranKegiatanPage from './pages/PendaftaranKegiatanPage';
import JadwalPesertaPage from './pages/JadwalPesertaPage';
import SiaranKegiatanPage from './pages/SiaranKegiatanPage';

const AppRoutes = () => {
  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/select-lembaga" element={<SelectLembagaPage />} />
        <Route path="/pilih-lembaga" element={<SelectLembagaPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        {/* Formulir pendaftaran peserta acara — publik, tautan dibagikan panitia. */}
        <Route path="/daftar/:id" element={<PendaftaranKegiatanPage />} />
        {/* Jadwal peserta terdaftar — publik, diverifikasi kode + nomor WhatsApp. */}
        <Route path="/jadwal/:id" element={<JadwalPesertaPage />} />
        {/* Siaran kegiatan — layar proyektor bersama, tautan dibagikan panitia. */}
        <Route path="/siaran/:id" element={<SiaranKegiatanPage />} />
        <Route path="/materi-tahsin-public" element={<MateriTahsinPage />} />
        <Route path="/docs/integration-api" element={<DocsIntegrationApiPage />} />
        <Route path="/docs/api" element={<DocsIntegrationApiPage />} />
        <Route path="/docs" element={<Navigate to="/docs/integration-api" replace />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DynamicMenuAccessRoute />}>
          {/* Full Screen Pages without Sidebar Layout */}
          <Route path="/leaderboard-tv" element={<LeaderboardTvPage />} />

          <Route element={<AdaptiveLayout />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/ai-chatbot" element={<AiChatbotPage />} />
            <Route path="/ppak" element={<PpakPage />} />
            <Route path="/materi-tahsin" element={<MateriTahsinPage />} />
            <Route path="/tahsin" element={<MateriTahsinPage />} />
            <Route path="/modul-tahsin" element={<MateriTahsinPage />} />
            <Route path="/kurikulum-tahsin" element={<MateriTahsinPage />} />
            <Route element={<ProtectedRoute allowedRoles={['ortu']} />}>
              <Route path="/ortu-dashboard" element={<OrtuDashboardPage />} />
              <Route path="/ortu-profile" element={<OrtuProfilePage />} />
              <Route path="/pedoman-ortu" element={<PedomanOrtuPage />} />
            </Route>
            <Route path="/live-stream" element={<LiveStreamPage />} />
            <Route path="/staff-dialog" element={<StaffDialogPage />} />
            <Route path="/curriculum" element={<CurriculumPage />} />
            <Route path="/kalender" element={<KalenderPage />} />
            <Route path="/kalender-pendidikan" element={<KalenderPage defaultTab="academic" />} />
            <Route path="/kalender-akademik" element={<KalenderPage defaultTab="academic" />} />
            <Route path="/redaksi-pengumuman" element={<RedaksiPengumumanPage />} />
            <Route path="/pedoman" element={<PedomanPage />} />
            <Route path="/radio-dakwah" element={<RadioDakwahPage />} />
            <Route path="/kajian" element={<KajianPage />} />
            <Route path="/tata-tertib-halaqah" element={<TataTertibHalaqahPage />} />
            <Route path="/sop-guru-tahfizh" element={<SopGuruTahfizhPage />} />
            <Route path="/sop-alur-halaqah" element={<SopAlurHalaqahPage />} />
            <Route path="/tugas-liburan" element={<TugasLiburanPage />} />
            {/* Laporan Koordinator Musyrif — halaman inline di dalam kerangka SiPAKSa */}
            <Route path="/laporan-musyrif" element={<LaporanKoordinatorMusyrifPage />} />
            <Route path="/laporan-koordinator-musyrif" element={<LaporanKoordinatorMusyrifPage />} />
            <Route path="/musyrif" element={<LaporanKoordinatorMusyrifPage />} />
            <Route path="/pelanggaran" element={<PelanggaranPage />} />
            <Route path="/kedisiplinan" element={<KedisiplinanPage />} />
            <Route path="/absen" element={<AbsenPage />} />
            <Route path="/absensi" element={<AbsenPage />} />
            <Route path="/izin-ptk" element={<IzinPtkPage />} />
            {/* Rekap izin PTK lintas lembaga — baca-saja untuk yayasan/kepsek/admin.
                Hak akses dijaga halaman (src/lib/izinPtkAccess.ts) dan Worker. */}
            <Route path="/izin-ptk-yayasan" element={<RekapIzinPtkPage />} />
            <Route path="/nfc-absen" element={<NfcAbsenPage />} />
            <Route path="/kas-santri" element={<KasSantriPage />} />
            <Route path="/tabungan-santri" element={<KasSantriPage />} />
            <Route path="/uang-saku" element={<KasSantriPage />} />

            {/* Attendance Report Routes */}
            <Route path="/rekap-absen" element={<StudentAttendanceReportPage />} />
            <Route path="/student-attendance-report" element={<StudentAttendanceReportPage />} />

            <Route path="/students" element={<StudentDatabasePage />} />
            <Route path="/students/:studentName" element={<StudentProfilePage />} />
            <Route path="/spmb-management" element={<SpmbManagementPage />} />
            <Route path="/profile" element={<ProfilePage />} />

            {/* Supervision Routes (Only Admin Utama, Kepala Sekolah, Kesiswaan) */}
            <Route element={<SupervisionRoute />}>
              <Route path="/tahfidz-supervision" element={<TahfidzSupervisionListPage />} />
              <Route element={<SupervisionWriteRoute />}>
                <Route path="/tahfidz-supervision/new" element={<TahfidzSupervisionFormPage />} />
                <Route path="/tahfidz-supervision/edit/:id" element={<TahfidzSupervisionFormPage />} />
                <Route path="/general-supervision/new" element={<GeneralSupervisionFormPage />} />
                <Route path="/general-supervision/edit/:id" element={<GeneralSupervisionFormPage />} />
              </Route>
              <Route path="/tahfidz-supervision/view/:id" element={<TahfidzSupervisionViewPage />} />
              <Route path="/tahfidz-supervision-schedule" element={<TahfidzSupervisionSchedulePage />} />
              <Route path="/tahfidz-annual-schedule" element={<TahfidzAnnualSchedulePage />} />

              <Route path="/general-supervision" element={<GeneralSupervisionListPage />} />
              <Route path="/general-supervision/view/:id" element={<GeneralSupervisionViewPage />} />
            </Route>

            {/* Giat Lapor, RAB, & Memo Routes (Only Kepsek & Super Admin) */}
            <Route element={<KeuanganRoute />}>
              <Route path="/giat-lapor" element={<ReportsPage />} />
              <Route path="/giat-lapor/new" element={<CreateReportPage />} />
              <Route path="/giat-lapor/edit/:id" element={<CreateReportPage />} />
              <Route path="/giat-lapor/view/:id" element={<ViewReportPage />} />
              <Route path="/rab" element={<RABListPage />} />
              <Route path="/rab/new" element={<RABPage />} />
              <Route path="/rab/edit/:id" element={<RABPage />} />
              <Route path="/rab-realization" element={<RABRealizationPage />} />
              <Route path="/memos" element={<MemoListPage />} />
              <Route path="/memos/new" element={<MemoFormPage />} />
              <Route path="/memos/edit/:id" element={<MemoFormPage />} />
            </Route>

            {/* Inbox Memo Yayasan — baca-saja, di luar KeuanganRoute.
                Penjagaan hak akses dilakukan halaman (src/lib/memoAccess.ts). */}
            <Route path="/memo-yayasan" element={<MemoYayasanPage />} />

            {/* Arsip Surat Resmi / kotak masuk Yayasan — hak akses dijaga
                halaman (src/lib/suratAccess.ts) dan ditegakkan di Worker. */}
            <Route path="/surat-yayasan" element={<SuratYayasanPage />} />

            {/* Panitia Kegiatan — semua staf boleh membaca; hak ubah ditegakkan Worker. */}
            <Route path="/kegiatan-panitia" element={<PanitiaKegiatanPage />} />
            <Route path="/kegiatan-panitia/papan-tulis" element={<PapanTulisPage />} />
            <Route path="/kegiatan-panitia/:id" element={<PanitiaKegiatanDetailPage />} />

            <Route path="/nota-pembayaran" element={<NotaPembayaranPage />} />
            <Route path="/voucher-jajan" element={<VoucherJajanPage />} />
            <Route path="/monitor-tahfidz" element={<TahfidzDashboardPage />} />
            <Route path="/monitoring-tahfidz" element={<MonitoringTahfidzPage />} />
            <Route path="/bank-soal" element={<BankSoalPage />} />
            <Route path="/jadwal-ujian-tahfidz" element={<JadwalUjianTahfidzPage />} />
            <Route path="/hasil-ujian" element={<HasilUjianPage />} />
            <Route path="/arsip-ujian" element={<ArsipUjianPage />} />
            <Route path="/certificates" element={<CertificatePage />} />
            <Route path="/raport" element={<RaportPage />} />
            <Route path="/raport-diniyah" element={<RaportDiniyahPage />} />
            <Route path="/raport-kepribadian" element={<RaportKepribadianPage />} />
            <Route path="/halaqah-saya" element={<HalaqahSayaPage />} />
            <Route path="/manajemen-halaqah" element={<ManajemenHalaqahAdminPage />} />
            <Route path="/halaqah" element={<HalaqahPage />} />
            <Route path="/halaqah-sore" element={<HalaqahSorePage />} />
            <Route path="/halaqah-sore/:id" element={<HalaqahSoreDetailPage />} />
            <Route path="/tahfidz-target-report" element={<TahfidzTargetReportPage />} />
            <Route path="/standar-penilaian" element={<StandarPenilaianPage />} />
            <Route path="/schedule-builder" element={<Navigate to="/jadwal-pelajaran" replace />} />
            <Route path="/jadwal-pelajaran" element={<JadwalPelajaranPage />} />
            <Route path="/pemesanan-buku" element={<PemesananBukuPage />} />
            <Route path="/bank-soal-guide" element={<BankSoalGuidePage />} />
            <Route path="/bank-soal-guide/hp" element={<BankSoalGuideMobilePage />} />
            <Route path="/bank-soal-tajwid" element={<PanduanUjianKelas7Page />} />
            <Route path="/panduan-ujian-kelas-7" element={<PanduanUjianKelas7Page />} />

            {/* Pusat Bahasa Arab (modul Arabiyyah; data di D1 via /api/arabiyyah) */}
            <Route path="/arabiyyah" element={<ArabiyyahHubPage />} />
            <Route path="/arabiyyah/mutabaah" element={<MutabaahLughahPage />} />
            <Route path="/arabiyyah/kelola" element={<ArabiyyahKelolaPage />} />

            {/* General Monitoring & Piket Routes */}
            <Route path="/piket-weekend" element={<PiketWeekendPage />} />
            <Route path="/piket-umum" element={<PiketUmumPage />} />
            <Route path="/piket-asrama" element={<PiketAsramaPage />} />
            <Route path="/piket" element={<PiketReportPage />} />
            <Route path="/muroqobah" element={<MuroqobahPage />} />
            <Route path="/muroqobah-report" element={<MuroqobahReportPage />} />
            <Route path="/jadwal-piket" element={<JadwalPiketSchedulerPage />} />

            {/* General Kepegawaian Routes */}
            <Route path="/staff-list" element={<StaffListPage />} />
            <Route path="/staff-attendance" element={<StaffAttendancePage />} />
            <Route path="/staff-attendance-report" element={<StaffAttendanceReportPage />} />
            {/* Keaktifan guru tahfizh: peringkat utk Kabid/Admin/Kepsek, rekap diri utk guru.
                Gate per peran ada di halaman (src/lib/keaktifanAccess.ts), data dari Worker. */}
            <Route path="/keaktifan-guru-tahfizh" element={<KeaktifanGuruTahfizhPage />} />

            {/* Route Cetak / Download Kartu Santri */}
            <Route path="/generate-qr-santri" element={<GenerateQrPage />} />
            <Route path="/cetak-kartu" element={<GenerateQrPage />} />
            <Route path="/face-id" element={<FaceIDDashboard />} />
            
            {/* Admin Routes */}
            <Route element={<AdminRoute />}>
              <Route path="/add-student" element={<AddStudentPage />} />
              <Route path="/kelola-kelas" element={<KelolaKelasPage />} />
              <Route path="/generate-qr" element={<GenerateQrPage />} />
              <Route path="/staff-management" element={<StaffManagementPage />} />
              <Route path="/guru-cleanup-tool" element={<GuruCleanupToolPage />} />
              <Route path="/backup-restore" element={<BackupRestorePage />} />

              {/* Admin Kesantrian & Tahfizh Routes */}
              <Route path="/broadcast-wa" element={<BroadcastWaPage />} />
              <Route path="/ijazah" element={<IjazahPage />} />
              <Route path="/subject-management" element={<SubjectManagementPage />} />

              {/* Admin Kepegawaian Routes */}
              <Route path="/qr-presensi" element={<QrPresensiPage />} />
              <Route path="/absen-ptk" element={<AbsenPtkPage />} />
              <Route path="/absen-ptk-dashboard" element={<AbsenPtkDashboardPage />} />

              {/* Admin System Routes */}
              <Route path="/admin" element={<AdminPanelPage />} />
              <Route path="/admin-panel" element={<AdminPanelPage />} />
              <Route path="/name-matching" element={<NameMatchingToolPage />} />
              <Route path="/bulk-add-members" element={<BulkAddMembersPage />} />
              <Route path="/asrama-transfer" element={<AsramaTransferPage />} />
            </Route>

            {/* Super Admin Routes */}
            <Route element={<SuperAdminRoute />}>
              <Route path="/nfc-registrasi" element={<NfcRegistrationPage />} />
              <Route path="/user-management" element={<UserManagementPage />} />
              <Route path="/ortu-account-manager" element={<OrtuAccountManagerPage />} />
              <Route path="/sync-tahfidz" element={<TahfidzSyncPage />} />
            </Route>

            {/* Dormitory Admin Routes */}
            <Route element={<AsramaRoute />}>
              <Route path="/asrama-management" element={<AsramaManagementPage />} />
            </Route>
          </Route>
          </Route>
        </Route>

        {/* Fallback Route */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
};

const App = () => (
  <ErrorBoundary>
    <ConfirmProvider>
      <PromptProvider>
        <AuthProvider>
          <NotificationProvider>
            <LembagaProvider>
              <AppRoutes />
            </LembagaProvider>
          </NotificationProvider>
        </AuthProvider>
      </PromptProvider>
    </ConfirmProvider>
  </ErrorBoundary>
);

export default App;