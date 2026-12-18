# Blueprint UI/UX Dashboard - SIPELTA

## Deskripsi
Blueprint lengkap untuk halaman Dashboard sistem SIPELTA (Sistem Penilaian Tahfizh Al-Qur'an) Pondok Pesantren Islamic Centre At-Tauhid Bangka Belitung.

---

## 1. LAYOUT UTAMA

### Desktop (≥769px)
```
┌─────────────────────────────────────────────────────────────────┐
│ [SIDEBAR 200px]  │         [HEADER - fixed top]                 │
│                  │─────────────────────────────────────────────── │
│  Logo            │  PONPES IC AT TAUHID    [Avatar] [Role] [⏏]  │
│  ◀ Toggle        │  Dashboard Sistem Ujian  │
│                  │───────────────────────────────────────────────│
│  ── Utama ──     │                                               │
│  🏠 Dashboard    │         [STATS CARDS - 4 kolom]               │
│  ▶ Mulai Ujian   │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐       │
│  📋 Hasil Ujian  │  │ 1146 │ │ 4891 │ │  0   │ │ 87%  │       │
│  ─────────────   │  │Santri│ │Ujian │ │H.Ini │ │Rata² │       │
│  🏆 Sertifikat   │  └──────┘ └──────┘ └──────┘ └──────┘       │
│  📜 Ijazah *     │                                               │
│  📄 Raport       │         [AREA KONTEN UTAMA]                   │
│  ─────────────   │                                               │
│  👥 Data Santri  │  (Kosong - semua navigasi via sidebar)        │
│  🗄 Master Data base Santri *     │                                               │
│  📦 Paket Soal   │                                               │
│  📖 Kurikulum    │                                               │
│  📕 Al-Quran     │                                               │
│  ─────────────   │                                               │
│  ⚙ Admin *       │                                               │
│  👥 Halaqah *    │                                               │
│  🧮 Kalkulator * │                                               │
│  🔧 Settings *   │                                               │
│  📊 Laporan *    │                                               │
│  🔄 Sync Nama *  │                                               │
│  🪪 Sync NISN *  │                                               │
│  ☁ Sync Mootab * │                                               │
│  ─────────────   │                                               │
│  [🚪 Keluar]     │                                               │
└─────────────────────────────────────────────────────────────────┘

* = hanya tampil untuk admin/super_admin
```

### Mobile (≤768px)
```
┌───────────────────────────┐
│ [☰]  PONPES IC AT TAUHID │  ← Header (padding-left 60px)
│       [Avatar] [Role] [⏏] │
├───────────────────────────┤
│                           │
│  ┌─────────┐ ┌─────────┐ │  ← Stats 2x2 grid
│  │  1146   │ │  4891   │ │
│  │ Santri  │ │  Ujian  │ │
│  └─────────┘ └─────────┘ │
│  ┌─────────┐ ┌─────────┐ │
│  │    0    │ │   87%   │ │
│  │ Hari Ini│ │ Rata²   │ │
│  └─────────┘ └─────────┘ │
│                           │
└───────────────────────────┘

[☰] diklik → Sidebar overlay dari kiri (260px)
```

---

## 2. KOMPONEN SIDEBAR

### 2.1 Header Sidebar
| Elemen | Spesifikasi |
|--------|-------------|
| Logo | 36x36px, border-radius 8px, background rgba(255,255,255,0.15) |
| Toggle | 28x28px, chevron-left/right, collapse/expand |
| Background | Gradient: #1e1b4b → #312e81 |
| Width expanded | 200px |
| Width collapsed | 60px (ikon saja) |

### 2.2 Menu Items
| Elemen | Spesifikasi |
|--------|-------------|
| Padding | 8px 10px |
| Border-radius | 6px |
| Font | 12.5px, weight 500 |
| Warna teks | #ffffff |
| Warna ikon | #e0e7ff |
| Hover | background rgba(255,255,255,0.12) |
| Active | background rgba(99,102,241,0.45) |
| Admin items | display:none default, tampil setelah role terdeteksi |

### 2.3 Daftar Menu Lengkap

#### Menu Umum (semua role)
| No | Ikon | Label | Href | Keterangan |
|----|------|-------|------|------------|
| 1 | fas fa-home | Dashboard | dashboard.html | Halaman utama |
| 2 | fas fa-play-circle | Mulai Ujian | select-student.html | Mulai sesi ujian baru |
| 3 | fas fa-clipboard-list | Hasil Ujian | results.html | Lihat & analisis hasil |
| 4 | fas fa-certificate | Sertifikat | certificates-modern.html | Generate sertifikat |
| 5 | fas fa-file-alt | Raport | raport.html | Laporan penilaian |
| 6 | fas fa-users | Data Santri | students.html | Kelola data santri |
| 7 | fas fa-book-open | Paket Soal | packages.html | Kelola paket soal |
| 8 | fas fa-book | Kurikulum | kurikulum-viewer.html | Target kurikulum |
| 9 | fas fa-quran | Al-Quran | alqur'an/alquran-pro.html | Al-Quran digital |

#### Menu Admin (admin_lembaga + super_admin)
| No | Ikon | Label | Href | Keterangan |
|----|------|-------|------|------------|
| 10 | fas fa-scroll | Ijazah | ijazah.html | Cetak ijazah tahfizh |
| 11 | fas fa-database | Master | students-master.html | Data induk santri |
| 12 | fas fa-cog | Admin | admin.html | Panel admin |
| 13 | fas fa-users-cog | Kelola Halaqah | import-guru.html | Kelola guru & halaqah |
| 14 | fas fa-calculator | Kalkulator Kurikulum | kurikulum-calculator.html | Generate kurikulum |
| 15 | fas fa-sliders-h | Pengaturan Sistem | system-settings.html | Manajemen lembaga |
| 16 | fas fa-chart-bar | Laporan | laporan-ketercapaian.html | Laporan yayasan |
| 17 | fas fa-sync-alt | Sync Nama | sync-nama.html | Fuzzy match nama |
| 18 | fas fa-id-card | Sync NISN | sync-nisn-from-api.html | Sinkron NISN/NIS |
| 19 | fas fa-cloud-download-alt | Sync Mootabaah | sync-mootabaah.html | Sync dari Firebase |

#### Footer (selalu di bawah)
| No | Ikon | Label | Href | Keterangan |
|----|------|-------|------|------------|
| 20 | fas fa-sign-out-alt | Keluar | login.html | Logout (confirm) |

---

## 3. KOMPONEN HEADER

### Desktop
```
┌──────────────────────────────────────────────────────────────┐
│  🕌 PONPES IC AT TAUHID              [M] MTA          [⏏]   │
│  Dashboard Sistem Ujian Tahfidz       admin@sipelta.id       │
│                                       SUPER ADMIN            │
└──────────────────────────────────────────────────────────────┘
```

| Elemen | Spesifikasi |
|--------|-------------|
| Position | fixed, top 0, left offset by sidebar |
| Height | 80px |
| Background | rgba(255,255,255,0.9) + backdrop-filter blur(10px) |
| Z-index | 1000 |
| Left (sidebar expanded) | 200px |
| Left (sidebar collapsed) | 60px |
| Left (mobile) | 0, padding-left 60px |

### Elemen Header
| Komponen | Detail |
|----------|--------|
| Logo + Judul | Icon mosque + "PONPES IC AT TAUHID" (1.5rem, bold) |
| Subtitle | "Dashboard Sistem Ujian Tahfidz Al-Qur'an" (0.9rem, #718096) |
| Avatar | 40px circle, gradient background, inisial nama |
| Nama User | 15px, bold |
| Email | 12px, muted |
| Role Badge | 10px, uppercase, background #667eea, white text |
| Logout Button | 36px circle, icon sign-out-alt |

---

## 4. KOMPONEN STATS CARDS

### Layout
- Desktop: 4 kolom (grid auto-fit, minmax 220px)
- Mobile: 2 kolom

### Setiap Card
```
┌─────────────────────────┐
│  [ICON]                 │
│  1146                   │  ← stat-number: 1.8rem, bold
│  Total Santri           │  ← stat-label: 0.9rem, #718096
└─────────────────────────┘
```

| Properti | Nilai |
|----------|-------|
| Background | rgba(255,255,255,0.95) |
| Border-radius | 12px |
| Padding | 20px |
| Box-shadow | 0 4px 20px rgba(0,0,0,0.08) |
| Icon container | 50x50px, border-radius 12px, gradient blue |
| Hover | translateY(-2px), shadow lebih besar |

### Data Stats
| Card | Ikon | Label | Sumber Data |
|------|------|-------|-------------|
| 1 | fas fa-users | Total Santri | COUNT students (filter by lembaga) |
| 2 | fas fa-clipboard-check | Total Ujian | COUNT exam_results |
| 3 | fas fa-calendar-day | Ujian Hari Ini | COUNT exam_results WHERE exam_date = today |
| 4 | fas fa-chart-line | Rata-rata Nilai | AVG total_score from exam_results |

---

## 5. ROLE-BASED ACCESS CONTROL (RBAC)

### Deteksi Role
```
Prioritas deteksi:
1. window.globalRoleManager.getCurrentStatus()
2. window.AuthManager._cachedProfile.role
3. localStorage.getItem('userRole')
```

### Mapping Role → Menu
| Role | Menu yang tampil |
|------|-----------------|
| super_admin | Semua menu (1-19) |
| admin_lembaga | Semua menu (1-19) |
| penguji | Menu umum (1-9) |
| guru_halaqah | Menu umum (1-9) |

### Proteksi Non-Admin
| Elemen | Perilaku |
|--------|----------|
| Tombol Edit/Hapus | Hidden via CSS `body:not(.gs-is-admin)` |
| Checkbox select | Hidden |
| Delete buttons | Hidden |
| Admin menu items | display:none sampai role terdeteksi |

---

## 6. RESPONSIVE BEHAVIOR

### Breakpoints
| Breakpoint | Perilaku |
|------------|----------|
| ≥1025px | Sidebar expanded (200px), header offset 200px |
| 769-1024px | Sidebar expanded (200px), bisa collapse |
| ≤768px | Sidebar hidden, hamburger button, overlay 260px |

### Mobile Specifics
| Komponen | Mobile Behavior |
|----------|----------------|
| Sidebar | transform translateX(-100%), slide-in on hamburger click |
| Hamburger | Fixed top-left 12px, 40x40px, z-index 8999 |
| Overlay | Fixed inset 0, background rgba(0,0,0,0.4), z-index 8998 |
| Header | padding-left 60px (ruang untuk hamburger) |
| Stats | 2 kolom grid |
| Menu cards | Hidden (navigasi via sidebar) |
| Bottom-nav | Hidden (diganti sidebar) |

---

## 7. WARNA & TIPOGRAFI

### Palet Warna
| Nama | Hex | Penggunaan |
|------|-----|------------|
| Primary | #667eea | Gradient, accent |
| Primary Dark | #4f46e5 | Active states |
| Secondary | #764ba2 | Gradient end |
| Sidebar BG | #1e1b4b → #312e81 | Sidebar gradient |
| Surface | #ffffff | Cards, header |
| Background | #f0f2f5 | Page background |
| Text Primary | #1a202c | Headings |
| Text Secondary | #718096 | Labels, muted |
| Success | #10b981 | Lulus, berhasil |
| Danger | #ef4444 | Hapus, gagal |
| Warning | #f59e0b | Admin cards |

### Tipografi
| Elemen | Font | Size | Weight |
|--------|------|------|--------|
| Heading 1 | System | 1.5rem | 700 |
| Stat Number | System | 1.8rem | 800 |
| Stat Label | System | 0.9rem | 600 |
| Sidebar Item | System | 12.5px | 500 |
| Body | -apple-system, BlinkMacSystemFont, 'Segoe UI' | 14px | 400 |

---

## 8. INTERAKSI & ANIMASI

| Aksi | Animasi |
|------|---------|
| Sidebar toggle | width transition 0.3s ease |
| Sidebar mobile open | transform translateX 0.3s ease |
| Stat card hover | translateY(-2px), shadow grow |
| Menu item hover | background fade 0.15s |
| Stats loading | Staggered appear (200ms, 400ms, 600ms, 800ms) |
| Page load | Loading spinner → fade out |

---

## 9. SCRIPTS & DEPENDENCIES

### External
| Script | Fungsi |
|--------|--------|
| Supabase JS v2 | Database client |
| Font Awesome 6 | Icons |

### Internal (urutan load)
| Script | Fungsi |
|--------|--------|
| config.js | Konfigurasi Supabase URL/Key |
| SupabaseClient.js | Singleton Supabase client |
| AuthManager.js | Autentikasi & profil user |
| frontend_multi_tenant_permissions.js | Multi-tenant RBAC |
| frontend_4_level_permissions.js | 4-level role system |
| global_role_management.js | Global role manager |
| global-sidebar.js | Sidebar navigasi (inject otomatis) |

### Fungsi Utama Dashboard
| Fungsi | Deskripsi |
|--------|-----------|
| loadDashboardStats() | Query stats dari Supabase |
| checkAdminAccess() | Show/hide admin sections |
| updateUserInfo() | Populate header user info |
| handleLogout() | Clear session, redirect login |
| showAlert() / showConfirm() | Custom modal dialogs |

---

## 10. FILE TERKAIT

| File | Fungsi |
|------|--------|
| dashboard.html | Halaman utama |
| dashboard.css | Styles dashboard |
| global-sidebar.js | Sidebar component (shared) |
| styles.css | Global styles |
| config.js | Environment config |
| SupabaseClient.js | DB client |
| AuthManager.js | Auth management |
