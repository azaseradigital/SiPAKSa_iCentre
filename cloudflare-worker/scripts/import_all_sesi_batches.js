const { execSync } = require('child_process');
const path = require('path');

const startBatch = 2;
const endBatch = 36;

console.log(`Starting execution of sesi_batch_${startBatch}.sql to sesi_batch_${endBatch}.sql...`);

for (let b = startBatch; b <= endBatch; b++) {
  const fileName = `scripts/sesi_sql/sesi_batch_${b}.sql`;
  process.stdout.write(`[${b}/${endBatch}] Executing ${fileName}... `);
  try {
    const cmd = `npx wrangler d1 execute sipaksa --remote --file=${fileName}`;
    const stdout = execSync(cmd, { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', stdio: 'pipe' });
    const match = stdout.match(/Executed (\d+) queries/);
    console.log(`✓ OK (${match ? match[0] : 'done'})`);
  } catch (err) {
    console.log(`\n✗ Error on batch ${b}:`, err.message);
    if (err.stdout) console.log(err.stdout.substring(0, 300));
    if (err.stderr) console.error(err.stderr.substring(0, 300));
    process.exit(1);
  }
}

console.log('\nAll 36 batches of sesi_ujian imported successfully!');
