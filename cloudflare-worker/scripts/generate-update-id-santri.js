/**
 * generate-update-id-santri.js
 * Menghasilkan SQL UPDATE untuk set kolom id_santri & noTes
 * dari backup JSON (sesudah migration 003 dijalankan).
 *
 * Output: scripts/update-id-santri.sql
 */
const fs   = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const TODAY = new Date().toISOString().split('T')[0];
const INPUTS = [
  path.resolve(PROJECT_ROOT, `firebase-backup/backups/${TODAY}/students-${TODAY}.json`),
  path.resolve(__dirname, '../reverted_students_2025.json'),
];
const OUTPUT = path.resolve(__dirname, 'update-id-santri.sql');

function esc(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'string' && (v.trim() === '' || v.trim().toLowerCase() === 'null')) return 'NULL';
  if (typeof v === 'number' && !Number.isNaN(v)) return String(v);
  const s = String(v).replace(/'/g, "''");
  return `'${s}'`;
}
function toNullable(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') {
    const s = v.trim();
    if (s === '' || s.toLowerCase() === 'null') return null;
    return s;
  }
  if (typeof v === 'number') return Number.isNaN(v) ? null : v;
  return v;
}

let inputFile = INPUTS.find(fs.existsSync) || process.argv[2];
if (!inputFile) {
  console.error('❌ Input file tidak ditemukan'); process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
let rawList = [];
if (Array.isArray(raw.documents)) rawList = raw.documents;
else if (Array.isArray(raw)) rawList = raw.map((v,i)=>({id:v.id||String(i), data:v}));

let total = 0;
const lines = ['-- Auto: update id_santri + noTes dari backup JSON', ''];

for (const entry of rawList) {
  const src = entry.data || entry;
  const id = String(src.id || entry.id || '').trim();
  if (!id) continue;
  const id_santri = toNullable(src.id_santri || src.idSantri || src.noInduk);
  const noTes     = toNullable(src.noTes || src.no_test || src.noTesMasuk);
  if (id_santri == null && noTes == null) continue;
  lines.push(
    `UPDATE students SET id_santri = ${esc(id_santri)}, noTes = ${esc(noTes)} WHERE id = ${esc(id)};`
  );
  total++;
}

fs.writeFileSync(OUTPUT, lines.join('\n') + '\n');
console.log(`✅ ${total} UPDATE statements -> ${OUTPUT}`);
