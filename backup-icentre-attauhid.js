// BACKUP LENGKAP icentre-attauhid
// Jalankan di browser console saat buka https://icentre-attauhid.web.app (sudah login admin)
// Ketik: backupAll()

// Deteksi Firestore & RTDB instance dari app
var _fs = null;
var _rtdb = null;

// Coba modular SDK (firebase/app yang di-expose via window)
try {
  if (window.firebase && typeof window.firebase.firestore === 'function') {
    _fs = window.firebase.firestore();
  }
  if (window.firebase && typeof window.firebase.database === 'function') {
    _rtdb = window.firebase.database();
  }
} catch(e) {}

// Fallback: cari instance via __firebase_app__ atau nama lain
if (!_fs) {
  var keys = Object.keys(window);
  for (var k = 0; k < keys.length; k++) {
    var v = window[keys[k]];
    if (v && typeof v === 'object' && typeof v.collection === 'function' && typeof v.doc === 'function') {
      _fs = v;
    }
    if (v && typeof v === 'object' && typeof v.ref === 'function' && typeof v.goOnline === 'function') {
      _rtdb = v;
    }
  }
}

console.log('Firestore  :', _fs   ? 'DITEMUKAN' : 'TIDAK DITEMUKAN');
console.log('RTDB       :', _rtdb ? 'DITEMUKAN' : 'TIDAK DITEMUKAN');

// Download file JSON
function downloadJSON(filename, data) {
  var json = JSON.stringify(data, null, 2);
  var blob = new Blob([json], { type: 'application/json' });
  var url  = URL.createObjectURL(blob);
  var a    = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  console.log('  Downloaded: ' + filename + ' (' + (json.length/1024).toFixed(1) + ' KB)');
}

// Backup satu Firestore collection
async function backupFS(collName) {
  if (!_fs) return { collName: collName, count: 0, docs: [], error: 'Firestore tidak tersedia' };
  try {
    var snap = await _fs.collection(collName).get();
    var docs = snap.docs.map(function(d) { return { id: d.id, data: d.data() }; });
    console.log('  [FS] ' + collName + ': ' + docs.length + ' docs');
    return { collName: collName, count: docs.length, docs: docs };
  } catch(err) {
    console.warn('  [FS] ' + collName + ': SKIP - ' + err.message);
    return { collName: collName, count: 0, docs: [], error: err.message };
  }
}

// Backup satu RTDB path
async function backupRTDB(path) {
  if (!_rtdb) return { path: path, data: null, error: 'RTDB tidak tersedia' };
  try {
    var snap = await _rtdb.ref(path).once('value');
    var data = snap.val();
    var count = data ? (typeof data === 'object' ? Object.keys(data).length : 1) : 0;
    console.log('  [RTDB] ' + path + ': ' + count + ' entri');
    return { path: path, data: data };
  } catch(err) {
    console.warn('  [RTDB] ' + path + ': SKIP - ' + err.message);
    return { path: path, data: null, error: err.message };
  }
}

// BACKUP SEMUA
window.backupAll = async function() {
  var dateStr = new Date().toISOString().split('T')[0];
  console.log('\n=== BACKUP icentre-attauhid ' + dateStr + ' ===\n');

  // --- FIRESTORE: daftar collection lengkap sesuai Firebase Console ---
  var fsCols = [
    'absensi',
    'authorizedStaff',
    'card_templates',
    'general_supervisions',
    'internal_memos',
    'jadwal_alokasi',
    'jadwal_guru',
    'jadwal_kelas',
    'jadwal_mapel',
    'jadwal_pengaturan',
    'kegiatan',
    'notifications',
    'pelanggaran',
    'piket_audit_logs',
    'piket_guru',
    'piket_jadwal',
    'piket_lokasi',
    'piket_shift',
    'ppak_absensi_logs',
    'ppak_halaqah_groups',
    'ppak_kehadiran',
    'ppak_nilai',
    'ppak_peserta',
    'ppak_placement',
    'ppak_settings',
    'principal_reports',
    'rab_budgets',
    'schedule_configs',
    'settings',
    'students',
    'subjects',
    'tahfidz_supervisions',
    'users',
    'violationTypes'
  ];

  console.log('[1/2] FIRESTORE (' + fsCols.length + ' collections)...');
  var fsResults = {};
  var totalDocs = 0;
  for (var i = 0; i < fsCols.length; i++) {
    var r = await backupFS(fsCols[i]);
    fsResults[fsCols[i]] = r;
    totalDocs += r.count;
  }

  // Download file master Firestore
  downloadJSON('icentre-attauhid_firestore_' + dateStr + '.json', {
    timestamp: new Date().toISOString(),
    projectId: 'icentre-attauhid',
    totalDocs: totalDocs,
    collections: fsResults
  });

  // Download PPAK terpisah
  downloadJSON('icentre-attauhid_ppak_' + dateStr + '.json', {
    timestamp: new Date().toISOString(),
    collections: {
      ppak_peserta:        fsResults['ppak_peserta'],
      ppak_placement:      fsResults['ppak_placement'],
      ppak_kehadiran:      fsResults['ppak_kehadiran'],
      ppak_absensi_logs:   fsResults['ppak_absensi_logs'],
      ppak_halaqah_groups: fsResults['ppak_halaqah_groups'],
      ppak_nilai:          fsResults['ppak_nilai'],
      ppak_settings:       fsResults['ppak_settings']
    }
  });

  // Download Giat Lapor terpisah
  downloadJSON('icentre-attauhid_giat-lapor_' + dateStr + '.json', {
    timestamp: new Date().toISOString(),
    collections: {
      principal_reports: fsResults['principal_reports'],
      rab_budgets:       fsResults['rab_budgets'],
      internal_memos:    fsResults['internal_memos']
    }
  });

  // Download Jadwal terpisah
  downloadJSON('icentre-attauhid_jadwal_' + dateStr + '.json', {
    timestamp: new Date().toISOString(),
    collections: {
      jadwal_alokasi:    fsResults['jadwal_alokasi'],
      jadwal_guru:       fsResults['jadwal_guru'],
      jadwal_kelas:      fsResults['jadwal_kelas'],
      jadwal_mapel:      fsResults['jadwal_mapel'],
      jadwal_pengaturan: fsResults['jadwal_pengaturan'],
      schedule_configs:  fsResults['schedule_configs'],
      subjects:          fsResults['subjects']
    }
  });

  // --- RTDB ---
  var rtdbPaths = [
    'staffAttendance', 'piketAttendance', 'absensi',
    'users', 'students', 'halaqah', 'muroqobah', 'mootabaah',
    'jadwal', 'kalender', 'kas',
    'asrama', 'faceProfiles', 'admin_users',
    'giatLapor', 'rab', 'ppak',
    'settings', 'slides', 'violationTypes', 'sanksi', 'pedoman',
    'piket', 'jadwalPiket', 'bankSoal', 'ujian',
    'ijazah', 'raport', 'notifications', 'kegiatan'
  ];

  console.log('\n[2/2] REALTIME DATABASE (' + rtdbPaths.length + ' paths)...');
  var rtdbResults = {};
  for (var j = 0; j < rtdbPaths.length; j++) {
    var rr = await backupRTDB(rtdbPaths[j]);
    rtdbResults[rtdbPaths[j]] = rr;
  }

  downloadJSON('icentre-attauhid_rtdb_' + dateStr + '.json', {
    timestamp: new Date().toISOString(),
    projectId: 'icentre-attauhid',
    paths: rtdbResults
  });

  // Summary
  console.log('\n=== SELESAI ===');
  console.log('Firestore : ' + totalDocs + ' docs dari ' + fsCols.length + ' collections');
  console.log('RTDB      : ' + rtdbPaths.length + ' paths');
  console.log('\nFile ter-download (cek folder Downloads):');
  console.log('  icentre-attauhid_firestore_'  + dateStr + '.json  <- semua Firestore');
  console.log('  icentre-attauhid_ppak_'       + dateStr + '.json  <- PPAK saja');
  console.log('  icentre-attauhid_giat-lapor_' + dateStr + '.json  <- Giat Lapor saja');
  console.log('  icentre-attauhid_jadwal_'     + dateStr + '.json  <- Jadwal & Mapel');
  console.log('  icentre-attauhid_rtdb_'       + dateStr + '.json  <- RTDB');
};

console.log('\nScript siap. Ketik: backupAll()');
