/**
 * Buka link eksternal dari SiPAKSa.
 *
 * Ada dua aplikasi sibling yang butuh sesi SiPAKSa supaya user tidak login dua kali:
 *
 * - E-Koreksi: satu Firebase project dengan SiPAKSa, jadi ID token SiPAKSa langsung
 *   sah di sana. Dikirim lewat query string (`handoffToken`, dst.) seperti sebelumnya.
 * - Mootaba'ah: Firebase project sendiri (`mootabaah`), sehingga ID token SiPAKSa
 *   DITOLAK karena claim `aud` berbeda. Yang sah adalah custom token yang dicetak
 *   Worker (`POST /api/sso/mootabaah`), dikirim lewat hash fragment (`#sso_token=...`)
 *   agar tidak masuk access log server.
 *
 * Catatan penting: tab tujuan HARUS dibuka secara sinkron di dalam user gesture.
 * `window.open()` yang dipanggil setelah `await` dianggap bukan aksi user
 * sehingga diblokir popup blocker — gejalanya tombol terasa tidak merespons.
 */

const SIPAKSA_API_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

export interface ExternalHandoffUser {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

type HandoffTarget = 'e-koreksi' | 'mootabaah' | 'e-imtihan';

const HANDOFF_TARGETS: Array<{ target: HandoffTarget; pattern: RegExp }> = [
  { target: 'e-koreksi', pattern: /e-koreksi/i },
  { target: 'mootabaah', pattern: /mootabaah|data-tahfidz/i },
  { target: 'e-imtihan', pattern: /e-imtihan|imtihan/i },
];

export function handoffTargetFor(route: string): HandoffTarget | null {
  return HANDOFF_TARGETS.find(({ pattern }) => pattern.test(route))?.target ?? null;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length < 2) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

export async function getFirebaseHandoffToken(user: ExternalHandoffUser | null): Promise<string> {
  if (!user) {
    throw new Error('User tidak tersedia untuk handoff ke E-Koreksi.');
  }

  let idToken: string;
  try {
    // Token dari cache: hindari force refresh agar tab tidak menunggu lama.
    idToken = await user.getIdToken();
  } catch {
    idToken = await user.getIdToken(true);
  }

  const payload = decodeJwtPayload(idToken);
  if (!payload) {
    throw new Error('Token Firebase tidak valid untuk handoff E-Koreksi.');
  }

  const issuer = String(payload.iss || '');
  const audience = String(payload.aud || '');
  const isFirebaseIssuer = issuer.includes('securetoken.google.com') || issuer.includes('identitytoolkit.googleapis.com');
  const hasAudience = Boolean(audience) && audience !== 'anonymous' && audience !== 'anon' && audience !== 'undefined';

  if (!isFirebaseIssuer || !hasAudience) {
    throw new Error('Token yang dikirim bukan Firebase ID token yang valid.');
  }

  return idToken;
}

function buildHandoffUrl(route: string, user: ExternalHandoffUser, idToken: string): string {
  const targetUrl = new URL(route);
  targetUrl.searchParams.set('handoffToken', idToken);
  targetUrl.searchParams.set('handoffSource', 'sipaksa');
  targetUrl.searchParams.set('handoffUid', user.uid);
  targetUrl.searchParams.set('handoffEmail', user.email || '');
  targetUrl.searchParams.set('handoffName', user.displayName || user.email || 'User');
  return targetUrl.toString();
}

interface MootabaahSsoTicket {
  customToken: string;
  projectId: string;
  uid: string;
  email: string;
  name: string;
  /** Batas pakai ticket ini di jam klien, sudah dikurangi margin 5 menit. */
  expiresAt: number;
}

let cachedMootabaahTicket: { forUid: string; ticket: MootabaahSsoTicket } | null = null;

/**
 * Tukar sesi SiPAKSa menjadi custom token untuk Firebase project `mootabaah`.
 * Custom token hanya boleh dicetak service account project tujuan, jadi penukarannya
 * terjadi di Worker — browser tidak pernah memegang kunci itu.
 */
export async function getMootabaahSsoTicket(user: ExternalHandoffUser): Promise<MootabaahSsoTicket> {
  const now = Date.now();
  // Cache diikat ke uid: satu perangkat bisa dipakai bergantian oleh beberapa guru.
  if (cachedMootabaahTicket?.forUid === user.uid && cachedMootabaahTicket.ticket.expiresAt > now) {
    return cachedMootabaahTicket.ticket;
  }

  const idToken = await getFirebaseHandoffToken(user);
  const resp = await fetch(`${SIPAKSA_API_URL}/api/sso/mootabaah`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });

  const body = await resp.json().catch(() => null) as
    | { ok?: boolean; data?: Omit<MootabaahSsoTicket, 'expiresAt'> & { expiresIn?: number }; error?: string }
    | null;

  if (!resp.ok || !body?.data?.customToken) {
    cachedMootabaahTicket = null;
    throw new Error(body?.error || `Worker membalas HTTP ${resp.status}`);
  }

  const { expiresIn, ...ticket } = body.data;
  const lifetimeMs = Math.max(0, (expiresIn ?? 3600) - 300) * 1000;
  cachedMootabaahTicket = { forUid: user.uid, ticket: { ...ticket, expiresAt: now + lifetimeMs } };
  return cachedMootabaahTicket.ticket;
}

export function clearMootabaahSsoTicket(): void {
  cachedMootabaahTicket = null;
}

/** URL Mootaba'ah dengan sesi login di hash fragment (token tidak masuk log server). */
export async function buildMootabaahHandoffUrl(route: string, user: ExternalHandoffUser): Promise<string> {
  const ticket = await getMootabaahSsoTicket(user);
  const ssoParams = new URLSearchParams({
    sso_token: ticket.customToken,
    sso_project: ticket.projectId,
    uid: ticket.uid,
    email: ticket.email,
    name: ticket.name || '',
    src: 'sipaksa_icentre',
    t: String(Date.now()),
  });
  return `${route.replace(/\/+$/, '')}/#${ssoParams.toString()}`;
}

export async function openExternalLink(route: string, user: ExternalHandoffUser | null): Promise<void> {
  const target = handoffTargetFor(route);
  if (!target || !user) {
    window.open(route, '_blank', 'noopener,noreferrer');
    return;
  }

  // Buka tab kosong sekarang juga, selagi klik masih berlangsung.
  const tab = window.open('about:blank', '_blank');

  let targetUrl = route;
  try {
    targetUrl = target === 'mootabaah'
      ? await buildMootabaahHandoffUrl(route, user)
      : buildHandoffUrl(route, user, await getFirebaseHandoffToken(user));
  } catch (error) {
    console.warn(`Gagal menyiapkan handoff ke ${target}:`, error);
  }

  if (tab && !tab.closed) {
    tab.opener = null;
    tab.location.replace(targetUrl);
    return;
  }

  // Popup diblokir browser: pindah di tab yang sama supaya klik tetap direspons.
  window.location.assign(targetUrl);
}
