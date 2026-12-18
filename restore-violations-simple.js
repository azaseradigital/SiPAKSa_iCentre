// Script sederhana untuk memulihkan data pelanggaran dari notifikasi
// Jalankan dengan: node restore-violations-simple.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where, addDoc, updateDoc, doc, Timestamp, writeBatch } = require('firebase/firestore');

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

async function showStatistics() {
  console.log('📊 STATISTIK DATA PELANGGARAN\n');
  console.log('=' .repeat(40));
  
  try {
    // Notifikasi
    console.log('📋 Mengambil data notifikasi...');
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('type', '==', 'violation')
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    
    // Pelanggaran
    console.log('📋 Mengambil data pelanggaran...');
    const violationsQuery = query(collection(db, 'pelanggaran'));
    const violationsSnapshot = await getDocs(violationsQuery);
    
    // Pelanggaran yang dipulihkan
    console.log('📋 Mengambil data yang dipulihkan...');
    const restoredQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredSnapshot = await getDocs(restoredQuery);
    
    // Siswa
    console.log('📋 Mengambil data siswa...');
    const studentsQuery = query(collection(db, 'students'));
    const studentsSnapshot = await getDocs(studentsQuery);
    
    console.log(`📋 Notifikasi Pelanggaran: ${notificationsSnapshot.size}`);
    console.log(`📋 Total Data Pelanggaran: ${violationsSnapshot.size}`);
    console.log(`📋 Data yang Dipulihkan: ${restoredSnapshot.size}`);
    console.log(`📋 Data Original: ${violationsSnapshot.size - restoredSnapshot.size}`);
    console.log(`👥 Total Siswa: ${studentsSnapshot.size}`);
    
    // Contoh notifikasi
    console.log('\n📝 Contoh Notifikasi:');
    let count = 0;
    notificationsSnapshot.forEach(doc => {
      if (count < 3) {
        const data = doc.data();
        console.log(`   ${count + 1}. ${data.message}`);
        count++;
      }
    });
    
  } catch (error) {
    console.error('❌ Error statistik:', error);
    console.error('Detail error:', error.message);
    console.error('Code:', error.code);
  }
}

async function restoreViolationsSimple() {
  console.log('🔄 MEMULAI PROSES PEMULIHAN DATA PELANGGARAN\n');
  console.log('=' .repeat(50));

  try {
    // STEP 1: Ambil data notifikasi
    console.log('\n📊 STEP 1: Mengambil Data Notifikasi');
    console.log('-'.repeat(40));
    
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('type', '==', 'violation')
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    
    if (notificationsSnapshot.empty) {
      console.log('❌ Tidak ada notifikasi pelanggaran yang ditemukan');
      return;
    }

    console.log(`📋 Total notifikasi pelanggaran: ${notificationsSnapshot.size}`);

    // STEP 2: Ambil data siswa
    console.log('\n👥 STEP 2: Mengambil Data Siswa');
    console.log('-'.repeat(40));
    
    const studentsQuery = query(collection(db, 'students'));
    const studentsSnapshot = await getDocs(studentsQuery);
    const studentsMap = new Map();
    
    studentsSnapshot.forEach(doc => {
      const data = doc.data();
      studentsMap.set(data.nama, {
        id: doc.id,
        kelas: data.kelas || '',
        tingkat: data.tingkat || '',
        points: data.points || 0
      });
    });

    console.log(`📊 Total data siswa: ${studentsMap.size}`);

    // STEP 3: Proses pemulihan
    console.log('\n🔄 STEP 3: Proses Pemulihan Data');
    console.log('-'.repeat(40));
    
    let restoredCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const notificationDoc of notificationsSnapshot.docs) {
      const notificationData = notificationDoc.data();
      
      try {
        const message = notificationData.message || '';
        console.log(`\n📝 Memproses: ${message}`);
        
        // Pattern untuk parsing
        let violationMatch = message.match(/Pelanggaran (?:baru|dihapus): (.+?) - (.+?) \((\+(\d+) poin)\)/);
        
        if (!violationMatch) {
          violationMatch = message.match(/Pelanggaran: (.+?) terlambat absen (.+?) \((\+(\d+) poin)\)/);
          if (violationMatch) {
            violationMatch[2] = `Terlambat ${violationMatch[2]}`;
          }
        }
        
        if (!violationMatch) {
          violationMatch = message.match(/(.+?) terlambat absen (.+?) \((\+(\d+) poin)\)/);
          if (violationMatch) {
            violationMatch[2] = `Terlambat ${violationMatch[2]}`;
          }
        }

        if (violationMatch) {
          const namaSantri = violationMatch[1].trim();
          const jenisPelanggaran = violationMatch[2].trim();
          const pointsAdded = parseInt(violationMatch[4]) || 1;
          
          console.log(`   ✅ Parsed: ${namaSantri} - ${jenisPelanggaran} (+${pointsAdded} poin)`);

          // Ambil info siswa
          const studentInfo = studentsMap.get(namaSantri);
          const createdAt = notificationData.createdAt?.toDate?.() || notificationData.createdAt || new Date();
          const createdBy = notificationData.createdBy || notificationData.userId || 'system';
          
          // Buat data pelanggaran
          const violationData = {
            tanggal: createdAt,
            namaSantri: namaSantri,
            kelas: studentInfo?.kelas || '',
            tingkat: studentInfo?.tingkat || '',
            jenisPelanggaran: jenisPelanggaran,
            keterangan: `Dipulihkan dari notifikasi: ${message}`,
            pointsAdded: pointsAdded,
            pencatatId: createdBy,
            pencatatNama: createdBy,
            isDeleted: false,
            restoredFromNotification: true,
            restoredAt: Timestamp.now(),
            originalNotificationId: notificationDoc.id,
            studentId: studentInfo?.id || null
          };

          // Tambahkan ke collection pelanggaran
          const docRef = await addDoc(collection(db, 'pelanggaran'), violationData);
          console.log(`   ✅ Dipulihkan dengan ID: ${docRef.id}`);
          restoredCount++;
          
        } else {
          console.log(`   ⚠️  Tidak dapat parse pesan`);
          skippedCount++;
        }
        
      } catch (error) {
        console.error(`   ❌ Error memproses: ${error.message}`);
        errorCount++;
      }
    }

    // STEP 4: Ringkasan akhir
    console.log('\n📋 STEP 4: Ringkasan Akhir');
    console.log('-'.repeat(40));
    console.log(`✅ Berhasil dipulihkan: ${restoredCount} data`);
    console.log(`⏭️  Dilewati: ${skippedCount} data`);
    console.log(`❌ Error: ${errorCount} data`);
    console.log(`📋 Total notifikasi diproses: ${notificationsSnapshot.size}`);

    console.log('\n🎉 PROSES PEMULIHAN SELESAI!');
    console.log('=' .repeat(50));

  } catch (error) {
    console.error('❌ Error fatal:', error);
    console.error('Detail error:', error.message);
    console.error('Code:', error.code);
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--stats')) {
    await showStatistics();
  } else {
    await restoreViolationsSimple();
  }
}

// Jalankan script
main();
