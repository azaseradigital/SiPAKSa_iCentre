import { signInWithPopup, signInWithCustomToken, User } from 'firebase/auth';
import { auth, googleProvider } from '@/firebase-config';
import { getRoleFromPosition } from '@/config/rolesConfig';
import { isStaffRoleValue } from '@/lib/authRole';
import { harusPindahKeAkunKeluarga } from '@/lib/waliGoogleMerge';
import { AccountService, finalizeWaliLogin } from './accountService';
import {
  deleteUserProfile,
  getUserProfile as getFirestoreUserProfile,
  upsertUserProfile,
} from './userProfileService';

const distinctValues = <T,>(items: T[]): T[] => Array.from(new Set(items));

const SIPAKSA_API = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';

export interface LinkStudentParams {
  lembaga: 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA' | string;
  nis?: string;
  idSantri?: string;
  tanggalLahir: string;
}

export interface LinkStudentResult {
  success: boolean;
  message: string;
  student?: any;
}

export const cleanId = (val: any): string => {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(str)) {
    try {
      const num = Number(str);
      if (!isNaN(num)) {
        str = BigInt(Math.round(num)).toString();
      }
    } catch {
      // ignore
    }
  }
  return str.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
};

/**
 * SDK menolak promise popup tepat saat jendela ditutup, padahal onAuthStateChanged
 * sering sudah menyelesaikan login sesaat kemudian. Tunggu singkat supaya sesi yang
 * sudah jadi tidak dilaporkan sebagai "dibatalkan".
 */
const waitForSettledSession = async (previousUid: string | null): Promise<User | null> => {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    const user = auth.currentUser;
    if (user && user.uid !== previousUid) return user;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  const user = auth.currentUser;
  return user && user.uid !== previousUid ? user : null;
};

let pendingPopupSignIn: Promise<User> | null = null;

export class GoogleAuthService {
  /**
   * Menjalankan Google Sign-In Popup
   */
  static signInWithGoogle(): Promise<User> {
    // Popup kedua membatalkan popup pertama (auth/cancelled-popup-request),
    // jadi klik ganda memakai promise popup yang sedang berjalan.
    if (!pendingPopupSignIn) {
      pendingPopupSignIn = GoogleAuthService.runPopupSignIn().finally(() => {
        pendingPopupSignIn = null;
      });
    }
    return pendingPopupSignIn;
  }

  private static async runPopupSignIn(): Promise<User> {
    const previousUid = auth.currentUser?.uid ?? null;
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error: any) {
      const cancelled = error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request';
      if (cancelled) {
        const settled = await waitForSettledSession(previousUid);
        if (settled) return settled;
        throw new Error('Jendela login Google ditutup sebelum selesai.');
      }
      if (error.code === 'auth/popup-blocked') {
        throw new Error('Jendela login diblokir oleh browser. Harap izinkan pop-up di browser Anda lalu coba lagi.');
      }
      throw error;
    }
  }

  /**
   * Login Google ulang dengan akun yang sudah pernah lolos verifikasi ID Santri
   * + tanggal lahir: Worker mengembalikan custom token akun wali keluarga yang
   * tertaut ke Google uid ini, jadi modal verifikasi tidak muncul lagi.
   */
  static async pulihkanAkunWaliGoogle(
    user: User
  ): Promise<{ berhasil: boolean; user?: User }> {
    try {
      const idToken = await user.getIdToken();
      if (!idToken) return { berhasil: false };
      const res = await fetch(`${SIPAKSA_API}/api/wali-login-links/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) return { berhasil: false };
      const json = await res.json().catch(() => ({}));
      const data = json?.data;
      if (!data?.linked || !data?.loginToken) return { berhasil: false };
      const cred = await signInWithCustomToken(auth, String(data.loginToken));
      return { berhasil: true, user: cred.user };
    } catch (err) {
      console.warn('Gagal memulihkan sesi akun wali dari Google:', err);
      return { berhasil: false };
    }
  }

  /**
   * Memeriksa apakah email pengguna terdaftar sebagai Staf / Asatidzah
   */
  static async checkIsStaffEmail(email: string | null | undefined): Promise<{ isStaff: boolean; staffData?: any }> {
    if (!email) return { isStaff: false };
    const emailLower = email.trim().toLowerCase();

    // Otoritatif: D1 authorized_staff via Worker API.
    // Staf yang ditambahkan lewat "Kelola Staf" hanya menulis ke D1, jadi
    // tanpa cek ini mereka tetap kena modal "Tautkan Akun Santri" pada
    // percobaan Google login pertama.
    try {
      const res = await fetch(`${SIPAKSA_API}/api/staff?email=${encodeURIComponent(emailLower)}`);
      if (res.ok) {
        const json = await res.json();
        const row = Array.isArray(json?.data) ? json.data[0] : null;
        if (row && row.status !== 'nonaktif' && row.status !== 'keluar') {
          return {
            isStaff: true,
            staffData: {
              name: row.name,
              displayName: row.name,
              role: row.role,
              position: row.position,
              institution: row.institution,
            },
          };
        }
      }
    } catch (e) {
      console.warn('Gagal membaca authorized_staff D1:', e);
    }

    // D1 sehat maupun tidak terjangkau, hasilnya sama: tanpa baris staf yang
    // aktif di `authorized_staff` akun ini bukan staf. Firestore `authorizedStaff`
    // tidak lagi dikonsultasikan — 79 dari 87 dokumennya tidak punya role/jabatan,
    // dan sisanya sudah ada di D1.
    return { isStaff: false };
  }

  /**
   * Memeriksa status akun pengguna di Firestore
   */
  static async getUserProfile(uid: string) {
    try {
      return await getFirestoreUserProfile(uid);
    } catch (e) {
      console.warn('Gagal membaca profil pengguna Firestore:', e);
    }
    return null;
  }

  /**
   * Memvalidasi dan menautkan santri ke akun Google orang tua
   * Menggunakan Cloudflare D1 via API Worker
   */
  static async verifyAndLinkStudent(
    user: User,
    params: LinkStudentParams,
    options: { satukanKeAkunKeluarga?: boolean } = {}
  ): Promise<LinkStudentResult> {
    if (!user || !user.uid) {
      return { success: false, message: 'Pengguna tidak valid. Silakan login kembali.' };
    }

    const { lembaga, nis, idSantri, tanggalLahir } = params;
    const rawIdentifier = (idSantri || nis || '').trim();
    if (!lembaga || !rawIdentifier || !tanggalLahir) {
      return { success: false, message: 'Lembaga, ID Santri/NIS, dan Tanggal Lahir wajib diisi.' };
    }

    const cleanedInputIdSantri = cleanId(idSantri || '');
    const cleanedInputNis = cleanId(nis || '');
    const rawSearch = rawIdentifier;
    const formattedInputDob = AccountService.formatIndoDateToNumeric(tanggalLahir);

    if ((!cleanedInputIdSantri && !cleanedInputNis) || !formattedInputDob || formattedInputDob.length < 6) {
      return {
        success: false,
        message: cleanedInputIdSantri || cleanedInputNis ? 'Format tanggal lahir tidak valid.' : 'ID Santri atau NIS tidak valid.'
      };
    }

    try {
      // Validasi identitas dilakukan worker: ia mencocokkan ID Santri/NIS + TTL
      // langsung di D1 dan hanya mengembalikan identitas anak seperlu saja.
      // Daftar santri tidak lagi dibaca browser (dan NIK bukan kunci pencocok).
      // idToken Google ikut dikirim agar Worker dapat mengingat Google uid ini
      // setelah verifikasi lolos (login Google berikutnya tak perlu isi ulang).
      let googleIdToken = '';
      try {
        googleIdToken = await user.getIdToken();
      } catch (tokenErr) {
        console.warn('Gagal membaca token Google untuk tautan akun wali:', tokenErr);
      }
      const verifyRes = await fetch(`${SIPAKSA_API}/api/wali-login-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_santri: cleanedInputIdSantri || cleanedInputNis || rawSearch,
          ttl: tanggalLahir,
          ...(googleIdToken ? { idToken: googleIdToken } : {}),
        }),
      });
      const verifyJson = await verifyRes.json().catch(() => ({}));
      const matchedStudent: any = verifyJson?.data?.student;

      if (!verifyRes.ok || !matchedStudent?.id) {
        return {
          success: false,
          message: String(
            verifyJson?.error
            || 'Data santri tidak cocok. Pastikan ID Santri/NIS dan Tanggal Lahir sesuai dengan data resmi santri yang aktif.'
          ),
        };
      }

      const studentId = String(matchedStudent.id);

      // Ambil data user saat ini untuk mempertahankan santri yang sudah ada
      const existingUserData: Record<string, any> = (await getFirestoreUserProfile(user.uid)) || {};
      let existingSantriIds: string[] = [];
      if (Array.isArray(existingUserData.santriIds)) {
        existingSantriIds = existingUserData.santriIds;
      } else if (existingUserData.santriId) {
        existingSantriIds = [existingUserData.santriId];
      }

      if (!existingSantriIds.includes(studentId)) {
        existingSantriIds.push(studentId);
      }

      // Saudara satu keluarga (nomor HP ortu sama) ikut tertaut: orang tua dengan
      // lebih dari satu anak tidak perlu menautkan anak keduanya satu per satu.
      const idSaudara: string[] = (Array.isArray(verifyJson?.data?.siblings) ? verifyJson.data.siblings : [])
        .map((s: any) => String(s?.id || '').trim())
        .filter(Boolean);
      for (const idSaudaraStr of idSaudara) {
        if (!existingSantriIds.includes(idSaudaraStr)) existingSantriIds.push(idSaudaraStr);
      }

      const parentDisplayName = existingSantriIds.length > 1
        ? `Wali Santri ${matchedStudent.nama} (+${existingSantriIds.length - 1})`
        : `Wali Santri ${matchedStudent.nama}`;

      const nowIso = new Date().toISOString();

      // Akun staf (mis. guru) yang menautkan anaknya sendiri harus tetap menyimpan
      // role stafnya. Dulu payload ini selalu menulis role 'ortu' sehingga guru
      // diarahkan ke dashboard wali pada login berikutnya.
      const existingRoles = Array.isArray(existingUserData.roles)
        ? existingUserData.roles.map(String)
        : existingUserData.role ? [String(existingUserData.role)] : [];
      const existingPositions = Array.isArray(existingUserData.positions)
        ? existingUserData.positions.map(String)
        : existingUserData.position ? [String(existingUserData.position)] : [];
      const staffRoles = distinctValues(existingRoles.filter(isStaffRoleValue));
      const staffPositions = distinctValues(
        existingPositions.filter((p) => isStaffRoleValue(getRoleFromPosition(p)))
      );

      // Login Google wali menyatu ke akun keluarga @ortu yang sudah ada:
      // verifikasi ID+TTL sudah lolos sehingga Worker mencetak custom token akun
      // keluarga. Profil sementara uid Google dibersihkan agar tidak lahir akun
      // wali kedua; tautan anak di akun Google ikut dipindahkan ke akun keluarga.
      const akunTertaut = verifyJson?.data?.akunTertaut || null;
      const loginToken = String(verifyJson?.data?.loginToken || '');
      const saudara = Array.isArray(verifyJson?.data?.siblings) ? verifyJson.data.siblings : [];
      if (options.satukanKeAkunKeluarga && harusPindahKeAkunKeluarga({
        currentUid: user.uid,
        loginToken,
        akunTertaut,
        hasStaffRole: staffRoles.length > 0 || staffPositions.length > 0,
      })) {
        try {
          try {
            await deleteUserProfile(user.uid);
          } catch (cleanupErr) {
            console.warn('Gagal membersihkan profil sementara akun Google:', cleanupErr);
          }
          const cred = await signInWithCustomToken(auth, loginToken);
          const emailKeluarga = String(akunTertaut?.email || cred.user.email || '').toLowerCase();
          try {
            await finalizeWaliLogin(cred.user, matchedStudent, emailKeluarga, saudara, existingSantriIds);
          } catch (finalizeErr) {
            // Sesi akun keluarga sudah aktif; AuthContext menyusulkan profilnya.
            console.warn('Gagal menyimpan profil akun keluarga setelah pindah sesi:', finalizeErr);
          }
          return {
            success: true,
            message: `Alhamdulillah! Akun Google disatukan dengan akun wali keluarga untuk santri ananda ${matchedStudent.nama}.`,
            student: matchedStudent,
          };
        } catch (switchErr) {
          console.warn('Gagal pindah ke akun wali keluarga, kembali menautkan ke akun Google:', switchErr);
        }
      }

      const userPayload = {
        uid: user.uid,
        email: user.email || '',
        displayName: staffPositions.length
          ? (existingUserData.displayName || user.displayName || '')
          : parentDisplayName,
        nama: staffPositions.length ? (existingUserData.nama || existingUserData.displayName || '') : matchedStudent.nama,
        role: staffRoles[0] || 'ortu',
        roles: distinctValues([...staffRoles, 'ortu']),
        position: staffPositions[0] || 'Wali Santri',
        positions: distinctValues([...staffPositions, 'Wali Santri']),
        santriId: studentId,
        santriIds: existingSantriIds,
        institution: matchedStudent.tingkat || lembaga,
        lastLogin: nowIso,
        updatedAt: nowIso
      };

      await upsertUserProfile(user.uid, {
        ...userPayload,
        lastLogin: new Date(),
      });

      return {
        success: true,
        message: `Alhamdulillah! Akun berhasil ditautkan dengan santri ananda ${matchedStudent.nama}.`,
        student: matchedStudent
      };
    } catch (err: any) {
      console.error('Error verifyAndLinkStudent:', err);
      const pesan = String(err?.message || '');
      const gagalJaringan = err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(pesan);
      return {
        success: false,
        message: gagalJaringan
          ? 'Koneksi ke server gagal. Periksa koneksi internet Anda lalu coba lagi.'
          : pesan || 'Terjadi kesalahan sistem saat memvalidasi data santri.'
      };
    }
  }
}
