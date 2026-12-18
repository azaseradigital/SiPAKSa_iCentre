/**
 * Background Daemon Watcher: Sinkronisasi Otomatis SPMB SiPAKSa <-> Hijrah API
 * 
 * Menjalankan polling setiap 20 detik:
 * 1. Mendeteksi santri yang baru dinilai di SiPAKSa (status 'SUDAH DIUJI' tapi belum sync).
 * 2. Otomatis push milestone 'tes' dan 'lulus' ke Hijrah API secara instan.
 * 3. Menarik pendaftar baru dari Hijrah secara berkala setiap 5 menit.
 * 
 * Penggunaan:
 * npm run watch:hijrah
 * atau: node scripts/watchSpmbSync.cjs
 */

const { exec } = require('child_process');
const path = require('path');

function getForwardedArgs(argv) {
  const rawArg = argv.find(arg => arg.startsWith('--lembaga='));
  if (rawArg) {
    return [rawArg];
  }

  const argIndex = argv.findIndex(arg => arg === '--lembaga');
  if (argIndex >= 0 && argv[argIndex + 1]) {
    return ['--lembaga', argv[argIndex + 1]];
  }

  return [];
}

const forwardedArgs = getForwardedArgs(process.argv.slice(2));
const forwardedArgsText = forwardedArgs.map(arg => `"${arg}"`).join(' ');

console.log('====================================================');
console.log('🚀 SiPAKSa <-> Hijrah Auto-Sync Watcher Aktif');
console.log('   Memantau hasil tes baru setiap 5 detik...');
console.log('   Menarik pendaftar baru setiap 1 menit...');
console.log('   Catatan: watcher harus berjalan di server agar pull tetap aktif.');
if (forwardedArgs.length > 0) {
  console.log(`   Filter lembaga aktif: ${forwardedArgs.join(' ')}`);
}
console.log('====================================================\n');

let isRunning = false;
let pullCounter = 0;

function runSync() {
  if (isRunning) return;
  isRunning = true;

  pullCounter++;
  // Setiap 12 putaran (~1 menit), jalankan sync lengkap (tarik pendaftar baru + push)
  // Di putaran biasa (setiap 5 detik), jalankan push milestone
  const scriptName = pullCounter % 12 === 1 ? 'syncHijrahToSpmb.cjs' : 'pushMilestoneToHijrah.cjs';
  const scriptPath = path.join(__dirname, scriptName);
  const execCommand = `node "${scriptPath}"${forwardedArgsText ? ' ' + forwardedArgsText : ''}`;

  exec(execCommand, (error, stdout, stderr) => {
    isRunning = false;
    const out = stdout ? stdout.trim() : '';
    if (out.includes('[OK]') || out.includes('[BERHASIL]') || out.includes('[CREATE]')) {
      console.log(`[${new Date().toLocaleTimeString('id-ID')}] ${out}\n`);
    }
    if (error && stderr) {
      console.error(`[ERROR ${new Date().toLocaleTimeString('id-ID')}]:`, stderr.trim());
    }
  });
}

// Jalankan saat pertama start
runSync();

// Ulangi setiap 5 detik
setInterval(runSync, 5000);
