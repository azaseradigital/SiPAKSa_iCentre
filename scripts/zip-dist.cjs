const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

const zip = new JSZip();

function addDirectory(currentPath, zipFolder) {
  const items = fs.readdirSync(currentPath);
  for (const item of items) {
    const fullPath = path.join(currentPath, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      const subFolder = zipFolder.folder(item);
      addDirectory(fullPath, subFolder);
    } else {
      const data = fs.readFileSync(fullPath);
      zipFolder.file(item, data, {
        unixPermissions: '644'
      });
    }
  }
}

async function main() {
  const distPath = path.resolve(__dirname, '../dist');
  console.log('Packing dist from:', distPath);
  addDirectory(distPath, zip);

  console.log('Generating standard zip (UNIX platform for forward slashes)...');
  const outPath = path.resolve(__dirname, '../dist.zip');
  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX'
  });

  fs.writeFileSync(outPath, buffer);
  console.log(`Successfully generated dist.zip (${(buffer.length / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
