import type { Env } from '../types';
import { importServiceAccountKey, type ServiceAccount } from '../routes/sso';

let cachedServiceAccount: ServiceAccount | null = null;

/** Service account project SiPAKSa dari secret Worker (custom token & lookup Auth). */
export async function serviceAccountFirebase(env: Env): Promise<ServiceAccount | null> {
  const raw = env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  let sa: { client_email?: string; private_key?: string };
  try {
    sa = JSON.parse(raw);
  } catch {
    console.warn('[firebaseAdmin] FIREBASE_SERVICE_ACCOUNT_KEY bukan JSON yang sah.');
    return null;
  }
  const email = String(sa.client_email || '').trim();
  const privateKey = String(sa.private_key || '').trim();
  if (!email || !privateKey) return null;
  if (cachedServiceAccount?.email === email) return cachedServiceAccount;
  try {
    cachedServiceAccount = await importServiceAccountKey(email, privateKey);
    return cachedServiceAccount;
  } catch (err: any) {
    console.warn('[firebaseAdmin] Kunci service account gagal diimpor:', err?.message);
    return null;
  }
}
