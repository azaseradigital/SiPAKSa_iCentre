const fs = require('fs');
const path = require('path');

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

function toJsonStr(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'string') return "'" + val.replace(/'/g, "''") + "'";
  return "'" + JSON.stringify(val).replace(/'/g, "''") + "'";
}

function toNum(val, def = 'NULL') {
  if (val === null || val === undefined || val === '') return def;
  const n = Number(val);
  return isNaN(n) ? def : n;
}

function sanitizeSoal(soalList) {
  if (!Array.isArray(soalList)) return [];
  return soalList.map(q => {
    if (!q || typeof q !== 'object') return q;
    const clean = { ...q };
    if (typeof clean.jawaban_ref === 'string' && clean.jawaban_ref.length > 2000) {
      clean.jawaban_ref = clean.jawaban_ref.substring(0, 2000) + '... [dipersingkat]';
    }
    if (typeof clean.full_page_text === 'string' && clean.full_page_text.length > 2000) {
      clean.full_page_text = clean.full_page_text.substring(0, 2000) + '... [dipersingkat]';
    }
    return clean;
  });
}

function run() {
  const backupPath = path.resolve(__dirname, '../../rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json');
  const existingIdsPath = path.resolve(__dirname, '../existing_ids_clean.json');
  
  const existingIds = new Set(JSON.parse(fs.readFileSync(existingIdsPath, 'utf8')));
  console.log(`Loaded ${existingIds.size} existing sesi_ujian IDs to skip.`);

  const rtdb = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const sesiUjian = rtdb.sesi_ujian || {};

  const outDir = path.resolve(__dirname, 'sesi_sql');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const BATCH_SIZE = 150;
  let fileIndex = 1;
  let batchCount = 0;
  let totalRemaining = 0;
  let currentSql = '';

  for (const [id, row] of Object.entries(sesiUjian)) {
    if (existingIds.has(id)) continue;
    totalRemaining++;

    let status = row.status || 'aktif';
    if (!['aktif', 'selesai', 'dibatalkan'].includes(status)) {
      status = 'aktif';
    }
    let deleted = row.deleted ? 1 : 0;
    const cleanSoal = sanitizeSoal(row.soal || row.soal_json || []);

    currentSql += `INSERT OR REPLACE INTO sesi_ujian (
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
      `${toJsonStr(cleanSoal)}, ` +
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

    batchCount++;
    if (batchCount % BATCH_SIZE === 0) {
      const filePath = path.join(outDir, `sesi_batch_${fileIndex}.sql`);
      fs.writeFileSync(filePath, currentSql, 'utf8');
      fileIndex++;
      currentSql = '';
    }
  }

  if (currentSql.length > 0) {
    const filePath = path.join(outDir, `sesi_batch_${fileIndex}.sql`);
    fs.writeFileSync(filePath, currentSql, 'utf8');
    fileIndex++;
  }

  console.log(`Generated ${fileIndex - 1} SQL batch files for ${totalRemaining} remaining sesi_ujian.`);
}

run();
