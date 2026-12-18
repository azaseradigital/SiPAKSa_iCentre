// Script backup database FINAL - JALANKAN DI BROWSER CONSOLE
// Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa

console.log('💾 MEMULAI BACKUP DATABASE FINAL\n');

// Fungsi untuk cek Firebase dengan cara yang benar
function checkFirebaseFinal() {
  console.log('🔍 Mengecek ketersediaan Firebase...');
  
  // Method 1: Cek db langsung (sesuai firebase-config.ts)
  if (typeof db !== 'undefined') {
    console.log('✅ Firebase db tersedia (method 1)');
    return { available: true, method: 'db', instance: db };
  }
  
  // Method 2: Cek window.db
  if (window.db) {
    console.log('✅ Firebase db tersedia di window.db (method 2)');
    return { available: true, method: 'window.db', instance: window.db };
  }
  
  // Method 3: Cek di React DevTools
  if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
    console.log('✅ React DevTools tersedia, mencoba akses Firebase melalui React');
    try {
      // Coba akses melalui React component tree
      const reactInstance = window.__REACT_DEVTOOLS_GLOBAL_HOOK__.renderers.get(1);
      if (reactInstance) {
        console.log('✅ React instance ditemukan');
      }
    } catch (e) {
      console.log('❌ Tidak dapat akses React instance');
    }
  }
  
  // Method 4: Cek semua variabel global
  const globalVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('firebase') || 
    key.toLowerCase().includes('db') ||
    key === 'firestore' ||
    key === 'app'
  );
  
  if (globalVars.length > 0) {
    console.log('🔍 Ditemukan variabel global:', globalVars);
    for (const varName of globalVars) {
      console.log(`   ${varName}:`, typeof window[varName], window[varName]);
    }
  }
  
  console.log('❌ Firebase db tidak terdeteksi');
  console.log('💡 Coba refresh halaman dan pastikan aplikasi sudah dimuat sempurna');
  return { available: false, method: null, instance: null };
}

// Fungsi untuk backup collection dengan cara yang benar
async function backupCollectionFinal(collectionName) {
  try {
    console.log(`📋 Backup collection: ${collectionName}`);
    
    const firebaseCheck = checkFirebaseFinal();
    if (!firebaseCheck.available) {
      throw new Error('Firebase tidak tersedia');
    }
    
    let dbInstance = firebaseCheck.instance;
    
    if (!dbInstance) {
      throw new Error('Tidak dapat mengakses Firestore instance');
    }
    
    console.log(`🔗 Menggunakan ${firebaseCheck.method} untuk mengakses Firestore`);
    
    // Coba berbagai cara untuk query collection
    let querySnapshot;
    
    try {
      // Method 1: collection().get() (Firebase v9+)
      querySnapshot = await dbInstance.collection(collectionName).get();
      console.log(`   ✅ Method 1 berhasil: collection().get()`);
    } catch (e1) {
      console.log(`   ❌ Method 1 gagal: ${e1.message}`);
      try {
        // Method 2: getDocs(collection()) (Firebase v9+ modular)
        if (typeof getDocs !== 'undefined' && typeof collection !== 'undefined') {
          querySnapshot = await getDocs(collection(dbInstance, collectionName));
          console.log(`   ✅ Method 2 berhasil: getDocs(collection())`);
        } else {
          throw new Error('getDocs dan collection tidak tersedia');
        }
      } catch (e2) {
        console.log(`   ❌ Method 2 gagal: ${e2.message}`);
        try {
          // Method 3: collection().getDocuments()
          querySnapshot = await dbInstance.collection(collectionName).getDocuments();
          console.log(`   ✅ Method 3 berhasil: collection().getDocuments()`);
        } catch (e3) {
          console.log(`   ❌ Method 3 gagal: ${e3.message}`);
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
async function backupAllCollectionsFinal() {
  console.log('📊 STEP 1: Cek Firebase Final');
  const firebaseCheck = checkFirebaseFinal();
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
    const result = await backupCollectionFinal(collectionName);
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

// Fungsi untuk debug Firebase dengan cara yang benar
function debugFirebaseFinal() {
  console.log('🔍 DEBUG FIREBASE FINAL\n');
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
  
  console.log('\n8. Coba akses Firebase melalui window:');
  try {
    // Coba akses Firebase functions dari window
    if (window.firebase) {
      console.log('   window.firebase tersedia:', Object.keys(window.firebase));
    }
  } catch (e) {
    console.log('   Error akses window.firebase:', e.message);
  }
}

// Fungsi untuk coba akses Firebase dari React component
function tryAccessFromReact() {
  console.log('🔍 Mencoba akses Firebase dari React component...');
  
  try {
    // Coba akses melalui React DevTools
    if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
      const renderers = window.__REACT_DEVTOOLS_GLOBAL_HOOK__.renderers;
      console.log('   Renderers tersedia:', renderers.size);
      
      // Coba akses renderer pertama
      const renderer = renderers.get(1);
      if (renderer) {
        console.log('   Renderer ditemukan:', renderer);
      }
    }
  } catch (e) {
    console.log('   Error akses React:', e.message);
  }
}

// Export fungsi untuk console
window.checkFirebaseFinal = checkFirebaseFinal;
window.backupCollectionFinal = backupCollectionFinal;
window.backupAllCollectionsFinal = backupAllCollectionsFinal;
window.debugFirebaseFinal = debugFirebaseFinal;
window.tryAccessFromReact = tryAccessFromReact;

// INSTRUKSI PENGGUNAAN:
console.log('\n📋 INSTRUKSI PENGGUNAAN FINAL:');
console.log('1. Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa');
console.log('2. Jalankan salah satu fungsi berikut:');
console.log('   - debugFirebaseFinal()                → Debug Firebase detection (final)');
console.log('   - tryAccessFromReact()                → Coba akses dari React');
console.log('   - checkFirebaseFinal()                → Cek ketersediaan Firebase (final)');
console.log('   - backupCollectionFinal("students")   → Backup collection tertentu (final)');
console.log('   - backupAllCollectionsFinal()         → Backup semua database (final)');
console.log('\n⚠️  PERINGATAN: Selalu backup sebelum restore!');

console.log('\n✅ Script backup final siap digunakan!');
