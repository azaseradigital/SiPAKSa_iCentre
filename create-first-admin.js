// Script untuk membuat admin pertama
// Jalankan script ini di console browser saat aplikasi SiPAKSa terbuka

console.log('👑 Creating first admin user...');

// Pastikan Firebase sudah terinisialisasi
if (typeof firebase === 'undefined') {
  console.error('❌ Firebase tidak ditemukan. Pastikan Anda berada di halaman aplikasi SiPAKSa.');
  return;
}

// Fungsi untuk membuat admin pertama
async function createFirstAdmin(email, password, fullName) {
  try {
    // Import Firebase functions
    const { createUserWithEmailAndPassword, updateProfile } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js');
    const { collection, getDocs, doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    
    // Get Firebase instances
    const auth = firebase.auth();
    const db = firebase.firestore();
    
    console.log(`🔧 Creating admin user: ${email}`);
    
    // 1. Check if there are any existing users
    const usersCollection = collection(db, 'users');
    const usersSnapshot = await getDocs(usersCollection);
    const isFirstUser = usersSnapshot.empty;
    
    console.log(`📊 Existing users: ${usersSnapshot.size}`);
    console.log(`👑 Is first user: ${isFirstUser}`);
    
    if (!isFirstUser) {
      console.log('⚠️ Not the first user. Checking if admin exists...');
      
      // Check if any admin exists
      const adminUsers = usersSnapshot.docs.filter(doc => {
        const userData = doc.data();
        return userData.role === 'admin' || 
               userData.position === 'TU' || 
               userData.position === 'Kepala Sekolah';
      });
      
      if (adminUsers.length > 0) {
        console.log(`✅ Admin already exists (${adminUsers.length} admin users found)`);
        console.log('📝 Existing admin users:');
        adminUsers.forEach((doc, index) => {
          const userData = doc.data();
          console.log(`  ${index + 1}. ${userData.email} (${userData.role || userData.position})`);
        });
        return;
      }
    }
    
    // 2. Create the user account
    console.log('🔐 Creating Firebase Auth user...');
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    console.log('✅ Firebase Auth user created successfully');
    console.log(`🆔 User UID: ${user.uid}`);
    
    // 3. Update user profile
    console.log('👤 Updating user profile...');
    await updateProfile(user, {
      displayName: fullName,
    });
    
    console.log('✅ User profile updated');
    
    // 4. Create user document in Firestore
    console.log('📝 Creating user document in Firestore...');
    const role = isFirstUser ? 'admin' : 'admin'; // Always admin for this script
    const position = 'Admin';
    
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      email: user.email,
      displayName: fullName,
      role: role,
      position: position,
      phoneNumber: null,
      institution: null,
      createdAt: new Date(),
    });
    
    console.log('✅ User document created in Firestore');
    console.log(`👑 User role set to: ${role}`);
    console.log(`👑 User position set to: ${position}`);
    
    // 5. Success message
    console.log('\n🎉 ADMIN USER CREATED SUCCESSFULLY!');
    console.log('📋 User Details:');
    console.log(`   Email: ${email}`);
    console.log(`   Name: ${fullName}`);
    console.log(`   Role: ${role}`);
    console.log(`   Position: ${position}`);
    console.log(`   UID: ${user.uid}`);
    
    console.log('\n🔄 Next steps:');
    console.log('1. You are now logged in as admin');
    console.log('2. You can access all admin features');
    console.log('3. Go to the dashboard to start using the app');
    
    // 6. Redirect to home page
    setTimeout(() => {
      window.location.href = '/home';
    }, 2000);
    
  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    
    if (error.code === 'auth/email-already-in-use') {
      console.log('⚠️ Email already exists. Try a different email or login with existing account.');
    } else if (error.code === 'auth/weak-password') {
      console.log('⚠️ Password too weak. Use a stronger password (at least 6 characters).');
    } else if (error.code === 'auth/invalid-email') {
      console.log('⚠️ Invalid email format. Please use a valid email address.');
    } else {
      console.log('⚠️ Unknown error. Please check the error details above.');
    }
  }
}

// Fungsi untuk membuat admin dengan data default
function createDefaultAdmin() {
  const email = prompt('Masukkan email untuk admin:', 'admin@sipaksa.com');
  if (!email) {
    console.log('❌ Email tidak boleh kosong');
    return;
  }
  
  const password = prompt('Masukkan password untuk admin (minimal 6 karakter):', 'admin123');
  if (!password || password.length < 6) {
    console.log('❌ Password minimal 6 karakter');
    return;
  }
  
  const fullName = prompt('Masukkan nama lengkap admin:', 'Administrator SiPAKSa');
  if (!fullName) {
    console.log('❌ Nama tidak boleh kosong');
    return;
  }
  
  createFirstAdmin(email, password, fullName);
}

// Fungsi untuk membuat admin dengan data yang sudah ditentukan
function createQuickAdmin() {
  const email = 'admin@sipaksa.com';
  const password = 'admin123456';
  const fullName = 'Administrator SiPAKSa';
  
  console.log('🚀 Creating quick admin with default credentials:');
  console.log(`   Email: ${email}`);
  console.log(`   Password: ${password}`);
  console.log(`   Name: ${fullName}`);
  
  createFirstAdmin(email, password, fullName);
}

// Jalankan script
console.log(`
📖 INSTRUKSI PENGGUNAAN:

1. BUAT ADMIN DENGAN INPUT MANUAL:
   createDefaultAdmin() - akan meminta input email, password, dan nama

2. BUAT ADMIN DENGAN DATA DEFAULT:
   createQuickAdmin() - akan membuat admin dengan data default:
   - Email: admin@sipaksa.com
   - Password: admin123456
   - Name: Administrator SiPAKSa

3. BUAT ADMIN CUSTOM:
   createFirstAdmin('email@example.com', 'password123', 'Nama Lengkap')

4. SETELAH ADMIN DIBUAT:
   - Anda akan otomatis login sebagai admin
   - Akses semua fitur admin di aplikasi
   - Ganti password setelah login pertama kali

⚠️ PERINGATAN:
   - Pastikan email belum terdaftar di sistem
   - Password minimal 6 karakter
   - Simpan kredensial dengan aman
`);

// Auto-run quick admin creation if no users exist
setTimeout(async () => {
  try {
    const { collection, getDocs } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    const db = firebase.firestore();
    
    const usersCollection = collection(db, 'users');
    const usersSnapshot = await getDocs(usersCollection);
    
    if (usersSnapshot.empty) {
      console.log('🔄 No users found. Auto-creating default admin...');
      createQuickAdmin();
    } else {
      console.log('✅ Users already exist. Use createDefaultAdmin() or createQuickAdmin() to add more admins.');
    }
  } catch (error) {
    console.log('⚠️ Could not check existing users. Use createDefaultAdmin() or createQuickAdmin() manually.');
  }
}, 1000);

