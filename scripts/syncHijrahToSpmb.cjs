/**
 * Script Sinkronisasi Dua Arah antara Hijrah At-Tauhid API dan SPMB Database SiPAKSa
 * 
 * 1. PULL: Menarik data calon santri baru dari Hijrah API ke database SPMB Supabase.
 * 2. PUSH: Mengirim milestone hasil tes ('tes' & 'lulus') santri yang SUDAH DIUJI ke Hijrah API.
 * 
 * Penggunaan:
 * npm run sync:hijrah
 * atau: node scripts/syncHijrahToSpmb.cjs
 */

const https = require('https');

const HIJRAH_TOKEN = 'hat_live_b775ca3e08bb9629dc486ec29632e528b418fb9bc47627c9168f312e7ee9969e';
const HIJRAH_HOST = 'app.hijrah-attauhid.or.id';
const HIJRAH_TAHUN_AJARAN_ID = process.env.HIJRAH_TAHUN_AJARAN_ID || '1e8bf57e-3093-411a-a980-afa9a2c3891c';

const SUPABASE_HOST = 'eknvmtigbjzjwclfcwlh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrbnZtdGlnYmp6andjbGZjd2xoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1NzU1NzgsImV4cCI6MjA4MzE1MTU3OH0.kj3sAMIHa8IC3LCGIKIe9l2rQzC224Zef11DmstQzFc';

// Pemetaan Unit ID ke Lembaga Resmi At-Tauhid
const UNIT_LEMBAGA_MAP = {
  // SDITA At-Tauhid
  '79e95881-a72f-5a31-8744-abe19e351ec2': {
    code: 'SDITA',
    name: "SD Islam Tahfizh Al-Qur'an At-Tauhid"
  },
  // TK & Lainnya dimasukkan ke SDITA sebagai penerimaan jenjang dasar
  '44c7c541-cd67-5bf2-839f-7ddbb8816d6f': {
    code: 'SDITA',
    name: "SD Islam Tahfizh Al-Qur'an At-Tauhid"
  },
  // SMPITA At-Tauhid
  'afd3e4fd-5a0a-5f17-a8b5-f504156cc126': {
    code: 'SMPITA',
    name: "SMP Islam Tahfizh Al-Qur'an At-Tauhid"
  },
  // SMAITA At-Tauhid
  '251c86a8-fc00-5e39-8743-b66ddb089575': {
    code: 'SMAITA',
    name: "SMA Islam Tahfizh Al-Qur'an At-Tauhid"
  },
  // MTA At-Tauhid
  'cac075c5-2238-55af-ae2c-b12a619a07e9': {
    code: 'MTA',
    name: "Manzhumah Takhoshush Al-Qur'an At-Tauhid"
  }
};

function parseLembagaFilterArg(argv) {
  const rawArg = argv.find(arg => arg.startsWith('--lembaga='));
  if (rawArg) {
    return rawArg.split('=').slice(1).join('=');
  }

  const argIndex = argv.findIndex(arg => arg === '--lembaga');
  if (argIndex >= 0 && argv[argIndex + 1]) {
    return argv[argIndex + 1];
  }

  return process.env.HIJRAH_FILTER_LEMBAGA || '';
}

function normalizeLembagaFilter(rawValue) {
  const allowed = new Set(['SDITA', 'SMPITA', 'SMAITA', 'MTA']);
  const values = String(rawValue || '')
    .split(',')
    .map(v => v.trim().toUpperCase())
    .filter(Boolean);

  const invalid = values.filter(v => !allowed.has(v));
  if (invalid.length > 0) {
    throw new Error(`Filter lembaga tidak valid: ${invalid.join(', ')}. Gunakan hanya SDITA, SMPITA, SMAITA, atau MTA.`);
  }

  return new Set(values);
}

const SCRIPT_ARGS = process.argv.slice(2);
const TARGET_LEMBAGA_FILTER = normalizeLembagaFilter(parseLembagaFilterArg(SCRIPT_ARGS));
const PULL_ONLY = SCRIPT_ARGS.includes('--pull-only');

function isTargetLembaga(lembagaCode) {
  return TARGET_LEMBAGA_FILTER.size === 0 || TARGET_LEMBAGA_FILTER.has(String(lembagaCode || '').toUpperCase());
}

// Nama unit internal selalu ditulis sebagai kata utuh. Mencocokkan substring
// tanpa batas kata salah klasifikasi sekolah luar: "SMPIT Al-Qudwah" ringkas
// menjadi "smpitalqudwah" dan kebetulan memuat "smpita".
const INTERNAL_TOKEN_RE = /\b(tauhid|attauhid|sdita|smpita|smaita|tkta|mta)\b/;

// Pendaftar dianggap "Alumni" bila asal sekolahnya unit internal IC At-Tauhid
// (TK/TKTA, SDITA, SMPITA, SMAITA, atau MTA At-Tauhid) — bukan sekolah luar.
function isAlumniSekolahAsal(sekolahAsal) {
  const nama = typeof sekolahAsal === 'string'
    ? sekolahAsal
    : String(sekolahAsal?.nama || '');

  return INTERNAL_TOKEN_RE.test(nama.toLowerCase());
}

function httpsRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ statusCode: res.statusCode, headers: res.headers, body: parsed, raw: data });
        } catch (e) {
          resolve({ statusCode: res.statusCode, headers: res.headers, raw: data });
        }
      });
    });

    req.on('error', reject);

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function fetchHijrahPendaftaran() {
  console.log('[1/5] Mengambil data pendaftaran dari API Hijrah At-Tauhid...');
  console.log(`-> Tahun ajaran Hijrah: ${HIJRAH_TAHUN_AJARAN_ID}`);

  const allRows = [];
  let nextCursor = null;

  do {
    const query = new URLSearchParams({
      limit: '30',
      tahun_ajaran_id: HIJRAH_TAHUN_AJARAN_ID
    });

    if (nextCursor) {
      query.set('cursor', nextCursor);
    }

    const res = await httpsRequest({
      hostname: HIJRAH_HOST,
      path: `/api/v1/pendaftaran?${query.toString()}`,
      method: 'GET',
      headers: {
        'Authorization': 'Bearer ' + HIJRAH_TOKEN,
        'Accept': 'application/json'
      }
    });

    if (res.statusCode !== 200 || !res.body || !Array.isArray(res.body.data)) {
      throw new Error(`Gagal mengambil data dari Hijrah API (HTTP ${res.statusCode}): ${res.raw}`);
    }

    allRows.push(...res.body.data);
    nextCursor = res.body?.pagination?.has_more ? res.body?.pagination?.next_cursor : null;
  } while (nextCursor);

  return allRows;
}

async function fetchExistingSupabaseStudents() {
  console.log('[2/5] Mengambil data calon santri yang sudah ada di Supabase SPMB...');
  const res = await httpsRequest({
    hostname: SUPABASE_HOST,
    path: '/rest/v1/students?select=id,noTes,lembaga,data,kelulusan,status,penguji,mathCorrect,hafalanBenar,nilaiAkhir,catatanPenguji,riwayatPenyakit,pekerjaanOrangTua,penilaianAnak,penilaianOrtu',
    method: 'GET',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
    }
  });

  if (res.statusCode !== 200 || !Array.isArray(res.body)) {
    throw new Error(`Gagal membaca data dari Supabase (HTTP ${res.statusCode}): ${res.raw}`);
  }

  return res.body;
}

function calculateMaxNumbers(existingStudents) {
  const maxMap = {
    SDITA: 1000,
    SMPITA: 1000,
    SMAITA: 1000,
    MTA: 100
  };

  existingStudents.forEach(item => {
    const noTes = item.noTes || '';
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

  return maxMap;
}

async function upsertStudentToSupabase(student) {
  const res = await httpsRequest({
    hostname: SUPABASE_HOST,
    path: '/rest/v1/students',
    method: 'POST',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Prefer': 'resolution=merge-duplicates'
    }
  }, student);

  if (res.statusCode !== 200 && res.statusCode !== 201 && res.statusCode !== 204) {
    // Return conflict detail so caller can handle noTes conflict
    return { success: false, statusCode: res.statusCode, body: res.body || {} };
  }
  return { success: true };
}

async function deleteStudentFromSupabase(id) {
  const res = await httpsRequest({
    hostname: SUPABASE_HOST,
    path: `/rest/v1/students?id=eq.${encodeURIComponent(id)}`,
    method: 'DELETE',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
    }
  });
  return res.statusCode === 204 || res.statusCode === 200;
}

async function updateStudentHijrahSyncStatus(id, currentData, hijrahStatusNote) {
  const updatedData = {
    ...(currentData || {}),
    hijrahSyncedAt: new Date().toISOString(),
    hijrahMilestone: hijrahStatusNote
  };

  await httpsRequest({
    hostname: SUPABASE_HOST,
    path: `/rest/v1/students?id=eq.${encodeURIComponent(id)}`,
    method: 'PATCH',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal'
    }
  }, { data: updatedData });
}

async function sendMilestoneToHijrah(id, action) {
  const res = await httpsRequest({
    hostname: HIJRAH_HOST,
    path: `/api/v1/pendaftaran/${encodeURIComponent(id)}/milestone`,
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + HIJRAH_TOKEN,
      'Content-Type': 'application/json'
    }
  }, { action });

  return res;
}

async function sync() {
  try {
    if (TARGET_LEMBAGA_FILTER.size > 0) {
      console.log(`-> Filter lembaga aktif: ${Array.from(TARGET_LEMBAGA_FILTER).join(', ')}`);
    } else {
      console.log('-> Filter lembaga: SEMUA');
    }

    const hijrahList = await fetchHijrahPendaftaran();
    console.log(`-> Ditemukan ${hijrahList.length} pendaftar di Hijrah API.`);

    const filteredHijrahList = hijrahList.filter(item => {
      const unitId = item.unit?.id || '';
      const lembagaInfo = UNIT_LEMBAGA_MAP[unitId] || { code: 'SDITA' };
      return isTargetLembaga(lembagaInfo.code);
    });
    console.log(`-> Diproses ${filteredHijrahList.length} pendaftar setelah filter lembaga.`);

    const existingStudents = await fetchExistingSupabaseStudents();
    console.log(`-> Ditemukan ${existingStudents.length} santri di database Supabase SPMB.`);

    const maxMap = calculateMaxNumbers(existingStudents);
    console.log('-> Nomor tes terakhir per lembaga:', maxMap);

    const existingIdMap = new Map();
    const existingNameMap = new Map();
    const existingNikMap = new Map();
    const existingNoTesSet = new Set();

    existingStudents.forEach(s => {
      if (s.id) existingIdMap.set(s.id, s);
      if (s.noTes) existingNoTesSet.add(s.noTes);
      if (!isTargetLembaga(s.lembaga)) return;
      const name = (s.data?.namaSiswa || '').toLowerCase().trim();
      if (name) existingNameMap.set(name, s);
      const cleanNik = String(s.data?.nik || '').replace(/\D/g, '');
      if (cleanNik) existingNikMap.set(cleanNik, s);
    });

    let createdCount = 0;
    let updatedCount = 0;

    console.log('\n[3/5] Melakukan mapping dan PULL data pendaftaran dari Hijrah...');

    for (const item of filteredHijrahList) {
      const hijrahId = item.id;
      const nama = (item.identitas?.nama || '').trim();
      const cleanNik = String(item.data_sensitif?.nik || '').replace(/\D/g, '');
      const unitId = item.unit?.id || '';

      const lembagaInfo = UNIT_LEMBAGA_MAP[unitId] || {
        code: 'SDITA',
        name: "SD Islam Tahfizh Al-Qur'an At-Tauhid"
      };

      // Cek apakah sudah ada di database
      const existing = existingIdMap.get(hijrahId) ||
                       (cleanNik ? existingNikMap.get(cleanNik) : null) ||
                       (nama ? existingNameMap.get(nama.toLowerCase()) : null);

      let targetId = hijrahId;
      let targetNoTes = existing?.noTes || '';

      if (!targetNoTes) {
        // Increment until we find a noTes that doesn't already exist
        do {
          maxMap[lembagaInfo.code] = (maxMap[lembagaInfo.code] || 1000) + 1;
          const seq = String(maxMap[lembagaInfo.code]).padStart(3, '0');
          targetNoTes = `${lembagaInfo.code}-2027-${seq}`;
        } while (existingNoTesSet.has(targetNoTes));
        existingNoTesSet.add(targetNoTes);
      }

      // Format data santri
      const jk = item.identitas?.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki';
      const ayah = item.data_sensitif?.orang_tua?.ayah;
      const ibu = item.data_sensitif?.orang_tua?.ibu;
      const namaOrtu = (ayah?.nama || ibu?.nama || '').trim();
      const kontak = item.data_sensitif?.telepon || ayah?.telepon || ibu?.telepon || '';
      const alamat = item.data_sensitif?.alamat || ayah?.alamat || ibu?.alamat || '';

      // Tentukan status asrama
      const statusAsramaRaw = String(item.status_asrama || '').toLowerCase().trim();
      const isAsrama = statusAsramaRaw.length > 0 && statusAsramaRaw.includes('asrama') && !statusAsramaRaw.includes('non');
      const asramaVal = isAsrama ? 'ASRAMA' : 'NON ASRAMA';

      // Tanggal tes
      let tanggalTesFormatted = '';
      let jamTesFormatted = '';
      if (item.tanggal_tes) {
        try {
          const dt = new Date(item.tanggal_tes);
          tanggalTesFormatted = dt.toISOString().split('T')[0];
          jamTesFormatted = dt.toTimeString().slice(0, 5);
        } catch (e) {}
      }

      const spmbRow = {
        id: targetId,
        noTes: targetNoTes,
        lembaga: lembagaInfo.code,
        lembagaName: lembagaInfo.name,
        kelulusan: existing?.kelulusan || null,
        status: existing?.status || 'BELUM DIUJI',
        penguji: existing?.penguji || '',
        createdAt: item.tanggal_pendaftaran || new Date().toISOString(),
        mathCorrect: existing?.mathCorrect || 0,
        hafalanBenar: existing?.hafalanBenar || 0,
        nilaiAkhir: existing?.nilaiAkhir || 0,
        catatanPenguji: existing?.catatanPenguji || (alamat ? `Alamat: ${alamat}` : ''),
        riwayatPenyakit: existing?.riwayatPenyakit || (item.data_sensitif?.penyakit_pernah_diderita || ''),
        pekerjaanOrangTua: existing?.pekerjaanOrangTua || (ayah?.pekerjaan || ibu?.pekerjaan || ''),
        data: {
          ...(existing?.data || {}),
          namaSiswa: nama || 'Calon Santri',
          jenisKelamin: jk,
          tempatLahir: item.data_sensitif?.tempatLahir || item.data_sensitif?.tempat_lahir || '',
          tanggalLahir: item.data_sensitif?.tanggalLahir || item.data_sensitif?.tanggal_lahir || '',
          nik: cleanNik || existing?.data?.nik || '',
          nisn: (item.data_sensitif?.nisn || item.data_sensitif?.nisn_siswa || '').toString().trim() || existing?.data?.nisn || '',
          namaOrangTua: namaOrtu || '',
          kontakOrtu: kontak,
          asrama: asramaVal,
          alumni: isAlumniSekolahAsal(item.data_sensitif?.sekolah_asal) ? 'YA' : 'TIDAK',
          sekolahAsal: item.data_sensitif?.sekolah_asal?.nama || '',
          unitId: unitId,
          unitName: (unitId === '44c7c541-cd67-5bf2-839f-7ddbb8816d6f' || String(item.unit?.nama || '').toUpperCase().includes('TK')) ? 'TK' : 'SD',
          tanggalTes: tanggalTesFormatted,
          jamTes: jamTesFormatted,
          petugas: (existing?.data?.petugas && existing.data.petugas !== 'Hijrah API Sync') 
            ? existing.data.petugas 
            : (namaOrtu ? `Wali Santri (${namaOrtu})` : 'Pendaftaran Online')
        },
        penilaianAnak: existing?.penilaianAnak || {},
        penilaianOrtu: existing?.penilaianOrtu || {}
      };

      // Upsert with retry on noTes conflict
      let upsertResult = await upsertStudentToSupabase(spmbRow);
      if (!upsertResult.success && upsertResult.body?.code === '23505' && String(upsertResult.body?.details || '').includes('noTes')) {
        // noTes conflict: generate a new unique noTes and retry
        do {
          maxMap[lembagaInfo.code] = (maxMap[lembagaInfo.code] || 1000) + 1;
          const seq = String(maxMap[lembagaInfo.code]).padStart(3, '0');
          targetNoTes = `${lembagaInfo.code}-2027-${seq}`;
        } while (existingNoTesSet.has(targetNoTes));
        existingNoTesSet.add(targetNoTes);
        spmbRow.noTes = targetNoTes;
        console.log(`  [RETRY] noTes conflict, assign baru: ${targetNoTes}`);
        upsertResult = await upsertStudentToSupabase(spmbRow);
      }
      if (!upsertResult.success) {
        throw new Error(`Supabase Upsert error (HTTP ${upsertResult.statusCode}): ${JSON.stringify(upsertResult.body)}`);
      }

      if (existing) {
        console.log(`[UPDATE] ${nama} (${targetNoTes}) - ID: ${targetId}`);
        updatedCount++;
      } else {
        console.log(`[CREATE] ${nama} (${targetNoTes}) - ID: ${targetId} -> SIAP DIUJI`);
        createdCount++;
      }
    }

    if (PULL_ONLY) {
      console.log('\n[4/5] Mode pull-only: tahap hapus dan push milestone dilewati.');
      console.log(`Total Pendaftar Hijrah : ${hijrahList.length}`);
      console.log(`Pendaftar Diproses     : ${filteredHijrahList.length}`);
      console.log(`Santri Baru Ditambah   : ${createdCount}`);
      console.log(`Santri Diperbarui      : ${updatedCount}`);
      return;
    }

    // Hapus calon santri yang sudah dihapus dari sistem Hijrah API
    const activeHijrahIds = new Set(filteredHijrahList.map(h => h.id));
    let deletedCount = 0;
    for (const s of existingStudents) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.id);
      if (isUuid && isTargetLembaga(s.lembaga) && !activeHijrahIds.has(s.id)) {
        const nama = s.data?.namaSiswa || s.id;
        console.log(`[DELETE] Calon santri dihapus di Hijrah -> Hapus dari SiPAKSa: ${nama} (${s.noTes}) - ID: ${s.id}`);
        await deleteStudentFromSupabase(s.id);
        deletedCount++;
      }
    }

    console.log('\n[4/5] Melakukan PUSH milestone hasil tes ke Hijrah API...');
    // Ambil data terbaru setelah sync
    const currentStudents = await fetchExistingSupabaseStudents();
    const evaluatedStudents = currentStudents.filter(s => s.status === 'SUDAH DIUJI' && isTargetLembaga(s.lembaga));
    console.log(`-> Ditemukan ${evaluatedStudents.length} santri yang SUDAH DIUJI.`);

    let pushSuccessCount = 0;
    let pushFailedCount = 0;

    for (const s of evaluatedStudents) {
      const nama = s.data?.namaSiswa || 'Santri';
      const id = s.id;
      const kelulusan = String(s.kelulusan || '').toUpperCase().trim();
      const isLulus = kelulusan === 'LULUS';

      // Pastikan ID valid UUID (bukan format lama non-UUID)
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (!isUuid) {
        console.log(`  [-] Lewati ${nama} (ID ${id} bukan ID pendaftaran Hijrah)`);
        continue;
      }

      console.log(`  -> Mengirim status tes untuk: ${nama} (${s.noTes}) - Nilai: ${s.nilaiAkhir}, Kelulusan: ${kelulusan}`);

      // 1. Kirim action 'tes'
      const resTes = await sendMilestoneToHijrah(id, 'tes');
      if (resTes.statusCode !== 200) {
        console.error(`     [GAGAL] action: tes untuk ${nama} (HTTP ${resTes.statusCode}): ${resTes.raw}`);
        pushFailedCount++;
        continue;
      }

      let syncMilestoneNote = 'tes';

      // 2. Jika LULUS, kirim action 'lulus'
      if (isLulus) {
        const resLulus = await sendMilestoneToHijrah(id, 'lulus');
        if (resLulus.statusCode === 200) {
          console.log(`     [BERHASIL] action: tes + lulus -> Tersinkron di Hijrah`);
          syncMilestoneNote = 'tes + lulus';
          pushSuccessCount++;
        } else {
          console.error(`     [GAGAL] action: lulus untuk ${nama} (HTTP ${resLulus.statusCode}): ${resLulus.raw}`);
          pushFailedCount++;
        }
      } else {
        console.log(`     [BERHASIL] action: tes -> Tersinkron di Hijrah (${kelulusan})`);
        pushSuccessCount++;
      }

      // Update metadata sinkronisasi di Supabase
      try {
        await updateStudentHijrahSyncStatus(id, s.data, syncMilestoneNote);
      } catch (e) {}
    }

    console.log('\n[5/5] Sinkronisasi Dua Arah Selesai!');
    console.log(`========================================`);
    console.log(`Total Pendaftar Hijrah : ${hijrahList.length}`);
    console.log(`Pendaftar Diproses     : ${filteredHijrahList.length}`);
    console.log(`Santri Baru Ditambah   : ${createdCount}`);
    console.log(`Santri Diperbarui      : ${updatedCount}`);
    console.log(`Santri Dihapus         : ${deletedCount}`);
    console.log(`Milestone Terkirim     : ${pushSuccessCount}`);
    if (pushFailedCount > 0) {
      console.log(`Milestone Gagal        : ${pushFailedCount}`);
    }
    console.log(`========================================\n`);

  } catch (error) {
    console.error('Error saat sinkronisasi:', error);
    process.exit(1);
  }
}

sync();
