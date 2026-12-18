const functions = require('firebase-functions');
const admin = require('firebase-admin');
const nodemailer = require('nodemailer');

// Initialize Firebase Admin
admin.initializeApp();

// Email transporter configuration
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'your-email@gmail.com',
    pass: process.env.EMAIL_PASS || 'your-app-password'
  }
});

/**
 * Firebase Function: Send email notification when new attendance is submitted
 * Trigger: When a new document is created in the 'absensi' collection
 */
exports.sendAbsensiNotification = functions.firestore
  .document('absensi/{absensiId}')
  .onCreate(async (snap, context) => {
    try {
      const absensiData = snap.data();
      const { namaGuru, jabatan, kegiatanNama, kategori, tanggal, waktu, status, keterangan } = absensiData;
      
      // Format date for display
      const formattedDate = tanggal.toDate().toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      
      // Email content
      const mailOptions = {
        from: process.env.EMAIL_USER || 'your-email@gmail.com',
        to: process.env.ADMIN_EMAIL || 'admin@icentre.id',
        subject: `📋 Absensi Baru: ${namaGuru} - ${kegiatanNama}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #4F46E5;">📋 Notifikasi Absensi Baru</h2>
            <div style="background-color: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #1F2937; margin-top: 0;">Detail Absensi</h3>
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;"><strong>Nama Guru:</strong></td>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${namaGuru}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;"><strong>Jabatan:</strong></td>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${jabatan}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;"><strong>Kegiatan:</strong></td>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${kegiatanNama}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;"><strong>Kategori:</strong></td>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${kategori.toUpperCase()}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;"><strong>Tanggal:</strong></td>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${formattedDate}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;"><strong>Waktu:</strong></td>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">${waktu}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;"><strong>Status:</strong></td>
                  <td style="padding: 8px; border-bottom: 1px solid #E5E7EB;">
                    <span style="
                      padding: 4px 8px;
                      border-radius: 4px;
                      font-weight: bold;
                      ${status === 'hadir' ? 'background-color: #D1FAE5; color: #065F46;' : 
                        status === 'izin' ? 'background-color: #FEF3C7; color: #92400E;' :
                        status === 'sakit' ? 'background-color: #DBEAFE; color: #1E40AF;' :
                        'background-color: #FEE2E2; color: #991B1B;'}
                    ">
                      ${status.charAt(0).toUpperCase() + status.slice(1)}
                    </span>
                  </td>
                </tr>
                ${keterangan ? `
                <tr>
                  <td style="padding: 8px;"><strong>Keterangan:</strong></td>
                  <td style="padding: 8px;">${keterangan}</td>
                </tr>
                ` : ''}
              </table>
            </div>
            <p style="color: #6B7280; font-size: 14px;">
              Notifikasi ini dikirim otomatis oleh sistem Absen-Kegiatan-PTK App iCenter.
              <br>
              <small>Timestamp: ${new Date().toLocaleString('id-ID')}</small>
            </p>
          </div>
        `
      };
      
      // Send email
      await transporter.sendMail(mailOptions);
      console.log(`Email notification sent for absensi: ${context.params.absensiId}`);
      
      return null;
      
    } catch (error) {
      console.error('Error sending email notification:', error);
      return null;
    }
  });

/**
 * Firebase Function: Generate daily summary report
 * Trigger: Every day at 18:00 (6 PM)
 */
exports.generateDailySummary = functions.pubsub
  .schedule('every day 18:00')
  .timeZone('Asia/Jakarta')
  .onRun(async (context) => {
    try {
      const today = new Date();
      const startOfDay = new Date(today.setHours(0, 0, 0, 0));
      const endOfDay = new Date(today.setHours(23, 59, 59, 999));
      
      // Get today's attendance data
      const absensiRef = admin.firestore().collection('absensi');
      const snapshot = await absensiRef
        .where('tanggal', '>=', startOfDay)
        .where('tanggal', '<=', endOfDay)
        .get();
      
      if (snapshot.empty) {
        console.log('No attendance data for today');
        return null;
      }
      
      // Calculate statistics
      let totalAbsensi = 0;
      let totalHadir = 0;
      let totalIzin = 0;
      let totalSakit = 0;
      let totalAlpha = 0;
      
      const kegiatanCount = {};
      const guruCount = {};
      
      snapshot.forEach(doc => {
        const data = doc.data();
        totalAbsensi++;
        
        switch (data.status) {
          case 'hadir': totalHadir++; break;
          case 'izin': totalIzin++; break;
          case 'sakit': totalSakit++; break;
          case 'alpha': totalAlpha++; break;
        }
        
        // Count kegiatan
        kegiatanCount[data.kegiatanNama] = (kegiatanCount[data.kegiatanNama] || 0) + 1;
        
        // Count guru
        guruCount[data.namaGuru] = (guruCount[data.namaGuru] || 0) + 1;
      });
      
      const persentaseKehadiran = totalAbsensi > 0 ? (totalHadir / totalAbsensi) * 100 : 0;
      
      // Find most popular kegiatan
      const kegiatanTerpopuler = Object.entries(kegiatanCount)
        .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Tidak ada data';
      
      // Find most active guru
      const guruTeraktif = Object.entries(guruCount)
        .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Tidak ada data';
      
      // Prepare summary data
      const summaryData = {
        tanggal: admin.firestore.Timestamp.fromDate(new Date()),
        totalAbsensi,
        totalHadir,
        totalIzin,
        totalSakit,
        totalAlpha,
        persentaseKehadiran,
        kegiatanTerpopuler,
        guruTeraktif,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      };
      
      // Save summary to Firestore
      const summaryRef = admin.firestore().collection('dailySummaries');
      await summaryRef.add(summaryData);
      
      console.log('Daily summary generated and saved:', summaryData);
      
      // Send summary email to admin
      const mailOptions = {
        from: process.env.EMAIL_USER || 'your-email@gmail.com',
        to: process.env.ADMIN_EMAIL || 'admin@icentre.id',
        subject: `📊 Laporan Harian Absensi: ${formatDate(today)}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #4F46E5;">📊 Laporan Harian Absensi</h2>
            <div style="background-color: #F3F4F6; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #1F2937; margin-top: 0;">Statistik Hari Ini (${formatDate(today)})</h3>
              
              <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 20px;">
                <div style="background-color: white; padding: 16px; border-radius: 8px; text-align: center;">
                  <div style="font-size: 24px; font-weight: bold; color: #4F46E5;">${totalAbsensi}</div>
                  <div style="font-size: 12px; color: #6B7280;">Total Absensi</div>
                </div>
                
                <div style="background-color: white; padding: 16px; border-radius: 8px; text-align: center;">
                  <div style="font-size: 24px; font-weight: bold; color: #10B981;">${persentaseKehadiran.toFixed(1)}%</div>
                  <div style="font-size: 12px; color: #6B7280;">Persentase Kehadiran</div>
                </div>
              </div>
              
              <div style="background-color: white; padding: 16px; border-radius: 8px; margin-bottom: 16px;">
                <h4 style="margin-top: 0; color: #374151;">Distribusi Status</h4>
                <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                  <span>Hadir:</span>
                  <span style="font-weight: bold; color: #10B981;">${totalHadir}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                  <span>Izin:</span>
                  <span style="font-weight: bold; color: #F59E0B;">${totalIzin}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                  <span>Sakit:</span>
                  <span style="font-weight: bold; color: #3B82F6;">${totalSakit}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span>Alpha:</span>
                  <span style="font-weight: bold; color: #EF4444;">${totalAlpha}</span>
                </div>
              </div>
              
              <div style="background-color: white; padding: 16px; border-radius: 8px;">
                <h4 style="margin-top: 0; color: #374151;">Highlight</h4>
                <p><strong>Kegiatan Terpopuler:</strong> ${kegiatanTerpopuler}</p>
                <p><strong>Guru Teraktif:</strong> ${guruTeraktif}</p>
              </div>
            </div>
            
            <p style="color: #6B7280; font-size: 14px;">
              Laporan ini dihasilkan otomatis oleh sistem Absen-Kegiatan-PTK App iCenter.
              <br>
              <small>Dikirim pada: ${new Date().toLocaleString('id-ID')}</small>
            </p>
          </div>
        `
      };
      
      await transporter.sendMail(mailOptions);
      console.log('Daily summary email sent');
      
      return null;
      
    } catch (error) {
      console.error('Error generating daily summary:', error);
      return null;
    }
  });

/**
 * Firebase Function: Clean up old attendance data
 * Trigger: Every month on the 1st at 00:00
 */
exports.cleanupOldData = functions.pubsub
  .schedule('0 0 1 * *')
  .timeZone('Asia/Jakarta')
  .onRun(async (context) => {
    try {
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      
      const absensiRef = admin.firestore().collection('absensi');
      const snapshot = await absensiRef
        .where('tanggal', '<', admin.firestore.Timestamp.fromDate(sixMonthsAgo))
        .get();
      
      if (snapshot.empty) {
        console.log('No old data to clean up');
        return null;
      }
      
      const batch = admin.firestore().batch();
      let deletedCount = 0;
      
      snapshot.forEach(doc => {
        batch.delete(doc.ref);
        deletedCount++;
      });
      
      await batch.commit();
      
      console.log(`Cleaned up ${deletedCount} old attendance records`);
      
      // Log cleanup activity
      const cleanupLog = {
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        action: 'cleanup_old_data',
        deletedCount,
        cutoffDate: sixMonthsAgo,
        executedAt: new Date().toISOString()
      };
      
      const logsRef = admin.firestore().collection('systemLogs');
      await logsRef.add(cleanupLog);
      
      return null;
      
    } catch (error) {
      console.error('Error cleaning up old data:', error);
      return null;
    }
  });

/**
 * Firebase Function: Backup attendance data to storage
 * Trigger: Every Sunday at 02:00 AM
 */
exports.backupData = functions.pubsub
  .schedule('0 2 * * 0')
  .timeZone('Asia/Jakarta')
  .onRun(async (context) => {
    try {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      
      const absensiRef = admin.firestore().collection('absensi');
      const snapshot = await absensiRef
        .where('tanggal', '>=', admin.firestore.Timestamp.fromDate(oneWeekAgo))
        .get();
      
      if (snapshot.empty) {
        console.log('No data to backup for the past week');
        return null;
      }
      
      // Prepare backup data
      const backupData = {
        timestamp: new Date().toISOString(),
        totalRecords: snapshot.size,
        records: snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
      };
      
      // Convert to JSON
      const jsonData = JSON.stringify(backupData, null, 2);
      
      // Create filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `absensi-backup-${timestamp}.json`;
      
      // Upload to Firebase Storage
      const bucket = admin.storage().bucket();
      const file = bucket.file(`backups/${filename}`);
      
      await file.save(jsonData, {
        metadata: {
          contentType: 'application/json',
          metadata: {
            source: 'firebase-functions-backup',
            records: snapshot.size.toString(),
            backupDate: new Date().toISOString()
          }
        }
      });
      
      console.log(`Backup completed: ${filename} (${snapshot.size} records)`);
      
      // Log backup activity
      const backupLog = {
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        action: 'data_backup',
        filename,
        recordCount: snapshot.size,
        backupDate: new Date().toISOString(),
        storagePath: `backups/${filename}`
      };
      
      const logsRef = admin.firestore().collection('systemLogs');
      await logsRef.add(backupLog);
      
      return null;
      
    } catch (error) {
      console.error('Error backing up data:', error);
      return null;
    }
  });

/**
 * Helper function to format date
 */
function formatDate(date) {
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Helper function to format timestamp
 */
function formatTimestamp(timestamp) {
  if (!timestamp) return 'N/A';
  const date = timestamp.toDate();
  return date.toLocaleString('id-ID');
}

module.exports = exports;