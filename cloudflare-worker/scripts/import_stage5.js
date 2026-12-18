const fs = require('fs');
const path = require('path');

const dumpPath = path.resolve(__dirname, '../../rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json');
console.log('Reading RTDB export from:', dumpPath);
const data = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));

function escapeSql(str) {
  if (str === null || str === undefined) return 'NULL';
  if (typeof str === 'number' || typeof str === 'boolean') return str ? 1 : 0;
  return "'" + String(str).replace(/'/g, "''") + "'";
}

function escapeNum(val) {
  if (val === null || val === undefined || isNaN(val)) return 'NULL';
  return Number(val);
}

// 1. ACADEMIC CALENDAR EVENTS
const calendarEvents = data.academic_calendar_events || {};
const calSqlLines = [];
for (const [id, item] of Object.entries(calendarEvents)) {
  const title = item.title || item.name || '';
  const cat = item.cat || item.category || 'kegiatan';
  const startDate = item.startDate || item.start || '';
  const endDate = item.endDate || item.end || startDate;
  const desc = item.desc || item.keterangan || '';
  const lembaga = item.lembaga || 'all';
  const tp = item.tp || item.academic_year || '2026/2027';
  const abbr = item.abbr || '';
  const rawJson = JSON.stringify(item);

  calSqlLines.push(
    `INSERT OR REPLACE INTO academic_calendar_events (id, title, cat, start_date, end_date, description, lembaga, tp, abbr, raw_json) VALUES (${escapeSql(id)}, ${escapeSql(title)}, ${escapeSql(cat)}, ${escapeSql(startDate)}, ${escapeSql(endDate)}, ${escapeSql(desc)}, ${escapeSql(lembaga)}, ${escapeSql(tp)}, ${escapeSql(abbr)}, ${escapeSql(rawJson)});`
  );
}

// 2. RAPORT SETTINGS
const raportSettings = data.raport_settings || {};
const settingsSqlLines = [];
for (const [lembaga, item] of Object.entries(raportSettings)) {
  const rawJson = JSON.stringify(item);
  settingsSqlLines.push(
    `INSERT OR REPLACE INTO raport_settings (lembaga, nama_sekolah, nama_sekolah_kop, alamat_sekolah, kepala_sekolah, niy_kepala_sekolah, tahun_ajaran_aktif, semester_aktif, periode_ujian_aktif, tanggal_raport_default, tempat_raport_default, catatan_umum_raport, raw_json) VALUES (${escapeSql(lembaga)}, ${escapeSql(item.nama_sekolah)}, ${escapeSql(item.nama_sekolah_kop)}, ${escapeSql(item.alamat_sekolah)}, ${escapeSql(item.kepala_sekolah)}, ${escapeSql(item.niy_kepala_sekolah)}, ${escapeSql(item.tahun_ajaran_aktif)}, ${escapeSql(item.semester_aktif)}, ${escapeSql(item.periode_ujian_aktif)}, ${escapeSql(item.tanggal_raport_default)}, ${escapeSql(item.tempat_raport_default)}, ${escapeSql(item.catatan_umum_raport)}, ${escapeSql(rawJson)});`
  );
}

// 3. KURIKULUM RAPORT
const kurikulum = data.kurikulum_raport || {};
const kurikulumSqlLines = [];
for (const [id, item] of Object.entries(kurikulum)) {
  const detailJson = JSON.stringify(item.kurikulum_detail || {});
  const rawJson = JSON.stringify(item);
  kurikulumSqlLines.push(
    `INSERT OR REPLACE INTO kurikulum_raport (id, lembaga, kelas, periode, tipe_target, bulan_ke, durasi_hari, hari_aktif, kurikulum_detail_json, raw_json, created_at) VALUES (${escapeSql(id)}, ${escapeSql(item.lembaga)}, ${escapeSql(item.kelas)}, ${escapeSql(item.periode)}, ${escapeSql(item.tipe_target)}, ${escapeNum(item.bulan_ke)}, ${escapeNum(item.durasi_hari)}, ${escapeNum(item.hari_aktif)}, ${escapeSql(detailJson)}, ${escapeSql(rawJson)}, ${escapeSql(item.created_at)});`
  );
}

// 4. RAPORT DATA
const raportData = data.raport_data || {};
const raportSqlLines = [];
for (const [key, subObj] of Object.entries(raportData)) {
  for (const [subKey, item] of Object.entries(subObj)) {
    const studentId = item.student_id || key.split('_')[0];
    const examType = item.exam_type || 'PTS 1';
    const semester = item.semester || '1';
    const tahunAjaran = item.tahun_ajaran || '2026/2027';
    const rawJson = JSON.stringify(item);
    const fullId = `${key}_${subKey}`;

    raportSqlLines.push(
      `INSERT OR REPLACE INTO raport_data (id, student_id, exam_type, semester, tahun_ajaran, catatan_makhraj, catatan_shifatul, catatan_tajwid, catatan_pembimbing, catatan_ghunnah, catatan_mad, catatan_waqaf, makhraj_huruf, shifatul_huruf, ghunnah_huruf, mad_huruf, waqaf_huruf, sakit, izin, alpa, capaian_target_pts, capaian_target_sekolah_pts, keterangan_pts, keterangan_sekolah_pts, etika, kesungguhan, peringkat, tanggal_raport, tempat_raport, raw_json, created_at, updated_at) VALUES (${escapeSql(fullId)}, ${escapeSql(studentId)}, ${escapeSql(examType)}, ${escapeSql(semester)}, ${escapeSql(tahunAjaran)}, ${escapeSql(item.catatan_makhraj)}, ${escapeSql(item.catatan_shifatul)}, ${escapeSql(item.catatan_tajwid)}, ${escapeSql(item.catatan_pembimbing)}, ${escapeSql(item.catatan_ghunnah)}, ${escapeSql(item.catatan_mad)}, ${escapeSql(item.catatan_waqaf)}, ${escapeNum(item.makhraj_huruf)}, ${escapeNum(item.shifatul_huruf)}, ${escapeNum(item.ghunnah_huruf)}, ${escapeNum(item.mad_huruf)}, ${escapeNum(item.waqaf_huruf)}, ${escapeNum(item.sakit) || 0}, ${escapeNum(item.izin) || 0}, ${escapeNum(item.alpa) || 0}, ${escapeNum(item.capaian_target_pts)}, ${escapeNum(item.capaian_target_sekolah_pts)}, ${escapeSql(item.keterangan_pts)}, ${escapeSql(item.keterangan_sekolah_pts)}, ${escapeSql(item.etika)}, ${escapeSql(item.kesungguhan)}, ${escapeSql(item.peringkat)}, ${escapeSql(item.tanggal_raport)}, ${escapeSql(item.tempat_raport)}, ${escapeSql(rawJson)}, ${escapeSql(item.created_at)}, ${escapeSql(item.updated_at)});`
    );
  }
}

const outDir = path.resolve(__dirname, 'stage5_sql');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'academic_calendar.sql'), calSqlLines.join('\n'), 'utf8');
fs.writeFileSync(path.join(outDir, 'raport_settings.sql'), settingsSqlLines.join('\n'), 'utf8');
fs.writeFileSync(path.join(outDir, 'kurikulum_raport.sql'), kurikulumSqlLines.join('\n'), 'utf8');

// Chunk raport data into batches of ~250
const CHUNK_SIZE = 250;
let fileIdx = 0;
for (let i = 0; i < raportSqlLines.length; i += CHUNK_SIZE) {
  const chunk = raportSqlLines.slice(i, i + CHUNK_SIZE);
  fs.writeFileSync(path.join(outDir, `raport_data_part${fileIdx++}.sql`), chunk.join('\n'), 'utf8');
}

console.log(`Generated:
- academic_calendar: ${calSqlLines.length}
- raport_settings: ${settingsSqlLines.length}
- kurikulum_raport: ${kurikulumSqlLines.length}
- raport_data: ${raportSqlLines.length} (in ${fileIdx} files)
`);
