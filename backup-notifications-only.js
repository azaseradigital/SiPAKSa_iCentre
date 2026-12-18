// Script backup NOTIFICATIONS saja - JALANKAN DI BROWSER CONSOLE
// Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa

console.log('📋 MEMULAI BACKUP NOTIFICATIONS SAJA\n');

// Fungsi untuk cek Firebase
function checkFirebaseForNotifications() {
  console.log('🔍 Mengecek ketersediaan Firebase untuk notifications...');
  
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
  
  // Method 3: Cek window.firebase
  if (window.firebase) {
    console.log('✅ Firebase tersedia di window.firebase (method 3)');
    return { available: true, method: 'window.firebase', instance: window.firebase };
  }
  
  console.log('❌ Firebase db tidak terdeteksi');
  console.log('💡 Coba refresh halaman dan pastikan aplikasi sudah dimuat sempurna');
  return { available: false, method: null, instance: null };
}

// Fungsi untuk backup notifications dengan format yang diinginkan
async function backupNotificationsOnly() {
  try {
    console.log('📋 Backup collection: notifications');
    
    const firebaseCheck = checkFirebaseForNotifications();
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
      querySnapshot = await dbInstance.collection('notifications').get();
      console.log(`   ✅ Method 1 berhasil: collection().get()`);
    } catch (e1) {
      console.log(`   ❌ Method 1 gagal: ${e1.message}`);
      try {
        // Method 2: getDocs(collection()) (Firebase v9+ modular)
        if (typeof getDocs !== 'undefined' && typeof collection !== 'undefined') {
          querySnapshot = await getDocs(collection(dbInstance, 'notifications'));
          console.log(`   ✅ Method 2 berhasil: getDocs(collection())`);
        } else {
          throw new Error('getDocs dan collection tidak tersedia');
        }
      } catch (e2) {
        console.log(`   ❌ Method 2 gagal: ${e2.message}`);
        try {
          // Method 3: collection().getDocuments()
          querySnapshot = await dbInstance.collection('notifications').getDocuments();
          console.log(`   ✅ Method 3 berhasil: collection().getDocuments()`);
        } catch (e3) {
          console.log(`   ❌ Method 3 gagal: ${e3.message}`);
          throw new Error(`Semua method query gagal: ${e1.message}, ${e2.message}, ${e3.message}`);
        }
      }
    }
    
    const notifications = [];
    querySnapshot.forEach(doc => {
      const data = doc.data();
      
      // Format data sesuai yang diinginkan
      const notification = {
        id: doc.id,
        link: data.link || '',
        message: data.message || '',
        read: data.read || false,
        timestamp: data.timestamp ? data.timestamp.toDate().toISOString() : new Date().toISOString(),
        type: data.type || 'info',
        userId: data.userId || ''
      };
      
      notifications.push(notification);
    });
    
    const backupData = {
      timestamp: new Date().toISOString(),
      projectId: 'app-pelanggaranicete',
      collection: 'notifications',
      count: notifications.length,
      notifications: notifications
    };
    
    // Generate dan download file
    const backupJson = JSON.stringify(backupData, null, 2);
    const backupBlob = new Blob([backupJson], { type: 'application/json' });
    const backupUrl = URL.createObjectURL(backupBlob);
    
    const downloadLink = document.createElement('a');
    downloadLink.href = backupUrl;
    downloadLink.download = `sipaksa-notifications-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    
    console.log(`✅ Berhasil backup ${notifications.length} notifications`);
    console.log(`📁 File: sipaksa-notifications-backup-${new Date().toISOString().split('T')[0]}.json`);
    
    // Tampilkan preview data
    console.log('\n📋 PREVIEW DATA NOTIFICATIONS:');
    console.log('-'.repeat(50));
    notifications.slice(0, 3).forEach((notification, index) => {
      console.log(`\n${index + 1}. Notification ID: ${notification.id}`);
      console.log(`   Link: ${notification.link}`);
      console.log(`   Message: ${notification.message}`);
      console.log(`   Read: ${notification.read}`);
      console.log(`   Timestamp: ${notification.timestamp}`);
      console.log(`   Type: ${notification.type}`);
      console.log(`   UserId: ${notification.userId}`);
    });
    
    if (notifications.length > 3) {
      console.log(`\n   ... dan ${notifications.length - 3} notifications lainnya`);
    }
    
    return backupData;
    
  } catch (error) {
    console.error(`❌ Error backup notifications:`, error.message);
    return null;
  }
}

// Fungsi untuk lihat statistik notifications
async function showNotificationsStats() {
  try {
    console.log('📊 STATISTIK NOTIFICATIONS\n');
    console.log('='.repeat(40));
    
    const firebaseCheck = checkFirebaseForNotifications();
    if (!firebaseCheck.available) {
      console.log('❌ Firebase tidak tersedia');
      return;
    }
    
    let dbInstance = firebaseCheck.instance;
    let querySnapshot;
    
    try {
      querySnapshot = await dbInstance.collection('notifications').get();
    } catch (e) {
      console.log('❌ Tidak dapat mengakses notifications collection');
      return;
    }
    
    const notifications = [];
    querySnapshot.forEach(doc => {
      const data = doc.data();
      notifications.push({
        id: doc.id,
        read: data.read || false,
        type: data.type || 'info',
        userId: data.userId || ''
      });
    });
    
    console.log(`📋 Total notifications: ${notifications.length}`);
    console.log(`📖 Read: ${notifications.filter(n => n.read).length}`);
    console.log(`📖 Unread: ${notifications.filter(n => !n.read).length}`);
    
    // Statistik berdasarkan type
    const typeStats = {};
    notifications.forEach(n => {
      typeStats[n.type] = (typeStats[n.type] || 0) + 1;
    });
    
    console.log('\n📊 Berdasarkan type:');
    Object.entries(typeStats).forEach(([type, count]) => {
      console.log(`   ${type}: ${count}`);
    });
    
    // Statistik berdasarkan user
    const userStats = {};
    notifications.forEach(n => {
      userStats[n.userId] = (userStats[n.userId] || 0) + 1;
    });
    
    console.log('\n👥 Top 5 users dengan notifications:');
    Object.entries(userStats)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .forEach(([userId, count], index) => {
        console.log(`   ${index + 1}. ${userId}: ${count} notifications`);
      });
    
  } catch (error) {
    console.error('❌ Error getting notifications stats:', error.message);
  }
}

// Export fungsi untuk console
window.checkFirebaseForNotifications = checkFirebaseForNotifications;
window.backupNotificationsOnly = backupNotificationsOnly;
window.showNotificationsStats = showNotificationsStats;

// INSTRUKSI PENGGUNAAN:
console.log('\n📋 INSTRUKSI PENGGUNAAN NOTIFICATIONS:');
console.log('1. Pastikan Anda sudah login sebagai admin di aplikasi SiPAKSa');
console.log('2. Jalankan salah satu fungsi berikut:');
console.log('   - checkFirebaseForNotifications()  → Cek ketersediaan Firebase');
console.log('   - showNotificationsStats()         → Lihat statistik notifications');
console.log('   - backupNotificationsOnly()        → Backup notifications saja');
console.log('\n⚠️  PERINGATAN: Backup notifications sebelum restore!');

console.log('\n✅ Script backup notifications siap digunakan!');
