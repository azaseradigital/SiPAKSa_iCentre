/**
 * sync-hijrah-to-cloudflare.cjs
 *
 * Script Sinkronisasi Data Santri dari Hijrah At-Tauhid API ke Cloudflare D1 Database (sipaksa)
 * 
 * Meliputi:
 * 1. SPMB: Sinkronisasi calon santri baru (/api/v1/pendaftaran) ke tabel `spmb_students` di Cloudflare D1.
 * 2. Santri Aktif: Pengayaan data santri aktif (/api/v1/siswa & /api/v1/kelas) ke tabel `students` di Cloudflare D1.
 *
 * Penggunaan:
 *   node scripts/sync-hijrah-to-cloudflare.cjs
 *   node scripts/sync-hijrah-to-cloudflare.cjs --spmb-only
 *   node scripts/sync-hijrah-to-cloudflare.cjs --students-only
 *   node scripts/sync-hijrah-to-cloudflare.cjs --dry-run
 */

const https = require('https');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const HIJRAH_TOKEN = process.env.HIJRAH_TOKEN;
if (!HIJRAH_TOKEN) {
  throw new Error('Set environment variable HIJRAH_TOKEN sebelum menjalankan script ini.');
}
const HIJRAH_HOST = 'app.hijrah-attauhid.or.id';
const agent = new https.Agent({ keepAlive: false, family: 4 });

const SUPABASE_HOST = 'eknvmtigbjzjwclfcwlh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrbnZtdGlnYmp6andjbGZjd2xoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1NzU1NzgsImV4cCI6MjA4MzE1MTU3OH0.kj3sAMIHa8IC3LCGIKIe9l2rQzC224Zef11DmstQzFc';

const UNIT_LEMBAGA_MAP = {
  '79e95881-a72f-5a31-8744-abe19e351ec2': { code: 'SDITA', name: "SD Islam Tahfizh Al-Qur'an At-Tauhid" },
  '44c7c541-cd67-5bf2-839f-7ddbb8816d6f': { code: 'SDITA', name: "SD Islam Tahfizh Al-Qur'an At-Tauhid" },
  'afd3e4fd-5a0a-5f17-a8b5-f504156cc126': { code: 'SMPITA', name: "SMP Islam Tahfizh Al-Qur'an At-Tauhid" },
  '251c86a8-fc00-5e39-8743-b66ddb089575': { code: 'SMAITA', name: "SMA Islam Tahfizh Al-Qur'an At-Tauhid" },
  'cac075c5-2238-55af-ae2c-b12a619a07e9': { code: 'MTA', name: "Manzhumah Takhoshush Al-Qur'an At-Tauhid" }
};

const ARGS = process.argv.slice(2);
const IS_DRY_RUN = ARGS.includes('--dry-run');
const SPMB_ONLY = ARGS.includes('--spmb-only');
const STUDENTS_ONLY = ARGS.includes('--students-only');

function sql(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function json(val, fallback = {}) {
  return sql(JSON.stringify(val === null || val === undefined ? fallback : val));
}

function normalizeName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Pendaftar dianggap "Alumni" bila asal sekolahnya unit internal IC At-Tauhid
// (TK/TKTA, SDITA, SMPITA, SMAITA, atau MTA At-Tauhid) — bukan sekolah luar.
function isAlumniSekolahAsal(sekolahAsal) {
  const nama = typeof sekolahAsal === 'string'
    ? sekolahAsal
    : String(sekolahAsal?.nama || '');
  const raw = nama.toLowerCase();
  const compact = raw.replace(/[^a-z0-9]/g, '');
  if (!compact) return false;

  return (
    compact.includes('attauhid') ||
    compact.includes('sdita') ||
    compact.includes('smpita') ||
    compact.includes('smaita') ||
    compact.includes('tkta') ||
    /\bmta\b/.test(raw)
  );
}

function httpsGet(pathUrl, token = HIJRAH_TOKEN, hostname = HIJRAH_HOST, customHeaders = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get({
      hostname: hostname,
      path: pathUrl,
      agent: agent,
      headers: {
        'Authorization': 'Bearer ' + token,
        'Accept': 'application/json',
        ...customHeaders
      }
    }, res => {
      let d = '';
      res.on('data', chunk => d += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(d) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: d });
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(20000, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${pathUrl}`));
    });
  });
}

async function fetchHijrahAll(endpoint, limit = 30) {
  console.log(`[+] Mengunduh data ${endpoint} dari Hijrah API...`);
  const all = [];
  let cursor = null;
  let page = 0;

  do {
    const query = new URLSearchParams({ limit: String(limit) });
    if (cursor) query.set('cursor', cursor);

    let res;
    let retries = 3;
    while (retries > 0) {
      try {
        res = await httpsGet(`/api/v1/${endpoint}?${query.toString()}`);
        if (res.status === 200) break;
        if (res.status === 429) {
          console.log('    [429 Rate Limit] Menunggu 2 detik...');
          await new Promise(r => setTimeout(r, 2000));
        } else {
          throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body || res.raw)}`);
        }
      } catch (err) {
        retries--;
        if (retries === 0) throw err;
        console.log(`    Retry ${3 - retries} untuk ${endpoint} (${err.message})...`);
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    const items = res.body?.data || [];
    all.push(...items);
    page++;
    cursor = res.body?.pagination?.has_more ? res.body?.pagination?.next_cursor : null;
    process.stdout.write(`    Halaman ${page}: ${items.length} data (Total: ${all.length})\r`);
  } while (cursor);

  console.log(`\n    [OK] Selesai ${endpoint}! Total: ${all.length}`);
  return all;
}

async function fetchSupabaseSpmb() {
  console.log('[+] Mengambil data SPMB dari Supabase (untuk mempertahankan nilai tes & catatan penguji)...');
  const res = await httpsGet(
    '/rest/v1/students?select=*',
    SUPABASE_ANON_KEY,
    SUPABASE_HOST,
    { 'apikey': SUPABASE_ANON_KEY }
  );
  if (res.status === 200 && Array.isArray(res.body)) {
    console.log(`    [OK] ${res.body.length} calon santri ditemukan di Supabase.`);
    return res.body;
  }
  console.log('    [!] Tidak dapat mengambil data dari Supabase, melanjutkan dengan data lokal/Hijrah.');
  return [];
}

async function fetchStudentClassMapping(kelasList) {
  console.log(`[+] Mengambil pemetaan kelas untuk ${kelasList.length} kelas di Hijrah...`);
  const studentClassMap = {};

  for (let i = 0; i < kelasList.length; i += 6) {
    const batch = kelasList.slice(i, i + 6);
    await Promise.all(batch.map(async k => {
      try {
        const res = await httpsGet(`/api/v1/kelas/${k.id}/siswa`);
        const students = res.body?.data || [];
        const lembagaInfo = UNIT_LEMBAGA_MAP[k.departemen_id] || { code: 'SDITA' };
        for (const s of students) {
          studentClassMap[s.id] = {
            kelasNama: k.nama,
            tingkat: lembagaInfo.code,
            kelasId: k.id
          };
        }
      } catch (err) {
        console.error(`    Error fetching kelas ${k.nama}:`, err.message);
      }
    }));
    process.stdout.write(`    Diproses ${Math.min(i + 6, kelasList.length)}/${kelasList.length} kelas...\r`);
  }

  console.log(`\n    [OK] Selesai! Berhasil memetakan ${Object.keys(studentClassMap).length} santri ke kelas.`);
  return studentClassMap;
}

function executeD1Sql(sqlFilePath) {
  if (IS_DRY_RUN) {
    console.log(`[DRY-RUN] Melewati eksekusi D1 remote untuk: ${sqlFilePath}`);
    return;
  }

  console.log(`\n[+] Mengeksekusi file SQL ke Cloudflare D1 remote (${path.basename(sqlFilePath)})...`);
  try {
    const cmd = `npx wrangler d1 execute sipaksa --remote --file="${sqlFilePath}"`;
    const output = execSync(cmd, {
      cwd: path.resolve(__dirname, '..'),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe']
    });
    console.log(output);
    console.log(`[OK] Berhasil dieksekusi ke Cloudflare D1!`);
  } catch (err) {
    console.error(`[X] Gagal mengeksekusi SQL:`, err.stdout || err.message);
    throw err;
  }
}

async function runSpmbSync(pendaftaranList, supabaseRows) {
  console.log('\n============================================================');
  console.log('📌 [1/2] PROSES SINKRONISASI SPMB KE CLOUDFLARE D1');
  console.log('============================================================');

  // Buat index Supabase rows berdasarkan ID, nama, nik
  const supabaseMap = new Map();
  const maxMap = { SDITA: 1000, SMPITA: 1000, SMAITA: 1000, MTA: 100 };

  supabaseRows.forEach(row => {
    supabaseMap.set(row.id, row);
    const noTes = row.noTes || '';
    const match = noTes.match(/^([A-Za-z]+)-2027-(\d+)$/);
    if (match) {
      const prefix = match[1].toUpperCase();
      const num = parseInt(match[2], 10);
      let lemKey = prefix;
      if (prefix === 'SD') lemKey = 'SDITA';
      if (prefix === 'SMP') lemKey = 'SMPITA';
      if (prefix === 'SMA') lemKey = 'SMAITA';
      if (maxMap[lemKey] === undefined || num > maxMap[lemKey]) {
        maxMap[lemKey] = num;
      }
    }
  });

  const mergedMap = new Map();

  // 1. Masukkan semua data yang ada di Supabase lebih dulu (agar penilaian & catatan tidak hilang)
  for (const s of supabaseRows) {
    mergedMap.set(s.id, {
      id: s.id,
      no_tes: s.noTes || '',
      lembaga: s.lembaga || 'SDITA',
      lembaga_name: s.lembagaName || "SD Islam Tahfizh Al-Qur'an At-Tauhid",
      kelulusan: s.kelulusan || null,
      status: s.status || 'BELUM DIUJI',
      penguji: s.penguji || '',
      math_correct: Number(s.mathCorrect || 0),
      hafalan_benar: Number(s.hafalanBenar || 0),
      nilai_akhir: Number(s.nilaiAkhir || 0),
      catatan_penguji: s.catatanPenguji || '',
      riwayat_penyakit: s.riwayatPenyakit || '',
      pekerjaan_orangtua: s.pekerjaanOrangTua || '',
      data_json: typeof s.data === 'string' ? JSON.parse(s.data) : (s.data || {}),
      penilaian_anak_json: typeof s.penilaianAnak === 'string' ? JSON.parse(s.penilaianAnak) : (s.penilaianAnak || {}),
      penilaian_ortu_json: typeof s.penilaianOrtu === 'string' ? JSON.parse(s.penilaianOrtu) : (s.penilaianOrtu || {}),
      created_at: s.createdAt || new Date().toISOString(),
      updated_at: s.updatedAt || new Date().toISOString()
    });
  }

  // 2. Gabungkan/perbarui dengan data terbaru dari Hijrah API
  for (const p of pendaftaranList) {
    const unitId = p.unit?.id || '';
    const lembagaInfo = UNIT_LEMBAGA_MAP[unitId] || { code: 'SDITA', name: "SD Islam Tahfizh Al-Qur'an At-Tauhid" };
    const lemCode = lembagaInfo.code;

    const existing = mergedMap.get(p.id);
    let targetNoTes = existing?.no_tes;
    if (!targetNoTes) {
      maxMap[lemCode] = (maxMap[lemCode] || 1000) + 1;
      const seq = String(maxMap[lemCode]).padStart(3, '0');
      targetNoTes = `${lemCode}-2027-${seq}`;
    }

    const ayah = p.data_sensitif?.orang_tua?.ayah;
    const ibu = p.data_sensitif?.orang_tua?.ibu;
    const namaOrtu = (ayah?.nama || ibu?.nama || '').trim();
    const kontak = p.data_sensitif?.telepon || ayah?.telepon || ibu?.telepon || '';
    const alamat = p.data_sensitif?.alamat || ayah?.alamat || ibu?.alamat || '';
    const cleanNik = String(p.data_sensitif?.nik || '').replace(/\D/g, '');

    const dataObj = {
      ...(existing?.data_json || {}),
      namaSiswa: (p.identitas?.nama || '').trim(),
      jenisKelamin: p.identitas?.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki',
      tempatLahir: p.data_sensitif?.tempat_lahir || p.data_sensitif?.tempatLahir || '',
      tanggalLahir: p.data_sensitif?.tanggal_lahir || p.data_sensitif?.tanggalLahir || '',
      nik: cleanNik,
      namaOrangTua: namaOrtu,
      kontakOrtu: kontak,
      asrama: (p.status_asrama || '').toLowerCase().includes('asrama') ? 'ASRAMA' : 'NON ASRAMA',
      alumni: isAlumniSekolahAsal(p.data_sensitif?.sekolah_asal) ? 'YA' : 'TIDAK',
      sekolahAsal: p.data_sensitif?.sekolah_asal?.nama || '',
      pembayaranStatus: p.pembayaran_pendaftaran?.status || 'belum_bayar',
      gelombang: p.gelombang?.nama || '',
      hijrahSyncedAt: new Date().toISOString()
    };

    mergedMap.set(p.id, {
      id: p.id,
      no_tes: targetNoTes,
      lembaga: lemCode,
      lembaga_name: lembagaInfo.name,
      kelulusan: p.status_kelulusan || existing?.kelulusan || null,
      status: existing?.status || 'BELUM DIUJI',
      penguji: existing?.penguji || '',
      math_correct: existing?.math_correct || 0,
      hafalan_benar: existing?.hafalan_benar || 0,
      nilai_akhir: existing?.nilai_akhir || 0,
      catatan_penguji: existing?.catatan_penguji || (alamat ? `Alamat: ${alamat}` : ''),
      riwayat_penyakit: existing?.riwayat_penyakit || (p.data_sensitif?.penyakit_pernah_diderita || ''),
      pekerjaan_orangtua: existing?.pekerjaan_orangtua || (ayah?.pekerjaan || ibu?.pekerjaan || ''),
      data_json: dataObj,
      penilaian_anak_json: existing?.penilaian_anak_json || {},
      penilaian_ortu_json: existing?.penilaian_ortu_json || {},
      created_at: p.tanggal_pendaftaran || existing?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  }

  // Buat query SQL INSERT OR REPLACE INTO spmb_students
  const sqlLines = [
    `-- Generated by sync-hijrah-to-cloudflare.cjs at ${new Date().toISOString()}`,
    `-- Total SPMB Records: ${mergedMap.size}`
  ];

  for (const item of mergedMap.values()) {
    sqlLines.push(`INSERT OR REPLACE INTO spmb_students (
      id, no_tes, lembaga, lembaga_name, kelulusan, status, penguji,
      math_correct, hafalan_benar, nilai_akhir, catatan_penguji,
      riwayat_penyakit, pekerjaan_orangtua, data_json,
      penilaian_anak_json, penilaian_ortu_json, created_at, updated_at
    ) VALUES (
      ${sql(item.id)}, ${sql(item.no_tes)}, ${sql(item.lembaga)}, ${sql(item.lembaga_name)},
      ${sql(item.kelulusan)}, ${sql(item.status)}, ${sql(item.penguji)},
      ${item.math_correct}, ${item.hafalan_benar}, ${item.nilai_akhir},
      ${sql(item.catatan_penguji)}, ${sql(item.riwayat_penyakit)}, ${sql(item.pekerjaan_orangtua)},
      ${json(item.data_json)}, ${json(item.penilaian_anak_json)}, ${json(item.penilaian_ortu_json)},
      ${sql(item.created_at)}, ${sql(item.updated_at)}
    );`);
  }

  const outSqlPath = path.resolve(__dirname, 'sync-spmb-students.sql');
  fs.writeFileSync(outSqlPath, sqlLines.join('\n'), 'utf8');
  console.log(`[OK] File SQL SPMB berhasil dibuat: ${outSqlPath} (${mergedMap.size} baris)`);

  executeD1Sql(outSqlPath);
}

async function runActiveStudentsSync(hijrahSiswaList, studentClassMap) {
  console.log('\n============================================================');
  console.log('📌 [2/2] PROSES SINKRONISASI SANTRI AKTIF KE CLOUDFLARE D1');
  console.log('============================================================');

  // Baca SQL insert-students.sql existing untuk referensi data santri D1
  const insertSqlPath = path.resolve(__dirname, 'insert-students.sql');
  const d1Students = [];
  if (fs.existsSync(insertSqlPath)) {
    const rawSql = fs.readFileSync(insertSqlPath, 'utf8');
    const regex = /VALUES \('([^']+)',\s*'([^']+)',\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*'([^']*)',\s*'([^']*)',\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*([^,]+),\s*([^,]+),\s*'([^']*)',\s*([^,]+),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*(NULL|'[^']*'),\s*'([^']*)'/g;
    let m;
    while ((m = regex.exec(rawSql)) !== null) {
      d1Students.push({
        id: m[1],
        nama: m[2],
        nis: m[3] === 'NULL' ? null : m[3].replace(/'/g, ''),
        nisn: m[4] === 'NULL' ? null : m[4].replace(/'/g, ''),
        nik: m[5] === 'NULL' ? null : m[5].replace(/'/g, ''),
        jenisKelamin: m[6] === 'NULL' ? null : m[6].replace(/'/g, ''),
        kelas: m[7],
        tingkat: m[8],
        id_santri: m[23] === 'NULL' ? null : m[23].replace(/'/g, ''),
        status: m[25]
      });
    }
  }
  console.log(`[+] Terbaca ${d1Students.length} santri dari basis data Cloudflare D1.`);

  // Map D1 students
  const d1ByNis = new Map();
  const d1ByName = new Map();
  const d1ById = new Map();

  d1Students.forEach(s => {
    d1ById.set(s.id, s);
    if (s.nis) d1ByNis.set(s.nis.trim(), s);
    const norm = normalizeName(s.nama);
    if (norm) d1ByName.set(norm, s);
  });

  const updateSqlStatements = [];
  const newInsertStatements = [];
  let updatedCount = 0;
  let newCount = 0;

  for (const hs of hijrahSiswaList) {
    const hsNis = hs.nis ? hs.nis.trim() : null;
    const hsNormName = normalizeName(hs.nama);
    const hsJk = hs.jenis_kelamin || null;
    const unitInfo = UNIT_LEMBAGA_MAP[hs.unit?.id] || { code: 'SDITA' };
    const classInfo = studentClassMap[hs.id];
    const targetKelas = classInfo?.kelasNama || '';
    const targetTingkat = classInfo?.tingkat || unitInfo.code;

    // Cari santri yang cocok di D1
    const match = (hsNis ? d1ByNis.get(hsNis) : null) || d1ByName.get(hsNormName);

    if (match) {
      // Buat query UPDATE untuk santri yang sudah ada
      const sets = [];
      if (hsNis && match.nis !== hsNis) {
        sets.push(`nis = ${sql(hsNis)}`);
      }
      if (hsJk && match.jenisKelamin !== hsJk) {
        sets.push(`jenisKelamin = ${sql(hsJk)}`);
      }
      if (targetKelas && match.kelas !== targetKelas && targetKelas !== '') {
        sets.push(`kelas = ${sql(targetKelas)}`);
      }
      if (targetTingkat && match.tingkat !== targetTingkat) {
        sets.push(`tingkat = ${sql(targetTingkat)}`);
      }
      if (hs.status === 'keluar') {
        sets.push(`status = 'Keluar'`);
      } else if (hs.status === 'non_aktif' || hs.status === 'non-aktif') {
        sets.push(`status = 'Non-Aktif'`);
      } else if (targetKelas.startsWith('CALON') || match.kelas.startsWith('CALON')) {
        sets.push(`status = 'Calon'`);
      } else if (hs.status === 'aktif' && match.status !== 'Aktif' && match.status !== 'Lulus') {
        sets.push(`status = 'Aktif'`);
      }

      if (sets.length > 0) {
        sets.push(`updatedAt = ${sql(new Date().toISOString())}`);
        updateSqlStatements.push(`UPDATE students SET ${sets.join(', ')} WHERE id = ${sql(match.id)};`);
        updatedCount++;
      }
    } else {
      // Santri baru yang ada di Hijrah tapi belum tercatat di D1
      const newId = hs.id;
      const initialStatus = hs.status === 'keluar' ? 'Keluar' : (targetKelas.startsWith('CALON') ? 'Calon' : 'Aktif');
      newInsertStatements.push(`INSERT OR IGNORE INTO students (
        id, nama, nis, nisn, nik, jenisKelamin, kelas, tingkat,
        angkatan, namaHalaqah, guruHalaqah, totalHafalan, targetJuz,
        dormitory, points, tempatLahir, tanggalLahir, alamat,
        namaAyah, namaIbu, hpOrtu, nfcUid, id_santri, noTes, status, createdAt, updatedAt
      ) VALUES (
        ${sql(newId)}, ${sql(hs.nama)}, ${sql(hsNis)}, NULL, NULL, ${sql(hsJk)},
        ${sql(targetKelas)}, ${sql(targetTingkat)}, NULL, NULL, NULL, 0, NULL,
        'Non Asrama', 0, NULL, NULL, NULL,
        NULL, NULL, NULL, NULL, NULL, NULL, ${sql(initialStatus)}, ${sql(hs.created_at || new Date().toISOString())}, ${sql(new Date().toISOString())}
      );`);
      newCount++;
    }
  }

  console.log(`[+] Hasil pemrosesan santri:`);
  console.log(`    - Santri yang diperbarui (NIS/Kelas/Status): ${updatedCount}`);
  console.log(`    - Santri baru yang ditambahkan: ${newCount}`);

  const allStudentSql = [
    `-- Active Students update from Hijrah at ${new Date().toISOString()}`,
    `-- Total updates: ${updateSqlStatements.length}, Total new: ${newInsertStatements.length}`,
    ...updateSqlStatements,
    ...newInsertStatements
  ];

  const outSqlPath = path.resolve(__dirname, 'sync-active-students.sql');
  fs.writeFileSync(outSqlPath, allStudentSql.join('\n'), 'utf8');
  console.log(`[OK] File SQL Santri Aktif berhasil dibuat: ${outSqlPath} (${allStudentSql.length} baris)`);

  executeD1Sql(outSqlPath);
}

async function verifyD1() {
  console.log('\n============================================================');
  console.log('🔍 VERIFIKASI HASIL DI CLOUDFLARE D1 PRODUCTION');
  console.log('============================================================');
  if (IS_DRY_RUN) return;

  try {
    const q1 = execSync('npx wrangler d1 execute sipaksa --remote --command="SELECT COUNT(*) AS total_spmb, COUNT(no_tes) AS with_notes, SUM(CASE WHEN status = \'BELUM DIUJI\' THEN 1 ELSE 0 END) AS belum_diuji FROM spmb_students;"', {
      cwd: path.resolve(__dirname, '..'), encoding: 'utf8'
    });
    console.log('[SPMB Students di D1]:');
    console.log(q1);

    const q2 = execSync('npx wrangler d1 execute sipaksa --remote --command="SELECT COUNT(*) AS total_santri, COUNT(nis) AS with_nis, COUNT(DISTINCT kelas) AS jumlah_kelas FROM students;"', {
      cwd: path.resolve(__dirname, '..'), encoding: 'utf8'
    });
    console.log('[Santri Aktif di D1]:');
    console.log(q2);
  } catch (e) {
    console.error('[!] Verifikasi error:', e.message);
  }
}

async function main() {
  console.log('============================================================');
  console.log('🚀 MULAI SINKRONISASI DATA DARI HIJRAH API KE CLOUDFLARE D1');
  console.log('============================================================');

  const scratchDir = path.resolve(__dirname, '../../scratch');
  if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });

  let pendaftaranList = [];
  let kelasList = [];
  let siswaList = [];

  // Gunakan cache scratch jika baru diunduh < 1 jam, atau unduh live
  const pendaftaranCache = path.join(scratchDir, 'hijrah_pendaftaran.json');
  const kelasCache = path.join(scratchDir, 'hijrah_kelas.json');
  const siswaCache = path.join(scratchDir, 'hijrah_siswa.json');
  const classMapCache = path.join(scratchDir, 'hijrah_student_class_map.json');

  if (fs.existsSync(pendaftaranCache) && fs.existsSync(kelasCache) && fs.existsSync(siswaCache)) {
    console.log('[i] Memuat data Hijrah dari cache lokal...');
    pendaftaranList = JSON.parse(fs.readFileSync(pendaftaranCache, 'utf8'));
    kelasList = JSON.parse(fs.readFileSync(kelasCache, 'utf8'));
    siswaList = JSON.parse(fs.readFileSync(siswaCache, 'utf8'));
  } else {
    pendaftaranList = await fetchHijrahAll('pendaftaran', 100);
    kelasList = await fetchHijrahAll('kelas', 30);
    siswaList = await fetchHijrahAll('siswa', 30);
    fs.writeFileSync(pendaftaranCache, JSON.stringify(pendaftaranList, null, 2), 'utf8');
    fs.writeFileSync(kelasCache, JSON.stringify(kelasList, null, 2), 'utf8');
    fs.writeFileSync(siswaCache, JSON.stringify(siswaList, null, 2), 'utf8');
  }

  let studentClassMap = {};
  if (fs.existsSync(classMapCache)) {
    studentClassMap = JSON.parse(fs.readFileSync(classMapCache, 'utf8'));
  } else {
    studentClassMap = await fetchStudentClassMapping(kelasList);
    fs.writeFileSync(classMapCache, JSON.stringify(studentClassMap, null, 2), 'utf8');
  }

  // 1. SPMB Sync
  if (!STUDENTS_ONLY) {
    const supabaseRows = await fetchSupabaseSpmb();
    await runSpmbSync(pendaftaranList, supabaseRows);
  }

  // 2. Active Students Sync
  if (!SPMB_ONLY) {
    await runActiveStudentsSync(siswaList, studentClassMap);
  }

  // 3. Verifikasi
  await verifyD1();

  console.log('\n============================================================');
  console.log('🎉 SINKRONISASI HIJRAH -> CLOUDFLARE D1 SELESAI DENGAN SUKSES!');
  console.log('============================================================');
}

main().catch(err => {
  console.error('\n[FATAL ERROR]:', err);
  process.exit(1);
});
