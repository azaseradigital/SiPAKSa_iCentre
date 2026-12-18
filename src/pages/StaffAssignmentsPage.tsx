import React, { useState, useEffect, useMemo } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { isSameTeacher } from '@/hooks/useStudentData';
import { getStudents } from '@/services/globalStudentCache';
import { updateStudentD1 } from '@/services/studentSyncService';
import { listUserProfiles, upsertUserProfile } from '@/services/userProfileService';
import { DEFAULT_DORMITORIES } from './StaffManagementPage';
import { 
  Search, 
  User, 
  Shield, 
  MapPin, 
  GraduationCap, 
  Building,
  ChevronRight,
  Info,
  BookOpen,
  Home,
  SlidersHorizontal, 
  Briefcase, 
  UserCheck,
  Edit
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { halaqahApi, dormitoriesApi, staffApi } from '@/services/sipaksaApi';
import { invalidateStaffCache } from '@/services/globalStaffCache';

interface StaffUser {
  uid: string;
  displayName?: string;
  nama?: string;
  email?: string;
  role?: string;
  position?: string;
  institution?: string;
  dutyLocation?: string;
  assignedClass?: string;
  assignedLembaga?: string;
  assignedHalaqahId?: string;
  assignedHalaqahName?: string;
  assignedHalaqahIds?: string[];
  assignedDormitory?: string;
  isUnregistered?: boolean;
}

interface HalaqahGroup {
  id: string;      // namaHalaqah code e.g. "SM HQA-001"
  name: string;    // guruHalaqah teacher name e.g. "Ustadz Mahmudin"
  display: string; // shown in dropdown: "SM HQA-001 · Ustadz Mahmudin"
}

const ROLES_INFO: Record<string, { label: string; color: string }> = {
  super_admin: { label: 'Super Admin', color: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:border-indigo-800' },
  admin: { label: 'Admin', color: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800' },
  kepala_sekolah: { label: 'Kepala Sekolah', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800' },
  kesiswaan: { label: 'Kesiswaan', color: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/30 dark:text-violet-300 dark:border-violet-800' },
  guru: { label: 'Guru', color: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900/40 dark:text-slate-350 dark:border-slate-800' },
  wali_kelas: { label: 'Wali Kelas', color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800' },
  guru_tahfidz: { label: 'Guru Tahfizh', color: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/30 dark:text-teal-300 dark:border-teal-800' },
  musyrif: { label: 'Musyrif', color: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-950/30 dark:text-fuchsia-300 dark:border-fuchsia-800' },
  tu: { label: 'TU (Tata Usaha)', color: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800' },
  viewer: { label: 'Viewer', color: 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-950/30 dark:text-gray-400 dark:border-gray-800' }
};

const getRoleFromPosition = (pos?: string): string => {
  if (!pos) return 'viewer';
  const p = pos.toLowerCase();
  if (p.includes('wali kelas')) return 'wali_kelas';
  if (p.includes('tahfizh') || p.includes('tahfidz')) return 'guru_tahfidz';
  if (p.includes('musyrif')) return 'musyrif';
  if (p.includes('tu') || p.includes('tata usaha')) return 'tu';
  if (p.includes('kepala sekolah') || p.includes('kepsek')) return 'kepala_sekolah';
  if (p.includes('kesiswaan')) return 'kesiswaan';
  if (p.includes('guru')) return 'guru';
  return 'viewer';
};

export default function StaffAssignmentsPage() {
  const { role: currentUserRole } = useAuth();
  const isAdmin = currentUserRole === 'admin' || currentUserRole === 'super_admin';
  const { toast } = useToast();
  const { authorizedStaffList, refetchAuthorizedStaff } = useAuthorizedStaff();

  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Dynamic Options lists derived from student database
  const [availableClasses, setAvailableClasses] = useState<string[]>([]);
  const [classLembagaMap, setClassLembagaMap] = useState<Record<string, string>>({});
  const [availableHalaqahGroups, setAvailableHalaqahGroups] = useState<HalaqahGroup[]>([]);
  const [availableDormitories, setAvailableDormitories] = useState<string[]>([]);
  const [availableInstitutions, setAvailableInstitutions] = useState<string[]>([]);

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [lembagaFilter, setLembagaFilter] = useState('all');

  // Edit Modal States
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffUser | null>(null);
  const [formRole, setFormRole] = useState('');
  const [formClass, setFormClass] = useState('');
  const [formLembaga, setFormLembaga] = useState('');
  const [formHalaqahIds, setFormHalaqahIds] = useState<string[]>([]); // multi-halaqah
  const [formHalaqahSearch, setFormHalaqahSearch] = useState(''); // search teks halaqah
  const [formDormitory, setFormDormitory] = useState('');
  const [formInstitution, setFormInstitution] = useState('');
  const [formDutyLocation, setFormDutyLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [asramaAdminList, setAsramaAdminList] = useState<Array<{ id: string; name: string; musyrif?: string; code?: string }>>([]);

  // OPTIMIZED: All staff data - parallel fetch with fallbacks
  useEffect(() => {
    setLoading(true);
    Promise.all([
      listUserProfiles(),
      halaqahApi.list().catch(() => []),
      getStudents({ includeInactive: true }).catch(() => []),
      dormitoriesApi.list({ includeInactive: true }).catch(() => [])
    ]).then(([usersList, d1HalaqahList, cachedStudents, adminAsramaList]) => {
      // Staff list
      if (usersList.length > 0) {
        const list: StaffUser[] = usersList
          .map(user => ({ uid: user.uid, ...user }))
          .filter((u: any) => u.role !== 'ortu');
        setStaffList(list);
      } else {
        setStaffList([]);
      }

      // Classes, dormitories, institutions from students
      const classesSet = new Set<string>();
      const dormsSet = new Set<string>(DEFAULT_DORMITORIES);
      const mapping: Record<string, string> = {};
      const instSet = new Set<string>(['MTA', 'SDITA', 'SMPITA', 'SMAITA']);
      const adminAsramaItems: Array<{ id: string; name: string; musyrif?: string; code?: string }> = [];

      (adminAsramaList as any[]).forEach(item => {
        if (item && item.name) {
          const dormName = String(item.name).trim();
          if (dormName) {
            dormsSet.add(dormName);
            adminAsramaItems.push({
              id: item.id,
              name: dormName,
              musyrif: (item.musyrif || '').trim(),
              code: (item.code || '').trim()
            });
          }
        }
      });
      setAsramaAdminList(adminAsramaItems);

      const processStudentItem = (s: any) => {
        if (s.kelas) {
          const cleaned = s.kelas.trim();
          if (cleaned) {
            classesSet.add(cleaned);
            const rawLembaga = s.tingkat || s.Lembaga || s.Tingkat || s.institution || s.lembaga || '';
            const cleanedLembaga = rawLembaga.trim().toUpperCase();
            if (cleanedLembaga) {
              let normalizedLembaga = cleanedLembaga;
              if (cleanedLembaga === 'SMP' || cleanedLembaga === 'SMPITA') normalizedLembaga = 'SMPITA';
              else if (cleanedLembaga === 'SMA' || cleanedLembaga === 'SMAITA') normalizedLembaga = 'SMAITA';
              else if (cleanedLembaga === 'SD' || cleanedLembaga === 'SDIT' || cleanedLembaga === 'SDITA') normalizedLembaga = 'SDITA';
              mapping[cleaned] = normalizedLembaga;
            }
          }
        }
        if (s.dormitory) {
          const c = s.dormitory.trim();
          if (c) dormsSet.add(c);
        }
        const rawT = s.tingkat || s.Lembaga || s.Tingkat || s.institution || s.lembaga || '';
        const cleanT = rawT.trim().toUpperCase();
        if (cleanT) {
          let norm = cleanT;
          if (cleanT === 'SMP' || cleanT === 'SMPITA') norm = 'SMPITA';
          else if (cleanT === 'SMA' || cleanT === 'SMAITA') norm = 'SMAITA';
          else if (cleanT === 'SD' || cleanT === 'SDIT' || cleanT === 'SDITA') norm = 'SDITA';
          instSet.add(norm);
        }
      };

      if (Array.isArray(cachedStudents)) {
        cachedStudents.forEach(processStudentItem);
      }

      const order = ['MTA', 'SDITA', 'SMPITA', 'SMAITA'];
      const sortedInst = Array.from(instSet).sort((a, b) => {
        const ia = order.indexOf(a), ib = order.indexOf(b);
        if (ia === -1 && ib === -1) return a.localeCompare(b);
        if (ia === -1) return 1; if (ib === -1) return -1;
        return ia - ib;
      });

      setClassLembagaMap(mapping);
      setAvailableClasses(Array.from(classesSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));
      setAvailableDormitories(Array.from(dormsSet).sort());
      setAvailableInstitutions(sortedInst);

      // Halaqah groups
      const halaqahMap = new Map<string, HalaqahGroup>();

      // Registry kelompok halaqah dari Cloudflare D1
      (d1HalaqahList || []).forEach((g: any) => {
        const name = (g.name || g.code || '').trim();
        const teacher = (g.teacher || g.guruHalaqah || '').trim();
        if (name && name !== 'Belum Terplot' && name !== '-') {
          const display = teacher ? `${name} · ${teacher}` : name;
          halaqahMap.set(name, { id: name, name: teacher || name, display });
        }
      });

      if (Array.isArray(cachedStudents)) {
        cachedStudents.forEach(s => {
          if (s.namaHalaqah && s.namaHalaqah !== 'Belum Terplot' && s.namaHalaqah !== '-') {
            const name = s.namaHalaqah.trim();
            if (!halaqahMap.has(name)) {
              const teacher = (s.guruHalaqah || '').trim();
              const display = teacher ? `${name} · ${teacher}` : name;
              halaqahMap.set(name, { id: name, name: teacher || name, display });
            }
          }
        });
      }

      setAvailableHalaqahGroups(Array.from(halaqahMap.values()).sort((a, b) => a.display.localeCompare(b.display)));
      setLoading(false);
    }).catch(err => {
      console.error('Error fetching staff data:', err);
      toast({ title: 'Gagal', description: 'Gagal memuat daftar staf.', variant: 'destructive' });
      setAvailableDormitories(DEFAULT_DORMITORIES.slice().sort());
      setLoading(false);
    });
  }, [toast]);

  const combinedStaffList = useMemo(() => {
    const registeredEmails = new Set(
      staffList.map(u => (u.email || '').toLowerCase().trim()).filter(Boolean)
    );
    const combined = [...staffList];

    authorizedStaffList.forEach(staff => {
      const email = (staff.email || '').toLowerCase().trim();
      if (email && !registeredEmails.has(email)) {
        const mappedRole = getRoleFromPosition(staff.position);
        combined.push({
          uid: staff.id,
          email: staff.email,
          displayName: staff.name,
          nama: staff.name,
          role: mappedRole,
          position: staff.position,
          institution: staff.institution || null,
          dutyLocation: staff.dutyLocation || null,
          assignedClass: staff.assignedClass || null,
          assignedLembaga: staff.assignedLembaga || null,
          assignedHalaqahId: staff.assignedHalaqahId || null,
          assignedHalaqahName: staff.assignedHalaqahName || null,
          assignedHalaqahIds: staff.assignedHalaqahIds || (staff.assignedHalaqahId ? [staff.assignedHalaqahId] : null),
          assignedDormitory: staff.assignedDormitory || null,
          isUnregistered: true
        });
      }
    });

    return combined;
  }, [staffList, authorizedStaffList]);

  // Filtered Staff list
  const filteredStaff = useMemo(() => {
    return combinedStaffList.filter(staff => {
      const name = (staff.nama || staff.displayName || '').toLowerCase();
      const email = (staff.email || '').toLowerCase();
      const matchesSearch = name.includes(searchTerm.toLowerCase()) || email.includes(searchTerm.toLowerCase());
      
      const matchesRole = roleFilter === 'all' || staff.role === roleFilter;
      
      // Filter by institution (lembaga)
      const staffLembaga = staff.assignedLembaga || staff.institution || 'all';
      const matchesLembaga = lembagaFilter === 'all' || staffLembaga === lembagaFilter;

      return matchesSearch && matchesRole && matchesLembaga;
    });
  }, [combinedStaffList, searchTerm, roleFilter, lembagaFilter]);

  // Filter classes based on selected Lembaga in form
  const filteredClassesForForm = useMemo(() => {
    if (!formLembaga) return availableClasses;
    return availableClasses.filter(c => classLembagaMap[c] === formLembaga);
  }, [availableClasses, classLembagaMap, formLembaga]);

  // Filter halaqah dengan pencarian teks (semua halaqah tanpa filter gender)
  const filteredHalaqahForForm = useMemo(() => {
    const q = formHalaqahSearch.toLowerCase().trim();
    if (!q) return availableHalaqahGroups;
    return availableHalaqahGroups.filter(h =>
      h.id.toLowerCase().includes(q) ||
      h.name.toLowerCase().includes(q) ||
      h.display.toLowerCase().includes(q)
    );
  }, [availableHalaqahGroups, formHalaqahSearch]);

  // Open Edit Penugasan Dialog
  const handleOpenEdit = (staff: StaffUser) => {
    if (!isAdmin) {
      toast({ title: 'Akses Ditolak', description: 'Hanya administrator yang dapat mengubah penugasan.', variant: 'destructive' });
      return;
    }
    setSelectedStaff(staff);
    setFormRole(staff.role || 'viewer');
    setFormClass(staff.assignedClass || '');
    setFormLembaga(staff.assignedLembaga || '');
    // Load multi-halaqah
    const existingIds: string[] = staff.assignedHalaqahIds?.length
      ? staff.assignedHalaqahIds
      : (staff.assignedHalaqahId ? [staff.assignedHalaqahId] : []);
    setFormHalaqahIds(existingIds.filter(Boolean));

    // Helper to normalize and clean teacher/staff names for matching
    const cleanStr = (name: string) => {
      if (!name) return '';
      return name.toLowerCase()
        .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh|akh|ukht)\.?[\s\u00A0]+/i, '')
        .trim()
        .replace(/\s+/g, ' ');
    };

    // AUTO REFERENCE ASRAMA: Referensi otomatis dari Manajemen Asrama (admin_asrama)
    let targetDorm = staff.assignedDormitory || '';
    const cleanStaffName = cleanStr(staff.nama || staff.displayName || '');

    if (asramaAdminList.length > 0) {
      // 1. Cek jika nama staf terdaftar sebagai Musyrif di Manajemen Asrama
      const matchedByMusyrif = asramaAdminList.find(a => cleanStr(a.musyrif || '') === cleanStaffName);
      if (matchedByMusyrif) {
        targetDorm = matchedByMusyrif.name;
      } else if (targetDorm) {
        // 2. Cocokkan assignedDormitory dengan nama resmi dari Manajemen Asrama
        const cleanTarget = targetDorm.toLowerCase().trim();
        const canonical = asramaAdminList.find(a =>
          a.name.toLowerCase().trim() === cleanTarget ||
          (a.code && a.code.toLowerCase().trim() === cleanTarget)
        );
        if (canonical) {
          targetDorm = canonical.name;
        }
      }
    }

    setFormDormitory(targetDorm);
    setFormInstitution(staff.institution || '');
    setFormDutyLocation(staff.dutyLocation || '');
    setIsEditOpen(true);
  };

  const handleLembagaChange = (val: string) => {
    setFormLembaga(val);
    // If selected class does not belong to the selected lembaga, clear it
    if (formClass && classLembagaMap[formClass] !== val) {
      setFormClass('');
    }
  };

  const handleClassChange = (val: string) => {
    setFormClass(val);
    // Auto-fill lembaga based on the selected class
    const autoLembaga = classLembagaMap[val];
    if (autoLembaga) {
      setFormLembaga(autoLembaga);
    }
  };

  // Save Assignment handler
  const handleSaveAssignment = async () => {
    if (!selectedStaff) return;
    setSaving(true);

    try {
      // Base payload
      const updates: any = {
        role: formRole
      };

      // Set position string based on role
      if (formRole === 'wali_kelas') updates.position = 'Wali Kelas';
      else if (formRole === 'guru_tahfidz') updates.position = 'Guru Tahfizh';
      else if (formRole === 'musyrif') updates.position = 'Musyrif';
      else if (formRole === 'tu') updates.position = 'TU';
      else if (formRole === 'kepala_sekolah') updates.position = 'Kepala Sekolah';
      else if (formRole === 'kesiswaan') updates.position = 'Kesiswaan';
      else if (formRole === 'guru') updates.position = 'Guru';

      // Clear or set assignment fields based on role
      if (formRole === 'wali_kelas') {
        updates.assignedClass = formClass || null;
        updates.assignedLembaga = formLembaga || null;
        updates.assignedHalaqahId = null;
        updates.assignedHalaqahName = null;
        updates.assignedHalaqahIds = null;
        updates.assignedDormitory = null;
        updates.institution = formLembaga || null;
        updates.dutyLocation = null;
      } else if (formRole === 'guru_tahfidz') {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        // Multi-halaqah
        updates.assignedHalaqahIds = formHalaqahIds.length > 0 ? formHalaqahIds : null;
        updates.assignedHalaqahId = formHalaqahIds[0] || null;
        updates.assignedHalaqahName = formHalaqahIds[0] || null;
        updates.assignedDormitory = null;
        updates.institution = null;
        updates.dutyLocation = null;
      } else if (formRole === 'musyrif') {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        updates.assignedHalaqahId = null;
        updates.assignedHalaqahName = null;
        updates.assignedHalaqahIds = null;
        updates.assignedDormitory = formDormitory || null;
        updates.institution = null;
        updates.dutyLocation = null;
      } else {
        updates.assignedClass = null;
        updates.assignedLembaga = null;
        updates.assignedHalaqahId = null;
        updates.assignedHalaqahName = null;
        updates.assignedHalaqahIds = null;
        updates.assignedDormitory = null;
        updates.institution = formInstitution || null;
        updates.dutyLocation = formDutyLocation || null;
      }

      // 1. Simpan penugasan ke Cloudflare D1 (satu-satunya datastore staf)
      await staffApi.update(String(selectedStaff.uid), updates);
      invalidateStaffCache();

      // 2. Salin penugasan ke profil user (akun login) bila sudah terdaftar
      if (!selectedStaff.isUnregistered) {
        await upsertUserProfile(selectedStaff.uid, updates);
      }

      // 3. SINKRONISASI KE TABEL STUDENTS (D1) — guruHalaqah & namaHalaqah
      if (formRole === 'guru_tahfidz' && updates.assignedHalaqahIds !== null) {
        const teacherName = selectedStaff.nama || selectedStaff.displayName || '';

        const cleanHalaqahName = (name: string): string => {
          if (!name) return '';
          return name
            .replace(/^(sm|sa|sb|sd|smp|sma|mta|sdita|smpita|smaita)[\s-]+/i, '')
            .replace(/[\s-]+/g, '')
            .toUpperCase()
            .trim();
        };

        // Old halaqah IDs (sebelum disimpan)
        const oldIds: string[] = selectedStaff.assignedHalaqahIds?.length
          ? selectedStaff.assignedHalaqahIds
          : (selectedStaff.assignedHalaqahId ? [selectedStaff.assignedHalaqahId] : []);
        // New halaqah IDs (setelah disimpan)
        const newIds: string[] = updates.assignedHalaqahIds || [];

        const cleanOldIds = oldIds.map(cleanHalaqahName).filter(Boolean);
        const cleanNewIds = newIds.map(cleanHalaqahName).filter(Boolean);

        try {
          const allStudents = await getStudents({ includeInactive: true });
          const syncPromises: Promise<any>[] = [];

          allStudents.forEach(s => {
            const studentHalaqahClean = cleanHalaqahName(s.namaHalaqah || '');

            // Kasus A: Bersihkan guru dari halaqah lama yang tidak ada di daftar baru
            if (studentHalaqahClean && cleanOldIds.includes(studentHalaqahClean) && s.guruHalaqah === teacherName) {
              if (!cleanNewIds.includes(studentHalaqahClean)) {
                syncPromises.push(updateStudentD1(s.id, { guruHalaqah: '' }));
              }
            }

            // Kasus B: Set guru baru untuk semua halaqah yang sekarang ditugaskan
            const matchedNewIdx = cleanNewIds.indexOf(studentHalaqahClean);
            if (matchedNewIdx !== -1) {
              syncPromises.push(updateStudentD1(s.id, {
                guruHalaqah: teacherName,
                namaHalaqah: newIds[matchedNewIdx]
              }));
            }
          });

          if (syncPromises.length > 0) {
            await Promise.all(syncPromises);
          }
        } catch (syncErr) {
          console.warn('Gagal sinkronisasi guruHalaqah ke D1:', syncErr);
        }
      }

      refetchAuthorizedStaff();
      toast({ title: 'Sukses', description: `Penugasan untuk ${selectedStaff.nama || selectedStaff.displayName} berhasil disimpan.` });
      setIsEditOpen(false);
    } catch (err) {
      console.error('Error saving assignments:', err);
      toast({ title: 'Gagal', description: 'Gagal memperbarui penugasan staf.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fadeIn pb-24">
      {/* ─── HEADER BAR ─── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <span>💼</span> Penugasan & Jabatan Staf
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Atur dan petakan tugas akademik Wali Kelas, Guru Tahfizh, Musyrif, dan penempatan Staf Administrasi/TU.
          </p>
        </div>
      </div>

      {/* ─── FILTERS CARD ─── */}
      <Card className="shadow-sm border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl overflow-hidden">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Cari nama staf atau email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-10"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
            {/* Filter Posisi/Jabatan */}
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-full sm:w-44 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-10 bg-white dark:bg-slate-950">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Semua Jabatan" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Jabatan</SelectItem>
                <SelectItem value="wali_kelas">Wali Kelas</SelectItem>
                <SelectItem value="guru_tahfidz">Guru Tahfizh</SelectItem>
                <SelectItem value="musyrif">Musyrif Asrama</SelectItem>
                <SelectItem value="tu">TU (Tata Usaha)</SelectItem>
                <SelectItem value="kepala_sekolah">Kepala Sekolah</SelectItem>
                <SelectItem value="kesiswaan">Kesiswaan</SelectItem>
                <SelectItem value="guru">Guru Umum</SelectItem>
              </SelectContent>
            </Select>

            {/* Filter Lembaga */}
            <Select value={lembagaFilter} onValueChange={setLembagaFilter}>
              <SelectTrigger className="w-full sm:w-40 rounded-xl border-slate-200 dark:border-slate-800 text-xs h-10 bg-white dark:bg-slate-950">
                <div className="flex items-center gap-1.5">
                  <Building className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Semua Lembaga" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Semua Lembaga</SelectItem>
                {availableInstitutions.map(inst => (
                  <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* ─── STAFF LIST ─── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-emerald-600"></div>
          <p className="text-xs text-slate-400 font-bold">Memuat data penugasan staf...</p>
        </div>
      ) : filteredStaff.length === 0 ? (
        <Card className="border border-dashed border-slate-200 dark:border-slate-850 p-12 text-center rounded-3xl shadow-sm bg-white dark:bg-slate-900/30">
          <div className="text-4xl mb-3">💼</div>
          <p className="text-sm font-bold text-slate-500">Staf tidak ditemukan.</p>
          <p className="text-xs text-slate-400 mt-1">Coba sesuaikan kata kunci pencarian atau filter Anda.</p>
        </Card>
      ) : (
        <>
          {/* 💻 DESKTOP TABLE VIEW (md and up) */}
          <div className="hidden md:block overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900/60 backdrop-blur-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-150 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  <th className="p-4 pl-6">Nama & Email</th>
                  <th className="p-4">Jabatan/Role</th>
                  <th className="p-4">Tugas Aktif</th>
                  <th className="p-4 text-right pr-6">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredStaff.map((staff) => {
                  const roleData = ROLES_INFO[staff.role || 'viewer'] || ROLES_INFO.viewer;
                  
                  // Resolve assignment text
                  let assignmentText = '-';
                  let assignmentIcon = <Info className="h-3.5 w-3.5" />;
                  let assignmentNode: React.ReactNode = null;
                  
                  if (staff.role === 'wali_kelas') {
                    assignmentText = `Wali Kelas ${staff.assignedClass || '?'} (${staff.assignedLembaga || '?'})`;
                    assignmentIcon = <GraduationCap className="h-4 w-4" />;
                  } else if (staff.role === 'guru_tahfidz') {
                    const ids: string[] = staff.assignedHalaqahIds?.length
                      ? staff.assignedHalaqahIds
                      : (staff.assignedHalaqahName ? [staff.assignedHalaqahName] : []);
                    assignmentIcon = <BookOpen className="h-4 w-4" />;
                    if (ids.length === 0) {
                      assignmentText = 'Halaqah: belum ditugaskan';
                    } else {
                      assignmentNode = (
                        <div className="flex flex-wrap gap-1">
                          {ids.map((id, i) => (
                            <span key={i} className="inline-flex items-center gap-1 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-teal-200 dark:border-teal-700">
                              <BookOpen className="h-2.5 w-2.5" />{id}
                            </span>
                          ))}
                        </div>
                      );
                    }
                  } else if (staff.role === 'musyrif') {
                    assignmentText = `Asrama: ${staff.assignedDormitory || '?'}`;
                    assignmentIcon = <Home className="h-4 w-4" />;
                  } else if (staff.institution || staff.dutyLocation) {
                    assignmentText = `${staff.dutyLocation || 'Tugas Umum'} - Lembaga ${staff.institution || 'Pondok'}`;
                    assignmentIcon = <MapPin className="h-4 w-4" />;
                  }

                  return (
                    <tr key={staff.uid} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors">
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-2">
                          <div className="font-extrabold text-sm text-slate-800 dark:text-slate-100">{staff.nama || staff.displayName || 'Staf'}</div>
                          {staff.isUnregistered && (
                            <Badge variant="secondary" className="text-[9px] px-1.5 py-0.2 bg-amber-50 text-amber-700 border border-amber-250 dark:bg-amber-950/20 dark:text-amber-300">
                              Belum Registrasi
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-slate-450 mt-0.5">{staff.email}</div>
                      </td>
                      <td className="p-4">
                        <Badge variant="outline" className={`rounded-xl px-2.5 py-0.8 text-[10px] font-extrabold ${roleData.color}`}>
                          {roleData.label}
                        </Badge>
                      </td>
                      <td className="p-4">
                        {assignmentNode ? (
                          <div className="flex items-start gap-2">
                            <span className="text-slate-400 mt-0.5 shrink-0">{assignmentIcon}</span>
                            {assignmentNode}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-350">
                            <span className="text-slate-400">{assignmentIcon}</span>
                            <span>{assignmentText}</span>
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-right pr-6">
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(staff)}
                            className="rounded-xl h-8 px-2.5 text-xs font-black text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 active:scale-95"
                          >
                            <Edit className="h-3.5 w-3.5 mr-1" /> Atur Tugas
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 📱 MOBILE RESPONSIVE CARDS VIEW (below md) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredStaff.map((staff) => {
              const roleData = ROLES_INFO[staff.role || 'viewer'] || ROLES_INFO.viewer;
              
              // Resolve assignment text
              let assignmentText = '-';
              let assignmentIcon = <Info className="h-3.5 w-3.5" />;
              let assignmentNode: React.ReactNode = null;
              
              if (staff.role === 'wali_kelas') {
                assignmentText = `Wali Kelas ${staff.assignedClass || '?'} (${staff.assignedLembaga || '?'})`;
                assignmentIcon = <GraduationCap className="h-3.5 w-3.5" />;
              } else if (staff.role === 'guru_tahfidz') {
                const ids: string[] = staff.assignedHalaqahIds?.length
                  ? staff.assignedHalaqahIds
                  : (staff.assignedHalaqahName ? [staff.assignedHalaqahName] : []);
                assignmentIcon = <BookOpen className="h-3.5 w-3.5" />;
                if (ids.length === 0) {
                  assignmentText = 'Halaqah: belum ditugaskan';
                } else {
                  assignmentNode = (
                    <div className="flex flex-wrap gap-1">
                      {ids.map((id, i) => (
                        <span key={i} className="inline-flex items-center gap-1 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-teal-200 dark:border-teal-700">
                          <BookOpen className="h-2.5 w-2.5" />{id}
                        </span>
                      ))}
                    </div>
                  );
                }
              } else if (staff.role === 'musyrif') {
                assignmentText = `Asrama ${staff.assignedDormitory || '?'}`;
                assignmentIcon = <Home className="h-3.5 w-3.5" />;
              } else if (staff.institution || staff.dutyLocation) {
                assignmentText = `${staff.dutyLocation || 'Tugas Umum'} (${staff.institution || 'Pondok'})`;
                assignmentIcon = <MapPin className="h-3.5 w-3.5" />;
              }

              return (
                <Card 
                  key={staff.uid} 
                  className="shadow-sm border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden p-4 flex flex-col justify-between gap-3 active:scale-[0.99] transition-all"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 truncate">
                          {staff.nama || staff.displayName}
                        </h4>
                        {staff.isUnregistered && (
                          <Badge variant="secondary" className="text-[8px] px-1.5 py-0 bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-300">
                            Belum Registrasi
                          </Badge>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">{staff.email}</p>
                    </div>
                    <Badge variant="outline" className={`rounded-xl px-2 py-0.5 text-[8.5px] font-black shrink-0 ${roleData.color}`}>
                      {roleData.label}
                    </Badge>
                  </div>

                  <div className="flex items-start gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 text-xs font-bold text-slate-650 dark:text-slate-350">
                    <span className="text-slate-400 shrink-0 mt-0.5">{assignmentIcon}</span>
                    {assignmentNode ? assignmentNode : <span className="truncate">{assignmentText}</span>}
                  </div>

                  {isAdmin && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(staff)}
                      className="w-full rounded-xl h-9 text-xs font-black border-slate-200 hover:bg-slate-50 text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 active:scale-95 transition-all mt-1"
                    >
                      <Edit className="h-3.5 w-3.5" /> Atur Tugas Staf
                    </Button>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* ─── MODAL: EDIT ASSIGNMENT ─── */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-[2rem] sm:rounded-[2.25rem] border-none bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl p-6">
          <DialogHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <DialogTitle className="text-base font-black uppercase text-slate-800 dark:text-white tracking-wider flex items-center gap-2">
              <span>💼</span> Atur Tugas Staf
            </DialogTitle>
            <DialogDescription className="text-xs pt-1 text-slate-500">
              Ubah jabatan dan petakan tugas akademik untuk <strong>{selectedStaff?.nama || selectedStaff?.displayName}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-5 max-h-[60vh] overflow-y-auto pr-1">
            {/* Pilih Jabatan/Role */}
            <div className="space-y-2">
              <label className="font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-[10px] block ml-1">Jabatan Utama</label>
              <Select value={formRole} onValueChange={setFormRole}>
                <SelectTrigger className="h-11 px-4 text-sm rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="rounded-xl">
                  <SelectItem value="wali_kelas">Wali Kelas</SelectItem>
                  <SelectItem value="guru_tahfidz">Guru Tahfizh</SelectItem>
                  <SelectItem value="musyrif">Musyrif Asrama</SelectItem>
                  <SelectItem value="tu">TU (Tata Usaha)</SelectItem>
                  <SelectItem value="kepala_sekolah">Kepala Sekolah</SelectItem>
                  <SelectItem value="kesiswaan">Kesiswaan</SelectItem>
                  <SelectItem value="guru">Guru</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* DYNAMIC FORM FIELDS BASED ON SELECTED ROLE */}
            
            {/* Case A: Wali Kelas */}
            {formRole === 'wali_kelas' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850">
                <div className="space-y-2">
                  <label className="font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-[9px] block ml-1">Kelas Diampu</label>
                  <Select value={formClass} onValueChange={handleClassChange}>
                    <SelectTrigger className="h-11 px-4 text-sm rounded-xl border-slate-250 dark:border-slate-800 bg-white dark:bg-slate-950">
                      <SelectValue placeholder="Pilih Kelas" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="rounded-xl max-h-[240px] overflow-y-auto bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-lg">
                      {filteredClassesForForm.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-[9px] block ml-1">Lembaga</label>
                  <Select value={formLembaga} onValueChange={handleLembagaChange}>
                    <SelectTrigger className="h-11 px-4 text-sm rounded-xl border-slate-250 dark:border-slate-800 bg-white dark:bg-slate-950">
                      <SelectValue placeholder="Lembaga" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="rounded-xl">
                      {availableInstitutions.filter(inst => inst !== 'PONDOK').map(inst => (
                        <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Case B: Guru Tahfizh */}
            {formRole === 'guru_tahfidz' && (
              <div className="space-y-3 p-5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800">
                <label className="font-extrabold text-teal-600 dark:text-teal-400 uppercase tracking-widest text-[9px] block">📖 Halaqah yang Dibina — bisa lebih dari satu</label>

                {/* Badge terpilih */}
                {formHalaqahIds.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {formHalaqahIds.map((id, idx) => (
                      <span key={id} className="inline-flex items-center gap-1.5 bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-200 text-xs font-bold px-2.5 py-1.5 rounded-full border border-teal-300 dark:border-teal-700">
                        <span className="w-4 h-4 rounded-full bg-teal-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">{idx + 1}</span>
                        {id}
                        <button
                          type="button"
                          onClick={() => setFormHalaqahIds(prev => prev.filter(x => x !== id))}
                          className="ml-0.5 text-teal-400 hover:text-red-500 transition-colors font-black leading-none"
                        >×</button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">Belum ada halaqah dipilih</p>
                )}

                {/* Searchable list */}
                <div className="border border-teal-200 dark:border-teal-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                  {/* Search input */}
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-teal-100 dark:border-teal-700 bg-teal-50/50 dark:bg-teal-900/20">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#5eead4" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input
                      type="text"
                      value={formHalaqahSearch}
                      onChange={e => setFormHalaqahSearch(e.target.value)}
                      placeholder="Cari halaqah atau nama guru..."
                      className="flex-1 text-xs bg-transparent outline-none text-slate-700 dark:text-slate-200 placeholder:text-slate-400"
                    />
                    {formHalaqahSearch && (
                      <button type="button" onClick={() => setFormHalaqahSearch('')} className="text-slate-400 hover:text-slate-600 text-xs leading-none">×</button>
                    )}
                  </div>
                  {/* List */}
                  <div className="max-h-[200px] overflow-y-auto">
                    {filteredHalaqahForForm.filter(h => !formHalaqahIds.includes(h.id)).length === 0 ? (
                      <div className="px-3 py-3 text-xs text-slate-400 text-center italic">
                        {availableHalaqahGroups.length === 0 ? 'Memuat data…' : formHalaqahSearch ? 'Tidak ada halaqah yang cocok' : 'Semua halaqah sudah dipilih'}
                      </div>
                    ) : (
                      filteredHalaqahForForm
                        .filter(h => !formHalaqahIds.includes(h.id))
                        .map(h => (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => { setFormHalaqahIds(prev => [...prev, h.id]); setFormHalaqahSearch(''); }}
                            className="w-full text-left px-3 py-2.5 hover:bg-teal-50 dark:hover:bg-teal-900/30 transition-colors border-b border-slate-50 dark:border-slate-800 last:border-0"
                          >
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">{h.id}</span>
                            {h.name && h.name !== h.id && <span className="text-[10px] text-slate-400">{h.name}</span>}
                          </button>
                        ))
                    )}
                  </div>
                </div>

                {formHalaqahIds.length > 0 && (
                  <div className="flex items-center gap-2 bg-teal-100 dark:bg-teal-900/40 rounded-xl px-3 py-2">
                    <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase">Akan disimpan:</span>
                    <span className="text-xs font-semibold text-teal-800 dark:text-teal-200">{formHalaqahIds.join(' · ')}</span>
                  </div>
                )}
              </div>
            )}

            {/* Case C: Musyrif */}
            {formRole === 'musyrif' && (
              <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850">
                <div className="space-y-2">
                  <label className="font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-[9px] block ml-1">Asrama Pengawasan</label>
                  {availableDormitories.length > 0 ? (
                    <Select value={formDormitory} onValueChange={setFormDormitory}>
                      <SelectTrigger className="h-11 px-4 text-sm rounded-xl border-slate-250 dark:border-slate-800 bg-white dark:bg-slate-950">
                        <SelectValue placeholder="Pilih Asrama" />
                      </SelectTrigger>
                      <SelectContent position="popper" className="rounded-xl max-h-[240px] overflow-y-auto bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-lg">
                        {availableDormitories.map((d) => (
                          <SelectItem key={d} value={d}>{d}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      placeholder="Masukkan nama asrama (contoh: Bilal)"
                      value={formDormitory}
                      onChange={(e) => setFormDormitory(e.target.value)}
                      className="h-11 px-4 text-sm rounded-xl border-slate-250 dark:border-slate-800 bg-white dark:bg-slate-950"
                    />
                  )}
                </div>

                {availableDormitories.length > 0 && (
                  <div className="space-y-2">
                    <label className="font-extrabold text-slate-450 text-[9px] uppercase tracking-wider block ml-1">Atau masukkan asrama baru:</label>
                    <Input
                      placeholder="Contoh: Asrama Ali"
                      value={formDormitory}
                      onChange={(e) => setFormDormitory(e.target.value)}
                      className="h-11 px-4 text-sm rounded-xl border-slate-250 dark:border-slate-850 bg-white dark:bg-slate-950"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Case D: TU / Staff Administrasi / Staf Umum */}
            {formRole !== 'wali_kelas' && formRole !== 'guru_tahfidz' && formRole !== 'musyrif' && (
              <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850">
                <div className="space-y-2">
                  <label className="font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-[9px] block ml-1">Lembaga Utama</label>
                  <Select value={formInstitution} onValueChange={setFormInstitution}>
                    <SelectTrigger className="h-11 px-4 text-sm rounded-xl border-slate-250 dark:border-slate-850 bg-white dark:bg-slate-950">
                      <SelectValue placeholder="Pilih Lembaga Tugas" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="rounded-xl">
                      {availableInstitutions.map(inst => (
                        <SelectItem key={inst} value={inst}>{inst}</SelectItem>
                      ))}
                      <SelectItem value="PONDOK">PONDOK (Semua/Pusat)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-[9px] block ml-1">Lokasi Bertugas / Penempatan</label>
                  <Select value={formDutyLocation} onValueChange={setFormDutyLocation}>
                    <SelectTrigger className="h-11 px-4 text-sm rounded-xl border-slate-250 dark:border-slate-850 bg-white dark:bg-slate-950">
                      <SelectValue placeholder="Pilih Lokasi" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="rounded-xl">
                      <SelectItem value="Kantor TU Utama">Kantor TU Utama</SelectItem>
                      <SelectItem value="Kantor TU SMP">Kantor TU SMP</SelectItem>
                      <SelectItem value="Kantor TU SMA">Kantor TU SMA</SelectItem>
                      <SelectItem value="Ruang Guru">Ruang Guru</SelectItem>
                      <SelectItem value="Kantor Yayasan">Kantor Yayasan</SelectItem>
                      <SelectItem value="Perpustakaan">Perpustakaan</SelectItem>
                      <SelectItem value="Asrama Santri">Area Asrama</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-row justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              onClick={() => setIsEditOpen(false)}
              className="rounded-xl text-xs font-bold"
            >
              Batal
            </Button>
            <Button
              onClick={handleSaveAssignment}
              disabled={saving}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
            >
              {saving ? 'Menyimpan...' : 'Simpan Tugas'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
