// Script khusus untuk restore data absensi yang terhapus
// Berdasarkan data dari Firebase Firestore yang terlihat di gambar

console.log('🚀 Starting attendance data restoration...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Data absensi yang terhapus (berdasarkan gambar)
const deletedAbsensiData = [
  {
    namaSantri: 'Ahmad Fatih Rizqie Oetama',
    kelas: 'MTA I',
    tingkat: 'MTA',
    status: 'Hadir',
    tanggal: new Date('2025-07-31T14:42:07.000Z'),
    aktivitas: 'Pagi'
  },
  // Tambahkan data absensi lain yang terhapus di sini
  // Contoh format:
  // {
  //   namaSantri: 'Nama Santri Lain',
  //   kelas: 'Kelas',
  //   tingkat: 'Tingkat',
  //   status: 'Hadir/Sakit/Izin/Alpa',
  //   tanggal: new Date('2025-08-01T08:00:00.000Z'),
  //   aktivitas: 'Pagi/KBM/Halaqah/Kembali Asrama'
  // }
];

// Fungsi untuk restore data absensi
async function restoreAbsensiData() {
  try {
    // Import Firebase functions
    const { collection, addDoc, Timestamp } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    
    // Get Firestore instance
    const db = firebase.firestore();
    
    let successCount = 0;
    let errorCount = 0;
    let errors = [];

    console.log(`📊 Restoring ${deletedAbsensiData.length} attendance records...`);

    for (const record of deletedAbsensiData) {
      try {
        const attendanceData = {
          ...record,
          tanggal: Timestamp.fromDate(record.tanggal),
          restoredFromScript: true,
          restoreTimestamp: Timestamp.now()
        };

        await addDoc(collection(db, 'absensi'), attendanceData);
        successCount++;
        console.log(`✅ Restored attendance for ${record.namaSantri} - ${record.aktivitas}`);
      } catch (error) {
        errorCount++;
        errors.push(`${record.namaSantri}: ${error.message}`);
        console.error(`❌ Error restoring attendance for ${record.namaSantri}:`, error.message);
      }
    }

    console.log(`\n🎉 Attendance restoration completed!`);
    console.log(`✅ Successfully restored: ${successCount} records`);
    if (errorCount > 0) {
      console.log(`❌ Failed to restore: ${errorCount} records`);
      console.log('Error details:', errors);
    }

    // Tampilkan ringkasan
    console.log('\n📋 Restoration Summary:');
    console.log(`- Total records: ${deletedAbsensiData.length}`);
    console.log(`- Success: ${successCount}`);
    console.log(`- Errors: ${errorCount}`);

  } catch (error) {
    console.error('❌ Unexpected error during restoration:', error);
  }
}

// Fungsi untuk menambahkan data absensi yang terhapus
function addAbsensiData(data) {
  if (Array.isArray(data)) {
    deletedAbsensiData.push(...data);
    console.log(`✅ Added ${data.length} attendance records`);
  } else {
    deletedAbsensiData.push(data);
    console.log(`✅ Added 1 attendance record for ${data.namaSantri}`);
  }
}

// Fungsi untuk menampilkan data yang akan di-restore
function showAbsensiData() {
  console.log('📋 Attendance data to restore:');
  console.log(deletedAbsensiData);
  console.log(`Total: ${deletedAbsensiData.length} records`);
}

// Fungsi untuk menghapus semua data
function clearAbsensiData() {
  deletedAbsensiData.length = 0;
  console.log('🗑️ Cleared all attendance data');
}

// Tampilkan instruksi
console.log(`
📖 INSTRUKSI PENGGUNAAN:

1. TAMBAHKAN DATA ABSENSI YANG TERHAPUS:
   addAbsensiData({
     namaSantri: 'Nama Santri',
     kelas: 'Kelas',
     tingkat: 'Tingkat',
     status: 'Hadir/Sakit/Izin/Alpa',
     tanggal: new Date('2025-07-31T14:42:07.000Z'),
     aktivitas: 'Pagi/KBM/Halaqah/Kembali Asrama'
   });

2. LIHAT DATA YANG AKAN DI-RESTORE:
   showAbsensiData();

3. RESTORE DATA:
   restoreAbsensiData();

4. HAPUS DATA:
   clearAbsensiData();

📝 CONTOH PENGGUNAAN:
addAbsensiData({
  namaSantri: 'Ahmad Fatih Rizqie Oetama',
  kelas: 'MTA I',
  tingkat: 'MTA',
  status: 'Hadir',
  tanggal: new Date('2025-07-31T14:42:07.000Z'),
  aktivitas: 'Pagi'
});
`);

// Jalankan restore jika ada data
if (deletedAbsensiData.length > 0) {
  console.log('🔍 Found attendance data to restore. Run restoreAbsensiData() to start restoration.');
} else {
  console.log('📝 No attendance data to restore. Add data using addAbsensiData() function first.');
}
