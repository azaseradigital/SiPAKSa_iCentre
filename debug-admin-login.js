// Script untuk mendiagnosis masalah login admin
// Jalankan script ini di console browser saat aplikasi SiPAKSa terbuka

console.log('🔍 Starting admin login diagnosis...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Fungsi untuk mendiagnosis masalah login admin
async function diagnoseAdminLogin() {
  try {
    // Import Firebase functions
    const { collection, getDocs, query, where, doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    
    // Get Firebase instances
    const db = firebase.firestore();
    const auth = firebase.auth();
    
    console.log('📊 Checking admin login issues...');
    
    // 1. Check current authentication status
    const currentUser = auth.currentUser;
    console.log('🔐 Current Authentication Status:', currentUser ? 'Logged in' : 'Not logged in');
    
    if (currentUser) {
      console.log('👤 Current User:', currentUser.email);
      console.log('🆔 Current UID:', currentUser.uid);
    }
    
    // 2. Check all users in the system
    console.log('\n📋 Checking all users in the system...');
    try {
      const usersQuery = query(collection(db, 'users'));
      const usersSnapshot = await getDocs(usersQuery);
      console.log(`✅ Found ${usersSnapshot.size} users in the system`);
      
      if (usersSnapshot.size > 0) {
        console.log('📝 All users:');
        usersSnapshot.docs.forEach((doc, index) => {
          const userData = doc.data();
          console.log(`  ${index + 1}. Email: ${userData.email}`);
          console.log(`     Role: ${userData.role || 'Not set'}`);
          console.log(`     Position: ${userData.position || 'Not set'}`);
          console.log(`     UID: ${userData.uid}`);
          console.log(`     Created: ${userData.createdAt?.toDate?.() || userData.createdAt}`);
          console.log('     ---');
        });
      }
    } catch (error) {
      console.error('❌ Error accessing users collection:', error.message);
    }
    
    // 3. Check if there are any admin users
    console.log('\n👑 Checking for admin users...');
    try {
      const adminQuery = query(collection(db, 'users'), where('role', '==', 'admin'));
      const adminSnapshot = await getDocs(adminQuery);
      console.log(`✅ Found ${adminSnapshot.size} admin users`);
      
      if (adminSnapshot.size > 0) {
        console.log('👑 Admin users:');
        adminSnapshot.docs.forEach((doc, index) => {
          const userData = doc.data();
          console.log(`  ${index + 1}. Email: ${userData.email}`);
          console.log(`     Position: ${userData.position || 'Not set'}`);
          console.log(`     UID: ${userData.uid}`);
        });
      } else {
        console.log('⚠️ No admin users found! This might be the issue.');
      }
    } catch (error) {
      console.error('❌ Error checking admin users:', error.message);
    }
    
    // 4. Check authorized staff
    console.log('\n👥 Checking authorized staff...');
    try {
      const staffQuery = query(collection(db, 'authorizedStaff'));
      const staffSnapshot = await getDocs(staffQuery);
      console.log(`✅ Found ${staffSnapshot.size} authorized staff members`);
      
      if (staffSnapshot.size > 0) {
        console.log('👥 Authorized staff:');
        staffSnapshot.docs.forEach((doc, index) => {
          const staffData = doc.data();
          console.log(`  ${index + 1}. Email: ${staffData.email}`);
          console.log(`     Position: ${staffData.position || 'Not set'}`);
          console.log(`     Institution: ${staffData.institution || 'Not set'}`);
        });
      }
    } catch (error) {
      console.error('❌ Error checking authorized staff:', error.message);
    }
    
    // 5. Test login with specific admin account
    console.log('\n🧪 Testing admin login...');
    if (currentUser) {
      try {
        const userDocRef = doc(db, 'users', currentUser.uid);
        const userDocSnap = await getDoc(userDocRef);
        
        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          console.log('✅ Current user document found:');
          console.log(`   Role: ${userData.role || 'Not set'}`);
          console.log(`   Position: ${userData.position || 'Not set'}`);
          console.log(`   Email: ${userData.email}`);
          
          // Check if user has admin access
          const hasAdminAccess = userData.role === 'admin' || 
                                userData.position === 'TU' || 
                                userData.position === 'Kepala Sekolah';
          
          console.log(`   Has Admin Access: ${hasAdminAccess ? '✅ YES' : '❌ NO'}`);
          
          if (!hasAdminAccess) {
            console.log('⚠️ User does not have admin access. Possible solutions:');
            console.log('   1. Update user role to "admin"');
            console.log('   2. Update user position to "TU" or "Kepala Sekolah"');
            console.log('   3. Register as the first user (automatically becomes admin)');
          }
        } else {
          console.log('❌ Current user document not found in users collection');
        }
      } catch (error) {
        console.error('❌ Error checking current user document:', error.message);
      }
    }
    
    // 6. Provide solutions
    console.log('\n🎯 DIAGNOSIS SUMMARY:');
    console.log('If you cannot login as admin, try these solutions:');
    console.log('');
    console.log('1. REGISTER AS FIRST USER:');
    console.log('   - Go to /register page');
    console.log('   - Register with a new email');
    console.log('   - First user automatically becomes admin');
    console.log('');
    console.log('2. UPDATE EXISTING USER:');
    console.log('   - Use the fix script to update user role');
    console.log('   - Or manually update in Firebase Console');
    console.log('');
    console.log('3. CHECK FIREBASE CONSOLE:');
    console.log('   - Go to Firebase Console > Authentication');
    console.log('   - Check if user exists and is enabled');
    console.log('   - Go to Firestore > users collection');
    console.log('   - Verify user document has correct role');
    
  } catch (error) {
    console.error('❌ Unexpected error during diagnosis:', error);
  }
}

// Fungsi untuk memperbaiki user menjadi admin
async function fixUserToAdmin(email) {
  try {
    const { collection, getDocs, query, where, doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    const db = firebase.firestore();
    
    console.log(`🔧 Fixing user ${email} to admin...`);
    
    // Find user by email
    const userQuery = query(collection(db, 'users'), where('email', '==', email));
    const userSnapshot = await getDocs(userQuery);
    
    if (userSnapshot.empty) {
      console.log('❌ User not found with that email');
      return;
    }
    
    const userDoc = userSnapshot.docs[0];
    const userData = userDoc.data();
    
    console.log('📝 Current user data:', userData);
    
    // Update user to admin
    await setDoc(doc(db, 'users', userDoc.id), {
      ...userData,
      role: 'admin',
      position: 'Admin',
    }, { merge: true });
    
    console.log('✅ User updated to admin successfully!');
    console.log('🔄 Please logout and login again to see changes');
    
  } catch (error) {
    console.error('❌ Error fixing user to admin:', error);
  }
}

// Jalankan diagnosis
diagnoseAdminLogin();

console.log(`
📖 INSTRUKSI PENGGUNAAN:

1. JALANKAN DIAGNOSIS:
   Script akan otomatis berjalan dan menampilkan hasil diagnosis.

2. PERIKSA HASIL:
   - Jika tidak ada admin: register sebagai user pertama
   - Jika ada admin tapi tidak bisa login: periksa email/password
   - Jika user ada tapi bukan admin: gunakan fixUserToAdmin()

3. PERBAIKAN:
   fixUserToAdmin('email@example.com') - untuk mengubah user menjadi admin

4. SOLUSI LAIN:
   - Register sebagai user pertama (otomatis jadi admin)
   - Periksa Firebase Console > Authentication
   - Periksa Firestore > users collection
`);

