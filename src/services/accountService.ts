import { deleteManyPendingUsers, deleteManyUserProfiles, listPendingUserProfiles, listUserProfiles, upsertUserProfile, getUserProfile } from './userProfileService';
import { auth } from '@/firebase-config';
import { signInWithEmailAndPassword, signInWithCustomToken } from 'firebase/auth';
import { getRoleFromPosition } from '@/config/rolesConfig';
import { isStaffRoleValue } from '@/lib/authRole';
import { gabungIdSantri } from '@/lib/waliGoogleMerge';

/** Bersihkan identitas santri menjadi kunci email (sama seperti cleanId di googleAuthService). */
function cleanId(val: any): string {
  if (val === null || val === undefined) return '';
  return String(val).trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/** Normalisasi nomor seluler Indonesia ke bentuk 08… agar bisa dibandingkan. */
export function normalisasiHp(val: any): string {
  const digit = String(val ?? '').replace(/[^\d]/g, '');
  if (digit.startsWith('62')) return `0${digit.slice(2)}`;
  if (digit.startsWith('0')) return digit;
  if (digit.startsWith('8')) return `0${digit}`;
  return digit;
}

// Saat dev, /api diproksikan Vite ke Worker produksi agar same-origin (Worker
// hanya mengizinkan origin resmi). Build produksi tetap memanggil Worker langsung.
const D1_API_BASE = import.meta.env.DEV ? '' : 'https://sipaksa.azaseradigital.workers.dev';

export const ORTU_EMAIL_DOMAIN = '@ortu.icentre.id';

/**
 * Email kanonik akun wali santri: berbasis ID SANTRI (bukan NIK/no. HP — privasi).
 * Prioritas kunci: id_santri > nis > nisn > id.
 */
export function canonicalWaliEmail(student: any): string {
  const key = cleanId(student?.id_santri || student?.nis || student?.nisn || student?.id);
  return `${key}${ORTU_EMAIL_DOMAIN}`;
}

/** Email virtual lama (NIK / per nomor HP) — hanya untuk kompatibilitas login akun existing. */
export function legacyWaliEmails(student: any): string[] {
  const emails: string[] = [];
  if (student?.nik) emails.push(`${String(student.nik).trim()}${ORTU_EMAIL_DOMAIN}`);
  if (student?.hpOrtu) {
    String(student.hpOrtu)
      .split(/[\/,\;]/)
      .map((p) => p.trim().replace(/[\s\-\(\)\+]/g, '').replace(/^62/, '0'))
      .filter((p) => p && p.startsWith('08'))
      .forEach((p) => emails.push(`${p}${ORTU_EMAIL_DOMAIN}`));
  }
  return emails;
}

export interface WaliAccountChild {
  id?: string;
  nama?: string;
  id_santri?: string | null;
  nis?: string | null;
  nisn?: string | null;
  kelas?: string | null;
  tingkat?: string | null;
  status?: string | null;
}

export interface WaliLoginResult {
  success: boolean;
  message?: string;
  uid?: string;
  /** AKUN_KELUARGA_ADA: akun sudah ada, tetapi data anak yang diketik bukan pemiliknya. */
  code?: 'AKUN_KELUARGA_ADA' | 'AKUN_GOOGLE';
  /** Anak yang datanya dipakai saat akun keluarga dibuat (bila terdeteksi). */
  accountChild?: WaliAccountChild | null;
}

/**
 * Login wali santri TANPA email: cukup No. HP ATAU ID Santri/NIS + Tanggal Lahir santri.
 *
 * - Keabsahan identitas diperiksa worker (POST /api/wali-login-links) yang
 *   mencocokkan kunci + TTL langsung di D1. Worker menjawab 403 bila tidak cocok
 *   dan 429 bila percobaan terlalu sering dari satu IP.
 * - Akun BELUM ada  → dibuat akun baru dengan email kanonik {id_santri}@ortu.icentre.id
 *   dan password default = TTL numerik. Email NIK/no-HP tidak dipakai lagi.
 * - Akun SUDAH ada di keluarga ini → worker menerbitkan custom token untuk akun
 *   wali tersebut (loginToken) sehingga wali bisa masuk memakai data anak MANA PUN
 *   dalam satu keluarga, bukan hanya anak yang datanya dipakai saat akun dibuat.
 *   Bila token gagal dipakai, jalur lama tetap dicoba: login email akun tertaut
 *   dengan password default (TTL numerik / bagian lokal email).
 * - Akun keluarga ada tetapi bukan akun @ortu (mis. tertaut Google) → tidak ada
 *   token; hasilnya AKUN_GOOGLE. Bila pemilik akun terdeteksi tetapi sandi tidak
 *   cocok, hasilnya AKUN_KELUARGA_ADA + accountChild agar UI bisa menunjukkan
 *   ID Santri/NISN anak yang benar.
 */
export async function loginWaliBySantriId(idInput: string, ttlInput: string): Promise<WaliLoginResult> {
  const cleanInput = cleanId(idInput);
  const ttlNumeric = AccountService.formatIndoDateToNumeric(ttlInput);
  const searchRaw = String(idInput).trim();
  // Orang tua menghafal nomornya sendiri, bukan kode sekolah. Nomor HP ikut
  // diterima sebagai kunci, dan hanya dianggap nomor kalau bentuknya memang
  // pola seluler Indonesia (08… / 628…) supaya NIS tidak tertukar.
  const nomorHp = normalisasiHp(searchRaw);
  const pakaiNomorHp = /^08\d{6,}$/.test(nomorHp);
  const kunciPengenal = pakaiNomorHp ? 'Nomor HP' : 'ID Santri / NIS';
  const pesanTidakCocok = pakaiNomorHp
    ? 'Nomor HP dan Tanggal Lahir anak tidak cocok dengan data santri resmi. Pastikan nomor yang dipakai sama dengan yang tercatat di sekolah.'
    : 'ID Santri dan Tanggal Lahir tidak cocok dengan data santri resmi. Periksa kembali kartu santri/rapor Anda.';

  if (!pakaiNomorHp && cleanInput.length < 4) {
    return { success: false, message: `${kunciPengenal} tidak valid.` };
  }
  if (!ttlInput || ttlNumeric.length < 6) {
    return { success: false, message: 'Tanggal lahir santri belum diisi dengan benar.' };
  }

  // 1. Identitas divalidasi worker: server yang mencari santri di D1 dan
  //    mengembalikan identitas anak seperlu saja (tanpa NIK, TTL, atau no. HP).
  //    Browser tidak lagi membaca daftar santri untuk bisa login.
  let matched: any = null;
  let json: any = {};
  const linkedEmails: string[] = [];
  const saudara: any[] = [];
  try {
    const res = await fetch(`${D1_API_BASE}/api/wali-login-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_santri: searchRaw, ttl: ttlInput }),
    });
    json = await res.json().catch(() => ({}));
    if (res.status === 429) {
      return { success: false, message: String(json?.error || 'Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.') };
    }
    if (!res.ok) {
      return { success: false, message: String(json?.error || pesanTidakCocok) };
    }
    matched = json?.data?.student;
    const emails = Array.isArray(json?.data?.emails) ? json.data.emails : [];
    emails.forEach((e: any) => {
      const email = String(e || '').toLowerCase().trim();
      if (email && !linkedEmails.includes(email)) linkedEmails.push(email);
    });
    (Array.isArray(json?.data?.siblings) ? json.data.siblings : []).forEach((s: any) => {
      if (s?.id && !saudara.some((x) => x.id === s.id)) saudara.push(s);
    });
  } catch (e) {
    console.warn('Gagal menghubungi server validasi wali:', e);
    return { success: false, message: 'Koneksi ke server gagal. Periksa internet Anda lalu coba lagi.' };
  }

  if (!matched?.id) {
    return { success: false, message: pesanTidakCocok };
  }

  const canonical = canonicalWaliEmail(matched);
  const akunTertaut = (json?.data?.akunTertaut || null) as {
    email?: string;
    uid?: string;
    anak?: WaliAccountChild | null;
  } | null;
  const loginToken = String(json?.data?.loginToken || '');

  // 2a. Akun keluarga sudah ada (mungkin dibuat dari anak lain). Worker sudah
  // memverifikasi ID/NISN + TTL dan menerbitkan custom token untuk akun itu,
  // jadi wali tidak perlu menebak data anak pemilik akun.
  if (loginToken) {
    let cred: Awaited<ReturnType<typeof signInWithCustomToken>> | null = null;
    try {
      cred = await signInWithCustomToken(auth, loginToken);
    } catch (err) {
      console.warn('Login wali via custom token gagal, lanjut cek sandi bawaan:', err);
    }
    if (cred?.user) {
      try {
        await finalizeWaliLogin(
          cred.user,
          matched,
          String(cred.user.email || akunTertaut?.email || canonical).toLowerCase(),
          saudara
        );
      } catch (err) {
        // Sesi Auth sudah aktif; profil disusulkan AuthContext saat dashboard dibuka.
        console.warn('Gagal menyimpan profil wali setelah login custom token:', err);
      }
      return { success: true, uid: cred.user.uid };
    }
  }

  // 2b. Ada akun existing → login lewat email akun tersebut. Kandidatnya hanya
  //     akun yang server sebut tertaut dengan keluarga ini (+ email kanonik anak
  //     yang diketik). Akun saudara TIDAK ikut ditebak: menebak sandi ke akun
  //     orang lain cuma memancing auth/too-many-requests yang mengunci akun itu.
  //     Percobaan sandi: TTL yang diketik, bagian lokal email, dan — kalau kunci
  //     login tadi memang nomor HP — nomor HP itu sendiri (pola akun grup lama).
  const existingCandidates = Array.from(new Set([canonical, ...linkedEmails].filter(Boolean))).slice(0, 6);
  if (linkedEmails.length > 0) {
    for (const email of existingCandidates) {
      const localPart = email.split('@')[0];
      const passwords = Array.from(new Set([ttlNumeric, localPart, ...(pakaiNomorHp ? [nomorHp] : [])])).slice(0, 3);
      for (const pwd of passwords) {
        try {
          const cred = await signInWithEmailAndPassword(auth, email, pwd);
          await finalizeWaliLogin(cred.user, matched, email, saudara);
          return { success: true, uid: cred.user.uid };
        } catch (err: any) {
          const code = err?.code || '';
          if (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/wrong-password') continue;
          if (code === 'auth/too-many-requests') {
            return { success: false, message: 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.' };
          }
        }
      }
    }
    if (linkedEmails.some((e) => !e.endsWith(ORTU_EMAIL_DOMAIN))) {
      return {
        success: false,
        code: 'AKUN_GOOGLE',
        message: 'Akun wali untuk santri ini sudah tertaut dengan Google. Silakan masuk memakai tombol "Lanjutkan dengan Akun Google".',
      };
    }

    const akunAnak = akunTertaut?.anak || null;
    const namaAnak = String(akunAnak?.nama || '').trim();
    const idAnak = String(
      akunAnak?.id_santri || akunAnak?.nis || akunAnak?.nisn || akunAnak?.id || ''
    ).trim();
    if (namaAnak) {
      return {
        success: false,
        code: 'AKUN_KELUARGA_ADA',
        accountChild: akunAnak,
        message:
          `Akun wali keluarga ini sudah ada dan dibuat dari data ${namaAnak}. ` +
          `${idAnak ? `Gunakan ID Santri ${idAnak}` : 'Gunakan ID Santri/NISN'} + tanggal lahir ${namaAnak}, ` +
          `atau Nomor HP terdaftar + tanggal lahir ${namaAnak}.`,
      };
    }

    return {
      success: false,
      code: 'AKUN_KELUARGA_ADA',
      message:
        'Akun wali keluarga ini sudah ada. Coba masuk dengan ID Santri/NISN + tanggal lahir anak yang datanya dipakai saat akun dibuat, ' +
        'atau hubungi Admin SiPAKSa untuk reset sandi.',
    };
  }

  // 2c. Belum ada akun sama sekali → buat akun kanonik berbasis ID Santri.
  const apiKey = auth.app.options.apiKey || '';
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: canonical, password: ttlNumeric, returnSecureToken: false }),
  });
  const data = await response.json();
  if (!response.ok && data?.error?.message !== 'EMAIL_EXISTS') {
    return { success: false, message: data?.error?.message || 'Gagal membuat akun wali santri.' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, canonical, ttlNumeric);
    await finalizeWaliLogin(cred.user, matched, canonical, saudara);
    return { success: true, uid: cred.user.uid };
  } catch {
    await signOutQuietly();
    return {
      success: false,
      message: 'Akun sudah pernah dibuat sebelumnya dengan kata sandi berbeda. Gunakan menu Lupa Password atau hubungi Admin.',
    };
  }
}

/**
 * Simpan/lengkapi profil D1 setelah login wali berhasil.
 *
 * `saudara` = daftar anak lain satu keluarga (nomor HP ortu sama) yang ikut
 * dikembalikan worker. Id-nya ditambahkan ke `santriIds` supaya orang tua cukup
 * menghafal SATU anak untuk melihat semua saudaranya di dashboard.
 */
export async function finalizeWaliLogin(
  user: any,
  student: any,
  email: string,
  saudara: any[] = [],
  tambahanSantriIds: string[] = []
): Promise<void> {
  const studentId = String(student.id || student.santriId || '').trim();
  let existing: any = null;
  try {
    existing = await getUserProfile(user.uid);
  } catch {
    existing = null;
  }
  // Anak yang datanya dipakai login selalu pertama: kunci tautan lama bisa
  // berbentuk NIK/HP/`nis_*`, dan halaman klien memakai urutan ini sebagai
  // anak aktif. Dengan id kanonik di depan, semua halaman langsung mengenali
  // `students.id` tanpa perlu memahami bentuk kunci warisan.
  const santriIds = gabungIdSantri(
    studentId,
    existing?.santriIds,
    existing?.santriId,
    saudara,
    tambahanSantriIds
  );

  // Role staf (mis. guru yang juga wali santri) dipertahankan; 'ortu' ditambahkan
  // sebagai role kedua, bukan menggantikan role utamanya.
  const existingRoles: string[] = Array.isArray(existing?.roles)
    ? existing.roles.map(String)
    : existing?.role ? [String(existing.role)] : [];
  const existingPositions: string[] = Array.isArray(existing?.positions)
    ? existing.positions.map(String)
    : existing?.position ? [String(existing.position)] : [];
  const staffRoles = Array.from(new Set(existingRoles.filter(isStaffRoleValue)));
  const staffPositions = Array.from(new Set(
    existingPositions.filter((p) => isStaffRoleValue(getRoleFromPosition(p)))
  ));

  await upsertUserProfile(user.uid, {
    uid: user.uid,
    email,
    displayName: existing?.displayName
      || (santriIds.length > 1
        ? `Wali Santri ${student.nama || ''} (+${santriIds.length - 1})`.trim()
        : `Wali Santri ${student.nama || ''}`.trim()),
    nama: existing?.nama || student.nama,
    role: staffRoles[0] || 'ortu',
    roles: Array.from(new Set([...staffRoles, 'ortu'])),
    position: staffPositions[0] || 'Wali Santri',
    positions: Array.from(new Set([...staffPositions, 'Wali Santri'])),
    santriId: studentId || santriIds[0] || null,
    santriIds,
    institution: student.tingkat || student.lembaga || existing?.institution || null,
    lastLogin: new Date().toISOString(),
  } as any);
}

async function signOutQuietly(): Promise<void> {
  try {
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  } catch {
    /* noop */
  }
}

export class AccountService {
  /**
   * API key diambil dari konfigurasi Firebase aplikasi (satu sumber).
   * Key lama yang dulu ditulis langsung di sini sudah tidak valid, sehingga
   * pembuatan akun gagal dengan pesan "API key not valid".
   */
  private static get API_KEY(): string {
    return auth.app.options.apiKey || '';
  }

  /**
   * Mengubah format tanggal Indonesia (misal: 13 Maret 2015) menjadi numerik (13032015)
   */
  static formatIndoDateToNumeric(dateStr: string): string {
    if (!dateStr) return '123456';
    const clean = dateStr.toLowerCase().trim();
    
    // Jika sudah angka semua murni tanpa pemisah (misal 24032015)
    if (/^\d+$/.test(clean)) {
      return clean.length >= 6 ? clean : clean.padEnd(6, '0');
    }

    const months: Record<string, string> = {
      'januari': '01', 'jan': '01',
      'februari': '02', 'feb': '02',
      'maret': '03', 'mar': '03',
      'april': '04', 'apr': '04',
      'mei': '05',
      'juni': '06', 'jun': '06',
      'juli': '07', 'jul': '07',
      'agustus': '08', 'agt': '08', 'agu': '08',
      'september': '09', 'sep': '09',
      'oktober': '10', 'okt': '10',
      'november': '11', 'nov': '11',
      'desember': '12', 'des': '12'
    };

    const parts = clean.split(/[\s\-\/\,]+/).filter(p => p.length > 0);
    if (parts.length < 3) return clean.replace(/[^0-9]/g, '') || '123456';

    let d = parts[0].padStart(2, '0');
    let m = '01';
    let y = parts[2];

    for (const [name, num] of Object.entries(months)) {
      if (parts[1].includes(name)) {
        m = num;
        break;
      }
    }
    
    if (m === '01' && /^\d{1,2}$/.test(parts[1])) {
      m = parts[1].padStart(2, '0');
    }
    
    if (parts[0].length === 4) {
      y = parts[0];
      d = parts[2].padStart(2, '0');
    }

    const result = `${d}${m}${y}`;
    const numericResult = result.replace(/[^0-9]/g, '');
    return numericResult.length >= 6 ? numericResult : numericResult.padEnd(6, '0');
  }

  /**
   * Mengatur data dasar akun di Firebase Auth & D1 menggunakan REST API
   */
  private static async syncBaseAccount(email: string, password: string, userData: {
    displayName: string;
    nama: string;
    role: string;
    santriId: string;
    santriIds: string[];
    institution: string;
  }, existingUid?: string): Promise<string> {
    let uid = existingUid;

    if (!uid) {
      // 1. Pastikan di Auth (Pendaftaran atau Update password tidak bisa via signUp, tapi ini minimal memastikan akun ADA)
      const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${this.API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          returnSecureToken: false
        })
      });

      const data = await response.json();

      if (response.ok) {
        uid = data.localId;
      } else if (data.error?.message === 'EMAIL_EXISTS') {
        // Jika email ada tapi UID tidak dikirim dari depan, coba ambil UID-nya lewat REST Sign-In
        const loginRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${this.API_KEY}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, returnSecureToken: true })
        });
        const loginData = await loginRes.json();
        if (loginRes.ok) {
          uid = loginData.localId;
        } else {
          throw new Error('Akun sudah ada di sistem Auth tapi password tidak cocok. Silakan reset password akun tersebut.');
        }
      } else {
        throw new Error(data.error?.message || 'Gagal mendaftarkan akun di Auth');
      }
    }

    // 2. Update/Set profil di D1
    if (uid) {
      const fullUserData = {
        uid,
        email,
        displayName: userData.displayName,
        nama: userData.nama,
        role: userData.role,
        santriId: userData.santriId,
        santriIds: userData.santriIds,
        institution: userData.institution,
        updatedAt: new Date().toISOString()
      };

      await upsertUserProfile(uid, {
        ...fullUserData,
        createdAt: existingUid ? undefined : new Date(),
      });
      return uid;
    }
    
    throw new Error('UID tidak ditemukan untuk sinkronisasi profil');
  }

  /**
   * Mendaftarkan atau memperbarui akun wali santri tunggal di Firebase Auth & D1.
   * Sejak 2026-10: email akun memakai ID SANTRI ({id_santri}@ortu.icentre.id),
   * bukan NIK lagi (privasi). NIK hanya dipakai sebagai kunci pencarian, bukan identitas login.
   */
  static async syncGuardianAccount(student: any, existingUid?: string) {
    if (!canonicalWaliEmail(student).split('@')[0] || !student.tanggalLahir) {
      throw new Error('ID Santri/NIS atau Tanggal Lahir tidak ditemukan');
    }

    const email = canonicalWaliEmail(student);
    const password = this.formatIndoDateToNumeric(student.tanggalLahir);
    
    return this.syncBaseAccount(email, password, {
      displayName: `Wali Santri ${student.nama}`,
      nama: student.nama,
      role: 'ortu',
      santriId: student.id || '',
      santriIds: [student.id || ''],
      institution: student.tingkat || ''
    }, existingUid);
  }

  /**
   * Mendaftarkan atau memperbarui akun wali santri grup (beberapa santri satu wali)
   * di Firebase Auth & D1.
   * Sejak 2026-10: email akun memakai ID SANTRI santri pertama (bukan no. HP — privasi);
   * no. HP tetap menjadi dasar grouping, bukan identitas login.
   */
  static async syncGuardianAccountGroup(cleanPhone: string, students: any[], existingUid?: string) {
    if (students.length === 0) {
      throw new Error('Daftar santri untuk grup kosong');
    }

    const firstStudent = students[0];
    const email = canonicalWaliEmail(firstStudent);
    // Password default: TTL numerik santri pertama; fallback ke no. HP bila TTL tidak ada
    // (sama seperti akun grup lama, agar percobaan login default tetap konsisten).
    const password = firstStudent.tanggalLahir
      ? this.formatIndoDateToNumeric(String(firstStudent.tanggalLahir))
      : cleanPhone;
    
    const santriIds = students.map(s => s.id || '').filter(Boolean);
    const displayName = students.length === 1
      ? `Wali Santri ${firstStudent.nama}`
      : `Wali Santri ${firstStudent.nama} (+${students.length - 1})`;

    return this.syncBaseAccount(email, password, {
      displayName,
      nama: firstStudent.nama,
      role: 'ortu',
      santriId: firstStudent.id || '',
      santriIds,
      institution: firstStudent.tingkat || ''
    }, existingUid);
  }

  /**
   * Menghapus semua data wali santri dari D1 (users & pending_users)
   */
  static async clearAllGuardianData() {
    const [users, pendingUsers] = await Promise.all([
      listUserProfiles(),
      listPendingUserProfiles(),
    ]);

    const userIds = users
      .filter((user) => (user.email || '').endsWith('@ortu.icentre.id'))
      .map((user) => user.uid);
    const pendingIds = pendingUsers
      .filter((user) => (user.email || '').endsWith('@ortu.icentre.id'))
      .map((user) => user.uid);

    await Promise.all([
      deleteManyUserProfiles(userIds),
      deleteManyPendingUsers(pendingIds),
    ]);

    return userIds.length + pendingIds.length;
  }
}
