// Diagnostik: apakah service account `mootabaah` sudah bisa membaca akun Auth,
// dan apakah Worker membalas tiket SSO. Tidak mencetak kunci maupun token.
import fs from 'node:fs';

const sa = JSON.parse(fs.readFileSync('../../service account mootabaah.json', 'utf8'));

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const now = Math.floor(Date.now() / 1000);
const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
const claim = b64url(JSON.stringify({
  iss: sa.client_email,
  scope: 'https://www.googleapis.com/auth/identitytoolkit',
  aud: 'https://oauth2.googleapis.com/token',
  iat: now,
  exp: now + 3600,
}));
const { createSign } = await import('node:crypto');
const signer = createSign('RSA-SHA256');
signer.update(`${head}.${claim}`);
const sig = b64url(signer.sign(sa.private_key));

const tok = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: `${head}.${claim}.${sig}`,
  }),
}).then(r => r.json());

if (!tok.access_token) {
  console.log('OAuth GAGAL:', JSON.stringify(tok).slice(0, 300));
  process.exit(1);
}
console.log('OAuth: OK (access_token didapat)');

const probes = [
  ['email belum dipakai', { email: ['tidak-ada-xyz@contoh.invalid'] }],
  ['email admin', { email: ['ponpesic.attauhid@gmail.com'] }],
];

for (const [label, body] of probes) {
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/projects/mootabaah/accounts:lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok.access_token}` },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  console.log(`lookup (${label}) -> HTTP ${r.status} | ${t.slice(0, 400)}`);
}
