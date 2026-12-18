# Audit UI - Baseline

Dibuat: 2026-12-05T06:35:46.323Z

Dihasilkan oleh `npm run ui:audit -- --out docs/ui-audit-baseline.md`.
Angka ini adalah baseline Fase 0; target migrasi menurunkan kolom alert/confirm,
table mentah, min-h-screen, dan warna hardcoded di halaman non-cetak.

## Ringkasan

| Metrik | Jumlah |
| --- | ---: |
| Halaman diperiksa | 127 |
| Baris kode halaman | 155240 |
| alert()/confirm() | 329 |
| prompt() | 8 |
| <table> mentah | 74 |
| min-h-screen/h-screen | 76 |
| font-black | 1438 |
| kelas palet hardcoded | 15191 |
| inline style warna | 1076 |
| hex warna | 2271 |
| bg-white tanpa dark: | 722 |
| <PageHeader> | 0 |

## 20 halaman prioritas

| File | Baris | Alert | Prompt | Table | min-h | Palet | Inline | Hex | Keterangan |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| BankSoalPage.tsx | 9585 | 43 | 0 | 0 | 1 | 6 | 335 | 626 | cetak |
| HasilUjianPage.tsx | 6314 | 56 | 0 | 1 | 1 | 6 | 152 | 162 | cetak |
| IjazahPage.tsx | 2670 | 39 | 0 | 7 | 1 | 379 | 17 | 48 | cetak |
| OrtuProfilePage.tsx | 1454 | 1 | 0 | 1 | 0 | 1 | 138 | 293 | - |
| UserManagementPage.tsx | 2889 | 8 | 0 | 0 | 0 | 3 | 66 | 127 | - |
| SpmbManagementPage.tsx | 4625 | 9 | 0 | 3 | 1 | 509 | 25 | 42 | - |
| HalaqahPage.tsx | 5620 | 4 | 0 | 4 | 1 | 748 | 0 | 0 | - |
| ArsipUjianPage.tsx | 589 | 12 | 0 | 0 | 1 | 6 | 13 | 11 | cetak |
| PanduanUjianKelas7Page.tsx | 4789 | 6 | 0 | 1 | 1 | 848 | 0 | 26 | cetak |
| PpakPage.tsx | 6607 | 3 | 2 | 11 | 1 | 786 | 2 | 15 | - |
| CertificatePage.tsx | 1487 | 9 | 0 | 0 | 2 | 204 | 0 | 1 | cetak |
| MemoListPage.tsx | 643 | 11 | 0 | 1 | 0 | 71 | 0 | 0 | - |
| KalenderPage.tsx | 2995 | 8 | 0 | 0 | 0 | 416 | 0 | 2 | - |
| CurriculumPage.tsx | 1380 | 7 | 0 | 2 | 1 | 178 | 2 | 27 | - |
| OrtuDashboardPage.tsx | 4201 | 6 | 0 | 0 | 0 | 653 | 0 | 12 | - |
| PedomanPage.tsx | 984 | 1 | 0 | 0 | 0 | 26 | 42 | 67 | - |
| RedaksiPengumumanPage.tsx | 1499 | 9 | 0 | 0 | 1 | 215 | 0 | 12 | - |
| LoginPage.tsx | 1201 | 0 | 0 | 0 | 0 | 0 | 42 | 72 | publik |
| StudentDatabasePage.tsx | 3169 | 6 | 0 | 0 | 0 | 529 | 0 | 0 | - |
| AsramaManagementPage.tsx | 2317 | 3 | 0 | 2 | 0 | 243 | 0 | 0 | - |

## Catatan

- Halaman bertanda `cetak` dikecualikan dari target warna/tabel karena memuat
  pratinjau dokumen (ijazah, raport, sertifikat, bank soal, memo).
- Halaman `publik` memakai shell sendiri (landing/login) dan tidak dihitung
  sebagai pelanggaran palet.
- `bg-white tanpa dark:` dihitung per baris dan hanya indikator awal;
  audit visual tetap diperlukan.
- Sejak 2026-12-05 kolom `alert/confirm` hanya menghitung dialog bawaan
  browser; `await confirm({...})` dari `ConfirmProvider` tidak lagi dihitung.
  Angka 329 pada tabel atas adalah metrik lama, jadi bandingkan tren setelah
  tanggal tersebut dengan angka baru (248 setelah migrasi batch 1–2 Fase 2).
- Tokenisasi palet batch 2 (2026-12-05): palet enam halaman turun
  3.468 → 321 (−91%). Asrama 243→11, OrtuDashboard 653→119,
  StudentDatabase 529→28, Spmb 509→84, Halaqah 748→38, Ppak 786→41.
  Sisa kelas palet hanya gradient, teks di atas permukaan gelap, dan overlay
  modal yang sengaja dipertahankan.
- Fase 3 batch 1 (modul jadwal, 2026-12-05): JadwalUjianTahfidzPage dialog
  4→0 dan palet 281→26; JadwalPelajaranPage dialog 1→0 dan palet 30→5.
  Warna tetap dipertahankan pada lembar cetak (border/teks hitam di atas
  kertas putih) dan gradient identitas. Global alert 248→243.
- QA visual peramban (2026-12-05, CDP 1440×900, terang/gelap): delapan halaman
  staf lolos render tanpa error React. Dua regresi tokenisasi ditemukan dan
  diperbaiki: StudentDatabasePage & AsramaManagementPage memakai permukaan
  `bg-white` tanpa varian gelap sehingga teks token terang tak terbaca —
  kini `bg-card` (tampilan terang identik). Selain itu `text-white` di atas
  `bg-primary/info/success` (warna terang di tema gelap) diganti ke
  `text-primary-foreground/info-foreground/success-foreground` pada enam
  halaman batch 2. Artefak tangkapan layar "pudar" ternyata animasi masuk
  halaman; skrip uji kini mematikan animasi sebelum menangkap.
- QA responsif (2026-12-05, lebar 360/390/768/1024/1440): delapan halaman staf
  tidak memiliki overflow horizontal (scrollWidth = clientWidth). Perbaikan
  yang dilakukan: tab utama Halaqah & Asrama bertumpuk di <640px (sebelumnya
  label saling menimpa), toolbar Data Santri (pengalih tab dapat di-scroll,
  baris pencarian wrap), dan baris aksi filter Halaqah melebar penuh di
  mobile. Judul top bar disembunyikan di <420px karena terpotong; judul
  halaman tetap tampil di konten. Tabel dan grid jadwal memang bergulir di
  dalam kontainernya (bukan overflow body).
- Konsistensi tab (2026-12-05): pola tab kanonik tunggal di
  `src/components/ui/tabs.tsx` — rel `h-10 rounded-xl bg-muted/60 p-1` yang bisa
  di-scroll horizontal, pil `h-8 rounded-lg text-xs font-bold`, aktif
  `bg-primary text-primary-foreground`. Tinggi rel dinaikkan dari `h-9` ke
  `h-10` dan `overflow-y-hidden` ditambahkan karena `p-1 + h-8 = 40px`
  memunculkan scrollbar vertikal kecil di ujung rel. Semua `TabsList` halaman
  disederhanakan menjadi `w-full` (17 penggantian di 12 halaman + 2 komponen);
  override warna per-tab dihapus di DataCleanup, ForceCleanup, ScheduleBuilder,
  GuruCleanup, GenerateQr, OrtuDashboard, dan ViolationType. Aksen semantik
  tetap dipertahankan: Tahfidz/Promosi = info, Disiplin = destructive,
  Halaqah smart-builder = info. Navigasi tab kustom SPMB serta tab utama &
  sub-tab Jadwal Ujian diselaraskan ke geometri yang sama. Tab aktivitas Rekap
  Absen tetap berupa kartu selector, tetapi `sm:min-w-0` dikembalikan menjadi
  min-width 140px agar tidak terpotong di lebar 768.
- Audit tab (2026-12-05): 111 rute staf diuji pada 360/390/768 — 0 tab
  bertumpuk, 0 terpotong. Pemeriksa overlap diubah menjadi per-baris karena
  temuan awal di `/rekap-absen` dan `/student-attendance-report` berasal dari
  grid kartu dua kolom, bukan tab yang saling menimpa. Desain tab khas halaman
  (kartu tab Kas & Uang Saku, tab gelap Dashboard/FaceID, chip Pelanggaran)
  sengaja tidak diubah.
- Tema terang/gelap (2026-12-05): tombol tunggal `ThemeToggle`
  (`src/components/ThemeToggle.tsx`, next-themes) dipasang di header
  `SidebarLayout` dan `ParentLayout`; ikon menunjukkan mode aktif (matahari =
  terang, bulan = gelap), klik berganti mode untuk semua halaman. `/absen`
  sebelumnya gelap hardcoded (`bg-[#0b1120]`, `slate-900` di AbsenPage,
  AttendanceFilters, AttendanceList) sehingga tidak ikut tema; ketiganya
  dikonversi ke token (`bg-card`/`bg-background`/`border-border`/`text-foreground`
  + varian `dark:` untuk aksen status). `InstitutionFilterButtons` mendapat
  `theme="auto"` untuk chip yang mengikuti tema.
- Audit warna gelap hardcoded lanjutan (2026-12-05): dua halaman operasional
  yang masih gelap total dikonversi ke token — `/nfc-absen`
  (`NfcAbsenPage.tsx`) dan `/nfc-registrasi` (`NfcRegistrationPage.tsx`).
  Kartu mockup NFC di `/nfc-registrasi` sengaja tetap gelap karena berfungsi
  sebagai pratinjau desain kartu fisik. Overlay hasil scan layar penuh dan
  header kiosk/TV di `/nfc-absen` juga dibiarkan gelap (pengalaman TV).
  Kartu "Jadwal Kembali ke Pondok" di `OrtuDashboardPage` dikonversi dari
  `bg-slate-900` ke `bg-card` + `dark:` variants.
  Halaman yang sengaja gelap permanen (bukan bug tema): FaceID lab,
  Leaderboard TV, Live Stream, studio Redaksi, portal Pilih Lembaga, dan
  AI Chatbot bertema gelap. Sisa aksen gelap kecil (kepala tabel
  `bg-slate-800 text-white`, chip piket aktif, tombol view toggle) adalah
  aksen desain, bukan halaman gelap; dapat diseragamkan bila diminta.
- Seragamkan sisa aksen gelap (2026-12-05): aksen gelap kecil di halaman
  terang diselaraskan ke token. Kepala tabel dan kepala dialog/sheet
  `bg-slate-800/900 text-white` → `bg-muted text-foreground` (+
  `border-b border-border`); chip/toggle/pil aktif → `bg-primary
  text-primary-foreground` (halaman terang) atau `bg-foreground
  text-background` (halaman yang sudah token-aware); tombol aksi solid gelap
  → `bg-primary hover:bg-primary/90`; tombol status bertint gelap
  `bg-*-950/40` → `bg-*-500/10` + `text-*-700 dark:text-*-300`. Sasaran:
  ExamCardGenerator (kepala konfigurasi + 4 toggle orientasi), ExamSeatingPlan
  Modal (pil ruang + tombol ZIP), BulkQrGenerator, piket (kalender, add modal,
  dashboard, asrama), StudentDatabase, Halaqah (bar pilih massal + kepala
  dialog detail, wrapper dialog `bg-white` → `bg-card`), Curriculum,
  HalaqahSaya, AdminPanel + CardTemplateManager, Quick/Bulk Pelanggaran,
  ScheduleSettings, SPMB, Raport Kepribadian, Data/Guru Cleanup, Ppak (CSV),
  Pemesanan Buku, Ijazah, Kas Santri (kartu fallback scanner QR), Jadwal
  Piket (kartu selesai), Panduan Ujian Kelas 7 (bar sticky), dan aplikasi
  Laporan Musyrif (tombol Salin WA, kepala arsip/modal, badge, toast).
  Tetap gelap: mockup kartu NFC, kartu contoh ujian navy-gold, overlay
  kamera/scan, TV/Leaderboard, Live Stream, studio Redaksi, portal Pilih
  Lembaga, AI Chatbot, blok kode, scrim modal, dan hero brand. Verifikasi:
  tsc 678 (baseline) + CDP terang/gelap pada /generate-qr-santri (tab kartu
  ujian), /halaqah (dialog detail), /curriculum.
- Mode fokus Laporan Musyrif ikut tema (2026-12-05): `/laporan-musyrif`
  (tanpa sidebar, jadi tanpa tombol tema bawaan) kini menampilkan
  `ThemeToggle` di header hijau dan seluruh permukaan formulir memakai token
  (`bg-background`/`bg-card`, `border-border`, `text-foreground`,
  `text-muted-foreground`, `bg-muted/50`, `bg-background` untuk
  input/select/textarea). Badge status emerald/amber/rose diberi varian
  `dark:`. Modal Roster Presensi, Buku Pedoman (Bab V), dan Arsip ikut
  token; header hijau brand, scrim modal gelap, tombol putih "Laporan Baru",
  dan layar auth pra-login dibiarkan. Aturan `@media print` ditambah
  pemaksa latar putih + teks `#111` agar cetak dari mode gelap tetap
  terbaca. Komponen section lama yang tidak terpakai
  (Kehadiran/SantriPerhatian/MasalahAsrama/Rekomendasi/Evaluasi + dropdown)
  ikut ditokenkan. Verifikasi: tsc 678 (baseline) + CDP terang/gelap
  `/laporan-musyrif` (form, modal roster, modal pedoman, modal arsip).
- Profil Wali Santri ikut tema (2026-12-05): `/ortu-profile` sebelumnya
  seluruhnya inline style hex terang (0 varian gelap). Warna netral kini
  memakai token di inline style (`hsl(var(--background|card|foreground|
  muted|muted-foreground|border))`, `hsl(var(--muted)/0.5)` untuk panel dan
  input edit), sedangkan elemen bertint memakai kelas + varian `dark:`
  (ikon/tile dan tombol `emerald-50 dark:bg-emerald-500/10`, badge email
  berubah amber, kotak error merah). Kartu avatar, kartu info, kartu santri,
  tabel biodata, dan dua modal (Edit Data Santri + Tautkan Anak Lain) diberi
  `border-border`. Header hijau brand, gradient halaman edit/loading, avatar
  gradient, teks putih di atas gradient, tombol solid hijau, badge lembaga
  (SDITA merah/SMPITA hijau/SMAITA biru/MTA ungu), scrim modal, dan tombol
  keluar merah dibiarkan. `window.confirm` keluar diganti dialog konfirmasi
  global. Verifikasi: tsc 678 (baseline); audit metrik hex 41 (sisa brand &
  badge). QA visual terang/gelap halaman ini BELUM diambil karena rute
  `/ortu-profile` khusus role `ortu` dan sesi Chrome saat audit adalah staf
  (dialihkan ke `/home`).
- Fase 3 batch 2 (modul ujian cetak, 2026-12-06): dialog bawaan browser
  dihapus di tiga halaman — BankSoalPage 43→0, HasilUjianPage 56→0,
  IjazahPage 39→0 (global alert/confirm 243→105). Konfirmasi kini memakai
  `useConfirm()` (`title`/`description`/`confirmLabel`/`tone`) dan
  notifikasi memakai `useToast()`. Alur bisnis, struktur soal, dan aturan
  `@media print` tidak diubah; tabel mentah serta warna cetak di ketiga
  halaman dipertahankan karena merupakan lembar ijazah/hasil ujian yang
  dirender ke PDF. Verifikasi: `tsc -p tsconfig.app.json` tetap 678 dan
  tidak ada error baru pada baris yang dimigrasikan.
- Fase 3 batch 3 (Sertifikat, 2026-12-06): `CertificatePage` 9→0 dialog
  bawaan (global 105→96). Peringatan template belum siap, unduhan kosong,
  dan kegagalan cetak/batch/generate kustom kini memakai `useToast()`;
  konfirmasi batch download memakai `useConfirm()`. Alur `CertificateGenerator`
  dan gaya cetak tidak berubah. Verifikasi: tsc tetap 678, tanpa error baru
  pada baris yang dimigrasikan.
- Fase 4 batch 1 (arsip & dokumen cetak, 2026-12-06): dialog bawaan dihapus
  di ArsipUjianPage (12→0), PanduanUjianKelas7Page (6→0), dan MemoFormPage
  (6→0); global alert/confirm 96→72. Hapus permanen arsip tetap memakai dua
  konfirmasi berurutan (pertama + konfirmasi terakhir). Gaya cetak/PDF
  (ijazah, panduan, memo) tidak diubah. Verifikasi: tsc tetap 678.
- Fase 4 batch 2 (sisa halaman, 2026-12-06): 39 berkas dikonversi dalam empat
  kelompok — supervisi Tahfidz/General beserta jadwal tahunan; piket
  (umum/weekend/laporan) dan Muroqobah; admin/kelas/siswa (KelolaKelas,
  TugasLiburan, ForceCleanup, NFC, GuruCleanup, CreateReport, AbsenPtk,
  SubjectManagement, StaffDialog, AddStudent); raport/keuangan/lainnya
  (Raport, RaportDiniyah, Pemesanan Buku, RAB/RABList, Voucher Jajan, Surat
  Yayasan, SOP Guru, ScheduleBuilder, Reports, Promosi Jenjang, Profile,
  OrtuAccountManager, DataCleanup, Broadcast WA, BankSoalGuide). Global
  alert/confirm halaman **72→0**. Konfirmasi destruktif memakai `tone:
  'danger'`; konfirmasi ganda (ForceCleanup, GuruCleanup) dan aturan
  `@media print` dipertahankan. Hook `confirm` yang bentrok dengan identifier
  lokal diganti `confirmDialog` (PromosiJenjang). Verifikasi: tsc tetap 678,
  tanpa error baru pada berkas yang disentuh.
- Fase 4 batch 3 (lapisan komponen, 2026-12-06): angka audit hanya
  menghitung `src/pages`, jadi sapuan manual melengkapi `src/components` —
  ScheduleBuilder 22, SpmbJadwalTab 6, ExcelImportTool, MonicaPiket,
  TahfidzQuestionManagerModal 2, MediaUploader, ArsipSanksiTab,
  MasterDatabaseManager, SupervisionGallery 2, RadarPetugas, ParentLayout,
  ImageCropperModal, EditStudentDialog, AttendanceSettings. Sapuan lanjutan
  menemukan 9 `confirm()` tanpa awalan `window.` (BulkQrGenerator 2,
  MasterDataPanel 4, SpmbTestConfigModal 3) yang luput audit; ikut
  dikonversi. Modul terpisah `src/laporan-koordinator-musyrif`
  (App, PelanggaranSantriSection, DatabaseManagerModal, HistoryReportsModal)
  9 dialog → 0. Semua memakai `useToast`/`useConfirm` (Sub-app tetap di
  dalam `ConfirmProvider` App.tsx). Verifikasi: tsc tetap 678; sapuan
  `alert(`/`window.confirm`/`confirm(` di `src` bersih selain utilitas cetak.
- Fase 5 batch 1 (prompt global, 2026-12-06): `prompt()` bawaan browser
  (9 panggilan di 7 halaman) diganti `usePrompt()` — provider baru
  `PromptProvider`/`PromptDialog` di `src/components/layout` (Promise<
  string|null>, input teks/kata sandi, defaultValue, Enter submit, fokus
  + select otomatis), dipasang di App.tsx di dalam `ConfirmProvider`.
  Halaman: AdminPanelPage (rename area 2 langkah), AiChatbotPage (API key,
  input kata sandi), HomePage (nama template pengumuman), MuroqobahSettings
  (tambah/edit indikator), PpakPage (fallback salin link saat clipboard
  diblokir). Verifikasi: tsc tetap 678; sapuan `prompt(` di `src` bersih;
  smoke test Chrome headless pada halaman login (DOM 690 KB, tanpa
  error-overlay Vite) memastikan provider baru tidak merusak render.
- Fase 6 batch 1 (shell bertumpuk, 2026-12-06): `min-h-screen` + latar +
  padding ganda dihapus dari pembungkus luar 10 halaman yang dirender di
  dalam `SidebarLayout`/`ParentLayout` (layout sudah memberi latar
  `bg-gray-50/50` dan padding `p-3.5 md:p-5`): RABListPage, RABPage,
  RABRealizationPage, KasSantriPage, TugasLiburanPage (kelas `print:*`
  dipertahankan), HalaqahSayaPage, PiketUmumPage, PiketAsramaPage,
  KajianPage, PiketReportPage (varian `embedded` tidak berubah).
  min-h-screen 74→64, palet 11374→11366, hex 2006→2003. Tidak ada
  perubahan alur, header sticky, atau bar aksi `fixed`. Verifikasi: tsc
  tetap 678 tanpa error baru. Halaman berautentikasi belum diuji visual
  (360/768/1440, terang/gelap) — perlu cek manual.
- Fase 6 batch 2 (shell bertumpuk lanjutan, 2026-12-06): 24 halaman
  non-cetak dibersihkan — ReportsPage, CreateReportPage, ViewReportPage,
  TahfidzSupervision List/Schedule/Form/View, ManajemenHalaqahAdminPage,
  TahfidzAnnualSchedulePage, BulkAddMembersPage, NameMatchingToolPage,
  ArabiyyahHub/Kelola/Mutabaah, HalaqahSorePage, HalaqahPage, VoucherJajanPage,
  NotaPembayaranPage, SpmbManagementPage, PpakPage, GuruCleanupToolPage,
  JadwalPelajaranPage, JadwalUjianTahfidzPage, StudentAttendanceReportPage.
  `min-h-screen` dihapus dari pembungkus luar; status loading/error dan
  layar "akses ditolak" memakai `min-h-[60vh]`. `print:*`, `pb-*` bar
  aksi, dan gradient halaman besar dipertahankan. PpakPage juga melepas
  `container` sesuai pedoman. min-h-screen 64→35, palet 11366→11346,
  hex 2003→2000. Verifikasi: tsc tetap 678 tanpa error baru.
  Sengaja dipertahankan: halaman dokumen (SOP/TataTertib, Profile),
  full-display (LiveStream, RadioDakwah, Absen/NFC/FaceID), shell gelap
  sendiri (DashboardPage, RedaksiPengumuman), route publik
  (MateriTahsinPage, DocsIntegrationApiPage), dan stub redirect
  AsramaTransferPage.
- Perbaikan audit (2026-12-06): pola `prompt()` mengabaikan `prompt({...})`
  dari `usePrompt` (argumen objek), sehingga `--strict` kembali hanya
  menghitung dialog bawaan + tabel mentah. Angka strict 33→29 halaman
  (semuanya tabel mentah; alert/prompt bawaan 0).
- Catatan sisa: `src/utils/printDeskLabels.ts` dan
  `printTajwidSantriSheet.ts` masih `alert()` untuk pemberitahuan popup
  terblokir (utilitas cetak, di luar dialog UI).
- Fase 7 batch 1 (tabel mentah → primitif `Table`, 2026-12-06): 5 tabel
  di 4 halaman dikonversi ke `@/components/ui/table` tanpa mengubah
  tampilan — RABListPage (1), RABRealizationPage (1), ReportsPage (1),
  CurriculumPage (2; impor dialiaskan `Table as UITable` karena `Table`
  sudah dipakai ikon lucide). Kelas asli dipertahankan di
  `Table/TableHeader/TableBody/TableCell`, `TableHead` diberi `h-auto`
  (menimpa `h-12`) dan `font-semibold`/`font-bold` (menimpa
  `font-medium` bawaan), `TableRow` diberi `border-b-0` agar `divide-y`
  tetap jadi satu-satunya pemisah. Pembungkus `overflow-x-auto` lama
  dibiarkan. Verifikasi: tsc tetap 678; strict 29→25 halaman, tabel mentah
  73→68; palet 11346, hex 2000 tidak berubah.
