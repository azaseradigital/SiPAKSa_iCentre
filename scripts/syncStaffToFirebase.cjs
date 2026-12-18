/**
 * syncStaffToFirebase.cjs
 * 
 * Sinkronisasi seluruh pegawai dari Hijrah At-Tauhid API ke:
 * 1. Firebase Realtime Database (`authorizedStaff`)
 * 2. Firebase Firestore (`authorizedStaff`)
 * 3. Menghasilkan file SQL D1 (`scripts/sync_staff_d1.sql`) untuk dieksekusi ke Cloudflare D1.
 * 
 * Memperbarui pegawai yang sudah tidak aktif (status: 'nonaktif').
 */

const https = require('https');
const fs = require('fs');
const { initializeApp, cert } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { getFirestore } = require('firebase-admin/firestore');
const sa = require('../service-account.json');

const HIJRAH_TOKEN = 'hat_live_b775ca3e08bb9629dc486ec29632e528b418fb9bc47627c9168f312e7ee9969e';
const HIJRAH_HOST = 'app.hijrah-attauhid.or.id';

const UNIT_LEMBAGA_MAP = {
  '79e95881-a72f-5a31-8744-abe19e351ec2': 'SDITA',
  '44c7c541-cd67-5bf2-839f-7ddbb8816d6f': 'SDITA', // TK dimasukkan ke SDITA
  'afd3e4fd-5a0a-5f17-a8b5-f504156cc126': 'SMPITA',
  '251c86a8-fc00-5e39-8743-b66ddb089575': 'SMAITA',
  'cac075c5-2238-55af-ae2c-b12a619a07e9': 'MTA'
};

const TEACHER_PREFIX_REGEX = /^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)[\s\u00A0.]+/i;

function stripPrefix(name) {
  if (!name) return '';
  return name.replace(TEACHER_PREFIX_REGEX, '').trim();
}

function normalizeName(s) {
  return String(s || '').toLowerCase()
    .replace(TEACHER_PREFIX_REGEX, '')
    .replace(/[,.]?\s*[a-z]{1,5}\.(pd|kom|md|pdi|ag|si|s|h|sos|t|hum|e|km)\b/gi, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapJabatan(jabatan) {
  const j = String(jabatan || '').toLowerCase().trim();
  if (j.includes('tahfidz') || j.includes('tahfizh')) {
    return { position: 'Guru Tahfizh', role: 'guru_tahfidz' };
  }
  if (j.includes('wali kelas')) {
    return { position: 'Wali Kelas', role: 'wali_kelas' };
  }
  if (j.includes('kepala') && !j.includes('wakil')) {
    return { position: 'Kepala Sekolah', role: 'kepala_sekolah' };
  }
  if (j.includes('wakil kepala')) {
    return { position: 'Kurikulum', role: 'kurikulum' };
  }
  if (j.includes('tata usaha') || j.includes('tu')) {
    return { position: 'TU', role: 'tu' };
  }
  if (j.includes('guru') || j.includes('pengajar')) {
    return { position: 'Guru', role: 'guru' };
  }
  return { position: jabatan || 'Staff', role: 'staff' };
}

function fetchHijrah(path) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: HIJRAH_HOST,
      path,
      headers: {
        'Authorization': 'Bearer ' + HIJRAH_TOKEN,
        'Accept': 'application/json'
      }
    }, res => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => {
        try {
          resolve(JSON.parse(b));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function sqlEscape(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

async function main() {
  console.log('=== [1/5] Mengambil semua pegawai dari Hijrah API ===');
  let allHijrah = [];
  let cursor = null;
  while (true) {
    const p = '/api/v1/pegawai?limit=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
    const res = await fetchHijrah(p);
    allHijrah = allHijrah.concat(res.data || []);
    if (res.pagination && res.pagination.has_more && res.pagination.next_cursor) {
      cursor = res.pagination.next_cursor;
    } else {
      break;
    }
  }
  console.log(`-> Diunduh ${allHijrah.length} pegawai dari Hijrah API.`);

  console.log('=== [2/5] Menginisialisasi Firebase Admin ===');
  const app = initializeApp({
    credential: cert(sa),
    databaseURL: 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app'
  });
  const rtdb = getDatabase(app);
  const firestore = getFirestore(app);

  const rtdbSnap = await rtdb.ref('authorizedStaff').once('value');
  const rtdbStaff = rtdbSnap.val() || {};
  console.log(`-> Ditemukan ${Object.keys(rtdbStaff).length} staf di Firebase RTDB.`);

  // Create lookups
  const rtdbByNip = new Map();
  const rtdbByName = new Map();
  const rtdbByEmail = new Map();

  for (const [id, s] of Object.entries(rtdbStaff)) {
    const staff = { id, ...s };
    if (s.niy) rtdbByNip.set(String(s.niy).trim(), staff);
    const n = normalizeName(s.name);
    if (n) rtdbByName.set(n, staff);
    if (s.email) rtdbByEmail.set(String(s.email).toLowerCase().trim(), staff);
  }

  console.log('=== [3/5] Melakukan Matching & Menentukan Status Pegawai ===');
  const matchedRtdbIds = new Set();
  const rtdbUpdates = {};
  const firestoreBatch = firestore.batch();
  const sqlStatements = [];
  const now = new Date().toISOString();

  // Ensure table column in SQL
  sqlStatements.push("ALTER TABLE authorized_staff ADD COLUMN status TEXT DEFAULT 'aktif';");

  let activeCount = 0;
  let newCount = 0;

  for (const h of allHijrah) {
    const cleanName = stripPrefix(h.nama);
    const norm = normalizeName(h.nama);
    const nip = h.nip ? String(h.nip).trim() : null;
    const unitId = h.unit?.id || '';
    const inst = UNIT_LEMBAGA_MAP[unitId] || 'PONDOK';
    const { position, role } = mapJabatan(h.jabatan);
    const gender = h.jenis_kelamin === 'P' ? 'Akhwat' : 'Ikhwan';
    const status = h.status === 'aktif' ? 'aktif' : 'nonaktif';

    // Matching: 1. NIP, 2. Name exact, 3. Name word overlap
    let match = null;
    if (nip && rtdbByNip.has(nip)) {
      match = rtdbByNip.get(nip);
    } else if (norm && rtdbByName.has(norm)) {
      match = rtdbByName.get(norm);
    } else {
      const normWords = norm.split(' ').filter(w => w.length > 2);
      for (const [rtdbNorm, s] of rtdbByName.entries()) {
        const rtdbWords = rtdbNorm.split(' ').filter(w => w.length > 2);
        const overlap = normWords.filter(w => rtdbWords.includes(w)).length;
        
        if (overlap >= 2) {
          match = s;
          break;
        }
        if (normWords.length === 1 && rtdbWords.includes(normWords[0]) && normWords[0].length >= 4) {
          match = s;
          break;
        }
        if (rtdbWords.length === 1 && normWords.includes(rtdbWords[0]) && rtdbWords[0].length >= 4) {
          match = s;
          break;
        }
        const cleanH = norm.replace(/ss/g, 's').replace(/ll/g, 'l');
        const cleanR = rtdbNorm.replace(/ss/g, 's').replace(/ll/g, 'l');
        if (cleanH === cleanR || (cleanR.length >= 4 && cleanH.includes(cleanR))) {
          match = s;
          break;
        }
      }
    }

    if (match) {
      matchedRtdbIds.add(match.id);
      activeCount++;

      const updatedData = {
        ...match,
        name: cleanName,
        niy: nip || match.niy || '',
        position: position || match.position,
        role: role || match.role,
        institution: inst || match.institution,
        gender: gender || match.gender,
        status: status,
        updatedAt: now
      };

      rtdbUpdates[`authorizedStaff/${match.id}`] = updatedData;

      const fsDocRef = firestore.collection('authorizedStaff').doc(match.id);
      firestoreBatch.set(fsDocRef, updatedData, { merge: true });

      sqlStatements.push(
        `UPDATE authorized_staff SET name = ${sqlEscape(cleanName)}, niy = ${sqlEscape(nip || match.niy)}, position = ${sqlEscape(position || match.position)}, role = ${sqlEscape(role || match.role)}, institution = ${sqlEscape(inst || match.institution)}, gender = ${sqlEscape(gender || match.gender)}, status = ${sqlEscape(status)}, updated_at = ${sqlEscape(now)} WHERE id = ${sqlEscape(match.id)};`
      );
    } else {
      // New staff from Hijrah
      newCount++;
      activeCount++;
      const newId = h.id;
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const email = `${slug || 'pegawai_' + (nip || newId.slice(0, 8))}@ict.id`;

      const newData = {
        name: cleanName,
        email: email,
        niy: nip || '',
        position: position,
        role: role,
        institution: inst,
        dutyLocation: 'Ponpes IC At Tauhid',
        gender: gender,
        status: status,
        source: 'hijrah_api',
        createdAt: now,
        updatedAt: now
      };

      rtdbUpdates[`authorizedStaff/${newId}`] = newData;

      const fsDocRef = firestore.collection('authorizedStaff').doc(newId);
      firestoreBatch.set(fsDocRef, newData, { merge: true });

      sqlStatements.push(
        `INSERT OR REPLACE INTO authorized_staff (id, name, email, niy, position, role, institution, duty_location, gender, status, source, created_at, updated_at) VALUES (${sqlEscape(newId)}, ${sqlEscape(cleanName)}, ${sqlEscape(email)}, ${sqlEscape(nip)}, ${sqlEscape(position)}, ${sqlEscape(role)}, ${sqlEscape(inst)}, 'Ponpes IC At Tauhid', ${sqlEscape(gender)}, ${sqlEscape(status)}, 'hijrah_api', ${sqlEscape(now)}, ${sqlEscape(now)});`
      );
    }
  }

  // Handle staff in SiPAKSa who are NOT in Hijrah (identify inactive / former staff)
  console.log('=== [4/5] Menandai Pegawai Nonaktif di SiPAKSa ===');
  let nonaktifCount = 0;
  const schoolInsts = new Set(['SDITA', 'SMPITA', 'SMAITA', 'MTA']);
  const schoolPositions = ['guru', 'wali kelas', 'kepala sekolah', 'tu', 'guru mupel', 'guru tahfizh', 'guru tahfidz'];

  for (const [id, s] of Object.entries(rtdbStaff)) {
    if (matchedRtdbIds.has(id)) continue;

    const sName = (s.name || '').toLowerCase();
    const isTest = sName.includes('tes') || sName.includes('test');
    const isSchoolStaff = schoolInsts.has(s.institution) || schoolPositions.some(p => (s.position || '').toLowerCase().includes(p));

    if (isTest || isSchoolStaff) {
      nonaktifCount++;
      const nonaktifData = {
        ...s,
        status: 'nonaktif',
        updatedAt: now
      };

      rtdbUpdates[`authorizedStaff/${id}/status`] = 'nonaktif';
      rtdbUpdates[`authorizedStaff/${id}/updatedAt`] = now;

      const fsDocRef = firestore.collection('authorizedStaff').doc(id);
      firestoreBatch.set(fsDocRef, { status: 'nonaktif', updatedAt: now }, { merge: true });

      sqlStatements.push(
        `UPDATE authorized_staff SET status = 'nonaktif', updated_at = ${sqlEscape(now)} WHERE id = ${sqlEscape(id)};`
      );

      console.log(`[NONAKTIF] ${s.name} (${s.position || '-'}) - ${s.institution || '-'}`);
    } else {
      console.log(`[AKTIF PONDOK/YAYASAN] ${s.name} (${s.position || '-'}) - ${s.institution || '-'}`);
      // Mark as aktif
      rtdbUpdates[`authorizedStaff/${id}/status`] = 'aktif';
      rtdbUpdates[`authorizedStaff/${id}/updatedAt`] = now;
      sqlStatements.push(
        `UPDATE authorized_staff SET status = 'aktif', updated_at = ${sqlEscape(now)} WHERE id = ${sqlEscape(id)};`
      );
    }
  }

  console.log('=== [5/5] Menyimpan ke Firebase RTDB & Firestore ===');
  console.log(`-> Total Staf Aktif dari Hijrah: ${activeCount}`);
  console.log(`-> Staf Baru Ditambahkan: ${newCount}`);
  console.log(`-> Staf Nonaktif Diperbarui: ${nonaktifCount}`);

  // Apply to RTDB
  await rtdb.ref().update(rtdbUpdates);
  console.log('-> Berhasil memperbarui Firebase RTDB authorizedStaff!');

  // Apply to Firestore
  await firestoreBatch.commit();
  console.log('-> Berhasil memperbarui Firestore authorizedStaff!');

  // Save SQL migration file for D1
  const sqlContent = sqlStatements.join('\n');
  fs.writeFileSync('scripts/sync_staff_d1.sql', sqlContent, 'utf8');
  console.log(`-> Berhasil menyimpan file SQL D1 (${sqlStatements.length} statements) ke scripts/sync_staff_d1.sql`);

  console.log('\n=== SINKRONISASI PEGAWAI SELESAI DENGAN SUKSES! ===');
  process.exit(0);
}

main().catch(e => {
  console.error('[!] Error sync staff:', e);
  process.exit(1);
});
