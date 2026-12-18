// Script backup NOTIFICATIONS menggunakan Firebase Admin SDK
// Jalankan dengan: node backup-notifications-admin.js

const admin = require('firebase-admin');
const fs = require('fs');

// Inisialisasi Firebase Admin
const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function backupNotifications() {
  try {
    console.log('📋 Backup collection: notifications');
    
    const snapshot = await db.collection('notifications').get();
    
    const notifications = [];
    snapshot.forEach(doc => {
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
    
    // Simpan ke file
    const filename = `sipaksa-notifications-backup-${new Date().toISOString().split('T')[0]}.json`;
    fs.writeFileSync(filename, JSON.stringify(backupData, null, 2));
    
    console.log(`✅ Berhasil backup ${notifications.length} notifications`);
    console.log(`📁 File: ${filename}`);
    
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
    console.error('❌ Error backup notifications:', error.message);
    return null;
  }
}

async function showNotificationsStats() {
  try {
    console.log('📊 STATISTIK NOTIFICATIONS\n');
    console.log('='.repeat(40));
    
    const snapshot = await db.collection('notifications').get();
    
    const notifications = [];
    snapshot.forEach(doc => {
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

// Jalankan backup
async function main() {
  console.log('🚀 MEMULAI BACKUP NOTIFICATIONS\n');
  
  // Tampilkan statistik dulu
  await showNotificationsStats();
  
  console.log('\n' + '='.repeat(50));
  
  // Backup notifications
  await backupNotifications();
  
  console.log('\n🎉 BACKUP SELESAI!');
}

main();
