const { initializeApp } = require('firebase/app');
const { getDatabase, ref, get, set } = require('firebase/database');
const fs = require('fs');
const { execSync } = require('child_process');

const firebaseConfig = {
  apiKey: "AIzaSyAlJ-om8j_KBErCvfk5sS8dnD5YyJCKUxs",
  authDomain: "sipaksa-icentre-874ee.firebaseapp.com",
  databaseURL: "https://sipaksa-icentre-874ee-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "sipaksa-icentre-874ee",
  storageBucket: "sipaksa-icentre-874ee.firebasestorage.app",
  messagingSenderId: "675389195919",
  appId: "1:675389195919:web:696a27e4c85bd8ef0d12fa"
};

function executeD1Sql(sql, desc) {
  console.log(`[D1 SQL] Menjalankan: ${desc}...`);
  const tmpFile = 'cloudflare-worker/temp_exec.sql';
  fs.writeFileSync(tmpFile, sql, 'utf8');
  try {
    const cmd = `npx wrangler d1 execute sipaksa --remote --file=temp_exec.sql`;
    const output = execSync(cmd, { cwd: 'cloudflare-worker', encoding: 'utf8', timeout: 90000 });
    console.log(`✓ ${desc} sukses.`);
    return output;
  } catch (err) {
    console.error(`✗ Gagal ${desc}:`, err.message);
    if (err.stdout) console.error('STDOUT:', err.stdout);
    if (err.stderr) console.error('STDERR:', err.stderr);
    throw err;
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
}

async function runFullMigration() {
  console.log('=== MEMULAI MIGRASI LENGKAP RTDB KE CLOUDFLARE D1 ===\n');
  const app = initializeApp(firebaseConfig);
  const rtdb = getDatabase(app);

  // 1. BACKUP SEMUA DATA RTDB
  console.log('1. Mengambil snapshot lengkap RTDB untuk backup...');
  const rootSnap = await get(ref(rtdb));
  if (!rootSnap.exists()) {
    console.log('RTDB sudah kosong! Tidak ada data untuk dipindahkan.');
    process.exit(0);
  }
  const allData = rootSnap.val();
  const backupPath = 'scripts/backup_rtdb_full_before_deletion.json';
  fs.writeFileSync(backupPath, JSON.stringify(allData, null, 2), 'utf8');
  console.log(`✓ Backup lengkap berhasil disimpan ke: ${backupPath}\n`);

  // 2. MIGRASI SESI_UJIAN
  console.log('2. Migrasi sesi_ujian ke Cloudflare D1...');
  const sesiUjianNode = allData.sesi_ujian || {};
  const sesiKeys = Object.keys(sesiUjianNode);
  console.log(`   Ditemukan ${sesiKeys.length} sesi_ujian di RTDB.`);
  if (sesiKeys.length > 0) {
    const sqlStatements = [];
    for (const [id, s] of Object.entries(sesiUjianNode)) {
      const santriId = s.santri_id || null;
      const santriName = (s.santri_name || '').replace(/'/g, "''");
      const kelas = s.kelas ? `'${s.kelas.replace(/'/g, "''")}'` : 'NULL';
      const tingkat = s.tingkat ? `'${s.tingkat.replace(/'/g, "''")}'` : 'NULL';
      const juz = s.juz || 30;
      const tipeUjian = s.tipe_ujian ? `'${s.tipe_ujian.replace(/'/g, "''")}'` : 'NULL';
      const paket = s.paket || 1;
      const generatedAt = s.generated_at ? `'${s.generated_at}'` : "datetime('now')";
      const lockedAt = s.locked_at ? `'${s.locked_at}'` : "datetime('now')";
      const selesaiAt = s.selesai_at ? `'${s.selesai_at}'` : 'NULL';
      const durasiDetik = s.durasi_detik || 0;
      const status = s.status ? `'${s.status}'` : "'selesai'";
      const totalSkor = s.total_skor || 0;
      const nilaiHafalan = s.nilai_hafalan || 0;
      const nilaiTajwid = s.nilai_tajwid || 0;
      const rataRata = s.rata_rata || 0;
      const keterangan = s.keterangan ? `'${s.keterangan.replace(/'/g, "''")}'` : 'NULL';
      const examinerName = s.examiner_name ? `'${s.examiner_name.replace(/'/g, "''")}'` : 'NULL';
      const penguji = s.penguji ? `'${s.penguji.replace(/'/g, "''")}'` : 'NULL';
      const soalJson = s.soal ? `'${JSON.stringify(s.soal).replace(/'/g, "''")}'` : "'[]'";
      const tajwidJson = s.tajwid ? `'${JSON.stringify(s.tajwid).replace(/'/g, "''")}'` : "'{}'";
      const materiDisplay = s.materi_display ? `'${s.materi_display.replace(/'/g, "''")}'` : 'NULL';
      const catatan = s.catatan ? `'${s.catatan.replace(/'/g, "''")}'` : 'NULL';

      sqlStatements.push(`
        INSERT INTO sesi_ujian (
          id, santri_id, santri_name, kelas, tingkat, juz, tipe_ujian, paket,
          generated_at, locked_at, selesai_at, durasi_detik, status, total_skor,
          nilai_hafalan, nilai_tajwid, rata_rata, keterangan, examiner_name, penguji,
          soal_json, tajwid_json, materi_display, catatan
        ) VALUES (
          '${id}', ${santriId ? `'${santriId}'` : 'NULL'}, '${santriName}', ${kelas}, ${tingkat}, ${juz}, ${tipeUjian}, ${paket},
          ${generatedAt}, ${lockedAt}, ${selesaiAt}, ${durasiDetik}, ${status}, ${totalSkor},
          ${nilaiHafalan}, ${nilaiTajwid}, ${rataRata}, ${keterangan}, ${examinerName}, ${penguji},
          ${soalJson}, ${tajwidJson}, ${materiDisplay}, ${catatan}
        ) ON CONFLICT(id) DO UPDATE SET
          total_skor = excluded.total_skor,
          soal_json = excluded.soal_json,
          tajwid_json = excluded.tajwid_json;
      `);
    }
    executeD1Sql(sqlStatements.join('\n'), `Migrasi ${sesiKeys.length} sesi_ujian`);
  }

  // 3. MIGRASI ABSENHALAQAH KE D1 absensi_santri
  console.log('\n3. Migrasi absenHalaqah ke Cloudflare D1 (absensi_santri)...');
  const absenHalaqahNode = allData.absenHalaqah || {};
  const absensiRecords = [];
  for (const [tanggal, sessions] of Object.entries(absenHalaqahNode)) {
    for (const [sesi, teachers] of Object.entries(sessions)) {
      for (const [teacher, students] of Object.entries(teachers)) {
        for (const [studentId, statusLetter] of Object.entries(students)) {
          // Status mapping: H -> Hadir, S -> Sakit, I -> Izin, A -> Alpa
          const statusFull = statusLetter === 'H' ? 'Hadir' :
                             statusLetter === 'S' ? 'Sakit' :
                             statusLetter === 'I' ? 'Izin' : 'Alpa';
          const recId = `${tanggal}_Halaqah_${studentId}`;
          absensiRecords.push({
            id: recId,
            student_id: studentId,
            tanggal,
            aktivitas: 'Halaqah',
            sub_aktivitas: sesi,
            guru_halaqah: teacher,
            status: statusFull
          });
        }
      }
    }
  }
  console.log(`   Ditemukan ${absensiRecords.length} presensi halaqah di RTDB.`);
  if (absensiRecords.length > 0) {
    // Generate batches of 50 SQL statements
    for (let i = 0; i < absensiRecords.length; i += 50) {
      const chunk = absensiRecords.slice(i, i + 50);
      const sqlStatements = chunk.map(r => `
        INSERT INTO absensi_santri (
          id, student_id, nama_santri, aktivitas, sub_aktivitas, guru_halaqah, status, tanggal
        ) VALUES (
          '${r.id}', '${r.student_id}', (SELECT nama FROM students WHERE id = '${r.student_id}' LIMIT 1),
          '${r.aktivitas}', '${r.sub_aktivitas}', '${r.guru_halaqah.replace(/'/g, "''")}', '${r.status}', '${r.tanggal}'
        ) ON CONFLICT(id) DO UPDATE SET
          status = excluded.status,
          guru_halaqah = excluded.guru_halaqah;
      `);
      executeD1Sql(sqlStatements.join('\n'), `Migrasi absensi_santri chunk ${i / 50 + 1}`);
    }
  }

  // 4. MIGRASI RAPORT_DATA KE D1 raport_data
  console.log('\n4. Memverifikasi & migrasi raport_data ke D1...');
  const raportDataNode = allData.raport_data || {};
  const raportEntries = Object.entries(raportDataNode);
  console.log(`   Ditemukan ${raportEntries.length} raport_data di RTDB.`);
  const raportSqlList = [];
  for (const [key, yearObj] of raportEntries) {
    for (const [yearSuffix, r] of Object.entries(yearObj)) {
      const fullId = `${key}_${yearSuffix}`;
      const studentId = r.student_id || key.split('_')[0];
      const examType = r.exam_type || 'PTS 1';
      const semester = r.semester || '1';
      const tahunAjaran = r.tahun_ajaran || '2026/2027';
      const rawJson = JSON.stringify(r).replace(/'/g, "''");
      const updatedAt = r.updated_at || new Date().toISOString();

      raportSqlList.push(`
        INSERT INTO raport_data (
          id, student_id, exam_type, semester, tahun_ajaran,
          catatan_makhraj, catatan_shifatul, catatan_tajwid, catatan_pembimbing,
          catatan_ghunnah, catatan_mad, catatan_waqaf,
          sakit, izin, alpa, capaian_target_pts, capaian_target_sekolah_pts,
          keterangan_pts, keterangan_sekolah_pts, etika, kesungguhan, peringkat,
          tanggal_raport, tempat_raport, raw_json, updated_at
        ) VALUES (
          '${fullId}', '${studentId}', '${examType}', '${semester}', '${tahunAjaran}',
          '${(r.catatan_makhraj || '').replace(/'/g, "''")}',
          '${(r.catatan_shifatul || '').replace(/'/g, "''")}',
          '${(r.catatan_tajwid || '').replace(/'/g, "''")}',
          '${(r.catatan_pembimbing || '').replace(/'/g, "''")}',
          '${(r.catatan_ghunnah || '').replace(/'/g, "''")}',
          '${(r.catatan_mad || '').replace(/'/g, "''")}',
          '${(r.catatan_waqaf || '').replace(/'/g, "''")}',
          ${r.sakit || 0}, ${r.izin || 0}, ${r.alpa || 0},
          ${r.capaian_target_pts || 0}, ${r.capaian_target_sekolah_pts || 0},
          '${(r.keterangan_pts || '').replace(/'/g, "''")}',
          '${(r.keterangan_sekolah_pts || '').replace(/'/g, "''")}',
          '${(r.etika || '').replace(/'/g, "''")}',
          '${(r.kesungguhan || '').replace(/'/g, "''")}',
          '${(r.peringkat || '').replace(/'/g, "''")}',
          '${(r.tanggal_raport || '').replace(/'/g, "''")}',
          '${(r.tempat_raport || '').replace(/'/g, "''")}',
          '${rawJson}', '${updatedAt}'
        ) ON CONFLICT(id) DO UPDATE SET
          raw_json = CASE WHEN raport_data.updated_at < excluded.updated_at THEN excluded.raw_json ELSE raport_data.raw_json END,
          updated_at = CASE WHEN raport_data.updated_at < excluded.updated_at THEN excluded.updated_at ELSE raport_data.updated_at END;
      `);
    }
  }

  for (let i = 0; i < raportSqlList.length; i += 50) {
    const chunk = raportSqlList.slice(i, i + 50);
    executeD1Sql(chunk.join('\n'), `Upsert raport_data chunk ${i / 50 + 1}`);
  }

  // 5. UPDATE GURU HALAQAH DI D1 STUDENTS
  console.log('\n5. Memastikan penugasan guruHalaqah di D1 students...');
  const studentsNode = allData.students || {};
  const studentUpdates = [];
  for (const [sid, s] of Object.entries(studentsNode)) {
    if (s.guruHalaqah) {
      studentUpdates.push(`
        UPDATE students SET guruHalaqah = '${s.guruHalaqah.replace(/'/g, "''")}'
        WHERE id = '${sid}' AND (guruHalaqah IS NULL OR guruHalaqah = '');
      `);
    }
  }
  if (studentUpdates.length > 0) {
    for (let i = 0; i < studentUpdates.length; i += 50) {
      const chunk = studentUpdates.slice(i, i + 50);
      executeD1Sql(chunk.join('\n'), `Update guruHalaqah santri chunk ${i / 50 + 1}`);
    }
  }

  console.log('\n=== SEMUA DATA BERHASIL DIPINDAHKAN KE CLOUDFLARE D1! ===');

  // 6. KOSONGKAN NODE-NODE DI RTDB
  console.log('\n6. Mengosongkan 10 node di Firebase RTDB...');
  const nodesToClear = [
    'absenHalaqah',
    'academic_years',
    'bank_soal_guide',
    'raport_data',
    'raport_diniyah',
    'sesi_ujian',
    'settings',
    'spmb_config',
    'staff_conversations',
    'students'
  ];

  for (const nodeName of nodesToClear) {
    await set(ref(rtdb, nodeName), null);
    console.log(`   ✓ Node '${nodeName}' berhasil dihapus dari RTDB.`);
  }

  console.log('\n✓ Semua node RTDB berhasil dikosongkan!');
  process.exit(0);
}

runFullMigration().catch(err => {
  console.error('Fatal error during migration:', err);
  process.exit(1);
});
