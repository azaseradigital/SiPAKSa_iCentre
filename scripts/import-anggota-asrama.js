/**
 * Import Anggota Asrama dari Firebase RTDB Backup ke Cloudflare D1
 * 
 * Script ini menghitung jumlah santri per asrama dari backup Firebase
 * dan mengupdate field currentOccupancy di tabel dormitories (Cloudflare D1)
 */

const fs = require('fs');
const path = require('path');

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

async function importAnggotaAsrama() {
  console.log('═══════════════════════════════════════');
  console.log('  IMPORT ANGGOTA ASRAMA - FIREBASE → D1');
  console.log('═══════════════════════════════════════\n');

  try {
    // Baca file backup
    console.log('📖 Membaca file backup Firebase...');
    const rawData = fs.readFileSync(BACKUP_FILE, 'utf-8');
    const backup = JSON.parse(rawData);
    console.log('✅ File backup berhasil dibaca\n');

    // Hitung santri per asrama
    const dormitoryCounts = {};
    const dormitoryMembers = {};
    
    // Inisialisasi counter untuk semua asrama valid
    VALID_7_DORMS.forEach(dorm => {
      const formattedName = formatAsramaName(dorm);
      dormitoryCounts[formattedName] = 0;
      dormitoryMembers[formattedName] = [];
    });

    // Cari data students di backup
    const studentsPath = backup.students || backup.admin_asrama?.students;
    
    if (!studentsPath) {
      console.error('❌ Tidak menemukan data students di backup!');
      return;
    }

    console.log('🔍 Menghitung santri per asrama...\n');
    
    Object.values(studentsPath).forEach(student => {
      const dorm = student.dormitory || student.asrama;
      if (!dorm) return;

      const formattedDorm = formatAsramaName(dorm);
      
      // Cek apakah ini salah satu 7 asrama utama
      if (isSantri7Asrama(dorm)) {
        if (!dormitoryCounts[formattedDorm]) {
          dormitoryCounts[formattedDorm] = 0;
          dormitoryMembers[formattedDorm] = [];
        }
        
        dormitoryCounts[formattedDorm]++;
        dormitoryMembers[formattedDorm].push({
          id: student.id,
          nama: student.nama,
          kelas: student.kelas,
          tingkat: student.tingkat
        });
      }
    });

    // Tampilkan hasil
    console.log('═══════════════════════════════════════');
    console.log('  HASIL HITUNGAN SANTRI PER ASRAMA');
    console.log('═══════════════════════════════════════\n');

    let totalSantriAsrama = 0;
    const updates = [];

    Object.keys(dormitoryCounts).sort().forEach(asramaName => {
      const count = dormitoryCounts[asramaName];
      totalSantriAsrama += count;
      
      console.log(`🏠 ${asramaName}:`);
      console.log(`   Jumlah Santri: ${count}`);
      
      if (count > 0) {
        console.log(`   Contoh: ${dormitoryMembers[asramaName].slice(0, 3).map(s => s.nama).join(', ')}`);
        
        updates.push({
          name: asramaName.replace('Asrama ', ''),
          currentOccupancy: count,
          members: dormitoryMembers[asramaName]
        });
      }
      
      console.log('');
    });

    console.log(`\n📊 Total Santri 7 Asrama: ${totalSantriAsrama}`);
    console.log('\n═══════════════════════════════════════');
    console.log('  UPDATE KE CLOUDFLARE D1');
    console.log('═══════════════════════════════════════\n');

    // Simpan hasil ke file JSON untuk referensi
    const outputFile = path.join(__dirname, 'anggota-asrama-result.json');
    fs.writeFileSync(outputFile, JSON.stringify({
      timestamp: new Date().toISOString(),
      totalSantri: totalSantriAsrama,
      dormitories: updates
    }, null, 2), 'utf-8');
    
    console.log(`✅ Hasil disimpan ke: ${outputFile}\n`);
    console.log('📝 Instruksi manual update:');
    console.log('   1. Buka Cloudflare Dashboard');
    console.log('   2. Masuk ke Workers & Pages → sipaksa-worker');
    console.log('   3. Buka Wrangler CLI atau Cloudflare D1 Console');
    console.log('   4. Jalankan UPDATE query untuk setiap asrama:');
    console.log('');
    
    updates.forEach(u => {
      console.log(`   UPDATE dormitories SET currentOccupancy = ${u.currentOccupancy} WHERE name = '${u.name}';`);
    });

    console.log('\n═══════════════════════════════════════');
    console.log('  SELESAI!');
    console.log('═══════════════════════════════════════');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  }
}

// Jalankan script
importAnggotaAsrama();
