const QRCode = require('qrcode');
const path = require('path');

async function generate() {
  const publicDir = path.join(__dirname, '..', 'public');
  
  const locations = [
    { file: 'qr-ponpes.png', data: 'SIPAKSA:Ponpes IC At Tauhid' },
    { file: 'qr-sdita.png', data: 'SIPAKSA:SDITA' }
  ];

  for (const loc of locations) {
    const filePath = path.join(publicDir, loc.file);
    await QRCode.toFile(filePath, loc.data, {
      width: 300,
      margin: 2,
      color: { dark: '#534AB7', light: '#FFFFFF' }
    });
    console.log(`✅ Generated: ${filePath}`);
  }
}

generate().catch(err => { console.error('Error:', err); process.exit(1); });
