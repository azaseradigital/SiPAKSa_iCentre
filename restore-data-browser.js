// Script untuk mengembalikan data pelanggaran yang terhapus
// Jalankan script ini di console browser saat aplikasi SiPAKSa terbuka

console.log('🚀 Starting data restoration in browser...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Data sample pelanggaran
const sampleViolations = [
  {
    tanggal: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
    namaSantri: 'Ahmad Fauzi',
    kelas: '1A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak mengenakan seragam sesuai ketentuan',
    keterangan: 'Tidak memakai dasi',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    namaSantri: 'Muhammad Ridho',
    kelas: '2B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Terlambat masuk sekolah',
    keterangan: 'Terlambat 15 menit',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    namaSantri: 'Abdul Rahman',
    kelas: '3A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak melaksanakan salat sunnah Qobliyah',
    keterangan: '',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
    namaSantri: 'Zaid Malik',
    kelas: '1C',
    tingkat: 'SMP',
    jenisPelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Berbicara keras saat di masjid',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    namaSantri: 'Omar Hakim',
    kelas: '2A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak memakai kopiah pada waktu dan tempat yang diwajibkan',
    keterangan: 'Saat salat berjamaah',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
    namaSantri: 'Yusuf Ibrahim',
    kelas: '3B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Terlambat masuk masjid pada waktu salat berjamaah',
    keterangan: 'Terlambat salat maghrib',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    namaSantri: 'Hamza Ali',
    kelas: '1B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak berdzikir setelah salat wajib',
    keterangan: '',
    pointsAdded: 2,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    namaSantri: 'Bilal Hassan',
    kelas: '2C',
    tingkat: 'SMP',
    jenisPelanggaran: 'Mengobrol di dalam masjid tanpa keperluan syari',
    keterangan: 'Mengobrol saat khutbah',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000),
    namaSantri: 'Salman Farisi',
    kelas: '3C',
    tingkat: 'SMP',
    jenisPelanggaran: 'Bermain-main saat kegiatan belajar atau halaqah',
    keterangan: 'Mengganggu teman saat belajar',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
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
    tanggal: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000),
    namaSantri: 'Anas Malik',
    kelas: '1A',
    tingkat: 'SMA',
    jenisPelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Tertawa keras di masjid',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
    namaSantri: 'Fadil Hasan',
    kelas: '2A',
    tingkat: 'SMA',
    jenisPelanggaran: 'Terlambat masuk masjid pada waktu salat berjamaah',
    keterangan: 'Terlambat salat subuh',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 3 * 60 * 60 * 1000), // 3 hours ago
    namaSantri: 'Naufal Hakim',
    kelas: '1A',
    tingkat: 'SMP',
    jenisPelanggaran: 'Tidak mengenakan seragam sesuai ketentuan',
    keterangan: 'Sepatu tidak sesuai aturan',
    pointsAdded: 3,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
    namaSantri: 'Aziz Rahman',
    kelas: '1B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Bermain-main di dalam masjid',
    keterangan: 'Main ponsel di masjid',
    pointsAdded: 5,
    pencatatNama: 'Admin Sistem'
  },
  {
    tanggal: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
    namaSantri: 'Hakim Faruq',
    kelas: '2B',
    tingkat: 'SMP',
    jenisPelanggaran: 'Mengobrol di dalam masjid tanpa keperluan syari',
    keterangan: 'Mengobrol saat imam khutbah',
    pointsAdded: 4,
    pencatatNama: 'Admin Sistem'
  }
];

// Fungsi untuk menambahkan data pelanggaran
async function addViolationData() {
  try {
    // Import Firebase functions
    const { collection, addDoc, Timestamp } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    
    // Get Firestore instance
    const db = firebase.firestore();
    
    let successCount = 0;
    let errorCount = 0;

    console.log(`📊 Adding ${sampleViolations.length} sample violation records...`);

    for (const violation of sampleViolations) {
      try {
        // Convert Date to Firestore Timestamp
        const violationData = {
          ...violation,
          tanggal: Timestamp.fromDate(violation.tanggal)
        };

        await addDoc(collection(db, 'pelanggaran'), violationData);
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
  }
}

// Jalankan fungsi
addViolationData();
