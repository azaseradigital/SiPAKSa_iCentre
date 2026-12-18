/**
 * Import Anggota Asrama dari Firebase RTDB Backup ke Cloudflare D1
 * 
 * Script ini mengupdate field 'dormitory' untuk setiap santri di tabel students (D1)
 * berdasarkan data dari backup Firebase RTDB
 * 
 * Cara pakai:
 * 1. Pastikan wrangler sudah terinstall dan terkonfigurasi
 * 2. Jalankan: node scripts/import-anggota-asrama-to-d1.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Path ke file backup
const BACKUP_FILE = path.join(__dirname, '..', 'rtdb-export-2026-09-23T08-55-26-470Z', '__RTDB_FULL_EXPORT__.json');

// Valid 7 asrama yang aktif
const VALID_7_DORMS = ['ali', 'umar', 'ustman', 'utsman', 'abu bakar', "sa'ad", 'saad', "sa'id", 'said', 'zaid'];

function isSantri7Asrama(dormitory) {
  const dorm = (dormitory || '').toLowerCase().trim();
  if (!dorm || dorm === 'non asrama' || dorm === 'asrama' || dorm === 'none' || dorm === '-') return false;
  return VALID_7_DORMS.some(v => dorm.includes(v));
}

function formatAsramaName(rawDorm) {
  const d = (rawDorm || '').trim();
  if (!d) return '';
  if (d.toLowerCase().startsWith('asrama')) return d;
  return `Asrama ${d}`;
}

function escapeSql(value) {
  if (value === null || value === undefined) return 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function importAnggotaAsramaToD1() {
  console.log('═══════════════════════════════════════');
  console.log('  IMPORT ANGGOTA ASRAMA - FIREBASE → D1');
  console.log('═══════════════════════════════════════\n');

  try {
    // Baca file backup
    console.log('📖 Membaca file backup Firebase...');
    const rawData = fs.readFileSync(BACKUP_FILE, 'utf-8');
    const backup = JSON.parse(rawData);
    console.log('✅ File backup berhasil dibaca\n');

    // Cari data students di backup
    const studentsPath = backup.students || backup.admin_asrama?.students;
    
    if (!studentsPath) {
      console.error('❌ Tidak menemukan data students di backup!');
      return;
    }

    console.log('🔍 Memproses data santri...\n');
    
    // Kumpulkan semua update SQL
    const sqlUpdates = [];
    let totalProcessed = 0;
    let totalSkipped = 0;
    const errors = [];

    Object.entries(studentsPath).forEach(([firebaseId, student]) => {
      const dorm = student.dormitory || student.asrama;
      
      if (!dorm) {
        totalSkipped++;
        return;
      }

      // Cek apakah ini salah satu 7 asrama utama
      if (isSantri7Asrama(dorm)) {
        const formattedDorm = formatAsramaName(dorm);
        
        // Gunakan NIS atau ID sebagai identifier
        const identifier = student.nis || student.id || firebaseId;
        
        // Buat UPDATE statement
        const sql = `UPDATE students SET dormitory = ${escapeSql(formattedDorm)}, updatedAt = datetime('now') WHERE nis = ${escapeSql(student.nis)} OR id = ${escapeSql(firebaseId)};`;
        
        sqlUpdates.push({
          sql,
          nama: student.nama,
          nis: student.nis,
          firebaseId,
          dormitory: formattedDorm
        });
        
        totalProcessed++;
      } else {
        totalSkipped++;
      }
    });

    console.log(`📊 Total santri diproses: ${totalProcessed + totalSkipped}`);
    console.log(`✅ Santri dengan asrama valid: ${totalProcessed}`);
    console.log(`⏭️  Santri dilewati (non-asrama): ${totalSkipped}\n`);

    if (sqlUpdates.length === 0) {
      console.log('ℹ️  Tidak ada data yang perlu diupdate');
      return;
    }

    // Simpan SQL ke file
    const sqlFile = path.join(__dirname, 'import-anggota-asrama-updates.sql');
    const sqlContent = [
      '-- ============================================================',
      '-- Import Anggota Asrama dari Firebase Backup ke D1',
      `-- Generated: ${new Date().toISOString()}`,
      '-- ============================================================',
      '',
      '-- Mulai transaction',
      'BEGIN TRANSACTION;',
      '',
      ...sqlUpdates.map(u => u.sql),
      '',
      '-- Commit transaction',
      'COMMIT;',
      ''
    ].join('\n');
    
    fs.writeFileSync(sqlFile, sqlContent, 'utf-8');
    console.log(`💾 File SQL disimpan ke: ${sqlFile}\n`);

    // Tampilkan contoh update
    console.log('═══════════════════════════════════════');
    console.log('  CONTOH UPDATE (5 pertama)');
    console.log('═══════════════════════════════════════\n');
    
    sqlUpdates.slice(0, 5).forEach((u, idx) => {
      console.log(`${idx + 1}. ${u.nama} (${u.nis || 'no NIS'})`);
      console.log(`   → ${u.dormitory}`);
      console.log(`   SQL: ${u.sql}\n`);
    });

    // Eksekusi ke D1 menggunakan wrangler
    console.log('═══════════════════════════════════════');
    console.log('  EKSEKUSI KE CLOUDFLARE D1');
    console.log('═══════════════════════════════════════\n');
    
    console.log('⚡ Mengeksekusi SQL ke D1...');
    
    try {
      // Gunakan wrangler untuk execute SQL
      execSync(`wrangler d1 execute sipaksa --file="${sqlFile}"`, {
        cwd: path.join(__dirname, '..'),
        stdio: 'inherit'
      });
      
      console.log('\n✅ SQL berhasil dieksekusi ke D1!\n');
    } catch (execError) {
      console.error('\n❌ Gagal mengeksekusi SQL:', execError.message);
      console.error('\n📝 Anda dapat menjalankan manual:');
      console.error(`   wrangler d1 execute sipaksa --file="${sqlFile}"\n`);
      errors.push(execError.message);
    }

    // Summary
    console.log('═══════════════════════════════════════');
    console.log('  HASIL IMPORT');
    console.log('═══════════════════════════════════════\n');
    console.log(`✅ Berhasil diupdate: ${sqlUpdates.length} santri`);
    console.log(`⏭️  Dilewati: ${totalSkipped} santri`);
    
    if (errors.length > 0) {
      console.log(`\n❌ Error: ${errors.length}`);
      errors.forEach(e => console.log(`   • ${e}`));
    }

    console.log('\n═══════════════════════════════════════');
    console.log('  SELESAI!');
    console.log('═══════════════════════════════════════');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  }
}

// Jalankan script
importAnggotaAsramaToD1();
