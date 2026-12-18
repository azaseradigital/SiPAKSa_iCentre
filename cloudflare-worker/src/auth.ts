/**
 * auth.ts
 * Verifikasi Firebase ID Token menggunakan Google public keys.
 *
 * Firebase JWT dikirim dari React app sebagai:
 * Authorization: Bearer <firebase_id_token>
 *
 * Kita verifikasi signature menggunakan Google's public keys
 * tanpa dependency eksternal (pure Web Crypto API).
 */

export interface DecodedToken {
  uid: string;
  email?: string;
  /** Claim `name` dari sign-in Google — dipakai antara lain oleh SSO Mootaba'ah. */
  name?: string;
  role?: string;
  exp: number;
  iat: number;
}

// Google's JWK endpoint untuk Firebase Auth. JWK dapat langsung diimpor oleh
// Web Crypto, tidak seperti sertifikat X.509 PEM yang memerlukan parser ASN.1.
const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

// Cache keys in memory (Worker memory, per-isolate)
type GoogleSigningJwk = JsonWebKey & { kid?: string };

let cachedKeys: GoogleSigningJwk[] | null = null;
let keysExpiry = 0;

async function getGoogleKeys(): Promise<GoogleSigningJwk[]> {
  const now = Date.now();
  if (cachedKeys && now < keysExpiry) return cachedKeys;

  const resp = await fetch(GOOGLE_JWKS_URL);
  if (!resp.ok) throw new Error('Failed to fetch Google signing keys');

  // Parse cache-control max-age
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1]) * 1000 : 3600 * 1000;

  const body = await resp.json() as { keys?: GoogleSigningJwk[] };
  if (!Array.isArray(body.keys)) throw new Error('Google signing keys response is invalid');

  cachedKeys = body.keys;
  keysExpiry = now + maxAge;
  return cachedKeys;
}

function base64urlDecode(str: string): Uint8Array {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  return new Uint8Array([...binary].map(char => char.charCodeAt(0)));
}

function parseJwt(token: string): { header: any; payload: any; signingInput: string; signatureBytes: Uint8Array } {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid JWT format');

  const header = JSON.parse(new TextDecoder().decode(base64urlDecode(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(base64urlDecode(parts[1])));
  const signingInput = parts[0] + '.' + parts[1];
  const signatureBytes = base64urlDecode(parts[2]);

  return { header, payload, signingInput, signatureBytes };
}

async function importGoogleSigningKey(jwk: GoogleSigningJwk): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

/**
 * Verifikasi Firebase ID token.
 * Returns decoded payload jika valid, throws jika invalid.
 *
 * PROJECT_ID harus cocok dengan Firebase project Anda.
 */
export async function verifyFirebaseToken(
  token: string,
  projectId: string | string[]
): Promise<DecodedToken> {
  const { header, payload, signingInput, signatureBytes } = parseJwt(token);

  // Basic claims validation
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== 'RS256') throw new Error('Unsupported JWT algorithm');
  if (!header.kid) throw new Error('Missing key ID');
  if (payload.exp < now) throw new Error('Token expired');
  if (payload.iat > now + 60) throw new Error('Token issued in the future');

  const allowedProjectIds = Array.isArray(projectId) ? projectId : [projectId];
  if (!allowedProjectIds.includes(payload.aud)) {
    throw new Error(`Invalid audience: expected one of [${allowedProjectIds.join(', ')}] but got '${payload.aud}'`);
  }
  if (!allowedProjectIds.some(pid => payload.iss === `https://securetoken.google.com/${pid}`)) {
    throw new Error('Invalid issuer');
  }
  if (!payload.sub) throw new Error('Missing subject');

  // Signature verification
  const keys = await getGoogleKeys();
  const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) throw new Error('Unknown key ID');

  const key = await importGoogleSigningKey(jwk);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    signatureBytes,
    new TextEncoder().encode(signingInput)
  );
  if (!valid) throw new Error('Invalid signature');

  return {
    uid: payload.sub,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    exp: payload.exp,
    iat: payload.iat,
  };
}

/**
 * Extract dan verify token dari request.
 * Returns null jika tidak ada token (anonymous / public endpoint).
 * Throws jika token ada tapi invalid.
 */
export async function getAuthUser(
  request: Request,
  projectId: string | string[]
): Promise<DecodedToken | null> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  return verifyFirebaseToken(token, projectId);
}
