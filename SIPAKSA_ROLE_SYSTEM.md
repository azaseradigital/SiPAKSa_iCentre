# Sistem Role SiPAKSa - Update 2025

## 🎯 Role Hierarchy Baru

### 1. **Admin** 
- **Akses**: Semua fitur dan menu
- **Permissions**: Full access (*)
- **Deskripsi**: Administrator sistem dengan akses penuh

### 2. **Kepala Sekolah**
- **Akses**: Dashboard, Data Santri, Absensi, Pelanggaran, Reports
- **Permissions**: Create, Read, Update, Delete (terbatas), Export
- **Deskripsi**: Kepala sekolah dengan akses manajemen tingkat tinggi

### 3. **Guru**
- **Akses**: Data Santri, Absensi, Pelanggaran (terbatas)
- **Permissions**: Create, Read, Update (own records), Read violation types
- **Deskripsi**: Guru umum dengan akses untuk mengajar dan monitoring

### 4. **Guru Tahfidz**
- **Akses**: Data Santri, Absensi, Pelanggaran (terbatas)
- **Permissions**: Create, Read, Update (own records), Read violation types
- **Deskripsi**: Guru khusus tahfidz dengan akses serupa guru umum

### 5. **Petugas Monitor**
- **Akses**: Muroqobah, Absensi, Data Santri, Pelanggaran
- **Permissions**: Create, Read, Update (monitoring data)
- **Deskripsi**: Petugas khusus monitoring kegiatan santri

### 6. **Wali Santri**
- **Akses**: Data anak sendiri saja
- **Permissions**: Read only (own child data)
- **Deskripsi**: Orang tua/wali yang hanya bisa melihat data anaknya

### 7. **Viewer**
- **Akses**: Read-only semua data
- **Permissions**: Read only
- **Deskripsi**: Akses baca saja untuk monitoring

## 📋 Permission Matrix

| Role | Dashboard | Students | Attendance | Violations | Admin Panel | QR Gen | Backup |
|------|-----------|----------|------------|------------|-------------|--------|--------|
| Admin | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ | ✅ |
| Kepala Sekolah | ✅ | ✅ CRUD | ✅ CRUD | ✅ CRUD | ❌ | ✅ | ❌ |
| Guru | ❌ | ✅ Read | ✅ Create | ✅ Create/Own | ❌ | ❌ | ❌ |
| Guru Tahfidz | ❌ | ✅ Read | ✅ Create | ✅ Create/Own | ❌ | ❌ | ❌ |
| Petugas Monitor | ✅ | ✅ Read | ✅ CRUD | ✅ CRUD | ❌ | ❌ | ❌ |
| Wali Santri | ❌ | ✅ Own Child | ✅ Own Child | ✅ Own Child | ❌ | ❌ | ❌ |
| Viewer | ❌ | ✅ Read | ✅ Read | ✅ Read | ❌ | ❌ | ❌ |

## 🔄 Auto Role Assignment

Saat registrasi, role otomatis ditetapkan berdasarkan position:

```typescript
switch (position) {
  case 'Admin': role = 'admin'
  case 'Kepala Sekolah': role = 'kepala_sekolah'
  case 'Guru': role = 'guru'
  case 'Guru Tahfidz': role = 'guru_tahfidz'
  case 'Petugas Monitor': role = 'petugas_monitor'
  case 'Musyrif': role = 'petugas_monitor'
  case 'Wali Santri': role = 'wali_santri'
  default: role = 'viewer'
}
```

## 🛡️ Security Features

### Bulk Operation Limits:
- **Admin**: 1000 operations
- **Kepala Sekolah**: 100 operations  
- **Guru/Guru Tahfidz**: 10 operations
- **Petugas Monitor**: 50 operations
- **Wali Santri**: 0 operations
- **Viewer**: 0 operations

### Menu Access Control:
- Menu dengan permission check otomatis
- Visual indicator (🔒) untuk menu restricted
- Alert message saat akses ditolak

## 📱 Implementation

### Files Updated:
1. `src/utils/securityManager.ts` - Core role definitions
2. `src/pages/AdminPanelPage.tsx` - Admin interface
3. `src/pages/HomePage.tsx` - Menu permission check
4. `src/pages/RegisterPage.tsx` - Auto role assignment
5. `src/pages/UserManagementPage.tsx` - Role management

### Database Structure:
```json
{
  "users": {
    "uid": {
      "role": "admin|kepala_sekolah|guru|guru_tahfidz|petugas_monitor|wali_santri|viewer",
      "position": "Admin|Kepala Sekolah|Guru|Guru Tahfidz|Petugas Monitor|Wali Santri|...",
      "permissions": ["array of permissions"],
      "asramaAccess": ["array of accessible asrama"]
    }
  }
}
```

## 🚀 Migration Notes

- **Backward Compatible**: Existing 'admin' role tetap berfungsi
- **Auto Migration**: User dengan position akan auto-assign role baru
- **Manual Override**: Admin bisa mengubah role manual di User Management

## 📞 Support

Untuk pertanyaan atau masalah terkait role system:
1. Hubungi Administrator sistem
2. Check dokumentasi permission di Admin Panel
3. Review audit log untuk tracking perubahan role