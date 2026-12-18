const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
// Note: You need to download your service account key from Firebase Console
// Go to Project Settings > Service Accounts > Generate New Private Key
// Save it as 'serviceAccountKey.json' in this directory

let serviceAccount;
try {
  serviceAccount = require('./serviceAccountKey.json');
} catch (error) {
  console.error('❌ Error: serviceAccountKey.json not found!');
  console.log('📋 Please follow these steps:');
  console.log('1. Go to Firebase Console: https://console.firebase.google.com');
  console.log('2. Select your project: app-pelanggaranicete');
  console.log('3. Go to Project Settings (gear icon)');
  console.log('4. Go to Service Accounts tab');
  console.log('5. Click "Generate New Private Key"');
  console.log('6. Save the downloaded file as "serviceAccountKey.json" in this directory');
  console.log('7. Run this script again');
  process.exit(1);
}

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'app-pelanggaranicete'
});

const db = admin.firestore();

const sampleViolations = [
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 24 * 60 * 60 * 1000)), // 1 day ago
    namaSantri: 'Ahmad Fauzi',
    kelas: '1A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak mengenakan seragam sesuai ketentuan',
    keterangan: 'Tidak memakai dasi',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Muhammad Ridho',
    kelas: '2B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Terlambat masuk sekolah',
    keterangan: 'Terlambat 15 menit',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Abdul Rahman',
    kelas: '3A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak melaksanakan salat sunnah Qobliyah',
    keterangan: '',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 4 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Zaid Malik',
    kelas: '1C',
    tingkat: 'SMP',
    jenisPelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Berbicara keras saat di masjid',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Omar Hakim',
    kelas: '2A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak memakai kopiah pada waktu dan tempat yang diwajibkan',
    keterangan: 'Saat salat berjamaah',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Yusuf Ibrahim',
    kelas: '3B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Terlambat masuk masjid pada waktu salat berjamaah',
    keterangan: 'Terlambat salat maghrib',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Hamza Ali',
    kelas: '1B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak berdzikir setelah salat wajib',
    keterangan: '',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Bilal Hassan',
    kelas: '2C',
    tingkat: 'SMP',
    jenisPelanggaran: 'Mengobrol di dalam masjid tanpa keperluan syari',
    keterangan: 'Mengobrol saat khutbah',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 9 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Salman Farisi',
    kelas: '3C',
    tingkat: 'SMP',
    jenisPelanggaran: 'Bermain-main saat kegiatan belajar atau halaqah',
    keterangan: 'Mengganggu teman saat belajar',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Khalid Walid',
    kelas: '1A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak memakai kaos kaki sesuai aturan yang berlaku',
    keterangan: 'Memakai kaos kaki berwarna',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  // Data SMA
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 11 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Anas Malik',
    kelas: '1A',
    tingkat: 'SMA',
    jenisPelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Tertawa keras di masjid',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 12 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Fadil Hasan',
    kelas: '2A',
    tingkat: 'SMA',
    jenisPelanggaran: 'Terlambat masuk masjid pada waktu salat berjamaah',
    keterangan: 'Terlambat salat subuh',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 3 * 60 * 60 * 1000)), // 3 hours ago
    namaSantri: 'Naufal Hakim',
    kelas: '1A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak mengenakan seragam sesuai ketentuan',
    keterangan: 'Sepatu tidak sesuai aturan',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 60 * 60 * 1000)), // 1 hour ago
    namaSantri: 'Aziz Rahman',
    kelas: '1B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Main ponsel di masjid',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 30 * 60 * 1000)), // 30 minutes ago
    namaSantri: 'Hakim Faruq',
    kelas: '2B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Mengobrol di dalam masjid tanpa keperluan syari',
    keterangan: 'Mengobrol saat imam khutbah',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  // Additional data for more variety
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 13 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Rafi Akbar',
    kelas: '2B',
    tingkat: 'SMA',
    jenisPelanggaran: 'Tidak melaksanakan salat sunnah Qobliyah',
    keterangan: 'Tidak salat sunnah sebelum subuh',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Dani Pratama',
    kelas: '3A',
    tingkat: 'SMA',
    jenisPelanggaran: 'Terlambat masuk sekolah',
    keterangan: 'Terlambat 20 menit',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 15 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Reza Fadillah',
    kelas: '1C',
    tingkat: 'SMA',
    jenisPelanggaran: 'Tidak memakai kopiah pada waktu dan tempat yang diwajibkan',
    keterangan: 'Saat salat zuhur',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 16 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Aditya Nugraha',
    kelas: '2C',
    tingkat: 'SMA',
    jenisPelanggaran: 'Bermain-main saat kegiatan belajar atau halaqah',
    keterangan: 'Mengganggu presentasi teman',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 17 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Budi Santoso',
    kelas: '3B',
    tingkat: 'SMA',
    jenisPelanggaran: 'Tidak berdzikir setelah salat wajib',
    keterangan: 'Langsung keluar masjid setelah salat',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 18 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Eko Prasetyo',
    kelas: '1A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak memakai kaos kaki sesuai aturan yang berlaku',
    keterangan: 'Tidak memakai kaos kaki',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 19 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Joko Widodo',
    kelas: '2A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Terlambat masuk masjid pada waktu salat berjamaah',
    keterangan: 'Terlambat salat ashar',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 20 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Sutrisno',
    kelas: '3C',
    tingkat: 'SMP',
    jenisPelanggaran: 'Mengobrol di dalam masjid tanpa keperluan syari',
    keterangan: 'Mengobrol saat membaca Al-Quran',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 21 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Wahyu Setiawan',
    kelas: '1B',
    tingkat: 'SMA',
    jenisPelanggaran: 'Tidak mengenakan seragam sesuai ketentuan',
    keterangan: 'Celana tidak sesuai standar',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 22 * 24 * 60 * 60 * 1000)),
    namaSantri: 'Ahmad Dahlan',
    kelas: '2B',
    tingkat: 'SMA',
    jenisPelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Mengganggu orang yang sedang beribadah',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  }
];

async function restoreViolationData() {
  console.log('🚀 Starting Firebase Admin data restoration...');
  
  try {
    console.log(`📊 Adding ${sampleViolations.length} sample violation records to Firebase Firestore...`);

    // Insert sample data one by one to avoid batch size limits
    let successCount = 0;
    let errorCount = 0;

    for (const violation of sampleViolations) {
      try {
        await db.collection('pelanggaran').add(violation);
        successCount++;
        console.log(`✅ Added violation for ${violation.namaSantri}`);
      } catch (error) {
        errorCount++;
        console.error(`❌ Error adding violation for ${violation.namaSantri}:`, error.message);
      }
    }

    console.log(`\n🎉 Data restoration completed!`);
    console.log(`✅ Successfully added: ${successCount} records`);
    if (errorCount > 0) {
      console.log(`❌ Failed to add: ${errorCount} records`);
    }
    console.log(`📈 Total sample violation records added: ${successCount}`);

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  } finally {
    // Close the admin app
    await admin.app().delete();
  }
}

// Run the restoration
restoreViolationData();
