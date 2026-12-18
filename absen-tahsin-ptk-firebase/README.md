# Sistem Absen-Kegiatan-PTK dengan Firebase

Sistem absensi digital untuk kegiatan Tahsin dan PTK (Pendidik dan Tenaga Kependidikan) yang terintegrasi dengan App iCenter menggunakan Firebase sebagai database.

## 🚀 Fitur Utama

### 1. **Form Absensi Dual-Mode**
   - **Tahsin**: Absensi kegiatan pembelajaran Al-Quran
   - **PTK**: Absensi kegiatan administrasi dan pengembangan staf
   - Pilihan waktu fleksibel (08:00 - 17:00)
   - Status kehadiran: Hadir, Izin, Sakit, Alpha

### 2. **Dashboard Analitik**
   - Title: **"Absen-Kegiatan-PTK"**
   - Statistik real-time kehadiran
   - Grafik distribusi status
   - Tren harian kehadiran
   - Kegiatan terpopuler
   - Guru teraktif

### 3. **Filter dan Pencarian**
   - Filter berdasarkan kategori (Tahsin/PTK)
   - Filter berdasarkan status kehadiran
   - Pencarian nama guru
   - Pencarian kegiatan
   - Filter rentang tanggal

### 4. **Export Data**
   - Export ke **CSV** untuk analisis Excel
   - Export ke **PDF** untuk laporan resmi
   - Export ke **Excel** format
   - Rentang waktu kustom

### 5. **Integrasi App iCenter**
   - Menu baru di kategori "Kepegawaian"
   - Autentikasi Firebase yang sudah terintegrasi
   - Tampilan responsif mobile-friendly

## 🏗️ Arsitektur Teknis

### Database Firebase Firestore

#### Collections:
1. **users** - Data guru/staff PTK
   ```javascript
   {
     uid: string,
     email: string,
     displayName: string,
     role: 'guru' | 'admin' | 'super_admin',
     jabatan: string,
     createdAt: timestamp,
     updatedAt: timestamp
   }
   ```

2. **kegiatan** - Master kegiatan
   ```javascript
   {
     id: string,
     nama: string,
     kategori: 'tahsin' | 'ptk',
     aktif: boolean,
     createdAt: timestamp
   }
   ```

3. **absensi** - Data absensi
   ```javascript
   {
     id: string,
     userId: string,
     namaGuru: string,
     jabatan: string,
     kegiatanId: string,
     kegiatanNama: string,
     kategori: 'tahsin' | 'ptk',
     tanggal: timestamp,
     waktu: string,
     status: 'hadir' | 'izin' | 'sakit' | 'alpha',
     keterangan: string,
     createdAt: timestamp,
     createdBy: string
   }
   ```

4. **settings** - Pengaturan sistem
   ```javascript
   {
     jamAbsen: {
       tahsin: ["08:00", "10:00"],
       ptk: ["13:00", "15:00"]
     },
     tahunAjaran: {
       aktif: "2024/2025",
       semester: "ganjil"
     }
   }
   ```

### Security Rules Firebase

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && 
                   (request.auth.uid == userId || 
                    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'super_admin']);
    }
    
    // Kegiatan collection
    match /kegiatan/{kegiatanId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && 
                   get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'super_admin'];
    }
    
    // Absensi collection
    match /absensi/{absensiId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null && 
                            (resource.data.userId == request.auth.uid ||
                             get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'super_admin']);
    }
  }
}
```

## 📁 Struktur File

```
src/
├── pages/
│   ├── AbsenPtkPage.tsx              # Form absensi Tahsin & PTK
│   └── AbsenPtkDashboardPage.tsx     # Dashboard analitik
├── components/
│   ├── AbsenPtkFilters.tsx           # Komponen filter
│   └── AbsenPtkExport.tsx            # Komponen export
├── services/
│   └── absenPtkService.ts            # Service Firebase Firestore
├── contexts/
│   └── AuthContext.tsx               # Autentikasi Firebase
└── firebase-config.ts                # Konfigurasi Firebase
```

## 🛠️ Instalasi dan Setup

### 1. **Konfigurasi Firebase**

App iCenter sudah memiliki konfigurasi Firebase di `src/firebase-config.ts`. Firestore sudah ditambahkan:

```typescript
import { getFirestore } from "firebase/firestore";
export const firestore = getFirestore(app);
```

### 2. **Setup Database Firestore**

Buka [Firebase Console](https://console.firebase.google.com/) dan setup Firestore dengan struktur collections seperti di atas.

### 3. **Update Menu App iCenter**

Menu sudah ditambahkan di `src/config/menuConfig.ts`:

```typescript
{
  icon: BookOpenCheck,
  label: 'Absen Tahsin - Kegiatan PTK',
  color: 'bg-purple-500',
  isNew: true,
  category: 'kepegawaian',
  route: '/absen-ptk',
  permission: 'all'
},
{
  icon: CalendarCheck,
  label: 'Dashboard Absen PTK',
  color: 'bg-indigo-600',
  isNew: true,
  category: 'kepegawaian',
  route: '/absen-ptk-dashboard',
  permission: 'all'
}
```

### 4. **Update Routing**

Route sudah ditambahkan di `src/App.tsx`:

```typescript
<Route path="/absen-ptk" element={<AbsenPtkPage />} />
<Route path="/absen-ptk-dashboard" element={<AbsenPtkDashboardPage />} />
```

## 🚀 Penggunaan

### 1. **Form Absensi**

1. Buka menu **"Absen Tahsin - Kegiatan PTK"**
2. Pilih kategori: **Tahsin** atau **PTK**
3. Pilih tanggal dan waktu
4. Pilih guru dari dropdown
5. Pilih kegiatan
6. Pilih status kehadiran
7. Tambahkan keterangan (opsional)
8. Klik **"Simpan Absensi"**

### 2. **Dashboard Analitik**

1. Buka menu **"Dashboard Absen PTK"**
2. Pilih rentang waktu:
   - Hari Ini
   - 7 Hari Terakhir
   - Bulan Ini
   - Kustom
3. Pilih kategori: Semua, Tahsin, atau PTK
4. Lihat statistik dan grafik
5. Export data jika diperlukan

### 3. **Export Data**

1. Di dashboard, klik **"Export Data"**
2. Pilih format: CSV, PDF, atau Excel
3. Pilih kategori
4. Pilih rentang tanggal
5. Klik **"Export Data"**

## 🔧 API Service

### `absenPtkService.ts`

#### Fungsi Utama:

```typescript
// Submit absensi baru
submitAbsensi(absensi: AbsensiInput): Promise<string>

// Get data absensi berdasarkan rentang tanggal
getAbsensiByDateRange(startDate: Date, endDate: Date, kategori?: 'tahsin' | 'ptk'): Promise<AbsensiData[]>

// Get statistik dashboard
getDashboardStats(startDate?: Date, endDate?: Date): Promise<DashboardStats>

// Export data ke CSV
exportAbsensiToCSV(startDate: Date, endDate: Date, kategori?: 'tahsin' | 'ptk'): Promise<string>

// Get data guru
getUsersByRole(role: string): Promise<UserData[]>

// Get data kegiatan
getKegiatanByKategori(kategori: 'tahsin' | 'ptk'): Promise<KegiatanData[]>
```

## 📊 Struktur Data

### AbsensiInput
```typescript
{
  userId: string,
  namaGuru: string,
  jabatan: string,
  kegiatanId: string,
  kegiatanNama: string,
  kategori: 'tahsin' | 'ptk',
  tanggal: Date,
  waktu: string,
  status: 'hadir' | 'izin' | 'sakit' | 'alpha',
  keterangan: string,
  createdBy: string
}
```

### DashboardStats
```typescript
{
  totalAbsensi: number,
  totalHadir: number,
  totalIzin: number,
  totalSakit: number,
  totalAlpha: number,
  persentaseKehadiran: number,
  kegiatanTerpopuler: string,
  guruTeraktif: string
}
```

## 🛡️ Keamanan

1. **Autentikasi Wajib**: Semua operasi memerlukan login
2. **Role-based Access**: 
   - Admin/Super Admin: Full access
   - Guru: Hanya bisa input dan lihat data sendiri
3. **Data Validation**: Validasi input di frontend dan backend
4. **Audit Trail**: Setiap perubahan dicatat dengan timestamp dan user ID

## 📱 Responsive Design

- **Mobile**: Tampilan optimal untuk smartphone
- **Tablet**: Layout grid yang fleksibel
- **Desktop**: Tampilan lengkap dengan sidebar

## 🔄 Integrasi dengan Sistem Lain

### 1. **App iCenter**
   - Autentikasi terintegrasi
   - Menu system yang konsisten
   - Tema UI yang sama

### 2. **Firebase Ecosystem**
   - Firestore untuk database real-time
   - Authentication untuk user management
   - Storage untuk file attachment (jika diperlukan)

## 🚨 Troubleshooting

### 1. **Error: "Permission Denied"**
   - Pastikan user sudah login
   - Cek role permissions di Firebase Rules
   - Verifikasi user memiliki akses yang sesuai

### 2. **Data tidak muncul di dashboard**
   - Cek koneksi internet
   - Verifikasi data sudah diinput dengan benar
   - Cek filter yang diterapkan

### 3. **Export gagal**
   - Pastikan ada data dalam rentang waktu yang dipilih
   - Cek permissions untuk export
   - Verifikasi format file yang didukung

## 📈 Roadmap

### Fase 1: MVP (Selesai)
- [x] Form absensi dasar
- [x] Dashboard statistik
- [x] Export CSV/PDF

### Fase 2: Enhanced Features
- [ ] Notifikasi email untuk absensi baru
- [ ] QR code scanning untuk check-in cepat
- [ ] Integration dengan Google Calendar

### Fase 3: Advanced Analytics
- [ ] Predictive analytics untuk trend kehadiran
- [ ] Automated reporting schedule
- [ ] Multi-institution support

## 📞 Support

Untuk bantuan teknis atau pertanyaan:
1. Cek dokumentasi ini terlebih dahulu
2. Hubungi tim IT App iCenter
3. Laporkan bug melalui issue tracker

## 📄 License

Sistem ini dikembangkan khusus untuk App iCenter Attauhid. Hak cipta dilindungi undang-undang.

---

**Versi**: 1.0.0  
**Terakhir Diupdate**: 12 Mei 2026  
**Developer**: Tim Pengembangan App iCenter