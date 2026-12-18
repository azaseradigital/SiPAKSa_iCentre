/**
 * ⚠️ STRICT WARNING TO ALL AI DEVELOPERS & AGENTS:
 * DO NOT replace or simplify this page with a basic Tailwind/shadcn version.
 * This page uses a premium custom CSS Module (UserManagement.module.css)
 * for layout, tabs, search filters, and CSV/Excel import-export.
 * Any conversion to basic Tailwind that removes these features is strictly forbidden.
 */
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { sendPasswordResetEmail, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, getAuth } from 'firebase/auth';
import { initializeApp, deleteApp } from 'firebase/app';
import { auth, firebaseConfig } from '@/firebase-config';
import { MultiRoleEditor } from '@/components/MultiRoleEditor';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import styles from './UserManagement.module.css';
import { ROLE_OPTIONS, POSITION_OPTIONS, getRoleFromPosition, ADMIN_ROLES } from '@/config/rolesConfig';
import { profileHasStaffEvidence } from '@/lib/authRole';
import { invalidateStaffCache, cleanTeacherPrefix, isDummyEmail } from '@/services/globalStaffCache';
import { staffApi, sessionFetch } from '@/services/sipaksaApi';
import { getStudents } from '@/services/globalStudentCache';
import {
  deleteManyPendingUsers,
  deleteManyUserProfiles,
  deletePendingUser,
  deleteUserProfile,
  listPendingUserProfiles,
  listUserProfiles,
  resetWaliPassword,
  upsertPendingUser,
  upsertUserProfile,
} from '@/services/userProfileService';

/** Helper timeout agar pemanggilan RTDB/Firestore tidak menggantung/freeze proses hapus jika koneksi lambat/terputus */
function withTimeout<T>(promise: Promise<T>, ms: number = 3000, fallback?: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback as T), ms)),
  ]);
}

// Alias untuk kemudahan penggunaan di halaman ini
const ROLES = ROLE_OPTIONS.map(r => ({ value: r.value, label: r.label }));
const POSITIONS = POSITION_OPTIONS;

/** Normalisasi: baik 'ortu' maupun 'wali_santri' (alias lama di DB) dianggap sama */
const isOrtuRole = (role?: string) => role === 'ortu' || role === 'wali_santri';

/** Normalisasi email: membersihkan karakter tersembunyi, spasi liar, dan auto-domain jika hanya NIK/No HP/Username */
const normalizeEmail = (rawEmail: string, role?: string, position?: string): string => {
  if (!rawEmail) return '';
  let clean = rawEmail
    .replace(/[\u200B-\u200D\uFEFF\u00A0\u200E\u200F\u202A-\u202E\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/＠/g, '@')
    .replace(/．/g, '.')
    .trim()
    .toLowerCase();

  clean = clean.replace(/\s+/g, '');
  clean = clean.replace(/^[.,;:_]+|[.,;:_]+$/g, '');

  if (clean && !clean.includes('@')) {
    if (isOrtuRole(role) || position === 'Wali Santri') {
      clean = `${clean}@ortu.icentre.id`;
    } else {
      clean = `${clean}@icentre.id`;
    }
  }

  return clean;
};

/** Validasi format email yang kompatibel dengan Firebase Authentication */
const isValidEmailFormat = (email: string): boolean => {
  if (!email) return false;
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!emailRegex.test(email)) return false;
  if (email.includes('..')) return false;
  const [localPart, domain] = email.split('@');
  if (!localPart || !domain) return false;
  if (localPart.startsWith('.') || localPart.endsWith('.')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.startsWith('-') || domain.endsWith('-')) return false;
  return true;
};

interface User {
  uid: string;
  id?: string;
  displayName?: string;
  nama?: string;
  email?: string;
  role?: string;
  position?: string;
  institution?: string;
  dutyLocation?: string;
  isPending?: boolean;
  lastLogin?: string;
}

interface UserManagementPageProps {
  isEmbedded?: boolean;
}

export default function UserManagementPage({ isEmbedded = false }: UserManagementPageProps = {}) {
  const [users, setUsers] = useState<User[]>([]);
  const [pendingUsers, setPendingUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const { authorizedStaffList: authorizedStaff } = useAuthorizedStaff();
  const [search, setSearch] = useState("");
  const [filterInstitution, setFilterInstitution] = useState("");
  const [filterLoginStatus, setFilterLoginStatus] = useState<'all' | 'logged_in' | 'never_logged_in'>('all');
  const [filterRolePosition, setFilterRolePosition] = useState("");
  const [activeTab, setActiveTab] = useState<'staff' | 'ortu'>('staff');
  const [updating, setUpdating] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addName, setAddName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole] = useState("viewer");
  const [addPosition, setAddPosition] = useState("");
  const [addInstitution, setAddInstitution] = useState("");
  const [addDutyLocation, setAddDutyLocation] = useState("");
  const [addCustomPosition, setAddCustomPosition] = useState("");
  const [addPassword, setAddPassword] = useState("123456");
  const [adding, setAdding] = useState(false);
  const [resettingEmail, setResettingEmail] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPosition, setEditPosition] = useState("");
  const [editRole, setEditRole] = useState("viewer");
  const [editInstitution, setEditInstitution] = useState("");
  const [editDutyLocation, setEditDutyLocation] = useState("");
  const [editCustomPosition, setEditCustomPosition] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editing, setEditing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  // State khusus untuk edit santriIds wali santri
  const [editSantriIds, setEditSantriIds] = useState<string[]>([]);
  const [editSantriInput, setEditSantriInput] = useState("");
  const [syncingSantri, setSyncingSantri] = useState(false);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [showMultiRoleEditor, setShowMultiRoleEditor] = useState(false);
  const [multiRoleEditingUser, setMultiRoleEditingUser] = useState<any>(null);

  // State untuk modal upgrade wali → staf
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeTargetUser, setUpgradeTargetUser] = useState<User | null>(null);
  const [upgradePosition, setUpgradePosition] = useState("Guru Tahfizh");
  const [upgradeRole, setUpgradeRole] = useState("guru_tahfidz");
  const [upgradeInstitution, setUpgradeInstitution] = useState("SMPITA");
  const [upgradeCustomPosition, setUpgradeCustomPosition] = useState("");
  const [upgrading, setUpgrading] = useState(false);

  const { toast } = useToast();
  const confirm = useConfirm();
  const { currentUser } = useAuth();

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const [usersList, pendingList] = await Promise.all([
        listUserProfiles(),
        listPendingUserProfiles(),
      ]);
      setUsers(usersList as User[]);
      setPendingUsers(pendingList as User[]);
    } catch (error) {
      console.error("Fetch users error:", error);
      toast({ title: 'Gagal memuat pengguna', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  /** Cari akun yang ada di tab lain (digunakan untuk cross-tab hint saat hasil pencarian kosong) */
  const crossTabMatches = () => {
    if (!search.trim()) return [];
    const q = search.toLowerCase().trim();
    const allList = [...users, ...pendingUsers];
    const isOrtuTab = activeTab === 'ortu';
    return allList.filter(u => {
      const isOrtu = isOrtuRole(u.role) || (u.email && u.email.endsWith('@ortu.icentre.id'));
      // Hanya cari di tab LAIN
      if (isOrtuTab && !isOrtu) return false;
      if (!isOrtuTab && isOrtu) return false;
      const name = (u.displayName || u.nama || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    }) // flip the condition — we want the other tab
    .filter(() => false); // placeholder, overridden below
  };

  const crossTabMatchesReal = () => {
    if (!search.trim()) return [];
    const q = search.toLowerCase().trim();
    const allList = [...users, ...pendingUsers];
    const isOrtuTab = activeTab === 'ortu';
    return allList.filter(u => {
      const isOrtu = isOrtuRole(u.role) || (u.email && u.email.endsWith('@ortu.icentre.id'));
      // Cari di tab LAIN dari yang sedang aktif
      if (isOrtuTab && isOrtu) return false;      // di tab ortu, skip yg ortu (sudah ditampilkan)
      if (!isOrtuTab && !isOrtu) return false;    // di tab staff, skip yg staff (sudah ditampilkan)
      const name = (u.displayName || u.nama || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  };

  /** Upgrade akun wali santri menjadi akun staf, sambil mempertahankan santriIds */
  const handleUpgradeWaliToStaff = async () => {
    if (!upgradeTargetUser) return;
    const finalPosition = upgradePosition === 'Lainnya' ? upgradeCustomPosition.trim() : upgradePosition;
    if (!finalPosition) {
      toast({ title: 'Jabatan wajib diisi', variant: 'destructive' });
      return;
    }
    setUpgrading(true);
    try {
      const uid = upgradeTargetUser.id || (upgradeTargetUser as any).uid;
      const existingSantriIds = (upgradeTargetUser as any).santriIds || 
                                 ((upgradeTargetUser as any).santriId ? [(upgradeTargetUser as any).santriId] : []);
      await upsertUserProfile(uid, {
        role: upgradeRole,
        roles: [upgradeRole],
        position: finalPosition,
        positions: [finalPosition],
        institution: upgradeInstitution,
        // Pertahankan santriIds agar akses ortu dashboard tetap bisa
        santriIds: existingSantriIds,
        santriId: existingSantriIds[0] || null,
        updatedAt: new Date(),
      });

      // Sinkronkan ke data staf Cloudflare D1 (satu-satunya datastore staf)
      try {
        const emailLower = (upgradeTargetUser.email || '').toLowerCase();
        if (emailLower) {
          const staffPayload = {
            position: finalPosition,
            institution: upgradeInstitution,
            role: upgradeRole,
            authUid: uid,
          };
          const existingStaff: any = await staffApi.get(emailLower).catch(() => null);
          if (existingStaff) {
            await staffApi.update(String(existingStaff.id), staffPayload);
          } else {
            await staffApi.create({
              email: emailLower,
              name: upgradeTargetUser.displayName || upgradeTargetUser.nama || emailLower,
              ...staffPayload
            } as any);
          }
        }
      } catch (staffErr) {
        console.warn('Gagal sinkronkan data staf D1:', staffErr);
      }

      invalidateStaffCache();
      await loadUsers();
      setShowUpgradeModal(false);
      setUpgradeTargetUser(null);
      toast({
        title: '✅ Akun Berhasil di-Upgrade',
        description: `${upgradeTargetUser.displayName || upgradeTargetUser.nama || 'User'} kini menjadi ${finalPosition}. Data santri yang terhubung tetap dipertahankan.`,
        variant: 'success',
        duration: 6000,
      });
    } catch (err: any) {
      console.error('Upgrade error:', err);
      toast({ title: 'Gagal upgrade akun', description: err.message, variant: 'destructive' });
    } finally {
      setUpgrading(false);
    }
  };

  const handleRoleChange = async (uid: string, newRole: string) => {
    setUpdating(uid);
    try {
      await upsertUserProfile(uid, { role: newRole });
      await loadUsers();
      toast({ title: 'Peran berhasil diubah', duration: 2000 });
    } catch (error) {
      toast({ title: 'Gagal mengubah peran', variant: 'destructive' });
    } finally {
      setUpdating(null);
    }
  };

  const handleEditMultiRole = (user: User) => {
    const mappedUser = {
      id: user.uid,
      name: user.nama || user.displayName || '',
      email: user.email || '',
      role: user.role || 'viewer',
      roles: (user as any).roles || [],
      position: (user as any).position || '',
      positions: (user as any).positions || [],
      permissions: (user as any).permissions || [],
      asramaAccess: (user as any).asramaAccess || [],
      isActive: (user as any).isActive !== false,
    };
    setMultiRoleEditingUser(mappedUser);
    setShowMultiRoleEditor(true);
  };

  const handleSaveMultiRole = async (updatedUser: any) => {
    setEditing(true);
    const isOrtu = isOrtuRole(updatedUser.role);
    const uid = updatedUser.id;

    try {
      // Clean up duplicates
      const roles = Array.from(new Set((updatedUser.roles || []).filter((r: string) => r !== updatedUser.role)));
      const positions = Array.from(new Set((updatedUser.positions || []).filter((p: string) => p !== updatedUser.position)));

      const finalPosition = isOrtu ? 'Wali Santri' : updatedUser.position;
      const finalDisplayName = isOrtu ? `Wali Santri ${updatedUser.name.trim()}` : updatedUser.name.trim();

      const updateData: any = {
        displayName: finalDisplayName,
        nama: updatedUser.name.trim(),
        position: finalPosition,
        role: updatedUser.role,
        roles,
        positions,
      };

      await upsertUserProfile(uid, updateData);

      // Sync ke authorized_staff (Cloudflare D1 — satu-satunya sumber)
      try {
        const emailLower = (updatedUser.email || '').toLowerCase().trim();
        if (emailLower) {
          const cleanUserName = cleanTeacherPrefix(updatedUser.name);
          // Cocokkan authUid/email lebih dulu; fallback nama tanpa gelar agar
          // baris D1 yang belum punya authUid tetap ikut terbarui
          // (menggantikan pencocokan nama yang dulu dilakukan di Firestore).
          const matched = authorizedStaff.find(item =>
            (item.authUid && item.authUid === uid) ||
            (item.email && item.email.toLowerCase().trim() === emailLower)
          ) || (cleanUserName && cleanUserName.length >= 3
            ? authorizedStaff.find((item: any) =>
                item.status !== 'nonaktif' && item.status !== 'keluar' &&
                cleanTeacherPrefix(item.name) === cleanUserName)
            : undefined);
          if (matched) {
            sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${matched.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: updatedUser.name.trim(),
                position: finalPosition,
                role: updatedUser.role,
                authUid: uid
              })
            }).catch(() => {});
            invalidateStaffCache();
          }
        }
      } catch (staffSyncErr) {
        console.warn("Gagal sync ke authorized_staff:", staffSyncErr);
      }

      toast({ title: '✅ Multi-Role pengguna berhasil diperbarui', duration: 2000 });
      setShowMultiRoleEditor(false);
      setMultiRoleEditingUser(null);
      await loadUsers();
    } catch (error) {
      console.error(error);
      toast({ title: '❌ Gagal memperbarui Multi-Role', variant: 'destructive' });
    } finally {
      setEditing(false);
    }
  };

  const openEditModal = (u: User) => {
    setEditUser(u);
    const isOrtu = isOrtuRole(u.role);
    const rawName = u.displayName || u.nama || '';
    setEditName(isOrtu ? rawName.replace(/^Wali Santri\s*/i, '') : rawName);
    setEditEmail(u.email || '');
    
    const pos = (u as any).position || '';
    if (pos && !POSITIONS.includes(pos) && !isOrtu) {
      setEditPosition('Lainnya');
      setEditCustomPosition(pos);
    } else {
      setEditPosition(isOrtu ? 'Wali Santri' : pos);
      setEditCustomPosition('');
    }
    setEditRole(u.role || 'viewer');
    setEditInstitution((u as any).institution || '');
    setEditDutyLocation((u as any).dutyLocation || '');
    setEditPassword("");
    // Load santriIds jika wali santri
    if (isOrtu) {
      const sIds = (u as any).santriIds || ((u as any).santriId ? [(u as any).santriId] : []);
      setEditSantriIds(Array.isArray(sIds) ? sIds : [sIds]);
    } else {
      setEditSantriIds([]);
    }
    setEditSantriInput("");
    setShowEditModal(true);
  };

  const handleEditUser = async () => {
    if (!editUser) return;
    if (!editName.trim()) {
      toast({ title: 'Nama tidak boleh kosong', variant: 'destructive' });
      return;
    }
    const isOrtu = isOrtuRole(editUser.role);
    const finalPosition = isOrtu ? 'Wali Santri' : (editPosition === 'Lainnya' ? (editCustomPosition.trim() || 'Lainnya') : editPosition);
    const finalEmail = editEmail.trim() ? normalizeEmail(editEmail, editRole, finalPosition) : (editUser.email || '');

    if (!finalEmail) {
      toast({ title: 'Email tidak boleh kosong', variant: 'destructive' });
      return;
    }
    if (!isValidEmailFormat(finalEmail)) {
      toast({ 
        title: 'Format Email Tidak Valid', 
        description: `Email "${editEmail}" tidak valid. Pastikan format email benar.`, 
        variant: 'destructive' 
      });
      return;
    }

    setEditing(true);
    try {
      // Gunakan editRole (role BARU) bukan isOrtu (role lama) untuk menentukan format nama & field
      const isNewRoleOrtu = isOrtuRole(editRole);
      const finalDisplayName = isNewRoleOrtu ? `Wali Santri ${editName.trim()}` : editName.trim();
      const updateData: any = {
        displayName: finalDisplayName,
        nama: editName.trim(),
        email: finalEmail,
        position: finalPosition,
        positions: [finalPosition],
        role: editRole,
        roles: [editRole],
        institution: isNewRoleOrtu ? null : editInstitution,
        dutyLocation: isNewRoleOrtu ? null : editDutyLocation,
      };
      // Pertahankan santriIds jika ada (baik role lama maupun baru adalah ortu,
      // atau staf yang juga punya linked santri)
      if (isOrtu || isNewRoleOrtu) {
        updateData.santriIds = editSantriIds;
        updateData.santriId = editSantriIds[0] || null;
      }
      // Jika role DIUBAH dari ortu ke staf, tandai sebagai upgraded dan
      // tandai isUpgradedFromWali agar AuthContext tidak memaksanya balik ke ortu
      if (isOrtu && !isNewRoleOrtu) {
        updateData.isUpgradedFromWali = true;
      }
      await upsertUserProfile(editUser.uid, updateData);

      // Sinkron password auth baru jika diisi admin
      if (editPassword && editPassword.trim().length >= 6) {
        try {
          const appName = `temp-edit-${Date.now()}`;
          const tempApp = initializeApp(firebaseConfig, appName);
          const tempAuth = getAuth(tempApp);
          try {
            await createUserWithEmailAndPassword(tempAuth, finalEmail, editPassword.trim());
          } catch (authCreateErr: any) {
            // Jika sudah ada di Auth, tidak apa
          }
          await deleteApp(tempApp);
        } catch (pwdErr) {
          console.warn("Gagal inisialisasi tempAuth password baru:", pwdErr);
        }
      }

      // Sync ke authorized_staff (Cloudflare D1 — satu-satunya sumber)
      try {
        const oldEmailLower = (editUser.email || '').toLowerCase().trim();
        const newEmailLower = finalEmail.toLowerCase().trim();

        const matchedStaff = authorizedStaff.find(item =>
          (item.authUid && item.authUid === editUser.uid) ||
          (item.email && (item.email.toLowerCase().trim() === oldEmailLower || item.email.toLowerCase().trim() === newEmailLower))
        );
        if (matchedStaff) {
          sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${matchedStaff.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: newEmailLower,
              name: editName.trim(),
              position: finalPosition,
              institution: isOrtu ? null : editInstitution || null,
              dutyLocation: isOrtu ? null : editDutyLocation || null,
              role: editRole,
              authUid: editUser.uid
            })
          }).catch(() => {});
          invalidateStaffCache();
        } else {
          // Baris D1 yang belum tertaut uid/email: cocokkan nama tanpa gelar
          // (menggantikan pencocokan nama yang dulu dilakukan di Firestore).
          const cleanEditName = cleanTeacherPrefix(editName);
          const byName = (cleanEditName && cleanEditName.length >= 3)
            ? authorizedStaff.find((item: any) =>
                item.status !== 'nonaktif' && item.status !== 'keluar' &&
                cleanTeacherPrefix(item.name) === cleanEditName)
            : undefined;
          if (byName) {
            sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${byName.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: newEmailLower,
                name: editName.trim(),
                position: finalPosition,
                institution: isOrtu ? null : editInstitution || null,
                dutyLocation: isOrtu ? null : editDutyLocation || null,
                role: editRole,
                authUid: editUser.uid
              })
            }).catch(() => {});
            invalidateStaffCache();
          }
        }
      } catch (staffSyncErr) {
        console.warn("Gagal sync ke authorized_staff:", staffSyncErr);
      }

      toast({ title: '✅ Data pengguna berhasil diperbarui', duration: 2000 });
      setShowEditModal(false);
      setEditUser(null);
      await loadUsers();
    } catch (error) {
      console.error('Edit user error:', error);
      toast({ title: 'Gagal memperbarui data pengguna', variant: 'destructive' });
    } finally {
      setEditing(false);
    }
  };

  // Sync santriIds otomatis untuk 1 akun ortu yang sedang diedit
  const handleSyncSantriForOne = async () => {
    if (!editUser?.email) return;
    setSyncingSantri(true);
    try {
      const email = editUser.email.toLowerCase();
      const prefix = email.split('@')[0];

      const D1_BASE_URL = (import.meta as any).env?.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
      const res = await sessionFetch(`${D1_BASE_URL}/api/students?status=all&limit=5000`);
      if (!res.ok) throw new Error('Gagal mengambil data santri dari Cloudflare D1');
      const json = await res.json();
      const studentsList: any[] = json.data || [];
      if (studentsList.length === 0) throw new Error('Data santri di Cloudflare D1 kosong');

      const cleanPhone = (phone: any): string => {
        if (!phone) return '';
        let str = String(phone).trim().replace(/[\s\-\(\)\+]/g, '');
        if (str.startsWith('62')) str = '0' + str.slice(2);
        return str;
      };

      let matched: string[] = [];

      // Coba cocokkan sebagai NIK
      const nikMatch = studentsList.find((s: any) => s.nik && String(s.nik).trim() === prefix);
      if (nikMatch) {
        matched = [nikMatch.id];
      } else {
        // Coba cocokkan sebagai nomor HP
        const cleanPrefix = cleanPhone(prefix);
        if (cleanPrefix.startsWith('08') && cleanPrefix.length >= 10) {
          studentsList.forEach((s: any) => {
            if (s.hpOrtu) {
              const nums = String(s.hpOrtu).split(/[\/,\;]/).map(cleanPhone).filter(n => n.startsWith('08'));
              if (nums.includes(cleanPrefix)) matched.push(s.id);
            }
          });
        }
      }

      if (matched.length === 0) {
        toast({ title: 'Tidak ditemukan', description: 'Tidak ada santri yang cocok dengan NIK atau nomor HP dari email ini.', variant: 'destructive' });
      } else {
        setEditSantriIds(matched);
        // Tampilkan nama santri yang ditemukan
        const names = matched.map(id => {
          const found = studentsList.find(s => s.id === id);
          return found?.nama || id;
        }).join(', ');
        toast({ title: `✅ Ditemukan ${matched.length} santri`, description: names, duration: 4000 });
      }
    } catch (err: any) {
      toast({ title: 'Gagal sync', description: err.message, variant: 'destructive' });
    } finally {
      setSyncingSantri(false);
    }
  };

  const handleAddUser = async () => {
    if (!addName.trim()) { toast({ title: 'Nama Wajib Diisi', variant: 'destructive' }); return; }
    if (!addEmail.trim()) { toast({ title: 'Email / Username Wajib Diisi', variant: 'destructive' }); return; }
    if (!addPosition.trim()) { toast({ title: 'Jabatan Wajib Diisi', variant: 'destructive' }); return; }
    if (!addInstitution) { toast({ title: 'Lembaga Wajib Diisi', variant: 'destructive' }); return; }
    if (!addDutyLocation) { toast({ title: 'Lokasi Wajib Diisi', variant: 'destructive' }); return; }
    if (!addPassword) { toast({ title: 'Password Wajib Diisi', variant: 'destructive' }); return; }

    const finalEmail = normalizeEmail(addEmail, addRole, addPosition);

    if (!isValidEmailFormat(finalEmail)) {
      toast({ 
        title: 'Format Email Tidak Valid', 
        description: `Email "${addEmail}" tidak valid. Pastikan format benar (contoh: user@gmail.com) atau masukkan No. HP/Username.`, 
        variant: 'destructive' 
      });
      return;
    }

    if (addPassword.length < 6) {
      toast({ title: 'Password terlalu pendek', description: 'Minimal 6 karakter', variant: 'destructive' });
      return;
    }

    if (addPosition === 'Lainnya' && !addCustomPosition.trim()) {
      toast({ title: 'Jabatan Custom Kosong', description: 'Silakan isi nama jabatan custom Anda.', variant: 'destructive' });
      return;
    }

    setAdding(true);
    let tempApp;
    try {
      const appName = `temp-app-${Date.now()}`;
      tempApp = initializeApp(firebaseConfig, appName);
      const tempAuth = getAuth(tempApp);

      let newUser;
      try {
        const userCredential = await createUserWithEmailAndPassword(tempAuth, finalEmail, addPassword);
        newUser = userCredential.user;
      } catch (authError: any) {
        if (authError.code === 'auth/email-already-in-use') {
          try {
            const userCredential = await signInWithEmailAndPassword(tempAuth, finalEmail, addPassword);
            newUser = userCredential.user;
          } catch (signInErr: any) {
            console.warn("Could not sign in to existing auth user with provided password:", signInErr);
            throw authError;
          }
        } else {
          throw authError;
        }
      }

      if (newUser) {
        const finalPosition = addPosition === 'Lainnya' ? addCustomPosition.trim() : addPosition;
        const userProfile = {
          uid: newUser.uid,
          email: finalEmail,
          displayName: addName.trim(),
          nama: addName.trim(),
          role: addRole,
          roles: [addRole],
          position: finalPosition || 'Pengguna',
          positions: [finalPosition || 'Pengguna'],
          institution: addInstitution,
          dutyLocation: addDutyLocation,
          permissions: addRole === 'admin' || addRole === 'super_admin' ? ['all'] : ['view'],
          asramaAccess: ['all'],
          isActive: true,
          isDirectCreated: true,
          createdAt: new Date(),
          createdBy: currentUser?.uid || 'admin',
        };
        await upsertUserProfile(newUser.uid, userProfile);

        sessionFetch('https://sipaksa.azaseradigital.workers.dev/api/staff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: finalEmail,
            name: addName.trim(),
            role: addRole,
            position: finalPosition || 'Pengguna',
            institution: addInstitution,
            dutyLocation: addDutyLocation,
            createdAt: new Date().toISOString(),
            isPreRegistered: true,
            authUid: newUser.uid
          })
        }).catch(() => {});
        invalidateStaffCache();

        toast({ 
          title: `✅ Akun "${addName}" berhasil diaktifkan`, 
          description: `User (${finalEmail}) sudah terdaftar di sistem Auth, Database Profil, dan Panel Admin.`, 
          duration: 5000 
        });

        setAddName("");
        setAddEmail("");
        setAddRole("viewer");
        setAddPosition("");
        setAddCustomPosition("");
        setAddInstitution("");
        setAddDutyLocation("");
        setAddPassword("123456");
        setShowAddModal(false);
        await loadUsers();
      }

      await signOut(tempAuth);
      await deleteApp(tempApp);

    } catch (error: any) {
      console.error('Add user error:', error);
      let errorTitle = 'Gagal menambahkan pengguna';
      let errorMsg = error.message;

      if (error.code === 'auth/email-already-in-use') {
        errorTitle = 'Email / Akun Sudah Terdaftar';
        errorMsg = `Email "${finalEmail}" sudah ada di database autentikasi. Silakan cari nama pengguna di tabel untuk mengedit atau me-reset kata sandinya.`;
      } else if (error.code === 'auth/invalid-email') {
        errorTitle = 'Format Email Ditolak Firebase';
        errorMsg = `Format email "${finalEmail}" tidak valid untuk autentikasi. Pastikan tidak ada spasi atau simbol terlarang.`;
      } else if (error.code === 'auth/weak-password') {
        errorTitle = 'Password Terlalu Pendek';
        errorMsg = 'Kata sandi minimal harus 6 karakter.';
      } else if (error.code === 'auth/operation-not-allowed') {
        errorTitle = 'Layanan Autentikasi Dinonaktifkan';
        errorMsg = 'Provider Email/Password belum diaktifkan di Firebase Console.';
      }

      toast({ title: errorTitle, description: errorMsg, variant: 'destructive', duration: 7000 });
      if (tempApp) await deleteApp(tempApp);
    } finally {
      setAdding(false);
    }
  };

  const [activatingId, setActivatingId] = useState<string | null>(null);

  const handleActivatePendingUser = async (u: any) => {
    const targetEmail = normalizeEmail(u.email, u.role, u.position);
    if (!isValidEmailFormat(targetEmail)) {
      toast({ 
        title: 'Format Email Tidak Valid', 
        description: `Email "${u.email}" tidak memenuhi standar Firebase Auth. Silakan ubah data terlebih dahulu.`, 
        variant: 'destructive' 
      });
      return;
    }

    const okAktif = await confirm({
      title: `Aktifkan akun ${targetEmail}?`,
      description: 'Akun dibuat dengan password default "123456" dan harus segera diganti pengguna.',
      confirmLabel: 'Aktifkan',
    });
    if (!okAktif) return;
    setActivatingId(u.uid);

    let tempApp;
    try {
      const appName = `temp-app-${Date.now()}`;
      tempApp = initializeApp(firebaseConfig, appName);
      const tempAuth = getAuth(tempApp);

      const userCredential = await createUserWithEmailAndPassword(tempAuth, targetEmail, "123456");
      const newUser = userCredential.user;

      if (newUser) {
        const defaultRole = u.role || 'viewer';
        const defaultPosition = u.position || 'Pengguna';
        
        await upsertUserProfile(newUser.uid, {
          uid: newUser.uid,
          email: targetEmail,
          displayName: u.displayName || u.nama || 'Pengguna',
          nama: u.displayName || u.nama || 'Pengguna',
          role: defaultRole,
          roles: [defaultRole],
          position: defaultPosition,
          positions: [defaultPosition],
          institution: u.institution || 'Yayasan',
          dutyLocation: u.dutyLocation || 'Ponpes IC At Tauhid',
          permissions: defaultRole === 'admin' || defaultRole === 'super_admin' ? ['all'] : ['view'],
          asramaAccess: ['all'],
          isActive: true,
          isDirectCreated: true,
          createdAt: new Date(),
          createdBy: currentUser?.uid || 'admin',
        });

        const cleanEmail = targetEmail.toLowerCase().replace(/[^a-z0-9@._-]/g, '');
        const staffHit = authorizedStaff.find((s: any) => {
          const stored = (s.email || '').toLowerCase().replace(/[^a-z0-9@._-]/g, '');
          return stored === cleanEmail;
        });
        if (staffHit) {
          sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${staffHit.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ authUid: newUser.uid, updatedAt: new Date().toISOString() })
          }).catch(() => {});
          invalidateStaffCache();
        } else {
          sessionFetch('https://sipaksa.azaseradigital.workers.dev/api/staff', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: targetEmail,
              name: u.displayName || u.nama || 'Pengguna',
              position: defaultPosition,
              institution: u.institution || 'Yayasan',
              dutyLocation: u.dutyLocation || 'Ponpes IC At Tauhid',
              createdAt: new Date().toISOString(),
              isPreRegistered: true,
              authUid: newUser.uid
            })
          }).catch(() => {});
          invalidateStaffCache();
        }

        if (u.isPending) {
          await deletePendingUser(u.uid);
        }

        toast({ 
          title: `✅ Akun ${targetEmail} aktif`, 
          description: `Pengguna bisa login dengan password: 123456`, 
          duration: 5000,
          variant: 'success'
        });
        await loadUsers();
      }
      
      await signOut(tempAuth);
    } catch (error: any) {
      console.error('Activate pending user error:', error);
      if (error.code === 'auth/email-already-in-use') {
        toast({ 
          title: 'Akun Sudah Ada', 
          description: `Email ${targetEmail} sudah terdaftar di database utama. Silakan klik ikon 'Kirim Link Reset Password' (kuning) di sebelahnya, lalu minta pengguna mengecek email mereka untuk login.`, 
          variant: 'destructive',
          duration: 8000
        });
      } else {
        toast({ title: 'Gagal mengaktifkan pengguna', description: error.message, variant: 'destructive' });
      }
    } finally {
      if (tempApp) {
        await deleteApp(tempApp);
      }
      setActivatingId(null);
    }
  };

  const handleSyncStaffNames = async () => {
    if (syncing) return;
    setSyncing(true);
    let updatedUsersCount = 0;
    let updatedStaffCount = 0;
    let newUsersCreated = 0;
    try {
      // 1. Ambil data terbaru (staf resmi: Cloudflare D1 via Worker API)
      const currentUsers = await listUserProfiles();
      const liveStaffList: any[] = [];
      try {
        const staffRes = await sessionFetch('https://sipaksa.azaseradigital.workers.dev/api/staff?status=all');
        if (staffRes.ok) {
          const staffJson = await staffRes.json();
          (Array.isArray(staffJson?.data) ? staffJson.data : []).forEach((s: any) => {
            if (s.status !== 'nonaktif' && s.status !== 'keluar') {
              liveStaffList.push({ ...s, id: s.id });
            }
          });
        }
      } catch (e) {
        console.warn('Gagal membaca authorized_staff D1:', e);
      }

      // Gabungkan juga dari authorizedStaff cache jika ada
      authorizedStaff.forEach(s => {
        if (!liveStaffList.some(ls => ls.id === s.id || (ls.email && s.email && ls.email.toLowerCase().trim() === s.email.toLowerCase().trim()))) {
          liveStaffList.push(s);
        }
      });

      const matchedStaffIds = new Set<string>();

      // A. Loop user (staf/admin) dan sinkronkan dengan data staf resmi
      for (const u of currentUsers) {
        if (isOrtuRole(u.role) || (u.email && u.email.endsWith('@ortu.icentre.id'))) continue;

        const uEmail = (u.email || '').toLowerCase().trim();
        const uCleanName = cleanTeacherPrefix(String(u.displayName || u.nama || u.name || ''));

        // Cari kecocokan di data staf: by authUid, by email, atau by normalized name
        const matchedStaff = liveStaffList.find(s => {
          if (matchedStaffIds.has(s.id)) return false;
          if (s.authUid && s.authUid === u.uid) return true;
          const sEmail = (s.email || '').toLowerCase().trim();
          if (sEmail && uEmail && sEmail === uEmail) return true;
          const sCleanName = cleanTeacherPrefix(s.name);
          if (sCleanName && uCleanName && sCleanName === uCleanName && sCleanName.length >= 3) return true;
          return false;
        });

        if (matchedStaff) {
          matchedStaffIds.add(matchedStaff.id);
          const sEmail = (matchedStaff.email || '').toLowerCase().trim();
          const targetName = matchedStaff.name || u.displayName || u.nama || '';
          const targetPosition = matchedStaff.position || u.position || 'Guru';
          const targetRole = matchedStaff.role || getRoleFromPosition(targetPosition as any) || u.role || 'guru';
          const targetInst = matchedStaff.institution || u.institution || 'Yayasan';

          // Bersihkan positions & roles dari badge generic 'Pengguna' / 'user'
          const cleanPositions = Array.from(new Set(
            [targetPosition, ...((u as any).positions || [])]
              .map(String)
              .filter(p => p && p.toLowerCase() !== 'pengguna' && p.toLowerCase() !== 'user')
          ));
          const cleanRoles = Array.from(new Set(
            [targetRole, ...((u as any).roles || [])]
              .map(String)
              .filter(r => r && r !== 'user' && r !== 'pengguna' && r !== 'viewer')
          ));

          let finalEmail = uEmail;
          // Rekonsiliasi email: prioritaskan email asli (non-dummy seperti @gmail.com)
          if (isDummyEmail(uEmail) && !isDummyEmail(sEmail)) {
            finalEmail = sEmail;
          } else if (!isDummyEmail(uEmail) && isDummyEmail(sEmail)) {
            // Update email staf dummy ke email asli akun user (D1)
            try {
              sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${matchedStaff.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  email: uEmail,
                  authUid: u.uid
                })
              }).catch(() => {});
              invalidateStaffCache();
              updatedStaffCount++;
            } catch (_) {}
          } else if (u.uid && matchedStaff.authUid !== u.uid) {
            // Tautkan authUid ke baris staf (D1)
            try {
              sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${matchedStaff.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ authUid: u.uid })
              }).catch(() => {});
              invalidateStaffCache();
            } catch (_) {}
          }

          const userPayload: any = {
            displayName: targetName,
            nama: targetName,
            name: targetName,
            email: finalEmail,
            position: targetPosition,
            positions: cleanPositions,
            role: targetRole,
            roles: cleanRoles,
            institution: targetInst,
          };

          const needsUserUpdate =
            u.displayName !== targetName ||
            u.nama !== targetName ||
            u.position !== targetPosition ||
            u.role !== targetRole ||
            (u.email || '').toLowerCase().trim() !== finalEmail;

          if (needsUserUpdate) {
            await upsertUserProfile(u.uid, userPayload);
            updatedUsersCount++;
          }
        }
      }

      // B. Daftarkan staf dari authorizedStaff yang belum ada di users
      for (const s of liveStaffList) {
        if (matchedStaffIds.has(s.id)) continue;
        const sEmail = (s.email || '').toLowerCase().trim();
        const sCleanName = cleanTeacherPrefix(s.name);
        if (!s.name) continue;

        const exists = currentUsers.some(u => {
          const uEmail = (u.email || '').toLowerCase().trim();
          if (sEmail && uEmail && sEmail === uEmail) return true;
          const uCleanName = cleanTeacherPrefix(String(u.displayName || u.nama || u.name || ''));
          return uCleanName && sCleanName && uCleanName === sCleanName && sCleanName.length >= 3;
        });

        if (!exists && sEmail) {
          const newUid = s.authUid || `staff_${s.id.replace(/[^a-zA-Z0-9]/g, '_')}`;
          const targetPosition = s.position || 'Guru';
          const targetRole = s.role || getRoleFromPosition(targetPosition as any) || 'guru';
          await upsertUserProfile(newUid, {
            uid: newUid,
            displayName: s.name,
            nama: s.name,
            name: s.name,
            email: sEmail,
            position: targetPosition,
            positions: [targetPosition],
            role: targetRole,
            roles: [targetRole],
            institution: s.institution || 'Yayasan',
            dutyLocation: s.dutyLocation || 'Ponpes IC At Tauhid',
            createdAt: new Date(),
            isAutoSynced: true
          });
          newUsersCreated++;
        }
      }

      invalidateStaffCache();
      await loadUsers();
      toast({
        title: 'Sinkronisasi Berhasil',
        description: `${updatedUsersCount} data pengguna diperbarui, ${updatedStaffCount} email staf disinkronkan, ${newUsersCreated} akun staf ditambahkan.`,
        duration: 4000,
        variant: 'success'
      });
    } catch (err: any) {
      console.error('Sync error:', err);
      toast({ title: 'Gagal Sinkronisasi', description: err.message, variant: 'destructive' });
    } finally {
      setSyncing(false);
    }
  };

  const handleResetPassword = async (uid: string, emailArg: string, name: string, roleArg?: string) => {
    const email = (emailArg || '').trim();
    const role = (roleArg || '').trim();
    const emailAsli = email && email !== '–' && email !== '-';

    // Akun wali era lama menyimpan alamat virtual @ortu.icentre.id yang tidak
    // punya kotak masuk — link reset Firebase tidak akan pernah dibaca siapa
    // pun. Impor Firestore 2026-09 bahkan ada yang kehilangan kolom emailnya,
    // jadi role 'ortu' ikut jadi penanda, bukan domain email saja.
    const isWaliVirtual = role === 'ortu' || (emailAsli && email.toLowerCase().endsWith('@ortu.icentre.id'));

    if (!isWaliVirtual && !emailAsli) {
      toast({
        title: 'Tidak Bisa Direset',
        description: `Akun ${name} tidak punya alamat email di database. Buka tab ini lalu tekan "Sinkron Nama Wali" untuk melengkapinya.`,
        variant: 'destructive',
      });
      return;
    }

    if (isWaliVirtual) {
      if (!uid) {
        toast({ title: 'Reset Gagal', description: 'Akun ini belum punya uid di D1, sinkronkan dulu.', variant: 'destructive' });
        return;
      }
      const okReset = await confirm({
        title: `Reset sandi akun wali ${name}${emailAsli ? ` (${email})` : ''}?`,
        description: 'Sandi baru akan kembali menjadi tanggal lahir santri dalam format DDMMYYYY.',
        confirmLabel: 'Reset',
      });
      if (!okReset) return;

      setResettingEmail(email || uid);
      try {
        const hasil = await resetWaliPassword(uid);
        toast({
          title: 'Sandi Wali Direset',
          description: `${hasil.petunjuk} Silakan kabari wali santri ${hasil.santri} melalui nomor HP yang tercatat.`,
          duration: 8000,
          variant: 'success',
        });
        await loadUsers();
      } catch (error: any) {
        console.error('Reset sandi wali error:', error);
        toast({ title: 'Reset Gagal', description: error.message || 'Gagal mereset sandi akun wali.', variant: 'destructive' });
      } finally {
        setResettingEmail(null);
      }
      return;
    }

    const okKirim = await confirm({
      title: `Kirim link reset password ke ${name}?`,
      description: `Tautan akan dikirim ke ${email}.`,
      confirmLabel: 'Kirim',
    });
    if (!okKirim) return;

    setResettingEmail(email);
    try {
      await sendPasswordResetEmail(auth, email);
      toast({ title: 'Berhasil', description: `Link reset password telah dikirim ke ${email}`, duration: 5000 });
    } catch (error: any) {
      console.error('Reset password error:', error);
      toast({ title: 'Error', description: 'Gagal mengirim email reset password.', variant: 'destructive' });
    } finally {
      setResettingEmail(null);
    }
  };
  
  const handleMassFixOrtuRoles = async () => {
    const okMassFix = await confirm({
      title: 'Perbaiki peran & status semua akun wali?',
      description: 'Sistem akan memeriksa dan memperbaiki peran serta status SEMUA akun wali santri.',
      confirmLabel: 'Perbaiki',
    });
    if (!okMassFix) return;
    setSyncing(true);
    let updatedCount = 0;
    try {
      const syncPromises = users.map(async (u) => {
        const isOrtu = isOrtuRole(u.role) ||
                       (u.email && u.email.endsWith('@ortu.icentre.id')) ||
                       (Array.isArray((u as any).santriIds) && (u as any).santriIds.length > 0) ||
                       (Array.isArray((u as any).roles) && (u as any).roles.includes('ortu'));
        if (isOrtu) {
          const payload: any = {};
          let needsUpdate = false;

          // Akun ganda (staf + wali): 'ortu' hanya ditambahkan ke daftar role.
          // Menimpa role menjadi 'ortu' membuat jabatan stafnya hilang dan guru
          // masuk ke dashboard wali pada login berikutnya.
          const isStaffAccount = profileHasStaffEvidence(u as any);

          if (isStaffAccount) {
            const currentRoles = Array.isArray((u as any).roles) ? (u as any).roles : (u.role ? [u.role] : []);
            if (!currentRoles.includes('ortu')) {
              payload.roles = [...currentRoles, 'ortu'];
              needsUpdate = true;
            }
          } else if (u.role !== 'ortu' || u.position !== 'Wali Santri') {
            payload.role = 'ortu';
            payload.position = 'Wali Santri';
            payload.roles = ['ortu'];
            needsUpdate = true;
          }

          if (!u.displayName || u.displayName === 'Pengguna' || u.displayName === 'Pengguna Baru' || u.displayName === '–' || u.displayName === '-') {
            const fallbackName = u.nama || 'Wali Santri';
            payload.displayName = fallbackName;
            payload.nama = fallbackName;
            needsUpdate = true;
          }

          if (needsUpdate) {
            updatedCount++;
            await upsertUserProfile(u.uid, payload);
          }
        }
      });

      await Promise.all(syncPromises);
      if (updatedCount > 0) {
        await loadUsers();
        toast({ title: 'Perbaikan Berhasil', description: `${updatedCount} akun wali santri telah diperbarui.`, variant: 'success' });
      } else {
        toast({ title: 'Data Aman', description: 'Semua akun wali santri sudah memiliki data yang benar.' });
      }
    } catch (err) {
      console.error('Mass fix error:', err);
      toast({ title: 'Gagal Memperbaiki', variant: 'destructive' });
    } finally {
      setSyncing(false);
    }
  };

  const handleSyncOrtuNames = async () => {
    const okSync = await confirm({
      title: 'Sinkronkan nama & email akun wali?',
      description: 'Sistem akan mencocokkan data santri (santriIds / NIK / HP) untuk melengkapi nama dan email akun wali santri.',
      confirmLabel: 'Sinkronkan',
    });
    if (!okSync) return;
    setSyncing(true);
    let updatedCount = 0;
    try {
      // Ambil data santri dari Cloudflare D1
      let studentsList: any[] = [];
      try {
        studentsList = await getStudents({ includeInactive: true });
      } catch (fsErr) {
        console.warn("Gagal memuat data santri:", fsErr);
      }

      if (studentsList.length === 0) {
        toast({ title: 'Gagal', description: 'Data santri tidak ditemukan di database.', variant: 'destructive' });
        return;
      }

      // Kunci santri era lama disimpan dalam banyak bentuk (uid santri, 'nis_<nis>',
      // NIK, no.HP, id_santri bertitik), jadi peta tunggal berbasis id saja
      // membuat sebagian besar akun wali tidak terbaca.
      const bersih = (v: unknown) => String(v ?? '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
      const studentsMap = new Map<string, any>();
      const taruh = (k: string, s: any) => { if (k && !studentsMap.has(k)) studentsMap.set(k, s); };
      studentsList.forEach(s => {
        taruh(String(s.id || '').trim().toLowerCase(), s);
        [s.id_santri, s.nis, s.nisn, s.nik].forEach((v) => {
          const raw = String(v || '').trim().toLowerCase();
          taruh(raw, s);
          taruh(bersih(v), s);
          if (raw) { taruh(`nis_${raw}`, s); taruh(`nis_${bersih(v)}`, s); }
        });
        const hp = String(s.hpOrtu || '').replace(/[^\d]/g, '');
        taruh(hp, s);
        taruh(hp.replace(/^0/, '62'), s);
      });

      const cariSantri = (...keys: unknown[]): any => {
        for (const raw of keys) {
          const k = String(raw ?? '').trim().toLowerCase();
          if (!k) continue;
          const s = studentsMap.get(k) || studentsMap.get(bersih(k)) || studentsMap.get(k.replace(/^nis_/, ''));
          if (s) return s;
        }
        return null;
      };

      const syncPromises = users.map(async (u) => {
        const isOrtu = isOrtuRole(u.role) || 
                       (u.email && u.email.endsWith('@ortu.icentre.id')) || 
                       (Array.isArray((u as any).santriIds) && (u as any).santriIds.length > 0) ||
                       (Array.isArray((u as any).roles) && (u as any).roles.includes('ortu'));
        if (!isOrtu) return;

        const kunciTersimpan: unknown[] = [
          ...(Array.isArray((u as any).santriIds) ? (u as any).santriIds : []),
          ...(u as any).santriId ? [(u as any).santriId] : [],
        ];
        let matchedStudent = cariSantri(...kunciTersimpan);

        // 2. Cek email prefix (NIK / HP / NIS)
        const email = (u.email || '').toLowerCase().trim();
        if (!matchedStudent && email.includes('@')) {
          matchedStudent = cariSantri(email.split('@')[0].trim());
        }

        if (matchedStudent) {
          const studentName = matchedStudent.nama || '';
          const targetDisplayName = `Wali Santri ${studentName}`;

          const updates: any = {};
          let needsUpdate = false;

          if (!u.displayName || u.displayName === '–' || u.displayName === '-' || u.displayName === 'Pengguna' || u.displayName.toLowerCase() === 'wali santri') {
            updates.displayName = targetDisplayName;
            updates.nama = studentName;
            needsUpdate = true;
          }
          // Kolom email yang kosong TIDAK diisi dari tebakan (HP/NIK/NIS): akun
          // aslinya di Firebase Auth sudah punya alamat, dan alamat hasil karangan
          // membuat wali tidak bisa login. Worker /api/wali-reset-password
          // menyalin alamat aslinya saat sandi akun itu direset.
          if (profileHasStaffEvidence(u as any)) {
            const currentRoles = Array.isArray((u as any).roles) ? (u as any).roles : (u.role ? [u.role] : []);
            if (!currentRoles.includes('ortu')) {
              updates.roles = [...currentRoles, 'ortu'];
              needsUpdate = true;
            }
          } else if (u.role !== 'ortu' || u.position !== 'Wali Santri') {
            updates.role = 'ortu';
            updates.position = 'Wali Santri';
            updates.roles = ['ortu'];
            needsUpdate = true;
          }
          if (matchedStudent.lembaga && u.institution !== matchedStudent.lembaga) {
            updates.institution = matchedStudent.lembaga;
            needsUpdate = true;
          }

          if (needsUpdate) {
            await upsertUserProfile(u.uid, updates);
            updatedCount++;
          }
        }
      });

      await Promise.all(syncPromises);
      if (updatedCount > 0) {
        await loadUsers();
        toast({ title: 'Sinkronisasi Berhasil', description: `${updatedCount} nama wali santri telah disinkronkan.`, variant: 'success' });
      } else {
        toast({ title: 'Data Sudah Sinkron', description: 'Semua nama wali santri sudah sesuai dengan database santri.' });
      }
    } catch (err: any) {
      console.error('Sync Ortu error:', err);
      toast({ title: 'Gagal Sinkronisasi', description: err.message, variant: 'destructive' });
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteUser = async (uid: string, name: string) => {
    const ok = await confirm({
      title: `Hapus pengguna "${name}"?`,
      description: 'Akun ini akan segera kehilangan akses ke sistem.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;

    const found = users.find(u => u.uid === uid) || pendingUsers.find(u => u.uid === uid);
    const userEmail = (found?.email || '').toLowerCase().trim();

    // Optimistic UI: Segera hilangkan dari tabel agar UI responsif seketika
    setUsers(prev => prev.filter(u => u.uid !== uid));
    setPendingUsers(prev => prev.filter(u => u.uid !== uid));
    setSelectedUids(prev => prev.filter(id => id !== uid));

    try {
      if (uid.includes('_at_')) {
        await withTimeout(deletePendingUser(uid), 3000);
        toast({ title: '✅ Undangan dibatalkan', duration: 2000 });
      } else {
        // Hapus profil pengguna dari Firestore
        await withTimeout(deleteUserProfile(uid), 4000).catch(e => console.warn('Hapus user Firestore warning:', e));

        // Cari staf terkait di authorizedStaff (cocokkan authUid atau email)
        const staffHits = authorizedStaff.filter((s: any) => 
          (s.authUid && s.authUid === uid) ||
          (userEmail && s.email && s.email.toLowerCase().trim() === userEmail)
        );

        // Hapus dari D1 API Cloudflare
        const D1_BASE_URL = (import.meta as any).env?.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
        for (const staffHit of staffHits) {
          try {
            await withTimeout(sessionFetch(`${D1_BASE_URL}/api/staff/${staffHit.id}`, { method: 'DELETE' }), 2000);
          } catch (_) {}
        }
        invalidateStaffCache();

        invalidateStaffCache();
        toast({ title: '✅ Pengguna berhasil dihapus', duration: 2000 });
      }
      await loadUsers();
    } catch (error) {
      console.error('Delete user error:', error);
      toast({ title: 'Gagal menghapus pengguna', variant: 'destructive' });
      await loadUsers();
    }
  };

  const handleBulkDelete = async () => {
    if (selectedUids.length === 0) return;
    const ok = await confirm({
      title: `Hapus ${selectedUids.length} pengguna terpilih?`,
      description: 'Semua akun terpilih akan kehilangan akses ke sistem.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    
    setIsBulkDeleting(true);
    const uidsToDelete = [...selectedUids];

    // Optimistic UI: langsung update tabel agar tidak menggantung di mata pengguna
    setUsers(prev => prev.filter(u => !uidsToDelete.includes(u.uid)));
    setPendingUsers(prev => prev.filter(u => !uidsToDelete.includes(u.uid)));
    setSelectedUids([]);

    try {
      const deletedNames: string[] = [];
      const userIdsToDelete: string[] = [];
      const pendingIdsToDelete: string[] = [];
      const staffIdsToDelete: string[] = [];

      uidsToDelete.forEach(uid => {
        const found = users.find(u => u.uid === uid) || pendingUsers.find(u => u.uid === uid);
        const userEmail = (found?.email || '').toLowerCase().trim();
        if (found) {
          const name = found.displayName || found.nama;
          if (name) deletedNames.push(name.trim().toLowerCase());
        }

        if (uid.includes('_at_')) {
          pendingIdsToDelete.push(uid);
        } else {
          userIdsToDelete.push(uid);
        }

        // Cari staf terkait berdasarkan authUid maupun email
        const staffHits = authorizedStaff.filter((s: any) => 
          (s.authUid && s.authUid === uid) ||
          (userEmail && s.email && s.email.toLowerCase().trim() === userEmail)
        );
        staffHits.forEach(staffHit => {
          staffIdsToDelete.push(staffHit.id);
        });
      });
      
      // 1. Hapus dari Firestore users & pendingUsers dengan timeout pengaman
      await withTimeout(
        Promise.all([
          deleteManyPendingUsers(pendingIdsToDelete),
          deleteManyUserProfiles(userIdsToDelete),
        ]),
        5000
      ).catch(e => console.warn('Hapus user Firestore error / timeout:', e));

      // 2. Hapus dari Cloudflare D1
      const D1_BASE_URL = (import.meta as any).env?.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
      for (const sId of staffIdsToDelete) {
        try {
          await withTimeout(sessionFetch(`${D1_BASE_URL}/api/staff/${sId}`, { method: 'DELETE' }), 2000);
        } catch (_) {}
      }

      invalidateStaffCache();
      toast({ title: '✅ Pengguna terpilih berhasil dihapus', duration: 2000 });
      await loadUsers();
    } catch (error) {
      console.error('Bulk delete error:', error);
      toast({ title: 'Gagal menghapus beberapa pengguna', variant: 'destructive' });
      await loadUsers();
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const toggleSelectAll = () => {
    const currentList = filteredUsers();
    const currentUids = currentList.map(u => u.uid);
    const allSelected = currentUids.every(uid => selectedUids.includes(uid));
    
    if (allSelected) {
      setSelectedUids(prev => prev.filter(uid => !currentUids.includes(uid)));
    } else {
      setSelectedUids(prev => Array.from(new Set([...prev, ...currentUids])));
    }
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const XLSX = await import('xlsx');
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });

        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows: string[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

        if (rows.length === 0) {
          toast({ title: 'File kosong', variant: 'destructive' });
          return;
        }

        const firstRowHeader = rows[0].map((c: any) => String(c).trim().toLowerCase());
        const hasHeader = firstRowHeader.some(c =>
          ['email', 'nama', 'name', 'jabatan', 'position', 'lembaga', 'lokasi', 'location'].includes(c)
        );

        const COL_KEYWORDS: Record<string, string[]> = {
          email:       ['email', 'e-mail', 'mail'],
          name:        ['nama', 'name', 'fullname', 'nama lengkap'],
          position:    ['jabatan', 'position', 'posisi', 'job'],
          institution: ['lembaga', 'institution', 'instansi', 'unit'],
          gender:      ['gender', 'jenis kelamin', 'kelamin', 'ikhwan', 'akhwat'],
          location:    ['lokasi', 'location', 'tempat', 'wilayah', 'site'],
        };

        const colIdx: Record<string, number> = {};
        if (hasHeader) {
          Object.entries(COL_KEYWORDS).forEach(([field, keywords]) => {
            const idx = firstRowHeader.findIndex(h => keywords.some(k => h.includes(k)));
            if (idx !== -1) colIdx[field] = idx;
          });
        }

        const dataStartIdx = hasHeader ? 1 : 0;
        if (colIdx.email === undefined) {
          const sampleRow = rows[dataStartIdx] || [];
          const emailCol = sampleRow.findIndex((v: any) => String(v).includes('@'));
          colIdx.email = emailCol !== -1 ? emailCol : 0;
        }

        const eIdx = colIdx.email ?? 0;
        if (colIdx.name        === undefined) colIdx.name        = eIdx + 1;
        if (colIdx.position    === undefined) colIdx.position    = eIdx + 2;
        if (colIdx.institution === undefined) colIdx.institution = eIdx + 3;
        if (colIdx.gender      === undefined) colIdx.gender      = eIdx + 4;
        if (colIdx.location    === undefined) colIdx.location    = eIdx + 5;

        const headerNames = hasHeader ? rows[0] : [];
        const mapPreview = Object.entries(colIdx)
          .map(([f, i]) => `  ${f.padEnd(11)}: Kolom ${i} → "${headerNames[i] || i}"`)
          .join('\n');
        const sampleDataRow = rows[dataStartIdx] || [];
        const samplePreview = Object.entries(colIdx)
          .map(([f, i]) => `  ${f.padEnd(11)}: "${String(sampleDataRow[i] || '').trim()}"`)
          .join('\n');

        const proceed = await confirm({
          title: `Import ${rows.length - dataStartIdx} baris data pengguna?`,
          description: (
            <span className="whitespace-pre-line">
              {`Header: ${hasHeader ? 'Ditemukan' : 'Tidak ada (pakai posisi)'}\n\n` +
                `Pemetaan kolom:\n${mapPreview}\n\n` +
                `Contoh baris pertama:\n${samplePreview}`}
            </span>
          ),
          confirmLabel: 'Import',
        });
        if (!proceed) { return; }

        setLoading(true);
        const updates: any = {};
        const userUpserts: Array<Promise<void>> = [];
        const pendingUpserts: Array<Promise<void>> = [];
        let successCount = 0;
        let updateCount = 0;
        let skippedCount = 0;

        const normalizeName = (n: string) =>
          (n || '').toLowerCase().trim()
           .replace(/\b(dr|drs|ir|hj|h|m|s\.pd|s\.ag|s\.t|m\.pd|m\.ag|s\.sos|s\.kom)\b\.?/g, '')
           .replace(/\s+/g, ' ').trim();

        for (let i = dataStartIdx; i < rows.length; i++) {
          const row = rows[i];
          const getVal = (field: string) => String(row[colIdx[field]] ?? '').trim();

          let email       = getVal('email');
          const nama      = getVal('name');
          const jabatan   = getVal('position');
          const lembaga   = getVal('institution');
          const gender    = getVal('gender');
          const lokasi    = getVal('location');

          if (!nama) continue;
          
          email = email.replace(/^[^a-zA-Z0-9]+/, '').toLowerCase().trim();
          const hasEmail = email.includes('@');

          let finalLokasi = 'Ponpes IC At Tauhid';
          const locStr = (lokasi || gender).toUpperCase();
          if (locStr.includes('SDITA')) finalLokasi = 'SDITA';
          else if (locStr.includes('PONPES') || locStr.includes('TAUHID')) finalLokasi = 'Ponpes IC At Tauhid';

          if (hasEmail) {
            const cleanImportEmail = email.replace(/[^a-z0-9@._]/g, '');
            const existingUser = users.find(u => {
              const clean = (u.email || '').toLowerCase().replace(/[^a-z0-9@._]/g, '');
              return clean === cleanImportEmail;
            });

            if (existingUser) {
              userUpserts.push(upsertUserProfile(existingUser.uid, {
                nama,
                displayName: existingUser.displayName || nama,
                position: jabatan || existingUser.position,
                institution: lembaga || existingUser.institution,
                dutyLocation: finalLokasi,
                lastImportAt: new Date(),
              }));
            } else {
              const emailKey = email.replace(/\./g, '_').replace(/@/g, '_at_');
              pendingUpserts.push(upsertPendingUser(emailKey, {
                displayName: nama,
                email: email,
                role: 'viewer',
                position: jabatan || 'Pengguna',
                institution: lembaga || 'Yayasan',
                dutyLocation: finalLokasi,
                createdAt: new Date(),
                isImported: true,
              }));
            }
          }

          const normImport = normalizeName(nama);
          const cleanEmail = hasEmail ? email.replace(/[^a-z0-9@._]/g, '') : '';

          const allMatches = authorizedStaff.filter(s => {
            if (updates[`authorizedStaff/${s.id}`] === null) return false;
            
            if (hasEmail && s.email) {
              const storedClean = (s.email as string).toLowerCase().replace(/[^a-z0-9@._]/g, '');
              if (storedClean === cleanEmail) return true;
            }
            
            const normStored = normalizeName(s.name || '');
            if (normStored && normImport &&
               (normStored === normImport ||
                normStored.includes(normImport) ||
                normImport.includes(normStored))) return true;
            return false;
          });

          const primary    = allMatches[0];
          const duplicates = allMatches.slice(1);

          if (primary) {
            sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${primary.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...(hasEmail ? { email } : {}),
                name: nama,
                position: jabatan || primary.position || 'Guru',
                institution: lembaga || primary.institution || 'Yayasan',
                dutyLocation: finalLokasi,
                updatedAt: new Date().toISOString()
              })
            }).catch(() => {});
            updateCount++;

            duplicates.forEach(dup => {
              sessionFetch(`https://sipaksa.azaseradigital.workers.dev/api/staff/${dup.id}`, {
                method: 'DELETE'
              }).catch(() => {});
            });
          } else if (hasEmail) {
            sessionFetch('https://sipaksa.azaseradigital.workers.dev/api/staff', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: email,
                name: nama,
                position: jabatan || 'Pengguna',
                institution: lembaga || 'Yayasan',
                dutyLocation: finalLokasi,
                createdAt: new Date().toISOString(),
                isPreRegistered: true,
              })
            }).catch(() => {});
            successCount++;
          } else {
            skippedCount++;
          }
        }

        await Promise.all([...userUpserts, ...pendingUpserts]);
        invalidateStaffCache();
        await loadUsers();
        toast({ 
          title: `✅ Import Berhasil`, 
          description: `${updateCount} staf diperbarui, ${successCount} baru.`,
          duration: 6000 
        });
      } catch (err) {
        console.error('Import error:', err);
        toast({ title: 'Gagal Import', description: String(err), variant: 'destructive' });
      } finally {
        setLoading(false);
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDownload = () => {
    const filtered = filteredUsers();
    if (filtered.length === 0) {
      toast({ title: 'Tidak ada data', variant: 'destructive' });
      return;
    }
    const BOM = '\uFEFF'; 
    const csv = [
      ["Nama", "Email", "Peran", "Jabatan Utama", "Semua Jabatan", "Lembaga", "Lokasi Tugas", "Status Login", "Terakhir Login"].join(","),
      ...filtered.map((u) => {
        const roleLabel = ROLES.find(r => r.value === u.role)?.label || u.role || "Viewer";
        const positionStr = u.position || "-";
        const allPositions = Array.from(new Set([positionStr, ...((u as any).positions || [])])).join("; ");
        const statusLogin = u.lastLogin ? "Sudah Login" : "Belum Pernah Login";
        const lastLoginStr = u.lastLogin ? new Date(u.lastLogin).toLocaleString('id-ID') : "-";
        return [
          `"${(u.displayName || u.nama || "-").replace(/"/g, '""')}"`,
          `"${(u.email || "-").replace(/"/g, '""')}"`,
          `"${roleLabel.replace(/"/g, '""')}"`,
          `"${positionStr.replace(/"/g, '""')}"`,
          `"${allPositions.replace(/"/g, '""')}"`,
          `"${((u as any).institution || "-").replace(/"/g, '""')}"`,
          `"${((u as any).dutyLocation || "-").replace(/"/g, '""')}"`,
          `"${statusLogin}"`,
          `"${lastLoginStr}"`
        ].join(",");
      }),
    ].join("\n");
    const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daftar-pengguna-${activeTab}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const handleDownloadTahfizhOnly = () => {
    const allList = [...users, ...pendingUsers];
    const tahfizhTeachers = allList.filter(u => {
      const isOrtu = isOrtuRole(u.role) || (u.email && u.email.endsWith('@ortu.icentre.id'));
      if (isOrtu) return false;
      
      return (
        u.role === 'guru_tahfidz' || u.role === 'guru_tahfizh' ||
        u.position === 'Guru Tahfizh' || u.position === 'Guru Tahfidz' ||
        ((u as any).roles || []).some((r: string) => r === 'guru_tahfidz' || r === 'guru_tahfizh') ||
        ((u as any).positions || []).some((p: string) => p.toLowerCase().includes('tahfizh') || p.toLowerCase().includes('tahfidz'))
      );
    });

    if (tahfizhTeachers.length === 0) {
      toast({ title: 'Tidak ada data Guru Tahfizh', variant: 'destructive' });
      return;
    }

    const BOM = '\uFEFF'; 
    const csv = [
      ["Nama", "Email", "Peran Utama", "Jabatan Utama", "Semua Jabatan", "Lembaga", "Lokasi Tugas", "Status Login", "Terakhir Login"].join(","),
      ...tahfizhTeachers.map((u) => {
        const roleLabel = ROLES.find(r => r.value === u.role)?.label || u.role || "Guru Tahfizh";
        const positionStr = u.position || "Guru Tahfizh";
        const allPositions = Array.from(new Set([positionStr, ...((u as any).positions || [])])).join("; ");
        const statusLogin = u.lastLogin ? "Sudah Login" : "Belum Pernah Login";
        const lastLoginStr = u.lastLogin ? new Date(u.lastLogin).toLocaleString('id-ID') : "-";
        return [
          `"${(u.displayName || u.nama || "-").replace(/"/g, '""')}"`,
          `"${(u.email || "-").replace(/"/g, '""')}"`,
          `"${roleLabel.replace(/"/g, '""')}"`,
          `"${positionStr.replace(/"/g, '""')}"`,
          `"${allPositions.replace(/"/g, '""')}"`,
          `"${((u as any).institution || "-").replace(/"/g, '""')}"`,
          `"${((u as any).dutyLocation || "-").replace(/"/g, '""')}"`,
          `"${statusLogin}"`,
          `"${lastLoginStr}"`
        ].join(",");
      }),
    ].join("\n");

    const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daftar-guru-tahfizh-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast({ title: 'Berhasil mengunduh', description: `${tahfizhTeachers.length} data Guru Tahfizh berhasil diunduh.` });
  };

  // Daftar lembaga dinamis dari data users yang sudah di-load
  const availableInstitutions = useMemo(() => {
    const instSet = new Set<string>();
    const customOrder = ['Yayasan', 'MTA', 'SDITA', 'SMPITA', 'SMAITA'];
    users.forEach(u => {
      const inst = (u as any).institution;
      if (inst) {
        String(inst).split(',').forEach(i => {
          const trimmed = i.trim();
          if (trimmed) instSet.add(trimmed);
        });
      }
    });
    return Array.from(instSet).sort((a, b) => {
      const ia = customOrder.indexOf(a);
      const ib = customOrder.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [users]);

  const filteredUsers = () => {
    const isOrtuTab = activeTab === 'ortu';
    const allList = [...users, ...pendingUsers];
    const q = search.toLowerCase().trim();
    
    return allList.filter(u => {
      const isOrtu = isOrtuRole(u.role) || (u.email && u.email.endsWith('@ortu.icentre.id'));
      if (isOrtuTab && !isOrtu) return false;
      if (!isOrtuTab && isOrtu) return false;
      
      if (!isOrtuTab && filterInstitution) {
        const userInsts = u.institution ? String(u.institution).split(',').map(s => s.trim()).filter(Boolean) : [];
        if (!userInsts.includes(filterInstitution)) return false;
      }

      if (filterLoginStatus === 'logged_in' && !u.lastLogin) return false;
      if (filterLoginStatus === 'never_logged_in' && u.lastLogin) return false;

      if (filterRolePosition) {
        if (filterRolePosition === 'guru_tahfidz') {
          const isTahfizh = 
            u.role === 'guru_tahfidz' || u.role === 'guru_tahfizh' ||
            u.position === 'Guru Tahfizh' || u.position === 'Guru Tahfidz' ||
            ((u as any).roles || []).some((r: string) => r === 'guru_tahfidz' || r === 'guru_tahfizh') ||
            ((u as any).positions || []).some((p: string) => p.toLowerCase().includes('tahfizh') || p.toLowerCase().includes('tahfidz'));
          if (!isTahfizh) return false;
        } else {
          const matchesRole = u.role === filterRolePosition || ((u as any).roles || []).includes(filterRolePosition);
          const matchesPos = (u.position || '').toLowerCase().includes(filterRolePosition.toLowerCase()) || 
                             ((u as any).positions || []).some((p: string) => p.toLowerCase().includes(filterRolePosition.toLowerCase()));
          if (!matchesRole && !matchesPos) return false;
        }
      }
      
      if (q) {
        const name = (u.displayName || u.nama || '').toLowerCase();
        const email = (u.email || '').toLowerCase();
        const role = (u.role || '').toLowerCase();
        const pos = (u.position || '').toLowerCase();
        
        return name.includes(q) || email.includes(q) || role.includes(q) || pos.includes(q);
      }
      
      return true;
    });
  };

  const toggleSelectUser = (uid: string) => {
    setSelectedUids(prev => 
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  const initials = (name: string) =>
    (name || "?")
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  const roleColor = (role: string) => {
    const map: Record<string, string> = {
      super_admin: styles.roleAdmin,
      admin: styles.roleAdmin,
      kepala_sekolah: styles.roleGuru,
      kesiswaan: styles.roleGuru,
      guru: styles.roleGuru,
      wali_kelas: styles.roleWali,
      guru_tahfidz: styles.roleGuru,
      petugas_monitor: styles.roleGuru,
      pengurus_yayasan: styles.roleGuru,
      tu: styles.roleGuru,
      ortu: styles.roleWali,
    };
    return map[role] || styles.rolePengguna;
  };

  const list = filteredUsers();

  return (
    <div className={isEmbedded ? styles.screenEmbedded : styles.screen}>
      {/* Header (Only for Standalone Route) */}
      {!isEmbedded && (
        <div className={styles.header}>
          <button className={styles.backBtn} onClick={() => window.history.back()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <span className={styles.appTitle}>Akun Login & Hak Akses</span>
          <div className={styles.headerIcons}>
            <button className={styles.iconBtn} onClick={() => window.location.reload()} title="Refresh Data">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 1 1 1.5 6.3"/></svg>
            </button>
            <button className={styles.iconBtn}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            </button>
            <button className={styles.iconBtn}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
            </button>
          </div>
        </div>
      )}

      <div className={styles.body}>
        {/* Hero Card */}
        <div className={styles.heroCard}>
          <div className={styles.heroLeft}>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className={styles.heroTitle}>Akun Login & Hak Akses</h1>
              <a
                href="/staff-management"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                title="Buka Data Kepegawaian TU / HRD"
              >
                💼 Data Kepegawaian (TU) →
              </a>
            </div>
            <p className={styles.heroDesc}>Kelola akun pengguna, reset password, dan hak akses login sistem (Superadmin, Admin, Guru, Musyrif, Ortu).</p>
          </div>
          <div className={styles.heroActions}>
            <button className={`${styles.downloadBtn} ${styles.btnRose}`} onClick={handleMassFixOrtuRoles} disabled={loading || syncing}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
              <span>Fix Role Wali</span>
            </button>
            <button className={`${styles.downloadBtn} ${styles.btnAmber}`} onClick={handleSyncStaffNames} disabled={loading || syncing}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 1 1 1.5 6.3"/></svg>
              <span>{syncing ? 'Sinkron...' : 'Sync Nama'}</span>
            </button>
            <button className={`${styles.downloadBtn} ${styles.btnEmerald}`} onClick={handleDownloadTahfizhOnly} disabled={loading} title="Download CSV khusus daftar Guru Tahfizh saja">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              <span>Unduh Guru Tahfizh</span>
            </button>
            <button className={styles.downloadBtn} onClick={handleDownload} disabled={loading || list.length === 0}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              <span>Unduh CSV</span>
            </button>
            <label className={styles.importBtn}>
              <input type="file" accept=".csv,.xlsx,.xls" onChange={handleImportCSV} style={{ display: 'none' }} />
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              <span>Import Excel/CSV</span>
            </label>
            <button className={`${styles.downloadBtn} ${styles.btnPrimary}`} onClick={() => setShowAddModal(true)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>+ Tambah User</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
          {/* Search */}
          <div className={styles.searchWrap} style={{ flex: 1, margin: 0, minWidth: '250px' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#888780" strokeWidth="1.8"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              className={styles.searchInput}
              type="text"
              placeholder="Cari nama, email, atau peran..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className={styles.clearBtn} onClick={() => setSearch("")}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#888780" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            )}
          </div>
          
          {/* Role / Position Filter */}
          <select 
            value={filterRolePosition} 
            onChange={(e) => setFilterRolePosition(e.target.value)}
            style={{ 
              padding: '0 35px 0 15px', 
              borderRadius: '12px', 
              border: filterRolePosition === 'guru_tahfidz' ? '1px solid #0D9488' : '1px solid #E5E7EB', 
              background: filterRolePosition === 'guru_tahfidz' ? '#F0FDF4' : 'white', 
              color: filterRolePosition === 'guru_tahfidz' ? '#0F766E' : '#374151', 
              minWidth: '180px', 
              outline: 'none',
              appearance: 'none',
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 12px center',
              fontSize: '14px',
              fontWeight: '600'
            }}
          >
            <option value="">Semua Peran & Jabatan</option>
            <option value="guru_tahfidz">📖 Guru Tahfizh Saja</option>
            <option value="wali_kelas">🏫 Wali Kelas</option>
            <option value="kepala_sekolah">🎓 Kepala Sekolah</option>
            <option value="guru">👨‍🏫 Guru Mapel</option>
            <option value="admin">🔑 Admin / Super Admin</option>
            <option value="musyrif">🕌 Musyrif</option>
            <option value="tu">💼 TU</option>
          </select>

          {/* Login Status Filter */}
          <select 
            value={filterLoginStatus} 
            onChange={(e) => setFilterLoginStatus(e.target.value as any)}
            style={{ 
              padding: '0 35px 0 15px', 
              borderRadius: '12px', 
              border: '1px solid #E5E7EB', 
              background: 'white', 
              color: '#374151', 
              minWidth: '180px', 
              outline: 'none',
              appearance: 'none',
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 12px center',
              fontSize: '14px',
              fontWeight: '600'
            }}
          >
            <option value="all">Semua Status Login</option>
            <option value="logged_in">🟢 Sudah Pernah Login</option>
            <option value="never_logged_in">🔴 Belum Pernah Login</option>
          </select>

          {/* Institution Filter */}
          <select 
            value={filterInstitution} 
            onChange={(e) => setFilterInstitution(e.target.value)}
            style={{ 
              padding: '0 35px 0 15px', 
              borderRadius: '12px', 
              border: '1px solid #E5E7EB', 
              background: 'white', 
              color: '#374151', 
              minWidth: '160px', 
              outline: 'none',
              appearance: 'none',
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 12px center',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            <option value="">Semua Lembaga</option>
            {availableInstitutions.map(inst => (
              <option key={inst} value={inst}>{inst}</option>
            ))}
          </select>
        </div>

        {/* Table Card */}
        <div className={styles.tableCard}>
          <div className={styles.tableHeader}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px' }}>
              <div>
                <h2 className={styles.tableTitle}>Daftar Pengguna</h2>
                <p className={styles.tableDesc}>Kelola peran dan akses pengguna sistem.</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', background: '#F3F4F6', padding: '4px', borderRadius: '10px' }}>
                <button 
                  onClick={() => setActiveTab('staff')}
                  style={{ 
                    padding: '8px 16px', 
                    borderRadius: '8px', 
                    border: 'none', 
                    background: activeTab === 'staff' ? 'white' : 'transparent', 
                    color: activeTab === 'staff' ? '#4F46E5' : '#4B5563', 
                    fontWeight: activeTab === 'staff' ? '600' : '500', 
                    boxShadow: activeTab === 'staff' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    cursor: 'pointer',
                    fontSize: '14px',
                    transition: 'all 0.2s'
                  }}
                >
                  Akun Staff / Admin
                </button>
                <button 
                  onClick={() => setActiveTab('ortu')}
                  style={{ 
                    padding: '8px 16px', 
                    borderRadius: '8px', 
                    border: 'none', 
                    background: activeTab === 'ortu' ? 'white' : 'transparent', 
                    color: activeTab === 'ortu' ? '#4F46E5' : '#4B5563', 
                    fontWeight: activeTab === 'ortu' ? '600' : '500', 
                    boxShadow: activeTab === 'ortu' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    cursor: 'pointer',
                    fontSize: '14px',
                    transition: 'all 0.2s'
                  }}
                >
                  Akun Wali Santri
                </button>
              </div>
            </div>
            
            {/* Contextual Action Buttons */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '16px', flexWrap: 'wrap' }}>
              {activeTab === 'staff' ? (
                <button 
                  className={styles.fixBtn} 
                  onClick={handleSyncStaffNames} 
                  disabled={syncing}
                  style={{ background: '#B45309', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 1 1 1.5 6.3"/></svg>
                  <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Nama Staf'}</span>
                </button>
              ) : (
                <>
                  <button 
                    className={styles.fixBtn} 
                    onClick={handleMassFixOrtuRoles} 
                    disabled={syncing}
                    style={{ background: '#B45309', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
                    <span>Perbaiki Role Wali</span>
                  </button>
                  <button 
                    className={styles.fixBtn} 
                    onClick={handleSyncOrtuNames} 
                    disabled={syncing}
                    style={{ background: '#047857', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
                    <span>Sinkron Nama Wali (Database)</span>
                  </button>
                  {/* Tombol cari akun wali untuk di-upgrade ke staf — terutama untuk kasus guru yang terdaftar sebagai wali */}
                  {search.trim() && list.length === 1 && (
                    <button
                      onClick={() => {
                        setUpgradeTargetUser(list[0]);
                        setUpgradePosition('Guru Tahfizh');
                        setUpgradeRole('guru_tahfidz');
                        setUpgradeInstitution((list[0] as any).institution || 'SMPITA');
                        setUpgradeCustomPosition('');
                        setShowUpgradeModal(true);
                      }}
                      style={{ background: '#0369A1', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>
                      <span>Jadikan Staf: {list[0].displayName || list[0].nama || list[0].email}</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {loading ? (
            <div className={styles.emptyState}>
              <div className={styles.skeletonRow} />
              <div className={styles.skeletonRow} style={{ width: "80%" }} />
              <div className={styles.skeletonRow} style={{ width: "65%" }} />
            </div>
          ) : list.length === 0 ? (
            <div className={styles.emptyState}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#B4B2A9" strokeWidth="1.4"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              <p>Tidak ada pengguna ditemukan.</p>
              {/* Cross-tab hint: tampilkan jika ada hasil di tab lain */}
              {search.trim() && crossTabMatchesReal().length > 0 && (
                <div style={{
                  marginTop: 16,
                  padding: '12px 16px',
                  background: '#FEF3C7',
                  border: '1px solid #F59E0B',
                  borderRadius: 12,
                  maxWidth: 420,
                  textAlign: 'left',
                }}>
                  <div style={{ fontWeight: 700, color: '#92400E', fontSize: 13, marginBottom: 6 }}>
                    ⚠️ Ditemukan di tab {activeTab === 'staff' ? '"Akun Wali Santri"' : '"Akun Staff/Admin"'}
                  </div>
                  {crossTabMatchesReal().slice(0, 3).map(u => (
                    <div key={(u as any).uid || u.id} style={{ fontSize: 12, color: '#78350F', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>👤 <strong>{u.displayName || u.nama || '–'}</strong> — {u.email || '–'}</span>
                    </div>
                  ))}
                  {crossTabMatchesReal().length > 3 && (
                    <div style={{ fontSize: 11, color: '#92400E', marginTop: 4 }}>
                      +{crossTabMatchesReal().length - 3} lainnya
                    </div>
                  )}
                  <button
                    onClick={() => setActiveTab(activeTab === 'staff' ? 'ortu' : 'staff')}
                    style={{
                      marginTop: 10,
                      background: '#B45309',
                      border: 'none',
                      borderRadius: 8,
                      padding: '6px 14px',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Pindah ke tab {activeTab === 'staff' ? 'Akun Wali Santri' : 'Akun Staff/Admin'} →
                  </button>
                  {/* Jika di tab Staff dan user ditemukan di tab Wali, tawarkan upgrade langsung */}
                  {activeTab === 'staff' && crossTabMatchesReal().length === 1 && (
                    <button
                      onClick={() => {
                        const u = crossTabMatchesReal()[0];
                        setUpgradeTargetUser(u as any);
                        setUpgradePosition('Guru Tahfizh');
                        setUpgradeRole('guru_tahfidz');
                        setUpgradeInstitution((u as any).institution || 'SMPITA');
                        setUpgradeCustomPosition('');
                        setShowUpgradeModal(true);
                      }}
                      style={{
                        marginTop: 8,
                        background: '#0369A1',
                        border: 'none',
                        borderRadius: 8,
                        padding: '6px 14px',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>
                      Jadikan Staf langsung →
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <div className={styles.colHeader} style={{ gridTemplateColumns: '40px 2fr 3fr 2fr' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <input 
                    type="checkbox" 
                    className={styles.bulkCheckbox}
                    checked={list.length > 0 && list.every(u => selectedUids.includes(u.uid))}
                    onChange={toggleSelectAll}
                  />
                </div>
                <span className={styles.colNama}>Nama</span>
                <span className={styles.colEmail}>Email</span>
                <span className={styles.colPeran}>Peran</span>
              </div>
              <div className={styles.divider} />
              {list.map((u, i) => {
                const nama = u.displayName || u.nama || "–";
                const email = u.email || "–";
                const role = u.role || "viewer";
                const isSelected = selectedUids.includes(u.uid);
                return (
                  <div key={u.uid}>
                    <div 
                      className={`${styles.userRow} ${isSelected ? styles.userRowSelected : ''}`}
                      style={{ gridTemplateColumns: '40px 2fr 3fr 2fr' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <input 
                          type="checkbox" 
                          className={styles.bulkCheckbox}
                          checked={isSelected}
                          onChange={() => toggleSelectUser(u.uid)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      <div className={styles.colNama} onClick={() => toggleSelectUser(u.uid)} style={{ cursor: 'pointer' }}>
                        <div className={styles.userAvatar}>{initials(nama)}</div>
                        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                          <span className={styles.userName} title={nama}>{nama}</span>
                          
                          {/* Positions & Multi-Roles Badges */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px', marginBottom: '2px', alignItems: 'center' }}>
                            {u.position && (
                              <span style={{ fontSize: '9px', fontWeight: 800, background: '#F1F5F9', color: '#475569', padding: '1px 5px', borderRadius: '4px', border: '1px solid #E2E8F0', whiteSpace: 'nowrap' }}>
                                {u.position}
                              </span>
                            )}
                            {(u as any).positions && Array.from(new Set(((u as any).positions as string[]).filter(p => p !== u.position))).map(pos => (
                              <span key={pos} style={{ fontSize: '9px', fontWeight: 600, background: '#F8FAFC', color: '#475569', padding: '1px 5px', borderRadius: '4px', border: '1px dashed #CBD5E1', whiteSpace: 'nowrap' }}>
                                {pos}
                              </span>
                            ))}
                            {(u as any).roles && Array.from(new Set(((u as any).roles as string[]).filter(r => r !== u.role))).map(role => (
                              <span key={role} style={{ fontSize: '9px', fontWeight: 700, background: '#EEF2FF', color: '#4F46E5', padding: '1px 5px', borderRadius: '4px', border: '1px solid #C7D2FE', whiteSpace: 'nowrap' }}>
                                + {role}
                              </span>
                            ))}
                          </div>

                          {u.lastLogin ? (
                            <span style={{ fontSize: '10px', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
                              🟢 Login: {(() => { const d = (u.lastLogin as unknown as { toDate?: () => Date })?.toDate ? (u.lastLogin as unknown as { toDate: () => Date }).toDate() : new Date(u.lastLogin as string); return isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); })()}
                            </span>
                          ) : (
                            <span style={{ fontSize: '9px', color: '#B91C1C', fontWeight: 700, background: '#FEF2F2', padding: '1px 6px', borderRadius: '4px', border: '1px solid #FCA5A5', width: 'fit-content', marginTop: '2px' }}>
                              🔴 Belum Pernah Login
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`${styles.colEmail} ${styles.emailText}`} title={email}>{email}</span>
                      <div className={styles.colPeran}>
                        {updating === u.uid ? (
                          <div className={styles.miniSpinner} />
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className={`${styles.roleSelect} ${u.isPending ? styles.rolePending : roleColor(role)}`} style={{ cursor: 'default' }}>
                              {u.isPending ? 'Pending' : (ROLES.find(r => r.value === role)?.label || role)}
                            </span>
                            {!u.isPending && (
                              <>
                                <button
                                  className={styles.editBtn}
                                  onClick={() => openEditModal(u)}
                                  title="Edit pengguna"
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                </button>
                                <button
                                  className={styles.editBtn}
                                  onClick={() => handleEditMultiRole(u)}
                                  title="Multi-Role & Jabatan"
                                  style={{ color: '#6D28D9' }}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                                </button>
                              </>
                            )}
                            {/* Tombol upgrade wali → staf (hanya di tab Akun Wali Santri) */}
                            {!u.isPending && activeTab === 'ortu' && (
                              <button
                                className={styles.editBtn}
                                onClick={() => {
                                  setUpgradeTargetUser(u);
                                  setUpgradePosition('Guru Tahfizh');
                                  setUpgradeRole('guru_tahfidz');
                                  setUpgradeInstitution((u as any).institution || 'SMPITA');
                                  setUpgradeCustomPosition('');
                                  setShowUpgradeModal(true);
                                }}
                                title="Jadikan Staf / Asatidzah (pertahankan data santri)"
                                style={{ color: '#0369A1' }}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>
                              </button>
                            )}
                            <button
                              className={styles.editBtn}
                              onClick={() => handleResetPassword(u.uid, u.email || '', nama, role)}
                              disabled={!!resettingEmail}
                              title={
                                role === 'ortu' || (u.email || '').toLowerCase().endsWith('@ortu.icentre.id')
                                  ? 'Reset Sandi Wali (kembali ke tanggal lahir santri)'
                                  : 'Kirim Link Reset Password'
                              }
                              style={{ color: '#B45309' }}
                            >
                              {resettingEmail === ((u.email || '').trim() || u.uid) ? (
                                <div className={styles.miniSpinner} style={{ width: '12px', height: '12px', borderTopColor: '#B45309' }} />
                              ) : (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3m-3-3l-2.5-2.5"></path></svg>
                              )}
                            </button>
                            {role !== 'super_admin' && (
                              <button
                                className={styles.editBtn}
                                onClick={() => handleActivatePendingUser(u)}
                                disabled={activatingId === u.uid}
                                title={u.isPending ? "Aktifkan Akun Baru (Pass: 123456)" : "Sertifikasi/Daftarkan ke Sistem Login (Pass: 123456)"}
                                style={{ color: '#047857' }}
                              >
                                {activatingId === u.uid ? (
                                  <div className={styles.miniSpinner} style={{ width: '12px', height: '12px', borderTopColor: '#047857' }} />
                                ) : (
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                                )}
                              </button>
                            )}
                            <button
                              className={styles.editBtn}
                              onClick={() => handleDeleteUser(u.uid, nama)}
                              title={u.isPending ? "Batalkan Undangan" : "Hapus pengguna"}
                              style={{ color: '#E11D48' }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    {i < list.length - 1 && <div className={styles.rowDivider} />}
                  </div>
                );
              })}
            </div>
          )}
          
          {selectedUids.length > 0 && (
            <div className={styles.bulkActionBar}>
              <div className={styles.bulkActionInfo}>
                <span className={styles.bulkActionCount}>{selectedUids.length}</span>
                <span>pengguna terpilih</span>
              </div>
              <div className={styles.bulkActionButtons}>
                <button 
                  className={styles.bulkCancelBtn}
                  onClick={() => setSelectedUids([])}
                >
                  Batal
                </button>
                <button 
                  className={styles.bulkDeleteBtn}
                  onClick={handleBulkDelete}
                  disabled={isBulkDeleting}
                >
                  {isBulkDeleting ? 'Menghapus...' : 'Hapus Terpilih'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary */}
        <div className={styles.summaryGrid}>
          {[
            { tag: 'admin', label: 'Admin' },
            { tag: 'guru', label: 'Guru' },
            { tag: 'ortu', label: 'Wali' },
            { tag: 'viewer', label: 'Viewer' }
          ].map((cat) => (
            <div key={cat.tag} className={styles.summaryCard}>
              <span className={styles.summaryCount}>
                {users.filter((u) => {
                  const r = u.role || 'viewer';
                  if (cat.tag === 'admin') return r === 'admin' || r === 'super_admin';
                  if (cat.tag === 'guru') return ['guru', 'guru_tahfidz', 'kesiswaan', 'kepala_sekolah'].includes(r);
                  if (cat.tag === 'ortu') return isOrtuRole(r);
                  if (cat.tag === 'viewer') return r === 'viewer';
                  return r === cat.tag;
                }).length}
              </span>
              <span className={styles.summaryLabel}>{cat.label}</span>
            </div>
          ))}
        </div>

        {/* Tambah Pengguna Button */}
        <button className={styles.addUserBtn} onClick={() => setShowAddModal(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {/* Modal – Tambah Pengguna */}
      {showAddModal && (
        <div className={styles.overlay} onClick={() => setShowAddModal(false)}>
          <div className={styles.bottomSheet} onClick={(e) => e.stopPropagation()}>
            <div className={styles.sheetHandle} />
            <div className={styles.sheetHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#EEEDFE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#534AB7' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
                </div>
                <div>
                  <h3 className={styles.sheetTitle}>Tambah Pengguna Baru</h3>
                  <p className={styles.sheetDesc}>Daftarkan akun staf atau admin ke sistem.</p>
                </div>
              </div>
              <button className={styles.sheetClose} onClick={() => setShowAddModal(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Nama Lengkap <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                  <input className={styles.formInput} type="text" placeholder="Masukkan nama lengkap..." value={addName} onChange={(e) => setAddName(e.target.value)} />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Alamat Email / No. HP / Username <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg></div>
                  <input 
                    className={styles.formInput} 
                    type="text" 
                    placeholder="contoh@gmail.com atau No. HP / Username" 
                    value={addEmail} 
                    onChange={(e) => setAddEmail(e.target.value)} 
                  />
                </div>
                <span style={{ fontSize: '11px', color: '#475569', marginTop: '2px', display: 'block' }}>
                  Bisa email (misal <code>nama@gmail.com</code>) atau No. HP / Username (domain disesuaikan otomatis).
                </span>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Jabatan / Posisi <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div>
                  <select 
                    className={styles.formSelect} 
                    value={addPosition} 
                    onChange={(e) => {
                      const pos = e.target.value;
                      setAddPosition(pos);
                      if (pos && pos !== 'Lainnya') {
                        const inferredRole = getRoleFromPosition(pos as any);
                        if (inferredRole) setAddRole(inferredRole);
                      }
                    }}
                  >
                    <option value="">Pilih Jabatan</option>
                    {POSITIONS.map(pos => (<option key={pos} value={pos}>{pos}</option>))}
                  </select>
                </div>
              </div>

              {addPosition === 'Lainnya' && (
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Jabatan Custom <span style={{color:'#E11D48'}}>*</span></label>
                  <div className={styles.inputWrapper}>
                    <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                    <input className={styles.formInput} type="text" placeholder="Isi nama jabatan custom..." value={addCustomPosition} onChange={(e) => setAddCustomPosition(e.target.value)} />
                  </div>
                </div>
              )}

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Peran (Role) <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
                  <select className={styles.formSelect} value={addRole} onChange={(e) => setAddRole(e.target.value)}>
                    {ROLES.map(r => (<option key={r.value} value={r.value}>{r.label}</option>))}
                  </select>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Lembaga / Unit (Bisa pilih lebih dari satu) <span style={{color:'#E11D48'}}>*</span></label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', padding: '10px', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                  {(['Yayasan', ...availableInstitutions.filter(i => i !== 'Yayasan')]).map(inst => {
                    const isChecked = addInstitution.split(',').map(s => s.trim()).includes(inst);
                    return (
                      <label key={inst} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '650', color: '#334155' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            let list = addInstitution ? addInstitution.split(',').map(s => s.trim()).filter(Boolean) : [];
                            if (e.target.checked) {
                              if (inst === 'Yayasan') {
                                list = ['Yayasan'];
                              } else {
                                list = list.filter(item => item !== 'Yayasan');
                                list.push(inst);
                              }
                            } else {
                              list = list.filter(item => item !== inst);
                            }
                            setAddInstitution(list.join(', '));
                          }}
                          style={{ accentColor: '#10B981', cursor: 'pointer' }}
                        />
                        {inst}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Lokasi Tugas <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>
                  <select className={styles.formSelect} value={addDutyLocation} onChange={(e) => setAddDutyLocation(e.target.value)}>
                    <option value="">Pilih Lokasi</option>
                    <option value="Ponpes IC At Tauhid">Ponpes IC At Tauhid</option>
                    <option value="SDITA">SDITA (Non-Asrama)</option>
                  </select>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Password Akun <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
                  <input className={styles.formInput} type="password" placeholder="Minimal 6 karakter..." value={addPassword} onChange={(e) => setAddPassword(e.target.value)} />
                </div>
              </div>
            </div>

            <button 
              className={`${styles.sheetSubmitBtn} ${adding ? styles.sheetSubmitLoading : ''}`}
              onClick={handleAddUser}
              disabled={adding}
            >
              {adding ? 'Memproses...' : 'Tambah Pengguna'}
            </button>
          </div>
        </div>
      )}

      {/* Modal – Edit Pengguna */}
      {showEditModal && editUser && (
        <div className={styles.overlay} onClick={() => { setShowEditModal(false); setEditUser(null); }}>
          <div className={styles.bottomSheet} onClick={(e) => e.stopPropagation()}>
            <div className={styles.sheetHandle} />
            <div className={styles.sheetHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#EEEDFE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#534AB7' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </div>
                <div>
                  <h3 className={styles.sheetTitle}>Edit Data Pengguna</h3>
                  <p className={styles.sheetDesc}>Perbarui informasi profil atau peran user.</p>
                </div>
              </div>
              <button className={styles.sheetClose} onClick={() => { setShowEditModal(false); setEditUser(null); }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Nama Lengkap <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                  <input className={styles.formInput} type="text" placeholder="Masukkan nama..." value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Email / Username Akun <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg></div>
                  <input className={styles.formInput} type="text" placeholder="nama@email.com atau username/no HP..." value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                </div>
                {editUser && editEmail.trim().toLowerCase() !== (editUser.email || '').trim().toLowerCase() && (
                  <span style={{ fontSize: '11px', color: '#B45309', marginTop: '4px', display: 'block', fontWeight: '600' }}>
                    ⚠️ Email login akan diperbarui menjadi: {editEmail}
                  </span>
                )}
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Jabatan / Posisi <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div>
                  <select className={styles.formSelect} value={editPosition} onChange={(e) => setEditPosition(e.target.value)}>
                    <option value="">Pilih Jabatan</option>
                    {isOrtuRole(editUser.role) ? (
                      <option value="Wali Santri">Wali Santri</option>
                    ) : (
                      POSITIONS.map(pos => (<option key={pos} value={pos}>{pos}</option>))
                    )}
                  </select>
                </div>
              </div>

              {editPosition === 'Lainnya' && !isOrtuRole(editUser.role) && (
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Jabatan Custom <span style={{color:'#E11D48'}}>*</span></label>
                  <div className={styles.inputWrapper}>
                    <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                    <input className={styles.formInput} type="text" placeholder="Isi nama jabatan custom..." value={editCustomPosition} onChange={(e) => setEditCustomPosition(e.target.value)} />
                  </div>
                </div>
              )}

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Peran (Role) <span style={{color:'#E11D48'}}>*</span></label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
                  <select className={styles.formSelect} value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                    {ROLES.map(r => (<option key={r.value} value={r.value}>{r.label}</option>))}
                  </select>
                </div>
              </div>

              {!isOrtuRole(editUser.role) && (
                <>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Lembaga / Unit (Bisa pilih lebih dari satu) <span style={{color:'#E11D48'}}>*</span></label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', padding: '10px', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                      {(['Yayasan', ...availableInstitutions.filter(i => i !== 'Yayasan')]).map(inst => {
                        const isChecked = editInstitution.split(',').map(s => s.trim()).includes(inst);
                        return (
                          <label key={inst} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '650', color: '#334155' }}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                let list = editInstitution ? editInstitution.split(',').map(s => s.trim()).filter(Boolean) : [];
                                if (e.target.checked) {
                                  if (inst === 'Yayasan') {
                                    list = ['Yayasan'];
                                  } else {
                                    list = list.filter(item => item !== 'Yayasan');
                                    list.push(inst);
                                  }
                                } else {
                                  list = list.filter(item => item !== inst);
                                }
                                setEditInstitution(list.join(', '));
                              }}
                              style={{ accentColor: '#10B981', cursor: 'pointer' }}
                            />
                            {inst}
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Lokasi Tugas <span style={{color:'#E11D48'}}>*</span></label>
                    <div className={styles.inputWrapper}>
                      <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>
                      <select className={styles.formSelect} value={editDutyLocation} onChange={(e) => setEditDutyLocation(e.target.value)}>
                        <option value="">Pilih Lokasi</option>
                        <option value="Ponpes IC At Tauhid">Ponpes IC At Tauhid</option>
                        <option value="SDITA">SDITA (Non-Asrama)</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Password Baru (Opsional)</label>
                <div className={styles.inputWrapper}>
                  <div className={styles.inputIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
                  <input className={styles.formInput} type="password" placeholder="Kosongkan jika tidak ingin mengganti password..." value={editPassword} onChange={(e) => setEditPassword(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Section santriIds — hanya tampil untuk wali santri */}
            {isOrtuRole(editUser.role) && (
              <div style={{ margin: '0 0 16px', padding: '16px', background: '#F0FDF4', borderRadius: '16px', border: '1px solid #BBF7D0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: '#166534' }}>
                    🔗 Data Anak (santriIds)
                  </label>
                  <button
                    onClick={handleSyncSantriForOne}
                    disabled={syncingSantri}
                    style={{ fontSize: '11px', fontWeight: '700', color: '#fff', background: '#15803D', border: 'none', borderRadius: '8px', padding: '5px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: syncingSantri ? 'spin 1s linear infinite' : 'none' }}><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                    {syncingSantri ? 'Mencari...' : 'Sync Otomatis'}
                  </button>
                </div>

                {/* Daftar santriIds yang sudah ada */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px', minHeight: '32px' }}>
                  {editSantriIds.length === 0 ? (
                    <span style={{ fontSize: '11px', color: '#64748B', fontStyle: 'italic' }}>Belum ada santri terhubung</span>
                  ) : (
                    editSantriIds.map((id, i) => (
                      <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#DCFCE7', color: '#166534', fontSize: '11px', fontWeight: '700', padding: '3px 10px', borderRadius: '20px', border: '1px solid #BBF7D0' }}>
                        {id}
                        <button
                          onClick={() => setEditSantriIds(prev => prev.filter((_, idx) => idx !== i))}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#B91C1C', fontWeight: 'bold', fontSize: '13px', lineHeight: 1, padding: 0 }}
                        >×</button>
                      </span>
                    ))
                  )}
                </div>

                {/* Input tambah ID manual */}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    value={editSantriInput}
                    onChange={e => setEditSantriInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && editSantriInput.trim()) {
                        const id = editSantriInput.trim();
                        if (!editSantriIds.includes(id)) setEditSantriIds(prev => [...prev, id]);
                        setEditSantriInput('');
                      }
                    }}
                    placeholder="Ketik ID santri lalu Enter..."
                    style={{ flex: 1, fontSize: '12px', padding: '8px 12px', borderRadius: '10px', border: '1px solid #BBF7D0', background: '#fff', outline: 'none' }}
                  />
                  <button
                    onClick={() => {
                      const id = editSantriInput.trim();
                      if (id && !editSantriIds.includes(id)) setEditSantriIds(prev => [...prev, id]);
                      setEditSantriInput('');
                    }}
                    disabled={!editSantriInput.trim()}
                    style={{ fontSize: '12px', fontWeight: '700', color: '#fff', background: '#15803D', border: 'none', borderRadius: '10px', padding: '8px 14px', cursor: 'pointer', opacity: editSantriInput.trim() ? 1 : 0.4 }}
                  >
                    + Tambah
                  </button>
                </div>
                <p style={{ fontSize: '10px', color: '#6B7280', marginTop: '6px' }}>
                  Klik "Sync Otomatis" untuk mencari santri berdasarkan NIK/HP dari email akun ini, atau tambahkan ID santri secara manual.
                </p>
              </div>
            )}

            <button 
              className={`${styles.sheetSubmitBtn} ${editing ? styles.sheetSubmitLoading : ''}`}
              onClick={handleEditUser}
              disabled={editing}
            >
              {editing ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>
      )}

      {/* Multi-Role Editor Modal */}
      {showMultiRoleEditor && multiRoleEditingUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
          <div className="max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <MultiRoleEditor
              user={multiRoleEditingUser}
              onSave={handleSaveMultiRole}
              onCancel={() => {
                setShowMultiRoleEditor(false);
                setMultiRoleEditingUser(null);
              }}
            />
          </div>
        </div>
      )}

      {/* ─── Modal Upgrade Wali → Staf ─── */}
      {showUpgradeModal && upgradeTargetUser && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 16 }}
          onClick={() => !upgrading && setShowUpgradeModal(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 20, padding: 28, maxWidth: 460, width: '100%', boxShadow: '0 24px 60px -12px rgba(0,0,0,0.4)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: '#E0F2FE', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0EA5E9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16, color: '#0F172A' }}>Upgrade Akun ke Staf / Asatidzah</div>
                <div style={{ fontSize: 12, color: '#475569' }}>Data santri yang terhubung akan tetap dipertahankan</div>
              </div>
            </div>

            {/* Info akun target */}
            <div style={{ background: '#F8FAFC', borderRadius: 10, padding: '10px 14px', marginBottom: 18, border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#1E293B' }}>{upgradeTargetUser.displayName || upgradeTargetUser.nama || '–'}</div>
              <div style={{ fontSize: 12, color: '#475569' }}>{upgradeTargetUser.email || '–'}</div>
              <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>
                Role saat ini: <strong style={{ color: '#B91C1C' }}>{upgradeTargetUser.role || 'ortu'}</strong>
                {(upgradeTargetUser as any).santriIds?.length > 0 && (
                  <span> · 🔗 {(upgradeTargetUser as any).santriIds.length} santri terhubung</span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>JABATAN BARU</label>
                <select
                  value={upgradePosition}
                  onChange={e => {
                    setUpgradePosition(e.target.value);
                    setUpgradeRole(getRoleFromPosition(e.target.value));
                  }}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #D1D5DB', fontSize: 13, background: '#fff' }}
                >
                  {POSITIONS.filter(p => p !== 'Wali Santri').map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              {upgradePosition === 'Lainnya' && (
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>JABATAN CUSTOM</label>
                  <input
                    value={upgradeCustomPosition}
                    onChange={e => setUpgradeCustomPosition(e.target.value)}
                    placeholder="Tulis jabatan..."
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #D1D5DB', fontSize: 13 }}
                  />
                </div>
              )}

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>LEMBAGA</label>
                <select
                  value={upgradeInstitution}
                  onChange={e => setUpgradeInstitution(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #D1D5DB', fontSize: 13, background: '#fff' }}
                >
                  {['MTA', 'SDITA', 'SMPITA', 'SMAITA', 'ICT'].map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              <div style={{ background: '#F0FDF4', borderRadius: 10, padding: '10px 14px', border: '1px solid #BBF7D0' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>Role yang akan diterapkan:</div>
                <div style={{ fontSize: 13, color: '#15803D', fontWeight: 800, marginTop: 2 }}>{upgradeRole}</div>
              </div>

              <div style={{ background: '#FFFBEB', borderRadius: 10, padding: '10px 14px', border: '1px solid #FDE68A' }}>
                <div style={{ fontSize: 11, color: '#92400E' }}>
                  ⚠️ Email akun (<strong>{upgradeTargetUser.email}</strong>) <strong>tidak berubah</strong>. Jika email menggunakan domain <code>@ortu.icentre.id</code>, login akan tetap diarahkan ke dashboard ortu. Pertimbangkan untuk mengubah email ke domain resmi staf.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
              <button
                onClick={() => setShowUpgradeModal(false)}
                disabled={upgrading}
                style={{ flex: 1, padding: '10px 0', borderRadius: 10, border: '1px solid #E2E8F0', background: '#fff', color: '#475569', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
              >
                Batal
              </button>
              <button
                onClick={handleUpgradeWaliToStaff}
                disabled={upgrading}
                style={{ flex: 2, padding: '10px 0', borderRadius: 10, border: 'none', background: upgrading ? '#7DD3FC' : '#0EA5E9', color: '#fff', fontWeight: 800, fontSize: 13, cursor: upgrading ? 'not-allowed' : 'pointer' }}
              >
                {upgrading ? 'Memproses...' : '✅ Upgrade ke Staf'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
