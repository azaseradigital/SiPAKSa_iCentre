// Script untuk restore data asrama yang hilang
// Jalankan di browser console saat membuka Admin Panel

const restoreAsramaData = () => {
  const defaultAsrama = [
    { id: '1', code: 'UTSMAN', name: 'Asrama Utsman', musyrif: 'Abdurrahman', capacity: 30, currentOccupancy: 25, isActive: true },
    { id: '2', code: 'UMAR', name: 'Asrama Umar', musyrif: 'Zidan', capacity: 30, currentOccupancy: 28, isActive: true },
    { id: '3', code: 'ABU_BAKAR', name: 'Asrama Abu Bakar', musyrif: 'Septian', capacity: 30, currentOccupancy: 22, isActive: true },
    { id: '4', code: 'SAID', name: 'Asrama Said', musyrif: 'Arif', capacity: 30, currentOccupancy: 27, isActive: true },
    { id: '5', code: 'ZAID', name: 'Asrama Zaid', musyrif: 'Wahyudi', capacity: 30, currentOccupancy: 24, isActive: true },
    { id: '6', code: 'SAAD', name: 'Asrama Sa\'ad', musyrif: 'Akmal Falah', capacity: 30, currentOccupancy: 26, isActive: true },
    { id: '7', code: 'ALI', name: 'Asrama Ali', musyrif: 'Abdullah', capacity: 30, currentOccupancy: 23, isActive: true }
  ];

  // Restore ke localStorage
  localStorage.setItem('admin_asrama_data', JSON.stringify(defaultAsrama));
  
  console.log('✅ Data asrama berhasil di-restore!');
  console.log('📋 Refresh halaman untuk melihat perubahan');
  
  return defaultAsrama;
};

// Jalankan restore
restoreAsramaData();