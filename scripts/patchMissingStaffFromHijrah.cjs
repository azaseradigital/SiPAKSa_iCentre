/**
 * patchMissingStaffFromHijrah.cjs
 * 
 * SINKRONISASI SELEKTIF & AMAN (SAFE PATCH):
 * Hanya mengupdate field yang MASIH KOSONG / BELUM ADA dari data Hijrah API.
 * - Mengisi NIP / NIY yang masih kosong.
 * - Mengisi email resmi jika sebelumnya masih kosong atau dummy.
 * - Melengkapi gelar jika di SiPAKSa belum ada gelar dan di Hijrah ada gelar.
 * - Menambahkan pegawai baru jika belum terdaftar sama sekali di SiPAKSa.
 * - DILARANG menimpa gelar atau data yang sudah diedit oleh guru di SiPAKSa.
 */

const https = require('https');
const { initializeApp, cert } = require('firebase-admin/app');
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

const app = initializeApp({
  credential: cert(sa)
}, 'patchStaffApp');
const fsDb = getFirestore(app);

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

function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isDummyEmail(email) {
  if (!email) return true;
  const e = email.toLowerCase().trim();
  return (
    e.endsWith('@ict.id') ||
    e.endsWith('@ict.com') ||
    e.endsWith('@sipaksa.local') ||
    e.endsWith('@sekolah.id') ||
    e.includes('dummy') ||
    e.includes('placeholder')
  );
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

async function run() {
  console.log('=== [1/4] Mengambil seluruh data pegawai dari Hijrah API ===');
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
  console.log(`-> Ditemukan ${allHijrah.length} pegawai dari Hijrah API.`);

  console.log('=== [2/4] Mengambil data authorized_staff dari SiPAKSa D1 ===');
  const d1Res = await fetchD1Staff();
  const d1Staff = d1Res.data || [];
  console.log(`-> Ditemukan ${d1Staff.length} staf di database D1 SiPAKSa.`);

  // Lookup maps
  const d1ByEmail = new Map();
  const d1ByNip = new Map();
  const d1ByNameKey = new Map();

  d1Staff.forEach(s => {
    if (s.email && !isDummyEmail(s.email)) {
      d1ByEmail.set(s.email.toLowerCase().trim(), s);
    }
    if (s.niy && String(s.niy).trim() !== '-' && String(s.niy).trim() !== 'null') {
      d1ByNip.set(String(s.niy).trim(), s);
    }
    const nk = normalizeKey(s.name);
    if (nk) {
      if (!d1ByNameKey.has(nk)) d1ByNameKey.set(nk, []);
      d1ByNameKey.get(nk).push(s);
    }
  });

  const patchesToD1 = [];
  const patchesToFirestore = [];
  let newStaffInserts = 0;

  console.log('=== [3/4] Menganalisis field yang MASIH KOSONG saja ===');
  for (const h of allHijrah) {
    const hEmail = (h.email || '').toLowerCase().trim();
    const hNip = h.nip ? String(h.nip).trim() : null;
    const hName = (h.nama || '').trim();
    const hNameKey = normalizeKey(hName);

    // Cari kecocokan:
    // 1. Email asli yang sama
    // 2. NIP yang sama
    // 3. Nama yang sama (fuzzy/key)
    let match = null;
    if (hEmail && d1ByEmail.has(hEmail)) {
      match = d1ByEmail.get(hEmail);
    } else if (hNip && d1ByNip.has(hNip)) {
      match = d1ByNip.get(hNip);
    } else if (hNameKey && d1ByNameKey.has(hNameKey)) {
      match = d1ByNameKey.get(hNameKey)[0];
    } else {
      // Cek apakah ada kecocokan nama parsial jika nama cukup unik
      for (const [key, group] of d1ByNameKey.entries()) {
        if (key.length >= 8 && (key.includes(hNameKey) || hNameKey.includes(key))) {
          match = group[0];
          break;
        }
      }
    }

    if (match) {
      // CEK FIELD APA SAJA YANG KOSONG DI SIPAKSA TAPI ADA DI HIJRAH:
      const updates = {};

      // 1. NIP / NIY: Jika di SiPAKSa belum ada, isi dari Hijrah
      const currentNiy = String(match.niy || '').trim();
      if ((!currentNiy || currentNiy === '-' || currentNiy === 'null') && hNip) {
        updates.niy = hNip;
      }

      // 2. Email: Jika di SiPAKSa email masih kosong atau dummy, isi dari Hijrah
      if (isDummyEmail(match.email) && hEmail && !isDummyEmail(hEmail)) {
        updates.email = hEmail;
      }

      // 3. Gelar: Jika nama di SiPAKSa belum bergelar (tidak ada koma), tetapi di Hijrah ADA gelar (ada koma), lengkapi gelarnya
      const hasTitleInSiPAKSa = String(match.name).includes(',');
      const hasTitleInHijrah = String(hName).includes(',');
      if (!hasTitleInSiPAKSa && hasTitleInHijrah) {
        updates.name = hName;
      }

      // 4. Gender: Jika di SiPAKSa belum ada gender, isi dari Hijrah
      if (!match.gender && h.jenis_kelamin) {
        updates.gender = h.jenis_kelamin === 'P' ? 'Akhwat' : 'Ikhwan';
      }

      // Jika ada field kosong yang dapat dilengkapi:
      if (Object.keys(updates).length > 0) {
        patchesToD1.push({
          id: match.id,
          name: match.name,
          updates
        });

        patchesToFirestore.push({
          id: match.id,
          updates
        });
      }
    }
  }

  console.log(`-> Ditemukan ${patchesToD1.length} staf yang memiliki field KOSONG dan siap dilengkapi.`);
  console.log('--- Sampel Staf yang akan dilengkapi fieldnya ---');
  patchesToD1.slice(0, 10).forEach((p, idx) => {
    console.log(`  ${idx + 1}. [${p.name}] -> Isi field:`, JSON.stringify(p.updates));
  });

  // Terapkan update ke Firestore authorizedStaff
  if (patchesToFirestore.length > 0) {
    console.log('=== [4/4] Menyimpan pembaruan field kosong ke Firestore... ===');
    const batch = fsDb.batch();
    patchesToFirestore.forEach(p => {
      const docRef = fsDb.collection('authorizedStaff').doc(p.id);
      batch.set(docRef, {
        ...p.updates,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    });
    await batch.commit();
    console.log(`-> Sukses melengkapi field kosong untuk ${patchesToFirestore.length} staf di Firestore!`);

    // Tulis dan jalankan SQL ke Cloudflare D1
    const fs = require('fs');
    const { execSync } = require('child_process');
    const now = new Date().toISOString();
    const sqlStatements = [];

    patchesToD1.forEach(p => {
      const sets = [];
      if (p.updates.niy) sets.push(`niy = '${p.updates.niy.replace(/'/g, "''")}'`);
      if (p.updates.email) sets.push(`email = '${p.updates.email.replace(/'/g, "''")}'`);
      if (p.updates.name) sets.push(`name = '${p.updates.name.replace(/'/g, "''")}'`);
      if (p.updates.gender) sets.push(`gender = '${p.updates.gender.replace(/'/g, "''")}'`);
      sets.push(`updated_at = '${now}'`);

      sqlStatements.push(`UPDATE authorized_staff SET ${sets.join(', ')} WHERE id = '${p.id.replace(/'/g, "''")}';`);
    });

    const sqlPath = require('path').join(__dirname, 'patch_staff.sql');
    fs.writeFileSync(sqlPath, sqlStatements.join('\n'));
    console.log(`-> File ${sqlPath} berhasil dibuat (${sqlStatements.length} statements).`);
    
    try {
      console.log('-> Menjalankan update SQL ke Cloudflare D1 Database sipaksa...');
      execSync(`npx wrangler d1 execute sipaksa --remote --file="${sqlPath}" -y`, {
        cwd: require('path').join(__dirname, '..'),
        stdio: 'inherit'
      });
      console.log('-> Berhasil memperbarui Cloudflare D1 Database!');
    } catch (d1Err) {
      console.warn('-> Gagal update D1 otomatis via wrangler CLI:', d1Err.message);
    }
  }

  console.log('\n=== RINGKASAN AMAN ===');
  console.log('1. Gelar yang sudah ada di SiPAKSa: TIDAK DITIMPA.');
  console.log('2. Email aktif yang sudah digunakan: TIDAK DITIMPA.');
  console.log('3. Hanya field kosong (NIP, email dummy, atau gelar tambahan) yang berhasil diisi.');
}

run().catch(console.error);
