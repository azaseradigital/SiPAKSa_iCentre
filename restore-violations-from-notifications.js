// Script untuk mengembalikan data pelanggaran dari notifikasi
// Jalankan dengan: node restore-violations-from-notifications.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where, addDoc, updateDoc, doc, Timestamp } = require('firebase/firestore');

// Konfigurasi Firebase (sesuaikan dengan konfigurasi Anda)
const firebaseConfig = {
  // Tambahkan konfigurasi Firebase Anda di sini
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function restoreViolationsFromNotifications() {
  console.log('🔄 Memulai proses pemulihan data pelanggaran dari notifikasi...\n');

  try {
    // 1. Ambil semua notifikasi yang terkait dengan pelanggaran
    console.log('1. Mengambil data notifikasi pelanggaran...');
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('type', '==', 'violation')
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    
    if (notificationsSnapshot.empty) {
      console.log('❌ Tidak ada notifikasi pelanggaran yang ditemukan');
      return;
    }

    console.log(`📋 Ditemukan ${notificationsSnapshot.size} notifikasi pelanggaran\n`);

    // 2. Ambil data pelanggaran yang ada untuk perbandingan
    console.log('2. Mengambil data pelanggaran yang ada...');
    const violationsQuery = query(collection(db, 'pelanggaran'));
    const violationsSnapshot = await getDocs(violationsQuery);
    const existingViolations = new Set();
    
    violationsSnapshot.forEach(doc => {
      const data = doc.data();
      // Buat key unik berdasarkan kombinasi data
      const key = `${data.namaSantri}_${data.tanggal?.toDate?.() || data.tanggal}_${data.jenisPelanggaran}`;
      existingViolations.add(key);
    });

    console.log(`📊 Ditemukan ${violationsSnapshot.size} data pelanggaran yang sudah ada\n`);

    // 3. Proses setiap notifikasi
    console.log('3. Memproses notifikasi untuk membuat data pelanggaran...');
    let restoredCount = 0;
    let skippedCount = 0;

    for (const notificationDoc of notificationsSnapshot.docs) {
      const notificationData = notificationDoc.data();
      
      try {
        // Parse pesan notifikasi untuk mengekstrak data
        const message = notificationData.message || '';
        
        // Pattern untuk mengekstrak data dari pesan notifikasi
        // Contoh pesan: "Pelanggaran baru: Ahmad - Terlambat (+5 poin)"
        const violationMatch = message.match(/Pelanggaran (?:baru|dihapus): (.+?) - (.+?) \((\+(\d+) poin)\)/);
        
        if (violationMatch) {
          const namaSantri = violationMatch[1].trim();
          const jenisPelanggaran = violationMatch[2].trim();
          const pointsAdded = parseInt(violationMatch[4]) || 1;
          
          // Buat key unik untuk pengecekan duplikasi
          const violationKey = `${namaSantri}_${notificationData.createdAt?.toDate?.() || notificationData.createdAt}_${jenisPelanggaran}`;
          
          if (existingViolations.has(violationKey)) {
            console.log(`⏭️  Data sudah ada: ${namaSantri} - ${jenisPelanggaran}`);
            skippedCount++;
            continue;
          }

          // Coba ekstrak data tambahan dari notifikasi
          const createdAt = notificationData.createdAt?.toDate?.() || notificationData.createdAt || new Date();
          const createdBy = notificationData.createdBy || notificationData.userId || 'system';
          
          // Buat data pelanggaran baru
          const violationData = {
            tanggal: createdAt,
            namaSantri: namaSantri,
            kelas: '', // Akan diisi nanti jika ada data siswa
            tingkat: '', // Akan diisi nanti jika ada data siswa
            jenisPelanggaran: jenisPelanggaran,
            keterangan: `Dipulihkan dari notifikasi: ${message}`,
            pointsAdded: pointsAdded,
            pencatatId: createdBy,
            pencatatNama: createdBy,
            isDeleted: false, // Data yang dipulihkan tidak dihapus
            restoredFromNotification: true,
            restoredAt: Timestamp.now(),
            originalNotificationId: notificationDoc.id
          };

          // Tambahkan ke collection pelanggaran
          await addDoc(collection(db, 'pelanggaran'), violationData);
          console.log(`✅ Dipulihkan: ${namaSantri} - ${jenisPelanggaran} (+${pointsAdded} poin)`);
          restoredCount++;
          
          // Tambahkan ke set existing untuk mencegah duplikasi
          existingViolations.add(violationKey);
          
        } else {
          console.log(`⚠️  Tidak dapat parse pesan: ${message}`);
          skippedCount++;
        }
        
      } catch (error) {
        console.error(`❌ Error memproses notifikasi ${notificationDoc.id}:`, error);
        skippedCount++;
      }
    }

    console.log('\n📊 Ringkasan Pemulihan:');
    console.log(`✅ Berhasil dipulihkan: ${restoredCount} data`);
    console.log(`⏭️  Dilewati: ${skippedCount} data`);
    console.log(`📋 Total notifikasi diproses: ${notificationsSnapshot.size}`);

    if (restoredCount > 0) {
      console.log('\n🔄 Memperbarui poin siswa...');
      await updateStudentPoints();
    }

    console.log('\n🎉 Proses pemulihan selesai!');

  } catch (error) {
    console.error('❌ Error selama pemulihan:', error);
  }
}

async function updateStudentPoints() {
  console.log('4. Memperbarui poin siswa...');
  
  try {
    // Ambil semua data siswa
    const studentsQuery = query(collection(db, 'students'));
    const studentsSnapshot = await getDocs(studentsQuery);
    const studentsMap = new Map();
    
    studentsSnapshot.forEach(doc => {
      const data = doc.data();
      studentsMap.set(data.nama, { id: doc.id, points: data.points || 0 });
    });

    // Ambil semua data pelanggaran yang dipulihkan
    const restoredViolationsQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredViolationsSnapshot = await getDocs(restoredViolationsQuery);
    
    const studentPointUpdates = new Map();
    
    restoredViolationsSnapshot.forEach(doc => {
      const data = doc.data();
      const studentName = data.namaSantri;
      const pointsAdded = data.pointsAdded || 0;
      
      if (studentsMap.has(studentName)) {
        const currentPoints = studentPointUpdates.get(studentName) || studentsMap.get(studentName).points;
        studentPointUpdates.set(studentName, currentPoints + pointsAdded);
      }
    });

    // Update poin siswa
    let updatedCount = 0;
    for (const [studentName, newPoints] of studentPointUpdates) {
      const studentData = studentsMap.get(studentName);
      if (studentData) {
        await updateDoc(doc(db, 'students', studentData.id), {
          points: Math.min(100, Math.max(0, newPoints)) // Batasi antara 0-100
        });
        console.log(`   ✅ ${studentName}: ${studentData.points} → ${newPoints} poin`);
        updatedCount++;
      }
    }

    console.log(`📊 Berhasil memperbarui poin ${updatedCount} siswa`);

  } catch (error) {
    console.error('❌ Error memperbarui poin siswa:', error);
  }
}

// Fungsi untuk melihat statistik data
async function showStatistics() {
  console.log('📊 Statistik Data:\n');
  
  try {
    // Hitung notifikasi pelanggaran
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('type', '==', 'violation')
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    
    // Hitung data pelanggaran
    const violationsQuery = query(collection(db, 'pelanggaran'));
    const violationsSnapshot = await getDocs(violationsQuery);
    
    // Hitung data yang dipulihkan
    const restoredQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredSnapshot = await getDocs(restoredQuery);
    
    console.log(`📋 Total Notifikasi Pelanggaran: ${notificationsSnapshot.size}`);
    console.log(`📋 Total Data Pelanggaran: ${violationsSnapshot.size}`);
    console.log(`📋 Data yang Dipulihkan: ${restoredSnapshot.size}`);
    
    // Tampilkan beberapa contoh notifikasi
    console.log('\n📝 Contoh Notifikasi:');
    let count = 0;
    notificationsSnapshot.forEach(doc => {
      if (count < 5) {
        const data = doc.data();
        console.log(`   - ${data.message} (${data.createdAt?.toDate?.() || data.createdAt})`);
        count++;
      }
    });
    
  } catch (error) {
    console.error('❌ Error mengambil statistik:', error);
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--stats')) {
    await showStatistics();
  } else {
    await restoreViolationsFromNotifications();
  }
}

// Jalankan script
main();
