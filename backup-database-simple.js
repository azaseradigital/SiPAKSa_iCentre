// Script backup database sederhana - JALANKAN DI BROWSER CONSOLE
// Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa

console.log('💾 MEMULAI BACKUP DATABASE SEDERHANA\n');

// Fungsi untuk cek apakah Firebase tersedia
function checkFirebase() {
  console.log('🔍 Mengecek ketersediaan Firebase...');
  
  if (typeof db !== 'undefined') {
    console.log('✅ Firebase db tersedia');
    return true;
  }
  
  if (window.db) {
    console.log('✅ Firebase db tersedia di window.db');
    return true;
  }
  
  console.log('❌ Firebase db tidak tersedia');
  console.log('💡 Pastikan Anda berada di halaman aplikasi SiPAKSa');
  return false;
}

// Fungsi untuk backup collection tertentu
async function backupCollectionSimple(collectionName) {
  try {
    console.log(`📋 Backup collection: ${collectionName}`);
    
    if (!checkFirebase()) {
      throw new Error('Firebase tidak tersedia');
    }
    
    // Gunakan db yang sudah tersedia di aplikasi
    const dbInstance = db || window.db;
    const querySnapshot = await dbInstance.collection(collectionName).get();
    
    const documents = [];
    querySnapshot.forEach(doc => {
      documents.push({
        id: doc.id,
        data: doc.data()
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
    
    console.log(`✅ Berhasil backup ${documents.length} dokumen dari ${collectionName}`);
    console.log(`📁 File: sipaksa-${collectionName}-backup-${new Date().toISOString().split('T')[0]}.json`);
    
    return backupData;
    
  } catch (error) {
    console.error(`❌ Error backup ${collectionName}:`, error.message);
    return null;
  }
}

// Fungsi untuk backup semua collection
async function backupAllCollections() {
  console.log('📊 STEP 1: Cek Firebase');
  if (!checkFirebase()) {
    console.log('❌ Tidak dapat melanjutkan backup');
    return;
  }
  
  console.log('\n📋 STEP 2: Backup Collections');
  console.log('-'.repeat(40));
  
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
  
  const results = {};
  let totalDocuments = 0;
  
  for (const collectionName of collections) {
    const result = await backupCollectionSimple(collectionName);
    if (result) {
      results[collectionName] = result;
      totalDocuments += result.count;
    } else {
      results[collectionName] = { error: 'Backup gagal' };
    }
  }
  
  console.log('\n📋 STEP 3: Ringkasan Backup');
  console.log('-'.repeat(40));
  console.log(`📊 Total dokumen: ${totalDocuments}`);
  console.log(`📁 Total collection: ${collections.length}`);
  
  Object.entries(results).forEach(([name, result]) => {
    if (result.error) {
      console.log(`   ❌ ${name}: ${result.error}`);
    } else {
      console.log(`   ✅ ${name}: ${result.count} dokumen`);
    }
  });
  
  console.log('\n🎉 BACKUP SELESAI!');
  console.log('='.repeat(60));
}

// Fungsi untuk lihat statistik sederhana
async function showStatsSimple() {
  console.log('📊 STATISTIK DATABASE SEDERHANA\n');
  console.log('='.repeat(40));
  
  if (!checkFirebase()) {
    return;
  }
  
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
      const dbInstance = db || window.db;
      const querySnapshot = await dbInstance.collection(collectionName).get();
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

// Export fungsi untuk console
window.backupCollectionSimple = backupCollectionSimple;
window.backupAllCollections = backupAllCollections;
window.showStatsSimple = showStatsSimple;
window.checkFirebase = checkFirebase;

// INSTRUKSI PENGGUNAAN:
console.log('\n📋 INSTRUKSI PENGGUNAAN:');
console.log('1. Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa');
console.log('2. Jalankan salah satu fungsi berikut:');
console.log('   - checkFirebase()              → Cek ketersediaan Firebase');
console.log('   - showStatsSimple()            → Lihat statistik database');
console.log('   - backupCollectionSimple("students") → Backup collection tertentu');
console.log('   - backupAllCollections()       → Backup semua database');
console.log('\n⚠️  PERINGATAN: Selalu backup sebelum restore!');

console.log('\n✅ Script backup sederhana siap digunakan!');
