import type { Env } from '../types';

/**
 * Pembatas percobaan login wali. Endpoint wali anonim oleh desain; kunci
 * rahasianya cuma ID Santri/no. HP + tanggal lahir (atau Google ID token),
 * jadi tebak-tebakan dibatasi per identitas dan per IP per menit (baris lama
 * dibuang cron, lihat index.ts).
 */
const JENDELA_DETIK = 60;

export async function terlaluSering(env: Env, key: string, batas: number): Promise<boolean> {
  const sekarang = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `INSERT INTO wali_login_attempts (kunci, percobaan, jendela, updated_at)
     VALUES (?, 1, ?, ?)
     ON CONFLICT(kunci) DO UPDATE SET
       percobaan = CASE WHEN ? - wali_login_attempts.jendela < ? THEN wali_login_attempts.percobaan + 1 ELSE 1 END,
       jendela   = CASE WHEN ? - wali_login_attempts.jendela < ? THEN wali_login_attempts.jendela ELSE ? END,
       updated_at = excluded.updated_at`
  ).bind(
    key, sekarang, new Date().toISOString(),
    sekarang, JENDELA_DETIK, sekarang, JENDELA_DETIK, sekarang
  ).run();

  const row = await env.DB.prepare('SELECT percobaan FROM wali_login_attempts WHERE kunci = ?')
    .bind(key).first<{ percobaan: number }>();
  return Number(row?.percobaan ?? 0) > batas;
}
