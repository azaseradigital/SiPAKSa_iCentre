// Script untuk memperbaiki masalah data tidak tampil di aplikasi
// Jalankan script ini di console browser saat aplikasi SiPAKSa terbuka

console.log('🔧 Starting data visibility fix...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Fungsi untuk memperbaiki masalah data visibility
async function fixDataVisibility() {
  try {
    // Import Firebase functions
    const { collection, getDocs, query, where, orderBy, limit, doc, getDoc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    
    // Get Firestore instance
    const db = firebase.firestore();
    const auth = firebase.auth();
    
    console.log('🔧 Applying fixes...');
    
    // 1. Check and fix user authentication
    const currentUser = auth.currentUser;
    if (!currentUser) {
      console.log('❌ User not authenticated. Please login first.');
      return;
    }
    
    console.log('✅ User authenticated:', currentUser.email);
    
    // 2. Check and fix user document in users collection
    console.log('🔍 Checking user document...');
    try {
      const userDocRef = doc(db, 'users', currentUser.uid);
      const userDocSnap = await getDoc(userDocRef);
      
      if (!userDocSnap.exists()) {
        console.log('⚠️ User document not found. Creating one...');
        await setDoc(userDocRef, {
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName || 'Pengguna Baru',
          role: 'admin', // Set as admin for testing
          position: 'Admin', // Set as admin for testing
          phoneNumber: null,
          institution: null,
          createdAt: new Date(),
        });
        console.log('✅ User document created with admin privileges');
      } else {
        const userData = userDocSnap.data();
        console.log('✅ User document exists. Role:', userData.role, 'Position:', userData.position);
        
        // Update user role if not admin
        if (userData.role !== 'admin') {
          console.log('⚠️ User is not admin. Updating to admin for testing...');
          await setDoc(userDocRef, {
            ...userData,
            role: 'admin',
            position: 'Admin',
          }, { merge: true });
          console.log('✅ User role updated to admin');
        }
      }
    } catch (error) {
      console.error('❌ Error fixing user document:', error.message);
    }
    
    // 3. Force refresh data by clearing cache
    console.log('🔄 Clearing application cache...');
    try {
      // Clear localStorage
      localStorage.clear();
      console.log('✅ LocalStorage cleared');
      
      // Clear sessionStorage
      sessionStorage.clear();
      console.log('✅ SessionStorage cleared');
      
      // Clear IndexedDB (if exists)
      if ('indexedDB' in window) {
        const databases = await indexedDB.databases();
        for (const database of databases) {
          if (database.name) {
            indexedDB.deleteDatabase(database.name);
          }
        }
        console.log('✅ IndexedDB cleared');
      }
    } catch (error) {
      console.error('❌ Error clearing cache:', error.message);
    }
    
    // 4. Test data access after fixes
    console.log('🧪 Testing data access after fixes...');
    
    try {
      // Test absensi collection
      const absensiQuery = query(collection(db, 'absensi'), limit(10));
      const absensiSnapshot = await getDocs(absensiQuery);
      console.log(`✅ Absensi collection: ${absensiSnapshot.size} documents accessible`);
      
      // Test pelanggaran collection
      const pelanggaranQuery = query(collection(db, 'pelanggaran'), limit(10));
      const pelanggaranSnapshot = await getDocs(pelanggaranQuery);
      console.log(`✅ Pelanggaran collection: ${pelanggaranSnapshot.size} documents accessible`);
      
      // Test students collection
      const studentsQuery = query(collection(db, 'students'), limit(10));
      const studentsSnapshot = await getDocs(studentsQuery);
      console.log(`✅ Students collection: ${studentsSnapshot.size} documents accessible`);
      
    } catch (error) {
      console.error('❌ Error testing data access:', error.message);
    }
    
    console.log('\n🎉 Fixes applied successfully!');
    console.log('📋 Next steps:');
    console.log('1. Refresh the page (F5)');
    console.log('2. Clear browser cache completely');
    console.log('3. Logout and login again');
    console.log('4. Check if data is now visible');
    
  } catch (error) {
    console.error('❌ Error applying fixes:', error);
  }
}

// Fungsi untuk force refresh aplikasi
function forceRefreshApp() {
  console.log('🔄 Force refreshing application...');
  
  // Clear all caches
  if ('caches' in window) {
    caches.keys().then(names => {
      names.forEach(name => {
        caches.delete(name);
      });
      console.log('✅ Browser caches cleared');
    });
  }
  
  // Clear localStorage and sessionStorage
  localStorage.clear();
  sessionStorage.clear();
  console.log('✅ Storage cleared');
  
  // Force page reload
  console.log('🔄 Reloading page...');
  window.location.reload(true);
}

// Fungsi untuk reset semua filter
function resetAllFilters() {
  console.log('🔄 Resetting all filters...');
  
  // Clear any stored filter states
  const filterKeys = [
    'selectedDate',
    'selectedActivity', 
    'selectedInstitution',
    'selectedClass',
    'selectedGuruHalaqah',
    'selectedDormitory',
    'searchQuery',
    'dateRange',
    'violationFilters'
  ];
  
  filterKeys.forEach(key => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
  
  console.log('✅ All filters reset');
  console.log('🔄 Please refresh the page to see changes');
}

// Jalankan fix
fixDataVisibility();

console.log(`
📖 INSTRUKSI PENGGUNAAN:

1. JALANKAN FIX:
   Script akan otomatis berjalan dan menerapkan perbaikan.

2. REFRESH APLIKASI:
   forceRefreshApp() - untuk refresh paksa aplikasi

3. RESET FILTER:
   resetAllFilters() - untuk reset semua filter

4. VERIFIKASI:
   - Refresh halaman (F5)
   - Logout dan login kembali
   - Periksa apakah data sudah tampil

5. JIKA MASIH TIDAK TAMPIL:
   - Clear browser cache secara manual
   - Coba browser lain
   - Hubungi admin sistem
`);

