/**
 * syncHijrahStaff.cjs
 * 
 * Script Sinkronisasi Pegawai / Staf dari Hijrah API ke Cloudflare D1 Database (sipaksa)
 * dan Memperbarui Pegawai yang Sudah Tidak Aktif.
 */

const https = require('https');
const { execSync } = require('child_process');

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

function fetchD1Staff() {
  return new Promise((resolve, reject) => {
    https.get('https://sipaksa.azaseradigital.workers.dev/api/staff', res => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => {
        try {
          resolve(JSON.parse(b));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function sqlEscape(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

async function run() {
  console.log('=== [1/4] Mengambil semua pegawai dari Hijrah API ===');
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
  console.log(`-> Berhasil mengambil ${allHijrah.length} pegawai dari Hijrah API.`);

  console.log('=== [2/4] Mengambil data authorized_staff dari SiPAKSa D1 ===');
  const d1Res = await fetchD1Staff();
  const d1Staff = d1Res.data || [];
  console.log(`-> Ditemukan ${d1Staff.length} staf di database D1.`);

  // Create lookups for D1 staff
  const d1ByNip = new Map();
  const d1ByName = new Map();
  const d1ByEmail = new Map();

  d1Staff.forEach(s => {
    if (s.niy) d1ByNip.set(String(s.niy).trim(), s);
    const n = normalizeName(s.name);
    if (n) d1ByName.set(n, s);
    if (s.email) d1ByEmail.set(String(s.email).toLowerCase().trim(), s);
  });

  const matchedD1Ids = new Set();
  const updates = [];
  const inserts = [];

  console.log('=== [3/4] Pencocokan & Pembuatan Query Update/Insert ===');
  for (const h of allHijrah) {
    const cleanName = stripPrefix(h.nama);
    const norm = normalizeName(h.nama);
    const nip = h.nip ? String(h.nip).trim() : null;
    const unitId = h.unit?.id || '';
    const inst = UNIT_LEMBAGA_MAP[unitId] || 'PONDOK';
    const { position, role } = mapJabatan(h.jabatan);
    const gender = h.jenis_kelamin === 'P' ? 'Akhwat' : 'Ikhwan';
    const status = h.status === 'aktif' ? 'aktif' : 'nonaktif';

    // Matching: 1. NIP, 2. Name, 3. Name word overlap
    let match = null;
    if (nip && d1ByNip.has(nip)) {
      match = d1ByNip.get(nip);
    } else if (norm && d1ByName.has(norm)) {
      match = d1ByName.get(norm);
    } else {
      // Fuzzy match name
      const normWords = norm.split(' ').filter(w => w.length > 2);
      for (const [d1Norm, s] of d1ByName.entries()) {
        const d1Words = d1Norm.split(' ').filter(w => w.length > 2);
        const overlap = normWords.filter(w => d1Words.includes(w)).length;
        if (overlap >= 2 || (normWords.length === 1 && d1Words.includes(normWords[0]) && normWords[0].length >= 4)) {
          match = s;
          break;
        }
      }
    }

    const now = new Date().toISOString();

    if (match) {
      matchedD1Ids.add(match.id);
      // Update existing
      updates.push({
        id: match.id,
        name: cleanName,
        nip: nip || match.niy || null,
        position: position || match.position,
        role: role || match.role,
        institution: inst || match.institution,
        gender: gender || match.gender,
        status: status,
        sql: `UPDATE authorized_staff SET name = ${sqlEscape(cleanName)}, niy = ${sqlEscape(nip || match.niy)}, position = ${sqlEscape(position || match.position)}, role = ${sqlEscape(role || match.role)}, institution = ${sqlEscape(inst || match.institution)}, gender = ${sqlEscape(gender || match.gender)}, status = ${sqlEscape(status)}, updated_at = ${sqlEscape(now)} WHERE id = ${sqlEscape(match.id)};`
      });
    } else {
      // Insert new
      const newId = h.id; // use Hijrah UUID
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const email = `${slug || 'pegawai_' + (nip || newId.slice(0, 8))}@ict.id`;
      inserts.push({
        id: newId,
        name: cleanName,
        email,
        nip,
        position,
        role,
        institution: inst,
        gender,
        status,
        sql: `INSERT INTO authorized_staff (id, name, email, niy, position, role, institution, gender, status, source, created_at, updated_at) VALUES (${sqlEscape(newId)}, ${sqlEscape(cleanName)}, ${sqlEscape(email)}, ${sqlEscape(nip)}, ${sqlEscape(position)}, ${sqlEscape(role)}, ${sqlEscape(inst)}, ${sqlEscape(gender)}, ${sqlEscape(status)}, 'hijrah_api', ${sqlEscape(now)}, ${sqlEscape(now)});`
      });
    }
  }

  console.log(`-> Pegawai Hijrah matched ke D1: ${updates.length}`);
  console.log(`-> Pegawai Hijrah baru yang akan ditambahkan: ${inserts.length}`);

  // Identify inactive staff in D1
  const nonaktifUpdates = [];
  const schoolInsts = new Set(['SDITA', 'SMPITA', 'SMAITA', 'MTA']);
  const schoolPositions = ['Guru', 'Guru Tahfizh', 'Wali Kelas', 'Kepala Sekolah', 'TU', 'Guru Mupel'];

  for (const s of d1Staff) {
    if (matchedD1Ids.has(s.id)) continue;

    const sName = (s.name || '').toLowerCase();
    const isTest = sName.includes('tes') || sName.includes('test');
    const isSchoolStaff = schoolInsts.has(s.institution) || schoolPositions.some(p => (s.position || '').toLowerCase().includes(p.toLowerCase()));
    const isPondokOnly = (s.institution === 'PONDOK' || s.institution === 'Yayasan' || (s.role || '').toLowerCase() === 'musyrif') && !isSchoolStaff;

    if (isTest || isSchoolStaff) {
      nonaktifUpdates.push({
        id: s.id,
        name: s.name,
        email: s.email,
        position: s.position,
        inst: s.institution,
        reason: isTest ? 'Akun testing/dummy' : 'Tidak terdaftar di pegawai aktif Hijrah (mantan/resigned)',
        sql: `UPDATE authorized_staff SET status = 'nonaktif', updated_at = ${sqlEscape(new Date().toISOString())} WHERE id = ${sqlEscape(s.id)};`
      });
    } else {
      console.log(`[KEPT AKTIF - Internal Pondok/Yayasan]: ${s.name} (${s.position}) - ${s.institution}`);
    }
  }

  console.log(`-> Pegawai D1 yang ditandai NONAKTIF: ${nonaktifUpdates.length}`);
  console.log('--- Daftar Pegawai Nonaktif ---');
  nonaktifUpdates.forEach(u => {
    console.log(`   * [${u.id}] ${u.name} | ${u.position} | ${u.inst} -> ${u.reason}`);
  });

  return { updates, inserts, nonaktifUpdates };
}

run().catch(console.error);
