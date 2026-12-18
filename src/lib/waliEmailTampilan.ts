/**
 * waliEmailTampilan.ts — email akun yang boleh ditampilkan di portal wali.
 *
 * Akun wali era lama memakai alamat virtual `@ortu.icentre.id` yang bagian
 * lokalnya NIK (16 digit) atau nomor HP orang tua. NIK/HP tidak ditampilkan di
 * akun ortu; yang ditampilkan adalah email asli orang tua (data pendaftaran
 * Hijrah `students.emailOrtu`) atau email akun non-virtual (mis. Google).
 * Modul sengaja tanpa impor agar bisa diuji Node.
 */

const DOMAIN_ORTU = '@ortu.icentre.id';
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Domain internal/virtual yang bukan kotak surat asli. */
const DOMAIN_VIRTUAL = ['ortu.icentre.id', 'icentre.id', 'ict.id', 'ict.com'];

function bersihkanEmail(raw: unknown): string {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!email || !RE_EMAIL.test(email)) return '';
  return email;
}

function domainVirtual(email: string): boolean {
  const domain = email.split('@')[1] || '';
  return DOMAIN_VIRTUAL.some((v) => domain === v || domain.endsWith(`.${v}`));
}

/** Bagian lokal email `@ortu` era lama yang memuat NIK / nomor HP. */
export function lokalVirtualSensitif(lokal: string): boolean {
  const l = String(lokal ?? '').trim().toLowerCase();
  if (!l) return false;
  const digit = l.replace(/[\s+.-]/g, '');
  if (/^\d{15,16}$/.test(digit)) return true;       // NIK
  if (/^(?:0|62)?8\d{6,}$/.test(digit)) return true; // nomor HP (08…, +62…, 8…)
  if (/e\+?\d+/.test(l)) return true;               // notasi ilmiah hasil impor rusak
  return false;
}

/** Email asli pertama yang sah dari daftar (mis. `students.emailOrtu`). */
export function emailAsliPertama(daftar: Array<unknown> | unknown): string {
  const list = Array.isArray(daftar) ? daftar : [daftar];
  for (const item of list) {
    for (const bagian of String(item ?? '').split(/[\s,;]+/)) {
      const email = bersihkanEmail(bagian.replace(/^mailto:/i, ''));
      if (email && !domainVirtual(email)) return email;
    }
  }
  return '';
}

/**
 * Email yang ditampilkan di kartu akun wali.
 * 1. Email akun non-virtual (mis. Google) → tampil apa adanya.
 * 2. Email asli orang tua dari pendaftaran Hijrah (`emailOrtu`).
 * 3. Email `@ortu` kanonik berbasis ID Santri (bukan NIK/HP).
 * 4. Selain itu string kosong (alamat virtual NIK/HP disembunyikan).
 */
export function emailAkunUntukWali(opsi: {
  emailAkun?: string | null;
  emailOrtu?: Array<unknown> | unknown;
}): string {
  const akun = bersihkanEmail(opsi.emailAkun);
  if (akun && !domainVirtual(akun)) return akun;

  const dariHijrah = emailAsliPertama(opsi.emailOrtu);
  if (dariHijrah) return dariHijrah;

  if (akun.endsWith(DOMAIN_ORTU)) {
    const lokal = akun.slice(0, -DOMAIN_ORTU.length);
    if (!lokalVirtualSensitif(lokal)) return akun;
  }
  return '';
}
