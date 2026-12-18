/**
 * mootabaahSsoService.ts
 *
 * Single Sign-On (SSO) Bridge antara SiPAKSa iCentre dan Mootabaah.
 * Memungkinkan pengguna/guru yang sudah login di SiPAKSa langsung masuk
 * ke Mootabaah tanpa perlu login ulang menggunakan akun Google yang sama.
 *
 * Token yang diserahkan adalah Firebase custom token untuk project `mootabaah`
 * yang dicetak Worker lewat `POST /api/sso/mootabaah` (lihat utils/externalHandoff.ts).
 * ID token SiPAKSa sendiri tidak dipakai karena app Mootabaah berada di Firebase
 * project yang berbeda, sehingga token itu selalu ditolak di sana.
 *
 * Mendukung 2 metode handover:
 * 1. URL Hash Fragment Handover (aman dari server log: #sso_token=...)
 * 2. Cross-origin postMessage Handshake (untuk iframe & popup window)
 */

import { auth } from '@/firebase-config';
import {
  buildMootabaahHandoffUrl,
  clearMootabaahSsoTicket,
  getMootabaahSsoTicket,
  openExternalLink,
} from '@/utils/externalHandoff';

export const MOOTABAAH_WEB_URL = 'https://mootabaah.pages.dev';
export const MOOTABAAH_LEGACY_URL = 'https://data-tahfidz.pages.dev';

/** Origin yang boleh meminta/menerima sesi. Harus sama persis, bukan awalan. */
const SSO_ALLOWED_ORIGINS = [
  'https://mootabaah.pages.dev',
  'https://data-tahfidz.pages.dev',
  'http://localhost:5173',
  'http://localhost:3000',
];

export interface SsoUserPayload {
  token: string;
  projectId: string;
  email: string;
  displayName: string;
  uid: string;
  timestamp: number;
}

export const mootabaahSsoService = {
  /**
   * Menghasilkan URL Mootaba'ah beserta sesi login aktif.
   * Bila sesi belum bisa disiapkan (belum login / Worker menolak), URL polos
   * dikembalikan supaya aplikasi tujuan tetap terbuka dan user login seperti biasa.
   * `alasan` dipakai layar untuk menjelaskan kegagalan tanpa menampilkannya
   * sebagai teks panjang kepada guru.
   */
  async generateSsoUrl(baseUrl: string = MOOTABAAH_WEB_URL): Promise<{ url: string; alasan: string }> {
    const user = auth.currentUser;
    if (!user) return { url: baseUrl, alasan: 'Sesi SiPAKSa belum siap (Firebase belum selesai memulihkan login).' };

    try {
      return { url: await buildMootabaahHandoffUrl(baseUrl, user), alasan: '' };
    } catch (err) {
      console.warn('[MootabaahSSO] Gagal menyiapkan sesi SSO:', err);
      clearMootabaahSsoTicket();
      return { url: baseUrl, alasan: err instanceof Error ? err.message : String(err) };
    }
  },

  /**
   * Buka Mootabaah di tab baru dengan sesi login Google otomatis.
   * Tab dibuka sinkron di dalam klik agar tidak hilang diblokir popup blocker.
   */
  async openMootabaahSso(baseUrl: string = MOOTABAAH_WEB_URL): Promise<void> {
    await openExternalLink(baseUrl, auth.currentUser);
  },

  /**
   * Mendapatkan payload autentikasi saat ini untuk komunikasi postMessage
   */
  async getAuthPayload(): Promise<SsoUserPayload | null> {
    const user = auth.currentUser;
    if (!user) return null;
    try {
      const ticket = await getMootabaahSsoTicket(user);
      return {
        token: ticket.customToken,
        projectId: ticket.projectId,
        email: ticket.email,
        displayName: ticket.name,
        uid: ticket.uid,
        timestamp: Date.now(),
      };
    } catch (err) {
      console.warn('[MootabaahSSO] getAuthPayload error:', err);
      clearMootabaahSsoTicket();
      return null;
    }
  },

  /**
   * Mengaktifkan pendengar pesan (postMessage listener) untuk iframe atau popup Mootabaah.
   * Saat Mootabaah meminta autentikasi, SiPAKSa otomatis merespons dengan token aktif.
   */
  initPostMessageBridge(): () => void {
    const handleMessage = async (event: MessageEvent) => {
      if (!SSO_ALLOWED_ORIGINS.includes(event.origin)) {
        return;
      }

      if (event.data && event.data.type === 'MOOTABAAH_REQUEST_SSO_AUTH') {
        const payload = await this.getAuthPayload();
        if (payload && event.source) {
          (event.source as Window).postMessage(
            {
              type: 'MOOTABAAH_SSO_AUTH_SUCCESS',
              payload,
            },
            event.origin
          );
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  },
};
