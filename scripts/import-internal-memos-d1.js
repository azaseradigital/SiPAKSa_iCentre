'use strict';

/**
 * import-internal-memos-d1.js
 * Generate SQL import collection internal_memos ke D1 (sipaksa).
 *
 * Kolom base64 (logo/tanda tangan/stempel) bisa >100KB — melebihi batas
 * statement D1 (SQLITE_TOOBIG), jadi nilai besar dipecah menjadi
 * INSERT (nilai kosong) + beberapa UPDATE pengappend per chunk.
 *
 * Jalankan: node scripts/import-internal-memos-d1.js   (generate SQL saja)
 * Lalu:     npx wrangler d1 execute sipaksa --remote --yes --file <sql>
 *           (dari folder cloudflare-worker)
 */

const fs   = require('fs');
const path = require('path');

const BACKUP_FILE = path.join(__dirname, '../firebase-backup-icentre/firestore_all_2026-10-03.json');
const OUT_FILE    = path.join(__dirname, '../firebase-backup-icentre/sql_chunks/internal_memos_restored.sql');

const CHUNK_LIMIT = 60000; // batas aman per statement D1 (limit 100KB)

function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'number') return String(val);
  return "'" + String(val).replace(/'/g, "''") + "'";
}

const backup = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8'));
const docs = backup.collections?.internal_memos?.docs || [];
if (!docs.length) {
  console.error('❌ Tidak ada dokumen internal_memos di backup.');
  process.exit(1);
}

const SMALL_COLS = [
  'id', 'user_id', 'memo_number', 'document_title', 'subject',
  'from_field', 'to_field', 'date', 'opening', 'description',
  'signatory_name', 'signatory_role', 'status', 'tables',
  'mudir_name', 'show_mudir', 'show_from_to',
  'created_at', 'updated_at'
];
// Kolom besar (base64) — dipecah jika melebihi CHUNK_LIMIT
const BIG_COLS = [
  'signature_url', 'stamp_url',
  'mudir_signature_url', 'mudir_stamp_url',
  'logo_left_url', 'logo_right_url'
];

const FIELD_MAP = { from_field: 'from', to_field: 'to' }; // nama field di backup

const lines = [];

for (const d of docs) {
  const v = d.data || {};
  const get = (col) => v[FIELD_MAP[col] || col];

  const smallValues = SMALL_COLS.map(col => {
    if (col === 'id') return esc(d.id);
    if (col === 'show_mudir') return get(col) ? '1' : '0';
    if (col === 'show_from_to') return get(col) !== false ? '1' : '0';
    if (col === 'status') return esc(get(col) || 'draft');
    if (col === 'tables') return esc(JSON.stringify(get(col) || []));
    const val = get(col);
    return val === undefined || val === null ? 'NULL' : esc(val);
  });

  // Kolom besar: selalu mulai dari '' lalu diappend per chunk
  const bigEmpty = BIG_COLS.map(() => "''");

  lines.push(
    `INSERT OR IGNORE INTO internal_memos (${SMALL_COLS.concat(BIG_COLS).join(',')}) ` +
    `VALUES (${smallValues.concat(bigEmpty).join(',')});`
  );

  for (const col of BIG_COLS) {
    const raw = get(col);
    if (!raw) continue;
    const str = String(raw);
    if (str.length <= CHUNK_LIMIT) {
      lines.push(`UPDATE internal_memos SET ${col} = ${esc(str)} WHERE id = ${esc(d.id)};`);
      continue;
    }
    for (let i = 0; i < str.length; i += CHUNK_LIMIT) {
      const chunk = str.slice(i, i + CHUNK_LIMIT);
      lines.push(
        `UPDATE internal_memos SET ${col} = COALESCE(${col}, '') || ${esc(chunk)} WHERE id = ${esc(d.id)};`
      );
    }
  }
}

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, lines.join('\n'), 'utf8');

const stats = lines.map(l => l.length);
console.log('SQL dibuat:', OUT_FILE);
console.log('Statements :', lines.length);
console.log('Baris max  :', Math.max(...stats), 'bytes (batas D1 100KB)');
console.log('Dokumen    :', docs.length);
