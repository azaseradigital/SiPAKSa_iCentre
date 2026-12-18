// Script untuk memulihkan data pelanggaran dari notifikasi - JALANKAN DI BROWSER CONSOLE
// Copy dan paste script ini ke browser console aplikasi SiPAKSa Anda

// Pastikan Anda sudah login sebagai admin di aplikasi web
console.log('🔄 MEMULAI PROSES PEMULIHAN DATA PELANGGARAN DARI BROWSER\n');

// Fungsi untuk memulihkan data pelanggaran
async function restoreViolationsFromBrowser() {
  try {
    // STEP 1: Analisis data notifikasi
    console.log('📊 STEP 1: Analisis Data Notifikasi');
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
    
    // Analisis pattern notifikasi
    const patterns = new Map();
    notificationsSnapshot.forEach(doc => {
      const data = doc.data();
      const message = data.message || '';
      
      if (message.includes('Pelanggaran baru:')) {
        patterns.set('new', (patterns.get('new') || 0) + 1);
      } else if (message.includes('Pelanggaran dihapus:')) {
        patterns.set('deleted', (patterns.get('deleted') || 0) + 1);
      } else if (message.includes('terlambat')) {
        patterns.set('late', (patterns.get('late') || 0) + 1);
      } else {
        patterns.set('other', (patterns.get('other') || 0) + 1);
      }
    });
    
    console.log('📝 Pattern notifikasi:');
    patterns.forEach((count, pattern) => {
      console.log(`   - ${pattern}: ${count} notifikasi`);
    });

    // STEP 2: Ambil data siswa untuk mapping
    console.log('\n👥 STEP 2: Mapping Data Siswa');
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

    // STEP 3: Ambil data pelanggaran yang ada
    console.log('\n📋 STEP 3: Analisis Data Pelanggaran Existing');
    console.log('-'.repeat(40));
    
    const violationsQuery = query(collection(db, 'pelanggaran'));
    const violationsSnapshot = await getDocs(violationsQuery);
    const existingViolations = new Set();
    
    violationsSnapshot.forEach(doc => {
      const data = doc.data();
      const key = `${data.namaSantri}_${data.tanggal?.toDate?.() || data.tanggal}_${data.jenisPelanggaran}`;
      existingViolations.add(key);
    });

    console.log(`📊 Total data pelanggaran existing: ${violationsSnapshot.size}`);

    // STEP 4: Proses pemulihan
    console.log('\n🔄 STEP 4: Proses Pemulihan Data');
    console.log('-'.repeat(40));
    
    let restoredCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const restoredData = [];

    for (const notificationDoc of notificationsSnapshot.docs) {
      const notificationData = notificationDoc.data();
      
      try {
        const message = notificationData.message || '';
        
        // Multiple patterns untuk parsing
        let violationMatch = null;
        
        // Pattern 1: "Pelanggaran baru: Ahmad - Terlambat (+5 poin)"
        violationMatch = message.match(/Pelanggaran (?:baru|dihapus): (.+?) - (.+?) \((\+(\d+) poin)\)/);
        
        // Pattern 2: "Pelanggaran: Ahmad terlambat absen Pagi (+1 poin)."
        if (!violationMatch) {
          violationMatch = message.match(/Pelanggaran: (.+?) terlambat absen (.+?) \((\+(\d+) poin)\)/);
          if (violationMatch) {
            violationMatch[2] = `Terlambat ${violationMatch[2]}`;
          }
        }
        
        // Pattern 3: "Ahmad terlambat absen Pagi (+1 poin)."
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
          
          // Buat key unik untuk pengecekan duplikasi
          const createdAt = notificationData.createdAt?.toDate?.() || notificationData.createdAt || new Date();
          const violationKey = `${namaSantri}_${createdAt}_${jenisPelanggaran}`;
          
          if (existingViolations.has(violationKey)) {
            console.log(`⏭️  Data sudah ada: ${namaSantri} - ${jenisPelanggaran}`);
            skippedCount++;
            continue;
          }

          // Ambil info siswa
          const studentInfo = studentsMap.get(namaSantri);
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
          console.log(`✅ Dipulihkan: ${namaSantri} - ${jenisPelanggaran} (+${pointsAdded} poin) [ID: ${docRef.id}]`);
          restoredCount++;
          
          // Simpan untuk update poin nanti
          restoredData.push({
            studentName: namaSantri,
            pointsAdded: pointsAdded,
            studentInfo: studentInfo
          });
          
          // Tambahkan ke set existing
          existingViolations.add(violationKey);
          
        } else {
          console.log(`⚠️  Tidak dapat parse: ${message}`);
          skippedCount++;
        }
        
      } catch (error) {
        console.error(`❌ Error memproses notifikasi ${notificationDoc.id}:`, error);
        errorCount++;
      }
    }

    // STEP 5: Update poin siswa
    console.log('\n📊 STEP 5: Update Poin Siswa');
    console.log('-'.repeat(40));
    
    if (restoredData.length > 0) {
      const studentPointUpdates = new Map();
      
      // Hitung total poin untuk setiap siswa
      restoredData.forEach(item => {
        if (item.studentInfo) {
          const currentPoints = studentPointUpdates.get(item.studentName) || item.studentInfo.points;
          studentPointUpdates.set(item.studentName, currentPoints + item.pointsAdded);
        }
      });

      // Update poin siswa
      const batch = writeBatch(db);
      let updatedCount = 0;
      
      for (const [studentName, newPoints] of studentPointUpdates) {
        const studentInfo = studentsMap.get(studentName);
        if (studentInfo) {
          const finalPoints = Math.min(100, Math.max(0, newPoints)); // Batasi 0-100
          batch.update(doc(db, 'students', studentInfo.id), {
            points: finalPoints
          });
          console.log(`   ✅ ${studentName}: ${studentInfo.points} → ${finalPoints} poin`);
          updatedCount++;
        }
      }

      await batch.commit();
      console.log(`📊 Berhasil memperbarui poin ${updatedCount} siswa`);
    }

    // STEP 6: Ringkasan akhir
    console.log('\n📋 STEP 6: Ringkasan Akhir');
    console.log('-'.repeat(40));
    console.log(`✅ Berhasil dipulihkan: ${restoredCount} data`);
    console.log(`⏭️  Dilewati: ${skippedCount} data`);
    console.log(`❌ Error: ${errorCount} data`);
    console.log(`📋 Total notifikasi diproses: ${notificationsSnapshot.size}`);
    console.log(`📊 Total data pelanggaran sekarang: ${violationsSnapshot.size + restoredCount}`);

    // Verifikasi final
    console.log('\n🔍 Verifikasi Final:');
    const finalViolationsQuery = query(collection(db, 'pelanggaran'));
    const finalViolationsSnapshot = await getDocs(finalViolationsQuery);
    const restoredViolationsQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredViolationsSnapshot = await getDocs(restoredViolationsQuery);
    
    console.log(`📊 Total data pelanggaran: ${finalViolationsSnapshot.size}`);
    console.log(`📊 Data yang dipulihkan: ${restoredViolationsSnapshot.size}`);
    console.log(`📊 Data original: ${finalViolationsSnapshot.size - restoredViolationsSnapshot.size}`);

    console.log('\n🎉 PROSES PEMULIHAN SELESAI!');
    console.log('=' .repeat(60));

  } catch (error) {
    console.error('❌ Error fatal:', error);
  }
}

// Fungsi untuk melihat statistik
async function showStatistics() {
  console.log('📊 STATISTIK DATA PELANGGARAN\n');
  console.log('=' .repeat(40));
  
  try {
    // Notifikasi
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('type', '==', 'violation')
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    
    // Pelanggaran
    const violationsQuery = query(collection(db, 'pelanggaran'));
    const violationsSnapshot = await getDocs(violationsQuery);
    
    // Pelanggaran yang dipulihkan
    const restoredQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredSnapshot = await getDocs(restoredQuery);
    
    // Siswa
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
  }
}

// Fungsi untuk test parsing
async function testParsing() {
  console.log('🧪 TEST PARSING NOTIFIKASI\n');
  console.log('=' .repeat(40));
  
  try {
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('type', '==', 'violation')
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    
    if (notificationsSnapshot.empty) {
      console.log('❌ Tidak ada notifikasi pelanggaran yang ditemukan');
      return;
    }

    console.log(`📊 Total notifikasi: ${notificationsSnapshot.size}\n`);

    let successCount = 0;
    let failCount = 0;

    notificationsSnapshot.forEach((doc, index) => {
      const data = doc.data();
      const message = data.message || '';
      
      console.log(`${index + 1}. ${message}`);
      
      // Test parsing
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
        console.log(`   ✅ ${namaSantri} - ${jenisPelanggaran} (+${pointsAdded} poin)`);
        successCount++;
      } else {
        console.log(`   ❌ Tidak dapat parse`);
        failCount++;
      }
      
      console.log('');
    });

    console.log('📊 RINGKASAN TEST:');
    console.log(`✅ Berhasil parse: ${successCount} notifikasi`);
    console.log(`❌ Gagal parse: ${failCount} notifikasi`);
    console.log(`📈 Success rate: ${((successCount / notificationsSnapshot.size) * 100).toFixed(1)}%`);
    
  } catch (error) {
    console.error('❌ Error test parsing:', error);
  }
}

// INSTRUKSI PENGGUNAAN:
console.log('\n📋 INSTRUKSI PENGGUNAAN:');
console.log('1. Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa');
console.log('2. Buka Developer Tools (F12) → Console');
console.log('3. Jalankan salah satu fungsi berikut:');
console.log('   - showStatistics()     → Lihat statistik data');
console.log('   - testParsing()        → Test parsing notifikasi');
console.log('   - restoreViolationsFromBrowser() → Jalankan pemulihan data');
console.log('\n⚠️  PERINGATAN: Pastikan Anda sudah backup data sebelum menjalankan pemulihan!');

// Export fungsi untuk digunakan di console
window.restoreViolationsFromBrowser = restoreViolationsFromBrowser;
window.showStatistics = showStatistics;
window.testParsing = testParsing;

console.log('\n✅ Script siap digunakan!');
