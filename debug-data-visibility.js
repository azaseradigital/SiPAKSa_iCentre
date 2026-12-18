// Script untuk mendiagnosis masalah data tidak tampil di aplikasi
// Jalankan script ini di console browser saat aplikasi SiPAKSa terbuka

console.log('🔍 Starting data visibility diagnosis...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Fungsi untuk mendiagnosis data visibility
async function diagnoseDataVisibility() {
  try {
    // Import Firebase functions
    const { collection, getDocs, query, where, orderBy, limit } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    
    // Get Firestore instance
    const db = firebase.firestore();
    
    console.log('📊 Checking data visibility...');
    
    // 1. Check authentication status
    const auth = firebase.auth();
    const currentUser = auth.currentUser;
    console.log('🔐 Authentication Status:', currentUser ? 'Logged in' : 'Not logged in');
    if (currentUser) {
      console.log('👤 User:', currentUser.email);
      console.log('🆔 UID:', currentUser.uid);
    }
    
    // 2. Check absensi collection
    console.log('\n📋 Checking absensi collection...');
    try {
      const absensiQuery = query(collection(db, 'absensi'), limit(5));
      const absensiSnapshot = await getDocs(absensiQuery);
      console.log(`✅ Absensi collection accessible. Found ${absensiSnapshot.size} documents.`);
      
      if (absensiSnapshot.size > 0) {
        console.log('📝 Sample absensi data:');
        absensiSnapshot.docs.forEach((doc, index) => {
          const data = doc.data();
          console.log(`  ${index + 1}. ${data.namaSantri} - ${data.aktivitas} - ${data.tanggal?.toDate?.() || data.tanggal}`);
        });
      }
    } catch (error) {
      console.error('❌ Error accessing absensi collection:', error.message);
    }
    
    // 3. Check pelanggaran collection
    console.log('\n📋 Checking pelanggaran collection...');
    try {
      const pelanggaranQuery = query(collection(db, 'pelanggaran'), limit(5));
      const pelanggaranSnapshot = await getDocs(pelanggaranQuery);
      console.log(`✅ Pelanggaran collection accessible. Found ${pelanggaranSnapshot.size} documents.`);
      
      if (pelanggaranSnapshot.size > 0) {
        console.log('📝 Sample pelanggaran data:');
        pelanggaranSnapshot.docs.forEach((doc, index) => {
          const data = doc.data();
          console.log(`  ${index + 1}. ${data.namaSantri} - ${data.jenisPelanggaran} - ${data.tanggal?.toDate?.() || data.tanggal}`);
        });
      }
    } catch (error) {
      console.error('❌ Error accessing pelanggaran collection:', error.message);
    }
    
    // 4. Check students collection
    console.log('\n📋 Checking students collection...');
    try {
      const studentsQuery = query(collection(db, 'students'), limit(5));
      const studentsSnapshot = await getDocs(studentsQuery);
      console.log(`✅ Students collection accessible. Found ${studentsSnapshot.size} documents.`);
      
      if (studentsSnapshot.size > 0) {
        console.log('📝 Sample students data:');
        studentsSnapshot.docs.forEach((doc, index) => {
          const data = doc.data();
          console.log(`  ${index + 1}. ${data.nama} - ${data.kelas} - ${data.tingkat}`);
        });
      }
    } catch (error) {
      console.error('❌ Error accessing students collection:', error.message);
    }
    
    // 5. Check specific data that should be visible
    console.log('\n🔍 Checking specific data visibility...');
    
    // Check for Ahmad Fatih Rizqie Oetama
    try {
      const specificQuery = query(
        collection(db, 'absensi'),
        where('namaSantri', '==', 'Ahmad Fatih Rizqie Oetama')
      );
      const specificSnapshot = await getDocs(specificQuery);
      console.log(`✅ Found ${specificSnapshot.size} records for Ahmad Fatih Rizqie Oetama`);
      
      if (specificSnapshot.size > 0) {
        specificSnapshot.docs.forEach((doc, index) => {
          const data = doc.data();
          console.log(`  ${index + 1}. ${data.namaSantri} - ${data.aktivitas} - ${data.status} - ${data.tanggal?.toDate?.() || data.tanggal}`);
        });
      }
    } catch (error) {
      console.error('❌ Error checking specific data:', error.message);
    }
    
    // 6. Check user permissions
    console.log('\n🔐 Checking user permissions...');
    try {
      if (currentUser) {
        const userDoc = await getDocs(query(collection(db, 'users'), where('__name__', '==', currentUser.uid)));
        if (!userDoc.empty) {
          const userData = userDoc.docs[0].data();
          console.log('👤 User Role:', userData.role || 'Not set');
          console.log('👤 User Position:', userData.position || 'Not set');
        } else {
          console.log('⚠️ User document not found in users collection');
        }
      }
    } catch (error) {
      console.error('❌ Error checking user permissions:', error.message);
    }
    
    console.log('\n🎯 Diagnosis Summary:');
    console.log('- If data is accessible but not showing in app, check:');
    console.log('  1. Date filters in the app');
    console.log('  2. Activity filters (Pagi, KBM, Halaqah, etc.)');
    console.log('  3. Institution/class filters');
    console.log('  4. Search queries');
    console.log('- If data is not accessible, check:');
    console.log('  1. Authentication status');
    console.log('  2. User permissions');
    console.log('  3. Firebase security rules');
    
  } catch (error) {
    console.error('❌ Unexpected error during diagnosis:', error);
  }
}

// Fungsi untuk test query yang sama dengan aplikasi
async function testAppQueries() {
  try {
    const { collection, getDocs, query, where, orderBy, Timestamp } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    const db = firebase.firestore();
    
    console.log('\n🧪 Testing app-specific queries...');
    
    // Test query seperti di AbsenPage
    const today = new Date();
    const startOfDay = new Date(today);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);
    
    console.log('📅 Testing today\'s attendance query...');
    const todayQuery = query(
      collection(db, "absensi"),
      where('aktivitas', '==', 'Pagi'),
      where('tanggal', '>=', Timestamp.fromDate(startOfDay)),
      where('tanggal', '<=', Timestamp.fromDate(endOfDay)),
      orderBy('tanggal')
    );
    
    try {
      const todaySnapshot = await getDocs(todayQuery);
      console.log(`✅ Today's Pagi attendance: ${todaySnapshot.size} records`);
      
      if (todaySnapshot.size > 0) {
        todaySnapshot.docs.forEach((doc, index) => {
          const data = doc.data();
          console.log(`  ${index + 1}. ${data.namaSantri} - ${data.status} - ${data.tanggal?.toDate?.() || data.tanggal}`);
        });
      }
    } catch (error) {
      console.error('❌ Error with today\'s query:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Error testing app queries:', error);
  }
}

// Jalankan diagnosis
diagnoseDataVisibility().then(() => {
  testAppQueries();
});

console.log(`
📖 INSTRUKSI PENGGUNAAN:

1. JALANKAN DIAGNOSIS:
   Script akan otomatis berjalan dan menampilkan hasil diagnosis.

2. PERIKSA HASIL:
   - Jika data accessible: masalah ada di filter aplikasi
   - Jika data tidak accessible: masalah ada di permissions/authentication

3. SOLUSI BERDASARKAN HASIL:
   - Clear browser cache dan cookies
   - Logout dan login kembali
   - Periksa filter di aplikasi
   - Hubungi admin jika ada masalah permissions
`);

