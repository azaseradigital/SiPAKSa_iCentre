# Admin Panel - SiPAKSa

## 🎯 Overview

**Admin Panel** adalah sistem manajemen komprehensif yang memungkinkan administrator untuk mengelola semua aspek aplikasi SiPAKSa, termasuk asrama, pengguna, kategori monitoring, dan permission menu.

## 🚀 Fitur Utama

### 1. 🏠 Manajemen Asrama
**Kelola data asrama dan musyrif dengan lengkap**

#### Fitur:
- ✅ **CRUD Asrama**: Create, Read, Update, Delete data asrama
- ✅ **Manajemen Musyrif**: Assign musyrif untuk setiap asrama
- ✅ **Kapasitas Tracking**: Monitor kapasitas dan penghuni saat ini
- ✅ **Status Control**: Aktifkan/nonaktifkan asrama
- ✅ **Visual Progress**: Progress bar kapasitas asrama

#### Data yang Dikelola:
- **Kode Asrama**: Identifier unik (UTSMAN, UMAR, dll)
- **Nama Asrama**: Nama lengkap asrama
- **Musyrif**: Nama musyrif yang bertanggung jawab
- **Kapasitas**: Jumlah maksimal santri
- **Penghuni Saat Ini**: Jumlah santri yang menempati
- **Status**: Aktif/Nonaktif

#### Default Data:
```
1. Asrama Utsman (UTSMAN) - Musyrif: [nama musyrif]
2. Asrama Umar (UMAR) - Musyrif: [nama musyrif]
3. Asrama Abu Bakar (ABU_BAKAR) - Musyrif: [nama musyrif]
4. Asrama Said (SAID) - Musyrif: [nama musyrif]
5. Asrama Zaid (ZAID) - Musyrif: [nama musyrif]
6. Asrama Sa'ad (SAAD) - Musyrif: [nama musyrif]
7. Asrama Ali (ALI) - Musyrif: A[nama musyrif]
```

### 2. 👥 Manajemen Pengguna
**Kelola akses pengguna dan permission dengan detail**

#### Fitur:
- ✅ **User CRUD**: Tambah, edit, hapus pengguna
- ✅ **Role Management**: Admin, Petugas, Musyrif, Viewer
- ✅ **Permission Control**: Atur akses menu per user
- ✅ **Asrama Access**: Batasi akses per asrama
- ✅ **Status Tracking**: Monitor status aktif dan last login

#### Role System:
- **Admin**: Akses penuh ke semua fitur
- **Petugas**: Akses monitoring dan absensi
- **Musyrif**: Akses monitoring untuk asrama tertentu
- **Viewer**: Akses read-only untuk laporan

#### Permission Types:
- **all**: Akses ke semua fitur
- **muroqobah**: Akses sistem monitoring
- **absensi**: Akses sistem absensi
- **dashboard**: Akses dashboard analytics
- **pelanggaran**: Akses manajemen pelanggaran

#### Asrama Access:
- **all**: Akses ke semua asrama
- **Specific**: Akses ke asrama tertentu (UTSMAN, UMAR, dll)

### 3. 📋 Manajemen Kategori
**Kelola kategori monitoring dan indikator**

#### Fitur:
- ✅ **Category CRUD**: Tambah, edit, hapus kategori
- ✅ **Indicator Management**: Kelola indikator per kategori
- ✅ **Dynamic Icons**: Emoji icons untuk setiap kategori
- ✅ **Order Control**: Atur urutan kategori
- ✅ **Status Control**: Aktifkan/nonaktifkan kategori

#### Data Kategori:
- **Nama**: Nama kategori monitoring
- **Deskripsi**: Penjelasan kategori
- **Icon**: Emoji untuk visual representation
- **Indikator**: List indikator monitoring
- **Status**: Aktif/Nonaktif
- **Order**: Urutan tampil

#### Default Categories:
```
1. 😴 Kedisiplinan Tidur & Bangun (4 indikator)
2. 🤲 Sholat Tahajud / Qiyamullail (3 indikator)
3. 🍽️ Kedisiplinan Makan (3 indikator)
4. 🧹 Kebersihan Asrama dan Lingkungan Pondok (3 indikator)
... (total 14 kategori)
```

### 4. 🛡️ Manajemen Permission Menu
**Atur akses menu berdasarkan role pengguna**

#### Fitur:
- ✅ **Menu Access Control**: Atur akses per menu
- ✅ **Role-based Permission**: Permission berdasarkan role
- ✅ **Dynamic Updates**: Update permission real-time
- ✅ **Visual Management**: Interface yang mudah dipahami

#### Menu yang Dikelola:
- **Dashboard**: Analytics dan statistik
- **Muroqobah**: Sistem monitoring
- **Absensi**: Sistem absensi
- **Pelanggaran**: Manajemen pelanggaran
- **Data Santri**: Akses data santri
- **Tambah Santri**: Form tambah santri
- **Generate QR**: Generate QR code
- **Manajemen Staff**: Kelola staff
- **Backup & Restore**: Backup data

## 🔧 Cara Penggunaan

### Akses Admin Panel:
1. **Login** sebagai admin
2. **Klik Menu** "Admin Panel" di homepage (icon purple)
3. **Pilih Tab** sesuai kebutuhan management

### Tab Navigation:
- **🏠 Asrama**: Kelola data asrama dan musyrif
- **👥 Pengguna**: Kelola user dan permission
- **📋 Kategori**: Kelola kategori monitoring
- **🛡️ Permission**: Atur akses menu

## 📊 Interface & UX

### Design System:
- **Color Scheme**: Blue-purple gradient untuk admin theme
- **Card Layout**: Organized content dengan card system
- **Responsive**: Mobile-first approach
- **Visual Feedback**: Clear status indicators dan badges

### Status Indicators:
- **Green Badge**: Aktif/Enabled
- **Gray Badge**: Nonaktif/Disabled
- **Progress Bars**: Kapasitas asrama
- **Color Coding**: Role-based colors

### Action Buttons:
- **Edit**: Modify existing data
- **Delete**: Remove data (with confirmation)
- **Save**: Save changes
- **Cancel**: Cancel editing

## 🔒 Security & Access Control

### Admin Only Access:
- **Route Protection**: `/admin-panel` hanya untuk admin
- **Permission Check**: Validasi role sebelum akses
- **Secure Operations**: Confirmation untuk delete operations

### Data Validation:
- **Required Fields**: Validasi field wajib
- **Email Format**: Validasi format email
- **Unique Constraints**: Prevent duplicate data
- **Input Sanitization**: Clean user input

## 💾 Data Management

### Local Storage (Demo):
```javascript
// Data disimpan di localStorage untuk demo
localStorage.setItem('asrama_data', JSON.stringify(asramaList));
localStorage.setItem('users_data', JSON.stringify(usersList));
localStorage.setItem('categories_data', JSON.stringify(categoriesList));
```

### Database Ready:
- **Structured Data**: Format siap untuk database
- **Relational Design**: Foreign key relationships
- **Migration Ready**: Easy migration to real database

## 🎯 Use Cases

### 1. Setup Awal Sistem:
1. **Tambah Asrama**: Setup semua asrama dan musyrif
2. **Buat User**: Tambah petugas dan musyrif
3. **Atur Permission**: Set akses menu per role
4. **Konfigurasi Kategori**: Setup kategori monitoring

### 2. Manajemen Harian:
1. **Monitor User**: Cek status dan last login
2. **Update Kapasitas**: Update penghuni asrama
3. **Manage Access**: Atur akses user baru
4. **Category Updates**: Update indikator monitoring

### 3. Maintenance Berkala:
1. **User Cleanup**: Nonaktifkan user yang tidak terpakai
2. **Permission Review**: Review dan update permission
3. **Category Optimization**: Optimize kategori monitoring
4. **Data Backup**: Backup konfigurasi sistem

## 🚀 Benefits

### Untuk Administrator:
- **Centralized Management**: Satu tempat untuk semua pengaturan
- **Easy Configuration**: Interface yang user-friendly
- **Real-time Updates**: Perubahan langsung terlihat
- **Comprehensive Control**: Kontrol penuh atas sistem

### Untuk Sistem:
- **Scalability**: Mudah menambah asrama/user baru
- **Flexibility**: Permission yang fleksibel
- **Maintainability**: Mudah maintenance dan update
- **Security**: Access control yang ketat

## 🔮 Future Enhancements

### Planned Features:
- [ ] **Bulk Operations**: Import/export data massal
- [ ] **Audit Log**: Log semua perubahan admin
- [ ] **Advanced Permissions**: Fine-grained permissions
- [ ] **Dashboard Analytics**: Admin dashboard dengan metrics
- [ ] **Notification System**: Notifikasi untuk admin
- [ ] **Backup Scheduler**: Automated backup system

### Integration Opportunities:
- [ ] **LDAP Integration**: Single sign-on
- [ ] **Email Notifications**: Email alerts untuk admin
- [ ] **API Management**: REST API untuk external systems
- [ ] **Mobile Admin**: Mobile app untuk admin

## ✅ Status: ACTIVE & READY

**Current Status**: ✅ **FULLY FUNCTIONAL**

- ✅ All CRUD operations working
- ✅ Permission system implemented
- ✅ Responsive design completed
- ✅ Data validation in place
- ✅ Security measures active

**Access URL**: `http://localhost:8080/admin-panel`

---

**Admin Panel memberikan kontrol penuh kepada administrator untuk mengelola semua aspek sistem SiPAKSa dengan interface yang modern dan user-friendly!** 🎉