const { execSync } = require('child_process');
const path = require('path');

// We need to run insert-sesi-ujian-6.sql to insert-sesi-ujian-32.sql
const startPart = 6;
const endPart = 32;

console.log(`Starting import of sesi_ujian from part ${startPart} to ${endPart}...`);

for (let i = startPart; i <= endPart; i++) {
  const fileName = `scripts/insert-sesi-ujian-${i}.sql`;
  console.log(`\n[${i}/${endPart}] Executing ${fileName}...`);
  try {
    const cmd = `npx wrangler d1 execute sipaksa --remote --file=${fileName}`;
    const stdout = execSync(cmd, { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', stdio: 'pipe' });
    // Look for Processed / Executed in output
    const match = stdout.match(/Executed (\d+) queries/);
    console.log(`✓ Part ${i} success: ${match ? match[0] : 'completed'}`);
  } catch (err) {
    console.error(`✗ Error importing part ${i}:`, err.message);
    if (err.stdout) console.log(err.stdout.substring(0, 300));
    if (err.stderr) console.error(err.stderr.substring(0, 300));
    console.log('Stopping loop due to error.');
    process.exit(1);
  }
}

console.log('\nAll remaining sesi_ujian imported successfully!');
