/**
 * MenuAccessManager.tsx
 *
 * UI untuk mengelola akses menu per role secara dinamis.
 * Data disimpan di Cloudflare D1 via Worker API.
 *
 * Fitur:
 * - Mode "Per Role" (default): atur banyak menu sekaligus untuk satu role
 *   via toggle tampil/sembunyi
 * - Mode "Per Menu": atur banyak role untuk satu menu
 * - Toggle cepat Per Menu: Semua Bisa Akses / Batasi Akses
 * - Jika dibatasi: pilih role mana yang boleh akses
 * - Pilihan tambahan: kecualikan institusi tertentu dari pembatasan
 * - Pratinjau sidebar "sebagai Role" — logika identik dengan sidebar asli
 * - Simpan / reset ke default (hapus rule)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Shield,
  ShieldOff,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Save,
  Trash2,
  Search,
  CheckCircle,
  Info,
  Eye,
  EyeOff,
  UserPlus,
  Users,
  X,
  Check,
  UserCheck,
  GraduationCap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { getSpmbAccess, SPMB_ROUTE } from '@/lib/spmbAccess';
import { getSuratInboxAccess, SURAT_INBOX_ROUTE } from '@/lib/suratAccess';
import { sidebarMenuGroups } from '@/config/sidebarMenuConfig';
import { ROLE_OPTIONS } from '@/config/rolesConfig';
import {
  useMenuPermissions,
  invalidateMenuPermissionsCache,
  upsertMenuPermissionInCache,
  removeMenuPermissionFromCache,
  type MenuPermissionRule,
} from '@/hooks/useMenuPermissions';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { isMenuItemVisible, type MenuUserContext } from '@/lib/menuVisibility';
import { identitasAdaDiDaftar } from '@/utils/menuRuleAkses';
import { useAuthorizedStaff, type AuthorizedStaffMember } from '@/hooks/useAuthorizedStaff';
import {
  cocokGuruAkses as cocokGuru,
  identifierGuruAkses as identifierGuru,
  labelSwitchAksesGuru,
} from '@/utils/aksesPetugasGuru';

const BASE_URL =
  (import.meta.env.VITE_SIPAKSA_API_URL as string) ||
  'https://sipaksa.azaseradigital.workers.dev';

// Institusi yang bisa dikecualikan dari pembatasan
const INSTITUTION_OPTIONS = ['SDITA', 'SMPITA', 'SMAITA', 'MTA', 'PPAK'];

// Menu yang whitelist Per Guru-nya bermakna "petugas absensi" (Pindai QR),
// bukan hak ubah penuh. Worker menegakkan aturan yang sama.
const ABSEN_PETUGAS_ROUTE = '/kegiatan-panitia';

// Role yang bisa dipilih (exclude ortu, viewer, user)
const SELECTABLE_ROLES = ROLE_OPTIONS.filter(r =>
  !['ortu', 'viewer', 'user'].includes(r.value)
);

/** Terjemahkan `permission` statis sidebarMenuConfig ke label yang dimengerti admin. */
const staticPermissionLabel = (permission?: string): string => {
  if (!permission) return 'role tertentu';
  const map: Record<string, string> = {
    all: 'semua role',
    admin: 'Admin',
    super_admin: 'Super Admin',
    tu: 'TU / Kepala Sekolah',
    ortu: 'Wali Santri',
    supervisi: 'Pengawas (Supervisi)',
    kepsek_and_superadmin: 'Kepala Sekolah & Super Admin',
    memo_yayasan: 'Pengurus Yayasan, Kepala Sekolah, Admin/TU',
    surat_yayasan: 'Panitia (Admin/Super Admin/TU), Pengurus Yayasan, Kepala Sekolah',
    izin_ptk_monitor: 'Pengurus Yayasan, Kepala Sekolah, Admin/TU',
  };
  return map[permission] ?? ROLE_OPTIONS.find(r => r.value === permission)?.label ?? permission;
};

// Semua role untuk pemilih di Mode Per Role & pratinjau.
// viewer/user tidak punya menu khusus; super_admin & ortu hanya bisa dipratinjau
// (rule dinamis tidak berpengaruh pada mereka di sidebar).
const ROLE_PICKER = ROLE_OPTIONS.filter(r => !['viewer', 'user'].includes(r.value));

// ─── Tipe state per menu ──────────────────────────────────────────────────────
interface MenuEditState {
  route: string;
  label: string;
  group_label: string;
  allowed_roles: string[];
  exclude_institutions: string[];
  allowed_users: string[];
  denied_users: string[];
  is_active: boolean;
  isDirty: boolean;
  isSaving: boolean;
}

// ─── Subkomponen Pemilih Guru (TeacherPicker) ─────────────────────────────────
interface TeacherPickerProps {
  staffList: AuthorizedStaffMember[];
  allowedUsers: string[];
  /** Hanya tampilkan guru ber-email/akun — dipakai menu petugas absensi. */
  butuhAkun?: boolean;
  onAddUser: (userIdentifier: string) => void;
  onRemoveUser: (userIdentifier: string) => void;
}

const TeacherPicker: React.FC<TeacherPickerProps> = ({
  staffList = [],
  allowedUsers = [],
  butuhAkun = false,
  onAddUser,
  onRemoveUser,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredStaff = useMemo(() => {
    const q = search.toLowerCase().trim();
    return (staffList || [])
      .filter(s => s && s.name && (s.email || s.id))
      .filter(s => !butuhAkun || Boolean(s.email || s.authUid))
      .filter(s => {
        if (!q) return true;
        return (
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.email && s.email.toLowerCase().includes(q)) ||
          (s.institution && s.institution.toLowerCase().includes(q)) ||
          (s.position && s.position.toLowerCase().includes(q))
        );
      })
      .slice(0, 30);
  }, [staffList, search, butuhAkun]);

  const isSelected = (staff: AuthorizedStaffMember) =>
    (allowedUsers || []).some(u => cocokGuru(u, staff));

  const getStaffDisplay = (identifier: string) => {
    const found = (staffList || []).find(s => cocokGuru(identifier, s));
    return {
      name: found?.name || identifier,
      institution: found?.institution,
      email: found?.email,
    };
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs gap-1.5 border-dashed border-indigo-300 text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800"
            >
              <UserPlus className="w-3.5 h-3.5" />
              + Pilih Nama Guru
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-2.5" align="start">
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                <Input
                  placeholder="Cari nama ustadz / ustadzah…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-8 h-8 text-xs"
                />
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 divide-y divide-slate-100">
                {filteredStaff.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center">
                    {butuhAkun
                      ? 'Tidak ada guru ber-akun yang cocok'
                      : 'Tidak ada guru yang cocok'}
                  </p>
                ) : (
                  filteredStaff.map(staff => {
                    const selected = isSelected(staff);
                    const identifier = identifierGuru(staff);
                    return (
                      <button
                        key={staff.id || staff.email || staff.name}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (selected) {
                            onRemoveUser(identifier);
                          } else {
                            onAddUser(identifier);
                          }
                        }}
                        className={cn(
                          'w-full text-left px-2 py-1.5 rounded text-xs transition-colors flex items-center justify-between gap-2',
                          selected
                            ? 'bg-indigo-50 text-indigo-900 font-semibold'
                            : 'hover:bg-slate-50 text-slate-700'
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">{staff.name}</p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {staff.institution && <span className="font-semibold text-slate-500 mr-1">[{staff.institution}]</span>}
                            {staff.email || staff.position || 'Guru'}
                          </p>
                        </div>
                        {selected ? (
                          <Check className="w-4 h-4 text-indigo-600 shrink-0" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </PopoverContent>
        </Popover>

        {allowedUsers.length === 0 && (
          <span className="text-[11px] text-slate-400 italic">
            Belum ada guru khusus yang dipilih (opsional)
          </span>
        )}
      </div>

      {/* Render list of selected users */}
      {allowedUsers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {allowedUsers.map(identifier => {
            const info = getStaffDisplay(identifier);
            return (
              <Badge
                key={identifier}
                className="bg-indigo-50 text-indigo-800 border-indigo-200 text-xs font-normal gap-1.5 pl-2 pr-1.5 py-0.5 hover:bg-indigo-100"
              >
                <span className="font-semibold">{info.name}</span>
                {info.institution && (
                  <span className="text-[10px] text-indigo-500 font-normal">
                    ({info.institution})
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveUser(identifier)}
                  className="rounded-full hover:bg-indigo-200 p-0.5 text-indigo-600 hover:text-red-700 transition-colors"
                  title="Hapus akses guru ini"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ─── Komponen utama ────────────────────────────────────────────────────────────
const MenuAccessManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { rules, loading, refetch } = useMenuPermissions();
  const { authorizedStaffList = [], loadingAuthorizedStaff: staffLoading } = useAuthorizedStaff();
  const staffList = authorizedStaffList;
  const { toast } = useToast();

  const [editStates, setEditStates] = useState<Record<string, MenuEditState>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [filterDirty, setFilterDirty] = useState(false);
  const [viewMode, setViewMode] = useState<'per-menu' | 'per-role' | 'per-guru'>('per-role');
  const [selectedRole, setSelectedRole] = useState<string>('guru');
  const [selectedTeacherIdentifier, setSelectedTeacherIdentifier] = useState<string>('');
  const [previewTeacherIdentifier, setPreviewTeacherIdentifier] = useState<string>('');
  const [showPreview, setShowPreview] = useState(false);
  const [showPreviewHidden, setShowPreviewHidden] = useState(false);

  const getMutationHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const token = await currentUser?.getIdToken().catch(() => null);
    if (!token) throw new Error('Sesi login tidak valid. Silakan masuk kembali.');

    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  }, [currentUser]);

  // ── Build editStates dari rules yang ada + fallback default ────────────────
  useEffect(() => {
    if (loading) return;

    const allItems = sidebarMenuGroups.flatMap(group =>
      group.items
        .filter(item => !item.isExternal && !item.route.startsWith('http'))
        .map(item => ({ ...item, group_label: group.label }))
    );

    setEditStates(prev => {
      const next: Record<string, MenuEditState> = {};
      allItems.forEach(item => {
        const existing = rules.find(r => r.route === item.route);
        const prevState = prev[item.route];

        // Jika ada perubahan dirty yang belum disimpan, pertahankan
        if (prevState?.isDirty) {
          next[item.route] = prevState;
          return;
        }

        next[item.route] = {
          route: item.route,
          label: item.label,
          group_label: item.group_label,
          allowed_roles: existing?.allowed_roles ?? ['all'],
          exclude_institutions: existing?.exclude_institutions ?? [],
          allowed_users: existing?.allowed_users ?? [],
          denied_users: existing?.denied_users ?? [],
          is_active: existing?.is_active ?? true,
          isDirty: false,
          isSaving: false,
        };
      });

      // Rule yang route-nya sudah tidak berada di sidebar tetap harus dapat
      // dikelola agar admin dapat memperbaiki atau menghapus konfigurasi yatim.
      rules
        .filter(rule => !allItems.some(item => item.route === rule.route))
        .forEach(rule => {
          const prevState = prev[rule.route];
          next[rule.route] = prevState?.isDirty
            ? prevState
            : {
                route: rule.route,
                label: rule.label,
                group_label: rule.group_label || 'Aturan Tersimpan Lainnya',
                allowed_roles: rule.allowed_roles,
                exclude_institutions: rule.exclude_institutions,
                allowed_users: rule.allowed_users ?? [],
                denied_users: rule.denied_users ?? [],
                is_active: rule.is_active,
                isDirty: false,
                isSaving: false,
              };
        });
      return next;
    });
  }, [rules, loading]);

  // ── Toggle group expand ────────────────────────────────────────────────────
  const toggleGroup = (label: string) => {
    setExpandedGroups(prev => ({ ...prev, [label]: !prev[label] }));
  };

  // ── Update satu field di editStates ────────────────────────────────────────
  const updateState = useCallback((route: string, partial: Partial<MenuEditState>) => {
    setEditStates(prev => ({
      ...prev,
      [route]: { ...prev[route], ...partial, isDirty: true },
    }));
  }, []);

  // ── Toggle role ────────────────────────────────────────────────────────────
  const toggleRole = useCallback((route: string, roleValue: string) => {
    setEditStates(prev => {
      const current = prev[route];
      if (!current) return prev;

      const currentRoles = current.allowed_roles.filter(r => r !== 'all');
      const has = currentRoles.includes(roleValue);
      const newRoles = has
        ? currentRoles.filter(r => r !== roleValue)
        : [...currentRoles, roleValue];

      return {
        ...prev,
        [route]: {
          ...current,
          allowed_roles: newRoles.length === 0 ? ['none'] : newRoles,
          isDirty: true,
        },
      };
    });
  }, []);

  // ── Toggle institusi pengecualian ────────────────────────────────────────
  const toggleInstitution = useCallback((route: string, inst: string) => {
    setEditStates(prev => {
      const current = prev[route];
      if (!current) return prev;

      const has = current.exclude_institutions.includes(inst);
      return {
        ...prev,
        [route]: {
          ...current,
          exclude_institutions: has
            ? current.exclude_institutions.filter(i => i !== inst)
            : [...current.exclude_institutions, inst],
          isDirty: true,
        },
      };
    });
  }, []);

  // ── Set mode akses (all vs restricted) ──────────────────────────────────
  const setAccessMode = useCallback((route: string, mode: 'all' | 'restricted') => {
    setEditStates(prev => {
      const current = prev[route];
      if (!current) return prev;
      return {
        ...prev,
        [route]: {
          ...current,
          allowed_roles: mode === 'all' ? ['all'] : ['admin', 'super_admin'],
          isDirty: true,
        },
      };
    });
  }, []);

  // ── Tambah nama guru ke whitelist menu ────────────────────────────────────
  const addAllowedUser = useCallback((route: string, userIdentifier: string) => {
    setEditStates(prev => {
      const current = prev[route];
      if (!current) return prev;
      const normalized = userIdentifier.toLowerCase().trim();
      if ((current.allowed_users || []).some(u => u.toLowerCase().trim() === normalized)) return prev;
      return {
        ...prev,
        [route]: {
          ...current,
          allowed_users: [...(current.allowed_users || []), userIdentifier.trim()],
          // Whitelist eksplisit membatalkan deny yang menunjuk identitas yang sama.
          denied_users: (current.denied_users || []).filter(u => u.toLowerCase().trim() !== normalized),
          isDirty: true,
        },
      };
    });
  }, []);

  // ── Hapus nama guru dari whitelist menu ───────────────────────────────────
  const removeAllowedUser = useCallback((route: string, userIdentifier: string) => {
    setEditStates(prev => {
      const current = prev[route];
      if (!current) return prev;
      const normalized = userIdentifier.toLowerCase().trim();
      return {
        ...prev,
        [route]: {
          ...current,
          allowed_users: (current.allowed_users || []).filter(u => u.toLowerCase().trim() !== normalized),
          isDirty: true,
        },
      };
    });
  }, []);

  // ── Guru yang dipilih di Mode Per Guru & Pratinjau ───────────────────────
  const sortedStaff = useMemo(() => {
    return [...(staffList || [])]
      .filter(s => s && s.name && (s.email || s.id))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [staffList]);

  const selectedTeacher = useMemo(() => {
    if (!selectedTeacherIdentifier || !staffList) return null;
    const norm = selectedTeacherIdentifier.toLowerCase().trim();
    return (staffList || []).find(s =>
      (s.email && s.email.toLowerCase().trim() === norm) ||
      (s.name && s.name.toLowerCase().trim() === norm) ||
      (s.id && s.id.toLowerCase().trim() === norm)
    ) || null;
  }, [staffList, selectedTeacherIdentifier]);

  const previewTeacher = useMemo(() => {
    if (!previewTeacherIdentifier || !staffList) return null;
    const norm = previewTeacherIdentifier.toLowerCase().trim();
    return (staffList || []).find(s =>
      (s.email && s.email.toLowerCase().trim() === norm) ||
      (s.name && s.name.toLowerCase().trim() === norm) ||
      (s.id && s.id.toLowerCase().trim() === norm)
    ) || null;
  }, [staffList, previewTeacherIdentifier]);

  // Akses yang diberikan role/institusi/whitelist, TANPA memperhitungkan deny.
  // Status deny dihitung terpisah di tampilan karena menang atas semuanya.
  const getTeacherAccessStatus = useCallback((
    state: MenuEditState | undefined,
    teacher: AuthorizedStaffMember | null
  ): { hasAccess: boolean; source: 'whitelist' | 'role' | 'none' } => {
    if (!state || !teacher) return { hasAccess: false, source: 'none' };

    // 1. Cek whitelist guru
    const isWhitelisted = (state.allowed_users || []).some(u => cocokGuru(u, teacher));
    if (isWhitelisted) return { hasAccess: true, source: 'whitelist' };

    // 2. Cek institusi jika dikecualikan
    const teacherInst = (teacher.institution || '').toUpperCase().trim();
    if (teacherInst && (state.exclude_institutions || []).some(i => (i || '').toUpperCase() === teacherInst)) {
      return { hasAccess: true, source: 'role' };
    }

    // 3. Cek role guru
    const teacherRole = (teacher.role || 'guru').toLowerCase().trim();
    if (teacherRole === 'super_admin' || teacherRole === 'superadmin') {
      return { hasAccess: true, source: 'role' };
    }
    const allowedRoles = state.allowed_roles || [];
    if (allowedRoles.includes('all')) return { hasAccess: true, source: 'role' };
    if (allowedRoles.includes('none')) return { hasAccess: false, source: 'none' };
    if (allowedRoles.some(r => (r || '').toLowerCase().trim() === teacherRole)) {
      return { hasAccess: true, source: 'role' };
    }

    return { hasAccess: false, source: 'none' };
  }, []);

  // Toggle akses guru di Mode Per Guru.
  // Switch = "guru ini bisa membuka menu". Mematikan menu yang terbuka lewat
  // role menulis denied_users (satu-satunya cara mencabut); menyalakan lagi
  // menghapus deny dan (bila role tidak membuka) menambah whitelist.
  const toggleTeacherAccess = useCallback((route: string, teacher: AuthorizedStaffMember) => {
    const teacherRole = (teacher.role || '').toLowerCase().trim();
    // Super Admin kebal deny — jangan sampai admin mengunci dirinya sendiri.
    if (teacherRole === 'super_admin' || teacherRole === 'superadmin') return;

    setEditStates(prev => {
      const current = prev[route];
      if (!current) return prev;

      const isAbsenRoute = route === ABSEN_PETUGAS_ROUTE;
      const isWhitelisted = (current.allowed_users || []).some(u => cocokGuru(u, teacher));
      const isDenied = (current.denied_users || []).some(u => cocokGuru(u, teacher));
      const identifier = identifierGuru(teacher);

      if (isAbsenRoute) {
        // Switch = petugas Pindai QR. Deny tidak dipakai di sini, tetapi
        // entri deny yang mungkin tertinggal selalu dibersihkan.
        return {
          ...prev,
          [route]: {
            ...current,
            allowed_users: isWhitelisted
              ? (current.allowed_users || []).filter(u => !cocokGuru(u, teacher))
              : [...(current.allowed_users || []), identifier],
            denied_users: (current.denied_users || []).filter(u => !cocokGuru(u, teacher)),
            isDirty: true,
          },
        };
      }

      const roleAccess = getTeacherAccessStatus(current, teacher).source === 'role';
      const bisaSekarang = !isDenied && (isWhitelisted || roleAccess);

      if (bisaSekarang) {
        return {
          ...prev,
          [route]: {
            ...current,
            allowed_users: (current.allowed_users || []).filter(u => !cocokGuru(u, teacher)),
            denied_users: roleAccess
              ? [...(current.denied_users || []), identifier]
              : (current.denied_users || []),
            isDirty: true,
          },
        };
      }

      return {
        ...prev,
        [route]: {
          ...current,
          allowed_users: roleAccess || isWhitelisted
            ? (current.allowed_users || [])
            : [...(current.allowed_users || []), identifier],
          denied_users: (current.denied_users || []).filter(u => !cocokGuru(u, teacher)),
          isDirty: true,
        },
      };
    });
  }, [getTeacherAccessStatus]);

  // ── Mode Per Role: apakah role tertentu diizinkan oleh rule dinamis? ───────
  // Ini murni membaca rule. Visibilitas final di sidebar juga memperhitungkan
  // izin statis — untuk itu pratinjau memakai isMenuItemVisible.
  const isRoleVisible = (state: MenuEditState | undefined, roleValue: string): boolean => {
    if (!state) return true;
    if (roleValue === 'super_admin') return true; // super_admin selalu bisa akses
    if (state.allowed_roles.includes('all')) return true;
    if (state.allowed_roles.includes('none')) return false;
    return state.allowed_roles.includes(roleValue);
  };

  // ── Mode Per Role: toggle tampil/sembunyi satu role untuk satu menu ────────
  const toggleRoleVisibility = useCallback((route: string, roleValue: string) => {
    // super_admin selalu bisa; ortu memakai whitelist statis — keduanya dikunci
    if (roleValue === 'super_admin' || roleValue === 'ortu') return;

    setEditStates(prev => {
      const current = prev[route];
      if (!current) return prev;

      let newRoles: string[];
      if (current.allowed_roles.includes('all')) {
        // 'all' → daftar eksplisit semua role terpilih MINUS role yang disembunyikan.
        // Konsekuensi: role di luar daftar (mis. viewer/user) tidak lagi otomatis
        // boleh lewat 'all' (ortu tetap lewat whitelist statisnya).
        newRoles = SELECTABLE_ROLES.map(r => r.value).filter(r => r !== roleValue);
      } else if (current.allowed_roles.includes('none')) {
        // 'none' (tersembunyi untuk semua) → hanya role ini yang boleh
        newRoles = [roleValue];
      } else {
        const has = current.allowed_roles.includes(roleValue);
        newRoles = has
          ? current.allowed_roles.filter(r => r !== roleValue)
          : [...current.allowed_roles, roleValue];
        if (newRoles.length === 0) newRoles = ['none'];
      }

      return {
        ...prev,
        [route]: { ...current, allowed_roles: newRoles, isDirty: true },
      };
    });
  }, []);

  // ── Pratinjau: canAccess sadar-dirty, meniru useMenuPermissions.canAccess ──
  const previewCanAccess = useCallback((
    route: string,
    role: string | string[],
    _inst?: string,
    user?: { email?: string | null; displayName?: string | null; uid?: string | null } | null
  ): boolean => {
    const state = editStates[route];
    if (!state || !state.is_active) return true; // tanpa rule aktif → izin statis berlaku

    // 0. Deny list menang atas whitelist & role (Super Admin kebal).
    const targetUser = user || (previewTeacher ? {
      email: previewTeacher.email,
      displayName: previewTeacher.name,
      uid: previewTeacher.authUid,
    } : null);
    const userRoles = (Array.isArray(role) ? role : [role]).map(r => (r || '').toLowerCase().trim());
    if (
      targetUser &&
      !userRoles.includes('super_admin') &&
      !userRoles.includes('superadmin') &&
      identitasAdaDiDaftar(state.denied_users, targetUser)
    ) {
      return false;
    }

    // 1. Cek User Whitelist (guru tertentu)
    if (targetUser && state.allowed_users && state.allowed_users.length > 0) {
      const userEmail = (targetUser.email || '').toLowerCase().trim();
      const userName = (targetUser.displayName || '').toLowerCase().trim();
      const userUid = (targetUser.uid || '').trim().toLowerCase();
      const isAllowed = state.allowed_users.some(raw => {
        const allowed = (raw || '').toLowerCase().trim();
        if (!allowed) return false;
        if (userEmail && allowed === userEmail) return true;
        if (userName && allowed === userName) return true;
        if (userUid && allowed === userUid) return true;
        return false;
      });
      if (isAllowed) return true;
    }

    if (userRoles.includes('super_admin')) return true;
    const allowedRoles = state.allowed_roles || [];
    if (allowedRoles.includes('all')) return true;
    if (allowedRoles.includes('none')) return false;
    return allowedRoles.some(r => userRoles.includes((r || '').toLowerCase().trim()));
  }, [editStates, previewTeacher]);

  const previewIsExplicitlyAllowed = useCallback((
    route: string,
    user?: { email?: string | null; displayName?: string | null; uid?: string | null } | null
  ): boolean => {
    const state = editStates[route];
    if (!state || !state.is_active || !state.allowed_users || state.allowed_users.length === 0) return false;

    const targetUser = user || (previewTeacher ? {
      email: previewTeacher.email,
      displayName: previewTeacher.name,
      uid: previewTeacher.authUid,
    } : null);

    if (!targetUser) return false;

    const userEmail = (targetUser.email || '').toLowerCase().trim();
    const userName = (targetUser.displayName || '').toLowerCase().trim();
    const userUid = (targetUser.uid || '').trim().toLowerCase();

    return state.allowed_users.some(raw => {
      const allowed = (raw || '').toLowerCase().trim();
      if (!allowed) return false;
      if (userEmail && allowed === userEmail) return true;
      if (userName && allowed === userName) return true;
      if (userUid && allowed === userUid) return true;
      return false;
    });
  }, [editStates, previewTeacher]);

  const previewIsDenied = useCallback((
    route: string,
    user?: { email?: string | null; displayName?: string | null; uid?: string | null } | null
  ): boolean => {
    const state = editStates[route];
    if (!state || !state.is_active || !state.denied_users || state.denied_users.length === 0) return false;

    const targetUser = user || (previewTeacher ? {
      email: previewTeacher.email,
      displayName: previewTeacher.name,
      uid: previewTeacher.authUid,
    } : null);
    if (!targetUser) return false;

    return identitasAdaDiDaftar(state.denied_users, targetUser);
  }, [editStates, previewTeacher]);

  // ── Simpan satu rule ────────────────────────────────────────────────────
  const saveRule = useCallback(async (route: string) => {
    const state = editStates[route];
    if (!state) return;

    setEditStates(prev => ({ ...prev, [route]: { ...prev[route], isSaving: true } }));

    try {
      const routeEncoded = encodeURIComponent(route);
      const headers = await getMutationHeaders();

      const res = await fetch(`${BASE_URL}/api/menu-permissions/${routeEncoded}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          route: state.route,
          label: state.label,
          group_label: state.group_label,
          allowed_roles: state.allowed_roles,
          exclude_institutions: state.exclude_institutions,
          allowed_users: state.allowed_users || [],
          denied_users: state.denied_users || [],
          is_active: state.is_active,
        }),
      });

      if (!res.ok) throw new Error('Gagal menyimpan');

      const json = await res.json().catch(() => null) as { ok?: boolean; data?: MenuPermissionRule } | null;
      if (json?.data) {
        upsertMenuPermissionInCache(json.data);
      } else {
        upsertMenuPermissionInCache({
          id: state.route.replace(/^\//, '').replace(/\//g, '--') || 'root',
          route: state.route,
          label: state.label,
          group_label: state.group_label,
          allowed_roles: state.allowed_roles,
          exclude_institutions: state.exclude_institutions,
          allowed_users: state.allowed_users || [],
          denied_users: state.denied_users || [],
          is_active: state.is_active,
          updated_by: currentUser?.email ?? null,
          updated_at: new Date().toISOString(),
        });
      }

      setEditStates(prev => ({
        ...prev,
        [route]: { ...prev[route], isDirty: false, isSaving: false },
      }));

      await invalidateMenuPermissionsCache();
      toast({ title: 'Tersimpan', description: `Akses "${state.label}" diperbarui.` });
    } catch (error) {
      setEditStates(prev => ({ ...prev, [route]: { ...prev[route], isSaving: false } }));
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menyimpan perubahan.',
        variant: 'destructive',
      });
    }
  }, [editStates, getMutationHeaders, toast]);

  // ── Reset rule ke default (hapus dari DB) ────────────────────────────────
  const resetRule = useCallback(async (route: string) => {
    const state = editStates[route];
    if (!state) return;

    try {
      const routeEncoded = encodeURIComponent(route);
      const res = await fetch(`${BASE_URL}/api/menu-permissions/${routeEncoded}`, {
        method: 'DELETE',
        headers: await getMutationHeaders(),
      });
      if (!res.ok) throw new Error('Gagal reset aturan akses');

      removeMenuPermissionFromCache(route);

      setEditStates(prev => ({
        ...prev,
        [route]: { ...prev[route], allowed_roles: ['all'], exclude_institutions: [], allowed_users: [], denied_users: [], isDirty: false },
      }));

      await invalidateMenuPermissionsCache();
      toast({ title: 'Direset', description: `Akses "${state.label}" kembali ke default.` });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal reset.',
        variant: 'destructive',
      });
    }
  }, [editStates, getMutationHeaders, toast]);

  // ── Simpan semua yang dirty ───────────────────────────────────────────────
  const saveAll = async () => {
    const dirtyRoutes = Object.values(editStates).filter(s => s.isDirty);
    if (dirtyRoutes.length === 0) return;

    setIsSavingAll(true);

    try {
      const headers = await getMutationHeaders();

      const res = await fetch(`${BASE_URL}/api/menu-permissions/bulk`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          items: dirtyRoutes.map(s => ({
            route: s.route,
            label: s.label,
            group_label: s.group_label,
            allowed_roles: s.allowed_roles,
            exclude_institutions: s.exclude_institutions,
            allowed_users: s.allowed_users || [],
            denied_users: s.denied_users || [],
            is_active: s.is_active,
          })),
        }),
      });

      if (!res.ok) throw new Error('Gagal bulk save');

      const nowIso = new Date().toISOString();
      dirtyRoutes.forEach(s => {
        upsertMenuPermissionInCache({
          id: s.route.replace(/^\//, '').replace(/\//g, '--') || 'root',
          route: s.route,
          label: s.label,
          group_label: s.group_label,
          allowed_roles: s.allowed_roles,
          exclude_institutions: s.exclude_institutions,
          allowed_users: s.allowed_users || [],
          denied_users: s.denied_users || [],
          is_active: s.is_active,
          updated_by: currentUser?.email ?? null,
          updated_at: nowIso,
        });
      });

      setEditStates(prev => {
        const next = { ...prev };
        dirtyRoutes.forEach(s => {
          next[s.route] = { ...next[s.route], isDirty: false };
        });
        return next;
      });

      await invalidateMenuPermissionsCache();
      toast({ title: 'Semua tersimpan', description: `${dirtyRoutes.length} aturan akses diperbarui.` });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal simpan semua.',
        variant: 'destructive',
      });
    } finally {
      setIsSavingAll(false);
    }
  };

  // ── Derived untuk Mode Per Role & pratinjau ────────────────────────────────
  const previewCtx: MenuUserContext = previewTeacher
    ? {
        role: previewTeacher.role || 'guru',
        position: previewTeacher.position || undefined,
        institution: previewTeacher.institution || undefined,
        email: previewTeacher.email,
        displayName: previewTeacher.name,
        uid: previewTeacher.authUid,
      }
    : { role: selectedRole };
  const selectedRoleLabel = previewTeacher
    ? previewTeacher.name
    : (ROLE_PICKER.find(r => r.value === selectedRole)?.label ?? selectedRole);

  // Sidebar asli menyesuaikan label menu ini per peran (spmbAccess.ts / suratAccess.ts),
  // jadi daftar & pencarian di panel ini memakai label yang sama — kalau tidak,
  // admin mencari "Arsip Surat Resmi" dan tidak menemukannya.
  const effectiveLabel = (item: { route: string; label: string }): string => {
    if (item.route === SPMB_ROUTE) return getSpmbAccess(previewCtx).label;
    if (item.route === SURAT_INBOX_ROUTE) return getSuratInboxAccess(previewCtx).label;
    return item.label;
  };
  const searchablesOf = (item: { route: string; label: string }): string[] => {
    const labels = [item.label, effectiveLabel(item)];
    return item.route === SURAT_INBOX_ROUTE
      ? [...labels, 'Arsip Surat Resmi', 'Surat untuk Yayasan']
      : labels;
  };

  // ── Filter & grouping ─────────────────────────────────────────────────────
  const dirtyCount = Object.values(editStates).filter(s => s.isDirty).length;

  const filteredGroups = sidebarMenuGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => {
        if (item.isExternal || item.route.startsWith('http')) return false;
        const state = editStates[item.route];
        if (!state) return false;

        if (filterDirty && !state.isDirty) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            item.route.toLowerCase().includes(q) ||
            searchablesOf(item).some(l => l.toLowerCase().includes(q))
          );
        }
        return true;
      }),
    }))
    .filter(group => group.items.length > 0);

  const configuredRoutes = new Set(
    sidebarMenuGroups.flatMap(group =>
      group.items
        .filter(item => !item.isExternal && !item.route.startsWith('http'))
        .map(item => item.route)
    )
  );
  const orphanRules = rules.filter(rule => !configuredRoutes.has(rule.route));
  const filteredOrphanItems = orphanRules.filter(rule => {
    const state = editStates[rule.route];
    if (!state || (filterDirty && !state.isDirty)) return false;
    const query = searchQuery.trim().toLowerCase();
    return !query || effectiveLabel(rule).toLowerCase().includes(query) || rule.route.toLowerCase().includes(query);
  }).map(rule => ({
    route: rule.route,
    label: rule.label,
    permission: 'all' as const,
    icon: Info,
  }));

  if (filteredOrphanItems.length > 0) {
    filteredGroups.push({
      label: 'Aturan Tersimpan Lainnya',
      items: filteredOrphanItems,
    });
  }

  // ── Derived untuk Mode Per Role & pratinjau ────────────────────────────────
  const sidebarItems = sidebarMenuGroups
    .flatMap(group => group.items)
    .filter(item => !item.isExternal && !item.route.startsWith('http'));
  const totalSidebarMenus = sidebarItems.length;
  const roleVisibleTotal = sidebarItems.filter(item =>
    isMenuItemVisible(item, previewCtx, previewCanAccess, previewIsExplicitlyAllowed, previewIsDenied)
  ).length;

  // Menu yang dikendalikan izin statis khusus (Supervisi / Keuangan):
  // isMenuItemVisible sudah return lebih awal sebelum cek rule dinamis,
  // sehingga toggle Per Role tidak memengaruhi sidebar untuk menu-menu ini.
  const isDynamicInert = (route: string, permission?: string): boolean =>
    permission === 'supervisi' ||
    route === '/tahfidz-supervision' ||
    route === '/general-supervision' ||
    permission === 'kepsek_and_superadmin' ||
    ['/rab', '/rab-realization', '/giat-lapor', '/memos'].includes(route);

  // ── Pratinjau: klik pill untuk aktifkan/nonaktifkan menu bagi role terpilih ──
  // Mengupdate draft (unsaved) yang sama dengan switch di daftar — simpan tetap
  // lewat tombol Simpan / Simpan Semua. Item yang terkunci (super_admin/ortu
  // statis, izin statis khusus) tidak bisa diklik, sama seperti switch-nya.
  const handlePreviewToggle = useCallback((route: string, permission?: string) => {
    if (selectedRole === 'super_admin' || selectedRole === 'ortu') return;
    if (isDynamicInert(route, permission)) return;
    toggleRoleVisibility(route, selectedRole);
  }, [selectedRole, toggleRoleVisibility]);

  const previewGroups = sidebarMenuGroups
    .map(group => ({
      label: group.label,
      items: group.items.filter(item =>
        isMenuItemVisible(item, previewCtx, previewCanAccess, previewIsExplicitlyAllowed, previewIsDenied)
      ),
    }))
    .filter(group => group.items.length > 0);
  const previewVisibleNonExternal = sidebarMenuGroups
    .flatMap(group => group.items)
    .filter(item => !item.isExternal && !item.route.startsWith('http'))
    .filter(item => isMenuItemVisible(item, previewCtx, previewCanAccess, previewIsExplicitlyAllowed, previewIsDenied)).length;
  const previewHiddenCount = totalSidebarMenus - previewVisibleNonExternal;

  // Menu yang tersembunyi untuk role terpilih — dilengkapi analisis: apakah ia
  // tersembunyi karena ATURAN AKSES (bisa diaktifkan lagi dari pratinjau) atau
  // karena IZIN BAWAAN/STATIS di sidebarMenuConfig. Rule dinamis hanya bisa
  // MENGHILANGKAN menu, tidak pernah memberi akses, jadi item statis-terkunci
  // tidak boleh diklik (klik justru akan menghapus role dari rule).
  const previewHiddenGroups = sidebarMenuGroups
    .map(group => ({
      label: group.label,
      items: group.items
        .filter(item => !item.isExternal && !item.route.startsWith('http'))
        .filter(item => !isMenuItemVisible(item, previewCtx, previewCanAccess, previewIsExplicitlyAllowed, previewIsDenied))
        .map(item => {
          const permission = (item as { permission?: string }).permission;
          const roleLocked = selectedRole === 'super_admin' || selectedRole === 'ortu';
          const inert = isDynamicInert(item.route, permission);
          const hiddenByRule = !previewCanAccess(item.route, selectedRole);
          // Visibilitas tanpa memperhitungkan rule dinamis (= murni izin statis)
          const staticAllows = isMenuItemVisible(item, previewCtx, () => true, previewIsExplicitlyAllowed, previewIsDenied);
          const canReEnable = !roleLocked && !inert && hiddenByRule && staticAllows;
          // Menu SPMB punya syarat role sendiri (spmbAccess.ts), bukan permission 'tu' saja.
          const permLabel = item.route === SPMB_ROUTE
            ? 'Panitia SPMB (Admin/TU), Penguji, Kepala Sekolah, Pengurus Yayasan'
            : staticPermissionLabel(permission);
          const lockNote = roleLocked
            ? 'Hanya pratinjau — aturan akses tidak berlaku untuk role ini'
            : inert
              ? 'Izin statis khusus — aturan akses dinamis tidak memengaruhi menu ini'
              : !hiddenByRule
                ? `Aturan akses sudah mengizinkan ${selectedRoleLabel}; menu ini tetap disembunyikan oleh izin bawaannya (butuh: ${permLabel})`
                : `Izin bawaan menu ini hanya untuk: ${permLabel} — role ${selectedRoleLabel} tidak termasuk. Aturan akses hanya bisa menyembunyikan menu, tidak bisa memberi akses.`;
          return { item, permission, permLabel, canReEnable, lockNote };
        }),
    }))
    .filter(group => group.items.length > 0);
  const previewHiddenReenableCount = previewHiddenGroups.reduce(
    (n, g) => n + g.items.filter(i => i.canReEnable).length, 0);
  const previewHiddenLockedCount = previewHiddenGroups.reduce(
    (n, g) => n + g.items.filter(i => !i.canReEnable).length, 0);

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500">Memuat konfigurasi akses menu…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-emerald-600" />
            Akses Menu per Role
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Tentukan role mana yang boleh melihat dan mengakses setiap menu.
            Perubahan langsung berlaku di semua sesi.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => { refetch(); }}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>

          {dirtyCount > 0 && (
            <Button
              size="sm"
              onClick={saveAll}
              disabled={isSavingAll}
              className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingAll ? 'Menyimpan…' : `Simpan Semua (${dirtyCount})`}
            </Button>
          )}
        </div>
      </div>

      {/* Info box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex gap-2.5 text-xs text-blue-800">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-500" />
        <div>
          <strong>Cara kerja:</strong> Mode <strong>Per Role</strong> mengatur banyak menu sekaligus untuk satu role lewat toggle tampil/sembunyi. Mode <strong>Per Menu</strong> mengatur banyak role untuk satu menu.
          Menyembunyikan satu role pada menu "Semua Bisa Akses" akan mengubah rule menjadi daftar eksplisit role yang masih boleh; mengaktifkan satu role pada menu tersembunyi akan membukanya hanya untuk role tersebut.
          <strong> Super Admin</strong> selalu bisa akses semua menu dan <strong>Wali Santri (ortu)</strong> memakai whitelist khusus, sehingga keduanya hanya bisa dipratinjau.
          Menu ber-izin statis khusus (Supervisi, Keuangan) tidak terpengaruh rule dinamis di sidebar.
          Jika tidak ada rule yang disimpan, sistem menggunakan izin bawaan (statis).
          <br />
          <strong>Penting:</strong> panel ini hanya bisa <strong>menyembunyikan</strong> menu dari suatu role, tidak bisa memberi akses di luar izin bawaan menu tersebut.
          <strong> Cara cepat:</strong> buka <strong>Pratinjau Sidebar</strong> lalu klik menunya langsung — mata hijau = sedang tampil, mata coret merah = tersembunyi, 🔒 = dikunci izin bawaan.
        </div>
      </div>

      {/* Mode tampilan + pemilih role + tombol pratinjau */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2 flex-wrap">
        <div className="flex items-center gap-0.5 bg-slate-100 rounded-lg p-1 w-fit flex-shrink-0">
          <button
            onClick={() => setViewMode('per-menu')}
            className={cn(
              'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
              viewMode === 'per-menu'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            )}
          >
            Per Menu
          </button>
          <button
            onClick={() => setViewMode('per-role')}
            className={cn(
              'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
              viewMode === 'per-role'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            )}
          >
            Per Role
          </button>
          <button
            onClick={() => setViewMode('per-guru')}
            className={cn(
              'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5',
              viewMode === 'per-guru'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            )}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            Per Guru
          </button>
        </div>

        {viewMode === 'per-role' && (
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={selectedRole} onValueChange={setSelectedRole}>
              <SelectTrigger className="w-[190px] h-9 text-sm bg-white">
                <SelectValue placeholder="Pilih role" />
              </SelectTrigger>
              <SelectContent>
                {ROLE_PICKER.map(roleOpt => (
                  <SelectItem key={roleOpt.value} value={roleOpt.value}>
                    <span className="flex items-center gap-2">
                      <span className={cn('w-2 h-2 rounded-full inline-block', roleOpt.color)} />
                      {roleOpt.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1.5">
              <Badge className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200 font-bold">
                {roleVisibleTotal} tampil
              </Badge>
              <Badge className="text-[10px] bg-slate-100 text-slate-500 border-slate-200 font-bold">
                {totalSidebarMenus - roleVisibleTotal} disembunyikan
              </Badge>
            </div>
          </div>
        )}

        {viewMode === 'per-guru' && (
          <div className="flex items-center gap-2 flex-wrap">
            <Select
              value={selectedTeacherIdentifier}
              onValueChange={val => {
                setSelectedTeacherIdentifier(val);
                setPreviewTeacherIdentifier(val);
              }}
            >
              <SelectTrigger className="w-[280px] h-9 text-xs bg-white">
                <SelectValue placeholder="-- Pilih Nama Guru / Asatidzah --" />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {sortedStaff.map(staff => {
                  const val = staff.email ? staff.email.toLowerCase().trim() : staff.name.trim();
                  return (
                    <SelectItem key={staff.id || val} value={val} className="text-xs">
                      <span className="font-semibold">{staff.name}</span>{' '}
                      {staff.institution && (
                        <span className="text-slate-400 font-normal">[{staff.institution}]</span>
                      )}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>

            {selectedTeacher && (
              <div className="flex items-center gap-1.5">
                {selectedTeacher.institution && (
                  <Badge className="text-[10px] bg-indigo-50 text-indigo-700 border-indigo-200 font-bold">
                    {selectedTeacher.institution}
                  </Badge>
                )}
                <Badge className="text-[10px] bg-slate-100 text-slate-600 border-slate-200">
                  Role: {selectedTeacher.role || 'guru'}
                </Badge>
              </div>
            )}
          </div>
        )}

        <div className="lg:ml-auto flex-shrink-0">
          <Button
            variant={showPreview ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowPreview(v => !v)}
            className="gap-1.5 text-xs"
          >
            {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            Pratinjau Sidebar
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Cari nama menu atau route…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        <Button
          variant={filterDirty ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilterDirty(v => !v)}
          className="gap-1.5 text-xs flex-shrink-0"
        >
          <CheckCircle className="w-3.5 h-3.5" />
          {filterDirty ? 'Tampilkan Semua' : 'Tampilkan yang Berubah'}
        </Button>
      </div>

      {/* Pratinjau sidebar sebagai role terpilih */}
      {showPreview && (
        <Card className="border-indigo-200 bg-indigo-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 flex-wrap text-indigo-900">
              <Eye className="w-4 h-4 text-indigo-500" />
              Pratinjau Sidebar — {selectedRoleLabel}
              {dirtyCount > 0 && (
                <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 font-bold">
                  mencerminkan {dirtyCount} perubahan belum disimpan
                </Badge>
              )}
              <button
                type="button"
                onClick={() => setShowPreviewHidden(v => !v)}
                className={cn(
                  'ml-auto flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors',
                  showPreviewHidden
                    ? 'bg-red-100 text-red-700 border-red-200 hover:bg-red-200'
                    : 'bg-white text-slate-500 border-indigo-200 hover:border-red-300 hover:text-red-600'
                )}
              >
                {showPreviewHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {showPreviewHidden
                  ? 'Tutup daftar tersembunyi'
                  : `Lihat ${previewHiddenCount} yang tersembunyi`}
              </button>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            {previewGroups.length === 0 ? (
              <p className="text-xs text-slate-500">
                Tidak ada menu yang tampil untuk role ini.
              </p>
            ) : (
              previewGroups.map(group => (
                <div key={group.label}>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                    {group.label}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map(item => {
                      const itemPermission = (item as { permission?: string }).permission;
                      const isExternalItem = item.isExternal || item.route.startsWith('http');
                      const lockedPreview =
                        selectedRole === 'super_admin' ||
                        selectedRole === 'ortu' ||
                        isDynamicInert(item.route, itemPermission);

                      // Item eksternal / terkunci: tampil polos, tidak bisa diklik
                      if (isExternalItem || lockedPreview) {
                        return (
                          <span
                            key={item.route}
                            title={lockedPreview ? 'Dikunci — aturan dinamis tidak memengaruhi menu ini' : undefined}
                            className="px-2 py-1 rounded-md bg-white border border-indigo-100 text-[11px] font-medium text-slate-500 italic"
                          >
                            {effectiveLabel(item)}
                          </span>
                        );
                      }

                      const dirty = editStates[item.route]?.isDirty;
                      return (
                        <button
                          key={item.route}
                          type="button"
                          onClick={() => handlePreviewToggle(item.route, itemPermission)}
                          title={`Klik untuk menyembunyikan "${effectiveLabel(item)}" dari role ${selectedRoleLabel} (perubahan diterapkan lewat tombol Simpan)`}
                          className={cn(
                            'px-2 py-1 rounded-md bg-white border text-[11px] font-medium transition-all duration-100 inline-flex items-center gap-1 active:scale-95',
                            dirty
                              ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                              : 'border-indigo-100 text-slate-700 hover:border-red-300 hover:text-red-600 hover:bg-red-50'
                          )}
                        >
                          {effectiveLabel(item)}
                          <Eye className="w-2.5 h-2.5 text-emerald-500" />
                          {dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Belum disimpan" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}

            {/* Daftar menu tersembunyi — hanya yang dikunci rule akses bisa diklik */}
            {showPreviewHidden && previewHiddenGroups.length > 0 && (
              <div className="space-y-3 rounded-lg border border-red-200 bg-red-50/50 p-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[11px] font-bold text-red-600">
                    Tersembunyi untuk role ini:
                  </p>
                  <Badge className="text-[9px] bg-emerald-100 text-emerald-700 border-emerald-200 font-bold">
                    {previewHiddenReenableCount} bisa diaktifkan
                  </Badge>
                  <Badge className="text-[9px] bg-slate-100 text-slate-500 border-slate-200 font-bold">
                    {previewHiddenLockedCount} dikunci izin bawaan
                  </Badge>
                </div>
                {previewHiddenGroups.map(group => (
                  <div key={group.label}>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-red-300 mb-1.5">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.items.map(({ item, permission, permLabel, canReEnable, lockNote }) => {
                        const dirty = editStates[item.route]?.isDirty;

                        // Terkunci oleh izin statis → jangan bisa diklik
                        if (!canReEnable) {
                          return (
                            <span
                              key={item.route}
                              title={`🔒 ${lockNote}`}
                              className="px-2 py-1 rounded-md bg-white border border-red-100 text-[11px] font-medium text-slate-400 italic inline-flex items-center gap-1"
                            >
                              {effectiveLabel(item)}
                              <span className="text-[9px]" aria-hidden>🔒</span>
                              <span className="text-[9px] not-italic text-slate-400">butuh: {permLabel}</span>
                              {dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Belum disimpan" />}
                            </span>
                          );
                        }

                        return (
                          <button
                            key={item.route}
                            type="button"
                            onClick={() => handlePreviewToggle(item.route, permission)}
                            title={`Klik untuk mengaktifkan "${effectiveLabel(item)}" bagi role ${selectedRoleLabel} (perubahan diterapkan lewat tombol Simpan)`}
                            className={cn(
                              'px-2 py-1 rounded-md bg-white border border-dashed text-[11px] font-medium transition-all duration-100 inline-flex items-center gap-1 line-through decoration-red-300 active:scale-95',
                              dirty
                                ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                                : 'border-red-200 text-slate-400 hover:border-emerald-300 hover:text-emerald-700 hover:bg-emerald-50'
                            )}
                          >
                            {effectiveLabel(item)}
                            <EyeOff className="w-2.5 h-2.5 text-red-400" />
                            {dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Belum disimpan" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {previewHiddenLockedCount > 0 && (
                  <p className="text-[11px] text-slate-500 border-t border-red-100 pt-2">
                    Menu bertanda 🔒 disembunyikan oleh <strong>izin bawaan (statis)</strong> menu itu sendiri
                    (lihat keterangan <em>butuh: …</em> pada tiap menu), bukan oleh aturan akses. Panel ini hanya bisa
                    <em> menyembunyikan</em> menu dari role, tidak bisa <em>memberi</em> akses di luar izin statis —
                    untuk itu perlu penyesuaian konfigurasi menu oleh pengembang.
                  </p>
                )}
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-t border-indigo-100 pt-2">
              <p className="text-[11px] text-indigo-800/80 flex-1">
                {previewHiddenCount} dari {totalSidebarMenus} menu disembunyikan untuk role ini.
                Pratinjau hanya memperhitungkan role (tanpa jabatan/institusi tambahan) dan sudah mencakup perubahan yang belum disimpan.
                Klik menu di pratinjau untuk mengaktifkan/menonaktifkannya.
              </p>
              {dirtyCount > 0 && (
                <Button
                  size="sm"
                  onClick={saveAll}
                  disabled={isSavingAll}
                  className="h-7 px-3 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white flex-shrink-0"
                >
                  <Save className="w-3 h-3" />
                  {isSavingAll ? 'Menyimpan…' : `Simpan Semua (${dirtyCount})`}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Menu list per group */}
      {filteredGroups.length === 0 ? (
        <div className="text-center py-12 text-slate-400 text-sm">
          Tidak ada menu yang cocok dengan pencarian.
        </div>
      ) : viewMode === 'per-guru' ? (
        <div className="space-y-3">
          {!selectedTeacher ? (
            <Card className="border-indigo-100 bg-indigo-50/40 p-8 text-center">
              <GraduationCap className="w-10 h-10 text-indigo-400 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-indigo-900">Silakan Pilih Nama Guru</h3>
              <p className="text-xs text-indigo-700/80 mt-1 max-w-md mx-auto">
                Pilih nama ustadz / ustadzah pada dropdown di bagian atas untuk melihat menu apa saja yang bisa beliau akses, atau mengaktifkan akses menu khusus bagi beliau.
              </p>
            </Card>
          ) : (
            filteredGroups.map(group => {
              const isOpen = expandedGroups[group.label] !== false;
              const groupDirtyCount = group.items.filter(i => editStates[i.route]?.isDirty).length;
              // Konteks guru terpilih — dipakai untuk menghitung visibilitas sidebar
              // sesungguhnya (izin bawaan + rule dinamis), bukan hanya rule D1.
              const teacherCtx: MenuUserContext = {
                role: selectedTeacher.role || 'guru',
                position: selectedTeacher.position || undefined,
                institution: selectedTeacher.institution || undefined,
                email: selectedTeacher.email,
                displayName: selectedTeacher.name,
                uid: selectedTeacher.authUid,
              };
              const teacherAccessCount = group.items.filter(item =>
                isMenuItemVisible(item, teacherCtx, previewCanAccess, previewIsExplicitlyAllowed, previewIsDenied)
              ).length;

              return (
                <Card key={group.label} className="overflow-hidden border-slate-200">
                  {/* Group header */}
                  <button
                    className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
                    onClick={() => toggleGroup(group.label)}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-700">{group.label}</span>
                      <Badge
                        className={cn(
                          'text-[10px] font-bold border',
                          teacherAccessCount === 0
                            ? 'bg-red-50 text-red-600 border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        )}
                      >
                        {teacherAccessCount}/{group.items.length} tampil di sidebar
                      </Badge>
                      {groupDirtyCount > 0 && (
                        <Badge className="text-[10px] bg-amber-100 text-amber-700 border-amber-200 font-bold">
                          {groupDirtyCount} belum disimpan
                        </Badge>
                      )}
                    </div>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </button>

                  {/* Group items */}
                  {isOpen && (
                    <div className="divide-y divide-slate-100">
                      {group.items.map(item => {
                        const state = editStates[item.route];
                        if (!state) return null;

                        const status = getTeacherAccessStatus(state, selectedTeacher);
                        const isAbsenRoute = item.route === ABSEN_PETUGAS_ROUTE;
                        // Server hanya mencocokkan email/uid, jadi guru tanpa akun
                        // tidak bisa ditegakkan sebagai petugas absensi.
                        const punyaAkunAbsen = Boolean(selectedTeacher?.email || selectedTeacher?.authUid);
                        const whitelisted = (state.allowed_users || []).some(u => cocokGuru(u, selectedTeacher));
                        const denied = (state.denied_users || []).some(u => cocokGuru(u, selectedTeacher));
                        const roleAccess = status.source === 'role';
                        const petugasAbsen = isAbsenRoute ? whitelisted : false;
                        const superAdminTeacher = ['super_admin', 'superadmin'].includes(
                          (selectedTeacher?.role || '').toLowerCase().trim()
                        );
                        const itemPermission = (item as { permission?: string }).permission;
                        const realVisible = isMenuItemVisible(
                          item,
                          teacherCtx,
                          previewCanAccess,
                          previewIsExplicitlyAllowed,
                          previewIsDenied
                        );
                        // Rule/toggle bilang boleh, tapi izin bawaan menu tetap
                        // menyembunyikan di sidebar (kasus klasik: permission 'admin').
                        // Deny punya badge sendiri, jangan dilabeli "izin bawaan".
                        const staticBlocked = !isAbsenRoute && !denied && status.hasAccess && !realVisible;
                        // Switch = "guru ini bisa membuka menu". Untuk menu yang
                        // terbuka lewat role, mematikan switch menulis deny.
                        const switchChecked = isAbsenRoute
                          ? (petugasAbsen && !denied)
                          : (!denied && (whitelisted || (roleAccess && !staticBlocked)));

                        return (
                          <div
                            key={item.route}
                            className={cn(
                              'flex items-center gap-3 px-4 py-3',
                              state.isDirty && 'bg-amber-50/60'
                            )}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={cn('font-medium text-sm truncate', realVisible ? 'text-slate-800' : 'text-slate-400 line-through')}>
                                  {effectiveLabel(item)}
                                </span>
                                {state.isDirty && (
                                  <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 font-bold shrink-0">
                                    • belum disimpan
                                  </Badge>
                                )}
                                {isAbsenRoute ? (
                                  denied ? (
                                    <Badge className="text-[9px] bg-red-50 text-red-600 border-red-200 font-semibold shrink-0">
                                      Akses dicabut
                                    </Badge>
                                  ) : petugasAbsen && punyaAkunAbsen ? (
                                    <Badge className="text-[9px] bg-indigo-100 text-indigo-700 border-indigo-200 font-semibold shrink-0">
                                      Petugas absensi
                                    </Badge>
                                  ) : petugasAbsen ? (
                                    <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 shrink-0">
                                      Terdaftar tanpa akun
                                    </Badge>
                                  ) : (
                                    <Badge className="text-[9px] bg-slate-100 text-slate-500 border-slate-200 shrink-0">
                                      Baca saja — semua staf
                                    </Badge>
                                  )
                                ) : denied ? (
                                  <Badge className="text-[9px] bg-red-50 text-red-600 border-red-200 font-semibold shrink-0">
                                    Akses dicabut
                                  </Badge>
                                ) : (
                                  <>
                                    {status.source === 'whitelist' && (
                                      <Badge className="text-[9px] bg-indigo-100 text-indigo-700 border-indigo-200 font-semibold shrink-0">
                                        ⭐ Akses Khusus Guru
                                      </Badge>
                                    )}
                                    {status.source === 'role' && !staticBlocked && (
                                      <Badge className="text-[9px] bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">
                                        terbuka dari role / institusi
                                      </Badge>
                                    )}
                                    {staticBlocked && (
                                      <Badge className="text-[9px] bg-orange-100 text-orange-700 border-orange-200 shrink-0">
                                        izin bawaan mencegah tampil — butuh: {staticPermissionLabel(itemPermission)}
                                      </Badge>
                                    )}
                                    {status.source === 'none' && (
                                      <Badge className="text-[9px] bg-slate-100 text-slate-500 border-slate-200 shrink-0">
                                        tidak diizinkan
                                      </Badge>
                                    )}
                                  </>
                                )}
                              </div>
                              <span className="text-[11px] font-mono text-slate-400">{item.route}</span>
                              {isAbsenRoute && (
                                <p className={cn('text-[10px]', denied ? 'text-red-600' : punyaAkunAbsen ? 'text-indigo-600/90' : 'text-amber-600')}>
                                  {denied
                                    ? 'Akses guru ini dicabut — tidak bisa memindai kartu dan menu tersembunyi. Nyalakan switch untuk mengembalikan.'
                                    : punyaAkunAbsen
                                      ? 'Switch = petugas Pindai QR. Admin & Kepala Sekolah selalu bisa.'
                                      : petugasAbsen
                                        ? 'Terdaftar di whitelist tetapi belum punya akun — matikan switch untuk menghapus.'
                                        : 'Guru ini belum punya akun login — tidak bisa dijadikan petugas absensi.'}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              {/* Save */}
                              {state.isDirty && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => saveRule(item.route)}
                                  disabled={state.isSaving}
                                  className="h-7 px-2 text-xs gap-1"
                                >
                                  <Save className="w-3 h-3" />
                                  {state.isSaving ? '…' : 'Simpan'}
                                </Button>
                              )}

                              {/* Reset */}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => resetRule(item.route)}
                                className="h-7 px-2 text-xs text-slate-400 hover:text-red-500 gap-1"
                                title="Reset ke default"
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>

                              {/* Switch akses guru */}
                              <div className="flex items-center gap-1.5 w-[112px] justify-end">
                                <Switch
                                  checked={switchChecked}
                                  disabled={superAdminTeacher || (isAbsenRoute && !punyaAkunAbsen && !petugasAbsen)}
                                  aria-label={isAbsenRoute
                                    ? 'Jadikan petugas absensi'
                                    : `Akses menu ${effectiveLabel(item)} untuk ${selectedTeacher.name}`}
                                  title={superAdminTeacher
                                    ? 'Super Admin selalu bisa membuka menu ini — tidak bisa dicabut.'
                                    : isAbsenRoute
                                      ? (denied
                                        ? 'Akses guru ini sedang dicabut. Nyalakan untuk mengembalikan petugas absensi.'
                                        : 'Tandai guru ini sebagai petugas Pindai QR.')
                                      : denied
                                        ? 'Akses guru ini sedang dicabut. Nyalakan switch untuk mengembalikan.'
                                        : roleAccess && !whitelisted
                                          ? 'Akses terbuka dari role/grup. Matikan switch untuk mencabut akses guru ini.'
                                          : whitelisted
                                            ? 'Akses khusus guru aktif. Matikan switch untuk mencabut.'
                                            : 'Nyalakan untuk memberi akses menu ini kepada guru.'}
                                  onCheckedChange={() => toggleTeacherAccess(item.route, selectedTeacher)}
                                />
                                <span className={cn(
                                  'text-[11px] font-semibold',
                                  denied ? 'text-red-600' : staticBlocked ? 'text-orange-600' : switchChecked ? 'text-emerald-600' : 'text-slate-400'
                                )}>
                                  {isAbsenRoute
                                    ? (!punyaAkunAbsen && !petugasAbsen
                                      ? 'Butuh akun'
                                      : switchChecked ? 'Petugas' : (denied ? 'Dicabut' : 'Bukan petugas'))
                                    : (denied
                                      ? 'Dicabut'
                                      : staticBlocked
                                        ? 'Terkunci'
                                        : labelSwitchAksesGuru(whitelisted, roleAccess))}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      ) : viewMode === 'per-role' ? (
        <div className="space-y-3">
          {filteredGroups.map(group => {
            const isOpen = expandedGroups[group.label] !== false; // default open
            const visibleCount = group.items.filter(item => {
              if (!configuredRoutes.has(item.route)) {
                return isRoleVisible(editStates[item.route], selectedRole);
              }
              return isMenuItemVisible(item, previewCtx, previewCanAccess, previewIsExplicitlyAllowed, previewIsDenied);
            }).length;
            const groupDirtyCount = group.items.filter(i => editStates[i.route]?.isDirty).length;

            return (
              <Card key={group.label} className="overflow-hidden border-slate-200">
                {/* Group header */}
                <button
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
                  onClick={() => toggleGroup(group.label)}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-slate-700">{group.label}</span>
                    <Badge
                      className={cn(
                        'text-[10px] font-bold border',
                        visibleCount === 0
                          ? 'bg-red-50 text-red-600 border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      )}
                    >
                      {visibleCount}/{group.items.length} tampil
                    </Badge>
                    {groupDirtyCount > 0 && (
                      <Badge className="text-[10px] bg-amber-100 text-amber-700 border-amber-200 font-bold">
                        {groupDirtyCount} belum disimpan
                      </Badge>
                    )}
                  </div>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {/* Group items */}
                {isOpen && (
                  <div className="divide-y divide-slate-100">
                    {group.items.map(item => {
                      const state = editStates[item.route];
                      if (!state) return null;

                      const itemPermission = (item as { permission?: string }).permission;
                      const isOrtuPreview = selectedRole === 'ortu';
                      const isSuperPreview = selectedRole === 'super_admin';
                      const inert = isDynamicInert(item.route, itemPermission);

                      // Rule dinamis vs visibilitas sidebar sesungguhnya
                      const dynamicVisible = isRoleVisible(state, selectedRole);
                      const realVisible = isMenuItemVisible(item, previewCtx, previewCanAccess, previewIsExplicitlyAllowed, previewIsDenied);

                      const locked = isOrtuPreview || isSuperPreview || inert;
                      const switchChecked = locked ? realVisible : dynamicVisible;

                      const lockReason = isSuperPreview
                        ? 'Super Admin selalu bisa akses'
                        : isOrtuPreview
                          ? 'Wali Santri memakai whitelist statis'
                          : inert
                            ? 'Izin statis khusus — rule dinamis tidak berpengaruh di sidebar'
                            : null;

                      // Toggle ON tapi izin statis tetap menyembunyikan
                      const staticBlocked = !locked && dynamicVisible && !realVisible;

                      return (
                        <div
                          key={item.route}
                          className={cn(
                            'flex items-center gap-3 px-4 py-3',
                            state.isDirty && 'bg-amber-50/60'
                          )}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={cn('font-medium text-sm truncate', switchChecked ? 'text-slate-800' : 'text-slate-400 line-through')}>
                                {effectiveLabel(item)}
                              </span>
                              {state.isDirty && (
                                <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 font-bold shrink-0">
                                  • belum disimpan
                                </Badge>
                              )}
                              {state.exclude_institutions.length > 0 && (
                                <Badge className="text-[9px] bg-teal-100 text-teal-700 border-teal-200 shrink-0">
                                  pengecualian: {state.exclude_institutions.join(', ')}
                                </Badge>
                              )}
                              {staticBlocked && (
                                <Badge className="text-[9px] bg-orange-100 text-orange-700 border-orange-200 shrink-0">
                                  izin statis mencegah tampil — butuh: {item.route === SPMB_ROUTE
                                    ? 'Panitia SPMB (Admin/TU), Penguji, Kepsek, Yayasan'
                                    : staticPermissionLabel(itemPermission)}
                                </Badge>
                              )}
                              {lockReason && (
                                <span className="text-[10px] text-slate-400 italic shrink-0" title={lockReason}>
                                  🔒 {lockReason}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-slate-400">{item.route}</span>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            {/* Save */}
                            {state.isDirty && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => saveRule(item.route)}
                                disabled={state.isSaving}
                                className="h-7 px-2 text-xs gap-1"
                              >
                                <Save className="w-3 h-3" />
                                {state.isSaving ? '…' : 'Simpan'}
                              </Button>
                            )}

                            {/* Reset */}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => resetRule(item.route)}
                              className="h-7 px-2 text-xs text-slate-400 hover:text-red-500 gap-1"
                              title="Reset ke default"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>

                            {/* Switch tampil/sembunyi */}
                            <div className="flex items-center gap-1.5 w-[112px] justify-end">
                              <Switch
                                checked={switchChecked}
                                disabled={locked}
                                onCheckedChange={() => toggleRoleVisibility(item.route, selectedRole)}
                              />
                              <span className={cn('text-[11px] font-semibold', switchChecked ? 'text-emerald-600' : 'text-slate-400')}>
                                {switchChecked ? 'Tampil' : 'Sembunyi'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGroups.map(group => {
            const isOpen = expandedGroups[group.label] !== false; // default open
            const groupDirtyCount = group.items.filter(i => editStates[i.route]?.isDirty).length;

            return (
              <Card key={group.label} className="overflow-hidden border-slate-200">
                {/* Group header */}
                <button
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
                  onClick={() => toggleGroup(group.label)}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-700">{group.label}</span>
                    <span className="text-xs text-slate-400">({group.items.length} menu)</span>
                    {groupDirtyCount > 0 && (
                      <Badge className="text-[10px] bg-amber-100 text-amber-700 border-amber-200 font-bold">
                        {groupDirtyCount} belum disimpan
                      </Badge>
                    )}
                  </div>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {/* Group items */}
                {isOpen && (
                  <div className="divide-y divide-slate-100">
                    {group.items.map(item => {
                      const state = editStates[item.route];
                      if (!state) return null;

                      const isRestricted = !state.allowed_roles.includes('all');
                      const isNone = state.allowed_roles.includes('none');

                      return (
                        <div
                          key={item.route}
                          className={cn(
                            'px-4 py-3.5 space-y-3',
                            state.isDirty && 'bg-amber-50/60'
                          )}
                        >
                          {/* Row atas: label + route + mode toggle + actions */}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-medium text-sm text-slate-800 truncate">{state.label}</span>
                                {state.isDirty && (
                                  <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 font-bold shrink-0">
                                    • belum disimpan
                                  </Badge>
                                )}
                              </div>
                              <span className="text-[11px] font-mono text-slate-400">{item.route}</span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              {/* Toggle mode */}
                              <button
                                onClick={() => setAccessMode(item.route, isRestricted ? 'all' : 'restricted')}
                                className={cn(
                                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border',
                                  isRestricted
                                    ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                )}
                              >
                                {isRestricted
                                  ? <><ShieldOff className="w-3 h-3" /> Dibatasi</>
                                  : <><Shield className="w-3 h-3" /> Semua</>
                                }
                              </button>

                              {/* Save */}
                              {state.isDirty && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => saveRule(item.route)}
                                  disabled={state.isSaving}
                                  className="h-7 px-2 text-xs gap-1"
                                >
                                  <Save className="w-3 h-3" />
                                  {state.isSaving ? '…' : 'Simpan'}
                                </Button>
                              )}

                              {/* Reset */}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => resetRule(item.route)}
                                className="h-7 px-2 text-xs text-slate-400 hover:text-red-500 gap-1"
                                title="Reset ke default"
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>

                          {/* Role checkboxes — hanya tampil jika mode Restricted */}
                          {isRestricted && (
                            <div className="pl-1 space-y-2.5">
                              <div className="flex flex-wrap gap-1.5">
                                {SELECTABLE_ROLES.map(roleOpt => {
                                  const checked = state.allowed_roles.includes(roleOpt.value);
                                  return (
                                    <button
                                      key={roleOpt.value}
                                      onClick={() => toggleRole(item.route, roleOpt.value)}
                                      className={cn(
                                        'px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors',
                                        checked
                                          ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                          : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400 hover:text-slate-700'
                                      )}
                                    >
                                      {roleOpt.label}
                                    </button>
                                  );
                                })}
                              </div>

                              {isNone && (
                                <p className="text-xs text-red-600 font-medium">
                                  ⚠️ Tidak ada role yang dipilih — menu ini tersembunyi untuk semua orang (kecuali Super Admin).
                                </p>
                              )}

                              {/* Pengecualian institusi */}
                              <div className="border-t border-slate-100 pt-2.5">
                                <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                                  Kecualikan institusi dari pembatasan:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {INSTITUTION_OPTIONS.map(inst => {
                                    const excluded = state.exclude_institutions.includes(inst);
                                    return (
                                      <button
                                        key={inst}
                                        onClick={() => toggleInstitution(item.route, inst)}
                                        className={cn(
                                          'px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors',
                                          excluded
                                            ? 'bg-teal-600 text-white border-teal-600 hover:bg-teal-700'
                                            : 'bg-white text-slate-400 border-slate-200 hover:border-teal-400 hover:text-teal-600'
                                        )}
                                      >
                                        {inst}
                                      </button>
                                    );
                                  })}
                                </div>
                                {state.exclude_institutions.length > 0 && (
                                  <p className="text-[11px] text-teal-700 mt-1">
                                    Role apapun dari {state.exclude_institutions.join(', ')} tetap bisa akses menu ini.
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Akses Khusus Guru Tertentu (Whitelist / Pengecualian Guru) */}
                          <div className="border-t border-slate-100 pt-2.5 pl-1">
                            <div className="flex items-center gap-1.5 mb-1">
                              <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                              <span className="text-[11px] font-semibold text-slate-700">
                                {item.route === ABSEN_PETUGAS_ROUTE
                                  ? 'Petugas Absensi (Pindai QR):'
                                  : 'Akses Khusus Guru Tertentu (Whitelist):'}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 mb-2">
                              {item.route === ABSEN_PETUGAS_ROUTE ? (
                                <>
                                  Guru yang dipilih boleh <strong>memindai kartu dan mencatat kehadiran</strong>.
                                  Tidak memberi hak mengubah data acara lain. Pilih guru yang sudah punya akun/email.
                                </>
                              ) : (
                                <>
                                  Guru yang dipilih di sini akan <strong>selalu dapat melihat & mengakses</strong> menu ini, meskipun role beliau tidak termasuk di atas.
                                </>
                              )}
                            </p>
                            <TeacherPicker
                              staffList={staffList}
                              allowedUsers={state.allowed_users || []}
                              butuhAkun={item.route === ABSEN_PETUGAS_ROUTE}
                              onAddUser={userId => addAllowedUser(item.route, userId)}
                              onRemoveUser={userId => removeAllowedUser(item.route, userId)}
                            />
                            {state.denied_users.length > 0 && (
                              <p className="text-[10px] text-red-600 mt-1.5">
                                {state.denied_users.length} guru dicabut aksesnya: {state.denied_users.join(', ')}.
                                Kelola lewat Mode Per Guru.
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MenuAccessManager;
