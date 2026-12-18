# Panduan Penggunaan Halaman Utama SiPAKSa

## Akses Halaman Utama

Setelah login berhasil, pengguna akan diarahkan ke halaman utama (`/home`) yang menampilkan:

### 1. Header Informasi
- **Salam**: Menampilkan "السَّلاَمُ عَلَيْكُمْ" 
- **Nama Pengguna**: Menampilkan nama user yang sedang login
- **Notifikasi**: Bell icon dengan badge jumlah notifikasi

### 2. Slider Kegiatan
- **Auto-play**: Slide berganti otomatis setiap 4 detik
- **Manual Control**: 
  - Klik tombol panah kiri/kanan untuk navigasi manual
  - Klik dot indicator di bawah untuk langsung ke slide tertentu
- **Content**: Menampilkan foto dan deskripsi kegiatan santri

### 3. Menu Navigasi

#### Menu Utama yang Sudah Aktif:
1. **Absensi** → Menuju halaman absensi santri
2. **Pelanggaran** → Menuju halaman pelanggaran santri  
3. **Dashboard** → Menuju halaman analytics dan statistik
4. **Data Santri** → Menuju daftar santri
5. **Tambah Santri** → Form tambah santri baru
6. **Generate QR** → Generate QR code untuk santri
7. **Manajemen Staff** → Kelola data staff/guru
8. **Backup & Restore** → Backup dan restore database
9. **Pengaturan** → Pengaturan profil pengguna

#### Menu Future Development (Badge "New"):
- **Tahfidz**: Sistem manajemen hafalan (Coming Soon)
- **Jadwal Kegiatan**: Penjadwalan kegiatan (Coming Soon)
- **Pengumuman**: Sistem broadcast (Coming Soon)
- **Muroqobah**: Pengawasan santri (Coming Soon)
- **SPMB**: Penerimaan santri baru (Coming Soon)
- **Motivasi**: Konten inspirasi (Coming Soon)
- **Donasi**: Sistem donasi (Coming Soon)
- **Website Pondok**: Link ke website resmi
- **Pembayaran**: Sistem pembayaran (Coming Soon)

### 4. Bottom Navigation
- **Beranda**: Kembali ke halaman utama (aktif)
- **Absensi**: Quick access ke absensi
- **Pelanggaran**: Quick access ke pelanggaran
- **Profil**: Access ke profil pengguna

## Tips Penggunaan

### Navigasi Cepat
- Gunakan bottom navigation untuk akses cepat ke fitur utama
- Menu grid memberikan akses lengkap ke semua fitur
- Klik logo di header untuk refresh halaman

### Visual Feedback
- Menu aktif akan menampilkan efek hover dan scale
- Bottom navigation menunjukkan halaman aktif dengan warna hijau
- Badge "New" menandakan fitur yang akan datang

### Responsive Design
- Halaman otomatis menyesuaikan dengan ukuran layar
- Grid menu tetap rapi di berbagai resolusi
- Slider responsive untuk mobile dan desktop

## Troubleshooting

### Jika Menu Tidak Responsif
1. Pastikan JavaScript enabled di browser
2. Clear cache browser
3. Refresh halaman

### Jika Slider Tidak Berjalan
1. Periksa koneksi internet untuk loading gambar
2. Tunggu beberapa detik untuk auto-play
3. Gunakan navigasi manual jika diperlukan

### Jika Navigasi Tidak Berfungsi
1. Pastikan sudah login dengan benar
2. Periksa permission/role user
3. Logout dan login kembali jika perlu

## Pengembangan Selanjutnya

Halaman ini dirancang untuk mudah dikembangkan dengan:
- Menambah menu baru ke array `menuItems`
- Mengupdate slider content di array `slides`
- Menambah route baru di routing system
- Implementasi fitur-fitur yang masih "Coming Soon"

## Feedback dan Saran

Untuk feedback dan saran pengembangan, silakan hubungi tim developer atau buat issue di repository project.