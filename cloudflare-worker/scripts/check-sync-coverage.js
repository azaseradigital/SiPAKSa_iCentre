/**
 * check-sync-coverage.js
 * Cek apakah setiap update/remove ke students Firebase
 * sudah diikuti syncStudentUpdate/syncStudentDelete
 */
const fs   = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SRC = path.resolve(__dirname, '../../src');
const SKIP = ['studentSyncService.ts','faceRecognitionService.ts','faceRecognitionServiceV2.ts',
              'googleAuthService.ts','absensiService.ts','laporanMusyrifService.ts','spmbService.ts'];

function walk(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walk(full));
    else if (/\.(tsx?|ts)$/.test(entry.name)) result.push(full);
  }
  return result;
}

const missing = [];
const covered = [];

for (const file of walk(SRC)) {
  const name = path.basename(file);
  if (SKIP.includes(name)) continue;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!/(update|remove)\(ref\(rtdb.*`students\//.test(line)) continue;
    // Check next 2 lines for sync call
    const ctx = (lines[i+1] || '') + (lines[i+2] || '');
    if (/syncStudent/.test(ctx) || /syncStudent/.test(line)) {
      covered.push(`${name}:${i+1}`);
    } else {
      missing.push({ file: name, line: i+1, code: line.trim().slice(0, 80) });
    }
  }
}

console.log(`\n✅ COVERED (${covered.length}):`);
covered.forEach(c => console.log('  ', c));

console.log(`\n❌ MISSING SYNC (${missing.length}):`);
if (missing.length === 0) {
  console.log('  None! All student writes are synced to D1 🎉');
} else {
  missing.forEach(m => console.log(`  ${m.file}:${m.line}  →  ${m.code}`));
}
