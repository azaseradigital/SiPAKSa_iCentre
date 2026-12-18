// Script backup database enhanced - JALANKAN DI BROWSER CONSOLE
// Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa

console.log('💾 MEMULAI BACKUP DATABASE ENHANCED\n');

// Fungsi untuk cek Firebase dengan multiple detection methods
function checkFirebaseEnhanced() {
  console.log('🔍 Mengecek ketersediaan Firebase...');
  
  // Method 1: Cek db langsung
  if (typeof db !== 'undefined') {
    console.log('✅ Firebase db tersedia (method 1)');
    return { available: true, method: 'db', instance: db };
  }
  
  // Method 2: Cek window.db
  if (window.db) {
    console.log('✅ Firebase db tersedia di window.db (method 2)');
    return { available: true, method: 'window.db', instance: window.db };
  }
  
  // Method 3: Cek firebase global
  if (window.firebase) {
    console.log('✅ Firebase tersedia di window.firebase (method 3)');
    return { available: true, method: 'window.firebase', instance: window.firebase };
  }
  
  // Method 4: Cek firebaseApp
  if (window.firebaseApp) {
    console.log('✅ Firebase app tersedia di window.firebaseApp (method 4)');
    return { available: true, method: 'window.firebaseApp', instance: window.firebaseApp };
  }
  
  // Method 5: Cek di global scope
  const globalVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('firebase') || 
    key.toLowerCase().includes('db') ||
    key === 'firestore'
  );
  
  if (globalVars.length > 0) {
    console.log('🔍 Ditemukan variabel Firebase:', globalVars);
    for (const varName of globalVars) {
      console.log(`   ${varName}:`, window[varName]);
    }
  }
  
  console.log('❌ Firebase db tidak terdeteksi');
  console.log('💡 Coba refresh halaman dan pastikan aplikasi sudah dimuat sempurna');
  return { available: false, method: null, instance: null };
}

// Fungsi untuk backup collection dengan multiple detection
async function backupCollectionEnhanced(collectionName) {
  try {
    console.log(`📋 Backup collection: ${collectionName}`);
    
    const firebaseCheck = checkFirebaseEnhanced();
    if (!firebaseCheck.available) {
      throw new Error('Firebase tidak tersedia');
    }
    
    let dbInstance;
    
    // Coba berbagai cara untuk mengakses Firestore
    if (firebaseCheck.method === 'db' || firebaseCheck.method === 'window.db') {
      dbInstance = firebaseCheck.instance;
    } else if (firebaseCheck.method === 'window.firebase') {
      dbInstance = firebaseCheck.instance.firestore();
    } else if (firebaseCheck.method === 'window.firebaseApp') {
      dbInstance = firebaseCheck.instance.firestore();
    }
    
    if (!dbInstance) {
      throw new Error('Tidak dapat mengakses Firestore instance');
    }
    
    console.log(`🔗 Menggunakan ${firebaseCheck.method} untuk mengakses Firestore`);
    
    // Coba berbagai cara untuk query collection
    let querySnapshot;
    
    try {
      // Method 1: collection().get()
      querySnapshot = await dbInstance.collection(collectionName).get();
    } catch (e1) {
      console.log(`   Method 1 gagal: ${e1.message}`);
      try {
        // Method 2: collection().getDocuments()
        querySnapshot = await dbInstance.collection(collectionName).getDocuments();
      } catch (e2) {
        console.log(`   Method 2 gagal: ${e2.message}`);
        try {
          // Method 3: getDocs(collection())
          if (typeof getDocs !== 'undefined' && typeof collection !== 'undefined') {
            querySnapshot = await getDocs(collection(dbInstance, collectionName));
          } else {
            throw new Error('getDocs dan collection tidak tersedia');
          }
        } catch (e3) {
          console.log(`   Method 3 gagal: ${e3.message}`);
          throw new Error(`Semua method query gagal: ${e1.message}, ${e2.message}, ${e3.message}`);
        }
      }
    }
    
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
async function backupAllCollectionsEnhanced() {
  console.log('📊 STEP 1: Cek Firebase Enhanced');
  const firebaseCheck = checkFirebaseEnhanced();
  if (!firebaseCheck.available) {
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
    const result = await backupCollectionEnhanced(collectionName);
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

// Fungsi untuk debug Firebase
function debugFirebase() {
  console.log('🔍 DEBUG FIREBASE\n');
  console.log('='.repeat(40));
  
  console.log('1. Cek variabel global:');
  console.log('   db:', typeof db !== 'undefined' ? '✅ Tersedia' : '❌ Tidak tersedia');
  console.log('   window.db:', window.db ? '✅ Tersedia' : '❌ Tidak tersedia');
  console.log('   window.firebase:', window.firebase ? '✅ Tersedia' : '❌ Tidak tersedia');
  console.log('   window.firebaseApp:', window.firebaseApp ? '✅ Tersedia' : '❌ Tidak tersedia');
  
  console.log('\n2. Cek semua variabel yang mengandung "firebase":');
  const firebaseVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('firebase')
  );
  console.log('   Variabel Firebase:', firebaseVars);
  
  console.log('\n3. Cek semua variabel yang mengandung "db":');
  const dbVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('db')
  );
  console.log('   Variabel DB:', dbVars);
  
  console.log('\n4. Cek semua variabel yang mengandung "firestore":');
  const firestoreVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('firestore')
  );
  console.log('   Variabel Firestore:', firestoreVars);
  
  console.log('\n5. Cek apakah aplikasi React sudah dimuat:');
  console.log('   React DevTools:', window.__REACT_DEVTOOLS_GLOBAL_HOOK__ ? '✅ Tersedia' : '❌ Tidak tersedia');
  
  console.log('\n6. Cek URL halaman:');
  console.log('   URL:', window.location.href);
  
  console.log('\n7. Cek apakah ada error di console:');
  console.log('   (Lihat di atas untuk error messages)');
}

// Export fungsi untuk console
window.checkFirebaseEnhanced = checkFirebaseEnhanced;
window.backupCollectionEnhanced = backupCollectionEnhanced;
window.backupAllCollectionsEnhanced = backupAllCollectionsEnhanced;
window.debugFirebase = debugFirebase;

// INSTRUKSI PENGGUNAAN:
console.log('\n📋 INSTRUKSI PENGGUNAAN ENHANCED:');
console.log('1. Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa');
console.log('2. Jalankan salah satu fungsi berikut:');
console.log('   - debugFirebase()                    → Debug Firebase detection');
console.log('   - checkFirebaseEnhanced()            → Cek ketersediaan Firebase (enhanced)');
console.log('   - backupCollectionEnhanced("students") → Backup collection tertentu (enhanced)');
console.log('   - backupAllCollectionsEnhanced()     → Backup semua database (enhanced)');
console.log('\n⚠️  PERINGATAN: Selalu backup sebelum restore!');

console.log('\n✅ Script backup enhanced siap digunakan!');
