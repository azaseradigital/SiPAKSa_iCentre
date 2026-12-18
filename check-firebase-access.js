// Script untuk mengecek akses Firebase
// Jalankan dengan: node check-firebase-access.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where } = require('firebase/firestore');

// Konfigurasi Firebase untuk aplikasi SiPAKSa
const firebaseConfig = {
  apiKey: "AIzaSyA8ESdeDBZPN_noGNOrmT9bcQ3e0grL8ss",
  authDomain: "app-pelanggaranicete.firebaseapp.com",
  databaseURL: "https://app-pelanggaranicete-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "app-pelanggaranicete",
  storageBucket: "app-pelanggaranicete.firebasestorage.app",
  messagingSenderId: "294387952818",
  appId: "1:294387952818:web:74fc09e4716da14ac6adab",
  measurementId: "G-8L3PEL0PK5"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkFirebaseAccess() {
  console.log('🔍 MENGE CEK AKSES FIREBASE\n');
  console.log('=' .repeat(40));

  try {
    // Test 1: Cek koneksi Firebase
    console.log('1. Testing koneksi Firebase...');
    console.log('   Project ID:', firebaseConfig.projectId);
    console.log('   ✅ Firebase berhasil diinisialisasi');

    // Test 2: Cek collection students
    console.log('\n2. Testing akses collection students...');
    try {
      const studentsQuery = query(collection(db, 'students'));
      const studentsSnapshot = await getDocs(studentsQuery);
      console.log(`   ✅ Collection 'students' dapat diakses`);
      console.log(`   📊 Total data: ${studentsSnapshot.size}`);
      
      if (studentsSnapshot.size > 0) {
        const firstStudent = studentsSnapshot.docs[0].data();
        console.log(`   📝 Contoh data: ${firstStudent.nama || 'Nama tidak ada'}`);
      }
    } catch (error) {
      console.log(`   ❌ Error akses students: ${error.message}`);
    }

    // Test 3: Cek collection pelanggaran
    console.log('\n3. Testing akses collection pelanggaran...');
    try {
      const violationsQuery = query(collection(db, 'pelanggaran'));
      const violationsSnapshot = await getDocs(violationsQuery);
      console.log(`   ✅ Collection 'pelanggaran' dapat diakses`);
      console.log(`   📊 Total data: ${violationsSnapshot.size}`);
      
      if (violationsSnapshot.size > 0) {
        const firstViolation = violationsSnapshot.docs[0].data();
        console.log(`   📝 Contoh data: ${firstViolation.namaSantri || 'Nama tidak ada'}`);
      }
    } catch (error) {
      console.log(`   ❌ Error akses pelanggaran: ${error.message}`);
    }

    // Test 4: Cek collection notifications
    console.log('\n4. Testing akses collection notifications...');
    try {
      const notificationsQuery = query(collection(db, 'notifications'));
      const notificationsSnapshot = await getDocs(notificationsQuery);
      console.log(`   ✅ Collection 'notifications' dapat diakses`);
      console.log(`   📊 Total data: ${notificationsSnapshot.size}`);
      
      if (notificationsSnapshot.size > 0) {
        const firstNotification = notificationsSnapshot.docs[0].data();
        console.log(`   📝 Contoh data: ${firstNotification.message || 'Message tidak ada'}`);
        console.log(`   📝 Type: ${firstNotification.type || 'Type tidak ada'}`);
      }
    } catch (error) {
      console.log(`   ❌ Error akses notifications: ${error.message}`);
    }

    // Test 5: Cek notifications dengan filter type
    console.log('\n5. Testing filter notifications by type...');
    try {
      const notificationsQuery = query(
        collection(db, 'notifications'),
        where('type', '==', 'violation')
      );
      const notificationsSnapshot = await getDocs(notificationsQuery);
      console.log(`   ✅ Filter notifications berhasil`);
      console.log(`   📊 Total notifications violation: ${notificationsSnapshot.size}`);
      
      if (notificationsSnapshot.size > 0) {
        console.log('   📝 Contoh notifications violation:');
        notificationsSnapshot.docs.slice(0, 3).forEach((doc, index) => {
          const data = doc.data();
          console.log(`      ${index + 1}. ${data.message || 'Message tidak ada'}`);
        });
      }
    } catch (error) {
      console.log(`   ❌ Error filter notifications: ${error.message}`);
    }

    // Test 6: Cek collection lain yang mungkin ada
    console.log('\n6. Testing collection lain...');
    const collectionsToCheck = ['users', 'absensi', 'settings', 'logs'];
    
    for (const collectionName of collectionsToCheck) {
      try {
        const query = query(collection(db, collectionName));
        const snapshot = await getDocs(query);
        console.log(`   ✅ Collection '${collectionName}': ${snapshot.size} data`);
      } catch (error) {
        console.log(`   ❌ Collection '${collectionName}': ${error.message}`);
      }
    }

    console.log('\n🎉 PENGECEKAN SELESAI!');
    console.log('=' .repeat(40));

  } catch (error) {
    console.error('❌ Error fatal:', error);
    console.error('Detail error:', error.message);
    console.error('Code:', error.code);
  }
}

// Jalankan script
checkFirebaseAccess();
