const fs = require('fs');
const path = require('path');

// Helper to escape SQL string
function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'string') {
    return "'" + val.replace(/'/g, "''") + "'";
  }
  if (typeof val === 'object') {
    return "'" + JSON.stringify(val).replace(/'/g, "''") + "'";
  }
  return val;
}

// Helper to safely stringify JSON arrays/objects
function toJsonStr(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'string') return "'" + val.replace(/'/g, "''") + "'";
  return "'" + JSON.stringify(val).replace(/'/g, "''") + "'";
}

// Helper to ensure numeric
function toNum(val, def = 'NULL') {
  if (val === null || val === undefined || val === '') return def;
  const n = Number(val);
  return isNaN(n) ? def : n;
}

function generateSQL() {
  console.log('Membaca file __RTDB_FULL_EXPORT__.json (sekitar 86MB)...');
  const backupPath = path.join(__dirname, '../../rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json');
  
  if (!fs.existsSync(backupPath)) {
    console.error('File backup tidak ditemukan:', backupPath);
    process.exit(1);
  }

  const rtdb = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

  // 1. BANK SOAL QURAN
  console.log('\n--- Memproses bank_soal_quran ---');
  const bankSoal = rtdb.bank_soal_quran || {};
  let bankSoalSql = '-- Auto-generated INSERT for bank_soal_quran\n';
  let bsCount = 0;

  for (const [id, row] of Object.entries(bankSoal)) {
    bankSoalSql += `INSERT OR IGNORE INTO bank_soal_quran (id, juz, surah, nomor_surah, nomor_ayat, halaman, teks_ayat, potongan_tengah, level, created_at) VALUES (` +
      `${esc(id)}, ` +
      `${toNum(row.juz, 0)}, ` +
      `${esc(row.surah)}, ` +
      `${toNum(row.nomor_surah, 0)}, ` +
      `${toNum(row.nomor_ayat, 0)}, ` +
      `${toNum(row.halaman, 0)}, ` +
      `${esc(row.teks_ayat)}, ` +
      `${esc(row.potongan_tengah)}, ` +
      `${esc(row.level || 'sedang')}, ` +
      `${esc(row.createdAt || row.created_at || new Date().toISOString())}` +
    `);\n`;
    bsCount++;
  }

  const outBs = path.join(__dirname, 'insert-bank-soal.sql');
  fs.writeFileSync(outBs, bankSoalSql);
  console.log(`Berhasil generate ${bsCount} baris bank_soal_quran ke ${outBs}`);


  // 2. SESI UJIAN
  console.log('\n--- Memproses sesi_ujian ---');
  const sesiUjian = rtdb.sesi_ujian || {};
  let suCount = 0;
  let fileIndex = 1;
  let sesiSql = '-- Auto-generated INSERT for sesi_ujian\n';

  for (const [id, row] of Object.entries(sesiUjian)) {
    // Normalisasi status
    let status = row.status || 'aktif';
    if (!['aktif', 'selesai', 'dibatalkan'].includes(status)) {
      status = 'aktif';
    }

    let deleted = row.deleted ? 1 : 0;

    // Build query
    sesiSql += `INSERT OR IGNORE INTO sesi_ujian (
      id, santri_id, santri_name, kelas, tingkat, juz, tipe_ujian, marhalah, paket,
      generated_at, locked_at, selesai_at, durasi_detik, status,
      total_skor, nilai_hafalan, nilai_tajwid, rata_rata, keterangan,
      examiner_name, penguji, soal_json, tajwid_json, audit_log_json,
      surah_names_json, materi_display, catatan, deleted, deleted_at,
      deleted_by, restored_at, restored_by, progress_errors_json,
      progress_question_index, progress_timer, progress_saved_at, created_at, updated_at
    ) VALUES (` +
      `${esc(id)}, ` +
      `${esc(row.santri_id || row.santriId)}, ` +
      `${esc(row.santri_name || row.santriName || 'Unknown')}, ` +
      `${esc(row.kelas)}, ` +
      `${esc(row.tingkat)}, ` +
      `${toNum(row.juz, 0)}, ` +
      `${esc(row.tipe_ujian || row.tipeUjian)}, ` +
      `${esc(row.marhalah)}, ` +
      `${toNum(row.paket, 1)}, ` +
      `${esc(row.generated_at || row.generatedAt || new Date().toISOString())}, ` +
      `${esc(row.locked_at || row.lockedAt || new Date().toISOString())}, ` +
      `${esc(row.selesai_at || row.selesaiAt)}, ` +
      `${toNum(row.durasi_detik || row.durasiDetik)}, ` +
      `${esc(status)}, ` +
      `${toNum(row.total_skor || row.totalSkor)}, ` +
      `${toNum(row.nilai_hafalan || row.nilaiHafalan)}, ` +
      `${toNum(row.nilai_tajwid || row.nilaiTajwid)}, ` +
      `${toNum(row.rata_rata || row.rataRata)}, ` +
      `${esc(row.keterangan)}, ` +
      `${esc(row.examiner_name || row.examinerName)}, ` +
      `${esc(row.penguji)}, ` +
      `${toJsonStr(row.soal || row.soal_json || [])}, ` +
      `${toJsonStr(row.tajwid || row.tajwid_json)}, ` +
      `${toJsonStr(row.audit_log || row.audit_log_json)}, ` +
      `${toJsonStr(row.surah_names || row.surahNames || row.surah_names_json)}, ` +
      `${esc(row.materi_display || row.materiDisplay)}, ` +
      `${esc(row.catatan)}, ` +
      `${deleted}, ` +
      `${esc(row.deleted_at || row.deletedAt)}, ` +
      `${esc(row.deleted_by || row.deletedBy)}, ` +
      `${esc(row.restored_at || row.restoredAt)}, ` +
      `${esc(row.restored_by || row.restoredBy)}, ` +
      `${toJsonStr(row.progress_errors || row.progressErrors)}, ` +
      `${toNum(row.progress_question_index || row.progressQuestionIndex)}, ` +
      `${toNum(row.progress_timer || row.progressTimer)}, ` +
      `${esc(row.progress_saved_at || row.progressSavedAt)}, ` +
      `${esc(row.created_at || row.createdAt || row.generated_at || new Date().toISOString())}, ` +
      `${esc(row.updated_at || row.updatedAt || row.generated_at || new Date().toISOString())}` +
    `);\n`;
    suCount++;

    if (suCount % 200 === 0) {
      const outSesi = path.join(__dirname, `insert-sesi-ujian-${fileIndex}.sql`);
      fs.writeFileSync(outSesi, sesiSql);
      console.log(`Berhasil generate 200 baris ke ${outSesi}`);
      fileIndex++;
      sesiSql = '-- Auto-generated INSERT for sesi_ujian\n';
    }
  }

  // Sisa baris yang belum tersimpan
  if (suCount % 200 !== 0) {
    const outSesi = path.join(__dirname, `insert-sesi-ujian-${fileIndex}.sql`);
    fs.writeFileSync(outSesi, sesiSql);
    console.log(`Berhasil generate sisa ${suCount % 200} baris ke ${outSesi}`);
  }
  
  console.log(`Selesai. Total sesi_ujian = ${suCount}`);
}

generateSQL();
