// Script untuk restore data yang terhapus di Firebase Firestore
// Jalankan script ini di console browser saat aplikasi SiPAKSa terbuka

console.log('🚀 Starting data restoration for deleted data...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Data yang terhapus (sesuaikan dengan data Anda yang hilang)
const deletedData = {
  // Data absensi yang terhapus
  absensi: [
    {
      namaSantri: 'Ahmad Fatih Rizqie Oetama',
      kelas: 'MTA I',
      tingkat: 'MTA',
      status: 'Hadir',
      tanggal: new Date('2025-07-31T14:42:07.000Z'),
      aktivitas: 'Pagi'
    },
    // Tambahkan data absensi lain yang terhapus di sini
  ],
  
  // Data pelanggaran yang terhapus
  pelanggaran: [
    // Tambahkan data pelanggaran yang terhapus di sini
  ],
  
  // Data siswa yang terhapus
  students: [
    // Tambahkan data siswa yang terhapus di sini
  ]
};

// Fungsi untuk restore data
async function restoreDeletedData() {
  try {
    // Import Firebase functions
    const { collection, addDoc, Timestamp } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    
    // Get Firestore instance
    const db = firebase.firestore();
    
    let totalRestored = 0;
    let errors = [];

    console.log('📊 Starting data restoration...');

    // Restore data absensi
    if (deletedData.absensi && deletedData.absensi.length > 0) {
      console.log(`📊 Restoring ${deletedData.absensi.length} attendance records...`);
      
      for (const record of deletedData.absensi) {
        try {
          const attendanceData = {
            ...record,
            tanggal: Timestamp.fromDate(record.tanggal),
            restoredFromScript: true,
            restoreTimestamp: Timestamp.now()
          };

          await addDoc(collection(db, 'absensi'), attendanceData);
          totalRestored++;
          console.log(`✅ Restored attendance for ${record.namaSantri}`);
        } catch (error) {
          errors.push(`Absensi ${record.namaSantri}: ${error.message}`);
          console.error(`❌ Error restoring attendance for ${record.namaSantri}:`, error.message);
        }
      }
    }

    // Restore data pelanggaran
    if (deletedData.pelanggaran && deletedData.pelanggaran.length > 0) {
      console.log(`📝 Restoring ${deletedData.pelanggaran.length} violation records...`);
      
      for (const violation of deletedData.pelanggaran) {
        try {
          const violationData = {
            ...violation,
            tanggal: Timestamp.fromDate(violation.tanggal),
            restoredFromScript: true,
            restoreTimestamp: Timestamp.now()
          };

          await addDoc(collection(db, 'pelanggaran'), violationData);
          totalRestored++;
          console.log(`✅ Restored violation for ${violation.namaSantri}`);
        } catch (error) {
          errors.push(`Pelanggaran ${violation.namaSantri}: ${error.message}`);
          console.error(`❌ Error restoring violation for ${violation.namaSantri}:`, error.message);
        }
      }
    }

    // Restore data siswa
    if (deletedData.students && deletedData.students.length > 0) {
      console.log(`👥 Restoring ${deletedData.students.length} student records...`);
      
      for (const student of deletedData.students) {
        try {
          const studentData = {
            ...student,
            createdAt: Timestamp.fromDate(student.createdAt || new Date()),
            restoredFromScript: true,
            restoreTimestamp: Timestamp.now()
          };

          await addDoc(collection(db, 'students'), studentData);
          totalRestored++;
          console.log(`✅ Restored student ${student.nama}`);
        } catch (error) {
          errors.push(`Student ${student.nama}: ${error.message}`);
          console.error(`❌ Error restoring student ${student.nama}:`, error.message);
        }
      }
    }

    console.log(`\n🎉 Data restoration completed!`);
    console.log(`✅ Successfully restored: ${totalRestored} records`);
    
    if (errors.length > 0) {
      console.log(`❌ Failed to restore: ${errors.length} records`);
      console.log('Error details:', errors);
    }

    // Tampilkan ringkasan
    console.log('\n📋 Restoration Summary:');
    console.log(`- Total restored: ${totalRestored}`);
    console.log(`- Errors: ${errors.length}`);
    console.log(`- Attendance: ${deletedData.absensi?.length || 0}`);
    console.log(`- Violations: ${deletedData.pelanggaran?.length || 0}`);
    console.log(`- Students: ${deletedData.students?.length || 0}`);

  } catch (error) {
    console.error('❌ Unexpected error during restoration:', error);
  }
}

// Fungsi untuk menampilkan data yang tersedia untuk restore
function showAvailableData() {
  console.log('📋 Available data for restoration:');
  console.log('Absensi:', deletedData.absensi);
  console.log('Pelanggaran:', deletedData.pelanggaran);
  console.log('Students:', deletedData.students);
}

// Fungsi untuk menambahkan data yang terhapus
function addDeletedData(type, data) {
  if (!deletedData[type]) {
    deletedData[type] = [];
  }
  
  if (Array.isArray(data)) {
    deletedData[type].push(...data);
  } else {
    deletedData[type].push(data);
  }
  
  console.log(`✅ Added ${Array.isArray(data) ? data.length : 1} ${type} record(s)`);
}

// Fungsi untuk menghapus semua data yang akan di-restore
function clearRestoreData() {
  deletedData.absensi = [];
  deletedData.pelanggaran = [];
  deletedData.students = [];
  console.log('🗑️ Cleared all restore data');
}

// Tampilkan instruksi
console.log(`
📖 INSTRUKSI PENGGUNAAN:

1. TAMBAHKAN DATA YANG TERHAPUS:
   addDeletedData('absensi', {
     namaSantri: 'Nama Santri',
     kelas: 'Kelas',
     tingkat: 'Tingkat',
     status: 'Hadir/Sakit/Izin/Alpa',
     tanggal: new Date('2025-07-31T14:42:07.000Z'),
     aktivitas: 'Pagi/KBM/Halaqah/Kembali Asrama'
   });

2. LIHAT DATA YANG AKAN DI-RESTORE:
   showAvailableData();

3. RESTORE DATA:
   restoreDeletedData();

4. HAPUS DATA RESTORE:
   clearRestoreData();

📝 CONTOH PENGGUNAAN:
addDeletedData('absensi', {
  namaSantri: 'Ahmad Fatih Rizqie Oetama',
  kelas: 'MTA I',
  tingkat: 'MTA',
  status: 'Hadir',
  tanggal: new Date('2025-07-31T14:42:07.000Z'),
  aktivitas: 'Pagi'
});
`);

// Jalankan restore jika ada data
if (deletedData.absensi.length > 0 || deletedData.pelanggaran.length > 0 || deletedData.students.length > 0) {
  console.log('🔍 Found existing data to restore. Run restoreDeletedData() to start restoration.');
} else {
  console.log('📝 No data to restore. Add data using addDeletedData() function first.');
}
