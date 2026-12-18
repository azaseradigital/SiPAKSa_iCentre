# Struktur Halaman Utama SiPAKSa

## Overview
Halaman utama (HomePage) telah didesain ulang untuk menjadi pusat navigasi utama aplikasi SiPAKSa dengan tampilan yang modern dan user-friendly.

## Fitur Utama

### 1. Header Section
- **Logo dan Branding**: Logo pondok dengan nama "SiPAKSa - Ponpes IC At Tauhid"
- **Subtitle**: "Sistem Informasi Pelanggaran & Absensi Santri"
- **Greeting**: Salam dan nama pengguna yang sedang login
- **Notification Bell**: Indikator notifikasi dengan badge

### 2. Slider Kegiatan Santri
- **Auto-slide**: Berganti otomatis setiap 4 detik
- **Manual Navigation**: Tombol prev/next dan dot indicators
- **Content**: Menampilkan foto kegiatan santri dengan deskripsi
- **Responsive Design**: Optimized untuk mobile dan desktop

### 3. Menu Grid (3x6)
Menu utama terdiri dari 18 item yang dibagi menjadi:

#### Menu Aktif (Sudah Terintegrasi)
1. **Absensi** - Route ke `/absen`
2. **Pelanggaran** - Route ke `/pelanggaran`
3. **Dashboard** - Route ke `/dashboard`
4. **Data Santri** - Route ke `/students`
5. **Tambah Santri** - Route ke `/add-student`
6. **Generate QR** - Route ke `/generate-qr`
7. **Manajemen Staff** - Route ke `/staff-management`
8. **Backup & Restore** - Route ke `/backup-restore`
9. **Pengaturan** - Route ke `/profile`

#### Menu Future Development (Marked as "New")
10. **Tahfidz** - Sistem manajemen hafalan Al-Quran
11. **Jadwal Kegiatan** - Penjadwalan kegiatan pondok
12. **Pengumuman** - Sistem pengumuman dan broadcast
13. **Muroqobah** - Sistem pengawasan santri
14. **SPMB** - Sistem Penerimaan Mahasiswa Baru
15. **Motivasi** - Konten motivasi dan inspirasi
16. **Donasi** - Sistem donasi dan infaq
17. **Website Pondok** - Link ke website resmi
18. **Pembayaran** - Sistem pembayaran SPP dan lainnya

### 4. Info Banner
- **Pengumuman Terbaru**: Card dengan informasi penting
- **Design**: Border kiri hijau dengan icon bell
- **Content**: Informasi update sistem dan pengumuman

### 5. Bottom Navigation
- **Beranda** (Active) - Kembali ke homepage
- **Absensi** - Quick access ke fitur absensi
- **Pelanggaran** - Quick access ke fitur pelanggaran
- **Profil** - Access ke profil pengguna

## Struktur File

```
src/pages/HomePage.tsx - Komponen utama halaman beranda
```

## Routing Structure

```
/home - HomePage (Halaman utama baru)
/dashboard - DashboardPage (Analytics dan statistik)
/pelanggaran - PelanggaranPage
/absen - AbsenPage
/students - StudentsListPage
/profile - ProfilePage
... (routes lainnya tetap sama)
```

## Development Roadmap

### Phase 1 (Current) ✅
- [x] Implementasi HomePage sebagai landing page
- [x] Integrasi dengan routing yang sudah ada
- [x] Menu grid dengan navigasi ke fitur existing
- [x] Bottom navigation

### Phase 2 (Future Development)
- [ ] Implementasi fitur Tahfidz
- [ ] Sistem Jadwal Kegiatan
- [ ] Sistem Pengumuman
- [ ] Fitur Muroqobah
- [ ] Sistem SPMB

### Phase 3 (Advanced Features)
- [ ] Sistem Pembayaran
- [ ] Integrasi Donasi
- [ ] Konten Motivasi
- [ ] Push Notifications

## Design Principles

1. **Mobile-First**: Didesain untuk penggunaan mobile dengan fallback desktop
2. **Islamic Theme**: Menggunakan warna hijau (emerald/teal) sesuai tema islami
3. **User-Friendly**: Navigasi intuitif dengan visual feedback
4. **Scalable**: Struktur yang mudah dikembangkan untuk fitur baru
5. **Performance**: Optimized loading dengan lazy loading untuk images

## Technical Notes

- Menggunakan React Hooks untuk state management
- Tailwind CSS untuk styling
- Lucide React untuk icons
- React Router untuk navigation
- Firebase untuk backend integration
- TypeScript untuk type safety

## Maintenance

- Update slider content secara berkala
- Monitor performance metrics
- Update menu items sesuai development progress
- Maintain responsive design across devices