// Script untuk memperbaiki data pelanggaran yang dipulihkan
// Jalankan dengan: node fix-restored-violations.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where, updateDoc, doc, writeBatch } = require('firebase/firestore');

// Konfigurasi Firebase (sesuaikan dengan konfigurasi Anda)
const firebaseConfig = {
  // Tambahkan konfigurasi Firebase Anda di sini
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function fixRestoredViolations() {
  console.log('🔧 Memulai perbaikan data pelanggaran yang dipulihkan...\n');

  try {
    // 1. Ambil data siswa untuk mapping
    console.log('1. Mengambil data siswa...');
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

    console.log(`📊 Ditemukan ${studentsMap.size} data siswa\n`);

    // 2. Ambil data pelanggaran yang dipulihkan
    console.log('2. Mengambil data pelanggaran yang dipulihkan...');
    const restoredViolationsQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredViolationsSnapshot = await getDocs(restoredViolationsQuery);
    
    if (restoredViolationsSnapshot.empty) {
      console.log('❌ Tidak ada data pelanggaran yang dipulihkan untuk diperbaiki');
      return;
    }

    console.log(`📋 Ditemukan ${restoredViolationsSnapshot.size} data pelanggaran yang dipulihkan\n`);

    // 3. Perbaiki data pelanggaran
    console.log('3. Memperbaiki data pelanggaran...');
    const batch = writeBatch(db);
    let fixedCount = 0;
    let notFoundCount = 0;

    for (const violationDoc of restoredViolationsSnapshot.docs) {
      const violationData = violationDoc.data();
      const studentName = violationData.namaSantri;
      
      if (studentsMap.has(studentName)) {
        const studentInfo = studentsMap.get(studentName);
        
        // Update data pelanggaran dengan informasi siswa
        batch.update(doc(db, 'pelanggaran', violationDoc.id), {
          kelas: studentInfo.kelas,
          tingkat: studentInfo.tingkat,
          fixedAt: new Date(),
          studentId: studentInfo.id
        });
        
        console.log(`✅ Diperbaiki: ${studentName} - Kelas: ${studentInfo.kelas}, Tingkat: ${studentInfo.tingkat}`);
        fixedCount++;
      } else {
        console.log(`⚠️  Siswa tidak ditemukan: ${studentName}`);
        notFoundCount++;
      }
    }

    // Commit batch update
    await batch.commit();

    console.log('\n📊 Ringkasan Perbaikan:');
    console.log(`✅ Berhasil diperbaiki: ${fixedCount} data`);
    console.log(`⚠️  Siswa tidak ditemukan: ${notFoundCount} data`);
    console.log(`📋 Total data diproses: ${restoredViolationsSnapshot.size}`);

    // 4. Verifikasi hasil
    console.log('\n4. Memverifikasi hasil perbaikan...');
    await verifyFixedData();

    console.log('\n🎉 Proses perbaikan selesai!');

  } catch (error) {
    console.error('❌ Error selama perbaikan:', error);
  }
}

async function verifyFixedData() {
  try {
    const restoredViolationsQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredViolationsSnapshot = await getDocs(restoredViolationsQuery);
    
    let completeData = 0;
    let incompleteData = 0;
    
    restoredViolationsSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.kelas && data.tingkat) {
        completeData++;
      } else {
        incompleteData++;
        console.log(`   ⚠️  Data tidak lengkap: ${data.namaSantri} - Kelas: ${data.kelas || 'kosong'}, Tingkat: ${data.tingkat || 'kosong'}`);
      }
    });

    console.log(`📊 Verifikasi: ${completeData} data lengkap, ${incompleteData} data tidak lengkap`);
    
  } catch (error) {
    console.error('❌ Error verifikasi:', error);
  }
}

// Fungsi untuk melihat data yang dipulihkan
async function showRestoredData() {
  console.log('📋 Data Pelanggaran yang Dipulihkan:\n');
  
  try {
    const restoredViolationsQuery = query(
      collection(db, 'pelanggaran'),
      where('restoredFromNotification', '==', true)
    );
    const restoredViolationsSnapshot = await getDocs(restoredViolationsQuery);
    
    if (restoredViolationsSnapshot.empty) {
      console.log('❌ Tidak ada data yang dipulihkan');
      return;
    }

    console.log(`📊 Total data dipulihkan: ${restoredViolationsSnapshot.size}\n`);
    
    restoredViolationsSnapshot.forEach((doc, index) => {
      const data = doc.data();
      console.log(`${index + 1}. ${data.namaSantri}`);
      console.log(`   - Jenis: ${data.jenisPelanggaran}`);
      console.log(`   - Poin: +${data.pointsAdded}`);
      console.log(`   - Kelas: ${data.kelas || 'kosong'}`);
      console.log(`   - Tingkat: ${data.tingkat || 'kosong'}`);
      console.log(`   - Tanggal: ${data.tanggal?.toDate?.() || data.tanggal}`);
      console.log(`   - Dipulihkan: ${data.restoredAt?.toDate?.() || data.restoredAt}`);
      console.log('');
    });
    
  } catch (error) {
    console.error('❌ Error menampilkan data:', error);
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--show')) {
    await showRestoredData();
  } else {
    await fixRestoredViolations();
  }
}

// Jalankan script
main();
