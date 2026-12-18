// Script backup database melalui React - JALANKAN DI BROWSER CONSOLE
// Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa

console.log('💾 MEMULAI BACKUP DATABASE MELALUI REACT\n');

// Fungsi untuk cek Firebase melalui React
function checkFirebaseReact() {
  console.log('🔍 Mengecek ketersediaan Firebase melalui React...');
  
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
  
  // Method 3: Coba akses melalui React DevTools
  if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
    console.log('✅ React DevTools tersedia, mencoba akses Firebase melalui React');
    try {
      const renderers = window.__REACT_DEVTOOLS_GLOBAL_HOOK__.renderers;
      console.log('   Renderers tersedia:', renderers.size);
      
      // Coba akses renderer pertama
      const renderer = renderers.get(1);
      if (renderer) {
        console.log('   Renderer ditemukan:', renderer);
        
        // Coba akses fiber tree
        const fiber = renderer.getCurrentFiber();
        if (fiber) {
          console.log('   Fiber tree tersedia');
          
          // Coba cari Firebase instance di fiber tree
          let currentFiber = fiber;
          let depth = 0;
          const maxDepth = 100;
          
          while (currentFiber && depth < maxDepth) {
            try {
              // Cek apakah fiber ini memiliki Firebase instance
              if (currentFiber.memoizedProps) {
                const props = currentFiber.memoizedProps;
                if (props.db || props.firebase) {
                  console.log('   ✅ Firebase ditemukan di React props!');
                  return { 
                    available: true, 
                    method: 'react-props', 
                    instance: props.db || props.firebase 
                  };
                }
              }
              
              // Cek state juga
              if (currentFiber.memoizedState) {
                const state = currentFiber.memoizedState;
                if (state && state.db) {
                  console.log('   ✅ Firebase ditemukan di React state!');
                  return { 
                    available: true, 
                    method: 'react-state', 
                    instance: state.db 
                  };
                }
              }
              
              currentFiber = currentFiber.return;
              depth++;
            } catch (e) {
              console.log('   Error akses fiber:', e.message);
              break;
            }
          }
        }
      }
    } catch (e) {
      console.log('❌ Error akses React DevTools:', e.message);
    }
  }
  
  // Method 4: Coba akses melalui global variables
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

// Fungsi untuk backup collection melalui React
async function backupCollectionReact(collectionName) {
  try {
    console.log(`📋 Backup collection: ${collectionName}`);
    
    const firebaseCheck = checkFirebaseReact();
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
async function backupAllCollectionsReact() {
  console.log('📊 STEP 1: Cek Firebase React');
  const firebaseCheck = checkFirebaseReact();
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
    const result = await backupCollectionReact(collectionName);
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

// Fungsi untuk debug React dan Firebase
function debugReactFirebase() {
  console.log('🔍 DEBUG REACT & FIREBASE\n');
  console.log('='.repeat(40));
  
  console.log('1. Cek React DevTools:');
  console.log('   React DevTools:', window.__REACT_DEVTOOLS_GLOBAL_HOOK__ ? '✅ Tersedia' : '❌ Tidak tersedia');
  
  if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
    const renderers = window.__REACT_DEVTOOLS_GLOBAL_HOOK__.renderers;
    console.log('   Renderers:', renderers.size);
    
    // Coba akses renderer pertama
    const renderer = renderers.get(1);
    if (renderer) {
      console.log('   Renderer ditemukan:', renderer);
      
      // Coba akses fiber tree
      const fiber = renderer.getCurrentFiber();
      if (fiber) {
        console.log('   Fiber tree tersedia');
        
        // Coba cari Firebase di fiber tree
        let currentFiber = fiber;
        let depth = 0;
        const maxDepth = 50;
        
        while (currentFiber && depth < maxDepth) {
          try {
            if (currentFiber.memoizedProps) {
              const props = currentFiber.memoizedProps;
              if (props.db || props.firebase) {
                console.log(`   ✅ Firebase ditemukan di depth ${depth}!`);
                console.log('   Props:', Object.keys(props));
              }
            }
            
            if (currentFiber.memoizedState) {
              const state = currentFiber.memoizedState;
              if (state && state.db) {
                console.log(`   ✅ Firebase ditemukan di state depth ${depth}!`);
              }
            }
            
            currentFiber = currentFiber.return;
            depth++;
          } catch (e) {
            break;
          }
        }
      }
    }
  }
  
  console.log('\n2. Cek variabel global:');
  console.log('   db:', typeof db !== 'undefined' ? '✅ Tersedia' : '❌ Tidak tersedia');
  console.log('   window.db:', window.db ? '✅ Tersedia' : '❌ Tidak tersedia');
  console.log('   window.firebase:', window.firebase ? '✅ Tersedia' : '❌ Tidak tersedia');
  
  console.log('\n3. Cek semua variabel yang mengandung "firebase":');
  const firebaseVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('firebase')
  );
  console.log('   Variabel Firebase:', firebaseVars);
  
  console.log('\n4. Cek semua variabel yang mengandung "db":');
  const dbVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('db')
  );
  console.log('   Variabel DB:', dbVars);
  
  console.log('\n5. Cek URL halaman:');
  console.log('   URL:', window.location.href);
}

// Fungsi untuk coba akses Firebase dari DOM
function tryAccessFromDOM() {
  console.log('🔍 Mencoba akses Firebase dari DOM...');
  
  try {
    // Coba akses melalui window object
    const windowKeys = Object.keys(window);
    console.log('   Window keys:', windowKeys.length);
    
    // Cari Firebase-related keys
    const firebaseKeys = windowKeys.filter(key => 
      key.toLowerCase().includes('firebase') || 
      key.toLowerCase().includes('db') ||
      key === 'firestore'
    );
    
    if (firebaseKeys.length > 0) {
      console.log('   Firebase keys ditemukan:', firebaseKeys);
      for (const key of firebaseKeys) {
        console.log(`     ${key}:`, typeof window[key], window[key]);
      }
    }
    
    // Coba akses melalui document
    console.log('   Document readyState:', document.readyState);
    console.log('   Document title:', document.title);
    
  } catch (e) {
    console.log('   Error akses DOM:', e.message);
  }
}

// Export fungsi untuk console
window.checkFirebaseReact = checkFirebaseReact;
window.backupCollectionReact = backupCollectionReact;
window.backupAllCollectionsReact = backupAllCollectionsReact;
window.debugReactFirebase = debugReactFirebase;
window.tryAccessFromDOM = tryAccessFromDOM;

// INSTRUKSI PENGGUNAAN:
console.log('\n📋 INSTRUKSI PENGGUNAAN REACT:');
console.log('1. Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa');
console.log('2. Jalankan salah satu fungsi berikut:');
console.log('   - debugReactFirebase()                 → Debug React & Firebase');
console.log('   - tryAccessFromDOM()                   → Coba akses dari DOM');
console.log('   - checkFirebaseReact()                 → Cek ketersediaan Firebase (React)');
console.log('   - backupCollectionReact("students")    → Backup collection tertentu (React)');
console.log('   - backupAllCollectionsReact()          → Backup semua database (React)');
console.log('\n⚠️  PERINGATAN: Selalu backup sebelum restore!');

console.log('\n✅ Script backup React siap digunakan!');
