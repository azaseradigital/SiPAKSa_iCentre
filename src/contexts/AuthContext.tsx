import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth } from '@/firebase-config';
import { useToast } from '@/components/ui/use-toast';
import { getRoleFromPosition } from '@/config/rolesConfig';
import { profileHasStaffEvidence, resolveEffectiveRole } from '@/lib/authRole';
import { getUserProfile, upsertUserProfile } from '@/services/userProfileService';

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  role: string | null;
  displayName: string | null;
  position: string | null;
  phoneNumber: string | null;
  institution: string | null;
  dutyLocation: string | null;
  roles: string[];
  positions: string[];
  assignedClass: string | null;
  assignedLembaga: string | null;
  assignedHalaqahId: string | null;
  assignedHalaqahName: string | null;
  assignedHalaqahIds: string[];
  /** ID santri yang terhubung ke akun ini (untuk staf yang sekaligus wali santri) */
  linkedSantriId: string | null;
  /** Semua ID santri yang terhubung ke akun ini */
  linkedSantriIds: string[];
  /** Muat ulang profil dari D1 (mis. setelah penautan santri via Google). */
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const getFallbackName = (email: string | null | undefined): string => {
  if (!email) return 'Pengguna Baru';
  const part = email.split('@')[0];
  return part
    .split(/[\._\-]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [position, setPosition] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [institution, setInstitution] = useState<string | null>(null);
  const [dutyLocation, setDutyLocation] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [assignedClass, setAssignedClass] = useState<string | null>(null);
  const [assignedLembaga, setAssignedLembaga] = useState<string | null>(null);
  const [assignedHalaqahId, setAssignedHalaqahId] = useState<string | null>(null);
  const [assignedHalaqahName, setAssignedHalaqahName] = useState<string | null>(null);
  const [assignedHalaqahIds, setAssignedHalaqahIds] = useState<string[]>([]);
  const [linkedSantriId, setLinkedSantriId] = useState<string | null>(null);
  const [linkedSantriIds, setLinkedSantriIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const syncSeqRef = useRef(0);
  const { toast } = useToast();

  const syncProfile = useCallback(async (user: User) => {
    const seq = ++syncSeqRef.current;
    let profilGagalDibaca = false;
    const isOrtuDomain = Boolean(user.email?.endsWith('@ortu.icentre.id'));
    let userData: any = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || getFallbackName(user.email),
      role: isOrtuDomain ? 'ortu' : 'user',
      position: isOrtuDomain ? 'Wali Santri' : 'Pengguna',
      roles: isOrtuDomain ? ['ortu'] : ['user'],
      positions: isOrtuDomain ? ['Wali Santri'] : ['Pengguna'],
      phoneNumber: null,
      institution: null,
      assignedClass: null,
      assignedLembaga: null,
      assignedHalaqahId: null,
      assignedHalaqahName: null,
      assignedHalaqahIds: [],
    };

    // 1. Baca profil dari D1 lewat /api/users (sumber utama profil akun)
    try {
      const profil = await getUserProfile(user.uid);
      if (profil) {
        userData = { ...userData, ...profil };
      }
    } catch (fsErr) {
      profilGagalDibaca = true;
      console.warn("Gagal membaca profil users:", fsErr);
    }

    // 2. Lengkapi jabatan/nama dari direktori staf D1. Otoritatif: Worker API
    // /api/staff (tabel authorized_staff).
    // Untuk semua email non-@ortu, selalu konsultasikan direktori staf agar data
    // role resmi, jabatan, lembaga, dan kelas terisi akurat.
    const emailLower = (user.email || '').toLowerCase();
    const needsStaffLookup = !isOrtuDomain && Boolean(emailLower);

    let staffDirectoryRow: { role?: string | null; position?: string | null } | null = null;

    if (needsStaffLookup) {
      try {
        const d1Url = (typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_SIPAKSA_API_URL : undefined) || 'https://sipaksa.azaseradigital.workers.dev';
        const d1StaffRes = await fetch(`${d1Url}/api/staff?email=${encodeURIComponent(emailLower)}`);
        if (d1StaffRes.ok) {
          const d1StaffJson = await d1StaffRes.json();
          if (d1StaffJson && Array.isArray(d1StaffJson.data) && d1StaffJson.data.length > 0) {
            const s = d1StaffJson.data[0];
            staffDirectoryRow = { role: s.role || null, position: s.position || null };
            // Role tambahan yang disimpan admin (mis. Kepala Sekolah + Admin)
            // harus DIGABUNG, bukan diganti role tunggal dari direktori staf —
            // kalau ditimpa, role tambahan hilang setiap kali akun login.
            if (s.role) {
              const existingRoles = [
                userData.role,
                ...(Array.isArray(userData.roles) ? userData.roles : []),
              ].filter(Boolean) as string[];
              userData.role = s.role;
              userData.roles = Array.from(new Set([s.role, ...existingRoles]));
            }
            if (s.position) {
              const existingPositions = [
                userData.position,
                ...(Array.isArray(userData.positions) ? userData.positions : []),
              ].filter(Boolean) as string[];
              userData.position = s.position;
              userData.positions = Array.from(new Set([s.position, ...existingPositions]));
            }
            if (s.institution) {
              userData.institution = s.institution;
            }
            if (s.assignedClass) {
              userData.assignedClass = s.assignedClass;
            }
            if (s.assignedLembaga) {
              userData.assignedLembaga = s.assignedLembaga;
            }
            // Penugasan halaqah ikut dibaca: staf rangkap (Wali Kelas + Guru
            // Tahfizh) tidak kehilangan status guru halaqah hanya karena
            // jabatan HR-nya bukan Guru Tahfizh.
            userData.assignedHalaqahId = s.assignedHalaqahId || null;
            userData.assignedHalaqahName = s.assignedHalaqahName || null;
            userData.assignedHalaqahIds = Array.isArray(s.assignedHalaqahIds) ? s.assignedHalaqahIds : [];
            if (s.name) {
              userData.displayName = s.name;
              userData.nama = s.name;
            }
          }
        }
      } catch (d1StaffErr) {
        console.warn("Gagal membaca authorized_staff D1:", d1StaffErr);
      }
    }

    // Sinkronisasi yang lebih baru (mis. refreshProfile setelah taut akun) menang.
    if (seq !== syncSeqRef.current) return;

    // 3. Role efektif: role staf menang sebagai role utama, tapi 'ortu' tetap
    // berada di daftar role selama akun punya bukti wali (domain @ortu,
    // role/jabatan wali, atau santri tertaut). Dengan begitu guru yang juga
    // wali santri masuk ke dashboard guru dan masih bisa membuka dashboard wali.
    const effective = resolveEffectiveRole({
      email: user.email,
      role: userData.role,
      roles: userData.roles,
      position: userData.position,
      positions: userData.positions,
      santriId: userData.santriId,
      santriIds: userData.santriIds,
      directory: staffDirectoryRow,
    });
    userData.role = effective.role;
    userData.position = effective.position || userData.position;
    userData.roles = effective.roles;
    userData.positions = effective.positions;
    setRole(userData.role || null);

    // Resolve displayName: prioritize RTDB admin_users > RTDB users > Firestore > Firebase Auth > email fallback
    const resolvedName = userData.displayName || userData.name || null;
    setDisplayName(resolvedName || getFallbackName(userData.email || null));
    setPosition(userData.position || null);
    setPhoneNumber(userData.phoneNumber || null);
    setInstitution(userData.institution || null);
    setDutyLocation(userData.dutyLocation || null);
    setRoles(userData.roles && userData.roles.length > 0 ? userData.roles : (userData.role ? [userData.role] : []));
    setPositions(userData.positions && userData.positions.length > 0 ? userData.positions : (userData.position ? [userData.position] : []));
    setAssignedClass(userData.assignedClass || null);
    setAssignedLembaga(userData.assignedLembaga || null);
    setAssignedHalaqahId(userData.assignedHalaqahId || null);
    setAssignedHalaqahName(userData.assignedHalaqahName || null);
    setAssignedHalaqahIds(Array.isArray(userData.assignedHalaqahIds) ? userData.assignedHalaqahIds : []);
    setLinkedSantriId(userData.santriId || null);
    setLinkedSantriIds(Array.isArray(userData.santriIds) && userData.santriIds.length > 0 ? userData.santriIds : (userData.santriId ? [userData.santriId] : []));

    // 4. Sinkronisasi profil D1 (sumber tunggal profil akun)
    // Kalau baca profil gagal (mis. jaringan), jangan tulis state default yang
    // bisa menghapus role/tautan santri yang sudah tersimpan di D1.
    if (!profilGagalDibaca) {
      try {
        await upsertUserProfile(user.uid, {
          uid: user.uid,
          email: user.email,
          displayName: resolvedName || getFallbackName(user.email),
          nama: resolvedName || getFallbackName(user.email),
          role: userData.role,
          roles: userData.roles && userData.roles.length > 0 ? userData.roles : (userData.role ? [userData.role] : []),
          position: userData.position,
          positions: userData.positions && userData.positions.length > 0 ? userData.positions : (userData.position ? [userData.position] : []),
          phoneNumber: userData.phoneNumber || null,
          institution: userData.institution || null,
          dutyLocation: userData.dutyLocation || null,
          santriId: userData.santriId || null,
          santriIds: Array.isArray(userData.santriIds) ? userData.santriIds : [],
          assignedClass: userData.assignedClass || null,
          assignedLembaga: userData.assignedLembaga || null,
          assignedHalaqahId: userData.assignedHalaqahId || null,
          assignedHalaqahName: userData.assignedHalaqahName || null,
          assignedDormitory: userData.assignedDormitory || null,
          lastLogin: new Date().toISOString(),
        });
      } catch (fsWriteErr) {
        console.warn("Gagal simpan user doc Firestore (non-blocking):", fsWriteErr);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        setCurrentUser(user);
        if (user) {
          await syncProfile(user);
        } else {
          setRole(null);
          setDisplayName(null);
          setPosition(null);
          setPhoneNumber(null);
          setInstitution(null);
          setDutyLocation(null);
          setRoles([]);
          setPositions([]);
          setAssignedClass(null);
          setAssignedLembaga(null);
          setAssignedHalaqahId(null);
          setAssignedHalaqahName(null);
          setAssignedHalaqahIds([]);
          setLinkedSantriId(null);
          setLinkedSantriIds([]);
        }
      } catch (error) {
        console.error("Gagal memproses profil autentikasi pengguna:", error);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, [syncProfile]);

  const refreshProfile = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await syncProfile(user);
    } catch (error) {
      console.error("Gagal menyegarkan profil autentikasi pengguna:", error);
    }
  }, [syncProfile]);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Gagal logout:', error);
    }
  }, []);

  const value = {
    currentUser,
    loading,
    role,
    displayName,
    position,
    phoneNumber,
    institution,
    dutyLocation,
    roles,
    positions,
    assignedClass,
    assignedLembaga,
    assignedHalaqahId,
    assignedHalaqahName,
    assignedHalaqahIds,
    linkedSantriId,
    linkedSantriIds,
    refreshProfile,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
