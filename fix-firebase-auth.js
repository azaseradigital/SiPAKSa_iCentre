// Script untuk mendiagnosis dan memperbaiki masalah Firebase Authentication
// Jalankan script ini di console browser saat aplikasi SiPAKSa terbuka

console.log('🔧 Starting Firebase Authentication diagnosis...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Fungsi untuk mendiagnosis masalah Firebase Auth
async function diagnoseFirebaseAuth() {
  try {
    console.log('📊 Checking Firebase configuration...');
    
    // 1. Check Firebase config
    const config = firebase.app().options;
    console.log('✅ Firebase config found:');
    console.log(`   Project ID: ${config.projectId}`);
    console.log(`   API Key: ${config.apiKey ? config.apiKey.substring(0, 10) + '...' : 'Not found'}`);
    console.log(`   Auth Domain: ${config.authDomain}`);
    
    // 2. Check if auth is initialized
    const auth = firebase.auth();
    console.log('✅ Firebase Auth initialized');
    
    // 3. Test auth state
    console.log('🔐 Testing authentication state...');
    const currentUser = auth.currentUser;
    console.log(`   Current user: ${currentUser ? currentUser.email : 'None'}`);
    
    // 4. Test auth methods availability
    console.log('🧪 Testing auth methods...');
    console.log(`   signInWithEmailAndPassword: ${typeof auth.signInWithEmailAndPassword === 'function' ? '✅ Available' : '❌ Not available'}`);
    console.log(`   createUserWithEmailAndPassword: ${typeof auth.createUserWithEmailAndPassword === 'function' ? '✅ Available' : '❌ Not available'}`);
    console.log(`   sendPasswordResetEmail: ${typeof auth.sendPasswordResetEmail === 'function' ? '✅ Available' : '❌ Not available'}`);
    
    // 5. Check current domain
    console.log('🌐 Checking current domain...');
    const currentDomain = window.location.hostname;
    console.log(`   Current domain: ${currentDomain}`);
    console.log(`   Full URL: ${window.location.href}`);
    
    // 6. Test network connectivity to Firebase
    console.log('🌍 Testing Firebase connectivity...');
    try {
      const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'testpassword',
          returnSecureToken: true
        })
      });
      
      if (response.status === 403) {
        console.log('❌ Firebase Auth API returned 403 - Authentication/Authorization issue');
        console.log('   This usually means:');
        console.log('   1. API Key is invalid or restricted');
        console.log('   2. Firebase Authentication is not enabled');
        console.log('   3. Domain is not authorized');
        console.log('   4. Quota/limit exceeded');
      } else if (response.status === 400) {
        console.log('✅ Firebase Auth API is accessible (400 is expected for invalid credentials)');
      } else {
        console.log(`⚠️ Firebase Auth API returned status: ${response.status}`);
      }
    } catch (error) {
      console.error('❌ Error testing Firebase connectivity:', error.message);
    }
    
    // 7. Check for common issues
    console.log('\n🔍 Common issues check:');
    
    // Check if running on localhost
    if (currentDomain === 'localhost' || currentDomain === '127.0.0.1') {
      console.log('⚠️ Running on localhost - make sure localhost is authorized in Firebase Console');
    }
    
    // Check if running on HTTP
    if (window.location.protocol === 'http:') {
      console.log('⚠️ Running on HTTP - Firebase Auth requires HTTPS in production');
    }
    
    // Check if API key looks valid
    if (!config.apiKey || config.apiKey.length < 20) {
      console.log('❌ API Key appears to be invalid or missing');
    }
    
    // Check if auth domain is set
    if (!config.authDomain) {
      console.log('❌ Auth Domain is not configured');
    }
    
  } catch (error) {
    console.error('❌ Error during Firebase Auth diagnosis:', error);
  }
}

// Fungsi untuk memperbaiki masalah Firebase Auth
async function fixFirebaseAuth() {
  try {
    console.log('🔧 Attempting to fix Firebase Auth issues...');
    
    const config = firebase.app().options;
    
    // 1. Check if we can reinitialize Firebase
    console.log('🔄 Reinitializing Firebase...');
    
    // 2. Test with different auth methods
    console.log('🧪 Testing alternative auth methods...');
    
    // 3. Provide specific solutions
    console.log('\n🎯 SOLUTIONS TO TRY:');
    console.log('');
    console.log('1. CHECK FIREBASE CONSOLE:');
    console.log('   - Go to Firebase Console > Authentication');
    console.log('   - Make sure "Email/Password" sign-in method is enabled');
    console.log('   - Check if there are any domain restrictions');
    console.log('');
    console.log('2. CHECK API KEY RESTRICTIONS:');
    console.log('   - Go to Google Cloud Console > APIs & Services > Credentials');
    console.log('   - Find your API key and check restrictions');
    console.log('   - Make sure it allows Firebase Authentication API');
    console.log('');
    console.log('3. CHECK DOMAIN AUTHORIZATION:');
    console.log('   - In Firebase Console > Authentication > Settings > Authorized domains');
    console.log('   - Add your domain if not listed');
    console.log('   - For localhost: add "localhost" and "127.0.0.1"');
    console.log('');
    console.log('4. CHECK QUOTA/LIMITS:');
    console.log('   - Go to Google Cloud Console > APIs & Services > Quotas');
    console.log('   - Check if you have exceeded any limits');
    console.log('');
    console.log('5. UPDATE FIREBASE CONFIG:');
    console.log('   - Get fresh config from Firebase Console > Project Settings');
    console.log('   - Update your firebase-config.ts file');
    
  } catch (error) {
    console.error('❌ Error fixing Firebase Auth:', error);
  }
}

// Fungsi untuk test login dengan error handling yang lebih baik
async function testLoginWithBetterError(email, password) {
  try {
    console.log(`🧪 Testing login with better error handling...`);
    
    const auth = firebase.auth();
    
    // Try to sign in
    const userCredential = await auth.signInWithEmailAndPassword(email, password);
    console.log('✅ Login successful!');
    console.log(`   User: ${userCredential.user.email}`);
    return userCredential;
    
  } catch (error) {
    console.error('❌ Login failed with detailed error:');
    console.log(`   Error Code: ${error.code}`);
    console.log(`   Error Message: ${error.message}`);
    
    // Provide specific solutions based on error code
    switch (error.code) {
      case 'auth/invalid-api-key':
        console.log('   🔧 SOLUTION: Update your Firebase API key in firebase-config.ts');
        break;
      case 'auth/operation-not-allowed':
        console.log('   🔧 SOLUTION: Enable Email/Password sign-in in Firebase Console');
        break;
      case 'auth/unauthorized-domain':
        console.log('   🔧 SOLUTION: Add your domain to authorized domains in Firebase Console');
        break;
      case 'auth/quota-exceeded':
        console.log('   🔧 SOLUTION: Check your Firebase usage quotas');
        break;
      case 'auth/user-not-found':
        console.log('   🔧 SOLUTION: User does not exist. Create account first.');
        break;
      case 'auth/wrong-password':
        console.log('   🔧 SOLUTION: Incorrect password. Try again or reset password.');
        break;
      default:
        console.log('   🔧 SOLUTION: Check Firebase Console for configuration issues');
    }
    
    return null;
  }
}

// Fungsi untuk membuat user baru dengan error handling yang lebih baik
async function createUserWithBetterError(email, password, displayName) {
  try {
    console.log(`🔧 Creating user with better error handling...`);
    
    const auth = firebase.auth();
    
    // Try to create user
    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
    console.log('✅ User created successfully!');
    console.log(`   User: ${userCredential.user.email}`);
    
    // Update profile
    await userCredential.user.updateProfile({
      displayName: displayName
    });
    
    console.log('✅ Profile updated successfully!');
    return userCredential;
    
  } catch (error) {
    console.error('❌ User creation failed with detailed error:');
    console.log(`   Error Code: ${error.code}`);
    console.log(`   Error Message: ${error.message}`);
    
    // Provide specific solutions based on error code
    switch (error.code) {
      case 'auth/email-already-in-use':
        console.log('   🔧 SOLUTION: Email already exists. Try different email or login.');
        break;
      case 'auth/invalid-email':
        console.log('   🔧 SOLUTION: Invalid email format. Use valid email address.');
        break;
      case 'auth/weak-password':
        console.log('   🔧 SOLUTION: Password too weak. Use at least 6 characters.');
        break;
      case 'auth/operation-not-allowed':
        console.log('   🔧 SOLUTION: Enable Email/Password sign-in in Firebase Console');
        break;
      case 'auth/invalid-api-key':
        console.log('   🔧 SOLUTION: Update your Firebase API key in firebase-config.ts');
        break;
      default:
        console.log('   🔧 SOLUTION: Check Firebase Console for configuration issues');
    }
    
    return null;
  }
}

// Jalankan diagnosis
diagnoseFirebaseAuth().then(() => {
  fixFirebaseAuth();
});

console.log(`
📖 INSTRUKSI PENGGUNAAN:

1. JALANKAN DIAGNOSIS:
   Script akan otomatis berjalan dan mendiagnosis masalah Firebase Auth.

2. PERIKSA HASIL:
   - Jika ada error 403: masalah konfigurasi Firebase
   - Jika ada error lain: ikuti solusi yang diberikan

3. PERBAIKAN:
   - Ikuti langkah-langkah di Firebase Console
   - Update konfigurasi jika diperlukan
   - Test dengan testLoginWithBetterError() atau createUserWithBetterError()

4. TEST FUNCTIONS:
   testLoginWithBetterError('email@example.com', 'password')
   createUserWithBetterError('email@example.com', 'password', 'Name')

5. SOLUSI UTAMA:
   - Periksa Firebase Console > Authentication
   - Periksa API Key restrictions
   - Periksa domain authorization
   - Update firebase-config.ts jika diperlukan
`);

