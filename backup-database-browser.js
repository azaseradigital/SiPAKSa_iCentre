// Script untuk backup database Firebase - JALANKAN DI BROWSER CONSOLE
// Copy dan paste script ini ke browser console aplikasi SiPAKSa Anda

// Pastikan Anda sudah login sebagai admin di aplikasi web
console.log('💾 MEMULAI PROSES BACKUP DATABASE FIREBASE\n');

// Cek dan import Firebase functions
let collection, getDocs, query, where, orderBy, addDoc, updateDoc, doc, Timestamp, writeBatch;

// Coba ambil dari berbagai kemungkinan lokasi Firebase
if (window.firebase?.firestore) {
  ({ collection, getDocs, query, where, orderBy, addDoc, updateDoc, doc, Timestamp, writeBatch } = window.firebase.firestore);
} else if (window.db) {
  // Jika db sudah tersedia, coba ambil dari firebase/firestore
  try {
    const firestore = require('firebase/firestore');
    ({ collection, getDocs, query, where, orderBy, addDoc, updateDoc, doc, Timestamp, writeBatch } = firestore);
  } catch (e) {
    console.log('Firebase Firestore tidak tersedia di require');
  }
}

// Fungsi untuk backup semua collection
async function backupDatabase() {
  try {
    console.log('📊 STEP 1: Analisis Struktur Database');
    console.log('-'.repeat(40));
    
    // Daftar collection yang akan di-backup
    const collections = [
      'users',
      'authorizedStaff', 
      'students',
      'pelanggaran',
      'absensi',
      'violationTypes',
      'settings',
      'notifications'
    ];
    
    const backupData = {
      timestamp: new Date().toISOString(),
      projectId: 'app-pelanggaranicete',
      collections: {}
    };
    
    let totalDocuments = 0;
    
    // Backup setiap collection
    for (const collectionName of collections) {
      console.log(`📋 Backup collection: ${collectionName}`);
      
      try {
        const querySnapshot = await getDocs(collection(db, collectionName));
        const documents = [];
        
        querySnapshot.forEach(doc => {
          const data = doc.data();
          documents.push({
            id: doc.id,
            data: data
          });
        });
        
        backupData.collections[collectionName] = {
          count: documents.length,
          documents: documents
        };
        
        totalDocuments += documents.length;
        console.log(`   ✅ ${documents.length} dokumen`);
        
      } catch (error) {
        console.log(`   ❌ Error: ${error.message}`);
        backupData.collections[collectionName] = {
          count: 0,
          documents: [],
          error: error.message
        };
      }
    }
    
    // STEP 2: Generate backup file
    console.log('\n💾 STEP 2: Generate Backup File');
    console.log('-'.repeat(40));
    
    const backupJson = JSON.stringify(backupData, null, 2);
    const backupBlob = new Blob([backupJson], { type: 'application/json' });
    const backupUrl = URL.createObjectURL(backupBlob);
    
    // STEP 3: Download backup file
    console.log('📥 STEP 3: Download Backup File');
    console.log('-'.repeat(40));
    
    const downloadLink = document.createElement('a');
    downloadLink.href = backupUrl;
    downloadLink.download = `sipaksa-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    
    // STEP 4: Ringkasan backup
    console.log('\n📋 STEP 4: Ringkasan Backup');
    console.log('-'.repeat(40));
    console.log(`📊 Total dokumen: ${totalDocuments}`);
    console.log(`📁 Total collection: ${collections.length}`);
    console.log(`📅 Timestamp: ${backupData.timestamp}`);
    console.log(`📦 Ukuran file: ${(backupJson.length / 1024).toFixed(2)} KB`);
    
    // Detail per collection
    console.log('\n📊 Detail per Collection:');
    Object.entries(backupData.collections).forEach(([name, info]) => {
      const status = info.error ? '❌' : '✅';
      console.log(`   ${status} ${name}: ${info.count} dokumen`);
    });
    
    console.log('\n🎉 BACKUP SELESAI!');
    console.log('='.repeat(60));
    console.log('📁 File backup sudah di-download ke folder Downloads');
    console.log('💡 Simpan file backup di tempat yang aman');
    
    return backupData;
    
  } catch (error) {
    console.error('❌ Error backup:', error);
  }
}

// Fungsi untuk backup collection tertentu
async function backupCollection(collectionName) {
  try {
    console.log(`📋 Backup collection: ${collectionName}`);
    console.log('-'.repeat(40));
    
    const querySnapshot = await getDocs(collection(db, collectionName));
    const documents = [];
    
    querySnapshot.forEach(doc => {
      const data = doc.data();
      documents.push({
        id: doc.id,
        data: data
      });
    });
    
    const backupData = {
      timestamp: new Date().toISOString(),
      projectId: 'app-pelanggaranicete',
      collection: collectionName,
      count: documents.length,
      documents: documents
    };
    
    // Generate dan download file
    const backupJson = JSON.stringify(backupData, null, 2);
    const backupBlob = new Blob([backupJson], { type: 'application/json' });
    const backupUrl = URL.createObjectURL(backupBlob);
    
    const downloadLink = document.createElement('a');
    downloadLink.href = backupUrl;
    downloadLink.download = `sipaksa-${collectionName}-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    
    console.log(`✅ Berhasil backup ${documents.length} dokumen`);
    console.log(`📁 File: sipaksa-${collectionName}-backup-${new Date().toISOString().split('T')[0]}.json`);
    
    return backupData;
    
  } catch (error) {
    console.error(`❌ Error backup ${collectionName}:`, error);
  }
}

// Fungsi untuk melihat statistik database
async function showDatabaseStats() {
  console.log('📊 STATISTIK DATABASE FIREBASE\n');
  console.log('='.repeat(40));
  
  const collections = [
    'users',
    'authorizedStaff', 
    'students',
    'pelanggaran',
    'absensi',
    'violationTypes',
    'settings',
    'notifications'
  ];
  
  let totalDocuments = 0;
  
  for (const collectionName of collections) {
    try {
      const querySnapshot = await getDocs(collection(db, collectionName));
      const count = querySnapshot.size;
      totalDocuments += count;
      console.log(`📋 ${collectionName}: ${count} dokumen`);
    } catch (error) {
      console.log(`📋 ${collectionName}: ❌ Error - ${error.message}`);
    }
  }
  
  console.log('-'.repeat(40));
  console.log(`📊 Total dokumen: ${totalDocuments}`);
  console.log(`📁 Total collection: ${collections.length}`);
}

// Fungsi untuk restore dari backup (HATI-HATI!)
async function restoreFromBackup(backupData) {
  console.log('⚠️  PERINGATAN: Restore akan menimpa data yang ada!');
  console.log('⚠️  Pastikan Anda sudah backup data terbaru!');
  
  const confirmed = confirm('Apakah Anda yakin ingin restore data? Ini akan menimpa data yang ada!');
  if (!confirmed) {
    console.log('❌ Restore dibatalkan');
    return;
  }
  
  try {
    console.log('🔄 MEMULAI PROSES RESTORE');
    console.log('-'.repeat(40));
    
    let restoredCount = 0;
    let errorCount = 0;
    
    for (const [collectionName, collectionData] of Object.entries(backupData.collections)) {
      if (collectionData.error) {
        console.log(`⏭️  Skip ${collectionName}: ${collectionData.error}`);
        continue;
      }
      
      console.log(`📋 Restore collection: ${collectionName}`);
      
      const batch = writeBatch(db);
      let batchCount = 0;
      
      for (const docData of collectionData.documents) {
        try {
          const docRef = doc(db, collectionName, docData.id);
          batch.set(docRef, docData.data);
          batchCount++;
          
          // Commit batch setiap 500 dokumen
          if (batchCount >= 500) {
            await batch.commit();
            console.log(`   ✅ Restored ${batchCount} dokumen`);
            batchCount = 0;
          }
        } catch (error) {
          console.error(`   ❌ Error restore ${docData.id}:`, error);
          errorCount++;
        }
      }
      
      // Commit batch terakhir
      if (batchCount > 0) {
        await batch.commit();
        console.log(`   ✅ Restored ${batchCount} dokumen`);
      }
      
      restoredCount += collectionData.count;
    }
    
    console.log('\n📋 RINGKASAN RESTORE:');
    console.log(`✅ Berhasil restore: ${restoredCount} dokumen`);
    console.log(`❌ Error: ${errorCount} dokumen`);
    
  } catch (error) {
    console.error('❌ Error restore:', error);
  }
}

// INSTRUKSI PENGGUNAAN:
console.log('\n📋 INSTRUKSI PENGGUNAAN:');
console.log('1. Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa');
console.log('2. Buka Developer Tools (F12) → Console');
console.log('3. Jalankan salah satu fungsi berikut:');
console.log('   - showDatabaseStats()           → Lihat statistik database');
console.log('   - backupCollection("students")  → Backup collection tertentu');
console.log('   - backupDatabase()              → Backup semua database');
console.log('   - restoreFromBackup(data)       → Restore dari backup (HATI-HATI!)');
console.log('\n⚠️  PERINGATAN: Selalu backup sebelum restore!');

// Export fungsi untuk digunakan di console
window.backupDatabase = backupDatabase;
window.backupCollection = backupCollection;
window.showDatabaseStats = showDatabaseStats;
window.restoreFromBackup = restoreFromBackup;

console.log('\n✅ Script backup siap digunakan!');
