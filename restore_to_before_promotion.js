/**
 * restore_to_before_promotion.js
 * 
 * Mengembalikan data santri ke kondisi SEBELUM kenaikan kelas & kelulusan
 * menggunakan backup: reverted_students_2025.json
 * 
 * Cara pakai:
 *   node restore_to_before_promotion.js --dry-run   (cek dulu tanpa simpan)
 *   node restore_to_before_promotion.js              (eksekusi nyata)
 */

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// === KONFIGURASI ===
const SERVICE_ACCOUNT_PATH = path.join(__dirname, 'service-account.json');
const BACKUP_FILE = path.join(__dirname, 'reverted_students_2025.json');
const DATABASE_URL = 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app';

// Cek argumen
const isDryRun = process.argv.includes('--dry-run');

// === INISIALISASI FIREBASE ===
const serviceAccount = require(SERVICE_ACCOUNT_PATH);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: DATABASE_URL
});

const db = admin.database();

async function main() {
  console.log('='.repeat(60));
  console.log('RESTORE DATA SANTRI KE SEBELUM KENAIKAN KELAS');
  console.log('='.repeat(60));
  console.log(`Mode: ${isDryRun ? '🔍 DRY RUN (tidak ada perubahan)' : '⚠️  EKSEKUSI NYATA'}`);
  console.log(`Backup file: ${BACKUP_FILE}`);
  console.log('');

  // Baca backup
  console.log('📂 Membaca file backup...');
  const backupData = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8'));
  const backupIds = Object.keys(backupData);
  console.log(`   Ditemukan ${backupIds.length} santri di backup.\n`);

  // Baca data saat ini dari Firebase
  console.log('🔥 Membaca data saat ini dari Firebase...');
  const snapshot = await db.ref('students').get();
  const currentData = snapshot.val() || {};
  const currentIds = Object.keys(currentData);
  console.log(`   Ditemukan ${currentIds.length} santri di Firebase.\n`);

  // Bandingkan dan temukan yang perlu di-restore
  const toRestore = [];
  const notInBackup = [];

  for (const id of currentIds) {
    const current = currentData[id];
    const backup = backupData[id];

    if (!backup) {
      notInBackup.push({ id, nama: current.nama });
      continue;
    }

    const changes = [];

    // Cek perubahan kelas
    if (current.kelas !== backup.kelas) {
      changes.push(`kelas: "${current.kelas}" → "${backup.kelas}"`);
    }

    // Cek perubahan status
    if (current.status !== backup.status) {
      changes.push(`status: "${current.status}" → "${backup.status}"`);
    }

    // Cek perubahan tingkat (jika ada)
    if (current.tingkat !== backup.tingkat && backup.tingkat) {
      changes.push(`tingkat: "${current.tingkat}" → "${backup.tingkat}"`);
    }

    if (changes.length > 0) {
      toRestore.push({
        id,
        nama: current.nama || backup.nama,
        changes,
        backupKelas: backup.kelas,
        backupStatus: backup.status,
        backupTingkat: backup.tingkat
      });
    }
  }

  // Tampilkan ringkasan
  console.log('='.repeat(60));
  console.log(`📋 RINGKASAN PERUBAHAN (${toRestore.length} santri akan di-restore):`);
  console.log('='.repeat(60));

  if (toRestore.length === 0) {
    console.log('✅ Tidak ada perbedaan. Data sudah sama dengan backup.');
  } else {
    // Kelompokkan berdasarkan jenis perubahan
    const kelasChanges = toRestore.filter(s => s.changes.some(c => c.includes('kelas:')));
    const statusChanges = toRestore.filter(s => s.changes.some(c => c.includes('status:')));
    
    console.log(`\n📚 Perubahan Kelas (${kelasChanges.length} santri):`);
    kelasChanges.forEach((s, i) => {
      console.log(`   ${i+1}. ${s.nama} - ${s.changes.filter(c => c.includes('kelas:')).join(', ')}`);
    });

    console.log(`\n🎓 Perubahan Status (${statusChanges.length} santri):`);
    statusChanges.forEach((s, i) => {
      console.log(`   ${i+1}. ${s.nama} - ${s.changes.filter(c => c.includes('status:')).join(', ')}`);
    });

    if (notInBackup.length > 0) {
      console.log(`\n⚠️  Santri di Firebase tapi TIDAK ada di backup (${notInBackup.length}):`);
      notInBackup.slice(0, 10).forEach(s => console.log(`   - ${s.nama} (${s.id})`));
      if (notInBackup.length > 10) console.log(`   ... dan ${notInBackup.length - 10} lainnya`);
    }
  }

  if (isDryRun) {
    console.log('\n🔍 DRY RUN selesai. Tidak ada data yang diubah.');
    console.log('   Jalankan tanpa --dry-run untuk eksekusi nyata.');
    process.exit(0);
  }

  if (toRestore.length === 0) {
    console.log('\n✅ Tidak ada yang perlu di-restore. Selesai.');
    process.exit(0);
  }

  // Konfirmasi sebelum eksekusi
  console.log('\n' + '='.repeat(60));
  console.log('⚠️  PERHATIAN: Operasi ini akan MENGUBAH DATA di Firebase!');
  console.log(`   ${toRestore.length} santri akan dikembalikan ke data backup.`);
  console.log('   Tekan Ctrl+C dalam 5 detik untuk membatalkan...');
  console.log('='.repeat(60));

  await new Promise(resolve => setTimeout(resolve, 5000));

  // Eksekusi restore
  console.log('\n🚀 Memulai restore...');
  const batchSize = 50;
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < toRestore.length; i += batchSize) {
    const batch = toRestore.slice(i, i + batchSize);
    const updates = {};

    batch.forEach(item => {
      const backup = backupData[item.id];
      // Hanya update field kelas dan status (jangan overwrite semua data)
      if (backup.kelas !== undefined) updates[`students/${item.id}/kelas`] = backup.kelas;
      if (backup.status !== undefined) updates[`students/${item.id}/status`] = backup.status;
      if (backup.tingkat !== undefined) updates[`students/${item.id}/tingkat`] = backup.tingkat;
      updates[`students/${item.id}/updatedAt`] = new Date().toISOString();
    });

    try {
      await db.ref().update(updates);
      successCount += batch.length;
      console.log(`   ✅ Batch ${Math.ceil((i+1)/batchSize)}: ${successCount}/${toRestore.length} santri selesai`);
    } catch (err) {
      failCount += batch.length;
      console.error(`   ❌ Batch ${Math.ceil((i+1)/batchSize)} gagal:`, err.message);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('RESTORE SELESAI');
  console.log(`✅ Berhasil: ${successCount} santri`);
  if (failCount > 0) console.log(`❌ Gagal:    ${failCount} santri`);
  console.log('='.repeat(60));

  process.exit(0);
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
