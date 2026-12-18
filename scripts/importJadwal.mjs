/**
 * IMPORTER JADWAL PELAJARAN — SMPITA At-Tauhid
 * Membaca jadwal guru.xlsx, jadwal tahfizh.xlsx, jadwal wali kelas.xlsx
 * lalu push data Guru, Mapel, Kelas, dan Alokasi JP ke Firestore
 *
 * Jalankan: node scripts/importJadwal.mjs
 */

import XLSX from 'xlsx';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Firebase Admin Init ───────────────────────────────────────────────
// Cek apakah ada service account key
const SERVICE_ACCOUNT_PATH = path.join(__dirname, '../firebase-service-account.json');
if (!existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error('❌ File firebase-service-account.json tidak ditemukan!');
  console.error('   Download dari: Firebase Console → Project Settings → Service Accounts → Generate new private key');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(SERVICE_ACCOUNT_PATH, 'utf8'));
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

// ── Konstanta ────────────────────────────────────────────────────────
const INSTITUSI = 'SMPITA';
const TAHUN_AJARAN = '2026/2027';
const SEMESTER = 'Ganjil';

// Daftar kelas dari header Excel
const KELAS_COLS = ['VIIA','VIIB','VIIC','VIIIA','VIIIB','VIIIC','VIIID','IXA','IXB','IXC'];
const KELAS_COL_START = 4; // kolom index ke-4 (0-based) = VIIA

// Mapping kategori mapel
const KATEGORI_MAP = {
  'tahfidz': 'Tahfizh', 'tahfizh': 'Tahfizh', 'tahfizh pagi': 'Tahfizh',
  'tahfidz pagi': 'Tahfizh', 'tahfidz sore': 'Tahfizh',
  'aqidah': 'Diniyyah', 'fiqih': 'Diniyyah', 'adab akhlak': 'Diniyyah',
  'nahwu': 'Diniyyah', 'shorof': 'Diniyyah', 'syarah hadits': 'Diniyyah',
  'hadits': 'Diniyyah', 'pai': 'Diniyyah', 'qiroah': 'Diniyyah',
  'bahasa arab': 'Bahasa', 'bahasa inggris': 'Bahasa', 'bahasa indonesia': 'Bahasa',
  'matematika': 'Umum', 'ipa': 'Umum', 'ips': 'Umum', 'ppkn': 'Umum',
  'informatika': 'Umum', 'pkn': 'Umum', 'seni': 'Umum', 'prakarya': 'Praktik',
  'pjok': 'Olahraga', 'penjasorkes': 'Olahraga', 'olahraga': 'Olahraga',
};

const WARNA_LIST = [
  '#3b82f6','#22c55e','#a855f7','#f59e0b','#f97316','#06b6d4',
  '#ef4444','#ec4899','#14b8a6','#8b5cf6','#84cc16','#0ea5e9',
  '#6366f1','#d97706','#9333ea','#10b981','#f43f5e','#64748b',
  '#0891b2','#7c3aed',
];

let warnaIdx = 0;
const nextWarna = () => WARNA_LIST[warnaIdx++ % WARNA_LIST.length];

const mkId = (str) => str.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/__+/g, '_');

// ── State ────────────────────────────────────────────────────────────
const guruMap = new Map();   // nama → JadwalGuru
const mapelMap = new Map();  // namaMapel lower → JadwalMapel
const kelasMap = new Map();  // kodeKelas → JadwalKelas
const alokasiList = [];

// ── Helper: parse satu file Excel ───────────────────────────────────
function parseExcel(filePath) {
  const wb = XLSX.readFile(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
}

// ── Helper: cari baris header kelas ─────────────────────────────────
function findHeaderRow(rows) {
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r && r.some(c => typeof c === 'string' && c.toUpperCase().includes('VIIA'))) {
      return i - 1; // baris sebelumnya adalah header nama kolom
    }
  }
  return -1;
}

// ── Pastikan kelas ada ───────────────────────────────────────────────
function ensureKelas() {
  const tingkatMap = {
    'VII': '7', 'VIII': '8', 'IX': '9'
  };
  KELAS_COLS.forEach(kode => {
    if (!kelasMap.has(kode)) {
      const tingkat = kode.replace(/[A-Z]$/,'');
      const rombel = kode.replace(/^(VII|VIII|IX)/, '');
      kelasMap.set(kode, {
        id: mkId(`kelas_${kode}`),
        kodeKelas: kode,
        namaKelas: `Kelas ${kode}`,
        tingkat: tingkatMap[tingkat] || tingkat,
        rombel,
        institusi: INSTITUSI,
        tahunAjaran: TAHUN_AJARAN,
        waliKelasId: '',
      });
    }
  });
}

// ── Ensure guru ada ──────────────────────────────────────────────────
function ensureGuru(namaRaw, jabatan) {
  const nama = namaRaw.trim();
  if (guruMap.has(nama)) return guruMap.get(nama);
  const guru = {
    id: mkId(`guru_${nama}`),
    kodeGuru: nama.split(/\s+/).map(w => w[0]).join('').toUpperCase().substring(0, 4),
    nama,
    email: `${mkId(nama.split(',')[0])}@attauhid.sch.id`,
    jabatan: jabatan || 'Guru Mapel',
    institusi: [INSTITUSI],
    status: 'aktif',
    warna: nextWarna(),
    maksimalJamHari: 8,
    maksimalJamMinggu: 48,
    hariLibur: [],
    jamTidakBersedia: [],
    mapelDiampu: [],
  };
  guruMap.set(nama, guru);
  return guru;
}

// ── Ensure mapel ada ─────────────────────────────────────────────────
function ensureMapel(namaRaw) {
  const nama = namaRaw.trim().replace(/\r\n/g, ' ');
  const key = nama.toLowerCase();
  if (mapelMap.has(key)) return mapelMap.get(key);

  const kategoriKey = Object.keys(KATEGORI_MAP).find(k => key.includes(k)) || 'umum';
  const kategori = KATEGORI_MAP[kategoriKey] || 'Umum';

  const mapel = {
    id: mkId(`mapel_${nama}`),
    kode: nama.split(/\s+/).map(w => w[0]).join('').toUpperCase().substring(0, 5),
    namaMapel: nama,
    durasiPerJP: 45,
    kategori,
    prioritasPagi: kategori === 'Tahfizh',
    warna: nextWarna(),
    institusi: [INSTITUSI],
  };
  mapelMap.set(key, mapel);
  return mapel;
}

// ── Parse satu file jadwal ───────────────────────────────────────────
function parseJadwalFile(filePath, label) {
  console.log(`\n📂 Parsing: ${label}`);
  const rows = parseExcel(filePath);

  let headerRowIdx = findHeaderRow(rows);
  if (headerRowIdx < 0) {
    console.warn(`  ⚠️  Header kelas tidak ditemukan di ${label}`);
    return;
  }

  // Baris nama kolom (No, Nama, Jabatan, Mapel, Kelas...)
  const colHeaderRow = rows[headerRowIdx];
  // Baris sub-header kelas (VIIA, VIIB, ...)
  const kelasHeaderRow = rows[headerRowIdx + 1];

  console.log(`  Header row ${headerRowIdx}: ${JSON.stringify(colHeaderRow?.slice(0,6))}`);
  console.log(`  Kelas row ${headerRowIdx+1}: ${JSON.stringify(kelasHeaderRow?.slice(4,14))}`);

  // Mulai data dari baris setelah header kelas
  let currentNo = null;
  let currentNama = null;
  let currentJabatan = null;

  for (let i = headerRowIdx + 2; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every(c => c === null || c === undefined || c === '')) continue;

    // Skip baris total / footer
    const rowStr = JSON.stringify(row).toLowerCase();
    if (rowStr.includes('total') || rowStr.includes('mengetahui') || rowStr.includes('kepala')) continue;

    // Update current guru jika ada nomor
    if (row[0] !== null && row[0] !== undefined && !isNaN(Number(row[0]))) {
      currentNo = Number(row[0]);
      currentNama = row[1] ? String(row[1]).trim() : null;
      currentJabatan = row[2] ? String(row[2]).trim() : null;
    } else if (row[1] !== null && row[1] !== undefined && String(row[1]).trim()) {
      currentNama = String(row[1]).trim();
      currentJabatan = row[2] ? String(row[2]).trim() : currentJabatan;
    }

    if (!currentNama) continue;

    // Mapel di kolom 3
    const mapelNama = row[3] ? String(row[3]).trim().replace(/\r\n/g, ' ') : null;
    if (!mapelNama) continue;

    // Skip non-jadwal entries
    if (['ekstrakulikuler', 'pemadatan', 'total jam', 'ekstra'].some(k => mapelNama.toLowerCase().includes(k))) continue;

    const guru = ensureGuru(currentNama, currentJabatan);
    const mapel = ensureMapel(mapelNama);

    // Tambahkan mapel ke daftar mapel guru
    if (!guru.mapelDiampu.includes(mapel.id)) {
      guru.mapelDiampu.push(mapel.id);
    }

    // Baca JP per kelas
    for (let ki = 0; ki < KELAS_COLS.length; ki++) {
      const colIdx = KELAS_COL_START + ki;
      const jp = row[colIdx];
      if (jp !== null && jp !== undefined && !isNaN(Number(jp)) && Number(jp) > 0) {
        const kelasKode = KELAS_COLS[ki];
        const kelas = kelasMap.get(kelasKode);

        // Update wali kelas jika jabatan mengandung "wali kelas"
        if (currentJabatan && currentJabatan.toLowerCase().includes('wali kelas')) {
          const wkKelas = currentJabatan.toUpperCase().replace('WALI KELAS ', '').trim();
          if (kelasMap.has(wkKelas)) {
            kelasMap.get(wkKelas).waliKelasId = guru.id;
            kelasMap.get(wkKelas).waliKelasNama = guru.nama;
          }
        }

        const alokasiId = `${kelas?.id || kelasKode}_${mapel.id}_${guru.id}`;

        // Cek duplikat
        const existing = alokasiList.find(a => a.id === alokasiId);
        if (existing) {
          existing.jpPerMinggu = Math.max(existing.jpPerMinggu, Number(jp));
        } else {
          alokasiList.push({
            id: alokasiId,
            kelasId: kelas?.id || mkId(`kelas_${kelasKode}`),
            kelasKode,
            mapelId: mapel.id,
            guruId: guru.id,
            jpPerMinggu: Number(jp),
            tahunAjaran: TAHUN_AJARAN,
            semester: SEMESTER,
            institusi: INSTITUSI,
          });
        }
      }
    }
  }

  console.log(`  ✅ Parse selesai`);
}

// ── Push ke Firestore ─────────────────────────────────────────────────
async function pushToFirestore() {
  const batch_size = 400;

  // 1. Guru
  const guruList = [...guruMap.values()];
  console.log(`\n🔥 Push ${guruList.length} guru...`);
  for (let i = 0; i < guruList.length; i += batch_size) {
    const batch = db.batch();
    guruList.slice(i, i + batch_size).forEach(g => {
      batch.set(db.collection('jadwal_guru').doc(g.id), g, { merge: true });
    });
    await batch.commit();
  }
  console.log(`   ✅ ${guruList.length} guru tersimpan`);

  // 2. Mapel
  const mapelList = [...mapelMap.values()];
  console.log(`🔥 Push ${mapelList.length} mapel...`);
  for (let i = 0; i < mapelList.length; i += batch_size) {
    const batch = db.batch();
    mapelList.slice(i, i + batch_size).forEach(m => {
      batch.set(db.collection('jadwal_mapel').doc(m.id), m, { merge: true });
    });
    await batch.commit();
  }
  console.log(`   ✅ ${mapelList.length} mapel tersimpan`);

  // 3. Kelas
  const kelasList = [...kelasMap.values()];
  console.log(`🔥 Push ${kelasList.length} kelas...`);
  for (let i = 0; i < kelasList.length; i += batch_size) {
    const batch = db.batch();
    kelasList.slice(i, i + batch_size).forEach(k => {
      batch.set(db.collection('jadwal_kelas').doc(k.id), k, { merge: true });
    });
    await batch.commit();
  }
  console.log(`   ✅ ${kelasList.length} kelas tersimpan`);

  // 4. Alokasi
  console.log(`🔥 Push ${alokasiList.length} alokasi JP...`);
  for (let i = 0; i < alokasiList.length; i += batch_size) {
    const batch = db.batch();
    alokasiList.slice(i, i + batch_size).forEach(a => {
      batch.set(db.collection('jadwal_alokasi').doc(a.id), a, { merge: true });
    });
    await batch.commit();
  }
  console.log(`   ✅ ${alokasiList.length} alokasi JP tersimpan`);
}

// ── MAIN ─────────────────────────────────────────────────────────────
async function main() {
  console.log('🚀 IMPORTER JADWAL PELAJARAN — SMPITA At-Tauhid');
  console.log('━'.repeat(50));

  // Setup kelas terlebih dahulu
  ensureKelas();

  const BASE = path.join(__dirname, '../jadwal pelajran');

  // Parse ketiga file
  parseJadwalFile(path.join(BASE, 'jadwal wali kelas.xlsx'), 'Jadwal Wali Kelas');
  parseJadwalFile(path.join(BASE, 'jadwal guru.xlsx'), 'Jadwal Guru Mapel');
  parseJadwalFile(path.join(BASE, 'jadwal tahfizh.xlsx'), 'Jadwal Tahfizh');

  console.log('\n📊 Ringkasan Data:');
  console.log(`   Guru    : ${guruMap.size}`);
  console.log(`   Mapel   : ${mapelMap.size}`);
  console.log(`   Kelas   : ${kelasMap.size}`);
  console.log(`   Alokasi : ${alokasiList.length}`);

  console.log('\n💾 Push ke Firestore...');
  await pushToFirestore();

  console.log('\n✅ SELESAI! Semua data berhasil diimport ke Firestore.');
  console.log('   Buka halaman Jadwal Pelajaran → Master Data untuk memverifikasi.');
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
